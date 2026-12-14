using System.Data;
using System.Linq.Expressions;
using MediTrack.Data;
using MediTrack.Data.Entities;
using MediTrack.Dtos;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Services;

internal static class ClinicalHelpers
{
    public static readonly string[] AppointmentStatuses = ["Scheduled", "Completed", "Cancelled", "No-Show"];
    public static readonly string[] SurgeryStatuses = ["Scheduled", "In Progress", "Completed", "Cancelled"];
    public static readonly string[] StaffTestOrderStatuses = ["Pending", "Sample Collected", "In Progress", "Completed"];
    public static readonly string[] PrescriptionStatuses = ["Active", "Ready", "On Hold", "Dispensed", "Cancelled"];

    public static bool TryNormalizeStatus(string? raw, IReadOnlyList<string> allowed, out string normalized)
    {
        if (!string.IsNullOrWhiteSpace(raw))
        {
            var trimmed = raw.Trim();
            foreach (var candidate in allowed)
            {
                if (string.Equals(candidate, trimmed, StringComparison.OrdinalIgnoreCase))
                {
                    normalized = candidate;
                    return true;
                }
            }
        }

        normalized = string.Empty;
        return false;
    }

    public static string FormatFullName(Person person) =>
        FormatFullName(person.FirstName, person.MiddleName, person.LastName);

    public static string FormatFullName(string? first, string? middle, string? last) =>
        string.Join(" ", new[] { first, middle, last }
            .Where(s => !string.IsNullOrWhiteSpace(s)));

    public static int CalculateAge(DateOnly birthDate, DateOnly? referenceDate = null)
    {
        var today = referenceDate ?? DateOnly.FromDateTime(DateTime.UtcNow);
        var age = today.Year - birthDate.Year;
        if (birthDate > today.AddYears(-age)) age--;
        return Math.Max(0, age);
    }

    public static bool IsUpcoming(DateOnly date, TimeOnly time, DateTime? utcNow = null)
    {
        var now = utcNow ?? DateTime.UtcNow;
        var currentDate = DateOnly.FromDateTime(now);
        var currentTime = TimeOnly.FromDateTime(now);
        return date > currentDate || (date == currentDate && time >= currentTime);
    }

    public static DateTime TruncateToSeconds(DateTime dt) =>
        new(dt.Year, dt.Month, dt.Day, dt.Hour, dt.Minute, dt.Second, dt.Kind);

    public static string GenerateId(string prefix, int maxLength)
    {
        var raw = $"{prefix}{Guid.NewGuid():N}";
        return raw.Length <= maxLength ? raw : raw[..maxLength];
    }

    public static bool IsAdmissionActive(Admission admission) =>
        admission.DischargeDate is null
        && !string.Equals(admission.AdmissionStatus, "Discharged", StringComparison.OrdinalIgnoreCase)
        && !string.Equals(admission.AdmissionStatus, "Cancelled", StringComparison.OrdinalIgnoreCase);

    public static async Task<VitalSignsHistoryResponse> GetPatientVitalSignsHistoryAsync(
        AppDbContext db,
        string patientNationalId,
        CancellationToken ct)
    {
        var rawVitals = await db.VitalSigns
            .AsNoTracking()
            .Where(v => v.NationalId == patientNationalId)
            .OrderByDescending(v => v.RecordedAt)
            .Select(v => new
            {
                v.RecordedAt,
                v.BloodPressure,
                v.OxygenSaturation,
                v.Temperature,
                v.Weight,
                v.HeartRate,
                v.RecordedBy,
                StaffFirst = v.RecordedByNavigation != null ? v.RecordedByNavigation.National.National.FirstName : null,
                StaffMiddle = v.RecordedByNavigation != null ? v.RecordedByNavigation.National.National.MiddleName : null,
                StaffLast = v.RecordedByNavigation != null ? v.RecordedByNavigation.National.National.LastName : null,
                v.TeleDeviceId,
                v.TeleReadingTime,
                DeviceModel = v.TelemetryReading != null ? v.TelemetryReading.Device.DeviceModel : null,
                TeleHr = v.TelemetryReading != null ? v.TelemetryReading.HeartRateBpm : null,
                TeleSpo2 = v.TelemetryReading != null ? v.TelemetryReading.SpO2Percentage : null,
                TeleEcg = v.TelemetryReading != null ? v.TelemetryReading.EcgRhythm : null
            })
            .ToListAsync(ct);

        var vitals = rawVitals.Select(v => new VitalSignDto(
            v.RecordedAt,
            v.TeleDeviceId.HasValue ? "Wearable" : "Staff",
            v.BloodPressure,
            v.OxygenSaturation,
            v.Temperature,
            v.Weight,
            v.HeartRate,
            v.RecordedBy,
            v.StaffFirst is not null
                ? FormatFullName(v.StaffFirst, v.StaffMiddle, v.StaffLast)
                : null,
            v.TeleDeviceId,
            v.TeleReadingTime,
            v.DeviceModel,
            v.TeleHr,
            v.TeleSpo2,
            v.TeleEcg)).ToList();

        var linkedKeys = vitals
            .Where(v => v.TeleDeviceId.HasValue && v.TeleReadingTime.HasValue)
            .Select(v => (v.TeleDeviceId!.Value, v.TeleReadingTime!.Value))
            .ToHashSet();

        var assignedRanges = await db.DeviceAssignments
            .AsNoTracking()
            .Where(da => da.NationalId == patientNationalId)
            .Select(da => new { da.DeviceId, da.IssuedDate, da.ReturnedDate })
            .ToListAsync(ct);

        var telemetryReadings = new List<TelemetryReadingDto>();
        if (assignedRanges.Count > 0)
        {
            var deviceIds = assignedRanges.Select(a => a.DeviceId).Distinct().ToList();
            var candidates = await db.TelemetryReadings
                .AsNoTracking()
                .Where(tr => deviceIds.Contains(tr.DeviceId))
                .Include(tr => tr.Device)
                .OrderByDescending(tr => tr.ReadingTime)
                .ToListAsync(ct);

            foreach (var tr in candidates)
            {
                if (linkedKeys.Contains((tr.DeviceId, tr.ReadingTime)))
                    continue;

                var readingDate = DateOnly.FromDateTime(tr.ReadingTime);
                var withinAssignment = assignedRanges.Any(a =>
                    a.DeviceId == tr.DeviceId
                    && readingDate >= a.IssuedDate
                    && (a.ReturnedDate is null || readingDate <= a.ReturnedDate.Value));

                if (!withinAssignment) continue;

                telemetryReadings.Add(new TelemetryReadingDto(
                    tr.DeviceId,
                    tr.Device.DeviceModel,
                    tr.Device.SerialCode,
                    tr.ReadingTime,
                    tr.HeartRateBpm,
                    tr.SpO2Percentage,
                    tr.EcgRhythm));
            }
        }

        return new VitalSignsHistoryResponse(patientNationalId, vitals, telemetryReadings);
    }

    public static int CalculateLengthOfStay(DateTime admissionDate, DateOnly? dischargeDate)
    {
        var start = DateOnly.FromDateTime(admissionDate);
        var end = dischargeDate ?? DateOnly.FromDateTime(DateTime.UtcNow);
        return Math.Max(0, end.DayNumber - start.DayNumber);
    }

    public static async Task<IReadOnlyList<PatientSearchItemDto>> SearchPatientsAsync(
        AppDbContext db,
        string? search,
        CancellationToken ct)
    {
        var query = db.Patients.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(p =>
                p.NationalId.Contains(term)
                || p.National.FirstName.Contains(term)
                || p.National.MiddleName.Contains(term)
                || p.National.LastName.Contains(term)
                || (p.National.Email != null && p.National.Email.Contains(term))
                || p.National.PersonPhones.Any(ph => ph.PhoneNo.Contains(term)));
        }

        var raw = await query
            .OrderBy(p => p.National.FirstName)
            .ThenBy(p => p.National.LastName)
            .Select(p => new
            {
                p.NationalId,
                p.National.FirstName,
                p.National.MiddleName,
                p.National.LastName,
                p.National.BirthDate,
                p.National.Gender,
                p.BloodType,
                Allergies = p.PatientAllergies.Select(a => a.Allergy).ToList(),
                p.EmergencyContactName,
                p.EmergencyContactPhone,
                p.EmergencyRelationship
            })
            .ToListAsync(ct);

        return raw.Select(p => new PatientSearchItemDto(
            p.NationalId,
            FormatFullName(p.FirstName, p.MiddleName, p.LastName),
            CalculateAge(p.BirthDate),
            p.Gender,
            p.BloodType,
            p.Allergies,
            p.EmergencyContactName,
            p.EmergencyContactPhone,
            p.EmergencyRelationship)).ToList();
    }

    public static async Task<IReadOnlyList<AdmissionDto>> GetAdmissionsAsync(
        AppDbContext db,
        bool activeOnly,
        CancellationToken ct)
    {
        var query = db.Admissions.AsNoTracking();
        if (activeOnly)
        {
            query = query.Where(a => a.DischargeDate == null
                && a.AdmissionStatus != "Discharged"
                && a.AdmissionStatus != "Cancelled");
        }

        var raw = await query
            .OrderByDescending(a => a.AdmissionDate)
            .Select(a => new
            {
                a.AdmissionId,
                a.PatientNationalId,
                PatFirst = a.PatientNational.National.FirstName,
                PatMiddle = a.PatientNational.National.MiddleName,
                PatLast = a.PatientNational.National.LastName,
                a.AdmittingDoctor,
                DocFirst = a.AdmittingDoctorNavigation.National.National.FirstName,
                DocMiddle = a.AdmittingDoctorNavigation.National.National.MiddleName,
                DocLast = a.AdmittingDoctorNavigation.National.National.LastName,
                a.AdmissionDate,
                a.DischargeDate,
                a.RoomBedNo,
                a.AdmissionStatus,
                a.Reason,
                a.DispatchId
            })
            .ToListAsync(ct);

        return raw.Select(a => new AdmissionDto(
            a.AdmissionId,
            a.PatientNationalId,
            FormatFullName(a.PatFirst, a.PatMiddle, a.PatLast),
            a.AdmittingDoctor,
            FormatFullName(a.DocFirst, a.DocMiddle, a.DocLast),
            a.AdmissionDate,
            a.DischargeDate,
            CalculateLengthOfStay(a.AdmissionDate, a.DischargeDate),
            a.RoomBedNo,
            a.AdmissionStatus,
            a.Reason,
            a.DispatchId)).ToList();
    }

    public static async Task<IReadOnlyList<TestOrderResultDto>> QueryTestOrdersAsync(
        AppDbContext db,
        Expression<Func<TestOrder, bool>> predicate,
        CancellationToken ct)
    {
        var raw = await db.TestOrders
            .AsNoTracking()
            .Where(predicate)
            .OrderByDescending(t => t.OrderDate)
            .Select(t => new
            {
                t.OrderNo,
                t.RecordId,
                t.TestId,
                t.Test.TestName,
                t.Test.Category,
                t.Test.SampleType,
                t.Test.NormalRange,
                t.OrderStatus,
                t.OrderDate,
                t.ResultValue,
                t.ResultNotes,
                t.ResultUploadDate,
                t.PerformedBy,
                PerfFirst = t.PerformedByNavigation != null ? t.PerformedByNavigation.National.National.FirstName : null,
                PerfMiddle = t.PerformedByNavigation != null ? t.PerformedByNavigation.National.National.MiddleName : null,
                PerfLast = t.PerformedByNavigation != null ? t.PerformedByNavigation.National.National.LastName : null
            })
            .ToListAsync(ct);

        return raw.Select(t => new TestOrderResultDto(
            t.OrderNo,
            t.RecordId,
            t.TestId,
            t.TestName,
            t.Category,
            t.SampleType,
            t.NormalRange,
            t.OrderStatus,
            t.OrderDate,
            t.ResultValue,
            t.ResultNotes,
            t.ResultUploadDate,
            t.PerformedBy,
            t.PerfFirst is not null ? FormatFullName(t.PerfFirst, t.PerfMiddle, t.PerfLast) : null)).ToList();
    }

    public static async Task<ServiceResult<Appointment>> BookAppointmentCoreAsync(
        AppDbContext db,
        string doctorNationalId,
        string patientNationalId,
        DateOnly apptDate,
        TimeOnly apptTime,
        string reason,
        CancellationToken ct)
    {
        if (!IsUpcoming(apptDate, apptTime))
            return ServiceResult<Appointment>.Fail(ServiceError.ValidationFailed, "Appointment date and time cannot be in the past.");

        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);

        var conflict = await ValidateAppointmentSlotAsync(db, null, doctorNationalId, patientNationalId, apptDate, apptTime, ct);
        if (conflict is not null)
            return ServiceResult<Appointment>.Fail(conflict.Error, conflict.Message!);

        var nextId = (await db.Appointments.MaxAsync(a => (long?)a.AppointmentId, ct) ?? 0) + 1;
        var entity = new Appointment
        {
            AppointmentId = nextId,
            AppointmentDate = apptDate,
            AppointmentTime = apptTime,
            ApptStatus = "Scheduled",
            Reason = reason.Trim(),
            PatientNationalId = patientNationalId,
            DoctorNationalId = doctorNationalId
        };

        db.Appointments.Add(entity);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        return ServiceResult<Appointment>.Ok(entity);
    }

    public static async Task<ServiceResult?> ValidateAppointmentSlotAsync(
        AppDbContext db,
        long? excludeAppointmentId,
        string doctorNationalId,
        string patientNationalId,
        DateOnly date,
        TimeOnly time,
        CancellationToken ct)
    {
        var doctorBusy = await db.Appointments.AnyAsync(a =>
            (excludeAppointmentId == null || a.AppointmentId != excludeAppointmentId.Value)
            && a.DoctorNationalId == doctorNationalId
            && a.AppointmentDate == date
            && a.AppointmentTime == time
            && a.ApptStatus == "Scheduled", ct);

        if (doctorBusy)
            return ServiceResult.Fail(ServiceError.Conflict, "The doctor already has a scheduled appointment at this date and time.");

        var patientBusy = await db.Appointments.AnyAsync(a =>
            (excludeAppointmentId == null || a.AppointmentId != excludeAppointmentId.Value)
            && a.PatientNationalId == patientNationalId
            && a.AppointmentDate == date
            && a.AppointmentTime == time
            && a.ApptStatus == "Scheduled", ct);

        if (patientBusy)
            return ServiceResult.Fail(ServiceError.Conflict, "The patient already has a scheduled appointment at this date and time.");

        return null;
    }
}

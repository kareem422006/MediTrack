using System.Data;
using System.Linq.Expressions;
using MediTrack.Common.Constants;
using MediTrack.Common.Dtos;
using MediTrack.Common.Results;
using MediTrack.Data;
using MediTrack.Data.Entities;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Common.Helpers;

/// <summary>
/// Shared clinical EF Core queries and appointment slot booking helpers used across Patients, Doctors, and Staff features.
/// </summary>
public static class ClinicalQueryHelpers
{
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
                ? DomainHelpers.BuildFullName(v.StaffFirst, v.StaffMiddle, v.StaffLast)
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
                || (p.National.MiddleName != null && p.National.MiddleName.Contains(term))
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
            DomainHelpers.BuildFullName(p.FirstName, p.MiddleName, p.LastName),
            DomainHelpers.CalculateAge(p.BirthDate),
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
                && a.AdmissionStatus != MediTrackConstants.AdmissionStatus.Discharged
                && a.AdmissionStatus != MediTrackConstants.AdmissionStatus.Cancelled);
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
            DomainHelpers.BuildFullName(a.PatFirst, a.PatMiddle, a.PatLast),
            a.AdmittingDoctor,
            DomainHelpers.BuildFullName(a.DocFirst, a.DocMiddle, a.DocLast),
            a.AdmissionDate,
            a.DischargeDate.HasValue ? DateOnly.FromDateTime(a.DischargeDate.Value) : null,
            DomainHelpers.CalculateLengthOfStay(a.AdmissionDate, a.DischargeDate),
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
            t.PerfFirst is not null ? DomainHelpers.BuildFullName(t.PerfFirst, t.PerfMiddle, t.PerfLast) : null)).ToList();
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
        if (!DomainHelpers.IsUpcoming(apptDate, apptTime))
            return ServiceResult<Appointment>.ValidationFailed("Appointment date and time cannot be in the past.");

        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);

        var conflict = await ValidateAppointmentSlotAsync(db, null, doctorNationalId, patientNationalId, apptDate, apptTime, ct);
        if (conflict is not null)
            return ServiceResult<Appointment>.FromError(conflict);

        var nextId = (await db.Appointments.MaxAsync(a => (long?)a.AppointmentId, ct) ?? 0) + 1;
        var entity = new Appointment
        {
            AppointmentId = nextId,
            AppointmentDate = apptDate,
            AppointmentTime = apptTime,
            ApptStatus = MediTrackConstants.AppointmentStatus.Scheduled,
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
            && a.ApptStatus == MediTrackConstants.AppointmentStatus.Scheduled, ct);

        if (doctorBusy)
            return ServiceResult.Conflict("The doctor already has a scheduled appointment at this date and time.");

        var patientBusy = await db.Appointments.AnyAsync(a =>
            (excludeAppointmentId == null || a.AppointmentId != excludeAppointmentId.Value)
            && a.PatientNationalId == patientNationalId
            && a.AppointmentDate == date
            && a.AppointmentTime == time
            && a.ApptStatus == MediTrackConstants.AppointmentStatus.Scheduled, ct);

        if (patientBusy)
            return ServiceResult.Conflict("The patient already has a scheduled appointment at this date and time.");

        return null;
    }
}

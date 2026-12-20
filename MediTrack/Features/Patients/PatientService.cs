using MediTrack.Common.Constants;
using MediTrack.Common.Dtos;
using MediTrack.Common.Helpers;
using MediTrack.Common.Results;
using MediTrack.Data;
using MediTrack.Features.Appointments;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Features.Patients;

/// <summary>
/// Patient-facing clinical self-service: doctor search, appointment booking/rescheduling/cancellation, and clinical history.
/// </summary>
public class PatientService(AppDbContext db)
{
    public async Task<ServiceResult<IReadOnlyList<PatientDoctorSearchItemDto>>> SearchDoctorsAsync(
        string? patientNationalId,
        string? specialization,
        int? deptId,
        string? departmentName,
        int? minFee,
        int? maxFee,
        string? search,
        CancellationToken ct)
    {
        var patientCheck = await EnsurePatientAsync(patientNationalId, ct);
        if (patientCheck is not null)
            return ServiceResult<IReadOnlyList<PatientDoctorSearchItemDto>>.FromError(patientCheck);

        if (minFee.HasValue && maxFee.HasValue && minFee.Value > maxFee.Value)
            return ServiceResult<IReadOnlyList<PatientDoctorSearchItemDto>>.ValidationFailed("minFee cannot exceed maxFee.");

        var query = db.Doctors
            .AsNoTracking()
            .Where(d => d.National.National.PersonAuth == null
                || d.National.National.PersonAuth.PasswordHash != null
                || d.National.National.PersonAuth.EmailConfirmed);

        if (!string.IsNullOrWhiteSpace(specialization))
        {
            var spec = specialization.Trim();
            query = query.Where(d => d.Specialization.Contains(spec));
        }

        if (deptId.HasValue)
            query = query.Where(d => d.National.DeptId == deptId.Value);

        if (!string.IsNullOrWhiteSpace(departmentName))
        {
            var dName = departmentName.Trim();
            query = query.Where(d => d.National.Dept != null && d.National.Dept.DeptName.Contains(dName));
        }

        if (minFee.HasValue)
            query = query.Where(d => d.ConsultationFee >= minFee.Value);

        if (maxFee.HasValue)
            query = query.Where(d => d.ConsultationFee <= maxFee.Value);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(d =>
                d.Specialization.Contains(term)
                || d.National.National.FirstName.Contains(term)
                || (d.National.National.MiddleName != null && d.National.National.MiddleName.Contains(term))
                || d.National.National.LastName.Contains(term)
                || (d.National.Dept != null && d.National.Dept.DeptName.Contains(term)));
        }

        var todayStart = DateOnly.FromDateTime(DateTime.UtcNow).ToDateTime(TimeOnly.MinValue);
        var raw = await query
            .OrderBy(d => d.ConsultationFee)
            .ThenBy(d => d.National.National.FirstName)
            .Select(d => new
            {
                d.NationalId,
                d.National.National.FirstName,
                d.National.National.MiddleName,
                d.National.National.LastName,
                d.Specialization,
                d.LicenseNo,
                d.ConsultationFee,
                d.National.DeptId,
                DeptName = d.National.Dept != null ? d.National.Dept.DeptName : null,
                Building = d.National.Dept != null ? (int?)d.National.Dept.Building : null,
                Floor = d.National.Dept != null ? (int?)d.National.Dept.Floor : null,
                DeptPhone = d.National.Dept != null ? d.National.Dept.PhoneNo : null,
                UpcomingShifts = d.National.Shifts
                    .Where(s => s.StartDatetime >= todayStart)
                    .OrderBy(s => s.StartDatetime)
                    .Select(s => new ShiftDto(
                        s.ShiftId,
                        DateOnly.FromDateTime(s.StartDatetime),
                        TimeOnly.FromDateTime(s.StartDatetime),
                        TimeOnly.FromDateTime(s.EndDatetime),
                        s.ShiftType))
                    .ToList()
            })
            .ToListAsync(ct);

        var items = raw.Select(d => new PatientDoctorSearchItemDto(
            d.NationalId,
            DomainHelpers.BuildFullName(d.FirstName, d.MiddleName, d.LastName),
            d.Specialization,
            d.LicenseNo,
            d.ConsultationFee,
            d.DeptId,
            d.DeptName,
            d.Building,
            d.Floor,
            d.DeptPhone,
            d.UpcomingShifts)).ToList();

        return ServiceResult<IReadOnlyList<PatientDoctorSearchItemDto>>.Ok(items);
    }

    public async Task<ServiceResult<PatientAppointmentDto>> BookAppointmentAsync(
        string? patientNationalId,
        BookOutpatientAppointmentRequest req,
        CancellationToken ct)
    {
        var patientCheck = await EnsurePatientAsync(patientNationalId, ct);
        if (patientCheck is not null)
            return ServiceResult<PatientAppointmentDto>.FromError(patientCheck);

        var doctorId = req.DoctorNationalId.Trim();
        var doctorInfo = await db.Doctors
            .AsNoTracking()
            .Where(d => d.NationalId == doctorId)
            .Select(d => new
            {
                d.NationalId,
                d.National.National.FirstName,
                d.National.National.MiddleName,
                d.National.National.LastName,
                d.Specialization,
                d.ConsultationFee,
                DeptName = d.National.Dept != null ? d.National.Dept.DeptName : null,
                PersonAuth = d.National.National.PersonAuth
            })
            .FirstOrDefaultAsync(ct);

        if (doctorInfo is null)
            return ServiceResult<PatientAppointmentDto>.NotFound("Doctor not found.");

        if (DomainHelpers.IsAccountDeactivated(doctorInfo.PersonAuth))
            return ServiceResult<PatientAppointmentDto>.ValidationFailed("Selected doctor account is deactivated.");

        var result = await ClinicalQueryHelpers.BookAppointmentCoreAsync(
            db,
            doctorId,
            patientNationalId!,
            req.AppointmentDate!.Value,
            req.AppointmentTime!.Value,
            req.Reason,
            ct);

        if (!result.IsSuccess)
            return ServiceResult<PatientAppointmentDto>.Fail(result.Error, result.Message!);

        var entity = result.Data!;

        return ServiceResult<PatientAppointmentDto>.Ok(new PatientAppointmentDto(
            entity.AppointmentId,
            entity.AppointmentDate,
            entity.AppointmentTime,
            entity.ApptStatus,
            entity.Reason,
            true,
            doctorInfo.NationalId,
            DomainHelpers.BuildFullName(doctorInfo.FirstName, doctorInfo.MiddleName, doctorInfo.LastName),
            doctorInfo.Specialization,
            doctorInfo.ConsultationFee,
            doctorInfo.DeptName));
    }

    public async Task<ServiceResult<IReadOnlyList<PatientAppointmentDto>>> GetAppointmentsAsync(
        string? patientNationalId,
        string? scope,
        string? status,
        CancellationToken ct)
    {
        var patientCheck = await EnsurePatientAsync(patientNationalId, ct);
        if (patientCheck is not null)
            return ServiceResult<IReadOnlyList<PatientAppointmentDto>>.FromError(patientCheck);

        var query = db.Appointments
            .AsNoTracking()
            .Where(a => a.PatientNationalId == patientNationalId);

        if (!string.IsNullOrWhiteSpace(status))
        {
            var sTrim = status.Trim();
            query = query.Where(a => a.ApptStatus == sTrim);
        }

        var raw = await query
            .Select(a => new
            {
                a.AppointmentId,
                a.AppointmentDate,
                a.AppointmentTime,
                a.ApptStatus,
                a.Reason,
                a.DoctorNationalId,
                DocFirst = a.DoctorNational.National.National.FirstName,
                DocMiddle = a.DoctorNational.National.National.MiddleName,
                DocLast = a.DoctorNational.National.National.LastName,
                a.DoctorNational.Specialization,
                a.DoctorNational.ConsultationFee,
                DeptName = a.DoctorNational.National.Dept != null ? a.DoctorNational.National.Dept.DeptName : null
            })
            .ToListAsync(ct);

        var utcNow = DateTime.UtcNow;
        var mapped = raw.Select(a => new PatientAppointmentDto(
            a.AppointmentId,
            a.AppointmentDate,
            a.AppointmentTime,
            a.ApptStatus,
            a.Reason,
            DomainHelpers.IsUpcoming(a.AppointmentDate, a.AppointmentTime, utcNow),
            a.DoctorNationalId,
            DomainHelpers.BuildFullName(a.DocFirst, a.DocMiddle, a.DocLast),
            a.Specialization,
            a.ConsultationFee,
            a.DeptName));

        var normalizedScope = scope?.Trim().ToLowerInvariant();
        var filtered = normalizedScope switch
        {
            "upcoming" => mapped.Where(a => a.IsUpcoming)
                .OrderBy(a => a.AppointmentDate).ThenBy(a => a.AppointmentTime).ToList(),
            "past" => mapped.Where(a => !a.IsUpcoming)
                .OrderByDescending(a => a.AppointmentDate).ThenByDescending(a => a.AppointmentTime).ToList(),
            _ => mapped.OrderByDescending(a => a.AppointmentDate).ThenByDescending(a => a.AppointmentTime).ToList()
        };

        return ServiceResult<IReadOnlyList<PatientAppointmentDto>>.Ok(filtered);
    }

    public async Task<ServiceResult> RescheduleAppointmentAsync(
        string? patientNationalId,
        long appointmentId,
        RescheduleAppointmentRequest req,
        CancellationToken ct)
    {
        var patientCheck = await EnsurePatientAsync(patientNationalId, ct);
        if (patientCheck is not null) return patientCheck;

        var appt = await db.Appointments.FirstOrDefaultAsync(a => a.AppointmentId == appointmentId, ct);
        if (appt is null)
            return ServiceResult.NotFound("Appointment not found.");

        if (appt.PatientNationalId != patientNationalId)
            return ServiceResult.Forbidden("You can only reschedule your own appointments.");

        if (!string.Equals(appt.ApptStatus, MediTrackConstants.AppointmentStatus.Scheduled, StringComparison.OrdinalIgnoreCase))
            return ServiceResult.ValidationFailed($"Only scheduled appointments can be rescheduled (current status: '{appt.ApptStatus}').");

        if (!DomainHelpers.IsUpcoming(appt.AppointmentDate, appt.AppointmentTime))
            return ServiceResult.ValidationFailed("Past appointments cannot be rescheduled.");

        var newDate = req.AppointmentDate!.Value;
        var newTime = req.AppointmentTime!.Value;
        if (!DomainHelpers.IsUpcoming(newDate, newTime))
            return ServiceResult.ValidationFailed("New appointment date and time cannot be in the past.");

        var conflict = await ClinicalQueryHelpers.ValidateAppointmentSlotAsync(
            db, appointmentId, appt.DoctorNationalId, patientNationalId!, newDate, newTime, ct);
        if (conflict is not null) return conflict;

        appt.AppointmentDate = newDate;
        appt.AppointmentTime = newTime;
        if (!string.IsNullOrWhiteSpace(req.Reason))
            appt.Reason = req.Reason.Trim();

        await db.SaveChangesAsync(ct);
        return ServiceResult.Ok("Appointment rescheduled.");
    }

    public async Task<ServiceResult> CancelAppointmentAsync(
        string? patientNationalId,
        long appointmentId,
        CancellationToken ct)
    {
        var patientCheck = await EnsurePatientAsync(patientNationalId, ct);
        if (patientCheck is not null) return patientCheck;

        var appt = await db.Appointments.FirstOrDefaultAsync(a => a.AppointmentId == appointmentId, ct);
        if (appt is null)
            return ServiceResult.NotFound("Appointment not found.");

        if (appt.PatientNationalId != patientNationalId)
            return ServiceResult.Forbidden("You can only cancel your own appointments.");

        if (!string.Equals(appt.ApptStatus, MediTrackConstants.AppointmentStatus.Scheduled, StringComparison.OrdinalIgnoreCase))
            return ServiceResult.ValidationFailed($"Only scheduled appointments can be cancelled (current status: '{appt.ApptStatus}').");

        if (!DomainHelpers.IsUpcoming(appt.AppointmentDate, appt.AppointmentTime))
            return ServiceResult.ValidationFailed("Past appointments cannot be cancelled.");

        appt.ApptStatus = MediTrackConstants.AppointmentStatus.Cancelled;
        await db.SaveChangesAsync(ct);
        return ServiceResult.Ok("Appointment cancelled.");
    }

    public async Task<ServiceResult<IReadOnlyList<PatientMedicalRecordDto>>> GetMedicalRecordsAsync(
        string? patientNationalId,
        CancellationToken ct)
    {
        var patientCheck = await EnsurePatientAsync(patientNationalId, ct);
        if (patientCheck is not null)
            return ServiceResult<IReadOnlyList<PatientMedicalRecordDto>>.FromError(patientCheck);

        var raw = await db.MedicalRecords
            .AsNoTracking()
            .Where(r => r.PatientNationalId == patientNationalId)
            .OrderByDescending(r => r.RecordDate)
            .Select(r => new
            {
                r.RecordId,
                r.RecordDate,
                r.LastUpdated,
                r.Diagnosis,
                r.Notes,
                Symptoms = r.MedicalRecordSymptoms.Select(s => s.Symptom).ToList(),
                r.DoctorNationalId,
                DocFirst = r.DoctorNational.National.National.FirstName,
                DocMiddle = r.DoctorNational.National.National.MiddleName,
                DocLast = r.DoctorNational.National.National.LastName,
                r.DoctorNational.Specialization,
                DeptName = r.DoctorNational.National.Dept != null ? r.DoctorNational.National.Dept.DeptName : null
            })
            .ToListAsync(ct);

        var list = raw.Select(r => new PatientMedicalRecordDto(
            r.RecordId,
            r.RecordDate,
            r.LastUpdated,
            r.Diagnosis,
            r.Notes,
            r.Symptoms,
            r.DoctorNationalId,
            DomainHelpers.BuildFullName(r.DocFirst, r.DocMiddle, r.DocLast),
            r.Specialization,
            r.DeptName)).ToList();

        return ServiceResult<IReadOnlyList<PatientMedicalRecordDto>>.Ok(list);
    }

    public async Task<ServiceResult<VitalSignsHistoryResponse>> GetVitalSignsAsync(
        string? patientNationalId,
        CancellationToken ct)
    {
        var patientCheck = await EnsurePatientAsync(patientNationalId, ct);
        if (patientCheck is not null)
            return ServiceResult<VitalSignsHistoryResponse>.FromError(patientCheck);

        var history = await ClinicalQueryHelpers.GetPatientVitalSignsHistoryAsync(db, patientNationalId!, ct);
        return ServiceResult<VitalSignsHistoryResponse>.Ok(history);
    }

    public async Task<ServiceResult<IReadOnlyList<PatientTestOrderDto>>> GetTestOrdersAsync(
        string? patientNationalId,
        string? status,
        CancellationToken ct)
    {
        var patientCheck = await EnsurePatientAsync(patientNationalId, ct);
        if (patientCheck is not null)
            return ServiceResult<IReadOnlyList<PatientTestOrderDto>>.FromError(patientCheck);

        var query = db.TestOrders
            .AsNoTracking()
            .Where(t => t.Record.PatientNationalId == patientNationalId);

        if (!string.IsNullOrWhiteSpace(status))
        {
            var sTrim = status.Trim();
            query = query.Where(t => t.OrderStatus == sTrim);
        }

        var raw = await query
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
                DocFirst = t.Record.DoctorNational.National.National.FirstName,
                DocMiddle = t.Record.DoctorNational.National.National.MiddleName,
                DocLast = t.Record.DoctorNational.National.National.LastName,
                PerfFirst = t.PerformedByNavigation != null ? t.PerformedByNavigation.National.National.FirstName : null,
                PerfMiddle = t.PerformedByNavigation != null ? t.PerformedByNavigation.National.National.MiddleName : null,
                PerfLast = t.PerformedByNavigation != null ? t.PerformedByNavigation.National.National.LastName : null
            })
            .ToListAsync(ct);

        var list = raw.Select(t => new PatientTestOrderDto(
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
            DomainHelpers.BuildFullName(t.DocFirst, t.DocMiddle, t.DocLast),
            t.PerfFirst is not null ? DomainHelpers.BuildFullName(t.PerfFirst, t.PerfMiddle, t.PerfLast) : null)).ToList();

        return ServiceResult<IReadOnlyList<PatientTestOrderDto>>.Ok(list);
    }

    public async Task<ServiceResult<IReadOnlyList<PatientPrescriptionDto>>> GetPrescriptionsAsync(
        string? patientNationalId,
        string? status,
        CancellationToken ct)
    {
        var patientCheck = await EnsurePatientAsync(patientNationalId, ct);
        if (patientCheck is not null)
            return ServiceResult<IReadOnlyList<PatientPrescriptionDto>>.FromError(patientCheck);

        var query = db.Prescriptions
            .AsNoTracking()
            .Where(rx => rx.Record.PatientNationalId == patientNationalId);

        if (!string.IsNullOrWhiteSpace(status))
        {
            var sTrim = status.Trim();
            query = query.Where(rx => rx.RxStatus == sTrim);
        }

        var raw = await query
            .OrderByDescending(rx => rx.Record.RecordDate)
            .Select(rx => new
            {
                rx.PrescriptionNo,
                rx.RecordId,
                rx.Record.RecordDate,
                rx.MedicationName,
                rx.Dosage,
                rx.Frequency,
                rx.Duration,
                rx.Quantity,
                rx.RxStatus,
                rx.DispensedDate,
                DispFirst = rx.DispensedByNavigation != null ? rx.DispensedByNavigation.National.National.FirstName : null,
                DispMiddle = rx.DispensedByNavigation != null ? rx.DispensedByNavigation.National.National.MiddleName : null,
                DispLast = rx.DispensedByNavigation != null ? rx.DispensedByNavigation.National.National.LastName : null,
                DocFirst = rx.Record.DoctorNational.National.National.FirstName,
                DocMiddle = rx.Record.DoctorNational.National.National.MiddleName,
                DocLast = rx.Record.DoctorNational.National.National.LastName
            })
            .ToListAsync(ct);

        var list = raw.Select(rx => new PatientPrescriptionDto(
            rx.PrescriptionNo,
            rx.RecordId,
            rx.RecordDate,
            rx.MedicationName,
            (double)rx.Dosage,
            rx.Frequency,
            rx.Duration,
            rx.Quantity,
            rx.RxStatus,
            rx.DispensedDate,
            rx.DispFirst is not null ? DomainHelpers.BuildFullName(rx.DispFirst, rx.DispMiddle, rx.DispLast) : null,
            DomainHelpers.BuildFullName(rx.DocFirst, rx.DocMiddle, rx.DocLast))).ToList();

        return ServiceResult<IReadOnlyList<PatientPrescriptionDto>>.Ok(list);
    }

    private async Task<ServiceResult?> EnsurePatientAsync(string? patientNationalId, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(patientNationalId))
            return ServiceResult.Unauthorized();

        var exists = await db.Patients.AnyAsync(p => p.NationalId == patientNationalId, ct);
        return exists
            ? null
            : ServiceResult.Forbidden("Patient profile not found.");
    }
}

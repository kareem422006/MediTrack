using System.Data;
using MediTrack.Common.Constants;
using MediTrack.Common.Dtos;
using MediTrack.Common.Helpers;
using MediTrack.Common.Results;
using MediTrack.Data;
using MediTrack.Data.Entities;
using MediTrack.Features.Auth;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Features.Appointments;

/// <summary>
/// Staff-managed outpatient appointment booking (via <c>sp_BookAppointment</c>), search, rescheduling, check-in, and cancellation.
/// </summary>
public class StaffAppointmentService(
    AppDbContext db,
    AccountGuardService guard)
{
    public async Task<ServiceResult<PagedResponse<OutpatientAppointmentDto>>> SearchAsync(
        string? callerNationalId,
        StaffAppointmentQuery query,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidStaffAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<PagedResponse<OutpatientAppointmentDto>>.FromError(guardError);

        if (query.FromDate.HasValue && query.ToDate.HasValue && query.FromDate > query.ToDate)
            return ServiceResult<PagedResponse<OutpatientAppointmentDto>>.ValidationFailed("fromDate cannot be after toDate.");

        var (page, pageSize) = DomainHelpers.NormalizePaging(query.Page, query.PageSize);

        var q = db.Appointments
            .AsNoTracking()
            .Include(a => a.PatientNational).ThenInclude(p => p.National)
            .Include(a => a.DoctorNational).ThenInclude(d => d.National).ThenInclude(e => e.National)
            .Include(a => a.DoctorNational).ThenInclude(d => d.National).ThenInclude(e => e.Dept)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.PatientNationalId))
        {
            var pid = query.PatientNationalId.Trim();
            q = q.Where(a => a.PatientNationalId == pid);
        }

        if (!string.IsNullOrWhiteSpace(query.DoctorNationalId))
        {
            var did = query.DoctorNationalId.Trim();
            q = q.Where(a => a.DoctorNationalId == did);
        }

        if (query.DeptId.HasValue)
            q = q.Where(a => a.DoctorNational.National.DeptId == query.DeptId.Value);

        if (query.Date.HasValue)
            q = q.Where(a => a.AppointmentDate == query.Date.Value);
        else
        {
            if (query.FromDate.HasValue)
                q = q.Where(a => a.AppointmentDate >= query.FromDate.Value);
            if (query.ToDate.HasValue)
                q = q.Where(a => a.AppointmentDate <= query.ToDate.Value);
        }

        if (!string.IsNullOrWhiteSpace(query.Status))
        {
            var status = query.Status.Trim();
            q = q.Where(a => a.ApptStatus == status);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            q = q.Where(a =>
                a.PatientNationalId.Contains(term) ||
                a.DoctorNationalId.Contains(term) ||
                a.Reason.Contains(term) ||
                a.PatientNational.National.FirstName.Contains(term) ||
                a.PatientNational.National.LastName.Contains(term) ||
                a.DoctorNational.National.National.FirstName.Contains(term) ||
                a.DoctorNational.National.National.LastName.Contains(term) ||
                a.DoctorNational.Specialization.Contains(term));
        }

        var totalCount = await q.CountAsync(ct);

        var rows = await q
            .OrderByDescending(a => a.AppointmentDate)
            .ThenBy(a => a.AppointmentTime)
            .ThenBy(a => a.AppointmentId)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        return ServiceResult<PagedResponse<OutpatientAppointmentDto>>.Ok(
            new PagedResponse<OutpatientAppointmentDto>(rows.Select(MapDto).ToList(), totalCount, page, pageSize));
    }

    public async Task<ServiceResult<OutpatientAppointmentDto>> GetByIdAsync(
        string? callerNationalId,
        long appointmentId,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidStaffAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<OutpatientAppointmentDto>.FromError(guardError);

        var dto = await LoadAppointmentDtoAsync(appointmentId, ct);
        return dto is null
            ? ServiceResult<OutpatientAppointmentDto>.NotFound($"Appointment {appointmentId} not found.")
            : ServiceResult<OutpatientAppointmentDto>.Ok(dto);
    }

    public async Task<ServiceResult<OutpatientAppointmentDto>> BookAppointmentAsync(
        string? callerNationalId,
        BookAppointmentRequest req,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidStaffAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<OutpatientAppointmentDto>.FromError(guardError);

        var patientIdParam = new SqlParameter("@PatientNationalId", SqlDbType.VarChar, 20) { Value = req.PatientNationalId.Trim() };
        var doctorIdParam = new SqlParameter("@DoctorNationalId", SqlDbType.VarChar, 20) { Value = req.DoctorNationalId.Trim() };
        var dateParam = new SqlParameter("@AppointmentDate", SqlDbType.Date) { Value = req.AppointmentDate!.Value.ToDateTime(TimeOnly.MinValue) };
        var timeParam = new SqlParameter("@AppointmentTime", SqlDbType.Time) { Value = req.AppointmentTime!.Value.ToTimeSpan() };
        var reasonParam = new SqlParameter("@Reason", SqlDbType.VarChar, 250) { Value = req.Reason.Trim() };
        var apptIdParam = new SqlParameter("@AppointmentId", SqlDbType.BigInt) { Direction = ParameterDirection.Output };

        try
        {
            await db.Database.ExecuteSqlRawAsync(
                "EXEC dbo.sp_BookAppointment @PatientNationalId, @DoctorNationalId, @AppointmentDate, @AppointmentTime, @Reason, @AppointmentId OUTPUT",
                [patientIdParam, doctorIdParam, dateParam, timeParam, reasonParam, apptIdParam],
                ct);
        }
        catch (SqlException ex) when (ex.Number is MediTrackConstants.SqlErrors.ShiftOrAppointmentNotFound
                                          or MediTrackConstants.SqlErrors.ShiftOrAppointmentValidation
                                          or MediTrackConstants.SqlErrors.ShiftOrAppointmentConflict)
        {
            return MapProcedureSqlError<OutpatientAppointmentDto>(ex);
        }

        if (apptIdParam.Value is null || apptIdParam.Value == DBNull.Value)
            return ServiceResult<OutpatientAppointmentDto>.ValidationFailed("Appointment could not be booked.");

        var appointmentId = Convert.ToInt64(apptIdParam.Value);
        var created = await LoadAppointmentDtoAsync(appointmentId, ct);
        return ServiceResult<OutpatientAppointmentDto>.Ok(created!, "Appointment booked successfully.");
    }

    public async Task<ServiceResult<OutpatientAppointmentDto>> RescheduleAsync(
        string? callerNationalId,
        long appointmentId,
        RescheduleAppointmentRequest req,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidStaffAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<OutpatientAppointmentDto>.FromError(guardError);

        var appointment = await db.Appointments.FirstOrDefaultAsync(a => a.AppointmentId == appointmentId, ct);
        if (appointment is null)
            return ServiceResult<OutpatientAppointmentDto>.NotFound($"Appointment {appointmentId} not found.");

        if (!string.Equals(appointment.ApptStatus, MediTrackConstants.AppointmentStatus.Scheduled, StringComparison.OrdinalIgnoreCase))
            return ServiceResult<OutpatientAppointmentDto>.Conflict(
                $"Only scheduled appointments can be rescheduled. Current status is '{appointment.ApptStatus}'.");

        var targetDoctorId = string.IsNullOrWhiteSpace(req.DoctorNationalId)
            ? appointment.DoctorNationalId
            : req.DoctorNationalId.Trim();

        if (string.Equals(targetDoctorId, appointment.PatientNationalId, StringComparison.Ordinal))
            return ServiceResult<OutpatientAppointmentDto>.ValidationFailed("A doctor cannot have an appointment with themselves.");

        if (!string.Equals(targetDoctorId, appointment.DoctorNationalId, StringComparison.Ordinal))
        {
            var doctor = await db.Doctors
                .AsNoTracking()
                .Include(d => d.National).ThenInclude(e => e.National).ThenInclude(p => p.PersonAuth)
                .FirstOrDefaultAsync(d => d.NationalId == targetDoctorId, ct);

            if (doctor is null)
                return ServiceResult<OutpatientAppointmentDto>.NotFound("Selected doctor not found.");

            if (DomainHelpers.IsAccountDeactivated(doctor.National.National.PersonAuth))
                return ServiceResult<OutpatientAppointmentDto>.ValidationFailed("Selected doctor account is deactivated.");
        }

        var newDate = req.AppointmentDate!.Value;
        var newTime = req.AppointmentTime!.Value;

        var doctorConflict = await db.Appointments.AnyAsync(a =>
            a.AppointmentId != appointmentId &&
            a.DoctorNationalId == targetDoctorId &&
            a.AppointmentDate == newDate &&
            a.AppointmentTime == newTime &&
            a.ApptStatus != MediTrackConstants.AppointmentStatus.Cancelled &&
            a.ApptStatus != MediTrackConstants.AppointmentStatus.Canceled, ct);

        if (doctorConflict)
            return ServiceResult<OutpatientAppointmentDto>.Conflict("Doctor already has an appointment at the requested date and time.");

        if (await HasActiveSurgeryConflictAsync(targetDoctorId, isDoctor: true, newDate, newTime, ct))
            return ServiceResult<OutpatientAppointmentDto>.Conflict("Doctor has a scheduled surgery during the requested date and time.");

        var patientConflict = await db.Appointments.AnyAsync(a =>
            a.AppointmentId != appointmentId &&
            a.PatientNationalId == appointment.PatientNationalId &&
            a.AppointmentDate == newDate &&
            a.AppointmentTime == newTime &&
            a.ApptStatus != MediTrackConstants.AppointmentStatus.Cancelled &&
            a.ApptStatus != MediTrackConstants.AppointmentStatus.Canceled, ct);

        if (patientConflict)
            return ServiceResult<OutpatientAppointmentDto>.Conflict("Patient already has an appointment at the requested date and time.");

        if (await HasActiveSurgeryConflictAsync(appointment.PatientNationalId, isDoctor: false, newDate, newTime, ct))
            return ServiceResult<OutpatientAppointmentDto>.Conflict("Patient has a scheduled surgery during the requested date and time.");

        appointment.DoctorNationalId = targetDoctorId;
        appointment.AppointmentDate = newDate;
        appointment.AppointmentTime = newTime;
        if (req.Reason is not null)
            appointment.Reason = req.Reason.Trim();

        await db.SaveChangesAsync(ct);

        var updated = await LoadAppointmentDtoAsync(appointmentId, ct);
        return ServiceResult<OutpatientAppointmentDto>.Ok(updated!, "Appointment rescheduled successfully.");
    }

    public async Task<ServiceResult<OutpatientAppointmentDto>> CheckInAsync(
        string? callerNationalId,
        long appointmentId,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidStaffAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<OutpatientAppointmentDto>.FromError(guardError);

        var appointment = await db.Appointments.FirstOrDefaultAsync(a => a.AppointmentId == appointmentId, ct);
        if (appointment is null)
            return ServiceResult<OutpatientAppointmentDto>.NotFound($"Appointment {appointmentId} not found.");

        if (string.Equals(appointment.ApptStatus, "Checked-In", StringComparison.OrdinalIgnoreCase))
            return ServiceResult<OutpatientAppointmentDto>.Conflict("Patient is already checked in for this appointment.");

        if (!string.Equals(appointment.ApptStatus, MediTrackConstants.AppointmentStatus.Scheduled, StringComparison.OrdinalIgnoreCase))
            return ServiceResult<OutpatientAppointmentDto>.Conflict(
                $"Only scheduled appointments can be checked in. Current status is '{appointment.ApptStatus}'.");

        appointment.ApptStatus = "Checked-In";
        await db.SaveChangesAsync(ct);

        var updated = await LoadAppointmentDtoAsync(appointmentId, ct);
        return ServiceResult<OutpatientAppointmentDto>.Ok(updated!, "Patient checked in successfully.");
    }

    public async Task<ServiceResult<OutpatientAppointmentDto>> CancelAsync(
        string? callerNationalId,
        long appointmentId,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidStaffAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<OutpatientAppointmentDto>.FromError(guardError);

        var appointment = await db.Appointments.FirstOrDefaultAsync(a => a.AppointmentId == appointmentId, ct);
        if (appointment is null)
            return ServiceResult<OutpatientAppointmentDto>.NotFound($"Appointment {appointmentId} not found.");

        if (DomainHelpers.IsCancelled(appointment.ApptStatus))
            return ServiceResult<OutpatientAppointmentDto>.Conflict("Appointment is already cancelled.");

        if (!string.Equals(appointment.ApptStatus, MediTrackConstants.AppointmentStatus.Scheduled, StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(appointment.ApptStatus, "Checked-In", StringComparison.OrdinalIgnoreCase))
        {
            return ServiceResult<OutpatientAppointmentDto>.Conflict(
                $"Cannot cancel an appointment with status '{appointment.ApptStatus}'.");
        }

        appointment.ApptStatus = MediTrackConstants.AppointmentStatus.Cancelled;
        await db.SaveChangesAsync(ct);

        var updated = await LoadAppointmentDtoAsync(appointmentId, ct);
        return ServiceResult<OutpatientAppointmentDto>.Ok(updated!, "Appointment cancelled successfully.");
    }

    private Task<bool> HasActiveSurgeryConflictAsync(
        string nationalId,
        bool isDoctor,
        DateOnly apptDate,
        TimeOnly apptTime,
        CancellationToken ct)
    {
        var moment = apptDate.ToDateTime(apptTime);
        var query = db.Surgeries
            .AsNoTracking()
            .Where(s =>
                s.SurgeryStatus != MediTrackConstants.SurgeryStatus.Cancelled &&
                s.SurgeryStatus != MediTrackConstants.SurgeryStatus.Canceled &&
                s.SurgeryStatus != MediTrackConstants.SurgeryStatus.Completed &&
                s.StartDatetime <= moment &&
                s.EndDatetime > moment);

        query = isDoctor
            ? query.Where(s => s.DoctorNationalId == nationalId)
            : query.Where(s => s.PatientNationalId == nationalId);

        return query.AnyAsync(ct);
    }

    private async Task<OutpatientAppointmentDto?> LoadAppointmentDtoAsync(long appointmentId, CancellationToken ct)
    {
        var appt = await db.Appointments
            .AsNoTracking()
            .Include(a => a.PatientNational).ThenInclude(p => p.National)
            .Include(a => a.DoctorNational).ThenInclude(d => d.National).ThenInclude(e => e.National)
            .Include(a => a.DoctorNational).ThenInclude(d => d.National).ThenInclude(e => e.Dept)
            .FirstOrDefaultAsync(a => a.AppointmentId == appointmentId, ct);

        return appt is null ? null : MapDto(appt);
    }

    private static OutpatientAppointmentDto MapDto(Appointment a) => new(
        a.AppointmentId,
        a.AppointmentDate,
        a.AppointmentTime,
        a.ApptStatus,
        a.Reason,
        a.PatientNationalId,
        DomainHelpers.BuildFullName(a.PatientNational.National),
        a.DoctorNationalId,
        DomainHelpers.BuildFullName(a.DoctorNational.National.National),
        a.DoctorNational.Specialization,
        a.DoctorNational.National.DeptId,
        a.DoctorNational.National.Dept?.DeptName,
        a.DoctorNational.ConsultationFee);

    private static ServiceResult<T> MapProcedureSqlError<T>(SqlException ex) => ex.Number switch
    {
        MediTrackConstants.SqlErrors.ShiftOrAppointmentNotFound => ServiceResult<T>.NotFound(ex.Message),
        MediTrackConstants.SqlErrors.ShiftOrAppointmentValidation => ServiceResult<T>.ValidationFailed(ex.Message),
        MediTrackConstants.SqlErrors.ShiftOrAppointmentConflict => ServiceResult<T>.Conflict(ex.Message),
        _ => ServiceResult<T>.ValidationFailed(ex.Message)
    };
}

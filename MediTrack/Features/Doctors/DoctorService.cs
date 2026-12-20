using System.Data;
using System.Text.Json;
using MediTrack.Common.Constants;
using MediTrack.Common.Dtos;
using MediTrack.Common.Helpers;
using MediTrack.Common.Results;
using MediTrack.Data;
using MediTrack.Data.Entities;
using MediTrack.Features.Appointments;
using MediTrack.Features.Auth;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace MediTrack.Features.Doctors;

/// <summary>
/// Doctor-facing service for profile, department head overview, appointments, patient records, test orders, prescriptions, admissions, and surgeries.
/// </summary>
public class DoctorService(AppDbContext db, PasswordService passwords)
{
    public async Task<ServiceResult<DoctorProfileResponse>> GetProfileAsync(string? doctorNationalId, CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null)
            return ServiceResult<DoctorProfileResponse>.FromError(doctorCheck);

        var id = doctorNationalId!;

        var data = await db.Doctors
            .AsNoTracking()
            .Where(d => d.NationalId == id)
            .Select(d => new
            {
                d.NationalId,
                d.LicenseNo,
                d.Specialization,
                d.ConsultationFee,
                Person = new
                {
                    d.National.National.Username,
                    d.National.National.Email,
                    d.National.National.FirstName,
                    d.National.National.MiddleName,
                    d.National.National.LastName,
                    d.National.National.Gender,
                    d.National.National.BirthDate,
                    d.National.National.Street,
                    d.National.National.City,
                    d.National.National.Governorate
                },
                Phones = d.National.National.PersonPhones.Select(p => p.PhoneNo).ToList(),
                d.National.HireDate,
                Dept = d.National.Dept != null ? new
                {
                    d.National.Dept.DeptId,
                    d.National.Dept.DeptName,
                    d.National.Dept.Building,
                    d.National.Dept.Floor,
                    d.National.Dept.PhoneNo,
                    d.National.Dept.HeadNationalId,
                    d.National.Dept.HeadStartDate
                } : null,
                HeadedDept = d.Department != null ? new
                {
                    d.Department.DeptId,
                    d.Department.DeptName,
                    d.Department.Building,
                    d.Department.Floor,
                    d.Department.PhoneNo,
                    d.Department.HeadStartDate
                } : null,
                Shifts = d.National.Shifts
                    .OrderBy(s => s.StartDatetime)
                    .Select(s => new ShiftDto(
                        s.ShiftId,
                        DateOnly.FromDateTime(s.StartDatetime),
                        TimeOnly.FromDateTime(s.StartDatetime),
                        TimeOnly.FromDateTime(s.EndDatetime),
                        s.ShiftType))
                    .ToList()
            })
            .FirstAsync(ct);

        DoctorDepartmentDto? department = null;
        if (data.Dept is not null)
        {
            department = new DoctorDepartmentDto(
                data.Dept.DeptId,
                data.Dept.DeptName,
                data.Dept.Building,
                data.Dept.Floor,
                data.Dept.PhoneNo,
                data.Dept.HeadNationalId == id,
                data.Dept.HeadNationalId == id ? data.Dept.HeadStartDate : null);
        }
        else if (data.HeadedDept is not null)
        {
            department = new DoctorDepartmentDto(
                data.HeadedDept.DeptId,
                data.HeadedDept.DeptName,
                data.HeadedDept.Building,
                data.HeadedDept.Floor,
                data.HeadedDept.PhoneNo,
                true,
                data.HeadedDept.HeadStartDate);
        }

        return ServiceResult<DoctorProfileResponse>.Ok(new DoctorProfileResponse(
            data.NationalId,
            data.Person.Username,
            data.Person.Email,
            data.Person.FirstName,
            data.Person.MiddleName,
            data.Person.LastName,
            data.Person.Gender,
            data.Person.BirthDate,
            data.Person.Street,
            data.Person.City,
            data.Person.Governorate,
            data.Phones,
            data.LicenseNo,
            data.Specialization,
            data.ConsultationFee,
            data.HireDate,
            department,
            data.Shifts));
    }

    public async Task<ServiceResult> UpdateContactAsync(
        string? doctorNationalId,
        UpdateDoctorContactRequest req,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null) return doctorCheck;

        var id = doctorNationalId!;
        var email = DomainHelpers.NormalizeEmail(req.Email);

        if (await db.People.AnyAsync(p => p.Email == email && p.NationalId != id, ct))
            return ServiceResult.Conflict("Email is already in use by another account.");

        var person = await db.People.FirstOrDefaultAsync(p => p.NationalId == id, ct);
        if (person is null)
            return ServiceResult.NotFound("Doctor profile not found.");

        person.Email = email;
        person.Street = req.Street.Trim();
        person.City = req.City.Trim();
        person.Governorate = req.Governorate.Trim();

        if (req.PhoneNumbers is not null)
        {
            var existingPhones = await db.PersonPhones
                .Where(pp => pp.NationalId == id)
                .ToListAsync(ct);
            db.PersonPhones.RemoveRange(existingPhones);

            foreach (var phone in req.PhoneNumbers.Select(p => p.Trim()).Distinct(StringComparer.Ordinal))
            {
                db.PersonPhones.Add(new PersonPhone
                {
                    NationalId = id,
                    PhoneNo = phone
                });
            }
        }

        await db.SaveChangesAsync(ct);
        return ServiceResult.Ok("Contact information updated.");
    }

    public async Task<ServiceResult> ChangePasswordAsync(
        string? doctorNationalId,
        ChangePasswordRequest req,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null) return doctorCheck;

        var auth = await db.PersonAuths.FirstOrDefaultAsync(pa => pa.NationalId == doctorNationalId, ct);
        if (auth?.PasswordHash is null || !passwords.Verify(auth.PasswordHash, req.CurrentPassword))
            return ServiceResult.ValidationFailed("Current password is incorrect.");

        auth.PasswordHash = passwords.Hash(req.NewPassword);
        await db.SaveChangesAsync(ct);
        return ServiceResult.Ok("Password updated.");
    }

    public async Task<ServiceResult<DepartmentHeadOverviewResponse>> GetDepartmentHeadOverviewAsync(
        string? doctorNationalId,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null)
            return ServiceResult<DepartmentHeadOverviewResponse>.FromError(doctorCheck);

        var dept = await db.Departments
            .AsNoTracking()
            .FirstOrDefaultAsync(d => d.HeadNationalId == doctorNationalId, ct);

        if (dept is null)
            return ServiceResult<DepartmentHeadOverviewResponse>.Forbidden("Only a department head can view department management data.");

        var rawPersonnel = await db.Employees
            .AsNoTracking()
            .Where(e => e.DeptId == dept.DeptId)
            .Select(e => new
            {
                e.NationalId,
                e.National.FirstName,
                e.National.MiddleName,
                e.National.LastName,
                e.National.Email,
                e.HireDate,
                IsDoctor = e.Doctor != null,
                Specialization = e.Doctor != null ? e.Doctor.Specialization : null,
                IsStaff = e.Staff != null,
                JobRole = e.Staff != null ? e.Staff.JobRole : null,
                IsAdmin = e.Admin != null,
                ShiftCount = e.Shifts.Count
            })
            .ToListAsync(ct);

        var personnel = rawPersonnel
            .Select(p =>
            {
                var role = p.IsDoctor ? MediTrackConstants.Roles.Doctor
                    : p.IsStaff ? MediTrackConstants.Roles.Staff
                    : p.IsAdmin ? MediTrackConstants.Roles.Admin
                    : "Employee";
                return new DepartmentPersonnelDto(
                    p.NationalId,
                    DomainHelpers.BuildFullName(p.FirstName, p.MiddleName, p.LastName),
                    p.Email,
                    role,
                    p.Specialization,
                    p.JobRole,
                    p.HireDate,
                    p.ShiftCount);
            })
            .OrderBy(p => p.Role)
            .ThenBy(p => p.FullName)
            .ToList();

        var operatingRooms = await db.OperatingRooms
            .AsNoTracking()
            .Where(or => or.DeptId == dept.DeptId)
            .OrderBy(or => or.OrName)
            .Select(or => new DoctorOperatingRoomDto(
                or.OrId,
                or.OrName,
                or.OrStatus,
                or.Floor,
                or.DeptId,
                dept.DeptName))
            .ToListAsync(ct);

        var deptDoctorIds = rawPersonnel.Where(p => p.IsDoctor).Select(p => p.NationalId).ToList();
        var deptOrIds = operatingRooms.Select(o => o.OrId).ToList();

        var appointmentStatuses = await db.Appointments
            .AsNoTracking()
            .Where(a => deptDoctorIds.Contains(a.DoctorNationalId))
            .Select(a => a.ApptStatus)
            .ToListAsync(ct);

        var activeAdmissions = await db.Admissions
            .AsNoTracking()
            .Where(a => deptDoctorIds.Contains(a.AdmittingDoctor)
                && a.DischargeDate == null
                && a.AdmissionStatus != MediTrackConstants.AdmissionStatus.Discharged
                && a.AdmissionStatus != MediTrackConstants.AdmissionStatus.Cancelled)
            .CountAsync(ct);

        var surgeryStatuses = await db.Surgeries
            .AsNoTracking()
            .Where(s => deptOrIds.Contains(s.OrId) || deptDoctorIds.Contains(s.DoctorNationalId))
            .Select(s => s.SurgeryStatus)
            .ToListAsync(ct);

        var summary = new DepartmentWorkloadSummaryDto(
            TotalPersonnel: personnel.Count,
            TotalDoctors: rawPersonnel.Count(p => p.IsDoctor),
            TotalStaff: rawPersonnel.Count(p => p.IsStaff),
            TotalOperatingRooms: operatingRooms.Count,
            AvailableOperatingRooms: operatingRooms.Count(o => string.Equals(o.OrStatus, MediTrackConstants.OperatingRoomStatus.Available, StringComparison.OrdinalIgnoreCase)),
            TotalAppointments: appointmentStatuses.Count,
            ScheduledAppointments: appointmentStatuses.Count(s => string.Equals(s, MediTrackConstants.AppointmentStatus.Scheduled, StringComparison.OrdinalIgnoreCase)),
            CompletedAppointments: appointmentStatuses.Count(s => string.Equals(s, MediTrackConstants.AppointmentStatus.Completed, StringComparison.OrdinalIgnoreCase)),
            ActiveAdmissions: activeAdmissions,
            TotalSurgeries: surgeryStatuses.Count,
            ScheduledSurgeries: surgeryStatuses.Count(s => string.Equals(s, MediTrackConstants.SurgeryStatus.Scheduled, StringComparison.OrdinalIgnoreCase)),
            InProgressSurgeries: surgeryStatuses.Count(s => string.Equals(s, MediTrackConstants.SurgeryStatus.InProgress, StringComparison.OrdinalIgnoreCase)),
            CompletedSurgeries: surgeryStatuses.Count(s => string.Equals(s, MediTrackConstants.SurgeryStatus.Completed, StringComparison.OrdinalIgnoreCase)),
            TotalShifts: rawPersonnel.Sum(p => p.ShiftCount));

        return ServiceResult<DepartmentHeadOverviewResponse>.Ok(new DepartmentHeadOverviewResponse(
            dept.DeptId,
            dept.DeptName,
            dept.Building,
            dept.Floor,
            dept.PhoneNo,
            dept.HeadStartDate,
            personnel,
            operatingRooms,
            summary));
    }

    public async Task<ServiceResult<IReadOnlyList<DoctorAppointmentDto>>> GetAppointmentsAsync(
        string? doctorNationalId,
        string? scope,
        string? status,
        DateOnly? date,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null)
            return ServiceResult<IReadOnlyList<DoctorAppointmentDto>>.FromError(doctorCheck);

        var query = db.Appointments
            .AsNoTracking()
            .Where(a => a.DoctorNationalId == doctorNationalId);

        if (date.HasValue)
            query = query.Where(a => a.AppointmentDate == date.Value);

        if (!string.IsNullOrWhiteSpace(status))
        {
            var trimmedStatus = status.Trim();
            query = query.Where(a => a.ApptStatus == trimmedStatus);
        }

        var raw = await query
            .Select(a => new
            {
                a.AppointmentId,
                a.AppointmentDate,
                a.AppointmentTime,
                a.ApptStatus,
                a.Reason,
                a.PatientNationalId,
                a.PatientNational.National.FirstName,
                a.PatientNational.National.MiddleName,
                a.PatientNational.National.LastName,
                a.PatientNational.National.BirthDate,
                a.PatientNational.National.Gender,
                a.PatientNational.BloodType,
                Phones = a.PatientNational.National.PersonPhones.Select(p => p.PhoneNo).ToList(),
                a.PatientNational.EmergencyContactName,
                a.PatientNational.EmergencyContactPhone,
                a.PatientNational.EmergencyRelationship
            })
            .ToListAsync(ct);

        var utcNow = DateTime.UtcNow;
        var mapped = raw.Select(a =>
        {
            var upcoming = DomainHelpers.IsUpcoming(a.AppointmentDate, a.AppointmentTime, utcNow);
            return new DoctorAppointmentDto(
                a.AppointmentId,
                a.AppointmentDate,
                a.AppointmentTime,
                a.ApptStatus,
                a.Reason,
                upcoming,
                new AppointmentPatientDto(
                    a.PatientNationalId,
                    DomainHelpers.BuildFullName(a.FirstName, a.MiddleName, a.LastName),
                    DomainHelpers.CalculateAge(a.BirthDate),
                    a.Gender,
                    a.BloodType,
                    a.Phones,
                    a.EmergencyContactName,
                    a.EmergencyContactPhone,
                    a.EmergencyRelationship));
        });

        var normalizedScope = scope?.Trim().ToLowerInvariant();
        var filtered = normalizedScope switch
        {
            "upcoming" => mapped.Where(a => a.IsUpcoming)
                .OrderBy(a => a.AppointmentDate).ThenBy(a => a.AppointmentTime).ToList(),
            "past" => mapped.Where(a => !a.IsUpcoming)
                .OrderByDescending(a => a.AppointmentDate).ThenByDescending(a => a.AppointmentTime).ToList(),
            _ => mapped.OrderByDescending(a => a.AppointmentDate).ThenByDescending(a => a.AppointmentTime).ToList()
        };

        return ServiceResult<IReadOnlyList<DoctorAppointmentDto>>.Ok(filtered);
    }

    public async Task<ServiceResult<DoctorAppointmentDto>> BookFollowUpAppointmentAsync(
        string? doctorNationalId,
        BookFollowUpAppointmentRequest req,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null)
            return ServiceResult<DoctorAppointmentDto>.FromError(doctorCheck);

        var patientId = req.PatientNationalId.Trim();
        var patientInfo = await db.Patients
            .AsNoTracking()
            .Where(p => p.NationalId == patientId)
            .Select(p => new
            {
                p.NationalId,
                p.National.FirstName,
                p.National.MiddleName,
                p.National.LastName,
                p.National.BirthDate,
                p.National.Gender,
                p.BloodType,
                Phones = p.National.PersonPhones.Select(ph => ph.PhoneNo).ToList(),
                p.EmergencyContactName,
                p.EmergencyContactPhone,
                p.EmergencyRelationship
            })
            .FirstOrDefaultAsync(ct);

        if (patientInfo is null)
            return ServiceResult<DoctorAppointmentDto>.NotFound("Patient not found.");

        var result = await ClinicalQueryHelpers.BookAppointmentCoreAsync(
            db,
            doctorNationalId!,
            patientId,
            req.AppointmentDate!.Value,
            req.AppointmentTime!.Value,
            req.Reason,
            ct);

        if (!result.IsSuccess)
            return ServiceResult<DoctorAppointmentDto>.Fail(result.Error, result.Message!);

        var entity = result.Data!;

        return ServiceResult<DoctorAppointmentDto>.Ok(new DoctorAppointmentDto(
            entity.AppointmentId,
            entity.AppointmentDate,
            entity.AppointmentTime,
            entity.ApptStatus,
            entity.Reason,
            true,
            new AppointmentPatientDto(
                patientInfo.NationalId,
                DomainHelpers.BuildFullName(patientInfo.FirstName, patientInfo.MiddleName, patientInfo.LastName),
                DomainHelpers.CalculateAge(patientInfo.BirthDate),
                patientInfo.Gender,
                patientInfo.BloodType,
                patientInfo.Phones,
                patientInfo.EmergencyContactName,
                patientInfo.EmergencyContactPhone,
                patientInfo.EmergencyRelationship)));
    }

    public async Task<ServiceResult> RescheduleAppointmentAsync(
        string? doctorNationalId,
        long appointmentId,
        RescheduleAppointmentRequest req,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null) return doctorCheck;

        var appt = await db.Appointments.FirstOrDefaultAsync(a => a.AppointmentId == appointmentId, ct);
        if (appt is null)
            return ServiceResult.NotFound("Appointment not found.");

        if (appt.DoctorNationalId != doctorNationalId)
            return ServiceResult.Forbidden("You can only reschedule your own appointments.");

        if (string.Equals(appt.ApptStatus, MediTrackConstants.AppointmentStatus.Completed, StringComparison.OrdinalIgnoreCase)
            || DomainHelpers.IsCancelled(appt.ApptStatus))
        {
            return ServiceResult.ValidationFailed($"Cannot reschedule an appointment with status '{appt.ApptStatus}'.");
        }

        var newDate = req.AppointmentDate!.Value;
        var newTime = req.AppointmentTime!.Value;
        if (!DomainHelpers.IsUpcoming(newDate, newTime))
            return ServiceResult.ValidationFailed("Rescheduled date and time cannot be in the past.");

        var conflict = await ClinicalQueryHelpers.ValidateAppointmentSlotAsync(
            db, appointmentId, doctorNationalId!, appt.PatientNationalId, newDate, newTime, ct);
        if (conflict is not null) return conflict;

        appt.AppointmentDate = newDate;
        appt.AppointmentTime = newTime;
        appt.ApptStatus = MediTrackConstants.AppointmentStatus.Scheduled;
        if (!string.IsNullOrWhiteSpace(req.Reason))
            appt.Reason = req.Reason.Trim();

        await db.SaveChangesAsync(ct);
        return ServiceResult.Ok("Appointment rescheduled.");
    }

    public async Task<ServiceResult> UpdateAppointmentStatusAsync(
        string? doctorNationalId,
        long appointmentId,
        UpdateAppointmentStatusRequest req,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null) return doctorCheck;

        if (!DomainHelpers.TryNormalizeStatus(req.Status, MediTrackConstants.AppointmentStatus.Allowed, out var normalizedStatus))
        {
            return ServiceResult.ValidationFailed(
                "Status must be one of: Scheduled, Completed, Cancelled, No-Show.");
        }

        var appt = await db.Appointments.FirstOrDefaultAsync(a => a.AppointmentId == appointmentId, ct);
        if (appt is null)
            return ServiceResult.NotFound("Appointment not found.");

        if (appt.DoctorNationalId != doctorNationalId)
            return ServiceResult.Forbidden("You can only update your own appointments.");

        appt.ApptStatus = normalizedStatus;
        await db.SaveChangesAsync(ct);
        return ServiceResult.Ok($"Appointment status updated to {normalizedStatus}.");
    }

    public async Task<ServiceResult<CompleteConsultationResponse>> CompleteConsultationAsync(
        string? doctorNationalId,
        CompleteConsultationRequest req,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null)
            return ServiceResult<CompleteConsultationResponse>.FromError(doctorCheck);

        var symptoms = NormalizeSymptoms(req.Symptoms);
        var symptomsJson = symptoms.Count > 0 ? JsonSerializer.Serialize(symptoms) : null;

        var testIdsJson = req.TestOrders is { Count: > 0 }
            ? JsonSerializer.Serialize(req.TestOrders.Select(t => t.TestId.Trim()).Distinct(StringComparer.OrdinalIgnoreCase))
            : null;

        var prescriptionsJson = req.Prescriptions is { Count: > 0 }
            ? JsonSerializer.Serialize(req.Prescriptions.Select(p => new
            {
                medicationName = p.MedicationName.Trim(),
                dosage = p.Dosage,
                frequency = p.Frequency.Trim(),
                duration = p.Duration.Trim(),
                quantity = p.Quantity
            }))
            : null;

        try
        {
            var conn = db.Database.GetDbConnection();
            var shouldClose = conn.State != ConnectionState.Open;
            if (shouldClose)
                await db.Database.OpenConnectionAsync(ct);

            try
            {
                await using var cmd = conn.CreateCommand();
                cmd.Transaction = db.Database.CurrentTransaction?.GetDbTransaction();
                cmd.CommandText = "dbo.sp_CompleteConsultation";
                cmd.CommandType = CommandType.StoredProcedure;

                cmd.Parameters.Add(new SqlParameter("@AppointmentId", SqlDbType.BigInt) { Value = req.AppointmentId });
                cmd.Parameters.Add(new SqlParameter("@Diagnosis", SqlDbType.VarChar, 500) { Value = req.Diagnosis.Trim() });
                cmd.Parameters.Add(new SqlParameter("@Notes", SqlDbType.VarChar, 500) { Value = (object?)DomainHelpers.TrimOrNull(req.Notes) ?? DBNull.Value });
                cmd.Parameters.Add(new SqlParameter("@DoctorNationalId", SqlDbType.VarChar, 20) { Value = doctorNationalId! });
                cmd.Parameters.Add(new SqlParameter("@RecordDate", SqlDbType.DateTime) { Value = (object?)req.RecordDate ?? DBNull.Value });
                cmd.Parameters.Add(new SqlParameter("@SymptomsJson", SqlDbType.NVarChar, -1) { Value = (object?)symptomsJson ?? DBNull.Value });
                cmd.Parameters.Add(new SqlParameter("@TestIdsJson", SqlDbType.NVarChar, -1) { Value = (object?)testIdsJson ?? DBNull.Value });
                cmd.Parameters.Add(new SqlParameter("@PrescriptionsJson", SqlDbType.NVarChar, -1) { Value = (object?)prescriptionsJson ?? DBNull.Value });

                await using var reader = await cmd.ExecuteReaderAsync(ct);
                if (!await reader.ReadAsync(ct))
                {
                    return ServiceResult<CompleteConsultationResponse>.ValidationFailed(
                        "Stored procedure did not return consultation completion output.");
                }

                var appointmentId = reader.GetInt64(reader.GetOrdinal("AppointmentId"));
                var apptStatus = reader.GetString(reader.GetOrdinal("ApptStatus"));
                var recordId = reader.GetString(reader.GetOrdinal("RecordId"));
                var patientNationalId = reader.GetString(reader.GetOrdinal("PatientNationalId"));
                var docId = reader.GetString(reader.GetOrdinal("DoctorNationalId"));
                var recordDate = reader.GetDateTime(reader.GetOrdinal("RecordDate"));
                var diagnosis = reader.GetString(reader.GetOrdinal("Diagnosis"));

                var rawOrders = new List<(string OrderNo, string RecordId, string TestId, string TestName, string OrderStatus, DateTime OrderDate)>();
                if (await reader.NextResultAsync(ct))
                {
                    while (await reader.ReadAsync(ct))
                    {
                        rawOrders.Add((
                            reader.GetString(reader.GetOrdinal("OrderNo")),
                            reader.GetString(reader.GetOrdinal("RecordId")),
                            reader.GetString(reader.GetOrdinal("TestId")),
                            reader.GetString(reader.GetOrdinal("TestName")),
                            reader.GetString(reader.GetOrdinal("OrderStatus")),
                            reader.GetDateTime(reader.GetOrdinal("OrderDate"))));
                    }
                }

                var prescriptions = new List<DoctorPrescriptionDto>();
                if (await reader.NextResultAsync(ct))
                {
                    while (await reader.ReadAsync(ct))
                    {
                        prescriptions.Add(new DoctorPrescriptionDto(
                            reader.GetString(reader.GetOrdinal("PrescriptionNo")),
                            reader.GetString(reader.GetOrdinal("RecordId")),
                            reader.GetString(reader.GetOrdinal("MedicationName")),
                            Convert.ToDouble(reader.GetValue(reader.GetOrdinal("Dosage"))),
                            reader.GetString(reader.GetOrdinal("Frequency")),
                            reader.GetString(reader.GetOrdinal("Duration")),
                            reader.GetInt32(reader.GetOrdinal("Quantity")),
                            reader.GetString(reader.GetOrdinal("RxStatus")),
                            null,
                            null));
                    }
                }

                await reader.DisposeAsync();

                var testMetaMap = rawOrders.Count > 0
                    ? await db.DiagnosticTests.AsNoTracking()
                        .Where(t => rawOrders.Select(o => o.TestId).Contains(t.TestId))
                        .ToDictionaryAsync(t => t.TestId, t => new { t.Category, t.SampleType, t.NormalRange }, ct)
                    : [];

                var testOrders = rawOrders
                    .Select(o =>
                    {
                        testMetaMap.TryGetValue(o.TestId, out var meta);
                        return new TestOrderResultDto(
                            o.OrderNo,
                            o.RecordId,
                            o.TestId,
                            o.TestName,
                            meta?.Category ?? string.Empty,
                            meta?.SampleType ?? string.Empty,
                            meta?.NormalRange ?? string.Empty,
                            o.OrderStatus,
                            o.OrderDate,
                            null,
                            null,
                            null,
                            null,
                            null);
                    })
                    .ToList();

                var medicalRecord = new MedicalRecordResponse(
                    recordId,
                    patientNationalId,
                    docId,
                    recordDate,
                    recordDate,
                    diagnosis,
                    DomainHelpers.TrimOrNull(req.Notes),
                    symptoms);

                return ServiceResult<CompleteConsultationResponse>.Ok(new CompleteConsultationResponse(
                    appointmentId,
                    apptStatus,
                    medicalRecord,
                    testOrders,
                    prescriptions));
            }
            finally
            {
                if (shouldClose)
                    await db.Database.CloseConnectionAsync();
            }
        }
        catch (SqlException ex) when (ex.Number is >= 50050 and <= 50062)
        {
            var err = ex.Number switch
            {
                50058 => ServiceError.NotFound,
                50059 => ServiceError.Forbidden,
                50061 => ServiceError.Conflict,
                _ => ServiceError.ValidationFailed
            };
            return ServiceResult<CompleteConsultationResponse>.Fail(err, ex.Message);
        }
    }

    public async Task<ServiceResult<IReadOnlyList<PatientSearchItemDto>>> SearchPatientsAsync(
        string? doctorNationalId,
        string? search,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null)
            return ServiceResult<IReadOnlyList<PatientSearchItemDto>>.FromError(doctorCheck);

        return ServiceResult<IReadOnlyList<PatientSearchItemDto>>.Ok(
            await ClinicalQueryHelpers.SearchPatientsAsync(db, search, ct));
    }

    public async Task<ServiceResult<PatientProfileDetailResponse>> GetPatientProfileAsync(
        string? doctorNationalId,
        string patientNationalId,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null)
            return ServiceResult<PatientProfileDetailResponse>.FromError(doctorCheck);

        var patientId = patientNationalId.Trim();
        var patient = await db.Patients
            .AsNoTracking()
            .Where(p => p.NationalId == patientId)
            .Select(p => new
            {
                p.NationalId,
                p.National.FirstName,
                p.National.MiddleName,
                p.National.LastName,
                p.National.BirthDate,
                p.National.Gender,
                p.BloodType,
                p.National.Email,
                p.National.Street,
                p.National.City,
                p.National.Governorate,
                Phones = p.National.PersonPhones.Select(ph => ph.PhoneNo).ToList(),
                p.EmergencyContactName,
                p.EmergencyContactPhone,
                p.EmergencyRelationship,
                Allergies = p.PatientAllergies.Select(a => a.Allergy).ToList(),
                InsuranceCompanyName = p.Company != null ? p.Company.CompanyName : null,
                p.PolicyNo,
                p.ExpiryDate
            })
            .FirstOrDefaultAsync(ct);

        if (patient is null)
            return ServiceResult<PatientProfileDetailResponse>.NotFound("Patient not found.");

        var rawRecords = await db.MedicalRecords
            .AsNoTracking()
            .Where(r => r.PatientNationalId == patientId)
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
                TestOrders = r.TestOrders.Select(t => new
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
                }).ToList(),
                Prescriptions = r.Prescriptions.Select(rx => new DoctorPrescriptionDto(
                    rx.PrescriptionNo,
                    rx.RecordId,
                    rx.MedicationName,
                    (double)rx.Dosage,
                    rx.Frequency,
                    rx.Duration,
                    rx.Quantity,
                    rx.RxStatus,
                    rx.DispensedBy,
                    rx.DispensedDate)).ToList()
            })
            .ToListAsync(ct);

        var records = rawRecords.Select(r => new ClinicalHistoryRecordDto(
            r.RecordId,
            r.RecordDate,
            r.LastUpdated,
            r.Diagnosis,
            r.Notes,
            r.Symptoms,
            r.DoctorNationalId,
            DomainHelpers.BuildFullName(r.DocFirst, r.DocMiddle, r.DocLast),
            r.TestOrders.Select(t => new TestOrderResultDto(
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
                t.PerfFirst is not null ? DomainHelpers.BuildFullName(t.PerfFirst, t.PerfMiddle, t.PerfLast) : null)).ToList(),
            r.Prescriptions)).ToList();

        var rawAdmissions = await db.Admissions
            .AsNoTracking()
            .Where(a => a.PatientNationalId == patientId)
            .OrderByDescending(a => a.AdmissionDate)
            .Select(a => new
            {
                a.AdmissionId,
                a.AdmissionDate,
                a.DischargeDate,
                a.AdmissionStatus,
                a.Reason,
                a.RoomBedNo,
                a.AdmittingDoctor,
                DocFirst = a.AdmittingDoctorNavigation.National.National.FirstName,
                DocMiddle = a.AdmittingDoctorNavigation.National.National.MiddleName,
                DocLast = a.AdmittingDoctorNavigation.National.National.LastName
            })
            .ToListAsync(ct);

        var admissions = rawAdmissions.Select(a => new ClinicalHistoryAdmissionDto(
            a.AdmissionId,
            a.AdmissionDate,
            a.DischargeDate.HasValue ? DateOnly.FromDateTime(a.DischargeDate.Value) : null,
            DomainHelpers.CalculateLengthOfStay(a.AdmissionDate, a.DischargeDate),
            a.AdmissionStatus,
            a.Reason,
            a.RoomBedNo,
            a.AdmittingDoctor,
            DomainHelpers.BuildFullName(a.DocFirst, a.DocMiddle, a.DocLast))).ToList();

        var rawSurgeries = await db.Surgeries
            .AsNoTracking()
            .Where(s => s.PatientNationalId == patientId)
            .OrderByDescending(s => s.StartDatetime)
            .Select(s => new
            {
                s.SurgeryId,
                s.ProcedureName,
                s.StartDatetime,
                s.EndDatetime,
                s.SurgeryStatus,
                s.OrId,
                s.Or.OrName,
                s.DoctorNationalId,
                DocFirst = s.DoctorNational.National.National.FirstName,
                DocMiddle = s.DoctorNational.National.National.MiddleName,
                DocLast = s.DoctorNational.National.National.LastName
            })
            .ToListAsync(ct);

        var surgeries = rawSurgeries.Select(s => new ClinicalHistorySurgeryDto(
            s.SurgeryId,
            s.ProcedureName,
            DateOnly.FromDateTime(s.StartDatetime),
            TimeOnly.FromDateTime(s.StartDatetime),
            TimeOnly.FromDateTime(s.EndDatetime),
            s.SurgeryStatus,
            s.OrId,
            s.OrName,
            s.DoctorNationalId,
            DomainHelpers.BuildFullName(s.DocFirst, s.DocMiddle, s.DocLast))).ToList();

        var rawAppointments = await db.Appointments
            .AsNoTracking()
            .Where(a => a.PatientNationalId == patientId)
            .OrderByDescending(a => a.AppointmentDate).ThenByDescending(a => a.AppointmentTime)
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
                DocLast = a.DoctorNational.National.National.LastName
            })
            .ToListAsync(ct);

        var appointments = rawAppointments.Select(a => new ClinicalHistoryAppointmentDto(
            a.AppointmentId,
            a.AppointmentDate,
            a.AppointmentTime,
            a.ApptStatus,
            a.Reason,
            a.DoctorNationalId,
            DomainHelpers.BuildFullName(a.DocFirst, a.DocMiddle, a.DocLast))).ToList();

        return ServiceResult<PatientProfileDetailResponse>.Ok(new PatientProfileDetailResponse(
            patient.NationalId,
            DomainHelpers.BuildFullName(patient.FirstName, patient.MiddleName, patient.LastName),
            patient.BirthDate,
            DomainHelpers.CalculateAge(patient.BirthDate),
            patient.Gender,
            patient.BloodType,
            patient.Email,
            patient.Street,
            patient.City,
            patient.Governorate,
            patient.Phones,
            patient.EmergencyContactName,
            patient.EmergencyContactPhone,
            patient.EmergencyRelationship,
            patient.Allergies,
            patient.InsuranceCompanyName,
            patient.PolicyNo,
            patient.ExpiryDate,
            records,
            admissions,
            surgeries,
            appointments));
    }

    public async Task<ServiceResult<VitalSignsHistoryResponse>> GetPatientVitalSignsAsync(
        string? doctorNationalId,
        string patientNationalId,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null)
            return ServiceResult<VitalSignsHistoryResponse>.FromError(doctorCheck);

        var patientId = patientNationalId.Trim();
        if (!await db.Patients.AnyAsync(p => p.NationalId == patientId, ct))
            return ServiceResult<VitalSignsHistoryResponse>.NotFound("Patient not found.");

        return ServiceResult<VitalSignsHistoryResponse>.Ok(
            await ClinicalQueryHelpers.GetPatientVitalSignsHistoryAsync(db, patientId, ct));
    }

    public async Task<ServiceResult<MedicalRecordResponse>> CreateMedicalRecordAsync(
        string? doctorNationalId,
        CreateMedicalRecordRequest req,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null)
            return ServiceResult<MedicalRecordResponse>.FromError(doctorCheck);

        var patientId = req.PatientNationalId.Trim();
        if (!await db.Patients.AnyAsync(p => p.NationalId == patientId, ct))
            return ServiceResult<MedicalRecordResponse>.NotFound("Patient not found.");

        var now = DateTime.UtcNow;
        var recordId = DomainHelpers.GenerateId("MR-", 32);
        var record = new MedicalRecord
        {
            RecordId = recordId,
            PatientNationalId = patientId,
            DoctorNationalId = doctorNationalId!,
            RecordDate = req.RecordDate ?? now,
            LastUpdated = now,
            Diagnosis = req.Diagnosis.Trim(),
            Notes = DomainHelpers.TrimOrNull(req.Notes)
        };

        db.MedicalRecords.Add(record);

        var symptoms = NormalizeSymptoms(req.Symptoms);
        foreach (var symptom in symptoms)
        {
            db.MedicalRecordSymptoms.Add(new MedicalRecordSymptom
            {
                RecordId = recordId,
                Symptom = symptom
            });
        }

        await db.SaveChangesAsync(ct);

        return ServiceResult<MedicalRecordResponse>.Ok(new MedicalRecordResponse(
            record.RecordId,
            record.PatientNationalId,
            record.DoctorNationalId,
            record.RecordDate,
            record.LastUpdated,
            record.Diagnosis,
            record.Notes,
            symptoms));
    }

    public async Task<ServiceResult<MedicalRecordResponse>> UpdateMedicalRecordAsync(
        string? doctorNationalId,
        string recordId,
        UpdateMedicalRecordRequest req,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null)
            return ServiceResult<MedicalRecordResponse>.FromError(doctorCheck);

        var record = await db.MedicalRecords
            .Include(r => r.MedicalRecordSymptoms)
            .FirstOrDefaultAsync(r => r.RecordId == recordId, ct);

        if (record is null)
            return ServiceResult<MedicalRecordResponse>.NotFound("Medical record not found.");

        if (record.DoctorNationalId != doctorNationalId)
            return ServiceResult<MedicalRecordResponse>.Forbidden("You can only update medical records you created.");

        record.Diagnosis = req.Diagnosis.Trim();
        record.Notes = DomainHelpers.TrimOrNull(req.Notes);
        if (req.RecordDate.HasValue)
            record.RecordDate = req.RecordDate.Value;
        record.LastUpdated = DateTime.UtcNow;

        List<string> symptoms;
        if (req.Symptoms is not null)
        {
            db.MedicalRecordSymptoms.RemoveRange(record.MedicalRecordSymptoms);
            symptoms = NormalizeSymptoms(req.Symptoms);
            foreach (var symptom in symptoms)
            {
                db.MedicalRecordSymptoms.Add(new MedicalRecordSymptom
                {
                    RecordId = record.RecordId,
                    Symptom = symptom
                });
            }
        }
        else
        {
            symptoms = record.MedicalRecordSymptoms.Select(s => s.Symptom).ToList();
        }

        await db.SaveChangesAsync(ct);

        return ServiceResult<MedicalRecordResponse>.Ok(new MedicalRecordResponse(
            record.RecordId,
            record.PatientNationalId,
            record.DoctorNationalId,
            record.RecordDate,
            record.LastUpdated,
            record.Diagnosis,
            record.Notes,
            symptoms));
    }

    public async Task<ServiceResult<IReadOnlyList<DoctorDiagnosticTestDto>>> GetDiagnosticTestsAsync(
        string? doctorNationalId,
        string? search,
        string? category,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null)
            return ServiceResult<IReadOnlyList<DoctorDiagnosticTestDto>>.FromError(doctorCheck);

        var query = db.DiagnosticTests.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(t => t.TestName.Contains(term) || t.TestId.Contains(term));
        }

        if (!string.IsNullOrWhiteSpace(category))
        {
            var cat = category.Trim();
            query = query.Where(t => t.Category.Contains(cat));
        }

        var tests = await query
            .OrderBy(t => t.Category)
            .ThenBy(t => t.TestName)
            .Select(t => new DoctorDiagnosticTestDto(t.TestId, t.TestName, t.Category, t.SampleType, t.NormalRange, (double)t.Price))
            .ToListAsync(ct);

        return ServiceResult<IReadOnlyList<DoctorDiagnosticTestDto>>.Ok(tests);
    }

    public async Task<ServiceResult<TestOrderResultDto>> CreateTestOrderAsync(
        string? doctorNationalId,
        string recordId,
        CreateTestOrderRequest req,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null)
            return ServiceResult<TestOrderResultDto>.FromError(doctorCheck);

        var record = await db.MedicalRecords.FirstOrDefaultAsync(r => r.RecordId == recordId, ct);
        if (record is null)
            return ServiceResult<TestOrderResultDto>.NotFound("Medical record not found.");

        if (record.DoctorNationalId != doctorNationalId)
            return ServiceResult<TestOrderResultDto>.Forbidden("You can only order diagnostic tests under your own medical records.");

        var testId = req.TestId.Trim();
        var test = await db.DiagnosticTests.AsNoTracking().FirstOrDefaultAsync(t => t.TestId == testId, ct);
        if (test is null)
            return ServiceResult<TestOrderResultDto>.NotFound("Diagnostic test not found in catalog.");

        var orderNo = DomainHelpers.GenerateId("TO-", 20);
        var order = new TestOrder
        {
            OrderNo = orderNo,
            RecordId = record.RecordId,
            TestId = test.TestId,
            OrderStatus = MediTrackConstants.TestOrderStatus.Pending,
            OrderDate = req.OrderDate ?? DateTime.UtcNow
        };

        db.TestOrders.Add(order);
        await db.SaveChangesAsync(ct);

        return ServiceResult<TestOrderResultDto>.Ok(new TestOrderResultDto(
            order.OrderNo,
            order.RecordId,
            test.TestId,
            test.TestName,
            test.Category,
            test.SampleType,
            test.NormalRange,
            order.OrderStatus,
            order.OrderDate,
            order.ResultValue,
            order.ResultNotes,
            order.ResultUploadDate,
            order.PerformedBy,
            null));
    }

    public async Task<ServiceResult> CancelTestOrderAsync(
        string? doctorNationalId,
        string recordId,
        string orderNo,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null) return doctorCheck;

        var order = await db.TestOrders
            .Include(t => t.Record)
            .FirstOrDefaultAsync(t => t.RecordId == recordId && t.OrderNo == orderNo, ct);

        if (order is null)
            return ServiceResult.NotFound("Test order not found.");

        if (order.Record.DoctorNationalId != doctorNationalId)
            return ServiceResult.Forbidden("You can only cancel test orders on your own medical records.");

        if (!string.Equals(order.OrderStatus, MediTrackConstants.TestOrderStatus.Pending, StringComparison.OrdinalIgnoreCase))
            return ServiceResult.ValidationFailed($"Only pending test orders can be cancelled (current status: '{order.OrderStatus}').");

        order.OrderStatus = "Cancelled";
        await db.SaveChangesAsync(ct);
        return ServiceResult.Ok("Test order cancelled.");
    }

    public async Task<ServiceResult<IReadOnlyList<TestOrderResultDto>>> GetPatientTestResultsAsync(
        string? doctorNationalId,
        string patientNationalId,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null)
            return ServiceResult<IReadOnlyList<TestOrderResultDto>>.FromError(doctorCheck);

        var patientId = patientNationalId.Trim();
        if (!await db.Patients.AnyAsync(p => p.NationalId == patientId, ct))
            return ServiceResult<IReadOnlyList<TestOrderResultDto>>.NotFound("Patient not found.");

        return ServiceResult<IReadOnlyList<TestOrderResultDto>>.Ok(
            await ClinicalQueryHelpers.QueryTestOrdersAsync(db, t => t.Record.PatientNationalId == patientId, ct));
    }

    public async Task<ServiceResult<IReadOnlyList<TestOrderResultDto>>> GetRecordTestResultsAsync(
        string? doctorNationalId,
        string recordId,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null)
            return ServiceResult<IReadOnlyList<TestOrderResultDto>>.FromError(doctorCheck);

        if (!await db.MedicalRecords.AnyAsync(r => r.RecordId == recordId, ct))
            return ServiceResult<IReadOnlyList<TestOrderResultDto>>.NotFound("Medical record not found.");

        return ServiceResult<IReadOnlyList<TestOrderResultDto>>.Ok(
            await ClinicalQueryHelpers.QueryTestOrdersAsync(db, t => t.RecordId == recordId, ct));
    }

    public async Task<ServiceResult<DoctorPrescriptionDto>> CreatePrescriptionAsync(
        string? doctorNationalId,
        string recordId,
        CreatePrescriptionRequest req,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null)
            return ServiceResult<DoctorPrescriptionDto>.FromError(doctorCheck);

        var record = await db.MedicalRecords.FirstOrDefaultAsync(r => r.RecordId == recordId, ct);
        if (record is null)
            return ServiceResult<DoctorPrescriptionDto>.NotFound("Medical record not found.");

        if (record.DoctorNationalId != doctorNationalId)
            return ServiceResult<DoctorPrescriptionDto>.Forbidden("You can only write prescriptions under your own medical records.");

        var status = string.IsNullOrWhiteSpace(req.RxStatus) ? MediTrackConstants.PrescriptionStatus.Active : req.RxStatus.Trim();
        if (string.Equals(status, MediTrackConstants.PrescriptionStatus.Dispensed, StringComparison.OrdinalIgnoreCase)
            || string.Equals(status, MediTrackConstants.PrescriptionStatus.Cancelled, StringComparison.OrdinalIgnoreCase))
        {
            return ServiceResult<DoctorPrescriptionDto>.ValidationFailed("New prescriptions cannot be created as Dispensed or Cancelled.");
        }

        var rx = new Prescription
        {
            PrescriptionNo = DomainHelpers.GenerateId(MediTrackConstants.IdFormats.PrescriptionPrefix, 24),
            RecordId = record.RecordId,
            MedicationName = req.MedicationName.Trim(),
            Dosage = (decimal)req.Dosage,
            Frequency = req.Frequency.Trim(),
            Duration = req.Duration.Trim(),
            Quantity = req.Quantity,
            RxStatus = status
        };

        db.Prescriptions.Add(rx);
        await db.SaveChangesAsync(ct);

        return ServiceResult<DoctorPrescriptionDto>.Ok(new DoctorPrescriptionDto(
            rx.PrescriptionNo,
            rx.RecordId,
            rx.MedicationName,
            (double)rx.Dosage,
            rx.Frequency,
            rx.Duration,
            rx.Quantity,
            rx.RxStatus,
            rx.DispensedBy,
            rx.DispensedDate));
    }

    public async Task<ServiceResult<DoctorPrescriptionDto>> UpdatePrescriptionAsync(
        string? doctorNationalId,
        string recordId,
        string prescriptionNo,
        UpdatePrescriptionRequest req,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null)
            return ServiceResult<DoctorPrescriptionDto>.FromError(doctorCheck);

        var rx = await db.Prescriptions
            .Include(p => p.Record)
            .FirstOrDefaultAsync(p => p.RecordId == recordId && p.PrescriptionNo == prescriptionNo, ct);

        if (rx is null)
            return ServiceResult<DoctorPrescriptionDto>.NotFound("Prescription not found.");

        if (rx.Record.DoctorNationalId != doctorNationalId)
            return ServiceResult<DoctorPrescriptionDto>.Forbidden("You can only modify prescriptions on your own medical records.");

        if (IsDispensedOrCancelled(rx))
            return ServiceResult<DoctorPrescriptionDto>.ValidationFailed($"Cannot modify a prescription that is already '{rx.RxStatus}' or dispensed.");

        rx.MedicationName = req.MedicationName.Trim();
        rx.Dosage = (decimal)req.Dosage;
        rx.Frequency = req.Frequency.Trim();
        rx.Duration = req.Duration.Trim();
        rx.Quantity = req.Quantity;

        if (!string.IsNullOrWhiteSpace(req.RxStatus))
        {
            var status = req.RxStatus.Trim();
            if (string.Equals(status, MediTrackConstants.PrescriptionStatus.Dispensed, StringComparison.OrdinalIgnoreCase))
                return ServiceResult<DoctorPrescriptionDto>.ValidationFailed("Doctors cannot mark a prescription as Dispensed.");
            rx.RxStatus = status;
        }

        await db.SaveChangesAsync(ct);

        return ServiceResult<DoctorPrescriptionDto>.Ok(new DoctorPrescriptionDto(
            rx.PrescriptionNo,
            rx.RecordId,
            rx.MedicationName,
            (double)rx.Dosage,
            rx.Frequency,
            rx.Duration,
            rx.Quantity,
            rx.RxStatus,
            rx.DispensedBy,
            rx.DispensedDate));
    }

    public async Task<ServiceResult> CancelPrescriptionAsync(
        string? doctorNationalId,
        string recordId,
        string prescriptionNo,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null) return doctorCheck;

        var rx = await db.Prescriptions
            .Include(p => p.Record)
            .FirstOrDefaultAsync(p => p.RecordId == recordId && p.PrescriptionNo == prescriptionNo, ct);

        if (rx is null)
            return ServiceResult.NotFound("Prescription not found.");

        if (rx.Record.DoctorNationalId != doctorNationalId)
            return ServiceResult.Forbidden("You can only cancel prescriptions on your own medical records.");

        if (IsDispensedOrCancelled(rx))
            return ServiceResult.ValidationFailed($"Cannot cancel a prescription that is already '{rx.RxStatus}' or dispensed.");

        rx.RxStatus = MediTrackConstants.PrescriptionStatus.Cancelled;
        await db.SaveChangesAsync(ct);
        return ServiceResult.Ok("Prescription cancelled.");
    }

    public async Task<ServiceResult<IReadOnlyList<AmbulanceDispatchDto>>> GetAmbulanceDispatchesAsync(
        string? doctorNationalId,
        bool onlyUnadmitted,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null)
            return ServiceResult<IReadOnlyList<AmbulanceDispatchDto>>.FromError(doctorCheck);

        var query = db.AmbulanceDispatches.AsNoTracking();
        if (onlyUnadmitted)
            query = query.Where(d => d.Admission == null);

        var raw = await query
            .OrderByDescending(d => d.DispatchTime)
            .Select(d => new
            {
                d.DispatchId,
                d.AlertId,
                d.Alert.PatientNationalId,
                PatFirst = d.Alert.PatientNational.National.FirstName,
                PatMiddle = d.Alert.PatientNational.National.MiddleName,
                PatLast = d.Alert.PatientNational.National.LastName,
                d.VehiclePlate,
                d.DispatchTime,
                d.DispatchStatus,
                d.GpsLatitude,
                d.GpsLongitude,
                d.DispatchedBy,
                IsAdmitted = d.Admission != null
            })
            .ToListAsync(ct);

        var list = raw.Select(d => new AmbulanceDispatchDto(
            d.DispatchId,
            d.AlertId,
            d.PatientNationalId,
            DomainHelpers.BuildFullName(d.PatFirst, d.PatMiddle, d.PatLast),
            d.VehiclePlate,
            d.DispatchTime,
            d.DispatchStatus,
            d.GpsLatitude,
            d.GpsLongitude,
            d.DispatchedBy,
            d.IsAdmitted)).ToList();

        return ServiceResult<IReadOnlyList<AmbulanceDispatchDto>>.Ok(list);
    }

    public async Task<ServiceResult<IReadOnlyList<AdmissionDto>>> GetAdmissionsAsync(
        string? doctorNationalId,
        bool activeOnly,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null)
            return ServiceResult<IReadOnlyList<AdmissionDto>>.FromError(doctorCheck);

        return ServiceResult<IReadOnlyList<AdmissionDto>>.Ok(
            await ClinicalQueryHelpers.GetAdmissionsAsync(db, activeOnly, ct));
    }

    public async Task<ServiceResult<AdmissionDto>> GetAdmissionAsync(
        string? doctorNationalId,
        string admissionId,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null)
            return ServiceResult<AdmissionDto>.FromError(doctorCheck);

        var dto = await LoadAdmissionDtoAsync(admissionId, ct);
        return dto is null
            ? ServiceResult<AdmissionDto>.NotFound("Admission not found.")
            : ServiceResult<AdmissionDto>.Ok(dto);
    }

    public async Task<ServiceResult<AdmissionDto>> CreateAdmissionAsync(
        string? doctorNationalId,
        CreateAdmissionRequest req,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null)
            return ServiceResult<AdmissionDto>.FromError(doctorCheck);

        var patientId = req.PatientNationalId.Trim();
        if (!await db.Patients.AnyAsync(p => p.NationalId == patientId, ct))
            return ServiceResult<AdmissionDto>.NotFound("Patient not found.");

        if (req.DispatchId.HasValue)
        {
            var dispatch = await db.AmbulanceDispatches
                .AsNoTracking()
                .Where(d => d.DispatchId == req.DispatchId.Value)
                .Select(d => new
                {
                    d.DispatchId,
                    d.Alert.PatientNationalId,
                    HasAdmission = d.Admission != null
                })
                .FirstOrDefaultAsync(ct);

            if (dispatch is null)
                return ServiceResult<AdmissionDto>.NotFound("Ambulance dispatch not found.");

            if (dispatch.PatientNationalId != patientId)
                return ServiceResult<AdmissionDto>.ValidationFailed("Ambulance dispatch does not belong to the specified patient.");

            if (dispatch.HasAdmission)
                return ServiceResult<AdmissionDto>.Conflict("This ambulance dispatch is already linked to an admission.");
        }

        if (req.RoomBedNo.HasValue)
        {
            if (await IsBedOccupiedAsync(req.RoomBedNo.Value, excludeAdmissionId: null, ct))
                return ServiceResult<AdmissionDto>.Conflict($"Room/bed {req.RoomBedNo.Value} is currently occupied.");
        }

        var status = string.IsNullOrWhiteSpace(req.AdmissionStatus) ? MediTrackConstants.AdmissionStatus.Admitted : req.AdmissionStatus.Trim();
        if (string.Equals(status, MediTrackConstants.AdmissionStatus.Discharged, StringComparison.OrdinalIgnoreCase))
            return ServiceResult<AdmissionDto>.ValidationFailed("New admission cannot start with status 'Discharged'.");

        var admission = new Admission
        {
            AdmissionId = DomainHelpers.GenerateId(MediTrackConstants.IdFormats.AdmissionPrefix, 24),
            PatientNationalId = patientId,
            AdmittingDoctor = doctorNationalId!,
            RoomBedNo = req.RoomBedNo,
            AdmissionDate = req.AdmissionDate ?? DateTime.UtcNow,
            Reason = req.Reason.Trim(),
            AdmissionStatus = status,
            DispatchId = req.DispatchId
        };

        db.Admissions.Add(admission);
        await db.SaveChangesAsync(ct);

        var created = await LoadAdmissionDtoAsync(admission.AdmissionId, ct);
        return ServiceResult<AdmissionDto>.Ok(created!);
    }

    public async Task<ServiceResult<AdmissionDto>> UpdateAdmissionAsync(
        string? doctorNationalId,
        string admissionId,
        UpdateAdmissionRequest req,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null)
            return ServiceResult<AdmissionDto>.FromError(doctorCheck);

        if (string.IsNullOrWhiteSpace(req.AdmissionStatus) && !req.RoomBedNo.HasValue)
            return ServiceResult<AdmissionDto>.ValidationFailed("Provide AdmissionStatus and/or RoomBedNo to update.");

        var admission = await db.Admissions.FirstOrDefaultAsync(a => a.AdmissionId == admissionId, ct);
        if (admission is null)
            return ServiceResult<AdmissionDto>.NotFound("Admission not found.");

        if (!DomainHelpers.IsAdmissionActive(admission))
            return ServiceResult<AdmissionDto>.ValidationFailed($"Cannot modify an admission with status '{admission.AdmissionStatus}'.");

        if (!string.IsNullOrWhiteSpace(req.AdmissionStatus))
        {
            var nextStatus = req.AdmissionStatus.Trim();
            if (string.Equals(nextStatus, MediTrackConstants.AdmissionStatus.Discharged, StringComparison.OrdinalIgnoreCase))
                return ServiceResult<AdmissionDto>.ValidationFailed("Use the discharge endpoint to discharge a patient and record the discharge date.");
            admission.AdmissionStatus = nextStatus;
        }

        if (req.RoomBedNo.HasValue && req.RoomBedNo.Value != admission.RoomBedNo)
        {
            if (await IsBedOccupiedAsync(req.RoomBedNo.Value, admission.AdmissionId, ct))
                return ServiceResult<AdmissionDto>.Conflict($"Room/bed {req.RoomBedNo.Value} is currently occupied.");
            admission.RoomBedNo = req.RoomBedNo.Value;
        }

        await db.SaveChangesAsync(ct);
        var updated = await LoadAdmissionDtoAsync(admission.AdmissionId, ct);
        return ServiceResult<AdmissionDto>.Ok(updated!);
    }

    public async Task<ServiceResult<AdmissionDto>> DischargeAdmissionAsync(
        string? doctorNationalId,
        string admissionId,
        DischargeAdmissionRequest? req,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null)
            return ServiceResult<AdmissionDto>.FromError(doctorCheck);

        var admission = await db.Admissions.FirstOrDefaultAsync(a => a.AdmissionId == admissionId, ct);
        if (admission is null)
            return ServiceResult<AdmissionDto>.NotFound("Admission not found.");

        if (!DomainHelpers.IsAdmissionActive(admission))
            return ServiceResult<AdmissionDto>.ValidationFailed($"Admission is already '{admission.AdmissionStatus}'.");

        var dischargeDate = req?.DischargeDate ?? DateOnly.FromDateTime(DateTime.UtcNow);
        var admissionDay = DateOnly.FromDateTime(admission.AdmissionDate);
        if (dischargeDate < admissionDay)
            return ServiceResult<AdmissionDto>.ValidationFailed("Discharge date cannot be earlier than the admission date.");

        var nowUtc = DateTime.UtcNow;
        var minSameDayDischarge = admission.AdmissionDate.AddSeconds(1);
        admission.DischargeDate = dischargeDate == admissionDay
            ? (nowUtc >= minSameDayDischarge ? nowUtc : minSameDayDischarge)
            : dischargeDate.ToDateTime(TimeOnly.MinValue);
        admission.AdmissionStatus = MediTrackConstants.AdmissionStatus.Discharged;

        await db.SaveChangesAsync(ct);
        var updated = await LoadAdmissionDtoAsync(admission.AdmissionId, ct);
        return ServiceResult<AdmissionDto>.Ok(updated!);
    }

    public async Task<ServiceResult<IReadOnlyList<DoctorOperatingRoomDto>>> GetAvailableOperatingRoomsAsync(
        string? doctorNationalId,
        DateOnly surgeryDate,
        TimeOnly startTime,
        TimeOnly endTime,
        int? deptId,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null)
            return ServiceResult<IReadOnlyList<DoctorOperatingRoomDto>>.FromError(doctorCheck);

        if (endTime <= startTime)
            return ServiceResult<IReadOnlyList<DoctorOperatingRoomDto>>.ValidationFailed("End time must be after start time.");

        var query = db.OperatingRooms
            .AsNoTracking()
            .Where(or => or.OrStatus == MediTrackConstants.OperatingRoomStatus.Available);

        if (deptId.HasValue)
            query = query.Where(or => or.DeptId == deptId.Value);

        var requestedStart = surgeryDate.ToDateTime(startTime);
        var requestedEnd = surgeryDate.ToDateTime(endTime);
        var busyOrIds = await db.Surgeries
            .AsNoTracking()
            .Where(s => s.SurgeryStatus != MediTrackConstants.SurgeryStatus.Cancelled
                && s.SurgeryStatus != MediTrackConstants.SurgeryStatus.Canceled
                && s.StartDatetime < requestedEnd
                && s.EndDatetime > requestedStart)
            .Select(s => s.OrId)
            .Distinct()
            .ToListAsync(ct);

        var available = await query
            .Where(or => !busyOrIds.Contains(or.OrId))
            .OrderBy(or => or.OrName)
            .Select(or => new DoctorOperatingRoomDto(or.OrId, or.OrName, or.OrStatus, or.Floor, or.DeptId, or.Dept.DeptName))
            .ToListAsync(ct);

        return ServiceResult<IReadOnlyList<DoctorOperatingRoomDto>>.Ok(available);
    }

    public async Task<ServiceResult<IReadOnlyList<SurgeryDto>>> GetSurgeriesAsync(
        string? doctorNationalId,
        string? status,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null)
            return ServiceResult<IReadOnlyList<SurgeryDto>>.FromError(doctorCheck);

        var query = db.Surgeries
            .AsNoTracking()
            .Where(s => s.DoctorNationalId == doctorNationalId);

        if (!string.IsNullOrWhiteSpace(status))
        {
            var sTrim = status.Trim();
            query = query.Where(s => s.SurgeryStatus == sTrim);
        }

        var raw = await query
            .OrderByDescending(s => s.StartDatetime)
            .Select(s => new
            {
                s.SurgeryId,
                s.ProcedureName,
                s.StartDatetime,
                s.EndDatetime,
                s.SurgeryStatus,
                s.PatientNationalId,
                PatFirst = s.PatientNational.National.FirstName,
                PatMiddle = s.PatientNational.National.MiddleName,
                PatLast = s.PatientNational.National.LastName,
                s.DoctorNationalId,
                DocFirst = s.DoctorNational.National.National.FirstName,
                DocMiddle = s.DoctorNational.National.National.MiddleName,
                DocLast = s.DoctorNational.National.National.LastName,
                s.OrId,
                s.Or.OrName
            })
            .ToListAsync(ct);

        var list = raw.Select(s => new SurgeryDto(
            s.SurgeryId,
            s.ProcedureName,
            DateOnly.FromDateTime(s.StartDatetime),
            TimeOnly.FromDateTime(s.StartDatetime),
            TimeOnly.FromDateTime(s.EndDatetime),
            s.SurgeryStatus,
            s.PatientNationalId,
            DomainHelpers.BuildFullName(s.PatFirst, s.PatMiddle, s.PatLast),
            s.DoctorNationalId,
            DomainHelpers.BuildFullName(s.DocFirst, s.DocMiddle, s.DocLast),
            s.OrId,
            s.OrName)).ToList();

        return ServiceResult<IReadOnlyList<SurgeryDto>>.Ok(list);
    }

    public async Task<ServiceResult<SurgeryDto>> BookSurgeryAsync(
        string? doctorNationalId,
        BookSurgeryRequest req,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null)
            return ServiceResult<SurgeryDto>.FromError(doctorCheck);

        var surgeryDate = req.SurgeryDate!.Value;
        var startTime = req.StartTime!.Value;
        var endTime = req.EndTime!.Value;
        var orId = req.OrId!.Value;
        var patientId = req.PatientNationalId.Trim();

        if (endTime <= startTime)
            return ServiceResult<SurgeryDto>.ValidationFailed("End time must be after start time.");

        if (!DomainHelpers.IsUpcoming(surgeryDate, startTime))
            return ServiceResult<SurgeryDto>.ValidationFailed("Surgery date and start time cannot be in the past.");

        if (!await db.Patients.AnyAsync(p => p.NationalId == patientId, ct))
            return ServiceResult<SurgeryDto>.NotFound("Patient not found.");

        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);

        var conflictError = await ValidateSurgerySlotAsync(
            orId,
            doctorNationalId!,
            patientId,
            surgeryDate,
            startTime,
            endTime,
            excludeSurgeryId: null,
            ct);
        if (conflictError is not null)
            return ServiceResult<SurgeryDto>.FromError(conflictError);

        var nextId = (await db.Surgeries.MaxAsync(s => (long?)s.SurgeryId, ct) ?? 0) + 1;
        var surgery = new Surgery
        {
            SurgeryId = nextId,
            ProcedureName = req.ProcedureName.Trim(),
            StartDatetime = surgeryDate.ToDateTime(startTime),
            EndDatetime = surgeryDate.ToDateTime(endTime),
            SurgeryStatus = MediTrackConstants.SurgeryStatus.Scheduled,
            PatientNationalId = patientId,
            DoctorNationalId = doctorNationalId!,
            OrId = orId
        };

        db.Surgeries.Add(surgery);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        var created = await LoadSurgeryDtoAsync(surgery.SurgeryId, ct);
        return ServiceResult<SurgeryDto>.Ok(created!);
    }

    public async Task<ServiceResult> UpdateSurgeryStatusAsync(
        string? doctorNationalId,
        long surgeryId,
        UpdateSurgeryStatusRequest req,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null) return doctorCheck;

        if (!DomainHelpers.TryNormalizeStatus(req.Status, MediTrackConstants.SurgeryStatus.Allowed, out var normalizedStatus))
        {
            return ServiceResult.ValidationFailed(
                "Status must be one of: Scheduled, In Progress, Completed, Cancelled.");
        }

        var surgery = await db.Surgeries.FirstOrDefaultAsync(s => s.SurgeryId == surgeryId, ct);
        if (surgery is null)
            return ServiceResult.NotFound("Surgery not found.");

        if (surgery.DoctorNationalId != doctorNationalId)
            return ServiceResult.Forbidden("You can only update your own surgeries.");

        surgery.SurgeryStatus = normalizedStatus;
        await db.SaveChangesAsync(ct);
        return ServiceResult.Ok($"Surgery status updated to {normalizedStatus}.");
    }

    public async Task<ServiceResult<SurgeryDto>> RescheduleSurgeryAsync(
        string? doctorNationalId,
        long surgeryId,
        RescheduleSurgeryRequest req,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null)
            return ServiceResult<SurgeryDto>.FromError(doctorCheck);

        var surgery = await db.Surgeries.FirstOrDefaultAsync(s => s.SurgeryId == surgeryId, ct);
        if (surgery is null)
            return ServiceResult<SurgeryDto>.NotFound("Surgery not found.");

        if (surgery.DoctorNationalId != doctorNationalId)
            return ServiceResult<SurgeryDto>.Forbidden("You can only reschedule your own surgeries.");

        if (string.Equals(surgery.SurgeryStatus, MediTrackConstants.SurgeryStatus.Completed, StringComparison.OrdinalIgnoreCase)
            || DomainHelpers.IsCancelled(surgery.SurgeryStatus))
        {
            return ServiceResult<SurgeryDto>.ValidationFailed($"Cannot reschedule a surgery with status '{surgery.SurgeryStatus}'.");
        }

        var newDate = req.SurgeryDate!.Value;
        var newStart = req.StartTime!.Value;
        var newEnd = req.EndTime!.Value;
        var targetOrId = req.OrId ?? surgery.OrId;

        if (newEnd <= newStart)
            return ServiceResult<SurgeryDto>.ValidationFailed("End time must be after start time.");

        if (!DomainHelpers.IsUpcoming(newDate, newStart))
            return ServiceResult<SurgeryDto>.ValidationFailed("Rescheduled surgery date and start time cannot be in the past.");

        var conflictError = await ValidateSurgerySlotAsync(
            targetOrId,
            doctorNationalId!,
            surgery.PatientNationalId,
            newDate,
            newStart,
            newEnd,
            excludeSurgeryId: surgeryId,
            ct);
        if (conflictError is not null)
            return ServiceResult<SurgeryDto>.FromError(conflictError);

        surgery.StartDatetime = newDate.ToDateTime(newStart);
        surgery.EndDatetime = newDate.ToDateTime(newEnd);
        surgery.OrId = targetOrId;
        surgery.SurgeryStatus = MediTrackConstants.SurgeryStatus.Scheduled;

        await db.SaveChangesAsync(ct);
        var updated = await LoadSurgeryDtoAsync(surgery.SurgeryId, ct);
        return ServiceResult<SurgeryDto>.Ok(updated!);
    }

    private async Task<ServiceResult?> EnsureDoctorAsync(string? doctorNationalId, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(doctorNationalId))
            return ServiceResult.Unauthorized();

        var exists = await db.Doctors.AnyAsync(d => d.NationalId == doctorNationalId, ct);
        return exists
            ? null
            : ServiceResult.Forbidden("Doctor profile not found.");
    }

    private async Task<ServiceResult?> ValidateSurgerySlotAsync(
        int orId,
        string doctorNationalId,
        string patientNationalId,
        DateOnly surgeryDate,
        TimeOnly startTime,
        TimeOnly endTime,
        long? excludeSurgeryId,
        CancellationToken ct)
    {
        var or = await db.OperatingRooms.AsNoTracking().FirstOrDefaultAsync(o => o.OrId == orId, ct);
        if (or is null)
            return ServiceResult.NotFound("Operating room not found.");

        if (!string.Equals(or.OrStatus, MediTrackConstants.OperatingRoomStatus.Available, StringComparison.OrdinalIgnoreCase))
            return ServiceResult.ValidationFailed($"Operating room '{or.OrName}' is currently '{or.OrStatus}' and not available.");

        var requestedStart = surgeryDate.ToDateTime(startTime);
        var requestedEnd = surgeryDate.ToDateTime(endTime);

        var orConflict = await db.Surgeries.AnyAsync(s =>
            (excludeSurgeryId == null || s.SurgeryId != excludeSurgeryId.Value)
            && s.OrId == orId
            && s.SurgeryStatus != MediTrackConstants.SurgeryStatus.Cancelled
            && s.SurgeryStatus != MediTrackConstants.SurgeryStatus.Canceled
            && s.StartDatetime < requestedEnd
            && s.EndDatetime > requestedStart, ct);
        if (orConflict)
            return ServiceResult.Conflict($"Operating room '{or.OrName}' already has a surgery scheduled during that time slot.");

        var doctorConflict = await db.Surgeries.AnyAsync(s =>
            (excludeSurgeryId == null || s.SurgeryId != excludeSurgeryId.Value)
            && s.DoctorNationalId == doctorNationalId
            && s.SurgeryStatus != MediTrackConstants.SurgeryStatus.Cancelled
            && s.SurgeryStatus != MediTrackConstants.SurgeryStatus.Canceled
            && s.StartDatetime < requestedEnd
            && s.EndDatetime > requestedStart, ct);
        if (doctorConflict)
            return ServiceResult.Conflict("You already have another surgery scheduled during that time slot.");

        var patientConflict = await db.Surgeries.AnyAsync(s =>
            (excludeSurgeryId == null || s.SurgeryId != excludeSurgeryId.Value)
            && s.PatientNationalId == patientNationalId
            && s.SurgeryStatus != MediTrackConstants.SurgeryStatus.Cancelled
            && s.SurgeryStatus != MediTrackConstants.SurgeryStatus.Canceled
            && s.StartDatetime < requestedEnd
            && s.EndDatetime > requestedStart, ct);
        if (patientConflict)
            return ServiceResult.Conflict("The patient already has another surgery scheduled during that time slot.");

        return null;
    }

    private async Task<bool> IsBedOccupiedAsync(int roomBedNo, string? excludeAdmissionId, CancellationToken ct) =>
        await db.Admissions.AnyAsync(a =>
            (excludeAdmissionId == null || a.AdmissionId != excludeAdmissionId)
            && a.RoomBedNo == roomBedNo
            && a.DischargeDate == null
            && a.AdmissionStatus != MediTrackConstants.AdmissionStatus.Discharged
            && a.AdmissionStatus != MediTrackConstants.AdmissionStatus.Cancelled, ct);

    private async Task<AdmissionDto?> LoadAdmissionDtoAsync(string admissionId, CancellationToken ct)
    {
        var raw = await db.Admissions
            .AsNoTracking()
            .Where(a => a.AdmissionId == admissionId)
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
            .FirstOrDefaultAsync(ct);

        if (raw is null) return null;

        return new AdmissionDto(
            raw.AdmissionId,
            raw.PatientNationalId,
            DomainHelpers.BuildFullName(raw.PatFirst, raw.PatMiddle, raw.PatLast),
            raw.AdmittingDoctor,
            DomainHelpers.BuildFullName(raw.DocFirst, raw.DocMiddle, raw.DocLast),
            raw.AdmissionDate,
            raw.DischargeDate.HasValue ? DateOnly.FromDateTime(raw.DischargeDate.Value) : null,
            DomainHelpers.CalculateLengthOfStay(raw.AdmissionDate, raw.DischargeDate),
            raw.RoomBedNo,
            raw.AdmissionStatus,
            raw.Reason,
            raw.DispatchId);
    }

    private async Task<SurgeryDto?> LoadSurgeryDtoAsync(long surgeryId, CancellationToken ct)
    {
        var raw = await db.Surgeries
            .AsNoTracking()
            .Where(s => s.SurgeryId == surgeryId)
            .Select(s => new
            {
                s.SurgeryId,
                s.ProcedureName,
                s.StartDatetime,
                s.EndDatetime,
                s.SurgeryStatus,
                s.PatientNationalId,
                PatFirst = s.PatientNational.National.FirstName,
                PatMiddle = s.PatientNational.National.MiddleName,
                PatLast = s.PatientNational.National.LastName,
                s.DoctorNationalId,
                DocFirst = s.DoctorNational.National.National.FirstName,
                DocMiddle = s.DoctorNational.National.National.MiddleName,
                DocLast = s.DoctorNational.National.National.LastName,
                s.OrId,
                s.Or.OrName
            })
            .FirstOrDefaultAsync(ct);

        if (raw is null) return null;

        return new SurgeryDto(
            raw.SurgeryId,
            raw.ProcedureName,
            DateOnly.FromDateTime(raw.StartDatetime),
            TimeOnly.FromDateTime(raw.StartDatetime),
            TimeOnly.FromDateTime(raw.EndDatetime),
            raw.SurgeryStatus,
            raw.PatientNationalId,
            DomainHelpers.BuildFullName(raw.PatFirst, raw.PatMiddle, raw.PatLast),
            raw.DoctorNationalId,
            DomainHelpers.BuildFullName(raw.DocFirst, raw.DocMiddle, raw.DocLast),
            raw.OrId,
            raw.OrName);
    }

    private static List<string> NormalizeSymptoms(IReadOnlyList<string>? raw) =>
        raw is null
            ? []
            : raw.Where(s => !string.IsNullOrWhiteSpace(s))
                .Select(s => s.Trim())
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();

    private static bool IsDispensedOrCancelled(Prescription rx) =>
        rx.DispensedDate is not null
        || rx.DispensedBy is not null
        || string.Equals(rx.RxStatus, MediTrackConstants.PrescriptionStatus.Dispensed, StringComparison.OrdinalIgnoreCase)
        || string.Equals(rx.RxStatus, MediTrackConstants.PrescriptionStatus.Cancelled, StringComparison.OrdinalIgnoreCase);
}

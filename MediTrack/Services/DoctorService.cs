using System.Data;
using MediTrack.Data;
using MediTrack.Data.Entities;
using MediTrack.Dtos;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Services;

public class DoctorService(AppDbContext db, PasswordService passwords)
{
    public async Task<ServiceResult<DoctorProfileResponse>> GetProfileAsync(string? doctorNationalId, CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null) return ServiceResult<DoctorProfileResponse>.Fail(doctorCheck.Error, doctorCheck.Message!);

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
                    .OrderBy(s => s.ShiftDate)
                    .ThenBy(s => s.StartTime)
                    .Select(s => new ShiftDto(s.ShiftId, s.ShiftDate, s.StartTime, s.EndTime, s.ShiftType))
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
        var email = req.Email.Trim().ToLowerInvariant();

        var emailInUse = await db.People.AnyAsync(p => p.Email == email && p.NationalId != id, ct);
        if (emailInUse)
            return ServiceResult.Fail(ServiceError.Conflict, "Email is already in use by another account.");

        var person = await db.People.FirstOrDefaultAsync(p => p.NationalId == id, ct);
        if (person is null)
            return ServiceResult.Fail(ServiceError.NotFound, "Doctor profile not found.");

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
            return ServiceResult.Fail(ServiceError.ValidationFailed, "Current password is incorrect.");

        auth.PasswordHash = passwords.Hash(req.NewPassword);
        await db.SaveChangesAsync(ct);
        return ServiceResult.Ok("Password updated.");
    }

    public async Task<ServiceResult<DepartmentHeadOverviewResponse>> GetDepartmentHeadOverviewAsync(
        string? doctorNationalId,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null) return ServiceResult<DepartmentHeadOverviewResponse>.Fail(doctorCheck.Error, doctorCheck.Message!);

        var dept = await db.Departments
            .AsNoTracking()
            .FirstOrDefaultAsync(d => d.HeadNationalId == doctorNationalId, ct);

        if (dept is null)
            return ServiceResult<DepartmentHeadOverviewResponse>.Fail(ServiceError.Forbidden, "Only a department head can view department management data.");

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
                var role = p.IsDoctor ? "Doctor" : p.IsStaff ? "Staff" : p.IsAdmin ? "Admin" : "Employee";
                return new DepartmentPersonnelDto(
                    p.NationalId,
                    ClinicalHelpers.FormatFullName(p.FirstName, p.MiddleName, p.LastName),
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
            .Select(or => new OperatingRoomDto(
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
                && a.AdmissionStatus != "Discharged"
                && a.AdmissionStatus != "Cancelled")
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
            AvailableOperatingRooms: operatingRooms.Count(o => string.Equals(o.OrStatus, "Available", StringComparison.OrdinalIgnoreCase)),
            TotalAppointments: appointmentStatuses.Count,
            ScheduledAppointments: appointmentStatuses.Count(s => string.Equals(s, "Scheduled", StringComparison.OrdinalIgnoreCase)),
            CompletedAppointments: appointmentStatuses.Count(s => string.Equals(s, "Completed", StringComparison.OrdinalIgnoreCase)),
            ActiveAdmissions: activeAdmissions,
            TotalSurgeries: surgeryStatuses.Count,
            ScheduledSurgeries: surgeryStatuses.Count(s => string.Equals(s, "Scheduled", StringComparison.OrdinalIgnoreCase)),
            InProgressSurgeries: surgeryStatuses.Count(s => string.Equals(s, "In Progress", StringComparison.OrdinalIgnoreCase)),
            CompletedSurgeries: surgeryStatuses.Count(s => string.Equals(s, "Completed", StringComparison.OrdinalIgnoreCase)),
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
        if (doctorCheck is not null) return ServiceResult<IReadOnlyList<DoctorAppointmentDto>>.Fail(doctorCheck.Error, doctorCheck.Message!);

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
                PatientNationalId = a.PatientNationalId,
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
            var upcoming = ClinicalHelpers.IsUpcoming(a.AppointmentDate, a.AppointmentTime, utcNow);
            return new DoctorAppointmentDto(
                a.AppointmentId,
                a.AppointmentDate,
                a.AppointmentTime,
                a.ApptStatus,
                a.Reason,
                upcoming,
                new AppointmentPatientDto(
                    a.PatientNationalId,
                    ClinicalHelpers.FormatFullName(a.FirstName, a.MiddleName, a.LastName),
                    ClinicalHelpers.CalculateAge(a.BirthDate),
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
        if (doctorCheck is not null) return ServiceResult<DoctorAppointmentDto>.Fail(doctorCheck.Error, doctorCheck.Message!);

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
            return ServiceResult<DoctorAppointmentDto>.Fail(ServiceError.NotFound, "Patient not found.");

        var result = await ClinicalHelpers.BookAppointmentCoreAsync(
            db,
            doctorNationalId!,
            patientId,
            req.AppointmentDate!.Value,
            req.AppointmentTime!.Value,
            req.Reason,
            ct);

        if (result.Error != ServiceError.None)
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
                ClinicalHelpers.FormatFullName(patientInfo.FirstName, patientInfo.MiddleName, patientInfo.LastName),
                ClinicalHelpers.CalculateAge(patientInfo.BirthDate),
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
            return ServiceResult.Fail(ServiceError.NotFound, "Appointment not found.");

        if (appt.DoctorNationalId != doctorNationalId)
            return ServiceResult.Fail(ServiceError.Forbidden, "You can only reschedule your own appointments.");

        if (string.Equals(appt.ApptStatus, "Completed", StringComparison.OrdinalIgnoreCase)
            || string.Equals(appt.ApptStatus, "Cancelled", StringComparison.OrdinalIgnoreCase))
        {
            return ServiceResult.Fail(ServiceError.ValidationFailed, $"Cannot reschedule an appointment with status '{appt.ApptStatus}'.");
        }

        var newDate = req.AppointmentDate!.Value;
        var newTime = req.AppointmentTime!.Value;
        if (!ClinicalHelpers.IsUpcoming(newDate, newTime))
            return ServiceResult.Fail(ServiceError.ValidationFailed, "Rescheduled date and time cannot be in the past.");

        var conflict = await ClinicalHelpers.ValidateAppointmentSlotAsync(
            db, appointmentId, doctorNationalId!, appt.PatientNationalId, newDate, newTime, ct);
        if (conflict is not null) return conflict;

        appt.AppointmentDate = newDate;
        appt.AppointmentTime = newTime;
        appt.ApptStatus = "Scheduled";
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

        if (!ClinicalHelpers.TryNormalizeStatus(req.Status, ClinicalHelpers.AppointmentStatuses, out var normalizedStatus))
        {
            return ServiceResult.Fail(ServiceError.ValidationFailed,
                "Status must be one of: Scheduled, Completed, Cancelled, No-Show.");
        }

        var appt = await db.Appointments.FirstOrDefaultAsync(a => a.AppointmentId == appointmentId, ct);
        if (appt is null)
            return ServiceResult.Fail(ServiceError.NotFound, "Appointment not found.");

        if (appt.DoctorNationalId != doctorNationalId)
            return ServiceResult.Fail(ServiceError.Forbidden, "You can only update your own appointments.");

        appt.ApptStatus = normalizedStatus;
        await db.SaveChangesAsync(ct);
        return ServiceResult.Ok($"Appointment status updated to {normalizedStatus}.");
    }

    public async Task<ServiceResult<IReadOnlyList<PatientSearchItemDto>>> SearchPatientsAsync(
        string? doctorNationalId,
        string? search,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null) return ServiceResult<IReadOnlyList<PatientSearchItemDto>>.Fail(doctorCheck.Error, doctorCheck.Message!);

        var items = await ClinicalHelpers.SearchPatientsAsync(db, search, ct);
        return ServiceResult<IReadOnlyList<PatientSearchItemDto>>.Ok(items);
    }

    public async Task<ServiceResult<PatientProfileDetailResponse>> GetPatientProfileAsync(
        string? doctorNationalId,
        string patientNationalId,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null) return ServiceResult<PatientProfileDetailResponse>.Fail(doctorCheck.Error, doctorCheck.Message!);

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
            return ServiceResult<PatientProfileDetailResponse>.Fail(ServiceError.NotFound, "Patient not found.");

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
                    rx.Dosage,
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
            ClinicalHelpers.FormatFullName(r.DocFirst, r.DocMiddle, r.DocLast),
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
                t.PerfFirst is not null ? ClinicalHelpers.FormatFullName(t.PerfFirst, t.PerfMiddle, t.PerfLast) : null)).ToList(),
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
            a.DischargeDate,
            ClinicalHelpers.CalculateLengthOfStay(a.AdmissionDate, a.DischargeDate),
            a.AdmissionStatus,
            a.Reason,
            a.RoomBedNo,
            a.AdmittingDoctor,
            ClinicalHelpers.FormatFullName(a.DocFirst, a.DocMiddle, a.DocLast))).ToList();

        var rawSurgeries = await db.Surgeries
            .AsNoTracking()
            .Where(s => s.PatientNationalId == patientId)
            .OrderByDescending(s => s.SurgeryDate).ThenByDescending(s => s.StartTime)
            .Select(s => new
            {
                s.SurgeryId,
                s.ProcedureName,
                s.SurgeryDate,
                s.StartTime,
                s.EndTime,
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
            s.SurgeryDate,
            s.StartTime,
            s.EndTime,
            s.SurgeryStatus,
            s.OrId,
            s.OrName,
            s.DoctorNationalId,
            ClinicalHelpers.FormatFullName(s.DocFirst, s.DocMiddle, s.DocLast))).ToList();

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
            ClinicalHelpers.FormatFullName(a.DocFirst, a.DocMiddle, a.DocLast))).ToList();

        return ServiceResult<PatientProfileDetailResponse>.Ok(new PatientProfileDetailResponse(
            patient.NationalId,
            ClinicalHelpers.FormatFullName(patient.FirstName, patient.MiddleName, patient.LastName),
            patient.BirthDate,
            ClinicalHelpers.CalculateAge(patient.BirthDate),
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
        if (doctorCheck is not null) return ServiceResult<VitalSignsHistoryResponse>.Fail(doctorCheck.Error, doctorCheck.Message!);

        var patientId = patientNationalId.Trim();
        if (!await db.Patients.AnyAsync(p => p.NationalId == patientId, ct))
            return ServiceResult<VitalSignsHistoryResponse>.Fail(ServiceError.NotFound, "Patient not found.");

        var history = await ClinicalHelpers.GetPatientVitalSignsHistoryAsync(db, patientId, ct);
        return ServiceResult<VitalSignsHistoryResponse>.Ok(history);
    }

    public async Task<ServiceResult<MedicalRecordResponse>> CreateMedicalRecordAsync(
        string? doctorNationalId,
        CreateMedicalRecordRequest req,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null) return ServiceResult<MedicalRecordResponse>.Fail(doctorCheck.Error, doctorCheck.Message!);

        var patientId = req.PatientNationalId.Trim();
        if (!await db.Patients.AnyAsync(p => p.NationalId == patientId, ct))
            return ServiceResult<MedicalRecordResponse>.Fail(ServiceError.NotFound, "Patient not found.");

        var now = DateTime.UtcNow;
        var recordId = ClinicalHelpers.GenerateId("MR-", 32);
        var record = new MedicalRecord
        {
            RecordId = recordId,
            PatientNationalId = patientId,
            DoctorNationalId = doctorNationalId!,
            RecordDate = req.RecordDate ?? now,
            LastUpdated = now,
            Diagnosis = req.Diagnosis.Trim(),
            Notes = string.IsNullOrWhiteSpace(req.Notes) ? null : req.Notes.Trim()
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
        if (doctorCheck is not null) return ServiceResult<MedicalRecordResponse>.Fail(doctorCheck.Error, doctorCheck.Message!);

        var record = await db.MedicalRecords
            .Include(r => r.MedicalRecordSymptoms)
            .FirstOrDefaultAsync(r => r.RecordId == recordId, ct);

        if (record is null)
            return ServiceResult<MedicalRecordResponse>.Fail(ServiceError.NotFound, "Medical record not found.");

        if (record.DoctorNationalId != doctorNationalId)
            return ServiceResult<MedicalRecordResponse>.Fail(ServiceError.Forbidden, "You can only update medical records you created.");

        record.Diagnosis = req.Diagnosis.Trim();
        record.Notes = string.IsNullOrWhiteSpace(req.Notes) ? null : req.Notes.Trim();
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

    public async Task<ServiceResult<IReadOnlyList<DiagnosticTestDto>>> GetDiagnosticTestsAsync(
        string? doctorNationalId,
        string? search,
        string? category,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null) return ServiceResult<IReadOnlyList<DiagnosticTestDto>>.Fail(doctorCheck.Error, doctorCheck.Message!);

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
            .Select(t => new DiagnosticTestDto(t.TestId, t.TestName, t.Category, t.SampleType, t.NormalRange, t.Price))
            .ToListAsync(ct);

        return ServiceResult<IReadOnlyList<DiagnosticTestDto>>.Ok(tests);
    }

    public async Task<ServiceResult<TestOrderResultDto>> CreateTestOrderAsync(
        string? doctorNationalId,
        string recordId,
        CreateTestOrderRequest req,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null) return ServiceResult<TestOrderResultDto>.Fail(doctorCheck.Error, doctorCheck.Message!);

        var record = await db.MedicalRecords.FirstOrDefaultAsync(r => r.RecordId == recordId, ct);
        if (record is null)
            return ServiceResult<TestOrderResultDto>.Fail(ServiceError.NotFound, "Medical record not found.");

        if (record.DoctorNationalId != doctorNationalId)
            return ServiceResult<TestOrderResultDto>.Fail(ServiceError.Forbidden, "You can only order diagnostic tests under your own medical records.");

        var testId = req.TestId.Trim();
        var test = await db.DiagnosticTests.AsNoTracking().FirstOrDefaultAsync(t => t.TestId == testId, ct);
        if (test is null)
            return ServiceResult<TestOrderResultDto>.Fail(ServiceError.NotFound, "Diagnostic test not found in catalog.");

        var orderNo = ClinicalHelpers.GenerateId("TO-", 20);
        var order = new TestOrder
        {
            OrderNo = orderNo,
            RecordId = record.RecordId,
            TestId = test.TestId,
            OrderStatus = "Pending",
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
            return ServiceResult.Fail(ServiceError.NotFound, "Test order not found.");

        if (order.Record.DoctorNationalId != doctorNationalId)
            return ServiceResult.Fail(ServiceError.Forbidden, "You can only cancel test orders on your own medical records.");

        if (!string.Equals(order.OrderStatus, "Pending", StringComparison.OrdinalIgnoreCase))
            return ServiceResult.Fail(ServiceError.ValidationFailed, $"Only pending test orders can be cancelled (current status: '{order.OrderStatus}').");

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
        if (doctorCheck is not null) return ServiceResult<IReadOnlyList<TestOrderResultDto>>.Fail(doctorCheck.Error, doctorCheck.Message!);

        var patientId = patientNationalId.Trim();
        if (!await db.Patients.AnyAsync(p => p.NationalId == patientId, ct))
            return ServiceResult<IReadOnlyList<TestOrderResultDto>>.Fail(ServiceError.NotFound, "Patient not found.");

        var results = await ClinicalHelpers.QueryTestOrdersAsync(db, t => t.Record.PatientNationalId == patientId, ct);
        return ServiceResult<IReadOnlyList<TestOrderResultDto>>.Ok(results);
    }

    public async Task<ServiceResult<IReadOnlyList<TestOrderResultDto>>> GetRecordTestResultsAsync(
        string? doctorNationalId,
        string recordId,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null) return ServiceResult<IReadOnlyList<TestOrderResultDto>>.Fail(doctorCheck.Error, doctorCheck.Message!);

        if (!await db.MedicalRecords.AnyAsync(r => r.RecordId == recordId, ct))
            return ServiceResult<IReadOnlyList<TestOrderResultDto>>.Fail(ServiceError.NotFound, "Medical record not found.");

        var results = await ClinicalHelpers.QueryTestOrdersAsync(db, t => t.RecordId == recordId, ct);
        return ServiceResult<IReadOnlyList<TestOrderResultDto>>.Ok(results);
    }

    public async Task<ServiceResult<DoctorPrescriptionDto>> CreatePrescriptionAsync(
        string? doctorNationalId,
        string recordId,
        CreatePrescriptionRequest req,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null) return ServiceResult<DoctorPrescriptionDto>.Fail(doctorCheck.Error, doctorCheck.Message!);

        var record = await db.MedicalRecords.FirstOrDefaultAsync(r => r.RecordId == recordId, ct);
        if (record is null)
            return ServiceResult<DoctorPrescriptionDto>.Fail(ServiceError.NotFound, "Medical record not found.");

        if (record.DoctorNationalId != doctorNationalId)
            return ServiceResult<DoctorPrescriptionDto>.Fail(ServiceError.Forbidden, "You can only write prescriptions under your own medical records.");

        var status = string.IsNullOrWhiteSpace(req.RxStatus) ? "Active" : req.RxStatus.Trim();
        if (string.Equals(status, "Dispensed", StringComparison.OrdinalIgnoreCase)
            || string.Equals(status, "Cancelled", StringComparison.OrdinalIgnoreCase))
        {
            return ServiceResult<DoctorPrescriptionDto>.Fail(ServiceError.ValidationFailed, "New prescriptions cannot be created as Dispensed or Cancelled.");
        }

        var rx = new Prescription
        {
            PrescriptionNo = ClinicalHelpers.GenerateId("RX-", 24),
            RecordId = record.RecordId,
            MedicationName = req.MedicationName.Trim(),
            Dosage = req.Dosage,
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
            rx.Dosage,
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
        if (doctorCheck is not null) return ServiceResult<DoctorPrescriptionDto>.Fail(doctorCheck.Error, doctorCheck.Message!);

        var rx = await db.Prescriptions
            .Include(p => p.Record)
            .FirstOrDefaultAsync(p => p.RecordId == recordId && p.PrescriptionNo == prescriptionNo, ct);

        if (rx is null)
            return ServiceResult<DoctorPrescriptionDto>.Fail(ServiceError.NotFound, "Prescription not found.");

        if (rx.Record.DoctorNationalId != doctorNationalId)
            return ServiceResult<DoctorPrescriptionDto>.Fail(ServiceError.Forbidden, "You can only modify prescriptions on your own medical records.");

        if (IsDispensedOrCancelled(rx))
            return ServiceResult<DoctorPrescriptionDto>.Fail(ServiceError.ValidationFailed, $"Cannot modify a prescription that is already '{rx.RxStatus}' or dispensed.");

        rx.MedicationName = req.MedicationName.Trim();
        rx.Dosage = req.Dosage;
        rx.Frequency = req.Frequency.Trim();
        rx.Duration = req.Duration.Trim();
        rx.Quantity = req.Quantity;

        if (!string.IsNullOrWhiteSpace(req.RxStatus))
        {
            var status = req.RxStatus.Trim();
            if (string.Equals(status, "Dispensed", StringComparison.OrdinalIgnoreCase))
                return ServiceResult<DoctorPrescriptionDto>.Fail(ServiceError.ValidationFailed, "Doctors cannot mark a prescription as Dispensed.");
            rx.RxStatus = status;
        }

        await db.SaveChangesAsync(ct);

        return ServiceResult<DoctorPrescriptionDto>.Ok(new DoctorPrescriptionDto(
            rx.PrescriptionNo,
            rx.RecordId,
            rx.MedicationName,
            rx.Dosage,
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
            return ServiceResult.Fail(ServiceError.NotFound, "Prescription not found.");

        if (rx.Record.DoctorNationalId != doctorNationalId)
            return ServiceResult.Fail(ServiceError.Forbidden, "You can only cancel prescriptions on your own medical records.");

        if (IsDispensedOrCancelled(rx))
            return ServiceResult.Fail(ServiceError.ValidationFailed, $"Cannot cancel a prescription that is already '{rx.RxStatus}' or dispensed.");

        rx.RxStatus = "Cancelled";
        await db.SaveChangesAsync(ct);
        return ServiceResult.Ok("Prescription cancelled.");
    }

    public async Task<ServiceResult<IReadOnlyList<AmbulanceDispatchDto>>> GetAmbulanceDispatchesAsync(
        string? doctorNationalId,
        bool onlyUnadmitted,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null) return ServiceResult<IReadOnlyList<AmbulanceDispatchDto>>.Fail(doctorCheck.Error, doctorCheck.Message!);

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
            ClinicalHelpers.FormatFullName(d.PatFirst, d.PatMiddle, d.PatLast),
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
        if (doctorCheck is not null) return ServiceResult<IReadOnlyList<AdmissionDto>>.Fail(doctorCheck.Error, doctorCheck.Message!);

        var list = await ClinicalHelpers.GetAdmissionsAsync(db, activeOnly, ct);
        return ServiceResult<IReadOnlyList<AdmissionDto>>.Ok(list);
    }

    public async Task<ServiceResult<AdmissionDto>> GetAdmissionAsync(
        string? doctorNationalId,
        string admissionId,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null) return ServiceResult<AdmissionDto>.Fail(doctorCheck.Error, doctorCheck.Message!);

        var dto = await LoadAdmissionDtoAsync(admissionId, ct);
        return dto is null
            ? ServiceResult<AdmissionDto>.Fail(ServiceError.NotFound, "Admission not found.")
            : ServiceResult<AdmissionDto>.Ok(dto);
    }

    public async Task<ServiceResult<AdmissionDto>> CreateAdmissionAsync(
        string? doctorNationalId,
        CreateAdmissionRequest req,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null) return ServiceResult<AdmissionDto>.Fail(doctorCheck.Error, doctorCheck.Message!);

        var patientId = req.PatientNationalId.Trim();
        if (!await db.Patients.AnyAsync(p => p.NationalId == patientId, ct))
            return ServiceResult<AdmissionDto>.Fail(ServiceError.NotFound, "Patient not found.");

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
                return ServiceResult<AdmissionDto>.Fail(ServiceError.NotFound, "Ambulance dispatch not found.");

            if (dispatch.PatientNationalId != patientId)
                return ServiceResult<AdmissionDto>.Fail(ServiceError.ValidationFailed, "Ambulance dispatch does not belong to the specified patient.");

            if (dispatch.HasAdmission)
                return ServiceResult<AdmissionDto>.Fail(ServiceError.Conflict, "This ambulance dispatch is already linked to an admission.");
        }

        if (req.RoomBedNo.HasValue)
        {
            var bedOccupied = await IsBedOccupiedAsync(req.RoomBedNo.Value, excludeAdmissionId: null, ct);
            if (bedOccupied)
                return ServiceResult<AdmissionDto>.Fail(ServiceError.Conflict, $"Room/bed {req.RoomBedNo.Value} is currently occupied.");
        }

        var status = string.IsNullOrWhiteSpace(req.AdmissionStatus) ? "Admitted" : req.AdmissionStatus.Trim();
        if (string.Equals(status, "Discharged", StringComparison.OrdinalIgnoreCase))
            return ServiceResult<AdmissionDto>.Fail(ServiceError.ValidationFailed, "New admission cannot start with status 'Discharged'.");

        var admission = new Admission
        {
            AdmissionId = ClinicalHelpers.GenerateId("ADM-", 24),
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
        if (doctorCheck is not null) return ServiceResult<AdmissionDto>.Fail(doctorCheck.Error, doctorCheck.Message!);

        if (string.IsNullOrWhiteSpace(req.AdmissionStatus) && !req.RoomBedNo.HasValue)
            return ServiceResult<AdmissionDto>.Fail(ServiceError.ValidationFailed, "Provide AdmissionStatus and/or RoomBedNo to update.");

        var admission = await db.Admissions.FirstOrDefaultAsync(a => a.AdmissionId == admissionId, ct);
        if (admission is null)
            return ServiceResult<AdmissionDto>.Fail(ServiceError.NotFound, "Admission not found.");

        if (!ClinicalHelpers.IsAdmissionActive(admission))
            return ServiceResult<AdmissionDto>.Fail(ServiceError.ValidationFailed, $"Cannot modify an admission with status '{admission.AdmissionStatus}'.");

        if (!string.IsNullOrWhiteSpace(req.AdmissionStatus))
        {
            var nextStatus = req.AdmissionStatus.Trim();
            if (string.Equals(nextStatus, "Discharged", StringComparison.OrdinalIgnoreCase))
                return ServiceResult<AdmissionDto>.Fail(ServiceError.ValidationFailed, "Use the discharge endpoint to discharge a patient and record the discharge date.");
            admission.AdmissionStatus = nextStatus;
        }

        if (req.RoomBedNo.HasValue && req.RoomBedNo.Value != admission.RoomBedNo)
        {
            if (await IsBedOccupiedAsync(req.RoomBedNo.Value, admission.AdmissionId, ct))
                return ServiceResult<AdmissionDto>.Fail(ServiceError.Conflict, $"Room/bed {req.RoomBedNo.Value} is currently occupied.");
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
        if (doctorCheck is not null) return ServiceResult<AdmissionDto>.Fail(doctorCheck.Error, doctorCheck.Message!);

        var admission = await db.Admissions.FirstOrDefaultAsync(a => a.AdmissionId == admissionId, ct);
        if (admission is null)
            return ServiceResult<AdmissionDto>.Fail(ServiceError.NotFound, "Admission not found.");

        if (!ClinicalHelpers.IsAdmissionActive(admission))
            return ServiceResult<AdmissionDto>.Fail(ServiceError.ValidationFailed, $"Admission is already '{admission.AdmissionStatus}'.");

        var dischargeDate = req?.DischargeDate ?? DateOnly.FromDateTime(DateTime.UtcNow);
        var admissionDay = DateOnly.FromDateTime(admission.AdmissionDate);
        if (dischargeDate < admissionDay)
            return ServiceResult<AdmissionDto>.Fail(ServiceError.ValidationFailed, "Discharge date cannot be earlier than the admission date.");

        admission.DischargeDate = dischargeDate;
        admission.AdmissionStatus = "Discharged";

        await db.SaveChangesAsync(ct);
        var updated = await LoadAdmissionDtoAsync(admission.AdmissionId, ct);
        return ServiceResult<AdmissionDto>.Ok(updated!);
    }

    public async Task<ServiceResult<IReadOnlyList<OperatingRoomDto>>> GetAvailableOperatingRoomsAsync(
        string? doctorNationalId,
        DateOnly surgeryDate,
        TimeOnly startTime,
        TimeOnly endTime,
        int? deptId,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null) return ServiceResult<IReadOnlyList<OperatingRoomDto>>.Fail(doctorCheck.Error, doctorCheck.Message!);

        if (endTime <= startTime)
            return ServiceResult<IReadOnlyList<OperatingRoomDto>>.Fail(ServiceError.ValidationFailed, "End time must be after start time.");

        var query = db.OperatingRooms
            .AsNoTracking()
            .Where(or => or.OrStatus == "Available");

        if (deptId.HasValue)
            query = query.Where(or => or.DeptId == deptId.Value);

        var busyOrIds = await db.Surgeries
            .AsNoTracking()
            .Where(s => s.SurgeryDate == surgeryDate
                && s.SurgeryStatus != "Cancelled"
                && s.StartTime < endTime
                && s.EndTime > startTime)
            .Select(s => s.OrId)
            .Distinct()
            .ToListAsync(ct);

        var available = await query
            .Where(or => !busyOrIds.Contains(or.OrId))
            .OrderBy(or => or.OrName)
            .Select(or => new OperatingRoomDto(or.OrId, or.OrName, or.OrStatus, or.Floor, or.DeptId, or.Dept.DeptName))
            .ToListAsync(ct);

        return ServiceResult<IReadOnlyList<OperatingRoomDto>>.Ok(available);
    }

    public async Task<ServiceResult<IReadOnlyList<SurgeryDto>>> GetSurgeriesAsync(
        string? doctorNationalId,
        string? status,
        CancellationToken ct)
    {
        var doctorCheck = await EnsureDoctorAsync(doctorNationalId, ct);
        if (doctorCheck is not null) return ServiceResult<IReadOnlyList<SurgeryDto>>.Fail(doctorCheck.Error, doctorCheck.Message!);

        var query = db.Surgeries
            .AsNoTracking()
            .Where(s => s.DoctorNationalId == doctorNationalId);

        if (!string.IsNullOrWhiteSpace(status))
        {
            var sTrim = status.Trim();
            query = query.Where(s => s.SurgeryStatus == sTrim);
        }

        var raw = await query
            .OrderByDescending(s => s.SurgeryDate)
            .ThenByDescending(s => s.StartTime)
            .Select(s => new
            {
                s.SurgeryId,
                s.ProcedureName,
                s.SurgeryDate,
                s.StartTime,
                s.EndTime,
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
            s.SurgeryDate,
            s.StartTime,
            s.EndTime,
            s.SurgeryStatus,
            s.PatientNationalId,
            ClinicalHelpers.FormatFullName(s.PatFirst, s.PatMiddle, s.PatLast),
            s.DoctorNationalId,
            ClinicalHelpers.FormatFullName(s.DocFirst, s.DocMiddle, s.DocLast),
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
        if (doctorCheck is not null) return ServiceResult<SurgeryDto>.Fail(doctorCheck.Error, doctorCheck.Message!);

        var surgeryDate = req.SurgeryDate!.Value;
        var startTime = req.StartTime!.Value;
        var endTime = req.EndTime!.Value;
        var orId = req.OrId!.Value;
        var patientId = req.PatientNationalId.Trim();

        if (endTime <= startTime)
            return ServiceResult<SurgeryDto>.Fail(ServiceError.ValidationFailed, "End time must be after start time.");

        if (!ClinicalHelpers.IsUpcoming(surgeryDate, startTime))
            return ServiceResult<SurgeryDto>.Fail(ServiceError.ValidationFailed, "Surgery date and start time cannot be in the past.");

        if (!await db.Patients.AnyAsync(p => p.NationalId == patientId, ct))
            return ServiceResult<SurgeryDto>.Fail(ServiceError.NotFound, "Patient not found.");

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
            return ServiceResult<SurgeryDto>.Fail(conflictError.Error, conflictError.Message!);

        var nextId = (await db.Surgeries.MaxAsync(s => (long?)s.SurgeryId, ct) ?? 0) + 1;
        var surgery = new Surgery
        {
            SurgeryId = nextId,
            ProcedureName = req.ProcedureName.Trim(),
            SurgeryDate = surgeryDate,
            StartTime = startTime,
            EndTime = endTime,
            SurgeryStatus = "Scheduled",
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

        if (!ClinicalHelpers.TryNormalizeStatus(req.Status, ClinicalHelpers.SurgeryStatuses, out var normalizedStatus))
        {
            return ServiceResult.Fail(ServiceError.ValidationFailed,
                "Status must be one of: Scheduled, In Progress, Completed, Cancelled.");
        }

        var surgery = await db.Surgeries.FirstOrDefaultAsync(s => s.SurgeryId == surgeryId, ct);
        if (surgery is null)
            return ServiceResult.Fail(ServiceError.NotFound, "Surgery not found.");

        if (surgery.DoctorNationalId != doctorNationalId)
            return ServiceResult.Fail(ServiceError.Forbidden, "You can only update your own surgeries.");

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
        if (doctorCheck is not null) return ServiceResult<SurgeryDto>.Fail(doctorCheck.Error, doctorCheck.Message!);

        var surgery = await db.Surgeries.FirstOrDefaultAsync(s => s.SurgeryId == surgeryId, ct);
        if (surgery is null)
            return ServiceResult<SurgeryDto>.Fail(ServiceError.NotFound, "Surgery not found.");

        if (surgery.DoctorNationalId != doctorNationalId)
            return ServiceResult<SurgeryDto>.Fail(ServiceError.Forbidden, "You can only reschedule your own surgeries.");

        if (string.Equals(surgery.SurgeryStatus, "Completed", StringComparison.OrdinalIgnoreCase)
            || string.Equals(surgery.SurgeryStatus, "Cancelled", StringComparison.OrdinalIgnoreCase))
        {
            return ServiceResult<SurgeryDto>.Fail(ServiceError.ValidationFailed, $"Cannot reschedule a surgery with status '{surgery.SurgeryStatus}'.");
        }

        var newDate = req.SurgeryDate!.Value;
        var newStart = req.StartTime!.Value;
        var newEnd = req.EndTime!.Value;
        var targetOrId = req.OrId ?? surgery.OrId;

        if (newEnd <= newStart)
            return ServiceResult<SurgeryDto>.Fail(ServiceError.ValidationFailed, "End time must be after start time.");

        if (!ClinicalHelpers.IsUpcoming(newDate, newStart))
            return ServiceResult<SurgeryDto>.Fail(ServiceError.ValidationFailed, "Rescheduled surgery date and start time cannot be in the past.");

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
            return ServiceResult<SurgeryDto>.Fail(conflictError.Error, conflictError.Message!);

        surgery.SurgeryDate = newDate;
        surgery.StartTime = newStart;
        surgery.EndTime = newEnd;
        surgery.OrId = targetOrId;
        surgery.SurgeryStatus = "Scheduled";

        await db.SaveChangesAsync(ct);
        var updated = await LoadSurgeryDtoAsync(surgery.SurgeryId, ct);
        return ServiceResult<SurgeryDto>.Ok(updated!);
    }

    private async Task<ServiceResult?> EnsureDoctorAsync(string? doctorNationalId, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(doctorNationalId))
            return ServiceResult.Fail(ServiceError.Unauthorized, "Invalid credentials.");

        var exists = await db.Doctors.AnyAsync(d => d.NationalId == doctorNationalId, ct);
        return exists
            ? null
            : ServiceResult.Fail(ServiceError.Forbidden, "Doctor profile not found.");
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
            return ServiceResult.Fail(ServiceError.NotFound, "Operating room not found.");

        if (!string.Equals(or.OrStatus, "Available", StringComparison.OrdinalIgnoreCase))
            return ServiceResult.Fail(ServiceError.ValidationFailed, $"Operating room '{or.OrName}' is currently '{or.OrStatus}' and not available.");

        var orConflict = await db.Surgeries.AnyAsync(s =>
            (excludeSurgeryId == null || s.SurgeryId != excludeSurgeryId.Value)
            && s.OrId == orId
            && s.SurgeryDate == surgeryDate
            && s.SurgeryStatus != "Cancelled"
            && s.StartTime < endTime
            && s.EndTime > startTime, ct);
        if (orConflict)
            return ServiceResult.Fail(ServiceError.Conflict, $"Operating room '{or.OrName}' already has a surgery scheduled during that time slot.");

        var doctorConflict = await db.Surgeries.AnyAsync(s =>
            (excludeSurgeryId == null || s.SurgeryId != excludeSurgeryId.Value)
            && s.DoctorNationalId == doctorNationalId
            && s.SurgeryDate == surgeryDate
            && s.SurgeryStatus != "Cancelled"
            && s.StartTime < endTime
            && s.EndTime > startTime, ct);
        if (doctorConflict)
            return ServiceResult.Fail(ServiceError.Conflict, "You already have another surgery scheduled during that time slot.");

        var patientConflict = await db.Surgeries.AnyAsync(s =>
            (excludeSurgeryId == null || s.SurgeryId != excludeSurgeryId.Value)
            && s.PatientNationalId == patientNationalId
            && s.SurgeryDate == surgeryDate
            && s.SurgeryStatus != "Cancelled"
            && s.StartTime < endTime
            && s.EndTime > startTime, ct);
        if (patientConflict)
            return ServiceResult.Fail(ServiceError.Conflict, "The patient already has another surgery scheduled during that time slot.");

        return null;
    }

    private async Task<bool> IsBedOccupiedAsync(int roomBedNo, string? excludeAdmissionId, CancellationToken ct) =>
        await db.Admissions.AnyAsync(a =>
            (excludeAdmissionId == null || a.AdmissionId != excludeAdmissionId)
            && a.RoomBedNo == roomBedNo
            && a.DischargeDate == null
            && a.AdmissionStatus != "Discharged"
            && a.AdmissionStatus != "Cancelled", ct);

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
            ClinicalHelpers.FormatFullName(raw.PatFirst, raw.PatMiddle, raw.PatLast),
            raw.AdmittingDoctor,
            ClinicalHelpers.FormatFullName(raw.DocFirst, raw.DocMiddle, raw.DocLast),
            raw.AdmissionDate,
            raw.DischargeDate,
            ClinicalHelpers.CalculateLengthOfStay(raw.AdmissionDate, raw.DischargeDate),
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
                s.SurgeryDate,
                s.StartTime,
                s.EndTime,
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
            raw.SurgeryDate,
            raw.StartTime,
            raw.EndTime,
            raw.SurgeryStatus,
            raw.PatientNationalId,
            ClinicalHelpers.FormatFullName(raw.PatFirst, raw.PatMiddle, raw.PatLast),
            raw.DoctorNationalId,
            ClinicalHelpers.FormatFullName(raw.DocFirst, raw.DocMiddle, raw.DocLast),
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
        || string.Equals(rx.RxStatus, "Dispensed", StringComparison.OrdinalIgnoreCase)
        || string.Equals(rx.RxStatus, "Cancelled", StringComparison.OrdinalIgnoreCase);
}

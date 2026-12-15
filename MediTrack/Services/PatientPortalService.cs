using MediTrack.Data;
using MediTrack.Data.Entities;
using MediTrack.Dtos;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Services;

public class PatientPortalService(AppDbContext db, PasswordService passwords)
{
    public async Task<ServiceResult<PatientContactDto>> GetContactProfileAsync(string patientNationalId, CancellationToken ct)
    {
        var patient = await db.Patients
            .AsNoTracking()
            .Include(p => p.National).ThenInclude(n => n.PersonPhones)
            .FirstOrDefaultAsync(p => p.NationalId == patientNationalId, ct);

        if (patient is null)
            return ServiceResult<PatientContactDto>.Fail(ServiceError.NotFound, "Patient profile not found.");

        return ServiceResult<PatientContactDto>.Ok(MapContactDto(patient.National));
    }

    public async Task<ServiceResult<PatientContactDto>> UpdateContactProfileAsync(
        string patientNationalId,
        UpdatePatientContactRequest req,
        CancellationToken ct)
    {
        var patient = await db.Patients
            .Include(p => p.National).ThenInclude(n => n.PersonPhones)
            .FirstOrDefaultAsync(p => p.NationalId == patientNationalId, ct);

        if (patient is null)
            return ServiceResult<PatientContactDto>.Fail(ServiceError.NotFound, "Patient profile not found.");

        var person = patient.National;

        if (!string.IsNullOrWhiteSpace(req.Email))
        {
            var normalizedEmail = req.Email.Trim().ToLowerInvariant();
            if (!string.Equals(person.Email, normalizedEmail, StringComparison.OrdinalIgnoreCase) &&
                await db.People.AnyAsync(p => p.Email == normalizedEmail && p.NationalId != patientNationalId, ct))
            {
                return ServiceResult<PatientContactDto>.Fail(ServiceError.AlreadyExists, "Email is already in use by another account.");
            }
            person.Email = normalizedEmail;
        }

        if (!string.IsNullOrWhiteSpace(req.Street)) person.Street = req.Street.Trim();
        if (!string.IsNullOrWhiteSpace(req.City)) person.City = req.City.Trim();
        if (!string.IsNullOrWhiteSpace(req.Governorate)) person.Governorate = req.Governorate.Trim();

        if (req.PhoneNumbers is not null)
        {
            var desiredPhones = req.PhoneNumbers
                .Select(p => p.Trim())
                .Where(p => p.Length > 0)
                .ToHashSet(StringComparer.Ordinal);

            var toRemove = person.PersonPhones.Where(ph => !desiredPhones.Contains(ph.PhoneNo)).ToList();
            db.PersonPhones.RemoveRange(toRemove);

            var existingPhones = person.PersonPhones.Select(ph => ph.PhoneNo).ToHashSet(StringComparer.Ordinal);
            foreach (var phone in desiredPhones.Where(p => !existingPhones.Contains(p)))
                db.PersonPhones.Add(new PersonPhone { NationalId = patientNationalId, PhoneNo = phone });
        }

        await db.SaveChangesAsync(ct);

        var updated = await db.People
            .AsNoTracking()
            .Include(p => p.PersonPhones)
            .FirstAsync(p => p.NationalId == patientNationalId, ct);

        return ServiceResult<PatientContactDto>.Ok(MapContactDto(updated));
    }

    public async Task<ServiceResult> ChangePasswordAsync(
        string patientNationalId,
        ChangePasswordRequest req,
        CancellationToken ct)
    {
        if (!await db.Patients.AnyAsync(p => p.NationalId == patientNationalId, ct))
            return ServiceResult.Fail(ServiceError.NotFound, "Patient profile not found.");

        var auth = await db.PersonAuths.FirstOrDefaultAsync(a => a.NationalId == patientNationalId, ct);
        if (auth?.PasswordHash is null || !passwords.Verify(auth.PasswordHash, req.CurrentPassword))
            return ServiceResult.Fail(ServiceError.InvalidCredentials, "Current password is incorrect.");

        auth.PasswordHash = passwords.Hash(req.NewPassword);
        await db.SaveChangesAsync(ct);
        return ServiceResult.Ok("Password updated successfully.");
    }

    public async Task<ServiceResult<PatientMedicalInfoDto>> GetMedicalInfoAsync(string patientNationalId, CancellationToken ct)
    {
        var patient = await db.Patients
            .AsNoTracking()
            .Include(p => p.PatientAllergies)
            .FirstOrDefaultAsync(p => p.NationalId == patientNationalId, ct);

        if (patient is null)
            return ServiceResult<PatientMedicalInfoDto>.Fail(ServiceError.NotFound, "Patient profile not found.");

        return ServiceResult<PatientMedicalInfoDto>.Ok(MapMedicalInfo(patient));
    }

    public async Task<ServiceResult<PatientMedicalInfoDto>> UpdateEmergencyContactAsync(
        string patientNationalId,
        UpdateEmergencyContactRequest req,
        CancellationToken ct)
    {
        var patient = await db.Patients
            .Include(p => p.PatientAllergies)
            .FirstOrDefaultAsync(p => p.NationalId == patientNationalId, ct);

        if (patient is null)
            return ServiceResult<PatientMedicalInfoDto>.Fail(ServiceError.NotFound, "Patient profile not found.");

        patient.EmergencyContactName = req.EmergencyContactName.Trim();
        patient.EmergencyContactPhone = req.EmergencyContactPhone.Trim();
        patient.EmergencyRelationship = req.EmergencyRelationship.Trim();

        await db.SaveChangesAsync(ct);
        return ServiceResult<PatientMedicalInfoDto>.Ok(MapMedicalInfo(patient));
    }

    public async Task<ServiceResult<PatientInsuranceDto>> GetInsuranceInfoAsync(string patientNationalId, CancellationToken ct)
    {
        var patient = await db.Patients
            .AsNoTracking()
            .Include(p => p.Company)
            .FirstOrDefaultAsync(p => p.NationalId == patientNationalId, ct);

        if (patient is null)
            return ServiceResult<PatientInsuranceDto>.Fail(ServiceError.NotFound, "Patient profile not found.");

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var isExpired = patient.ExpiryDate is DateOnly exp && exp < today;

        return ServiceResult<PatientInsuranceDto>.Ok(new PatientInsuranceDto(
            patient.Company is not null,
            patient.CompanyId,
            patient.Company?.CompanyName,
            patient.Company?.PolicyType,
            patient.Company?.PhoneNo,
            patient.Company?.Email,
            patient.Company?.Address,
            patient.PolicyNo,
            patient.ExpiryDate,
            isExpired,
            patient.Company?.DiscountPercentage,
            patient.Company?.CoverageLimit));
    }

    public async Task<ServiceResult<IReadOnlyList<PatientAdmissionDto>>> GetAdmissionsAsync(string patientNationalId, CancellationToken ct)
    {
        if (!await db.Patients.AnyAsync(p => p.NationalId == patientNationalId, ct))
            return ServiceResult<IReadOnlyList<PatientAdmissionDto>>.Fail(ServiceError.NotFound, "Patient profile not found.");

        var admissions = await db.Admissions
            .AsNoTracking()
            .Include(a => a.AdmittingDoctorNavigation).ThenInclude(d => d.National).ThenInclude(e => e.National)
            .Where(a => a.PatientNationalId == patientNationalId)
            .OrderByDescending(a => a.AdmissionDate)
            .ToListAsync(ct);

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var dtos = admissions.Select(a =>
        {
            var start = DateOnly.FromDateTime(a.AdmissionDate);
            var end = a.DischargeDate ?? today;
            var stayDays = Math.Max(1, end.DayNumber - start.DayNumber);
            var docPerson = a.AdmittingDoctorNavigation.National.National;

            return new PatientAdmissionDto(
                a.AdmissionId,
                a.RoomBedNo,
                a.AdmissionDate,
                a.DischargeDate,
                stayDays,
                a.Reason,
                a.AdmissionStatus,
                a.AdmittingDoctor,
                $"{docPerson.FirstName} {docPerson.MiddleName} {docPerson.LastName}".Trim(),
                a.DispatchId);
        }).ToList();

        return ServiceResult<IReadOnlyList<PatientAdmissionDto>>.Ok(dtos);
    }

    public async Task<ServiceResult<IReadOnlyList<PatientSurgeryDto>>> GetSurgeriesAsync(string patientNationalId, CancellationToken ct)
    {
        if (!await db.Patients.AnyAsync(p => p.NationalId == patientNationalId, ct))
            return ServiceResult<IReadOnlyList<PatientSurgeryDto>>.Fail(ServiceError.NotFound, "Patient profile not found.");

        var surgeries = await db.Surgeries
            .AsNoTracking()
            .Include(s => s.Or).ThenInclude(or => or.Dept)
            .Include(s => s.DoctorNational).ThenInclude(d => d.National).ThenInclude(e => e.National)
            .Where(s => s.PatientNationalId == patientNationalId)
            .OrderByDescending(s => s.SurgeryDate)
            .ThenByDescending(s => s.StartTime)
            .ToListAsync(ct);

        var dtos = surgeries.Select(s =>
        {
            var docPerson = s.DoctorNational.National.National;
            return new PatientSurgeryDto(
                s.SurgeryId,
                s.ProcedureName,
                s.SurgeryDate,
                s.StartTime,
                s.EndTime,
                s.OrId,
                s.Or.OrName,
                s.Or.Floor,
                s.Or.Dept.DeptName,
                s.SurgeryStatus,
                s.DoctorNationalId,
                $"{docPerson.FirstName} {docPerson.MiddleName} {docPerson.LastName}".Trim());
        }).ToList();

        return ServiceResult<IReadOnlyList<PatientSurgeryDto>>.Ok(dtos);
    }

    public async Task<ServiceResult<IReadOnlyList<PatientWearableAssignmentDto>>> GetWearableAndTelemetryAsync(
        string patientNationalId,
        bool includeHistory,
        DateTime? from,
        DateTime? to,
        int limit,
        CancellationToken ct)
    {
        if (!await db.Patients.AnyAsync(p => p.NationalId == patientNationalId, ct))
            return ServiceResult<IReadOnlyList<PatientWearableAssignmentDto>>.Fail(ServiceError.NotFound, "Patient profile not found.");

        var take = Math.Clamp(limit, 1, 500);

        var assignQuery = db.DeviceAssignments
            .AsNoTracking()
            .Include(da => da.Device)
            .Where(da => da.NationalId == patientNationalId);

        if (!includeHistory)
            assignQuery = assignQuery.Where(da => da.ReturnedDate == null);

        var assignments = await assignQuery
            .OrderByDescending(da => da.IssuedDate)
            .ToListAsync(ct);

        var deviceIds = assignments.Select(a => a.DeviceId).Distinct().ToList();
        var readingsQuery = db.TelemetryReadings
            .AsNoTracking()
            .Where(r => deviceIds.Contains(r.DeviceId));

        if (from is DateTime fromDt)
            readingsQuery = readingsQuery.Where(r => r.ReadingTime >= fromDt);
        if (to is DateTime toDt)
            readingsQuery = readingsQuery.Where(r => r.ReadingTime <= toDt);

        var readings = await readingsQuery
            .OrderByDescending(r => r.ReadingTime)
            .ToListAsync(ct);

        var byDevice = readings.GroupBy(r => r.DeviceId).ToDictionary(g => g.Key, g => g.ToList());

        var result = assignments.Select(da =>
        {
            var startDt = da.IssuedDate.ToDateTime(TimeOnly.MinValue);
            var endDt = da.ReturnedDate?.ToDateTime(TimeOnly.MaxValue);

            var mapped = (byDevice.GetValueOrDefault(da.DeviceId) ?? [])
                .Where(r => r.ReadingTime >= startDt && (endDt is null || r.ReadingTime <= endDt.Value))
                .Take(take)
                .Select(r =>
                {
                    var (score, severity, _) = TelemetryAnomalyHelper.Evaluate(r.HeartRateBpm, r.SpO2Percentage, r.EcgRhythm);
                    return new TelemetryReadingDto(
                        r.DeviceId,
                        da.Device.SerialCode,
                        da.Device.DeviceModel,
                        r.ReadingTime,
                        r.HeartRateBpm,
                        r.SpO2Percentage,
                        r.EcgRhythm,
                        score,
                        severity);
                })
                .ToList();

            return new PatientWearableAssignmentDto(
                da.DeviceId,
                da.Device.DeviceModel,
                da.Device.SerialCode,
                da.Device.BatteryLevel,
                da.Device.DeviceStatus,
                da.Device.FirmwareVer,
                da.IssuedDate,
                da.ReturnedDate,
                mapped);
        }).ToList();

        return ServiceResult<IReadOnlyList<PatientWearableAssignmentDto>>.Ok(result);
    }

    public async Task<ServiceResult<IReadOnlyList<PatientAlertDto>>> GetAlertsAndDispatchesAsync(
        string patientNationalId,
        CancellationToken ct)
    {
        if (!await db.Patients.AnyAsync(p => p.NationalId == patientNationalId, ct))
            return ServiceResult<IReadOnlyList<PatientAlertDto>>.Fail(ServiceError.NotFound, "Patient profile not found.");

        var alerts = await db.ClinicalAlerts
            .AsNoTracking()
            .Include(a => a.ReviewedByNavigation!).ThenInclude(d => d.National).ThenInclude(e => e.National)
            .Include(a => a.TelemetryReading)
            .Include(a => a.AmbulanceDispatch)
            .Where(a => a.PatientNationalId == patientNationalId)
            .OrderByDescending(a => a.TriggeredAt)
            .ToListAsync(ct);

        var dtos = alerts.Select(ClinicalAlertMapper.ToPatientAlertDto).ToList();

        return ServiceResult<IReadOnlyList<PatientAlertDto>>.Ok(dtos);
    }

    private static PatientContactDto MapContactDto(Person person) =>
        new(
            person.NationalId,
            person.Username,
            person.FirstName,
            person.MiddleName,
            person.LastName,
            person.Gender,
            person.BirthDate,
            person.Email,
            person.Street,
            person.City,
            person.Governorate,
            person.PersonPhones.Select(ph => ph.PhoneNo).ToList());

    private static PatientMedicalInfoDto MapMedicalInfo(Patient patient) =>
        new(
            patient.BloodType,
            patient.PatientAllergies.Select(a => a.Allergy).ToList(),
            patient.EmergencyContactName,
            patient.EmergencyContactPhone,
            patient.EmergencyRelationship);
}

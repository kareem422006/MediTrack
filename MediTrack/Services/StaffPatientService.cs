using MediTrack.Data;
using MediTrack.Data.Entities;
using MediTrack.Dtos;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Services;

public class StaffPatientService(AppDbContext db, PasswordService passwords)
{
    public async Task<ServiceResult<PatientDetailDto>> RegisterNewPatientAsync(
        string staffNationalId,
        StaffRegisterPatientRequest req,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult<PatientDetailDto>.Fail(ServiceError.Forbidden, "Only valid staff members can register patients.");

        var nationalId = req.NationalId.Trim();
        var email = req.Email.Trim().ToLowerInvariant();
        var username = string.IsNullOrWhiteSpace(req.Username) ? null : req.Username.Trim().ToLowerInvariant();

        var exists = await db.People.AnyAsync(p =>
            p.NationalId == nationalId || p.Email == email ||
            (username != null && p.Username == username), ct);
        if (exists)
            return ServiceResult<PatientDetailDto>.Fail(ServiceError.AlreadyExists, "A person with this National ID, email, or username already exists.");

        var companyId = TrimOrNull(req.Patient?.CompanyId);
        var policyNo = TrimOrNull(req.Patient?.PolicyNo);
        if (companyId is not null)
        {
            if (policyNo is null)
                return ServiceResult<PatientDetailDto>.Fail(ServiceError.ValidationFailed, "Policy number is required when enrolling in an insurance company.");
            if (!await db.InsuranceCompanies.AnyAsync(c => c.CompanyId == companyId, ct))
                return ServiceResult<PatientDetailDto>.Fail(ServiceError.ValidationFailed, "Insurance company not found.");
        }

        db.People.Add(new Person
        {
            NationalId = nationalId,
            Username = username,
            Email = email,
            FirstName = req.FirstName.Trim(),
            MiddleName = req.MiddleName.Trim(),
            LastName = req.LastName.Trim(),
            Gender = req.Gender.Trim(),
            BirthDate = req.BirthDate!.Value,
            Street = req.Street.Trim(),
            City = req.City.Trim(),
            Governorate = req.Governorate.Trim()
        });

        if (req.PhoneNumbers is { Count: > 0 })
        {
            foreach (var phone in req.PhoneNumbers.Select(p => p.Trim()).Distinct(StringComparer.Ordinal))
            {
                db.PersonPhones.Add(new PersonPhone
                {
                    NationalId = nationalId,
                    PhoneNo = phone
                });
            }
        }

        db.PersonAuths.Add(new PersonAuth
        {
            NationalId = nationalId,
            PasswordHash = passwords.Hash(req.Password),
            EmailConfirmed = req.ConfirmEmailImmediately
        });

        db.Patients.Add(new Patient
        {
            NationalId = nationalId,
            BloodType = TrimOrNull(req.Patient?.BloodType),
            EmergencyContactName = TrimOrNull(req.Patient?.EmergencyContactName),
            EmergencyContactPhone = TrimOrNull(req.Patient?.EmergencyContactPhone),
            EmergencyRelationship = TrimOrNull(req.Patient?.EmergencyRelationship),
            CompanyId = companyId,
            PolicyNo = companyId is not null ? policyNo : null,
            ExpiryDate = companyId is not null ? req.Patient?.ExpiryDate : null,
            RegisteredBy = staffNationalId,
            RegistrationDate = req.RegistrationDate ?? DateOnly.FromDateTime(DateTime.UtcNow)
        });

        if (req.Allergies is { Count: > 0 })
        {
            foreach (var allergy in req.Allergies.Select(a => a.Trim()).Where(a => a.Length > 0).Distinct(StringComparer.OrdinalIgnoreCase))
            {
                db.PatientAllergies.Add(new PatientAllergy
                {
                    NationalId = nationalId,
                    Allergy = allergy
                });
            }
        }

        await db.SaveChangesAsync(ct);

        var created = await LoadPatientDetailAsync(nationalId, ct);
        return ServiceResult<PatientDetailDto>.Ok(created!);
    }

    public async Task<ServiceResult<PatientDetailDto>> LinkEmployeeAsPatientAsync(
        string staffNationalId,
        LinkEmployeeAsPatientRequest req,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult<PatientDetailDto>.Fail(ServiceError.Forbidden, "Only valid staff members can link employee patient profiles.");

        var employeeId = req.EmployeeNationalId.Trim();
        if (!await db.Employees.AnyAsync(e => e.NationalId == employeeId, ct))
            return ServiceResult<PatientDetailDto>.Fail(ServiceError.NotFound, "Employee record not found.");

        if (await db.Patients.AnyAsync(p => p.NationalId == employeeId, ct))
            return ServiceResult<PatientDetailDto>.Fail(ServiceError.AlreadyExists, "This employee already has a patient profile.");

        var companyId = TrimOrNull(req.Patient?.CompanyId);
        var policyNo = TrimOrNull(req.Patient?.PolicyNo);
        if (companyId is not null)
        {
            if (policyNo is null)
                return ServiceResult<PatientDetailDto>.Fail(ServiceError.ValidationFailed, "Policy number is required when enrolling in an insurance company.");
            if (!await db.InsuranceCompanies.AnyAsync(c => c.CompanyId == companyId, ct))
                return ServiceResult<PatientDetailDto>.Fail(ServiceError.ValidationFailed, "Insurance company not found.");
        }

        db.Patients.Add(new Patient
        {
            NationalId = employeeId,
            BloodType = TrimOrNull(req.Patient?.BloodType),
            EmergencyContactName = TrimOrNull(req.Patient?.EmergencyContactName),
            EmergencyContactPhone = TrimOrNull(req.Patient?.EmergencyContactPhone),
            EmergencyRelationship = TrimOrNull(req.Patient?.EmergencyRelationship),
            CompanyId = companyId,
            PolicyNo = companyId is not null ? policyNo : null,
            ExpiryDate = companyId is not null ? req.Patient?.ExpiryDate : null,
            RegisteredBy = staffNationalId,
            RegistrationDate = req.RegistrationDate ?? DateOnly.FromDateTime(DateTime.UtcNow)
        });

        if (req.Allergies is { Count: > 0 })
        {
            foreach (var allergy in req.Allergies.Select(a => a.Trim()).Where(a => a.Length > 0).Distinct(StringComparer.OrdinalIgnoreCase))
            {
                db.PatientAllergies.Add(new PatientAllergy
                {
                    NationalId = employeeId,
                    Allergy = allergy
                });
            }
        }

        await db.SaveChangesAsync(ct);

        var created = await LoadPatientDetailAsync(employeeId, ct);
        return ServiceResult<PatientDetailDto>.Ok(created!);
    }

    public async Task<ServiceResult<PatientDetailDto>> UpdatePatientAsync(
        string staffNationalId,
        string patientNationalId,
        StaffUpdatePatientRequest req,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult<PatientDetailDto>.Fail(ServiceError.Forbidden, "Only valid staff members can update patients.");

        var id = patientNationalId.Trim();
        var patient = await db.Patients
            .Include(p => p.National).ThenInclude(person => person.PersonPhones)
            .Include(p => p.PatientAllergies)
            .FirstOrDefaultAsync(p => p.NationalId == id, ct);

        if (patient is null)
            return ServiceResult<PatientDetailDto>.Fail(ServiceError.NotFound, "Patient not found.");

        var person = patient.National;

        if (!string.IsNullOrWhiteSpace(req.Email))
        {
            var normalizedEmail = req.Email.Trim().ToLowerInvariant();
            if (!string.Equals(person.Email, normalizedEmail, StringComparison.OrdinalIgnoreCase) &&
                await db.People.AnyAsync(p => p.Email == normalizedEmail && p.NationalId != id, ct))
            {
                return ServiceResult<PatientDetailDto>.Fail(ServiceError.AlreadyExists, "Email is already in use by another account.");
            }
            person.Email = normalizedEmail;
        }

        if (!string.IsNullOrWhiteSpace(req.FirstName)) person.FirstName = req.FirstName.Trim();
        if (!string.IsNullOrWhiteSpace(req.MiddleName)) person.MiddleName = req.MiddleName.Trim();
        if (!string.IsNullOrWhiteSpace(req.LastName)) person.LastName = req.LastName.Trim();
        if (!string.IsNullOrWhiteSpace(req.Gender)) person.Gender = req.Gender.Trim();
        if (req.BirthDate is DateOnly birthDate) person.BirthDate = birthDate;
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
                db.PersonPhones.Add(new PersonPhone { NationalId = id, PhoneNo = phone });
        }

        if (req.BloodType is not null) patient.BloodType = TrimOrNull(req.BloodType);
        if (req.EmergencyContactName is not null) patient.EmergencyContactName = TrimOrNull(req.EmergencyContactName);
        if (req.EmergencyContactPhone is not null) patient.EmergencyContactPhone = TrimOrNull(req.EmergencyContactPhone);
        if (req.EmergencyRelationship is not null) patient.EmergencyRelationship = TrimOrNull(req.EmergencyRelationship);

        if (req.Allergies is not null)
        {
            var desiredAllergies = req.Allergies
                .Select(a => a.Trim())
                .Where(a => a.Length > 0)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();

            var desiredSet = desiredAllergies.ToHashSet(StringComparer.OrdinalIgnoreCase);
            var toRemove = patient.PatientAllergies.Where(a => !desiredSet.Contains(a.Allergy)).ToList();
            db.PatientAllergies.RemoveRange(toRemove);

            var existingSet = patient.PatientAllergies.Select(a => a.Allergy).ToHashSet(StringComparer.OrdinalIgnoreCase);
            foreach (var allergy in desiredAllergies.Where(a => !existingSet.Contains(a)))
                db.PatientAllergies.Add(new PatientAllergy { NationalId = id, Allergy = allergy });
        }

        await db.SaveChangesAsync(ct);

        var updated = await LoadPatientDetailAsync(id, ct);
        return ServiceResult<PatientDetailDto>.Ok(updated!);
    }

    public async Task<ServiceResult<PatientDetailDto>> UpdatePatientInsuranceAsync(
        string staffNationalId,
        string patientNationalId,
        UpdatePatientInsuranceRequest req,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult<PatientDetailDto>.Fail(ServiceError.Forbidden, "Only valid staff members can update patient insurance.");

        var id = patientNationalId.Trim();
        var patient = await db.Patients.FirstOrDefaultAsync(p => p.NationalId == id, ct);
        if (patient is null)
            return ServiceResult<PatientDetailDto>.Fail(ServiceError.NotFound, "Patient not found.");

        var companyId = TrimOrNull(req.CompanyId);
        if (companyId is null)
        {
            patient.CompanyId = null;
            patient.PolicyNo = null;
            patient.ExpiryDate = null;
        }
        else
        {
            if (!await db.InsuranceCompanies.AnyAsync(c => c.CompanyId == companyId, ct))
                return ServiceResult<PatientDetailDto>.Fail(ServiceError.NotFound, "Insurance company not found.");

            patient.CompanyId = companyId;
            patient.PolicyNo = TrimOrNull(req.PolicyNo);
            patient.ExpiryDate = req.ExpiryDate;
        }

        await db.SaveChangesAsync(ct);

        var updated = await LoadPatientDetailAsync(id, ct);
        return ServiceResult<PatientDetailDto>.Ok(updated!);
    }

    public async Task<ServiceResult<PatientDetailDto>> GetPatientByIdAsync(
        string staffNationalId,
        string patientNationalId,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult<PatientDetailDto>.Fail(ServiceError.Forbidden, "Staff profile not found.");

        var detail = await LoadPatientDetailAsync(patientNationalId.Trim(), ct);
        return detail is null
            ? ServiceResult<PatientDetailDto>.Fail(ServiceError.NotFound, "Patient not found.")
            : ServiceResult<PatientDetailDto>.Ok(detail);
    }

    public async Task<ServiceResult<IReadOnlyList<InsuranceCompanyDto>>> GetInsuranceCompaniesAsync(
        string staffNationalId,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult<IReadOnlyList<InsuranceCompanyDto>>.Fail(ServiceError.Forbidden, "Staff profile not found.");

        var companies = await db.InsuranceCompanies
            .AsNoTracking()
            .OrderBy(c => c.CompanyName)
            .Select(c => new InsuranceCompanyDto(
                c.CompanyId,
                c.CompanyName,
                c.PolicyType,
                c.DiscountPercentage,
                c.CoverageLimit,
                c.PhoneNo,
                c.Email,
                c.Address))
            .ToListAsync(ct);

        return ServiceResult<IReadOnlyList<InsuranceCompanyDto>>.Ok(companies);
    }

    private async Task<PatientDetailDto?> LoadPatientDetailAsync(string nationalId, CancellationToken ct)
    {
        var p = await db.Patients
            .AsNoTracking()
            .Include(x => x.National).ThenInclude(n => n.PersonPhones)
            .Include(x => x.National).ThenInclude(n => n.Employee)
            .Include(x => x.PatientAllergies)
            .Include(x => x.Company)
            .FirstOrDefaultAsync(x => x.NationalId == nationalId, ct);

        if (p is null) return null;

        return new PatientDetailDto(
            p.NationalId,
            p.National.Username,
            p.National.Email,
            p.National.FirstName,
            p.National.MiddleName,
            p.National.LastName,
            p.National.Gender,
            p.National.BirthDate,
            p.National.Street,
            p.National.City,
            p.National.Governorate,
            p.National.PersonPhones.Select(ph => ph.PhoneNo).ToList(),
            p.National.Employee is not null,
            p.BloodType,
            p.PatientAllergies.Select(a => a.Allergy).ToList(),
            p.EmergencyContactName,
            p.EmergencyContactPhone,
            p.EmergencyRelationship,
            p.RegisteredBy,
            p.RegistrationDate,
            p.CompanyId,
            p.Company?.CompanyName,
            p.PolicyNo,
            p.ExpiryDate,
            p.Company?.DiscountPercentage,
            p.Company?.CoverageLimit);
    }

    private static string? TrimOrNull(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}

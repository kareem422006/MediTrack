using System.ComponentModel.DataAnnotations;

namespace MediTrack.Dtos;

public record StaffRegisterPatientRequest : PersonRequestBase
{
    public PatientDetails? Patient { get; init; }

    public IReadOnlyList<string>? Allergies { get; init; }

    public DateOnly? RegistrationDate { get; init; }

    public bool ConfirmEmailImmediately { get; init; } = true;
}

public record LinkEmployeeAsPatientRequest
{
    [Required, StringLength(20)]
    public string EmployeeNationalId { get; init; } = "";

    public PatientDetails? Patient { get; init; }

    public IReadOnlyList<string>? Allergies { get; init; }

    public DateOnly? RegistrationDate { get; init; }
}

public record StaffUpdatePatientRequest : IValidatableObject
{
    [StringLength(40)]
    public string? FirstName { get; init; }

    [StringLength(40)]
    public string? MiddleName { get; init; }

    [StringLength(40)]
    public string? LastName { get; init; }

    [StringLength(10)]
    public string? Gender { get; init; }

    public DateOnly? BirthDate { get; init; }

    [EmailAddress, StringLength(100)]
    public string? Email { get; init; }

    [StringLength(30)]
    public string? Street { get; init; }

    [StringLength(20)]
    public string? City { get; init; }

    [StringLength(40)]
    public string? Governorate { get; init; }

    public IReadOnlyList<string>? PhoneNumbers { get; init; }

    [StringLength(20)]
    public string? BloodType { get; init; }

    [StringLength(50)]
    public string? EmergencyContactName { get; init; }

    [StringLength(20)]
    public string? EmergencyContactPhone { get; init; }

    [StringLength(20)]
    public string? EmergencyRelationship { get; init; }

    public IReadOnlyList<string>? Allergies { get; init; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (PhoneNumbers is not null)
        {
            foreach (var p in PhoneNumbers)
            {
                var trimmed = p?.Trim();
                if (string.IsNullOrEmpty(trimmed))
                    yield return new ValidationResult("Phone number cannot be empty.", [nameof(PhoneNumbers)]);
                else if (trimmed.Length > 20)
                    yield return new ValidationResult("Phone number cannot exceed 20 characters.", [nameof(PhoneNumbers)]);
            }
        }

        if (Allergies is not null)
        {
            foreach (var a in Allergies)
            {
                var trimmed = a?.Trim();
                if (string.IsNullOrEmpty(trimmed))
                    yield return new ValidationResult("Allergy entry cannot be empty.", [nameof(Allergies)]);
                else if (trimmed.Length > 100)
                    yield return new ValidationResult("Allergy entry cannot exceed 100 characters.", [nameof(Allergies)]);
            }
        }
    }
}

public record UpdatePatientInsuranceRequest : IValidatableObject
{
    [StringLength(50)]
    public string? CompanyId { get; init; }

    [StringLength(50)]
    public string? PolicyNo { get; init; }

    public DateOnly? ExpiryDate { get; init; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (!string.IsNullOrWhiteSpace(CompanyId) && string.IsNullOrWhiteSpace(PolicyNo))
            yield return new ValidationResult("Policy number is required when enrolling in an insurance company.", [nameof(PolicyNo)]);
    }
}

public record PatientDetailDto(
    string NationalId,
    string? Username,
    string? Email,
    string FirstName,
    string MiddleName,
    string LastName,
    string Gender,
    DateOnly BirthDate,
    string Street,
    string City,
    string Governorate,
    IReadOnlyList<string> PhoneNumbers,
    bool IsEmployee,
    string? BloodType,
    IReadOnlyList<string> Allergies,
    string? EmergencyContactName,
    string? EmergencyContactPhone,
    string? EmergencyRelationship,
    string? RegisteredByStaffId,
    DateOnly? RegistrationDate,
    string? CompanyId,
    string? CompanyName,
    string? PolicyNo,
    DateOnly? ExpiryDate,
    decimal? DiscountPercentage,
    decimal? CoverageLimit);

public record InsuranceCompanyDto(
    string CompanyId,
    string CompanyName,
    string PolicyType,
    decimal DiscountPercentage,
    decimal CoverageLimit,
    string PhoneNo,
    string Email,
    string Address);

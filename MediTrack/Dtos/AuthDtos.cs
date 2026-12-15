using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace MediTrack.Dtos;

public static class CodePurposes
{
    public const string EmailConfirm = "EmailConfirm";
    public const string PasswordReset = "PasswordReset";
}

public enum AuthError
{
    None,
    InvalidCredentials,
    EmailNotConfirmed,
    InvalidCode,
    AlreadyExists,
    NotFound,
    ValidationFailed,
    Forbidden
}

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum LoginAs
{
    Patient,
    Employee
}

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum EmployeeRole
{
    Doctor,
    Staff,
    Admin
}

public record TokenResponse(string AccessToken, string RefreshToken, DateTime AccessExpiresAt);

public record AuthResult(AuthError Error, TokenResponse? Tokens = null, string? Message = null);

public abstract record PersonRequestBase : IValidatableObject
{
    [Required, StringLength(20), RegularExpression(@"^\d+$", ErrorMessage = "National ID must be digits only.")]
    public string NationalId { get; init; } = "";

    [StringLength(30, MinimumLength = 3), RegularExpression(@"^[A-Za-z0-9_.]+$", ErrorMessage = "Username: letters, digits, _ and . only.")]
    public string? Username { get; init; }

    [Required, EmailAddress, StringLength(100)]
    public string Email { get; init; } = "";

    [Required, StringLength(100, MinimumLength = 8)]
    public string Password { get; init; } = "";

    [Required, StringLength(40)]
    public string FirstName { get; init; } = "";

    [StringLength(40)]
    public string? MiddleName { get; init; }

    [Required, StringLength(40)]
    public string LastName { get; init; } = "";

    [Required, StringLength(10)]
    public string Gender { get; init; } = "";

    [Required]
    public DateOnly? BirthDate { get; init; }

    [Required, StringLength(150)]
    public string Street { get; init; } = "";

    [Required, StringLength(80)]
    public string City { get; init; } = "";

    [Required, StringLength(40)]
    public string Governorate { get; init; } = "";

    public IReadOnlyList<string>? PhoneNumbers { get; init; }

    public virtual IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (BirthDate.HasValue)
        {
            var today = DateOnly.FromDateTime(DateTime.UtcNow);
            if (BirthDate.Value < new DateOnly(1900, 1, 1) || BirthDate.Value > today)
                yield return new ValidationResult("Birth date must be between 1900-01-01 and today.", [nameof(BirthDate)]);
        }

        if (PhoneNumbers is null) yield break;

        for (var i = 0; i < PhoneNumbers.Count; i++)
        {
            var phone = PhoneNumbers[i]?.Trim();
            if (string.IsNullOrEmpty(phone))
            {
                yield return new ValidationResult("Phone number cannot be empty.", [nameof(PhoneNumbers)]);
            }
            else if (phone.Length > 20)
            {
                yield return new ValidationResult("Phone number cannot exceed 20 characters.", [nameof(PhoneNumbers)]);
            }
        }
    }
}

public record PatientDetails : IValidatableObject
{
    [StringLength(20)]
    public string? BloodType { get; init; }

    [StringLength(50)]
    public string? EmergencyContactName { get; init; }

    [StringLength(20)]
    public string? EmergencyContactPhone { get; init; }

    [StringLength(20)]
    public string? EmergencyRelationship { get; init; }

    [StringLength(50)]
    public string? CompanyId { get; init; }

    [StringLength(50)]
    public string? PolicyNo { get; init; }

    public DateOnly? ExpiryDate { get; init; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        var hasCompany = !string.IsNullOrWhiteSpace(CompanyId);
        var hasPolicy = !string.IsNullOrWhiteSpace(PolicyNo);
        var hasExpiry = ExpiryDate.HasValue;

        if (hasCompany && !hasPolicy)
            yield return new ValidationResult("Policy number is required when an insurance company is specified.", [nameof(PolicyNo)]);

        if (!hasCompany && (hasPolicy || hasExpiry))
            yield return new ValidationResult("Insurance company ID is required when policy number or expiry date is provided.", [nameof(CompanyId)]);
    }
}

public record DoctorDetails
{
    [Required, StringLength(50)]
    public string Specialization { get; init; } = "";

    [Range(1, long.MaxValue)]
    public long LicenseNo { get; init; }

    [Range(0, int.MaxValue)]
    public int ConsultationFee { get; init; }
}

public record StaffDetails
{
    [Required, StringLength(40)]
    public string JobRole { get; init; } = "";
}

public record AdminEmployeeDetails : IValidatableObject
{
    [Required]
    public DateOnly? HireDate { get; init; }

    [Range(0, int.MaxValue)]
    public int Salary { get; init; }

    public int? DeptId { get; init; }

    [Required]
    public EmployeeRole? Role { get; init; }

    public DoctorDetails? Doctor { get; init; }

    public StaffDetails? Staff { get; init; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        switch (Role)
        {
            case EmployeeRole.Doctor:
                if (Doctor is null)
                    yield return new ValidationResult("Doctor details are required when Role is Doctor.", [nameof(Doctor)]);
                if (Staff is not null)
                    yield return new ValidationResult("Staff details must be omitted when Role is Doctor.", [nameof(Staff)]);
                break;
            case EmployeeRole.Staff:
                if (Staff is null)
                    yield return new ValidationResult("Staff details are required when Role is Staff.", [nameof(Staff)]);
                if (Doctor is not null)
                    yield return new ValidationResult("Doctor details must be omitted when Role is Staff.", [nameof(Doctor)]);
                break;
            case EmployeeRole.Admin:
                if (Doctor is not null)
                    yield return new ValidationResult("Doctor details must be omitted when Role is Admin.", [nameof(Doctor)]);
                if (Staff is not null)
                    yield return new ValidationResult("Staff details must be omitted when Role is Admin.", [nameof(Staff)]);
                break;
        }
    }
}

public record SignupRequest : PersonRequestBase
{
    public PatientDetails? Patient { get; init; }
}

public record AdminCreateEmployeeRequest : PersonRequestBase
{
    [Required]
    public AdminEmployeeDetails Employee { get; init; } = null!;

    public bool IsPatient { get; init; }

    public PatientDetails? Patient { get; init; }
}

public record DevAdminRequest : PersonRequestBase
{
    public DateOnly? HireDate { get; init; }

    [Range(0, int.MaxValue)]
    public int Salary { get; init; }

    public int? DeptId { get; init; }
}

public record LoginRequest(
    [Required] string Identifier,
    [Required] string Password,
    [Required] LoginAs? LoginAs);

public record EmailRequest([property: Required, EmailAddress] string Email);

public record ConfirmEmailRequest(
    [Required, EmailAddress] string Email,
    [Required, StringLength(6, MinimumLength = 6)] string Code);

public record ResetPasswordRequest(
    [Required, EmailAddress] string Email,
    [Required, StringLength(6, MinimumLength = 6)] string Code,
    [Required, StringLength(100, MinimumLength = 8)] string NewPassword);

public record RefreshRequest([Required] string RefreshToken);

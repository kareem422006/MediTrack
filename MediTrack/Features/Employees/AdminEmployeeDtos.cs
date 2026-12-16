using System.ComponentModel.DataAnnotations;
using MediTrack.Features.Auth;
using MediTrack.Features.Profile;

namespace MediTrack.Features.Employees;

public record CreateAdminAccountRequest : PersonRequestBase
{
    [Required]
    public DateOnly? HireDate { get; init; }

    [Range(0, int.MaxValue)]
    public int Salary { get; init; }

    public int? DeptId { get; init; }

    public bool IsPatient { get; init; }

    public PatientDetails? Patient { get; init; }
}

public record CreateDoctorAccountRequest : PersonRequestBase
{
    [Required]
    public DateOnly? HireDate { get; init; }

    [Range(0, int.MaxValue)]
    public int Salary { get; init; }

    public int? DeptId { get; init; }

    [Required, StringLength(50)]
    public string Specialization { get; init; } = string.Empty;

    [Range(1, long.MaxValue)]
    public long LicenseNo { get; init; }

    [Range(0, int.MaxValue)]
    public int ConsultationFee { get; init; }

    public bool IsPatient { get; init; }

    public PatientDetails? Patient { get; init; }
}

public record CreateStaffAccountRequest : PersonRequestBase
{
    [Required]
    public DateOnly? HireDate { get; init; }

    [Range(0, int.MaxValue)]
    public int Salary { get; init; }

    public int? DeptId { get; init; }

    [Required, StringLength(40)]
    public string JobRole { get; init; } = string.Empty;

    public bool IsPatient { get; init; }

    public PatientDetails? Patient { get; init; }
}

public record UpdateEmployeeRequest : IValidatableObject
{
    [StringLength(40)]
    public string? FirstName { get; init; }

    [StringLength(40)]
    public string? MiddleName { get; init; }

    [StringLength(40)]
    public string? LastName { get; init; }

    [EmailAddress, StringLength(100)]
    public string? Email { get; init; }

    [StringLength(30, MinimumLength = 3), RegularExpression(@"^[A-Za-z0-9_.]+$", ErrorMessage = "Username: letters, digits, _ and . only.")]
    public string? Username { get; init; }

    [StringLength(150)]
    public string? Street { get; init; }

    [StringLength(80)]
    public string? City { get; init; }

    [StringLength(40)]
    public string? Governorate { get; init; }

    public IReadOnlyList<string>? PhoneNumbers { get; init; }

    public DateOnly? HireDate { get; init; }

    [Range(0, int.MaxValue)]
    public int? Salary { get; init; }

    [StringLength(40)]
    public string? JobRole { get; init; }

    [StringLength(50)]
    public string? Specialization { get; init; }

    [Range(1, long.MaxValue)]
    public long? LicenseNo { get; init; }

    [Range(0, int.MaxValue)]
    public int? ConsultationFee { get; init; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (FirstName is not null && string.IsNullOrWhiteSpace(FirstName))
            yield return new ValidationResult("First name cannot be blank.", [nameof(FirstName)]);
        if (LastName is not null && string.IsNullOrWhiteSpace(LastName))
            yield return new ValidationResult("Last name cannot be blank.", [nameof(LastName)]);
        if (Street is not null && string.IsNullOrWhiteSpace(Street))
            yield return new ValidationResult("Street cannot be blank.", [nameof(Street)]);
        if (City is not null && string.IsNullOrWhiteSpace(City))
            yield return new ValidationResult("City cannot be blank.", [nameof(City)]);
        if (Governorate is not null && string.IsNullOrWhiteSpace(Governorate))
            yield return new ValidationResult("Governorate cannot be blank.", [nameof(Governorate)]);
        if (JobRole is not null && string.IsNullOrWhiteSpace(JobRole))
            yield return new ValidationResult("Job role cannot be blank.", [nameof(JobRole)]);
        if (Specialization is not null && string.IsNullOrWhiteSpace(Specialization))
            yield return new ValidationResult("Specialization cannot be blank.", [nameof(Specialization)]);

        if (PhoneNumbers is null) yield break;

        for (var i = 0; i < PhoneNumbers.Count; i++)
        {
            var phone = PhoneNumbers[i]?.Trim();
            if (string.IsNullOrEmpty(phone))
                yield return new ValidationResult("Phone number cannot be empty.", [nameof(PhoneNumbers)]);
            else if (phone.Length > 20)
                yield return new ValidationResult("Phone number cannot exceed 20 characters.", [nameof(PhoneNumbers)]);
        }
    }
}

public record ReactivateEmployeeRequest(
    [Required, StringLength(100, MinimumLength = 8)] string NewPassword,
    bool ConfirmEmailImmediately = true);

public record AssignEmployeeDepartmentRequest(int? DeptId);

public record EmployeeDirectoryQuery(
    string? Search = null,
    EmployeeRole? Role = null,
    int? DeptId = null,
    bool UnassignedOnly = false,
    bool? IsActive = null,
    string? Specialization = null,
    string? JobRole = null,
    int Page = 1,
    int PageSize = 20);

/// <param name="CreatedByNationalId">Creator of the admin role; always null for non-admins because the database does not record who created doctors or staff.</param>
/// <param name="CreatedByName">Creator of the admin role; always null for non-admins because the database does not record who created doctors or staff.</param>
public record EmployeeDirectoryItemDto(
    string NationalId,
    string? Username,
    string? Email,
    string FirstName,
    string? MiddleName,
    string LastName,
    string FullName,
    string Gender,
    IReadOnlyList<string> PhoneNumbers,
    DateOnly HireDate,
    int Salary,
    int YearsOfService,
    int? DeptId,
    string? DeptName,
    IReadOnlyList<string> Roles,
    bool IsAdmin,
    string? CreatedByAdminId,
    bool IsDepartmentHead,
    int? HeadOfDeptId,
    bool IsActive,
    bool EmailConfirmed,
    DoctorProfileSummaryDto? Doctor,
    string? JobRole,
    string? CreatedByNationalId = null,
    string? CreatedByName = null);

/// <param name="CreatedByNationalId">Creator of the admin role; always null for non-admins because the database does not record who created doctors or staff.</param>
/// <param name="CreatedByName">Creator of the admin role; always null for non-admins because the database does not record who created doctors or staff.</param>
public record EmployeeDetailDto(
    string NationalId,
    string? Username,
    string? Email,
    string FirstName,
    string? MiddleName,
    string LastName,
    string FullName,
    string Gender,
    DateOnly BirthDate,
    string Street,
    string City,
    string Governorate,
    IReadOnlyList<string> PhoneNumbers,
    DateOnly HireDate,
    int Salary,
    int YearsOfService,
    int? DeptId,
    string? DeptName,
    IReadOnlyList<string> Roles,
    bool IsAdmin,
    string? CreatedByAdminId,
    bool IsDepartmentHead,
    int? HeadOfDeptId,
    bool IsPatient,
    bool IsActive,
    bool EmailConfirmed,
    DoctorProfileSummaryDto? Doctor,
    string? JobRole,
    int ShiftsCount,
    string? CreatedByNationalId = null,
    string? CreatedByName = null);

public record EmployeeDepartmentTransferDto(
    string NationalId,
    string FullName,
    int? PreviousDeptId,
    string? PreviousDeptName,
    int? NewDeptId,
    string? NewDeptName);

using System.ComponentModel.DataAnnotations;

namespace MediTrack.Features.Profile;

public record AssignedDepartmentDto(
    int DeptId,
    string DeptName,
    int Building,
    int Floor,
    string PhoneNo,
    string HeadNationalId,
    string HeadName,
    DateOnly? HeadStartDate);

public record DoctorProfileSummaryDto(
    string Specialization,
    long LicenseNo,
    int ConsultationFee);

public record EmployeeShiftItemDto(
    long ShiftId,
    DateTime StartDatetime,
    DateTime EndDatetime,
    DateOnly ShiftDate,
    TimeOnly StartTime,
    TimeOnly EndTime,
    string ShiftType,
    double DurationHours);

public record EmployeeOwnProfileDto(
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
    IReadOnlyList<string> Roles,
    bool IsAdmin,
    string? CreatedByAdminId,
    string? JobRole,
    DoctorProfileSummaryDto? Doctor,
    AssignedDepartmentDto? Department,
    int? HeadOfDepartmentId,
    int TotalShiftsCount,
    double TotalScheduledHours,
    IReadOnlyList<EmployeeShiftItemDto> Shifts);

public record MyShiftsResponseDto(
    string EmployeeNationalId,
    int TotalShifts,
    double TotalHours,
    IReadOnlyList<EmployeeShiftItemDto> Shifts);

public record UpdateMyContactRequest : IValidatableObject
{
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

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (Street is not null && string.IsNullOrWhiteSpace(Street))
            yield return new ValidationResult("Street cannot be blank.", [nameof(Street)]);

        if (City is not null && string.IsNullOrWhiteSpace(City))
            yield return new ValidationResult("City cannot be blank.", [nameof(City)]);

        if (Governorate is not null && string.IsNullOrWhiteSpace(Governorate))
            yield return new ValidationResult("Governorate cannot be blank.", [nameof(Governorate)]);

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

public record ChangeMyPasswordRequest(
    [Required] string CurrentPassword,
    [Required, StringLength(100, MinimumLength = 8)] string NewPassword,
    [Required] string ConfirmNewPassword) : IValidatableObject
{
    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (!string.Equals(NewPassword, ConfirmNewPassword, StringComparison.Ordinal))
            yield return new ValidationResult("New password and confirmation do not match.", [nameof(ConfirmNewPassword)]);

        if (string.Equals(CurrentPassword, NewPassword, StringComparison.Ordinal))
            yield return new ValidationResult("New password must be different from the current password.", [nameof(NewPassword)]);
    }
}

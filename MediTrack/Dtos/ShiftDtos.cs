using System.ComponentModel.DataAnnotations;

namespace MediTrack.Dtos;

public record CreateDepartmentShiftRequest : IValidatableObject
{
    [Required, StringLength(20)]
    public string EmployeeNationalId { get; init; } = "";

    [Required]
    public DateOnly? ShiftDate { get; init; }

    [Required]
    public TimeOnly? StartTime { get; init; }

    [Required]
    public TimeOnly? EndTime { get; init; }

    [Required, StringLength(30)]
    public string ShiftType { get; init; } = "";

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (StartTime.HasValue && EndTime.HasValue && StartTime.Value == EndTime.Value)
            yield return new ValidationResult("Shift start time and end time cannot be the same.", [nameof(EndTime)]);

        if (string.IsNullOrWhiteSpace(ShiftType))
            yield return new ValidationResult("Shift type is required.", [nameof(ShiftType)]);
    }
}

public record UpdateDepartmentShiftRequest : IValidatableObject
{
    [StringLength(20)]
    public string? EmployeeNationalId { get; init; }

    [Required]
    public DateOnly? ShiftDate { get; init; }

    [Required]
    public TimeOnly? StartTime { get; init; }

    [Required]
    public TimeOnly? EndTime { get; init; }

    [Required, StringLength(30)]
    public string ShiftType { get; init; } = "";

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (StartTime.HasValue && EndTime.HasValue && StartTime.Value == EndTime.Value)
            yield return new ValidationResult("Shift start time and end time cannot be the same.", [nameof(EndTime)]);

        if (string.IsNullOrWhiteSpace(ShiftType))
            yield return new ValidationResult("Shift type is required.", [nameof(ShiftType)]);
    }
}

public record DepartmentShiftQuery(
    string? EmployeeNationalId = null,
    DateOnly? FromDate = null,
    DateOnly? ToDate = null,
    string? ShiftType = null,
    int Page = 1,
    int PageSize = 20);

public record DepartmentShiftDto(
    long ShiftId,
    DateOnly ShiftDate,
    TimeOnly StartTime,
    TimeOnly EndTime,
    double DurationHours,
    string ShiftType,
    string EmployeeNationalId,
    string EmployeeName,
    IReadOnlyList<string> EmployeeRoles,
    int? DeptId,
    string? DeptName);

public record ShiftTypeHoursDto(
    string ShiftType,
    int ShiftsCount,
    double HoursWorked);

public record EmployeeShiftLogDto(
    string EmployeeNationalId,
    string EmployeeName,
    IReadOnlyList<string> Roles,
    bool IsActive,
    int ShiftsCount,
    double TotalHoursWorked,
    IReadOnlyList<ShiftTypeHoursDto> ByShiftType,
    IReadOnlyList<EmployeeShiftItemDto> Shifts);

public record DepartmentShiftLogsReportDto(
    int DeptId,
    string DeptName,
    DateOnly? FromDate,
    DateOnly? ToDate,
    int EmployeesCount,
    int TotalShifts,
    double TotalHoursWorked,
    IReadOnlyList<EmployeeShiftLogDto> Employees);

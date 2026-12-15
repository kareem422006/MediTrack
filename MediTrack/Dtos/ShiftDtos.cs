using System.ComponentModel.DataAnnotations;
using MediTrack.Common;

namespace MediTrack.Dtos;

public abstract record ShiftTimeRequestBase : IValidatableObject
{
    public DateTime? StartDatetime { get; init; }

    public DateTime? EndDatetime { get; init; }

    public DateOnly? ShiftDate { get; init; }

    public TimeOnly? StartTime { get; init; }

    public TimeOnly? EndTime { get; init; }

    [Required, StringLength(30)]
    public string ShiftType { get; init; } = "";

    public bool TryResolveRange(out DateTime start, out DateTime end)
    {
        if (StartDatetime.HasValue && EndDatetime.HasValue)
        {
            start = TruncateSubSeconds(StartDatetime.Value);
            end = TruncateSubSeconds(EndDatetime.Value);
            return end > start;
        }

        if (ShiftDate.HasValue && StartTime.HasValue && EndTime.HasValue && StartTime.Value != EndTime.Value)
        {
            (start, end) = DomainHelpers.GetShiftBounds(ShiftDate.Value, StartTime.Value, EndTime.Value);
            return end > start;
        }

        start = default;
        end = default;
        return false;
    }

    public virtual IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (string.IsNullOrWhiteSpace(ShiftType))
            yield return new ValidationResult("Shift type is required.", [nameof(ShiftType)]);

        var hasDatetimes = StartDatetime.HasValue || EndDatetime.HasValue;
        var hasDateAndTimes = ShiftDate.HasValue || StartTime.HasValue || EndTime.HasValue;

        if (hasDatetimes)
        {
            if (!StartDatetime.HasValue || !EndDatetime.HasValue)
            {
                yield return new ValidationResult("Both startDatetime and endDatetime must be provided.", [nameof(StartDatetime), nameof(EndDatetime)]);
            }
            else if (TruncateSubSeconds(EndDatetime.Value) <= TruncateSubSeconds(StartDatetime.Value))
            {
                yield return new ValidationResult("Shift end date/time must be after start date/time.", [nameof(EndDatetime)]);
            }
        }
        else if (hasDateAndTimes)
        {
            if (!ShiftDate.HasValue || !StartTime.HasValue || !EndTime.HasValue)
            {
                yield return new ValidationResult("shiftDate, startTime, and endTime must all be provided.", [nameof(ShiftDate), nameof(StartTime), nameof(EndTime)]);
            }
            else if (StartTime.Value == EndTime.Value)
            {
                yield return new ValidationResult("Shift start time and end time cannot be the same.", [nameof(EndTime)]);
            }
        }
        else
        {
            yield return new ValidationResult(
                "Provide either (startDatetime, endDatetime) or (shiftDate, startTime, endTime).",
                [nameof(StartDatetime), nameof(EndDatetime)]);
        }
    }

    private static DateTime TruncateSubSeconds(DateTime dt) =>
        new(dt.Year, dt.Month, dt.Day, dt.Hour, dt.Minute, dt.Second, dt.Kind);
}

public record CreateDepartmentShiftRequest : ShiftTimeRequestBase
{
    [Required, StringLength(20)]
    public string EmployeeNationalId { get; init; } = "";
}

public record UpdateDepartmentShiftRequest : ShiftTimeRequestBase
{
    [StringLength(20)]
    public string? EmployeeNationalId { get; init; }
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
    DateTime StartDatetime,
    DateTime EndDatetime,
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

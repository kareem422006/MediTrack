using MediTrack.Data.Entities;

namespace MediTrack.Common;

public static class DomainHelpers
{
    public static readonly IReadOnlyDictionary<string, string> AllowedOperatingRoomStatuses =
        new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["Available"] = "Available",
            ["Occupied"] = "Occupied",
            ["Maintenance"] = "Maintenance",
            ["Out of Service"] = "Out of Service"
        };

    public static readonly HashSet<string> InactiveAppointmentStatuses =
        new(StringComparer.OrdinalIgnoreCase) { "Cancelled", "No-Show" };

    public static readonly HashSet<string> InactiveSurgeryStatuses =
        new(StringComparer.OrdinalIgnoreCase) { "Cancelled", "Completed" };

    public static readonly HashSet<string> ResolvedAlertStatuses =
        new(StringComparer.OrdinalIgnoreCase) { "Resolved", "Closed", "Dismissed" };

    public static readonly HashSet<string> PaidInvoiceStatuses =
        new(StringComparer.OrdinalIgnoreCase) { "Paid", "Settled" };

    public static bool IsAccountDeactivated(PersonAuth? auth) =>
        auth is not null && auth.PasswordHash is null && !auth.EmailConfirmed;

    public static bool IsAccountActive(PersonAuth? auth) => !IsAccountDeactivated(auth);

    public static string NormalizeEmail(string email) => email.Trim().ToLowerInvariant();

    public static string? NormalizeUsername(string? username) =>
        string.IsNullOrWhiteSpace(username) ? null : username.Trim().ToLowerInvariant();

    public static string? TrimOrNull(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    public static string BuildFullName(string firstName, string middleName, string lastName) =>
        string.Join(" ", new[] { firstName, middleName, lastName }.Where(s => !string.IsNullOrWhiteSpace(s)).Select(s => s.Trim()));

    public static int CalculateYearsOfService(DateOnly hireDate, DateOnly? asOf = null)
    {
        var today = asOf ?? DateOnly.FromDateTime(DateTime.UtcNow);
        if (hireDate >= today) return 0;

        var years = today.Year - hireDate.Year;
        if (hireDate.AddYears(years) > today)
            years--;

        return Math.Max(0, years);
    }

    public static (DateTime Start, DateTime End) GetShiftBounds(DateOnly shiftDate, TimeOnly startTime, TimeOnly endTime)
    {
        var start = shiftDate.ToDateTime(startTime);
        var end = endTime > startTime
            ? shiftDate.ToDateTime(endTime)
            : shiftDate.AddDays(1).ToDateTime(endTime);
        return (start, end);
    }

    public static double CalculateShiftDurationHours(TimeOnly startTime, TimeOnly endTime)
    {
        var duration = endTime > startTime
            ? endTime.ToTimeSpan() - startTime.ToTimeSpan()
            : TimeSpan.FromHours(24) - startTime.ToTimeSpan() + endTime.ToTimeSpan();
        return Math.Round(duration.TotalHours, 2);
    }

    public static bool ShiftsOverlap(
        DateOnly dateA, TimeOnly startA, TimeOnly endA,
        DateOnly dateB, TimeOnly startB, TimeOnly endB)
    {
        var (aStart, aEnd) = GetShiftBounds(dateA, startA, endA);
        var (bStart, bEnd) = GetShiftBounds(dateB, startB, endB);
        return aStart < bEnd && aEnd > bStart;
    }

    public static string? NormalizeOperatingRoomStatus(string? status)
    {
        if (string.IsNullOrWhiteSpace(status)) return null;
        return AllowedOperatingRoomStatuses.TryGetValue(status.Trim(), out var canonical) ? canonical : null;
    }

    public static (int Page, int PageSize) NormalizePaging(int page, int pageSize, int maxPageSize = 100)
    {
        var safePage = page < 1 ? 1 : page;
        var safeSize = pageSize < 1 ? 20 : Math.Min(pageSize, maxPageSize);
        return (safePage, safeSize);
    }
}

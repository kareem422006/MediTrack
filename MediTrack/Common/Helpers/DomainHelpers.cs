using MediTrack.Common.Constants;
using MediTrack.Data.Entities;

namespace MediTrack.Common.Helpers;

/// <summary>
/// Shared domain normalization, date/time, ID generation, and status helper methods.
/// </summary>
public static class DomainHelpers
{
    public static readonly IReadOnlyDictionary<string, string> AllowedOperatingRoomStatuses =
        new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            [MediTrackConstants.OperatingRoomStatus.Available] = MediTrackConstants.OperatingRoomStatus.Available,
            [MediTrackConstants.OperatingRoomStatus.Occupied] = MediTrackConstants.OperatingRoomStatus.Occupied,
            [MediTrackConstants.OperatingRoomStatus.Maintenance] = MediTrackConstants.OperatingRoomStatus.Maintenance,
            [MediTrackConstants.OperatingRoomStatus.OutOfService] = MediTrackConstants.OperatingRoomStatus.OutOfService
        };

    public static readonly HashSet<string> CancelledStatuses =
        new(StringComparer.OrdinalIgnoreCase)
        {
            MediTrackConstants.AppointmentStatus.Cancelled,
            MediTrackConstants.AppointmentStatus.Canceled
        };

    public static readonly HashSet<string> InactiveSurgeryStatuses =
        new(StringComparer.OrdinalIgnoreCase)
        {
            MediTrackConstants.SurgeryStatus.Cancelled,
            MediTrackConstants.SurgeryStatus.Canceled,
            MediTrackConstants.SurgeryStatus.Completed
        };

    public static readonly HashSet<string> ResolvedAlertStatuses =
        new(StringComparer.OrdinalIgnoreCase)
        {
            MediTrackConstants.AlertStatus.Resolved,
            MediTrackConstants.AlertStatus.Closed,
            MediTrackConstants.AlertStatus.Dismissed
        };

    public static readonly HashSet<string> PaidInvoiceStatuses =
        new(StringComparer.OrdinalIgnoreCase)
        {
            MediTrackConstants.InvoiceStatus.Paid,
            MediTrackConstants.InvoiceStatus.Settled
        };

    public static bool IsCancelled(string? status) =>
        status is not null && CancelledStatuses.Contains(status.Trim());

    public static bool IsAccountDeactivated(PersonAuth? auth) =>
        auth is not null && auth.PasswordHash is null && !auth.EmailConfirmed;

    public static bool IsAccountActive(PersonAuth? auth) => !IsAccountDeactivated(auth);

    public static string NormalizeEmail(string email) => email.Trim().ToLowerInvariant();

    public static string? NormalizeUsername(string? username) =>
        string.IsNullOrWhiteSpace(username) ? null : username.Trim().ToLowerInvariant();

    public static string? TrimOrNull(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    public static string BuildFullName(Person person) =>
        BuildFullName(person.FirstName, person.MiddleName, person.LastName);

    public static string BuildFullName(string? firstName, string? middleName, string? lastName) =>
        string.Join(" ", new[] { firstName, middleName, lastName }
            .Where(s => !string.IsNullOrWhiteSpace(s))
            .Select(s => s!.Trim()));

    public static bool TryNormalizeStatus(string? raw, IReadOnlyList<string> allowed, out string normalized)
    {
        if (!string.IsNullOrWhiteSpace(raw))
        {
            var trimmed = raw.Trim();
            foreach (var candidate in allowed)
            {
                if (string.Equals(candidate, trimmed, StringComparison.OrdinalIgnoreCase))
                {
                    normalized = candidate;
                    return true;
                }
            }
        }

        normalized = string.Empty;
        return false;
    }

    public static int CalculateAge(DateOnly birthDate, DateOnly? referenceDate = null)
    {
        var today = referenceDate ?? DateOnly.FromDateTime(DateTime.UtcNow);
        var age = today.Year - birthDate.Year;
        if (birthDate > today.AddYears(-age)) age--;
        return Math.Max(0, age);
    }

    public static int CalculateYearsOfService(DateOnly hireDate, DateOnly? asOf = null)
    {
        var today = asOf ?? DateOnly.FromDateTime(DateTime.UtcNow);
        if (hireDate >= today) return 0;

        var years = today.Year - hireDate.Year;
        if (hireDate.AddYears(years) > today)
            years--;

        return Math.Max(0, years);
    }

    public static bool IsUpcoming(DateOnly date, TimeOnly time, DateTime? utcNow = null)
    {
        var now = utcNow ?? DateTime.UtcNow;
        var currentDate = DateOnly.FromDateTime(now);
        var currentTime = TimeOnly.FromDateTime(now);
        return date > currentDate || (date == currentDate && time >= currentTime);
    }

    public static DateTime TruncateToSeconds(DateTime dt) =>
        new(dt.Year, dt.Month, dt.Day, dt.Hour, dt.Minute, dt.Second, dt.Kind);

    public static string GenerateId(string prefix, int maxLength)
    {
        var raw = $"{prefix}{Guid.NewGuid():N}";
        return raw.Length <= maxLength ? raw : raw[..maxLength];
    }

    public static bool IsAdmissionActive(Admission admission) =>
        admission.DischargeDate is null
        && !string.Equals(admission.AdmissionStatus, MediTrackConstants.AdmissionStatus.Discharged, StringComparison.OrdinalIgnoreCase)
        && !IsCancelled(admission.AdmissionStatus);

    public static int CalculateLengthOfStay(DateTime admissionDate, DateTime? dischargeDate)
    {
        var start = DateOnly.FromDateTime(admissionDate);
        var end = dischargeDate.HasValue
            ? DateOnly.FromDateTime(dischargeDate.Value)
            : DateOnly.FromDateTime(DateTime.UtcNow);
        return Math.Max(0, end.DayNumber - start.DayNumber);
    }

    public static (DateTime Start, DateTime End) GetShiftBounds(DateOnly shiftDate, TimeOnly startTime, TimeOnly endTime)
    {
        var start = shiftDate.ToDateTime(startTime);
        var end = endTime > startTime
            ? shiftDate.ToDateTime(endTime)
            : shiftDate.AddDays(1).ToDateTime(endTime);
        return (start, end);
    }

    public static double CalculateDurationHours(DateTime start, DateTime end) =>
        Math.Round(Math.Max(0, (end - start).TotalHours), 2);

    public static bool IntervalsOverlap(DateTime aStart, DateTime aEnd, DateTime bStart, DateTime bEnd) =>
        aStart < bEnd && aEnd > bStart;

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

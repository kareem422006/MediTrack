using MediTrack.Common.Constants;
using MediTrack.Common.Helpers;
using MediTrack.Common.Results;
using MediTrack.Data;
using MediTrack.Features.Auth;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Features.Reports;

/// <summary>
/// Admin-only hospital operational reporting across staffing, shifts, operating rooms, wearables, billing, and alerts.
/// </summary>
public class OperationalReportService(
    AppDbContext db,
    AccountGuardService guard)
{
    private const int LowBatteryThreshold = 20;

    public async Task<ServiceResult<HospitalOperationalSummaryDto>> GetOperationalSummaryAsync(
        string? callerNationalId,
        DateOnly? fromDate,
        DateOnly? toDate,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<HospitalOperationalSummaryDto>.FromError(guardError);

        if (fromDate.HasValue && toDate.HasValue && fromDate > toDate)
            return ServiceResult<HospitalOperationalSummaryDto>.ValidationFailed("fromDate cannot be after toDate.");

        var staffing = await BuildDepartmentStaffingAsync(ct);
        var shifts = await BuildShiftCoverageAsync(fromDate, toDate, ct);
        var operatingRooms = await BuildOperatingRoomUtilizationAsync(fromDate, toDate, ct);
        var wearables = await BuildWearableInventoryAsync(ct);
        var billing = await BuildBillingTotalsAsync(fromDate, toDate, ct);
        var alerts = await BuildUnresolvedAlertsAsync(ct);

        return ServiceResult<HospitalOperationalSummaryDto>.Ok(new HospitalOperationalSummaryDto(
            DateTime.UtcNow,
            fromDate,
            toDate,
            staffing,
            shifts,
            operatingRooms,
            wearables,
            billing,
            alerts));
    }

    public async Task<ServiceResult<DepartmentStaffingReportDto>> GetDepartmentStaffingAsync(
        string? callerNationalId,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<DepartmentStaffingReportDto>.FromError(guardError);

        return ServiceResult<DepartmentStaffingReportDto>.Ok(await BuildDepartmentStaffingAsync(ct));
    }

    public async Task<ServiceResult<ShiftCoverageReportDto>> GetShiftCoverageAsync(
        string? callerNationalId,
        DateOnly? fromDate,
        DateOnly? toDate,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<ShiftCoverageReportDto>.FromError(guardError);

        if (fromDate.HasValue && toDate.HasValue && fromDate > toDate)
            return ServiceResult<ShiftCoverageReportDto>.ValidationFailed("fromDate cannot be after toDate.");

        return ServiceResult<ShiftCoverageReportDto>.Ok(await BuildShiftCoverageAsync(fromDate, toDate, ct));
    }

    public async Task<ServiceResult<OperatingRoomUtilizationReportDto>> GetOperatingRoomUtilizationAsync(
        string? callerNationalId,
        DateOnly? fromDate,
        DateOnly? toDate,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<OperatingRoomUtilizationReportDto>.FromError(guardError);

        if (fromDate.HasValue && toDate.HasValue && fromDate > toDate)
            return ServiceResult<OperatingRoomUtilizationReportDto>.ValidationFailed("fromDate cannot be after toDate.");

        return ServiceResult<OperatingRoomUtilizationReportDto>.Ok(await BuildOperatingRoomUtilizationAsync(fromDate, toDate, ct));
    }

    public async Task<ServiceResult<WearableInventoryReportDto>> GetWearableInventoryAsync(
        string? callerNationalId,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<WearableInventoryReportDto>.FromError(guardError);

        return ServiceResult<WearableInventoryReportDto>.Ok(await BuildWearableInventoryAsync(ct));
    }

    public async Task<ServiceResult<BillingTotalsReportDto>> GetBillingTotalsAsync(
        string? callerNationalId,
        DateOnly? fromDate,
        DateOnly? toDate,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<BillingTotalsReportDto>.FromError(guardError);

        if (fromDate.HasValue && toDate.HasValue && fromDate > toDate)
            return ServiceResult<BillingTotalsReportDto>.ValidationFailed("fromDate cannot be after toDate.");

        return ServiceResult<BillingTotalsReportDto>.Ok(await BuildBillingTotalsAsync(fromDate, toDate, ct));
    }

    public async Task<ServiceResult<UnresolvedClinicalAlertsReportDto>> GetUnresolvedAlertsAsync(
        string? callerNationalId,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<UnresolvedClinicalAlertsReportDto>.FromError(guardError);

        return ServiceResult<UnresolvedClinicalAlertsReportDto>.Ok(await BuildUnresolvedAlertsAsync(ct));
    }

    private async Task<DepartmentStaffingReportDto> BuildDepartmentStaffingAsync(CancellationToken ct)
    {
        var departments = await db.Departments
            .AsNoTracking()
            .Include(d => d.HeadNational).ThenInclude(h => h.National).ThenInclude(he => he.National)
            .OrderBy(d => d.DeptName)
            .ToListAsync(ct);

        var employees = await db.Employees
            .AsNoTracking()
            .Include(e => e.National).ThenInclude(p => p.PersonAuth)
            .Include(e => e.Admin)
            .Include(e => e.Doctor)
            .Include(e => e.Staff)
            .ToListAsync(ct);

        var activeEmployees = employees.Where(e => DomainHelpers.IsAccountActive(e.National.PersonAuth)).ToList();

        var deptItems = departments.Select(d =>
        {
            var deptEmps = employees.Where(e => e.DeptId == d.DeptId).ToList();
            var deptActive = deptEmps.Where(e => DomainHelpers.IsAccountActive(e.National.PersonAuth)).ToList();
            var totalSalary = deptActive.Sum(e => (long)e.Salary);
            var avgSalary = deptActive.Count == 0 ? 0.0 : Math.Round((double)totalSalary / deptActive.Count, 2);

            var headPerson = d.HeadNational?.National?.National;
            var headName = headPerson is not null
                ? DomainHelpers.BuildFullName(headPerson)
                : d.HeadNationalId;

            return new DepartmentStaffingItemDto(
                d.DeptId,
                d.DeptName,
                d.HeadNationalId,
                headName,
                deptEmps.Count,
                deptActive.Count,
                deptEmps.Count(e => e.Admin is not null),
                deptEmps.Count(e => e.Doctor is not null),
                deptEmps.Count(e => e.Staff is not null),
                totalSalary,
                avgSalary);
        }).ToList();

        return new DepartmentStaffingReportDto(
            departments.Count,
            employees.Count,
            activeEmployees.Count,
            employees.Count - activeEmployees.Count,
            employees.Count(e => e.DeptId is null),
            employees.Count(e => e.Admin is not null),
            employees.Count(e => e.Doctor is not null),
            employees.Count(e => e.Staff is not null),
            activeEmployees.Sum(e => (long)e.Salary),
            deptItems);
    }

    private async Task<ShiftCoverageReportDto> BuildShiftCoverageAsync(
        DateOnly? fromDate,
        DateOnly? toDate,
        CancellationToken ct)
    {
        var query = db.Shifts
            .AsNoTracking()
            .Include(s => s.EmployeeNational).ThenInclude(e => e.Dept)
            .AsQueryable();

        if (fromDate.HasValue)
        {
            var start = fromDate.Value.ToDateTime(TimeOnly.MinValue);
            query = query.Where(s => s.StartDatetime >= start);
        }
        if (toDate.HasValue)
        {
            var endExclusive = toDate.Value.AddDays(1).ToDateTime(TimeOnly.MinValue);
            query = query.Where(s => s.StartDatetime < endExclusive);
        }

        var shifts = await query.ToListAsync(ct);

        var enriched = shifts.Select(s => new
        {
            ShiftDate = DateOnly.FromDateTime(s.StartDatetime),
            s.ShiftType,
            s.EmployeeNationalId,
            DeptId = s.EmployeeNational.DeptId,
            DeptName = s.EmployeeNational.Dept?.DeptName ?? "Unassigned",
            Hours = DomainHelpers.CalculateDurationHours(s.StartDatetime, s.EndDatetime)
        }).ToList();

        var byDepartment = enriched
            .GroupBy(x => new { x.DeptId, x.DeptName })
            .OrderBy(g => g.Key.DeptName)
            .Select(g => new DepartmentShiftCoverageDto(
                g.Key.DeptId,
                g.Key.DeptName,
                g.Count(),
                Math.Round(g.Sum(x => x.Hours), 2),
                g.Select(x => x.EmployeeNationalId).Distinct(StringComparer.Ordinal).Count()))
            .ToList();

        var byShiftType = enriched
            .GroupBy(x => x.ShiftType, StringComparer.OrdinalIgnoreCase)
            .OrderByDescending(g => g.Count())
            .Select(g => new ShiftTypeCoverageDto(
                g.First().ShiftType,
                g.Count(),
                Math.Round(g.Sum(x => x.Hours), 2)))
            .ToList();

        var byDate = enriched
            .GroupBy(x => x.ShiftDate)
            .OrderBy(g => g.Key)
            .Select(g => new DailyShiftCoverageDto(
                g.Key,
                g.Count(),
                Math.Round(g.Sum(x => x.Hours), 2),
                g.Select(x => x.EmployeeNationalId).Distinct(StringComparer.Ordinal).Count()))
            .ToList();

        return new ShiftCoverageReportDto(
            fromDate,
            toDate,
            enriched.Count,
            Math.Round(enriched.Sum(x => x.Hours), 2),
            enriched.Select(x => x.EmployeeNationalId).Distinct(StringComparer.Ordinal).Count(),
            byDepartment,
            byShiftType,
            byDate);
    }

    private async Task<OperatingRoomUtilizationReportDto> BuildOperatingRoomUtilizationAsync(
        DateOnly? fromDate,
        DateOnly? toDate,
        CancellationToken ct)
    {
        var rooms = await db.OperatingRooms
            .AsNoTracking()
            .Include(o => o.Dept)
            .OrderBy(o => o.Dept.DeptName)
            .ThenBy(o => o.OrName)
            .ToListAsync(ct);

        var surgeryQuery = db.Surgeries.AsNoTracking().AsQueryable();
        if (fromDate.HasValue)
        {
            var start = fromDate.Value.ToDateTime(TimeOnly.MinValue);
            surgeryQuery = surgeryQuery.Where(s => s.StartDatetime >= start);
        }
        if (toDate.HasValue)
        {
            var endExclusive = toDate.Value.AddDays(1).ToDateTime(TimeOnly.MinValue);
            surgeryQuery = surgeryQuery.Where(s => s.StartDatetime < endExclusive);
        }

        var surgeries = await surgeryQuery.ToListAsync(ct);
        var surgeriesByOr = surgeries.ToLookup(s => s.OrId);

        var roomItems = rooms.Select(r =>
        {
            var roomSurgeries = surgeriesByOr[r.OrId].ToList();
            var scheduled = roomSurgeries.Count(s => string.Equals(s.SurgeryStatus, MediTrackConstants.SurgeryStatus.Scheduled, StringComparison.OrdinalIgnoreCase));
            var inProgress = roomSurgeries.Count(s => string.Equals(s.SurgeryStatus, MediTrackConstants.SurgeryStatus.InProgress, StringComparison.OrdinalIgnoreCase));
            var completed = roomSurgeries.Count(s => string.Equals(s.SurgeryStatus, MediTrackConstants.SurgeryStatus.Completed, StringComparison.OrdinalIgnoreCase));
            var cancelled = roomSurgeries.Count(s => DomainHelpers.IsCancelled(s.SurgeryStatus));
            var hours = Math.Round(roomSurgeries
                .Where(s => !DomainHelpers.IsCancelled(s.SurgeryStatus))
                .Sum(s => DomainHelpers.CalculateDurationHours(s.StartDatetime, s.EndDatetime)), 2);

            return new OperatingRoomUtilizationItemDto(
                r.OrId,
                r.OrName,
                r.OrStatus,
                r.Floor,
                r.DeptId,
                r.Dept.DeptName,
                roomSurgeries.Count,
                scheduled,
                inProgress,
                completed,
                cancelled,
                hours);
        }).ToList();

        var available = rooms.Count(r => string.Equals(r.OrStatus, MediTrackConstants.OperatingRoomStatus.Available, StringComparison.OrdinalIgnoreCase));
        var occupied = rooms.Count(r => string.Equals(r.OrStatus, MediTrackConstants.OperatingRoomStatus.Occupied, StringComparison.OrdinalIgnoreCase));
        var maintenance = rooms.Count(r => string.Equals(r.OrStatus, MediTrackConstants.OperatingRoomStatus.Maintenance, StringComparison.OrdinalIgnoreCase));
        var otherStatus = rooms.Count - available - occupied - maintenance;

        return new OperatingRoomUtilizationReportDto(
            fromDate,
            toDate,
            rooms.Count,
            available,
            occupied,
            maintenance,
            otherStatus,
            surgeries.Count,
            roomItems.Sum(x => x.ScheduledSurgeries),
            roomItems.Sum(x => x.InProgressSurgeries),
            roomItems.Sum(x => x.CompletedSurgeries),
            roomItems.Sum(x => x.CancelledSurgeries),
            Math.Round(roomItems.Sum(x => x.ActiveAndCompletedHours), 2),
            roomItems);
    }

    private async Task<WearableInventoryReportDto> BuildWearableInventoryAsync(CancellationToken ct)
    {
        var devices = await db.WearableDevices
            .AsNoTracking()
            .Include(d => d.DeviceAssignment)
            .OrderBy(d => d.DeviceId)
            .ToListAsync(ct);

        var enriched = devices.Select(d =>
        {
            var activeAssignment = d.DeviceAssignment is { ReturnedDate: null } da ? da : null;

            return new
            {
                Device = d,
                IsAssigned = activeAssignment is not null,
                AssignedPatient = activeAssignment?.NationalId,
                IsLowBattery = d.BatteryLevel < LowBatteryThreshold
            };
        }).ToList();

        var byStatus = enriched
            .GroupBy(x => x.Device.DeviceStatus, StringComparer.OrdinalIgnoreCase)
            .OrderByDescending(g => g.Count())
            .Select(g => new KeyCountDto(g.First().Device.DeviceStatus, g.Count()))
            .ToList();

        var byModel = enriched
            .GroupBy(x => x.Device.DeviceModel, StringComparer.OrdinalIgnoreCase)
            .OrderBy(g => g.First().Device.DeviceModel)
            .Select(g => new WearableModelInventoryDto(
                g.First().Device.DeviceModel,
                g.Count(),
                g.Count(x => x.IsAssigned),
                g.Count(x => x.IsLowBattery)))
            .ToList();

        var lowBatteryDevices = enriched
            .Where(x => x.IsLowBattery)
            .OrderBy(x => x.Device.BatteryLevel)
            .Select(x => new LowBatteryDeviceItemDto(
                x.Device.DeviceId,
                x.Device.SerialCode,
                x.Device.DeviceModel,
                x.Device.BatteryLevel,
                x.Device.DeviceStatus,
                x.AssignedPatient))
            .ToList();

        var assignedCount = enriched.Count(x => x.IsAssigned);
        var avgBattery = enriched.Count == 0 ? 0.0 : Math.Round(enriched.Average(x => x.Device.BatteryLevel), 2);

        return new WearableInventoryReportDto(
            enriched.Count,
            assignedCount,
            enriched.Count - assignedCount,
            lowBatteryDevices.Count,
            avgBattery,
            byStatus,
            byModel,
            lowBatteryDevices);
    }

    private async Task<BillingTotalsReportDto> BuildBillingTotalsAsync(
        DateOnly? fromDate,
        DateOnly? toDate,
        CancellationToken ct)
    {
        var query = db.Invoices
            .AsNoTracking()
            .Include(i => i.InvoiceLineItems)
            .Include(i => i.Company)
            .AsQueryable();

        if (fromDate.HasValue)
        {
            var start = fromDate.Value.ToDateTime(TimeOnly.MinValue);
            query = query.Where(i => i.IssueDate >= start);
        }

        if (toDate.HasValue)
        {
            var endExclusive = toDate.Value.AddDays(1).ToDateTime(TimeOnly.MinValue);
            query = query.Where(i => i.IssueDate < endExclusive);
        }

        var invoices = await query.ToListAsync(ct);

        var computed = invoices.Select(i =>
        {
            var subtotal = i.InvoiceLineItems.Sum(li => li.Quantity * li.UnitPrice);
            decimal discount = 0m;
            if (i.Company is not null)
            {
                var pct = Math.Clamp(i.Company.DiscountPercentage, 0m, 100m);
                var rawDiscount = subtotal * (pct / 100m);
                var cap = Math.Max(0m, i.Company.CoverageLimit);
                discount = Math.Round(Math.Min(rawDiscount, cap), 2, MidpointRounding.AwayFromZero);
            }

            var netTotal = Math.Max(0m, subtotal - discount);
            var isCancelled = DomainHelpers.IsCancelled(i.InvoiceStatus);
            var isPaid = DomainHelpers.PaidInvoiceStatuses.Contains(i.InvoiceStatus);

            return new
            {
                i.InvoiceStatus,
                PaymentMethod = string.IsNullOrWhiteSpace(i.PaymentMethod) ? "Unpaid / Not Specified" : i.PaymentMethod,
                Subtotal = subtotal,
                Discount = discount,
                NetTotal = netTotal,
                IsCancelled = isCancelled,
                IsPaid = isPaid
            };
        }).ToList();

        var active = computed.Where(x => !x.IsCancelled).ToList();
        var paid = active.Where(x => x.IsPaid).ToList();
        var outstanding = active.Where(x => !x.IsPaid).ToList();
        var cancelled = computed.Where(x => x.IsCancelled).ToList();

        var byStatus = computed
            .GroupBy(x => x.InvoiceStatus, StringComparer.OrdinalIgnoreCase)
            .OrderByDescending(g => g.Count())
            .Select(g => new BillingGroupSummaryDto(
                g.First().InvoiceStatus,
                g.Count(),
                g.Sum(x => x.Subtotal),
                g.Sum(x => x.Discount),
                g.Sum(x => x.NetTotal)))
            .ToList();

        var byPaymentMethod = active
            .GroupBy(x => x.PaymentMethod, StringComparer.OrdinalIgnoreCase)
            .OrderByDescending(g => g.Sum(x => x.NetTotal))
            .Select(g => new BillingGroupSummaryDto(
                g.First().PaymentMethod,
                g.Count(),
                g.Sum(x => x.Subtotal),
                g.Sum(x => x.Discount),
                g.Sum(x => x.NetTotal)))
            .ToList();

        return new BillingTotalsReportDto(
            fromDate,
            toDate,
            computed.Count,
            paid.Count,
            outstanding.Count,
            cancelled.Count,
            active.Sum(x => x.Subtotal),
            active.Sum(x => x.Discount),
            active.Sum(x => x.NetTotal),
            paid.Sum(x => x.NetTotal),
            outstanding.Sum(x => x.NetTotal),
            cancelled.Sum(x => x.NetTotal),
            byStatus,
            byPaymentMethod);
    }

    private async Task<UnresolvedClinicalAlertsReportDto> BuildUnresolvedAlertsAsync(CancellationToken ct)
    {
        var allAlerts = await db.ClinicalAlerts
            .AsNoTracking()
            .Include(a => a.PatientNational).ThenInclude(p => p.National)
            .Include(a => a.AmbulanceDispatch)
            .OrderByDescending(a => a.TriggeredAt)
            .ToListAsync(ct);

        var unresolved = allAlerts
            .Where(a => !DomainHelpers.ResolvedAlertStatuses.Contains(a.AlertStatus.Trim()))
            .ToList();

        var bySeverity = unresolved
            .GroupBy(a => a.SeverityLevel, StringComparer.OrdinalIgnoreCase)
            .OrderByDescending(g => g.Count())
            .Select(g => new KeyCountDto(g.First().SeverityLevel, g.Count()))
            .ToList();

        var byStatus = unresolved
            .GroupBy(a => a.AlertStatus, StringComparer.OrdinalIgnoreCase)
            .OrderByDescending(g => g.Count())
            .Select(g => new KeyCountDto(g.First().AlertStatus, g.Count()))
            .ToList();

        var byType = unresolved
            .GroupBy(a => a.AlertType, StringComparer.OrdinalIgnoreCase)
            .OrderByDescending(g => g.Count())
            .Select(g => new KeyCountDto(g.First().AlertType, g.Count()))
            .ToList();

        var items = unresolved.Select(a => new UnresolvedAlertItemDto(
            a.AlertId,
            a.PatientNationalId,
            DomainHelpers.BuildFullName(a.PatientNational.National),
            a.AlertType,
            a.SeverityLevel,
            a.AlertStatus,
            a.TriggeredAt,
            a.AckTime,
            a.ReviewedBy,
            a.AmbulanceDispatch?.DispatchStatus,
            a.TeleDeviceId)).ToList();

        var unacknowledged = unresolved.Count(a => a.AckTime is null);

        return new UnresolvedClinicalAlertsReportDto(
            unresolved.Count,
            unacknowledged,
            unresolved.Count - unacknowledged,
            unresolved.Count(a => a.AmbulanceDispatch is not null),
            bySeverity,
            byStatus,
            byType,
            items);
    }
}

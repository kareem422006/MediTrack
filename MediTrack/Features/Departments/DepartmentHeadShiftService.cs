using System.Data;
using MediTrack.Common.Constants;
using MediTrack.Common.Dtos;
using MediTrack.Common.Helpers;
using MediTrack.Common.Results;
using MediTrack.Data;
using MediTrack.Data.Entities;
using MediTrack.Features.Auth;
using MediTrack.Features.Profile;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Features.Departments;

/// <summary>
/// Department-head shift scheduling and shift-log reporting service (invokes <c>sp_AssignEmployeeShift</c>).
/// </summary>
public class DepartmentHeadShiftService(
    AppDbContext db,
    AccountGuardService guard)
{
    public async Task<ServiceResult<DepartmentShiftDto>> AssignShiftAsync(
        string? callerNationalId,
        CreateDepartmentShiftRequest req,
        CancellationToken ct)
    {
        var headCheck = await guard.EnsureDepartmentHeadAsync(callerNationalId, ct);
        if (!headCheck.IsSuccess)
            return ServiceResult<DepartmentShiftDto>.FromError(new ServiceResult(headCheck.Error, headCheck.Message));

        if (!req.TryResolveRange(out var startDatetime, out var endDatetime))
            return ServiceResult<DepartmentShiftDto>.ValidationFailed("Shift end date/time must be after start date/time.");

        var dept = headCheck.Data!;
        var targetEmployeeId = req.EmployeeNationalId.Trim();

        var employee = await db.Employees
            .AsNoTracking()
            .Include(e => e.National)
                .ThenInclude(p => p.PersonAuth)
            .FirstOrDefaultAsync(e => e.NationalId == targetEmployeeId, ct);

        if (employee is null)
            return ServiceResult<DepartmentShiftDto>.NotFound("Employee not found.");

        if (employee.DeptId != dept.DeptId)
            return ServiceResult<DepartmentShiftDto>.Forbidden("You can only assign shifts to employees in your department.");

        if (DomainHelpers.IsAccountDeactivated(employee.National.PersonAuth))
            return ServiceResult<DepartmentShiftDto>.ValidationFailed("Cannot assign a shift to a deactivated employee.");

        var employeeIdParam = new SqlParameter("@EmployeeNationalId", SqlDbType.VarChar, 20) { Value = targetEmployeeId };
        var startParam = new SqlParameter("@StartDatetime", SqlDbType.DateTime2) { Scale = 0, Value = startDatetime };
        var endParam = new SqlParameter("@EndDatetime", SqlDbType.DateTime2) { Scale = 0, Value = endDatetime };
        var shiftTypeParam = new SqlParameter("@ShiftType", SqlDbType.VarChar, 30) { Value = req.ShiftType.Trim() };
        var shiftIdParam = new SqlParameter("@ShiftId", SqlDbType.BigInt) { Direction = ParameterDirection.Output };

        try
        {
            await db.Database.ExecuteSqlRawAsync(
                "EXEC dbo.sp_AssignEmployeeShift @EmployeeNationalId, @StartDatetime, @EndDatetime, @ShiftType, @ShiftId OUTPUT",
                [employeeIdParam, startParam, endParam, shiftTypeParam, shiftIdParam],
                ct);
        }
        catch (SqlException ex) when (ex.Number is MediTrackConstants.SqlErrors.ShiftOrAppointmentNotFound
                                          or MediTrackConstants.SqlErrors.ShiftOrAppointmentValidation
                                          or MediTrackConstants.SqlErrors.ShiftOrAppointmentConflict)
        {
            return MapProcedureSqlError<DepartmentShiftDto>(ex);
        }

        if (shiftIdParam.Value is null || shiftIdParam.Value == DBNull.Value)
            return ServiceResult<DepartmentShiftDto>.ValidationFailed("Shift could not be created.");

        var shiftId = Convert.ToInt64(shiftIdParam.Value);
        var created = await LoadShiftDtoAsync(shiftId, ct);
        return ServiceResult<DepartmentShiftDto>.Ok(created!, "Shift assigned successfully.");
    }

    public async Task<ServiceResult<PagedResponse<DepartmentShiftDto>>> GetDepartmentShiftsAsync(
        string? callerNationalId,
        DepartmentShiftQuery query,
        CancellationToken ct)
    {
        var headCheck = await guard.EnsureDepartmentHeadAsync(callerNationalId, ct);
        if (!headCheck.IsSuccess)
            return ServiceResult<PagedResponse<DepartmentShiftDto>>.FromError(new ServiceResult(headCheck.Error, headCheck.Message));

        if (query.FromDate.HasValue && query.ToDate.HasValue && query.FromDate > query.ToDate)
            return ServiceResult<PagedResponse<DepartmentShiftDto>>.ValidationFailed("fromDate cannot be after toDate.");

        var dept = headCheck.Data!;
        var (page, pageSize) = DomainHelpers.NormalizePaging(query.Page, query.PageSize);

        var q = db.Shifts
            .AsNoTracking()
            .Include(s => s.EmployeeNational).ThenInclude(e => e.National)
            .Include(s => s.EmployeeNational).ThenInclude(e => e.Dept)
            .Include(s => s.EmployeeNational).ThenInclude(e => e.Admin)
            .Include(s => s.EmployeeNational).ThenInclude(e => e.Doctor)
            .Include(s => s.EmployeeNational).ThenInclude(e => e.Staff)
            .Where(s => s.EmployeeNational.DeptId == dept.DeptId);

        if (!string.IsNullOrWhiteSpace(query.EmployeeNationalId))
        {
            var empId = query.EmployeeNationalId.Trim();
            q = q.Where(s => s.EmployeeNationalId == empId);
        }

        if (query.FromDate.HasValue)
        {
            var fromDt = query.FromDate.Value.ToDateTime(TimeOnly.MinValue);
            q = q.Where(s => s.StartDatetime >= fromDt);
        }

        if (query.ToDate.HasValue)
        {
            var toExclusive = query.ToDate.Value.AddDays(1).ToDateTime(TimeOnly.MinValue);
            q = q.Where(s => s.StartDatetime < toExclusive);
        }

        if (!string.IsNullOrWhiteSpace(query.ShiftType))
        {
            var type = query.ShiftType.Trim();
            q = q.Where(s => s.ShiftType == type);
        }

        var totalCount = await q.CountAsync(ct);

        var rows = await q
            .OrderByDescending(s => s.StartDatetime)
            .ThenBy(s => s.ShiftId)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        return ServiceResult<PagedResponse<DepartmentShiftDto>>.Ok(
            new PagedResponse<DepartmentShiftDto>(rows.Select(MapShiftDto).ToList(), totalCount, page, pageSize));
    }

    public async Task<ServiceResult<DepartmentShiftDto>> GetShiftByIdAsync(
        string? callerNationalId,
        long shiftId,
        CancellationToken ct)
    {
        var headCheck = await guard.EnsureDepartmentHeadAsync(callerNationalId, ct);
        if (!headCheck.IsSuccess)
            return ServiceResult<DepartmentShiftDto>.FromError(new ServiceResult(headCheck.Error, headCheck.Message));

        var dept = headCheck.Data!;
        var dto = await LoadShiftDtoAsync(shiftId, ct);
        if (dto is null)
            return ServiceResult<DepartmentShiftDto>.NotFound($"Shift {shiftId} not found.");

        if (dto.DeptId != dept.DeptId)
            return ServiceResult<DepartmentShiftDto>.Forbidden("You can only view shifts for employees in your department.");

        return ServiceResult<DepartmentShiftDto>.Ok(dto);
    }

    public async Task<ServiceResult<DepartmentShiftDto>> UpdateOrReassignShiftAsync(
        string? callerNationalId,
        long shiftId,
        UpdateDepartmentShiftRequest req,
        CancellationToken ct)
    {
        var headCheck = await guard.EnsureDepartmentHeadAsync(callerNationalId, ct);
        if (!headCheck.IsSuccess)
            return ServiceResult<DepartmentShiftDto>.FromError(new ServiceResult(headCheck.Error, headCheck.Message));

        if (!req.TryResolveRange(out var newStart, out var newEnd))
            return ServiceResult<DepartmentShiftDto>.ValidationFailed("Shift end date/time must be after start date/time.");

        var dept = headCheck.Data!;

        var shift = await db.Shifts
            .Include(s => s.EmployeeNational)
            .FirstOrDefaultAsync(s => s.ShiftId == shiftId, ct);

        if (shift is null)
            return ServiceResult<DepartmentShiftDto>.NotFound($"Shift {shiftId} not found.");

        if (shift.EmployeeNational.DeptId != dept.DeptId)
            return ServiceResult<DepartmentShiftDto>.Forbidden("You can only modify shifts belonging to employees in your department.");

        var targetEmployeeId = string.IsNullOrWhiteSpace(req.EmployeeNationalId)
            ? shift.EmployeeNationalId
            : req.EmployeeNationalId.Trim();

        if (!string.Equals(targetEmployeeId, shift.EmployeeNationalId, StringComparison.Ordinal))
        {
            var newEmployee = await db.Employees
                .AsNoTracking()
                .Include(e => e.National)
                    .ThenInclude(p => p.PersonAuth)
                .FirstOrDefaultAsync(e => e.NationalId == targetEmployeeId, ct);

            if (newEmployee is null)
                return ServiceResult<DepartmentShiftDto>.NotFound("Target employee not found.");

            if (newEmployee.DeptId != dept.DeptId)
                return ServiceResult<DepartmentShiftDto>.Forbidden("You can only reassign shifts to employees in your department.");

            if (DomainHelpers.IsAccountDeactivated(newEmployee.National.PersonAuth))
                return ServiceResult<DepartmentShiftDto>.ValidationFailed("Cannot reassign a shift to a deactivated employee.");
        }

        var hasOverlap = await db.Shifts.AnyAsync(s =>
            s.EmployeeNationalId == targetEmployeeId &&
            s.ShiftId != shiftId &&
            s.StartDatetime < newEnd &&
            s.EndDatetime > newStart, ct);

        if (hasOverlap)
            return ServiceResult<DepartmentShiftDto>.Conflict("Target employee already has an overlapping shift during this time window.");

        shift.EmployeeNationalId = targetEmployeeId;
        shift.StartDatetime = newStart;
        shift.EndDatetime = newEnd;
        shift.ShiftType = req.ShiftType.Trim();

        await db.SaveChangesAsync(ct);

        var updated = await LoadShiftDtoAsync(shiftId, ct);
        return ServiceResult<DepartmentShiftDto>.Ok(updated!, "Shift updated successfully.");
    }

    public async Task<ServiceResult> CancelShiftAsync(
        string? callerNationalId,
        long shiftId,
        CancellationToken ct)
    {
        var headCheck = await guard.EnsureDepartmentHeadAsync(callerNationalId, ct);
        if (!headCheck.IsSuccess)
            return new ServiceResult(headCheck.Error, headCheck.Message);

        var dept = headCheck.Data!;

        var shift = await db.Shifts
            .Include(s => s.EmployeeNational)
            .FirstOrDefaultAsync(s => s.ShiftId == shiftId, ct);

        if (shift is null)
            return ServiceResult.NotFound($"Shift {shiftId} not found.");

        if (shift.EmployeeNational.DeptId != dept.DeptId)
            return ServiceResult.Forbidden("You can only cancel shifts belonging to employees in your department.");

        db.Shifts.Remove(shift);
        await db.SaveChangesAsync(ct);

        return ServiceResult.Ok("Scheduled shift cancelled successfully.");
    }

    public async Task<ServiceResult<DepartmentShiftLogsReportDto>> GetDepartmentShiftLogsAsync(
        string? callerNationalId,
        DateOnly? fromDate,
        DateOnly? toDate,
        string? employeeNationalId,
        CancellationToken ct)
    {
        var headCheck = await guard.EnsureDepartmentHeadAsync(callerNationalId, ct);
        if (!headCheck.IsSuccess)
            return ServiceResult<DepartmentShiftLogsReportDto>.FromError(new ServiceResult(headCheck.Error, headCheck.Message));

        if (fromDate.HasValue && toDate.HasValue && fromDate > toDate)
            return ServiceResult<DepartmentShiftLogsReportDto>.ValidationFailed("fromDate cannot be after toDate.");

        var dept = headCheck.Data!;

        var employeeQuery = db.Employees
            .AsNoTracking()
            .Include(e => e.National).ThenInclude(p => p.PersonAuth)
            .Include(e => e.Admin)
            .Include(e => e.Doctor)
            .Include(e => e.Staff)
            .Where(e => e.DeptId == dept.DeptId);

        if (!string.IsNullOrWhiteSpace(employeeNationalId))
        {
            var filterEmpId = employeeNationalId.Trim();
            employeeQuery = employeeQuery.Where(e => e.NationalId == filterEmpId);
        }

        var employees = await employeeQuery
            .OrderBy(e => e.National.FirstName)
            .ThenBy(e => e.National.LastName)
            .ToListAsync(ct);

        if (!string.IsNullOrWhiteSpace(employeeNationalId) && employees.Count == 0)
            return ServiceResult<DepartmentShiftLogsReportDto>.NotFound("Employee not found in your department.");

        var employeeIds = employees.Select(e => e.NationalId).ToList();

        var shiftQuery = db.Shifts
            .AsNoTracking()
            .Where(s => employeeIds.Contains(s.EmployeeNationalId));

        if (fromDate.HasValue)
        {
            var fromDt = fromDate.Value.ToDateTime(TimeOnly.MinValue);
            shiftQuery = shiftQuery.Where(s => s.StartDatetime >= fromDt);
        }
        if (toDate.HasValue)
        {
            var toExclusive = toDate.Value.AddDays(1).ToDateTime(TimeOnly.MinValue);
            shiftQuery = shiftQuery.Where(s => s.StartDatetime < toExclusive);
        }

        var shifts = await shiftQuery
            .OrderByDescending(s => s.StartDatetime)
            .ToListAsync(ct);

        var shiftsByEmployee = shifts.ToLookup(s => s.EmployeeNationalId, StringComparer.Ordinal);

        var employeeLogs = employees.Select(emp =>
        {
            var empShifts = shiftsByEmployee[emp.NationalId]
                .Select(s => new EmployeeShiftItemDto(
                    s.ShiftId,
                    s.StartDatetime,
                    s.EndDatetime,
                    DateOnly.FromDateTime(s.StartDatetime),
                    TimeOnly.FromDateTime(s.StartDatetime),
                    TimeOnly.FromDateTime(s.EndDatetime),
                    s.ShiftType,
                    DomainHelpers.CalculateDurationHours(s.StartDatetime, s.EndDatetime)))
                .ToList();

            var byType = empShifts
                .GroupBy(s => s.ShiftType, StringComparer.OrdinalIgnoreCase)
                .OrderByDescending(g => g.Sum(x => x.DurationHours))
                .Select(g => new ShiftTypeHoursDto(
                    g.First().ShiftType,
                    g.Count(),
                    Math.Round(g.Sum(x => x.DurationHours), 2)))
                .ToList();

            var roles = new List<string>();
            if (emp.Admin is not null) roles.Add(MediTrackConstants.Roles.Admin);
            if (emp.Doctor is not null) roles.Add(MediTrackConstants.Roles.Doctor);
            if (emp.Staff is not null) roles.Add(MediTrackConstants.Roles.Staff);

            return new EmployeeShiftLogDto(
                emp.NationalId,
                DomainHelpers.BuildFullName(emp.National),
                roles,
                DomainHelpers.IsAccountActive(emp.National.PersonAuth),
                empShifts.Count,
                Math.Round(empShifts.Sum(s => s.DurationHours), 2),
                byType,
                empShifts);
        }).ToList();

        var report = new DepartmentShiftLogsReportDto(
            dept.DeptId,
            dept.DeptName,
            fromDate,
            toDate,
            employeeLogs.Count,
            employeeLogs.Sum(e => e.ShiftsCount),
            Math.Round(employeeLogs.Sum(e => e.TotalHoursWorked), 2),
            employeeLogs);

        return ServiceResult<DepartmentShiftLogsReportDto>.Ok(report);
    }

    private async Task<DepartmentShiftDto?> LoadShiftDtoAsync(long shiftId, CancellationToken ct)
    {
        var shift = await db.Shifts
            .AsNoTracking()
            .Include(s => s.EmployeeNational).ThenInclude(e => e.National)
            .Include(s => s.EmployeeNational).ThenInclude(e => e.Dept)
            .Include(s => s.EmployeeNational).ThenInclude(e => e.Admin)
            .Include(s => s.EmployeeNational).ThenInclude(e => e.Doctor)
            .Include(s => s.EmployeeNational).ThenInclude(e => e.Staff)
            .FirstOrDefaultAsync(s => s.ShiftId == shiftId, ct);

        return shift is null ? null : MapShiftDto(shift);
    }

    private static DepartmentShiftDto MapShiftDto(Shift shift)
    {
        var emp = shift.EmployeeNational;
        var roles = new List<string>();
        if (emp.Admin is not null) roles.Add(MediTrackConstants.Roles.Admin);
        if (emp.Doctor is not null) roles.Add(MediTrackConstants.Roles.Doctor);
        if (emp.Staff is not null) roles.Add(MediTrackConstants.Roles.Staff);

        return new DepartmentShiftDto(
            shift.ShiftId,
            shift.StartDatetime,
            shift.EndDatetime,
            DateOnly.FromDateTime(shift.StartDatetime),
            TimeOnly.FromDateTime(shift.StartDatetime),
            TimeOnly.FromDateTime(shift.EndDatetime),
            DomainHelpers.CalculateDurationHours(shift.StartDatetime, shift.EndDatetime),
            shift.ShiftType,
            shift.EmployeeNationalId,
            DomainHelpers.BuildFullName(emp.National),
            roles,
            emp.DeptId,
            emp.Dept?.DeptName);
    }

    private static ServiceResult<T> MapProcedureSqlError<T>(SqlException ex) => ex.Number switch
    {
        MediTrackConstants.SqlErrors.ShiftOrAppointmentNotFound => ServiceResult<T>.NotFound(ex.Message),
        MediTrackConstants.SqlErrors.ShiftOrAppointmentValidation => ServiceResult<T>.ValidationFailed(ex.Message),
        MediTrackConstants.SqlErrors.ShiftOrAppointmentConflict => ServiceResult<T>.Conflict(ex.Message),
        _ => ServiceResult<T>.ValidationFailed(ex.Message)
    };
}

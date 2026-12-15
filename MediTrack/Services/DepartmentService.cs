using MediTrack.Common;
using MediTrack.Data;
using MediTrack.Data.Entities;
using MediTrack.Dtos;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Services;

public class DepartmentService(
    AppDbContext db,
    AccountGuardService guard)
{
    public async Task<ServiceResult<IReadOnlyList<DepartmentSummaryDto>>> GetAllAsync(
        string? callerNationalId,
        string? search,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidEmployeeAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<IReadOnlyList<DepartmentSummaryDto>>.FromError(guardError);

        var query = db.Departments
            .AsNoTracking()
            .Include(d => d.HeadNational)
                .ThenInclude(h => h.National)
                    .ThenInclude(he => he.National)
            .Include(d => d.Employees)
                .ThenInclude(e => e.Admin)
            .Include(d => d.Employees)
                .ThenInclude(e => e.Doctor)
            .Include(d => d.Employees)
                .ThenInclude(e => e.Staff)
            .Include(d => d.Employees)
                .ThenInclude(e => e.National)
                    .ThenInclude(p => p.PersonAuth)
            .Include(d => d.OperatingRooms)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(d =>
                d.DeptName.Contains(term) ||
                d.PhoneNo.Contains(term));
        }

        var departments = await query
            .OrderBy(d => d.DeptName)
            .ToListAsync(ct);

        var items = departments.Select(MapSummary).ToList();
        return ServiceResult<IReadOnlyList<DepartmentSummaryDto>>.Ok(items);
    }

    public async Task<ServiceResult<DepartmentDetailDto>> GetByIdAsync(
        string? callerNationalId,
        int deptId,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidEmployeeAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<DepartmentDetailDto>.FromError(guardError);

        var detail = await LoadDetailAsync(deptId, ct);
        return detail is null
            ? ServiceResult<DepartmentDetailDto>.NotFound($"Department {deptId} not found.")
            : ServiceResult<DepartmentDetailDto>.Ok(detail);
    }

    public async Task<ServiceResult<IReadOnlyList<DepartmentEmployeeItemDto>>> GetEmployeesAsync(
        string? callerNationalId,
        int deptId,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<IReadOnlyList<DepartmentEmployeeItemDto>>.FromError(guardError);

        var detail = await LoadDetailAsync(deptId, ct);
        return detail is null
            ? ServiceResult<IReadOnlyList<DepartmentEmployeeItemDto>>.NotFound($"Department {deptId} not found.")
            : ServiceResult<IReadOnlyList<DepartmentEmployeeItemDto>>.Ok(detail.Employees);
    }

    public async Task<ServiceResult<DepartmentDetailDto>> CreateAsync(
        string? callerNationalId,
        CreateDepartmentRequest req,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<DepartmentDetailDto>.FromError(guardError);

        var deptName = req.DeptName.Trim();
        var phoneNo = req.PhoneNo.Trim();
        var headNationalId = req.HeadNationalId.Trim();

        if (string.IsNullOrEmpty(deptName))
            return ServiceResult<DepartmentDetailDto>.ValidationFailed("Department name is required.");
        if (string.IsNullOrEmpty(phoneNo))
            return ServiceResult<DepartmentDetailDto>.ValidationFailed("Phone number is required.");

        if (await db.Departments.AnyAsync(d => d.DeptName == deptName, ct))
            return ServiceResult<DepartmentDetailDto>.Conflict("A department with this name already exists.");

        var headDoctor = await db.Doctors
            .Include(d => d.National)
                .ThenInclude(e => e.National)
                    .ThenInclude(p => p.PersonAuth)
            .FirstOrDefaultAsync(d => d.NationalId == headNationalId, ct);

        if (headDoctor is null)
            return ServiceResult<DepartmentDetailDto>.NotFound("Specified head doctor not found.");

        if (DomainHelpers.IsAccountDeactivated(headDoctor.National.National.PersonAuth))
            return ServiceResult<DepartmentDetailDto>.ValidationFailed("Cannot appoint a deactivated doctor as head of a department.");

        if (await db.Departments.AnyAsync(d => d.HeadNationalId == headNationalId, ct))
            return ServiceResult<DepartmentDetailDto>.Conflict("This doctor is already appointed as head of another department.");

        int deptId;
        if (req.DeptId.HasValue)
        {
            if (await db.Departments.AnyAsync(d => d.DeptId == req.DeptId.Value, ct))
                return ServiceResult<DepartmentDetailDto>.Conflict($"Department ID {req.DeptId.Value} already exists.");

            deptId = req.DeptId.Value;
        }
        else
        {
            deptId = (await db.Departments.MaxAsync(d => (int?)d.DeptId, ct) ?? 0) + 1;
        }

        var department = new Department
        {
            DeptId = deptId,
            DeptName = deptName,
            Building = req.Building!.Value,
            Floor = req.Floor!.Value,
            PhoneNo = phoneNo,
            HeadNationalId = headNationalId,
            HeadStartDate = req.HeadStartDate ?? DateOnly.FromDateTime(DateTime.UtcNow)
        };

        await using var tx = await db.Database.BeginTransactionAsync(ct);

        // TR_Department_Validate_Head_Dept requires Employee.Dept_ID to be NULL or equal to new Dept_ID,
        // and automatically sets Employee.Dept_ID = Dept_ID when NULL.
        if (headDoctor.National.DeptId is not null)
        {
            headDoctor.National.DeptId = null;
            await db.SaveChangesAsync(ct);
        }

        db.Departments.Add(department);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        var created = await LoadDetailAsync(deptId, ct);
        return ServiceResult<DepartmentDetailDto>.Ok(created!, "Department created successfully.");
    }

    public async Task<ServiceResult<DepartmentDetailDto>> UpdateAsync(
        string? callerNationalId,
        int deptId,
        UpdateDepartmentRequest req,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<DepartmentDetailDto>.FromError(guardError);

        var department = await db.Departments.FirstOrDefaultAsync(d => d.DeptId == deptId, ct);
        if (department is null)
            return ServiceResult<DepartmentDetailDto>.NotFound($"Department {deptId} not found.");

        var deptName = req.DeptName.Trim();
        var phoneNo = req.PhoneNo.Trim();

        if (string.IsNullOrEmpty(deptName))
            return ServiceResult<DepartmentDetailDto>.ValidationFailed("Department name is required.");
        if (string.IsNullOrEmpty(phoneNo))
            return ServiceResult<DepartmentDetailDto>.ValidationFailed("Phone number is required.");

        if (!string.Equals(department.DeptName, deptName, StringComparison.OrdinalIgnoreCase) &&
            await db.Departments.AnyAsync(d => d.DeptId != deptId && d.DeptName == deptName, ct))
        {
            return ServiceResult<DepartmentDetailDto>.Conflict("Another department with this name already exists.");
        }

        department.DeptName = deptName;
        department.Building = req.Building!.Value;
        department.Floor = req.Floor!.Value;
        department.PhoneNo = phoneNo;

        await db.SaveChangesAsync(ct);

        var updated = await LoadDetailAsync(deptId, ct);
        return ServiceResult<DepartmentDetailDto>.Ok(updated!, "Department updated successfully.");
    }

    public async Task<ServiceResult<DepartmentDetailDto>> AppointHeadDoctorAsync(
        string? callerNationalId,
        int deptId,
        AppointDepartmentHeadRequest req,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<DepartmentDetailDto>.FromError(guardError);

        var department = await db.Departments.FirstOrDefaultAsync(d => d.DeptId == deptId, ct);
        if (department is null)
            return ServiceResult<DepartmentDetailDto>.NotFound($"Department {deptId} not found.");

        var headNationalId = req.HeadNationalId.Trim();
        var doctor = await db.Doctors
            .Include(d => d.National)
                .ThenInclude(e => e.National)
                    .ThenInclude(p => p.PersonAuth)
            .FirstOrDefaultAsync(d => d.NationalId == headNationalId, ct);

        if (doctor is null)
            return ServiceResult<DepartmentDetailDto>.NotFound("Doctor not found.");

        if (DomainHelpers.IsAccountDeactivated(doctor.National.National.PersonAuth))
            return ServiceResult<DepartmentDetailDto>.ValidationFailed("Cannot appoint a deactivated doctor as head of a department.");

        var otherDepartment = await db.Departments
            .AsNoTracking()
            .FirstOrDefaultAsync(d => d.HeadNationalId == headNationalId && d.DeptId != deptId, ct);

        if (otherDepartment is not null)
            return ServiceResult<DepartmentDetailDto>.Conflict(
                $"This doctor is already head of department '{otherDepartment.DeptName}' (ID {otherDepartment.DeptId}).");

        await using var tx = await db.Database.BeginTransactionAsync(ct);

        // Assign doctor to this department first so TR_Department_Validate_Head_Dept sees matching Dept_ID
        if (doctor.National.DeptId != deptId)
        {
            doctor.National.DeptId = deptId;
            await db.SaveChangesAsync(ct);
        }

        department.HeadNationalId = headNationalId;
        department.HeadStartDate = req.HeadStartDate ?? DateOnly.FromDateTime(DateTime.UtcNow);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        var updated = await LoadDetailAsync(deptId, ct);
        return ServiceResult<DepartmentDetailDto>.Ok(updated!, "Department head doctor updated successfully.");
    }

    public async Task<ServiceResult> DeleteAsync(
        string? callerNationalId,
        int deptId,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return guardError;

        var department = await db.Departments.FirstOrDefaultAsync(d => d.DeptId == deptId, ct);
        if (department is null)
            return ServiceResult.NotFound($"Department {deptId} not found.");

        if (await db.Employees.AnyAsync(e => e.DeptId == deptId, ct))
            return ServiceResult.Conflict("Cannot delete department while employees are assigned to it. Transfer or unassign employees first.");

        if (await db.OperatingRooms.AnyAsync(o => o.DeptId == deptId, ct))
            return ServiceResult.Conflict("Cannot delete department while operating rooms are assigned to it. Reassign or delete operating rooms first.");

        db.Departments.Remove(department);
        await db.SaveChangesAsync(ct);

        return ServiceResult.Ok("Department deleted successfully.");
    }

    private async Task<DepartmentDetailDto?> LoadDetailAsync(int deptId, CancellationToken ct)
    {
        var d = await db.Departments
            .AsNoTracking()
            .Include(x => x.HeadNational)
                .ThenInclude(h => h.National)
                    .ThenInclude(he => he.National)
            .Include(x => x.Employees)
                .ThenInclude(e => e.National)
                    .ThenInclude(p => p.PersonAuth)
            .Include(x => x.Employees)
                .ThenInclude(e => e.Admin)
            .Include(x => x.Employees)
                .ThenInclude(e => e.Doctor)
            .Include(x => x.Employees)
                .ThenInclude(e => e.Staff)
            .Include(x => x.OperatingRooms)
            .FirstOrDefaultAsync(x => x.DeptId == deptId, ct);

        if (d is null) return null;

        var summary = MapSummary(d);
        var employees = d.Employees
            .OrderByDescending(e => e.NationalId == d.HeadNationalId)
            .ThenBy(e => e.National.FirstName)
            .ThenBy(e => e.National.LastName)
            .Select(e =>
            {
                var roles = new List<string>();
                if (e.Admin is not null) roles.Add("Admin");
                if (e.Doctor is not null) roles.Add("Doctor");
                if (e.Staff is not null) roles.Add("Staff");

                return new DepartmentEmployeeItemDto(
                    e.NationalId,
                    DomainHelpers.BuildFullName(e.National.FirstName, e.National.MiddleName, e.National.LastName),
                    e.National.Email,
                    roles,
                    e.NationalId == d.HeadNationalId,
                    DomainHelpers.IsAccountActive(e.National.PersonAuth),
                    e.Doctor?.Specialization,
                    e.Staff?.JobRole,
                    e.HireDate,
                    e.Salary);
            })
            .ToList();

        return new DepartmentDetailDto(
            summary.DeptId,
            summary.DeptName,
            summary.Building,
            summary.Floor,
            summary.PhoneNo,
            summary.HeadNationalId,
            summary.HeadName,
            summary.HeadStartDate,
            summary.TotalEmployees,
            summary.ActiveEmployees,
            summary.AdminsCount,
            summary.DoctorsCount,
            summary.StaffCount,
            summary.OperatingRoomsCount,
            employees);
    }

    private static DepartmentSummaryDto MapSummary(Department d)
    {
        var headPerson = d.HeadNational?.National?.National;
        var headName = headPerson is not null
            ? DomainHelpers.BuildFullName(headPerson.FirstName, headPerson.MiddleName, headPerson.LastName)
            : d.HeadNationalId;

        return new DepartmentSummaryDto(
            d.DeptId,
            d.DeptName,
            d.Building,
            d.Floor,
            d.PhoneNo,
            d.HeadNationalId,
            headName,
            d.HeadStartDate,
            d.Employees.Count,
            d.Employees.Count(e => DomainHelpers.IsAccountActive(e.National.PersonAuth)),
            d.Employees.Count(e => e.Admin is not null),
            d.Employees.Count(e => e.Doctor is not null),
            d.Employees.Count(e => e.Staff is not null),
            d.OperatingRooms.Count);
    }
}

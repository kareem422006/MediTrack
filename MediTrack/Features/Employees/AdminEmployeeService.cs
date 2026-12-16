using MediTrack.Common.Constants;
using MediTrack.Common.Dtos;
using MediTrack.Common.Helpers;
using MediTrack.Common.Results;
using MediTrack.Data;
using MediTrack.Data.Entities;
using MediTrack.Features.Auth;
using MediTrack.Features.Profile;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Features.Employees;

/// <summary>
/// Admin-only management of hospital employees (directory, creation, updates, department transfers, role changes, deactivation).
/// </summary>
public class AdminEmployeeService(
    AppDbContext db,
    AccountGuardService guard,
    AuthService authService,
    PasswordService passwords)
{
    public async Task<ServiceResult<PagedResponse<EmployeeDirectoryItemDto>>> SearchDirectoryAsync(
        string? callerNationalId,
        EmployeeDirectoryQuery query,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<PagedResponse<EmployeeDirectoryItemDto>>.FromError(guardError);

        if (query.DeptId.HasValue && query.UnassignedOnly)
            return ServiceResult<PagedResponse<EmployeeDirectoryItemDto>>.ValidationFailed(
                "Cannot combine deptId and unassignedOnly filters.");

        var (page, pageSize) = DomainHelpers.NormalizePaging(query.Page, query.PageSize);

        var q = db.Employees
            .AsNoTracking()
            .Include(e => e.National)
                .ThenInclude(p => p.PersonPhones)
            .Include(e => e.National)
                .ThenInclude(p => p.PersonAuth)
            .Include(e => e.Dept)
            .Include(e => e.Admin)
                .ThenInclude(a => a!.CreatedByNavigation)
                    .ThenInclude(c => c!.National)
                        .ThenInclude(emp => emp.National)
            .Include(e => e.Doctor)
                .ThenInclude(d => d!.Department)
            .Include(e => e.Staff)
            .AsQueryable();

        if (query.Role.HasValue)
        {
            q = query.Role.Value switch
            {
                EmployeeRole.Admin => q.Where(e => e.Admin != null),
                EmployeeRole.Doctor => q.Where(e => e.Doctor != null),
                EmployeeRole.Staff => q.Where(e => e.Staff != null),
                _ => q
            };
        }

        if (query.UnassignedOnly)
            q = q.Where(e => e.DeptId == null);
        else if (query.DeptId.HasValue)
            q = q.Where(e => e.DeptId == query.DeptId.Value);

        if (query.IsActive.HasValue)
        {
            q = query.IsActive.Value
                ? q.Where(e => e.National.PersonAuth == null || e.National.PersonAuth.PasswordHash != null || e.National.PersonAuth.EmailConfirmed)
                : q.Where(e => e.National.PersonAuth != null && e.National.PersonAuth.PasswordHash == null && !e.National.PersonAuth.EmailConfirmed);
        }

        if (!string.IsNullOrWhiteSpace(query.Specialization))
        {
            var spec = query.Specialization.Trim();
            q = q.Where(e => e.Doctor != null && e.Doctor.Specialization.Contains(spec));
        }

        if (!string.IsNullOrWhiteSpace(query.JobRole))
        {
            var jobRole = query.JobRole.Trim();
            q = q.Where(e => e.Staff != null && e.Staff.JobRole.Contains(jobRole));
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            q = q.Where(e =>
                e.NationalId.Contains(term) ||
                e.National.FirstName.Contains(term) ||
                (e.National.MiddleName != null && e.National.MiddleName.Contains(term)) ||
                e.National.LastName.Contains(term) ||
                (e.National.FirstName + " " + e.National.LastName).Contains(term) ||
                (e.National.MiddleName != null && (e.National.FirstName + " " + e.National.MiddleName + " " + e.National.LastName).Contains(term)) ||
                (e.National.Email != null && e.National.Email.Contains(term)) ||
                (e.National.Username != null && e.National.Username.Contains(term)) ||
                (e.Doctor != null && e.Doctor.Specialization.Contains(term)) ||
                (e.Staff != null && e.Staff.JobRole.Contains(term)));
        }

        var totalCount = await q.CountAsync(ct);

        var rows = await q
            .OrderBy(e => e.National.FirstName)
            .ThenBy(e => e.National.LastName)
            .ThenBy(e => e.NationalId)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        var items = rows.Select(MapDirectoryItem).ToList();

        return ServiceResult<PagedResponse<EmployeeDirectoryItemDto>>.Ok(
            new PagedResponse<EmployeeDirectoryItemDto>(items, totalCount, page, pageSize));
    }

    public async Task<ServiceResult<EmployeeDetailDto>> GetByNationalIdAsync(
        string? callerNationalId,
        string targetNationalId,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<EmployeeDetailDto>.FromError(guardError);

        var detail = await LoadEmployeeDetailAsync(targetNationalId.Trim(), ct);
        return detail is null
            ? ServiceResult<EmployeeDetailDto>.NotFound("Employee not found.")
            : ServiceResult<EmployeeDetailDto>.Ok(detail);
    }

    public Task<ServiceResult<EmployeeDetailDto>> CreateAdminAccountAsync(
        string? callerNationalId,
        CreateAdminAccountRequest req,
        string device,
        CancellationToken ct) =>
        CreateEmployeeInternalAsync(
            callerNationalId,
            BuildCreateRequest(req, req.HireDate, req.Salary, req.DeptId, EmployeeRole.Admin, req.IsPatient, req.Patient),
            device,
            "Admin account created. Verification code sent to their email.",
            ct);

    public Task<ServiceResult<EmployeeDetailDto>> CreateDoctorAccountAsync(
        string? callerNationalId,
        CreateDoctorAccountRequest req,
        string device,
        CancellationToken ct) =>
        CreateEmployeeInternalAsync(
            callerNationalId,
            BuildCreateRequest(
                req, req.HireDate, req.Salary, req.DeptId, EmployeeRole.Doctor, req.IsPatient, req.Patient,
                doctor: new DoctorDetails
                {
                    Specialization = req.Specialization,
                    LicenseNo = req.LicenseNo,
                    ConsultationFee = req.ConsultationFee
                }),
            device,
            "Doctor account created. Verification code sent to their email.",
            ct);

    public Task<ServiceResult<EmployeeDetailDto>> CreateStaffAccountAsync(
        string? callerNationalId,
        CreateStaffAccountRequest req,
        string device,
        CancellationToken ct) =>
        CreateEmployeeInternalAsync(
            callerNationalId,
            BuildCreateRequest(
                req, req.HireDate, req.Salary, req.DeptId, EmployeeRole.Staff, req.IsPatient, req.Patient,
                staff: new StaffDetails { JobRole = req.JobRole }),
            device,
            "Staff account created. Verification code sent to their email.",
            ct);

    public async Task<ServiceResult<EmployeeDetailDto>> UpdateEmployeeAsync(
        string? callerNationalId,
        string targetNationalId,
        UpdateEmployeeRequest req,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<EmployeeDetailDto>.FromError(guardError);

        var nationalId = targetNationalId.Trim();
        var employee = await db.Employees
            .Include(e => e.National)
                .ThenInclude(p => p.PersonPhones)
            .Include(e => e.Doctor)
            .Include(e => e.Staff)
            .FirstOrDefaultAsync(e => e.NationalId == nationalId, ct);

        if (employee is null)
            return ServiceResult<EmployeeDetailDto>.NotFound("Employee not found.");

        if (req.JobRole is not null && employee.Staff is null)
            return ServiceResult<EmployeeDetailDto>.ValidationFailed("Job role can only be updated for staff employees.");

        if ((req.Specialization is not null || req.LicenseNo.HasValue || req.ConsultationFee.HasValue) && employee.Doctor is null)
            return ServiceResult<EmployeeDetailDto>.ValidationFailed("Doctor fields can only be updated for doctor employees.");

        var person = employee.National;

        if (req.Email is not null)
        {
            var normalizedEmail = DomainHelpers.NormalizeEmail(req.Email);
            if (!string.Equals(person.Email, normalizedEmail, StringComparison.OrdinalIgnoreCase))
            {
                if (await db.People.AnyAsync(p => p.NationalId != nationalId && p.Email == normalizedEmail, ct))
                    return ServiceResult<EmployeeDetailDto>.Conflict("This email address is already in use.");

                person.Email = normalizedEmail;
            }
        }

        if (req.Username is not null)
        {
            var normalizedUsername = DomainHelpers.NormalizeUsername(req.Username);
            if (!string.Equals(person.Username, normalizedUsername, StringComparison.OrdinalIgnoreCase))
            {
                if (normalizedUsername is not null &&
                    await db.People.AnyAsync(p => p.NationalId != nationalId && p.Username == normalizedUsername, ct))
                {
                    return ServiceResult<EmployeeDetailDto>.Conflict("This username is already taken.");
                }

                person.Username = normalizedUsername;
            }
        }

        if (req.LicenseNo.HasValue && employee.Doctor is not null && employee.Doctor.LicenseNo != req.LicenseNo.Value)
        {
            if (await db.Doctors.AnyAsync(d => d.NationalId != nationalId && d.LicenseNo == req.LicenseNo.Value, ct))
                return ServiceResult<EmployeeDetailDto>.Conflict("A doctor with this medical license number already exists.");

            employee.Doctor.LicenseNo = req.LicenseNo.Value;
        }

        if (req.FirstName is not null) person.FirstName = req.FirstName.Trim();
        if (req.MiddleName is not null) person.MiddleName = DomainHelpers.TrimOrNull(req.MiddleName);
        if (req.LastName is not null) person.LastName = req.LastName.Trim();
        if (req.Street is not null) person.Street = req.Street.Trim();
        if (req.City is not null) person.City = req.City.Trim();
        if (req.Governorate is not null) person.Governorate = req.Governorate.Trim();
        if (req.PhoneNumbers is not null) ProfileService.SyncPersonPhones(person, req.PhoneNumbers);

        if (req.HireDate.HasValue) employee.HireDate = req.HireDate.Value;
        if (req.Salary.HasValue) employee.Salary = req.Salary.Value;

        if (req.JobRole is not null && employee.Staff is not null)
            employee.Staff.JobRole = req.JobRole.Trim();

        if (employee.Doctor is not null)
        {
            if (req.Specialization is not null) employee.Doctor.Specialization = req.Specialization.Trim();
            if (req.ConsultationFee.HasValue) employee.Doctor.ConsultationFee = req.ConsultationFee.Value;
        }

        await db.SaveChangesAsync(ct);

        var updated = await LoadEmployeeDetailAsync(nationalId, ct);
        return ServiceResult<EmployeeDetailDto>.Ok(updated!, "Employee record updated successfully.");
    }

    public async Task<ServiceResult> DeactivateEmployeeAsync(
        string? callerNationalId,
        string targetNationalId,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return guardError;

        var nationalId = targetNationalId.Trim();
        if (string.Equals(callerNationalId, nationalId, StringComparison.Ordinal))
            return ServiceResult.ValidationFailed("You cannot deactivate your own admin account.");

        var employee = await db.Employees
            .Include(e => e.Admin)
            .Include(e => e.National)
                .ThenInclude(p => p.PersonAuth)
            .FirstOrDefaultAsync(e => e.NationalId == nationalId, ct);

        if (employee is null)
            return ServiceResult.NotFound("Employee not found.");

        if (DomainHelpers.IsAccountDeactivated(employee.National.PersonAuth))
            return ServiceResult.Conflict("This employee account is already deactivated.");

        var headedDepartment = await db.Departments
            .AsNoTracking()
            .FirstOrDefaultAsync(d => d.HeadNationalId == nationalId, ct);

        if (headedDepartment is not null)
            return ServiceResult.Conflict(
                $"Cannot deactivate this employee because they are currently appointed as Head of Department '{headedDepartment.DeptName}' (ID {headedDepartment.DeptId}). Appoint a replacement head doctor first.");

        if (employee.Admin is not null)
        {
            var otherActiveAdmins = await db.Admins.CountAsync(a =>
                a.NationalId != nationalId &&
                db.PersonAuths.Any(pa => pa.NationalId == a.NationalId && pa.EmailConfirmed && pa.PasswordHash != null), ct);

            if (otherActiveAdmins == 0)
                return ServiceResult.ValidationFailed("Cannot deactivate the last active admin account.");
        }

        var auth = employee.National.PersonAuth;
        if (auth is null)
        {
            db.PersonAuths.Add(new PersonAuth
            {
                NationalId = nationalId,
                PasswordHash = null,
                EmailConfirmed = false
            });
        }
        else
        {
            auth.PasswordHash = null;
            auth.EmailConfirmed = false;
            auth.CodeHash = null;
            auth.CodePurpose = null;
            auth.CodeExpiresAt = null;
        }

        await db.SaveChangesAsync(ct);

        return ServiceResult.Ok("Employee account deactivated successfully.");
    }

    public async Task<ServiceResult> ReactivateEmployeeAsync(
        string? callerNationalId,
        string targetNationalId,
        ReactivateEmployeeRequest req,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return guardError;

        var nationalId = targetNationalId.Trim();
        var employee = await db.Employees
            .Include(e => e.National)
                .ThenInclude(p => p.PersonAuth)
            .FirstOrDefaultAsync(e => e.NationalId == nationalId, ct);

        if (employee is null)
            return ServiceResult.NotFound("Employee not found.");

        var auth = employee.National.PersonAuth;
        if (!DomainHelpers.IsAccountDeactivated(auth) && auth is not null && auth.PasswordHash is not null)
            return ServiceResult.Conflict("This employee account is already active.");

        if (auth is null)
        {
            auth = new PersonAuth { NationalId = nationalId };
            db.PersonAuths.Add(auth);
        }

        auth.PasswordHash = passwords.Hash(req.NewPassword);
        auth.EmailConfirmed = req.ConfirmEmailImmediately;
        auth.CodeHash = null;
        auth.CodePurpose = null;
        auth.CodeExpiresAt = null;

        await db.SaveChangesAsync(ct);

        return ServiceResult.Ok("Employee account reactivated successfully.");
    }

    public async Task<ServiceResult> PromoteToAdminAsync(
        string? callerNationalId,
        string targetNationalId,
        CancellationToken ct)
    {
        var authResult = await authService.PromoteToAdminAsync(callerNationalId, targetNationalId, ct);
        return MapAuthError(authResult, "Employee promoted to admin successfully.");
    }

    public async Task<ServiceResult> RevokeAdminRoleAsync(
        string? callerNationalId,
        string targetNationalId,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return guardError;

        var nationalId = targetNationalId.Trim();
        if (string.Equals(callerNationalId, nationalId, StringComparison.Ordinal))
            return ServiceResult.ValidationFailed("You cannot revoke your own admin role.");

        var employee = await db.Employees
            .Include(e => e.Admin)
            .Include(e => e.Doctor)
            .Include(e => e.Staff)
            .FirstOrDefaultAsync(e => e.NationalId == nationalId, ct);

        if (employee is null)
            return ServiceResult.NotFound("Employee not found.");

        if (employee.Admin is null)
            return ServiceResult.NotFound("Target employee does not hold the admin role.");

        if (employee.Doctor is null && employee.Staff is null)
            return ServiceResult.ValidationFailed("Cannot revoke admin role from an admin-only account. Deactivate the account instead.");

        var otherActiveAdmins = await db.Admins.CountAsync(a =>
            a.NationalId != nationalId &&
            db.PersonAuths.Any(pa => pa.NationalId == a.NationalId && pa.EmailConfirmed && pa.PasswordHash != null), ct);

        if (otherActiveAdmins == 0)
            return ServiceResult.ValidationFailed("Cannot revoke the admin role from the last active admin.");

        var createdAdmins = await db.Admins
            .Where(a => a.CreatedBy == nationalId)
            .ToListAsync(ct);
        foreach (var created in createdAdmins)
            created.CreatedBy = null;

        db.Admins.Remove(employee.Admin);
        await db.SaveChangesAsync(ct);

        return ServiceResult.Ok("Admin role revoked successfully.");
    }

    public async Task<ServiceResult<EmployeeDepartmentTransferDto>> AssignOrTransferDepartmentAsync(
        string? callerNationalId,
        string targetNationalId,
        int? newDeptId,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<EmployeeDepartmentTransferDto>.FromError(guardError);

        var nationalId = targetNationalId.Trim();
        var employee = await db.Employees
            .Include(e => e.National)
                .ThenInclude(p => p.PersonAuth)
            .Include(e => e.Dept)
            .FirstOrDefaultAsync(e => e.NationalId == nationalId, ct);

        if (employee is null)
            return ServiceResult<EmployeeDepartmentTransferDto>.NotFound("Employee not found.");

        if (DomainHelpers.IsAccountDeactivated(employee.National.PersonAuth))
            return ServiceResult<EmployeeDepartmentTransferDto>.ValidationFailed("Cannot assign or transfer a deactivated employee.");

        Department? targetDepartment = null;
        if (newDeptId.HasValue)
        {
            targetDepartment = await db.Departments
                .AsNoTracking()
                .FirstOrDefaultAsync(d => d.DeptId == newDeptId.Value, ct);

            if (targetDepartment is null)
                return ServiceResult<EmployeeDepartmentTransferDto>.NotFound($"Department {newDeptId.Value} not found.");
        }

        var headedDepartment = await db.Departments
            .AsNoTracking()
            .FirstOrDefaultAsync(d => d.HeadNationalId == nationalId, ct);

        if (headedDepartment is not null && headedDepartment.DeptId != newDeptId)
        {
            return ServiceResult<EmployeeDepartmentTransferDto>.Conflict(
                $"Cannot transfer or unassign this doctor because they are currently Head of Department '{headedDepartment.DeptName}' (ID {headedDepartment.DeptId}). Appoint a new head doctor first.");
        }

        var prevDeptId = employee.DeptId;
        var prevDeptName = employee.Dept?.DeptName;

        employee.DeptId = newDeptId;
        await db.SaveChangesAsync(ct);

        var fullName = DomainHelpers.BuildFullName(employee.National);
        var dto = new EmployeeDepartmentTransferDto(
            nationalId,
            fullName,
            prevDeptId,
            prevDeptName,
            targetDepartment?.DeptId,
            targetDepartment?.DeptName);

        var message = newDeptId is null
            ? "Employee unassigned from department."
            : prevDeptId is null
                ? "Employee assigned to department."
                : prevDeptId == newDeptId
                    ? "Employee is already assigned to this department."
                    : "Employee transferred to new department.";

        return ServiceResult<EmployeeDepartmentTransferDto>.Ok(dto, message);
    }

    private static AdminCreateEmployeeRequest BuildCreateRequest(
        PersonRequestBase req,
        DateOnly? hireDate,
        int salary,
        int? deptId,
        EmployeeRole role,
        bool isPatient,
        PatientDetails? patient,
        DoctorDetails? doctor = null,
        StaffDetails? staff = null) => new()
    {
        NationalId = req.NationalId,
        Username = req.Username,
        Email = req.Email,
        Password = req.Password,
        FirstName = req.FirstName,
        MiddleName = req.MiddleName,
        LastName = req.LastName,
        Gender = req.Gender,
        BirthDate = req.BirthDate,
        Street = req.Street,
        City = req.City,
        Governorate = req.Governorate,
        PhoneNumbers = req.PhoneNumbers,
        IsPatient = isPatient,
        Patient = patient,
        Employee = new AdminEmployeeDetails
        {
            HireDate = hireDate,
            Salary = salary,
            DeptId = deptId,
            Role = role,
            Doctor = doctor,
            Staff = staff
        }
    };

    private async Task<ServiceResult<EmployeeDetailDto>> CreateEmployeeInternalAsync(
        string? callerNationalId,
        AdminCreateEmployeeRequest req,
        string device,
        string defaultSuccessMessage,
        CancellationToken ct)
    {
        var authResult = await authService.CreateEmployeeByAdminAsync(callerNationalId, req, device, ct);
        if (authResult.Error != AuthError.None)
        {
            var mapped = MapAuthError(authResult, defaultSuccessMessage);
            return ServiceResult<EmployeeDetailDto>.FromError(mapped);
        }

        var created = await LoadEmployeeDetailAsync(req.NationalId.Trim(), ct);
        return ServiceResult<EmployeeDetailDto>.Ok(created!, authResult.Message ?? defaultSuccessMessage);
    }

    private async Task<EmployeeDetailDto?> LoadEmployeeDetailAsync(string nationalId, CancellationToken ct)
    {
        var employee = await db.Employees
            .AsNoTracking()
            .Include(e => e.National)
                .ThenInclude(p => p.PersonPhones)
            .Include(e => e.National)
                .ThenInclude(p => p.PersonAuth)
            .Include(e => e.National)
                .ThenInclude(p => p.Patient)
            .Include(e => e.Dept)
            .Include(e => e.Admin)
                .ThenInclude(a => a!.CreatedByNavigation)
                    .ThenInclude(c => c!.National)
                        .ThenInclude(emp => emp.National)
            .Include(e => e.Doctor)
                .ThenInclude(d => d!.Department)
            .Include(e => e.Staff)
            .FirstOrDefaultAsync(e => e.NationalId == nationalId, ct);

        if (employee is null) return null;

        var shiftsCount = await db.Shifts.CountAsync(s => s.EmployeeNationalId == nationalId, ct);
        var person = employee.National;

        return new EmployeeDetailDto(
            person.NationalId,
            person.Username,
            person.Email,
            person.FirstName,
            person.MiddleName,
            person.LastName,
            DomainHelpers.BuildFullName(person),
            person.Gender,
            person.BirthDate,
            person.Street,
            person.City,
            person.Governorate,
            person.PersonPhones.Select(p => p.PhoneNo).OrderBy(p => p).ToList(),
            employee.HireDate,
            employee.Salary,
            DomainHelpers.CalculateYearsOfService(employee.HireDate),
            employee.DeptId,
            employee.Dept?.DeptName,
            BuildRoles(employee),
            employee.Admin is not null,
            employee.Admin?.CreatedBy,
            employee.Doctor?.Department is not null,
            employee.Doctor?.Department?.DeptId,
            person.Patient is not null,
            DomainHelpers.IsAccountActive(person.PersonAuth),
            person.PersonAuth?.EmailConfirmed ?? false,
            employee.Doctor is null
                ? null
                : new DoctorProfileSummaryDto(
                    employee.Doctor.Specialization,
                    employee.Doctor.LicenseNo,
                    employee.Doctor.ConsultationFee),
            employee.Staff?.JobRole,
            shiftsCount,
            employee.Admin?.CreatedBy,
            BuildCreatorName(employee.Admin));
    }

    private static EmployeeDirectoryItemDto MapDirectoryItem(Employee employee)
    {
        var person = employee.National;

        return new EmployeeDirectoryItemDto(
            person.NationalId,
            person.Username,
            person.Email,
            person.FirstName,
            person.MiddleName,
            person.LastName,
            DomainHelpers.BuildFullName(person),
            person.Gender,
            person.PersonPhones.Select(p => p.PhoneNo).OrderBy(p => p).ToList(),
            employee.HireDate,
            employee.Salary,
            DomainHelpers.CalculateYearsOfService(employee.HireDate),
            employee.DeptId,
            employee.Dept?.DeptName,
            BuildRoles(employee),
            employee.Admin is not null,
            employee.Admin?.CreatedBy,
            employee.Doctor?.Department is not null,
            employee.Doctor?.Department?.DeptId,
            DomainHelpers.IsAccountActive(person.PersonAuth),
            person.PersonAuth?.EmailConfirmed ?? false,
            employee.Doctor is null
                ? null
                : new DoctorProfileSummaryDto(
                    employee.Doctor.Specialization,
                    employee.Doctor.LicenseNo,
                    employee.Doctor.ConsultationFee),
            employee.Staff?.JobRole,
            employee.Admin?.CreatedBy,
            BuildCreatorName(employee.Admin));
    }

    private static string? BuildCreatorName(Admin? admin) =>
        admin?.CreatedByNavigation?.National.National is { } creatorPerson
            ? DomainHelpers.BuildFullName(creatorPerson)
            : null;

    private static IReadOnlyList<string> BuildRoles(Employee employee)
    {
        var roles = new List<string>();
        if (employee.Admin is not null) roles.Add(MediTrackConstants.Roles.Admin);
        if (employee.Doctor is not null) roles.Add(MediTrackConstants.Roles.Doctor);
        if (employee.Staff is not null) roles.Add(MediTrackConstants.Roles.Staff);
        return roles;
    }

    private static ServiceResult MapAuthError(AuthResult authResult, string okMessage) => authResult.Error switch
    {
        AuthError.None => ServiceResult.Ok(authResult.Message ?? okMessage),
        AuthError.InvalidCredentials => ServiceResult.Unauthorized(authResult.Message ?? "Invalid credentials."),
        AuthError.Forbidden => ServiceResult.Forbidden(authResult.Message ?? "Forbidden."),
        AuthError.NotFound => ServiceResult.NotFound(authResult.Message ?? "Resource not found."),
        AuthError.AlreadyExists => ServiceResult.Conflict(authResult.Message ?? "An account with this National ID, email, username, or license number already exists."),
        AuthError.ValidationFailed => ServiceResult.ValidationFailed(authResult.Message ?? "Validation failed."),
        _ => ServiceResult.ValidationFailed(authResult.Message ?? "Request failed.")
    };
}

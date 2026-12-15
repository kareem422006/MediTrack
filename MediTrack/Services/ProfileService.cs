using MediTrack.Common;
using MediTrack.Data;
using MediTrack.Data.Entities;
using MediTrack.Dtos;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Services;

public class ProfileService(
    AppDbContext db,
    AccountGuardService guard,
    PasswordService passwords)
{
    public async Task<ServiceResult<EmployeeOwnProfileDto>> GetMyProfileAsync(string? callerNationalId, CancellationToken ct)
    {
        var guardError = await guard.EnsureValidEmployeeAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<EmployeeOwnProfileDto>.FromError(guardError);

        var nationalId = callerNationalId!;

        var employee = await db.Employees
            .AsNoTracking()
            .Include(e => e.National)
                .ThenInclude(p => p.PersonPhones)
            .Include(e => e.Admin)
            .Include(e => e.Staff)
            .Include(e => e.Doctor)
                .ThenInclude(d => d!.Department)
            .Include(e => e.Dept)
                .ThenInclude(d => d!.HeadNational)
                    .ThenInclude(h => h.National)
                        .ThenInclude(he => he.National)
            .Include(e => e.Shifts)
            .FirstOrDefaultAsync(e => e.NationalId == nationalId, ct);

        if (employee is null)
            return ServiceResult<EmployeeOwnProfileDto>.NotFound("Employee profile not found.");

        if (employee.Admin is null && employee.Staff is null)
            return ServiceResult<EmployeeOwnProfileDto>.Forbidden("This profile endpoint is available for admin and staff employees.");

        return ServiceResult<EmployeeOwnProfileDto>.Ok(MapOwnProfile(employee));
    }

    public async Task<ServiceResult<MyShiftsResponseDto>> GetMyShiftsAsync(
        string? callerNationalId,
        DateOnly? fromDate,
        DateOnly? toDate,
        string? shiftType,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidEmployeeAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<MyShiftsResponseDto>.FromError(guardError);

        if (fromDate.HasValue && toDate.HasValue && fromDate > toDate)
            return ServiceResult<MyShiftsResponseDto>.ValidationFailed("fromDate cannot be after toDate.");

        var nationalId = callerNationalId!;
        var isAdminOrStaff = await db.Admins.AnyAsync(a => a.NationalId == nationalId, ct)
            || await db.Staff.AnyAsync(s => s.NationalId == nationalId, ct);

        if (!isAdminOrStaff)
            return ServiceResult<MyShiftsResponseDto>.Forbidden("This endpoint is available for admin and staff employees.");

        var query = db.Shifts
            .AsNoTracking()
            .Where(s => s.EmployeeNationalId == nationalId);

        if (fromDate.HasValue)
        {
            var fromDt = fromDate.Value.ToDateTime(TimeOnly.MinValue);
            query = query.Where(s => s.StartDatetime >= fromDt);
        }
        if (toDate.HasValue)
        {
            var toExclusive = toDate.Value.AddDays(1).ToDateTime(TimeOnly.MinValue);
            query = query.Where(s => s.StartDatetime < toExclusive);
        }
        if (!string.IsNullOrWhiteSpace(shiftType))
        {
            var type = shiftType.Trim();
            query = query.Where(s => s.ShiftType == type);
        }

        var shifts = await query
            .OrderByDescending(s => s.StartDatetime)
            .ToListAsync(ct);

        var items = shifts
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

        var totalHours = Math.Round(items.Sum(s => s.DurationHours), 2);
        return ServiceResult<MyShiftsResponseDto>.Ok(new MyShiftsResponseDto(nationalId, items.Count, totalHours, items));
    }

    public async Task<ServiceResult<EmployeeOwnProfileDto>> UpdateMyContactAsync(
        string? callerNationalId,
        UpdateMyContactRequest req,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidEmployeeAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<EmployeeOwnProfileDto>.FromError(guardError);

        var nationalId = callerNationalId!;
        var isAdminOrStaff = await db.Admins.AnyAsync(a => a.NationalId == nationalId, ct)
            || await db.Staff.AnyAsync(s => s.NationalId == nationalId, ct);

        if (!isAdminOrStaff)
            return ServiceResult<EmployeeOwnProfileDto>.Forbidden("This endpoint is available for admin and staff employees.");

        var person = await db.People
            .Include(p => p.PersonPhones)
            .FirstOrDefaultAsync(p => p.NationalId == nationalId, ct);

        if (person is null)
            return ServiceResult<EmployeeOwnProfileDto>.NotFound("Employee profile not found.");

        if (req.Email is not null)
        {
            var normalizedEmail = DomainHelpers.NormalizeEmail(req.Email);
            if (!string.Equals(person.Email, normalizedEmail, StringComparison.OrdinalIgnoreCase))
            {
                var emailTaken = await db.People.AnyAsync(p => p.NationalId != nationalId && p.Email == normalizedEmail, ct);
                if (emailTaken)
                    return ServiceResult<EmployeeOwnProfileDto>.Conflict("This email address is already in use.");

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
                    return ServiceResult<EmployeeOwnProfileDto>.Conflict("This username is already taken.");
                }

                person.Username = normalizedUsername;
            }
        }

        if (req.Street is not null) person.Street = req.Street.Trim();
        if (req.City is not null) person.City = req.City.Trim();
        if (req.Governorate is not null) person.Governorate = req.Governorate.Trim();

        if (req.PhoneNumbers is not null)
        {
            SyncPersonPhones(person, req.PhoneNumbers);
        }

        await db.SaveChangesAsync(ct);

        return await GetMyProfileAsync(nationalId, ct);
    }

    public async Task<ServiceResult> ChangeMyPasswordAsync(
        string? callerNationalId,
        ChangeMyPasswordRequest req,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidEmployeeAsync(callerNationalId, ct);
        if (guardError is not null)
            return guardError;

        var nationalId = callerNationalId!;
        var isAdminOrStaff = await db.Admins.AnyAsync(a => a.NationalId == nationalId, ct)
            || await db.Staff.AnyAsync(s => s.NationalId == nationalId, ct);

        if (!isAdminOrStaff)
            return ServiceResult.Forbidden("This endpoint is available for admin and staff employees.");

        var auth = await db.PersonAuths.FirstOrDefaultAsync(pa => pa.NationalId == nationalId, ct);
        if (auth is null || auth.PasswordHash is null)
            return ServiceResult.Unauthorized("Account credentials are not active.");

        if (!passwords.Verify(auth.PasswordHash, req.CurrentPassword))
            return ServiceResult.ValidationFailed("Current password is incorrect.");

        auth.PasswordHash = passwords.Hash(req.NewPassword);
        await db.SaveChangesAsync(ct);

        return ServiceResult.Ok("Password updated successfully.");
    }

    internal static void SyncPersonPhones(Person person, IReadOnlyList<string> incomingPhones)
    {
        var desired = incomingPhones
            .Select(p => p.Trim())
            .Where(p => !string.IsNullOrEmpty(p))
            .Distinct(StringComparer.Ordinal)
            .ToHashSet(StringComparer.Ordinal);

        var toRemove = person.PersonPhones
            .Where(existing => !desired.Contains(existing.PhoneNo))
            .ToList();

        foreach (var phone in toRemove)
            person.PersonPhones.Remove(phone);

        var existingSet = person.PersonPhones
            .Select(p => p.PhoneNo)
            .ToHashSet(StringComparer.Ordinal);

        foreach (var phoneNo in desired.Where(p => !existingSet.Contains(p)))
        {
            person.PersonPhones.Add(new PersonPhone
            {
                NationalId = person.NationalId,
                PhoneNo = phoneNo
            });
        }
    }

    private static EmployeeOwnProfileDto MapOwnProfile(Employee employee)
    {
        var person = employee.National;
        var roles = new List<string>();
        if (employee.Admin is not null) roles.Add("Admin");
        if (employee.Doctor is not null) roles.Add("Doctor");
        if (employee.Staff is not null) roles.Add("Staff");

        AssignedDepartmentDto? deptDto = null;
        if (employee.Dept is not null)
        {
            var headPerson = employee.Dept.HeadNational?.National?.National;
            var headName = headPerson is not null
                ? DomainHelpers.BuildFullName(headPerson.FirstName, headPerson.MiddleName, headPerson.LastName)
                : employee.Dept.HeadNationalId;

            deptDto = new AssignedDepartmentDto(
                employee.Dept.DeptId,
                employee.Dept.DeptName,
                employee.Dept.Building,
                employee.Dept.Floor,
                employee.Dept.PhoneNo,
                employee.Dept.HeadNationalId,
                headName,
                employee.Dept.HeadStartDate);
        }

        var shifts = employee.Shifts
            .OrderByDescending(s => s.StartDatetime)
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

        var totalHours = Math.Round(shifts.Sum(s => s.DurationHours), 2);

        return new EmployeeOwnProfileDto(
            person.NationalId,
            person.Username,
            person.Email,
            person.FirstName,
            person.MiddleName,
            person.LastName,
            DomainHelpers.BuildFullName(person.FirstName, person.MiddleName, person.LastName),
            person.Gender,
            person.BirthDate,
            person.Street,
            person.City,
            person.Governorate,
            person.PersonPhones.Select(p => p.PhoneNo).OrderBy(p => p).ToList(),
            employee.HireDate,
            employee.Salary,
            DomainHelpers.CalculateYearsOfService(employee.HireDate),
            roles,
            employee.Admin is not null,
            employee.Admin?.CreatedBy,
            employee.Staff?.JobRole,
            employee.Doctor is null
                ? null
                : new DoctorProfileSummaryDto(
                    employee.Doctor.Specialization,
                    employee.Doctor.LicenseNo,
                    employee.Doctor.ConsultationFee),
            deptDto,
            employee.Doctor?.Department?.DeptId,
            shifts.Count,
            totalHours,
            shifts);
    }
}

using MediTrack.Common.Results;
using MediTrack.Data;
using MediTrack.Data.Entities;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Features.Auth;

/// <summary>
/// Verifies that the authenticated caller holds an active, email-confirmed role record in the database.
/// </summary>
public class AccountGuardService(AppDbContext db)
{
    public async Task<ServiceResult?> EnsureValidAdminAsync(string? callerNationalId, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(callerNationalId))
            return ServiceResult.Unauthorized();

        var isValid = await db.Admins.AnyAsync(a =>
            a.NationalId == callerNationalId &&
            db.Employees.Any(e => e.NationalId == a.NationalId) &&
            db.PersonAuths.Any(pa => pa.NationalId == a.NationalId && pa.EmailConfirmed && pa.PasswordHash != null), ct);

        return isValid
            ? null
            : ServiceResult.Forbidden("Only an active, confirmed admin employee can perform this action.");
    }

    public async Task<ServiceResult?> EnsureValidStaffAsync(string? callerNationalId, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(callerNationalId))
            return ServiceResult.Unauthorized();

        var isValid = await db.Staff.AnyAsync(s =>
            s.NationalId == callerNationalId &&
            db.Employees.Any(e => e.NationalId == s.NationalId) &&
            db.PersonAuths.Any(pa => pa.NationalId == s.NationalId && pa.EmailConfirmed && pa.PasswordHash != null), ct);

        return isValid
            ? null
            : ServiceResult.Forbidden("Only an active, confirmed staff employee can perform this action.");
    }

    public async Task<ServiceResult?> EnsureValidEmployeeAsync(string? callerNationalId, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(callerNationalId))
            return ServiceResult.Unauthorized();

        var isValid = await db.Employees.AnyAsync(e =>
            e.NationalId == callerNationalId &&
            db.PersonAuths.Any(pa => pa.NationalId == e.NationalId && pa.EmailConfirmed && pa.PasswordHash != null), ct);

        return isValid
            ? null
            : ServiceResult.Forbidden("Only an active, confirmed employee can perform this action.");
    }

    public async Task<ServiceResult<Department>> EnsureDepartmentHeadAsync(string? callerNationalId, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(callerNationalId))
            return ServiceResult<Department>.Unauthorized();

        var isActiveDoctor = await db.Doctors.AnyAsync(d =>
            d.NationalId == callerNationalId &&
            db.Employees.Any(e => e.NationalId == d.NationalId) &&
            db.PersonAuths.Any(pa => pa.NationalId == d.NationalId && pa.EmailConfirmed && pa.PasswordHash != null), ct);

        if (!isActiveDoctor)
            return ServiceResult<Department>.Forbidden("Only an active, confirmed doctor can perform this action.");

        var department = await db.Departments
            .AsNoTracking()
            .FirstOrDefaultAsync(d => d.HeadNationalId == callerNationalId, ct);

        if (department is null)
            return ServiceResult<Department>.Forbidden("Only a doctor appointed as head of a department can perform this action.");

        return ServiceResult<Department>.Ok(department);
    }
}

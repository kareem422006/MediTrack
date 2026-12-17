using MediTrack.Common.Helpers;
using MediTrack.Common.Results;
using MediTrack.Data;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Features.Public;

/// <summary>
/// Read-only anonymous catalog service for public doctor, department, and specialty browsing.
/// </summary>
public class PublicCatalogService(AppDbContext db)
{
    /// <summary>
    /// Searches active (non-deactivated) doctors with optional specialty, department, fee, and text filters.
    /// </summary>
    public async Task<ServiceResult<IReadOnlyList<PublicDoctorDto>>> GetDoctorsAsync(
        string? specialization,
        int? deptId,
        string? departmentName,
        int? minFee,
        int? maxFee,
        string? search,
        CancellationToken ct)
    {
        if (minFee.HasValue && maxFee.HasValue && minFee.Value > maxFee.Value)
            return ServiceResult<IReadOnlyList<PublicDoctorDto>>.ValidationFailed("minFee cannot exceed maxFee.");

        var query = db.Doctors
            .AsNoTracking()
            .Where(d => d.National.National.PersonAuth == null
                || d.National.National.PersonAuth.PasswordHash != null
                || d.National.National.PersonAuth.EmailConfirmed);

        if (!string.IsNullOrWhiteSpace(specialization))
        {
            var spec = specialization.Trim();
            query = query.Where(d => d.Specialization.Contains(spec));
        }

        if (deptId.HasValue)
            query = query.Where(d => d.National.DeptId == deptId.Value);

        if (!string.IsNullOrWhiteSpace(departmentName))
        {
            var dName = departmentName.Trim();
            query = query.Where(d => d.National.Dept != null && d.National.Dept.DeptName.Contains(dName));
        }

        if (minFee.HasValue)
            query = query.Where(d => d.ConsultationFee >= minFee.Value);

        if (maxFee.HasValue)
            query = query.Where(d => d.ConsultationFee <= maxFee.Value);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(d =>
                d.Specialization.Contains(term)
                || d.National.National.FirstName.Contains(term)
                || (d.National.National.MiddleName != null && d.National.National.MiddleName.Contains(term))
                || d.National.National.LastName.Contains(term)
                || (d.National.Dept != null && d.National.Dept.DeptName.Contains(term)));
        }

        var raw = await query
            .OrderBy(d => d.ConsultationFee)
            .ThenBy(d => d.National.National.FirstName)
            .Select(d => new
            {
                d.NationalId,
                d.National.National.FirstName,
                d.National.National.MiddleName,
                d.National.National.LastName,
                d.Specialization,
                d.ConsultationFee,
                d.National.DeptId,
                DeptName = d.National.Dept != null ? d.National.Dept.DeptName : null,
                Building = d.National.Dept != null ? (int?)d.National.Dept.Building : null,
                Floor = d.National.Dept != null ? (int?)d.National.Dept.Floor : null,
                DeptPhone = d.National.Dept != null ? d.National.Dept.PhoneNo : null,
                HasCustomPicture = d.National.National.ProfilePic != null
            })
            .ToListAsync(ct);

        var items = raw.Select(d => new PublicDoctorDto(
            d.NationalId,
            DomainHelpers.BuildFullName(d.FirstName, d.MiddleName, d.LastName),
            d.Specialization,
            d.ConsultationFee,
            d.DeptId,
            d.DeptName,
            d.Building,
            d.Floor,
            d.DeptPhone,
            d.HasCustomPicture)).ToList();

        return ServiceResult<IReadOnlyList<PublicDoctorDto>>.Ok(items);
    }

    /// <summary>
    /// Lists hospital departments for public browsing with optional name/phone search.
    /// </summary>
    public async Task<ServiceResult<IReadOnlyList<PublicDepartmentDto>>> GetDepartmentsAsync(
        string? search,
        CancellationToken ct)
    {
        var query = db.Departments.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(d => d.DeptName.Contains(term) || d.PhoneNo.Contains(term));
        }

        var raw = await query
            .OrderBy(d => d.DeptName)
            .Select(d => new
            {
                d.DeptId,
                d.DeptName,
                d.Building,
                d.Floor,
                d.PhoneNo,
                HeadFirst = d.HeadNational.National.National.FirstName,
                HeadMiddle = d.HeadNational.National.National.MiddleName,
                HeadLast = d.HeadNational.National.National.LastName,
                DoctorsCount = d.Employees.Count(e => e.Doctor != null),
                OperatingRoomsCount = d.OperatingRooms.Count
            })
            .ToListAsync(ct);

        var items = raw.Select(d => new PublicDepartmentDto(
            d.DeptId,
            d.DeptName,
            d.Building,
            d.Floor,
            d.PhoneNo,
            DomainHelpers.BuildFullName(d.HeadFirst, d.HeadMiddle, d.HeadLast),
            d.DoctorsCount,
            d.OperatingRoomsCount)).ToList();

        return ServiceResult<IReadOnlyList<PublicDepartmentDto>>.Ok(items);
    }

    /// <summary>
    /// Returns distinct medical specialties and active doctor counts for public showcase cards.
    /// </summary>
    public async Task<ServiceResult<IReadOnlyList<PublicSpecialtyDto>>> GetSpecialtiesAsync(CancellationToken ct)
    {
        var rows = await db.Doctors
            .AsNoTracking()
            .Where(d => d.National.National.PersonAuth == null
                || d.National.National.PersonAuth.PasswordHash != null
                || d.National.National.PersonAuth.EmailConfirmed)
            .GroupBy(d => d.Specialization)
            .Select(g => new { Specialization = g.Key, DoctorsCount = g.Count() })
            .OrderByDescending(x => x.DoctorsCount)
            .ThenBy(x => x.Specialization)
            .ToListAsync(ct);

        return ServiceResult<IReadOnlyList<PublicSpecialtyDto>>.Ok(
            rows.Select(r => new PublicSpecialtyDto(r.Specialization, r.DoctorsCount)).ToList());
    }
}

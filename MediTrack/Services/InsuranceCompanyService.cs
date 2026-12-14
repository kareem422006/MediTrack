using MediTrack.Common;
using MediTrack.Data;
using MediTrack.Data.Entities;
using MediTrack.Dtos;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Services;

public class InsuranceCompanyService(
    AppDbContext db,
    AccountGuardService guard)
{
    public async Task<ServiceResult<PagedResponse<InsuranceCompanyDto>>> GetAllAsync(
        string? callerNationalId,
        InsuranceCompanyQuery query,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidEmployeeAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<PagedResponse<InsuranceCompanyDto>>.FromError(guardError);

        var (page, pageSize) = DomainHelpers.NormalizePaging(query.Page, query.PageSize);

        var q = db.InsuranceCompanies
            .AsNoTracking()
            .Include(c => c.Patients)
            .Include(c => c.Invoices)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.PolicyType))
        {
            var policyType = query.PolicyType.Trim();
            q = q.Where(c => c.PolicyType == policyType);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            q = q.Where(c =>
                c.CompanyId.Contains(term) ||
                c.CompanyName.Contains(term) ||
                c.Email.Contains(term) ||
                c.PhoneNo.Contains(term) ||
                c.PolicyType.Contains(term));
        }

        var totalCount = await q.CountAsync(ct);

        var rows = await q
            .OrderBy(c => c.CompanyName)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        return ServiceResult<PagedResponse<InsuranceCompanyDto>>.Ok(
            new PagedResponse<InsuranceCompanyDto>(rows.Select(MapDto).ToList(), totalCount, page, pageSize));
    }

    public async Task<ServiceResult<InsuranceCompanyDto>> GetByIdAsync(
        string? callerNationalId,
        string companyId,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidEmployeeAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<InsuranceCompanyDto>.FromError(guardError);

        var id = companyId.Trim();
        var company = await db.InsuranceCompanies
            .AsNoTracking()
            .Include(c => c.Patients)
            .Include(c => c.Invoices)
            .FirstOrDefaultAsync(c => c.CompanyId == id, ct);

        return company is null
            ? ServiceResult<InsuranceCompanyDto>.NotFound($"Insurance company '{id}' not found.")
            : ServiceResult<InsuranceCompanyDto>.Ok(MapDto(company));
    }

    public async Task<ServiceResult<InsuranceCompanyDto>> CreateAsync(
        string? callerNationalId,
        CreateInsuranceCompanyRequest req,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<InsuranceCompanyDto>.FromError(guardError);

        var companyName = req.CompanyName.Trim();
        var address = req.Address.Trim();
        var email = DomainHelpers.NormalizeEmail(req.Email);
        var phoneNo = req.PhoneNo.Trim();
        var policyType = req.PolicyType.Trim();

        if (string.IsNullOrEmpty(companyName) || string.IsNullOrEmpty(address) ||
            string.IsNullOrEmpty(phoneNo) || string.IsNullOrEmpty(policyType))
        {
            return ServiceResult<InsuranceCompanyDto>.ValidationFailed("Company name, address, phone number, and policy type are required.");
        }

        var companyId = string.IsNullOrWhiteSpace(req.CompanyId)
            ? $"INS-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}"
            : req.CompanyId.Trim();

        if (await db.InsuranceCompanies.AnyAsync(c => c.CompanyId == companyId, ct))
            return ServiceResult<InsuranceCompanyDto>.Conflict($"Insurance company ID '{companyId}' already exists.");

        var conflictError = await CheckUniquenessAsync(null, companyName, address, email, phoneNo, ct);
        if (conflictError is not null)
            return ServiceResult<InsuranceCompanyDto>.FromError(conflictError);

        var entity = new InsuranceCompany
        {
            CompanyId = companyId,
            CompanyName = companyName,
            Address = address,
            Email = email,
            PhoneNo = phoneNo,
            PolicyType = policyType,
            DiscountPercentage = req.DiscountPercentage,
            CoverageLimit = req.CoverageLimit
        };

        db.InsuranceCompanies.Add(entity);
        await db.SaveChangesAsync(ct);

        return ServiceResult<InsuranceCompanyDto>.Ok(MapDto(entity), "Insurance company registered successfully.");
    }

    public async Task<ServiceResult<InsuranceCompanyDto>> UpdateAsync(
        string? callerNationalId,
        string companyId,
        UpdateInsuranceCompanyRequest req,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<InsuranceCompanyDto>.FromError(guardError);

        var id = companyId.Trim();
        var entity = await db.InsuranceCompanies
            .Include(c => c.Patients)
            .Include(c => c.Invoices)
            .FirstOrDefaultAsync(c => c.CompanyId == id, ct);

        if (entity is null)
            return ServiceResult<InsuranceCompanyDto>.NotFound($"Insurance company '{id}' not found.");

        var companyName = req.CompanyName.Trim();
        var address = req.Address.Trim();
        var email = DomainHelpers.NormalizeEmail(req.Email);
        var phoneNo = req.PhoneNo.Trim();
        var policyType = req.PolicyType.Trim();

        if (string.IsNullOrEmpty(companyName) || string.IsNullOrEmpty(address) ||
            string.IsNullOrEmpty(phoneNo) || string.IsNullOrEmpty(policyType))
        {
            return ServiceResult<InsuranceCompanyDto>.ValidationFailed("Company name, address, phone number, and policy type are required.");
        }

        var conflictError = await CheckUniquenessAsync(id, companyName, address, email, phoneNo, ct);
        if (conflictError is not null)
            return ServiceResult<InsuranceCompanyDto>.FromError(conflictError);

        entity.CompanyName = companyName;
        entity.Address = address;
        entity.Email = email;
        entity.PhoneNo = phoneNo;
        entity.PolicyType = policyType;
        entity.DiscountPercentage = req.DiscountPercentage;
        entity.CoverageLimit = req.CoverageLimit;

        await db.SaveChangesAsync(ct);

        return ServiceResult<InsuranceCompanyDto>.Ok(MapDto(entity), "Insurance company updated successfully.");
    }

    public async Task<ServiceResult> DeleteAsync(
        string? callerNationalId,
        string companyId,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return guardError;

        var id = companyId.Trim();
        var entity = await db.InsuranceCompanies.FirstOrDefaultAsync(c => c.CompanyId == id, ct);
        if (entity is null)
            return ServiceResult.NotFound($"Insurance company '{id}' not found.");

        if (await db.Patients.AnyAsync(p => p.CompanyId == id, ct))
            return ServiceResult.Conflict("Cannot delete an insurance company that has enrolled patients.");

        if (await db.Invoices.AnyAsync(i => i.CompanyId == id, ct))
            return ServiceResult.Conflict("Cannot delete an insurance company that is referenced by existing invoices.");

        db.InsuranceCompanies.Remove(entity);
        await db.SaveChangesAsync(ct);

        return ServiceResult.Ok("Insurance company deleted successfully.");
    }

    private async Task<ServiceResult?> CheckUniquenessAsync(
        string? excludeCompanyId,
        string companyName,
        string address,
        string email,
        string phoneNo,
        CancellationToken ct)
    {
        if (await db.InsuranceCompanies.AnyAsync(c => c.CompanyId != excludeCompanyId && c.CompanyName == companyName, ct))
            return ServiceResult.Conflict("An insurance company with this name already exists.");

        if (await db.InsuranceCompanies.AnyAsync(c => c.CompanyId != excludeCompanyId && c.Email == email, ct))
            return ServiceResult.Conflict("An insurance company with this email already exists.");

        if (await db.InsuranceCompanies.AnyAsync(c => c.CompanyId != excludeCompanyId && c.PhoneNo == phoneNo, ct))
            return ServiceResult.Conflict("An insurance company with this phone number already exists.");

        if (await db.InsuranceCompanies.AnyAsync(c => c.CompanyId != excludeCompanyId && c.Address == address, ct))
            return ServiceResult.Conflict("An insurance company with this address already exists.");

        return null;
    }

    private static InsuranceCompanyDto MapDto(InsuranceCompany c) => new(
        c.CompanyId,
        c.CompanyName,
        c.Address,
        c.Email,
        c.PhoneNo,
        c.PolicyType,
        c.DiscountPercentage,
        c.CoverageLimit,
        c.Patients.Count,
        c.Invoices.Count);
}

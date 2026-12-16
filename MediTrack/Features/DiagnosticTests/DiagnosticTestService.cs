using MediTrack.Common.Dtos;
using MediTrack.Common.Helpers;
using MediTrack.Common.Results;
using MediTrack.Data;
using MediTrack.Data.Entities;
using MediTrack.Features.Auth;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Features.DiagnosticTests;

/// <summary>
/// Manages the master catalog of diagnostic tests.
/// </summary>
public class DiagnosticTestService(
    AppDbContext db,
    AccountGuardService guard)
{
    public async Task<ServiceResult<PagedResponse<DiagnosticTestDto>>> GetAllAsync(
        string? callerNationalId,
        DiagnosticTestQuery query,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidEmployeeAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<PagedResponse<DiagnosticTestDto>>.FromError(guardError);

        if (query.MinPrice.HasValue && query.MaxPrice.HasValue && query.MinPrice > query.MaxPrice)
            return ServiceResult<PagedResponse<DiagnosticTestDto>>.ValidationFailed("minPrice cannot exceed maxPrice.");

        var (page, pageSize) = DomainHelpers.NormalizePaging(query.Page, query.PageSize);

        var q = db.DiagnosticTests
            .AsNoTracking()
            .Include(t => t.TestOrders)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.Category))
        {
            var category = query.Category.Trim();
            q = q.Where(t => t.Category == category);
        }

        if (!string.IsNullOrWhiteSpace(query.SampleType))
        {
            var sampleType = query.SampleType.Trim();
            q = q.Where(t => t.SampleType == sampleType);
        }

        if (query.MinPrice.HasValue)
            q = q.Where(t => t.Price >= query.MinPrice.Value);

        if (query.MaxPrice.HasValue)
            q = q.Where(t => t.Price <= query.MaxPrice.Value);

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            q = q.Where(t =>
                t.TestId.Contains(term) ||
                t.TestName.Contains(term) ||
                t.Category.Contains(term) ||
                t.SampleType.Contains(term));
        }

        var totalCount = await q.CountAsync(ct);

        var rows = await q
            .OrderBy(t => t.Category)
            .ThenBy(t => t.TestName)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        return ServiceResult<PagedResponse<DiagnosticTestDto>>.Ok(
            new PagedResponse<DiagnosticTestDto>(rows.Select(MapDto).ToList(), totalCount, page, pageSize));
    }

    public async Task<ServiceResult<DiagnosticTestDto>> GetByIdAsync(
        string? callerNationalId,
        string testId,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidEmployeeAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<DiagnosticTestDto>.FromError(guardError);

        var id = testId.Trim();
        var test = await db.DiagnosticTests
            .AsNoTracking()
            .Include(t => t.TestOrders)
            .FirstOrDefaultAsync(t => t.TestId == id, ct);

        return test is null
            ? ServiceResult<DiagnosticTestDto>.NotFound($"Diagnostic test '{id}' not found.")
            : ServiceResult<DiagnosticTestDto>.Ok(MapDto(test));
    }

    public async Task<ServiceResult<DiagnosticTestDto>> CreateAsync(
        string? callerNationalId,
        CreateDiagnosticTestRequest req,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<DiagnosticTestDto>.FromError(guardError);

        var testName = req.TestName.Trim();
        var category = req.Category.Trim();
        var sampleType = req.SampleType.Trim();
        var normalRange = req.NormalRange.Trim();

        if (string.IsNullOrEmpty(testName) || string.IsNullOrEmpty(category) ||
            string.IsNullOrEmpty(sampleType) || string.IsNullOrEmpty(normalRange))
        {
            return ServiceResult<DiagnosticTestDto>.ValidationFailed("Test name, category, sample type, and normal range are required.");
        }

        var testId = string.IsNullOrWhiteSpace(req.TestId)
            ? $"TST-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}"
            : req.TestId.Trim();

        if (await db.DiagnosticTests.AnyAsync(t => t.TestId == testId, ct))
            return ServiceResult<DiagnosticTestDto>.Conflict($"Diagnostic test ID '{testId}' already exists.");

        if (await db.DiagnosticTests.AnyAsync(t => t.TestName == testName, ct))
            return ServiceResult<DiagnosticTestDto>.Conflict($"A diagnostic test named '{testName}' already exists.");

        var entity = new DiagnosticTest
        {
            TestId = testId,
            TestName = testName,
            Category = category,
            SampleType = sampleType,
            Price = req.Price,
            NormalRange = normalRange
        };

        db.DiagnosticTests.Add(entity);
        await db.SaveChangesAsync(ct);

        return ServiceResult<DiagnosticTestDto>.Ok(MapDto(entity), "Diagnostic test added to catalog.");
    }

    public async Task<ServiceResult<DiagnosticTestDto>> UpdateAsync(
        string? callerNationalId,
        string testId,
        UpdateDiagnosticTestRequest req,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<DiagnosticTestDto>.FromError(guardError);

        var id = testId.Trim();
        var entity = await db.DiagnosticTests
            .Include(t => t.TestOrders)
            .FirstOrDefaultAsync(t => t.TestId == id, ct);

        if (entity is null)
            return ServiceResult<DiagnosticTestDto>.NotFound($"Diagnostic test '{id}' not found.");

        var testName = req.TestName.Trim();
        var category = req.Category.Trim();
        var sampleType = req.SampleType.Trim();
        var normalRange = req.NormalRange.Trim();

        if (string.IsNullOrEmpty(testName) || string.IsNullOrEmpty(category) ||
            string.IsNullOrEmpty(sampleType) || string.IsNullOrEmpty(normalRange))
        {
            return ServiceResult<DiagnosticTestDto>.ValidationFailed("Test name, category, sample type, and normal range are required.");
        }

        if (!string.Equals(entity.TestName, testName, StringComparison.OrdinalIgnoreCase) &&
            await db.DiagnosticTests.AnyAsync(t => t.TestId != id && t.TestName == testName, ct))
        {
            return ServiceResult<DiagnosticTestDto>.Conflict($"Another diagnostic test named '{testName}' already exists.");
        }

        entity.TestName = testName;
        entity.Category = category;
        entity.SampleType = sampleType;
        entity.Price = req.Price;
        entity.NormalRange = normalRange;

        await db.SaveChangesAsync(ct);

        return ServiceResult<DiagnosticTestDto>.Ok(MapDto(entity), "Diagnostic test updated successfully.");
    }

    public async Task<ServiceResult> DeleteAsync(
        string? callerNationalId,
        string testId,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return guardError;

        var id = testId.Trim();
        var entity = await db.DiagnosticTests.FirstOrDefaultAsync(t => t.TestId == id, ct);
        if (entity is null)
            return ServiceResult.NotFound($"Diagnostic test '{id}' not found.");

        if (await db.TestOrders.AnyAsync(o => o.TestId == id, ct))
            return ServiceResult.Conflict("Cannot delete a diagnostic test that is referenced by existing test orders.");

        db.DiagnosticTests.Remove(entity);
        await db.SaveChangesAsync(ct);

        return ServiceResult.Ok("Diagnostic test removed from catalog.");
    }

    private static DiagnosticTestDto MapDto(DiagnosticTest test) => new(
        test.TestId,
        test.TestName,
        test.Category,
        test.SampleType,
        test.Price,
        test.NormalRange,
        test.TestOrders.Count);
}

using System.ComponentModel.DataAnnotations;

namespace MediTrack.Features.DiagnosticTests;

public record CreateDiagnosticTestRequest
{
    [StringLength(50)]
    public string? TestId { get; init; }

    [Required, StringLength(50)]
    public string TestName { get; init; } = string.Empty;

    [Required, StringLength(50)]
    public string Category { get; init; } = string.Empty;

    [Required, StringLength(50)]
    public string SampleType { get; init; } = string.Empty;

    [Range(typeof(decimal), "0", "99999999.99")]
    public decimal Price { get; init; }

    [Required, StringLength(50)]
    public string NormalRange { get; init; } = string.Empty;
}

public record UpdateDiagnosticTestRequest
{
    [Required, StringLength(50)]
    public string TestName { get; init; } = string.Empty;

    [Required, StringLength(50)]
    public string Category { get; init; } = string.Empty;

    [Required, StringLength(50)]
    public string SampleType { get; init; } = string.Empty;

    [Range(typeof(decimal), "0", "99999999.99")]
    public decimal Price { get; init; }

    [Required, StringLength(50)]
    public string NormalRange { get; init; } = string.Empty;
}

public record DiagnosticTestQuery(
    string? Search = null,
    string? Category = null,
    string? SampleType = null,
    decimal? MinPrice = null,
    decimal? MaxPrice = null,
    int Page = 1,
    int PageSize = 20);

public record DiagnosticTestDto(
    string TestId,
    string TestName,
    string Category,
    string SampleType,
    decimal Price,
    string NormalRange,
    int TotalOrdersCount);

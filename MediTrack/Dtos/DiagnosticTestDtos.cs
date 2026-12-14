using System.ComponentModel.DataAnnotations;

namespace MediTrack.Dtos;

public record CreateDiagnosticTestRequest
{
    [StringLength(50)]
    public string? TestId { get; init; }

    [Required, StringLength(50)]
    public string TestName { get; init; } = "";

    [Required, StringLength(50)]
    public string Category { get; init; } = "";

    [Required, StringLength(50)]
    public string SampleType { get; init; } = "";

    [Range(0, double.MaxValue)]
    public double Price { get; init; }

    [Required, StringLength(50)]
    public string NormalRange { get; init; } = "";
}

public record UpdateDiagnosticTestRequest
{
    [Required, StringLength(50)]
    public string TestName { get; init; } = "";

    [Required, StringLength(50)]
    public string Category { get; init; } = "";

    [Required, StringLength(50)]
    public string SampleType { get; init; } = "";

    [Range(0, double.MaxValue)]
    public double Price { get; init; }

    [Required, StringLength(50)]
    public string NormalRange { get; init; } = "";
}

public record DiagnosticTestQuery(
    string? Search = null,
    string? Category = null,
    string? SampleType = null,
    double? MinPrice = null,
    double? MaxPrice = null,
    int Page = 1,
    int PageSize = 20);

public record DiagnosticTestDto(
    string TestId,
    string TestName,
    string Category,
    string SampleType,
    double Price,
    string NormalRange,
    int TotalOrdersCount);

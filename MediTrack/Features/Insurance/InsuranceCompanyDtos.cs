using System.ComponentModel.DataAnnotations;

namespace MediTrack.Features.Insurance;

public record CreateInsuranceCompanyRequest
{
    [StringLength(50)]
    public string? CompanyId { get; init; }

    [Required, StringLength(100)]
    public string CompanyName { get; init; } = string.Empty;

    [Required, StringLength(500)]
    public string Address { get; init; } = string.Empty;

    [Required, EmailAddress, StringLength(100)]
    public string Email { get; init; } = string.Empty;

    [Required, StringLength(20)]
    public string PhoneNo { get; init; } = string.Empty;

    [Required, StringLength(20)]
    public string PolicyType { get; init; } = string.Empty;

    [Range(typeof(decimal), "0", "100")]
    public decimal DiscountPercentage { get; init; }

    [Range(typeof(decimal), "0", "9999999999.99")]
    public decimal CoverageLimit { get; init; }
}

public record UpdateInsuranceCompanyRequest
{
    [Required, StringLength(100)]
    public string CompanyName { get; init; } = string.Empty;

    [Required, StringLength(500)]
    public string Address { get; init; } = string.Empty;

    [Required, EmailAddress, StringLength(100)]
    public string Email { get; init; } = string.Empty;

    [Required, StringLength(20)]
    public string PhoneNo { get; init; } = string.Empty;

    [Required, StringLength(20)]
    public string PolicyType { get; init; } = string.Empty;

    [Range(typeof(decimal), "0", "100")]
    public decimal DiscountPercentage { get; init; }

    [Range(typeof(decimal), "0", "9999999999.99")]
    public decimal CoverageLimit { get; init; }
}

public record InsuranceCompanyQuery(
    string? Search = null,
    string? PolicyType = null,
    int Page = 1,
    int PageSize = 20);

public record InsuranceCompanyDto(
    string CompanyId,
    string CompanyName,
    string Address,
    string Email,
    string PhoneNo,
    string PolicyType,
    decimal DiscountPercentage,
    decimal CoverageLimit,
    int EnrolledPatientsCount,
    int InvoicesCount);

using System.ComponentModel.DataAnnotations;

namespace MediTrack.Dtos;

public record CreateInsuranceCompanyRequest
{
    [StringLength(50)]
    public string? CompanyId { get; init; }

    [Required, StringLength(100)]
    public string CompanyName { get; init; } = "";

    [Required, StringLength(500)]
    public string Address { get; init; } = "";

    [Required, EmailAddress, StringLength(100)]
    public string Email { get; init; } = "";

    [Required, StringLength(20)]
    public string PhoneNo { get; init; } = "";

    [Required, StringLength(20)]
    public string PolicyType { get; init; } = "";

    [Range(0, 100)]
    public double DiscountPercentage { get; init; }

    [Range(0, double.MaxValue)]
    public double CoverageLimit { get; init; }
}

public record UpdateInsuranceCompanyRequest
{
    [Required, StringLength(100)]
    public string CompanyName { get; init; } = "";

    [Required, StringLength(500)]
    public string Address { get; init; } = "";

    [Required, EmailAddress, StringLength(100)]
    public string Email { get; init; } = "";

    [Required, StringLength(20)]
    public string PhoneNo { get; init; } = "";

    [Required, StringLength(20)]
    public string PolicyType { get; init; } = "";

    [Range(0, 100)]
    public double DiscountPercentage { get; init; }

    [Range(0, double.MaxValue)]
    public double CoverageLimit { get; init; }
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
    double DiscountPercentage,
    double CoverageLimit,
    int EnrolledPatientsCount,
    int InvoicesCount);

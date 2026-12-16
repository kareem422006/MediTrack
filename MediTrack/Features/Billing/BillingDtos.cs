using System.ComponentModel.DataAnnotations;

namespace MediTrack.Features.Billing;

public record InvoiceLineItemRequest
{
    [Required, StringLength(200)]
    public string Description { get; init; } = string.Empty;

    [Range(1, int.MaxValue)]
    public int Quantity { get; init; } = 1;

    [Range(0, double.MaxValue)]
    public decimal UnitPrice { get; init; }
}

public record CreateInvoiceRequest : IValidatableObject
{
    [Required, StringLength(20)]
    public string PatientNationalId { get; init; } = string.Empty;

    public IReadOnlyList<InvoiceLineItemRequest>? LineItems { get; init; }

    public bool IncludeCompletedAppointments { get; init; }

    public bool IncludeCompletedDiagnosticTests { get; init; }

    public bool IncludeAdmissions { get; init; }

    public bool IncludeCompletedSurgeries { get; init; }

    [Range(0, double.MaxValue)]
    public decimal AdmissionDailyRate { get; init; } = 500m;

    [Range(0, double.MaxValue)]
    public decimal SurgeryBaseFee { get; init; } = 2500m;

    public bool ApplyActiveInsurance { get; init; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        var hasManual = LineItems is { Count: > 0 };
        var hasAuto = IncludeCompletedAppointments || IncludeCompletedDiagnosticTests || IncludeAdmissions || IncludeCompletedSurgeries;
        if (!hasManual && !hasAuto)
        {
            yield return new ValidationResult(
                "Provide at least one manual line item or enable at least one completed clinical item source.",
                [nameof(LineItems)]);
        }
    }
}

public record GenerateInsuredInvoiceRequest
{
    [Required, StringLength(20)]
    public string PatientNationalId { get; init; } = string.Empty;

    public DateTime? FromDate { get; init; }

    public DateTime? ToDate { get; init; }

    [Range(0, double.MaxValue)]
    public decimal AdmissionDailyRate { get; init; } = 500m;

    [Range(0, double.MaxValue)]
    public decimal SurgeryBaseFee { get; init; } = 2500m;
}

public record AdjustInvoiceRequest
{
    [Required, MinLength(1)]
    public IReadOnlyList<InvoiceLineItemRequest> LineItems { get; init; } = [];

    public bool? ApplyActivePatientInsurance { get; init; }
}

public record UpdateInvoiceStatusRequest
{
    [Required, StringLength(50)]
    public string InvoiceStatus { get; init; } = string.Empty;
}

public record RecordPaymentRequest
{
    [Required, StringLength(50)]
    public string PaymentMethod { get; init; } = string.Empty;

    public DateTime? PaymentDate { get; init; }
}

public record InvoiceLineItemDto(
    int LineNo,
    string Description,
    int Quantity,
    decimal UnitPrice,
    decimal LineTotal);

public record InvoiceDto(
    string InvoiceId,
    string InvoiceStatus,
    DateTime IssueDate,
    string PatientNationalId,
    string PatientName,
    string CreatedByStaffId,
    string? CompanyId,
    string? CompanyName,
    decimal? DiscountPercentage,
    decimal? CoverageLimit,
    decimal Subtotal,
    decimal DiscountAmount,
    decimal TotalAmount,
    string? PaymentMethod,
    DateTime? PaymentDate,
    IReadOnlyList<InvoiceLineItemDto> LineItems);

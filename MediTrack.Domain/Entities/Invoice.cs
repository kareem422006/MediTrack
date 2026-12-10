using System;
using System.Collections.Generic;

namespace MediTrack.Domain.Entities;

public partial class Invoice
{
    public string InvoiceId { get; set; } = null!;

    public string InvoiceStatus { get; set; } = null!;

    public string PaymentMethod { get; set; } = null!;

    public DateTime PaymentDate { get; set; }

    public DateTime IssueDate { get; set; }

    public string PatientNationalId { get; set; } = null!;

    public string CreatedBy { get; set; } = null!;

    public string? CompanyId { get; set; }

    public virtual InsuranceCompany? Company { get; set; }

    public virtual Staff CreatedByNavigation { get; set; } = null!;

    public virtual ICollection<InvoiceLineItem> InvoiceLineItems { get; set; } = new List<InvoiceLineItem>();

    public virtual Patient PatientNational { get; set; } = null!;
}

using System;
using System.Collections.Generic;

namespace MediTrack.Domain.Entities;

public partial class InsuranceCompany
{
    public string Address { get; set; } = null!;

    public string Email { get; set; } = null!;

    public string PhoneNo { get; set; } = null!;

    public string CompanyId { get; set; } = null!;

    public string CompanyName { get; set; } = null!;

    public double DiscountPercentage { get; set; }

    public double CoverageLimit { get; set; }

    public string PolicyType { get; set; } = null!;

    public virtual ICollection<Invoice> Invoices { get; set; } = new List<Invoice>();

    public virtual ICollection<Patient> Patients { get; set; } = new List<Patient>();
}

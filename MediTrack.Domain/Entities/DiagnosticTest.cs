using System;
using System.Collections.Generic;

namespace MediTrack.Domain.Entities;

public partial class DiagnosticTest
{
    public string NormalRange { get; set; } = null!;

    public double Price { get; set; }

    public string SampleType { get; set; } = null!;

    public string Category { get; set; } = null!;

    public string TestName { get; set; } = null!;

    public string TestId { get; set; } = null!;

    public virtual ICollection<TestOrder> TestOrders { get; set; } = new List<TestOrder>();
}

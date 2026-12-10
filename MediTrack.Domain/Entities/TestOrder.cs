using System;
using System.Collections.Generic;

namespace MediTrack.Domain.Entities;

public partial class TestOrder
{
    public string OrderStatus { get; set; } = null!;

    public DateTime OrderDate { get; set; }

    public DateTime? ResultUploadDate { get; set; }

    public string? ResultNotes { get; set; }

    public string? ResultValue { get; set; }

    public string OrderNo { get; set; } = null!;

    public string RecordId { get; set; } = null!;

    public string TestId { get; set; } = null!;

    public string? PerformedBy { get; set; }

    public virtual Staff? PerformedByNavigation { get; set; }

    public virtual MedicalRecord Record { get; set; } = null!;

    public virtual DiagnosticTest Test { get; set; } = null!;
}

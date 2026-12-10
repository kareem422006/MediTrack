using System;
using System.Collections.Generic;

namespace MediTrack.Domain.Entities;

public partial class Prescription
{
    public string RxStatus { get; set; } = null!;

    public int Quantity { get; set; }

    public string Duration { get; set; } = null!;

    public string Frequency { get; set; } = null!;

    public double Dosage { get; set; }

    public string MedicationName { get; set; } = null!;

    public string PrescriptionNo { get; set; } = null!;

    public string RecordId { get; set; } = null!;

    public string? DispensedBy { get; set; }

    public DateOnly? DispensedDate { get; set; }

    public virtual Staff? DispensedByNavigation { get; set; }

    public virtual MedicalRecord Record { get; set; } = null!;
}

using System;
using System.Collections.Generic;

namespace MediTrack.Domain.Entities;

public partial class MedicalRecord
{
    public DateTime? LastUpdated { get; set; }

    public string? Notes { get; set; }

    public string Diagnosis { get; set; } = null!;

    public DateTime RecordDate { get; set; }

    public string RecordId { get; set; } = null!;

    public string PatientNationalId { get; set; } = null!;

    public string DoctorNationalId { get; set; } = null!;

    public virtual Doctor DoctorNational { get; set; } = null!;

    public virtual ICollection<MedicalRecordSymptom> MedicalRecordSymptoms { get; set; } = new List<MedicalRecordSymptom>();

    public virtual Patient PatientNational { get; set; } = null!;

    public virtual ICollection<Prescription> Prescriptions { get; set; } = new List<Prescription>();

    public virtual ICollection<TestOrder> TestOrders { get; set; } = new List<TestOrder>();
}

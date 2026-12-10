using System;
using System.Collections.Generic;

namespace MediTrack.Domain.Entities;

public partial class Doctor
{
    public string NationalId { get; set; } = null!;

    public string Specialization { get; set; } = null!;

    public long LicenseNo { get; set; }

    public int ConsultationFee { get; set; }

    public virtual ICollection<Admission> Admissions { get; set; } = new List<Admission>();

    public virtual ICollection<Appointment> Appointments { get; set; } = new List<Appointment>();

    public virtual ICollection<ClinicalAlert> ClinicalAlerts { get; set; } = new List<ClinicalAlert>();

    public virtual Department? Department { get; set; }

    public virtual ICollection<MedicalRecord> MedicalRecords { get; set; } = new List<MedicalRecord>();

    public virtual Employee National { get; set; } = null!;

    public virtual ICollection<Surgery> Surgeries { get; set; } = new List<Surgery>();
}

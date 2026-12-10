using System;
using System.Collections.Generic;

namespace MediTrack.Domain.Entities;

public partial class Patient
{
    public string NationalId { get; set; } = null!;

    public string? BloodType { get; set; }

    public string? EmergencyContactName { get; set; }

    public string? EmergencyContactPhone { get; set; }

    public string? EmergencyRelationship { get; set; }

    public string? RegisteredBy { get; set; }

    public DateOnly? RegistrationDate { get; set; }

    public string? CompanyId { get; set; }

    public string? PolicyNo { get; set; }

    public DateOnly? ExpiryDate { get; set; }

    public virtual ICollection<Admission> Admissions { get; set; } = new List<Admission>();

    public virtual ICollection<Appointment> Appointments { get; set; } = new List<Appointment>();

    public virtual ICollection<ClinicalAlert> ClinicalAlerts { get; set; } = new List<ClinicalAlert>();

    public virtual InsuranceCompany? Company { get; set; }

    public virtual ICollection<DeviceAssignment> DeviceAssignments { get; set; } = new List<DeviceAssignment>();

    public virtual ICollection<Invoice> Invoices { get; set; } = new List<Invoice>();

    public virtual ICollection<MedicalRecord> MedicalRecords { get; set; } = new List<MedicalRecord>();

    public virtual Person National { get; set; } = null!;

    public virtual ICollection<PatientAllergy> PatientAllergies { get; set; } = new List<PatientAllergy>();

    public virtual Staff? RegisteredByNavigation { get; set; }

    public virtual ICollection<Surgery> Surgeries { get; set; } = new List<Surgery>();

    public virtual ICollection<VitalSign> VitalSigns { get; set; } = new List<VitalSign>();
}

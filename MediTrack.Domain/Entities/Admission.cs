using System;
using System.Collections.Generic;

namespace MediTrack.Domain.Entities;

public partial class Admission
{
    public string AdmissionStatus { get; set; } = null!;

    public string Reason { get; set; } = null!;

    public DateOnly? DischargeDate { get; set; }

    public DateTime AdmissionDate { get; set; }

    public int? RoomBedNo { get; set; }

    public string AdmissionId { get; set; } = null!;

    public long? DispatchId { get; set; }

    public string PatientNationalId { get; set; } = null!;

    public string AdmittingDoctor { get; set; } = null!;

    public virtual Doctor AdmittingDoctorNavigation { get; set; } = null!;

    public virtual AmbulanceDispatch? Dispatch { get; set; }

    public virtual Patient PatientNational { get; set; } = null!;
}

using System;
using System.Collections.Generic;

namespace MediTrack.Domain.Entities;

public partial class Surgery
{
    public long SurgeryId { get; set; }

    public string ProcedureName { get; set; } = null!;

    public DateOnly SurgeryDate { get; set; }

    public TimeOnly StartTime { get; set; }

    public TimeOnly EndTime { get; set; }

    public string SurgeryStatus { get; set; } = null!;

    public string PatientNationalId { get; set; } = null!;

    public string DoctorNationalId { get; set; } = null!;

    public int OrId { get; set; }

    public virtual Doctor DoctorNational { get; set; } = null!;

    public virtual OperatingRoom Or { get; set; } = null!;

    public virtual Patient PatientNational { get; set; } = null!;
}

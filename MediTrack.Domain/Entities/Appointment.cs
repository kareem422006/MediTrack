using System;
using System.Collections.Generic;

namespace MediTrack.Domain.Entities;

public partial class Appointment
{
    public long AppointmentId { get; set; }

    public DateOnly AppointmentDate { get; set; }

    public TimeOnly AppointmentTime { get; set; }

    public string ApptStatus { get; set; } = null!;

    public string Reason { get; set; } = null!;

    public string PatientNationalId { get; set; } = null!;

    public string DoctorNationalId { get; set; } = null!;

    public virtual Doctor DoctorNational { get; set; } = null!;

    public virtual Patient PatientNational { get; set; } = null!;
}

using System;
using System.Collections.Generic;

namespace MediTrack.Domain.Entities;

public partial class AmbulanceDispatch
{
    public long DispatchId { get; set; }

    public string VehiclePlate { get; set; } = null!;

    public DateTime DispatchTime { get; set; }

    public string DispatchStatus { get; set; } = null!;

    public double GpsLongitude { get; set; }

    public double GpsLatitude { get; set; }

    public string AlertId { get; set; } = null!;

    public string DispatchedBy { get; set; } = null!;

    public virtual Admission? Admission { get; set; }

    public virtual ClinicalAlert Alert { get; set; } = null!;

    public virtual Staff DispatchedByNavigation { get; set; } = null!;
}

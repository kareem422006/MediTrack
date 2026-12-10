using System;
using System.Collections.Generic;

namespace MediTrack.Domain.Entities;

public partial class ClinicalAlert
{
    public string AlertStatus { get; set; } = null!;

    public string SeverityLevel { get; set; } = null!;

    public string AlertType { get; set; } = null!;

    public DateTime TriggeredAt { get; set; }

    public string AlertId { get; set; } = null!;

    public string PatientNationalId { get; set; } = null!;

    public DateTime TeleReadingTime { get; set; }

    public long TeleDeviceId { get; set; }

    public string? ReviewedBy { get; set; }

    public DateTime? AckTime { get; set; }

    public virtual AmbulanceDispatch? AmbulanceDispatch { get; set; }

    public virtual Patient PatientNational { get; set; } = null!;

    public virtual Doctor? ReviewedByNavigation { get; set; }

    public virtual TelemetryReading TelemetryReading { get; set; } = null!;
}

using System;
using System.Collections.Generic;

namespace MediTrack.Domain.Entities;

public partial class TelemetryReading
{
    public int? HeartRateBpm { get; set; }

    public double? SpO2Percentage { get; set; }

    public string? EcgRhythm { get; set; }

    public DateTime ReadingTime { get; set; }

    public long DeviceId { get; set; }

    public virtual ICollection<ClinicalAlert> ClinicalAlerts { get; set; } = new List<ClinicalAlert>();

    public virtual WearableDevice Device { get; set; } = null!;

    public virtual VitalSign? VitalSign { get; set; }
}

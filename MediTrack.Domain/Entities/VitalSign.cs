using System;
using System.Collections.Generic;

namespace MediTrack.Domain.Entities;

public partial class VitalSign
{
    public int? HeartRate { get; set; }

    public double? Weight { get; set; }

    public double? Temperature { get; set; }

    public double? OxygenSaturation { get; set; }

    public string? BloodPressure { get; set; }

    public DateTime RecordedAt { get; set; }

    public string NationalId { get; set; } = null!;

    public string? RecordedBy { get; set; }

    public DateTime? TeleReadingTime { get; set; }

    public long? TeleDeviceId { get; set; }

    public virtual Patient National { get; set; } = null!;

    public virtual Staff? RecordedByNavigation { get; set; }

    public virtual TelemetryReading? TelemetryReading { get; set; }
}

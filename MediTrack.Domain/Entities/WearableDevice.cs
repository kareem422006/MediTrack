using System;
using System.Collections.Generic;

namespace MediTrack.Domain.Entities;

public partial class WearableDevice
{
    public long DeviceId { get; set; }

    public string SerialCode { get; set; } = null!;

    public string DeviceModel { get; set; } = null!;

    public int BatteryLevel { get; set; }

    public string FirmwareVer { get; set; } = null!;

    public string DeviceStatus { get; set; } = null!;

    public string ConfiguredBy { get; set; } = null!;

    public virtual Staff ConfiguredByNavigation { get; set; } = null!;

    public virtual ICollection<DeviceAssignment> DeviceAssignments { get; set; } = new List<DeviceAssignment>();

    public virtual ICollection<TelemetryReading> TelemetryReadings { get; set; } = new List<TelemetryReading>();
}

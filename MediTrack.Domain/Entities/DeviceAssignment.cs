using System;
using System.Collections.Generic;

namespace MediTrack.Domain.Entities;

public partial class DeviceAssignment
{
    public string NationalId { get; set; } = null!;

    public long DeviceId { get; set; }

    public DateOnly IssuedDate { get; set; }

    public DateOnly? ReturnedDate { get; set; }

    public virtual WearableDevice Device { get; set; } = null!;

    public virtual Patient National { get; set; } = null!;
}

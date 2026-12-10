using System;
using System.Collections.Generic;

namespace MediTrack.Domain.Entities;

public partial class Admin
{
    public string NationalId { get; set; } = null!;

    public virtual Employee National { get; set; } = null!;
}

using System;
using System.Collections.Generic;

namespace MediTrack.Domain.Entities;

public partial class OperatingRoom
{
    public int OrId { get; set; }

    public string OrName { get; set; } = null!;

    public string OrStatus { get; set; } = null!;

    public int Floor { get; set; }

    public int DeptId { get; set; }

    public virtual Department Dept { get; set; } = null!;

    public virtual ICollection<Surgery> Surgeries { get; set; } = new List<Surgery>();
}

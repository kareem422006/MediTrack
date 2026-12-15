using System;
using System.Collections.Generic;

namespace MediTrack.Data.Entities;

public partial class Shift
{
    public long ShiftId { get; set; }

    public string ShiftType { get; set; } = null!;

    public string EmployeeNationalId { get; set; } = null!;

    public DateTime StartDatetime { get; set; }

    public DateTime EndDatetime { get; set; }

    public virtual Employee EmployeeNational { get; set; } = null!;
}

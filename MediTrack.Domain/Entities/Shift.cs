using System;
using System.Collections.Generic;

namespace MediTrack.Domain.Entities;

public partial class Shift
{
    public long ShiftId { get; set; }

    public DateOnly ShiftDate { get; set; }

    public TimeOnly StartTime { get; set; }

    public TimeOnly EndTime { get; set; }

    public string ShiftType { get; set; } = null!;

    public string EmployeeNationalId { get; set; } = null!;

    public virtual Employee EmployeeNational { get; set; } = null!;
}

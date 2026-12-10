using System;
using System.Collections.Generic;

namespace MediTrack.Domain.Entities;

public partial class Employee
{
    public string NationalId { get; set; } = null!;

    public DateOnly HireDate { get; set; }

    public int Salary { get; set; }

    public int? DeptId { get; set; }

    public virtual Admin? Admin { get; set; }

    public virtual Department? Dept { get; set; }

    public virtual Doctor? Doctor { get; set; }

    public virtual Person National { get; set; } = null!;

    public virtual ICollection<Shift> Shifts { get; set; } = new List<Shift>();

    public virtual Staff? Staff { get; set; }
}

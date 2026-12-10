using System;
using System.Collections.Generic;

namespace MediTrack.Domain.Entities;

public partial class Department
{
    public int DeptId { get; set; }

    public string DeptName { get; set; } = null!;

    public int Building { get; set; }

    public int Floor { get; set; }

    public string PhoneNo { get; set; } = null!;

    public string HeadNationalId { get; set; } = null!;

    public DateOnly? HeadStartDate { get; set; }

    public virtual ICollection<Employee> Employees { get; set; } = new List<Employee>();

    public virtual Doctor HeadNational { get; set; } = null!;

    public virtual ICollection<OperatingRoom> OperatingRooms { get; set; } = new List<OperatingRoom>();
}

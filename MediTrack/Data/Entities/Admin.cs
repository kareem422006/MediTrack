using System;
using System.Collections.Generic;

namespace MediTrack.Data.Entities;

public partial class Admin
{
    public string NationalId { get; set; } = null!;

    public string? CreatedBy { get; set; }

    public virtual Admin? CreatedByNavigation { get; set; }

    public virtual ICollection<Admin> InverseCreatedByNavigation { get; set; } = new List<Admin>();

    public virtual Employee National { get; set; } = null!;
}

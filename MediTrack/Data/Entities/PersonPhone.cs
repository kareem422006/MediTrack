using System;
using System.Collections.Generic;

namespace MediTrack.Data.Entities;

public partial class PersonPhone
{
    public string NationalId { get; set; } = null!;

    public string PhoneNo { get; set; } = null!;

    public virtual Person National { get; set; } = null!;
}

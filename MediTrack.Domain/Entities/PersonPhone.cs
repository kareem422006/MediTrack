using System;
using System.Collections.Generic;

namespace MediTrack.Domain.Entities;

public partial class PersonPhone
{
    public string NationalId { get; set; } = null!;

    public string PhoneNo { get; set; } = null!;

    public virtual Person National { get; set; } = null!;
}

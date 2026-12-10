using System;
using System.Collections.Generic;

namespace MediTrack.Domain.Entities;

public partial class PatientAllergy
{
    public string NationalId { get; set; } = null!;

    public string Allergy { get; set; } = null!;

    public virtual Patient National { get; set; } = null!;
}

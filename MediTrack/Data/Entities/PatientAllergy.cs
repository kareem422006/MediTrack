using System;
using System.Collections.Generic;

namespace MediTrack.Data.Entities;

public partial class PatientAllergy
{
    public string NationalId { get; set; } = null!;

    public string Allergy { get; set; } = null!;

    public virtual Patient National { get; set; } = null!;
}

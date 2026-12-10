using System;
using System.Collections.Generic;

namespace MediTrack.Domain.Entities;

public partial class MedicalRecordSymptom
{
    public string RecordId { get; set; } = null!;

    public string Symptom { get; set; } = null!;

    public virtual MedicalRecord Record { get; set; } = null!;
}

using System;
using System.Collections.Generic;

namespace MediTrack.Domain.Entities;

public partial class PersonAuth
{
    public string NationalId { get; set; } = null!;

    public string? PasswordHash { get; set; }

    public bool EmailConfirmed { get; set; }

    public string? CodeHash { get; set; }

    public string? CodePurpose { get; set; }

    public DateTime? CodeExpiresAt { get; set; }

    public virtual Person National { get; set; } = null!;
}

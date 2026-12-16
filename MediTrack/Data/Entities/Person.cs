using System;
using System.Collections.Generic;

namespace MediTrack.Data.Entities;

public partial class Person
{
    public string NationalId { get; set; } = null!;

    public string? Username { get; set; }

    public string? Email { get; set; }

    public string Street { get; set; } = null!;

    public string City { get; set; } = null!;

    public string Governorate { get; set; } = null!;

    public string Gender { get; set; } = null!;

    public DateOnly BirthDate { get; set; }

    public string FirstName { get; set; } = null!;

    public string? MiddleName { get; set; }

    public string LastName { get; set; } = null!;

    public string? ProfilePic { get; set; }

    public virtual Employee? Employee { get; set; }

    public virtual Patient? Patient { get; set; }

    public virtual PersonAuth? PersonAuth { get; set; }

    public virtual ICollection<PersonPhone> PersonPhones { get; set; } = new List<PersonPhone>();
}

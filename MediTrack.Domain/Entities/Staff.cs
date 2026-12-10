using System;
using System.Collections.Generic;

namespace MediTrack.Domain.Entities;

public partial class Staff
{
    public string NationalId { get; set; } = null!;

    public string JobRole { get; set; } = null!;

    public virtual ICollection<AmbulanceDispatch> AmbulanceDispatches { get; set; } = new List<AmbulanceDispatch>();

    public virtual ICollection<Invoice> Invoices { get; set; } = new List<Invoice>();

    public virtual Employee National { get; set; } = null!;

    public virtual ICollection<Patient> Patients { get; set; } = new List<Patient>();

    public virtual ICollection<Prescription> Prescriptions { get; set; } = new List<Prescription>();

    public virtual ICollection<TestOrder> TestOrders { get; set; } = new List<TestOrder>();

    public virtual ICollection<VitalSign> VitalSigns { get; set; } = new List<VitalSign>();

    public virtual ICollection<WearableDevice> WearableDevices { get; set; } = new List<WearableDevice>();
}

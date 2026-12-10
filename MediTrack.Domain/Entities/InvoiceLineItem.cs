using System;
using System.Collections.Generic;

namespace MediTrack.Domain.Entities;

public partial class InvoiceLineItem
{
    public string InvoiceId { get; set; } = null!;

    public int LineNo { get; set; }

    public string Description { get; set; } = null!;

    public int Quantity { get; set; }

    public decimal UnitPrice { get; set; }

    public virtual Invoice Invoice { get; set; } = null!;
}

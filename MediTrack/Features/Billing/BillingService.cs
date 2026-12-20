using System.Data;
using MediTrack.Common.Constants;
using MediTrack.Common.Helpers;
using MediTrack.Common.Results;
using MediTrack.Data;
using MediTrack.Data.Entities;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Features.Billing;

/// <summary>
/// Manages invoice creation, insured invoice generation, adjustments, insurance application, and payment recording.
/// </summary>
public class BillingService(AppDbContext db)
{
    private static readonly HashSet<string> AllowedManualStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        MediTrackConstants.InvoiceStatus.Unpaid,
        "Pending",
        "Overdue",
        "Adjusted",
        MediTrackConstants.InvoiceStatus.Cancelled
    };

    public async Task<ServiceResult<InvoiceDto>> CreateInvoiceAsync(
        string staffNationalId,
        CreateInvoiceRequest req,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult<InvoiceDto>.Forbidden("Only valid staff members can create invoices.");

        var patientId = req.PatientNationalId.Trim();
        var patient = await db.Patients
            .Include(p => p.Company)
            .FirstOrDefaultAsync(p => p.NationalId == patientId, ct);

        if (patient is null)
            return ServiceResult<InvoiceDto>.NotFound("Patient not found.");

        var items = new List<(string Description, int Quantity, decimal UnitPrice)>();

        if (req.LineItems is { Count: > 0 })
        {
            foreach (var li in req.LineItems)
                items.Add((li.Description.Trim(), li.Quantity, li.UnitPrice));
        }

        if (req.IncludeCompletedAppointments)
        {
            var appts = await db.Appointments
                .AsNoTracking()
                .Include(a => a.DoctorNational)
                .Where(a => a.PatientNationalId == patientId && a.ApptStatus == MediTrackConstants.AppointmentStatus.Completed)
                .ToListAsync(ct);

            foreach (var a in appts)
            {
                var desc = Truncate($"Appointment #{a.AppointmentId} ({a.AppointmentDate:yyyy-MM-dd}): {a.Reason}", 200);
                items.Add((desc, 1, a.DoctorNational.ConsultationFee));
            }
        }

        if (req.IncludeCompletedDiagnosticTests)
        {
            var tests = await db.TestOrders
                .AsNoTracking()
                .Include(t => t.Record)
                .Include(t => t.Test)
                .Where(t => t.Record.PatientNationalId == patientId && t.OrderStatus == MediTrackConstants.TestOrderStatus.Completed)
                .ToListAsync(ct);

            foreach (var t in tests)
            {
                var desc = Truncate($"Diagnostic Test: {t.Test.TestName} (Order {t.OrderNo})", 200);
                items.Add((desc, 1, t.Test.Price));
            }
        }

        if (req.IncludeAdmissions)
        {
            var admissions = await db.Admissions
                .AsNoTracking()
                .Where(ad => ad.PatientNationalId == patientId &&
                             (ad.AdmissionStatus == MediTrackConstants.AdmissionStatus.Admitted
                              || ad.AdmissionStatus == MediTrackConstants.AdmissionStatus.Discharged
                              || ad.AdmissionStatus == MediTrackConstants.AdmissionStatus.Completed))
                .ToListAsync(ct);

            var today = DateOnly.FromDateTime(DateTime.UtcNow);
            foreach (var ad in admissions)
            {
                var start = DateOnly.FromDateTime(ad.AdmissionDate);
                var end = ad.DischargeDate.HasValue ? DateOnly.FromDateTime(ad.DischargeDate.Value) : today;
                var days = Math.Max(1, end.DayNumber - start.DayNumber);
                var desc = Truncate($"Inpatient Admission {ad.AdmissionId} ({ad.Reason})", 200);
                items.Add((desc, days, req.AdmissionDailyRate));
            }
        }

        if (req.IncludeCompletedSurgeries)
        {
            var surgeries = await db.Surgeries
                .AsNoTracking()
                .Where(s => s.PatientNationalId == patientId && s.SurgeryStatus == MediTrackConstants.SurgeryStatus.Completed)
                .ToListAsync(ct);

            foreach (var s in surgeries)
            {
                var desc = Truncate($"Surgery #{s.SurgeryId}: {s.ProcedureName} ({s.StartDatetime:yyyy-MM-dd})", 200);
                items.Add((desc, 1, req.SurgeryBaseFee));
            }
        }

        if (items.Count == 0)
            return ServiceResult<InvoiceDto>.ValidationFailed("No line items or completed billable services found for this patient.");

        string? companyId = null;
        if (req.ApplyActiveInsurance && HasActiveInsurance(patient))
            companyId = patient.CompanyId;

        var now = DateTime.UtcNow;
        var invoiceId = $"INV-{now:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..12].ToUpperInvariant()}";

        var invoice = new Invoice
        {
            InvoiceId = invoiceId,
            InvoiceStatus = MediTrackConstants.InvoiceStatus.Unpaid,
            PaymentMethod = null,
            PaymentDate = null,
            IssueDate = now,
            PatientNationalId = patientId,
            CreatedBy = staffNationalId,
            CompanyId = companyId
        };

        db.Invoices.Add(invoice);
        for (var i = 0; i < items.Count; i++)
        {
            db.InvoiceLineItems.Add(new InvoiceLineItem
            {
                InvoiceId = invoiceId,
                LineNo = i + 1,
                Description = items[i].Description,
                Quantity = items[i].Quantity,
                UnitPrice = items[i].UnitPrice
            });
        }

        await db.SaveChangesAsync(ct);

        var created = await LoadInvoiceDtoAsync(invoiceId, ct);
        return ServiceResult<InvoiceDto>.Ok(created!);
    }

    public async Task<ServiceResult<InvoiceDto>> GenerateInsuredInvoiceViaProcedureAsync(
        string staffNationalId,
        GenerateInsuredInvoiceRequest req,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult<InvoiceDto>.Forbidden("Only valid staff members can generate invoices.");

        if (req.FromDate.HasValue && req.ToDate.HasValue && req.FromDate.Value.Date > req.ToDate.Value.Date)
            return ServiceResult<InvoiceDto>.ValidationFailed("fromDate cannot be after toDate.");

        DateTime? effectiveToDate = req.ToDate;
        if (effectiveToDate.HasValue && effectiveToDate.Value.TimeOfDay == TimeSpan.Zero)
            effectiveToDate = effectiveToDate.Value.Date.AddDays(1).AddMilliseconds(-3);

        string generatedInvoiceId;
        try
        {
            var conn = db.Database.GetDbConnection();
            var shouldClose = conn.State != ConnectionState.Open;
            if (shouldClose)
                await db.Database.OpenConnectionAsync(ct);

            try
            {
                await using var cmd = conn.CreateCommand();
                cmd.CommandText = "dbo.sp_GenerateInsuredPatientInvoice";
                cmd.CommandType = CommandType.StoredProcedure;

                cmd.Parameters.Add(new SqlParameter("@PatientNationalId", SqlDbType.VarChar, 20) { Value = req.PatientNationalId.Trim() });
                cmd.Parameters.Add(new SqlParameter("@CreatedBy", SqlDbType.VarChar, 20) { Value = staffNationalId });
                cmd.Parameters.Add(new SqlParameter("@FromDate", SqlDbType.DateTime) { Value = (object?)req.FromDate ?? DBNull.Value });
                cmd.Parameters.Add(new SqlParameter("@ToDate", SqlDbType.DateTime) { Value = (object?)effectiveToDate ?? DBNull.Value });
                cmd.Parameters.Add(new SqlParameter("@AdmissionDailyRate", SqlDbType.Decimal) { Precision = 10, Scale = 2, Value = req.AdmissionDailyRate });
                cmd.Parameters.Add(new SqlParameter("@SurgeryBaseFee", SqlDbType.Decimal) { Precision = 10, Scale = 2, Value = req.SurgeryBaseFee });

                await using var reader = await cmd.ExecuteReaderAsync(ct);
                if (!await reader.ReadAsync(ct))
                {
                    return ServiceResult<InvoiceDto>.ValidationFailed(
                        "Stored procedure did not return an invoice.");
                }

                generatedInvoiceId = reader.GetString(reader.GetOrdinal("InvoiceId"));
            }
            finally
            {
                if (shouldClose)
                    await db.Database.CloseConnectionAsync();
            }
        }
        catch (SqlException ex) when (ex.Number is MediTrackConstants.SqlErrors.InvoicePatientNotFound
                                          or MediTrackConstants.SqlErrors.InvoiceStaffNotFound
                                          or MediTrackConstants.SqlErrors.InvoiceNothingBillable)
        {
            var err = ex.Number is MediTrackConstants.SqlErrors.InvoicePatientNotFound or MediTrackConstants.SqlErrors.InvoiceStaffNotFound
                ? ServiceError.NotFound
                : ServiceError.ValidationFailed;
            return ServiceResult<InvoiceDto>.Fail(err, ex.Message);
        }

        var dto = await LoadInvoiceDtoAsync(generatedInvoiceId, ct);
        return dto is null
            ? ServiceResult<InvoiceDto>.NotFound("Generated invoice could not be loaded.")
            : ServiceResult<InvoiceDto>.Ok(dto);
    }

    public async Task<ServiceResult<InvoiceDto>> ApplyInsuranceToInvoiceAsync(
        string staffNationalId,
        string invoiceId,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult<InvoiceDto>.Forbidden("Only valid staff members can apply insurance.");

        var invoice = await db.Invoices
            .Include(i => i.PatientNational).ThenInclude(p => p.Company)
            .FirstOrDefaultAsync(i => i.InvoiceId == invoiceId.Trim(), ct);

        if (invoice is null)
            return ServiceResult<InvoiceDto>.NotFound("Invoice not found.");

        if (invoice.InvoiceStatus.Equals(MediTrackConstants.InvoiceStatus.Paid, StringComparison.OrdinalIgnoreCase))
            return ServiceResult<InvoiceDto>.Conflict("Cannot modify insurance on an already paid invoice.");

        if (invoice.InvoiceStatus.Equals(MediTrackConstants.InvoiceStatus.Cancelled, StringComparison.OrdinalIgnoreCase))
            return ServiceResult<InvoiceDto>.Conflict("Cannot apply insurance to a cancelled invoice.");

        if (!HasActiveInsurance(invoice.PatientNational))
            return ServiceResult<InvoiceDto>.ValidationFailed("Patient does not have an active, non-expired insurance policy.");

        invoice.CompanyId = invoice.PatientNational.CompanyId;
        await db.SaveChangesAsync(ct);

        var updated = await LoadInvoiceDtoAsync(invoice.InvoiceId, ct);
        return ServiceResult<InvoiceDto>.Ok(updated!);
    }

    public async Task<ServiceResult<InvoiceDto>> UpdateInvoiceStatusAsync(
        string staffNationalId,
        string invoiceId,
        UpdateInvoiceStatusRequest req,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult<InvoiceDto>.Forbidden("Only valid staff members can update invoice statuses.");

        var status = req.InvoiceStatus.Trim();
        if (!AllowedManualStatuses.Contains(status))
        {
            return ServiceResult<InvoiceDto>.ValidationFailed(
                $"Invalid status. Use payment endpoint to mark Paid. Allowed values: {string.Join(", ", AllowedManualStatuses)}.");
        }

        var invoice = await db.Invoices.FirstOrDefaultAsync(i => i.InvoiceId == invoiceId.Trim(), ct);
        if (invoice is null)
            return ServiceResult<InvoiceDto>.NotFound("Invoice not found.");

        if (invoice.InvoiceStatus.Equals(MediTrackConstants.InvoiceStatus.Paid, StringComparison.OrdinalIgnoreCase))
            return ServiceResult<InvoiceDto>.Conflict("Cannot change the status of a paid invoice.");

        invoice.InvoiceStatus = AllowedManualStatuses.First(s => s.Equals(status, StringComparison.OrdinalIgnoreCase));
        await db.SaveChangesAsync(ct);

        var updated = await LoadInvoiceDtoAsync(invoice.InvoiceId, ct);
        return ServiceResult<InvoiceDto>.Ok(updated!);
    }

    public async Task<ServiceResult<InvoiceDto>> CancelInvoiceAsync(
        string staffNationalId,
        string invoiceId,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult<InvoiceDto>.Forbidden("Only valid staff members can cancel invoices.");

        var invoice = await db.Invoices.FirstOrDefaultAsync(i => i.InvoiceId == invoiceId.Trim(), ct);
        if (invoice is null)
            return ServiceResult<InvoiceDto>.NotFound("Invoice not found.");

        if (invoice.InvoiceStatus.Equals(MediTrackConstants.InvoiceStatus.Paid, StringComparison.OrdinalIgnoreCase))
            return ServiceResult<InvoiceDto>.Conflict("Cannot cancel an already paid invoice.");

        if (invoice.InvoiceStatus.Equals(MediTrackConstants.InvoiceStatus.Cancelled, StringComparison.OrdinalIgnoreCase))
            return ServiceResult<InvoiceDto>.Conflict("Invoice is already cancelled.");

        invoice.InvoiceStatus = MediTrackConstants.InvoiceStatus.Cancelled;
        await db.SaveChangesAsync(ct);

        var updated = await LoadInvoiceDtoAsync(invoice.InvoiceId, ct);
        return ServiceResult<InvoiceDto>.Ok(updated!);
    }

    public async Task<ServiceResult<InvoiceDto>> AdjustInvoiceAsync(
        string staffNationalId,
        string invoiceId,
        AdjustInvoiceRequest req,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult<InvoiceDto>.Forbidden("Only valid staff members can adjust invoices.");

        var invoice = await db.Invoices
            .Include(i => i.InvoiceLineItems)
            .Include(i => i.PatientNational).ThenInclude(p => p.Company)
            .FirstOrDefaultAsync(i => i.InvoiceId == invoiceId.Trim(), ct);

        if (invoice is null)
            return ServiceResult<InvoiceDto>.NotFound("Invoice not found.");

        if (invoice.InvoiceStatus.Equals(MediTrackConstants.InvoiceStatus.Paid, StringComparison.OrdinalIgnoreCase) ||
            invoice.InvoiceStatus.Equals(MediTrackConstants.InvoiceStatus.Cancelled, StringComparison.OrdinalIgnoreCase))
        {
            return ServiceResult<InvoiceDto>.Conflict($"Cannot adjust an invoice with status '{invoice.InvoiceStatus}'.");
        }

        var existingByLineNo = invoice.InvoiceLineItems.ToDictionary(li => li.LineNo);
        for (var i = 0; i < req.LineItems.Count; i++)
        {
            var lineNo = i + 1;
            var li = req.LineItems[i];
            if (existingByLineNo.TryGetValue(lineNo, out var existingItem))
            {
                existingItem.Description = li.Description.Trim();
                existingItem.Quantity = li.Quantity;
                existingItem.UnitPrice = li.UnitPrice;
            }
            else
            {
                db.InvoiceLineItems.Add(new InvoiceLineItem
                {
                    InvoiceId = invoice.InvoiceId,
                    LineNo = lineNo,
                    Description = li.Description.Trim(),
                    Quantity = li.Quantity,
                    UnitPrice = li.UnitPrice
                });
            }
        }

        var extraItems = invoice.InvoiceLineItems.Where(li => li.LineNo > req.LineItems.Count).ToList();
        if (extraItems.Count > 0)
            db.InvoiceLineItems.RemoveRange(extraItems);

        if (req.ApplyActivePatientInsurance is true)
        {
            invoice.CompanyId = HasActiveInsurance(invoice.PatientNational) ? invoice.PatientNational.CompanyId : null;
        }
        else if (req.ApplyActivePatientInsurance is false)
        {
            invoice.CompanyId = null;
        }

        invoice.InvoiceStatus = "Adjusted";
        await db.SaveChangesAsync(ct);

        var updated = await LoadInvoiceDtoAsync(invoice.InvoiceId, ct);
        return ServiceResult<InvoiceDto>.Ok(updated!);
    }

    public async Task<ServiceResult<InvoiceDto>> RecordPaymentViaProcedureAsync(
        string? staffNationalId,
        string? expectedPatientNationalId,
        string invoiceId,
        RecordPaymentRequest req,
        CancellationToken ct)
    {
        if (staffNationalId is not null && !await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult<InvoiceDto>.Forbidden("Only valid staff members can record in-person payments.");

        if (expectedPatientNationalId is not null && !await db.Patients.AnyAsync(p => p.NationalId == expectedPatientNationalId, ct))
            return ServiceResult<InvoiceDto>.Forbidden("Patient profile not found.");

        try
        {
            var conn = db.Database.GetDbConnection();
            var shouldClose = conn.State != ConnectionState.Open;
            if (shouldClose)
                await db.Database.OpenConnectionAsync(ct);

            try
            {
                await using var cmd = conn.CreateCommand();
                cmd.CommandText = "dbo.sp_RecordInvoicePayment";
                cmd.CommandType = CommandType.StoredProcedure;

                cmd.Parameters.Add(new SqlParameter("@InvoiceId", SqlDbType.VarChar, 30) { Value = invoiceId.Trim() });
                cmd.Parameters.Add(new SqlParameter("@PaymentMethod", SqlDbType.VarChar, 50) { Value = req.PaymentMethod.Trim() });
                cmd.Parameters.Add(new SqlParameter("@PaymentDate", SqlDbType.DateTime) { Value = (object?)req.PaymentDate ?? DBNull.Value });
                cmd.Parameters.Add(new SqlParameter("@ExpectedPatientNationalId", SqlDbType.VarChar, 20) { Value = (object?)expectedPatientNationalId ?? DBNull.Value });

                await cmd.ExecuteNonQueryAsync(ct);
            }
            finally
            {
                if (shouldClose)
                    await db.Database.CloseConnectionAsync();
            }
        }
        catch (SqlException ex) when (ex.Number is >= MediTrackConstants.SqlErrors.PaymentInvoiceIdRequired and <= MediTrackConstants.SqlErrors.PaymentDateBeforeIssue)
        {
            var err = ex.Number switch
            {
                MediTrackConstants.SqlErrors.PaymentInvoiceNotFound => ServiceError.NotFound,
                MediTrackConstants.SqlErrors.PaymentWrongPatient => ServiceError.Forbidden,
                MediTrackConstants.SqlErrors.PaymentAlreadyPaid or MediTrackConstants.SqlErrors.PaymentCancelledInvoice => ServiceError.Conflict,
                _ => ServiceError.ValidationFailed
            };
            return ServiceResult<InvoiceDto>.Fail(err, ex.Message);
        }

        var updated = await LoadInvoiceDtoAsync(invoiceId.Trim(), ct);
        return updated is null
            ? ServiceResult<InvoiceDto>.NotFound("Invoice not found.")
            : ServiceResult<InvoiceDto>.Ok(updated);
    }

    public async Task<ServiceResult<IReadOnlyList<InvoiceDto>>> GetInvoicesForStaffAsync(
        string staffNationalId,
        string? patientNationalId,
        string? status,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult<IReadOnlyList<InvoiceDto>>.Forbidden("Staff profile not found.");

        var query = BuildInvoiceQuery();
        if (!string.IsNullOrWhiteSpace(patientNationalId))
            query = query.Where(i => i.PatientNationalId == patientNationalId.Trim());
        if (!string.IsNullOrWhiteSpace(status))
            query = query.Where(i => i.InvoiceStatus == status.Trim());

        var list = await query.OrderByDescending(i => i.IssueDate).ToListAsync(ct);
        return ServiceResult<IReadOnlyList<InvoiceDto>>.Ok(list.Select(MapInvoiceDto).ToList());
    }

    public async Task<ServiceResult<InvoiceDto>> GetInvoiceByIdForStaffAsync(
        string staffNationalId,
        string invoiceId,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult<InvoiceDto>.Forbidden("Staff profile not found.");

        var dto = await LoadInvoiceDtoAsync(invoiceId.Trim(), ct);
        return dto is null
            ? ServiceResult<InvoiceDto>.NotFound("Invoice not found.")
            : ServiceResult<InvoiceDto>.Ok(dto);
    }

    public async Task<ServiceResult<IReadOnlyList<InvoiceDto>>> GetInvoicesForPatientAsync(
        string patientNationalId,
        CancellationToken ct)
    {
        if (!await db.Patients.AnyAsync(p => p.NationalId == patientNationalId, ct))
            return ServiceResult<IReadOnlyList<InvoiceDto>>.Forbidden("Patient profile not found.");

        var list = await BuildInvoiceQuery()
            .Where(i => i.PatientNationalId == patientNationalId)
            .OrderByDescending(i => i.IssueDate)
            .ToListAsync(ct);

        return ServiceResult<IReadOnlyList<InvoiceDto>>.Ok(list.Select(MapInvoiceDto).ToList());
    }

    public async Task<ServiceResult<InvoiceDto>> GetInvoiceByIdForPatientAsync(
        string patientNationalId,
        string invoiceId,
        CancellationToken ct)
    {
        if (!await db.Patients.AnyAsync(p => p.NationalId == patientNationalId, ct))
            return ServiceResult<InvoiceDto>.Forbidden("Patient profile not found.");

        var entity = await BuildInvoiceQuery().FirstOrDefaultAsync(i => i.InvoiceId == invoiceId.Trim(), ct);
        if (entity is null)
            return ServiceResult<InvoiceDto>.NotFound("Invoice not found.");

        if (entity.PatientNationalId != patientNationalId)
            return ServiceResult<InvoiceDto>.Forbidden("You do not have access to this invoice.");

        return ServiceResult<InvoiceDto>.Ok(MapInvoiceDto(entity));
    }

    private IQueryable<Invoice> BuildInvoiceQuery() =>
        db.Invoices
            .AsNoTracking()
            .Include(i => i.PatientNational).ThenInclude(p => p.National)
            .Include(i => i.Company)
            .Include(i => i.InvoiceLineItems);

    private async Task<InvoiceDto?> LoadInvoiceDtoAsync(string invoiceId, CancellationToken ct)
    {
        var entity = await BuildInvoiceQuery().FirstOrDefaultAsync(i => i.InvoiceId == invoiceId, ct);
        return entity is null ? null : MapInvoiceDto(entity);
    }

    private static bool HasActiveInsurance(Patient patient) =>
        !string.IsNullOrWhiteSpace(patient.CompanyId) &&
        patient.Company is not null &&
        (patient.ExpiryDate is null || patient.ExpiryDate >= DateOnly.FromDateTime(DateTime.UtcNow));

    private static InvoiceDto MapInvoiceDto(Invoice inv)
    {
        var lineItems = inv.InvoiceLineItems
            .OrderBy(li => li.LineNo)
            .Select(li => new InvoiceLineItemDto(
                li.LineNo,
                li.Description,
                li.Quantity,
                li.UnitPrice,
                li.Quantity * li.UnitPrice))
            .ToList();

        var subtotal = lineItems.Sum(li => li.LineTotal);
        decimal discountAmount = 0m;

        if (inv.Company is not null)
        {
            var rawDiscount = Math.Round(subtotal * (inv.Company.DiscountPercentage / 100m), 2, MidpointRounding.AwayFromZero);
            var cap = inv.Company.CoverageLimit;
            discountAmount = Math.Clamp(Math.Min(rawDiscount, cap), 0m, subtotal);
        }

        var totalAmount = subtotal - discountAmount;

        return new InvoiceDto(
            inv.InvoiceId,
            inv.InvoiceStatus,
            inv.IssueDate,
            inv.PatientNationalId,
            DomainHelpers.BuildFullName(inv.PatientNational.National),
            inv.CreatedBy,
            inv.CompanyId,
            inv.Company?.CompanyName,
            inv.Company?.DiscountPercentage,
            inv.Company?.CoverageLimit,
            subtotal,
            discountAmount,
            totalAmount,
            inv.PaymentMethod,
            inv.PaymentDate,
            lineItems);
    }

    private static string Truncate(string value, int maxLen) =>
        value.Length <= maxLen ? value : value[..maxLen];
}

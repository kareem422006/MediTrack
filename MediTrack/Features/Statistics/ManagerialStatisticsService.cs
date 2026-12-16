using MediTrack.Common.Constants;
using MediTrack.Common.Results;
using MediTrack.Data;
using MediTrack.Data.Entities;
using MediTrack.Features.Auth;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Features.Statistics;

/// <summary>
/// Read-only admin service computing the 10 managerial-level numeric statistics reports (M1-M10).
/// </summary>
public class ManagerialStatisticsService(AppDbContext db, AccountGuardService guard)
{
    private const int LowBatteryThreshold = 20;

    /// <summary>M1: Workforce headcounts, role distribution, multi-role employees, account states, and unassigned staff.</summary>
    public async Task<ServiceResult<WorkforceStatisticsResponse>> GetWorkforceAsync(
        string? callerNationalId,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<WorkforceStatisticsResponse>.FromError(guardError);

        var stats = await db.Employees
            .AsNoTracking()
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Total = g.Count(),
                Doctors = g.Count(e => e.Doctor != null),
                Staff = g.Count(e => e.Staff != null),
                Admins = g.Count(e => e.Admin != null),
                MultiRole = g.Count(e =>
                    (e.Doctor != null ? 1 : 0) +
                    (e.Staff != null ? 1 : 0) +
                    (e.Admin != null ? 1 : 0) > 1),
                Active = g.Count(e => e.National.PersonAuth != null && e.National.PersonAuth.EmailConfirmed),
                Pending = g.Count(e =>
                    e.National.PersonAuth != null &&
                    e.National.PersonAuth.PasswordHash != null &&
                    !e.National.PersonAuth.EmailConfirmed),
                Deactivated = g.Count(e =>
                    e.National.PersonAuth != null &&
                    e.National.PersonAuth.PasswordHash == null &&
                    !e.National.PersonAuth.EmailConfirmed),
                AlsoPatients = g.Count(e => e.National.Patient != null),
                NoDept = g.Count(e => e.DeptId == null)
            })
            .FirstOrDefaultAsync(ct);

        return ServiceResult<WorkforceStatisticsResponse>.Ok(new WorkforceStatisticsResponse(
            "Workforce Overview",
            DateTime.UtcNow,
            stats?.Total ?? 0,
            stats?.Doctors ?? 0,
            stats?.Staff ?? 0,
            stats?.Admins ?? 0,
            stats?.MultiRole ?? 0,
            stats?.Active ?? 0,
            stats?.Pending ?? 0,
            stats?.Deactivated ?? 0,
            stats?.AlsoPatients ?? 0,
            stats?.NoDept ?? 0));
    }

    /// <summary>M2: Employee salary statistics overall and per role, plus doctor consultation fee bounds.</summary>
    public async Task<ServiceResult<SalaryStatisticsResponse>> GetSalariesAsync(
        string? callerNationalId,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<SalaryStatisticsResponse>.FromError(guardError);

        var overall = await AggregateSalariesAsync(db.Employees.AsNoTracking(), ct);
        var doctors = await AggregateSalariesAsync(db.Employees.AsNoTracking().Where(e => e.Doctor != null), ct);
        var staff = await AggregateSalariesAsync(db.Employees.AsNoTracking().Where(e => e.Staff != null), ct);
        var admins = await AggregateSalariesAsync(db.Employees.AsNoTracking().Where(e => e.Admin != null), ct);

        var feeRow = await db.Doctors
            .AsNoTracking()
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Count = g.Count(),
                Min = g.Min(d => d.ConsultationFee),
                Max = g.Max(d => d.ConsultationFee),
                Avg = g.Average(d => (double)d.ConsultationFee)
            })
            .FirstOrDefaultAsync(ct);

        var feeStats = feeRow is null
            ? new ConsultationFeeStats(0, null, null, null)
            : new ConsultationFeeStats(feeRow.Count, feeRow.Min, feeRow.Max, Math.Round((decimal)feeRow.Avg, 2));

        return ServiceResult<SalaryStatisticsResponse>.Ok(new SalaryStatisticsResponse(
            "Salaries & Consultation Fees",
            DateTime.UtcNow,
            overall,
            doctors,
            staff,
            admins,
            feeStats));
    }

    /// <summary>M3: Patient demographics, registration source, insurance coverage, allergies, wearables, and age stats.</summary>
    public async Task<ServiceResult<PatientStatisticsResponse>> GetPatientsAsync(
        string? callerNationalId,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<PatientStatisticsResponse>.FromError(guardError);

        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        var summary = await db.Patients
            .AsNoTracking()
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Total = g.Count(),
                SelfReg = g.Count(p => p.RegisteredBy == null),
                StaffReg = g.Count(p => p.RegisteredBy != null),
                Insured = g.Count(p => p.CompanyId != null),
                Uninsured = g.Count(p => p.CompanyId == null),
                Expired = g.Count(p => p.CompanyId != null && p.ExpiryDate != null && p.ExpiryDate < today),
                WithAllergies = g.Count(p => p.PatientAllergies.Any()),
                WithWearable = g.Count(p => p.DeviceAssignments.Any(da => da.ReturnedDate == null)),
                MinAge = g.Min(p =>
                    EF.Functions.DateDiffYear(p.National.BirthDate, today) -
                    (p.National.BirthDate.Month > today.Month ||
                     (p.National.BirthDate.Month == today.Month && p.National.BirthDate.Day > today.Day) ? 1 : 0)),
                MaxAge = g.Max(p =>
                    EF.Functions.DateDiffYear(p.National.BirthDate, today) -
                    (p.National.BirthDate.Month > today.Month ||
                     (p.National.BirthDate.Month == today.Month && p.National.BirthDate.Day > today.Day) ? 1 : 0)),
                AvgAge = g.Average(p => (double)(
                    EF.Functions.DateDiffYear(p.National.BirthDate, today) -
                    (p.National.BirthDate.Month > today.Month ||
                     (p.National.BirthDate.Month == today.Month && p.National.BirthDate.Day > today.Day) ? 1 : 0)))
            })
            .FirstOrDefaultAsync(ct);

        var byGender = await db.Patients
            .AsNoTracking()
            .GroupBy(p => p.National.Gender)
            .Select(g => new NamedCountItem(g.Key, g.Count()))
            .OrderByDescending(x => x.Count)
            .ToListAsync(ct);

        return ServiceResult<PatientStatisticsResponse>.Ok(new PatientStatisticsResponse(
            "Patient Demographics & Coverage",
            DateTime.UtcNow,
            summary?.Total ?? 0,
            summary?.SelfReg ?? 0,
            summary?.StaffReg ?? 0,
            summary?.Insured ?? 0,
            summary?.Uninsured ?? 0,
            summary?.Expired ?? 0,
            summary?.WithAllergies ?? 0,
            summary?.WithWearable ?? 0,
            summary?.MinAge,
            summary?.MaxAge,
            summary is null ? null : Math.Round((decimal)summary.AvgAge, 2),
            byGender));
    }

    /// <summary>M4: Appointment volume, status rates, and doctor/patient workload averages over an optional date range.</summary>
    public async Task<ServiceResult<AppointmentStatisticsResponse>> GetAppointmentsAsync(
        string? callerNationalId,
        DateOnly? fromDate,
        DateOnly? toDate,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<AppointmentStatisticsResponse>.FromError(guardError);

        if (ValidateDateRange(fromDate, toDate) is { } rangeError)
            return ServiceResult<AppointmentStatisticsResponse>.ValidationFailed(rangeError);

        var q = db.Appointments.AsNoTracking();
        if (fromDate.HasValue) q = q.Where(a => a.AppointmentDate >= fromDate.Value);
        if (toDate.HasValue) q = q.Where(a => a.AppointmentDate <= toDate.Value);

        var byStatus = await q
            .GroupBy(a => a.ApptStatus)
            .Select(g => new NamedCountItem(g.Key, g.Count()))
            .OrderByDescending(x => x.Count)
            .ToListAsync(ct);

        var totals = await q
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Total = g.Count(),
                Completed = g.Count(a => a.ApptStatus == MediTrackConstants.AppointmentStatus.Completed),
                Cancelled = g.Count(a =>
                    a.ApptStatus == MediTrackConstants.AppointmentStatus.Cancelled ||
                    a.ApptStatus == MediTrackConstants.AppointmentStatus.Canceled),
                NoShow = g.Count(a => a.ApptStatus == MediTrackConstants.AppointmentStatus.NoShow),
                DistinctPatients = g.Select(a => a.PatientNationalId).Distinct().Count(),
                DistinctDoctors = g.Select(a => a.DoctorNationalId).Distinct().Count()
            })
            .FirstOrDefaultAsync(ct);

        var perDoctor = await q
            .GroupBy(a => a.DoctorNationalId)
            .Select(g => g.Count())
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Min = g.Min(),
                Max = g.Max(),
                Avg = g.Average(c => (double)c)
            })
            .FirstOrDefaultAsync(ct);

        var total = totals?.Total ?? 0;
        var distinctPatients = totals?.DistinctPatients ?? 0;

        return ServiceResult<AppointmentStatisticsResponse>.Ok(new AppointmentStatisticsResponse(
            "Appointment Statistics",
            DateTime.UtcNow,
            fromDate,
            toDate,
            total,
            byStatus,
            Pct(totals?.Completed ?? 0, total),
            Pct(totals?.Cancelled ?? 0, total),
            Pct(totals?.NoShow ?? 0, total),
            distinctPatients,
            totals?.DistinctDoctors ?? 0,
            perDoctor?.Min,
            perDoctor?.Max,
            perDoctor is null ? null : Math.Round((decimal)perDoctor.Avg, 2),
            distinctPatients == 0 ? null : Math.Round((decimal)total / distinctPatients, 2)));
    }

    /// <summary>M5: Gross billing totals (before insurance discount), collection status, and payment turnaround days.</summary>
    public async Task<ServiceResult<BillingStatisticsResponse>> GetBillingAsync(
        string? callerNationalId,
        DateOnly? fromDate,
        DateOnly? toDate,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<BillingStatisticsResponse>.FromError(guardError);

        if (ValidateDateRange(fromDate, toDate) is { } rangeError)
            return ServiceResult<BillingStatisticsResponse>.ValidationFailed(rangeError);

        var q = db.Invoices.AsNoTracking();
        if (fromDate.HasValue)
        {
            var start = fromDate.Value.ToDateTime(TimeOnly.MinValue);
            q = q.Where(i => i.IssueDate >= start);
        }
        if (toDate.HasValue)
        {
            var endExclusive = toDate.Value.AddDays(1).ToDateTime(TimeOnly.MinValue);
            q = q.Where(i => i.IssueDate < endExclusive);
        }

        var byStatus = await q
            .GroupBy(i => i.InvoiceStatus)
            .Select(g => new NamedCountItem(g.Key, g.Count()))
            .OrderByDescending(x => x.Count)
            .ToListAsync(ct);

        var projected = q.Select(i => new
        {
            i.InvoiceStatus,
            IsInsured = i.CompanyId != null,
            Gross = i.InvoiceLineItems.Sum(li => (decimal)li.Quantity * li.UnitPrice),
            DaysToPay = i.PaymentDate != null
                ? (int?)EF.Functions.DateDiffDay(i.IssueDate, i.PaymentDate.Value)
                : null
        });

        var agg = await projected
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Total = g.Count(),
                GrossTotal = g.Sum(x => x.Gross),
                MinGross = g.Min(x => x.Gross),
                MaxGross = g.Max(x => x.Gross),
                AvgGross = g.Average(x => x.Gross),
                GrossCollected = g.Where(x => x.InvoiceStatus == MediTrackConstants.InvoiceStatus.Paid).Sum(x => x.Gross),
                GrossOutstanding = g.Where(x =>
                        x.InvoiceStatus != MediTrackConstants.InvoiceStatus.Paid &&
                        x.InvoiceStatus != MediTrackConstants.InvoiceStatus.Cancelled &&
                        x.InvoiceStatus != MediTrackConstants.AppointmentStatus.Canceled)
                    .Sum(x => x.Gross),
                InsuredCount = g.Count(x => x.IsInsured),
                MinDays = g.Where(x => x.DaysToPay != null).Min(x => x.DaysToPay),
                MaxDays = g.Where(x => x.DaysToPay != null).Max(x => x.DaysToPay),
                AvgDays = g.Where(x => x.DaysToPay != null).Average(x => (double?)x.DaysToPay)
            })
            .FirstOrDefaultAsync(ct);

        return ServiceResult<BillingStatisticsResponse>.Ok(new BillingStatisticsResponse(
            "Billing & Collections (Gross)",
            DateTime.UtcNow,
            fromDate,
            toDate,
            agg?.Total ?? 0,
            byStatus,
            agg?.GrossTotal ?? 0m,
            agg?.MinGross,
            agg?.MaxGross,
            agg is null ? null : Math.Round(agg.AvgGross, 2),
            agg?.GrossCollected ?? 0m,
            agg?.GrossOutstanding ?? 0m,
            agg?.InsuredCount ?? 0,
            agg?.MinDays,
            agg?.MaxDays,
            agg?.AvgDays is null ? null : Math.Round((decimal)agg.AvgDays.Value, 2)));
    }

    /// <summary>M6: Inpatient admissions, active vs discharged counts, ambulance arrivals, bed occupancy, and length of stay.</summary>
    public async Task<ServiceResult<AdmissionStatisticsResponse>> GetAdmissionsAsync(
        string? callerNationalId,
        DateOnly? fromDate,
        DateOnly? toDate,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<AdmissionStatisticsResponse>.FromError(guardError);

        if (ValidateDateRange(fromDate, toDate) is { } rangeError)
            return ServiceResult<AdmissionStatisticsResponse>.ValidationFailed(rangeError);

        var q = db.Admissions.AsNoTracking();
        if (fromDate.HasValue)
        {
            var start = fromDate.Value.ToDateTime(TimeOnly.MinValue);
            q = q.Where(a => a.AdmissionDate >= start);
        }
        if (toDate.HasValue)
        {
            var endExclusive = toDate.Value.AddDays(1).ToDateTime(TimeOnly.MinValue);
            q = q.Where(a => a.AdmissionDate < endExclusive);
        }

        var agg = await q
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Total = g.Count(),
                Active = g.Count(a => a.DischargeDate == null),
                Discharged = g.Count(a => a.DischargeDate != null),
                ViaAmbulance = g.Count(a => a.DispatchId != null),
                OccupiedBeds = g.Count(a => a.DischargeDate == null && a.RoomBedNo != null),
                DistinctPatients = g.Select(a => a.PatientNationalId).Distinct().Count(),
                MinLos = g.Where(a => a.DischargeDate != null)
                    .Min(a => (int?)EF.Functions.DateDiffDay(a.AdmissionDate, a.DischargeDate!.Value)),
                MaxLos = g.Where(a => a.DischargeDate != null)
                    .Max(a => (int?)EF.Functions.DateDiffDay(a.AdmissionDate, a.DischargeDate!.Value)),
                AvgLos = g.Where(a => a.DischargeDate != null)
                    .Average(a => (double?)EF.Functions.DateDiffDay(a.AdmissionDate, a.DischargeDate!.Value))
            })
            .FirstOrDefaultAsync(ct);

        var total = agg?.Total ?? 0;
        var distinctPatients = agg?.DistinctPatients ?? 0;

        return ServiceResult<AdmissionStatisticsResponse>.Ok(new AdmissionStatisticsResponse(
            "Inpatient Admissions & Length of Stay",
            DateTime.UtcNow,
            fromDate,
            toDate,
            total,
            agg?.Active ?? 0,
            agg?.Discharged ?? 0,
            agg?.ViaAmbulance ?? 0,
            agg?.MinLos,
            agg?.MaxLos,
            agg?.AvgLos is null ? null : Math.Round((decimal)agg.AvgLos.Value, 2),
            agg?.OccupiedBeds ?? 0,
            distinctPatients == 0 ? null : Math.Round((decimal)total / distinctPatients, 2)));
    }

    /// <summary>M7: Surgery volume, status breakdown, cancellation rate, duration minutes, and OR utilization average.</summary>
    public async Task<ServiceResult<SurgeryStatisticsResponse>> GetSurgeriesAsync(
        string? callerNationalId,
        DateOnly? fromDate,
        DateOnly? toDate,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<SurgeryStatisticsResponse>.FromError(guardError);

        if (ValidateDateRange(fromDate, toDate) is { } rangeError)
            return ServiceResult<SurgeryStatisticsResponse>.ValidationFailed(rangeError);

        var q = db.Surgeries.AsNoTracking();
        if (fromDate.HasValue)
        {
            var start = fromDate.Value.ToDateTime(TimeOnly.MinValue);
            q = q.Where(s => s.StartDatetime >= start);
        }
        if (toDate.HasValue)
        {
            var endExclusive = toDate.Value.AddDays(1).ToDateTime(TimeOnly.MinValue);
            q = q.Where(s => s.StartDatetime < endExclusive);
        }

        var byStatus = await q
            .GroupBy(s => s.SurgeryStatus)
            .Select(g => new NamedCountItem(g.Key, g.Count()))
            .OrderByDescending(x => x.Count)
            .ToListAsync(ct);

        var agg = await q
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Total = g.Count(),
                Cancelled = g.Count(s =>
                    s.SurgeryStatus == MediTrackConstants.SurgeryStatus.Cancelled ||
                    s.SurgeryStatus == MediTrackConstants.SurgeryStatus.Canceled),
                MinMinutes = g.Min(s => EF.Functions.DateDiffMinute(s.StartDatetime, s.EndDatetime)),
                MaxMinutes = g.Max(s => EF.Functions.DateDiffMinute(s.StartDatetime, s.EndDatetime)),
                AvgMinutes = g.Average(s => (double)EF.Functions.DateDiffMinute(s.StartDatetime, s.EndDatetime)),
                DistinctDoctors = g.Select(s => s.DoctorNationalId).Distinct().Count(),
                DistinctPatients = g.Select(s => s.PatientNationalId).Distinct().Count(),
                DistinctOrs = g.Select(s => s.OrId).Distinct().Count()
            })
            .FirstOrDefaultAsync(ct);

        var totalOrs = await db.OperatingRooms.AsNoTracking().CountAsync(ct);
        var total = agg?.Total ?? 0;

        return ServiceResult<SurgeryStatisticsResponse>.Ok(new SurgeryStatisticsResponse(
            "Surgery & Operating Room Usage",
            DateTime.UtcNow,
            fromDate,
            toDate,
            total,
            byStatus,
            Pct(agg?.Cancelled ?? 0, total),
            agg?.MinMinutes,
            agg?.MaxMinutes,
            agg is null ? null : Math.Round((decimal)agg.AvgMinutes, 2),
            agg?.DistinctDoctors ?? 0,
            agg?.DistinctPatients ?? 0,
            agg?.DistinctOrs ?? 0,
            totalOrs == 0 ? null : Math.Round((decimal)total / totalOrs, 2)));
    }

    /// <summary>M8: Prescriptions (filtered via Medical_record.Record_date), test orders, turnaround hours, and test catalog prices.</summary>
    public async Task<ServiceResult<PharmacyAndLabStatisticsResponse>> GetPharmacyAndLabAsync(
        string? callerNationalId,
        DateOnly? fromDate,
        DateOnly? toDate,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<PharmacyAndLabStatisticsResponse>.FromError(guardError);

        if (ValidateDateRange(fromDate, toDate) is { } rangeError)
            return ServiceResult<PharmacyAndLabStatisticsResponse>.ValidationFailed(rangeError);

        var rxQuery = db.Prescriptions.AsNoTracking();
        var testQuery = db.TestOrders.AsNoTracking();

        if (fromDate.HasValue)
        {
            var start = fromDate.Value.ToDateTime(TimeOnly.MinValue);
            rxQuery = rxQuery.Where(p => p.Record.RecordDate >= start);
            testQuery = testQuery.Where(t => t.OrderDate >= start);
        }
        if (toDate.HasValue)
        {
            var endExclusive = toDate.Value.AddDays(1).ToDateTime(TimeOnly.MinValue);
            rxQuery = rxQuery.Where(p => p.Record.RecordDate < endExclusive);
            testQuery = testQuery.Where(t => t.OrderDate < endExclusive);
        }

        var rxByStatus = await rxQuery
            .GroupBy(p => p.RxStatus)
            .Select(g => new NamedCountItem(g.Key, g.Count()))
            .OrderByDescending(x => x.Count)
            .ToListAsync(ct);

        var rxAgg = await rxQuery
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Total = g.Count(),
                Dispensed = g.Count(p => p.RxStatus == MediTrackConstants.PrescriptionStatus.Dispensed),
                MinQty = g.Min(p => p.Quantity),
                MaxQty = g.Max(p => p.Quantity),
                AvgQty = g.Average(p => (double)p.Quantity)
            })
            .FirstOrDefaultAsync(ct);

        var testByStatus = await testQuery
            .GroupBy(t => t.OrderStatus)
            .Select(g => new NamedCountItem(g.Key, g.Count()))
            .OrderByDescending(x => x.Count)
            .ToListAsync(ct);

        var testAgg = await testQuery
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Total = g.Count(),
                Completed = g.Count(t => t.OrderStatus == MediTrackConstants.TestOrderStatus.Completed),
                MinTurnaround = g.Where(t => t.ResultUploadDate != null)
                    .Min(t => (int?)EF.Functions.DateDiffHour(t.OrderDate, t.ResultUploadDate!.Value)),
                MaxTurnaround = g.Where(t => t.ResultUploadDate != null)
                    .Max(t => (int?)EF.Functions.DateDiffHour(t.OrderDate, t.ResultUploadDate!.Value)),
                AvgTurnaround = g.Where(t => t.ResultUploadDate != null)
                    .Average(t => (double?)EF.Functions.DateDiffHour(t.OrderDate, t.ResultUploadDate!.Value))
            })
            .FirstOrDefaultAsync(ct);

        var catalogAgg = await db.DiagnosticTests
            .AsNoTracking()
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Count = g.Count(),
                MinPrice = g.Min(d => d.Price),
                MaxPrice = g.Max(d => d.Price),
                AvgPrice = g.Average(d => d.Price)
            })
            .FirstOrDefaultAsync(ct);

        var rxTotal = rxAgg?.Total ?? 0;
        var testTotal = testAgg?.Total ?? 0;

        return ServiceResult<PharmacyAndLabStatisticsResponse>.Ok(new PharmacyAndLabStatisticsResponse(
            "Pharmacy & Diagnostic Lab Statistics",
            DateTime.UtcNow,
            fromDate,
            toDate,
            rxTotal,
            rxByStatus,
            Pct(rxAgg?.Dispensed ?? 0, rxTotal),
            rxAgg?.MinQty,
            rxAgg?.MaxQty,
            rxAgg is null ? null : Math.Round((decimal)rxAgg.AvgQty, 2),
            testTotal,
            testByStatus,
            Pct(testAgg?.Completed ?? 0, testTotal),
            testAgg?.MinTurnaround,
            testAgg?.MaxTurnaround,
            testAgg?.AvgTurnaround is null ? null : Math.Round((decimal)testAgg.AvgTurnaround.Value, 2),
            catalogAgg?.Count ?? 0,
            catalogAgg?.MinPrice,
            catalogAgg?.MaxPrice,
            catalogAgg is null ? null : Math.Round(catalogAgg.AvgPrice, 2)));
    }

    /// <summary>M9: Telemetry vital bounds, clinical alert severity/status & ack latency, and ambulance dispatch latency.</summary>
    public async Task<ServiceResult<EmergencyTelemetryStatisticsResponse>> GetEmergencyTelemetryAsync(
        string? callerNationalId,
        DateOnly? fromDate,
        DateOnly? toDate,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<EmergencyTelemetryStatisticsResponse>.FromError(guardError);

        if (ValidateDateRange(fromDate, toDate) is { } rangeError)
            return ServiceResult<EmergencyTelemetryStatisticsResponse>.ValidationFailed(rangeError);

        var readingQuery = db.TelemetryReadings.AsNoTracking();
        var alertQuery = db.ClinicalAlerts.AsNoTracking();
        var dispatchQuery = db.AmbulanceDispatches.AsNoTracking();

        if (fromDate.HasValue)
        {
            var start = fromDate.Value.ToDateTime(TimeOnly.MinValue);
            readingQuery = readingQuery.Where(r => r.ReadingTime >= start);
            alertQuery = alertQuery.Where(a => a.TriggeredAt >= start);
            dispatchQuery = dispatchQuery.Where(d => d.DispatchTime >= start);
        }
        if (toDate.HasValue)
        {
            var endExclusive = toDate.Value.AddDays(1).ToDateTime(TimeOnly.MinValue);
            readingQuery = readingQuery.Where(r => r.ReadingTime < endExclusive);
            alertQuery = alertQuery.Where(a => a.TriggeredAt < endExclusive);
            dispatchQuery = dispatchQuery.Where(d => d.DispatchTime < endExclusive);
        }

        var readingAgg = await readingQuery
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Count = g.Count(),
                MinHr = g.Where(r => r.HeartRateBpm != null).Min(r => r.HeartRateBpm),
                MaxHr = g.Where(r => r.HeartRateBpm != null).Max(r => r.HeartRateBpm),
                AvgHr = g.Where(r => r.HeartRateBpm != null).Average(r => (double?)r.HeartRateBpm),
                MinSpo2 = g.Where(r => r.SpO2Percentage != null).Min(r => r.SpO2Percentage),
                MaxSpo2 = g.Where(r => r.SpO2Percentage != null).Max(r => r.SpO2Percentage),
                AvgSpo2 = g.Where(r => r.SpO2Percentage != null).Average(r => r.SpO2Percentage)
            })
            .FirstOrDefaultAsync(ct);

        var alertsBySeverity = await alertQuery
            .GroupBy(a => a.SeverityLevel)
            .Select(g => new NamedCountItem(g.Key, g.Count()))
            .OrderByDescending(x => x.Count)
            .ToListAsync(ct);

        var alertsByStatus = await alertQuery
            .GroupBy(a => a.AlertStatus)
            .Select(g => new NamedCountItem(g.Key, g.Count()))
            .OrderByDescending(x => x.Count)
            .ToListAsync(ct);

        var alertAgg = await alertQuery
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Total = g.Count(),
                Open = g.Count(a => a.AlertStatus == MediTrackConstants.AlertStatus.Open),
                MinAck = g.Where(a => a.AckTime != null)
                    .Min(a => (int?)EF.Functions.DateDiffMinute(a.TriggeredAt, a.AckTime!.Value)),
                MaxAck = g.Where(a => a.AckTime != null)
                    .Max(a => (int?)EF.Functions.DateDiffMinute(a.TriggeredAt, a.AckTime!.Value)),
                AvgAck = g.Where(a => a.AckTime != null)
                    .Average(a => (double?)EF.Functions.DateDiffMinute(a.TriggeredAt, a.AckTime!.Value))
            })
            .FirstOrDefaultAsync(ct);

        var dispatchesByStatus = await dispatchQuery
            .GroupBy(d => d.DispatchStatus)
            .Select(g => new NamedCountItem(g.Key, g.Count()))
            .OrderByDescending(x => x.Count)
            .ToListAsync(ct);

        var dispatchAgg = await dispatchQuery
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Total = g.Count(),
                AvgAlertToDispatch = g.Average(d => (double?)EF.Functions.DateDiffMinute(d.Alert.TriggeredAt, d.DispatchTime))
            })
            .FirstOrDefaultAsync(ct);

        return ServiceResult<EmergencyTelemetryStatisticsResponse>.Ok(new EmergencyTelemetryStatisticsResponse(
            "Emergency, Clinical Alerts & Telemetry",
            DateTime.UtcNow,
            fromDate,
            toDate,
            readingAgg?.Count ?? 0,
            readingAgg?.MinHr,
            readingAgg?.MaxHr,
            readingAgg?.AvgHr is null ? null : Math.Round((decimal)readingAgg.AvgHr.Value, 2),
            readingAgg?.MinSpo2,
            readingAgg?.MaxSpo2,
            readingAgg?.AvgSpo2 is null ? null : Math.Round((decimal)readingAgg.AvgSpo2.Value, 2),
            alertAgg?.Total ?? 0,
            alertsBySeverity,
            alertsByStatus,
            alertAgg?.Open ?? 0,
            alertAgg?.MinAck,
            alertAgg?.MaxAck,
            alertAgg?.AvgAck is null ? null : Math.Round((decimal)alertAgg.AvgAck.Value, 2),
            dispatchAgg?.Total ?? 0,
            dispatchesByStatus,
            dispatchAgg?.AvgAlertToDispatch is null ? null : Math.Round((decimal)dispatchAgg.AvgAlertToDispatch.Value, 2)));
    }

    /// <summary>M10: Hospital facilities, department staffing, operating rooms, wearable fleet, and insurance partners.</summary>
    public async Task<ServiceResult<FacilityStatisticsResponse>> GetFacilitiesAsync(
        string? callerNationalId,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<FacilityStatisticsResponse>.FromError(guardError);

        var deptAgg = await db.Departments
            .AsNoTracking()
            .Select(d => d.Employees.Count)
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Total = g.Count(),
                MinEmp = g.Min(),
                MaxEmp = g.Max(),
                AvgEmp = g.Average(c => (double)c),
                EmptyDepts = g.Count(c => c == 0)
            })
            .FirstOrDefaultAsync(ct);

        var orByStatus = await db.OperatingRooms
            .AsNoTracking()
            .GroupBy(o => o.OrStatus)
            .Select(g => new NamedCountItem(g.Key, g.Count()))
            .OrderByDescending(x => x.Count)
            .ToListAsync(ct);

        var wearablesByStatus = await db.WearableDevices
            .AsNoTracking()
            .GroupBy(w => w.DeviceStatus)
            .Select(g => new NamedCountItem(g.Key, g.Count()))
            .OrderByDescending(x => x.Count)
            .ToListAsync(ct);

        var wearableAgg = await db.WearableDevices
            .AsNoTracking()
            .GroupBy(_ => 1)
            .Select(g => new
            {
                MinBattery = g.Min(w => w.BatteryLevel),
                MaxBattery = g.Max(w => w.BatteryLevel),
                AvgBattery = g.Average(w => (double)w.BatteryLevel),
                LowBattery = g.Count(w => w.BatteryLevel < LowBatteryThreshold)
            })
            .FirstOrDefaultAsync(ct);

        var insAgg = await db.InsuranceCompanies
            .AsNoTracking()
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Count = g.Count(),
                MinDisc = g.Min(c => c.DiscountPercentage),
                MaxDisc = g.Max(c => c.DiscountPercentage),
                AvgDisc = g.Average(c => c.DiscountPercentage),
                MinCov = g.Min(c => c.CoverageLimit),
                MaxCov = g.Max(c => c.CoverageLimit),
                AvgCov = g.Average(c => c.CoverageLimit),
                MaxPatients = g.Max(c => c.Patients.Count)
            })
            .FirstOrDefaultAsync(ct);

        return ServiceResult<FacilityStatisticsResponse>.Ok(new FacilityStatisticsResponse(
            "Hospital Facilities, Wearables & Insurance Partners",
            DateTime.UtcNow,
            deptAgg?.Total ?? 0,
            deptAgg?.MinEmp,
            deptAgg?.MaxEmp,
            deptAgg is null ? null : Math.Round((decimal)deptAgg.AvgEmp, 2),
            deptAgg?.EmptyDepts ?? 0,
            orByStatus,
            wearablesByStatus,
            wearableAgg?.MinBattery,
            wearableAgg?.MaxBattery,
            wearableAgg is null ? null : Math.Round((decimal)wearableAgg.AvgBattery, 2),
            wearableAgg?.LowBattery ?? 0,
            insAgg?.Count ?? 0,
            insAgg?.MinDisc,
            insAgg?.MaxDisc,
            insAgg is null ? null : Math.Round(insAgg.AvgDisc, 2),
            insAgg?.MinCov,
            insAgg?.MaxCov,
            insAgg is null ? null : Math.Round(insAgg.AvgCov, 2),
            insAgg?.MaxPatients ?? 0));
    }

    private static async Task<SalaryStatsGroup> AggregateSalariesAsync(
        IQueryable<Employee> query,
        CancellationToken ct)
    {
        var row = await query
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Count = g.Count(),
                Min = g.Min(e => e.Salary),
                Max = g.Max(e => e.Salary),
                Avg = g.Average(e => (double)e.Salary),
                Sum = g.Sum(e => (long)e.Salary)
            })
            .FirstOrDefaultAsync(ct);

        return row is null
            ? new SalaryStatsGroup(0, null, null, null, 0)
            : new SalaryStatsGroup(row.Count, row.Min, row.Max, Math.Round((decimal)row.Avg, 2), row.Sum);
    }

    internal static string? ValidateDateRange(DateOnly? fromDate, DateOnly? toDate) =>
        fromDate.HasValue && toDate.HasValue && toDate.Value < fromDate.Value
            ? "toDate cannot be earlier than fromDate."
            : null;

    internal static decimal? Pct(int numerator, int denominator) =>
        denominator == 0 ? null : Math.Round((decimal)numerator * 100m / denominator, 2);
}

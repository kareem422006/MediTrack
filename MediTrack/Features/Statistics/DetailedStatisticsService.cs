using System.Globalization;
using MediTrack.Common.Constants;
using MediTrack.Common.Dtos;
using MediTrack.Common.Helpers;
using MediTrack.Common.Results;
using MediTrack.Data;
using MediTrack.Features.Auth;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Features.Statistics;

/// <summary>
/// Read-only admin service computing the 5 detailed tabular statistics reports (D1-D5 + D1 drill-down)
/// with sort-column whitelisting, paging, and full-filter totals.
/// </summary>
public class DetailedStatisticsService(AppDbContext db, AccountGuardService guard)
{
    private static readonly string[] D1SortCols =
    [
        nameof(AdminsCreatedByAdminRow.AdminNationalId),
        nameof(AdminsCreatedByAdminRow.AdminName),
        nameof(AdminsCreatedByAdminRow.AdminsCreated),
        nameof(AdminsCreatedByAdminRow.ActiveCreated),
        nameof(AdminsCreatedByAdminRow.PendingConfirmationCreated),
        nameof(AdminsCreatedByAdminRow.DeactivatedCreated),
        nameof(AdminsCreatedByAdminRow.AvgSalaryOfCreated),
        nameof(AdminsCreatedByAdminRow.AlsoDoctorCount),
        nameof(AdminsCreatedByAdminRow.AlsoStaffCount)
    ];

    private static readonly string[] D1DrillSortCols =
    [
        nameof(CreatedAdminDetailRow.NationalId),
        nameof(CreatedAdminDetailRow.FullName),
        nameof(CreatedAdminDetailRow.HireDate),
        nameof(CreatedAdminDetailRow.Salary),
        nameof(CreatedAdminDetailRow.DeptName),
        nameof(CreatedAdminDetailRow.AlsoDoctor),
        nameof(CreatedAdminDetailRow.AlsoStaff),
        nameof(CreatedAdminDetailRow.AccountState)
    ];

    private static readonly string[] D2SortCols =
    [
        nameof(DepartmentWorkloadRow.DeptId),
        nameof(DepartmentWorkloadRow.DeptName),
        nameof(DepartmentWorkloadRow.HeadDoctorName),
        nameof(DepartmentWorkloadRow.Employees),
        nameof(DepartmentWorkloadRow.Doctors),
        nameof(DepartmentWorkloadRow.Staff),
        nameof(DepartmentWorkloadRow.AvgSalary),
        nameof(DepartmentWorkloadRow.OperatingRooms),
        nameof(DepartmentWorkloadRow.Surgeries),
        nameof(DepartmentWorkloadRow.Appointments),
        nameof(DepartmentWorkloadRow.ActiveAdmissions)
    ];

    private static readonly string[] D3SortCols =
    [
        nameof(DoctorPerformanceRow.DoctorNationalId),
        nameof(DoctorPerformanceRow.DoctorName),
        nameof(DoctorPerformanceRow.Specialization),
        nameof(DoctorPerformanceRow.DeptName),
        nameof(DoctorPerformanceRow.ConsultationFee),
        nameof(DoctorPerformanceRow.Appointments),
        nameof(DoctorPerformanceRow.Completed),
        nameof(DoctorPerformanceRow.Cancelled),
        nameof(DoctorPerformanceRow.NoShow),
        nameof(DoctorPerformanceRow.CompletionRatePct),
        nameof(DoctorPerformanceRow.DistinctPatients),
        nameof(DoctorPerformanceRow.Surgeries),
        nameof(DoctorPerformanceRow.MedicalRecords),
        nameof(DoctorPerformanceRow.Prescriptions),
        nameof(DoctorPerformanceRow.EstimatedRevenue)
    ];

    private static readonly string[] D4SortCols =
    [
        nameof(AppointmentsOverTimeRow.Period),
        nameof(AppointmentsOverTimeRow.Total),
        nameof(AppointmentsOverTimeRow.Scheduled),
        nameof(AppointmentsOverTimeRow.CheckedIn),
        nameof(AppointmentsOverTimeRow.Completed),
        nameof(AppointmentsOverTimeRow.Cancelled),
        nameof(AppointmentsOverTimeRow.NoShow),
        nameof(AppointmentsOverTimeRow.CompletionRatePct)
    ];

    private static readonly string[] D5SortCols =
    [
        nameof(BillingBreakdownRow.GroupKey),
        nameof(BillingBreakdownRow.Invoices),
        nameof(BillingBreakdownRow.Patients),
        nameof(BillingBreakdownRow.GrossBilled),
        nameof(BillingBreakdownRow.AvgGrossPerInvoice),
        nameof(BillingBreakdownRow.MaxGrossInvoice),
        nameof(BillingBreakdownRow.PaidCount),
        nameof(BillingBreakdownRow.OutstandingCount),
        nameof(BillingBreakdownRow.GrossCollected),
        nameof(BillingBreakdownRow.GrossOutstanding)
    ];

    /// <summary>
    /// D1: Admins grouped by creating admin (Admin.Created_By). Covers admins only because Doctors and Staff have no creator column.
    /// </summary>
    public async Task<ServiceResult<DetailedReportResponse<AdminsCreatedByAdminRow>>> GetAdminsCreatedByAdminAsync(
        string? callerNationalId,
        DetailedReportQuery query,
        string? search,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<DetailedReportResponse<AdminsCreatedByAdminRow>>.FromError(guardError);

        if (!TryResolveSort(query.SortBy, nameof(AdminsCreatedByAdminRow.AdminsCreated), query.SortDir, "desc", D1SortCols,
                out var sortBy, out var sortDir, out var sortError))
        {
            return ServiceResult<DetailedReportResponse<AdminsCreatedByAdminRow>>.ValidationFailed(sortError!);
        }

        var grouped = await db.Admins
            .AsNoTracking()
            .GroupBy(a => a.CreatedBy)
            .Select(g => new
            {
                CreatedBy = g.Key,
                Count = g.Count(),
                Active = g.Count(a => a.National.National.PersonAuth != null && a.National.National.PersonAuth.EmailConfirmed),
                Pending = g.Count(a =>
                    a.National.National.PersonAuth != null &&
                    a.National.National.PersonAuth.PasswordHash != null &&
                    !a.National.National.PersonAuth.EmailConfirmed),
                Deactivated = g.Count(a =>
                    a.National.National.PersonAuth != null &&
                    a.National.National.PersonAuth.PasswordHash == null &&
                    !a.National.National.PersonAuth.EmailConfirmed),
                AvgSalary = g.Average(a => (double)a.National.Salary),
                AlsoDoctor = g.Count(a => a.National.Doctor != null),
                AlsoStaff = g.Count(a => a.National.Staff != null)
            })
            .ToListAsync(ct);

        var creatorIds = grouped
            .Where(x => x.CreatedBy != null)
            .Select(x => x.CreatedBy!)
            .Distinct()
            .ToList();

        var creatorNames = await db.People
            .AsNoTracking()
            .Where(p => creatorIds.Contains(p.NationalId))
            .Select(p => new { p.NationalId, p.FirstName, p.MiddleName, p.LastName })
            .ToDictionaryAsync(
                p => p.NationalId,
                p => DomainHelpers.BuildFullName(p.FirstName, p.MiddleName, p.LastName),
                ct);

        var rows = grouped.Select(x => new AdminsCreatedByAdminRow(
            x.CreatedBy,
            x.CreatedBy is null
                ? "Unknown / system (first admin or legacy)"
                : creatorNames.GetValueOrDefault(x.CreatedBy, x.CreatedBy),
            x.Count,
            x.Active,
            x.Pending,
            x.Deactivated,
            Math.Round((decimal)x.AvgSalary, 2),
            x.AlsoDoctor,
            x.AlsoStaff)).ToList();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            rows = rows.Where(r =>
                    (r.AdminNationalId != null && r.AdminNationalId.Contains(term, StringComparison.OrdinalIgnoreCase)) ||
                    r.AdminName.Contains(term, StringComparison.OrdinalIgnoreCase))
                .ToList();
        }

        var totals = rows.Count == 0
            ? null
            : new AdminsCreatedByAdminRow(
                null,
                "Total",
                rows.Sum(r => r.AdminsCreated),
                rows.Sum(r => r.ActiveCreated),
                rows.Sum(r => r.PendingConfirmationCreated),
                rows.Sum(r => r.DeactivatedCreated),
                rows.Where(r => r.AvgSalaryOfCreated.HasValue).Select(r => r.AvgSalaryOfCreated!.Value) is var salaries && salaries.Any()
                    ? Math.Round(rows.Sum(r => (r.AvgSalaryOfCreated ?? 0m) * r.AdminsCreated) / Math.Max(1, rows.Sum(r => r.AdminsCreated)), 2)
                    : null,
                rows.Sum(r => r.AlsoDoctorCount),
                rows.Sum(r => r.AlsoStaffCount));

        var sorted = ApplySort(rows, sortBy, sortDir == "desc", (r, col) => col switch
        {
            nameof(AdminsCreatedByAdminRow.AdminNationalId) => r.AdminNationalId ?? string.Empty,
            nameof(AdminsCreatedByAdminRow.AdminName) => r.AdminName,
            nameof(AdminsCreatedByAdminRow.AdminsCreated) => r.AdminsCreated,
            nameof(AdminsCreatedByAdminRow.ActiveCreated) => r.ActiveCreated,
            nameof(AdminsCreatedByAdminRow.PendingConfirmationCreated) => r.PendingConfirmationCreated,
            nameof(AdminsCreatedByAdminRow.DeactivatedCreated) => r.DeactivatedCreated,
            nameof(AdminsCreatedByAdminRow.AvgSalaryOfCreated) => r.AvgSalaryOfCreated,
            nameof(AdminsCreatedByAdminRow.AlsoDoctorCount) => r.AlsoDoctorCount,
            nameof(AdminsCreatedByAdminRow.AlsoStaffCount) => r.AlsoStaffCount,
            _ => r.AdminsCreated
        });

        var paged = PageRows(sorted, query.Page, query.PageSize);

        return ServiceResult<DetailedReportResponse<AdminsCreatedByAdminRow>>.Ok(
            new DetailedReportResponse<AdminsCreatedByAdminRow>(
                "Admins Created by Admin (Admins Only; Doctors and Staff have no creator column)",
                "creator",
                sortBy,
                sortDir,
                DateTime.UtcNow,
                null,
                null,
                paged,
                totals));
    }

    /// <summary>
    /// D1 drill-down: Lists each admin created by a specific admin (or "unknown" for NULL Created_By).
    /// </summary>
    public async Task<ServiceResult<DetailedReportResponse<CreatedAdminDetailRow>>> GetAdminsCreatedBySpecificAdminAsync(
        string? callerNationalId,
        string adminNationalId,
        DetailedReportQuery query,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<DetailedReportResponse<CreatedAdminDetailRow>>.FromError(guardError);

        if (!TryResolveSort(query.SortBy, nameof(CreatedAdminDetailRow.HireDate), query.SortDir, "desc", D1DrillSortCols,
                out var sortBy, out var sortDir, out var sortError))
        {
            return ServiceResult<DetailedReportResponse<CreatedAdminDetailRow>>.ValidationFailed(sortError!);
        }

        var isUnknownBucket = string.Equals(adminNationalId, "unknown", StringComparison.OrdinalIgnoreCase)
            || string.Equals(adminNationalId, "null", StringComparison.OrdinalIgnoreCase);

        if (!isUnknownBucket)
        {
            var creatorExists = await db.Admins.AsNoTracking().AnyAsync(a => a.NationalId == adminNationalId, ct);
            if (!creatorExists)
                return ServiceResult<DetailedReportResponse<CreatedAdminDetailRow>>.NotFound("Admin not found.");
        }

        var raw = await db.Admins
            .AsNoTracking()
            .Where(a => isUnknownBucket ? a.CreatedBy == null : a.CreatedBy == adminNationalId)
            .Select(a => new
            {
                a.NationalId,
                a.National.National.FirstName,
                a.National.National.MiddleName,
                a.National.National.LastName,
                a.National.HireDate,
                a.National.Salary,
                DeptName = a.National.Dept != null ? a.National.Dept.DeptName : null,
                AlsoDoctor = a.National.Doctor != null,
                AlsoStaff = a.National.Staff != null,
                EmailConfirmed = a.National.National.PersonAuth != null && a.National.National.PersonAuth.EmailConfirmed,
                HasPassword = a.National.National.PersonAuth != null && a.National.National.PersonAuth.PasswordHash != null
            })
            .ToListAsync(ct);

        var rows = raw.Select(r => new CreatedAdminDetailRow(
            r.NationalId,
            DomainHelpers.BuildFullName(r.FirstName, r.MiddleName, r.LastName),
            r.HireDate,
            r.Salary,
            r.DeptName,
            r.AlsoDoctor,
            r.AlsoStaff,
            r.EmailConfirmed
                ? "Active"
                : r.HasPassword
                    ? "PendingEmailConfirmation"
                    : "Deactivated")).ToList();

        var sorted = ApplySort(rows, sortBy, sortDir == "desc", (r, col) => col switch
        {
            nameof(CreatedAdminDetailRow.NationalId) => r.NationalId,
            nameof(CreatedAdminDetailRow.FullName) => r.FullName,
            nameof(CreatedAdminDetailRow.HireDate) => r.HireDate,
            nameof(CreatedAdminDetailRow.Salary) => r.Salary,
            nameof(CreatedAdminDetailRow.DeptName) => r.DeptName ?? string.Empty,
            nameof(CreatedAdminDetailRow.AlsoDoctor) => r.AlsoDoctor,
            nameof(CreatedAdminDetailRow.AlsoStaff) => r.AlsoStaff,
            nameof(CreatedAdminDetailRow.AccountState) => r.AccountState,
            _ => r.HireDate
        });

        var paged = PageRows(sorted, query.Page, query.PageSize);

        return ServiceResult<DetailedReportResponse<CreatedAdminDetailRow>>.Ok(
            new DetailedReportResponse<CreatedAdminDetailRow>(
                $"Admins Created by {(isUnknownBucket ? "Unknown / system" : adminNationalId)}",
                adminNationalId,
                sortBy,
                sortDir,
                DateTime.UtcNow,
                null,
                null,
                paged,
                null));
    }

    /// <summary>D2: Department-level staffing, salaries, operating rooms, surgeries, appointments, and active admissions.</summary>
    public async Task<ServiceResult<DetailedReportResponse<DepartmentWorkloadRow>>> GetDepartmentWorkloadAsync(
        string? callerNationalId,
        DetailedReportQuery query,
        int? minEmployees,
        string? search,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<DetailedReportResponse<DepartmentWorkloadRow>>.FromError(guardError);

        if (!TryResolveSort(query.SortBy, nameof(DepartmentWorkloadRow.Employees), query.SortDir, "desc", D2SortCols,
                out var sortBy, out var sortDir, out var sortError))
        {
            return ServiceResult<DetailedReportResponse<DepartmentWorkloadRow>>.ValidationFailed(sortError!);
        }

        var raw = await db.Departments
            .AsNoTracking()
            .Select(d => new
            {
                d.DeptId,
                d.DeptName,
                HeadFirst = d.HeadNational.National.National.FirstName,
                HeadMiddle = d.HeadNational.National.National.MiddleName,
                HeadLast = d.HeadNational.National.National.LastName,
                Employees = d.Employees.Count,
                Doctors = d.Employees.Count(e => e.Doctor != null),
                Staff = d.Employees.Count(e => e.Staff != null),
                AvgSalary = d.Employees.Any() ? (double?)d.Employees.Average(e => (double)e.Salary) : null,
                OperatingRooms = d.OperatingRooms.Count,
                Surgeries = db.Surgeries.Count(s => s.DoctorNational.National.DeptId == d.DeptId),
                Appointments = db.Appointments.Count(a => a.DoctorNational.National.DeptId == d.DeptId),
                ActiveAdmissions = db.Admissions.Count(ad =>
                    ad.DischargeDate == null &&
                    ad.AdmittingDoctorNavigation.National.DeptId == d.DeptId)
            })
            .ToListAsync(ct);

        var rows = raw.Select(r => new DepartmentWorkloadRow(
            r.DeptId,
            r.DeptName,
            DomainHelpers.BuildFullName(r.HeadFirst, r.HeadMiddle, r.HeadLast),
            r.Employees,
            r.Doctors,
            r.Staff,
            r.AvgSalary is null ? null : Math.Round((decimal)r.AvgSalary.Value, 2),
            r.OperatingRooms,
            r.Surgeries,
            r.Appointments,
            r.ActiveAdmissions)).ToList();

        if (minEmployees.HasValue)
            rows = rows.Where(r => r.Employees >= minEmployees.Value).ToList();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            rows = rows.Where(r =>
                    r.DeptName.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                    r.HeadDoctorName.Contains(term, StringComparison.OrdinalIgnoreCase))
                .ToList();
        }

        var totalEmployees = rows.Sum(r => r.Employees);
        var totals = rows.Count == 0
            ? null
            : new DepartmentWorkloadRow(
                0,
                "Total",
                string.Empty,
                totalEmployees,
                rows.Sum(r => r.Doctors),
                rows.Sum(r => r.Staff),
                totalEmployees == 0
                    ? null
                    : Math.Round(rows.Sum(r => (r.AvgSalary ?? 0m) * r.Employees) / totalEmployees, 2),
                rows.Sum(r => r.OperatingRooms),
                rows.Sum(r => r.Surgeries),
                rows.Sum(r => r.Appointments),
                rows.Sum(r => r.ActiveAdmissions));

        var sorted = ApplySort(rows, sortBy, sortDir == "desc", (r, col) => col switch
        {
            nameof(DepartmentWorkloadRow.DeptId) => r.DeptId,
            nameof(DepartmentWorkloadRow.DeptName) => r.DeptName,
            nameof(DepartmentWorkloadRow.HeadDoctorName) => r.HeadDoctorName,
            nameof(DepartmentWorkloadRow.Employees) => r.Employees,
            nameof(DepartmentWorkloadRow.Doctors) => r.Doctors,
            nameof(DepartmentWorkloadRow.Staff) => r.Staff,
            nameof(DepartmentWorkloadRow.AvgSalary) => r.AvgSalary,
            nameof(DepartmentWorkloadRow.OperatingRooms) => r.OperatingRooms,
            nameof(DepartmentWorkloadRow.Surgeries) => r.Surgeries,
            nameof(DepartmentWorkloadRow.Appointments) => r.Appointments,
            nameof(DepartmentWorkloadRow.ActiveAdmissions) => r.ActiveAdmissions,
            _ => r.Employees
        });

        var paged = PageRows(sorted, query.Page, query.PageSize);

        return ServiceResult<DetailedReportResponse<DepartmentWorkloadRow>>.Ok(
            new DetailedReportResponse<DepartmentWorkloadRow>(
                "Department Workload & Staffing",
                "department",
                sortBy,
                sortDir,
                DateTime.UtcNow,
                null,
                null,
                paged,
                totals));
    }

    /// <summary>D3: Doctor-level clinical workload, appointment completion rates, and estimated consultation revenue.</summary>
    public async Task<ServiceResult<DetailedReportResponse<DoctorPerformanceRow>>> GetDoctorPerformanceAsync(
        string? callerNationalId,
        DetailedReportQuery query,
        int? deptId,
        string? specialization,
        string? search,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<DetailedReportResponse<DoctorPerformanceRow>>.FromError(guardError);

        if (ManagerialStatisticsService.ValidateDateRange(query.FromDate, query.ToDate) is { } rangeError)
            return ServiceResult<DetailedReportResponse<DoctorPerformanceRow>>.ValidationFailed(rangeError);

        if (!TryResolveSort(query.SortBy, nameof(DoctorPerformanceRow.Completed), query.SortDir, "desc", D3SortCols,
                out var sortBy, out var sortDir, out var sortError))
        {
            return ServiceResult<DetailedReportResponse<DoctorPerformanceRow>>.ValidationFailed(sortError!);
        }

        var docQuery = db.Doctors.AsNoTracking();
        if (deptId.HasValue)
            docQuery = docQuery.Where(d => d.National.DeptId == deptId.Value);
        if (!string.IsNullOrWhiteSpace(specialization))
        {
            var spec = specialization.Trim();
            docQuery = docQuery.Where(d => d.Specialization.Contains(spec));
        }

        var fromDate = query.FromDate;
        var toDate = query.ToDate;

        var raw = await docQuery
            .Select(d => new
            {
                d.NationalId,
                d.National.National.FirstName,
                d.National.National.MiddleName,
                d.National.National.LastName,
                d.Specialization,
                DeptName = d.National.Dept != null ? d.National.Dept.DeptName : null,
                d.ConsultationFee,
                Appointments = d.Appointments.Count(a =>
                    (!fromDate.HasValue || a.AppointmentDate >= fromDate.Value) &&
                    (!toDate.HasValue || a.AppointmentDate <= toDate.Value)),
                Completed = d.Appointments.Count(a =>
                    (!fromDate.HasValue || a.AppointmentDate >= fromDate.Value) &&
                    (!toDate.HasValue || a.AppointmentDate <= toDate.Value) &&
                    a.ApptStatus == MediTrackConstants.AppointmentStatus.Completed),
                Cancelled = d.Appointments.Count(a =>
                    (!fromDate.HasValue || a.AppointmentDate >= fromDate.Value) &&
                    (!toDate.HasValue || a.AppointmentDate <= toDate.Value) &&
                    (a.ApptStatus == MediTrackConstants.AppointmentStatus.Cancelled ||
                     a.ApptStatus == MediTrackConstants.AppointmentStatus.Canceled)),
                NoShow = d.Appointments.Count(a =>
                    (!fromDate.HasValue || a.AppointmentDate >= fromDate.Value) &&
                    (!toDate.HasValue || a.AppointmentDate <= toDate.Value) &&
                    a.ApptStatus == MediTrackConstants.AppointmentStatus.NoShow),
                DistinctPatients = d.Appointments
                    .Where(a =>
                        (!fromDate.HasValue || a.AppointmentDate >= fromDate.Value) &&
                        (!toDate.HasValue || a.AppointmentDate <= toDate.Value))
                    .Select(a => a.PatientNationalId)
                    .Distinct()
                    .Count(),
                Surgeries = d.Surgeries.Count,
                MedicalRecords = d.MedicalRecords.Count,
                Prescriptions = d.MedicalRecords.SelectMany(m => m.Prescriptions).Count()
            })
            .ToListAsync(ct);

        var rows = raw.Select(r => new DoctorPerformanceRow(
            r.NationalId,
            DomainHelpers.BuildFullName(r.FirstName, r.MiddleName, r.LastName),
            r.Specialization,
            r.DeptName,
            r.ConsultationFee,
            r.Appointments,
            r.Completed,
            r.Cancelled,
            r.NoShow,
            ManagerialStatisticsService.Pct(r.Completed, r.Appointments),
            r.DistinctPatients,
            r.Surgeries,
            r.MedicalRecords,
            r.Prescriptions,
            (decimal)r.Completed * r.ConsultationFee)).ToList();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            rows = rows.Where(r =>
                    r.DoctorNationalId.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                    r.DoctorName.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                    r.Specialization.Contains(term, StringComparison.OrdinalIgnoreCase))
                .ToList();
        }

        var totalAppts = rows.Sum(r => r.Appointments);
        var totalCompleted = rows.Sum(r => r.Completed);
        var totals = rows.Count == 0
            ? null
            : new DoctorPerformanceRow(
                string.Empty,
                "Total",
                string.Empty,
                null,
                0,
                totalAppts,
                totalCompleted,
                rows.Sum(r => r.Cancelled),
                rows.Sum(r => r.NoShow),
                ManagerialStatisticsService.Pct(totalCompleted, totalAppts),
                rows.Sum(r => r.DistinctPatients),
                rows.Sum(r => r.Surgeries),
                rows.Sum(r => r.MedicalRecords),
                rows.Sum(r => r.Prescriptions),
                rows.Sum(r => r.EstimatedRevenue));

        var sorted = ApplySort(rows, sortBy, sortDir == "desc", (r, col) => col switch
        {
            nameof(DoctorPerformanceRow.DoctorNationalId) => r.DoctorNationalId,
            nameof(DoctorPerformanceRow.DoctorName) => r.DoctorName,
            nameof(DoctorPerformanceRow.Specialization) => r.Specialization,
            nameof(DoctorPerformanceRow.DeptName) => r.DeptName ?? string.Empty,
            nameof(DoctorPerformanceRow.ConsultationFee) => r.ConsultationFee,
            nameof(DoctorPerformanceRow.Appointments) => r.Appointments,
            nameof(DoctorPerformanceRow.Completed) => r.Completed,
            nameof(DoctorPerformanceRow.Cancelled) => r.Cancelled,
            nameof(DoctorPerformanceRow.NoShow) => r.NoShow,
            nameof(DoctorPerformanceRow.CompletionRatePct) => r.CompletionRatePct,
            nameof(DoctorPerformanceRow.DistinctPatients) => r.DistinctPatients,
            nameof(DoctorPerformanceRow.Surgeries) => r.Surgeries,
            nameof(DoctorPerformanceRow.MedicalRecords) => r.MedicalRecords,
            nameof(DoctorPerformanceRow.Prescriptions) => r.Prescriptions,
            nameof(DoctorPerformanceRow.EstimatedRevenue) => r.EstimatedRevenue,
            _ => r.Completed
        });

        var paged = PageRows(sorted, query.Page, query.PageSize);

        return ServiceResult<DetailedReportResponse<DoctorPerformanceRow>>.Ok(
            new DetailedReportResponse<DoctorPerformanceRow>(
                "Doctor Clinical Performance",
                "doctor",
                sortBy,
                sortDir,
                DateTime.UtcNow,
                fromDate,
                toDate,
                paged,
                totals));
    }

    /// <summary>D4: Appointments grouped by day, week (starting Monday), or month over a bounded date window (default last 12 months, max 3 years).</summary>
    public async Task<ServiceResult<DetailedReportResponse<AppointmentsOverTimeRow>>> GetAppointmentsOverTimeAsync(
        string? callerNationalId,
        DetailedReportQuery query,
        string? groupBy,
        int? deptId,
        string? doctorNationalId,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<DetailedReportResponse<AppointmentsOverTimeRow>>.FromError(guardError);

        var normalizedGroupBy = string.IsNullOrWhiteSpace(groupBy) ? "month" : groupBy.Trim().ToLowerInvariant();
        if (normalizedGroupBy is not ("day" or "week" or "month"))
            return ServiceResult<DetailedReportResponse<AppointmentsOverTimeRow>>.ValidationFailed(
                $"Invalid groupBy '{groupBy}'. Allowed values: day, week, month.");

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var toDate = query.ToDate ?? today;
        var fromDate = query.FromDate ?? toDate.AddMonths(-12);

        if (toDate < fromDate)
            return ServiceResult<DetailedReportResponse<AppointmentsOverTimeRow>>.ValidationFailed(
                "toDate cannot be earlier than fromDate.");

        if (toDate > fromDate.AddYears(3))
            return ServiceResult<DetailedReportResponse<AppointmentsOverTimeRow>>.ValidationFailed(
                "Date range cannot exceed 3 years.");

        if (!TryResolveSort(query.SortBy, nameof(AppointmentsOverTimeRow.Period), query.SortDir, "desc", D4SortCols,
                out var sortBy, out var sortDir, out var sortError))
        {
            return ServiceResult<DetailedReportResponse<AppointmentsOverTimeRow>>.ValidationFailed(sortError!);
        }

        var q = db.Appointments
            .AsNoTracking()
            .Where(a => a.AppointmentDate >= fromDate && a.AppointmentDate <= toDate);

        if (deptId.HasValue)
            q = q.Where(a => a.DoctorNational.National.DeptId == deptId.Value);

        if (!string.IsNullOrWhiteSpace(doctorNationalId))
        {
            var docId = doctorNationalId.Trim();
            q = q.Where(a => a.DoctorNationalId == docId);
        }

        // Project only (AppointmentDate, ApptStatus) inside the bounded <= 3-year window so Monday-start week bucketing
        // can be computed consistently without relying on provider-specific ISO-week SQL translation.
        var items = await q
            .Select(a => new { a.AppointmentDate, a.ApptStatus })
            .ToListAsync(ct);

        var rows = items
            .GroupBy(x => FormatPeriodKey(x.AppointmentDate, normalizedGroupBy))
            .Select(g =>
            {
                var total = g.Count();
                var completed = g.Count(x => x.ApptStatus == MediTrackConstants.AppointmentStatus.Completed);
                return new AppointmentsOverTimeRow(
                    g.Key,
                    total,
                    g.Count(x => x.ApptStatus == MediTrackConstants.AppointmentStatus.Scheduled),
                    g.Count(x => x.ApptStatus == MediTrackConstants.AppointmentStatus.CheckedIn),
                    completed,
                    g.Count(x =>
                        x.ApptStatus == MediTrackConstants.AppointmentStatus.Cancelled ||
                        x.ApptStatus == MediTrackConstants.AppointmentStatus.Canceled),
                    g.Count(x => x.ApptStatus == MediTrackConstants.AppointmentStatus.NoShow),
                    ManagerialStatisticsService.Pct(completed, total));
            })
            .ToList();

        var totalAll = rows.Sum(r => r.Total);
        var completedAll = rows.Sum(r => r.Completed);
        var totals = rows.Count == 0
            ? null
            : new AppointmentsOverTimeRow(
                "Total",
                totalAll,
                rows.Sum(r => r.Scheduled),
                rows.Sum(r => r.CheckedIn),
                completedAll,
                rows.Sum(r => r.Cancelled),
                rows.Sum(r => r.NoShow),
                ManagerialStatisticsService.Pct(completedAll, totalAll));

        var sorted = ApplySort(rows, sortBy, sortDir == "desc", (r, col) => col switch
        {
            nameof(AppointmentsOverTimeRow.Period) => r.Period,
            nameof(AppointmentsOverTimeRow.Total) => r.Total,
            nameof(AppointmentsOverTimeRow.Scheduled) => r.Scheduled,
            nameof(AppointmentsOverTimeRow.CheckedIn) => r.CheckedIn,
            nameof(AppointmentsOverTimeRow.Completed) => r.Completed,
            nameof(AppointmentsOverTimeRow.Cancelled) => r.Cancelled,
            nameof(AppointmentsOverTimeRow.NoShow) => r.NoShow,
            nameof(AppointmentsOverTimeRow.CompletionRatePct) => r.CompletionRatePct,
            _ => r.Period
        });

        var paged = PageRows(sorted, query.Page, query.PageSize);

        return ServiceResult<DetailedReportResponse<AppointmentsOverTimeRow>>.Ok(
            new DetailedReportResponse<AppointmentsOverTimeRow>(
                "Appointments Over Time",
                normalizedGroupBy,
                sortBy,
                sortDir,
                DateTime.UtcNow,
                fromDate,
                toDate,
                paged,
                totals));
    }

    /// <summary>D5: Gross billing breakdown grouped by insurance company ("Self-pay" when null), status, or issue month.</summary>
    public async Task<ServiceResult<DetailedReportResponse<BillingBreakdownRow>>> GetBillingBreakdownAsync(
        string? callerNationalId,
        DetailedReportQuery query,
        string? groupBy,
        string? status,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<DetailedReportResponse<BillingBreakdownRow>>.FromError(guardError);

        if (ManagerialStatisticsService.ValidateDateRange(query.FromDate, query.ToDate) is { } rangeError)
            return ServiceResult<DetailedReportResponse<BillingBreakdownRow>>.ValidationFailed(rangeError);

        var normalizedGroupBy = string.IsNullOrWhiteSpace(groupBy) ? "company" : groupBy.Trim().ToLowerInvariant();
        if (normalizedGroupBy is not ("company" or "status" or "month"))
            return ServiceResult<DetailedReportResponse<BillingBreakdownRow>>.ValidationFailed(
                $"Invalid groupBy '{groupBy}'. Allowed values: company, status, month.");

        if (!TryResolveSort(query.SortBy, nameof(BillingBreakdownRow.GrossBilled), query.SortDir, "desc", D5SortCols,
                out var sortBy, out var sortDir, out var sortError))
        {
            return ServiceResult<DetailedReportResponse<BillingBreakdownRow>>.ValidationFailed(sortError!);
        }

        var q = db.Invoices.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(status))
        {
            var trimmedStatus = status.Trim();
            q = q.Where(i => i.InvoiceStatus == trimmedStatus);
        }
        if (query.FromDate.HasValue)
        {
            var start = query.FromDate.Value.ToDateTime(TimeOnly.MinValue);
            q = q.Where(i => i.IssueDate >= start);
        }
        if (query.ToDate.HasValue)
        {
            var endExclusive = query.ToDate.Value.AddDays(1).ToDateTime(TimeOnly.MinValue);
            q = q.Where(i => i.IssueDate < endExclusive);
        }

        var projected = q.Select(i => new
        {
            GroupKey = normalizedGroupBy == "company"
                ? (i.Company != null ? i.Company.CompanyName : "Self-pay")
                : normalizedGroupBy == "status"
                    ? i.InvoiceStatus
                    : i.IssueDate.Year.ToString() + "-" + (i.IssueDate.Month < 10 ? "0" + i.IssueDate.Month.ToString() : i.IssueDate.Month.ToString()),
            i.PatientNationalId,
            i.InvoiceStatus,
            Gross = i.InvoiceLineItems.Sum(li => (decimal)li.Quantity * li.UnitPrice)
        });

        var grouped = await projected
            .GroupBy(x => x.GroupKey)
            .Select(g => new
            {
                GroupKey = g.Key,
                Invoices = g.Count(),
                Patients = g.Select(x => x.PatientNationalId).Distinct().Count(),
                GrossBilled = g.Sum(x => x.Gross),
                AvgGross = g.Average(x => x.Gross),
                MaxGross = g.Max(x => x.Gross),
                PaidCount = g.Count(x => x.InvoiceStatus == MediTrackConstants.InvoiceStatus.Paid),
                OutstandingCount = g.Count(x =>
                    x.InvoiceStatus != MediTrackConstants.InvoiceStatus.Paid &&
                    x.InvoiceStatus != MediTrackConstants.InvoiceStatus.Cancelled &&
                    x.InvoiceStatus != MediTrackConstants.AppointmentStatus.Canceled),
                GrossCollected = g.Where(x => x.InvoiceStatus == MediTrackConstants.InvoiceStatus.Paid).Sum(x => x.Gross),
                GrossOutstanding = g.Where(x =>
                        x.InvoiceStatus != MediTrackConstants.InvoiceStatus.Paid &&
                        x.InvoiceStatus != MediTrackConstants.InvoiceStatus.Cancelled &&
                        x.InvoiceStatus != MediTrackConstants.AppointmentStatus.Canceled)
                    .Sum(x => x.Gross)
            })
            .ToListAsync(ct);

        var rows = grouped.Select(g => new BillingBreakdownRow(
            g.GroupKey,
            g.Invoices,
            g.Patients,
            g.GrossBilled,
            Math.Round(g.AvgGross, 2),
            g.MaxGross,
            g.PaidCount,
            g.OutstandingCount,
            g.GrossCollected,
            g.GrossOutstanding)).ToList();

        var totalInvoices = rows.Sum(r => r.Invoices);
        var totalGross = rows.Sum(r => r.GrossBilled);
        var totals = rows.Count == 0
            ? null
            : new BillingBreakdownRow(
                "Total",
                totalInvoices,
                await q.Select(i => i.PatientNationalId).Distinct().CountAsync(ct),
                totalGross,
                totalInvoices == 0 ? null : Math.Round(totalGross / totalInvoices, 2),
                rows.Max(r => r.MaxGrossInvoice),
                rows.Sum(r => r.PaidCount),
                rows.Sum(r => r.OutstandingCount),
                rows.Sum(r => r.GrossCollected),
                rows.Sum(r => r.GrossOutstanding));

        var sorted = ApplySort(rows, sortBy, sortDir == "desc", (r, col) => col switch
        {
            nameof(BillingBreakdownRow.GroupKey) => r.GroupKey,
            nameof(BillingBreakdownRow.Invoices) => r.Invoices,
            nameof(BillingBreakdownRow.Patients) => r.Patients,
            nameof(BillingBreakdownRow.GrossBilled) => r.GrossBilled,
            nameof(BillingBreakdownRow.AvgGrossPerInvoice) => r.AvgGrossPerInvoice,
            nameof(BillingBreakdownRow.MaxGrossInvoice) => r.MaxGrossInvoice,
            nameof(BillingBreakdownRow.PaidCount) => r.PaidCount,
            nameof(BillingBreakdownRow.OutstandingCount) => r.OutstandingCount,
            nameof(BillingBreakdownRow.GrossCollected) => r.GrossCollected,
            nameof(BillingBreakdownRow.GrossOutstanding) => r.GrossOutstanding,
            _ => r.GrossBilled
        });

        var paged = PageRows(sorted, query.Page, query.PageSize);

        return ServiceResult<DetailedReportResponse<BillingBreakdownRow>>.Ok(
            new DetailedReportResponse<BillingBreakdownRow>(
                "Billing Breakdown (Gross)",
                normalizedGroupBy,
                sortBy,
                sortDir,
                DateTime.UtcNow,
                query.FromDate,
                query.ToDate,
                paged,
                totals));
    }

    private static string FormatPeriodKey(DateOnly date, string groupBy) => groupBy switch
    {
        "day" => date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
        "week" => date.AddDays(-(((int)date.DayOfWeek + 6) % 7)).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
        _ => date.ToString("yyyy-MM", CultureInfo.InvariantCulture)
    };

    private static bool TryResolveSort(
        string? requestedSortBy,
        string defaultSortBy,
        string? requestedSortDir,
        string defaultSortDir,
        IReadOnlyList<string> allowedColumns,
        out string resolvedSortBy,
        out string resolvedSortDir,
        out string? error)
    {
        resolvedSortDir = string.IsNullOrWhiteSpace(requestedSortDir)
            ? defaultSortDir
            : requestedSortDir.Trim().ToLowerInvariant();

        if (resolvedSortDir is not ("asc" or "desc"))
        {
            resolvedSortBy = defaultSortBy;
            error = $"Invalid sortDir '{requestedSortDir}'. Allowed values: asc, desc.";
            return false;
        }

        if (string.IsNullOrWhiteSpace(requestedSortBy))
        {
            resolvedSortBy = defaultSortBy;
            error = null;
            return true;
        }

        var match = allowedColumns.FirstOrDefault(c =>
            string.Equals(c, requestedSortBy.Trim(), StringComparison.OrdinalIgnoreCase));

        if (match is null)
        {
            resolvedSortBy = defaultSortBy;
            error = $"Invalid sortBy '{requestedSortBy}'. Allowed values: {string.Join(", ", allowedColumns)}.";
            return false;
        }

        resolvedSortBy = match;
        error = null;
        return true;
    }

    private static List<TRow> ApplySort<TRow>(
        List<TRow> rows,
        string sortBy,
        bool descending,
        Func<TRow, string, object?> keySelector) =>
        descending
            ? rows.OrderByDescending(r => keySelector(r, sortBy)).ToList()
            : rows.OrderBy(r => keySelector(r, sortBy)).ToList();

    private static PagedResponse<TRow> PageRows<TRow>(List<TRow> rows, int page, int pageSize)
    {
        var (safePage, safeSize) = DomainHelpers.NormalizePaging(page, pageSize);
        var items = rows.Skip((safePage - 1) * safeSize).Take(safeSize).ToList();
        return new PagedResponse<TRow>(items, rows.Count, safePage, safeSize);
    }
}

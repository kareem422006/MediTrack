using MediTrack.Data;
using MediTrack.Data.Entities;
using MediTrack.Dtos;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Services;

public class DoctorClinicalService(AppDbContext db)
{
    private static readonly HashSet<string> AllowedAlertStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "Open", "Active", "Acknowledged", "UnderReview", "Escalated", "Resolved", "Dismissed"
    };

    public async Task<ServiceResult<IReadOnlyList<MonitoredPatientTelemetryDto>>> GetMonitoredPatientsTelemetryAsync(
        string doctorNationalId,
        string? patientNationalId,
        long? deviceId,
        bool activeOnly,
        bool anomaliesOnly,
        DateTime? from,
        DateTime? to,
        int maxReadingsPerPatient,
        CancellationToken ct)
    {
        if (!await db.Doctors.AnyAsync(d => d.NationalId == doctorNationalId, ct))
            return ServiceResult<IReadOnlyList<MonitoredPatientTelemetryDto>>.Fail(ServiceError.Forbidden, "Doctor profile not found.");

        var limit = Math.Clamp(maxReadingsPerPatient, 1, 500);

        var query = db.DeviceAssignments
            .AsNoTracking()
            .Include(da => da.Device)
            .Include(da => da.National)
                .ThenInclude(p => p.National)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(patientNationalId))
        {
            var pid = patientNationalId.Trim();
            query = query.Where(da => da.NationalId == pid);
        }

        if (deviceId is long did)
            query = query.Where(da => da.DeviceId == did);

        if (activeOnly)
            query = query.Where(da => da.ReturnedDate == null);

        var assignments = await query
            .OrderByDescending(da => da.IssuedDate)
            .ToListAsync(ct);

        var deviceIds = assignments.Select(a => a.DeviceId).Distinct().ToList();
        var readingsQuery = db.TelemetryReadings
            .AsNoTracking()
            .Where(r => deviceIds.Contains(r.DeviceId));

        if (from is DateTime fromDt)
            readingsQuery = readingsQuery.Where(r => r.ReadingTime >= fromDt);
        if (to is DateTime toDt)
            readingsQuery = readingsQuery.Where(r => r.ReadingTime <= toDt);

        var readings = await readingsQuery
            .OrderByDescending(r => r.ReadingTime)
            .ToListAsync(ct);

        var readingsByDevice = readings.GroupBy(r => r.DeviceId).ToDictionary(g => g.Key, g => g.ToList());

        var result = new List<MonitoredPatientTelemetryDto>(assignments.Count);
        foreach (var da in assignments)
        {
            var startDt = da.IssuedDate.ToDateTime(TimeOnly.MinValue);
            var endDt = da.ReturnedDate?.ToDateTime(TimeOnly.MaxValue);

            var deviceReadings = readingsByDevice.GetValueOrDefault(da.DeviceId) ?? [];
            var mapped = deviceReadings
                .Where(r => r.ReadingTime >= startDt && (endDt is null || r.ReadingTime <= endDt.Value))
                .Select(r =>
                {
                    var (score, severity, _) = TelemetryAnomalyHelper.Evaluate(r.HeartRateBpm, r.SpO2Percentage, r.EcgRhythm);
                    return new TelemetryReadingDto(
                        r.DeviceId,
                        da.Device.SerialCode,
                        da.Device.DeviceModel,
                        r.ReadingTime,
                        r.HeartRateBpm,
                        r.SpO2Percentage,
                        r.EcgRhythm,
                        score,
                        severity);
                })
                .Where(r => !anomaliesOnly || r.SeverityLevel is not null)
                .Take(limit)
                .ToList();

            var person = da.National.National;
            var fullName = $"{person.FirstName} {person.MiddleName} {person.LastName}".Trim();

            result.Add(new MonitoredPatientTelemetryDto(
                da.NationalId,
                fullName,
                da.DeviceId,
                da.Device.SerialCode,
                da.Device.DeviceModel,
                da.Device.DeviceStatus,
                da.Device.BatteryLevel,
                da.IssuedDate,
                da.ReturnedDate,
                mapped));
        }

        return ServiceResult<IReadOnlyList<MonitoredPatientTelemetryDto>>.Ok(result);
    }

    public async Task<ServiceResult<IReadOnlyList<ClinicalAlertDto>>> GetClinicalAlertsAsync(
        string doctorNationalId,
        string? status,
        string? severity,
        string? patientNationalId,
        bool unacknowledgedOnly,
        CancellationToken ct)
    {
        if (!await db.Doctors.AnyAsync(d => d.NationalId == doctorNationalId, ct))
            return ServiceResult<IReadOnlyList<ClinicalAlertDto>>.Fail(ServiceError.Forbidden, "Doctor profile not found.");

        var query = db.ClinicalAlerts
            .AsNoTracking()
            .Include(a => a.PatientNational).ThenInclude(p => p.National)
            .Include(a => a.ReviewedByNavigation!).ThenInclude(d => d.National).ThenInclude(e => e.National)
            .Include(a => a.TelemetryReading)
            .Include(a => a.AmbulanceDispatch)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(status))
            query = query.Where(a => a.AlertStatus == status.Trim());

        if (!string.IsNullOrWhiteSpace(severity))
            query = query.Where(a => a.SeverityLevel == severity.Trim());

        if (!string.IsNullOrWhiteSpace(patientNationalId))
            query = query.Where(a => a.PatientNationalId == patientNationalId.Trim());

        if (unacknowledgedOnly)
            query = query.Where(a => a.AckTime == null);

        var alerts = await query
            .OrderByDescending(a => a.TriggeredAt)
            .ToListAsync(ct);

        var dtos = alerts.Select(ClinicalAlertMapper.ToClinicalAlertDto).ToList();
        return ServiceResult<IReadOnlyList<ClinicalAlertDto>>.Ok(dtos);
    }

    public async Task<ServiceResult<ClinicalAlertDto>> AcknowledgeAlertAsync(
        string doctorNationalId,
        string alertId,
        CancellationToken ct)
    {
        if (!await db.Doctors.AnyAsync(d => d.NationalId == doctorNationalId, ct))
            return ServiceResult<ClinicalAlertDto>.Fail(ServiceError.Forbidden, "Doctor profile not found.");

        var alert = await LoadAlertForUpdateAsync(alertId, ct);
        if (alert is null)
            return ServiceResult<ClinicalAlertDto>.Fail(ServiceError.NotFound, "Clinical alert not found.");

        alert.ReviewedBy = doctorNationalId;
        alert.AckTime ??= DateTime.UtcNow;
        if (alert.AlertStatus.Equals("Open", StringComparison.OrdinalIgnoreCase) ||
            alert.AlertStatus.Equals("Active", StringComparison.OrdinalIgnoreCase))
        {
            alert.AlertStatus = "Acknowledged";
        }

        await db.SaveChangesAsync(ct);

        var updated = await LoadAlertReadOnlyAsync(alertId, ct);
        return ServiceResult<ClinicalAlertDto>.Ok(ClinicalAlertMapper.ToClinicalAlertDto(updated!));
    }

    public async Task<ServiceResult<ClinicalAlertDto>> UpdateAlertStatusAsync(
        string doctorNationalId,
        string alertId,
        UpdateAlertStatusRequest req,
        CancellationToken ct)
    {
        if (!await db.Doctors.AnyAsync(d => d.NationalId == doctorNationalId, ct))
            return ServiceResult<ClinicalAlertDto>.Fail(ServiceError.Forbidden, "Doctor profile not found.");

        var trimmedStatus = req.AlertStatus.Trim();
        if (!AllowedAlertStatuses.Contains(trimmedStatus))
        {
            return ServiceResult<ClinicalAlertDto>.Fail(
                ServiceError.ValidationFailed,
                $"Invalid alert status. Allowed values: {string.Join(", ", AllowedAlertStatuses)}.");
        }

        var alert = await LoadAlertForUpdateAsync(alertId, ct);
        if (alert is null)
            return ServiceResult<ClinicalAlertDto>.Fail(ServiceError.NotFound, "Clinical alert not found.");

        alert.AlertStatus = AllowedAlertStatuses.First(s => s.Equals(trimmedStatus, StringComparison.OrdinalIgnoreCase));
        alert.ReviewedBy = doctorNationalId;
        alert.AckTime ??= DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        var updated = await LoadAlertReadOnlyAsync(alertId, ct);
        return ServiceResult<ClinicalAlertDto>.Ok(ClinicalAlertMapper.ToClinicalAlertDto(updated!));
    }

    public async Task<ServiceResult<FollowUpCareResultDto>> InitiateFollowUpCareAsync(
        string doctorNationalId,
        string alertId,
        InitiateFollowUpCareRequest req,
        CancellationToken ct)
    {
        if (!await db.Doctors.AnyAsync(d => d.NationalId == doctorNationalId, ct))
            return ServiceResult<FollowUpCareResultDto>.Fail(ServiceError.Forbidden, "Doctor profile not found.");

        var alert = await LoadAlertForUpdateAsync(alertId, ct);
        if (alert is null)
            return ServiceResult<FollowUpCareResultDto>.Fail(ServiceError.NotFound, "Clinical alert not found.");

        var now = DateTime.UtcNow;
        var nextApptId = (await db.Appointments.MaxAsync(a => (long?)a.AppointmentId, ct) ?? 0) + 1;

        var appointment = new Appointment
        {
            AppointmentId = nextApptId,
            PatientNationalId = alert.PatientNationalId,
            DoctorNationalId = doctorNationalId,
            AppointmentDate = req.AppointmentDate ?? DateOnly.FromDateTime(now.AddDays(1)),
            AppointmentTime = req.AppointmentTime ?? new TimeOnly(10, 0),
            ApptStatus = "Scheduled",
            Reason = req.Reason.Trim()
        };
        db.Appointments.Add(appointment);

        string? recordId = null;
        if (!string.IsNullOrWhiteSpace(req.Diagnosis))
        {
            recordId = $"MR-{now:yyyyMMddHHmmss}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}";
            db.MedicalRecords.Add(new MedicalRecord
            {
                RecordId = recordId,
                PatientNationalId = alert.PatientNationalId,
                DoctorNationalId = doctorNationalId,
                RecordDate = now,
                LastUpdated = now,
                Diagnosis = req.Diagnosis.Trim(),
                Notes = string.IsNullOrWhiteSpace(req.Notes) ? null : req.Notes.Trim()
            });
        }

        alert.ReviewedBy = doctorNationalId;
        alert.AckTime ??= now;
        alert.AlertStatus = req.ResolveAlert ? "Resolved" : "Acknowledged";

        await db.SaveChangesAsync(ct);

        return ServiceResult<FollowUpCareResultDto>.Ok(new FollowUpCareResultDto(
            alert.AlertId,
            alert.AlertStatus,
            appointment.AppointmentId,
            recordId));
    }

    public async Task<ServiceResult<EmergencyAdmissionResultDto>> InitiateEmergencyAdmissionAsync(
        string doctorNationalId,
        string alertId,
        InitiateEmergencyAdmissionRequest req,
        CancellationToken ct)
    {
        if (!await db.Doctors.AnyAsync(d => d.NationalId == doctorNationalId, ct))
            return ServiceResult<EmergencyAdmissionResultDto>.Fail(ServiceError.Forbidden, "Doctor profile not found.");

        var alert = await db.ClinicalAlerts
            .Include(a => a.AmbulanceDispatch)
                .ThenInclude(d => d!.Admission)
            .FirstOrDefaultAsync(a => a.AlertId == alertId.Trim(), ct);

        if (alert is null)
            return ServiceResult<EmergencyAdmissionResultDto>.Fail(ServiceError.NotFound, "Clinical alert not found.");

        long? dispatchId = null;
        if (req.LinkDispatchIfAvailable &&
            alert.AmbulanceDispatch is not null &&
            alert.AmbulanceDispatch.Admission is null)
        {
            dispatchId = alert.AmbulanceDispatch.DispatchId;
        }

        var now = DateTime.UtcNow;
        var admission = new Admission
        {
            AdmissionId = $"ADM-{now:yyyyMMddHHmmss}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}",
            PatientNationalId = alert.PatientNationalId,
            AdmittingDoctor = doctorNationalId,
            AdmissionDate = now,
            AdmissionStatus = string.IsNullOrWhiteSpace(req.AdmissionStatus) ? "Admitted" : req.AdmissionStatus.Trim(),
            Reason = req.Reason.Trim(),
            RoomBedNo = req.RoomBedNo,
            DispatchId = dispatchId
        };

        db.Admissions.Add(admission);

        alert.ReviewedBy = doctorNationalId;
        alert.AckTime ??= now;
        alert.AlertStatus = req.EscalateAlert ? "Escalated" : "Acknowledged";

        await db.SaveChangesAsync(ct);

        return ServiceResult<EmergencyAdmissionResultDto>.Ok(new EmergencyAdmissionResultDto(
            alert.AlertId,
            alert.AlertStatus,
            admission.AdmissionId,
            admission.AdmissionStatus,
            admission.AdmissionDate,
            admission.RoomBedNo,
            admission.DispatchId));
    }

    private Task<ClinicalAlert?> LoadAlertForUpdateAsync(string alertId, CancellationToken ct) =>
        db.ClinicalAlerts.FirstOrDefaultAsync(a => a.AlertId == alertId.Trim(), ct);

    private Task<ClinicalAlert?> LoadAlertReadOnlyAsync(string alertId, CancellationToken ct) =>
        db.ClinicalAlerts
            .AsNoTracking()
            .Include(a => a.PatientNational).ThenInclude(p => p.National)
            .Include(a => a.ReviewedByNavigation!).ThenInclude(d => d.National).ThenInclude(e => e.National)
            .Include(a => a.TelemetryReading)
            .Include(a => a.AmbulanceDispatch)
            .FirstOrDefaultAsync(a => a.AlertId == alertId.Trim(), ct);
}

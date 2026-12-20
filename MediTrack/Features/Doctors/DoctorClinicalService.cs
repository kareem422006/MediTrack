using MediTrack.Common.Constants;
using MediTrack.Common.Dtos;
using MediTrack.Common.Helpers;
using MediTrack.Common.Results;
using MediTrack.Data;
using MediTrack.Data.Entities;
using MediTrack.Features.Wearables;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Features.Doctors;

/// <summary>
/// Doctor-facing wearable telemetry monitoring, clinical alert review/acknowledgment, and emergency care initiation.
/// </summary>
public class DoctorClinicalService(AppDbContext db)
{
    private static readonly HashSet<string> AllowedAlertStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        MediTrackConstants.AlertStatus.Open,
        "Active",
        "Acknowledged",
        "UnderReview",
        "Escalated",
        MediTrackConstants.AlertStatus.Resolved,
        MediTrackConstants.AlertStatus.Dismissed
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
            return ServiceResult<IReadOnlyList<MonitoredPatientTelemetryDto>>.Forbidden("Doctor profile not found.");

        var limit = Math.Clamp(maxReadingsPerPatient, 1, 500);

        var query = db.DeviceAssignments
            .AsNoTracking()
            .Include(da => da.Device)
            .Include(da => da.National).ThenInclude(p => p.National)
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
                    return new DoctorTelemetryReadingDto(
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

            result.Add(new MonitoredPatientTelemetryDto(
                da.NationalId,
                DomainHelpers.BuildFullName(da.National.National),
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
            return ServiceResult<IReadOnlyList<ClinicalAlertDto>>.Forbidden("Doctor profile not found.");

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

        return ServiceResult<IReadOnlyList<ClinicalAlertDto>>.Ok(
            alerts.Select(ClinicalAlertMapper.ToClinicalAlertDto).ToList());
    }

    public async Task<ServiceResult<ClinicalAlertDto>> AcknowledgeAlertAsync(
        string doctorNationalId,
        string alertId,
        CancellationToken ct)
    {
        if (!await db.Doctors.AnyAsync(d => d.NationalId == doctorNationalId, ct))
            return ServiceResult<ClinicalAlertDto>.Forbidden("Doctor profile not found.");

        var alert = await LoadAlertForUpdateAsync(alertId, ct);
        if (alert is null)
            return ServiceResult<ClinicalAlertDto>.NotFound("Clinical alert not found.");

        alert.ReviewedBy = doctorNationalId;
        alert.AckTime ??= DateTime.UtcNow;
        if (alert.AlertStatus.Equals(MediTrackConstants.AlertStatus.Open, StringComparison.OrdinalIgnoreCase) ||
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
            return ServiceResult<ClinicalAlertDto>.Forbidden("Doctor profile not found.");

        var trimmedStatus = req.AlertStatus.Trim();
        if (!AllowedAlertStatuses.Contains(trimmedStatus))
        {
            return ServiceResult<ClinicalAlertDto>.ValidationFailed(
                $"Invalid alert status. Allowed values: {string.Join(", ", AllowedAlertStatuses)}.");
        }

        var alert = await LoadAlertForUpdateAsync(alertId, ct);
        if (alert is null)
            return ServiceResult<ClinicalAlertDto>.NotFound("Clinical alert not found.");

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
            return ServiceResult<FollowUpCareResultDto>.Forbidden("Doctor profile not found.");

        var alert = await LoadAlertForUpdateAsync(alertId, ct);
        if (alert is null)
            return ServiceResult<FollowUpCareResultDto>.NotFound("Clinical alert not found.");

        var now = DateTime.UtcNow;
        var apptDate = req.AppointmentDate ?? DateOnly.FromDateTime(now.AddDays(1));
        var apptTime = req.AppointmentTime ?? new TimeOnly(10, 0);

        var doctorConflict = await db.Appointments.AnyAsync(a =>
            a.DoctorNationalId == doctorNationalId &&
            a.AppointmentDate == apptDate &&
            a.AppointmentTime == apptTime &&
            a.ApptStatus != MediTrackConstants.AppointmentStatus.Cancelled &&
            a.ApptStatus != MediTrackConstants.AppointmentStatus.Canceled, ct);
        if (doctorConflict)
            return ServiceResult<FollowUpCareResultDto>.Conflict("Doctor already has an appointment at the requested date and time.");

        var patientConflict = await db.Appointments.AnyAsync(a =>
            a.PatientNationalId == alert.PatientNationalId &&
            a.AppointmentDate == apptDate &&
            a.AppointmentTime == apptTime &&
            a.ApptStatus != MediTrackConstants.AppointmentStatus.Cancelled &&
            a.ApptStatus != MediTrackConstants.AppointmentStatus.Canceled, ct);
        if (patientConflict)
            return ServiceResult<FollowUpCareResultDto>.Conflict("Patient already has an appointment at the requested date and time.");

        var nextApptId = (await db.Appointments.MaxAsync(a => (long?)a.AppointmentId, ct) ?? 0) + 1;

        var appointment = new Appointment
        {
            AppointmentId = nextApptId,
            PatientNationalId = alert.PatientNationalId,
            DoctorNationalId = doctorNationalId,
            AppointmentDate = apptDate,
            AppointmentTime = apptTime,
            ApptStatus = MediTrackConstants.AppointmentStatus.Scheduled,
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
                Notes = DomainHelpers.TrimOrNull(req.Notes)
            });
        }

        alert.ReviewedBy = doctorNationalId;
        alert.AckTime ??= now;
        alert.AlertStatus = req.ResolveAlert ? MediTrackConstants.AlertStatus.Resolved : "Acknowledged";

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
            return ServiceResult<EmergencyAdmissionResultDto>.Forbidden("Doctor profile not found.");

        var alert = await db.ClinicalAlerts
            .Include(a => a.AmbulanceDispatch).ThenInclude(d => d!.Admission)
            .FirstOrDefaultAsync(a => a.AlertId == alertId.Trim(), ct);

        if (alert is null)
            return ServiceResult<EmergencyAdmissionResultDto>.NotFound("Clinical alert not found.");

        if (req.RoomBedNo.HasValue)
        {
            var bedOccupied = await db.Admissions.AnyAsync(a =>
                a.RoomBedNo == req.RoomBedNo.Value &&
                a.DischargeDate == null &&
                a.AdmissionStatus != MediTrackConstants.AdmissionStatus.Discharged &&
                a.AdmissionStatus != MediTrackConstants.AdmissionStatus.Cancelled, ct);
            if (bedOccupied)
                return ServiceResult<EmergencyAdmissionResultDto>.Conflict($"Room/bed {req.RoomBedNo.Value} is currently occupied.");
        }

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
            AdmissionStatus = string.IsNullOrWhiteSpace(req.AdmissionStatus) ? MediTrackConstants.AdmissionStatus.Admitted : req.AdmissionStatus.Trim(),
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

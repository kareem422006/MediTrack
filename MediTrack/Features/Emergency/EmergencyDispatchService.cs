using MediTrack.Common.Constants;
using MediTrack.Common.Dtos;
using MediTrack.Common.Helpers;
using MediTrack.Common.Results;
using MediTrack.Data;
using MediTrack.Data.Entities;
using MediTrack.Features.Wearables;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Features.Emergency;

/// <summary>
/// Staff-facing emergency alert monitoring, ambulance dispatch, and admission linking service.
/// </summary>
public class EmergencyDispatchService(AppDbContext db)
{
    private static readonly HashSet<string> AllowedDispatchStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "Dispatched", "EnRoute", "OnScene", "Transporting", "Arrived", "Completed", "Cancelled"
    };

    public async Task<ServiceResult<IReadOnlyList<ClinicalAlertDto>>> MonitorActiveAlertsAsync(
        string staffNationalId,
        string? severity,
        bool includeResolved,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult<IReadOnlyList<ClinicalAlertDto>>.Forbidden("Staff profile not found.");

        var query = db.ClinicalAlerts
            .AsNoTracking()
            .Include(a => a.PatientNational).ThenInclude(p => p.National)
            .Include(a => a.ReviewedByNavigation!).ThenInclude(d => d.National).ThenInclude(e => e.National)
            .Include(a => a.TelemetryReading)
            .Include(a => a.AmbulanceDispatch)
            .AsQueryable();

        if (!includeResolved)
            query = query.Where(a => a.AlertStatus != MediTrackConstants.AlertStatus.Resolved && a.AlertStatus != MediTrackConstants.AlertStatus.Dismissed);

        if (!string.IsNullOrWhiteSpace(severity))
            query = query.Where(a => a.SeverityLevel == severity.Trim());

        var alerts = await query
            .OrderByDescending(a => a.TriggeredAt)
            .ToListAsync(ct);

        return ServiceResult<IReadOnlyList<ClinicalAlertDto>>.Ok(
            alerts.Select(ClinicalAlertMapper.ToClinicalAlertDto).ToList());
    }

    public async Task<ServiceResult<EmergencyAmbulanceDispatchDto>> DispatchAmbulanceAsync(
        string staffNationalId,
        DispatchAmbulanceRequest req,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult<EmergencyAmbulanceDispatchDto>.Forbidden("Only valid staff members can dispatch ambulances.");

        var alertId = req.AlertId.Trim();
        var alert = await db.ClinicalAlerts
            .Include(a => a.AmbulanceDispatch)
            .FirstOrDefaultAsync(a => a.AlertId == alertId, ct);

        if (alert is null)
            return ServiceResult<EmergencyAmbulanceDispatchDto>.NotFound("Clinical alert not found.");

        if (alert.AmbulanceDispatch is not null)
            return ServiceResult<EmergencyAmbulanceDispatchDto>.Conflict("An ambulance unit has already been dispatched for this alert.");

        var status = req.DispatchStatus.Trim();
        if (!AllowedDispatchStatuses.Contains(status))
            return ServiceResult<EmergencyAmbulanceDispatchDto>.ValidationFailed($"Invalid dispatch status. Allowed: {string.Join(", ", AllowedDispatchStatuses)}.");

        var nextId = (await db.AmbulanceDispatches.MaxAsync(d => (long?)d.DispatchId, ct) ?? 0) + 1;

        var dispatch = new AmbulanceDispatch
        {
            DispatchId = nextId,
            AlertId = alertId,
            VehiclePlate = req.VehiclePlate.Trim(),
            DispatchTime = req.DispatchTime ?? DateTime.UtcNow,
            DispatchStatus = AllowedDispatchStatuses.First(s => s.Equals(status, StringComparison.OrdinalIgnoreCase)),
            GpsLatitude = req.GpsLatitude,
            GpsLongitude = req.GpsLongitude,
            DispatchedBy = staffNationalId
        };

        db.AmbulanceDispatches.Add(dispatch);
        await db.SaveChangesAsync(ct);

        var dto = await LoadDispatchDtoAsync(nextId, ct);
        return ServiceResult<EmergencyAmbulanceDispatchDto>.Ok(dto!);
    }

    public async Task<ServiceResult<IReadOnlyList<EmergencyAmbulanceDispatchDto>>> GetDispatchesAsync(
        string staffNationalId,
        string? status,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult<IReadOnlyList<EmergencyAmbulanceDispatchDto>>.Forbidden("Staff profile not found.");

        var query = db.AmbulanceDispatches
            .AsNoTracking()
            .Include(d => d.Alert).ThenInclude(a => a.PatientNational).ThenInclude(p => p.National)
            .Include(d => d.Admission)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(status))
            query = query.Where(d => d.DispatchStatus == status.Trim());

        var items = await query.OrderByDescending(d => d.DispatchTime).ToListAsync(ct);
        return ServiceResult<IReadOnlyList<EmergencyAmbulanceDispatchDto>>.Ok(items.Select(MapDispatch).ToList());
    }

    public async Task<ServiceResult<EmergencyAmbulanceDispatchDto>> UpdateDispatchStatusAsync(
        string staffNationalId,
        long dispatchId,
        UpdateAmbulanceDispatchRequest req,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult<EmergencyAmbulanceDispatchDto>.Forbidden("Only valid staff members can update dispatch status.");

        var status = req.DispatchStatus.Trim();
        if (!AllowedDispatchStatuses.Contains(status))
            return ServiceResult<EmergencyAmbulanceDispatchDto>.ValidationFailed($"Invalid dispatch status. Allowed: {string.Join(", ", AllowedDispatchStatuses)}.");

        var dispatch = await db.AmbulanceDispatches.FirstOrDefaultAsync(d => d.DispatchId == dispatchId, ct);
        if (dispatch is null)
            return ServiceResult<EmergencyAmbulanceDispatchDto>.NotFound("Ambulance dispatch not found.");

        dispatch.DispatchStatus = AllowedDispatchStatuses.First(s => s.Equals(status, StringComparison.OrdinalIgnoreCase));
        if (req.GpsLatitude is double lat) dispatch.GpsLatitude = lat;
        if (req.GpsLongitude is double lng) dispatch.GpsLongitude = lng;

        await db.SaveChangesAsync(ct);

        var dto = await LoadDispatchDtoAsync(dispatchId, ct);
        return ServiceResult<EmergencyAmbulanceDispatchDto>.Ok(dto!);
    }

    public async Task<ServiceResult<EmergencyAdmissionDto>> LinkDispatchToAdmissionAsync(
        string staffNationalId,
        long dispatchId,
        LinkDispatchToAdmissionRequest req,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult<EmergencyAdmissionDto>.Forbidden("Only valid staff members can link emergency arrivals to admissions.");

        var dispatch = await db.AmbulanceDispatches
            .Include(d => d.Alert)
            .Include(d => d.Admission)
            .FirstOrDefaultAsync(d => d.DispatchId == dispatchId, ct);

        if (dispatch is null)
            return ServiceResult<EmergencyAdmissionDto>.NotFound("Ambulance dispatch not found.");

        if (dispatch.Admission is not null)
            return ServiceResult<EmergencyAdmissionDto>.Conflict("This ambulance dispatch is already linked to an admission.");

        var patientId = dispatch.Alert.PatientNationalId;
        Admission admission;

        if (!string.IsNullOrWhiteSpace(req.ExistingAdmissionId))
        {
            var existingId = req.ExistingAdmissionId.Trim();
            var existing = await db.Admissions.FirstOrDefaultAsync(a => a.AdmissionId == existingId, ct);
            if (existing is null)
                return ServiceResult<EmergencyAdmissionDto>.NotFound("Target admission not found.");

            if (existing.PatientNationalId != patientId)
                return ServiceResult<EmergencyAdmissionDto>.ValidationFailed("Target admission belongs to a different patient.");

            if (existing.DispatchId is not null)
                return ServiceResult<EmergencyAdmissionDto>.Conflict("Target admission is already linked to another dispatch.");

            existing.DispatchId = dispatchId;
            if (req.RoomBedNo is int bed && bed != existing.RoomBedNo)
            {
                var bedOccupied = await db.Admissions.AnyAsync(a =>
                    a.AdmissionId != existing.AdmissionId &&
                    a.RoomBedNo == bed &&
                    a.DischargeDate == null &&
                    a.AdmissionStatus != MediTrackConstants.AdmissionStatus.Discharged &&
                    a.AdmissionStatus != MediTrackConstants.AdmissionStatus.Cancelled, ct);
                if (bedOccupied)
                    return ServiceResult<EmergencyAdmissionDto>.Conflict($"Room/bed {bed} is currently occupied.");
                existing.RoomBedNo = bed;
            }
            admission = existing;
        }
        else
        {
            var doctorId = req.AdmittingDoctorNationalId!.Trim();
            if (!await db.Doctors.AnyAsync(d => d.NationalId == doctorId, ct))
                return ServiceResult<EmergencyAdmissionDto>.NotFound("Admitting doctor not found.");

            if (req.RoomBedNo is int bed)
            {
                var bedOccupied = await db.Admissions.AnyAsync(a =>
                    a.RoomBedNo == bed &&
                    a.DischargeDate == null &&
                    a.AdmissionStatus != MediTrackConstants.AdmissionStatus.Discharged &&
                    a.AdmissionStatus != MediTrackConstants.AdmissionStatus.Cancelled, ct);
                if (bedOccupied)
                    return ServiceResult<EmergencyAdmissionDto>.Conflict($"Room/bed {bed} is currently occupied.");
            }

            var now = DateTime.UtcNow;
            admission = new Admission
            {
                AdmissionId = $"ADM-{now:yyyyMMddHHmmss}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}",
                PatientNationalId = patientId,
                AdmittingDoctor = doctorId,
                AdmissionDate = now,
                AdmissionStatus = string.IsNullOrWhiteSpace(req.AdmissionStatus) ? MediTrackConstants.AdmissionStatus.Admitted : req.AdmissionStatus.Trim(),
                Reason = req.Reason!.Trim(),
                RoomBedNo = req.RoomBedNo,
                DispatchId = dispatchId
            };
            db.Admissions.Add(admission);
        }

        if (!string.IsNullOrWhiteSpace(req.DispatchStatusAfterArrival))
        {
            var arrivalStatus = req.DispatchStatusAfterArrival.Trim();
            if (!AllowedDispatchStatuses.Contains(arrivalStatus))
                return ServiceResult<EmergencyAdmissionDto>.ValidationFailed($"Invalid dispatch status. Allowed: {string.Join(", ", AllowedDispatchStatuses)}.");

            dispatch.DispatchStatus = AllowedDispatchStatuses.First(s => s.Equals(arrivalStatus, StringComparison.OrdinalIgnoreCase));
        }

        await db.SaveChangesAsync(ct);

        var loaded = await db.Admissions
            .AsNoTracking()
            .Include(a => a.PatientNational).ThenInclude(p => p.National)
            .Include(a => a.AdmittingDoctorNavigation).ThenInclude(d => d.National).ThenInclude(e => e.National)
            .FirstAsync(a => a.AdmissionId == admission.AdmissionId, ct);

        return ServiceResult<EmergencyAdmissionDto>.Ok(new EmergencyAdmissionDto(
            loaded.AdmissionId,
            loaded.AdmissionStatus,
            loaded.Reason,
            loaded.AdmissionDate,
            loaded.DischargeDate,
            loaded.RoomBedNo,
            loaded.DispatchId,
            loaded.PatientNationalId,
            DomainHelpers.BuildFullName(loaded.PatientNational.National),
            loaded.AdmittingDoctor,
            DomainHelpers.BuildFullName(loaded.AdmittingDoctorNavigation.National.National)));
    }

    private async Task<EmergencyAmbulanceDispatchDto?> LoadDispatchDtoAsync(long dispatchId, CancellationToken ct)
    {
        var d = await db.AmbulanceDispatches
            .AsNoTracking()
            .Include(x => x.Alert).ThenInclude(a => a.PatientNational).ThenInclude(p => p.National)
            .Include(x => x.Admission)
            .FirstOrDefaultAsync(x => x.DispatchId == dispatchId, ct);

        return d is null ? null : MapDispatch(d);
    }

    private static EmergencyAmbulanceDispatchDto MapDispatch(AmbulanceDispatch d) => new(
        d.DispatchId,
        d.VehiclePlate,
        d.DispatchTime,
        d.DispatchStatus,
        d.GpsLatitude,
        d.GpsLongitude,
        d.AlertId,
        d.Alert.AlertStatus,
        d.Alert.SeverityLevel,
        d.Alert.PatientNationalId,
        DomainHelpers.BuildFullName(d.Alert.PatientNational.National),
        d.DispatchedBy,
        d.Admission?.AdmissionId);
}

using MediTrack.Data;
using MediTrack.Data.Entities;
using MediTrack.Dtos;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Services;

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
            return ServiceResult<IReadOnlyList<ClinicalAlertDto>>.Fail(ServiceError.Forbidden, "Staff profile not found.");

        var query = db.ClinicalAlerts
            .AsNoTracking()
            .Include(a => a.PatientNational).ThenInclude(p => p.National)
            .Include(a => a.ReviewedByNavigation!).ThenInclude(d => d.National).ThenInclude(e => e.National)
            .Include(a => a.TelemetryReading)
            .Include(a => a.AmbulanceDispatch)
            .AsQueryable();

        if (!includeResolved)
            query = query.Where(a => a.AlertStatus != "Resolved" && a.AlertStatus != "Dismissed");

        if (!string.IsNullOrWhiteSpace(severity))
            query = query.Where(a => a.SeverityLevel == severity.Trim());

        var alerts = await query
            .OrderByDescending(a => a.TriggeredAt)
            .ToListAsync(ct);

        var dtos = alerts.Select(ClinicalAlertMapper.ToClinicalAlertDto).ToList();

        return ServiceResult<IReadOnlyList<ClinicalAlertDto>>.Ok(dtos);
    }

    public async Task<ServiceResult<AmbulanceDispatchDto>> DispatchAmbulanceAsync(
        string staffNationalId,
        DispatchAmbulanceRequest req,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult<AmbulanceDispatchDto>.Fail(ServiceError.Forbidden, "Only valid staff members can dispatch ambulances.");

        var alertId = req.AlertId.Trim();
        var alert = await db.ClinicalAlerts
            .Include(a => a.AmbulanceDispatch)
            .FirstOrDefaultAsync(a => a.AlertId == alertId, ct);

        if (alert is null)
            return ServiceResult<AmbulanceDispatchDto>.Fail(ServiceError.NotFound, "Clinical alert not found.");

        if (alert.AmbulanceDispatch is not null)
            return ServiceResult<AmbulanceDispatchDto>.Fail(ServiceError.Conflict, "An ambulance unit has already been dispatched for this alert.");

        var status = req.DispatchStatus.Trim();
        if (!AllowedDispatchStatuses.Contains(status))
            return ServiceResult<AmbulanceDispatchDto>.Fail(ServiceError.ValidationFailed, $"Invalid dispatch status. Allowed: {string.Join(", ", AllowedDispatchStatuses)}.");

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
        return ServiceResult<AmbulanceDispatchDto>.Ok(dto!);
    }

    public async Task<ServiceResult<IReadOnlyList<AmbulanceDispatchDto>>> GetDispatchesAsync(
        string staffNationalId,
        string? status,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult<IReadOnlyList<AmbulanceDispatchDto>>.Fail(ServiceError.Forbidden, "Staff profile not found.");

        var query = db.AmbulanceDispatches
            .AsNoTracking()
            .Include(d => d.Alert).ThenInclude(a => a.PatientNational).ThenInclude(p => p.National)
            .Include(d => d.Admission)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(status))
            query = query.Where(d => d.DispatchStatus == status.Trim());

        var items = await query.OrderByDescending(d => d.DispatchTime).ToListAsync(ct);
        return ServiceResult<IReadOnlyList<AmbulanceDispatchDto>>.Ok(items.Select(MapDispatch).ToList());
    }

    public async Task<ServiceResult<AmbulanceDispatchDto>> UpdateDispatchStatusAsync(
        string staffNationalId,
        long dispatchId,
        UpdateAmbulanceDispatchRequest req,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult<AmbulanceDispatchDto>.Fail(ServiceError.Forbidden, "Only valid staff members can update dispatch status.");

        var status = req.DispatchStatus.Trim();
        if (!AllowedDispatchStatuses.Contains(status))
            return ServiceResult<AmbulanceDispatchDto>.Fail(ServiceError.ValidationFailed, $"Invalid dispatch status. Allowed: {string.Join(", ", AllowedDispatchStatuses)}.");

        var dispatch = await db.AmbulanceDispatches.FirstOrDefaultAsync(d => d.DispatchId == dispatchId, ct);
        if (dispatch is null)
            return ServiceResult<AmbulanceDispatchDto>.Fail(ServiceError.NotFound, "Ambulance dispatch not found.");

        dispatch.DispatchStatus = AllowedDispatchStatuses.First(s => s.Equals(status, StringComparison.OrdinalIgnoreCase));
        if (req.GpsLatitude is double lat) dispatch.GpsLatitude = lat;
        if (req.GpsLongitude is double lng) dispatch.GpsLongitude = lng;

        await db.SaveChangesAsync(ct);

        var dto = await LoadDispatchDtoAsync(dispatchId, ct);
        return ServiceResult<AmbulanceDispatchDto>.Ok(dto!);
    }

    public async Task<ServiceResult<AdmissionDto>> LinkDispatchToAdmissionAsync(
        string staffNationalId,
        long dispatchId,
        LinkDispatchToAdmissionRequest req,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult<AdmissionDto>.Fail(ServiceError.Forbidden, "Only valid staff members can link emergency arrivals to admissions.");

        var dispatch = await db.AmbulanceDispatches
            .Include(d => d.Alert)
            .Include(d => d.Admission)
            .FirstOrDefaultAsync(d => d.DispatchId == dispatchId, ct);

        if (dispatch is null)
            return ServiceResult<AdmissionDto>.Fail(ServiceError.NotFound, "Ambulance dispatch not found.");

        if (dispatch.Admission is not null)
            return ServiceResult<AdmissionDto>.Fail(ServiceError.Conflict, "This ambulance dispatch is already linked to an admission.");

        var patientId = dispatch.Alert.PatientNationalId;
        Admission admission;

        if (!string.IsNullOrWhiteSpace(req.ExistingAdmissionId))
        {
            var existingId = req.ExistingAdmissionId.Trim();
            var existing = await db.Admissions.FirstOrDefaultAsync(a => a.AdmissionId == existingId, ct);
            if (existing is null)
                return ServiceResult<AdmissionDto>.Fail(ServiceError.NotFound, "Target admission not found.");

            if (existing.PatientNationalId != patientId)
                return ServiceResult<AdmissionDto>.Fail(ServiceError.ValidationFailed, "Target admission belongs to a different patient.");

            if (existing.DispatchId is not null)
                return ServiceResult<AdmissionDto>.Fail(ServiceError.Conflict, "Target admission is already linked to another dispatch.");

            existing.DispatchId = dispatchId;
            if (req.RoomBedNo is int bed) existing.RoomBedNo = bed;
            admission = existing;
        }
        else
        {
            var doctorId = req.AdmittingDoctorNationalId!.Trim();
            if (!await db.Doctors.AnyAsync(d => d.NationalId == doctorId, ct))
                return ServiceResult<AdmissionDto>.Fail(ServiceError.NotFound, "Admitting doctor not found.");

            var now = DateTime.UtcNow;
            admission = new Admission
            {
                AdmissionId = $"ADM-{now:yyyyMMddHHmmss}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}",
                PatientNationalId = patientId,
                AdmittingDoctor = doctorId,
                AdmissionDate = now,
                AdmissionStatus = string.IsNullOrWhiteSpace(req.AdmissionStatus) ? "Admitted" : req.AdmissionStatus.Trim(),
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
                return ServiceResult<AdmissionDto>.Fail(ServiceError.ValidationFailed, $"Invalid dispatch status. Allowed: {string.Join(", ", AllowedDispatchStatuses)}.");

            dispatch.DispatchStatus = AllowedDispatchStatuses.First(s => s.Equals(arrivalStatus, StringComparison.OrdinalIgnoreCase));
        }

        await db.SaveChangesAsync(ct);

        var loaded = await db.Admissions
            .AsNoTracking()
            .Include(a => a.PatientNational).ThenInclude(p => p.National)
            .Include(a => a.AdmittingDoctorNavigation).ThenInclude(d => d.National).ThenInclude(e => e.National)
            .FirstAsync(a => a.AdmissionId == admission.AdmissionId, ct);

        var pPerson = loaded.PatientNational.National;
        var dPerson = loaded.AdmittingDoctorNavigation.National.National;

        return ServiceResult<AdmissionDto>.Ok(new AdmissionDto(
            loaded.AdmissionId,
            loaded.AdmissionStatus,
            loaded.Reason,
            loaded.AdmissionDate,
            loaded.DischargeDate,
            loaded.RoomBedNo,
            loaded.DispatchId,
            loaded.PatientNationalId,
            $"{pPerson.FirstName} {pPerson.MiddleName} {pPerson.LastName}".Trim(),
            loaded.AdmittingDoctor,
            $"{dPerson.FirstName} {dPerson.MiddleName} {dPerson.LastName}".Trim()));
    }

    private async Task<AmbulanceDispatchDto?> LoadDispatchDtoAsync(long dispatchId, CancellationToken ct)
    {
        var d = await db.AmbulanceDispatches
            .AsNoTracking()
            .Include(x => x.Alert).ThenInclude(a => a.PatientNational).ThenInclude(p => p.National)
            .Include(x => x.Admission)
            .FirstOrDefaultAsync(x => x.DispatchId == dispatchId, ct);

        return d is null ? null : MapDispatch(d);
    }

    private static AmbulanceDispatchDto MapDispatch(AmbulanceDispatch d)
    {
        var p = d.Alert.PatientNational.National;
        return new AmbulanceDispatchDto(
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
            $"{p.FirstName} {p.MiddleName} {p.LastName}".Trim(),
            d.DispatchedBy,
            d.Admission?.AdmissionId);
    }
}

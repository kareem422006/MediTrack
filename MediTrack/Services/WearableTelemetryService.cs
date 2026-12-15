using System.Data;
using MediTrack.Data;
using MediTrack.Data.Entities;
using MediTrack.Dtos;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Services;

public class WearableTelemetryService(AppDbContext db)
{
    public async Task<ServiceResult<WearableDeviceDto>> RegisterDeviceAsync(
        string staffNationalId,
        RegisterWearableDeviceRequest req,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult<WearableDeviceDto>.Fail(ServiceError.Forbidden, "Only valid staff members can configure devices.");

        var serial = req.SerialCode.Trim();
        if (await db.WearableDevices.AnyAsync(d => d.SerialCode == serial, ct))
            return ServiceResult<WearableDeviceDto>.Fail(ServiceError.AlreadyExists, "A wearable device with this serial code already exists.");

        var nextId = (await db.WearableDevices.MaxAsync(d => (long?)d.DeviceId, ct) ?? 0) + 1;

        var device = new WearableDevice
        {
            DeviceId = nextId,
            SerialCode = serial,
            DeviceModel = req.DeviceModel.Trim(),
            FirmwareVer = req.FirmwareVer.Trim(),
            BatteryLevel = req.BatteryLevel,
            DeviceStatus = req.DeviceStatus.Trim(),
            ConfiguredBy = staffNationalId
        };

        db.WearableDevices.Add(device);
        await db.SaveChangesAsync(ct);

        return ServiceResult<WearableDeviceDto>.Ok(MapDevice(device));
    }

    public async Task<ServiceResult<WearableDeviceDto>> UpdateDeviceAsync(
        string staffNationalId,
        long deviceId,
        UpdateWearableDeviceRequest req,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult<WearableDeviceDto>.Fail(ServiceError.Forbidden, "Only valid staff members can configure devices.");

        var device = await db.WearableDevices.FirstOrDefaultAsync(d => d.DeviceId == deviceId, ct);
        if (device is null)
            return ServiceResult<WearableDeviceDto>.Fail(ServiceError.NotFound, "Wearable device not found.");

        if (!string.IsNullOrWhiteSpace(req.DeviceModel))
            device.DeviceModel = req.DeviceModel.Trim();
        if (!string.IsNullOrWhiteSpace(req.FirmwareVer))
            device.FirmwareVer = req.FirmwareVer.Trim();
        if (req.BatteryLevel is int battery)
            device.BatteryLevel = battery;
        if (!string.IsNullOrWhiteSpace(req.DeviceStatus))
            device.DeviceStatus = req.DeviceStatus.Trim();

        device.ConfiguredBy = staffNationalId;
        await db.SaveChangesAsync(ct);

        return ServiceResult<WearableDeviceDto>.Ok(MapDevice(device));
    }

    public async Task<ServiceResult> AssignDeviceAsync(
        string staffNationalId,
        long deviceId,
        AssignWearableDeviceRequest req,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult.Fail(ServiceError.Forbidden, "Only valid staff members can assign devices.");

        var patientId = req.PatientNationalId.Trim();
        if (!await db.Patients.AnyAsync(p => p.NationalId == patientId, ct))
            return ServiceResult.Fail(ServiceError.NotFound, "Patient not found.");

        var device = await db.WearableDevices.FirstOrDefaultAsync(d => d.DeviceId == deviceId, ct);
        if (device is null)
            return ServiceResult.Fail(ServiceError.NotFound, "Wearable device not found.");

        if (device.DeviceStatus.Equals("Retired", StringComparison.OrdinalIgnoreCase) ||
            device.DeviceStatus.Equals("Maintenance", StringComparison.OrdinalIgnoreCase))
        {
            return ServiceResult.Fail(ServiceError.ValidationFailed, $"Device cannot be assigned while status is '{device.DeviceStatus}'.");
        }

        if (await db.DeviceAssignments.AnyAsync(a => a.DeviceId == deviceId && a.ReturnedDate == null, ct))
            return ServiceResult.Fail(ServiceError.Conflict, "Wearable device is already assigned to a patient.");

        var issuedDate = req.IssuedDate ?? DateOnly.FromDateTime(DateTime.UtcNow);
        if (await db.DeviceAssignments.AnyAsync(a => a.NationalId == patientId && a.DeviceId == deviceId && a.IssuedDate == issuedDate, ct))
            return ServiceResult.Fail(ServiceError.AlreadyExists, "An assignment for this patient, device, and issued date already exists.");

        db.DeviceAssignments.Add(new DeviceAssignment
        {
            NationalId = patientId,
            DeviceId = deviceId,
            IssuedDate = issuedDate,
            ReturnedDate = null
        });

        device.DeviceStatus = "Assigned";
        device.ConfiguredBy = staffNationalId;

        await db.SaveChangesAsync(ct);
        return ServiceResult.Ok("Wearable device assigned to patient.");
    }

    public async Task<ServiceResult> ReturnDeviceAsync(
        string staffNationalId,
        long deviceId,
        ReturnWearableDeviceRequest req,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult.Fail(ServiceError.Forbidden, "Only valid staff members can process device returns.");

        var device = await db.WearableDevices.FirstOrDefaultAsync(d => d.DeviceId == deviceId, ct);
        if (device is null)
            return ServiceResult.Fail(ServiceError.NotFound, "Wearable device not found.");

        var assignmentQuery = db.DeviceAssignments
            .Where(a => a.DeviceId == deviceId && a.ReturnedDate == null);

        if (!string.IsNullOrWhiteSpace(req.PatientNationalId))
            assignmentQuery = assignmentQuery.Where(a => a.NationalId == req.PatientNationalId.Trim());

        var assignment = await assignmentQuery
            .OrderByDescending(a => a.IssuedDate)
            .FirstOrDefaultAsync(ct);

        if (assignment is null)
            return ServiceResult.Fail(ServiceError.NotFound, "No active assignment found for this wearable device.");

        var returnedDate = req.ReturnedDate ?? DateOnly.FromDateTime(DateTime.UtcNow);
        if (returnedDate < assignment.IssuedDate)
            return ServiceResult.Fail(ServiceError.ValidationFailed, "Returned date cannot be earlier than issued date.");

        assignment.ReturnedDate = returnedDate;
        device.DeviceStatus = string.IsNullOrWhiteSpace(req.DeviceStatusAfterReturn)
            ? "Available"
            : req.DeviceStatusAfterReturn.Trim();
        device.ConfiguredBy = staffNationalId;

        await db.SaveChangesAsync(ct);
        return ServiceResult.Ok("Wearable device return processed.");
    }

    public async Task<ServiceResult<IReadOnlyList<WearableHealthSummaryDto>>> GetWearableHealthAsync(
        string staffNationalId,
        string? status,
        bool lowBatteryOnly,
        int lowBatteryThreshold,
        bool assignedOnly,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult<IReadOnlyList<WearableHealthSummaryDto>>.Fail(ServiceError.Forbidden, "Staff profile not found.");

        var threshold = Math.Clamp(lowBatteryThreshold, 1, 100);

        var devices = await db.WearableDevices
            .AsNoTracking()
            .Include(d => d.DeviceAssignments.Where(da => da.ReturnedDate == null))
                .ThenInclude(da => da.National).ThenInclude(p => p.National)
            .ToListAsync(ct);

        var latestReadings = await db.TelemetryReadings
            .AsNoTracking()
            .GroupBy(t => t.DeviceId)
            .Select(g => new { DeviceId = g.Key, LastReadingTime = g.Max(x => x.ReadingTime) })
            .ToDictionaryAsync(x => x.DeviceId, x => (DateTime?)x.LastReadingTime, ct);

        var result = new List<WearableHealthSummaryDto>();
        foreach (var d in devices)
        {
            if (!string.IsNullOrWhiteSpace(status) && !d.DeviceStatus.Equals(status.Trim(), StringComparison.OrdinalIgnoreCase))
                continue;

            var isLow = d.BatteryLevel <= threshold;
            if (lowBatteryOnly && !isLow)
                continue;

            var active = d.DeviceAssignments.FirstOrDefault();
            if (assignedOnly && active is null)
                continue;

            string? patientName = null;
            if (active?.National?.National is Person p)
                patientName = $"{p.FirstName} {p.MiddleName} {p.LastName}".Trim();

            result.Add(new WearableHealthSummaryDto(
                d.DeviceId,
                d.SerialCode,
                d.DeviceModel,
                d.BatteryLevel,
                isLow,
                d.FirmwareVer,
                d.DeviceStatus,
                d.ConfiguredBy,
                active?.NationalId,
                patientName,
                active?.IssuedDate,
                latestReadings.GetValueOrDefault(d.DeviceId)));
        }

        return ServiceResult<IReadOnlyList<WearableHealthSummaryDto>>.Ok(result);
    }

    public async Task<ServiceResult<IReadOnlyList<StaffTelemetryStreamDto>>> GetIncomingTelemetryStreamAsync(
        string staffNationalId,
        long? deviceId,
        string? patientNationalId,
        DateTime? from,
        DateTime? to,
        int limit,
        CancellationToken ct)
    {
        if (!await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct))
            return ServiceResult<IReadOnlyList<StaffTelemetryStreamDto>>.Fail(ServiceError.Forbidden, "Staff profile not found.");

        var take = Math.Clamp(limit, 1, 500);

        var query = db.TelemetryReadings
            .AsNoTracking()
            .Include(t => t.Device)
                .ThenInclude(d => d.DeviceAssignments)
                    .ThenInclude(da => da.National).ThenInclude(p => p.National)
            .AsQueryable();

        if (deviceId is long did)
            query = query.Where(t => t.DeviceId == did);

        if (from is DateTime fromDt)
            query = query.Where(t => t.ReadingTime >= fromDt);

        if (to is DateTime toDt)
            query = query.Where(t => t.ReadingTime <= toDt);

        IReadOnlyList<DeviceAssignment>? patientAssignments = null;
        if (!string.IsNullOrWhiteSpace(patientNationalId))
        {
            var pid = patientNationalId.Trim();
            patientAssignments = await db.DeviceAssignments
                .AsNoTracking()
                .Where(da => da.NationalId == pid)
                .ToListAsync(ct);

            var patientDeviceIds = patientAssignments.Select(da => da.DeviceId).Distinct().ToList();
            if (patientDeviceIds.Count == 0)
                return ServiceResult<IReadOnlyList<StaffTelemetryStreamDto>>.Ok([]);

            query = query.Where(t => patientDeviceIds.Contains(t.DeviceId));
        }

        var readings = await query
            .OrderByDescending(t => t.ReadingTime)
            .Take(take)
            .ToListAsync(ct);

        if (patientAssignments is not null)
        {
            readings = readings.Where(t =>
            {
                var readingDate = DateOnly.FromDateTime(t.ReadingTime);
                return patientAssignments.Any(da =>
                    da.DeviceId == t.DeviceId &&
                    da.IssuedDate <= readingDate &&
                    (da.ReturnedDate == null || da.ReturnedDate >= readingDate));
            }).ToList();
        }

        var dtos = readings.Select(t =>
        {
            var readingDate = DateOnly.FromDateTime(t.ReadingTime);
            var assignment = t.Device.DeviceAssignments
                .Where(da => da.IssuedDate <= readingDate && (da.ReturnedDate == null || da.ReturnedDate >= readingDate))
                .OrderByDescending(da => da.IssuedDate)
                .FirstOrDefault();

            string? pName = null;
            if (assignment?.National?.National is Person p)
                pName = $"{p.FirstName} {p.MiddleName} {p.LastName}".Trim();

            var (score, severity, _) = TelemetryAnomalyHelper.Evaluate(t.HeartRateBpm, t.SpO2Percentage, t.EcgRhythm);

            return new StaffTelemetryStreamDto(
                t.DeviceId,
                t.Device.SerialCode,
                t.Device.DeviceModel,
                t.Device.DeviceStatus,
                t.Device.BatteryLevel,
                assignment?.NationalId,
                pName,
                t.ReadingTime,
                t.HeartRateBpm,
                t.SpO2Percentage,
                t.EcgRhythm,
                score,
                severity);
        }).ToList();

        return ServiceResult<IReadOnlyList<StaffTelemetryStreamDto>>.Ok(dtos);
    }

    public async Task<ServiceResult<ProcessTelemetryResponseDto>> ProcessTelemetryAndEmergencyAsync(
        string? callerNationalId,
        IngestTelemetryRequest req,
        CancellationToken ct)
    {
        string? staffId = null;
        if (!string.IsNullOrWhiteSpace(callerNationalId) &&
            await db.Staff.AnyAsync(s => s.NationalId == callerNationalId, ct))
        {
            staffId = callerNationalId;
        }

        try
        {
            var conn = db.Database.GetDbConnection();
            var shouldClose = conn.State != ConnectionState.Open;
            if (shouldClose)
                await db.Database.OpenConnectionAsync(ct);

            try
            {
                await using var cmd = conn.CreateCommand();
                cmd.CommandText = "dbo.sp_ProcessTelemetryAndEmergencyResponse";
                cmd.CommandType = CommandType.StoredProcedure;

                cmd.Parameters.Add(new SqlParameter("@DeviceId", SqlDbType.BigInt) { Value = req.DeviceId });
                cmd.Parameters.Add(new SqlParameter("@ReadingTime", SqlDbType.DateTime) { Value = (object?)req.ReadingTime ?? DBNull.Value });
                cmd.Parameters.Add(new SqlParameter("@HeartRateBpm", SqlDbType.Int) { Value = (object?)req.HeartRateBpm ?? DBNull.Value });
                cmd.Parameters.Add(new SqlParameter("@SpO2Percentage", SqlDbType.Float) { Value = (object?)req.SpO2Percentage ?? DBNull.Value });
                cmd.Parameters.Add(new SqlParameter("@EcgRhythm", SqlDbType.VarChar, 50) { Value = (object?)req.EcgRhythm ?? DBNull.Value });
                cmd.Parameters.Add(new SqlParameter("@BloodPressure", SqlDbType.VarChar, 50) { Value = (object?)req.BloodPressure ?? DBNull.Value });
                cmd.Parameters.Add(new SqlParameter("@GpsLatitude", SqlDbType.Float) { Value = (object?)req.GpsLatitude ?? DBNull.Value });
                cmd.Parameters.Add(new SqlParameter("@GpsLongitude", SqlDbType.Float) { Value = (object?)req.GpsLongitude ?? DBNull.Value });
                cmd.Parameters.Add(new SqlParameter("@VehiclePlate", SqlDbType.VarChar, 10) { Value = (object?)req.VehiclePlate ?? DBNull.Value });
                cmd.Parameters.Add(new SqlParameter("@DispatchedBy", SqlDbType.VarChar, 20) { Value = (object?)staffId ?? DBNull.Value });

                await using var reader = await cmd.ExecuteReaderAsync(ct);
                if (!await reader.ReadAsync(ct))
                {
                    return ServiceResult<ProcessTelemetryResponseDto>.Fail(
                        ServiceError.ValidationFailed,
                        "Stored procedure did not return telemetry processing output.");
                }

                var dto = new ProcessTelemetryResponseDto(
                    reader.GetInt64(reader.GetOrdinal("DeviceId")),
                    reader.GetString(reader.GetOrdinal("PatientNationalId")),
                    reader.GetDateTime(reader.GetOrdinal("ReadingTime")),
                    reader.GetDouble(reader.GetOrdinal("AnomalyScore")),
                    reader.GetBoolean(reader.GetOrdinal("AlertRaised")),
                    reader.IsDBNull(reader.GetOrdinal("AlertId")) ? null : reader.GetString(reader.GetOrdinal("AlertId")),
                    reader.IsDBNull(reader.GetOrdinal("SeverityLevel")) ? null : reader.GetString(reader.GetOrdinal("SeverityLevel")),
                    reader.IsDBNull(reader.GetOrdinal("AlertType")) ? null : reader.GetString(reader.GetOrdinal("AlertType")),
                    reader.GetBoolean(reader.GetOrdinal("AmbulanceDispatched")),
                    reader.IsDBNull(reader.GetOrdinal("DispatchId")) ? null : reader.GetInt64(reader.GetOrdinal("DispatchId")),
                    reader.IsDBNull(reader.GetOrdinal("VehiclePlate")) ? null : reader.GetString(reader.GetOrdinal("VehiclePlate")));

                return ServiceResult<ProcessTelemetryResponseDto>.Ok(dto);
            }
            finally
            {
                if (shouldClose)
                    await db.Database.CloseConnectionAsync();
            }
        }
        catch (SqlException ex) when (ex.Number is 50010 or 50011 or 50012 or 50013)
        {
            var err = ex.Number switch
            {
                50010 or 50011 => ServiceError.NotFound,
                50012 => ServiceError.ValidationFailed,
                50013 => ServiceError.Conflict,
                _ => ServiceError.ValidationFailed
            };
            return ServiceResult<ProcessTelemetryResponseDto>.Fail(err, ex.Message);
        }
    }

    private static WearableDeviceDto MapDevice(WearableDevice d) =>
        new(d.DeviceId, d.SerialCode, d.DeviceModel, d.BatteryLevel, d.FirmwareVer, d.DeviceStatus, d.ConfiguredBy);
}

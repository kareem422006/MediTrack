namespace MediTrack.Dtos;

public record VitalSignDto(
    DateTime RecordedAt,
    string Source,
    string? BloodPressure,
    double? OxygenSaturation,
    double? Temperature,
    double? Weight,
    int? HeartRate,
    string? RecordedByNationalId,
    string? RecordedByName,
    long? TeleDeviceId,
    DateTime? TeleReadingTime,
    string? DeviceModel,
    int? TelemetryHeartRateBpm,
    double? TelemetrySpO2Percentage,
    string? TelemetryEcgRhythm);

public record TelemetryReadingDto(
    long DeviceId,
    string DeviceModel,
    string SerialCode,
    DateTime ReadingTime,
    int? HeartRateBpm,
    double? SpO2Percentage,
    string? EcgRhythm);

public record VitalSignsHistoryResponse(
    string PatientNationalId,
    IReadOnlyList<VitalSignDto> VitalSigns,
    IReadOnlyList<TelemetryReadingDto> UnlinkedTelemetryReadings);

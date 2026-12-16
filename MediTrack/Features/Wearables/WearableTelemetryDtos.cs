using System.ComponentModel.DataAnnotations;

namespace MediTrack.Features.Wearables;

public record RegisterWearableDeviceRequest
{
    [Required, StringLength(30)]
    public string SerialCode { get; init; } = string.Empty;

    [Required, StringLength(50)]
    public string DeviceModel { get; init; } = string.Empty;

    [Required, StringLength(30)]
    public string FirmwareVer { get; init; } = string.Empty;

    [Range(0, 100)]
    public int BatteryLevel { get; init; } = 100;

    [Required, StringLength(20)]
    public string DeviceStatus { get; init; } = "Available";
}

public record UpdateWearableDeviceRequest
{
    [StringLength(50)]
    public string? DeviceModel { get; init; }

    [StringLength(30)]
    public string? FirmwareVer { get; init; }

    [Range(0, 100)]
    public int? BatteryLevel { get; init; }

    [StringLength(20)]
    public string? DeviceStatus { get; init; }
}

public record AssignWearableDeviceRequest
{
    [Required, StringLength(20)]
    public string PatientNationalId { get; init; } = string.Empty;

    public DateOnly? IssuedDate { get; init; }
}

public record ReturnWearableDeviceRequest
{
    public string? PatientNationalId { get; init; }

    public DateOnly? ReturnedDate { get; init; }

    [StringLength(20)]
    public string DeviceStatusAfterReturn { get; init; } = "Available";
}

public record WearableDeviceDto(
    long DeviceId,
    string SerialCode,
    string DeviceModel,
    int BatteryLevel,
    string FirmwareVer,
    string DeviceStatus,
    string ConfiguredByStaffId);

public record WearableHealthSummaryDto(
    long DeviceId,
    string SerialCode,
    string DeviceModel,
    int BatteryLevel,
    bool IsLowBattery,
    string FirmwareVer,
    string DeviceStatus,
    string ConfiguredByStaffId,
    string? AssignedPatientNationalId,
    string? AssignedPatientName,
    DateOnly? IssuedDate,
    DateTime? LastReadingTime);

public record StaffTelemetryStreamDto(
    long DeviceId,
    string SerialCode,
    string DeviceModel,
    string DeviceStatus,
    int BatteryLevel,
    string? PatientNationalId,
    string? PatientName,
    DateTime ReadingTime,
    int? HeartRateBpm,
    double? SpO2Percentage,
    string? EcgRhythm,
    double AnomalyScore,
    string? SeverityLevel);

public record IngestTelemetryRequest : IValidatableObject
{
    [Required]
    public long DeviceId { get; init; }

    public DateTime? ReadingTime { get; init; }

    [Range(20, 300)]
    public int? HeartRateBpm { get; init; }

    [Range(0, 100)]
    public double? SpO2Percentage { get; init; }

    [StringLength(50)]
    public string? EcgRhythm { get; init; }

    [StringLength(50)]
    public string? BloodPressure { get; init; }

    [Range(-90, 90)]
    public double? GpsLatitude { get; init; }

    [Range(-180, 180)]
    public double? GpsLongitude { get; init; }

    [StringLength(10)]
    public string? VehiclePlate { get; init; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (HeartRateBpm is null && SpO2Percentage is null && string.IsNullOrWhiteSpace(EcgRhythm))
        {
            yield return new ValidationResult(
                "At least one telemetry metric (HeartRateBpm, SpO2Percentage, or EcgRhythm) must be provided.",
                [nameof(HeartRateBpm)]);
        }
    }
}

public record ProcessTelemetryResponseDto(
    long DeviceId,
    string PatientNationalId,
    DateTime ReadingTime,
    double AnomalyScore,
    bool AlertRaised,
    string? AlertId,
    string? SeverityLevel,
    string? AlertType,
    bool AmbulanceDispatched,
    long? DispatchId,
    string? VehiclePlate);

using System.ComponentModel.DataAnnotations;

namespace MediTrack.Dtos;

public record TelemetryReadingDto(
    long DeviceId,
    string SerialCode,
    string DeviceModel,
    DateTime ReadingTime,
    int? HeartRateBpm,
    double? SpO2Percentage,
    string? EcgRhythm,
    double AnomalyScore,
    string? SeverityLevel);

public record MonitoredPatientTelemetryDto(
    string PatientNationalId,
    string PatientName,
    long DeviceId,
    string SerialCode,
    string DeviceModel,
    string DeviceStatus,
    int BatteryLevel,
    DateOnly IssuedDate,
    DateOnly? ReturnedDate,
    IReadOnlyList<TelemetryReadingDto> Readings);

public record AlertDispatchSummaryDto(
    long DispatchId,
    string VehiclePlate,
    DateTime DispatchTime,
    string DispatchStatus,
    double GpsLatitude,
    double GpsLongitude);

public record ClinicalAlertDto(
    string AlertId,
    string AlertStatus,
    string SeverityLevel,
    string AlertType,
    DateTime TriggeredAt,
    DateTime? AckTime,
    string? ReviewedByDoctorNationalId,
    string? ReviewedByDoctorName,
    string PatientNationalId,
    string PatientName,
    long TeleDeviceId,
    DateTime TeleReadingTime,
    int? HeartRateBpm,
    double? SpO2Percentage,
    string? EcgRhythm,
    double AnomalyScore,
    AlertDispatchSummaryDto? AmbulanceDispatch);

public record UpdateAlertStatusRequest
{
    [Required, StringLength(50)]
    public string AlertStatus { get; init; } = "";
}

public record InitiateFollowUpCareRequest
{
    public DateOnly? AppointmentDate { get; init; }

    public TimeOnly? AppointmentTime { get; init; }

    [Required, StringLength(250)]
    public string Reason { get; init; } = "";

    [StringLength(500)]
    public string? Diagnosis { get; init; }

    [StringLength(500)]
    public string? Notes { get; init; }

    public bool ResolveAlert { get; init; } = true;
}

public record InitiateEmergencyAdmissionRequest
{
    [Required, StringLength(500)]
    public string Reason { get; init; } = "";

    [Range(1, int.MaxValue)]
    public int? RoomBedNo { get; init; }

    [StringLength(50)]
    public string? AdmissionStatus { get; init; }

    public bool LinkDispatchIfAvailable { get; init; } = true;

    public bool EscalateAlert { get; init; } = true;
}

public record FollowUpCareResultDto(
    string AlertId,
    string AlertStatus,
    long AppointmentId,
    string? MedicalRecordId);

public record EmergencyAdmissionResultDto(
    string AlertId,
    string AlertStatus,
    string AdmissionId,
    string AdmissionStatus,
    DateTime AdmissionDate,
    int? RoomBedNo,
    long? DispatchId);

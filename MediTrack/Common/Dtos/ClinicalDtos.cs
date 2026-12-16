using System.ComponentModel.DataAnnotations;

namespace MediTrack.Common.Dtos;

public record ChangePasswordRequest
{
    [Required]
    public string CurrentPassword { get; init; } = string.Empty;

    [Required, StringLength(100, MinimumLength = 8)]
    public string NewPassword { get; init; } = string.Empty;
}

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

public record ShiftDto(
    long ShiftId,
    DateOnly ShiftDate,
    TimeOnly StartTime,
    TimeOnly EndTime,
    string ShiftType);

public record PatientSearchItemDto(
    string NationalId,
    string FullName,
    int Age,
    string Gender,
    string? BloodType,
    IReadOnlyList<string> Allergies,
    string? EmergencyContactName,
    string? EmergencyContactPhone,
    string? EmergencyRelationship);

public record TestOrderResultDto(
    string OrderNo,
    string RecordId,
    string TestId,
    string TestName,
    string Category,
    string SampleType,
    string NormalRange,
    string OrderStatus,
    DateTime OrderDate,
    string? ResultValue,
    string? ResultNotes,
    DateTime? ResultUploadDate,
    string? PerformedBy,
    string? PerformedByName);

public record AdmissionDto(
    string AdmissionId,
    string PatientNationalId,
    string PatientName,
    string AdmittingDoctorNationalId,
    string AdmittingDoctorName,
    DateTime AdmissionDate,
    DateOnly? DischargeDate,
    int LengthOfStayDays,
    int? RoomBedNo,
    string AdmissionStatus,
    string Reason,
    long? DispatchId);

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

public record PatientAlertDto(
    string AlertId,
    string AlertType,
    string SeverityLevel,
    string AlertStatus,
    DateTime TriggeredAt,
    DateTime? AckTime,
    string? ReviewedByDoctorName,
    long TeleDeviceId,
    DateTime TeleReadingTime,
    int? HeartRateBpm,
    double? SpO2Percentage,
    string? EcgRhythm,
    double AnomalyScore,
    AlertDispatchSummaryDto? AmbulanceDispatch);

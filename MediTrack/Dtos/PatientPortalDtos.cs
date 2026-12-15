using System.ComponentModel.DataAnnotations;

namespace MediTrack.Dtos;

public record PatientContactDto(
    string NationalId,
    string? Username,
    string FirstName,
    string MiddleName,
    string LastName,
    string Gender,
    DateOnly BirthDate,
    string? Email,
    string Street,
    string City,
    string Governorate,
    IReadOnlyList<string> PhoneNumbers);

public record UpdatePatientContactRequest : IValidatableObject
{
    [EmailAddress, StringLength(100)]
    public string? Email { get; init; }

    [StringLength(30)]
    public string? Street { get; init; }

    [StringLength(20)]
    public string? City { get; init; }

    [StringLength(40)]
    public string? Governorate { get; init; }

    public IReadOnlyList<string>? PhoneNumbers { get; init; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (PhoneNumbers is null) yield break;
        foreach (var phone in PhoneNumbers)
        {
            var trimmed = phone?.Trim();
            if (string.IsNullOrEmpty(trimmed))
                yield return new ValidationResult("Phone number cannot be empty.", [nameof(PhoneNumbers)]);
            else if (trimmed.Length > 20)
                yield return new ValidationResult("Phone number cannot exceed 20 characters.", [nameof(PhoneNumbers)]);
        }
    }
}

public record ChangePasswordRequest
{
    [Required]
    public string CurrentPassword { get; init; } = "";

    [Required, StringLength(100, MinimumLength = 8)]
    public string NewPassword { get; init; } = "";
}

public record PatientMedicalInfoDto(
    string? BloodType,
    IReadOnlyList<string> Allergies,
    string? EmergencyContactName,
    string? EmergencyContactPhone,
    string? EmergencyRelationship);

public record UpdateEmergencyContactRequest
{
    [Required, StringLength(50)]
    public string EmergencyContactName { get; init; } = "";

    [Required, StringLength(20)]
    public string EmergencyContactPhone { get; init; } = "";

    [Required, StringLength(20)]
    public string EmergencyRelationship { get; init; } = "";
}

public record PatientInsuranceDto(
    bool HasInsurance,
    string? CompanyId,
    string? CompanyName,
    string? PolicyType,
    string? PhoneNo,
    string? Email,
    string? Address,
    string? PolicyNo,
    DateOnly? ExpiryDate,
    bool IsExpired,
    double? DiscountPercentage,
    double? CoverageLimit);

public record PatientAdmissionDto(
    string AdmissionId,
    int? RoomBedNo,
    DateTime AdmissionDate,
    DateOnly? DischargeDate,
    int LengthOfStayDays,
    string Reason,
    string AdmissionStatus,
    string AdmittingDoctorNationalId,
    string AdmittingDoctorName,
    long? DispatchId);

public record PatientSurgeryDto(
    long SurgeryId,
    string ProcedureName,
    DateOnly SurgeryDate,
    TimeOnly StartTime,
    TimeOnly EndTime,
    int OperatingRoomId,
    string OperatingRoomName,
    int Floor,
    string DepartmentName,
    string SurgeryStatus,
    string DoctorNationalId,
    string DoctorName);

public record PatientWearableAssignmentDto(
    long DeviceId,
    string DeviceModel,
    string SerialCode,
    int BatteryLevel,
    string DeviceStatus,
    string FirmwareVer,
    DateOnly IssuedDate,
    DateOnly? ReturnedDate,
    IReadOnlyList<TelemetryReadingDto> TelemetryReadings);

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

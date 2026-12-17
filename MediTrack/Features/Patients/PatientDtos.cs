using System.ComponentModel.DataAnnotations;
using MediTrack.Common.Dtos;
using MediTrack.Features.Auth;

namespace MediTrack.Features.Patients;

public record PatientDoctorSearchItemDto(
    string NationalId,
    string FullName,
    string Specialization,
    long LicenseNo,
    int ConsultationFee,
    int? DeptId,
    string? DeptName,
    int? Building,
    int? Floor,
    string? DepartmentPhone,
    IReadOnlyList<ShiftDto> UpcomingShifts);

public record BookOutpatientAppointmentRequest(
    [Required, StringLength(20)] string DoctorNationalId,
    [Required] DateOnly? AppointmentDate,
    [Required] TimeOnly? AppointmentTime,
    [Required, StringLength(250)] string Reason);

public record PatientAppointmentDto(
    long AppointmentId,
    DateOnly AppointmentDate,
    TimeOnly AppointmentTime,
    string ApptStatus,
    string Reason,
    bool IsUpcoming,
    string DoctorNationalId,
    string DoctorName,
    string Specialization,
    int ConsultationFee,
    string? DeptName);

public record PatientMedicalRecordDto(
    string RecordId,
    DateTime RecordDate,
    DateTime? LastUpdated,
    string Diagnosis,
    string? Notes,
    IReadOnlyList<string> Symptoms,
    string AttendingDoctorNationalId,
    string AttendingDoctorName,
    string AttendingDoctorSpecialization,
    string? AttendingDoctorDepartment);

public record PatientTestOrderDto(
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
    string OrderingDoctorName,
    string? PerformedByName);

public record PatientPrescriptionDto(
    string PrescriptionNo,
    string RecordId,
    DateTime RecordDate,
    string MedicationName,
    double Dosage,
    string Frequency,
    string Duration,
    int Quantity,
    string RxStatus,
    DateOnly? DispensedDate,
    string? DispensedByName,
    string PrescribingDoctorName);

public record PatientContactDto(
    string NationalId,
    string? Username,
    string FirstName,
    string? MiddleName,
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

    [StringLength(150)]
    public string? Street { get; init; }

    [StringLength(80)]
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

public record PatientMedicalInfoDto(
    string? BloodType,
    IReadOnlyList<string> Allergies,
    string? EmergencyContactName,
    string? EmergencyContactPhone,
    string? EmergencyRelationship);

public record UpdateEmergencyContactRequest
{
    [Required, StringLength(50)]
    public string EmergencyContactName { get; init; } = string.Empty;

    [Required, StringLength(20)]
    public string EmergencyContactPhone { get; init; } = string.Empty;

    [Required, StringLength(20)]
    public string EmergencyRelationship { get; init; } = string.Empty;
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
    decimal? DiscountPercentage,
    decimal? CoverageLimit);

public record PatientAdmissionDto(
    string AdmissionId,
    int? RoomBedNo,
    DateTime AdmissionDate,
    DateTime? DischargeDate,
    int LengthOfStayDays,
    string Reason,
    string AdmissionStatus,
    string AdmittingDoctorNationalId,
    string AdmittingDoctorName,
    long? DispatchId);

public record PatientSurgeryDto(
    long SurgeryId,
    string ProcedureName,
    DateTime StartDatetime,
    DateTime EndDatetime,
    int OperatingRoomId,
    string OperatingRoomName,
    int Floor,
    string DepartmentName,
    string SurgeryStatus,
    string DoctorNationalId,
    string DoctorName);

public record PatientPortalTelemetryReadingDto(
    long DeviceId,
    string SerialCode,
    string DeviceModel,
    DateTime ReadingTime,
    int? HeartRateBpm,
    double? SpO2Percentage,
    string? EcgRhythm,
    double AnomalyScore,
    string? SeverityLevel);

public record PatientWearableAssignmentDto(
    long DeviceId,
    string DeviceModel,
    string SerialCode,
    int BatteryLevel,
    string DeviceStatus,
    string FirmwareVer,
    DateOnly IssuedDate,
    DateOnly? ReturnedDate,
    IReadOnlyList<PatientPortalTelemetryReadingDto> TelemetryReadings);

public record StaffRegisterPatientRequest : PersonRequestBase
{
    public PatientDetails? Patient { get; init; }

    public IReadOnlyList<string>? Allergies { get; init; }

    public DateOnly? RegistrationDate { get; init; }

    public bool ConfirmEmailImmediately { get; init; } = true;
}

public record LinkEmployeeAsPatientRequest
{
    [Required, StringLength(20)]
    public string EmployeeNationalId { get; init; } = string.Empty;

    public PatientDetails? Patient { get; init; }

    public IReadOnlyList<string>? Allergies { get; init; }

    public DateOnly? RegistrationDate { get; init; }
}

public record StaffUpdatePatientRequest : IValidatableObject
{
    [StringLength(40)]
    public string? FirstName { get; init; }

    [StringLength(40)]
    public string? MiddleName { get; init; }

    [StringLength(40)]
    public string? LastName { get; init; }

    [StringLength(10)]
    public string? Gender { get; init; }

    public DateOnly? BirthDate { get; init; }

    [EmailAddress, StringLength(100)]
    public string? Email { get; init; }

    [StringLength(150)]
    public string? Street { get; init; }

    [StringLength(80)]
    public string? City { get; init; }

    [StringLength(40)]
    public string? Governorate { get; init; }

    public IReadOnlyList<string>? PhoneNumbers { get; init; }

    [StringLength(20)]
    public string? BloodType { get; init; }

    [StringLength(50)]
    public string? EmergencyContactName { get; init; }

    [StringLength(20)]
    public string? EmergencyContactPhone { get; init; }

    [StringLength(20)]
    public string? EmergencyRelationship { get; init; }

    public IReadOnlyList<string>? Allergies { get; init; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (PhoneNumbers is not null)
        {
            foreach (var p in PhoneNumbers)
            {
                var trimmed = p?.Trim();
                if (string.IsNullOrEmpty(trimmed))
                    yield return new ValidationResult("Phone number cannot be empty.", [nameof(PhoneNumbers)]);
                else if (trimmed.Length > 20)
                    yield return new ValidationResult("Phone number cannot exceed 20 characters.", [nameof(PhoneNumbers)]);
            }
        }

        if (Allergies is not null)
        {
            foreach (var a in Allergies)
            {
                var trimmed = a?.Trim();
                if (string.IsNullOrEmpty(trimmed))
                    yield return new ValidationResult("Allergy entry cannot be empty.", [nameof(Allergies)]);
                else if (trimmed.Length > 100)
                    yield return new ValidationResult("Allergy entry cannot exceed 100 characters.", [nameof(Allergies)]);
            }
        }
    }
}

public record UpdatePatientInsuranceRequest : IValidatableObject
{
    [StringLength(50)]
    public string? CompanyId { get; init; }

    [StringLength(50)]
    public string? PolicyNo { get; init; }

    public DateOnly? ExpiryDate { get; init; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (!string.IsNullOrWhiteSpace(CompanyId) && string.IsNullOrWhiteSpace(PolicyNo))
            yield return new ValidationResult("Policy number is required when enrolling in an insurance company.", [nameof(PolicyNo)]);
    }
}

public record PatientDetailDto(
    string NationalId,
    string? Username,
    string? Email,
    string FirstName,
    string? MiddleName,
    string LastName,
    string Gender,
    DateOnly BirthDate,
    string Street,
    string City,
    string Governorate,
    IReadOnlyList<string> PhoneNumbers,
    bool IsEmployee,
    string? BloodType,
    IReadOnlyList<string> Allergies,
    string? EmergencyContactName,
    string? EmergencyContactPhone,
    string? EmergencyRelationship,
    string? RegisteredByStaffId,
    DateOnly? RegistrationDate,
    string? CompanyId,
    string? CompanyName,
    string? PolicyNo,
    DateOnly? ExpiryDate,
    decimal? DiscountPercentage,
    decimal? CoverageLimit);

public record StaffInsuranceCompanyDto(
    string CompanyId,
    string CompanyName,
    string PolicyType,
    decimal DiscountPercentage,
    decimal CoverageLimit,
    string PhoneNo,
    string Email,
    string Address);

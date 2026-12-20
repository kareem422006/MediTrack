using System.ComponentModel.DataAnnotations;
using MediTrack.Common.Dtos;

namespace MediTrack.Features.Doctors;

public record DoctorDepartmentDto(
    int DeptId,
    string DeptName,
    int Building,
    int Floor,
    string PhoneNo,
    bool IsHead,
    DateOnly? HeadStartDate);

public record DoctorProfileResponse(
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
    long LicenseNo,
    string Specialization,
    int ConsultationFee,
    DateOnly HireDate,
    DoctorDepartmentDto? Department,
    IReadOnlyList<ShiftDto> Shifts);

public record UpdateDoctorContactRequest : IValidatableObject
{
    [Required, EmailAddress, StringLength(100)]
    public string Email { get; init; } = string.Empty;

    [Required, StringLength(150)]
    public string Street { get; init; } = string.Empty;

    [Required, StringLength(80)]
    public string City { get; init; } = string.Empty;

    [Required, StringLength(40)]
    public string Governorate { get; init; } = string.Empty;

    public IReadOnlyList<string>? PhoneNumbers { get; init; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (PhoneNumbers is null) yield break;

        foreach (var raw in PhoneNumbers)
        {
            var phone = raw?.Trim();
            if (string.IsNullOrEmpty(phone))
                yield return new ValidationResult("Phone number cannot be empty.", [nameof(PhoneNumbers)]);
            else if (phone.Length > 20)
                yield return new ValidationResult("Phone number cannot exceed 20 characters.", [nameof(PhoneNumbers)]);
        }
    }
}

public record DepartmentPersonnelDto(
    string NationalId,
    string FullName,
    string? Email,
    string Role,
    string? Specialization,
    string? JobRole,
    DateOnly HireDate,
    int ShiftCount);

public record DoctorOperatingRoomDto(
    int OrId,
    string OrName,
    string OrStatus,
    int Floor,
    int DeptId,
    string DeptName);

public record DepartmentWorkloadSummaryDto(
    int TotalPersonnel,
    int TotalDoctors,
    int TotalStaff,
    int TotalOperatingRooms,
    int AvailableOperatingRooms,
    int TotalAppointments,
    int ScheduledAppointments,
    int CompletedAppointments,
    int ActiveAdmissions,
    int TotalSurgeries,
    int ScheduledSurgeries,
    int InProgressSurgeries,
    int CompletedSurgeries,
    int TotalShifts);

public record DepartmentHeadOverviewResponse(
    int DeptId,
    string DeptName,
    int Building,
    int Floor,
    string PhoneNo,
    DateOnly? HeadStartDate,
    IReadOnlyList<DepartmentPersonnelDto> Personnel,
    IReadOnlyList<DoctorOperatingRoomDto> OperatingRooms,
    DepartmentWorkloadSummaryDto WorkloadSummary);

public record AppointmentPatientDto(
    string NationalId,
    string FullName,
    int Age,
    string Gender,
    string? BloodType,
    IReadOnlyList<string> PhoneNumbers,
    string? EmergencyContactName,
    string? EmergencyContactPhone,
    string? EmergencyRelationship);

public record DoctorAppointmentDto(
    long AppointmentId,
    DateOnly AppointmentDate,
    TimeOnly AppointmentTime,
    string ApptStatus,
    string Reason,
    bool IsUpcoming,
    AppointmentPatientDto Patient);

public record BookFollowUpAppointmentRequest(
    [Required, StringLength(20)] string PatientNationalId,
    [Required] DateOnly? AppointmentDate,
    [Required] TimeOnly? AppointmentTime,
    [Required, StringLength(250)] string Reason);

public record UpdateAppointmentStatusRequest(
    [Required, StringLength(30)] string Status);

public record ClinicalHistoryRecordDto(
    string RecordId,
    DateTime RecordDate,
    DateTime? LastUpdated,
    string Diagnosis,
    string? Notes,
    IReadOnlyList<string> Symptoms,
    string DoctorNationalId,
    string DoctorName,
    IReadOnlyList<TestOrderResultDto> TestOrders,
    IReadOnlyList<DoctorPrescriptionDto> Prescriptions);

public record ClinicalHistoryAdmissionDto(
    string AdmissionId,
    DateTime AdmissionDate,
    DateOnly? DischargeDate,
    int LengthOfStayDays,
    string AdmissionStatus,
    string Reason,
    int? RoomBedNo,
    string AdmittingDoctor,
    string AdmittingDoctorName);

public record ClinicalHistorySurgeryDto(
    long SurgeryId,
    string ProcedureName,
    DateOnly SurgeryDate,
    TimeOnly StartTime,
    TimeOnly EndTime,
    string SurgeryStatus,
    int OrId,
    string OrName,
    string DoctorNationalId,
    string DoctorName);

public record ClinicalHistoryAppointmentDto(
    long AppointmentId,
    DateOnly AppointmentDate,
    TimeOnly AppointmentTime,
    string ApptStatus,
    string Reason,
    string DoctorNationalId,
    string DoctorName);

public record PatientProfileDetailResponse(
    string NationalId,
    string FullName,
    DateOnly BirthDate,
    int Age,
    string Gender,
    string? BloodType,
    string? Email,
    string Street,
    string City,
    string Governorate,
    IReadOnlyList<string> PhoneNumbers,
    string? EmergencyContactName,
    string? EmergencyContactPhone,
    string? EmergencyRelationship,
    IReadOnlyList<string> Allergies,
    string? InsuranceCompanyName,
    string? PolicyNo,
    DateOnly? InsuranceExpiryDate,
    IReadOnlyList<ClinicalHistoryRecordDto> MedicalRecords,
    IReadOnlyList<ClinicalHistoryAdmissionDto> Admissions,
    IReadOnlyList<ClinicalHistorySurgeryDto> Surgeries,
    IReadOnlyList<ClinicalHistoryAppointmentDto> Appointments);

public record CreateMedicalRecordRequest(
    [Required, StringLength(20)] string PatientNationalId,
    DateTime? RecordDate,
    [Required, StringLength(500)] string Diagnosis,
    [StringLength(500)] string? Notes,
    IReadOnlyList<string>? Symptoms) : IValidatableObject
{
    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (Symptoms is null) yield break;
        foreach (var s in Symptoms)
        {
            if (!string.IsNullOrWhiteSpace(s) && s.Trim().Length > 100)
                yield return new ValidationResult("Each symptom cannot exceed 100 characters.", [nameof(Symptoms)]);
        }
    }
}

public record UpdateMedicalRecordRequest(
    DateTime? RecordDate,
    [Required, StringLength(500)] string Diagnosis,
    [StringLength(500)] string? Notes,
    IReadOnlyList<string>? Symptoms) : IValidatableObject
{
    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (Symptoms is null) yield break;
        foreach (var s in Symptoms)
        {
            if (!string.IsNullOrWhiteSpace(s) && s.Trim().Length > 100)
                yield return new ValidationResult("Each symptom cannot exceed 100 characters.", [nameof(Symptoms)]);
        }
    }
}

public record MedicalRecordResponse(
    string RecordId,
    string PatientNationalId,
    string DoctorNationalId,
    DateTime RecordDate,
    DateTime? LastUpdated,
    string Diagnosis,
    string? Notes,
    IReadOnlyList<string> Symptoms);

public record DoctorDiagnosticTestDto(
    string TestId,
    string TestName,
    string Category,
    string SampleType,
    string NormalRange,
    double Price);

public record CreateTestOrderRequest(
    [Required, StringLength(50)] string TestId,
    DateTime? OrderDate);

public record CreatePrescriptionRequest(
    [Required, StringLength(50)] string MedicationName,
    [Range(0.0001, double.MaxValue)] double Dosage,
    [Required, StringLength(50)] string Frequency,
    [Required, StringLength(50)] string Duration,
    [Range(1, int.MaxValue)] int Quantity,
    [StringLength(50)] string? RxStatus);

public record UpdatePrescriptionRequest(
    [Required, StringLength(50)] string MedicationName,
    [Range(0.0001, double.MaxValue)] double Dosage,
    [Required, StringLength(50)] string Frequency,
    [Required, StringLength(50)] string Duration,
    [Range(1, int.MaxValue)] int Quantity,
    [StringLength(50)] string? RxStatus);

public record DoctorPrescriptionDto(
    string PrescriptionNo,
    string RecordId,
    string MedicationName,
    double Dosage,
    string Frequency,
    string Duration,
    int Quantity,
    string RxStatus,
    string? DispensedBy,
    DateOnly? DispensedDate);

public record CreateAdmissionRequest(
    [Required, StringLength(20)] string PatientNationalId,
    [Range(1, int.MaxValue)] int? RoomBedNo,
    DateTime? AdmissionDate,
    [Required, StringLength(500)] string Reason,
    [StringLength(50)] string? AdmissionStatus,
    long? DispatchId);

public record UpdateAdmissionRequest(
    [StringLength(50)] string? AdmissionStatus,
    [Range(1, int.MaxValue)] int? RoomBedNo);

public record DischargeAdmissionRequest(
    DateOnly? DischargeDate);

public record AmbulanceDispatchDto(
    long DispatchId,
    string AlertId,
    string PatientNationalId,
    string PatientName,
    string VehiclePlate,
    DateTime DispatchTime,
    string DispatchStatus,
    double GpsLatitude,
    double GpsLongitude,
    string DispatchedBy,
    bool IsAdmitted);

public record BookSurgeryRequest(
    [Required, StringLength(20)] string PatientNationalId,
    [Required, StringLength(40)] string ProcedureName,
    [Required] DateOnly? SurgeryDate,
    [Required] TimeOnly? StartTime,
    [Required] TimeOnly? EndTime,
    [Required] int? OrId);

public record RescheduleSurgeryRequest(
    [Required] DateOnly? SurgeryDate,
    [Required] TimeOnly? StartTime,
    [Required] TimeOnly? EndTime,
    int? OrId);

public record UpdateSurgeryStatusRequest(
    [Required, StringLength(30)] string Status);

public record SurgeryDto(
    long SurgeryId,
    string ProcedureName,
    DateOnly SurgeryDate,
    TimeOnly StartTime,
    TimeOnly EndTime,
    string SurgeryStatus,
    string PatientNationalId,
    string PatientName,
    string DoctorNationalId,
    string DoctorName,
    int OrId,
    string OrName);

public record DoctorTelemetryReadingDto(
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
    IReadOnlyList<DoctorTelemetryReadingDto> Readings);

public record UpdateAlertStatusRequest
{
    [Required, StringLength(50)]
    public string AlertStatus { get; init; } = string.Empty;
}

public record InitiateFollowUpCareRequest
{
    public DateOnly? AppointmentDate { get; init; }

    public TimeOnly? AppointmentTime { get; init; }

    [Required, StringLength(250)]
    public string Reason { get; init; } = string.Empty;

    [StringLength(500)]
    public string? Diagnosis { get; init; }

    [StringLength(500)]
    public string? Notes { get; init; }

    public bool ResolveAlert { get; init; } = true;
}

public record InitiateEmergencyAdmissionRequest
{
    [Required, StringLength(500)]
    public string Reason { get; init; } = string.Empty;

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

public record CompleteConsultationTestOrderRequest(
    [Required, StringLength(50)] string TestId,
    DateTime? OrderDate);

public record CompleteConsultationPrescriptionRequest(
    [Required, StringLength(50)] string MedicationName,
    [Range(0.001, double.MaxValue)] double Dosage,
    [Required, StringLength(50)] string Frequency,
    [Required, StringLength(50)] string Duration,
    [Range(1, int.MaxValue)] int Quantity,
    [StringLength(50)] string? RxStatus);

public record CompleteConsultationRequest(
    [Range(1, long.MaxValue)] long AppointmentId,
    DateTime? RecordDate,
    [Required, StringLength(500)] string Diagnosis,
    [StringLength(500)] string? Notes,
    IReadOnlyList<string>? Symptoms,
    IReadOnlyList<CompleteConsultationTestOrderRequest>? TestOrders,
    IReadOnlyList<CompleteConsultationPrescriptionRequest>? Prescriptions) : IValidatableObject
{
    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (Symptoms is not null)
        {
            foreach (var s in Symptoms)
            {
                if (!string.IsNullOrWhiteSpace(s) && s.Trim().Length > 100)
                    yield return new ValidationResult("Each symptom cannot exceed 100 characters.", [nameof(Symptoms)]);
            }
        }
    }
}

public record CompleteConsultationResponse(
    long AppointmentId,
    string ApptStatus,
    MedicalRecordResponse MedicalRecord,
    IReadOnlyList<TestOrderResultDto> TestOrders,
    IReadOnlyList<DoctorPrescriptionDto> Prescriptions);

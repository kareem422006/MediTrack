using System.ComponentModel.DataAnnotations;
using MediTrack.Common.Dtos;

namespace MediTrack.Features.Staff;

public record OccupiedBedDto(
    int RoomBedNo,
    string AdmissionId,
    string PatientNationalId,
    string PatientName,
    string AdmissionStatus,
    DateTime AdmissionDate);

public record UnassignedAdmissionDto(
    string AdmissionId,
    string PatientNationalId,
    string PatientName,
    string AdmissionStatus,
    DateTime AdmissionDate,
    string Reason);

public record BedAvailabilityResponse(
    int? QueriedRoomBedNo,
    bool? IsQueriedBedAvailable,
    IReadOnlyList<OccupiedBedDto> OccupiedBeds,
    IReadOnlyList<int> AvailableBedNumbersInRange,
    IReadOnlyList<UnassignedAdmissionDto> AdmissionsAwaitingBed);

public record AssignOrTransferBedRequest(
    [Range(1, int.MaxValue)] int RoomBedNo);

public record RecordVitalSignsRequest : IValidatableObject
{
    [Required, StringLength(20)]
    public string PatientNationalId { get; init; } = string.Empty;

    [StringLength(50)]
    public string? BloodPressure { get; init; }

    [Range(0, 100)]
    public double? OxygenSaturation { get; init; }

    [Range(25, 46)]
    public double? Temperature { get; init; }

    [Range(0.1, 500)]
    public double? Weight { get; init; }

    [Range(20, 300)]
    public int? HeartRate { get; init; }

    public DateTime? RecordedAt { get; init; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (string.IsNullOrWhiteSpace(BloodPressure)
            && OxygenSaturation is null
            && Temperature is null
            && Weight is null
            && HeartRate is null)
        {
            yield return new ValidationResult("At least one vital sign measurement must be provided.");
        }
    }
}

public record StaffMedicalRecordSummaryDto(
    string RecordId,
    DateTime RecordDate,
    DateTime? LastUpdated,
    string Diagnosis,
    string? Notes,
    IReadOnlyList<string> Symptoms,
    string DoctorNationalId,
    string DoctorName);

public record StaffPrescriptionSummaryDto(
    string PrescriptionNo,
    string RecordId,
    DateTime RecordDate,
    string MedicationName,
    double Dosage,
    string Frequency,
    string Duration,
    int Quantity,
    string RxStatus,
    string? DispensedBy,
    DateOnly? DispensedDate,
    string PrescribingDoctorName);

public record StaffClinicalSupportSummaryResponse(
    string NationalId,
    string FullName,
    int Age,
    string Gender,
    string? BloodType,
    IReadOnlyList<string> Allergies,
    VitalSignsHistoryResponse VitalSigns,
    IReadOnlyList<StaffMedicalRecordSummaryDto> MedicalRecords,
    IReadOnlyList<TestOrderResultDto> TestOrders,
    IReadOnlyList<StaffPrescriptionSummaryDto> Prescriptions);

public record StaffTestOrderDto(
    string OrderNo,
    string RecordId,
    string PatientNationalId,
    string PatientName,
    string TestId,
    string TestName,
    string Category,
    string SampleType,
    string NormalRange,
    string OrderStatus,
    DateTime OrderDate,
    string OrderingDoctorName,
    string? ResultValue,
    string? ResultNotes,
    DateTime? ResultUploadDate,
    string? PerformedBy);

public record UpdateTestOrderStatusRequest(
    [Required, StringLength(50)] string OrderStatus);

public record UploadTestResultRequest(
    [Required, StringLength(50)] string ResultValue,
    [StringLength(120)] string? ResultNotes,
    [StringLength(50)] string? OrderStatus);

public record PatientAllergiesResponse(
    string NationalId,
    string FullName,
    IReadOnlyList<string> Allergies);

public record StaffActivePrescriptionDto(
    string PrescriptionNo,
    string RecordId,
    DateTime RecordDate,
    string PatientNationalId,
    string PatientName,
    IReadOnlyList<string> PatientAllergies,
    string PrescribingDoctorName,
    string MedicationName,
    double Dosage,
    string Frequency,
    string Duration,
    int Quantity,
    string RxStatus,
    string? DispensedBy,
    DateOnly? DispensedDate);

public record DispensePrescriptionRequest(
    bool AllergiesVerified,
    DateOnly? DispensedDate,
    [StringLength(50)] string? RxStatus);

public record UpdatePrescriptionStatusRequest(
    [Required, StringLength(50)] string RxStatus,
    bool AllergiesVerified = false);

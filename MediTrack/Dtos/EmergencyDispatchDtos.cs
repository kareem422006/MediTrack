using System.ComponentModel.DataAnnotations;

namespace MediTrack.Dtos;

public record DispatchAmbulanceRequest
{
    [Required, StringLength(50)]
    public string AlertId { get; init; } = "";

    [Required, StringLength(10)]
    public string VehiclePlate { get; init; } = "";

    public DateTime? DispatchTime { get; init; }

    [StringLength(30)]
    public string DispatchStatus { get; init; } = "Dispatched";

    [Range(-90, 90)]
    public double GpsLatitude { get; init; }

    [Range(-180, 180)]
    public double GpsLongitude { get; init; }
}

public record UpdateAmbulanceDispatchRequest
{
    [Required, StringLength(30)]
    public string DispatchStatus { get; init; } = "";

    [Range(-90, 90)]
    public double? GpsLatitude { get; init; }

    [Range(-180, 180)]
    public double? GpsLongitude { get; init; }
}

public record LinkDispatchToAdmissionRequest : IValidatableObject
{
    [StringLength(50)]
    public string? ExistingAdmissionId { get; init; }

    [StringLength(20)]
    public string? AdmittingDoctorNationalId { get; init; }

    [StringLength(500)]
    public string? Reason { get; init; }

    [Range(1, int.MaxValue)]
    public int? RoomBedNo { get; init; }

    [StringLength(50)]
    public string? AdmissionStatus { get; init; }

    [StringLength(30)]
    public string? DispatchStatusAfterArrival { get; init; } = "Arrived";

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (string.IsNullOrWhiteSpace(ExistingAdmissionId))
        {
            if (string.IsNullOrWhiteSpace(AdmittingDoctorNationalId))
                yield return new ValidationResult("AdmittingDoctorNationalId is required when creating a new admission.", [nameof(AdmittingDoctorNationalId)]);
            if (string.IsNullOrWhiteSpace(Reason))
                yield return new ValidationResult("Reason is required when creating a new admission.", [nameof(Reason)]);
        }
    }
}

public record AmbulanceDispatchDto(
    long DispatchId,
    string VehiclePlate,
    DateTime DispatchTime,
    string DispatchStatus,
    double GpsLatitude,
    double GpsLongitude,
    string AlertId,
    string AlertStatus,
    string SeverityLevel,
    string PatientNationalId,
    string PatientName,
    string DispatchedByStaffId,
    string? LinkedAdmissionId);

public record AdmissionDto(
    string AdmissionId,
    string AdmissionStatus,
    string Reason,
    DateTime AdmissionDate,
    DateTime? DischargeDate,
    int? RoomBedNo,
    long? DispatchId,
    string PatientNationalId,
    string PatientName,
    string AdmittingDoctorNationalId,
    string AdmittingDoctorName);

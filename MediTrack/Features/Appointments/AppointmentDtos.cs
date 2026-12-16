using System.ComponentModel.DataAnnotations;

namespace MediTrack.Features.Appointments;

public record BookAppointmentRequest : IValidatableObject
{
    [Required, StringLength(20)]
    public string PatientNationalId { get; init; } = string.Empty;

    [Required, StringLength(20)]
    public string DoctorNationalId { get; init; } = string.Empty;

    [Required]
    public DateOnly? AppointmentDate { get; init; }

    [Required]
    public TimeOnly? AppointmentTime { get; init; }

    [Required, StringLength(250)]
    public string Reason { get; init; } = string.Empty;

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (string.IsNullOrWhiteSpace(Reason))
            yield return new ValidationResult("Appointment reason is required.", [nameof(Reason)]);

        if (!string.IsNullOrWhiteSpace(PatientNationalId) &&
            !string.IsNullOrWhiteSpace(DoctorNationalId) &&
            string.Equals(PatientNationalId.Trim(), DoctorNationalId.Trim(), StringComparison.Ordinal))
        {
            yield return new ValidationResult("A doctor cannot book an appointment with themselves.", [nameof(DoctorNationalId)]);
        }
    }
}

public record RescheduleAppointmentRequest : IValidatableObject
{
    [Required]
    public DateOnly? AppointmentDate { get; init; }

    [Required]
    public TimeOnly? AppointmentTime { get; init; }

    [StringLength(20)]
    public string? DoctorNationalId { get; init; }

    [StringLength(250)]
    public string? Reason { get; init; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (Reason is not null && string.IsNullOrWhiteSpace(Reason))
            yield return new ValidationResult("Reason cannot be blank.", [nameof(Reason)]);
    }
}

public record StaffAppointmentQuery(
    string? PatientNationalId = null,
    string? DoctorNationalId = null,
    int? DeptId = null,
    DateOnly? Date = null,
    DateOnly? FromDate = null,
    DateOnly? ToDate = null,
    string? Status = null,
    string? Search = null,
    int Page = 1,
    int PageSize = 20);

public record OutpatientAppointmentDto(
    long AppointmentId,
    DateOnly AppointmentDate,
    TimeOnly AppointmentTime,
    string ApptStatus,
    string Reason,
    string PatientNationalId,
    string PatientName,
    string DoctorNationalId,
    string DoctorName,
    string DoctorSpecialization,
    int? DeptId,
    string? DeptName,
    int ConsultationFee);

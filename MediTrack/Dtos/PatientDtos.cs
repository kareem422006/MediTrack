using System.ComponentModel.DataAnnotations;

namespace MediTrack.Dtos;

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

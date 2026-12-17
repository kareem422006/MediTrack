namespace MediTrack.Features.Public;

/// <summary>
/// Publicly visible doctor summary for the unregistered home page and specialty directory.
/// </summary>
public record PublicDoctorDto(
    string NationalId,
    string FullName,
    string Specialization,
    int ConsultationFee,
    int? DeptId,
    string? DeptName,
    int? Building,
    int? Floor,
    string? DepartmentPhone,
    bool HasCustomPicture);

/// <summary>
/// Publicly visible department summary for the unregistered home page and directory.
/// </summary>
public record PublicDepartmentDto(
    int DeptId,
    string DeptName,
    int Building,
    int Floor,
    string PhoneNo,
    string HeadName,
    int DoctorsCount,
    int OperatingRoomsCount);

/// <summary>
/// Distinct medical specialty with active doctor count for home-page showcase cards.
/// </summary>
public record PublicSpecialtyDto(
    string Specialization,
    int DoctorsCount);

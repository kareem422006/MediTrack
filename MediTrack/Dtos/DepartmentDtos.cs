using System.ComponentModel.DataAnnotations;

namespace MediTrack.Dtos;

public record CreateDepartmentRequest
{
    [Range(1, int.MaxValue)]
    public int? DeptId { get; init; }

    [Required, StringLength(40)]
    public string DeptName { get; init; } = "";

    [Required]
    public int? Building { get; init; }

    [Required]
    public int? Floor { get; init; }

    [Required, StringLength(15)]
    public string PhoneNo { get; init; } = "";

    [Required, StringLength(20)]
    public string HeadNationalId { get; init; } = "";

    public DateOnly? HeadStartDate { get; init; }
}

public record UpdateDepartmentRequest
{
    [Required, StringLength(40)]
    public string DeptName { get; init; } = "";

    [Required]
    public int? Building { get; init; }

    [Required]
    public int? Floor { get; init; }

    [Required, StringLength(15)]
    public string PhoneNo { get; init; } = "";
}

public record AppointDepartmentHeadRequest
{
    [Required, StringLength(20)]
    public string HeadNationalId { get; init; } = "";

    public DateOnly? HeadStartDate { get; init; }
}

public record DepartmentSummaryDto(
    int DeptId,
    string DeptName,
    int Building,
    int Floor,
    string PhoneNo,
    string HeadNationalId,
    string HeadName,
    DateOnly? HeadStartDate,
    int TotalEmployees,
    int ActiveEmployees,
    int AdminsCount,
    int DoctorsCount,
    int StaffCount,
    int OperatingRoomsCount);

public record DepartmentEmployeeItemDto(
    string NationalId,
    string FullName,
    string? Email,
    IReadOnlyList<string> Roles,
    bool IsHeadDoctor,
    bool IsActive,
    string? Specialization,
    string? JobRole,
    DateOnly HireDate,
    int Salary);

public record DepartmentDetailDto(
    int DeptId,
    string DeptName,
    int Building,
    int Floor,
    string PhoneNo,
    string HeadNationalId,
    string HeadName,
    DateOnly? HeadStartDate,
    int TotalEmployees,
    int ActiveEmployees,
    int AdminsCount,
    int DoctorsCount,
    int StaffCount,
    int OperatingRoomsCount,
    IReadOnlyList<DepartmentEmployeeItemDto> Employees);

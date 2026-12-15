using System.ComponentModel.DataAnnotations;

namespace MediTrack.Dtos;

public record CreateOperatingRoomRequest
{
    [Range(1, int.MaxValue)]
    public int? OrId { get; init; }

    [Required, StringLength(30)]
    public string OrName { get; init; } = "";

    [Required]
    public int? Floor { get; init; }

    [StringLength(30)]
    public string? OrStatus { get; init; }

    [Required, Range(1, int.MaxValue)]
    public int? DeptId { get; init; }
}

public record UpdateOperatingRoomRequest
{
    [Required, StringLength(30)]
    public string OrName { get; init; } = "";

    [Required]
    public int? Floor { get; init; }

    [Required, StringLength(30)]
    public string OrStatus { get; init; } = "";

    [Required, Range(1, int.MaxValue)]
    public int? DeptId { get; init; }
}

public record UpdateOperatingRoomStatusRequest(
    [Required, StringLength(30)] string OrStatus);

public record OperatingRoomDto(
    int OrId,
    string OrName,
    string OrStatus,
    int Floor,
    int DeptId,
    string DeptName,
    int ScheduledSurgeriesCount);

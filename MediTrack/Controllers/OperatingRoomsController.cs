using MediTrack.Common;
using MediTrack.Dtos;
using MediTrack.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Controllers;

[ApiController]
[Route("api/v1/operating-rooms")]
public class OperatingRoomsController(OperatingRoomService operatingRooms) : ApiControllerBase
{
    [Authorize(Roles = "Admin,Doctor,Staff")]
    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] int? deptId,
        [FromQuery] string? status,
        [FromQuery] int? floor,
        [FromQuery] string? search,
        CancellationToken ct) =>
        Map(await operatingRooms.GetAllAsync(CurrentNationalId, deptId, status, floor, search, ct));

    [Authorize(Roles = "Admin,Doctor,Staff")]
    [HttpGet("{orId:int}")]
    public async Task<IActionResult> GetById(int orId, CancellationToken ct) =>
        Map(await operatingRooms.GetByIdAsync(CurrentNationalId, orId, ct));

    [Authorize(Roles = "Admin")]
    [HttpPost]
    public async Task<IActionResult> Create(CreateOperatingRoomRequest req, CancellationToken ct) =>
        Map(await operatingRooms.CreateAsync(CurrentNationalId, req, ct), StatusCodes.Status201Created);

    [Authorize(Roles = "Admin")]
    [HttpPut("{orId:int}")]
    public async Task<IActionResult> Update(int orId, UpdateOperatingRoomRequest req, CancellationToken ct) =>
        Map(await operatingRooms.UpdateAsync(CurrentNationalId, orId, req, ct));

    [Authorize(Roles = "Admin")]
    [HttpPatch("{orId:int}/status")]
    public async Task<IActionResult> UpdateStatus(int orId, UpdateOperatingRoomStatusRequest req, CancellationToken ct) =>
        Map(await operatingRooms.UpdateStatusAsync(CurrentNationalId, orId, req, ct));

    [Authorize(Roles = "Admin")]
    [HttpDelete("{orId:int}")]
    public async Task<IActionResult> Delete(int orId, CancellationToken ct) =>
        Map(await operatingRooms.DeleteAsync(CurrentNationalId, orId, ct), "Operating room deleted successfully.");
}

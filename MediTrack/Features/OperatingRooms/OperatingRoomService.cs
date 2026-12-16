using MediTrack.Common.Constants;
using MediTrack.Common.Helpers;
using MediTrack.Common.Results;
using MediTrack.Data;
using MediTrack.Data.Entities;
using MediTrack.Features.Auth;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Features.OperatingRooms;

/// <summary>
/// Manages hospital operating rooms and their availability status.
/// </summary>
public class OperatingRoomService(
    AppDbContext db,
    AccountGuardService guard)
{
    public async Task<ServiceResult<IReadOnlyList<OperatingRoomDto>>> GetAllAsync(
        string? callerNationalId,
        int? deptId,
        string? status,
        int? floor,
        string? search,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidEmployeeAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<IReadOnlyList<OperatingRoomDto>>.FromError(guardError);

        var query = db.OperatingRooms
            .AsNoTracking()
            .Include(o => o.Dept)
            .Include(o => o.Surgeries)
            .AsQueryable();

        if (deptId.HasValue)
            query = query.Where(o => o.DeptId == deptId.Value);

        if (floor.HasValue)
            query = query.Where(o => o.Floor == floor.Value);

        if (!string.IsNullOrWhiteSpace(status))
        {
            var normalized = DomainHelpers.NormalizeOperatingRoomStatus(status);
            if (normalized is null)
                return ServiceResult<IReadOnlyList<OperatingRoomDto>>.ValidationFailed(
                    $"Invalid operating room status. Allowed values: {string.Join(", ", DomainHelpers.AllowedOperatingRoomStatuses.Values)}.");

            query = query.Where(o => o.OrStatus == normalized);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(o => o.OrName.Contains(term) || o.Dept.DeptName.Contains(term));
        }

        var rooms = await query
            .OrderBy(o => o.Dept.DeptName)
            .ThenBy(o => o.OrName)
            .ToListAsync(ct);

        return ServiceResult<IReadOnlyList<OperatingRoomDto>>.Ok(rooms.Select(MapDto).ToList());
    }

    public async Task<ServiceResult<OperatingRoomDto>> GetByIdAsync(
        string? callerNationalId,
        int orId,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidEmployeeAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<OperatingRoomDto>.FromError(guardError);

        var room = await db.OperatingRooms
            .AsNoTracking()
            .Include(o => o.Dept)
            .Include(o => o.Surgeries)
            .FirstOrDefaultAsync(o => o.OrId == orId, ct);

        return room is null
            ? ServiceResult<OperatingRoomDto>.NotFound($"Operating room {orId} not found.")
            : ServiceResult<OperatingRoomDto>.Ok(MapDto(room));
    }

    public async Task<ServiceResult<OperatingRoomDto>> CreateAsync(
        string? callerNationalId,
        CreateOperatingRoomRequest req,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<OperatingRoomDto>.FromError(guardError);

        var orName = req.OrName.Trim();
        if (string.IsNullOrEmpty(orName))
            return ServiceResult<OperatingRoomDto>.ValidationFailed("Operating room name is required.");

        var normalizedStatus = string.IsNullOrWhiteSpace(req.OrStatus)
            ? MediTrackConstants.OperatingRoomStatus.Available
            : DomainHelpers.NormalizeOperatingRoomStatus(req.OrStatus);

        if (normalizedStatus is null)
            return ServiceResult<OperatingRoomDto>.ValidationFailed(
                $"Invalid operating room status. Allowed values: {string.Join(", ", DomainHelpers.AllowedOperatingRoomStatuses.Values)}.");

        if (!await db.Departments.AnyAsync(d => d.DeptId == req.DeptId!.Value, ct))
            return ServiceResult<OperatingRoomDto>.NotFound($"Department {req.DeptId!.Value} not found.");

        if (await db.OperatingRooms.AnyAsync(o => o.OrName == orName, ct))
            return ServiceResult<OperatingRoomDto>.Conflict("An operating room with this name already exists.");

        int orId;
        if (req.OrId.HasValue)
        {
            if (await db.OperatingRooms.AnyAsync(o => o.OrId == req.OrId.Value, ct))
                return ServiceResult<OperatingRoomDto>.Conflict($"Operating room ID {req.OrId.Value} already exists.");

            orId = req.OrId.Value;
        }
        else
        {
            orId = (await db.OperatingRooms.MaxAsync(o => (int?)o.OrId, ct) ?? 0) + 1;
        }

        var room = new OperatingRoom
        {
            OrId = orId,
            OrName = orName,
            Floor = req.Floor!.Value,
            OrStatus = normalizedStatus,
            DeptId = req.DeptId!.Value
        };

        db.OperatingRooms.Add(room);
        await db.SaveChangesAsync(ct);

        var created = await db.OperatingRooms
            .AsNoTracking()
            .Include(o => o.Dept)
            .Include(o => o.Surgeries)
            .FirstAsync(o => o.OrId == orId, ct);

        return ServiceResult<OperatingRoomDto>.Ok(MapDto(created), "Operating room created successfully.");
    }

    public async Task<ServiceResult<OperatingRoomDto>> UpdateAsync(
        string? callerNationalId,
        int orId,
        UpdateOperatingRoomRequest req,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<OperatingRoomDto>.FromError(guardError);

        var room = await db.OperatingRooms.FirstOrDefaultAsync(o => o.OrId == orId, ct);
        if (room is null)
            return ServiceResult<OperatingRoomDto>.NotFound($"Operating room {orId} not found.");

        var orName = req.OrName.Trim();
        if (string.IsNullOrEmpty(orName))
            return ServiceResult<OperatingRoomDto>.ValidationFailed("Operating room name is required.");

        var normalizedStatus = DomainHelpers.NormalizeOperatingRoomStatus(req.OrStatus);
        if (normalizedStatus is null)
            return ServiceResult<OperatingRoomDto>.ValidationFailed(
                $"Invalid operating room status. Allowed values: {string.Join(", ", DomainHelpers.AllowedOperatingRoomStatuses.Values)}.");

        if (!await db.Departments.AnyAsync(d => d.DeptId == req.DeptId!.Value, ct))
            return ServiceResult<OperatingRoomDto>.NotFound($"Department {req.DeptId!.Value} not found.");

        if (!string.Equals(room.OrName, orName, StringComparison.OrdinalIgnoreCase) &&
            await db.OperatingRooms.AnyAsync(o => o.OrId != orId && o.OrName == orName, ct))
        {
            return ServiceResult<OperatingRoomDto>.Conflict("Another operating room with this name already exists.");
        }

        room.OrName = orName;
        room.Floor = req.Floor!.Value;
        room.OrStatus = normalizedStatus;
        room.DeptId = req.DeptId!.Value;

        await db.SaveChangesAsync(ct);

        var updated = await db.OperatingRooms
            .AsNoTracking()
            .Include(o => o.Dept)
            .Include(o => o.Surgeries)
            .FirstAsync(o => o.OrId == orId, ct);

        return ServiceResult<OperatingRoomDto>.Ok(MapDto(updated), "Operating room updated successfully.");
    }

    public async Task<ServiceResult<OperatingRoomDto>> UpdateStatusAsync(
        string? callerNationalId,
        int orId,
        UpdateOperatingRoomStatusRequest req,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return ServiceResult<OperatingRoomDto>.FromError(guardError);

        var room = await db.OperatingRooms.FirstOrDefaultAsync(o => o.OrId == orId, ct);
        if (room is null)
            return ServiceResult<OperatingRoomDto>.NotFound($"Operating room {orId} not found.");

        var normalizedStatus = DomainHelpers.NormalizeOperatingRoomStatus(req.OrStatus);
        if (normalizedStatus is null)
            return ServiceResult<OperatingRoomDto>.ValidationFailed(
                $"Invalid operating room status. Allowed values: {string.Join(", ", DomainHelpers.AllowedOperatingRoomStatuses.Values)}.");

        room.OrStatus = normalizedStatus;
        await db.SaveChangesAsync(ct);

        var updated = await db.OperatingRooms
            .AsNoTracking()
            .Include(o => o.Dept)
            .Include(o => o.Surgeries)
            .FirstAsync(o => o.OrId == orId, ct);

        return ServiceResult<OperatingRoomDto>.Ok(MapDto(updated), $"Operating room status updated to '{normalizedStatus}'.");
    }

    public async Task<ServiceResult> DeleteAsync(
        string? callerNationalId,
        int orId,
        CancellationToken ct)
    {
        var guardError = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (guardError is not null)
            return guardError;

        var room = await db.OperatingRooms.FirstOrDefaultAsync(o => o.OrId == orId, ct);
        if (room is null)
            return ServiceResult.NotFound($"Operating room {orId} not found.");

        if (await db.Surgeries.AnyAsync(s => s.OrId == orId, ct))
            return ServiceResult.Conflict("Cannot delete an operating room that has associated surgeries.");

        db.OperatingRooms.Remove(room);
        await db.SaveChangesAsync(ct);

        return ServiceResult.Ok("Operating room deleted successfully.");
    }

    private static OperatingRoomDto MapDto(OperatingRoom room) => new(
        room.OrId,
        room.OrName,
        room.OrStatus,
        room.Floor,
        room.DeptId,
        room.Dept.DeptName,
        room.Surgeries.Count(s => !DomainHelpers.InactiveSurgeryStatuses.Contains(s.SurgeryStatus)));
}

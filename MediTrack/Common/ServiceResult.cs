namespace MediTrack.Common;

public enum ServiceError
{
    None,
    ValidationFailed,
    Unauthorized,
    Forbidden,
    NotFound,
    Conflict
}

public record ServiceResult(ServiceError Error, string? Message = null)
{
    public bool IsSuccess => Error == ServiceError.None;

    public static ServiceResult Ok(string? message = null) => new(ServiceError.None, message);
    public static ServiceResult ValidationFailed(string message) => new(ServiceError.ValidationFailed, message);
    public static ServiceResult Unauthorized(string message = "Invalid credentials.") => new(ServiceError.Unauthorized, message);
    public static ServiceResult Forbidden(string message = "Forbidden.") => new(ServiceError.Forbidden, message);
    public static ServiceResult NotFound(string message) => new(ServiceError.NotFound, message);
    public static ServiceResult Conflict(string message) => new(ServiceError.Conflict, message);
}

public record ServiceResult<T>(ServiceError Error, T? Data = default, string? Message = null)
{
    public bool IsSuccess => Error == ServiceError.None;

    public static ServiceResult<T> Ok(T data, string? message = null) => new(ServiceError.None, data, message);
    public static ServiceResult<T> ValidationFailed(string message) => new(ServiceError.ValidationFailed, default, message);
    public static ServiceResult<T> Unauthorized(string message = "Invalid credentials.") => new(ServiceError.Unauthorized, default, message);
    public static ServiceResult<T> Forbidden(string message = "Forbidden.") => new(ServiceError.Forbidden, default, message);
    public static ServiceResult<T> NotFound(string message) => new(ServiceError.NotFound, default, message);
    public static ServiceResult<T> Conflict(string message) => new(ServiceError.Conflict, default, message);
    public static ServiceResult<T> FromError(ServiceResult error) => new(error.Error, default, error.Message);
}

public record PagedResponse<T>(
    IReadOnlyList<T> Items,
    int TotalCount,
    int Page,
    int PageSize)
{
    public int TotalPages => PageSize <= 0 ? 0 : (int)Math.Ceiling((double)TotalCount / PageSize);
}

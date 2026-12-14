namespace MediTrack.Services;

public enum ServiceError
{
    None,
    Unauthorized,
    Forbidden,
    NotFound,
    ValidationFailed,
    Conflict
}

public record ServiceResult(ServiceError Error, string? Message = null)
{
    public static ServiceResult Ok(string? message = null) => new(ServiceError.None, message);
    public static ServiceResult Fail(ServiceError error, string message) => new(error, message);
}

public record ServiceResult<T>(ServiceError Error, T? Data = default, string? Message = null)
{
    public static ServiceResult<T> Ok(T data, string? message = null) => new(ServiceError.None, data, message);
    public static ServiceResult<T> Fail(ServiceError error, string message) => new(error, default, message);
}

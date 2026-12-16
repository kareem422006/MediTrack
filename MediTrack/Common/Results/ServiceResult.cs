namespace MediTrack.Common.Results;

/// <summary>
/// Standardized error categories returned by application services.
/// </summary>
public enum ServiceError
{
    None,
    ValidationFailed,
    Unauthorized,
    Forbidden,
    NotFound,
    Conflict,
    AlreadyExists
}

/// <summary>
/// Represents the outcome of a service operation without a return payload.
/// </summary>
public record ServiceResult(ServiceError Error, string? Message = null)
{
    public bool IsSuccess => Error == ServiceError.None;

    public static ServiceResult Ok(string? message = null) => new(ServiceError.None, message);
    public static ServiceResult Fail(ServiceError error, string message) => new(error, message);
    public static ServiceResult ValidationFailed(string message) => new(ServiceError.ValidationFailed, message);
    public static ServiceResult Unauthorized(string message = "Invalid credentials.") => new(ServiceError.Unauthorized, message);
    public static ServiceResult Forbidden(string message = "Forbidden.") => new(ServiceError.Forbidden, message);
    public static ServiceResult NotFound(string message) => new(ServiceError.NotFound, message);
    public static ServiceResult Conflict(string message) => new(ServiceError.Conflict, message);
    public static ServiceResult AlreadyExists(string message) => new(ServiceError.AlreadyExists, message);
}

/// <summary>
/// Represents the outcome of a service operation with a typed payload.
/// </summary>
public record ServiceResult<T>(ServiceError Error, T? Data = default, string? Message = null)
{
    public bool IsSuccess => Error == ServiceError.None;

    public static ServiceResult<T> Ok(T data, string? message = null) => new(ServiceError.None, data, message);
    public static ServiceResult<T> Fail(ServiceError error, string message) => new(error, default, message);
    public static ServiceResult<T> ValidationFailed(string message) => new(ServiceError.ValidationFailed, default, message);
    public static ServiceResult<T> Unauthorized(string message = "Invalid credentials.") => new(ServiceError.Unauthorized, default, message);
    public static ServiceResult<T> Forbidden(string message = "Forbidden.") => new(ServiceError.Forbidden, default, message);
    public static ServiceResult<T> NotFound(string message) => new(ServiceError.NotFound, default, message);
    public static ServiceResult<T> Conflict(string message) => new(ServiceError.Conflict, default, message);
    public static ServiceResult<T> AlreadyExists(string message) => new(ServiceError.AlreadyExists, default, message);
    public static ServiceResult<T> FromError(ServiceResult error) => new(error.Error, default, error.Message);
}

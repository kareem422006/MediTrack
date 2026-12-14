using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Dtos;

public enum ServiceError
{
    None,
    InvalidCredentials,
    Forbidden,
    NotFound,
    AlreadyExists,
    Conflict,
    ValidationFailed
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

public static class ServiceResultExtensions
{
    public static IActionResult ToActionResult(this ControllerBase controller, ServiceResult result, string okMessage)
    {
        if (result.Error == ServiceError.None)
            return controller.Ok(new { message = result.Message ?? okMessage });

        return MapError(controller, result.Error, result.Message);
    }

    public static IActionResult ToActionResult<T>(
        this ControllerBase controller,
        ServiceResult<T> result,
        int successStatusCode = StatusCodes.Status200OK)
    {
        if (result.Error == ServiceError.None)
            return controller.StatusCode(successStatusCode, result.Data);

        return MapError(controller, result.Error, result.Message);
    }

    private static IActionResult MapError(ControllerBase controller, ServiceError error, string? message)
    {
        var statusCode = error switch
        {
            ServiceError.InvalidCredentials => StatusCodes.Status401Unauthorized,
            ServiceError.Forbidden => StatusCodes.Status403Forbidden,
            ServiceError.NotFound => StatusCodes.Status404NotFound,
            ServiceError.AlreadyExists or ServiceError.Conflict => StatusCodes.Status409Conflict,
            ServiceError.ValidationFailed => StatusCodes.Status400BadRequest,
            _ => StatusCodes.Status400BadRequest
        };

        return controller.StatusCode(statusCode, new { message = message ?? "Request failed." });
    }
}

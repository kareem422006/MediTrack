using MediTrack.Common.Results;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Common.Api;

/// <summary>
/// Base controller providing authenticated user context and uniform <see cref="ServiceResult"/> HTTP mapping.
/// </summary>
public abstract class ApiControllerBase : ControllerBase
{
    protected string? CurrentNationalId => User.Identity?.Name;

    protected string RequestDevice
    {
        get
        {
            var ua = Request.Headers.UserAgent.ToString();
            if (string.IsNullOrWhiteSpace(ua)) return "Unknown device";
            return ua.Length > 100 ? ua[..100] : ua;
        }
    }

    protected IActionResult Map(ServiceResult result, string okMessage)
    {
        if (result.IsSuccess)
            return Ok(new { message = result.Message ?? okMessage });

        return MapError(result.Error, result.Message);
    }

    protected IActionResult Map<T>(ServiceResult<T> result, int successStatusCode = StatusCodes.Status200OK)
    {
        if (result.IsSuccess)
        {
            if (result.Message is not null && result.Data is not null)
                return StatusCode(successStatusCode, new { message = result.Message, data = result.Data });

            return StatusCode(successStatusCode, result.Data);
        }

        return MapError(result.Error, result.Message);
    }

    protected IActionResult MapResult(ServiceResult result, string okMessage) => Map(result, okMessage);

    protected IActionResult MapResult<T>(ServiceResult<T> result, int successStatusCode = StatusCodes.Status200OK) =>
        Map(result, successStatusCode);

    protected IActionResult MapError(ServiceError error, string? message) => error switch
    {
        ServiceError.Unauthorized => Unauthorized(new { message = message ?? "Invalid credentials." }),
        ServiceError.Forbidden => StatusCode(StatusCodes.Status403Forbidden, new { message = message ?? "Forbidden." }),
        ServiceError.NotFound => NotFound(new { message = message ?? "Resource not found." }),
        ServiceError.Conflict or ServiceError.AlreadyExists => Conflict(new { message = message ?? "Resource conflict." }),
        ServiceError.ValidationFailed => BadRequest(new { message = message ?? "Validation failed." }),
        _ => BadRequest(new { message = message ?? "Request failed." })
    };
}

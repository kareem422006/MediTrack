using MediTrack.Services;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Controllers;

public abstract class ApiControllerBase : ControllerBase
{
    protected string? CurrentNationalId => User.Identity?.Name;

    protected IActionResult MapResult(ServiceResult result, string okMessage)
    {
        if (result.Error == ServiceError.None)
            return Ok(new { message = result.Message ?? okMessage });

        return MapError(result.Error, result.Message);
    }

    protected IActionResult MapResult<T>(ServiceResult<T> result, int successStatusCode = StatusCodes.Status200OK)
    {
        if (result.Error == ServiceError.None)
            return StatusCode(successStatusCode, result.Data);

        return MapError(result.Error, result.Message);
    }

    private IActionResult MapError(ServiceError error, string? message) => error switch
    {
        ServiceError.Unauthorized => Unauthorized(new { message = message ?? "Invalid credentials." }),
        ServiceError.Forbidden => StatusCode(StatusCodes.Status403Forbidden, new { message = message ?? "Forbidden." }),
        ServiceError.NotFound => NotFound(new { message = message ?? "Resource not found." }),
        ServiceError.Conflict => Conflict(new { message = message ?? "Conflict." }),
        ServiceError.ValidationFailed => BadRequest(new { message = message ?? "Validation failed." }),
        _ => BadRequest(new { message = message ?? "Request failed." })
    };
}

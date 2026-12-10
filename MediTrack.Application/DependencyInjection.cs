using MediTrack.Application.Features.Auth;
using Microsoft.Extensions.DependencyInjection;

namespace MediTrack.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        // register application services here later
        services.AddScoped<AuthService>();
        return services;
    }
}
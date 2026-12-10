using MediTrack.Application.Common.Interfaces;
using MediTrack.Infrastructure.Persistence;
using MediTrack.Infrastructure.Services;
using MediTrack.Infrastructure.Settings;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace MediTrack.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services, IConfiguration config)
    {
        services.AddDbContext<AppDbContext>(o =>
            o.UseSqlServer(config.GetConnectionString("Default")));
        services.AddScoped<IAppDbContext>(sp => sp.GetRequiredService<AppDbContext>());

        services.Configure<JwtSettings>(config.GetSection("Jwt"));
        services.Configure<BrevoSettings>(config.GetSection("Brevo"));
        services.AddScoped<IPasswordService, PasswordService>();
        services.AddScoped<IOtpService, OtpService>();
        services.AddScoped<IJwtTokenService, JwtTokenService>();
        services.AddHttpClient<IEmailSender, BrevoEmailSender>(c =>
                c.BaseAddress = new Uri("https://api.brevo.com/v3/"));
        return services;
    }
}
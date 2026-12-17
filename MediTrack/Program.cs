using System.ComponentModel.DataAnnotations;
using System.Text;
using MediTrack.Data;
using MediTrack.Features.Appointments;
using MediTrack.Features.Auth;
using MediTrack.Features.Billing;
using MediTrack.Features.Departments;
using MediTrack.Features.DiagnosticTests;
using MediTrack.Features.Doctors;
using MediTrack.Features.Emergency;
using MediTrack.Features.Employees;
using MediTrack.Features.Insurance;
using MediTrack.Features.OperatingRooms;
using MediTrack.Features.Patients;
using MediTrack.Features.Profile;
using MediTrack.Features.ProfilePictures;
using MediTrack.Features.Public;
using MediTrack.Features.Reports;
using MediTrack.Features.Staff;
using MediTrack.Features.Statistics;
using MediTrack.Features.Wearables;
using MediTrack.Settings;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<AppDbContext>(o =>
    o.UseSqlServer(builder.Configuration.GetConnectionString("Default")));

builder.Services.Configure<JwtSettings>(builder.Configuration.GetSection("Jwt"));
builder.Services.Configure<BrevoSettings>(builder.Configuration.GetSection("Brevo"));
builder.Services.Configure<ProfilePictureSettings>(builder.Configuration.GetSection("ProfilePictures"));

builder.Services.AddScoped<AuthService>();
builder.Services.AddScoped<ProfilePictureService>();
builder.Services.AddScoped<PublicCatalogService>();
builder.Services.AddScoped<AccountGuardService>();
builder.Services.AddScoped<ProfileService>();
builder.Services.AddScoped<AdminEmployeeService>();
builder.Services.AddScoped<DepartmentService>();
builder.Services.AddScoped<OperatingRoomService>();
builder.Services.AddScoped<DiagnosticTestService>();
builder.Services.AddScoped<InsuranceCompanyService>();
builder.Services.AddScoped<OperationalReportService>();
builder.Services.AddScoped<ManagerialStatisticsService>();
builder.Services.AddScoped<DetailedStatisticsService>();
builder.Services.AddScoped<DepartmentHeadShiftService>();
builder.Services.AddScoped<StaffAppointmentService>();
builder.Services.AddScoped<PasswordService>();
builder.Services.AddScoped<OtpService>();
builder.Services.AddScoped<JwtTokenService>();
builder.Services.AddScoped<DoctorService>();
builder.Services.AddScoped<StaffService>();
builder.Services.AddScoped<PatientService>();
builder.Services.AddScoped<DoctorClinicalService>();
builder.Services.AddScoped<StaffPatientService>();
builder.Services.AddScoped<WearableTelemetryService>();
builder.Services.AddScoped<EmergencyDispatchService>();
builder.Services.AddScoped<BillingService>();
builder.Services.AddScoped<PatientPortalService>();
builder.Services.AddHttpClient<BrevoEmailSender>(c =>
    c.BaseAddress = new Uri("https://api.brevo.com/v3/"));

builder.Services.AddControllers();
builder.Services.AddProblemDetails();

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o =>
    {
        o.MapInboundClaims = false;
        o.TokenValidationParameters = new TokenValidationParameters
        {
            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidAudience = builder.Configuration["Jwt:Audience"],
            IssuerSigningKey = new SymmetricSecurityKey(
                Encoding.UTF8.GetBytes(builder.Configuration["Jwt:Key"]!)),
            RoleClaimType = "role",
            NameClaimType = "sub",
            ClockSkew = TimeSpan.Zero
        };
    });
builder.Services.AddAuthorization();

var origins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
builder.Services.AddCors(o => o.AddPolicy("Frontend", p => p
    .WithOrigins(origins)
    .AllowAnyHeader()
    .AllowAnyMethod()
    .AllowCredentials()));

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        Description = "Paste the access token only"
    });
    c.AddSecurityRequirement(document => new OpenApiSecurityRequirement
    {
        [new OpenApiSecuritySchemeReference("Bearer", document)] = []
    });
});

var app = builder.Build();

if (!app.Environment.IsDevelopment())
    app.UseExceptionHandler();

app.UseStatusCodePages();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();

    // DEV ONLY - REMOVE BEFORE PRODUCTION
    app.MapPost("/api/v1/auth/dev-sign-in-admin", async (
        DevAdminRequest req,
        AuthService auth,
        IConfiguration config,
        HttpResponse response,
        CancellationToken ct) =>
    {
        var validationResults = new List<ValidationResult>();
        if (!Validator.TryValidateObject(req, new ValidationContext(req), validationResults, validateAllProperties: true))
        {
            var errors = validationResults
                .SelectMany(vr => (vr.MemberNames.Any() ? vr.MemberNames : [""]).Select(m => (m, vr.ErrorMessage ?? "Invalid value.")))
                .GroupBy(x => x.m)
                .ToDictionary(g => g.Key, g => g.Select(x => x.Item2).ToArray());
            return Results.ValidationProblem(errors);
        }

        var result = await auth.DevSignInAdminAsync(req, ct);
        var (statusCode, body) = AuthController.ResolveResponse(result, "Dev admin created and signed in.", response, config);
        return Results.Json(body, statusCode: statusCode);
    })
    .AllowAnonymous()
    .WithTags("Auth");
}

app.UseHttpsRedirection();
app.UseCors("Frontend");
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.MapFallback(() => Results.Json(
    new { message = "Route not found." },
    statusCode: StatusCodes.Status404NotFound));

app.Run();

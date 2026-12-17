using MediTrack.Common.Constants;
using MediTrack.Common.Helpers;
using MediTrack.Data;
using MediTrack.Data.Entities;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Features.Auth;

/// <summary>
/// Handles account registration, email confirmation, login, JWT/refresh token issuance, and password reset.
/// </summary>
public class AuthService(
    AppDbContext db,
    AccountGuardService guard,
    PasswordService passwords,
    OtpService otp,
    JwtTokenService jwt,
    BrevoEmailSender mail,
    ILogger<AuthService> logger)
{
    private const int CodeMinutes = 10;

    public async Task<AuthResult> CreateEmployeeByAdminAsync(
        string? callerNationalId,
        AdminCreateEmployeeRequest req,
        string device,
        CancellationToken ct)
    {
        var adminCheck = await EnsureValidAdminAsync(callerNationalId, ct);
        if (adminCheck is not null) return adminCheck;

        return await CreateAccountAsync(
            req,
            req.Employee,
            req.IsPatient || req.Patient is not null,
            req.Patient,
            device,
            ct,
            createdByAdminId: callerNationalId);
    }

    public async Task<AuthResult> RegisterExistingUserAsPatientAsync(string nationalId, PatientDetails? details, CancellationToken ct)
    {
        if (!await db.People.AnyAsync(p => p.NationalId == nationalId, ct))
            return new(AuthError.NotFound, Message: "User not found.");

        if (await db.Patients.AnyAsync(p => p.NationalId == nationalId, ct))
            return new(AuthError.AlreadyExists, Message: "User is already registered as a patient.");

        var companyError = await ValidateInsuranceDetailsAsync(details, ct);
        if (companyError is not null) return companyError;

        db.Patients.Add(BuildPatient(nationalId, details));
        await db.SaveChangesAsync(ct);

        return new(AuthError.None);
    }

    public async Task<AuthResult> PromoteToAdminAsync(
        string? callerNationalId,
        string targetNationalId,
        CancellationToken ct)
    {
        var adminCheck = await EnsureValidAdminAsync(callerNationalId, ct);
        if (adminCheck is not null) return adminCheck;

        var nationalId = targetNationalId.Trim();
        if (string.IsNullOrWhiteSpace(nationalId))
            return new(AuthError.ValidationFailed, Message: "National ID is required.");

        if (!await db.People.AnyAsync(p => p.NationalId == nationalId, ct))
            return new(AuthError.NotFound, Message: "User not found.");

        if (!await db.Employees.AnyAsync(e => e.NationalId == nationalId, ct))
            return new(AuthError.ValidationFailed, Message: "Target user must already be an employee.");

        var auth = await db.PersonAuths.FirstOrDefaultAsync(pa => pa.NationalId == nationalId, ct);
        if (auth is null || DomainHelpers.IsAccountDeactivated(auth) || !auth.EmailConfirmed)
            return new(AuthError.ValidationFailed, Message: "Target employee's account must be active and email-confirmed before promoting to admin.");

        if (await db.Admins.AnyAsync(a => a.NationalId == nationalId, ct))
            return new(AuthError.AlreadyExists, Message: "Employee is already an admin.");

        db.Admins.Add(new Admin { NationalId = nationalId, CreatedBy = callerNationalId });
        await db.SaveChangesAsync(ct);

        return new(AuthError.None);
    }

    public async Task<AuthResult> ConfirmEmailAsync(ConfirmEmailRequest req, CancellationToken ct)
    {
        var auth = await FindAuthByEmailAsync(DomainHelpers.NormalizeEmail(req.Email), ct);
        if (auth is null || !CodeValid(auth, MediTrackConstants.CodePurposes.EmailConfirm, req.Code.Trim()))
            return new(AuthError.InvalidCode);

        auth.EmailConfirmed = true;
        ClearCode(auth);
        await db.SaveChangesAsync(ct);

        var isPatient = await db.Patients.AnyAsync(p => p.NationalId == auth.NationalId, ct);
        var isEmployee = await db.Employees.AnyAsync(e => e.NationalId == auth.NationalId, ct);

        if (isPatient && !isEmployee)
            return new(AuthError.None, await IssueTokensAsync(auth.NationalId, LoginAs.Patient, ct));

        return new(AuthError.None);
    }

    public async Task ResendConfirmationAsync(string email, string device, CancellationToken ct)
    {
        email = DomainHelpers.NormalizeEmail(email);
        var person = await db.People.FirstOrDefaultAsync(p => p.Email == email, ct);
        if (person is null) return;

        var auth = await db.PersonAuths.FirstOrDefaultAsync(a => a.NationalId == person.NationalId, ct);
        if (auth is null || auth.EmailConfirmed || DomainHelpers.IsAccountDeactivated(auth)) return;

        await IssueAndSendCodeAsync(person, auth, MediTrackConstants.CodePurposes.EmailConfirm, device, ct);
    }

    public async Task<AuthResult> LoginAsync(LoginRequest req, CancellationToken ct)
    {
        var id = req.Identifier.Trim();
        if (id.Length == 0 || req.LoginAs is null) return new(AuthError.InvalidCredentials);

        Person? person = id switch
        {
            _ when id.StartsWith('@') => await FindByUsernameAsync(id[1..], ct),
            _ when id.All(char.IsAsciiDigit) => await db.People.FirstOrDefaultAsync(p => p.NationalId == id, ct),
            _ when id.Contains('@') => await db.People.FirstOrDefaultAsync(p => p.Email == DomainHelpers.NormalizeEmail(id), ct),
            _ => null
        };

        if (person is null) return new(AuthError.InvalidCredentials);

        var auth = await db.PersonAuths.FirstOrDefaultAsync(a => a.NationalId == person.NationalId, ct);
        if (DomainHelpers.IsAccountDeactivated(auth))
            return new(AuthError.Forbidden, Message: "This account has been deactivated.");

        if (auth?.PasswordHash is null || !passwords.Verify(auth.PasswordHash, req.Password))
            return new(AuthError.InvalidCredentials);

        if (!auth.EmailConfirmed) return new(AuthError.EmailNotConfirmed);

        var loginAs = req.LoginAs.Value;
        var profileError = await ValidateLoginProfileAsync(person.NationalId, loginAs, ct);
        return profileError ?? new(AuthError.None, await IssueTokensAsync(person.NationalId, loginAs, ct));
    }

    /// <summary>
    /// Issues a new access and refresh token pair for an already authenticated user switching between Employee and Patient modes.
    /// </summary>
    public async Task<AuthResult> SwitchModeAsync(string? nationalId, LoginAs? targetMode, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(nationalId) || targetMode is null)
            return new(AuthError.InvalidCredentials);

        if (!await db.People.AnyAsync(p => p.NationalId == nationalId, ct))
            return new(AuthError.InvalidCredentials);

        var auth = await db.PersonAuths.FirstOrDefaultAsync(a => a.NationalId == nationalId, ct);
        if (DomainHelpers.IsAccountDeactivated(auth))
            return new(AuthError.Forbidden, Message: "This account has been deactivated.");

        if (auth is null || !auth.EmailConfirmed)
            return new(AuthError.EmailNotConfirmed);

        var loginAs = targetMode.Value;
        var profileError = await ValidateLoginProfileAsync(nationalId, loginAs, ct);
        return profileError ?? new(AuthError.None, await IssueTokensAsync(nationalId, loginAs, ct));
    }

    public async Task<AuthResult> RefreshAsync(RefreshRequest req, CancellationToken ct)
    {
        var validated = await jwt.ValidateRefreshTokenAsync(req.RefreshToken);
        if (validated is null)
            return new(AuthError.InvalidCredentials);

        var (nationalId, loginAs) = validated.Value;
        if (!await db.People.AnyAsync(p => p.NationalId == nationalId, ct))
            return new(AuthError.InvalidCredentials);

        var auth = await db.PersonAuths.FirstOrDefaultAsync(a => a.NationalId == nationalId, ct);
        if (DomainHelpers.IsAccountDeactivated(auth))
            return new(AuthError.Forbidden, Message: "This account has been deactivated.");

        if (auth is null || !auth.EmailConfirmed)
            return new(AuthError.EmailNotConfirmed);

        var profileError = await ValidateLoginProfileAsync(nationalId, loginAs, ct);
        return profileError ?? new(AuthError.None, await IssueTokensAsync(nationalId, loginAs, ct));
    }

    public async Task ForgotPasswordAsync(string email, string device, CancellationToken ct)
    {
        email = DomainHelpers.NormalizeEmail(email);
        var person = await db.People.FirstOrDefaultAsync(p => p.Email == email, ct);
        if (person is null) return;

        var auth = await db.PersonAuths.FirstOrDefaultAsync(a => a.NationalId == person.NationalId, ct);
        if (DomainHelpers.IsAccountDeactivated(auth)) return;

        if (auth is null)
        {
            auth = new PersonAuth { NationalId = person.NationalId };
            db.PersonAuths.Add(auth);
        }

        await IssueAndSendCodeAsync(person, auth, MediTrackConstants.CodePurposes.PasswordReset, device, ct);
    }

    public async Task<AuthResult> ResetPasswordAsync(ResetPasswordRequest req, CancellationToken ct)
    {
        var auth = await FindAuthByEmailAsync(DomainHelpers.NormalizeEmail(req.Email), ct);
        if (auth is null || !CodeValid(auth, MediTrackConstants.CodePurposes.PasswordReset, req.Code.Trim()))
            return new(AuthError.InvalidCode);

        auth.PasswordHash = passwords.Hash(req.NewPassword);
        auth.EmailConfirmed = true;
        ClearCode(auth);
        await db.SaveChangesAsync(ct);
        return new(AuthError.None);
    }

    // DEV ONLY
    public async Task<AuthResult> DevSignInAdminAsync(DevAdminRequest req, CancellationToken ct)
    {
        logger.LogWarning("DEV ONLY endpoint dev-sign-in-admin invoked.");

        var employee = new AdminEmployeeDetails
        {
            HireDate = req.HireDate ?? DateOnly.FromDateTime(DateTime.UtcNow),
            Salary = req.Salary,
            DeptId = req.DeptId,
            Role = EmployeeRole.Admin
        };

        return await CreateAccountAsync(
            req,
            employee,
            isPatient: false,
            patientDetails: null,
            device: "Dev",
            ct,
            confirmEmailImmediately: true,
            issueEmployeeTokens: true);
    }

    public async Task<AuthResult> CreateAccountAsync(
        PersonRequestBase req,
        AdminEmployeeDetails? employee,
        bool isPatient,
        PatientDetails? patientDetails,
        string device,
        CancellationToken ct,
        bool confirmEmailImmediately = false,
        bool issueEmployeeTokens = false,
        string? createdByAdminId = null)
    {
        var nationalId = req.NationalId.Trim();
        var email = DomainHelpers.NormalizeEmail(req.Email);
        var username = DomainHelpers.NormalizeUsername(req.Username);

        var exists = await db.People.AnyAsync(p =>
            p.NationalId == nationalId || p.Email == email ||
            (username != null && p.Username == username), ct);
        if (exists) return new(AuthError.AlreadyExists);

        if (employee is not null)
        {
            if (employee.DeptId is int deptId && !await db.Departments.AnyAsync(d => d.DeptId == deptId, ct))
                return new(AuthError.ValidationFailed, Message: "Department not found.");

            if (employee.Role == EmployeeRole.Doctor && employee.Doctor is not null &&
                await db.Doctors.AnyAsync(d => d.LicenseNo == employee.Doctor.LicenseNo, ct))
            {
                return new(AuthError.AlreadyExists, Message: "A doctor with this license number already exists.");
            }
        }

        if (isPatient)
        {
            var companyError = await ValidateInsuranceDetailsAsync(patientDetails, ct);
            if (companyError is not null) return companyError;
        }

        db.People.Add(new Person
        {
            NationalId = nationalId,
            Username = username,
            Email = email,
            FirstName = req.FirstName.Trim(),
            MiddleName = DomainHelpers.TrimOrNull(req.MiddleName),
            LastName = req.LastName.Trim(),
            Gender = req.Gender.Trim(),
            BirthDate = req.BirthDate!.Value,
            Street = req.Street.Trim(),
            City = req.City.Trim(),
            Governorate = req.Governorate.Trim()
        });

        if (req.PhoneNumbers is { Count: > 0 })
        {
            foreach (var phone in req.PhoneNumbers.Select(p => p.Trim()).Distinct(StringComparer.Ordinal))
            {
                db.PersonPhones.Add(new PersonPhone
                {
                    NationalId = nationalId,
                    PhoneNo = phone
                });
            }
        }

        var auth = new PersonAuth
        {
            NationalId = nationalId,
            PasswordHash = passwords.Hash(req.Password),
            EmailConfirmed = confirmEmailImmediately
        };
        string? code = confirmEmailImmediately ? null : SetCode(auth, MediTrackConstants.CodePurposes.EmailConfirm);
        db.PersonAuths.Add(auth);

        if (employee is not null)
        {
            db.Employees.Add(new Employee
            {
                NationalId = nationalId,
                HireDate = employee.HireDate!.Value,
                Salary = employee.Salary,
                DeptId = employee.DeptId
            });

            if (employee.Role == EmployeeRole.Doctor && employee.Doctor is not null)
            {
                db.Doctors.Add(new Doctor
                {
                    NationalId = nationalId,
                    Specialization = employee.Doctor.Specialization.Trim(),
                    LicenseNo = employee.Doctor.LicenseNo,
                    ConsultationFee = employee.Doctor.ConsultationFee
                });
            }
            else if (employee.Role == EmployeeRole.Staff && employee.Staff is not null)
            {
                db.Staff.Add(new Data.Entities.Staff
                {
                    NationalId = nationalId,
                    JobRole = employee.Staff.JobRole.Trim()
                });
            }
            else if (employee.Role == EmployeeRole.Admin)
            {
                var creatorId = string.Equals(createdByAdminId, nationalId, StringComparison.Ordinal)
                    ? null
                    : DomainHelpers.TrimOrNull(createdByAdminId);
                db.Admins.Add(new Admin { NationalId = nationalId, CreatedBy = creatorId });
            }
        }

        if (isPatient)
        {
            db.Patients.Add(BuildPatient(nationalId, patientDetails));
        }

        await db.SaveChangesAsync(ct);

        if (code is not null)
        {
            var sent = await TrySendCodeAsync(email, req.FirstName.Trim(), code, MediTrackConstants.CodePurposes.EmailConfirm, device, ct);
            if (!sent)
            {
                return new(AuthError.None,
                    Message: "Account created, but the verification email could not be sent. Use resend-confirmation to request a new code.");
            }
        }

        if (issueEmployeeTokens)
            return new(AuthError.None, await IssueTokensAsync(nationalId, LoginAs.Employee, ct));

        return new(AuthError.None);
    }

    private async Task<AuthResult?> EnsureValidAdminAsync(string? callerNationalId, CancellationToken ct)
    {
        var check = await guard.EnsureValidAdminAsync(callerNationalId, ct);
        if (check is null) return null;

        return check.Error == Common.Results.ServiceError.Unauthorized
            ? new AuthResult(AuthError.InvalidCredentials)
            : new AuthResult(AuthError.Forbidden, Message: check.Message);
    }

    private async Task<AuthResult?> ValidateLoginProfileAsync(string nationalId, LoginAs loginAs, CancellationToken ct)
    {
        if (loginAs == LoginAs.Patient && !await db.Patients.AnyAsync(p => p.NationalId == nationalId, ct))
            return new(AuthError.Forbidden, Message: "No patient profile exists for this account.");

        if (loginAs == LoginAs.Employee && !await db.Employees.AnyAsync(e => e.NationalId == nationalId, ct))
            return new(AuthError.Forbidden, Message: "No employee profile exists for this account.");

        return null;
    }

    private async Task IssueAndSendCodeAsync(Person person, PersonAuth auth, string purpose, string device, CancellationToken ct)
    {
        var code = SetCode(auth, purpose);
        await db.SaveChangesAsync(ct);
        await TrySendCodeAsync(person.Email!, person.FirstName, code, purpose, device, ct);
    }

    private async Task<bool> TrySendCodeAsync(
        string toEmail,
        string toName,
        string code,
        string purpose,
        string device,
        CancellationToken ct)
    {
        try
        {
            await mail.SendCodeAsync(toEmail, toName, code, purpose, CodeMinutes, device, ct);
            return true;
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            throw;
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to send {Purpose} email to {Email}.", purpose, toEmail);
            return false;
        }
    }

    private async Task<AuthResult?> ValidateInsuranceDetailsAsync(PatientDetails? details, CancellationToken ct)
    {
        if (details is null) return null;

        var companyId = DomainHelpers.TrimOrNull(details.CompanyId);
        var policyNo = DomainHelpers.TrimOrNull(details.PolicyNo);
        var hasExpiry = details.ExpiryDate.HasValue;

        if (companyId is null)
        {
            return (policyNo is not null || hasExpiry)
                ? new(AuthError.ValidationFailed, Message: "Insurance company ID is required when policy number or expiry date is provided.")
                : null;
        }

        if (policyNo is null)
            return new(AuthError.ValidationFailed, Message: "Policy number is required when an insurance company is specified.");

        return await db.InsuranceCompanies.AnyAsync(c => c.CompanyId == companyId, ct)
            ? null
            : new(AuthError.ValidationFailed, Message: "Insurance company not found.");
    }

    private static Patient BuildPatient(string nationalId, PatientDetails? details) => new()
    {
        NationalId = nationalId,
        BloodType = DomainHelpers.TrimOrNull(details?.BloodType),
        EmergencyContactName = DomainHelpers.TrimOrNull(details?.EmergencyContactName),
        EmergencyContactPhone = DomainHelpers.TrimOrNull(details?.EmergencyContactPhone),
        EmergencyRelationship = DomainHelpers.TrimOrNull(details?.EmergencyRelationship),
        CompanyId = DomainHelpers.TrimOrNull(details?.CompanyId),
        PolicyNo = DomainHelpers.TrimOrNull(details?.PolicyNo),
        ExpiryDate = details?.ExpiryDate,
        RegistrationDate = DateOnly.FromDateTime(DateTime.UtcNow)
    };

    private Task<Person?> FindByUsernameAsync(string rawUsername, CancellationToken ct)
    {
        var username = DomainHelpers.NormalizeUsername(rawUsername);
        return username is null
            ? Task.FromResult<Person?>(null)
            : db.People.FirstOrDefaultAsync(p => p.Username == username, ct);
    }

    private async Task<PersonAuth?> FindAuthByEmailAsync(string email, CancellationToken ct)
    {
        var person = await db.People.FirstOrDefaultAsync(p => p.Email == email, ct);
        return person is null
            ? null
            : await db.PersonAuths.FirstOrDefaultAsync(a => a.NationalId == person.NationalId, ct);
    }

    private string SetCode(PersonAuth auth, string purpose)
    {
        var code = otp.NewCode();
        auth.CodeHash = otp.Hash(auth.NationalId, purpose, code);
        auth.CodePurpose = purpose;
        auth.CodeExpiresAt = DateTime.UtcNow.AddMinutes(CodeMinutes);
        return code;
    }

    private bool CodeValid(PersonAuth auth, string purpose, string code) =>
        auth.CodePurpose == purpose
        && auth.CodeExpiresAt > DateTime.UtcNow
        && otp.Matches(auth.NationalId, purpose, code, auth.CodeHash);

    private static void ClearCode(PersonAuth auth)
    {
        auth.CodeHash = null;
        auth.CodePurpose = null;
        auth.CodeExpiresAt = null;
    }

    private async Task<TokenResponse> IssueTokensAsync(string nationalId, LoginAs loginAs, CancellationToken ct)
    {
        var roles = new HashSet<string>(StringComparer.Ordinal);

        if (loginAs == LoginAs.Patient)
        {
            roles.Add(MediTrackConstants.Roles.Patient);
        }
        else
        {
            roles.Add("Employee");
            if (await db.Admins.AnyAsync(a => a.NationalId == nationalId, ct)) roles.Add(MediTrackConstants.Roles.Admin);
            if (await db.Doctors.AnyAsync(d => d.NationalId == nationalId, ct))
            {
                roles.Add(MediTrackConstants.Roles.Doctor);
                if (await db.Departments.AnyAsync(d => d.HeadNationalId == nationalId, ct))
                    roles.Add(MediTrackConstants.Roles.DepartmentHead);
            }
            var jobRole = await db.Staff.Where(s => s.NationalId == nationalId)
                .Select(s => s.JobRole).FirstOrDefaultAsync(ct);
            if (jobRole is not null)
            {
                roles.Add(MediTrackConstants.Roles.Staff);
                roles.Add(jobRole);
            }
        }

        return new TokenResponse(
            jwt.CreateAccessToken(nationalId, roles),
            jwt.CreateRefreshToken(nationalId, loginAs),
            jwt.AccessExpiresAt);
    }
}

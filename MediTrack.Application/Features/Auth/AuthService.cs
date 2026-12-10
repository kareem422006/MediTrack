using MediTrack.Application.Common.Interfaces;
using MediTrack.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Application.Features.Auth;

public class AuthService(
    IAppDbContext db, IPasswordService passwords, IOtpService otp,
    IJwtTokenService jwt, IEmailSender mail)
{
    private const int CodeMinutes = 10;

    public async Task<AuthResult> SignupAsync(SignupRequest req, string device, CancellationToken ct)
    {
        var nationalId = req.NationalId.Trim();
        var email = Normalize(req.Email);
        var username = string.IsNullOrWhiteSpace(req.Username) ? null : req.Username.Trim().ToLowerInvariant();

        var exists = await db.People.AnyAsync(p =>
            p.NationalId == nationalId || p.Email == email ||
            (username != null && p.Username == username), ct);
        if (exists) return new(AuthError.AlreadyExists);

        db.People.Add(new Person
        {
            NationalId = nationalId,
            Username = username,
            Email = email,
            FirstName = req.FirstName.Trim(),
            MiddleName = req.MiddleName.Trim(),
            LastName = req.LastName.Trim(),
            Gender = req.Gender.Trim(),
            BirthDate = req.BirthDate,
            Street = req.Street.Trim(),
            City = req.City.Trim(),
            Governorate = req.Governorate.Trim()
        });

        var auth = new PersonAuth
        {
            NationalId = nationalId,
            PasswordHash = passwords.Hash(req.Password),
            EmailConfirmed = false
        };
        var code = IssueCode(auth, CodePurposes.EmailConfirm);
        db.PersonAuths.Add(auth);

        db.Patients.Add(new Patient
        {
            NationalId = nationalId,
            RegistrationDate = DateOnly.FromDateTime(DateTime.UtcNow)
        });

        await db.SaveChangesAsync(ct);
        await mail.SendCodeAsync(email, req.FirstName, code, CodePurposes.EmailConfirm, CodeMinutes, device, ct);
        return new(AuthError.None);
    }

    public async Task<AuthResult> ConfirmEmailAsync(ConfirmEmailRequest req, CancellationToken ct)
    {
        var auth = await FindAuthByEmailAsync(Normalize(req.Email), ct);
        if (auth is null || !CodeValid(auth, CodePurposes.EmailConfirm, req.Code.Trim()))
            return new(AuthError.InvalidCode);

        auth.EmailConfirmed = true;
        ClearCode(auth);
        await db.SaveChangesAsync(ct);
        return new(AuthError.None, await IssueTokensAsync(auth.NationalId, ct));
    }

    public async Task ResendConfirmationAsync(string email, string device, CancellationToken ct)
    {
        email = Normalize(email);
        var person = await db.People.FirstOrDefaultAsync(p => p.Email == email, ct);
        if (person is null) return;
        var auth = await db.PersonAuths.FirstOrDefaultAsync(a => a.NationalId == person.NationalId, ct);
        if (auth is null || auth.EmailConfirmed) return;

        var code = IssueCode(auth, CodePurposes.EmailConfirm);
        await db.SaveChangesAsync(ct);
        await mail.SendCodeAsync(email, person.FirstName, code, CodePurposes.EmailConfirm, CodeMinutes, device, ct);
    }

    public async Task<AuthResult> LoginAsync(LoginRequest req, CancellationToken ct)
    {
        var id = req.Identifier.Trim();
        if (id.Length == 0) return new(AuthError.InvalidCredentials);

        Person? person;
        if (id.StartsWith('@'))                          // @username
        {
            var username = id[1..].ToLowerInvariant();
            person = await db.People.FirstOrDefaultAsync(p => p.Username == username, ct);
        }
        else if (id.All(char.IsAsciiDigit))              // all digits = National ID
        {
            person = await db.People.FirstOrDefaultAsync(p => p.NationalId == id, ct);
        }
        else if (id.Contains('@'))                       // @ not at the start = email
        {
            var email = id.ToLowerInvariant();
            person = await db.People.FirstOrDefaultAsync(p => p.Email == email, ct);
        }
        else return new(AuthError.InvalidCredentials);

        if (person is null) return new(AuthError.InvalidCredentials);

        var auth = await db.PersonAuths.FirstOrDefaultAsync(a => a.NationalId == person.NationalId, ct);
        if (auth?.PasswordHash is null || !passwords.Verify(auth.PasswordHash, req.Password))
            return new(AuthError.InvalidCredentials);

        if (!auth.EmailConfirmed) return new(AuthError.EmailNotConfirmed);

        return new(AuthError.None, await IssueTokensAsync(person.NationalId, ct));
    }

    public async Task<AuthResult> RefreshAsync(RefreshRequest req, CancellationToken ct)
    {
        var nationalId = await jwt.ValidateRefreshTokenAsync(req.RefreshToken);
        if (nationalId is null || !await db.People.AnyAsync(p => p.NationalId == nationalId, ct))
            return new(AuthError.InvalidCredentials);

        return new(AuthError.None, await IssueTokensAsync(nationalId, ct));
    }

    public async Task ForgotPasswordAsync(string email, string device, CancellationToken ct)
    {
        email = Normalize(email);
        var person = await db.People.FirstOrDefaultAsync(p => p.Email == email, ct);
        if (person is null) return;                       // never reveal whether the email exists

        var auth = await db.PersonAuths.FirstOrDefaultAsync(a => a.NationalId == person.NationalId, ct);
        if (auth is null)
        {
            auth = new PersonAuth { NationalId = person.NationalId };
            db.PersonAuths.Add(auth);
        }

        var code = IssueCode(auth, CodePurposes.PasswordReset);
        await db.SaveChangesAsync(ct);
        await mail.SendCodeAsync(email, person.FirstName, code, CodePurposes.PasswordReset, CodeMinutes, device, ct);
    }

    public async Task<AuthResult> ResetPasswordAsync(ResetPasswordRequest req, CancellationToken ct)
    {
        var auth = await FindAuthByEmailAsync(Normalize(req.Email), ct);
        if (auth is null || !CodeValid(auth, CodePurposes.PasswordReset, req.Code.Trim()))
            return new(AuthError.InvalidCode);

        auth.PasswordHash = passwords.Hash(req.NewPassword);
        auth.EmailConfirmed = true;
        ClearCode(auth);
        await db.SaveChangesAsync(ct);
        return new(AuthError.None);
    }

    //helpers

    private static string Normalize(string email) => email.Trim().ToLowerInvariant();

    private async Task<PersonAuth?> FindAuthByEmailAsync(string email, CancellationToken ct)
    {
        var person = await db.People.FirstOrDefaultAsync(p => p.Email == email, ct);
        return person is null
            ? null
            : await db.PersonAuths.FirstOrDefaultAsync(a => a.NationalId == person.NationalId, ct);
    }

    private string IssueCode(PersonAuth auth, string purpose)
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
        auth.CodeHash = null; auth.CodePurpose = null; auth.CodeExpiresAt = null;
    }

    private async Task<TokenResponse> IssueTokensAsync(string nationalId, CancellationToken ct)
    {
        var roles = new List<string>();
        if (await db.Admins.AnyAsync(a => a.NationalId == nationalId, ct)) roles.Add("Admin");
        if (await db.Doctors.AnyAsync(d => d.NationalId == nationalId, ct)) roles.Add("Doctor");
        if (await db.Patients.AnyAsync(p => p.NationalId == nationalId, ct)) roles.Add("Patient");
        var jobRole = await db.Staff.Where(s => s.NationalId == nationalId)
            .Select(s => s.JobRole).FirstOrDefaultAsync(ct);
        if (jobRole is not null) roles.Add(jobRole);

        return new TokenResponse(
            jwt.CreateAccessToken(nationalId, roles),
            jwt.CreateRefreshToken(nationalId),
            jwt.AccessExpiresAt);
    }
}
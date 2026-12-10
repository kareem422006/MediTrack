using MediTrack.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Application.Common.Interfaces;

public interface IAppDbContext
{
    DbSet<Person> People { get; }
    DbSet<PersonAuth> PersonAuths { get; }
    DbSet<Patient> Patients { get; }
    DbSet<Admin> Admins { get; }
    DbSet<Doctor> Doctors { get; }
    DbSet<Staff> Staff { get; }
    Task<int> SaveChangesAsync(CancellationToken ct = default);
}
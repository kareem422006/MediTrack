using System;
using System.Collections.Generic;
using MediTrack.Data.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace MediTrack.Data;

public partial class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options)
        : base(options)
    {
    }

    public virtual DbSet<Admin> Admins { get; set; }

    public virtual DbSet<Admission> Admissions { get; set; }

    public virtual DbSet<AmbulanceDispatch> AmbulanceDispatches { get; set; }

    public virtual DbSet<Appointment> Appointments { get; set; }

    public virtual DbSet<ClinicalAlert> ClinicalAlerts { get; set; }

    public virtual DbSet<Department> Departments { get; set; }

    public virtual DbSet<DeviceAssignment> DeviceAssignments { get; set; }

    public virtual DbSet<DiagnosticTest> DiagnosticTests { get; set; }

    public virtual DbSet<Doctor> Doctors { get; set; }

    public virtual DbSet<Employee> Employees { get; set; }

    public virtual DbSet<InsuranceCompany> InsuranceCompanies { get; set; }

    public virtual DbSet<Invoice> Invoices { get; set; }

    public virtual DbSet<InvoiceLineItem> InvoiceLineItems { get; set; }

    public virtual DbSet<MedicalRecord> MedicalRecords { get; set; }

    public virtual DbSet<MedicalRecordSymptom> MedicalRecordSymptoms { get; set; }

    public virtual DbSet<OperatingRoom> OperatingRooms { get; set; }

    public virtual DbSet<Patient> Patients { get; set; }

    public virtual DbSet<PatientAllergy> PatientAllergies { get; set; }

    public virtual DbSet<Person> People { get; set; }

    public virtual DbSet<PersonAuth> PersonAuths { get; set; }

    public virtual DbSet<PersonPhone> PersonPhones { get; set; }

    public virtual DbSet<Prescription> Prescriptions { get; set; }

    public virtual DbSet<Shift> Shifts { get; set; }

    public virtual DbSet<Staff> Staff { get; set; }

    public virtual DbSet<Surgery> Surgeries { get; set; }

    public virtual DbSet<TelemetryReading> TelemetryReadings { get; set; }

    public virtual DbSet<TestOrder> TestOrders { get; set; }

    public virtual DbSet<VitalSign> VitalSigns { get; set; }

    public virtual DbSet<WearableDevice> WearableDevices { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder
            .HasFullTextCatalog("db86605")
            .IsDefault();

        modelBuilder.Entity<Admin>(entity =>
        {
            entity.HasKey(e => e.NationalId);

            entity.ToTable("Admin");

            entity.Property(e => e.NationalId)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("National_ID");
            entity.Property(e => e.CreatedBy)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Created_By");

            entity.HasOne(d => d.CreatedByNavigation).WithMany(p => p.InverseCreatedByNavigation)
                .HasForeignKey(d => d.CreatedBy)
                .HasConstraintName("FK_Admin_CreatedBy");

            entity.HasOne(d => d.National).WithOne(p => p.Admin)
                .HasForeignKey<Admin>(d => d.NationalId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Admin_Employee");
        });

        modelBuilder.Entity<Admission>(entity =>
        {
            entity.ToTable("Admission", tb => tb.HasTrigger("TR_Admission_Match_Dispatch_Patient"));

            entity.HasIndex(e => e.DispatchId, "Dispatch_ID_Admission")
                .IsUnique()
                .HasFilter("([Dispatch_ID] IS NOT NULL)");

            entity.HasIndex(e => e.AdmittingDoctor, "IX_Admission_Doctor");

            entity.HasIndex(e => new { e.PatientNationalId, e.AdmissionDate }, "IX_Admission_Patient").IsDescending(false, true);

            entity.HasIndex(e => e.RoomBedNo, "UX_Admission_Active_RoomBed")
                .IsUnique()
                .HasFilter("([Discharge_date] IS NULL AND [Room_bed_no] IS NOT NULL)");

            entity.Property(e => e.AdmissionId)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Admission_id");
            entity.Property(e => e.AdmissionDate)
                .HasColumnType("datetime")
                .HasColumnName("Admission_date");
            entity.Property(e => e.AdmissionStatus)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Admission_status");
            entity.Property(e => e.AdmittingDoctor)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Admitting_Doctor");
            entity.Property(e => e.DischargeDate)
                .HasColumnType("datetime")
                .HasColumnName("Discharge_date");
            entity.Property(e => e.DispatchId).HasColumnName("Dispatch_ID");
            entity.Property(e => e.PatientNationalId)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Patient_National_ID");
            entity.Property(e => e.Reason)
                .HasMaxLength(500)
                .IsUnicode(false);
            entity.Property(e => e.RoomBedNo).HasColumnName("Room_bed_no");

            entity.HasOne(d => d.AdmittingDoctorNavigation).WithMany(p => p.Admissions)
                .HasForeignKey(d => d.AdmittingDoctor)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Admission_Doctor");

            entity.HasOne(d => d.Dispatch).WithOne(p => p.Admission)
                .HasForeignKey<Admission>(d => d.DispatchId)
                .HasConstraintName("FK_Admission_Ambulance_Dispatch");

            entity.HasOne(d => d.PatientNational).WithMany(p => p.Admissions)
                .HasForeignKey(d => d.PatientNationalId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Admission_Patient");
        });

        modelBuilder.Entity<AmbulanceDispatch>(entity =>
        {
            entity.HasKey(e => e.DispatchId);

            entity.ToTable("Ambulance_Dispatch");

            entity.HasIndex(e => e.AlertId, "Alert_id_Ambulance_Dispatch").IsUnique();

            entity.HasIndex(e => e.DispatchedBy, "IX_Ambulance_Dispatched_by");

            entity.Property(e => e.DispatchId)
                .ValueGeneratedNever()
                .HasColumnName("Dispatch_ID");
            entity.Property(e => e.AlertId)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Alert_id");
            entity.Property(e => e.DispatchStatus)
                .HasMaxLength(30)
                .IsUnicode(false)
                .HasColumnName("Dispatch_status");
            entity.Property(e => e.DispatchTime)
                .HasColumnType("datetime")
                .HasColumnName("Dispatch_time");
            entity.Property(e => e.DispatchedBy)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Dispatched_by");
            entity.Property(e => e.GpsLatitude).HasColumnName("GPS_latitude");
            entity.Property(e => e.GpsLongitude).HasColumnName("GPS_longitude");
            entity.Property(e => e.VehiclePlate)
                .HasMaxLength(10)
                .IsUnicode(false)
                .HasColumnName("Vehicle_plate");

            entity.HasOne(d => d.Alert).WithOne(p => p.AmbulanceDispatch)
                .HasForeignKey<AmbulanceDispatch>(d => d.AlertId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Ambulance_Dispatch_Clinical_alert");

            entity.HasOne(d => d.DispatchedByNavigation).WithMany(p => p.AmbulanceDispatches)
                .HasForeignKey(d => d.DispatchedBy)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Ambulance_Dispatch_Staff");
        });

        modelBuilder.Entity<Appointment>(entity =>
        {
            entity.ToTable("Appointment");

            entity.HasIndex(e => new { e.DoctorNationalId, e.AppointmentDate, e.AppointmentTime }, "IX_Appointment_Doctor_Date");

            entity.HasIndex(e => new { e.PatientNationalId, e.AppointmentDate }, "IX_Appointment_Patient").IsDescending(false, true);

            entity.HasIndex(e => new { e.DoctorNationalId, e.AppointmentDate, e.AppointmentTime }, "UX_Appointment_Doctor_ActiveSlot")
                .IsUnique()
                .HasFilter("([Appt_status]<>'Cancelled' AND [Appt_status]<>'Canceled')");

            entity.Property(e => e.AppointmentId)
                .ValueGeneratedNever()
                .HasColumnName("Appointment_ID");
            entity.Property(e => e.AppointmentDate).HasColumnName("Appointment_date");
            entity.Property(e => e.AppointmentTime)
                .HasPrecision(0)
                .HasColumnName("Appointment_time");
            entity.Property(e => e.ApptStatus)
                .HasMaxLength(30)
                .IsUnicode(false)
                .HasColumnName("Appt_status");
            entity.Property(e => e.DoctorNationalId)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Doctor_National_ID");
            entity.Property(e => e.PatientNationalId)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Patient_National_ID");
            entity.Property(e => e.Reason)
                .HasMaxLength(250)
                .IsUnicode(false);

            entity.HasOne(d => d.DoctorNational).WithMany(p => p.Appointments)
                .HasForeignKey(d => d.DoctorNationalId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Appointment_Doctor");

            entity.HasOne(d => d.PatientNational).WithMany(p => p.Appointments)
                .HasForeignKey(d => d.PatientNationalId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Appointment_Patient");
        });

        modelBuilder.Entity<ClinicalAlert>(entity =>
        {
            entity.HasKey(e => e.AlertId);

            entity.ToTable("Clinical_alert", tb => tb.HasTrigger("TR_Clinical_alert_Verify_Device_Assignment"));

            entity.HasIndex(e => new { e.PatientNationalId, e.TriggeredAt }, "IX_Clinical_alert_Patient").IsDescending(false, true);

            entity.HasIndex(e => e.ReviewedBy, "IX_Clinical_alert_ReviewedBy").HasFilter("([Reviewed_by] IS NOT NULL)");

            entity.HasIndex(e => new { e.TeleDeviceId, e.TeleReadingTime }, "IX_Clinical_alert_Telemetry");

            entity.Property(e => e.AlertId)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Alert_id");
            entity.Property(e => e.AckTime)
                .HasColumnType("datetime")
                .HasColumnName("Ack_time");
            entity.Property(e => e.AlertStatus)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Alert_status");
            entity.Property(e => e.AlertType)
                .HasMaxLength(100)
                .IsUnicode(false)
                .HasColumnName("Alert_type");
            entity.Property(e => e.PatientNationalId)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Patient_National_ID");
            entity.Property(e => e.ReviewedBy)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Reviewed_by");
            entity.Property(e => e.SeverityLevel)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Severity_level");
            entity.Property(e => e.TeleDeviceId).HasColumnName("Tele_Device_id");
            entity.Property(e => e.TeleReadingTime)
                .HasColumnType("datetime")
                .HasColumnName("Tele_Reading_time");
            entity.Property(e => e.TriggeredAt)
                .HasColumnType("datetime")
                .HasColumnName("Triggered_at");

            entity.HasOne(d => d.PatientNational).WithMany(p => p.ClinicalAlerts)
                .HasForeignKey(d => d.PatientNationalId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Clinical_alert_Patient");

            entity.HasOne(d => d.ReviewedByNavigation).WithMany(p => p.ClinicalAlerts)
                .HasForeignKey(d => d.ReviewedBy)
                .HasConstraintName("FK_Clinical_alert_Doctor");

            entity.HasOne(d => d.TelemetryReading).WithMany(p => p.ClinicalAlerts)
                .HasForeignKey(d => new { d.TeleReadingTime, d.TeleDeviceId })
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Clinical_alert_Telemetry_reading");
        });

        modelBuilder.Entity<Department>(entity =>
        {
            entity.HasKey(e => e.DeptId);

            entity.ToTable("Department", tb => tb.HasTrigger("TR_Department_Validate_Head_Dept"));

            entity.HasIndex(e => e.DeptName, "Dept_name_Department").IsUnique();

            entity.HasIndex(e => e.HeadNationalId, "Head_National_ID_Department").IsUnique();

            entity.Property(e => e.DeptId)
                .ValueGeneratedNever()
                .HasColumnName("Dept_ID");
            entity.Property(e => e.DeptName)
                .HasMaxLength(40)
                .IsUnicode(false)
                .HasColumnName("Dept_name");
            entity.Property(e => e.HeadNationalId)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Head_National_ID");
            entity.Property(e => e.HeadStartDate).HasColumnName("Head_Start_date");
            entity.Property(e => e.PhoneNo)
                .HasMaxLength(15)
                .IsUnicode(false)
                .HasColumnName("Phone_no");

            entity.HasOne(d => d.HeadNational).WithOne(p => p.Department)
                .HasForeignKey<Department>(d => d.HeadNationalId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Department_Doctor");
        });

        modelBuilder.Entity<DeviceAssignment>(entity =>
        {
            entity.HasKey(e => new { e.NationalId, e.DeviceId, e.IssuedDate });

            entity.ToTable("Device_Assignment");

            entity.HasIndex(e => new { e.DeviceId, e.IssuedDate }, "IX_Device_Assignment_Device").IsDescending(false, true);

            entity.HasIndex(e => e.DeviceId, "UX_Device_Assignment_Active_Device")
                .IsUnique()
                .HasFilter("([Returned_date] IS NULL)");

            entity.Property(e => e.NationalId)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("National_ID");
            entity.Property(e => e.DeviceId).HasColumnName("Device_ID");
            entity.Property(e => e.IssuedDate).HasColumnName("Issued_date");
            entity.Property(e => e.ReturnedDate).HasColumnName("Returned_date");

            entity.HasOne(d => d.Device).WithOne(p => p.DeviceAssignment)
                .HasForeignKey<DeviceAssignment>(d => d.DeviceId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Device_Assignment_Wearable_Device");

            entity.HasOne(d => d.National).WithMany(p => p.DeviceAssignments)
                .HasForeignKey(d => d.NationalId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Device_Assignment_Patient");
        });

        modelBuilder.Entity<DiagnosticTest>(entity =>
        {
            entity.HasKey(e => e.TestId);

            entity.ToTable("Diagnostic_test");

            entity.HasIndex(e => e.TestName, "test_name").IsUnique();

            entity.Property(e => e.TestId)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Test_id");
            entity.Property(e => e.Category)
                .HasMaxLength(50)
                .IsUnicode(false);
            entity.Property(e => e.NormalRange)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Normal_range");
            entity.Property(e => e.Price).HasColumnType("decimal(10, 2)");
            entity.Property(e => e.SampleType)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Sample_type");
            entity.Property(e => e.TestName)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Test_name");
        });

        modelBuilder.Entity<Doctor>(entity =>
        {
            entity.HasKey(e => e.NationalId);

            entity.ToTable("Doctor");

            entity.HasIndex(e => e.LicenseNo, "License_no_Doctor").IsUnique();

            entity.Property(e => e.NationalId)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("National_ID");
            entity.Property(e => e.ConsultationFee).HasColumnName("Consultation_fee");
            entity.Property(e => e.LicenseNo).HasColumnName("License_no");
            entity.Property(e => e.Specialization)
                .HasMaxLength(50)
                .IsUnicode(false);

            entity.HasOne(d => d.National).WithOne(p => p.Doctor)
                .HasForeignKey<Doctor>(d => d.NationalId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Doctor_Employee");
        });

        modelBuilder.Entity<Employee>(entity =>
        {
            entity.HasKey(e => e.NationalId);

            entity.ToTable("Employee", tb => tb.HasTrigger("TR_Employee_Protect_Dept_Head"));

            entity.HasIndex(e => e.DeptId, "IX_Employee_Dept_ID").HasFilter("([Dept_ID] IS NOT NULL)");

            entity.Property(e => e.NationalId)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("National_ID");
            entity.Property(e => e.DeptId).HasColumnName("Dept_ID");
            entity.Property(e => e.HireDate).HasColumnName("Hire_date");

            entity.HasOne(d => d.Dept).WithMany(p => p.Employees)
                .HasForeignKey(d => d.DeptId)
                .HasConstraintName("FK_Employee_Department");

            entity.HasOne(d => d.National).WithOne(p => p.Employee)
                .HasForeignKey<Employee>(d => d.NationalId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Employee_Person");
        });

        modelBuilder.Entity<InsuranceCompany>(entity =>
        {
            entity.HasKey(e => e.CompanyId);

            entity.ToTable("Insurance_company");

            entity.HasIndex(e => e.Email, "Email").IsUnique();

            entity.HasIndex(e => e.PhoneNo, "Phone_no").IsUnique();

            entity.HasIndex(e => e.CompanyName, "company_name").IsUnique();

            entity.Property(e => e.CompanyId)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Company_id");
            entity.Property(e => e.Address)
                .HasMaxLength(500)
                .IsUnicode(false);
            entity.Property(e => e.CompanyName)
                .HasMaxLength(100)
                .IsUnicode(false)
                .HasColumnName("Company_name");
            entity.Property(e => e.CoverageLimit)
                .HasColumnType("decimal(12, 2)")
                .HasColumnName("Coverage_limit");
            entity.Property(e => e.DiscountPercentage)
                .HasColumnType("decimal(5, 2)")
                .HasColumnName("Discount_percentage");
            entity.Property(e => e.Email)
                .HasMaxLength(100)
                .IsUnicode(false);
            entity.Property(e => e.PhoneNo)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Phone_no");
            entity.Property(e => e.PolicyType)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Policy_type");
        });

        modelBuilder.Entity<Invoice>(entity =>
        {
            entity.ToTable("Invoice");

            entity.HasIndex(e => e.CompanyId, "IX_Invoice_Company").HasFilter("([Company_id] IS NOT NULL)");

            entity.HasIndex(e => e.CreatedBy, "IX_Invoice_Created_by");

            entity.HasIndex(e => new { e.PatientNationalId, e.IssueDate }, "IX_Invoice_Patient").IsDescending(false, true);

            entity.Property(e => e.InvoiceId)
                .HasMaxLength(30)
                .IsUnicode(false)
                .HasColumnName("Invoice_id");
            entity.Property(e => e.CompanyId)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Company_id");
            entity.Property(e => e.CreatedBy)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Created_by");
            entity.Property(e => e.InvoiceStatus)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Invoice_status");
            entity.Property(e => e.IssueDate)
                .HasColumnType("datetime")
                .HasColumnName("Issue_date");
            entity.Property(e => e.PatientNationalId)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Patient_National_ID");
            entity.Property(e => e.PaymentDate)
                .HasColumnType("datetime")
                .HasColumnName("Payment_date");
            entity.Property(e => e.PaymentMethod)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Payment_method");

            entity.HasOne(d => d.Company).WithMany(p => p.Invoices)
                .HasForeignKey(d => d.CompanyId)
                .HasConstraintName("FK_Invoice_Insurance_company");

            entity.HasOne(d => d.CreatedByNavigation).WithMany(p => p.Invoices)
                .HasForeignKey(d => d.CreatedBy)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Invoice_Staff");

            entity.HasOne(d => d.PatientNational).WithMany(p => p.Invoices)
                .HasForeignKey(d => d.PatientNationalId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Invoice_Patient");
        });

        modelBuilder.Entity<InvoiceLineItem>(entity =>
        {
            entity.HasKey(e => new { e.InvoiceId, e.LineNo });

            entity.ToTable("Invoice_Line_Item");

            entity.Property(e => e.InvoiceId)
                .HasMaxLength(30)
                .IsUnicode(false)
                .HasColumnName("Invoice_id");
            entity.Property(e => e.LineNo).HasColumnName("Line_no");
            entity.Property(e => e.Description)
                .HasMaxLength(200)
                .IsUnicode(false);
            entity.Property(e => e.UnitPrice)
                .HasColumnType("decimal(10, 2)")
                .HasColumnName("Unit_price");

            entity.HasOne(d => d.Invoice).WithMany(p => p.InvoiceLineItems)
                .HasForeignKey(d => d.InvoiceId)
                .HasConstraintName("FK_Invoice_Line_Item_Invoice");
        });

        modelBuilder.Entity<MedicalRecord>(entity =>
        {
            entity.HasKey(e => e.RecordId);

            entity.ToTable("Medical_record");

            entity.HasIndex(e => e.DoctorNationalId, "IX_Medical_record_Doctor");

            entity.HasIndex(e => new { e.PatientNationalId, e.RecordDate }, "IX_Medical_record_Patient").IsDescending(false, true);

            entity.Property(e => e.RecordId)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Record_id");
            entity.Property(e => e.Diagnosis)
                .HasMaxLength(500)
                .IsUnicode(false);
            entity.Property(e => e.DoctorNationalId)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Doctor_National_ID");
            entity.Property(e => e.LastUpdated)
                .HasColumnType("datetime")
                .HasColumnName("Last_updated");
            entity.Property(e => e.Notes)
                .HasMaxLength(500)
                .IsUnicode(false);
            entity.Property(e => e.PatientNationalId)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Patient_National_ID");
            entity.Property(e => e.RecordDate)
                .HasColumnType("datetime")
                .HasColumnName("Record_date");

            entity.HasOne(d => d.DoctorNational).WithMany(p => p.MedicalRecords)
                .HasForeignKey(d => d.DoctorNationalId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Medical_record_Doctor");

            entity.HasOne(d => d.PatientNational).WithMany(p => p.MedicalRecords)
                .HasForeignKey(d => d.PatientNationalId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Medical_record_Patient");
        });

        modelBuilder.Entity<MedicalRecordSymptom>(entity =>
        {
            entity.HasKey(e => new { e.RecordId, e.Symptom });

            entity.ToTable("Medical_Record_Symptom");

            entity.Property(e => e.RecordId)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Record_id");
            entity.Property(e => e.Symptom)
                .HasMaxLength(100)
                .IsUnicode(false);

            entity.HasOne(d => d.Record).WithMany(p => p.MedicalRecordSymptoms)
                .HasForeignKey(d => d.RecordId)
                .HasConstraintName("FK_Medical_Record_Symptom_Medical_record");
        });

        modelBuilder.Entity<OperatingRoom>(entity =>
        {
            entity.HasKey(e => e.OrId);

            entity.ToTable("Operating_room");

            entity.HasIndex(e => e.DeptId, "IX_Operating_room_Dept");

            entity.HasIndex(e => e.OrName, "OR_Name_Operating_room").IsUnique();

            entity.Property(e => e.OrId)
                .ValueGeneratedNever()
                .HasColumnName("OR_ID");
            entity.Property(e => e.DeptId).HasColumnName("Dept_ID");
            entity.Property(e => e.OrName)
                .HasMaxLength(30)
                .IsUnicode(false)
                .HasColumnName("OR_Name");
            entity.Property(e => e.OrStatus)
                .HasMaxLength(30)
                .IsUnicode(false)
                .HasColumnName("OR_Status");

            entity.HasOne(d => d.Dept).WithMany(p => p.OperatingRooms)
                .HasForeignKey(d => d.DeptId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Operating_room_Department");
        });

        modelBuilder.Entity<Patient>(entity =>
        {
            entity.HasKey(e => e.NationalId);

            entity.ToTable("Patient");

            entity.HasIndex(e => e.CompanyId, "IX_Patient_Company").HasFilter("([Company_id] IS NOT NULL)");

            entity.HasIndex(e => e.RegisteredBy, "IX_Patient_Registered_by").HasFilter("([Registered_by] IS NOT NULL)");

            entity.Property(e => e.NationalId)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("National_ID");
            entity.Property(e => e.BloodType)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Blood_type");
            entity.Property(e => e.CompanyId)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Company_id");
            entity.Property(e => e.EmergencyContactName)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Emergency_contact_name");
            entity.Property(e => e.EmergencyContactPhone)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Emergency_Contact_phone");
            entity.Property(e => e.EmergencyRelationship)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Emergency_Relationship");
            entity.Property(e => e.ExpiryDate).HasColumnName("Expiry_date");
            entity.Property(e => e.PolicyNo)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Policy_no");
            entity.Property(e => e.RegisteredBy)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Registered_by");
            entity.Property(e => e.RegistrationDate).HasColumnName("Registration_date");

            entity.HasOne(d => d.Company).WithMany(p => p.Patients)
                .HasForeignKey(d => d.CompanyId)
                .HasConstraintName("FK_Patient_Insurance_company");

            entity.HasOne(d => d.National).WithOne(p => p.Patient)
                .HasForeignKey<Patient>(d => d.NationalId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Patient_Person");

            entity.HasOne(d => d.RegisteredByNavigation).WithMany(p => p.Patients)
                .HasForeignKey(d => d.RegisteredBy)
                .HasConstraintName("FK_Patient_Staff");
        });

        modelBuilder.Entity<PatientAllergy>(entity =>
        {
            entity.HasKey(e => new { e.NationalId, e.Allergy });

            entity.ToTable("Patient_Allergy");

            entity.Property(e => e.NationalId)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("National_ID");
            entity.Property(e => e.Allergy)
                .HasMaxLength(100)
                .IsUnicode(false);

            entity.HasOne(d => d.National).WithMany(p => p.PatientAllergies)
                .HasForeignKey(d => d.NationalId)
                .HasConstraintName("FK_Patient_Allergy_Patient");
        });

        modelBuilder.Entity<Person>(entity =>
        {
            entity.HasKey(e => e.NationalId);

            entity.ToTable("Person");

            entity.HasIndex(e => e.Email, "UX_Person_Email")
                .IsUnique()
                .HasFilter("([Email] IS NOT NULL)");

            entity.HasIndex(e => e.Username, "UX_Person_Username")
                .IsUnique()
                .HasFilter("([Username] IS NOT NULL)");

            entity.Property(e => e.NationalId)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("National_ID");
            entity.Property(e => e.BirthDate).HasColumnName("Birth_date");
            entity.Property(e => e.City)
                .HasMaxLength(80)
                .IsUnicode(false);
            entity.Property(e => e.Email)
                .HasMaxLength(100)
                .IsUnicode(false);
            entity.Property(e => e.FirstName)
                .HasMaxLength(40)
                .IsUnicode(false)
                .HasColumnName("First_Name");
            entity.Property(e => e.Gender)
                .HasMaxLength(10)
                .IsUnicode(false);
            entity.Property(e => e.Governorate)
                .HasMaxLength(40)
                .IsUnicode(false);
            entity.Property(e => e.LastName)
                .HasMaxLength(40)
                .IsUnicode(false)
                .HasColumnName("Last_Name");
            entity.Property(e => e.MiddleName)
                .HasMaxLength(40)
                .IsUnicode(false)
                .HasColumnName("Middle_Name");
            entity.Property(e => e.ProfilePic)
                .HasMaxLength(40)
                .IsUnicode(false)
                .HasColumnName("Profile_pic");
            entity.Property(e => e.Street)
                .HasMaxLength(150)
                .IsUnicode(false);
            entity.Property(e => e.Username)
                .HasMaxLength(30)
                .IsUnicode(false);
        });

        modelBuilder.Entity<PersonAuth>(entity =>
        {
            entity.HasKey(e => e.NationalId);

            entity.ToTable("Person_Auth");

            entity.Property(e => e.NationalId)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("National_ID");
            entity.Property(e => e.CodeExpiresAt)
                .HasPrecision(0)
                .HasColumnName("Code_expires_at");
            entity.Property(e => e.CodeHash)
                .HasMaxLength(100)
                .IsUnicode(false)
                .HasColumnName("Code_hash");
            entity.Property(e => e.CodePurpose)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Code_purpose");
            entity.Property(e => e.EmailConfirmed).HasColumnName("Email_confirmed");
            entity.Property(e => e.PasswordHash)
                .HasMaxLength(255)
                .IsUnicode(false)
                .HasColumnName("Password_hash");

            entity.HasOne(d => d.National).WithOne(p => p.PersonAuth)
                .HasForeignKey<PersonAuth>(d => d.NationalId)
                .HasConstraintName("FK_Person_Auth_Person");
        });

        modelBuilder.Entity<PersonPhone>(entity =>
        {
            entity.HasKey(e => new { e.NationalId, e.PhoneNo });

            entity.ToTable("Person_Phone");

            entity.Property(e => e.NationalId)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("National_ID");
            entity.Property(e => e.PhoneNo)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Phone_no");

            entity.HasOne(d => d.National).WithMany(p => p.PersonPhones)
                .HasForeignKey(d => d.NationalId)
                .HasConstraintName("FK_Person_Phone_Person");
        });

        modelBuilder.Entity<Prescription>(entity =>
        {
            entity.HasKey(e => new { e.PrescriptionNo, e.RecordId });

            entity.ToTable("Prescription");

            entity.HasIndex(e => e.DispensedBy, "IX_Prescription_Dispensed_by").HasFilter("([Dispensed_by] IS NOT NULL)");

            entity.HasIndex(e => e.RecordId, "IX_Prescription_Record");

            entity.Property(e => e.PrescriptionNo)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Prescription_no");
            entity.Property(e => e.RecordId)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Record_id");
            entity.Property(e => e.DispensedBy)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Dispensed_by");
            entity.Property(e => e.DispensedDate).HasColumnName("Dispensed_date");
            entity.Property(e => e.Dosage).HasColumnType("decimal(10, 3)");
            entity.Property(e => e.Duration)
                .HasMaxLength(50)
                .IsUnicode(false);
            entity.Property(e => e.Frequency)
                .HasMaxLength(50)
                .IsUnicode(false);
            entity.Property(e => e.MedicationName)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Medication_name");
            entity.Property(e => e.RxStatus)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Rx_status");

            entity.HasOne(d => d.DispensedByNavigation).WithMany(p => p.Prescriptions)
                .HasForeignKey(d => d.DispensedBy)
                .HasConstraintName("FK_Prescription_Staff");

            entity.HasOne(d => d.Record).WithMany(p => p.Prescriptions)
                .HasForeignKey(d => d.RecordId)
                .HasConstraintName("FK_Prescription_Medical_record");
        });

        modelBuilder.Entity<Shift>(entity =>
        {
            entity.ToTable("Shift");

            entity.HasIndex(e => new { e.EmployeeNationalId, e.StartDatetime }, "IX_Shift_Employee_Start");

            entity.Property(e => e.ShiftId)
                .ValueGeneratedNever()
                .HasColumnName("Shift_ID");
            entity.Property(e => e.EmployeeNationalId)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Employee_National_ID");
            entity.Property(e => e.EndDatetime)
                .HasPrecision(0)
                .HasColumnName("End_datetime");
            entity.Property(e => e.ShiftType)
                .HasMaxLength(30)
                .IsUnicode(false)
                .HasColumnName("Shift_type");
            entity.Property(e => e.StartDatetime)
                .HasPrecision(0)
                .HasColumnName("Start_datetime");

            entity.HasOne(d => d.EmployeeNational).WithMany(p => p.Shifts)
                .HasForeignKey(d => d.EmployeeNationalId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Shift_Employee");
        });

        modelBuilder.Entity<Staff>(entity =>
        {
            entity.HasKey(e => e.NationalId);

            entity.Property(e => e.NationalId)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("National_ID");
            entity.Property(e => e.JobRole)
                .HasMaxLength(40)
                .IsUnicode(false)
                .HasColumnName("Job_role");

            entity.HasOne(d => d.National).WithOne(p => p.Staff)
                .HasForeignKey<Staff>(d => d.NationalId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Staff_Employee");
        });

        modelBuilder.Entity<Surgery>(entity =>
        {
            entity.ToTable("Surgery", tb => tb.HasTrigger("TR_Surgery_Prevent_OR_Overlap"));

            entity.HasIndex(e => new { e.DoctorNationalId, e.StartDatetime }, "IX_Surgery_Doctor_Start");

            entity.HasIndex(e => new { e.OrId, e.StartDatetime }, "IX_Surgery_OR_Start");

            entity.HasIndex(e => new { e.PatientNationalId, e.StartDatetime }, "IX_Surgery_Patient_Start").IsDescending(false, true);

            entity.Property(e => e.SurgeryId)
                .ValueGeneratedNever()
                .HasColumnName("Surgery_ID");
            entity.Property(e => e.DoctorNationalId)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Doctor_National_ID");
            entity.Property(e => e.EndDatetime)
                .HasPrecision(0)
                .HasColumnName("End_datetime");
            entity.Property(e => e.OrId).HasColumnName("OR_ID");
            entity.Property(e => e.PatientNationalId)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Patient_National_ID");
            entity.Property(e => e.ProcedureName)
                .HasMaxLength(40)
                .IsUnicode(false)
                .HasColumnName("Procedure_name");
            entity.Property(e => e.StartDatetime)
                .HasPrecision(0)
                .HasColumnName("Start_datetime");
            entity.Property(e => e.SurgeryStatus)
                .HasMaxLength(30)
                .IsUnicode(false)
                .HasColumnName("Surgery_status");

            entity.HasOne(d => d.DoctorNational).WithMany(p => p.Surgeries)
                .HasForeignKey(d => d.DoctorNationalId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Surgery_Doctor");

            entity.HasOne(d => d.Or).WithMany(p => p.Surgeries)
                .HasForeignKey(d => d.OrId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Surgery_Operating_room");

            entity.HasOne(d => d.PatientNational).WithMany(p => p.Surgeries)
                .HasForeignKey(d => d.PatientNationalId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Surgery_Patient");
        });

        modelBuilder.Entity<TelemetryReading>(entity =>
        {
            entity.HasKey(e => new { e.ReadingTime, e.DeviceId });

            entity.ToTable("Telemetry_reading");

            entity.HasIndex(e => new { e.DeviceId, e.ReadingTime }, "IX_Telemetry_Device_Time").IsDescending(false, true);

            entity.Property(e => e.ReadingTime)
                .HasColumnType("datetime")
                .HasColumnName("Reading_time");
            entity.Property(e => e.DeviceId).HasColumnName("Device_id");
            entity.Property(e => e.EcgRhythm)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("ECG_rhythm");
            entity.Property(e => e.HeartRateBpm).HasColumnName("Heart_rate_bpm");
            entity.Property(e => e.SpO2Percentage).HasColumnName("SpO2_percentage");

            entity.HasOne(d => d.Device).WithMany(p => p.TelemetryReadings)
                .HasForeignKey(d => d.DeviceId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Telemetry_reading_Wearable_Device");
        });

        modelBuilder.Entity<TestOrder>(entity =>
        {
            entity.HasKey(e => new { e.OrderNo, e.RecordId });

            entity.ToTable("Test_order");

            entity.HasIndex(e => e.PerformedBy, "IX_Test_order_Performed_by").HasFilter("([Performed_by] IS NOT NULL)");

            entity.HasIndex(e => e.RecordId, "IX_Test_order_Record");

            entity.HasIndex(e => e.TestId, "IX_Test_order_Test");

            entity.Property(e => e.OrderNo)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Order_no");
            entity.Property(e => e.RecordId)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Record_id");
            entity.Property(e => e.OrderDate)
                .HasColumnType("datetime")
                .HasColumnName("Order_date");
            entity.Property(e => e.OrderStatus)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Order_status");
            entity.Property(e => e.PerformedBy)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Performed_by");
            entity.Property(e => e.ResultNotes)
                .HasMaxLength(120)
                .IsUnicode(false)
                .HasColumnName("Result_notes");
            entity.Property(e => e.ResultUploadDate)
                .HasColumnType("datetime")
                .HasColumnName("Result_upload_date");
            entity.Property(e => e.ResultValue)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Result_value");
            entity.Property(e => e.TestId)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Test_id");

            entity.HasOne(d => d.PerformedByNavigation).WithMany(p => p.TestOrders)
                .HasForeignKey(d => d.PerformedBy)
                .HasConstraintName("FK_Test_order_Staff");

            entity.HasOne(d => d.Record).WithMany(p => p.TestOrders)
                .HasForeignKey(d => d.RecordId)
                .HasConstraintName("FK_Test_order_Medical_record");

            entity.HasOne(d => d.Test).WithMany(p => p.TestOrders)
                .HasForeignKey(d => d.TestId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Test_order_Diagnostic_test");
        });

        modelBuilder.Entity<VitalSign>(entity =>
        {
            entity.HasKey(e => new { e.RecordedAt, e.NationalId });

            entity.ToTable("Vital_signs");

            entity.HasIndex(e => new { e.NationalId, e.RecordedAt }, "IX_Vital_signs_Patient_Time").IsDescending(false, true);

            entity.HasIndex(e => e.RecordedBy, "IX_Vital_signs_Recorded_by").HasFilter("([Recorded_by] IS NOT NULL)");

            entity.HasIndex(e => new { e.TeleReadingTime, e.TeleDeviceId }, "Tele_Device_id_Vital_signs")
                .IsUnique()
                .HasFilter("([Tele_Reading_time] IS NOT NULL AND [Tele_Device_id] IS NOT NULL)");

            entity.Property(e => e.RecordedAt)
                .HasColumnType("datetime")
                .HasColumnName("Recorded_at");
            entity.Property(e => e.NationalId)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("National_ID");
            entity.Property(e => e.BloodPressure)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Blood_pressure");
            entity.Property(e => e.HeartRate).HasColumnName("Heart_rate");
            entity.Property(e => e.OxygenSaturation).HasColumnName("Oxygen_saturation");
            entity.Property(e => e.RecordedBy)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Recorded_by");
            entity.Property(e => e.TeleDeviceId).HasColumnName("Tele_Device_id");
            entity.Property(e => e.TeleReadingTime)
                .HasColumnType("datetime")
                .HasColumnName("Tele_Reading_time");

            entity.HasOne(d => d.National).WithMany(p => p.VitalSigns)
                .HasForeignKey(d => d.NationalId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Vital_signs_Patient");

            entity.HasOne(d => d.RecordedByNavigation).WithMany(p => p.VitalSigns)
                .HasForeignKey(d => d.RecordedBy)
                .HasConstraintName("FK_Vital_signs_Staff");

            entity.HasOne(d => d.TelemetryReading).WithOne(p => p.VitalSign)
                .HasForeignKey<VitalSign>(d => new { d.TeleReadingTime, d.TeleDeviceId })
                .HasConstraintName("FK_Vital_signs_Telemetry_reading");
        });

        modelBuilder.Entity<WearableDevice>(entity =>
        {
            entity.HasKey(e => e.DeviceId);

            entity.ToTable("Wearable_Device");

            entity.HasIndex(e => e.ConfiguredBy, "IX_Wearable_Device_ConfigBy");

            entity.HasIndex(e => e.SerialCode, "Serial_code_Wearable_Device").IsUnique();

            entity.Property(e => e.DeviceId)
                .ValueGeneratedNever()
                .HasColumnName("Device_ID");
            entity.Property(e => e.BatteryLevel).HasColumnName("Battery_level");
            entity.Property(e => e.ConfiguredBy)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Configured_by");
            entity.Property(e => e.DeviceModel)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("Device_model");
            entity.Property(e => e.DeviceStatus)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasColumnName("Device_status");
            entity.Property(e => e.FirmwareVer)
                .HasMaxLength(30)
                .IsUnicode(false)
                .HasColumnName("Firmware_ver");
            entity.Property(e => e.SerialCode)
                .HasMaxLength(30)
                .IsUnicode(false)
                .HasColumnName("Serial_code");

            entity.HasOne(d => d.ConfiguredByNavigation).WithMany(p => p.WearableDevices)
                .HasForeignKey(d => d.ConfiguredBy)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Wearable_Device_Staff");
        });

        OnModelCreatingPartial(modelBuilder);
    }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder);
}

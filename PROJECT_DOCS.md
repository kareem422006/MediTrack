# MediTrack: Project Documentation

> **Goal:** a future agent should understand **what the project does and how** WITHOUT reading the code.
> **Sections 4 and 5 are pre-filled from `db.sql`** (the live DB script, dated 2026-12-16). Treat them as verified facts. Correct them only if `db.sql` itself proves them wrong, and log the correction.
> **Every line you add needs a source tag:** `[db: Table]`, `[db: sp_Name]`, or `[src: path#Method]`. If unknown, write `UNKNOWN (verify)`. Never guess.
> **Never write secrets.** Config key names only.

---

## 1. Overview

**MediTrack**: ASP.NET Core Web API for a Hospital Management System.

- **Framework / version:** .NET 11 (`net11.0`), ASP.NET Core Web API `[src: MediTrack/MediTrack.csproj]`
- **Database:** SQL Server, database name `db86605`, compatibility level 170, schema `dbo`, 29 tables, 5 stored procedures. No identity columns. `[db: header]`
- **ORM:** Entity Framework Core 11.0.1 (`Microsoft.EntityFrameworkCore.SqlServer`) via `AppDbContext` `[src: MediTrack/MediTrack.csproj, MediTrack/Data/AppDbContext.cs]`
- **Auth:** JWT Bearer (`Microsoft.AspNetCore.Authentication.JwtBearer` 11.0.1) via `JwtTokenService` + PBKDF2 password hashing via `PasswordService` `[src: MediTrack/Program.cs, MediTrack/Features/Auth/AuthSecurityServices.cs]`
- **Email provider:** Brevo (`BrevoEmailSender`) `[src: MediTrack/Features/Auth/BrevoEmailSender.cs]`
- **Solution:** `MediTrack.slnx`

**Roles:** Patient, Staff, Doctor, Admin (Staff + Doctor + Admin = "Employee").

STATUS: DOCUMENTED

---

## 2. Core business rules

| # | Rule | Source |
|---|---|---|
| 1 | Patients self-register and confirm their email. | owner requirement; `[src: Features/Auth/AuthService.cs#CreateAccountAsync, ConfirmEmailAsync]` |
| 2 | Employees are created by an Admin; email left unconfirmed (`Email_confirmed = 0`). | owner requirement; `[db: Person_Auth]`, `[src: Features/Auth/AuthService.cs#CreateEmployeeByAdminAsync]` |
| 3 | On first login an employee must confirm their email before access. | owner requirement; `[src: Features/Auth/AuthService.cs#LoginAsync]` |
| 4 | An employee can also be a patient (same `Person`, extra `Patient` row). | `[db: Patient FK→Person, Employee FK→Person]` |
| 5 | "Deactivated account" = `Password_hash IS NULL AND Email_confirmed = 0`. Doctors/employees in this state cannot be booked or assigned shifts. | `[db: sp_BookAppointment, sp_AssignEmployeeShift]` |
| 6 | A patient cannot book an appointment with themselves (national IDs equal). | `[db: sp_BookAppointment]` |
| 7 | A doctor cannot have two non-cancelled appointments at the same date+time; a patient cannot either. | `[db: sp_BookAppointment, UX_Appointment_Doctor_ActiveSlot]` |
| 8 | No booking while the doctor or patient has a non-cancelled, non-completed surgery covering that moment. | `[db: sp_BookAppointment]` |
| 9 | An employee cannot have overlapping shifts. | `[db: sp_AssignEmployeeShift]` |
| 10 | Only one active (not returned) assignment per wearable device. | `[db: UX_Device_Assignment_Active_Device]` |
| 11 | One active admission per room/bed (`Discharge_date IS NULL`). | `[db: UX_Admission_Active_RoomBed]` |
| 12 | One ambulance dispatch per clinical alert. | `[db: Ambulance_Dispatch.Alert_id UNIQUE]` |
| 13 | One vital-signs row per telemetry reading at most. | `[db: Tele_Device_id_Vital_signs]` |
| 14 | Patient insurance: either all insurance fields empty, or `Company_id` and `Policy_no` both set (`Expiry_date` optional). | `[db: CK_Patient_Insurance_Consistency]` |
| 15 | `Patient.Registered_by` can only reference a `Staff` member. NULL when the patient self-registered. | `[db: FK_Patient_Staff]` |
| 16 | Agents: add every other rule you find, with its source. | |

STATUS: DOCUMENTED

---

## 3. Startup and configuration

### 3.1 `Program.cs`
- **Registered services:** `AppDbContext` (Scoped), `JwtSettings` / `BrevoSettings` / `ProfilePictureSettings` (Options), `AuthService`, `AccountGuardService`, `ProfileService`, `ProfilePictureService`, `PublicCatalogService`, `AdminEmployeeService`, `DepartmentService`, `OperatingRoomService`, `DiagnosticTestService`, `InsuranceCompanyService`, `OperationalReportService`, `ManagerialStatisticsService`, `DetailedStatisticsService`, `DepartmentHeadShiftService`, `StaffAppointmentService`, `PasswordService`, `OtpService`, `JwtTokenService`, `DoctorService`, `StaffService`, `PatientService`, `DoctorClinicalService`, `StaffPatientService`, `WearableTelemetryService`, `EmergencyDispatchService`, `BillingService`, `PatientPortalService` (all Scoped), and `BrevoEmailSender` (Typed `HttpClient`). `[src: MediTrack/Program.cs#L28-L62]`
- **Static & storage folders:** `MediTrack/Storage/ProfilePictures/` (uploaded user JPEGs, ignored by git). Default avatars are handled on the frontend. `[src: MediTrack/Settings/ProfilePictureSettings.cs]`
- **Middleware order:** ExceptionHandler (non-dev) → StatusCodePages → Swagger/SwaggerUI + dev-only `/api/v1/auth/dev-sign-in-admin` (dev) → HttpsRedirection → Cors (`"Frontend"`) → Authentication → Authorization → MapControllers → MapFallback (404 JSON). `[src: MediTrack/Program.cs#L93-L138]`
- **Auth / authorization:** JWT Bearer (`MapInboundClaims = false`, `RoleClaimType = "role"`, `NameClaimType = "sub"`, `ClockSkew = Zero`). `[src: MediTrack/Program.cs#L50-L66]`

### 3.2 Configuration keys (names only)
| Section | Keys | Bound to (Settings class) | Purpose |
|---|---|---|---|
| `ConnectionStrings` | `Default` | `AppDbContext` | SQL Server connection string `[src: MediTrack/Program.cs#L16]` |
| `Jwt` | `Key`, `Issuer`, `Audience`, `AccessMinutes`, `RefreshDays` | `JwtSettings` | JWT signing and lifetimes `[src: MediTrack/Settings/JwtSettings.cs]` |
| `Brevo` | `ApiKey`, `TemplateId`, `SupportEmail`, `LogoUrl` | `BrevoSettings` | Brevo transactional OTP email `[src: MediTrack/Settings/BrevoSettings.cs]` |
| `Cors` | `AllowedOrigins` | CORS policy `"Frontend"` | Allowed frontend origins `[src: MediTrack/Program.cs#L68-L73]` |
| `Cookie` | `SameSite` | `AuthController` | Refresh cookie SameSite mode `[src: MediTrack/Features/Auth/AuthController.cs#L139]` |
| `ProfilePictures` | `StoragePath`, `MaxUploadBytes`, `OutputSizePx`, `MinInputSizePx`, `MaxInputSizePx`, `JpegQuality`, `MaxStoredBytes` | `ProfilePictureSettings` | Profile picture storage path, size/dimension limits (`1048576` B, `256` px, `64..6000` px), JPEG quality (`80`), max stored (`102400` B) `[src: MediTrack/Settings/ProfilePictureSettings.cs, MediTrack/appsettings.json]` |

### 3.3 Launch settings
- `http`: `http://localhost:5074`, `launchUrl`: `swagger`, `ASPNETCORE_ENVIRONMENT`: `Development` `[src: MediTrack/Properties/launchSettings.json]`
- `https`: `https://localhost:7190;http://localhost:5074`, `ASPNETCORE_ENVIRONMENT`: `Development` `[src: MediTrack/Properties/launchSettings.json]`

STATUS: DOCUMENTED

---

## 4. Data model (pre-filled from `db.sql`)

**General conventions** `[db: all tables]`
- Primary keys are never auto-generated. IDs are assigned by the app or by procedures. EF must use `ValueGeneratedNever()`.
- Person-linked keys are `National_ID varchar(20)`. Child tables repeat it under different names (`Patient_National_ID`, `Doctor_National_ID`, `Employee_National_ID`, `Head_National_ID`, `Created_By`, `Registered_by`, `Dispensed_by`, `Performed_by`, `Recorded_by`, `Reviewed_by`, `Configured_by`, `Dispatched_by`).
- The FKs for "who did it" are strict: **Staff-only** `Registered_by, Created_by (Invoice), Dispensed_by, Performed_by, Recorded_by, Configured_by, Dispatched_by`; **Doctor-only** `Admitting_Doctor, Reviewed_by, Head_National_ID, Doctor_National_ID`; **Admin-only** `Admin.Created_By`.
- Cascade deletes exist only where listed below as CASCADE. Every other FK is NO ACTION.

### 4.1 Relationship overview

```mermaid
erDiagram
    Person ||--o| Person_Auth : "1:1 CASCADE"
    Person ||--o{ Person_Phone : "CASCADE"
    Person ||--o| Employee : is
    Person ||--o| Patient : is
    Employee ||--o| Staff : is
    Employee ||--o| Doctor : is
    Employee ||--o| Admin : is
    Admin ||--o{ Admin : "Created_By"
    Department ||--o{ Employee : "Dept_ID (nullable)"
    Doctor ||--o| Department : "Head (unique)"
    Department ||--o{ Operating_room : has
    Employee ||--o{ Shift : works
    Insurance_company ||--o{ Patient : covers
    Insurance_company ||--o{ Invoice : bills
    Staff ||--o{ Patient : "Registered_by"
    Patient ||--o{ Patient_Allergy : "CASCADE"
    Patient ||--o{ Appointment : books
    Doctor ||--o{ Appointment : attends
    Patient ||--o{ Medical_record : has
    Doctor ||--o{ Medical_record : writes
    Medical_record ||--o{ Medical_Record_Symptom : "CASCADE"
    Medical_record ||--o{ Prescription : "CASCADE"
    Medical_record ||--o{ Test_order : "CASCADE"
    Diagnostic_test ||--o{ Test_order : defines
    Patient ||--o{ Surgery : undergoes
    Doctor ||--o{ Surgery : performs
    Operating_room ||--o{ Surgery : hosts
    Patient ||--o{ Admission : admitted
    Doctor ||--o{ Admission : admits
    Ambulance_Dispatch ||--o| Admission : "Dispatch_ID (unique, nullable)"
    Patient ||--o{ Invoice : billed
    Invoice ||--o{ Invoice_Line_Item : "CASCADE"
    Patient ||--o{ Device_Assignment : wears
    Wearable_Device ||--o{ Device_Assignment : assigned
    Wearable_Device ||--o{ Telemetry_reading : emits
    Telemetry_reading ||--o{ Clinical_alert : triggers
    Telemetry_reading ||--o| Vital_signs : "optional link (unique)"
    Clinical_alert ||--o| Ambulance_Dispatch : "1 dispatch max"
    Patient ||--o{ Vital_signs : has
```

### 4.2 Identity tables

**Person** `[db: Person]` PK `National_ID`
| Column | Type | Null | Notes |
|---|---|---|---|
| National_ID | varchar(20) | NO | PK |
| Username | varchar(30) | YES | unique when not null; not blank |
| Email | varchar(100) | YES | unique when not null; not blank |
| Street / City / Governorate | varchar(150/80/40) | NO | address |
| Gender | varchar(10) | NO | free-text string ≤ 10 chars (no enum/check in C# or DB) `[src: Features/Auth/AuthDtos.cs#PersonRequestBase]` |
| Birth_date | date | NO | between 1900-01-01 and today |
| First_Name / Last_Name | varchar(40) | NO | |
| Middle_Name | varchar(40) | YES | |
| Profile_pic | varchar(40) | YES | Stores file name only (`^[0-9a-f]{32}\.jpg$`); NULL means no custom picture (frontend renders default) `[db: Person, src: Features/ProfilePictures/ProfilePictureService.cs]` |

**Person_Auth** `[db: Person_Auth]` PK/FK `National_ID` → Person (CASCADE update+delete)
| Column | Type | Null | Notes |
|---|---|---|---|
| Password_hash | varchar(255) | YES | NULL + unconfirmed = deactivated |
| Email_confirmed | bit | NO | default 0 |
| Code_hash | varchar(100) | YES | hashed OTP |
| Code_purpose | varchar(20) | YES | only `'PasswordReset'` or `'EmailConfirm'` |
| Code_expires_at | datetime2(0) | YES | |
Check: the three code columns are all NULL or all NOT NULL.

**Person_Phone** `[db: Person_Phone]` PK (`National_ID`, `Phone_no varchar(20)`), FK → Person CASCADE.

**Employee** `[db: Employee]` PK/FK `National_ID` → Person. `Hire_date date NN`, `Salary int NN (≥0)`, `Dept_ID int NULL` → Department.

**Staff** `[db: Staff]` PK/FK → Employee. `Job_role varchar(40) NN`.

**Doctor** `[db: Doctor]` PK/FK → Employee. `Specialization varchar(50) NN`, `License_no bigint NN UNIQUE`, `Consultation_fee int NN (≥0)`.

**Admin** `[db: Admin]` PK/FK → Employee. `Created_By varchar(20) NULL` → Admin (self-reference). Check: not created by self. **Limitation:** `Admin.Created_By` is the only creator column in the database; `Employee`, `Doctor`, and `Staff` have no creator column, so creator reporting is limited to admins only. `[db: Admin, Employee]`

**Patient** `[db: Patient]` PK/FK `National_ID` → Person
| Column | Type | Null | Notes |
|---|---|---|---|
| Blood_type | varchar(20) | YES | |
| Emergency_contact_name | varchar(50) | YES | |
| Emergency_Contact_phone | varchar(20) | YES | note capital C in `Contact` |
| Emergency_Relationship | varchar(20) | YES | |
| Registered_by | varchar(20) | YES | FK → **Staff** |
| Registration_date | date | YES | |
| Company_id | varchar(50) | YES | FK → Insurance_company |
| Policy_no | varchar(50) | YES | |
| Expiry_date | date | YES | |

**Patient_Allergy** `[db: Patient_Allergy]` PK (`National_ID`, `Allergy varchar(100)`), FK → Patient CASCADE.

### 4.3 Organization tables

**Department** `[db: Department]` PK `Dept_ID int`. `Dept_name varchar(40) NN UNIQUE`, `Building int NN`, `Floor int NN`, `Phone_no varchar(15) NN`, `Head_National_ID varchar(20) NN UNIQUE FK→Doctor`, `Head_Start_date date NULL`.
Circularity: head must be a Doctor; `Employee.Dept_ID` is nullable, so create the doctor first, then the department.

**Operating_room** `[db: Operating_room]` PK `OR_ID int`. `OR_Name varchar(30) NN UNIQUE`, `OR_Status varchar(30) NN`, `Floor int NN`, `Dept_ID int NN FK→Department`.

**Insurance_company** `[db: Insurance_company]` PK `Company_id varchar(50)`. `Company_name varchar(100) UNIQUE`, `Email varchar(100) UNIQUE`, `Phone_no varchar(20) UNIQUE`, `Address varchar(500)`, `Discount_percentage decimal(5,2)` (0 to 100), `Coverage_limit decimal(12,2)` (≥0), `Policy_type varchar(20)`. All NOT NULL.

**Shift** `[db: Shift]` PK `Shift_ID bigint`. `Shift_type varchar(30) NN`, `Employee_National_ID FK→Employee NN`, `Start_datetime datetime2(0) NN`, `End_datetime datetime2(0) NN` (must be > start). Overlap is NOT a table constraint; `sp_AssignEmployeeShift` enforces it.

### 4.4 Clinical tables

**Appointment** `[db: Appointment]` PK `Appointment_ID bigint`. `Appointment_date date NN`, `Appointment_time time(0) NN`, `Appt_status varchar(30) NN`, `Reason varchar(250) NN`, `Patient_National_ID FK→Patient`, `Doctor_National_ID FK→Doctor`.
Unique filtered index: one active slot per doctor+date+time where status is not `'Cancelled'`/`'Canceled'`.

**Admission** `[db: Admission]` PK `Admission_id varchar(50)`. `Admission_status varchar(50) NN`, `Reason varchar(500) NN`, `Admission_date datetime NN`, `Discharge_date datetime NULL` (≥ admission date), `Room_bed_no int NULL` (>0), `Dispatch_ID bigint NULL` (FK→Ambulance_Dispatch, unique when not null), `Patient_National_ID FK→Patient`, `Admitting_Doctor FK→Doctor`.
Unique filtered index: one open admission per `Room_bed_no`.

**Medical_record** `[db: Medical_record]` PK `Record_id varchar(50)`. `Record_date datetime NN`, `Diagnosis varchar(500) NN`, `Notes varchar(500) NULL`, `Last_updated datetime NULL` (≥ record date), `Patient_National_ID FK→Patient`, `Doctor_National_ID FK→Doctor`.

**Medical_Record_Symptom** `[db: Medical_Record_Symptom]` PK (`Record_id`, `Symptom varchar(100)`), FK → Medical_record CASCADE.

**Prescription** `[db: Prescription]` PK (`Prescription_no varchar(50)`, `Record_id`), FK → Medical_record CASCADE. `Medication_name varchar(50)`, `Dosage decimal(10,3)` (>0), `Frequency varchar(50)`, `Duration varchar(50)`, `Quantity int` (>0), `Rx_status varchar(50)`, `Dispensed_by FK→Staff NULL`, `Dispensed_date date NULL`. Check: `Dispensed_by` and `Dispensed_date` are both set or both NULL.

**Diagnostic_test** `[db: Diagnostic_test]` PK `Test_id varchar(50)`. `Test_name varchar(50) UNIQUE`, `Category varchar(50)`, `Sample_type varchar(50)`, `Normal_range varchar(50)`, `Price decimal(10,2)` (≥0). All NOT NULL.

**Test_order** `[db: Test_order]` PK (`Order_no varchar(20)`, `Record_id`), FK Record → Medical_record CASCADE; `Test_id FK→Diagnostic_test`. `Order_status varchar(50) NN`, `Order_date datetime NN`, `Result_upload_date datetime NULL` (≥ order date), `Result_value varchar(50) NULL`, `Result_notes varchar(120) NULL`, `Performed_by FK→Staff NULL`.

**Surgery** `[db: Surgery]` PK `Surgery_ID bigint`. `Procedure_name varchar(40)`, `Surgery_status varchar(30)`, `Patient_National_ID FK→Patient`, `Doctor_National_ID FK→Doctor`, `OR_ID FK→Operating_room`, `Start_datetime / End_datetime datetime2(0)` (end > start). No DB constraint for overlaps.

**Vital_signs** `[db: Vital_signs]` PK (`Recorded_at datetime`, `National_ID` FK→Patient). `Heart_rate int NULL` (20 to 300), `Weight float NULL` (>0 to 500), `Temperature float NULL` (25 to 46), `Oxygen_saturation float NULL` (0 to 100), `Blood_pressure varchar(50) NULL` (free text), `Recorded_by FK→Staff NULL`, `Tele_Reading_time datetime NULL` + `Tele_Device_id bigint NULL` (both or neither; composite FK → Telemetry_reading; unique when set). At least one metric must be present.

### 4.5 Billing tables

**Invoice** `[db: Invoice]` PK `Invoice_id varchar(30)`. `Invoice_status varchar(50) NN`, `Issue_date datetime NN`, `Payment_method varchar(50) NULL`, `Payment_date datetime NULL` (≥ issue date; method and date both set or both NULL), `Patient_National_ID FK→Patient`, `Created_by FK→Staff NN`, `Company_id FK→Insurance_company NULL`.
**There are no total/discount columns.** Totals must be computed from line items. See Open question Q2.

**Invoice_Line_Item** `[db: Invoice_Line_Item]` PK (`Invoice_id`, `Line_no int`), FK → Invoice CASCADE. `Description varchar(200)`, `Quantity int` (>0), `Unit_price decimal(10,2)` (≥0).

### 4.6 Devices, telemetry and emergency

**Wearable_Device** `[db: Wearable_Device]` PK `Device_ID bigint`. `Serial_code varchar(30) UNIQUE`, `Device_model varchar(50)`, `Battery_level int` (0 to 100), `Firmware_ver varchar(30)`, `Device_status varchar(20)`, `Configured_by FK→Staff NN`.

**Device_Assignment** `[db: Device_Assignment]` PK (`National_ID` FK→Patient, `Device_ID` FK→Wearable_Device, `Issued_date date`). `Returned_date date NULL` (≥ issued). One open assignment per device.

**Telemetry_reading** `[db: Telemetry_reading]` PK (`Reading_time datetime`, `Device_id` FK→Wearable_Device). `Heart_rate_bpm int NULL` (20 to 300), `SpO2_percentage float NULL` (0 to 100), `ECG_rhythm varchar(50) NULL`. At least one metric required.

**Clinical_alert** `[db: Clinical_alert]` PK `Alert_id varchar(50)`. `Alert_status varchar(50)`, `Severity_level varchar(50)`, `Alert_type varchar(100)`, `Triggered_at datetime` (≥ reading time), `Patient_National_ID FK→Patient`, `Tele_Reading_time` + `Tele_Device_id` (NOT NULL, composite FK→Telemetry_reading), `Reviewed_by FK→Doctor NULL`, `Ack_time datetime NULL` (≥ triggered). Check: `Ack_time` and `Reviewed_by` are both set or both NULL.

**Ambulance_Dispatch** `[db: Ambulance_Dispatch]` PK `Dispatch_ID bigint`. `Vehicle_plate varchar(10)`, `Dispatch_time datetime`, `Dispatch_status varchar(30)`, `GPS_longitude float` (-180 to 180), `GPS_latitude float` (-90 to 90), `Alert_id varchar(50) NN UNIQUE FK→Clinical_alert`, `Dispatched_by FK→Staff NN`.

### 4.7 Status / value lists (verified from `db.sql` + C#)

| Field | Values | Source |
|---|---|---|
| Appointment.Appt_status | `Scheduled`, `Checked-In`, `Completed`, `Cancelled`, `Canceled`, `No-Show` | `[db: sp_BookAppointment]`, `[src: Common/Constants/MediTrackConstants.cs#AppointmentStatus]`, `[src: Features/Appointments/StaffAppointmentService.cs#CheckInAsync]` |
| Surgery.Surgery_status | `Scheduled`, `In Progress`, `Completed`, `Cancelled`, `Canceled` | `[db: sp_BookAppointment]`, `[src: Common/Constants/MediTrackConstants.cs#SurgeryStatus]` |
| Admission.Admission_status | `Admitted`, `Discharged`, `Completed`, `Cancelled` | `[db: sp_GenerateInsuredPatientInvoice]`, `[src: Common/Constants/MediTrackConstants.cs#AdmissionStatus]` |
| Test_order.Order_status | `Pending`, `Sample Collected`, `In Progress`, `Completed`, `Cancelled` | `[db: sp_GenerateInsuredPatientInvoice]`, `[src: Common/Constants/MediTrackConstants.cs#TestOrderStatus]` |
| Prescription.Rx_status | `Active`, `Ready`, `On Hold`, `Dispensed`, `Cancelled` | `[src: Common/Constants/MediTrackConstants.cs#PrescriptionStatus]` |
| Invoice.Invoice_status | `Unpaid`, `Pending`, `Overdue`, `Adjusted`, `Paid`, `Settled`, `Cancelled` | `[db: invoice procs]`, `[src: Features/Billing/BillingService.cs]` |
| Clinical_alert.Alert_status | `Open`, `Active`, `Acknowledged`, `UnderReview`, `Escalated`, `Resolved`, `Closed`, `Dismissed` | `[db: telemetry proc]`, `[src: Features/Doctors/DoctorClinicalService.cs]` |
| Clinical_alert.Severity_level | `Critical`, `High`, `Medium` | `[db: telemetry proc]`, `[src: Features/Wearables/TelemetryHelpers.cs]` |
| Ambulance_Dispatch.Dispatch_status | `Dispatched`, `EnRoute`, `OnScene`, `Transporting`, `Arrived`, `Completed`, `Cancelled` | `[db: telemetry proc]`, `[src: Features/Emergency/EmergencyDispatchService.cs]` |
| Operating_room.OR_Status | `Available`, `Occupied`, `Maintenance`, `Out of Service` | `[src: Common/Constants/MediTrackConstants.cs#OperatingRoomStatus]` |
| Wearable_Device.Device_status | `Available`, `Assigned`, `Maintenance`, `Retired` (free-text ≤ 20 chars; `Maintenance`/`Retired` block assignment) | `[src: Features/Wearables/WearableTelemetryService.cs#AssignDeviceAsync]` |
| Person_Auth.Code_purpose | `PasswordReset`, `EmailConfirm` | `[db: CK_Person_Auth_Code_purpose]`, `[src: Common/Constants/MediTrackConstants.cs#CodePurposes]` |
| Shift.Shift_type, Person.Gender, Insurance_company.Policy_type | Free-text strings (validated by `Required` + max length `30` / `10` / `20` only) | `[src: Features/Departments/ShiftDtos.cs]`, `[src: Features/Auth/AuthDtos.cs]`, `[src: Features/Insurance/InsuranceCompanyDtos.cs]` |

### 4.8 C# mapping notes
- `AppDbContext` uses `Scaffold-DbContext` Fluent API with no custom value converters or shadow properties. Numeric PKs (`DispatchId`, `AppointmentId`, `DeptId`, `OrId`, `ShiftId`, `SurgeryId`, `DeviceId`) are configured with `.ValueGeneratedNever()`. `[src: Data/AppDbContext.cs]`
- Triggers declared via `HasTrigger`: `Admission` (`TR_Admission_Match_Dispatch_Patient`), `Clinical_alert` (`TR_Clinical_alert_Verify_Device_Assignment`), `Department` (`TR_Department_Validate_Head_Dept`), `Employee` (`TR_Employee_Protect_Dept_Head`), `Surgery` (`TR_Surgery_Prevent_OR_Overlap`). `[src: Data/AppDbContext.cs]`
- `Person.ProfilePic` maps to `Profile_pic` (`varchar(40)`, `IsUnicode(false)`, nullable) on `Person`. `[src: Data/AppDbContext.cs#L797-L800]`
- Every entity ↔ table result: verified in `REFACTOR_LOG.md` section 9.

STATUS: DOCUMENTED

---

## 5. Stored procedures (pre-filled from `db.sql`)

Exact SQL lives in `db.sql` and must be copied to `Database/Procedures/<name>.sql`. All 5 procedures use `SET NOCOUNT ON; SET XACT_ABORT ON;`.

### 5.1 `sp_AssignEmployeeShift` `[db: sp_AssignEmployeeShift]`
- **Params:** `@EmployeeNationalId varchar(20)`, `@StartDatetime datetime2(0)`, `@EndDatetime datetime2(0)`, `@ShiftType varchar(30)`, `@ShiftId bigint = NULL OUTPUT`
- **Returns:** one row: `Shift_ID, Start_datetime, End_datetime, Shift_type, Employee_National_ID`
- **Logic:** trims inputs → validates → opens its own transaction only if none is active → employee must exist → employee must not be deactivated → no overlapping shift for that employee (locks with UPDLOCK, HOLDLOCK) → `Shift_ID = MAX+1` → insert → commit.
- **Errors:** 50001 `Employee not found.`; 50002 `Employee national ID is required.` / `Shift start and end date/time are required.` / `Shift end date/time must be after start date/time.` / `Shift type is required.` / `Cannot assign a shift to a deactivated employee.`; 50003 `Employee already has an overlapping shift during this time window.`
- **Called from:** `Features/Departments/DepartmentHeadShiftService.cs#AssignShiftAsync` `[src: Features/Departments/DepartmentHeadShiftService.cs]`

### 5.2 `sp_BookAppointment` `[db: sp_BookAppointment]`
- **Params:** `@PatientNationalId`, `@DoctorNationalId` (varchar(20)), `@AppointmentDate date`, `@AppointmentTime time(0)`, `@Reason varchar(250)`, `@AppointmentId bigint = NULL OUTPUT`
- **Returns:** one row of the new `Appointment`.
- **Logic:** trims → validates required fields, patient ≠ doctor → patient exists → doctor exists → doctor not deactivated → doctor has no active appointment in that slot → doctor has no active surgery covering that moment → patient has no appointment in that slot → patient has no active surgery covering it → `Appointment_ID = MAX+1` → insert with status `'Scheduled'`.
- **"Active surgery"** = `Surgery_status NOT IN ('Cancelled','Canceled','Completed')` and moment in `[Start, End)`.
- **Errors:** 50001 `Patient not found.` / `Doctor not found.`; 50002 required-field errors, `A doctor cannot book an appointment with themselves.`, `Selected doctor account is deactivated.`; 50003 `Doctor already has an appointment at the requested date and time.` / `Doctor has a scheduled surgery during the requested date and time.` / `Patient already has an appointment at the requested date and time.` / `Patient has a scheduled surgery during the requested date and time.`
- **Called from:** `Features/Appointments/StaffAppointmentService.cs#BookAppointmentAsync` `[src: Features/Appointments/StaffAppointmentService.cs]`

### 5.3 `sp_RecordInvoicePayment` `[db: sp_RecordInvoicePayment]` **(missing from repo)**
- **Params:** `@InvoiceId varchar(30)`, `@PaymentMethod varchar(50)`, `@PaymentDate datetime = NULL` (defaults to UTC now), `@ExpectedPatientNationalId varchar(20) = NULL`
- **Returns:** `InvoiceId, InvoiceStatus, PaymentMethod, PaymentDate, PatientNationalId`
- **Logic:** locks the invoice row → must exist → if `@ExpectedPatientNationalId` is given it must own it → not already `Paid` → not `Cancelled` → payment date ≥ issue date → sets status `'Paid'`, method, date.
- **Errors:** 50001 `Invoice ID is required.`; 50002 `Payment method is required.`; 50003 `Invoice not found.`; 50004 `Invoice does not belong to this patient.`; 50005 `Invoice is already paid.`; 50006 `Cannot record payment for a cancelled invoice.`; 50007 `Payment date cannot be earlier than invoice issue date.`
- **Note:** 50001/50002 mean something different here than in other procedures.
- **Called from:** `Features/Billing/BillingService.cs#RecordPaymentViaProcedureAsync` `[src: Features/Billing/BillingService.cs]`

### 5.4 `sp_GenerateInsuredPatientInvoice` `[db: sp_GenerateInsuredPatientInvoice]` **(missing from repo)**
- **Params:** `@PatientNationalId`, `@CreatedBy` (varchar(20), must be Staff), `@FromDate datetime = NULL`, `@ToDate datetime = NULL`, `@AdmissionDailyRate decimal(10,2) = 500.00`, `@SurgeryBaseFee decimal(10,2) = 2500.00`
- **Returns:** `InvoiceId, PatientNationalId, IssueDate, InvoiceStatus ('Unpaid'), CompanyId, Subtotal, DiscountAmount, TotalAmount, LineItemCount`
- **Line items built (optionally within the date range):**
  1. Appointments with status `Completed`: price = doctor's `Consultation_fee`, qty 1.
  2. Test orders with status `Completed` (through the patient's medical records): price = `Diagnostic_test.Price`, qty 1.
  3. Admissions with status in (`Admitted`,`Discharged`,`Completed`): qty = days (min 1; open admissions count until now), price = `@AdmissionDailyRate`.
  4. Surgeries with status `Completed`: price = `@SurgeryBaseFee`, qty 1.
- **Insurance:** if the patient has `Company_id` and the policy is not expired (`Expiry_date` not in the past): discount = `Subtotal × Discount_percentage / 100`, capped at `Coverage_limit` and at the subtotal. Expired policy → no insurance, `Company_id` NULL on the invoice.
- **Persisted:** `Invoice` (status `Unpaid`, id `INV-<yyyymmdd>-<12 hex chars of NEWID>`) and line items at **full price**. The discount is only returned, **not stored** (Q2).
- **Errors:** 50020 `Patient not found.`; 50021 `Creating staff member not found.`; 50022 `No completed billable appointments, diagnostic tests, admissions, or surgeries found for this patient.`
- **Called from:** `Features/Billing/BillingService.cs#GenerateInsuredInvoiceViaProcedureAsync` `[src: Features/Billing/BillingService.cs]`

### 5.5 `sp_ProcessTelemetryAndEmergencyResponse` `[db: sp_ProcessTelemetryAndEmergencyResponse]` **(missing from repo)**
- **Params:** `@DeviceId bigint`, `@ReadingTime datetime = NULL` (defaults to UTC now), `@HeartRateBpm int`, `@SpO2Percentage float`, `@EcgRhythm varchar(50)`, `@BloodPressure varchar(50)`, `@GpsLatitude float`, `@GpsLongitude float`, `@VehiclePlate varchar(10)`, `@DispatchedBy varchar(20)` (all optional)
- **Returns:** `DeviceId, PatientNationalId, ReadingTime, AnomalyScore, AlertRaised, AlertId, SeverityLevel, AlertType, AmbulanceDispatched, DispatchId, VehiclePlate`
- **Logic:**
  1. Validate: at least one metric; HR 20 to 300; SpO2 0 to 100.
  2. Device must exist. `@DispatchedBy` (if given) must be Staff. Staff id used = `@DispatchedBy`, else the device's `Configured_by`.
  3. Patient = active `Device_Assignment` covering the reading date; none → error.
  4. Compute anomaly score (below).
  5. In one transaction: insert `Telemetry_reading` (duplicate device+time rejected) → insert `Vital_signs` (linked to the reading; `Recorded_at` bumped by 10 ms until unique) → if severity set: insert `Clinical_alert` (id `ALT-<20 hex>`, status `Open`) → if Critical: insert `Ambulance_Dispatch` (`Dispatch_ID = MAX+1`, plate default `EMG-<5-digit id>`, status `Dispatched`, default coordinates lon 31.2357 / lat 30.0444 when none provided).
- **Score table (sum, capped at 100):**

| Metric | +45 | +30 | +15 |
|---|---|---|---|
| Heart rate (bpm) | <40 or >140 | <50 or >120 | <60 or >100 |
| SpO2 (%) | <88 | <92 | <95 |

  ECG (lower-cased, trimmed): normal set (`normal`, `normal sinus`, `sinus rhythm`, `nsr`) = 0; critical set (`vtach`, `ventricular tachycardia`, `vfib`, `ventricular fibrillation`, `asystole`, `st elevation`, `stemi`) = +50; moderate set (`afib`, `atrial fibrillation`, `svt`, `bradycardia`, `tachycardia`, `arrhythmia`) = +30; any other non-empty value = +20.
- **Severity:** `Critical` if score ≥ 70, OR HR <40/>140, OR SpO2 <88, OR ECG in critical set (type `Critical Telemetry Emergency`); `High` if score ≥ 40 (`High-Risk Telemetry Anomaly`); `Medium` if score ≥ 20 (`Telemetry Vital Anomaly`); otherwise no alert.
- **Errors:** 50010 `Wearable device not found.`; 50011 `Specified staff member was not found.`; 50012 `Wearable device is not actively assigned to any patient.`; 50013 `A telemetry reading for this device and timestamp already exists.`; 50014 `At least one telemetry metric ... is required.`; 50015 `Heart rate must be between 20 and 300 bpm.`; 50016 `SpO2 percentage must be between 0 and 100.`
- **Compare with** C# `TelemetryAnomalyHelper` (Q3).
- **Called from:** `Features/Wearables/WearableTelemetryService.cs#ProcessTelemetryAndEmergencyAsync` `[src: Features/Wearables/WearableTelemetryService.cs]`

### 5.6 SQL error number → meaning (centralize in C#)

| Number | Used by | Meaning |
|---|---|---|
| 50001 | shift, appointment | entity not found |
| 50001 | payment | invoice ID required |
| 50002 | shift, appointment | validation / business rule |
| 50002 | payment | payment method required |
| 50003 | shift, appointment | scheduling conflict |
| 50003 | payment | invoice not found |
| 50004 to 50007 | payment | wrong owner / already paid / cancelled / date before issue |
| 50010 to 50016 | telemetry | device, staff, assignment, duplicate, validation errors |
| 50020 to 50022 | invoice generation | patient / staff not found / nothing billable |

STATUS: DOCUMENTED

---

## 6. Shared building blocks

| Component | New location | What it does | Used by |
|---|---|---|---|
| `ApiControllerBase` | `Common/Api/ApiControllerBase.cs` | Extracts `CurrentNationalId`/`RequestDevice` and maps `ServiceResult` to HTTP 200/201/400/401/403/404/409 (returns `{ data, message }` when `Message != null`, else raw `Data`) | All feature controllers (except `AuthController` which maps `AuthResult` + refresh cookies) |
| `ServiceResult<T>` | `Common/Results/ServiceResult.cs` | Unified `ServiceError` enum and `ServiceResult` / `ServiceResult<T>` result records | All feature services |
| `DomainHelpers` | `Common/Helpers/DomainHelpers.cs` | Normalization (`NormalizeEmail`, `NormalizeUsername`, `TrimOrNull`), `BuildFullName`, date/age/duration/paging helpers, `GenerateId`, `IsAccountDeactivated` | All feature services |
| `ClinicalQueryHelpers` | `Common/Helpers/ClinicalQueryHelpers.cs` | Shared EF queries (`GetPatientVitalSignsHistoryAsync`, `SearchPatientsAsync`, `GetAdmissionsAsync`, `QueryTestOrdersAsync`, `BookAppointmentCoreAsync`) | `PatientService`, `DoctorService`, `StaffService` |
| `MediTrackConstants` | `Common/Constants/MediTrackConstants.cs` | Centralized role names, status values (`AppointmentStatus.CheckedIn`, etc.), ID prefixes, SQL error numbers, and `ProfilePicture` constants (regex, cache header, quality floor/step) | All features |
| `ProfilePictureSettings` | `Settings/ProfilePictureSettings.cs` | Bound from `ProfilePictures` config section for upload/storage/compression limits | `ProfilePictureService` |
| `ClinicalDtos` / `PagedResponse` | `Common/Dtos/` | Shared DTOs (`PagedResponse<T>`, `VitalSignDto`, `AdmissionDto`, `TestOrderResultDto`, `ClinicalAlertDto`, `PatientAlertDto`, `ChangePasswordRequest`, `ShiftDto`) | Multiple features |

STATUS: DOCUMENTED

---

## 7. Feature documentation

### 7.1 Auth (`Features/Auth/`)   STATUS: DOCUMENTED
**Files:** `AuthController.cs`, `AuthService.cs`, `AuthDtos.cs`, `AccountGuardService.cs`, `AuthSecurityServices.cs` (`PasswordService`, `OtpService`, `JwtTokenService`), `BrevoEmailSender.cs` `[src: Features/Auth/]`
**Purpose:** Handles patient self-registration, employee creation by Admin, linking an existing user as a patient, email confirmation via 6-digit OTP, login (with `Patient` vs `Employee` mode), JWT access/refresh token rotation, and password reset.
**Who can use it:** Public (`[AllowAnonymous]`) for signup/login/confirm/refresh/logout/forgot/reset; `[Authorize]` for `register-patient`; `Admin` for `admin/employees` and `promote-admin`. `[src: Features/Auth/AuthController.cs]`

#### Endpoints
| Method | Route | Auth / roles | Request DTO | Response | Tables / procs |
|---|---|---|---|---|---|
| POST | `/api/v1/auth/signup` | AllowAnonymous | `SignupRequest` | `{ message }` | `Person`, `Person_Phone`, `Person_Auth`, `Patient` |
| POST | `/api/v1/auth/register-patient` | Authorize (any) | `PatientDetails?` | `{ message }` | `Person`, `Patient`, `Insurance_company` |
| POST | `/api/v1/auth/admin/employees` | Admin | `AdminCreateEmployeeRequest` | `{ message }` | `Person`, `Person_Phone`, `Person_Auth`, `Employee`, `Doctor`/`Staff`/`Admin`, optional `Patient` |
| PUT | `/api/v1/auth/admin/employees/{nationalId}/promote-admin` | Admin | — | `{ message }` | `Person`, `Employee`, `Person_Auth`, `Admin` |
| POST | `/api/v1/auth/confirm-email` | AllowAnonymous | `ConfirmEmailRequest` | `{ accessToken, accessExpiresAt }` (patient-only) or `{ message }` | `Person`, `Person_Auth`, `Patient`, `Employee` |
| POST | `/api/v1/auth/resend-confirmation` | AllowAnonymous | `EmailRequest` | `{ message }` | `Person`, `Person_Auth` |
| POST | `/api/v1/auth/login` | AllowAnonymous | `LoginRequest` | `{ accessToken, accessExpiresAt }` + `refreshToken` HttpOnly cookie | `Person`, `Person_Auth`, `Patient`, `Employee`, `Admin`, `Doctor`, `Staff` |
| POST | `/api/v1/auth/refresh` | AllowAnonymous (cookie) | Cookie `refreshToken` | `{ accessToken, accessExpiresAt }` + rotated cookie | `Person`, `Person_Auth`, `Patient`, `Employee` |
| POST | `/api/v1/auth/logout` | AllowAnonymous | — | `{ message }` (clears cookie) | — |
| POST | `/api/v1/auth/switch-mode` | Authorize (any) | `SwitchAccountModeRequest` (`LoginAs`) | `{ accessToken, accessExpiresAt }` + rotated `refreshToken` cookie | `Person`, `Person_Auth`, `Patient`/`Employee` |
| POST | `/api/v1/auth/forgot-password` | AllowAnonymous | `EmailRequest` | `{ message }` | `Person`, `Person_Auth` |
| POST | `/api/v1/auth/reset-password` | AllowAnonymous | `ResetPasswordRequest` | `{ message }` | `Person`, `Person_Auth` |
| POST | `/api/v1/auth/dev-sign-in-admin` | Dev only (`AllowAnonymous`) | `DevAdminRequest` | `{ accessToken, accessExpiresAt }` + cookie | `Person`, `Person_Auth`, `Employee`, `Admin` |

#### Key DTOs & Required Fields
- **`PersonRequestBase` (abstract):** `NationalId` (Required, digits only, ≤20), `Username` (optional, 3–30, `[A-Za-z0-9_.]+`), `Email` (Required, EmailAddress, ≤100), `Password` (Required, 8–100), `FirstName` (Required, ≤40), `MiddleName` (optional, ≤40), `LastName` (Required, ≤40), `Gender` (Required, ≤10), `BirthDate` (Required, `1900-01-01`..today), `Street` (Required, ≤150), `City` (Required, ≤80), `Governorate` (Required, ≤40), `PhoneNumbers` (optional list, each non-empty ≤20). `[src: Features/Auth/AuthDtos.cs#PersonRequestBase]`
- **`PatientDetails`:** `BloodType` (≤20), `EmergencyContactName` (≤50), `EmergencyContactPhone` (≤20), `EmergencyRelationship` (≤20), `CompanyId` (≤50), `PolicyNo` (≤50), `ExpiryDate`. If `CompanyId` is set, `PolicyNo` is required; if `CompanyId` is empty, `PolicyNo` and `ExpiryDate` must be empty. `[src: Features/Auth/AuthDtos.cs#PatientDetails]`
- **`AdminEmployeeDetails`:** `HireDate` (Required), `Salary` (≥0), `DeptId` (optional), `Role` (`Doctor` | `Staff` | `Admin`), `Doctor` (Required iff Role=Doctor: `Specialization` ≤50, `LicenseNo` ≥1, `ConsultationFee` ≥0), `Staff` (Required iff Role=Staff: `JobRole` ≤40). `[src: Features/Auth/AuthDtos.cs#AdminEmployeeDetails]`
- **`LoginRequest`:** `Identifier` (Required: `@username`, digits-only `NationalId`, or email containing `@`), `Password` (Required), `LoginAs` (Required: `Patient` | `Employee`). `[src: Features/Auth/AuthDtos.cs#LoginRequest]`
- **`ConfirmEmailRequest`:** `Email` (Required), `Code` (Required, 6 chars). `ResetPasswordRequest`: `Email`, `Code` (6 chars), `NewPassword` (8–100). `SwitchAccountModeRequest`: `LoginAs` (Required: `Patient` | `Employee`). `[src: Features/Auth/AuthDtos.cs]`

#### Service Logic & Security Details
- **Passwords:** PBKDF2 via ASP.NET Core `PasswordHasher<object>`. `[src: Features/Auth/AuthSecurityServices.cs#PasswordService]`
- **OTP:** 6-digit CSPRNG (`RandomNumberGenerator`), stored as HMAC-SHA256 of `"{nationalId}|{purpose}|{code}"` keyed by `Jwt:Key` in `Person_Auth.Code_hash`, expires in **10 minutes**. `[src: Features/Auth/AuthService.cs#SetCode, Features/Auth/AuthSecurityServices.cs#OtpService]`
- **Tokens:** Access token claims `sub` (NationalId) and `role` (array). Refresh token claims `sub` and `login_as` (`Patient` or `Employee`), audience `{Jwt:Audience}.refresh`, stored in HttpOnly Secure cookie `refreshToken` on path `/api/v1/auth`. `[src: Features/Auth/AuthSecurityServices.cs#JwtTokenService, Features/Auth/AuthController.cs]`
- **Roles in token:** If `loginAs == Patient` → `["Patient"]`. If `loginAs == Employee` → `"Employee"` + `"Admin"` (if `Admin` row) + `"Doctor"` (if `Doctor` row) + `"DepartmentHead"` (if `Department.HeadNationalId == nationalId`) + `"Staff"` and `Staff.JobRole` (if `Staff` row). `[src: Features/Auth/AuthService.cs#IssueTokensAsync]`
- **`AccountGuardService`:** Verifies caller exists in target role table (`Admins`, `Staff`, `Employees`, `Doctors`) AND has an active, email-confirmed `Person_Auth` (`EmailConfirmed == true && PasswordHash != null`). `EnsureDepartmentHeadAsync` also verifies `Department.HeadNationalId == callerNationalId`. `[src: Features/Auth/AccountGuardService.cs]`

---

### 7.2 Profile (`Features/Profile/`)   STATUS: DOCUMENTED
**Files:** `ProfileController.cs`, `ProfileService.cs`, `ProfileDtos.cs` `[src: Features/Profile/]`
**Purpose:** Self-service profile, shift schedule viewing, contact info updates, and password changes for `Admin` and `Staff` employees.
**Who can use it:** `Admin,Staff` (Doctors use `DoctorsController` profile endpoints; Patients use `PatientPortalController`). `[src: Features/Profile/ProfileController.cs]`

#### Endpoints
| Method | Route | Auth / roles | Request DTO | Response DTO | Tables touched |
|---|---|---|---|---|---|
| GET | `/api/v1/profile/me` | Admin, Staff | — | `EmployeeOwnProfileDto` | `Employee`, `Person`, `Person_Phone`, `Admin`, `Staff`, `Doctor`, `Department`, `Shift` |
| GET | `/api/v1/profile/me/shifts` | Admin, Staff | Query: `fromDate?`, `toDate?`, `shiftType?` | `MyShiftsResponseDto` | `Shift` |
| PUT | `/api/v1/profile/me/contact` | Admin, Staff | `UpdateMyContactRequest` | `EmployeeOwnProfileDto` | `Person`, `Person_Phone` |
| PUT | `/api/v1/profile/me/password` | Admin, Staff | `ChangeMyPasswordRequest` | `{ message }` | `Person_Auth` |

#### Validations & Rules
- `UpdateMyContactRequest`: optional `Email` (unique across `Person`), `Username` (3–30, `[A-Za-z0-9_.]+`, unique), `Street`/`City`/`Governorate` (non-blank if provided), `PhoneNumbers` (replaces set via `SyncPersonPhones`). `[src: Features/Profile/ProfileService.cs#UpdateMyContactAsync]`
- `ChangeMyPasswordRequest`: `CurrentPassword`, `NewPassword` (8–100, ≠ `CurrentPassword`), `ConfirmNewPassword` (== `NewPassword`). `[src: Features/Profile/ProfileDtos.cs#ChangeMyPasswordRequest]`

---

### 7.3 Employees (`Features/Employees/`)   STATUS: DOCUMENTED
**Files:** `AdminEmployeesController.cs`, `AdminEmployeeService.cs`, `AdminEmployeeDtos.cs` `[src: Features/Employees/]`
**Purpose:** Admin-only employee directory search, onboarding (Admin/Doctor/Staff), profile/salary/role updates, department transfers, admin role promotion/revocation, and account deactivation/reactivation.
**Who can use it:** `Admin` only. `[src: Features/Employees/AdminEmployeesController.cs]`

#### Endpoints
| Method | Route | Auth / roles | Request DTO | Response DTO | Tables touched |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/employees` | Admin | `EmployeeDirectoryQuery` | `PagedResponse<EmployeeDirectoryItemDto>` | `Employee`, `Person`, `Person_Auth`, `Person_Phone`, `Department`, `Admin`, `Doctor`, `Staff` |
| GET | `/api/v1/admin/employees/{nationalId}` | Admin | — | `EmployeeDetailDto` | Same + `Patient`, `Shift` |
| POST | `/api/v1/admin/employees/admins` | Admin | `CreateAdminAccountRequest` | `EmployeeDetailDto` (201) | Via `AuthService.CreateEmployeeByAdminAsync` |
| POST | `/api/v1/admin/employees/doctors` | Admin | `CreateDoctorAccountRequest` | `EmployeeDetailDto` (201) | Via `AuthService.CreateEmployeeByAdminAsync` |
| POST | `/api/v1/admin/employees/staff` | Admin | `CreateStaffAccountRequest` | `EmployeeDetailDto` (201) | Via `AuthService.CreateEmployeeByAdminAsync` |
| PUT | `/api/v1/admin/employees/{nationalId}` | Admin | `UpdateEmployeeRequest` | `EmployeeDetailDto` | `Employee`, `Person`, `Person_Phone`, `Doctor`, `Staff` |
| PUT | `/api/v1/admin/employees/{nationalId}/department` | Admin | `AssignEmployeeDepartmentRequest` (`DeptId?`) | `EmployeeDepartmentTransferDto` | `Employee`, `Department` |
| PUT | `/api/v1/admin/employees/{nationalId}/promote-admin` | Admin | — | `{ message }` | `Admin` |
| DELETE | `/api/v1/admin/employees/{nationalId}/admin-role` | Admin | — | `{ message }` | `Admin` |
| PATCH | `/api/v1/admin/employees/{nationalId}/deactivate` | Admin | — | `{ message }` | `Person_Auth`, `Department`, `Admin` |
| PATCH | `/api/v1/admin/employees/{nationalId}/reactivate` | Admin | `ReactivateEmployeeRequest` | `{ message }` | `Person_Auth` |

#### Business Rules
- Creating an employee hashes `req.Password` into `Person_Auth.PasswordHash`, sets `EmailConfirmed = false`, and emails a 6-digit `EmailConfirm` OTP (account is NOT deactivated). `[src: Features/Auth/AuthService.cs#CreateAccountAsync]`
- Cannot deactivate self, a current Department Head, or the last active admin. Deactivation sets `PasswordHash = null`, `EmailConfirmed = false`, and clears OTP fields. `[src: Features/Employees/AdminEmployeeService.cs#DeactivateEmployeeAsync]`
- Cannot revoke own admin role, revoke from an admin-only account, or revoke from the last active admin; clears `Admin.CreatedBy` references before removing row. `[src: Features/Employees/AdminEmployeeService.cs#RevokeAdminRoleAsync]`
- Cannot transfer/unassign a doctor who is currently Head of a Department (`409 Conflict`). `[src: Features/Employees/AdminEmployeeService.cs#AssignOrTransferDepartmentAsync]`
- **Additive DTO fields (`CreatedByNationalId`, `CreatedByName`):** `EmployeeDirectoryItemDto` and `EmployeeDetailDto` expose `CreatedByNationalId` (`string?`) and `CreatedByName` (`string?`, via `DomainHelpers.BuildFullName`) populated only when the employee has an `Admin` row with a `Created_By` creator; always `null` for Doctors and Staff because the database has no creator column on `Employee`/`Doctor`/`Staff`. `[src: Features/Employees/AdminEmployeeDtos.cs, Features/Employees/AdminEmployeeService.cs#BuildCreatorName]`

#### `Admin.CreatedBy` Path Audit
| Path | Who is stored in `Admin.CreatedBy` | Source |
|---|---|---|
| `POST /api/v1/auth/admin/employees` (role Admin) | Calling admin's `NationalId` (`CurrentNationalId`) | `[src: Features/Auth/AuthService.cs#CreateEmployeeByAdminAsync]` |
| `POST /api/v1/admin/employees/admins` | Calling admin's `NationalId` (`CurrentNationalId`) | `[src: Features/Employees/AdminEmployeeService.cs#CreateAdminAccountAsync]` |
| `PUT /api/v1/auth/admin/employees/{nationalId}/promote-admin` | Calling admin's `NationalId` (`CurrentNationalId`) | `[src: Features/Auth/AuthService.cs#PromoteToAdminAsync]` |
| `PUT /api/v1/admin/employees/{nationalId}/promote-admin` | Calling admin's `NationalId` (`CurrentNationalId`) | `[src: Features/Employees/AdminEmployeeService.cs#PromoteToAdminAsync]` |
| `POST /api/v1/auth/dev-sign-in-admin` (Dev only) | `null` (first/dev admin) | `[src: Program.cs, Features/Auth/AuthService.cs#DevSignInAdminAsync]` |

---

### 7.4 Staff (`Features/Staff/`)   STATUS: DOCUMENTED
**Files:** `StaffController.cs`, `StaffService.cs`, `StaffDtos.cs` `[src: Features/Staff/]`
**Purpose:** Clinical support operations for Staff: bed availability/assignment, recording vital signs, patient search & clinical summary, diagnostic test order pipeline & result upload, and prescription dispensing/status updates.
**Who can use it:** `Staff`. `[src: Features/Staff/StaffController.cs]`

#### Endpoints
| Method | Route | Auth / roles | Request DTO | Response DTO | Tables touched |
|---|---|---|---|---|---|
| GET | `/api/v1/staff/beds/availability` | Staff | Query: `roomBedNo?`, `fromBed=1`, `toBed=50` | `BedAvailabilityResponse` | `Admission` |
| GET | `/api/v1/staff/admissions` | Staff | Query: `activeOnly=true` | `IReadOnlyList<AdmissionDto>` | `Admission`, `Patient`, `Doctor` |
| PATCH | `/api/v1/staff/admissions/{admissionId}/bed` | Staff | `AssignOrTransferBedRequest` | `{ message }` | `Admission` |
| POST | `/api/v1/staff/vital-signs` | Staff | `RecordVitalSignsRequest` | `VitalSignDto` (201) | `Vital_signs`, `Patient`, `Person` |
| GET | `/api/v1/staff/patients` | Staff | Query: `search?` | `IReadOnlyList<PatientSearchItemDto>` | `Patient`, `Person`, `Patient_Allergy` |
| GET | `/api/v1/staff/patients/{patientNationalId}/clinical-summary` | Staff | — | `StaffClinicalSupportSummaryResponse` | `Patient`, `Vital_signs`, `Telemetry_reading`, `Medical_record`, `Test_order`, `Prescription` |
| GET | `/api/v1/staff/test-orders/pending` | Staff | Query: `patientNationalId?` | `IReadOnlyList<StaffTestOrderDto>` | `Test_order`, `Diagnostic_test`, `Medical_record` |
| GET | `/api/v1/staff/test-orders` | Staff | Query: `status?`, `patientNationalId?` | `IReadOnlyList<StaffTestOrderDto>` | `Test_order`, `Diagnostic_test`, `Medical_record` |
| PATCH | `/api/v1/staff/test-orders/{recordId}/{orderNo}/status` | Staff | `UpdateTestOrderStatusRequest` | `{ message }` | `Test_order` |
| PUT | `/api/v1/staff/test-orders/{recordId}/{orderNo}/result` | Staff | `UploadTestResultRequest` | `TestOrderResultDto` | `Test_order`, `Diagnostic_test` |
| GET | `/api/v1/staff/prescriptions/active` | Staff | Query: `patientNationalId?` | `IReadOnlyList<StaffActivePrescriptionDto>` | `Prescription`, `Patient_Allergy` |
| GET | `/api/v1/staff/patients/{patientNationalId}/allergies` | Staff | — | `PatientAllergiesResponse` | `Patient`, `Patient_Allergy` |
| POST | `/api/v1/staff/prescriptions/{recordId}/{prescriptionNo}/dispense` | Staff | `DispensePrescriptionRequest` | `DoctorPrescriptionDto` | `Prescription` |
| PATCH | `/api/v1/staff/prescriptions/{recordId}/{prescriptionNo}/status` | Staff | `UpdatePrescriptionStatusRequest` | `{ message }` | `Prescription` |

#### Business Rules
- `RecordVitalSignsRequest` requires at least one of `BloodPressure`, `OxygenSaturation` (0–100), `Temperature` (25–46), `Weight` (0.1–500), `HeartRate` (20–300); `RecordedAt` truncated to seconds. `[src: Features/Staff/StaffDtos.cs, Features/Staff/StaffService.cs#RecordVitalSignsAsync]`
- Dispensing or marking a prescription `Dispensed` requires `AllergiesVerified == true`. `[src: Features/Staff/StaffService.cs#DispensePrescriptionAsync, UpdatePrescriptionStatusAsync]`

---

### 7.5 Doctors (`Features/Doctors/`)   STATUS: DOCUMENTED
**Files:** `DoctorsController.cs`, `DoctorService.cs`, `DoctorClinicalService.cs`, `DoctorDtos.cs` `[src: Features/Doctors/]`
**Purpose:** Doctor profile & department head overview, appointment management, patient clinical history, medical records/symptoms, diagnostic test orders, prescriptions, ambulance dispatches, inpatient admissions/discharges, operating room availability & surgery scheduling, and wearable telemetry/alert review.
**Who can use it:** `Doctor`. `[src: Features/Doctors/DoctorsController.cs]`

#### Endpoints (`DoctorsController`, route prefix `/api/v1/doctor`)
| Method | Route | Request DTO | Response DTO | Tables touched |
|---|---|---|---|---|
| GET | `profile` | — | `DoctorProfileResponse` | `Doctor`, `Employee`, `Person`, `Department`, `Shift` |
| PUT | `profile/contact` | `UpdateDoctorContactRequest` | `{ message }` | `Person`, `Person_Phone` |
| PUT | `profile/password` | `ChangePasswordRequest` | `{ message }` | `Person_Auth` |
| GET | `department-head/overview` | — | `DepartmentHeadOverviewResponse` | `Department`, `Employee`, `Operating_room`, `Appointment`, `Admission`, `Surgery` |
| GET | `appointments` | Query: `scope?`, `status?`, `date?` | `IReadOnlyList<DoctorAppointmentDto>` | `Appointment`, `Patient`, `Person_Phone` |
| POST | `appointments` | `BookFollowUpAppointmentRequest` | `DoctorAppointmentDto` (201) | `Appointment` |
| PUT | `appointments/{appointmentId:long}/reschedule` | `RescheduleAppointmentRequest` | `{ message }` | `Appointment` |
| PATCH | `appointments/{appointmentId:long}/status` | `UpdateAppointmentStatusRequest` | `{ message }` | `Appointment` |
| GET | `patients` | Query: `search?` | `IReadOnlyList<PatientSearchItemDto>` | `Patient`, `Person`, `Patient_Allergy` |
| GET | `patients/{patientNationalId}` | — | `PatientProfileDetailResponse` | `Patient`, `Medical_record`, `Admission`, `Surgery`, `Appointment` |
| GET | `patients/{patientNationalId}/vital-signs` | — | `VitalSignsHistoryResponse` | `Vital_signs`, `Telemetry_reading`, `Device_Assignment` |
| POST | `medical-records` | `CreateMedicalRecordRequest` | `MedicalRecordResponse` (201) | `Medical_record`, `Medical_Record_Symptom` |
| PUT | `medical-records/{recordId}` | `UpdateMedicalRecordRequest` | `MedicalRecordResponse` | `Medical_record`, `Medical_Record_Symptom` |
| GET | `diagnostic-tests` | Query: `search?`, `category?` | `IReadOnlyList<DoctorDiagnosticTestDto>` | `Diagnostic_test` |
| POST | `medical-records/{recordId}/test-orders` | `CreateTestOrderRequest` | `TestOrderResultDto` (201) | `Test_order`, `Medical_record`, `Diagnostic_test` |
| PATCH | `medical-records/{recordId}/test-orders/{orderNo}/cancel` | — | `{ message }` | `Test_order` |
| GET | `patients/{patientNationalId}/test-results` | — | `IReadOnlyList<TestOrderResultDto>` | `Test_order` |
| GET | `medical-records/{recordId}/test-results` | — | `IReadOnlyList<TestOrderResultDto>` | `Test_order` |
| POST | `medical-records/{recordId}/prescriptions` | `CreatePrescriptionRequest` | `DoctorPrescriptionDto` (201) | `Prescription` |
| PUT | `medical-records/{recordId}/prescriptions/{prescriptionNo}` | `UpdatePrescriptionRequest` | `DoctorPrescriptionDto` | `Prescription` |
| PATCH | `medical-records/{recordId}/prescriptions/{prescriptionNo}/cancel` | — | `{ message }` | `Prescription` |
| GET | `ambulance-dispatches` | Query: `onlyUnadmitted=false` | `IReadOnlyList<AmbulanceDispatchDto>` | `Ambulance_Dispatch`, `Admission` |
| GET | `admissions` | Query: `activeOnly=false` | `IReadOnlyList<AdmissionDto>` | `Admission` |
| GET | `admissions/{admissionId}` | — | `AdmissionDto` | `Admission` |
| POST | `admissions` | `CreateAdmissionRequest` | `AdmissionDto` (201) | `Admission`, `Ambulance_Dispatch` |
| PATCH | `admissions/{admissionId}` | `UpdateAdmissionRequest` | `AdmissionDto` | `Admission` |
| POST | `admissions/{admissionId}/discharge` | `DischargeAdmissionRequest?` | `AdmissionDto` | `Admission` |
| GET | `operating-rooms/available` | Query: `surgeryDate`, `startTime`, `endTime`, `deptId?` | `IReadOnlyList<DoctorOperatingRoomDto>` | `Operating_room`, `Surgery` |
| GET | `surgeries` | Query: `status?` | `IReadOnlyList<SurgeryDto>` | `Surgery` |
| POST | `surgeries` | `BookSurgeryRequest` | `SurgeryDto` (201) | `Surgery`, `Operating_room` |
| PATCH | `surgeries/{surgeryId:long}/status` | `UpdateSurgeryStatusRequest` | `{ message }` | `Surgery` |
| PUT | `surgeries/{surgeryId:long}/reschedule` | `RescheduleSurgeryRequest` | `SurgeryDto` | `Surgery`, `Operating_room` |
| GET | `telemetry` | Query: `patientNationalId?`, `deviceId?`, `activeOnly=true`, `anomaliesOnly=false`, `from?`, `to?`, `maxReadingsPerPatient=20` | `IReadOnlyList<MonitoredPatientTelemetryDto>` | `Device_Assignment`, `Telemetry_reading`, `Wearable_Device` |
| GET | `alerts` | Query: `status?`, `severity?`, `patientNationalId?`, `unacknowledgedOnly=false` | `IReadOnlyList<ClinicalAlertDto>` | `Clinical_alert`, `Telemetry_reading`, `Ambulance_Dispatch` |
| POST | `alerts/{alertId}/acknowledge` | — | `ClinicalAlertDto` | `Clinical_alert` |
| PATCH | `alerts/{alertId}/status` | `UpdateAlertStatusRequest` | `ClinicalAlertDto` | `Clinical_alert` |
| POST | `alerts/{alertId}/follow-up` | `InitiateFollowUpCareRequest` | `FollowUpCareResultDto` (201) | `Clinical_alert`, `Appointment`, `Medical_record` |
| POST | `alerts/{alertId}/admit` | `InitiateEmergencyAdmissionRequest` | `EmergencyAdmissionResultDto` (201) | `Clinical_alert`, `Admission`, `Ambulance_Dispatch` |

#### `DoctorClinicalService` (wired to `DoctorsController` above)
- `GetMonitoredPatientsTelemetryAsync`, `GetClinicalAlertsAsync`, `AcknowledgeAlertAsync`, `UpdateAlertStatusAsync`, `InitiateFollowUpCareAsync`, `InitiateEmergencyAdmissionAsync`. `[src: Features/Doctors/DoctorClinicalService.cs, Features/Doctors/DoctorsController.cs]`
- **DTOs:**
  - `UpdateAlertStatusRequest`: `AlertStatus` (Required, ≤50; allowed: `Open`, `Active`, `Acknowledged`, `UnderReview`, `Escalated`, `Resolved`, `Dismissed`).
  - `InitiateFollowUpCareRequest`: `AppointmentDate?`, `AppointmentTime?`, `Reason` (Required, ≤250), `Diagnosis?` (≤500), `Notes?` (≤500), `ResolveAlert` (`bool = true`). Returns `FollowUpCareResultDto(AlertId, AlertStatus, AppointmentId, MedicalRecordId)`.
  - `InitiateEmergencyAdmissionRequest`: `Reason` (Required, ≤500), `RoomBedNo?` (≥1), `AdmissionStatus?` (≤50, defaults to `Admitted`), `LinkDispatchIfAvailable` (`bool = true`), `EscalateAlert` (`bool = true`). Returns `EmergencyAdmissionResultDto(AlertId, AlertStatus, AdmissionId, AdmissionStatus, AdmissionDate, RoomBedNo, DispatchId)`.
  - `MonitoredPatientTelemetryDto(PatientNationalId, PatientName, DeviceId, SerialCode, DeviceModel, DeviceStatus, BatteryLevel, IssuedDate, ReturnedDate, Readings)` where each reading is `DoctorTelemetryReadingDto(DeviceId, SerialCode, DeviceModel, ReadingTime, HeartRateBpm, SpO2Percentage, EcgRhythm, AnomalyScore, SeverityLevel)`. `[src: Features/Doctors/DoctorDtos.cs]`

#### Business Rules
- Doctors can only edit/cancel medical records, test orders, prescriptions, appointments, and surgeries that they own (`DoctorNationalId == caller`). `[src: Features/Doctors/DoctorService.cs]`
- `BookSurgeryAsync` and `RescheduleSurgeryAsync` use `Serializable` transactions and `ValidateSurgerySlotAsync` to enforce OR availability (`OrStatus == "Available"`), no OR overlap, no doctor overlap, and no patient overlap. `[src: Features/Doctors/DoctorService.cs#ValidateSurgerySlotAsync]`
- `UpdateAppointmentStatusRequest` and `UpdateSurgeryStatusRequest` both expect property `Status` (`status` in JSON); `DischargeAdmissionRequest` expects `DateOnly? DischargeDate` (`YYYY-MM-DD`). `[src: Features/Doctors/DoctorDtos.cs]`

---

### 7.6 Patients (`Features/Patients/`)   STATUS: DOCUMENTED
**Files:** `PatientsControllers.cs` (`PatientsController`, `PatientPortalController`, `StaffPatientsController`), `PatientService.cs`, `PatientPortalService.cs`, `StaffPatientService.cs`, `PatientDtos.cs` `[src: Features/Patients/]`
**Purpose:** Three audiences:
1. `PatientsController` (`/api/v1/patient`, Role `Patient`): doctor search, outpatient appointment booking/rescheduling/cancellation, medical records, vitals, test orders, prescriptions.
2. `PatientPortalController` (`/api/v1/patient`, Role `Patient`): contact profile, password change, medical info & emergency contact, insurance, admissions, surgeries, wearable/telemetry, clinical alerts, and patient invoice viewing/payment.
3. `StaffPatientsController` (`/api/v1/staff/patients`, Role `Staff`): registering new patients (`Registered_by = staffId`), linking existing employees as patients, updating patient info/allergies/insurance, and listing insurance companies.

#### Endpoints
| Controller | Method | Route | Roles | Request DTO | Response DTO |
|---|---|---|---|---|---|
| `PatientsController` | GET | `/api/v1/patient/doctors` | Patient | Query filters | `IReadOnlyList<PatientDoctorSearchItemDto>` |
| `PatientsController` | POST | `/api/v1/patient/appointments` | Patient | `BookOutpatientAppointmentRequest` | `PatientAppointmentDto` (201) |
| `PatientsController` | GET | `/api/v1/patient/appointments` | Patient | Query: `scope?`, `status?` | `IReadOnlyList<PatientAppointmentDto>` |
| `PatientsController` | PUT | `/api/v1/patient/appointments/{appointmentId:long}/reschedule` | Patient | `RescheduleAppointmentRequest` | `{ message }` |
| `PatientsController` | PATCH | `/api/v1/patient/appointments/{appointmentId:long}/cancel` | Patient | — | `{ message }` |
| `PatientsController` | GET | `/api/v1/patient/medical-records` | Patient | — | `IReadOnlyList<PatientMedicalRecordDto>` |
| `PatientsController` | GET | `/api/v1/patient/vital-signs` | Patient | — | `VitalSignsHistoryResponse` |
| `PatientsController` | GET | `/api/v1/patient/test-orders` | Patient | Query: `status?` | `IReadOnlyList<PatientTestOrderDto>` |
| `PatientsController` | GET | `/api/v1/patient/prescriptions` | Patient | Query: `status?` | `IReadOnlyList<PatientPrescriptionDto>` |
| `PatientPortalController` | GET/PUT | `/api/v1/patient/profile/contact` | Patient | `UpdatePatientContactRequest` | `PatientContactDto` |
| `PatientPortalController` | POST | `/api/v1/patient/profile/change-password` | Patient | `ChangePasswordRequest` | `{ message }` |
| `PatientPortalController` | GET | `/api/v1/patient/profile/medical-info` | Patient | — | `PatientMedicalInfoDto` |
| `PatientPortalController` | PUT | `/api/v1/patient/profile/emergency-contact` | Patient | `UpdateEmergencyContactRequest` | `PatientMedicalInfoDto` |
| `PatientPortalController` | GET | `/api/v1/patient/insurance` | Patient | — | `PatientInsuranceDto` |
| `PatientPortalController` | GET | `/api/v1/patient/admissions` | Patient | — | `IReadOnlyList<PatientAdmissionDto>` |
| `PatientPortalController` | GET | `/api/v1/patient/surgeries` | Patient | — | `IReadOnlyList<PatientSurgeryDto>` |
| `PatientPortalController` | GET | `/api/v1/patient/wearable` | Patient | Query: `includeHistory`, `from`, `to`, `limit` | `IReadOnlyList<PatientWearableAssignmentDto>` |
| `PatientPortalController` | GET | `/api/v1/patient/alerts` | Patient | — | `IReadOnlyList<PatientAlertDto>` |
| `PatientPortalController` | GET | `/api/v1/patient/invoices` | Patient | — | `IReadOnlyList<InvoiceDto>` |
| `PatientPortalController` | GET | `/api/v1/patient/invoices/{invoiceId}` | Patient | — | `InvoiceDto` |
| `PatientPortalController` | POST | `/api/v1/patient/invoices/{invoiceId}/pay` | Patient | `RecordPaymentRequest` | `InvoiceDto` |
| `StaffPatientsController` | POST | `/api/v1/staff/patients` | Staff | `StaffRegisterPatientRequest` | `PatientDetailDto` (201) |
| `StaffPatientsController` | POST | `/api/v1/staff/patients/link-employee` | Staff | `LinkEmployeeAsPatientRequest` (`EmployeeNationalId`, optional `BloodType`/emergency/insurance) | `PatientDetailDto` (201) |
| `StaffPatientsController` | GET | `/api/v1/staff/patients/insurance-companies` | Staff | — | `IReadOnlyList<StaffInsuranceCompanyDto>` |
| `StaffPatientsController` | GET/PUT | `/api/v1/staff/patients/{nationalId}` | Staff | `StaffUpdatePatientRequest` | `PatientDetailDto` |
| `StaffPatientsController` | PUT | `/api/v1/staff/patients/{nationalId}/insurance` | Staff | `UpdatePatientInsuranceRequest` | `PatientDetailDto` |

---

### 7.7 Appointments (`Features/Appointments/`)   STATUS: DOCUMENTED
**Files:** `StaffAppointmentsController.cs`, `StaffAppointmentService.cs`, `AppointmentDtos.cs` `[src: Features/Appointments/]`
**Purpose:** Staff-managed outpatient appointment booking (via `sp_BookAppointment`), search, rescheduling, check-in, and cancellation.
**Who can use it:** `Staff`. `[src: Features/Appointments/StaffAppointmentsController.cs]`

#### Endpoints (`/api/v1/staff/appointments`)
| Method | Route | Request DTO | Response DTO | Tables / procs |
|---|---|---|---|---|
| GET | `/` | `StaffAppointmentQuery` | `PagedResponse<OutpatientAppointmentDto>` | `Appointment`, `Patient`, `Doctor`, `Department` |
| GET | `/{appointmentId:long}` | — | `OutpatientAppointmentDto` | `Appointment` |
| POST | `/` | `BookAppointmentRequest` | `OutpatientAppointmentDto` (201) | `sp_BookAppointment` |
| PUT | `/{appointmentId:long}/reschedule` | `RescheduleAppointmentRequest` | `OutpatientAppointmentDto` | `Appointment`, `Doctor`, `Surgery` |
| PATCH | `/{appointmentId:long}/check-in` | — | `OutpatientAppointmentDto` | `Appointment` |
| PATCH | `/{appointmentId:long}/cancel` | — | `OutpatientAppointmentDto` | `Appointment` |

#### Status Transitions
- `Scheduled` → `Checked-In` (`CheckInAsync`) or `Cancelled` (`CancelAsync`) or `Completed`/`No-Show` (Doctor).
- Only `Scheduled` appointments can be rescheduled or checked in; `Scheduled` and `Checked-In` can be cancelled. `[src: Features/Appointments/StaffAppointmentService.cs]`

---

### 7.8 Departments and Shifts (`Features/Departments/`)   STATUS: DOCUMENTED
**Files:** `DepartmentsControllers.cs` (`DepartmentsController`, `DepartmentHeadShiftsController`), `DepartmentService.cs`, `DepartmentHeadShiftService.cs`, `DepartmentDtos.cs`, `ShiftDtos.cs` `[src: Features/Departments/]`
**Purpose:** Hospital department CRUD, head doctor appointment, and department-head shift scheduling/logging (via `sp_AssignEmployeeShift`).
**Who can use it:** `Admin,Doctor,Staff` for department reads; `Admin` for department writes; `Doctor` (must be Department Head) for shifts. `[src: Features/Departments/DepartmentsControllers.cs]`

#### Endpoints
| Controller | Method | Route | Roles | Request DTO | Response DTO |
|---|---|---|---|---|---|
| `DepartmentsController` | GET | `/api/v1/departments` | Admin, Doctor, Staff | Query: `search?` | `IReadOnlyList<DepartmentSummaryDto>` |
| `DepartmentsController` | GET | `/api/v1/departments/{deptId:int}` | Admin, Doctor, Staff | — | `DepartmentDetailDto` |
| `DepartmentsController` | GET | `/api/v1/departments/{deptId:int}/employees` | Admin | — | `IReadOnlyList<DepartmentEmployeeItemDto>` |
| `DepartmentsController` | POST | `/api/v1/departments` | Admin | `CreateDepartmentRequest` | `DepartmentDetailDto` (201) |
| `DepartmentsController` | PUT | `/api/v1/departments/{deptId:int}` | Admin | `UpdateDepartmentRequest` | `DepartmentDetailDto` |
| `DepartmentsController` | PUT | `/api/v1/departments/{deptId:int}/head` | Admin | `AppointDepartmentHeadRequest` | `DepartmentDetailDto` |
| `DepartmentsController` | PUT | `/api/v1/departments/{deptId:int}/employees/{nationalId}` | Admin | — | `EmployeeDepartmentTransferDto` |
| `DepartmentsController` | DELETE | `/api/v1/departments/{deptId:int}` | Admin | — | `{ message }` |
| `DepartmentHeadShiftsController` | GET | `/api/v1/department-head/shifts` | Doctor (Dept Head) | `DepartmentShiftQuery` | `PagedResponse<DepartmentShiftDto>` |
| `DepartmentHeadShiftsController` | GET | `/api/v1/department-head/shifts/logs` | Doctor (Dept Head) | Query: `fromDate?`, `toDate?`, `employeeNationalId?` | `DepartmentShiftLogsReportDto` |
| `DepartmentHeadShiftsController` | GET | `/api/v1/department-head/shifts/{shiftId:long}` | Doctor (Dept Head) | — | `DepartmentShiftDto` |
| `DepartmentHeadShiftsController` | POST | `/api/v1/department-head/shifts` | Doctor (Dept Head) | `CreateDepartmentShiftRequest` | `DepartmentShiftDto` (201) (`sp_AssignEmployeeShift`) |
| `DepartmentHeadShiftsController` | PUT | `/api/v1/department-head/shifts/{shiftId:long}` | Doctor (Dept Head) | `UpdateDepartmentShiftRequest` | `DepartmentShiftDto` |
| `DepartmentHeadShiftsController` | DELETE | `/api/v1/department-head/shifts/{shiftId:long}` | Doctor (Dept Head) | — | `{ message }` |

#### Business Rules
- `CreateAsync` clears `headDoctor.National.DeptId` first (if set) in a transaction so `TR_Department_Validate_Head_Dept` sets `Employee.Dept_ID = Dept_ID` cleanly. `AppointHeadDoctorAsync` sets `doctor.National.DeptId = deptId` first before updating `Department.HeadNationalId`. `[src: Features/Departments/DepartmentService.cs]`
- `ShiftTimeRequestBase` accepts either `(StartDatetime, EndDatetime)` or `(ShiftDate, StartTime, EndTime)` (overnight shifts supported when `EndTime < StartTime`). `[src: Features/Departments/ShiftDtos.cs]`

---

### 7.9 Billing (`Features/Billing/`)   STATUS: DOCUMENTED
**Files:** `StaffBillingController.cs`, `BillingService.cs`, `BillingDtos.cs` `[src: Features/Billing/]`
**Purpose:** Creating manual/auto-aggregated invoices, generating insured invoices via `sp_GenerateInsuredPatientInvoice`, applying insurance, adjusting line items, cancelling, and recording payments via `sp_RecordInvoicePayment`.
**Who can use it:** `Staff` (all endpoints); `Patient` (view own invoices + pay via `PatientPortalController`). `[src: Features/Billing/StaffBillingController.cs, Features/Patients/PatientsControllers.cs]`

#### Endpoints (`/api/v1/staff/invoices`)
| Method | Route | Request DTO | Response DTO | Tables / procs |
|---|---|---|---|---|
| GET | `/` | Query: `patientNationalId?`, `status?` | `IReadOnlyList<InvoiceDto>` | `Invoice`, `Invoice_Line_Item`, `Insurance_company` |
| GET | `/{invoiceId}` | — | `InvoiceDto` | `Invoice`, `Invoice_Line_Item` |
| POST | `/` | `CreateInvoiceRequest` | `InvoiceDto` (201) | `Invoice`, `Invoice_Line_Item` |
| POST | `/generate-insured` | `GenerateInsuredInvoiceRequest` | `InvoiceDto` (201) | `sp_GenerateInsuredPatientInvoice` |
| POST | `/{invoiceId}/apply-insurance` | — | `InvoiceDto` | `Invoice`, `Patient`, `Insurance_company` |
| PATCH | `/{invoiceId}/status` | `UpdateInvoiceStatusRequest` | `InvoiceDto` | `Invoice` |
| PUT | `/{invoiceId}` | `AdjustInvoiceRequest` | `InvoiceDto` | `Invoice`, `Invoice_Line_Item` |
| POST | `/{invoiceId}/cancel` | — | `InvoiceDto` | `Invoice` |
| POST | `/{invoiceId}/pay` | `RecordPaymentRequest` | `InvoiceDto` | `sp_RecordInvoicePayment` |

#### Total & Discount Computation
- `Invoice` has no stored total/discount columns; `BillingService.MapInvoiceDto` computes `Subtotal = SUM(Quantity * UnitPrice)`, `DiscountAmount = Clamp(Min(Round(Subtotal * DiscountPercentage / 100, 2), CoverageLimit), 0, Subtotal)` when `Company` is linked, and `TotalAmount = Subtotal - DiscountAmount`. `[src: Features/Billing/BillingService.cs#MapInvoiceDto]`

---

### 7.10 Insurance Companies (`Features/Insurance/`)   STATUS: DOCUMENTED
**Files:** `InsuranceCompaniesController.cs`, `InsuranceCompanyService.cs`, `InsuranceCompanyDtos.cs` `[src: Features/Insurance/]`
**Purpose:** Partner insurance company directory and Admin CRUD.
**Who can use it:** `Admin,Staff` for GET; `Admin` for POST/PUT/DELETE. `[src: Features/Insurance/InsuranceCompaniesController.cs]`

#### Endpoints (`/api/v1/insurance-companies`)
- `GET /` (`InsuranceCompanyQuery` → `PagedResponse<InsuranceCompanyDto>`), `GET /{companyId}` (`InsuranceCompanyDto`), `POST /` (`CreateInsuranceCompanyRequest` → 201), `PUT /{companyId}` (`UpdateInsuranceCompanyRequest`), `DELETE /{companyId}` (blocked if referenced by `Patient` or `Invoice`). `[src: Features/Insurance/InsuranceCompanyService.cs]`

---

### 7.11 Operating Rooms (`Features/OperatingRooms/`)   STATUS: DOCUMENTED
**Files:** `OperatingRoomsController.cs`, `OperatingRoomService.cs`, `OperatingRoomDtos.cs` `[src: Features/OperatingRooms/]`
**Purpose:** Operating room directory and Admin CRUD/status management.
**Who can use it:** `Admin,Doctor,Staff` for GET; `Admin` for POST/PUT/PATCH/DELETE. `[src: Features/OperatingRooms/OperatingRoomsController.cs]`

#### Endpoints (`/api/v1/operating-rooms`)
- `GET /` (filters: `deptId?`, `status?`, `floor?`, `search?` → `IReadOnlyList<OperatingRoomDto>`), `GET /{orId:int}`, `POST /` (`CreateOperatingRoomRequest` → 201), `PUT /{orId:int}`, `PATCH /{orId:int}/status` (`UpdateOperatingRoomStatusRequest`), `DELETE /{orId:int}` (blocked if surgeries exist).
- Allowed `OR_Status`: `Available`, `Occupied`, `Maintenance`, `Out of Service`. OR/surgery overlap is enforced in `DoctorService.ValidateSurgerySlotAsync`. `[src: Features/OperatingRooms/OperatingRoomService.cs, Features/Doctors/DoctorService.cs]`

---

### 7.12 Diagnostic Tests (`Features/DiagnosticTests/`)   STATUS: DOCUMENTED
**Files:** `DiagnosticTestsController.cs`, `DiagnosticTestService.cs`, `DiagnosticTestDtos.cs` `[src: Features/DiagnosticTests/]`
**Purpose:** Master catalog of diagnostic tests.
**Who can use it:** `Admin,Doctor,Staff` for GET; `Admin` for POST/PUT/DELETE. `[src: Features/DiagnosticTests/DiagnosticTestsController.cs]`

#### Endpoints (`/api/v1/diagnostic-tests`)
- `GET /` (`DiagnosticTestQuery` → `PagedResponse<DiagnosticTestDto>`), `GET /{testId}`, `POST /` (`CreateDiagnosticTestRequest` → 201), `PUT /{testId}` (`UpdateDiagnosticTestRequest`), `DELETE /{testId}` (blocked if referenced by `Test_order`). `[src: Features/DiagnosticTests/DiagnosticTestService.cs]`

---

### 7.13 Emergency & Ambulance Dispatch (`Features/Emergency/`)   STATUS: DOCUMENTED
**Files:** `StaffEmergencyController.cs`, `EmergencyDispatchService.cs`, `EmergencyDispatchDtos.cs` `[src: Features/Emergency/]`
**Purpose:** Staff monitoring of active clinical alerts, manual ambulance dispatch, dispatch status/GPS updates, and linking ambulance arrivals to new or existing inpatient admissions.
**Who can use it:** `Staff`. `[src: Features/Emergency/StaffEmergencyController.cs]`

#### Endpoints (`/api/v1/staff/emergency`)
- `GET /alerts` (`severity?`, `includeResolved=false` → `IReadOnlyList<ClinicalAlertDto>`)
- `GET /dispatches` (`status?` → `IReadOnlyList<EmergencyAmbulanceDispatchDto>`)
- `POST /dispatches` (`DispatchAmbulanceRequest` → `EmergencyAmbulanceDispatchDto` 201)
- `PATCH /dispatches/{dispatchId:long}/status` (`UpdateAmbulanceDispatchRequest` → `EmergencyAmbulanceDispatchDto`)
- `POST /dispatches/{dispatchId:long}/link-admission` (`LinkDispatchToAdmissionRequest` → `EmergencyAdmissionDto` 201)
- Allowed `DispatchStatus`: `Dispatched`, `EnRoute`, `OnScene`, `Transporting`, `Arrived`, `Completed`, `Cancelled`. `[src: Features/Emergency/EmergencyDispatchService.cs]`

---

### 7.14 Wearables, Telemetry & Clinical Alerts (`Features/Wearables/`)   STATUS: DOCUMENTED
**Files:** `WearablesControllers.cs` (`StaffWearablesController`, `TelemetryController`), `WearableTelemetryService.cs`, `WearableTelemetryDtos.cs`, `TelemetryHelpers.cs` (`TelemetryAnomalyHelper`, `ClinicalAlertMapper`) `[src: Features/Wearables/]`
**Purpose:** Wearable device registration, assignment/return, battery/health monitoring, telemetry stream viewing, and telemetry ingestion via `sp_ProcessTelemetryAndEmergencyResponse`.
**Who can use it:** `Staff` for `/api/v1/staff/wearables/*`; `Staff,Doctor,Admin` for `/api/v1/telemetry/process`. `[src: Features/Wearables/WearablesControllers.cs]`

#### Endpoints
- `POST /api/v1/staff/wearables` (`RegisterWearableDeviceRequest` → `WearableDeviceDto` 201; `DeviceId` is auto-generated via `MAX(Device_ID) + 1`) `[src: Features/Wearables/WearableTelemetryService.cs#RegisterDeviceAsync]`
- `PUT /api/v1/staff/wearables/{deviceId:long}` (`UpdateWearableDeviceRequest` → `WearableDeviceDto`)
- `POST /api/v1/staff/wearables/{deviceId:long}/assign` (`AssignWearableDeviceRequest` → `{ message }`)
- `POST /api/v1/staff/wearables/{deviceId:long}/return` (`ReturnWearableDeviceRequest` → `{ message }`)
- `GET /api/v1/staff/wearables/health` (`status?`, `lowBatteryOnly=false`, `lowBatteryThreshold=20`, `assignedOnly=false` → `IReadOnlyList<WearableHealthSummaryDto>`)
- `GET /api/v1/staff/wearables/telemetry` (`deviceId?`, `patientNationalId?`, `from?`, `to?`, `limit=100` → `IReadOnlyList<StaffTelemetryStreamDto>`)
- `POST /api/v1/telemetry/process` (`IngestTelemetryRequest` → `ProcessTelemetryResponseDto` 201 via `sp_ProcessTelemetryAndEmergencyResponse`)
- Anomaly scoring in `TelemetryAnomalyHelper` matches `sp_ProcessTelemetryAndEmergencyResponse` 100% (see Section 5.5). `[src: Features/Wearables/TelemetryHelpers.cs]`

---

### 7.15 Reports (`Features/Reports/`)   STATUS: DOCUMENTED
**Files:** `ReportsController.cs`, `OperationalReportService.cs`, `ReportDtos.cs` `[src: Features/Reports/]`
**Purpose:** Admin-only hospital-wide operational analytics across staffing, shift coverage, OR utilization, wearable inventory, billing totals, and unresolved clinical alerts.
**Who can use it:** `Admin`. `[src: Features/Reports/ReportsController.cs]`

#### Endpoints (`/api/v1/reports`)
- `GET /operational-summary` (`fromDate?`, `toDate?` → `HospitalOperationalSummaryDto`)
- `GET /department-staffing` (`DepartmentStaffingReportDto`)
- `GET /shift-coverage` (`fromDate?`, `toDate?` → `ShiftCoverageReportDto`)
- `GET /operating-room-utilization` (`fromDate?`, `toDate?` → `OperatingRoomUtilizationReportDto`)
- `GET /wearable-inventory` (`WearableInventoryReportDto`)
- `GET /billing-totals` (`fromDate?`, `toDate?` → `BillingTotalsReportDto`)
- `GET /unresolved-alerts` (`UnresolvedClinicalAlertsReportDto`)

---

### 7.16 Profile Pictures (`Features/ProfilePictures/`)   STATUS: DOCUMENTED
**Files:** `ProfilePicturesController.cs`, `ProfilePictureService.cs`, `ProfilePictureDtos.cs` `[src: Features/ProfilePictures/]`
**Purpose:** Upload (auto center-crop, resize, strip metadata, JPEG-compress), serve (with role-based privacy), and delete profile pictures for any logged-in user. Default avatars are handled on the frontend when `HasCustomPicture` is `false` or `GET` returns `404`. `[src: Features/ProfilePictures/ProfilePictureService.cs]`
**Who can use it:** `Patient,Staff,Doctor,Admin` on all 5 routes. `[src: Features/ProfilePictures/ProfilePicturesController.cs]`

#### Endpoints (`/api/v1/profile-picture`)
| Method | Route | Roles | Request | Response | Errors |
|---|---|---|---|---|---|
| GET | `/api/v1/profile-picture/me/info` | Patient, Staff, Doctor, Admin | — | `200 ProfilePictureInfoResponse { HasCustomPicture, Url }` | 401 |
| GET | `/api/v1/profile-picture/me` | Patient, Staff, Doctor, Admin | — | `200` custom JPEG bytes | 401, 404 (no custom picture) |
| GET | `/api/v1/profile-picture/{nationalId}` | Patient, Staff, Doctor, Admin | — | `200` custom JPEG bytes | 401, 403, 404 |
| PUT | `/api/v1/profile-picture/me` | Patient, Staff, Doctor, Admin | `multipart/form-data` (`file`) | `200 ProfilePictureInfoResponse` | 400, 401 |
| DELETE | `/api/v1/profile-picture/me` | Patient, Staff, Doctor, Admin | — | `200 { message }` (idempotent) | 401 |

#### Viewing Rule, Upload Pipeline, Storage & Security Headers
- **Viewing rule (`GET /{nationalId}`):** `Staff`, `Doctor`, and `Admin` may view anyone's picture; a caller with only `Patient` may view **their own** picture or any person with a `Doctor` row, otherwise `403`. `[src: Features/ProfilePictures/ProfilePictureService.cs#GetPictureAsync, db: Doctor]`
- **Upload pipeline (`SetAsync`):**
  1. Reject empty or `> MaxUploadBytes` (`1,048,576` bytes / 1 MiB); controller enforces `[RequestSizeLimit(1048576 + 65536)]`. `[src: Features/ProfilePictures/ProfilePictureService.cs#SetAsync, ProfilePicturesController.cs]`
  2. Identify format via `Image.IdentifyAsync` (content-based, never extension/Content-Type): only JPEG, PNG, WebP, GIF, BMP allowed (SVG rejected with 400); width/height must be in `[64, 6000]` px. `[src: Features/ProfilePictures/ProfilePictureService.cs#SetAsync]`
  3. Decode, take first frame only for animated GIF, `AutoOrient`, flatten transparency over white, center-crop (`ResizeMode.Crop`) to `256x256` px, strip EXIF/IPTC/XMP/ICC metadata. `[src: Features/ProfilePictures/ProfilePictureService.cs#SetAsync]`
  4. Re-encode as JPEG starting at quality `80`, stepping down by `10` to floor `50` until `<= MaxStoredBytes` (`102,400` bytes). `[src: Features/ProfilePictures/ProfilePictureService.cs#SetAsync]`
  5. File name = `Guid.NewGuid().ToString("N") + ".jpg"` (36 chars, `^[0-9a-f]{32}\.jpg$`). Write new file → `SaveChangesAsync` (`Person.Profile_pic`) → delete old file (if DB save fails, delete new file; if old-file delete fails, log warning and succeed). `[src: Features/ProfilePictures/ProfilePictureService.cs#SetAsync]`
- **Storage & frontend defaults:** Custom JPEGs live in `MediTrack/Storage/ProfilePictures/` (outside `wwwroot`, gitignored). When `Person.Profile_pic` is NULL, invalid, or missing on disk, `GET` returns `404` and the frontend renders its bundled default avatar. `[src: Features/ProfilePictures/ProfilePictureService.cs#GetPictureAsync]`
- **Headers & frontend note:** GET responses set `Cache-Control: private, no-cache`, `ETag`, and `X-Content-Type-Options: nosniff`. Because `<img src>` cannot send `Authorization: Bearer`, the frontend must fetch with the JWT header and bind a blob URL (only when `HasCustomPicture` is `true`). `[src: Features/ProfilePictures/ProfilePicturesController.cs#ServePicture]`

---

### 7.17 Admin Statistics (`Features/Statistics/`)   STATUS: DOCUMENTED
**Files:** `AdminStatisticsController.cs`, `ManagerialStatisticsService.cs`, `DetailedStatisticsService.cs`, `StatisticsDtos.cs` `[src: Features/Statistics/]`
**Purpose:** Live, read-only SQL-aggregated reporting facility for the Admin GUI: 10 managerial numeric reports, 5 detailed tabular reports (+ D1 drill-down), and a static catalog endpoint. `[src: Features/Statistics/]`
**Who can use it:** `Admin` only (`[Authorize(Roles = MediTrackConstants.Roles.Admin)]`). `[src: Features/Statistics/AdminStatisticsController.cs]`

#### Common Rules & Query Behavior
- **Read-only SQL aggregation:** Uses `AsNoTracking()`, `GroupBy`/`Select` (via `GroupCountsAsync` anonymous projections before mapping to `NamedCountItem`), and `EF.Functions.DateDiff*`; returns `null` for min/max/avg on empty sets and `null` for rates when denominator is 0 (0–100 rounded to 2 decimals). `[src: Features/Statistics/ManagerialStatisticsService.cs]`
- **Cancelled spelling rule:** Counts both `Cancelled` and `Canceled` for appointments and surgeries. `[src: Features/Statistics/ManagerialStatisticsService.cs, DetailedStatisticsService.cs]`
- **Account state expressions:** Active = `EmailConfirmed`; Pending confirmation = `PasswordHash != null && !EmailConfirmed`; Deactivated = `PasswordHash == null && !EmailConfirmed`. `[src: Features/Statistics/ManagerialStatisticsService.cs, DetailedStatisticsService.cs]`
- **Gross billing rule:** `Invoice` has no stored total/discount columns, so all billing metrics compute `Gross = SUM(Quantity * UnitPrice)` over `Invoice_Line_Item` before insurance discount; `GrossCollected` sums `Paid` invoices, and `GrossOutstanding` sums statuses other than `Paid` and `Cancelled` (see Open Questions in `REFACTOR_LOG.md` regarding `Settled`). `[src: Features/Statistics/ManagerialStatisticsService.cs#GetBillingAsync, db: Invoice, Invoice_Line_Item]`
- **Detailed query & envelope:** `DetailedReportQuery(Page=1, PageSize=20, SortBy?, SortDir?, FromDate?, ToDate?)` wrapped in `DetailedReportResponse<TRow>(Title, GroupBy, SortBy, SortDir, GeneratedAtUtc, FromDate, ToDate, Data, Totals)`. `SortBy` is validated case-insensitively against a per-report property whitelist (`400` with allowed values otherwise); `groupBy` on D4/D5 is also validated (`400`); `toDate < fromDate` returns `400`. `[src: Features/Statistics/DetailedStatisticsService.cs]`

#### Endpoints (`/api/v1/admin/statistics`)
| ID | Method | Route | Query Params | Response DTO |
|---|---|---|---|---|
| Catalog | GET | `/api/v1/admin/statistics/catalog` | — | `IReadOnlyList<StatisticsCatalogItem>` (includes `SuggestedWidget` and `SupportedFilters`) |
| M1 | GET | `/api/v1/admin/statistics/managerial/workforce` | — | `WorkforceStatisticsResponse` |
| M2 | GET | `/api/v1/admin/statistics/managerial/salaries` | — | `SalaryStatisticsResponse` |
| M3 | GET | `/api/v1/admin/statistics/managerial/patients` | — | `PatientStatisticsResponse` |
| M4 | GET | `/api/v1/admin/statistics/managerial/appointments` | `fromDate?`, `toDate?` | `AppointmentStatisticsResponse` |
| M5 | GET | `/api/v1/admin/statistics/managerial/billing` | `fromDate?`, `toDate?` | `BillingStatisticsResponse` |
| M6 | GET | `/api/v1/admin/statistics/managerial/admissions` | `fromDate?`, `toDate?` | `AdmissionStatisticsResponse` |
| M7 | GET | `/api/v1/admin/statistics/managerial/surgeries` | `fromDate?`, `toDate?` | `SurgeryStatisticsResponse` |
| M8 | GET | `/api/v1/admin/statistics/managerial/pharmacy-and-lab` | `fromDate?`, `toDate?` | `PharmacyAndLabStatisticsResponse` |
| M9 | GET | `/api/v1/admin/statistics/managerial/emergency-telemetry` | `fromDate?`, `toDate?` | `EmergencyTelemetryStatisticsResponse` |
| M10 | GET | `/api/v1/admin/statistics/managerial/facilities` | — | `FacilityStatisticsResponse` |
| D1 | GET | `/api/v1/admin/statistics/detailed/admins-created-by-admin` | `DetailedReportQuery`, `search?` | `DetailedReportResponse<AdminsCreatedByAdminRow>` |
| D1a | GET | `/api/v1/admin/statistics/detailed/admins-created-by-admin/{adminNationalId}` | `DetailedReportQuery` | `DetailedReportResponse<CreatedAdminDetailRow>` |
| D2 | GET | `/api/v1/admin/statistics/detailed/department-workload` | `DetailedReportQuery`, `minEmployees?`, `search?` | `DetailedReportResponse<DepartmentWorkloadRow>` |
| D3 | GET | `/api/v1/admin/statistics/detailed/doctor-performance` | `DetailedReportQuery`, `deptId?`, `specialization?`, `search?` | `DetailedReportResponse<DoctorPerformanceRow>` |
| D4 | GET | `/api/v1/admin/statistics/detailed/appointments-over-time` | `DetailedReportQuery`, `groupBy?`, `deptId?`, `doctorNationalId?` | `DetailedReportResponse<AppointmentsOverTimeRow>` |
| D5 | GET | `/api/v1/admin/statistics/detailed/billing-breakdown` | `DetailedReportQuery`, `groupBy?`, `status?` | `DetailedReportResponse<BillingBreakdownRow>` |

#### Report-by-Report Details
- **M1 `workforce`:** Tables `Employee`, `Doctor`, `Staff`, `Admin`, `Person_Auth`, `Patient`. Returns `TotalEmployees`, `DoctorsCount`, `StaffCount`, `AdminsCount`, `MultiRoleEmployees`, `ActiveAccounts`, `PendingConfirmationAccounts`, `DeactivatedAccounts`, `EmployeesWhoArePatients`, `EmployeesWithoutDepartment`. `[src: Features/Statistics/ManagerialStatisticsService.cs#GetWorkforceAsync]`
- **M2 `salaries`:** Tables `Employee`, `Doctor`, `Staff`, `Admin`. Returns `Overall`, `Doctors`, `Staff`, `Admins` (`Count`, `MinSalary`, `MaxSalary`, `AvgSalary`, `SumSalary`) and `ConsultationFee` (`Count`, `MinFee`, `MaxFee`, `AvgFee`). `[src: Features/Statistics/ManagerialStatisticsService.cs#GetSalariesAsync]`
- **M3 `patients`:** Tables `Patient`, `Person`, `Patient_Allergy`, `Device_Assignment`. Returns `TotalPatients`, `SelfRegisteredPatients` (`Registered_by` NULL), `StaffRegisteredPatients`, `InsuredPatients`, `UninsuredPatients`, `ExpiredInsurancePatients`, `PatientsWithAllergies`, `PatientsWithActiveWearable`, `MinAgeYears`, `MaxAgeYears`, `AvgAgeYears`, `CountsByGender`. `[src: Features/Statistics/ManagerialStatisticsService.cs#GetPatientsAsync]`
- **M4 `appointments`:** Table `Appointment` (filter `Appointment_date`). Returns `TotalAppointments`, `CountsByStatus`, `CompletionRatePct`, `CancellationRatePct`, `NoShowRatePct`, `DistinctPatients`, `DistinctDoctors`, `MinAppointmentsPerDoctor`, `MaxAppointmentsPerDoctor`, `AvgAppointmentsPerDoctor`, `AvgAppointmentsPerPatient`. `[src: Features/Statistics/ManagerialStatisticsService.cs#GetAppointmentsAsync]`
- **M5 `billing`:** Tables `Invoice`, `Invoice_Line_Item` (filter `Issue_date`). Returns `TotalInvoices`, `CountsByStatus`, `GrossTotal`, `MinGrossPerInvoice`, `MaxGrossInvoice`, `AvgGrossPerInvoice`, `GrossCollected`, `GrossOutstanding`, `InsuredInvoicesCount`, `MinDaysToPayment`, `MaxDaysToPayment`, `AvgDaysToPayment`. `[src: Features/Statistics/ManagerialStatisticsService.cs#GetBillingAsync]`
- **M6 `admissions`:** Table `Admission` (filter `Admission_date`). Returns `TotalAdmissions`, `ActiveAdmissions`, `DischargedAdmissions`, `ViaAmbulanceCount`, `MinLengthOfStayDays`, `MaxLengthOfStayDays`, `AvgLengthOfStayDays`, `CurrentlyOccupiedBeds`, `AvgAdmissionsPerPatient`. `[src: Features/Statistics/ManagerialStatisticsService.cs#GetAdmissionsAsync]`
- **M7 `surgeries`:** Tables `Surgery`, `Operating_room` (filter `Start_datetime`). Returns `TotalSurgeries`, `CountsByStatus`, `CancellationRatePct`, `MinDurationMinutes`, `MaxDurationMinutes`, `AvgDurationMinutes`, `DistinctDoctors`, `DistinctPatients`, `DistinctOperatingRoomsUsed`, `AvgSurgeriesPerOperatingRoom` (over all ORs). `[src: Features/Statistics/ManagerialStatisticsService.cs#GetSurgeriesAsync]`
- **M8 `pharmacy-and-lab`:** Tables `Prescription`, `Medical_record` (filter `Record_date`), `Test_order` (filter `Order_date`), `Diagnostic_test`. Returns prescription counts/dispensed rate/quantity bounds, test order counts/completion rate/`TurnaroundHours` (`Result_upload_date - Order_date`), and catalog `Count`/`Price` min/max/avg. `[src: Features/Statistics/ManagerialStatisticsService.cs#GetPharmacyAndLabAsync]`
- **M9 `emergency-telemetry`:** Tables `Telemetry_reading` (`Reading_time`), `Clinical_alert` (`Triggered_at`), `Ambulance_Dispatch` (`Dispatch_time`). Returns readings count, HR/SpO2 min/max/avg, alerts by severity/status, `OpenAlertsCount`, ack latency minutes (`Ack_time - Triggered_at`), dispatches by status, and `AvgAlertToDispatchMinutes`. `[src: Features/Statistics/ManagerialStatisticsService.cs#GetEmergencyTelemetryAsync]`
- **M10 `facilities`:** Tables `Department`, `Employee`, `Operating_room`, `Wearable_Device`, `Insurance_company`, `Patient`. Returns department count/headcount bounds/empty departments, ORs by status, wearables by status, battery min/max/avg, `LowBatteryWearablesCount` (`< 20`), insurance count, discount%/coverage bounds, and `MaxPatientsOnSingleInsuranceCompany`. `[src: Features/Statistics/ManagerialStatisticsService.cs#GetFacilitiesAsync]`
- **D1 `admins-created-by-admin` (+ `{adminNationalId}` drill-down):** Groups `Admin` by `Created_By` (NULL → `"Unknown / system (first admin or legacy)"`). Default sort `AdminsCreated desc`; drill-down default sort `HireDate desc`. Covers admins only (Doctors/Staff have no creator column). `[src: Features/Statistics/DetailedStatisticsService.cs#GetAdminsCreatedByAdminAsync]`
- **D2 `department-workload`:** Per-department staffing (`Employees`, `Doctors`, `Staff`, `AvgSalary`), `OperatingRooms`, `Surgeries`, `Appointments`, `ActiveAdmissions`. Default sort `Employees desc`. `[src: Features/Statistics/DetailedStatisticsService.cs#GetDepartmentWorkloadAsync]`
- **D3 `doctor-performance`:** Per-doctor `Appointments` (date-filtered), `Completed`, `Cancelled`, `NoShow`, `CompletionRatePct`, `DistinctPatients`, `Surgeries`, `MedicalRecords`, `Prescriptions`, `EstimatedRevenue` (`Completed * ConsultationFee`). Default sort `Completed desc`. `[src: Features/Statistics/DetailedStatisticsService.cs#GetDoctorPerformanceAsync]`
- **D4 `appointments-over-time`:** `groupBy=day|week|month` (default `month`; week starts Monday). Defaults to last 12 months, rejects >3 years with 400. Default sort `Period desc`. `[src: Features/Statistics/DetailedStatisticsService.cs#GetAppointmentsOverTimeAsync]`
- **D5 `billing-breakdown`:** `groupBy=company|status|month` (default `company`; null `Company_id` → `"Self-pay"`). Default sort `GrossBilled desc`. `[src: Features/Statistics/DetailedStatisticsService.cs#GetBillingBreakdownAsync]`
- **Report filter support (`SupportedFilters` in `/catalog`):**
  - `M1`, `M2`, `M3`, `M10`: `[]` (zero query parameters).
  - `M4`–`M9`: `["fromDate", "toDate"]`.
  - `D1`: `["page", "pageSize", "sortBy", "sortDir", "search"]`.
  - `D2`: `["page", "pageSize", "sortBy", "sortDir", "minEmployees", "search"]`.
  - `D3`: `["page", "pageSize", "sortBy", "sortDir", "fromDate", "toDate", "deptId", "specialization", "search"]`.
  - `D4`: `["page", "pageSize", "sortBy", "sortDir", "fromDate", "toDate", "groupBy", "deptId", "doctorNationalId"]`.
  - `D5`: `["page", "pageSize", "sortBy", "sortDir", "fromDate", "toDate", "groupBy", "status"]`. `[src: Features/Statistics/AdminStatisticsController.cs#CatalogItems]`

---

### 7.18 Public Catalog (`Features/Public/`)   STATUS: DOCUMENTED
**Files:** `PublicController.cs`, `PublicCatalogService.cs`, `PublicDtos.cs` `[src: Features/Public/]`
**Purpose:** Anonymous read-only endpoints for the unregistered home page (`/`) and specialty showcase without requiring login.
**Who can use it:** Public (`[AllowAnonymous]`). `[src: Features/Public/PublicController.cs]`

#### Endpoints (`/api/v1/public`)
| Method | Route | Query Params | Response DTO | Tables |
|---|---|---|---|---|
| GET | `/api/v1/public/doctors` | `specialization?`, `deptId?`, `departmentName?`, `minFee?`, `maxFee?`, `search?` | `IReadOnlyList<PublicDoctorDto>` | `Doctor`, `Employee`, `Person`, `Person_Auth`, `Department` |
| GET | `/api/v1/public/departments` | `search?` | `IReadOnlyList<PublicDepartmentDto>` | `Department`, `Doctor`, `Employee`, `Operating_room` |
| GET | `/api/v1/public/specialties` | — | `IReadOnlyList<PublicSpecialtyDto>` | `Doctor`, `Person_Auth` |

#### DTOs & Filtering Rules
- **`PublicDoctorDto`:** `NationalId`, `FullName`, `Specialization`, `ConsultationFee`, `DeptId`, `DeptName`, `Building`, `Floor`, `DepartmentPhone`, `HasCustomPicture`. Excludes deactivated doctors (`PasswordHash == null && !EmailConfirmed`); returns `400` if `minFee > maxFee`. `[src: Features/Public/PublicDtos.cs, Features/Public/PublicCatalogService.cs#GetDoctorsAsync]`
- **`PublicDepartmentDto`:** `DeptId`, `DeptName`, `Building`, `Floor`, `PhoneNo`, `HeadName`, `DoctorsCount`, `OperatingRoomsCount`. `[src: Features/Public/PublicDtos.cs, Features/Public/PublicCatalogService.cs#GetDepartmentsAsync]`
- **`PublicSpecialtyDto`:** `Specialization`, `DoctorsCount` (active doctors grouped by `Specialization`, ordered by count desc then name). `[src: Features/Public/PublicDtos.cs, Features/Public/PublicCatalogService.cs#GetSpecialtiesAsync]`

---

## 8. Complete route table

| Controller | Method | Route | Roles | Action |
|---|---|---|---|---|
| `Program.cs` (Minimal API) | POST | `/api/v1/auth/dev-sign-in-admin` | AllowAnonymous (Dev only) | Dev admin creation & sign-in |
| `AuthController` | POST | `/api/v1/auth/signup` | AllowAnonymous | `Signup` |
| `AuthController` | POST | `/api/v1/auth/register-patient` | Authorize | `RegisterPatient` |
| `AuthController` | POST | `/api/v1/auth/admin/employees` | Admin | `CreateEmployeeByAdmin` |
| `AuthController` | PUT | `/api/v1/auth/admin/employees/{nationalId}/promote-admin` | Admin | `PromoteToAdmin` |
| `AuthController` | POST | `/api/v1/auth/confirm-email` | AllowAnonymous | `ConfirmEmail` |
| `AuthController` | POST | `/api/v1/auth/resend-confirmation` | AllowAnonymous | `Resend` |
| `AuthController` | POST | `/api/v1/auth/login` | AllowAnonymous | `Login` |
| `AuthController` | POST | `/api/v1/auth/refresh` | AllowAnonymous | `Refresh` |
| `AuthController` | POST | `/api/v1/auth/logout` | AllowAnonymous | `Logout` |
| `AuthController` | POST | `/api/v1/auth/switch-mode` | Authorize (any) | `SwitchMode` |
| `AuthController` | POST | `/api/v1/auth/forgot-password` | AllowAnonymous | `Forgot` |
| `AuthController` | POST | `/api/v1/auth/reset-password` | AllowAnonymous | `Reset` |
| `ProfileController` | GET | `/api/v1/profile/me` | Admin, Staff | `GetMyProfile` |
| `ProfileController` | GET | `/api/v1/profile/me/shifts` | Admin, Staff | `GetMyShifts` |
| `ProfileController` | PUT | `/api/v1/profile/me/contact` | Admin, Staff | `UpdateMyContact` |
| `ProfileController` | PUT | `/api/v1/profile/me/password` | Admin, Staff | `ChangeMyPassword` |
| `AdminEmployeesController` | GET | `/api/v1/admin/employees` | Admin | `SearchDirectory` |
| `AdminEmployeesController` | GET | `/api/v1/admin/employees/{nationalId}` | Admin | `GetByNationalId` |
| `AdminEmployeesController` | POST | `/api/v1/admin/employees/admins` | Admin | `CreateAdmin` |
| `AdminEmployeesController` | POST | `/api/v1/admin/employees/doctors` | Admin | `CreateDoctor` |
| `AdminEmployeesController` | POST | `/api/v1/admin/employees/staff` | Admin | `CreateStaff` |
| `AdminEmployeesController` | PUT | `/api/v1/admin/employees/{nationalId}` | Admin | `UpdateEmployee` |
| `AdminEmployeesController` | PUT | `/api/v1/admin/employees/{nationalId}/department` | Admin | `AssignOrTransferDepartment` |
| `AdminEmployeesController` | PUT | `/api/v1/admin/employees/{nationalId}/promote-admin` | Admin | `PromoteToAdmin` |
| `AdminEmployeesController` | DELETE | `/api/v1/admin/employees/{nationalId}/admin-role` | Admin | `RevokeAdminRole` |
| `AdminEmployeesController` | PATCH | `/api/v1/admin/employees/{nationalId}/deactivate` | Admin | `Deactivate` |
| `AdminEmployeesController` | PATCH | `/api/v1/admin/employees/{nationalId}/reactivate` | Admin | `Reactivate` |
| `PatientsController` | GET | `/api/v1/patient/doctors` | Patient | `SearchDoctors` |
| `PatientsController` | POST | `/api/v1/patient/appointments` | Patient | `BookAppointment` |
| `PatientsController` | GET | `/api/v1/patient/appointments` | Patient | `GetAppointments` |
| `PatientsController` | PUT | `/api/v1/patient/appointments/{appointmentId:long}/reschedule` | Patient | `RescheduleAppointment` |
| `PatientsController` | PATCH | `/api/v1/patient/appointments/{appointmentId:long}/cancel` | Patient | `CancelAppointment` |
| `PatientsController` | GET | `/api/v1/patient/medical-records` | Patient | `GetMedicalRecords` |
| `PatientsController` | GET | `/api/v1/patient/vital-signs` | Patient | `GetVitalSigns` |
| `PatientsController` | GET | `/api/v1/patient/test-orders` | Patient | `GetTestOrders` |
| `PatientsController` | GET | `/api/v1/patient/prescriptions` | Patient | `GetPrescriptions` |
| `PatientPortalController` | GET | `/api/v1/patient/profile/contact` | Patient | `GetContactProfile` |
| `PatientPortalController` | PUT | `/api/v1/patient/profile/contact` | Patient | `UpdateContactProfile` |
| `PatientPortalController` | POST | `/api/v1/patient/profile/change-password` | Patient | `ChangePassword` |
| `PatientPortalController` | GET | `/api/v1/patient/profile/medical-info` | Patient | `GetMedicalInfo` |
| `PatientPortalController` | PUT | `/api/v1/patient/profile/emergency-contact` | Patient | `UpdateEmergencyContact` |
| `PatientPortalController` | GET | `/api/v1/patient/insurance` | Patient | `GetInsurance` |
| `PatientPortalController` | GET | `/api/v1/patient/admissions` | Patient | `GetAdmissions` |
| `PatientPortalController` | GET | `/api/v1/patient/surgeries` | Patient | `GetSurgeries` |
| `PatientPortalController` | GET | `/api/v1/patient/wearable` | Patient | `GetWearableAndTelemetry` |
| `PatientPortalController` | GET | `/api/v1/patient/alerts` | Patient | `GetAlerts` |
| `PatientPortalController` | GET | `/api/v1/patient/invoices` | Patient | `GetInvoices` |
| `PatientPortalController` | GET | `/api/v1/patient/invoices/{invoiceId}` | Patient | `GetInvoice` |
| `PatientPortalController` | POST | `/api/v1/patient/invoices/{invoiceId}/pay` | Patient | `PayInvoice` |
| `StaffPatientsController` | POST | `/api/v1/staff/patients` | Staff | `RegisterPatient` |
| `StaffPatientsController` | POST | `/api/v1/staff/patients/link-employee` | Staff | `LinkEmployeeAsPatient` |
| `StaffPatientsController` | GET | `/api/v1/staff/patients/insurance-companies` | Staff | `GetInsuranceCompanies` |
| `StaffPatientsController` | GET | `/api/v1/staff/patients/{nationalId}` | Staff | `GetPatient` |
| `StaffPatientsController` | PUT | `/api/v1/staff/patients/{nationalId}` | Staff | `UpdatePatient` |
| `StaffPatientsController` | PUT | `/api/v1/staff/patients/{nationalId}/insurance` | Staff | `UpdatePatientInsurance` |
| `DoctorsController` | GET | `/api/v1/doctor/profile` | Doctor | `GetProfile` |
| `DoctorsController` | PUT | `/api/v1/doctor/profile/contact` | Doctor | `UpdateContact` |
| `DoctorsController` | PUT | `/api/v1/doctor/profile/password` | Doctor | `ChangePassword` |
| `DoctorsController` | GET | `/api/v1/doctor/department-head/overview` | Doctor | `GetDepartmentHeadOverview` |
| `DoctorsController` | GET | `/api/v1/doctor/appointments` | Doctor | `GetAppointments` |
| `DoctorsController` | POST | `/api/v1/doctor/appointments` | Doctor | `BookFollowUpAppointment` |
| `DoctorsController` | PUT | `/api/v1/doctor/appointments/{appointmentId:long}/reschedule` | Doctor | `RescheduleAppointment` |
| `DoctorsController` | PATCH | `/api/v1/doctor/appointments/{appointmentId:long}/status` | Doctor | `UpdateAppointmentStatus` |
| `DoctorsController` | GET | `/api/v1/doctor/patients` | Doctor | `SearchPatients` |
| `DoctorsController` | GET | `/api/v1/doctor/patients/{patientNationalId}` | Doctor | `GetPatientProfile` |
| `DoctorsController` | GET | `/api/v1/doctor/patients/{patientNationalId}/vital-signs` | Doctor | `GetPatientVitalSigns` |
| `DoctorsController` | POST | `/api/v1/doctor/medical-records` | Doctor | `CreateMedicalRecord` |
| `DoctorsController` | PUT | `/api/v1/doctor/medical-records/{recordId}` | Doctor | `UpdateMedicalRecord` |
| `DoctorsController` | GET | `/api/v1/doctor/diagnostic-tests` | Doctor | `GetDiagnosticTests` |
| `DoctorsController` | POST | `/api/v1/doctor/medical-records/{recordId}/test-orders` | Doctor | `CreateTestOrder` |
| `DoctorsController` | PATCH | `/api/v1/doctor/medical-records/{recordId}/test-orders/{orderNo}/cancel` | Doctor | `CancelTestOrder` |
| `DoctorsController` | GET | `/api/v1/doctor/patients/{patientNationalId}/test-results` | Doctor | `GetPatientTestResults` |
| `DoctorsController` | GET | `/api/v1/doctor/medical-records/{recordId}/test-results` | Doctor | `GetRecordTestResults` |
| `DoctorsController` | POST | `/api/v1/doctor/medical-records/{recordId}/prescriptions` | Doctor | `CreatePrescription` |
| `DoctorsController` | PUT | `/api/v1/doctor/medical-records/{recordId}/prescriptions/{prescriptionNo}` | Doctor | `UpdatePrescription` |
| `DoctorsController` | PATCH | `/api/v1/doctor/medical-records/{recordId}/prescriptions/{prescriptionNo}/cancel` | Doctor | `CancelPrescription` |
| `DoctorsController` | GET | `/api/v1/doctor/ambulance-dispatches` | Doctor | `GetAmbulanceDispatches` |
| `DoctorsController` | GET | `/api/v1/doctor/admissions` | Doctor | `GetAdmissions` |
| `DoctorsController` | GET | `/api/v1/doctor/admissions/{admissionId}` | Doctor | `GetAdmission` |
| `DoctorsController` | POST | `/api/v1/doctor/admissions` | Doctor | `CreateAdmission` |
| `DoctorsController` | PATCH | `/api/v1/doctor/admissions/{admissionId}` | Doctor | `UpdateAdmission` |
| `DoctorsController` | POST | `/api/v1/doctor/admissions/{admissionId}/discharge` | Doctor | `DischargeAdmission` |
| `DoctorsController` | GET | `/api/v1/doctor/operating-rooms/available` | Doctor | `GetAvailableOperatingRooms` |
| `DoctorsController` | GET | `/api/v1/doctor/surgeries` | Doctor | `GetSurgeries` |
| `DoctorsController` | POST | `/api/v1/doctor/surgeries` | Doctor | `BookSurgery` |
| `DoctorsController` | PATCH | `/api/v1/doctor/surgeries/{surgeryId:long}/status` | Doctor | `UpdateSurgeryStatus` |
| `DoctorsController` | PUT | `/api/v1/doctor/surgeries/{surgeryId:long}/reschedule` | Doctor | `RescheduleSurgery` |
| `DoctorsController` | GET | `/api/v1/doctor/telemetry` | Doctor | `GetMonitoredTelemetry` |
| `DoctorsController` | GET | `/api/v1/doctor/alerts` | Doctor | `GetClinicalAlerts` |
| `DoctorsController` | POST | `/api/v1/doctor/alerts/{alertId}/acknowledge` | Doctor | `AcknowledgeAlert` |
| `DoctorsController` | PATCH | `/api/v1/doctor/alerts/{alertId}/status` | Doctor | `UpdateAlertStatus` |
| `DoctorsController` | POST | `/api/v1/doctor/alerts/{alertId}/follow-up` | Doctor | `InitiateFollowUpCare` |
| `DoctorsController` | POST | `/api/v1/doctor/alerts/{alertId}/admit` | Doctor | `InitiateEmergencyAdmission` |
| `StaffController` | GET | `/api/v1/staff/beds/availability` | Staff | `GetBedAvailability` |
| `StaffController` | GET | `/api/v1/staff/admissions` | Staff | `GetAdmissions` |
| `StaffController` | PATCH | `/api/v1/staff/admissions/{admissionId}/bed` | Staff | `AssignOrTransferBed` |
| `StaffController` | POST | `/api/v1/staff/vital-signs` | Staff | `RecordVitalSigns` |
| `StaffController` | GET | `/api/v1/staff/patients` | Staff | `SearchPatients` |
| `StaffController` | GET | `/api/v1/staff/patients/{patientNationalId}/clinical-summary` | Staff | `GetClinicalSupportSummary` |
| `StaffController` | GET | `/api/v1/staff/test-orders/pending` | Staff | `GetPendingTestOrders` |
| `StaffController` | GET | `/api/v1/staff/test-orders` | Staff | `GetTestOrders` |
| `StaffController` | PATCH | `/api/v1/staff/test-orders/{recordId}/{orderNo}/status` | Staff | `UpdateTestOrderStatus` |
| `StaffController` | PUT | `/api/v1/staff/test-orders/{recordId}/{orderNo}/result` | Staff | `UploadTestResult` |
| `StaffController` | GET | `/api/v1/staff/prescriptions/active` | Staff | `GetActivePrescriptions` |
| `StaffController` | GET | `/api/v1/staff/patients/{patientNationalId}/allergies` | Staff | `GetPatientAllergies` |
| `StaffController` | POST | `/api/v1/staff/prescriptions/{recordId}/{prescriptionNo}/dispense` | Staff | `DispensePrescription` |
| `StaffController` | PATCH | `/api/v1/staff/prescriptions/{recordId}/{prescriptionNo}/status` | Staff | `UpdatePrescriptionStatus` |
| `StaffAppointmentsController` | GET | `/api/v1/staff/appointments` | Staff | `Search` |
| `StaffAppointmentsController` | GET | `/api/v1/staff/appointments/{appointmentId:long}` | Staff | `GetById` |
| `StaffAppointmentsController` | POST | `/api/v1/staff/appointments` | Staff | `Book` |
| `StaffAppointmentsController` | PUT | `/api/v1/staff/appointments/{appointmentId:long}/reschedule` | Staff | `Reschedule` |
| `StaffAppointmentsController` | PATCH | `/api/v1/staff/appointments/{appointmentId:long}/check-in` | Staff | `CheckIn` |
| `StaffAppointmentsController` | PATCH | `/api/v1/staff/appointments/{appointmentId:long}/cancel` | Staff | `Cancel` |
| `DepartmentsController` | GET | `/api/v1/departments` | Admin, Doctor, Staff | `GetAll` |
| `DepartmentsController` | GET | `/api/v1/departments/{deptId:int}` | Admin, Doctor, Staff | `GetById` |
| `DepartmentsController` | GET | `/api/v1/departments/{deptId:int}/employees` | Admin | `GetEmployees` |
| `DepartmentsController` | POST | `/api/v1/departments` | Admin | `Create` |
| `DepartmentsController` | PUT | `/api/v1/departments/{deptId:int}` | Admin | `Update` |
| `DepartmentsController` | PUT | `/api/v1/departments/{deptId:int}/head` | Admin | `AppointHeadDoctor` |
| `DepartmentsController` | PUT | `/api/v1/departments/{deptId:int}/employees/{nationalId}` | Admin | `AssignEmployee` |
| `DepartmentsController` | DELETE | `/api/v1/departments/{deptId:int}` | Admin | `Delete` |
| `DepartmentHeadShiftsController` | GET | `/api/v1/department-head/shifts` | Doctor (Dept Head) | `GetShifts` |
| `DepartmentHeadShiftsController` | GET | `/api/v1/department-head/shifts/logs` | Doctor (Dept Head) | `GetShiftLogs` |
| `DepartmentHeadShiftsController` | GET | `/api/v1/department-head/shifts/{shiftId:long}` | Doctor (Dept Head) | `GetById` |
| `DepartmentHeadShiftsController` | POST | `/api/v1/department-head/shifts` | Doctor (Dept Head) | `AssignShift` |
| `DepartmentHeadShiftsController` | PUT | `/api/v1/department-head/shifts/{shiftId:long}` | Doctor (Dept Head) | `UpdateOrReassign` |
| `DepartmentHeadShiftsController` | DELETE | `/api/v1/department-head/shifts/{shiftId:long}` | Doctor (Dept Head) | `Cancel` |
| `StaffBillingController` | GET | `/api/v1/staff/invoices` | Staff | `GetInvoices` |
| `StaffBillingController` | GET | `/api/v1/staff/invoices/{invoiceId}` | Staff | `GetInvoice` |
| `StaffBillingController` | POST | `/api/v1/staff/invoices` | Staff | `CreateInvoice` |
| `StaffBillingController` | POST | `/api/v1/staff/invoices/generate-insured` | Staff | `GenerateInsuredInvoice` |
| `StaffBillingController` | POST | `/api/v1/staff/invoices/{invoiceId}/apply-insurance` | Staff | `ApplyInsurance` |
| `StaffBillingController` | PATCH | `/api/v1/staff/invoices/{invoiceId}/status` | Staff | `UpdateStatus` |
| `StaffBillingController` | PUT | `/api/v1/staff/invoices/{invoiceId}` | Staff | `AdjustInvoice` |
| `StaffBillingController` | POST | `/api/v1/staff/invoices/{invoiceId}/cancel` | Staff | `CancelInvoice` |
| `StaffBillingController` | POST | `/api/v1/staff/invoices/{invoiceId}/pay` | Staff | `RecordInPersonPayment` |
| `InsuranceCompaniesController` | GET | `/api/v1/insurance-companies` | Admin, Staff | `GetAll` |
| `InsuranceCompaniesController` | GET | `/api/v1/insurance-companies/{companyId}` | Admin, Staff | `GetById` |
| `InsuranceCompaniesController` | POST | `/api/v1/insurance-companies` | Admin | `Create` |
| `InsuranceCompaniesController` | PUT | `/api/v1/insurance-companies/{companyId}` | Admin | `Update` |
| `InsuranceCompaniesController` | DELETE | `/api/v1/insurance-companies/{companyId}` | Admin | `Delete` |
| `OperatingRoomsController` | GET | `/api/v1/operating-rooms` | Admin, Doctor, Staff | `GetAll` |
| `OperatingRoomsController` | GET | `/api/v1/operating-rooms/{orId:int}` | Admin, Doctor, Staff | `GetById` |
| `OperatingRoomsController` | POST | `/api/v1/operating-rooms` | Admin | `Create` |
| `OperatingRoomsController` | PUT | `/api/v1/operating-rooms/{orId:int}` | Admin | `Update` |
| `OperatingRoomsController` | PATCH | `/api/v1/operating-rooms/{orId:int}/status` | Admin | `UpdateStatus` |
| `OperatingRoomsController` | DELETE | `/api/v1/operating-rooms/{orId:int}` | Admin | `Delete` |
| `DiagnosticTestsController` | GET | `/api/v1/diagnostic-tests` | Admin, Doctor, Staff | `GetAll` |
| `DiagnosticTestsController` | GET | `/api/v1/diagnostic-tests/{testId}` | Admin, Doctor, Staff | `GetById` |
| `DiagnosticTestsController` | POST | `/api/v1/diagnostic-tests` | Admin | `Create` |
| `DiagnosticTestsController` | PUT | `/api/v1/diagnostic-tests/{testId}` | Admin | `Update` |
| `DiagnosticTestsController` | DELETE | `/api/v1/diagnostic-tests/{testId}` | Admin | `Delete` |
| `StaffEmergencyController` | GET | `/api/v1/staff/emergency/alerts` | Staff | `MonitorAlerts` |
| `StaffEmergencyController` | GET | `/api/v1/staff/emergency/dispatches` | Staff | `GetDispatches` |
| `StaffEmergencyController` | POST | `/api/v1/staff/emergency/dispatches` | Staff | `DispatchAmbulance` |
| `StaffEmergencyController` | PATCH | `/api/v1/staff/emergency/dispatches/{dispatchId:long}/status` | Staff | `UpdateDispatchStatus` |
| `StaffEmergencyController` | POST | `/api/v1/staff/emergency/dispatches/{dispatchId:long}/link-admission` | Staff | `LinkToAdmission` |
| `StaffWearablesController` | POST | `/api/v1/staff/wearables` | Staff | `RegisterDevice` |
| `StaffWearablesController` | PUT | `/api/v1/staff/wearables/{deviceId:long}` | Staff | `UpdateDevice` |
| `StaffWearablesController` | POST | `/api/v1/staff/wearables/{deviceId:long}/assign` | Staff | `AssignDevice` |
| `StaffWearablesController` | POST | `/api/v1/staff/wearables/{deviceId:long}/return` | Staff | `ReturnDevice` |
| `StaffWearablesController` | GET | `/api/v1/staff/wearables/health` | Staff | `GetDeviceHealth` |
| `StaffWearablesController` | GET | `/api/v1/staff/wearables/telemetry` | Staff | `GetTelemetryStream` |
| `TelemetryController` | POST | `/api/v1/telemetry/process` | Staff, Doctor, Admin | `ProcessTelemetry` |
| `ReportsController` | GET | `/api/v1/reports/*` (7 endpoints) | Admin | Operational reports |
| `ProfilePicturesController` | GET | `/api/v1/profile-picture/me/info` | Patient, Staff, Doctor, Admin | `GetMyInfo` |
| `ProfilePicturesController` | GET | `/api/v1/profile-picture/me` | Patient, Staff, Doctor, Admin | `GetMyPicture` |
| `ProfilePicturesController` | PUT | `/api/v1/profile-picture/me` | Patient, Staff, Doctor, Admin | `UploadMyPicture` |
| `ProfilePicturesController` | DELETE | `/api/v1/profile-picture/me` | Patient, Staff, Doctor, Admin | `DeleteMyPicture` |
| `ProfilePicturesController` | GET | `/api/v1/profile-picture/{nationalId}` | Patient, Staff, Doctor, Admin | `GetByNationalId` |
| `AdminStatisticsController` | GET | `/api/v1/admin/statistics/catalog` | Admin | `GetCatalog` |
| `AdminStatisticsController` | GET | `/api/v1/admin/statistics/managerial/{workforce\|salaries\|patients\|appointments\|billing\|admissions\|surgeries\|pharmacy-and-lab\|emergency-telemetry\|facilities}` (10 endpoints) | Admin | `GetWorkforce` .. `GetFacilities` |
| `AdminStatisticsController` | GET | `/api/v1/admin/statistics/detailed/admins-created-by-admin` | Admin | `GetAdminsCreatedByAdmin` |
| `AdminStatisticsController` | GET | `/api/v1/admin/statistics/detailed/admins-created-by-admin/{adminNationalId}` | Admin | `GetAdminsCreatedBySpecificAdmin` |
| `AdminStatisticsController` | GET | `/api/v1/admin/statistics/detailed/department-workload` | Admin | `GetDepartmentWorkload` |
| `AdminStatisticsController` | GET | `/api/v1/admin/statistics/detailed/doctor-performance` | Admin | `GetDoctorPerformance` |
| `AdminStatisticsController` | GET | `/api/v1/admin/statistics/detailed/appointments-over-time` | Admin | `GetAppointmentsOverTime` |
| `AdminStatisticsController` | GET | `/api/v1/admin/statistics/detailed/billing-breakdown` | Admin | `GetBillingBreakdown` |
| `PublicController` | GET | `/api/v1/public/doctors` | AllowAnonymous | `GetDoctors` |
| `PublicController` | GET | `/api/v1/public/departments` | AllowAnonymous | `GetDepartments` |
| `PublicController` | GET | `/api/v1/public/specialties` | AllowAnonymous | `GetSpecialties` |

STATUS: DOCUMENTED

---

## 9. Role and permission matrix

| Capability | Patient | Staff | Doctor | Admin |
|---|:-:|:-:|:-:|:-:|
| Self sign-up | yes | no | no | no |
| Create / update / deactivate employees | no | no | no | yes |
| Promote / revoke Admin | no | no | no | yes |
| Register / update / insure patients (`Registered_by`) | no | yes | no | no |
| Book outpatient appointments | yes (self) | yes (any via `sp_BookAppointment`) | yes (follow-up) | no |
| Check-in appointments | no | yes | no | no |
| Create medical records / order tests / write Rx | no | no | yes | no |
| Update test order status / upload results / dispense Rx | no | yes | no | no |
| Admit / discharge patients & book surgeries | no | no (bed assign only) | yes | no |
| Manage departments, ORs, diagnostic tests, insurance | no | read-only | read-only (dept/OR/test) | yes |
| Be Department Head & assign shifts (`sp_AssignEmployeeShift`) | no | no | yes | no |
| Create / adjust / generate invoices | no | yes | no | no |
| Pay invoices | yes (own) | yes (any) | no | no |
| Manage wearables & dispatch ambulances | no | yes | no | no |
| Ingest telemetry (`/api/v1/telemetry/process`) | no | yes | yes | yes |
| View hospital operational reports | no | no | no | yes |
| Upload/delete own profile picture | yes | yes | yes | yes |
| View profile pictures | self + doctors only | yes (all) | yes (all) | yes (all) |
| View admin statistics (managerial + detailed + catalog) | no | no | no | yes |
| Browse public doctors, departments & specialties (`/api/v1/public/*`) | yes | yes | yes | yes |
| Switch between Employee & Patient modes (`/api/v1/auth/switch-mode`) | yes | yes | yes | yes |
| Monitor patient telemetry & clinical alerts (`/api/v1/doctor/telemetry`, `/alerts`) | no | no | yes | no |

STATUS: DOCUMENTED

---

## 10. Key flows

1. **Patient registers → confirms email → logs in:** `AuthController.Signup` → `AuthService.CreateAccountAsync` (creates `Person`, `Person_Phone`, `Person_Auth` with `EmailConfirmed=false` + 6-digit HMAC OTP, `Patient`, sends Brevo email) → `AuthController.ConfirmEmail` → `AuthService.ConfirmEmailAsync` (sets `EmailConfirmed=true`, issues JWT + refresh cookie for patient-only) → `AuthController.Login` (`loginAs: "Patient"`).
2. **Admin creates employee → first login → email confirmation → access:** `AdminEmployeesController.Create*` or `AuthController.CreateEmployeeByAdmin` → `AuthService.CreateAccountAsync` (hashes password, `EmailConfirmed=false`, sends `EmailConfirm` OTP) → first `Login` returns `403 EmailNotConfirmed` → `ConfirmEmail` sets `EmailConfirmed=true` → `Login` (`loginAs: "Employee"`) issues JWT with `Employee` + role claims.
3. **Employee who is also a patient logs in:** Same `Person` row has both `Employee` and `Patient` rows. `loginAs: "Employee"` issues employee roles; `loginAs: "Patient"` issues `["Patient"]`. Refresh token preserves `login_as` claim.
4. **Booking an appointment (`sp_BookAppointment`):** `StaffAppointmentsController.Book` → `StaffAppointmentService.BookAppointmentAsync` → `dbo.sp_BookAppointment` (validates patient/doctor active, no doctor/patient appointment or surgery conflict, inserts `Scheduled`). Patient/Doctor self-booking uses `ClinicalQueryHelpers.BookAppointmentCoreAsync`.
5. **Doctor creates medical record, prescription, test order:** `DoctorsController.CreateMedicalRecord` (`Medical_record`, `Medical_Record_Symptom`) → `CreatePrescription` (`Prescription`, status `Active`) / `CreateTestOrder` (`Test_order`, status `Pending`) → Staff uploads result (`UploadTestResult` → `Completed`) and dispenses Rx (`DispensePrescription`, requiring `AllergiesVerified == true`).
6. **Invoice generation and payment:** `StaffBillingController.GenerateInsuredInvoice` → `sp_GenerateInsuredPatientInvoice` (aggregates completed appointments, test orders, admissions, surgeries; writes `Invoice` + `Invoice_Line_Item` at full price) → `BillingService.MapInvoiceDto` computes discount on read → `PayInvoice` / `RecordInPersonPayment` → `sp_RecordInvoicePayment` (marks `Paid`, sets `PaymentMethod` and `PaymentDate`).
7. **Telemetry in → anomaly scoring → alert → ambulance dispatch:** `TelemetryController.ProcessTelemetry` → `WearableTelemetryService.ProcessTelemetryAndEmergencyAsync` → `sp_ProcessTelemetryAndEmergencyResponse` (inserts `Telemetry_reading`, `Vital_signs`; if score ≥ 20 inserts `Clinical_alert`; if `Critical` dispatches `Ambulance_Dispatch`).
8. **Shift assignment (`sp_AssignEmployeeShift`):** `DepartmentHeadShiftsController.AssignShift` → `AccountGuardService.EnsureDepartmentHeadAsync` → `DepartmentHeadShiftService.AssignShiftAsync` (verifies employee in head's dept and active) → `sp_AssignEmployeeShift` (locks `Shift`, rejects overlap, inserts `Shift`).
9. **Upload profile picture:** `ProfilePicturesController.UploadMyPicture` → `ProfilePictureService.SetAsync` (bounds check `<= 1 MiB`, `Image.IdentifyAsync` format/dimensions check, `AutoOrient` + white background + center-crop `256x256` + strip metadata + JPEG quality `80..50` `<= 100 KB`, write GUID `.jpg` to `Storage/ProfilePictures/` → update `Person.Profile_pic` → delete old file). `[src: Features/ProfilePictures/ProfilePictureService.cs#SetAsync]`
10. **Delete profile picture:** `ProfilePicturesController.DeleteMyPicture` → `ProfilePictureService.DeleteAsync` (clears `Person.Profile_pic = null` → `SaveChangesAsync` → deletes file from `Storage/ProfilePictures/`). `[src: Features/ProfilePictures/ProfilePictureService.cs#DeleteAsync]`
11. **Admin creates employee, creator recorded:** `AdminEmployeesController.Create*` / `AuthController.CreateEmployeeByAdmin` / `PromoteToAdmin` → `AuthService.CreateEmployeeByAdminAsync` / `PromoteToAdminAsync` → `Person`, `Employee`, role table (`Admin.Created_By = callerNationalId` for admins; Doctors/Staff have no creator column). `[src: Features/Auth/AuthService.cs, Features/Employees/AdminEmployeeService.cs]`

STATUS: DOCUMENTED

---

## 11. Final project structure (after refactor)

```
MediTrack/
├── db.sql                              (repo root, live DB schema & 5 stored procedures)
├── MediTrack.slnx
├── PROJECT_DOCS.md                     (this file)
├── REFACTOR_LOG.md
├── SWARM_INSTRUCTIONS.md
└── MediTrack/
    ├── Program.cs                      (DI registration, JWT/CORS/Swagger config, dev admin endpoint)
    ├── appsettings*.json
    ├── Common/
    │   ├── Api/ApiControllerBase.cs    (unified ServiceResult → HTTP mapper)
    │   ├── Constants/MediTrackConstants.cs
    │   ├── Dtos/                       (ClinicalDtos.cs, PagedResponse.cs)
    │   ├── Helpers/                    (DomainHelpers.cs, ClinicalQueryHelpers.cs)
    │   └── Results/ServiceResult.cs
    ├── Settings/                       (JwtSettings.cs, BrevoSettings.cs, ProfilePictureSettings.cs)
    ├── Storage/ProfilePictures/        (uploaded user JPEGs, gitignored except .gitkeep)
    ├── Data/
    │   ├── AppDbContext.cs
    │   └── Entities/                   (29 EF Core entity classes)
    ├── Database/Procedures/            (all 5 .sql procedures matching db.sql)
    ├── Features/
    │   ├── Appointments/
    │   ├── Auth/
    │   ├── Billing/
    │   ├── Departments/
    │   ├── DiagnosticTests/
    │   ├── Doctors/
    │   ├── Emergency/
    │   ├── Employees/
    │   ├── Insurance/
    │   ├── OperatingRooms/
    │   ├── Patients/
    │   ├── Profile/
    │   ├── ProfilePictures/
    │   ├── Public/
    │   ├── Reports/
    │   ├── Staff/
    │   ├── Statistics/
    │   └── Wearables/
    └── Http/                           (per-feature .http files + TestAssets/; see Section 14)
```

STATUS: DOCUMENTED

---

## 12. Conventions cheat sheet

- Folder per feature under `Features/`. Style rules: `SWARM_INSTRUCTIONS.md` section 6.
- Add a feature: create `Features/<Name>/` with `<Name>Controller`, `<Name>Service`, `<Name>Dtos`; register the service in `Program.cs`; document in section 7.
- Never edit `db.sql` or run it. Schema changes need a human.
- Where uploaded files live: `MediTrack/Storage/ProfilePictures/` (only GUID JPEG file names stored in `Person.Profile_pic`; default avatars rendered on the frontend when `HasCustomPicture` is `false` or `GET` returns `404`). `[src: Settings/ProfilePictureSettings.cs, Features/ProfilePictures/ProfilePictureService.cs]`
- How to add a report: add DTOs in `Features/Statistics/StatisticsDtos.cs`, query method in `ManagerialStatisticsService` or `DetailedStatisticsService` (using `AsNoTracking()` + `SortBy` whitelist), action in `AdminStatisticsController`, and entry in `CatalogItems`. `[src: Features/Statistics/]`

STATUS: DOCUMENTED

---

## 13. Reporting facility (instructor requirement)

- **Access:** Admin-only (`[Authorize(Roles = "Admin")]` on `AdminStatisticsController`). `[src: Features/Statistics/AdminStatisticsController.cs]`
- **Live GUI data (not exported files):** Every report executes live `AsNoTracking()` SQL queries and returns JSON; `GET /api/v1/admin/statistics/catalog` returns `SuggestedWidget` (`cards`, `bar`, `pie`, `table`, `line`) so the frontend can build its menu and render tables/charts directly. `[src: Features/Statistics/AdminStatisticsController.cs#GetCatalog]`
- **Managerial level (`10` provided, `>= 8` required):** `M1`–`M10` return numeric statistics (`min`, `max`, `avg`, `sum`, `count`, `%` rates) across the whole application. `[src: Features/Statistics/ManagerialStatisticsService.cs]`
- **Detailed level (`5` provided, `>= 3` required):** `D1`–`D5` (+ `D1` drill-down) return tabular data (`PagedResponse<TRow>` + full-filter `Totals`) with `groupBy`, whitelisted `sortBy`/`sortDir`, paging, and domain filters. `[src: Features/Statistics/DetailedStatisticsService.cs]`

| ID | Name | Type | Route | Tables | Metrics or columns | Suggested GUI widget |
|---|---|---|---|---|---|---|
| M1 | Workforce Overview | Managerial | `/api/v1/admin/statistics/managerial/workforce` | `Employee`, `Doctor`, `Staff`, `Admin`, `Person_Auth`, `Patient` | Totals, role counts, multi-role, active/pending/deactivated, employee-patients, unassigned | `cards` |
| M2 | Salaries & Consultation Fees | Managerial | `/api/v1/admin/statistics/managerial/salaries` | `Employee`, `Doctor`, `Staff`, `Admin` | Salary min/max/avg/sum/count overall & per role; consultation fee min/max/avg | `cards` |
| M3 | Patient Demographics & Coverage | Managerial | `/api/v1/admin/statistics/managerial/patients` | `Patient`, `Person`, `Patient_Allergy`, `Device_Assignment` | Total, self vs staff registered, insured/expired, allergies, active wearables, age min/max/avg, gender counts | `pie` |
| M4 | Appointment Statistics | Managerial | `/api/v1/admin/statistics/managerial/appointments` | `Appointment` | Total, status counts, completion/cancel/no-show %, distinct patients/doctors, per-doctor min/max/avg, per-patient avg | `bar` |
| M5 | Billing & Collections (Gross) | Managerial | `/api/v1/admin/statistics/managerial/billing` | `Invoice`, `Invoice_Line_Item` | Status counts, gross total/min/max/avg/collected/outstanding, insured count, days-to-payment min/max/avg | `cards` |
| M6 | Inpatient Admissions & LOS | Managerial | `/api/v1/admin/statistics/managerial/admissions` | `Admission` | Total, active/discharged, via ambulance, occupied beds, discharged LOS days min/max/avg, per-patient avg | `cards` |
| M7 | Surgery & OR Usage | Managerial | `/api/v1/admin/statistics/managerial/surgeries` | `Surgery`, `Operating_room` | Total, status counts, cancel %, duration min/max/avg minutes, distinct doctors/patients/ORs, avg per OR | `bar` |
| M8 | Pharmacy & Lab Statistics | Managerial | `/api/v1/admin/statistics/managerial/pharmacy-and-lab` | `Prescription`, `Medical_record`, `Test_order`, `Diagnostic_test` | Rx status/dispensed %/qty bounds, test order status/completion %/turnaround hours, catalog price bounds | `cards` |
| M9 | Emergency, Alerts & Telemetry | Managerial | `/api/v1/admin/statistics/managerial/emergency-telemetry` | `Telemetry_reading`, `Clinical_alert`, `Ambulance_Dispatch` | Reading count, HR/SpO2 bounds, alerts by severity/status, open alerts, ack minutes, dispatches & latency | `cards` |
| M10 | Facilities, Wearables & Insurance | Managerial | `/api/v1/admin/statistics/managerial/facilities` | `Department`, `Employee`, `Operating_room`, `Wearable_Device`, `Insurance_company`, `Patient` | Dept staffing bounds & empty depts, OR/wearable statuses, battery bounds & low count, insurance stats | `bar` |
| D1 | Admins Created by Admin | Detailed | `/api/v1/admin/statistics/detailed/admins-created-by-admin` (+ `/{adminNationalId}`) | `Admin`, `Employee`, `Person`, `Person_Auth`, `Doctor`, `Staff` | `AdminNationalId`, `AdminName`, `AdminsCreated`, active/pending/deactivated, `AvgSalaryOfCreated`, `AlsoDoctorCount`, `AlsoStaffCount` + drill-down | `table` |
| D2 | Department Workload & Staffing | Detailed | `/api/v1/admin/statistics/detailed/department-workload` | `Department`, `Employee`, `Doctor`, `Staff`, `Operating_room`, `Surgery`, `Appointment`, `Admission` | `DeptId`, `DeptName`, `HeadDoctorName`, `Employees`, `Doctors`, `Staff`, `AvgSalary`, `OperatingRooms`, `Surgeries`, `Appointments`, `ActiveAdmissions` | `table` |
| D3 | Doctor Clinical Performance | Detailed | `/api/v1/admin/statistics/detailed/doctor-performance` | `Doctor`, `Employee`, `Person`, `Department`, `Appointment`, `Surgery`, `Medical_record`, `Prescription` | `DoctorNationalId`, `DoctorName`, `Specialization`, `DeptName`, `ConsultationFee`, `Appointments`, `Completed`, `Cancelled`, `NoShow`, `CompletionRatePct`, `DistinctPatients`, `Surgeries`, `MedicalRecords`, `Prescriptions`, `EstimatedRevenue` | `table` |
| D4 | Appointments Over Time | Detailed | `/api/v1/admin/statistics/detailed/appointments-over-time` | `Appointment`, `Doctor`, `Employee` | `Period` (`day`/`week`/`month`), `Total`, `Scheduled`, `CheckedIn`, `Completed`, `Cancelled`, `NoShow`, `CompletionRatePct` | `line` |
| D5 | Billing Breakdown (Gross) | Detailed | `/api/v1/admin/statistics/detailed/billing-breakdown` | `Invoice`, `Invoice_Line_Item`, `Insurance_company` | `GroupKey` (`company`/`status`/`month`), `Invoices`, `Patients`, `GrossBilled`, `AvgGrossPerInvoice`, `MaxGrossInvoice`, `PaidCount`, `OutstandingCount`, `GrossCollected`, `GrossOutstanding` | `table` |

STATUS: DOCUMENTED

---

## 14. HTTP test suite (`MediTrack/Http/`)

Every feature group has a dedicated `.http` file in `MediTrack/Http/`. All **18 / 18** suites were executed and verified passing against `https://localhost:7190` (results tracked in `testResults.md`; test accounts in `TestAccounts.md`). `[src: MediTrack/Http/, testResults.md, TestAccounts.md]`

| File | Feature group covered | Section |
|---|---|---|
| `Http/Auth.http` | Signup, patient linking, admin employee creation, email confirmation, login, refresh, logout, forgot/reset password | §7.1 |
| `Http/Profile.http` | Admin/Staff self-service profile, shifts, contact update, password change | §7.2 |
| `Http/Employees.http` | Admin employee directory, onboarding (Admin/Doctor/Staff), updates, transfers, promote/revoke, deactivate/reactivate | §7.3 |
| `Http/StaffClinical.http` | Bed availability, admission bed assignment, vital signs, patient clinical summary, test orders, prescriptions | §7.4 |
| `Http/Doctors.http` | Doctor profile, schedule, follow-ups, medical records, test orders, prescriptions, dispatches, admissions, ORs, surgeries | §7.5 |
| `Http/Patients.http` | Patient self-service (`PatientsController`), portal (`PatientPortalController`), and staff patient registration/insurance (`StaffPatientsController`) | §7.6 |
| `Http/Appointments.http` | Staff appointment search, `sp_BookAppointment`, reschedule, check-in, cancel | §7.7 |
| `Http/DepartmentsAndShifts.http` | Department CRUD/head/transfers and Department Head shift scheduling (`sp_AssignEmployeeShift`) & logs | §7.8 |
| `Http/BillingAndInsurance.http` | Staff billing (`sp_GenerateInsuredPatientInvoice`, `sp_RecordInvoicePayment`, manual/adjust/cancel) and Insurance Company CRUD | §7.9, §7.10 |
| `Http/FacilitiesAndDiagnostics.http` | Operating Room CRUD/status and Diagnostic Test catalog CRUD | §7.11, §7.12 |
| `Http/EmergencyAndWearables.http` | Clinical alerts, ambulance dispatch/status/admission-link, wearable lifecycle, and `/api/v1/telemetry/process` | §7.13, §7.14 |
| `Http/Reports.http` | Admin operational reports (`/api/v1/reports/*`) | §7.15 |
| `Http/ProfilePicture.http` | Profile picture info, JPEG retrieval/404, upload validation/processing (`TestAssets/`), delete, privacy rules | §7.16 |
| `Http/AdminStatisticsManagerial.http` | Statistics catalog + all 10 managerial reports (`M1`–`M10`), date filters, 400/401/403 checks | §7.17 |
| `Http/AdminStatisticsDetailed.http` | All 5 detailed reports (`D1`–`D5` + `D1` drill-down), `sortBy`/`groupBy` whitelists, paging, 400/401/403 checks | §7.17 |
| `Http/AdminCreatorReport.http` | `Admin.Created_By` end-to-end verification across creation, promotion, non-admin null limitation, and `D1` | §7.3, §7.17 |
| `Http/AdminAndStaff.http` | Legacy combined Admin & Staff walkthrough retained from initial repo | §7.2–§7.15 |
| `Http/Public.http` | Anonymous public doctors, departments, and specialties directory | §7.18 |

STATUS: DOCUMENTED

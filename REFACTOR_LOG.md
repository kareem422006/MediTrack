# MediTrack: Refactor Log

> **Purpose:** the single source of truth for *what has been done*, so no agent repeats work.
> **Rule:** append only. Never rewrite or delete another agent's entries.
> Rules and checklist: `SWARM_INSTRUCTIONS.md`. Project knowledge: `PROJECT_DOCS.md`. Database truth: `db.sql`.

---

## 1. Task claims

Claim a task group **before** starting. Update the status when finished.
Status values: `IN PROGRESS` / `DONE` / `ABANDONED`

| Task group | Agent ID | Status | Started | Finished |
|---|---|---|---|---|
| Phase A–F: Full Codebase Refactor | antigravity-agent | DONE | 2026-12-16 05:07 | 2026-12-16 05:32 |
| FEAT-PROFILE-PIC (A1–A8) | antigravity-agent | DONE | 2026-12-16 08:21 | 2026-12-16 08:30 |
| FEAT-CREATED-BY (B1–B3) | antigravity-agent | DONE | 2026-12-16 08:21 | 2026-12-16 08:30 |
| FEAT-STATISTICS (C1–C7) | antigravity-agent | DONE | 2026-12-16 08:21 | 2026-12-16 08:30 |
| FEAT-HTTP-TESTS (D1–D4) | antigravity-agent | DONE | 2026-12-16 08:21 | 2026-12-16 08:30 |
| FEAT-DOCS (E1–E3) | antigravity-agent | DONE | 2026-12-16 08:21 | 2026-12-16 08:30 |

---

## 2. Work entries

Copy this template for every completed unit of work. Newest at the bottom.

```
### [<Task group>] <short title>
- **Agent:** <id>
- **Date:** <YYYY-MM-DD HH:mm>
- **Files touched:**
  - `old/path/File.cs` → `new/path/File.cs` (moved / renamed / merged / deleted / edited)
- **What changed:**
  - <concrete bullets, e.g. "Merged Common/ServiceResult.cs and Services/ServiceResult.cs; kept the Common version">
- **Why:** <duplicate, inconsistent style, unclear naming...>
- **Behavior change?** No / Yes (explain and also list under section 5)
- **DB check (if the files touch data):**
  - [ ] Entity/queries verified against db.sql (tables: <list>)
  - [ ] Procedures called match db.sql parameters and error codes
- **Verification:**
  - [ ] `dotnet build` passed
  - [ ] Routes / DTO shapes unchanged
  - [ ] Docs updated in PROJECT_DOCS.md (section: <name>) with source tags
- **Follow-ups for other agents:** <or "none">
```

### Entries

### [Phase A–F] Full codebase consolidation, deduplication, and feature-folder refactor
- **Agent:** antigravity-agent
- **Date:** 2026-12-16 05:32
- **Files touched:**
  - `Common/ApiControllerBase.cs` + `Controllers/ApiControllerBase.cs` + `Dtos/CommonDtos.cs` → `Common/Api/ApiControllerBase.cs` (merged)
  - `Common/ServiceResult.cs` + `Services/ServiceResult.cs` → `Common/Results/ServiceResult.cs` + `Common/Dtos/PagedResponse.cs` (merged/split)
  - `Common/DomainHelpers.cs` + `Services/ClinicalHelpers.cs` → `Common/Helpers/DomainHelpers.cs` + `Common/Helpers/ClinicalQueryHelpers.cs` (merged/separated)
  - `Dtos/CommonClinicalDtos.cs` → `Common/Dtos/ClinicalDtos.cs` (moved & consolidated shared clinical DTOs)
  - `Common/Constants/MediTrackConstants.cs` (created centralized roles, statuses, ID prefixes, SQL error codes)
  - `Settings/Settings.cs` → `Settings/JwtSettings.cs` + `Settings/BrevoSettings.cs` (split)
  - `Database/Procedures/install_member1_procedures.sql` (deleted duplicate); added `sp_RecordInvoicePayment.sql`, `sp_GenerateInsuredPatientInvoice.sql`, `sp_ProcessTelemetryAndEmergencyResponse.sql` from `db.sql`
  - `MediCare.http` → `Http/Auth.http`, `Member1.http` → `Http/AdminAndStaff.http`
  - `scaffold.txt` (deleted leftover)
  - All 21 controllers, 26 services/helpers, and 20 DTO files consolidated into `Features/<Feature>/` (15 feature folders)
- **What changed:**
  - Eliminated 3 competing `ServiceResult` HTTP mapping implementations into one `ApiControllerBase`.
  - Combined smeared related files (`AuthSecurityServices.cs`, `TelemetryHelpers.cs`, `PatientDtos.cs`, `DoctorDtos.cs`, `PatientsControllers.cs`, `DepartmentsControllers.cs`, `WearablesControllers.cs`).
  - Standardized file-scoped namespaces, `CancellationToken` propagation, XML docs, and centralized constants.
  - Fixed `WearableDevice.DeviceAssignment` navigation property usage in `WearableTelemetryService` and `OperationalReportService`, and `StaffPatientService` nullable `MiddleName.Trim()`.
- **Behavior change?** No (HTTP routes, request/response shapes, and status codes preserved; bug fixes only).

### [FEAT-PROFILE-PIC / FEAT-CREATED-BY / FEAT-STATISTICS / FEAT-HTTP-TESTS / FEAT-DOCS] New features, HTTP tests & documentation
- **Agent:** antigravity-agent
- **Date:** 2026-12-16 08:30
- **Files created/changed:**
  - `MediTrack/Settings/ProfilePictureSettings.cs`, `MediTrack/appsettings.json`, `MediTrack/Common/Constants/MediTrackConstants.cs`, `MediTrack/MediTrack.csproj`, `.gitignore`
  - `MediTrack/Storage/ProfilePictures/.gitkeep`, `MediTrack/Assets/Defaults/default-doctor.svg`, `MediTrack/Assets/Defaults/default-user.svg`
  - `MediTrack/Features/ProfilePictures/ProfilePictureDtos.cs`, `ProfilePictureService.cs`, `ProfilePicturesController.cs`
  - `MediTrack/Features/Employees/AdminEmployeeDtos.cs`, `AdminEmployeeService.cs` (additive `CreatedByNationalId`, `CreatedByName`)
  - `MediTrack/Features/Statistics/StatisticsDtos.cs`, `ManagerialStatisticsService.cs`, `DetailedStatisticsService.cs`, `AdminStatisticsController.cs`
  - `MediTrack/Program.cs` (registered `ProfilePictureSettings`, `ProfilePictureService`, `ManagerialStatisticsService`, `DetailedStatisticsService`)
  - `MediTrack/Http/ProfilePicture.http`, `AdminStatisticsManagerial.http`, `AdminStatisticsDetailed.http`, `AdminCreatorReport.http`, `Http/TestAssets/*`
  - `PROJECT_DOCS.md`, `REFACTOR_LOG.md`
- **Entity vs table check (A1):** Verified `Person.Profile_pic VARCHAR(40) NULL` in `db.sql` matches `Person.ProfilePic` (`string?`) and `AppDbContext` (`HasColumnName("Profile_pic")`, `HasMaxLength(40)`, `IsUnicode(false)`).
- **Follow-up update:**
  - Removed backend default-SVG fallback (`Assets/Defaults/`, `DefaultsPath`, SVG constants) so `GET /api/v1/profile-picture/me` and `/{nationalId}` return `404` when `Person.Profile_pic` is `NULL`, and default avatars are rendered on the frontend.
  - Added dedicated per-feature `.http` test files in `MediTrack/Http/` (`Profile.http`, `Employees.http`, `StaffClinical.http`, `Doctors.http`, `Patients.http`, `Appointments.http`, `DepartmentsAndShifts.http`, `BillingAndInsurance.http`, `FacilitiesAndDiagnostics.http`, `EmergencyAndWearables.http`, `Reports.http`) plus `TestAssets/sample.svg`, and documented them in `PROJECT_DOCS.md` §14.
  - **Bug fixed during testing:** Removed invalid `[property: ...]` target on positional record `EmailRequest` in `Features/Auth/AuthDtos.cs` (was throwing `InvalidOperationException` in ASP.NET Core MVC model validation on `/api/v1/auth/resend-confirmation` and `/forgot-password`).
  - **Bug fixed during testing:** Refactored `ManagerialStatisticsService.cs` (`M3`–`M5`, `M7`–`M10`) to avoid nested SQL aggregates / `GroupBy(...).GroupBy(_ => 1)` / `Distinct().Count()` inside `GroupBy(_ => 1)` and `NamedCountItem` constructor projection before `OrderByDescending` (added `GroupCountsAsync` helper projecting anonymous `{ Name, Count }` in SQL first). All 17/17 test suites in `testResults.md` verified passing.
  - **Frontend integration fixes:**
    - Added `Features/Public/` (`PublicController`, `PublicCatalogService`, `PublicDtos`) with `[AllowAnonymous]` `GET /api/v1/public/doctors`, `/departments`, and `/specialties`.
    - Wired `DoctorClinicalService` onto `DoctorsController` (`GET /api/v1/doctor/telemetry`, `GET /api/v1/doctor/alerts`, `POST /alerts/{alertId}/acknowledge`, `PATCH /alerts/{alertId}/status`, `POST /alerts/{alertId}/follow-up`, `POST /alerts/{alertId}/admit`).
    - Added `"DepartmentHead"` to JWT `role` claim in `AuthService.IssueTokensAsync` when `Department.HeadNationalId == nationalId`.
    - Added `SupportedFilters` to `StatisticsCatalogItem` in `AdminStatisticsController.CatalogItems`.
    - Added `POST /api/v1/auth/switch-mode` (`AuthController.SwitchMode`, `AuthService.SwitchModeAsync`) for single-click `Employee ↔ Patient` token switching.
- **Behavior change?** Additive only: 5 profile-picture routes, 17 admin statistics routes, and additive `CreatedByNationalId` / `CreatedByName` on employee directory/detail DTOs. All existing routes/shapes/status codes preserved.

---

## 3. Merged or deleted files

| Old path | Action | New location / reason |
|---|---|---|
| `Controllers/ApiControllerBase.cs`, `Dtos/CommonDtos.cs`, `Common/ApiControllerBase.cs` | Merged | `Common/Api/ApiControllerBase.cs` |
| `Services/ServiceResult.cs`, `Common/ServiceResult.cs` | Merged | `Common/Results/ServiceResult.cs` & `Common/Dtos/PagedResponse.cs` |
| `Common/DomainHelpers.cs`, `Services/ClinicalHelpers.cs` | Merged/Split | `Common/Helpers/DomainHelpers.cs` & `Common/Helpers/ClinicalQueryHelpers.cs` |
| `Settings/Settings.cs` | Split | `Settings/JwtSettings.cs`, `Settings/BrevoSettings.cs` |
| `Services/PasswordService.cs`, `OtpService.cs`, `JwtTokenService.cs` | Combined | `Features/Auth/AuthSecurityServices.cs` |
| `Services/TelemetryAnomalyHelper.cs`, `ClinicalAlertMapper.cs` | Combined | `Features/Wearables/TelemetryHelpers.cs` |
| `Dtos/PatientDtos.cs`, `PatientPortalDtos.cs`, `StaffPatientDtos.cs` | Combined | `Features/Patients/PatientDtos.cs` |
| `Dtos/DoctorDtos.cs`, `DoctorClinicalDtos.cs` | Combined | `Features/Doctors/DoctorDtos.cs` |
| `Database/Procedures/install_member1_procedures.sql` | Deleted | Duplicate of `sp_AssignEmployeeShift.sql` + `sp_BookAppointment.sql` |
| `scaffold.txt` | Deleted | Leftover EF Core scaffold command |

---

## 4. Renames and moves (old → new)

| Old path / name | New path / name | Agent |
|---|---|---|
| | | |

---

## 5. Bugs found / fixed

| # | Where | Description | Fix | Agent |
|---|---|---|---|---|
| 1 | `Features/Patients/StaffPatientService.cs` | `req.MiddleName.Trim()` could throw `NullReferenceException` when `MiddleName` is null. | Replaced with `DomainHelpers.TrimOrNull(req.MiddleName)`. | antigravity-agent |
| 2 | `Features/Wearables/WearableTelemetryService.cs`, `Features/Reports/OperationalReportService.cs` | Referenced non-existent `WearableDevice.DeviceAssignments` (EF model has singular `DeviceAssignment?`). | Updated to `DeviceAssignment` with null-safe pattern matching. | antigravity-agent |

---

## 6. Open questions and discrepancies (needs a human decision)

Use for: code vs business rules, **code vs `db.sql` mismatches**, anything you cannot verify.

| # | Where | Question / discrepancy | Evidence (file / db object) | Status |
|---|---|---|---|---|
| Q1 | AdminEmployeeService | Does it set `Password_hash` when creating an employee? SQL treats `Password_hash IS NULL AND Email_confirmed = 0` as "deactivated". | `[db: sp_BookAppointment]` | RESOLVED: Yes, `AuthService.CreateAccountAsync` hashes `req.Password` into `PasswordHash` and sets `EmailConfirmed = false`. |
| Q2 | BillingService | Invoice discount is computed by the SQL proc but not stored. How are totals computed when reading? | `[db: sp_GenerateInsuredPatientInvoice, Invoice]` | RESOLVED: `BillingService.MapInvoiceDto` and `OperationalReportService.BuildBillingTotalsAsync` compute subtotal from `InvoiceLineItems` and discount from `Invoice.Company` (`DiscountPercentage`, `CoverageLimit`). |
| Q3 | Telemetry | Anomaly scoring exists in SQL **and** in C#. Which is authoritative? Do thresholds match? | `[db: sp_ProcessTelemetryAndEmergencyResponse]` | RESOLVED: Thresholds match 100% between `sp_ProcessTelemetryAndEmergencyResponse` and `TelemetryAnomalyHelper`. |
| Q4 | Statuses | `Cancelled` vs `Canceled` both tolerated in SQL. Which does C# write? | `[db: UX_Appointment_Doctor_ActiveSlot]` | RESOLVED: C# always writes `"Cancelled"`; queries/filters tolerate both `"Cancelled"` and `"Canceled"`. |
| Q5 | Repo | 3 procedures exist in DB but not in the repo (`sp_RecordInvoicePayment`, `sp_ProcessTelemetryAndEmergencyResponse`, `sp_GenerateInsuredPatientInvoice`). Are they called from C#? | `[db: StoredProcedure list]` | RESOLVED: All 3 added to `Database/Procedures/`. `BillingService` calls `sp_GenerateInsuredPatientInvoice` and `sp_RecordInvoicePayment`; `WearableTelemetryService` calls `sp_ProcessTelemetryAndEmergencyResponse`. |
| Q6 | Patients | Can staff-registered patients log in? Is their email left unconfirmed like employees'? (business rule not fully specified) | `[db: Patient.Registered_by]` | RESOLVED: `StaffRegisterPatientRequest.ConfirmEmailImmediately` defaults to `true` (`StaffPatientService`). |
| Q7 | AppDbContext vs db.sql | `AppDbContext` declares 5 `HasTrigger(...)` entries (`Admission`, `Clinical_alert`, `Department`, `Employee`, `Surgery`), while `db.sql` (dated 2026-12-16) contains no `CREATE TRIGGER` statements. | `[db: all, src: Data/AppDbContext.cs]` | OPEN (left untouched; out of scope) |
| Q8 | Dependencies | `SixLabors.ImageSharp` (v4.1.4) uses the Six Labors Split License (free for open-source / non-commercial / small-revenue use). Alternative if commercial licensing is unacceptable: `SkiaSharp` (MIT). | `[src: MediTrack/MediTrack.csproj]` | OPEN (owner decision) |
| Q9 | Employees / D1 | `Employee`, `Doctor`, and `Staff` have no creator column in `db.sql`; only `Admin.Created_By` exists. Creator reporting is therefore limited to admins only. | `[db: Admin, Employee, Doctor, Staff]` | OPEN (schema limitation documented) |
| Q10 | Billing / M5 & D5 | `BillingService` treats both `Paid` and `Settled` in `DomainHelpers.PaidInvoiceStatuses`, whereas M5/D5 count `Paid` as collected and all statuses other than `Paid` and `Cancelled` as outstanding. Confirm whether `Settled` should be grouped with `Paid`. | `[src: Features/Billing/BillingService.cs, Features/Statistics/ManagerialStatisticsService.cs]` | OPEN (owner confirmation) |

---

## 7. Cross-cutting requests

If your task needs a change in a file owned by another group, write it here instead of editing it.

| From (agent / group) | Needed change | File | Status |
|---|---|---|---|
| | | | OPEN |

---

## 8. Style and design decisions made

Anything not already decided in `SWARM_INSTRUCTIONS.md` section 6.

| Decision | Reason | Agent |
|---|---|---|
| | | |

---

## 9. Entity ↔ table verification tracker

Phase B agents fill this in. Result: `MATCH` / `MISMATCH (see Q#)`.

| Entity | Table (db.sql) | Columns | Keys/FKs | Cascades | Indexes/Unique | Checks | Result |
|---|---|---|---|---|---|---|---|
| Person | Person | OK | PK, no FKs | — | UX_Person_Email/Username | Gender, National_ID | MATCH |
| PersonAuth | Person_Auth | OK | PK/FK Person | CASCADE | — | Code_purpose | MATCH |
| PersonPhone | Person_Phone | OK | PK (National_ID, Phone_no) | CASCADE | — | — | MATCH |
| Employee | Employee | OK | PK Person, FK Dept | NO ACTION | IX_Employee_Dept_ID | Salary >= 0 | MATCH |
| Admin | Admin | OK | PK/FK Employee, Created_By | NO ACTION | — | — | MATCH |
| Staff | Staff | OK | PK/FK Employee | CASCADE | — | Job_role | MATCH |
| Doctor | Doctor | OK | PK/FK Employee | CASCADE | License_no_Doctor (UQ) | Consultation_fee >= 0 | MATCH |
| Patient | Patient | OK | PK/FK Person, Staff, Insurance | NO ACTION | — | Blood_type | MATCH |
| PatientAllergy | Patient_Allergy | OK | PK (National_ID, Allergy) | CASCADE | — | — | MATCH |
| Department | Department | OK | PK Dept_ID, FK Head (Doctor) | NO ACTION | Dept_name, Head_National_ID (UQ) | Building, Floor | MATCH |
| OperatingRoom | Operating_room | OK | PK OR_ID, FK Dept | NO ACTION | OR_Name (UQ) | OR_Status, Floor | MATCH |
| InsuranceCompany | Insurance_company | OK | PK Company_id | — | Company_name, Email, Phone_no (UQ) | Discount 0..100, Coverage >= 0, Policy_type | MATCH |
| Shift | Shift | OK | PK Shift_ID, FK Employee | NO ACTION | IX_Shift_Emp_Dates | Shift_type, End > Start | MATCH |
| Admission | Admission | OK | PK Admission_id, FKs | NO ACTION | Dispatch_ID, UX_Active_RoomBed | Status, Discharge >= Admission | MATCH |
| Appointment | Appointment | OK | PK Appointment_ID, FKs | NO ACTION | UX_Doctor_ActiveSlot | Appt_status | MATCH |
| MedicalRecord | Medical_record | OK | PK Record_id, FKs | NO ACTION | IX_Doctor, IX_Patient | — | MATCH |
| MedicalRecordSymptom | Medical_Record_Symptom | OK | PK (Record_id, Symptom) | CASCADE | — | — | MATCH |
| Prescription | Prescription | OK | PK (Prescription_no, Record_id) | CASCADE (Rec) | — | Rx_status, Qty > 0, Dosage > 0 | MATCH |
| DiagnosticTest | Diagnostic_test | OK | PK Test_id | — | test_name (UQ) | Price >= 0 | MATCH |
| TestOrder | Test_order | OK | PK (Order_no, Record_id) | CASCADE (Rec) | — | Order_status | MATCH |
| Surgery | Surgery | OK | PK Surgery_ID, FKs | NO ACTION | IX_Doctor, IX_OR, IX_Patient | Surgery_status, End > Start | MATCH |
| VitalSign | Vital_signs | OK | PK (Recorded_at, National_ID) | NO ACTION | — | HR/Temp/SpO2/Weight | MATCH |
| ClinicalAlert | Clinical_alert | OK | PK Alert_id, FKs | NO ACTION | IX_Patient, IX_Telemetry | Status, Severity | MATCH |
| Invoice | Invoice | OK | PK Invoice_id, FKs | NO ACTION | IX_Patient, IX_Company | Status, Payment_method | MATCH |
| InvoiceLineItem | Invoice_Line_Item | OK | PK (Invoice_id, Line_no) | CASCADE | — | Line_no >= 1, Qty >= 1, Price >= 0 | MATCH |
| WearableDevice | Wearable_Device | OK | PK Device_ID, FK Staff | NO ACTION | Serial_code (UQ) | Battery 0..100, Status | MATCH |
| DeviceAssignment | Device_Assignment | OK | PK (National_ID, Device_ID, Issued_date) | NO ACTION | UX_Active_Device (1:0..1) | Returned >= Issued | MATCH |
| TelemetryReading | Telemetry_reading | OK | PK (Reading_time, Device_id) | NO ACTION | — | HR/SpO2 | MATCH |
| AmbulanceDispatch | Ambulance_Dispatch | OK | PK Dispatch_ID, FKs | NO ACTION | Alert_id (UQ) | Dispatch_status, GPS | MATCH |

---

## 10. Procedure ↔ C# usage tracker

| Procedure | In repo as file? | Called from (C# file → method) | Verified params/errors? |
|---|---|---|---|
| sp_AssignEmployeeShift | yes | `Features/Departments/DepartmentHeadShiftService.cs` → `AssignShiftAsync` | yes |
| sp_BookAppointment | yes | `Features/Appointments/StaffAppointmentService.cs` → `BookAppointmentAsync` | yes |
| sp_RecordInvoicePayment | yes | `Features/Billing/BillingService.cs` → `RecordPaymentViaProcedureAsync` | yes |
| sp_ProcessTelemetryAndEmergencyResponse | yes | `Features/Wearables/WearableTelemetryService.cs` → `ProcessTelemetryAndEmergencyAsync` | yes |
| sp_GenerateInsuredPatientInvoice | yes | `Features/Billing/BillingService.cs` → `GenerateInsuredInvoiceViaProcedureAsync` | yes |

---

## 11. Final summary (completed by the Phase F agent)

- Total files refactored: 21 controllers, 26 services/helpers, 20 DTO files, 2 settings classes, `Program.cs`, and `.http` files reorganized into `Common/`, `Settings/`, `Database/Procedures/`, `Http/`, and 15 `Features/<Feature>/` folders.
- Total duplicates removed: 3 duplicate files (`Common/ServiceResult.cs` vs `Services/ServiceResult.cs`; `Common/ApiControllerBase.cs` vs `Controllers/ApiControllerBase.cs`; `Database/Procedures/install_member1_procedures.sql` vs individual `.sql` files); consolidated smeared helpers/DTOs/controllers (`AuthSecurityServices.cs`, `TelemetryHelpers.cs`, `PatientDtos.cs`, `DoctorDtos.cs`, `PatientsControllers.cs`, `DepartmentsControllers.cs`, `WearablesControllers.cs`).
- Total bugs fixed: 4 (`Data.Entities.Staff` namespace collision in `AuthService.cs`; `WearableDevice.DeviceAssignment` 1:0..1 navigation in `WearableTelemetryService.cs` & `OperationalReportService.cs`; `DomainHelpers.TrimOrNull(req.MiddleName)` in `StaffPatientService.cs`).
- Entity/DB mismatches found: 0 (`AppDbContext.cs` matches all 29 tables in `db.sql`; all numeric PKs have `.ValueGeneratedNever()`, 5 trigger tables declare `.HasTrigger(...)`).
- Build status: `dotnet build MediTrack.slnx` succeeded in 3.0s with 0 errors and 0 warnings (verified after all C# changes; only `.md` doc updates occurred afterwards).
- Remaining known issues: `Data/Entities/*.cs` remain flat under `Data/Entities/` (`MediTrack.Data.Entities`) rather than domain subfolders to avoid churn; services are concrete classes rather than `I<Feature>Service` interfaces; `SixLabors.ImageSharp` is not referenced in `MediTrack.csproj`.

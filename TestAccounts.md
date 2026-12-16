# MediTrack Test Accounts & Credentials

## Accounts

> **Agent Rule:** Update this table whenever you create, confirm, promote, deactivate, or change the password of any user.

| Role / Label | National ID | Username | Email | Current Password | `loginAs` | Confirmed? | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Dev Admin | `00000000000001` | `dev.admin` | `meditrack52@gmail.com` | `1234@567` | `Employee` | Yes | Created via `dev-sign-in-admin` |
| Admin (Primary) | `42345678901234` | `sys.admin2` | `sys.admin2@example.com` | `Passw0rd!123` | `Employee` | Pending | Created in Auth #1.12 |
| Doctor (Primary / Dept Head) | `22345678901234` | `dr.sara` | `kareem422006mf@gmail.com` | `1234@567` | `Employee` / `Patient` | Yes | Promoted to Admin in Auth #19 |
| Staff (Primary) | `32345678901234` | `nurse.omar` | `dummdumm767@gmail.com` | `1234@567` | `Employee` / `Patient` | Yes | Staff + Patient; confirmed via OTP |
| Patient (Primary) | `12345678901234` | `patient.user` | `myemail422006@gmail.com` | `NewPassw0rd!123` | `Patient` | Yes | Confirmed via OTP; password reset in Auth #1.26 |
| Other Patient | `19900000000002` | *(TBD)* | *(Ask user if needed)* | `Passw0rd!123` | `Patient` | Pending | Used in ProfilePicture #12 |
| New Patient (Staff Reg) | `19900000000201` | `patient.201` | `patient.201@example.com` | `Passw0rd!123` | `Patient` | Pending | Created in Patients #25 |
| New Admin (Employees) | `29900000000101` | `emp.admin.101` | `emp.admin.101@example.com` | `Passw0rd!123` | `Employee` | Pending | Created in Employees #4 |
| New Doctor (Employees) | `29900000000102` | `emp.doctor.102` | `emp.doctor.102@example.com` | `Passw0rd!123` | `Employee` | Pending | Created in Employees #5 |
| New Staff (Employees) | `29900000000103` | `emp.staff.103` | `emp.staff.103@example.com` | `Passw0rd!123` | `Employee` | Pending | Created in Employees #6 |
| Test Admin (CreatorReport) | `29900000000001` | `test.admin.29901` | `test.admin.29901@example.com` | `Passw0rd!123` | `Employee` | Pending | Created in AdminCreatorReport #3 |
| Test Doctor (CreatorReport) | `29900000000002` | `test.doctor.29902` | `test.doctor.29902@example.com` | `Passw0rd!123` | `Employee` | Pending | Created in AdminCreatorReport #5 |
| Test Staff (CreatorReport) | `29900000000003` | `test.staff.29903` | `test.staff.29903@example.com` | `Passw0rd!123` | `Employee` | Pending | Created in AdminCreatorReport #7 |

## Provided or changed during testing

| Date | Account | Email | Password | Note |
| :--- | :--- | :--- | :--- | :--- |
| 2026-12-16 | Dev Admin (`00000000000001`) | `meditrack52@gmail.com` | `1234@567` | Provided by user |
| 2026-12-16 | Doctor (`22345678901234`) | `kareem422006mf@gmail.com` | `1234@567` | Provided by user |
| 2026-12-16 | Staff (`32345678901234`) | `dummdumm767@gmail.com` | `1234@567` | Updated to Gmail (`eng-st` did not receive) |
| 2026-12-16 | Patient (`12345678901234`) | `myemail422006@gmail.com` | `NewPassw0rd!123` | Reset in Auth #1.26 |

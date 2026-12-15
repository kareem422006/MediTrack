-- =============================================================================
-- MediTrack Member 1 Stored Procedures Installer (db86605 schema)
-- Run this script against your MediTrack SQL Server database to create or
-- update sp_AssignEmployeeShift and sp_BookAppointment.
-- =============================================================================

CREATE OR ALTER PROCEDURE dbo.sp_AssignEmployeeShift
    @EmployeeNationalId VARCHAR(20),
    @StartDatetime      DATETIME2(0),
    @EndDatetime        DATETIME2(0),
    @ShiftType          VARCHAR(30),
    @ShiftId            BIGINT = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    SET @EmployeeNationalId = LTRIM(RTRIM(ISNULL(@EmployeeNationalId, '')));
    SET @ShiftType          = LTRIM(RTRIM(ISNULL(@ShiftType, '')));

    IF @EmployeeNationalId = ''
        THROW 50002, 'Employee national ID is required.', 1;

    IF @StartDatetime IS NULL OR @EndDatetime IS NULL
        THROW 50002, 'Shift start and end date/time are required.', 1;

    IF @EndDatetime <= @StartDatetime
        THROW 50002, 'Shift end date/time must be after start date/time.', 1;

    IF @ShiftType = ''
        THROW 50002, 'Shift type is required.', 1;

    DECLARE @StartedTransaction BIT = 0;

    BEGIN TRY
        IF @@TRANCOUNT = 0
        BEGIN
            BEGIN TRANSACTION;
            SET @StartedTransaction = 1;
        END

        IF NOT EXISTS (
            SELECT 1
            FROM dbo.Employee
            WHERE National_ID = @EmployeeNationalId
        )
            THROW 50001, 'Employee not found.', 1;

        IF EXISTS (
            SELECT 1
            FROM dbo.Person_Auth
            WHERE National_ID = @EmployeeNationalId
              AND Password_hash IS NULL
              AND Email_confirmed = 0
        )
            THROW 50002, 'Cannot assign a shift to a deactivated employee.', 1;

        IF EXISTS (
            SELECT 1
            FROM dbo.Shift WITH (UPDLOCK, HOLDLOCK)
            WHERE Employee_National_ID = @EmployeeNationalId
              AND Start_datetime < @EndDatetime
              AND End_datetime > @StartDatetime
        )
            THROW 50003, 'Employee already has an overlapping shift during this time window.', 1;

        SELECT @ShiftId = ISNULL(MAX(Shift_ID), 0) + 1
        FROM dbo.Shift WITH (UPDLOCK, HOLDLOCK);

        INSERT INTO dbo.Shift (
            Shift_ID,
            Start_datetime,
            End_datetime,
            Shift_type,
            Employee_National_ID
        )
        VALUES (
            @ShiftId,
            @StartDatetime,
            @EndDatetime,
            @ShiftType,
            @EmployeeNationalId
        );

        IF @StartedTransaction = 1
            COMMIT TRANSACTION;

        SELECT
            Shift_ID,
            Start_datetime,
            End_datetime,
            Shift_type,
            Employee_National_ID
        FROM dbo.Shift
        WHERE Shift_ID = @ShiftId;
    END TRY
    BEGIN CATCH
        IF @StartedTransaction = 1 AND @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;

        THROW;
    END CATCH
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_BookAppointment
    @PatientNationalId VARCHAR(20),
    @DoctorNationalId  VARCHAR(20),
    @AppointmentDate   DATE,
    @AppointmentTime   TIME(0),
    @Reason            VARCHAR(250),
    @AppointmentId     BIGINT = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    SET @PatientNationalId = LTRIM(RTRIM(ISNULL(@PatientNationalId, '')));
    SET @DoctorNationalId  = LTRIM(RTRIM(ISNULL(@DoctorNationalId, '')));
    SET @Reason            = LTRIM(RTRIM(ISNULL(@Reason, '')));

    IF @PatientNationalId = ''
        THROW 50002, 'Patient national ID is required.', 1;

    IF @DoctorNationalId = ''
        THROW 50002, 'Doctor national ID is required.', 1;

    IF @PatientNationalId = @DoctorNationalId
        THROW 50002, 'A doctor cannot book an appointment with themselves.', 1;

    IF @AppointmentDate IS NULL OR @AppointmentTime IS NULL
        THROW 50002, 'Appointment date and time are required.', 1;

    IF @Reason = ''
        THROW 50002, 'Appointment reason is required.', 1;

    DECLARE @ApptMoment DATETIME2(0) = DATEADD(
        SECOND,
        DATEDIFF(SECOND, CAST('00:00:00' AS TIME(0)), @AppointmentTime),
        CAST(@AppointmentDate AS DATETIME2(0)));

    DECLARE @StartedTransaction BIT = 0;

    BEGIN TRY
        IF @@TRANCOUNT = 0
        BEGIN
            BEGIN TRANSACTION;
            SET @StartedTransaction = 1;
        END

        IF NOT EXISTS (
            SELECT 1
            FROM dbo.Patient
            WHERE National_ID = @PatientNationalId
        )
            THROW 50001, 'Patient not found.', 1;

        IF NOT EXISTS (
            SELECT 1
            FROM dbo.Doctor
            WHERE National_ID = @DoctorNationalId
        )
            THROW 50001, 'Doctor not found.', 1;

        IF EXISTS (
            SELECT 1
            FROM dbo.Person_Auth
            WHERE National_ID = @DoctorNationalId
              AND Password_hash IS NULL
              AND Email_confirmed = 0
        )
            THROW 50002, 'Selected doctor account is deactivated.', 1;

        IF EXISTS (
            SELECT 1
            FROM dbo.Appointment WITH (UPDLOCK, HOLDLOCK)
            WHERE Doctor_National_ID = @DoctorNationalId
              AND Appointment_date = @AppointmentDate
              AND Appointment_time = @AppointmentTime
              AND Appt_status NOT IN ('Cancelled', 'Canceled')
        )
            THROW 50003, 'Doctor already has an appointment at the requested date and time.', 1;

        IF EXISTS (
            SELECT 1
            FROM dbo.Surgery
            WHERE Doctor_National_ID = @DoctorNationalId
              AND Surgery_status NOT IN ('Cancelled', 'Canceled', 'Completed')
              AND @ApptMoment >= Start_datetime
              AND @ApptMoment < End_datetime
        )
            THROW 50003, 'Doctor has a scheduled surgery during the requested date and time.', 1;

        IF EXISTS (
            SELECT 1
            FROM dbo.Appointment WITH (UPDLOCK, HOLDLOCK)
            WHERE Patient_National_ID = @PatientNationalId
              AND Appointment_date = @AppointmentDate
              AND Appointment_time = @AppointmentTime
              AND Appt_status NOT IN ('Cancelled', 'Canceled')
        )
            THROW 50003, 'Patient already has an appointment at the requested date and time.', 1;

        IF EXISTS (
            SELECT 1
            FROM dbo.Surgery
            WHERE Patient_National_ID = @PatientNationalId
              AND Surgery_status NOT IN ('Cancelled', 'Canceled', 'Completed')
              AND @ApptMoment >= Start_datetime
              AND @ApptMoment < End_datetime
        )
            THROW 50003, 'Patient has a scheduled surgery during the requested date and time.', 1;

        SELECT @AppointmentId = ISNULL(MAX(Appointment_ID), 0) + 1
        FROM dbo.Appointment WITH (UPDLOCK, HOLDLOCK);

        INSERT INTO dbo.Appointment (
            Appointment_ID,
            Appointment_date,
            Appointment_time,
            Appt_status,
            Reason,
            Patient_National_ID,
            Doctor_National_ID
        )
        VALUES (
            @AppointmentId,
            @AppointmentDate,
            @AppointmentTime,
            'Scheduled',
            @Reason,
            @PatientNationalId,
            @DoctorNationalId
        );

        IF @StartedTransaction = 1
            COMMIT TRANSACTION;

        SELECT
            Appointment_ID,
            Appointment_date,
            Appointment_time,
            Appt_status,
            Reason,
            Patient_National_ID,
            Doctor_National_ID
        FROM dbo.Appointment
        WHERE Appointment_ID = @AppointmentId;
    END TRY
    BEGIN CATCH
        IF @StartedTransaction = 1 AND @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;

        THROW;
    END CATCH
END;
GO

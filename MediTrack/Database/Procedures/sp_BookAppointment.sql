-- =============================================================================
-- Stored Procedure: dbo.sp_BookAppointment
-- Member 1 - Task #20
-- Schedules an outpatient appointment after checking doctor and patient
-- availability (against active appointments and active surgeries).
--
-- Custom Error Codes:
--   50001 - Not Found (patient or doctor does not exist)
--   50002 - Validation Failed (missing/invalid arguments or deactivated doctor)
--   50003 - Conflict (doctor or patient is not available at requested slot)
-- =============================================================================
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

        -- Doctor appointment slot availability check
        IF EXISTS (
            SELECT 1
            FROM dbo.Appointment WITH (UPDLOCK, HOLDLOCK)
            WHERE Doctor_National_ID = @DoctorNationalId
              AND Appointment_date = @AppointmentDate
              AND Appointment_time = @AppointmentTime
              AND Appt_status NOT IN ('Cancelled', 'No-Show')
        )
            THROW 50003, 'Doctor already has an appointment at the requested date and time.', 1;

        -- Doctor surgery schedule availability check
        IF EXISTS (
            SELECT 1
            FROM dbo.Surgery
            WHERE Doctor_National_ID = @DoctorNationalId
              AND Surgery_date BETWEEN DATEADD(DAY, -1, @AppointmentDate) AND @AppointmentDate
              AND Surgery_status NOT IN ('Cancelled', 'Completed')
              AND @ApptMoment >= DATEADD(
                      SECOND,
                      DATEDIFF(SECOND, CAST('00:00:00' AS TIME(0)), Start_time),
                      CAST(Surgery_date AS DATETIME2(0)))
              AND @ApptMoment < (
                  CASE
                      WHEN End_time > Start_time THEN
                          DATEADD(
                              SECOND,
                              DATEDIFF(SECOND, CAST('00:00:00' AS TIME(0)), End_time),
                              CAST(Surgery_date AS DATETIME2(0)))
                      ELSE
                          DATEADD(
                              SECOND,
                              DATEDIFF(SECOND, CAST('00:00:00' AS TIME(0)), End_time),
                              DATEADD(DAY, 1, CAST(Surgery_date AS DATETIME2(0))))
                  END
              )
        )
            THROW 50003, 'Doctor has a scheduled surgery during the requested date and time.', 1;

        -- Patient appointment slot availability check
        IF EXISTS (
            SELECT 1
            FROM dbo.Appointment WITH (UPDLOCK, HOLDLOCK)
            WHERE Patient_National_ID = @PatientNationalId
              AND Appointment_date = @AppointmentDate
              AND Appointment_time = @AppointmentTime
              AND Appt_status NOT IN ('Cancelled', 'No-Show')
        )
            THROW 50003, 'Patient already has an appointment at the requested date and time.', 1;

        -- Patient surgery schedule availability check
        IF EXISTS (
            SELECT 1
            FROM dbo.Surgery
            WHERE Patient_National_ID = @PatientNationalId
              AND Surgery_date BETWEEN DATEADD(DAY, -1, @AppointmentDate) AND @AppointmentDate
              AND Surgery_status NOT IN ('Cancelled', 'Completed')
              AND @ApptMoment >= DATEADD(
                      SECOND,
                      DATEDIFF(SECOND, CAST('00:00:00' AS TIME(0)), Start_time),
                      CAST(Surgery_date AS DATETIME2(0)))
              AND @ApptMoment < (
                  CASE
                      WHEN End_time > Start_time THEN
                          DATEADD(
                              SECOND,
                              DATEDIFF(SECOND, CAST('00:00:00' AS TIME(0)), End_time),
                              CAST(Surgery_date AS DATETIME2(0)))
                      ELSE
                          DATEADD(
                              SECOND,
                              DATEDIFF(SECOND, CAST('00:00:00' AS TIME(0)), End_time),
                              DATEADD(DAY, 1, CAST(Surgery_date AS DATETIME2(0))))
                  END
              )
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

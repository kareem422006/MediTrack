-- =============================================================================
-- Stored Procedure: dbo.sp_AssignEmployeeShift
-- Member 1 - Task #19
-- Assigns a work shift to an employee while checking for time overlaps
-- (including overnight shifts that cross midnight across adjacent days).
--
-- Custom Error Codes:
--   50001 - Not Found (employee does not exist)
--   50002 - Validation Failed (missing/invalid arguments or deactivated employee)
--   50003 - Conflict (overlapping shift exists for this employee)
-- =============================================================================
CREATE OR ALTER PROCEDURE dbo.sp_AssignEmployeeShift
    @EmployeeNationalId VARCHAR(20),
    @ShiftDate          DATE,
    @StartTime          TIME(0),
    @EndTime            TIME(0),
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

    IF @ShiftDate IS NULL OR @StartTime IS NULL OR @EndTime IS NULL
        THROW 50002, 'Shift date, start time, and end time are required.', 1;

    IF @StartTime = @EndTime
        THROW 50002, 'Shift start time and end time cannot be the same.', 1;

    IF @ShiftType = ''
        THROW 50002, 'Shift type is required.', 1;

    DECLARE @NewStart DATETIME2(0) = DATEADD(
        SECOND,
        DATEDIFF(SECOND, CAST('00:00:00' AS TIME(0)), @StartTime),
        CAST(@ShiftDate AS DATETIME2(0)));

    DECLARE @NewEnd DATETIME2(0) =
        CASE
            WHEN @EndTime > @StartTime THEN
                DATEADD(
                    SECOND,
                    DATEDIFF(SECOND, CAST('00:00:00' AS TIME(0)), @EndTime),
                    CAST(@ShiftDate AS DATETIME2(0)))
            ELSE
                DATEADD(
                    SECOND,
                    DATEDIFF(SECOND, CAST('00:00:00' AS TIME(0)), @EndTime),
                    DATEADD(DAY, 1, CAST(@ShiftDate AS DATETIME2(0))))
        END;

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
              AND Shift_date BETWEEN DATEADD(DAY, -1, @ShiftDate) AND DATEADD(DAY, 1, @ShiftDate)
              AND DATEADD(
                      SECOND,
                      DATEDIFF(SECOND, CAST('00:00:00' AS TIME(0)), Start_time),
                      CAST(Shift_date AS DATETIME2(0))
                  ) < @NewEnd
              AND (
                  CASE
                      WHEN End_time > Start_time THEN
                          DATEADD(
                              SECOND,
                              DATEDIFF(SECOND, CAST('00:00:00' AS TIME(0)), End_time),
                              CAST(Shift_date AS DATETIME2(0)))
                      ELSE
                          DATEADD(
                              SECOND,
                              DATEDIFF(SECOND, CAST('00:00:00' AS TIME(0)), End_time),
                              DATEADD(DAY, 1, CAST(Shift_date AS DATETIME2(0))))
                  END
              ) > @NewStart
        )
            THROW 50003, 'Employee already has an overlapping shift during this time window.', 1;

        SELECT @ShiftId = ISNULL(MAX(Shift_ID), 0) + 1
        FROM dbo.Shift WITH (UPDLOCK, HOLDLOCK);

        INSERT INTO dbo.Shift (
            Shift_ID,
            Shift_date,
            Start_time,
            End_time,
            Shift_type,
            Employee_National_ID
        )
        VALUES (
            @ShiftId,
            @ShiftDate,
            @StartTime,
            @EndTime,
            @ShiftType,
            @EmployeeNationalId
        );

        IF @StartedTransaction = 1
            COMMIT TRANSACTION;

        SELECT
            Shift_ID,
            Shift_date,
            Start_time,
            End_time,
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

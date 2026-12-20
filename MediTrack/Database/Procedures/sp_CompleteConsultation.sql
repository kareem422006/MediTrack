-- ============================================================================
-- 28. [Complex Procedure] sp_CompleteConsultation
-- Atomically:
--   1. Validates Appointment & Doctor ownership and marks Appointment 'Completed'
--   2. Creates the Medical_record row (+ optional Medical_Record_Symptom rows)
--   3. Issues all ordered Diagnostic Tests into [dbo].[Test_order]
--   4. Issues all Prescriptions into [dbo].[Prescription]
-- If ANY check or insert fails, the entire consultation rolls back.
--
-- JSON parameter formats:
--   @SymptomsJson:      '["Fever","Persistent cough"]'   (optional)
--   @TestIdsJson:       '["TST-001","TST-002"]'          (optional; IDs in dbo.Diagnostic_test)
--   @PrescriptionsJson: '[{"medicationName":"Amoxicillin","dosage":500,"frequency":"3x daily","duration":"7 days","quantity":21}]'
-- ============================================================================
CREATE OR ALTER PROCEDURE [dbo].[sp_CompleteConsultation]
    @AppointmentId     BIGINT,
    @Diagnosis         VARCHAR(500),
    @Notes             VARCHAR(500)  = NULL,
    @DoctorNationalId  VARCHAR(20)   = NULL, -- Optional guard: if supplied, must match Appointment.Doctor_National_ID
    @RecordDate        DATETIME      = NULL, -- Defaults to current UTC time
    @SymptomsJson      NVARCHAR(MAX) = NULL, -- Optional JSON array of symptom strings
    @TestIdsJson       NVARCHAR(MAX) = NULL, -- Optional JSON array of Diagnostic_test.Test_id strings
    @PrescriptionsJson NVARCHAR(MAX) = NULL  -- Optional JSON array of prescription objects
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF @AppointmentId IS NULL
        THROW 50050, 'Appointment ID is required.', 1;

    SET @Diagnosis = LTRIM(RTRIM(ISNULL(@Diagnosis, '')));
    IF @Diagnosis = ''
        THROW 50051, 'Diagnosis is required.', 1;

    DECLARE @TrimmedNotes    VARCHAR(500)  = NULLIF(LTRIM(RTRIM(@Notes)), '');
    DECLARE @TrimmedDoctorId VARCHAR(20)   = NULLIF(LTRIM(RTRIM(@DoctorNationalId)), '');
    DECLARE @TrimmedSympJson NVARCHAR(MAX) = NULLIF(LTRIM(RTRIM(@SymptomsJson)), '');
    DECLARE @TrimmedTestJson NVARCHAR(MAX) = NULLIF(LTRIM(RTRIM(@TestIdsJson)), '');
    DECLARE @TrimmedRxJson   NVARCHAR(MAX) = NULLIF(LTRIM(RTRIM(@PrescriptionsJson)), '');

    IF @TrimmedSympJson IS NOT NULL AND ISJSON(@TrimmedSympJson) <> 1
        THROW 50052, '@SymptomsJson is not valid JSON.', 1;

    IF @TrimmedTestJson IS NOT NULL AND ISJSON(@TrimmedTestJson) <> 1
        THROW 50053, '@TestIdsJson is not valid JSON.', 1;

    IF @TrimmedRxJson IS NOT NULL AND ISJSON(@TrimmedRxJson) <> 1
        THROW 50054, '@PrescriptionsJson is not valid JSON.', 1;

    -- Parse JSON payloads into table variables and validate before touching tables
    DECLARE @Symptoms TABLE (
        Symptom VARCHAR(100) NOT NULL PRIMARY KEY
    );

    IF @TrimmedSympJson IS NOT NULL
    BEGIN
        IF EXISTS (
            SELECT 1
            FROM OPENJSON(@TrimmedSympJson)
            WHERE LTRIM(RTRIM(ISNULL([value], ''))) = ''
               OR LEN(LTRIM(RTRIM([value]))) > 100
        )
            THROW 50055, 'Every symptom must be a non-empty string up to 100 characters.', 1;

        INSERT INTO @Symptoms (Symptom)
        SELECT DISTINCT CAST(LTRIM(RTRIM([value])) AS VARCHAR(100))
        FROM OPENJSON(@TrimmedSympJson);
    END

    DECLARE @Tests TABLE (
        TestId VARCHAR(50) NOT NULL PRIMARY KEY
    );

    IF @TrimmedTestJson IS NOT NULL
    BEGIN
        IF EXISTS (
            SELECT 1
            FROM OPENJSON(@TrimmedTestJson)
            WHERE LTRIM(RTRIM(ISNULL([value], ''))) = ''
               OR LEN(LTRIM(RTRIM([value]))) > 50
        )
            THROW 50056, 'Every TestId must be a non-empty string up to 50 characters.', 1;

        INSERT INTO @Tests (TestId)
        SELECT DISTINCT CAST(LTRIM(RTRIM([value])) AS VARCHAR(50))
        FROM OPENJSON(@TrimmedTestJson);
    END

    DECLARE @Prescriptions TABLE (
        RowNum         INT           IDENTITY(1, 1) PRIMARY KEY,
        MedicationName VARCHAR(50)   NOT NULL,
        Dosage         DECIMAL(10,3) NOT NULL,
        Frequency      VARCHAR(50)   NOT NULL,
        Duration       VARCHAR(50)   NOT NULL,
        Quantity       INT           NOT NULL
    );

    IF @TrimmedRxJson IS NOT NULL
    BEGIN
        DECLARE @RawRx TABLE (
            MedicationName NVARCHAR(200) NULL,
            DosageText     NVARCHAR(50)  NULL,
            Frequency      NVARCHAR(200) NULL,
            Duration       NVARCHAR(200) NULL,
            QuantityText   NVARCHAR(50)  NULL
        );

        INSERT INTO @RawRx (MedicationName, DosageText, Frequency, Duration, QuantityText)
        SELECT
            LTRIM(RTRIM(medicationName)),
            LTRIM(RTRIM(dosage)),
            LTRIM(RTRIM(frequency)),
            LTRIM(RTRIM(duration)),
            LTRIM(RTRIM(quantity))
        FROM OPENJSON(@TrimmedRxJson)
        WITH (
            medicationName NVARCHAR(200) '$.medicationName',
            dosage         NVARCHAR(50)  '$.dosage',
            frequency      NVARCHAR(200) '$.frequency',
            duration       NVARCHAR(200) '$.duration',
            quantity       NVARCHAR(50)  '$.quantity'
        );

        -- Validate string lengths and CK_Prescription_Positive_Amounts
        IF EXISTS (
            SELECT 1
            FROM @RawRx
            WHERE ISNULL(MedicationName, '') = '' OR LEN(MedicationName) > 50
               OR ISNULL(Frequency, '')      = '' OR LEN(Frequency)      > 50
               OR ISNULL(Duration, '')       = '' OR LEN(Duration)       > 50
               OR TRY_CAST(DosageText AS DECIMAL(10,3)) IS NULL
               OR TRY_CAST(DosageText AS DECIMAL(10,3)) <= 0
               OR TRY_CAST(QuantityText AS INT) IS NULL
               OR TRY_CAST(QuantityText AS INT) <= 0
        )
            THROW 50057, 'Each prescription requires medicationName/frequency/duration (1-50 chars), dosage > 0, and integer quantity > 0.', 1;

        INSERT INTO @Prescriptions (MedicationName, Dosage, Frequency, Duration, Quantity)
        SELECT
            CAST(MedicationName AS VARCHAR(50)),
            CAST(DosageText     AS DECIMAL(10,3)),
            CAST(Frequency      AS VARCHAR(50)),
            CAST(Duration       AS VARCHAR(50)),
            CAST(QuantityText   AS INT)
        FROM @RawRx;
    END

    DECLARE @StartedTransaction BIT = 0;

    BEGIN TRY
        IF @@TRANCOUNT = 0
        BEGIN
            BEGIN TRANSACTION;
            SET @StartedTransaction = 1;
        END

        -- 1. Lock and verify Appointment
        DECLARE @ApptStatus        VARCHAR(30);
        DECLARE @PatientNationalId VARCHAR(20);
        DECLARE @ApptDoctorId      VARCHAR(20);

        SELECT
            @ApptStatus        = Appt_status,
            @PatientNationalId = Patient_National_ID,
            @ApptDoctorId      = Doctor_National_ID
        FROM dbo.Appointment WITH (UPDLOCK, HOLDLOCK)
        WHERE Appointment_ID = @AppointmentId;

        IF @ApptStatus IS NULL
            THROW 50058, 'Appointment not found.', 1;

        IF @TrimmedDoctorId IS NOT NULL AND @ApptDoctorId <> @TrimmedDoctorId
            THROW 50059, 'Only the assigned appointment doctor can complete this consultation.', 1;

        IF @ApptStatus IN ('Cancelled', 'Canceled', 'No-Show')
            THROW 50060, 'Cannot complete a cancelled or no-show appointment.', 1;

        IF @ApptStatus = 'Completed'
            THROW 50061, 'Appointment is already completed.', 1;

        -- Verify all requested diagnostic tests exist in catalog before inserting anything
        IF EXISTS (
            SELECT 1
            FROM @Tests AS t
            WHERE NOT EXISTS (
                SELECT 1
                FROM dbo.Diagnostic_test AS dt
                WHERE dt.Test_id = t.TestId
            )
        )
            THROW 50062, 'One or more Test_id values do not exist in Diagnostic_test.', 1;

        UPDATE dbo.Appointment
        SET Appt_status = 'Completed'
        WHERE Appointment_ID = @AppointmentId;

        -- 2. Create Medical_record (matches CK_Medical_record_Updated_Date)
        DECLARE @Now                  DATETIME    = CAST(CONVERT(VARCHAR(19), GETUTCDATE(), 120) AS DATETIME);
        DECLARE @EffectiveRecordDate  DATETIME    = COALESCE(@RecordDate, @Now);
        DECLARE @EffectiveLastUpdated DATETIME    = CASE WHEN @EffectiveRecordDate > @Now THEN @EffectiveRecordDate ELSE @Now END;
        DECLARE @RecordId             VARCHAR(50) = 'REC-' + CONVERT(VARCHAR(8), @Now, 112) + '-' + LEFT(REPLACE(CONVERT(VARCHAR(36), NEWID()), '-', ''), 12);

        INSERT INTO dbo.Medical_record (
            Record_id,
            Patient_National_ID,
            Doctor_National_ID,
            Record_date,
            Last_updated,
            Diagnosis,
            Notes
        )
        VALUES (
            @RecordId,
            @PatientNationalId,
            @ApptDoctorId,
            @EffectiveRecordDate,
            @EffectiveLastUpdated,
            @Diagnosis,
            @TrimmedNotes
        );

        -- Optional symptoms
        IF EXISTS (SELECT 1 FROM @Symptoms)
        BEGIN
            INSERT INTO dbo.Medical_Record_Symptom (Record_id, Symptom)
            SELECT @RecordId, Symptom
            FROM @Symptoms;
        END

        -- 3. Issue all ordered diagnostic tests (Order_no max 20 chars)
        IF EXISTS (SELECT 1 FROM @Tests)
        BEGIN
            INSERT INTO dbo.Test_order (
                Order_status,
                Order_date,
                Result_upload_date,
                Result_notes,
                Result_value,
                Order_no,
                Record_id,
                Test_id,
                Performed_by
            )
            SELECT
                'Pending',
                @EffectiveLastUpdated,
                NULL,
                NULL,
                NULL,
                'ORD-' + LEFT(REPLACE(CONVERT(VARCHAR(36), NEWID()), '-', ''), 12),
                @RecordId,
                t.TestId,
                NULL
            FROM @Tests AS t;
        END

        -- 4. Issue all prescriptions (CK_Prescription_Dispense_Pair: both Dispensed_* NULL)
        IF EXISTS (SELECT 1 FROM @Prescriptions)
        BEGIN
            INSERT INTO dbo.Prescription (
                Rx_status,
                Quantity,
                Duration,
                Frequency,
                Dosage,
                Medication_name,
                Prescription_no,
                Record_id,
                Dispensed_by,
                Dispensed_date
            )
            SELECT
                'Active',
                p.Quantity,
                p.Duration,
                p.Frequency,
                p.Dosage,
                p.MedicationName,
                'RX-' + RIGHT('000' + CAST(p.RowNum AS VARCHAR(10)), 3) + '-' + LEFT(REPLACE(CONVERT(VARCHAR(36), NEWID()), '-', ''), 12),
                @RecordId,
                NULL,
                NULL
            FROM @Prescriptions AS p;
        END

        IF @StartedTransaction = 1
            COMMIT TRANSACTION;

        DECLARE @SymptomsCount INT = (SELECT COUNT(*) FROM @Symptoms);
        DECLARE @TestsCount    INT = (SELECT COUNT(*) FROM @Tests);
        DECLARE @RxCount       INT = (SELECT COUNT(*) FROM @Prescriptions);

        -- Return consultation summary + created orders & prescriptions
        SELECT
            @AppointmentId        AS AppointmentId,
            'Completed'           AS ApptStatus,
            @RecordId             AS RecordId,
            @PatientNationalId    AS PatientNationalId,
            @ApptDoctorId         AS DoctorNationalId,
            @EffectiveRecordDate  AS RecordDate,
            @Diagnosis            AS Diagnosis,
            @SymptomsCount        AS SymptomsInserted,
            @TestsCount           AS TestOrdersIssued,
            @RxCount              AS PrescriptionsIssued;

        SELECT
            t.Order_no     AS OrderNo,
            t.Record_id    AS RecordId,
            t.Test_id      AS TestId,
            dt.Test_name   AS TestName,
            t.Order_status AS OrderStatus,
            t.Order_date   AS OrderDate
        FROM dbo.Test_order AS t
        INNER JOIN dbo.Diagnostic_test AS dt
            ON dt.Test_id = t.Test_id
        WHERE t.Record_id = @RecordId;

        SELECT
            Prescription_no AS PrescriptionNo,
            Record_id       AS RecordId,
            Medication_name AS MedicationName,
            Dosage          AS Dosage,
            Frequency       AS Frequency,
            Duration        AS Duration,
            Quantity        AS Quantity,
            Rx_status       AS RxStatus
        FROM dbo.Prescription
        WHERE Record_id = @RecordId;
    END TRY
    BEGIN CATCH
        IF @StartedTransaction = 1 AND @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;

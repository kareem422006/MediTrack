-- ============================================================================
-- 26. [Simple Procedure] sp_RecordVitalSigns
-- Records a patient's routine vital signs measurement in [dbo].[Vital_signs].
-- Validates Patient FK, optional Staff FK, CK_Vital_signs_Has_Data,
-- CK_Vital_signs_Ranges, and composite PK uniqueness (Recorded_at, National_ID).
-- ============================================================================
CREATE OR ALTER PROCEDURE [dbo].[sp_RecordVitalSigns]
    @PatientNationalId VARCHAR(20),
    @RecordedBy        VARCHAR(20)  = NULL, -- Optional Staff National_ID (must exist in dbo.Staff if provided)
    @HeartRate         INT          = NULL, -- Allowed: 20 to 300
    @Weight            FLOAT        = NULL, -- Allowed: > 0 and <= 500
    @Temperature       FLOAT        = NULL, -- Allowed: 25 to 46
    @OxygenSaturation  FLOAT        = NULL, -- Allowed: 0 to 100
    @BloodPressure     VARCHAR(50)  = NULL, -- e.g. '120/80'
    @RecordedAt        DATETIME     = NULL  -- Defaults to current UTC time (whole seconds)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    SET @PatientNationalId = LTRIM(RTRIM(ISNULL(@PatientNationalId, '')));
    DECLARE @TrimmedRecordedBy   VARCHAR(20) = NULLIF(LTRIM(RTRIM(@RecordedBy)), '');
    DECLARE @TrimmedBloodPress   VARCHAR(50) = NULLIF(LTRIM(RTRIM(@BloodPressure)), '');
    DECLARE @EffectiveRecordedAt DATETIME    = COALESCE(@RecordedAt, CAST(CONVERT(VARCHAR(19), GETUTCDATE(), 120) AS DATETIME));

    IF @PatientNationalId = ''
        THROW 50030, 'Patient national ID is required.', 1;

    -- Matches CK_Vital_signs_Has_Data
    IF @HeartRate IS NULL
       AND @Weight IS NULL
       AND @Temperature IS NULL
       AND @OxygenSaturation IS NULL
       AND @TrimmedBloodPress IS NULL
        THROW 50031, 'At least one vital sign measurement is required.', 1;

    -- Matches CK_Vital_signs_Ranges
    IF @HeartRate IS NOT NULL AND (@HeartRate < 20 OR @HeartRate > 300)
        THROW 50032, 'Heart rate must be between 20 and 300 bpm.', 1;

    IF @Weight IS NOT NULL AND (@Weight <= 0 OR @Weight > 500)
        THROW 50033, 'Weight must be greater than 0 and at most 500.', 1;

    IF @Temperature IS NOT NULL AND (@Temperature < 25 OR @Temperature > 46)
        THROW 50034, 'Temperature must be between 25 and 46 degrees.', 1;

    IF @OxygenSaturation IS NOT NULL AND (@OxygenSaturation < 0 OR @OxygenSaturation > 100)
        THROW 50035, 'Oxygen saturation must be between 0 and 100.', 1;

    DECLARE @StartedTransaction BIT = 0;

    BEGIN TRY
        IF @@TRANCOUNT = 0
        BEGIN
            BEGIN TRANSACTION;
            SET @StartedTransaction = 1;
        END

        IF NOT EXISTS (SELECT 1 FROM dbo.Patient WHERE National_ID = @PatientNationalId)
            THROW 50036, 'Patient not found.', 1;

        IF @TrimmedRecordedBy IS NOT NULL
           AND NOT EXISTS (SELECT 1 FROM dbo.Staff WHERE National_ID = @TrimmedRecordedBy)
            THROW 50037, 'Recording staff member not found.', 1;

        IF EXISTS (
            SELECT 1
            FROM dbo.Vital_signs WITH (UPDLOCK, HOLDLOCK)
            WHERE Recorded_at = @EffectiveRecordedAt
              AND National_ID = @PatientNationalId
        )
            THROW 50038, 'Vital signs for this patient at the exact same timestamp already exist.', 1;

        INSERT INTO dbo.Vital_signs (
            Heart_rate,
            Weight,
            Temperature,
            Oxygen_saturation,
            Blood_pressure,
            Recorded_at,
            National_ID,
            Recorded_by,
            Tele_Reading_time,
            Tele_Device_id
        )
        VALUES (
            @HeartRate,
            @Weight,
            @Temperature,
            @OxygenSaturation,
            @TrimmedBloodPress,
            @EffectiveRecordedAt,
            @PatientNationalId,
            @TrimmedRecordedBy,
            NULL,
            NULL
        );

        IF @StartedTransaction = 1
            COMMIT TRANSACTION;

        SELECT
            Recorded_at       AS RecordedAt,
            National_ID       AS PatientNationalId,
            Heart_rate        AS HeartRate,
            Weight            AS Weight,
            Temperature       AS Temperature,
            Oxygen_saturation AS OxygenSaturation,
            Blood_pressure    AS BloodPressure,
            Recorded_by       AS RecordedBy
        FROM dbo.Vital_signs
        WHERE Recorded_at = @EffectiveRecordedAt
          AND National_ID = @PatientNationalId;
    END TRY
    BEGIN CATCH
        IF @StartedTransaction = 1 AND @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;

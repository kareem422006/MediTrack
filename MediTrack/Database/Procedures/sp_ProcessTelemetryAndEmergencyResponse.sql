-- ============================================================================
-- Stored Procedure: dbo.sp_ProcessTelemetryAndEmergencyResponse
-- Logs wearable telemetry into vital signs, raises a clinical alert on anomalies,
-- and dispatches an ambulance unit when critical.
-- ============================================================================
CREATE OR ALTER PROCEDURE [dbo].[sp_ProcessTelemetryAndEmergencyResponse]
    @DeviceId BIGINT,
    @ReadingTime DATETIME = NULL,
    @HeartRateBpm INT = NULL,
    @SpO2Percentage FLOAT = NULL,
    @EcgRhythm VARCHAR(50) = NULL,
    @BloodPressure VARCHAR(50) = NULL,
    @GpsLatitude FLOAT = NULL,
    @GpsLongitude FLOAT = NULL,
    @VehiclePlate VARCHAR(10) = NULL,
    @DispatchedBy VARCHAR(20) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @EffectiveReadingTime DATETIME = COALESCE(@ReadingTime, GETUTCDATE());
    DECLARE @TrimmedEcg VARCHAR(50) = NULLIF(LTRIM(RTRIM(@EcgRhythm)), '');

    IF @HeartRateBpm IS NULL AND @SpO2Percentage IS NULL AND @TrimmedEcg IS NULL
        THROW 50014, 'At least one telemetry metric (heart rate, SpO2, or ECG rhythm) is required.', 1;

    IF @HeartRateBpm IS NOT NULL AND (@HeartRateBpm < 20 OR @HeartRateBpm > 300)
        THROW 50015, 'Heart rate must be between 20 and 300 bpm.', 1;

    IF @SpO2Percentage IS NOT NULL AND (@SpO2Percentage < 0 OR @SpO2Percentage > 100)
        THROW 50016, 'SpO2 percentage must be between 0 and 100.', 1;

    DECLARE @FallbackStaffId VARCHAR(20);
    DECLARE @PatientNationalId VARCHAR(20);

    SELECT @FallbackStaffId = Configured_by
    FROM dbo.Wearable_Device
    WHERE Device_ID = @DeviceId;

    IF @FallbackStaffId IS NULL
        THROW 50010, 'Wearable device not found.', 1;

    IF @DispatchedBy IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.Staff WHERE National_ID = @DispatchedBy)
        THROW 50011, 'Specified staff member was not found.', 1;

    SELECT TOP (1) @PatientNationalId = National_ID
    FROM dbo.Device_Assignment
    WHERE Device_ID = @DeviceId
      AND Issued_date <= CAST(@EffectiveReadingTime AS DATE)
      AND (Returned_date IS NULL OR Returned_date >= CAST(@EffectiveReadingTime AS DATE))
    ORDER BY Issued_date DESC;

    IF @PatientNationalId IS NULL
        THROW 50012, 'Wearable device is not actively assigned to any patient.', 1;

    DECLARE @EffectiveStaffId VARCHAR(20) = COALESCE(@DispatchedBy, @FallbackStaffId);

    -- Compute anomaly score (0 - 100) matching TelemetryAnomalyHelper
    DECLARE @AnomalyScore FLOAT = 0.0;
    DECLARE @NormalizedEcg VARCHAR(50) = LOWER(LTRIM(RTRIM(ISNULL(@EcgRhythm, ''))));

    IF @HeartRateBpm IS NOT NULL
    BEGIN
        IF @HeartRateBpm < 40 OR @HeartRateBpm > 140
            SET @AnomalyScore += 45.0;
        ELSE IF @HeartRateBpm < 50 OR @HeartRateBpm > 120
            SET @AnomalyScore += 30.0;
        ELSE IF @HeartRateBpm < 60 OR @HeartRateBpm > 100
            SET @AnomalyScore += 15.0;
    END

    IF @SpO2Percentage IS NOT NULL
    BEGIN
        IF @SpO2Percentage < 88.0
            SET @AnomalyScore += 45.0;
        ELSE IF @SpO2Percentage < 92.0
            SET @AnomalyScore += 30.0;
        ELSE IF @SpO2Percentage < 95.0
            SET @AnomalyScore += 15.0;
    END

    IF @NormalizedEcg <> ''
       AND @NormalizedEcg NOT IN ('normal', 'normal sinus', 'sinus rhythm', 'nsr')
    BEGIN
        IF @NormalizedEcg IN ('vtach', 'ventricular tachycardia', 'vfib', 'ventricular fibrillation', 'asystole', 'st elevation', 'stemi')
            SET @AnomalyScore += 50.0;
        ELSE IF @NormalizedEcg IN ('afib', 'atrial fibrillation', 'svt', 'bradycardia', 'tachycardia', 'arrhythmia')
            SET @AnomalyScore += 30.0;
        ELSE
            SET @AnomalyScore += 20.0;
    END

    IF @AnomalyScore > 100.0
        SET @AnomalyScore = 100.0;

    DECLARE @SeverityLevel VARCHAR(50) = NULL;
    DECLARE @AlertType VARCHAR(100) = NULL;

    IF @AnomalyScore >= 70.0
       OR (@HeartRateBpm IS NOT NULL AND (@HeartRateBpm < 40 OR @HeartRateBpm > 140))
       OR (@SpO2Percentage IS NOT NULL AND @SpO2Percentage < 88.0)
       OR @NormalizedEcg IN ('vtach', 'ventricular tachycardia', 'vfib', 'ventricular fibrillation', 'asystole', 'st elevation', 'stemi')
    BEGIN
        SET @SeverityLevel = 'Critical';
        SET @AlertType = 'Critical Telemetry Emergency';
    END
    ELSE IF @AnomalyScore >= 40.0
    BEGIN
        SET @SeverityLevel = 'High';
        SET @AlertType = 'High-Risk Telemetry Anomaly';
    END
    ELSE IF @AnomalyScore >= 20.0
    BEGIN
        SET @SeverityLevel = 'Medium';
        SET @AlertType = 'Telemetry Vital Anomaly';
    END

    DECLARE @AlertId VARCHAR(50) = NULL;
    DECLARE @AlertRaised BIT = 0;
    DECLARE @DispatchId BIGINT = NULL;
    DECLARE @AmbulanceDispatched BIT = 0;
    DECLARE @EffectivePlate VARCHAR(10) = NULL;

    BEGIN TRANSACTION;

    IF EXISTS (SELECT 1 FROM dbo.Telemetry_reading WHERE Reading_time = @EffectiveReadingTime AND Device_id = @DeviceId)
    BEGIN
        ROLLBACK TRANSACTION;
        THROW 50013, 'A telemetry reading for this device and timestamp already exists.', 1;
    END

    INSERT INTO dbo.Telemetry_reading
        (Reading_time, Device_id, Heart_rate_bpm, SpO2_percentage, ECG_rhythm)
    VALUES
        (@EffectiveReadingTime, @DeviceId, @HeartRateBpm, @SpO2Percentage, NULLIF(LTRIM(RTRIM(@EcgRhythm)), ''));

    -- Ensure unique Recorded_at in Vital_signs for the patient
    DECLARE @VitalRecordedAt DATETIME = @EffectiveReadingTime;
    WHILE EXISTS (SELECT 1 FROM dbo.Vital_signs WHERE Recorded_at = @VitalRecordedAt AND National_ID = @PatientNationalId)
    BEGIN
        SET @VitalRecordedAt = DATEADD(MILLISECOND, 10, @VitalRecordedAt);
    END

    INSERT INTO dbo.Vital_signs
        (Recorded_at, National_ID, Heart_rate, Oxygen_saturation, Blood_pressure, Recorded_by, Tele_Reading_time, Tele_Device_id)
    VALUES
        (@VitalRecordedAt, @PatientNationalId, @HeartRateBpm, @SpO2Percentage, NULLIF(LTRIM(RTRIM(@BloodPressure)), ''), @EffectiveStaffId, @EffectiveReadingTime, @DeviceId);

    IF @SeverityLevel IS NOT NULL
    BEGIN
        SET @AlertRaised = 1;
        SET @AlertId = 'ALT-' + LEFT(REPLACE(CONVERT(VARCHAR(36), NEWID()), '-', ''), 20);
        DECLARE @TriggeredAt DATETIME = CASE WHEN @EffectiveReadingTime > GETUTCDATE() THEN @EffectiveReadingTime ELSE GETUTCDATE() END;

        INSERT INTO dbo.Clinical_alert
            (Alert_id, Alert_status, Severity_level, Alert_type, Triggered_at, Patient_National_ID, Tele_Reading_time, Tele_Device_id, Reviewed_by, Ack_time)
        VALUES
            (@AlertId, 'Open', @SeverityLevel, @AlertType, @TriggeredAt, @PatientNationalId, @EffectiveReadingTime, @DeviceId, NULL, NULL);
    END

    IF @SeverityLevel = 'Critical'
    BEGIN
        SET @AmbulanceDispatched = 1;
        SELECT @DispatchId = ISNULL(MAX(Dispatch_ID), 0) + 1
        FROM dbo.Ambulance_Dispatch WITH (UPDLOCK, HOLDLOCK);

        SET @EffectivePlate = COALESCE(
            NULLIF(LTRIM(RTRIM(@VehiclePlate)), ''),
            'EMG-' + RIGHT('00000' + CAST(@DispatchId AS VARCHAR(10)), 5)
        );

        INSERT INTO dbo.Ambulance_Dispatch
            (Dispatch_ID, Vehicle_plate, Dispatch_time, Dispatch_status, GPS_longitude, GPS_latitude, Alert_id, Dispatched_by)
        VALUES
            (@DispatchId, @EffectivePlate, GETUTCDATE(), 'Dispatched', COALESCE(@GpsLongitude, 31.2357), COALESCE(@GpsLatitude, 30.0444), @AlertId, @EffectiveStaffId);
    END

    COMMIT TRANSACTION;

    SELECT
        @DeviceId AS DeviceId,
        @PatientNationalId AS PatientNationalId,
        @EffectiveReadingTime AS ReadingTime,
        @AnomalyScore AS AnomalyScore,
        @AlertRaised AS AlertRaised,
        @AlertId AS AlertId,
        @SeverityLevel AS SeverityLevel,
        @AlertType AS AlertType,
        @AmbulanceDispatched AS AmbulanceDispatched,
        @DispatchId AS DispatchId,
        @EffectivePlate AS VehiclePlate;
END;
GO

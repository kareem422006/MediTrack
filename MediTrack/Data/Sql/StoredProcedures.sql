-- ============================================================================
-- MediTrack Stored Procedures
-- 24. sp_RecordInvoicePayment
-- 25. sp_ProcessTelemetryAndEmergencyResponse
-- 26. sp_GenerateInsuredPatientInvoice
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 24. [Simple Procedure] sp_RecordInvoicePayment
-- Validates an unpaid invoice and records its payment method, date, and paid status.
-- ----------------------------------------------------------------------------
CREATE OR ALTER PROCEDURE dbo.sp_RecordInvoicePayment
    @InvoiceId VARCHAR(30),
    @PaymentMethod VARCHAR(50),
    @PaymentDate DATETIME = NULL,
    @ExpectedPatientNationalId VARCHAR(20) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF LTRIM(RTRIM(ISNULL(@InvoiceId, ''))) = ''
        THROW 50001, 'Invoice ID is required.', 1;

    IF LTRIM(RTRIM(ISNULL(@PaymentMethod, ''))) = ''
        THROW 50002, 'Payment method is required.', 1;

    DECLARE @EffectivePaymentDate DATETIME = COALESCE(@PaymentDate, GETUTCDATE());
    DECLARE @TrimmedMethod VARCHAR(50) = LTRIM(RTRIM(@PaymentMethod));

    BEGIN TRANSACTION;

    DECLARE @CurrentStatus VARCHAR(50);
    DECLARE @OwnerPatientId VARCHAR(20);
    DECLARE @IssueDate DATETIME;

    SELECT
        @CurrentStatus = Invoice_status,
        @OwnerPatientId = Patient_National_ID,
        @IssueDate = Issue_date
    FROM dbo.Invoice WITH (UPDLOCK, HOLDLOCK)
    WHERE Invoice_id = @InvoiceId;

    IF @CurrentStatus IS NULL
    BEGIN
        ROLLBACK TRANSACTION;
        THROW 50003, 'Invoice not found.', 1;
    END

    IF @ExpectedPatientNationalId IS NOT NULL AND @OwnerPatientId <> @ExpectedPatientNationalId
    BEGIN
        ROLLBACK TRANSACTION;
        THROW 50004, 'Invoice does not belong to this patient.', 1;
    END

    IF @CurrentStatus = 'Paid'
    BEGIN
        ROLLBACK TRANSACTION;
        THROW 50005, 'Invoice is already paid.', 1;
    END

    IF @CurrentStatus = 'Cancelled'
    BEGIN
        ROLLBACK TRANSACTION;
        THROW 50006, 'Cannot record payment for a cancelled invoice.', 1;
    END

    IF @EffectivePaymentDate < @IssueDate
    BEGIN
        ROLLBACK TRANSACTION;
        THROW 50007, 'Payment date cannot be earlier than invoice issue date.', 1;
    END

    UPDATE dbo.Invoice
    SET
        Invoice_status = 'Paid',
        Payment_method = @TrimmedMethod,
        Payment_date = @EffectivePaymentDate
    WHERE Invoice_id = @InvoiceId;

    COMMIT TRANSACTION;

    SELECT
        Invoice_id AS InvoiceId,
        Invoice_status AS InvoiceStatus,
        Payment_method AS PaymentMethod,
        Payment_date AS PaymentDate,
        Patient_National_ID AS PatientNationalId
    FROM dbo.Invoice
    WHERE Invoice_id = @InvoiceId;
END;
GO

-- ----------------------------------------------------------------------------
-- 25. [Complex Procedure] sp_ProcessTelemetryAndEmergencyResponse
-- Logs wearable telemetry into vital signs, raises a clinical alert on anomalies,
-- and dispatches an ambulance unit when critical.
-- ----------------------------------------------------------------------------
CREATE OR ALTER PROCEDURE dbo.sp_ProcessTelemetryAndEmergencyResponse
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

-- ----------------------------------------------------------------------------
-- 26. [Complex Procedure] sp_GenerateInsuredPatientInvoice
-- Aggregates a patient's completed appointments, diagnostic tests, admissions,
-- and surgeries, applies active insurance discounts/coverage limits, and
-- creates an itemized invoice.
-- ----------------------------------------------------------------------------
CREATE OR ALTER PROCEDURE dbo.sp_GenerateInsuredPatientInvoice
    @PatientNationalId VARCHAR(20),
    @CreatedBy VARCHAR(20),
    @FromDate DATETIME = NULL,
    @ToDate DATETIME = NULL,
    @AdmissionDailyRate DECIMAL(10, 2) = 500.00,
    @SurgeryBaseFee DECIMAL(10, 2) = 2500.00
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.Patient WHERE National_ID = @PatientNationalId)
        THROW 50020, 'Patient not found.', 1;

    IF NOT EXISTS (SELECT 1 FROM dbo.Staff WHERE National_ID = @CreatedBy)
        THROW 50021, 'Creating staff member not found.', 1;

    DECLARE @FromDateOnly DATE = CASE WHEN @FromDate IS NOT NULL THEN CAST(@FromDate AS DATE) ELSE NULL END;
    DECLARE @ToDateOnly DATE = CASE WHEN @ToDate IS NOT NULL THEN CAST(@ToDate AS DATE) ELSE NULL END;

    DECLARE @Items TABLE
    (
        Description VARCHAR(200) NOT NULL,
        Quantity INT NOT NULL,
        UnitPrice DECIMAL(10, 2) NOT NULL
    );

    -- 1. Completed Appointments
    INSERT INTO @Items (Description, Quantity, UnitPrice)
    SELECT
        LEFT('Appointment #' + CAST(a.Appointment_ID AS VARCHAR(20)) + ' (' + CONVERT(VARCHAR(10), a.Appointment_date, 23) + '): ' + a.Reason, 200),
        1,
        CAST(d.Consultation_fee AS DECIMAL(10, 2))
    FROM dbo.Appointment a
    INNER JOIN dbo.Doctor d ON d.National_ID = a.Doctor_National_ID
    WHERE a.Patient_National_ID = @PatientNationalId
      AND a.Appt_status = 'Completed'
      AND (@FromDateOnly IS NULL OR a.Appointment_date >= @FromDateOnly)
      AND (@ToDateOnly IS NULL OR a.Appointment_date <= @ToDateOnly);

    -- 2. Completed Diagnostic Tests
    INSERT INTO @Items (Description, Quantity, UnitPrice)
    SELECT
        LEFT('Diagnostic Test: ' + dt.Test_name + ' (Order ' + t.Order_no + ')', 200),
        1,
        CAST(dt.Price AS DECIMAL(10, 2))
    FROM dbo.Test_order t
    INNER JOIN dbo.Medical_record mr ON mr.Record_id = t.Record_id
    INNER JOIN dbo.Diagnostic_test dt ON dt.Test_id = t.Test_id
    WHERE mr.Patient_National_ID = @PatientNationalId
      AND t.Order_status = 'Completed'
      AND (@FromDate IS NULL OR t.Order_date >= @FromDate)
      AND (@ToDate IS NULL OR t.Order_date <= @ToDate);

    -- 3. Hospital Admissions
    INSERT INTO @Items (Description, Quantity, UnitPrice)
    SELECT
        LEFT('Inpatient Admission ' + ad.Admission_id + ' (' + ad.Reason + ')', 200),
        CASE
            WHEN DATEDIFF(DAY, CAST(ad.Admission_date AS DATE), CAST(COALESCE(ad.Discharge_date, GETUTCDATE()) AS DATE)) < 1 THEN 1
            ELSE DATEDIFF(DAY, CAST(ad.Admission_date AS DATE), CAST(COALESCE(ad.Discharge_date, GETUTCDATE()) AS DATE))
        END,
        @AdmissionDailyRate
    FROM dbo.Admission ad
    WHERE ad.Patient_National_ID = @PatientNationalId
      AND ad.Admission_status IN ('Admitted', 'Discharged', 'Completed')
      AND (@FromDate IS NULL OR ad.Admission_date >= @FromDate)
      AND (@ToDate IS NULL OR ad.Admission_date <= @ToDate);

    -- 4. Completed Surgeries
    INSERT INTO @Items (Description, Quantity, UnitPrice)
    SELECT
        LEFT('Surgery #' + CAST(s.Surgery_ID AS VARCHAR(20)) + ': ' + s.Procedure_name + ' (' + CONVERT(VARCHAR(10), s.Start_datetime, 23) + ')', 200),
        1,
        @SurgeryBaseFee
    FROM dbo.Surgery s
    WHERE s.Patient_National_ID = @PatientNationalId
      AND s.Surgery_status = 'Completed'
      AND (@FromDate IS NULL OR s.Start_datetime >= @FromDate)
      AND (@ToDate IS NULL OR s.Start_datetime <= @ToDate);

    IF NOT EXISTS (SELECT 1 FROM @Items)
        THROW 50022, 'No completed billable appointments, diagnostic tests, admissions, or surgeries found for this patient.', 1;

    -- Check active insurance policy
    DECLARE @CompanyId VARCHAR(50) = NULL;
    DECLARE @ExpiryDate DATE = NULL;
    DECLARE @DiscountPct DECIMAL(5, 2) = 0;
    DECLARE @CoverageLimit DECIMAL(12, 2) = 0;

    SELECT
        @CompanyId = p.Company_id,
        @ExpiryDate = p.Expiry_date,
        @DiscountPct = ISNULL(ic.Discount_percentage, 0),
        @CoverageLimit = ISNULL(ic.Coverage_limit, 0)
    FROM dbo.Patient p
    LEFT JOIN dbo.Insurance_company ic ON ic.Company_id = p.Company_id
    WHERE p.National_ID = @PatientNationalId;

    IF @CompanyId IS NOT NULL AND @ExpiryDate IS NOT NULL AND @ExpiryDate < CAST(GETUTCDATE() AS DATE)
    BEGIN
        SET @CompanyId = NULL;
        SET @DiscountPct = 0;
        SET @CoverageLimit = 0;
    END

    DECLARE @Subtotal DECIMAL(10, 2);
    SELECT @Subtotal = ISNULL(SUM(CAST(Quantity AS DECIMAL(10, 2)) * UnitPrice), 0.00) FROM @Items;

    DECLARE @DiscountAmount DECIMAL(10, 2) = 0.00;
    IF @CompanyId IS NOT NULL
    BEGIN
        DECLARE @RawDiscount DECIMAL(10, 2) = ROUND(@Subtotal * (CAST(@DiscountPct AS DECIMAL(10, 4)) / 100.0), 2);
        DECLARE @Cap DECIMAL(10, 2) = CAST(@CoverageLimit AS DECIMAL(10, 2));
        SET @DiscountAmount = CASE WHEN @RawDiscount > @Cap THEN @Cap ELSE @RawDiscount END;
        IF @DiscountAmount > @Subtotal SET @DiscountAmount = @Subtotal;
        IF @DiscountAmount < 0 SET @DiscountAmount = 0.00;
    END

    DECLARE @TotalAmount DECIMAL(10, 2) = @Subtotal - @DiscountAmount;
    DECLARE @InvoiceId VARCHAR(30) = 'INV-' + CONVERT(VARCHAR(8), GETUTCDATE(), 112) + '-' + LEFT(REPLACE(CONVERT(VARCHAR(36), NEWID()), '-', ''), 12);
    DECLARE @IssueDate DATETIME = GETUTCDATE();

    BEGIN TRANSACTION;

    INSERT INTO dbo.Invoice
        (Invoice_id, Invoice_status, Payment_method, Payment_date, Issue_date, Patient_National_ID, Created_by, Company_id)
    VALUES
        (@InvoiceId, 'Unpaid', NULL, NULL, @IssueDate, @PatientNationalId, @CreatedBy, @CompanyId);

    INSERT INTO dbo.Invoice_Line_Item
        (Invoice_id, Line_no, Description, Quantity, Unit_price)
    SELECT
        @InvoiceId,
        ROW_NUMBER() OVER (ORDER BY (SELECT 1)),
        Description,
        Quantity,
        UnitPrice
    FROM @Items;

    COMMIT TRANSACTION;

    DECLARE @LineItemCount INT;
    SELECT @LineItemCount = COUNT(*) FROM @Items;

    SELECT
        @InvoiceId AS InvoiceId,
        @PatientNationalId AS PatientNationalId,
        @IssueDate AS IssueDate,
        'Unpaid' AS InvoiceStatus,
        @CompanyId AS CompanyId,
        @Subtotal AS Subtotal,
        @DiscountAmount AS DiscountAmount,
        @TotalAmount AS TotalAmount,
        @LineItemCount AS LineItemCount;
END;
GO

-- ============================================================================
-- Stored Procedure: dbo.sp_GenerateInsuredPatientInvoice
-- Aggregates a patient's completed appointments, diagnostic tests, admissions,
-- and surgeries, applies active insurance discounts/coverage limits, and
-- creates an itemized invoice.
-- ============================================================================
CREATE OR ALTER PROCEDURE [dbo].[sp_GenerateInsuredPatientInvoice]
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

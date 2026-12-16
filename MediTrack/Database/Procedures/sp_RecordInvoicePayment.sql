-- ============================================================================
-- Stored Procedure: dbo.sp_RecordInvoicePayment
-- Validates an unpaid invoice and records its payment method, date, and paid status.
-- ============================================================================
CREATE OR ALTER PROCEDURE [dbo].[sp_RecordInvoicePayment]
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

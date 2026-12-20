-- ============================================================================
-- 27. [Simple Procedure] sp_UploadTestResult
-- Uploads diagnostic test result values/notes to [dbo].[Test_order]
-- and marks Order_status = 'Completed'.
-- Validates composite PK (Order_no, Record_id), optional Staff FK,
-- Cancelled guard, and CK_Test_order_Result_Date (upload date >= order date).
-- ============================================================================
CREATE OR ALTER PROCEDURE [dbo].[sp_UploadTestResult]
    @OrderNo          VARCHAR(20),
    @RecordId         VARCHAR(50),
    @ResultValue      VARCHAR(50),
    @ResultNotes      VARCHAR(120) = NULL,
    @PerformedBy      VARCHAR(20)  = NULL, -- Optional Staff National_ID (must exist in dbo.Staff if provided)
    @ResultUploadDate DATETIME     = NULL  -- Defaults to current UTC time
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    SET @OrderNo     = LTRIM(RTRIM(ISNULL(@OrderNo, '')));
    SET @RecordId    = LTRIM(RTRIM(ISNULL(@RecordId, '')));
    SET @ResultValue = LTRIM(RTRIM(ISNULL(@ResultValue, '')));

    DECLARE @TrimmedNotes       VARCHAR(120) = NULLIF(LTRIM(RTRIM(@ResultNotes)), '');
    DECLARE @TrimmedPerformedBy VARCHAR(20)  = NULLIF(LTRIM(RTRIM(@PerformedBy)), '');
    DECLARE @EffectiveUploadDt  DATETIME     = COALESCE(@ResultUploadDate, CAST(CONVERT(VARCHAR(19), GETUTCDATE(), 120) AS DATETIME));

    IF @OrderNo = ''
        THROW 50040, 'Test order number is required.', 1;

    IF @RecordId = ''
        THROW 50041, 'Medical record ID is required.', 1;

    IF @ResultValue = ''
        THROW 50042, 'Result value is required.', 1;

    DECLARE @StartedTransaction BIT = 0;

    BEGIN TRY
        IF @@TRANCOUNT = 0
        BEGIN
            BEGIN TRANSACTION;
            SET @StartedTransaction = 1;
        END

        IF @TrimmedPerformedBy IS NOT NULL
           AND NOT EXISTS (SELECT 1 FROM dbo.Staff WHERE National_ID = @TrimmedPerformedBy)
            THROW 50043, 'Performing staff member not found.', 1;

        DECLARE @CurrentStatus VARCHAR(50);
        DECLARE @OrderDate     DATETIME;

        SELECT
            @CurrentStatus = Order_status,
            @OrderDate     = Order_date
        FROM dbo.Test_order WITH (UPDLOCK, HOLDLOCK)
        WHERE Order_no  = @OrderNo
          AND Record_id = @RecordId;

        IF @CurrentStatus IS NULL
            THROW 50044, 'Test order not found.', 1;

        IF @CurrentStatus = 'Cancelled'
            THROW 50045, 'Cannot upload results for a cancelled test order.', 1;

        -- Matches CK_Test_order_Result_Date
        IF @EffectiveUploadDt < @OrderDate
            THROW 50046, 'Result upload date cannot be earlier than the order date.', 1;

        UPDATE dbo.Test_order
        SET
            Result_value       = @ResultValue,
            Result_notes       = @TrimmedNotes,
            Result_upload_date = @EffectiveUploadDt,
            Performed_by       = COALESCE(@TrimmedPerformedBy, Performed_by),
            Order_status       = 'Completed'
        WHERE Order_no  = @OrderNo
          AND Record_id = @RecordId;

        IF @StartedTransaction = 1
            COMMIT TRANSACTION;

        SELECT
            t.Order_no           AS OrderNo,
            t.Record_id          AS RecordId,
            t.Test_id            AS TestId,
            dt.Test_name         AS TestName,
            dt.Normal_range      AS NormalRange,
            t.Order_status       AS OrderStatus,
            t.Order_date         AS OrderDate,
            t.Result_value       AS ResultValue,
            t.Result_notes       AS ResultNotes,
            t.Result_upload_date AS ResultUploadDate,
            t.Performed_by       AS PerformedBy
        FROM dbo.Test_order AS t
        INNER JOIN dbo.Diagnostic_test AS dt
            ON dt.Test_id = t.Test_id
        WHERE t.Order_no  = @OrderNo
          AND t.Record_id = @RecordId;
    END TRY
    BEGIN CATCH
        IF @StartedTransaction = 1 AND @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;

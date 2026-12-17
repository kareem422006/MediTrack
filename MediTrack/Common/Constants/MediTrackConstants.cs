namespace MediTrack.Common.Constants;

/// <summary>
/// Centralized application role names, status values, ID formats, and SQL Server stored-procedure error codes.
/// </summary>
public static class MediTrackConstants
{
    public static class Roles
    {
        public const string Admin = "Admin";
        public const string Staff = "Staff";
        public const string Doctor = "Doctor";
        public const string Patient = "Patient";
        public const string DepartmentHead = "DepartmentHead";
    }

    public static class CodePurposes
    {
        public const string EmailConfirm = "EmailConfirm";
        public const string PasswordReset = "PasswordReset";
    }

    public static class AppointmentStatus
    {
        public const string Scheduled = "Scheduled";
        public const string CheckedIn = "Checked-In";
        public const string Completed = "Completed";
        public const string Cancelled = "Cancelled";
        public const string Canceled = "Canceled";
        public const string NoShow = "No-Show";

        public static readonly string[] Allowed = [Scheduled, CheckedIn, Completed, Cancelled, NoShow];
    }

    public static class SurgeryStatus
    {
        public const string Scheduled = "Scheduled";
        public const string InProgress = "In Progress";
        public const string Completed = "Completed";
        public const string Cancelled = "Cancelled";
        public const string Canceled = "Canceled";

        public static readonly string[] Allowed = [Scheduled, InProgress, Completed, Cancelled];
    }

    public static class AdmissionStatus
    {
        public const string Admitted = "Admitted";
        public const string Discharged = "Discharged";
        public const string Completed = "Completed";
        public const string Cancelled = "Cancelled";
    }

    public static class TestOrderStatus
    {
        public const string Pending = "Pending";
        public const string SampleCollected = "Sample Collected";
        public const string InProgress = "In Progress";
        public const string Completed = "Completed";

        public static readonly string[] StaffAllowed = [Pending, SampleCollected, InProgress, Completed];
    }

    public static class PrescriptionStatus
    {
        public const string Active = "Active";
        public const string Ready = "Ready";
        public const string OnHold = "On Hold";
        public const string Dispensed = "Dispensed";
        public const string Cancelled = "Cancelled";

        public static readonly string[] Allowed = [Active, Ready, OnHold, Dispensed, Cancelled];
    }

    public static class InvoiceStatus
    {
        public const string Unpaid = "Unpaid";
        public const string Paid = "Paid";
        public const string Settled = "Settled";
        public const string Cancelled = "Cancelled";
    }

    public static class AlertStatus
    {
        public const string Open = "Open";
        public const string Resolved = "Resolved";
        public const string Closed = "Closed";
        public const string Dismissed = "Dismissed";
    }

    public static class AlertSeverity
    {
        public const string Critical = "Critical";
        public const string High = "High";
        public const string Medium = "Medium";
    }

    public static class DispatchStatus
    {
        public const string Dispatched = "Dispatched";
    }

    public static class OperatingRoomStatus
    {
        public const string Available = "Available";
        public const string Occupied = "Occupied";
        public const string Maintenance = "Maintenance";
        public const string OutOfService = "Out of Service";
    }

    public static class IdFormats
    {
        public const string InvoicePrefix = "INV-";
        public const string AlertPrefix = "ALT-";
        public const string RecordPrefix = "REC-";
        public const string AdmissionPrefix = "ADM-";
        public const string PrescriptionPrefix = "RX-";
        public const string OrderPrefix = "ORD-";
        public const string TestPrefix = "TST-";
        public const string InsurancePrefix = "INS-";
    }

    /// <summary>
    /// Custom THROW error numbers raised by SQL Server stored procedures in <c>db.sql</c>.
    /// Note that 50001-50003 are overloaded between shift/appointment procedures and <c>sp_RecordInvoicePayment</c>.
    /// </summary>
    public static class SqlErrors
    {
        public const int ShiftOrAppointmentNotFound = 50001;
        public const int ShiftOrAppointmentValidation = 50002;
        public const int ShiftOrAppointmentConflict = 50003;

        public const int PaymentInvoiceIdRequired = 50001;
        public const int PaymentMethodRequired = 50002;
        public const int PaymentInvoiceNotFound = 50003;
        public const int PaymentWrongPatient = 50004;
        public const int PaymentAlreadyPaid = 50005;
        public const int PaymentCancelledInvoice = 50006;
        public const int PaymentDateBeforeIssue = 50007;

        public const int TelemetryDeviceNotFound = 50010;
        public const int TelemetryStaffNotFound = 50011;
        public const int TelemetryDeviceNotAssigned = 50012;
        public const int TelemetryDuplicateReading = 50013;
        public const int TelemetryMetricRequired = 50014;
        public const int TelemetryInvalidHeartRate = 50015;
        public const int TelemetryInvalidSpO2 = 50016;

        public const int InvoicePatientNotFound = 50020;
        public const int InvoiceStaffNotFound = 50021;
        public const int InvoiceNothingBillable = 50022;
    }

    public static class ProfilePicture
    {
        public const string FileNamePattern = "^[0-9a-f]{32}\\.jpg$";
        public const string JpegContentType = "image/jpeg";
        public const string CacheControlHeader = "private, no-cache";
        public const int MinJpegQuality = 50;
        public const int JpegQualityStep = 10;
        public const long MultipartOverheadBytes = 65_536;
        public const long MaxUploadLimitWithOverhead = 1_048_576 + MultipartOverheadBytes;
    }
}

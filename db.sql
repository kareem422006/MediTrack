USE [master];


GO
/****** Object:  Database [db86605]    Script Date: 12/16/2026 7:43:11 AM ******/
CREATE DATABASE [db86605] CONTAINMENT = NONE
    ON 
    PRIMARY(NAME = N'db86605', FILENAME = N'D:\Services\MSSQL\Data\db86605.mdf', SIZE = 8192 KB, MAXSIZE = 1048576 KB, FILEGROWTH = 65536 KB)
    LOG ON (NAME = N'db86605_log', FILENAME = N'D:\Services\MSSQL\Data\db86605_log.ldf', SIZE = 8192 KB, MAXSIZE = 5242880 KB, FILEGROWTH = 65536 KB)
    WITH CATALOG_COLLATION = DATABASE_DEFAULT, LEDGER = OFF;


GO
ALTER DATABASE [db86605]
    SET COMPATIBILITY_LEVEL = 170;


GO
IF (1 = FULLTEXTSERVICEPROPERTY('IsFullTextInstalled'))
    BEGIN
        EXECUTE [db86605].[dbo].[sp_fulltext_database] @action = 'enable';
    END


GO
ALTER DATABASE [db86605]
    SET ANSI_NULL_DEFAULT ON;


GO
ALTER DATABASE [db86605]
    SET ANSI_NULLS ON;


GO
ALTER DATABASE [db86605]
    SET ANSI_PADDING ON;


GO
ALTER DATABASE [db86605]
    SET ANSI_WARNINGS ON;


GO
ALTER DATABASE [db86605]
    SET ARITHABORT ON;


GO
ALTER DATABASE [db86605]
    SET AUTO_CLOSE OFF;


GO
ALTER DATABASE [db86605]
    SET AUTO_SHRINK OFF;


GO
ALTER DATABASE [db86605]
    SET AUTO_UPDATE_STATISTICS ON;


GO
ALTER DATABASE [db86605]
    SET CURSOR_CLOSE_ON_COMMIT OFF;


GO
ALTER DATABASE [db86605]
    SET CURSOR_DEFAULT GLOBAL;


GO
ALTER DATABASE [db86605]
    SET CONCAT_NULL_YIELDS_NULL ON;


GO
ALTER DATABASE [db86605]
    SET NUMERIC_ROUNDABORT OFF;


GO
ALTER DATABASE [db86605]
    SET QUOTED_IDENTIFIER ON;


GO
ALTER DATABASE [db86605]
    SET RECURSIVE_TRIGGERS OFF;


GO
ALTER DATABASE [db86605]
    SET ENABLE_BROKER;


GO
ALTER DATABASE [db86605]
    SET AUTO_UPDATE_STATISTICS_ASYNC OFF;


GO
ALTER DATABASE [db86605]
    SET DATE_CORRELATION_OPTIMIZATION OFF;


GO
ALTER DATABASE [db86605]
    SET TRUSTWORTHY OFF;


GO
ALTER DATABASE [db86605]
    SET ALLOW_SNAPSHOT_ISOLATION OFF;


GO
ALTER DATABASE [db86605]
    SET PARAMETERIZATION SIMPLE;


GO
ALTER DATABASE [db86605]
    SET READ_COMMITTED_SNAPSHOT OFF;


GO
ALTER DATABASE [db86605]
    SET HONOR_BROKER_PRIORITY OFF;


GO
ALTER DATABASE [db86605]
    SET RECOVERY SIMPLE;


GO
ALTER DATABASE [db86605]
    SET MULTI_USER;


GO
ALTER DATABASE [db86605]
    SET PAGE_VERIFY CHECKSUM;


GO
ALTER DATABASE [db86605]
    SET DB_CHAINING OFF;


GO
ALTER DATABASE [db86605]
    SET FILESTREAM(NON_TRANSACTED_ACCESS = OFF);


GO
ALTER DATABASE [db86605]
    SET TARGET_RECOVERY_TIME = 60 SECONDS;


GO
ALTER DATABASE [db86605]
    SET DELAYED_DURABILITY = DISABLED;


GO
ALTER DATABASE [db86605]
    SET OPTIMIZED_LOCKING = OFF;


GO
ALTER DATABASE [db86605]
    SET ACCELERATED_DATABASE_RECOVERY = OFF;


GO
ALTER DATABASE [db86605]
    SET QUERY_STORE = ON;


GO
ALTER DATABASE [db86605]
    SET QUERY_STORE (OPERATION_MODE = READ_WRITE, CLEANUP_POLICY = (STALE_QUERY_THRESHOLD_DAYS = 30), DATA_FLUSH_INTERVAL_SECONDS = 900, INTERVAL_LENGTH_MINUTES = 60, MAX_STORAGE_SIZE_MB = 1000, QUERY_CAPTURE_MODE = AUTO, SIZE_BASED_CLEANUP_MODE = AUTO, MAX_PLANS_PER_QUERY = 200, WAIT_STATS_CAPTURE_MODE = ON);


GO
USE [db86605];


GO
/****** Object:  FullTextCatalog [db86605]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE FULLTEXT CATALOG [db86605]
    WITH ACCENT_SENSITIVITY = ON
    AS DEFAULT;


GO
/****** Object:  Table [dbo].[Admin]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Admin] (
    [National_ID] VARCHAR (20) NOT NULL,
    [Created_By]  VARCHAR (20) NULL,
    CONSTRAINT [PK_Admin] PRIMARY KEY CLUSTERED ([National_ID] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Table [dbo].[Admission]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Admission] (
    [Admission_status]    VARCHAR (50)  NOT NULL,
    [Reason]              VARCHAR (500) NOT NULL,
    [Discharge_date]      DATETIME      NULL,
    [Admission_date]      DATETIME      NOT NULL,
    [Room_bed_no]         INT           NULL,
    [Admission_id]        VARCHAR (50)  NOT NULL,
    [Dispatch_ID]         BIGINT        NULL,
    [Patient_National_ID] VARCHAR (20)  NOT NULL,
    [Admitting_Doctor]    VARCHAR (20)  NOT NULL,
    CONSTRAINT [PK_Admission] PRIMARY KEY CLUSTERED ([Admission_id] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Table [dbo].[Ambulance_Dispatch]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Ambulance_Dispatch] (
    [Dispatch_ID]     BIGINT       NOT NULL,
    [Vehicle_plate]   VARCHAR (10) NOT NULL,
    [Dispatch_time]   DATETIME     NOT NULL,
    [Dispatch_status] VARCHAR (30) NOT NULL,
    [GPS_longitude]   FLOAT        NOT NULL,
    [GPS_latitude]    FLOAT        NOT NULL,
    [Alert_id]        VARCHAR (50) NOT NULL,
    [Dispatched_by]   VARCHAR (20) NOT NULL,
    CONSTRAINT [PK_Ambulance_Dispatch] PRIMARY KEY CLUSTERED ([Dispatch_ID] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY],
    CONSTRAINT [Alert_id_Ambulance_Dispatch] UNIQUE NONCLUSTERED ([Alert_id] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Table [dbo].[Appointment]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Appointment] (
    [Appointment_ID]      BIGINT        NOT NULL,
    [Appointment_date]    DATE          NOT NULL,
    [Appointment_time]    TIME (0)      NOT NULL,
    [Appt_status]         VARCHAR (30)  NOT NULL,
    [Reason]              VARCHAR (250) NOT NULL,
    [Patient_National_ID] VARCHAR (20)  NOT NULL,
    [Doctor_National_ID]  VARCHAR (20)  NOT NULL,
    CONSTRAINT [PK_Appointment] PRIMARY KEY CLUSTERED ([Appointment_ID] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Table [dbo].[Clinical_alert]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Clinical_alert] (
    [Alert_status]        VARCHAR (50)  NOT NULL,
    [Severity_level]      VARCHAR (50)  NOT NULL,
    [Alert_type]          VARCHAR (100) NOT NULL,
    [Triggered_at]        DATETIME      NOT NULL,
    [Alert_id]            VARCHAR (50)  NOT NULL,
    [Patient_National_ID] VARCHAR (20)  NOT NULL,
    [Tele_Reading_time]   DATETIME      NOT NULL,
    [Tele_Device_id]      BIGINT        NOT NULL,
    [Reviewed_by]         VARCHAR (20)  NULL,
    [Ack_time]            DATETIME      NULL,
    CONSTRAINT [PK_Clinical_alert] PRIMARY KEY CLUSTERED ([Alert_id] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Table [dbo].[Department]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Department] (
    [Dept_ID]          INT          NOT NULL,
    [Dept_name]        VARCHAR (40) NOT NULL,
    [Building]         INT          NOT NULL,
    [Floor]            INT          NOT NULL,
    [Phone_no]         VARCHAR (15) NOT NULL,
    [Head_National_ID] VARCHAR (20) NOT NULL,
    [Head_Start_date]  DATE         NULL,
    CONSTRAINT [PK_Department] PRIMARY KEY CLUSTERED ([Dept_ID] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY],
    CONSTRAINT [Dept_name_Department] UNIQUE NONCLUSTERED ([Dept_name] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY],
    CONSTRAINT [Head_National_ID_Department] UNIQUE NONCLUSTERED ([Head_National_ID] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Table [dbo].[Device_Assignment]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Device_Assignment] (
    [National_ID]   VARCHAR (20) NOT NULL,
    [Device_ID]     BIGINT       NOT NULL,
    [Issued_date]   DATE         NOT NULL,
    [Returned_date] DATE         NULL,
    CONSTRAINT [PK_Device_Assignment] PRIMARY KEY CLUSTERED ([National_ID] ASC, [Device_ID] ASC, [Issued_date] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Table [dbo].[Diagnostic_test]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Diagnostic_test] (
    [Normal_range] VARCHAR (50)    NOT NULL,
    [Price]        DECIMAL (10, 2) NOT NULL,
    [Sample_type]  VARCHAR (50)    NOT NULL,
    [Category]     VARCHAR (50)    NOT NULL,
    [Test_name]    VARCHAR (50)    NOT NULL,
    [Test_id]      VARCHAR (50)    NOT NULL,
    CONSTRAINT [PK_Diagnostic_test] PRIMARY KEY CLUSTERED ([Test_id] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY],
    CONSTRAINT [test_name] UNIQUE NONCLUSTERED ([Test_name] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Table [dbo].[Doctor]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Doctor] (
    [National_ID]      VARCHAR (20) NOT NULL,
    [Specialization]   VARCHAR (50) NOT NULL,
    [License_no]       BIGINT       NOT NULL,
    [Consultation_fee] INT          NOT NULL,
    CONSTRAINT [PK_Doctor] PRIMARY KEY CLUSTERED ([National_ID] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY],
    CONSTRAINT [License_no_Doctor] UNIQUE NONCLUSTERED ([License_no] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Table [dbo].[Employee]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Employee] (
    [National_ID] VARCHAR (20) NOT NULL,
    [Hire_date]   DATE         NOT NULL,
    [Salary]      INT          NOT NULL,
    [Dept_ID]     INT          NULL,
    CONSTRAINT [PK_Employee] PRIMARY KEY CLUSTERED ([National_ID] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Table [dbo].[Insurance_company]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Insurance_company] (
    [Address]             VARCHAR (500)   NOT NULL,
    [Email]               VARCHAR (100)   NOT NULL,
    [Phone_no]            VARCHAR (20)    NOT NULL,
    [Company_id]          VARCHAR (50)    NOT NULL,
    [Company_name]        VARCHAR (100)   NOT NULL,
    [Discount_percentage] DECIMAL (5, 2)  NOT NULL,
    [Coverage_limit]      DECIMAL (12, 2) NOT NULL,
    [Policy_type]         VARCHAR (20)    NOT NULL,
    CONSTRAINT [PK_Insurance_company] PRIMARY KEY CLUSTERED ([Company_id] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY],
    CONSTRAINT [company_name] UNIQUE NONCLUSTERED ([Company_name] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY],
    CONSTRAINT [Email] UNIQUE NONCLUSTERED ([Email] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY],
    CONSTRAINT [Phone_no] UNIQUE NONCLUSTERED ([Phone_no] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Table [dbo].[Invoice]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Invoice] (
    [Invoice_id]          VARCHAR (30) NOT NULL,
    [Invoice_status]      VARCHAR (50) NOT NULL,
    [Payment_method]      VARCHAR (50) NULL,
    [Payment_date]        DATETIME     NULL,
    [Issue_date]          DATETIME     NOT NULL,
    [Patient_National_ID] VARCHAR (20) NOT NULL,
    [Created_by]          VARCHAR (20) NOT NULL,
    [Company_id]          VARCHAR (50) NULL,
    CONSTRAINT [PK_Invoice] PRIMARY KEY CLUSTERED ([Invoice_id] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Table [dbo].[Invoice_Line_Item]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Invoice_Line_Item] (
    [Invoice_id]  VARCHAR (30)    NOT NULL,
    [Line_no]     INT             NOT NULL,
    [Description] VARCHAR (200)   NOT NULL,
    [Quantity]    INT             NOT NULL,
    [Unit_price]  DECIMAL (10, 2) NOT NULL,
    CONSTRAINT [PK_Invoice_Line_Item] PRIMARY KEY CLUSTERED ([Invoice_id] ASC, [Line_no] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Table [dbo].[Medical_record]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Medical_record] (
    [Last_updated]        DATETIME      NULL,
    [Notes]               VARCHAR (500) NULL,
    [Diagnosis]           VARCHAR (500) NOT NULL,
    [Record_date]         DATETIME      NOT NULL,
    [Record_id]           VARCHAR (50)  NOT NULL,
    [Patient_National_ID] VARCHAR (20)  NOT NULL,
    [Doctor_National_ID]  VARCHAR (20)  NOT NULL,
    CONSTRAINT [PK_Medical_record] PRIMARY KEY CLUSTERED ([Record_id] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Table [dbo].[Medical_Record_Symptom]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Medical_Record_Symptom] (
    [Record_id] VARCHAR (50)  NOT NULL,
    [Symptom]   VARCHAR (100) NOT NULL,
    CONSTRAINT [PK_Medical_Record_Symptom] PRIMARY KEY CLUSTERED ([Record_id] ASC, [Symptom] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Table [dbo].[Operating_room]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Operating_room] (
    [OR_ID]     INT          NOT NULL,
    [OR_Name]   VARCHAR (30) NOT NULL,
    [OR_Status] VARCHAR (30) NOT NULL,
    [Floor]     INT          NOT NULL,
    [Dept_ID]   INT          NOT NULL,
    CONSTRAINT [PK_Operating_room] PRIMARY KEY CLUSTERED ([OR_ID] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY],
    CONSTRAINT [OR_Name_Operating_room] UNIQUE NONCLUSTERED ([OR_Name] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Table [dbo].[Patient]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Patient] (
    [National_ID]             VARCHAR (20) NOT NULL,
    [Blood_type]              VARCHAR (20) NULL,
    [Emergency_contact_name]  VARCHAR (50) NULL,
    [Emergency_Contact_phone] VARCHAR (20) NULL,
    [Emergency_Relationship]  VARCHAR (20) NULL,
    [Registered_by]           VARCHAR (20) NULL,
    [Registration_date]       DATE         NULL,
    [Company_id]              VARCHAR (50) NULL,
    [Policy_no]               VARCHAR (50) NULL,
    [Expiry_date]             DATE         NULL,
    CONSTRAINT [PK_Patient] PRIMARY KEY CLUSTERED ([National_ID] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Table [dbo].[Patient_Allergy]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Patient_Allergy] (
    [National_ID] VARCHAR (20)  NOT NULL,
    [Allergy]     VARCHAR (100) NOT NULL,
    CONSTRAINT [PK_Patient_Allergy] PRIMARY KEY CLUSTERED ([National_ID] ASC, [Allergy] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Table [dbo].[Person]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Person] (
    [National_ID] VARCHAR (20)  NOT NULL,
    [Username]    VARCHAR (30)  NULL,
    [Email]       VARCHAR (100) NULL,
    [Street]      VARCHAR (150) NOT NULL,
    [City]        VARCHAR (80)  NOT NULL,
    [Governorate] VARCHAR (40)  NOT NULL,
    [Gender]      VARCHAR (10)  NOT NULL,
    [Birth_date]  DATE          NOT NULL,
    [First_Name]  VARCHAR (40)  NOT NULL,
    [Middle_Name] VARCHAR (40)  NULL,
    [Last_Name]   VARCHAR (40)  NOT NULL,
    [Profile_pic] VARCHAR (40)  NULL,
    CONSTRAINT [PK_Person] PRIMARY KEY CLUSTERED ([National_ID] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Table [dbo].[Person_Auth]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Person_Auth] (
    [National_ID]     VARCHAR (20)  NOT NULL,
    [Password_hash]   VARCHAR (255) NULL,
    [Email_confirmed] BIT           NOT NULL,
    [Code_hash]       VARCHAR (100) NULL,
    [Code_purpose]    VARCHAR (20)  NULL,
    [Code_expires_at] DATETIME2 (0) NULL,
    CONSTRAINT [PK_Person_Auth] PRIMARY KEY CLUSTERED ([National_ID] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Table [dbo].[Person_Phone]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Person_Phone] (
    [National_ID] VARCHAR (20) NOT NULL,
    [Phone_no]    VARCHAR (20) NOT NULL,
    CONSTRAINT [PK_Person_Phone] PRIMARY KEY CLUSTERED ([National_ID] ASC, [Phone_no] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Table [dbo].[Prescription]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Prescription] (
    [Rx_status]       VARCHAR (50)    NOT NULL,
    [Quantity]        INT             NOT NULL,
    [Duration]        VARCHAR (50)    NOT NULL,
    [Frequency]       VARCHAR (50)    NOT NULL,
    [Dosage]          DECIMAL (10, 3) NOT NULL,
    [Medication_name] VARCHAR (50)    NOT NULL,
    [Prescription_no] VARCHAR (50)    NOT NULL,
    [Record_id]       VARCHAR (50)    NOT NULL,
    [Dispensed_by]    VARCHAR (20)    NULL,
    [Dispensed_date]  DATE            NULL,
    CONSTRAINT [PK_Prescription] PRIMARY KEY CLUSTERED ([Prescription_no] ASC, [Record_id] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Table [dbo].[Shift]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Shift] (
    [Shift_ID]             BIGINT        NOT NULL,
    [Shift_type]           VARCHAR (30)  NOT NULL,
    [Employee_National_ID] VARCHAR (20)  NOT NULL,
    [Start_datetime]       DATETIME2 (0) NOT NULL,
    [End_datetime]         DATETIME2 (0) NOT NULL,
    CONSTRAINT [PK_Shift] PRIMARY KEY CLUSTERED ([Shift_ID] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Table [dbo].[Staff]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Staff] (
    [National_ID] VARCHAR (20) NOT NULL,
    [Job_role]    VARCHAR (40) NOT NULL,
    CONSTRAINT [PK_Staff] PRIMARY KEY CLUSTERED ([National_ID] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Table [dbo].[Surgery]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Surgery] (
    [Surgery_ID]          BIGINT        NOT NULL,
    [Procedure_name]      VARCHAR (40)  NOT NULL,
    [Surgery_status]      VARCHAR (30)  NOT NULL,
    [Patient_National_ID] VARCHAR (20)  NOT NULL,
    [Doctor_National_ID]  VARCHAR (20)  NOT NULL,
    [OR_ID]               INT           NOT NULL,
    [Start_datetime]      DATETIME2 (0) NOT NULL,
    [End_datetime]        DATETIME2 (0) NOT NULL,
    CONSTRAINT [PK_Surgery] PRIMARY KEY CLUSTERED ([Surgery_ID] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Table [dbo].[Telemetry_reading]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Telemetry_reading] (
    [Heart_rate_bpm]  INT          NULL,
    [SpO2_percentage] FLOAT        NULL,
    [ECG_rhythm]      VARCHAR (50) NULL,
    [Reading_time]    DATETIME     NOT NULL,
    [Device_id]       BIGINT       NOT NULL,
    CONSTRAINT [PK_Telemetry_reading] PRIMARY KEY CLUSTERED ([Reading_time] ASC, [Device_id] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Table [dbo].[Test_order]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Test_order] (
    [Order_status]       VARCHAR (50)  NOT NULL,
    [Order_date]         DATETIME      NOT NULL,
    [Result_upload_date] DATETIME      NULL,
    [Result_notes]       VARCHAR (120) NULL,
    [Result_value]       VARCHAR (50)  NULL,
    [Order_no]           VARCHAR (20)  NOT NULL,
    [Record_id]          VARCHAR (50)  NOT NULL,
    [Test_id]            VARCHAR (50)  NOT NULL,
    [Performed_by]       VARCHAR (20)  NULL,
    CONSTRAINT [PK_Test_order] PRIMARY KEY CLUSTERED ([Order_no] ASC, [Record_id] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Table [dbo].[Vital_signs]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Vital_signs] (
    [Heart_rate]        INT          NULL,
    [Weight]            FLOAT        NULL,
    [Temperature]       FLOAT        NULL,
    [Oxygen_saturation] FLOAT        NULL,
    [Blood_pressure]    VARCHAR (50) NULL,
    [Recorded_at]       DATETIME     NOT NULL,
    [National_ID]       VARCHAR (20) NOT NULL,
    [Recorded_by]       VARCHAR (20) NULL,
    [Tele_Reading_time] DATETIME     NULL,
    [Tele_Device_id]    BIGINT       NULL,
    CONSTRAINT [PK_Vital_signs] PRIMARY KEY CLUSTERED ([Recorded_at] ASC, [National_ID] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Table [dbo].[Wearable_Device]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE TABLE [dbo].[Wearable_Device] (
    [Device_ID]     BIGINT       NOT NULL,
    [Serial_code]   VARCHAR (30) NOT NULL,
    [Device_model]  VARCHAR (50) NOT NULL,
    [Battery_level] INT          NOT NULL,
    [Firmware_ver]  VARCHAR (30) NOT NULL,
    [Device_status] VARCHAR (20) NOT NULL,
    [Configured_by] VARCHAR (20) NOT NULL,
    CONSTRAINT [PK_Wearable_Device] PRIMARY KEY CLUSTERED ([Device_ID] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY],
    CONSTRAINT [Serial_code_Wearable_Device] UNIQUE NONCLUSTERED ([Serial_code] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY];


GO
/****** Object:  Index [Dispatch_ID_Admission]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE UNIQUE NONCLUSTERED INDEX [Dispatch_ID_Admission]
    ON [dbo].[Admission]([Dispatch_ID] ASC) WHERE ([Dispatch_ID] IS NOT NULL) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, IGNORE_DUP_KEY = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
SET ANSI_PADDING ON;


GO
/****** Object:  Index [IX_Admission_Doctor]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Admission_Doctor]
    ON [dbo].[Admission]([Admitting_Doctor] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
SET ANSI_PADDING ON;


GO
/****** Object:  Index [IX_Admission_Patient]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Admission_Patient]
    ON [dbo].[Admission]([Patient_National_ID] ASC, [Admission_date] DESC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
/****** Object:  Index [UX_Admission_Active_RoomBed]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE UNIQUE NONCLUSTERED INDEX [UX_Admission_Active_RoomBed]
    ON [dbo].[Admission]([Room_bed_no] ASC) WHERE ([Discharge_date] IS NULL
                                                   AND [Room_bed_no] IS NOT NULL) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, IGNORE_DUP_KEY = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
SET ANSI_PADDING ON;


GO
/****** Object:  Index [IX_Ambulance_Dispatched_by]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Ambulance_Dispatched_by]
    ON [dbo].[Ambulance_Dispatch]([Dispatched_by] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
SET ANSI_PADDING ON;


GO
/****** Object:  Index [IX_Appointment_Doctor_Date]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Appointment_Doctor_Date]
    ON [dbo].[Appointment]([Doctor_National_ID] ASC, [Appointment_date] ASC, [Appointment_time] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
SET ANSI_PADDING ON;


GO
/****** Object:  Index [IX_Appointment_Patient]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Appointment_Patient]
    ON [dbo].[Appointment]([Patient_National_ID] ASC, [Appointment_date] DESC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
SET ANSI_PADDING ON;


GO
/****** Object:  Index [UX_Appointment_Doctor_ActiveSlot]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE UNIQUE NONCLUSTERED INDEX [UX_Appointment_Doctor_ActiveSlot]
    ON [dbo].[Appointment]([Doctor_National_ID] ASC, [Appointment_date] ASC, [Appointment_time] ASC) WHERE ([Appt_status] <> 'Cancelled'
                                                                                                            AND [Appt_status] <> 'Canceled') WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, IGNORE_DUP_KEY = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
SET ANSI_PADDING ON;


GO
/****** Object:  Index [IX_Clinical_alert_Patient]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Clinical_alert_Patient]
    ON [dbo].[Clinical_alert]([Patient_National_ID] ASC, [Triggered_at] DESC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
SET ANSI_PADDING ON;


GO
/****** Object:  Index [IX_Clinical_alert_ReviewedBy]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Clinical_alert_ReviewedBy]
    ON [dbo].[Clinical_alert]([Reviewed_by] ASC) WHERE ([Reviewed_by] IS NOT NULL) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
/****** Object:  Index [IX_Clinical_alert_Telemetry]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Clinical_alert_Telemetry]
    ON [dbo].[Clinical_alert]([Tele_Device_id] ASC, [Tele_Reading_time] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
/****** Object:  Index [IX_Device_Assignment_Device]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Device_Assignment_Device]
    ON [dbo].[Device_Assignment]([Device_ID] ASC, [Issued_date] DESC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
/****** Object:  Index [UX_Device_Assignment_Active_Device]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE UNIQUE NONCLUSTERED INDEX [UX_Device_Assignment_Active_Device]
    ON [dbo].[Device_Assignment]([Device_ID] ASC) WHERE ([Returned_date] IS NULL) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, IGNORE_DUP_KEY = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
/****** Object:  Index [IX_Employee_Dept_ID]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Employee_Dept_ID]
    ON [dbo].[Employee]([Dept_ID] ASC) WHERE ([Dept_ID] IS NOT NULL) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
SET ANSI_PADDING ON;


GO
/****** Object:  Index [IX_Invoice_Company]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Invoice_Company]
    ON [dbo].[Invoice]([Company_id] ASC) WHERE ([Company_id] IS NOT NULL) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
SET ANSI_PADDING ON;


GO
/****** Object:  Index [IX_Invoice_Created_by]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Invoice_Created_by]
    ON [dbo].[Invoice]([Created_by] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
SET ANSI_PADDING ON;


GO
/****** Object:  Index [IX_Invoice_Patient]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Invoice_Patient]
    ON [dbo].[Invoice]([Patient_National_ID] ASC, [Issue_date] DESC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
SET ANSI_PADDING ON;


GO
/****** Object:  Index [IX_Medical_record_Doctor]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Medical_record_Doctor]
    ON [dbo].[Medical_record]([Doctor_National_ID] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
SET ANSI_PADDING ON;


GO
/****** Object:  Index [IX_Medical_record_Patient]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Medical_record_Patient]
    ON [dbo].[Medical_record]([Patient_National_ID] ASC, [Record_date] DESC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
/****** Object:  Index [IX_Operating_room_Dept]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Operating_room_Dept]
    ON [dbo].[Operating_room]([Dept_ID] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
SET ANSI_PADDING ON;


GO
/****** Object:  Index [IX_Patient_Company]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Patient_Company]
    ON [dbo].[Patient]([Company_id] ASC) WHERE ([Company_id] IS NOT NULL) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
SET ANSI_PADDING ON;


GO
/****** Object:  Index [IX_Patient_Registered_by]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Patient_Registered_by]
    ON [dbo].[Patient]([Registered_by] ASC) WHERE ([Registered_by] IS NOT NULL) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
SET ANSI_PADDING ON;


GO
/****** Object:  Index [UX_Person_Email]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE UNIQUE NONCLUSTERED INDEX [UX_Person_Email]
    ON [dbo].[Person]([Email] ASC) WHERE ([Email] IS NOT NULL) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, IGNORE_DUP_KEY = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
SET ANSI_PADDING ON;


GO
/****** Object:  Index [UX_Person_Username]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE UNIQUE NONCLUSTERED INDEX [UX_Person_Username]
    ON [dbo].[Person]([Username] ASC) WHERE ([Username] IS NOT NULL) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, IGNORE_DUP_KEY = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
SET ANSI_PADDING ON;


GO
/****** Object:  Index [IX_Prescription_Dispensed_by]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Prescription_Dispensed_by]
    ON [dbo].[Prescription]([Dispensed_by] ASC) WHERE ([Dispensed_by] IS NOT NULL) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
SET ANSI_PADDING ON;


GO
/****** Object:  Index [IX_Prescription_Record]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Prescription_Record]
    ON [dbo].[Prescription]([Record_id] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
SET ANSI_PADDING ON;


GO
/****** Object:  Index [IX_Shift_Employee_Start]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Shift_Employee_Start]
    ON [dbo].[Shift]([Employee_National_ID] ASC, [Start_datetime] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
SET ANSI_PADDING ON;


GO
/****** Object:  Index [IX_Surgery_Doctor_Start]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Surgery_Doctor_Start]
    ON [dbo].[Surgery]([Doctor_National_ID] ASC, [Start_datetime] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
/****** Object:  Index [IX_Surgery_OR_Start]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Surgery_OR_Start]
    ON [dbo].[Surgery]([OR_ID] ASC, [Start_datetime] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
SET ANSI_PADDING ON;


GO
/****** Object:  Index [IX_Surgery_Patient_Start]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Surgery_Patient_Start]
    ON [dbo].[Surgery]([Patient_National_ID] ASC, [Start_datetime] DESC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
/****** Object:  Index [IX_Telemetry_Device_Time]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Telemetry_Device_Time]
    ON [dbo].[Telemetry_reading]([Device_id] ASC, [Reading_time] DESC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
SET ANSI_PADDING ON;


GO
/****** Object:  Index [IX_Test_order_Performed_by]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Test_order_Performed_by]
    ON [dbo].[Test_order]([Performed_by] ASC) WHERE ([Performed_by] IS NOT NULL) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
SET ANSI_PADDING ON;


GO
/****** Object:  Index [IX_Test_order_Record]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Test_order_Record]
    ON [dbo].[Test_order]([Record_id] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
SET ANSI_PADDING ON;


GO
/****** Object:  Index [IX_Test_order_Test]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Test_order_Test]
    ON [dbo].[Test_order]([Test_id] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
SET ANSI_PADDING ON;


GO
/****** Object:  Index [IX_Vital_signs_Patient_Time]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Vital_signs_Patient_Time]
    ON [dbo].[Vital_signs]([National_ID] ASC, [Recorded_at] DESC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
SET ANSI_PADDING ON;


GO
/****** Object:  Index [IX_Vital_signs_Recorded_by]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Vital_signs_Recorded_by]
    ON [dbo].[Vital_signs]([Recorded_by] ASC) WHERE ([Recorded_by] IS NOT NULL) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
/****** Object:  Index [Tele_Device_id_Vital_signs]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE UNIQUE NONCLUSTERED INDEX [Tele_Device_id_Vital_signs]
    ON [dbo].[Vital_signs]([Tele_Reading_time] ASC, [Tele_Device_id] ASC) WHERE ([Tele_Reading_time] IS NOT NULL
                                                                                 AND [Tele_Device_id] IS NOT NULL) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, IGNORE_DUP_KEY = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
SET ANSI_PADDING ON;


GO
/****** Object:  Index [IX_Wearable_Device_ConfigBy]    Script Date: 12/16/2026 7:43:13 AM ******/
CREATE NONCLUSTERED INDEX [IX_Wearable_Device_ConfigBy]
    ON [dbo].[Wearable_Device]([Configured_by] ASC) WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, SORT_IN_TEMPDB = OFF, DROP_EXISTING = OFF, ONLINE = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF)
    ON [PRIMARY];


GO
ALTER TABLE [dbo].[Person_Auth]
    ADD CONSTRAINT [DF_Person_Auth_Email_confirmed] DEFAULT ((0)) FOR [Email_confirmed];


GO
ALTER TABLE [dbo].[Admin] WITH CHECK
    ADD CONSTRAINT [FK_Admin_CreatedBy] FOREIGN KEY ([Created_By]) REFERENCES [dbo].[Admin] ([National_ID]);


GO
ALTER TABLE [dbo].[Admin] CHECK CONSTRAINT [FK_Admin_CreatedBy];


GO
ALTER TABLE [dbo].[Admin] WITH CHECK
    ADD CONSTRAINT [FK_Admin_Employee] FOREIGN KEY ([National_ID]) REFERENCES [dbo].[Employee] ([National_ID]);


GO
ALTER TABLE [dbo].[Admin] CHECK CONSTRAINT [FK_Admin_Employee];


GO
ALTER TABLE [dbo].[Admission] WITH CHECK
    ADD CONSTRAINT [FK_Admission_Ambulance_Dispatch] FOREIGN KEY ([Dispatch_ID]) REFERENCES [dbo].[Ambulance_Dispatch] ([Dispatch_ID]);


GO
ALTER TABLE [dbo].[Admission] CHECK CONSTRAINT [FK_Admission_Ambulance_Dispatch];


GO
ALTER TABLE [dbo].[Admission] WITH CHECK
    ADD CONSTRAINT [FK_Admission_Doctor] FOREIGN KEY ([Admitting_Doctor]) REFERENCES [dbo].[Doctor] ([National_ID]);


GO
ALTER TABLE [dbo].[Admission] CHECK CONSTRAINT [FK_Admission_Doctor];


GO
ALTER TABLE [dbo].[Admission] WITH CHECK
    ADD CONSTRAINT [FK_Admission_Patient] FOREIGN KEY ([Patient_National_ID]) REFERENCES [dbo].[Patient] ([National_ID]);


GO
ALTER TABLE [dbo].[Admission] CHECK CONSTRAINT [FK_Admission_Patient];


GO
ALTER TABLE [dbo].[Ambulance_Dispatch] WITH CHECK
    ADD CONSTRAINT [FK_Ambulance_Dispatch_Clinical_alert] FOREIGN KEY ([Alert_id]) REFERENCES [dbo].[Clinical_alert] ([Alert_id]);


GO
ALTER TABLE [dbo].[Ambulance_Dispatch] CHECK CONSTRAINT [FK_Ambulance_Dispatch_Clinical_alert];


GO
ALTER TABLE [dbo].[Ambulance_Dispatch] WITH CHECK
    ADD CONSTRAINT [FK_Ambulance_Dispatch_Staff] FOREIGN KEY ([Dispatched_by]) REFERENCES [dbo].[Staff] ([National_ID]);


GO
ALTER TABLE [dbo].[Ambulance_Dispatch] CHECK CONSTRAINT [FK_Ambulance_Dispatch_Staff];


GO
ALTER TABLE [dbo].[Appointment] WITH CHECK
    ADD CONSTRAINT [FK_Appointment_Doctor] FOREIGN KEY ([Doctor_National_ID]) REFERENCES [dbo].[Doctor] ([National_ID]);


GO
ALTER TABLE [dbo].[Appointment] CHECK CONSTRAINT [FK_Appointment_Doctor];


GO
ALTER TABLE [dbo].[Appointment] WITH CHECK
    ADD CONSTRAINT [FK_Appointment_Patient] FOREIGN KEY ([Patient_National_ID]) REFERENCES [dbo].[Patient] ([National_ID]);


GO
ALTER TABLE [dbo].[Appointment] CHECK CONSTRAINT [FK_Appointment_Patient];


GO
ALTER TABLE [dbo].[Clinical_alert] WITH CHECK
    ADD CONSTRAINT [FK_Clinical_alert_Doctor] FOREIGN KEY ([Reviewed_by]) REFERENCES [dbo].[Doctor] ([National_ID]);


GO
ALTER TABLE [dbo].[Clinical_alert] CHECK CONSTRAINT [FK_Clinical_alert_Doctor];


GO
ALTER TABLE [dbo].[Clinical_alert] WITH CHECK
    ADD CONSTRAINT [FK_Clinical_alert_Patient] FOREIGN KEY ([Patient_National_ID]) REFERENCES [dbo].[Patient] ([National_ID]);


GO
ALTER TABLE [dbo].[Clinical_alert] CHECK CONSTRAINT [FK_Clinical_alert_Patient];


GO
ALTER TABLE [dbo].[Clinical_alert] WITH CHECK
    ADD CONSTRAINT [FK_Clinical_alert_Telemetry_reading] FOREIGN KEY ([Tele_Reading_time], [Tele_Device_id]) REFERENCES [dbo].[Telemetry_reading] ([Reading_time], [Device_id]);


GO
ALTER TABLE [dbo].[Clinical_alert] CHECK CONSTRAINT [FK_Clinical_alert_Telemetry_reading];


GO
ALTER TABLE [dbo].[Department] WITH CHECK
    ADD CONSTRAINT [FK_Department_Doctor] FOREIGN KEY ([Head_National_ID]) REFERENCES [dbo].[Doctor] ([National_ID]);


GO
ALTER TABLE [dbo].[Department] CHECK CONSTRAINT [FK_Department_Doctor];


GO
ALTER TABLE [dbo].[Device_Assignment] WITH CHECK
    ADD CONSTRAINT [FK_Device_Assignment_Patient] FOREIGN KEY ([National_ID]) REFERENCES [dbo].[Patient] ([National_ID]);


GO
ALTER TABLE [dbo].[Device_Assignment] CHECK CONSTRAINT [FK_Device_Assignment_Patient];


GO
ALTER TABLE [dbo].[Device_Assignment] WITH CHECK
    ADD CONSTRAINT [FK_Device_Assignment_Wearable_Device] FOREIGN KEY ([Device_ID]) REFERENCES [dbo].[Wearable_Device] ([Device_ID]);


GO
ALTER TABLE [dbo].[Device_Assignment] CHECK CONSTRAINT [FK_Device_Assignment_Wearable_Device];


GO
ALTER TABLE [dbo].[Doctor] WITH CHECK
    ADD CONSTRAINT [FK_Doctor_Employee] FOREIGN KEY ([National_ID]) REFERENCES [dbo].[Employee] ([National_ID]);


GO
ALTER TABLE [dbo].[Doctor] CHECK CONSTRAINT [FK_Doctor_Employee];


GO
ALTER TABLE [dbo].[Employee] WITH CHECK
    ADD CONSTRAINT [FK_Employee_Department] FOREIGN KEY ([Dept_ID]) REFERENCES [dbo].[Department] ([Dept_ID]);


GO
ALTER TABLE [dbo].[Employee] CHECK CONSTRAINT [FK_Employee_Department];


GO
ALTER TABLE [dbo].[Employee] WITH CHECK
    ADD CONSTRAINT [FK_Employee_Person] FOREIGN KEY ([National_ID]) REFERENCES [dbo].[Person] ([National_ID]);


GO
ALTER TABLE [dbo].[Employee] CHECK CONSTRAINT [FK_Employee_Person];


GO
ALTER TABLE [dbo].[Invoice] WITH CHECK
    ADD CONSTRAINT [FK_Invoice_Insurance_company] FOREIGN KEY ([Company_id]) REFERENCES [dbo].[Insurance_company] ([Company_id]);


GO
ALTER TABLE [dbo].[Invoice] CHECK CONSTRAINT [FK_Invoice_Insurance_company];


GO
ALTER TABLE [dbo].[Invoice] WITH CHECK
    ADD CONSTRAINT [FK_Invoice_Patient] FOREIGN KEY ([Patient_National_ID]) REFERENCES [dbo].[Patient] ([National_ID]);


GO
ALTER TABLE [dbo].[Invoice] CHECK CONSTRAINT [FK_Invoice_Patient];


GO
ALTER TABLE [dbo].[Invoice] WITH CHECK
    ADD CONSTRAINT [FK_Invoice_Staff] FOREIGN KEY ([Created_by]) REFERENCES [dbo].[Staff] ([National_ID]);


GO
ALTER TABLE [dbo].[Invoice] CHECK CONSTRAINT [FK_Invoice_Staff];


GO
ALTER TABLE [dbo].[Invoice_Line_Item] WITH CHECK
    ADD CONSTRAINT [FK_Invoice_Line_Item_Invoice] FOREIGN KEY ([Invoice_id]) REFERENCES [dbo].[Invoice] ([Invoice_id]) ON DELETE CASCADE ON UPDATE CASCADE;


GO
ALTER TABLE [dbo].[Invoice_Line_Item] CHECK CONSTRAINT [FK_Invoice_Line_Item_Invoice];


GO
ALTER TABLE [dbo].[Medical_record] WITH CHECK
    ADD CONSTRAINT [FK_Medical_record_Doctor] FOREIGN KEY ([Doctor_National_ID]) REFERENCES [dbo].[Doctor] ([National_ID]);


GO
ALTER TABLE [dbo].[Medical_record] CHECK CONSTRAINT [FK_Medical_record_Doctor];


GO
ALTER TABLE [dbo].[Medical_record] WITH CHECK
    ADD CONSTRAINT [FK_Medical_record_Patient] FOREIGN KEY ([Patient_National_ID]) REFERENCES [dbo].[Patient] ([National_ID]);


GO
ALTER TABLE [dbo].[Medical_record] CHECK CONSTRAINT [FK_Medical_record_Patient];


GO
ALTER TABLE [dbo].[Medical_Record_Symptom] WITH CHECK
    ADD CONSTRAINT [FK_Medical_Record_Symptom_Medical_record] FOREIGN KEY ([Record_id]) REFERENCES [dbo].[Medical_record] ([Record_id]) ON DELETE CASCADE ON UPDATE CASCADE;


GO
ALTER TABLE [dbo].[Medical_Record_Symptom] CHECK CONSTRAINT [FK_Medical_Record_Symptom_Medical_record];


GO
ALTER TABLE [dbo].[Operating_room] WITH CHECK
    ADD CONSTRAINT [FK_Operating_room_Department] FOREIGN KEY ([Dept_ID]) REFERENCES [dbo].[Department] ([Dept_ID]);


GO
ALTER TABLE [dbo].[Operating_room] CHECK CONSTRAINT [FK_Operating_room_Department];


GO
ALTER TABLE [dbo].[Patient] WITH CHECK
    ADD CONSTRAINT [FK_Patient_Insurance_company] FOREIGN KEY ([Company_id]) REFERENCES [dbo].[Insurance_company] ([Company_id]);


GO
ALTER TABLE [dbo].[Patient] CHECK CONSTRAINT [FK_Patient_Insurance_company];


GO
ALTER TABLE [dbo].[Patient] WITH CHECK
    ADD CONSTRAINT [FK_Patient_Person] FOREIGN KEY ([National_ID]) REFERENCES [dbo].[Person] ([National_ID]);


GO
ALTER TABLE [dbo].[Patient] CHECK CONSTRAINT [FK_Patient_Person];


GO
ALTER TABLE [dbo].[Patient] WITH CHECK
    ADD CONSTRAINT [FK_Patient_Staff] FOREIGN KEY ([Registered_by]) REFERENCES [dbo].[Staff] ([National_ID]);


GO
ALTER TABLE [dbo].[Patient] CHECK CONSTRAINT [FK_Patient_Staff];


GO
ALTER TABLE [dbo].[Patient_Allergy] WITH CHECK
    ADD CONSTRAINT [FK_Patient_Allergy_Patient] FOREIGN KEY ([National_ID]) REFERENCES [dbo].[Patient] ([National_ID]) ON DELETE CASCADE ON UPDATE CASCADE;


GO
ALTER TABLE [dbo].[Patient_Allergy] CHECK CONSTRAINT [FK_Patient_Allergy_Patient];


GO
ALTER TABLE [dbo].[Person_Auth] WITH CHECK
    ADD CONSTRAINT [FK_Person_Auth_Person] FOREIGN KEY ([National_ID]) REFERENCES [dbo].[Person] ([National_ID]) ON DELETE CASCADE ON UPDATE CASCADE;


GO
ALTER TABLE [dbo].[Person_Auth] CHECK CONSTRAINT [FK_Person_Auth_Person];


GO
ALTER TABLE [dbo].[Person_Phone] WITH CHECK
    ADD CONSTRAINT [FK_Person_Phone_Person] FOREIGN KEY ([National_ID]) REFERENCES [dbo].[Person] ([National_ID]) ON DELETE CASCADE ON UPDATE CASCADE;


GO
ALTER TABLE [dbo].[Person_Phone] CHECK CONSTRAINT [FK_Person_Phone_Person];


GO
ALTER TABLE [dbo].[Prescription] WITH CHECK
    ADD CONSTRAINT [FK_Prescription_Medical_record] FOREIGN KEY ([Record_id]) REFERENCES [dbo].[Medical_record] ([Record_id]) ON DELETE CASCADE ON UPDATE CASCADE;


GO
ALTER TABLE [dbo].[Prescription] CHECK CONSTRAINT [FK_Prescription_Medical_record];


GO
ALTER TABLE [dbo].[Prescription] WITH CHECK
    ADD CONSTRAINT [FK_Prescription_Staff] FOREIGN KEY ([Dispensed_by]) REFERENCES [dbo].[Staff] ([National_ID]);


GO
ALTER TABLE [dbo].[Prescription] CHECK CONSTRAINT [FK_Prescription_Staff];


GO
ALTER TABLE [dbo].[Shift] WITH CHECK
    ADD CONSTRAINT [FK_Shift_Employee] FOREIGN KEY ([Employee_National_ID]) REFERENCES [dbo].[Employee] ([National_ID]);


GO
ALTER TABLE [dbo].[Shift] CHECK CONSTRAINT [FK_Shift_Employee];


GO
ALTER TABLE [dbo].[Staff] WITH CHECK
    ADD CONSTRAINT [FK_Staff_Employee] FOREIGN KEY ([National_ID]) REFERENCES [dbo].[Employee] ([National_ID]);


GO
ALTER TABLE [dbo].[Staff] CHECK CONSTRAINT [FK_Staff_Employee];


GO
ALTER TABLE [dbo].[Surgery] WITH CHECK
    ADD CONSTRAINT [FK_Surgery_Doctor] FOREIGN KEY ([Doctor_National_ID]) REFERENCES [dbo].[Doctor] ([National_ID]);


GO
ALTER TABLE [dbo].[Surgery] CHECK CONSTRAINT [FK_Surgery_Doctor];


GO
ALTER TABLE [dbo].[Surgery] WITH CHECK
    ADD CONSTRAINT [FK_Surgery_Operating_room] FOREIGN KEY ([OR_ID]) REFERENCES [dbo].[Operating_room] ([OR_ID]);


GO
ALTER TABLE [dbo].[Surgery] CHECK CONSTRAINT [FK_Surgery_Operating_room];


GO
ALTER TABLE [dbo].[Surgery] WITH CHECK
    ADD CONSTRAINT [FK_Surgery_Patient] FOREIGN KEY ([Patient_National_ID]) REFERENCES [dbo].[Patient] ([National_ID]);


GO
ALTER TABLE [dbo].[Surgery] CHECK CONSTRAINT [FK_Surgery_Patient];


GO
ALTER TABLE [dbo].[Telemetry_reading] WITH CHECK
    ADD CONSTRAINT [FK_Telemetry_reading_Wearable_Device] FOREIGN KEY ([Device_id]) REFERENCES [dbo].[Wearable_Device] ([Device_ID]);


GO
ALTER TABLE [dbo].[Telemetry_reading] CHECK CONSTRAINT [FK_Telemetry_reading_Wearable_Device];


GO
ALTER TABLE [dbo].[Test_order] WITH CHECK
    ADD CONSTRAINT [FK_Test_order_Diagnostic_test] FOREIGN KEY ([Test_id]) REFERENCES [dbo].[Diagnostic_test] ([Test_id]);


GO
ALTER TABLE [dbo].[Test_order] CHECK CONSTRAINT [FK_Test_order_Diagnostic_test];


GO
ALTER TABLE [dbo].[Test_order] WITH CHECK
    ADD CONSTRAINT [FK_Test_order_Medical_record] FOREIGN KEY ([Record_id]) REFERENCES [dbo].[Medical_record] ([Record_id]) ON DELETE CASCADE ON UPDATE CASCADE;


GO
ALTER TABLE [dbo].[Test_order] CHECK CONSTRAINT [FK_Test_order_Medical_record];


GO
ALTER TABLE [dbo].[Test_order] WITH CHECK
    ADD CONSTRAINT [FK_Test_order_Staff] FOREIGN KEY ([Performed_by]) REFERENCES [dbo].[Staff] ([National_ID]);


GO
ALTER TABLE [dbo].[Test_order] CHECK CONSTRAINT [FK_Test_order_Staff];


GO
ALTER TABLE [dbo].[Vital_signs] WITH CHECK
    ADD CONSTRAINT [FK_Vital_signs_Patient] FOREIGN KEY ([National_ID]) REFERENCES [dbo].[Patient] ([National_ID]);


GO
ALTER TABLE [dbo].[Vital_signs] CHECK CONSTRAINT [FK_Vital_signs_Patient];


GO
ALTER TABLE [dbo].[Vital_signs] WITH CHECK
    ADD CONSTRAINT [FK_Vital_signs_Staff] FOREIGN KEY ([Recorded_by]) REFERENCES [dbo].[Staff] ([National_ID]);


GO
ALTER TABLE [dbo].[Vital_signs] CHECK CONSTRAINT [FK_Vital_signs_Staff];


GO
ALTER TABLE [dbo].[Vital_signs] WITH CHECK
    ADD CONSTRAINT [FK_Vital_signs_Telemetry_reading] FOREIGN KEY ([Tele_Reading_time], [Tele_Device_id]) REFERENCES [dbo].[Telemetry_reading] ([Reading_time], [Device_id]);


GO
ALTER TABLE [dbo].[Vital_signs] CHECK CONSTRAINT [FK_Vital_signs_Telemetry_reading];


GO
ALTER TABLE [dbo].[Wearable_Device] WITH CHECK
    ADD CONSTRAINT [FK_Wearable_Device_Staff] FOREIGN KEY ([Configured_by]) REFERENCES [dbo].[Staff] ([National_ID]);


GO
ALTER TABLE [dbo].[Wearable_Device] CHECK CONSTRAINT [FK_Wearable_Device_Staff];


GO
ALTER TABLE [dbo].[Admin] WITH CHECK
    ADD CONSTRAINT [CK_Admin_Not_Self_Created] CHECK (([Created_By] IS NULL
                                                       OR [Created_By] <> [National_ID]));


GO
ALTER TABLE [dbo].[Admin] CHECK CONSTRAINT [CK_Admin_Not_Self_Created];


GO
ALTER TABLE [dbo].[Admission] WITH CHECK
    ADD CONSTRAINT [CK_Admission_Discharge_After_Admission] CHECK (([Discharge_date] IS NULL
                                                                    OR [Discharge_date] >= [Admission_date]));


GO
ALTER TABLE [dbo].[Admission] CHECK CONSTRAINT [CK_Admission_Discharge_After_Admission];


GO
ALTER TABLE [dbo].[Admission] WITH CHECK
    ADD CONSTRAINT [CK_Admission_Room_Bed_Positive] CHECK (([Room_bed_no] IS NULL
                                                            OR [Room_bed_no] > (0)));


GO
ALTER TABLE [dbo].[Admission] CHECK CONSTRAINT [CK_Admission_Room_Bed_Positive];


GO
ALTER TABLE [dbo].[Ambulance_Dispatch] WITH CHECK
    ADD CONSTRAINT [CK_latitude_Ambulance_Dispatch] CHECK (([GPS_latitude] >= (-90)
                                                            AND [GPS_latitude] <= (90)));


GO
ALTER TABLE [dbo].[Ambulance_Dispatch] CHECK CONSTRAINT [CK_latitude_Ambulance_Dispatch];


GO
ALTER TABLE [dbo].[Ambulance_Dispatch] WITH CHECK
    ADD CONSTRAINT [CK_longitude_Ambulance_Dispatch] CHECK (([GPS_longitude] <= (180)
                                                             AND [GPS_longitude] >= (-180)));


GO
ALTER TABLE [dbo].[Ambulance_Dispatch] CHECK CONSTRAINT [CK_longitude_Ambulance_Dispatch];


GO
ALTER TABLE [dbo].[Clinical_alert] WITH CHECK
    ADD CONSTRAINT [CK_Clinical_alert_Ack_Pair] CHECK (([Ack_time] IS NULL
                                                        AND [Reviewed_by] IS NULL
                                                        OR [Ack_time] IS NOT NULL
                                                           AND [Reviewed_by] IS NOT NULL));


GO
ALTER TABLE [dbo].[Clinical_alert] CHECK CONSTRAINT [CK_Clinical_alert_Ack_Pair];


GO
ALTER TABLE [dbo].[Clinical_alert] WITH CHECK
    ADD CONSTRAINT [CK_Clinical_alert_Timeline] CHECK (([Triggered_at] >= [Tele_Reading_time]
                                                        AND ([Ack_time] IS NULL
                                                             OR [Ack_time] >= [Triggered_at])));


GO
ALTER TABLE [dbo].[Clinical_alert] CHECK CONSTRAINT [CK_Clinical_alert_Timeline];


GO
ALTER TABLE [dbo].[Device_Assignment] WITH CHECK
    ADD CONSTRAINT [CK_Device_Assignment_Dates] CHECK (([Returned_date] IS NULL
                                                        OR [Returned_date] >= [Issued_date]));


GO
ALTER TABLE [dbo].[Device_Assignment] CHECK CONSTRAINT [CK_Device_Assignment_Dates];


GO
ALTER TABLE [dbo].[Diagnostic_test] WITH CHECK
    ADD CONSTRAINT [CK_Diagnostic_test_Price] CHECK (([Price] >= (0)));


GO
ALTER TABLE [dbo].[Diagnostic_test] CHECK CONSTRAINT [CK_Diagnostic_test_Price];


GO
ALTER TABLE [dbo].[Doctor] WITH CHECK
    ADD CONSTRAINT [CK_Doctor_Consultation_Fee] CHECK (([Consultation_fee] >= (0)));


GO
ALTER TABLE [dbo].[Doctor] CHECK CONSTRAINT [CK_Doctor_Consultation_Fee];


GO
ALTER TABLE [dbo].[Employee] WITH CHECK
    ADD CONSTRAINT [CK_Employee_Salary] CHECK (([Salary] >= (0)));


GO
ALTER TABLE [dbo].[Employee] CHECK CONSTRAINT [CK_Employee_Salary];


GO
ALTER TABLE [dbo].[Insurance_company] WITH CHECK
    ADD CONSTRAINT [CK_Insurance_Coverage_Limit] CHECK (([Coverage_limit] >= (0)));


GO
ALTER TABLE [dbo].[Insurance_company] CHECK CONSTRAINT [CK_Insurance_Coverage_Limit];


GO
ALTER TABLE [dbo].[Insurance_company] WITH CHECK
    ADD CONSTRAINT [CK_Insurance_Discount_Range] CHECK (([Discount_percentage] >= (0)
                                                         AND [Discount_percentage] <= (100)));


GO
ALTER TABLE [dbo].[Insurance_company] CHECK CONSTRAINT [CK_Insurance_Discount_Range];


GO
ALTER TABLE [dbo].[Invoice] WITH CHECK
    ADD CONSTRAINT [CK_Invoice_Payment_After_Issue] CHECK (([Payment_date] IS NULL
                                                            OR [Payment_date] >= [Issue_date]));


GO
ALTER TABLE [dbo].[Invoice] CHECK CONSTRAINT [CK_Invoice_Payment_After_Issue];


GO
ALTER TABLE [dbo].[Invoice] WITH CHECK
    ADD CONSTRAINT [CK_Invoice_Payment_Pair] CHECK (([Payment_date] IS NULL
                                                     AND [Payment_method] IS NULL
                                                     OR [Payment_date] IS NOT NULL
                                                        AND [Payment_method] IS NOT NULL));


GO
ALTER TABLE [dbo].[Invoice] CHECK CONSTRAINT [CK_Invoice_Payment_Pair];


GO
ALTER TABLE [dbo].[Invoice_Line_Item] WITH CHECK
    ADD CONSTRAINT [CK_Invoice_Line_Item_Positive] CHECK (([Quantity] > (0)
                                                           AND [Unit_price] >= (0)));


GO
ALTER TABLE [dbo].[Invoice_Line_Item] CHECK CONSTRAINT [CK_Invoice_Line_Item_Positive];


GO
ALTER TABLE [dbo].[Medical_record] WITH CHECK
    ADD CONSTRAINT [CK_Medical_record_Updated_Date] CHECK (([Last_updated] IS NULL
                                                            OR [Last_updated] >= [Record_date]));


GO
ALTER TABLE [dbo].[Medical_record] CHECK CONSTRAINT [CK_Medical_record_Updated_Date];


GO
ALTER TABLE [dbo].[Patient] WITH CHECK
    ADD CONSTRAINT [CK_Patient_Insurance_Consistency] CHECK (([Company_id] IS NULL
                                                              AND [Policy_no] IS NULL
                                                              AND [Expiry_date] IS NULL
                                                              OR [Company_id] IS NOT NULL
                                                                 AND [Policy_no] IS NOT NULL));


GO
ALTER TABLE [dbo].[Patient] CHECK CONSTRAINT [CK_Patient_Insurance_Consistency];


GO
ALTER TABLE [dbo].[Person] WITH CHECK
    ADD CONSTRAINT [CK_Person_Birth_Date] CHECK (([Birth_date] <= CONVERT (DATE, getdate())
                                                  AND [Birth_date] >= '1900-01-01'));


GO
ALTER TABLE [dbo].[Person] CHECK CONSTRAINT [CK_Person_Birth_Date];


GO
ALTER TABLE [dbo].[Person] WITH CHECK
    ADD CONSTRAINT [CK_Person_Email_Not_Blank] CHECK (([Email] IS NULL
                                                       OR len(ltrim(rtrim([Email]))) > (0)));


GO
ALTER TABLE [dbo].[Person] CHECK CONSTRAINT [CK_Person_Email_Not_Blank];


GO
ALTER TABLE [dbo].[Person] WITH CHECK
    ADD CONSTRAINT [CK_Person_Username_Not_Blank] CHECK (([Username] IS NULL
                                                          OR len(ltrim(rtrim([Username]))) > (0)));


GO
ALTER TABLE [dbo].[Person] CHECK CONSTRAINT [CK_Person_Username_Not_Blank];


GO
ALTER TABLE [dbo].[Person_Auth] WITH CHECK
    ADD CONSTRAINT [CK_Person_Auth_Code_Complete] CHECK (([Code_hash] IS NULL
                                                          AND [Code_purpose] IS NULL
                                                          AND [Code_expires_at] IS NULL
                                                          OR [Code_hash] IS NOT NULL
                                                             AND [Code_purpose] IS NOT NULL
                                                             AND [Code_expires_at] IS NOT NULL));


GO
ALTER TABLE [dbo].[Person_Auth] CHECK CONSTRAINT [CK_Person_Auth_Code_Complete];


GO
ALTER TABLE [dbo].[Person_Auth] WITH CHECK
    ADD CONSTRAINT [CK_Person_Auth_Code_purpose] CHECK (([Code_purpose] IS NULL
                                                         OR ([Code_purpose] = 'PasswordReset'
                                                             OR [Code_purpose] = 'EmailConfirm')));


GO
ALTER TABLE [dbo].[Person_Auth] CHECK CONSTRAINT [CK_Person_Auth_Code_purpose];


GO
ALTER TABLE [dbo].[Prescription] WITH CHECK
    ADD CONSTRAINT [CK_Prescription_Dispense_Pair] CHECK (([Dispensed_by] IS NULL
                                                           AND [Dispensed_date] IS NULL
                                                           OR [Dispensed_by] IS NOT NULL
                                                              AND [Dispensed_date] IS NOT NULL));


GO
ALTER TABLE [dbo].[Prescription] CHECK CONSTRAINT [CK_Prescription_Dispense_Pair];


GO
ALTER TABLE [dbo].[Prescription] WITH CHECK
    ADD CONSTRAINT [CK_Prescription_Positive_Amounts] CHECK (([Quantity] > (0)
                                                              AND [Dosage] > (0)));


GO
ALTER TABLE [dbo].[Prescription] CHECK CONSTRAINT [CK_Prescription_Positive_Amounts];


GO
ALTER TABLE [dbo].[Shift] WITH CHECK
    ADD CONSTRAINT [CK_Shift_Valid_Range] CHECK (([End_datetime] > [Start_datetime]));


GO
ALTER TABLE [dbo].[Shift] CHECK CONSTRAINT [CK_Shift_Valid_Range];


GO
ALTER TABLE [dbo].[Surgery] WITH CHECK
    ADD CONSTRAINT [CK_Surgery_Valid_Range] CHECK (([End_datetime] > [Start_datetime]));


GO
ALTER TABLE [dbo].[Surgery] CHECK CONSTRAINT [CK_Surgery_Valid_Range];


GO
ALTER TABLE [dbo].[Telemetry_reading] WITH CHECK
    ADD CONSTRAINT [CK_Telemetry_reading_Has_Data] CHECK (([Heart_rate_bpm] IS NOT NULL
                                                           OR [SpO2_percentage] IS NOT NULL
                                                           OR [ECG_rhythm] IS NOT NULL));


GO
ALTER TABLE [dbo].[Telemetry_reading] CHECK CONSTRAINT [CK_Telemetry_reading_Has_Data];


GO
ALTER TABLE [dbo].[Telemetry_reading] WITH CHECK
    ADD CONSTRAINT [CK_Telemetry_reading_Ranges] CHECK ((([Heart_rate_bpm] IS NULL
                                                          OR [Heart_rate_bpm] >= (20)
                                                             AND [Heart_rate_bpm] <= (300))
                                                         AND ([SpO2_percentage] IS NULL
                                                              OR [SpO2_percentage] >= (0)
                                                                 AND [SpO2_percentage] <= (100))));


GO
ALTER TABLE [dbo].[Telemetry_reading] CHECK CONSTRAINT [CK_Telemetry_reading_Ranges];


GO
ALTER TABLE [dbo].[Test_order] WITH CHECK
    ADD CONSTRAINT [CK_Test_order_Result_Date] CHECK (([Result_upload_date] IS NULL
                                                       OR [Result_upload_date] >= [Order_date]));


GO
ALTER TABLE [dbo].[Test_order] CHECK CONSTRAINT [CK_Test_order_Result_Date];


GO
ALTER TABLE [dbo].[Vital_signs] WITH CHECK
    ADD CONSTRAINT [CK_Vital_signs_Has_Data] CHECK (([Heart_rate] IS NOT NULL
                                                     OR [Weight] IS NOT NULL
                                                     OR [Temperature] IS NOT NULL
                                                     OR [Oxygen_saturation] IS NOT NULL
                                                     OR [Blood_pressure] IS NOT NULL));


GO
ALTER TABLE [dbo].[Vital_signs] CHECK CONSTRAINT [CK_Vital_signs_Has_Data];


GO
ALTER TABLE [dbo].[Vital_signs] WITH CHECK
    ADD CONSTRAINT [CK_Vital_signs_Ranges] CHECK ((([Heart_rate] IS NULL
                                                    OR [Heart_rate] >= (20)
                                                       AND [Heart_rate] <= (300))
                                                   AND ([Weight] IS NULL
                                                        OR [Weight] > (0)
                                                           AND [Weight] <= (500))
                                                   AND ([Temperature] IS NULL
                                                        OR [Temperature] >= (25)
                                                           AND [Temperature] <= (46))
                                                   AND ([Oxygen_saturation] IS NULL
                                                        OR [Oxygen_saturation] >= (0)
                                                           AND [Oxygen_saturation] <= (100))));


GO
ALTER TABLE [dbo].[Vital_signs] CHECK CONSTRAINT [CK_Vital_signs_Ranges];


GO
ALTER TABLE [dbo].[Vital_signs] WITH CHECK
    ADD CONSTRAINT [CK_Vital_signs_Telemetry_Pair] CHECK (([Tele_Reading_time] IS NULL
                                                           AND [Tele_Device_id] IS NULL
                                                           OR [Tele_Reading_time] IS NOT NULL
                                                              AND [Tele_Device_id] IS NOT NULL));


GO
ALTER TABLE [dbo].[Vital_signs] CHECK CONSTRAINT [CK_Vital_signs_Telemetry_Pair];


GO
ALTER TABLE [dbo].[Wearable_Device] WITH CHECK
    ADD CONSTRAINT [CK_Wearable_Device] CHECK (([Battery_level] >= (0)
                                                AND [Battery_level] <= (100)));


GO
ALTER TABLE [dbo].[Wearable_Device] CHECK CONSTRAINT [CK_Wearable_Device];


GO
/****** Object:  StoredProcedure [dbo].[sp_AssignEmployeeShift]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
-- =============================================================================
-- MediTrack Member 1 Stored Procedures Installer (db86605 schema)
-- Run this script against your MediTrack SQL Server database to create or
-- update sp_AssignEmployeeShift and sp_BookAppointment.
-- =============================================================================
CREATE PROCEDURE [dbo].[sp_AssignEmployeeShift]
@EmployeeNationalId VARCHAR (20), @StartDatetime DATETIME2 (0), @EndDatetime DATETIME2 (0), @ShiftType VARCHAR (30), @ShiftId BIGINT=NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET @EmployeeNationalId = LTRIM(RTRIM(ISNULL(@EmployeeNationalId, '')));
    SET @ShiftType = LTRIM(RTRIM(ISNULL(@ShiftType, '')));
    IF @EmployeeNationalId = ''
        THROW 50002, 'Employee national ID is required.', 1;
    IF @StartDatetime IS NULL
       OR @EndDatetime IS NULL
        THROW 50002, 'Shift start and end date/time are required.', 1;
    IF @EndDatetime <= @StartDatetime
        THROW 50002, 'Shift end date/time must be after start date/time.', 1;
    IF @ShiftType = ''
        THROW 50002, 'Shift type is required.', 1;
    DECLARE @StartedTransaction AS BIT = 0;
    BEGIN TRY
        IF @@TRANCOUNT = 0
            BEGIN
                BEGIN TRANSACTION;
                SET @StartedTransaction = 1;
            END
        IF NOT EXISTS (SELECT 1
                       FROM   dbo.Employee
                       WHERE  National_ID = @EmployeeNationalId)
            THROW 50001, 'Employee not found.', 1;
        IF EXISTS (SELECT 1
                   FROM   dbo.Person_Auth
                   WHERE  National_ID = @EmployeeNationalId
                          AND Password_hash IS NULL
                          AND Email_confirmed = 0)
            THROW 50002, 'Cannot assign a shift to a deactivated employee.', 1;
        IF EXISTS (SELECT 1
                   FROM   dbo.Shift WITH (UPDLOCK, HOLDLOCK)
                   WHERE  Employee_National_ID = @EmployeeNationalId
                          AND Start_datetime < @EndDatetime
                          AND End_datetime > @StartDatetime)
            THROW 50003, 'Employee already has an overlapping shift during this time window.', 1;
        SELECT @ShiftId = ISNULL(MAX(Shift_ID), 0) + 1
        FROM   dbo.Shift WITH (UPDLOCK, HOLDLOCK);
        INSERT  INTO dbo.Shift (
            Shift_ID,
            Start_datetime,
            End_datetime,
            Shift_type,
            Employee_National_ID
        )
        VALUES                 (@ShiftId, @StartDatetime, @EndDatetime, @ShiftType, @EmployeeNationalId);
        IF @StartedTransaction = 1
            COMMIT TRANSACTION;
        SELECT Shift_ID,
               Start_datetime,
               End_datetime,
               Shift_type,
               Employee_National_ID
        FROM   dbo.Shift
        WHERE  Shift_ID = @ShiftId;
    END TRY
    BEGIN CATCH
        IF @StartedTransaction = 1
           AND @@TRANCOUNT > 0
            ROLLBACK;
        THROW;
    END CATCH
END


GO
/****** Object:  StoredProcedure [dbo].[sp_BookAppointment]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
CREATE PROCEDURE [dbo].[sp_BookAppointment]
@PatientNationalId VARCHAR (20), @DoctorNationalId VARCHAR (20), @AppointmentDate DATE, @AppointmentTime TIME (0), @Reason VARCHAR (250), @AppointmentId BIGINT=NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    SET @PatientNationalId = LTRIM(RTRIM(ISNULL(@PatientNationalId, '')));
    SET @DoctorNationalId = LTRIM(RTRIM(ISNULL(@DoctorNationalId, '')));
    SET @Reason = LTRIM(RTRIM(ISNULL(@Reason, '')));
    IF @PatientNationalId = ''
        THROW 50002, 'Patient national ID is required.', 1;
    IF @DoctorNationalId = ''
        THROW 50002, 'Doctor national ID is required.', 1;
    IF @PatientNationalId = @DoctorNationalId
        THROW 50002, 'A doctor cannot book an appointment with themselves.', 1;
    IF @AppointmentDate IS NULL
       OR @AppointmentTime IS NULL
        THROW 50002, 'Appointment date and time are required.', 1;
    IF @Reason = ''
        THROW 50002, 'Appointment reason is required.', 1;
    DECLARE @ApptMoment AS DATETIME2 (0) = DATEADD(SECOND, DATEDIFF(SECOND, CAST ('00:00:00' AS TIME (0)), @AppointmentTime), CAST (@AppointmentDate AS DATETIME2 (0)));
    DECLARE @StartedTransaction AS BIT = 0;
    BEGIN TRY
        IF @@TRANCOUNT = 0
            BEGIN
                BEGIN TRANSACTION;
                SET @StartedTransaction = 1;
            END
        IF NOT EXISTS (SELECT 1
                       FROM   dbo.Patient
                       WHERE  National_ID = @PatientNationalId)
            THROW 50001, 'Patient not found.', 1;
        IF NOT EXISTS (SELECT 1
                       FROM   dbo.Doctor
                       WHERE  National_ID = @DoctorNationalId)
            THROW 50001, 'Doctor not found.', 1;
        IF EXISTS (SELECT 1
                   FROM   dbo.Person_Auth
                   WHERE  National_ID = @DoctorNationalId
                          AND Password_hash IS NULL
                          AND Email_confirmed = 0)
            THROW 50002, 'Selected doctor account is deactivated.', 1;
        IF EXISTS (SELECT 1
                   FROM   dbo.Appointment WITH (UPDLOCK, HOLDLOCK)
                   WHERE  Doctor_National_ID = @DoctorNationalId
                          AND Appointment_date = @AppointmentDate
                          AND Appointment_time = @AppointmentTime
                          AND Appt_status NOT IN ('Cancelled', 'Canceled'))
            THROW 50003, 'Doctor already has an appointment at the requested date and time.', 1;
        IF EXISTS (SELECT 1
                   FROM   dbo.Surgery
                   WHERE  Doctor_National_ID = @DoctorNationalId
                          AND Surgery_status NOT IN ('Cancelled', 'Canceled', 'Completed')
                          AND @ApptMoment >= Start_datetime
                          AND @ApptMoment < End_datetime)
            THROW 50003, 'Doctor has a scheduled surgery during the requested date and time.', 1;
        IF EXISTS (SELECT 1
                   FROM   dbo.Appointment WITH (UPDLOCK, HOLDLOCK)
                   WHERE  Patient_National_ID = @PatientNationalId
                          AND Appointment_date = @AppointmentDate
                          AND Appointment_time = @AppointmentTime
                          AND Appt_status NOT IN ('Cancelled', 'Canceled'))
            THROW 50003, 'Patient already has an appointment at the requested date and time.', 1;
        IF EXISTS (SELECT 1
                   FROM   dbo.Surgery
                   WHERE  Patient_National_ID = @PatientNationalId
                          AND Surgery_status NOT IN ('Cancelled', 'Canceled', 'Completed')
                          AND @ApptMoment >= Start_datetime
                          AND @ApptMoment < End_datetime)
            THROW 50003, 'Patient has a scheduled surgery during the requested date and time.', 1;
        SELECT @AppointmentId = ISNULL(MAX(Appointment_ID), 0) + 1
        FROM   dbo.Appointment WITH (UPDLOCK, HOLDLOCK);
        INSERT  INTO dbo.Appointment (
            Appointment_ID,
            Appointment_date,
            Appointment_time,
            Appt_status,
            Reason,
            Patient_National_ID,
            Doctor_National_ID
        )
        VALUES                       (@AppointmentId, @AppointmentDate, @AppointmentTime, 'Scheduled', @Reason, @PatientNationalId, @DoctorNationalId);
        IF @StartedTransaction = 1
            COMMIT TRANSACTION;
        SELECT Appointment_ID,
               Appointment_date,
               Appointment_time,
               Appt_status,
               Reason,
               Patient_National_ID,
               Doctor_National_ID
        FROM   dbo.Appointment
        WHERE  Appointment_ID = @AppointmentId;
    END TRY
    BEGIN CATCH
        IF @StartedTransaction = 1
           AND @@TRANCOUNT > 0
            ROLLBACK;
        THROW;
    END CATCH
END


GO
/****** Object:  StoredProcedure [dbo].[sp_GenerateInsuredPatientInvoice]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
-- ----------------------------------------------------------------------------
-- 26. [Complex Procedure] sp_GenerateInsuredPatientInvoice
-- Aggregates a patient's completed appointments, diagnostic tests, admissions,
-- and surgeries, applies active insurance discounts/coverage limits, and
-- creates an itemized invoice.
-- ----------------------------------------------------------------------------
CREATE PROCEDURE [dbo].[sp_GenerateInsuredPatientInvoice]
@PatientNationalId VARCHAR (20), @CreatedBy VARCHAR (20), @FromDate DATETIME=NULL, @ToDate DATETIME=NULL, @AdmissionDailyRate DECIMAL (10, 2)=500.00, @SurgeryBaseFee DECIMAL (10, 2)=2500.00
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF NOT EXISTS (SELECT 1
                   FROM   dbo.Patient
                   WHERE  National_ID = @PatientNationalId)
        THROW 50020, 'Patient not found.', 1;
    IF NOT EXISTS (SELECT 1
                   FROM   dbo.Staff
                   WHERE  National_ID = @CreatedBy)
        THROW 50021, 'Creating staff member not found.', 1;
    DECLARE @FromDateOnly AS DATE = CASE WHEN @FromDate IS NOT NULL THEN CAST (@FromDate AS DATE) ELSE NULL END;
    DECLARE @ToDateOnly AS DATE = CASE WHEN @ToDate IS NOT NULL THEN CAST (@ToDate AS DATE) ELSE NULL END;
    DECLARE @Items TABLE (
        Description VARCHAR (200)   NOT NULL,
        Quantity    INT             NOT NULL,
        UnitPrice   DECIMAL (10, 2) NOT NULL);
    -- 1. Completed Appointments
    INSERT INTO @Items (
        Description,
        Quantity,
        UnitPrice
    )
    SELECT LEFT('Appointment #' + CAST (a.Appointment_ID AS VARCHAR (20)) + ' (' + CONVERT (VARCHAR (10), a.Appointment_date, 23) + '): ' + a.Reason, 200),
           1,
           CAST (d.Consultation_fee AS DECIMAL (10, 2))
    FROM   dbo.Appointment AS a
           INNER JOIN
           dbo.Doctor AS d
           ON d.National_ID = a.Doctor_National_ID
    WHERE  a.Patient_National_ID = @PatientNationalId
           AND a.Appt_status = 'Completed'
           AND (@FromDateOnly IS NULL
                OR a.Appointment_date >= @FromDateOnly)
           AND (@ToDateOnly IS NULL
                OR a.Appointment_date <= @ToDateOnly);
    -- 2. Completed Diagnostic Tests
    INSERT INTO @Items (
        Description,
        Quantity,
        UnitPrice
    )
    SELECT LEFT('Diagnostic Test: ' + dt.Test_name + ' (Order ' + t.Order_no + ')', 200),
           1,
           CAST (dt.Price AS DECIMAL (10, 2))
    FROM   dbo.Test_order AS t
           INNER JOIN
           dbo.Medical_record AS mr
           ON mr.Record_id = t.Record_id
           INNER JOIN
           dbo.Diagnostic_test AS dt
           ON dt.Test_id = t.Test_id
    WHERE  mr.Patient_National_ID = @PatientNationalId
           AND t.Order_status = 'Completed'
           AND (@FromDate IS NULL
                OR t.Order_date >= @FromDate)
           AND (@ToDate IS NULL
                OR t.Order_date <= @ToDate);
    -- 3. Hospital Admissions
    INSERT INTO @Items (
        Description,
        Quantity,
        UnitPrice
    )
    SELECT LEFT('Inpatient Admission ' + ad.Admission_id + ' (' + ad.Reason + ')', 200),
           CASE WHEN DATEDIFF(DAY, CAST (ad.Admission_date AS DATE), CAST (COALESCE (ad.Discharge_date, GETUTCDATE()) AS DATE)) < 1 THEN 1 ELSE DATEDIFF(DAY, CAST (ad.Admission_date AS DATE), CAST (COALESCE (ad.Discharge_date, GETUTCDATE()) AS DATE)) END,
           @AdmissionDailyRate
    FROM   dbo.Admission AS ad
    WHERE  ad.Patient_National_ID = @PatientNationalId
           AND ad.Admission_status IN ('Admitted', 'Discharged', 'Completed')
           AND (@FromDate IS NULL
                OR ad.Admission_date >= @FromDate)
           AND (@ToDate IS NULL
                OR ad.Admission_date <= @ToDate);
    -- 4. Completed Surgeries
    INSERT INTO @Items (
        Description,
        Quantity,
        UnitPrice
    )
    SELECT LEFT('Surgery #' + CAST (s.Surgery_ID AS VARCHAR (20)) + ': ' + s.Procedure_name + ' (' + CONVERT (VARCHAR (10), s.Start_datetime, 23) + ')', 200),
           1,
           @SurgeryBaseFee
    FROM   dbo.Surgery AS s
    WHERE  s.Patient_National_ID = @PatientNationalId
           AND s.Surgery_status = 'Completed'
           AND (@FromDate IS NULL
                OR s.Start_datetime >= @FromDate)
           AND (@ToDate IS NULL
                OR s.Start_datetime <= @ToDate);
    IF NOT EXISTS (SELECT 1
                   FROM   @Items)
        THROW 50022, 'No completed billable appointments, diagnostic tests, admissions, or surgeries found for this patient.', 1;
    -- Check active insurance policy
    DECLARE @CompanyId AS VARCHAR (50) = NULL;
    DECLARE @ExpiryDate AS DATE = NULL;
    DECLARE @DiscountPct AS DECIMAL (5, 2) = 0;
    DECLARE @CoverageLimit AS DECIMAL (12, 2) = 0;
    SELECT @CompanyId = p.Company_id,
           @ExpiryDate = p.Expiry_date,
           @DiscountPct = ISNULL(ic.Discount_percentage, 0),
           @CoverageLimit = ISNULL(ic.Coverage_limit, 0)
    FROM   dbo.Patient AS p
           LEFT OUTER JOIN
           dbo.Insurance_company AS ic
           ON ic.Company_id = p.Company_id
    WHERE  p.National_ID = @PatientNationalId;
    IF @CompanyId IS NOT NULL
       AND @ExpiryDate IS NOT NULL
       AND @ExpiryDate < CAST (GETUTCDATE() AS DATE)
        BEGIN
            SET @CompanyId = NULL;
            SET @DiscountPct = 0;
            SET @CoverageLimit = 0;
        END
    DECLARE @Subtotal AS DECIMAL (10, 2);
    SELECT @Subtotal = ISNULL(SUM(CAST (Quantity AS DECIMAL (10, 2)) * UnitPrice), 0.00)
    FROM   @Items;
    DECLARE @DiscountAmount AS DECIMAL (10, 2) = 0.00;
    IF @CompanyId IS NOT NULL
        BEGIN
            DECLARE @RawDiscount AS DECIMAL (10, 2) = ROUND(@Subtotal * (CAST (@DiscountPct AS DECIMAL (10, 4)) / 100.0), 2);
            DECLARE @Cap AS DECIMAL (10, 2) = CAST (@CoverageLimit AS DECIMAL (10, 2));
            SET @DiscountAmount = CASE WHEN @RawDiscount > @Cap THEN @Cap ELSE @RawDiscount END;
            IF @DiscountAmount > @Subtotal
                SET @DiscountAmount = @Subtotal;
            IF @DiscountAmount < 0
                SET @DiscountAmount = 0.00;
        END
    DECLARE @TotalAmount AS DECIMAL (10, 2) = @Subtotal - @DiscountAmount;
    DECLARE @InvoiceId AS VARCHAR (30) = 'INV-' + CONVERT (VARCHAR (8), GETUTCDATE(), 112) + '-' + LEFT(REPLACE(CONVERT (VARCHAR (36), NEWID()), '-', ''), 12);
    DECLARE @IssueDate AS DATETIME = GETUTCDATE();
    BEGIN TRANSACTION;
    INSERT  INTO dbo.Invoice (
        Invoice_id,
        Invoice_status,
        Payment_method,
        Payment_date,
        Issue_date,
        Patient_National_ID,
        Created_by,
        Company_id
    )
    VALUES                   (@InvoiceId, 'Unpaid', NULL, NULL, @IssueDate, @PatientNationalId, @CreatedBy, @CompanyId);
    INSERT INTO dbo.Invoice_Line_Item (
        Invoice_id,
        Line_no,
        Description,
        Quantity,
        Unit_price
    )
    SELECT @InvoiceId,
           ROW_NUMBER() OVER (ORDER BY (SELECT 1)),
           Description,
           Quantity,
           UnitPrice
    FROM   @Items;
    COMMIT TRANSACTION;
    DECLARE @LineItemCount AS INT;
    SELECT @LineItemCount = COUNT(*)
    FROM   @Items;
    SELECT @InvoiceId AS InvoiceId,
           @PatientNationalId AS PatientNationalId,
           @IssueDate AS IssueDate,
           'Unpaid' AS InvoiceStatus,
           @CompanyId AS CompanyId,
           @Subtotal AS Subtotal,
           @DiscountAmount AS DiscountAmount,
           @TotalAmount AS TotalAmount,
           @LineItemCount AS LineItemCount;
END


GO
/****** Object:  StoredProcedure [dbo].[sp_ProcessTelemetryAndEmergencyResponse]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
-- ----------------------------------------------------------------------------
-- 25. [Complex Procedure] sp_ProcessTelemetryAndEmergencyResponse
-- Logs wearable telemetry into vital signs, raises a clinical alert on anomalies,
-- and dispatches an ambulance unit when critical.
-- ----------------------------------------------------------------------------
CREATE PROCEDURE [dbo].[sp_ProcessTelemetryAndEmergencyResponse]
@DeviceId BIGINT, @ReadingTime DATETIME=NULL, @HeartRateBpm INT=NULL, @SpO2Percentage FLOAT=NULL, @EcgRhythm VARCHAR (50)=NULL, @BloodPressure VARCHAR (50)=NULL, @GpsLatitude FLOAT=NULL, @GpsLongitude FLOAT=NULL, @VehiclePlate VARCHAR (10)=NULL, @DispatchedBy VARCHAR (20)=NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    DECLARE @EffectiveReadingTime AS DATETIME = COALESCE (@ReadingTime, GETUTCDATE());
    DECLARE @TrimmedEcg AS VARCHAR (50) = NULLIF (LTRIM(RTRIM(@EcgRhythm)), '');
    IF @HeartRateBpm IS NULL
       AND @SpO2Percentage IS NULL
       AND @TrimmedEcg IS NULL
        THROW 50014, 'At least one telemetry metric (heart rate, SpO2, or ECG rhythm) is required.', 1;
    IF @HeartRateBpm IS NOT NULL
       AND (@HeartRateBpm < 20
            OR @HeartRateBpm > 300)
        THROW 50015, 'Heart rate must be between 20 and 300 bpm.', 1;
    IF @SpO2Percentage IS NOT NULL
       AND (@SpO2Percentage < 0
            OR @SpO2Percentage > 100)
        THROW 50016, 'SpO2 percentage must be between 0 and 100.', 1;
    DECLARE @FallbackStaffId AS VARCHAR (20);
    DECLARE @PatientNationalId AS VARCHAR (20);
    SELECT @FallbackStaffId = Configured_by
    FROM   dbo.Wearable_Device
    WHERE  Device_ID = @DeviceId;
    IF @FallbackStaffId IS NULL
        THROW 50010, 'Wearable device not found.', 1;
    IF @DispatchedBy IS NOT NULL
       AND NOT EXISTS (SELECT 1
                       FROM   dbo.Staff
                       WHERE  National_ID = @DispatchedBy)
        THROW 50011, 'Specified staff member was not found.', 1;
    SELECT   TOP (1) @PatientNationalId = National_ID
    FROM     dbo.Device_Assignment
    WHERE    Device_ID = @DeviceId
             AND Issued_date <= CAST (@EffectiveReadingTime AS DATE)
             AND (Returned_date IS NULL
                  OR Returned_date >= CAST (@EffectiveReadingTime AS DATE))
    ORDER BY Issued_date DESC;
    IF @PatientNationalId IS NULL
        THROW 50012, 'Wearable device is not actively assigned to any patient.', 1;
    DECLARE @EffectiveStaffId AS VARCHAR (20) = COALESCE (@DispatchedBy, @FallbackStaffId);
    -- Compute anomaly score (0 - 100) matching TelemetryAnomalyHelper
    DECLARE @AnomalyScore AS FLOAT = 0.0;
    DECLARE @NormalizedEcg AS VARCHAR (50) = LOWER(LTRIM(RTRIM(ISNULL(@EcgRhythm, ''))));
    IF @HeartRateBpm IS NOT NULL
        BEGIN
            IF @HeartRateBpm < 40
               OR @HeartRateBpm > 140
                SET @AnomalyScore += 45.0;
            ELSE
                IF @HeartRateBpm < 50
                   OR @HeartRateBpm > 120
                    SET @AnomalyScore += 30.0;
                ELSE
                    IF @HeartRateBpm < 60
                       OR @HeartRateBpm > 100
                        SET @AnomalyScore += 15.0;
        END
    IF @SpO2Percentage IS NOT NULL
        BEGIN
            IF @SpO2Percentage < 88.0
                SET @AnomalyScore += 45.0;
            ELSE
                IF @SpO2Percentage < 92.0
                    SET @AnomalyScore += 30.0;
                ELSE
                    IF @SpO2Percentage < 95.0
                        SET @AnomalyScore += 15.0;
        END
    IF @NormalizedEcg <> ''
       AND @NormalizedEcg NOT IN ('normal', 'normal sinus', 'sinus rhythm', 'nsr')
        BEGIN
            IF @NormalizedEcg IN ('vtach', 'ventricular tachycardia', 'vfib', 'ventricular fibrillation', 'asystole', 'st elevation', 'stemi')
                SET @AnomalyScore += 50.0;
            ELSE
                IF @NormalizedEcg IN ('afib', 'atrial fibrillation', 'svt', 'bradycardia', 'tachycardia', 'arrhythmia')
                    SET @AnomalyScore += 30.0;
                ELSE
                    SET @AnomalyScore += 20.0;
        END
    IF @AnomalyScore > 100.0
        SET @AnomalyScore = 100.0;
    DECLARE @SeverityLevel AS VARCHAR (50) = NULL;
    DECLARE @AlertType AS VARCHAR (100) = NULL;
    IF @AnomalyScore >= 70.0
       OR (@HeartRateBpm IS NOT NULL
           AND (@HeartRateBpm < 40
                OR @HeartRateBpm > 140))
       OR (@SpO2Percentage IS NOT NULL
           AND @SpO2Percentage < 88.0)
       OR @NormalizedEcg IN ('vtach', 'ventricular tachycardia', 'vfib', 'ventricular fibrillation', 'asystole', 'st elevation', 'stemi')
        BEGIN
            SET @SeverityLevel = 'Critical';
            SET @AlertType = 'Critical Telemetry Emergency';
        END
    ELSE
        IF @AnomalyScore >= 40.0
            BEGIN
                SET @SeverityLevel = 'High';
                SET @AlertType = 'High-Risk Telemetry Anomaly';
            END
        ELSE
            IF @AnomalyScore >= 20.0
                BEGIN
                    SET @SeverityLevel = 'Medium';
                    SET @AlertType = 'Telemetry Vital Anomaly';
                END
    DECLARE @AlertId AS VARCHAR (50) = NULL;
    DECLARE @AlertRaised AS BIT = 0;
    DECLARE @DispatchId AS BIGINT = NULL;
    DECLARE @AmbulanceDispatched AS BIT = 0;
    DECLARE @EffectivePlate AS VARCHAR (10) = NULL;
    BEGIN TRANSACTION;
    IF EXISTS (SELECT 1
               FROM   dbo.Telemetry_reading
               WHERE  Reading_time = @EffectiveReadingTime
                      AND Device_id = @DeviceId)
        BEGIN
            ROLLBACK;
            THROW 50013, 'A telemetry reading for this device and timestamp already exists.', 1;
        END
    INSERT  INTO dbo.Telemetry_reading (
        Reading_time,
        Device_id,
        Heart_rate_bpm,
        SpO2_percentage,
        ECG_rhythm
    )
    VALUES                             (@EffectiveReadingTime, @DeviceId, @HeartRateBpm, @SpO2Percentage, NULLIF (LTRIM(RTRIM(@EcgRhythm)), ''));
    -- Ensure unique Recorded_at in Vital_signs for the patient
    DECLARE @VitalRecordedAt AS DATETIME = @EffectiveReadingTime;
    WHILE EXISTS (SELECT 1
                  FROM   dbo.Vital_signs
                  WHERE  Recorded_at = @VitalRecordedAt
                         AND National_ID = @PatientNationalId)
        BEGIN
            SET @VitalRecordedAt = DATEADD(MILLISECOND, 10, @VitalRecordedAt);
        END
    INSERT  INTO dbo.Vital_signs (
        Recorded_at,
        National_ID,
        Heart_rate,
        Oxygen_saturation,
        Blood_pressure,
        Recorded_by,
        Tele_Reading_time,
        Tele_Device_id
    )
    VALUES                       (@VitalRecordedAt, @PatientNationalId, @HeartRateBpm, @SpO2Percentage, NULLIF (LTRIM(RTRIM(@BloodPressure)), ''), @EffectiveStaffId, @EffectiveReadingTime, @DeviceId);
    IF @SeverityLevel IS NOT NULL
        BEGIN
            SET @AlertRaised = 1;
            SET @AlertId = 'ALT-' + LEFT(REPLACE(CONVERT (VARCHAR (36), NEWID()), '-', ''), 20);
            DECLARE @TriggeredAt AS DATETIME = CASE WHEN @EffectiveReadingTime > GETUTCDATE() THEN @EffectiveReadingTime ELSE GETUTCDATE() END;
            INSERT  INTO dbo.Clinical_alert (
                Alert_id,
                Alert_status,
                Severity_level,
                Alert_type,
                Triggered_at,
                Patient_National_ID,
                Tele_Reading_time,
                Tele_Device_id,
                Reviewed_by,
                Ack_time
            )
            VALUES                          (@AlertId, 'Open', @SeverityLevel, @AlertType, @TriggeredAt, @PatientNationalId, @EffectiveReadingTime, @DeviceId, NULL, NULL);
        END
    IF @SeverityLevel = 'Critical'
        BEGIN
            SET @AmbulanceDispatched = 1;
            SELECT @DispatchId = ISNULL(MAX(Dispatch_ID), 0) + 1
            FROM   dbo.Ambulance_Dispatch WITH (UPDLOCK, HOLDLOCK);
            SET @EffectivePlate = COALESCE (NULLIF (LTRIM(RTRIM(@VehiclePlate)), ''), 'EMG-' + RIGHT('00000' + CAST (@DispatchId AS VARCHAR (10)), 5));
            INSERT  INTO dbo.Ambulance_Dispatch (
                Dispatch_ID,
                Vehicle_plate,
                Dispatch_time,
                Dispatch_status,
                GPS_longitude,
                GPS_latitude,
                Alert_id,
                Dispatched_by
            )
            VALUES                              (@DispatchId, @EffectivePlate, GETUTCDATE(), 'Dispatched', COALESCE (@GpsLongitude, 31.2357), COALESCE (@GpsLatitude, 30.0444), @AlertId, @EffectiveStaffId);
        END
    COMMIT TRANSACTION;
    SELECT @DeviceId AS DeviceId,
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
END


GO
/****** Object:  StoredProcedure [dbo].[sp_RecordInvoicePayment]    Script Date: 12/16/2026 7:43:13 AM ******/
SET ANSI_NULLS ON;


GO
SET QUOTED_IDENTIFIER ON;


GO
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
CREATE PROCEDURE [dbo].[sp_RecordInvoicePayment]
@InvoiceId VARCHAR (30), @PaymentMethod VARCHAR (50), @PaymentDate DATETIME=NULL, @ExpectedPatientNationalId VARCHAR (20)=NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF LTRIM(RTRIM(ISNULL(@InvoiceId, ''))) = ''
        THROW 50001, 'Invoice ID is required.', 1;
    IF LTRIM(RTRIM(ISNULL(@PaymentMethod, ''))) = ''
        THROW 50002, 'Payment method is required.', 1;
    DECLARE @EffectivePaymentDate AS DATETIME = COALESCE (@PaymentDate, GETUTCDATE());
    DECLARE @TrimmedMethod AS VARCHAR (50) = LTRIM(RTRIM(@PaymentMethod));
    BEGIN TRANSACTION;
    DECLARE @CurrentStatus AS VARCHAR (50);
    DECLARE @OwnerPatientId AS VARCHAR (20);
    DECLARE @IssueDate AS DATETIME;
    SELECT @CurrentStatus = Invoice_status,
           @OwnerPatientId = Patient_National_ID,
           @IssueDate = Issue_date
    FROM   dbo.Invoice WITH (UPDLOCK, HOLDLOCK)
    WHERE  Invoice_id = @InvoiceId;
    IF @CurrentStatus IS NULL
        BEGIN
            ROLLBACK;
            THROW 50003, 'Invoice not found.', 1;
        END
    IF @ExpectedPatientNationalId IS NOT NULL
       AND @OwnerPatientId <> @ExpectedPatientNationalId
        BEGIN
            ROLLBACK;
            THROW 50004, 'Invoice does not belong to this patient.', 1;
        END
    IF @CurrentStatus = 'Paid'
        BEGIN
            ROLLBACK;
            THROW 50005, 'Invoice is already paid.', 1;
        END
    IF @CurrentStatus = 'Cancelled'
        BEGIN
            ROLLBACK;
            THROW 50006, 'Cannot record payment for a cancelled invoice.', 1;
        END
    IF @EffectivePaymentDate < @IssueDate
        BEGIN
            ROLLBACK;
            THROW 50007, 'Payment date cannot be earlier than invoice issue date.', 1;
        END
    UPDATE dbo.Invoice
    SET    Invoice_status = 'Paid',
           Payment_method = @TrimmedMethod,
           Payment_date   = @EffectivePaymentDate
    WHERE  Invoice_id = @InvoiceId;
    COMMIT TRANSACTION;
    SELECT Invoice_id AS InvoiceId,
           Invoice_status AS InvoiceStatus,
           Payment_method AS PaymentMethod,
           Payment_date AS PaymentDate,
           Patient_National_ID AS PatientNationalId
    FROM   dbo.Invoice
    WHERE  Invoice_id = @InvoiceId;
END


GO
USE [master];


GO
ALTER DATABASE [db86605]
    SET READ_WRITE;
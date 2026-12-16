using MediTrack.Common.Constants;
using MediTrack.Common.Dtos;
using MediTrack.Common.Helpers;
using MediTrack.Common.Results;
using MediTrack.Data;
using MediTrack.Data.Entities;
using MediTrack.Features.Doctors;
using Microsoft.EntityFrameworkCore;

namespace MediTrack.Features.Staff;

/// <summary>
/// Staff clinical support operations: bed availability/assignment, vital signs, test order processing, and prescription dispensing.
/// </summary>
public class StaffService(AppDbContext db)
{
    public async Task<ServiceResult<BedAvailabilityResponse>> GetBedAvailabilityAsync(
        string? staffNationalId,
        int? roomBedNo,
        int fromBed,
        int toBed,
        CancellationToken ct)
    {
        var staffCheck = await EnsureStaffAsync(staffNationalId, ct);
        if (staffCheck is not null)
            return ServiceResult<BedAvailabilityResponse>.FromError(staffCheck);

        if (fromBed < 1 || toBed < fromBed || toBed - fromBed > 1000)
            return ServiceResult<BedAvailabilityResponse>.ValidationFailed("Invalid bed range (must be >= 1 and span at most 1000 beds).");

        var activeRaw = await db.Admissions
            .AsNoTracking()
            .Where(a => a.DischargeDate == null
                && a.AdmissionStatus != MediTrackConstants.AdmissionStatus.Discharged
                && a.AdmissionStatus != MediTrackConstants.AdmissionStatus.Cancelled)
            .OrderBy(a => a.RoomBedNo)
            .ThenBy(a => a.AdmissionDate)
            .Select(a => new
            {
                a.AdmissionId,
                a.PatientNationalId,
                PatFirst = a.PatientNational.National.FirstName,
                PatMiddle = a.PatientNational.National.MiddleName,
                PatLast = a.PatientNational.National.LastName,
                a.AdmissionStatus,
                a.AdmissionDate,
                a.RoomBedNo,
                a.Reason
            })
            .ToListAsync(ct);

        var occupied = activeRaw
            .Where(a => a.RoomBedNo.HasValue)
            .Select(a => new OccupiedBedDto(
                a.RoomBedNo!.Value,
                a.AdmissionId,
                a.PatientNationalId,
                DomainHelpers.BuildFullName(a.PatFirst, a.PatMiddle, a.PatLast),
                a.AdmissionStatus,
                a.AdmissionDate))
            .ToList();

        var occupiedSet = occupied.Select(o => o.RoomBedNo).ToHashSet();

        var unassigned = activeRaw
            .Where(a => !a.RoomBedNo.HasValue)
            .Select(a => new UnassignedAdmissionDto(
                a.AdmissionId,
                a.PatientNationalId,
                DomainHelpers.BuildFullName(a.PatFirst, a.PatMiddle, a.PatLast),
                a.AdmissionStatus,
                a.AdmissionDate,
                a.Reason))
            .ToList();

        bool? isSpecificAvailable = roomBedNo.HasValue ? !occupiedSet.Contains(roomBedNo.Value) : null;

        var availableInRange = Enumerable.Range(fromBed, toBed - fromBed + 1)
            .Where(b => !occupiedSet.Contains(b))
            .ToList();

        return ServiceResult<BedAvailabilityResponse>.Ok(new BedAvailabilityResponse(
            roomBedNo,
            isSpecificAvailable,
            occupied,
            availableInRange,
            unassigned));
    }

    public async Task<ServiceResult<IReadOnlyList<AdmissionDto>>> GetAdmissionsAsync(
        string? staffNationalId,
        bool activeOnly,
        CancellationToken ct)
    {
        var staffCheck = await EnsureStaffAsync(staffNationalId, ct);
        if (staffCheck is not null)
            return ServiceResult<IReadOnlyList<AdmissionDto>>.FromError(staffCheck);

        return ServiceResult<IReadOnlyList<AdmissionDto>>.Ok(
            await ClinicalQueryHelpers.GetAdmissionsAsync(db, activeOnly, ct));
    }

    public async Task<ServiceResult> AssignOrTransferBedAsync(
        string? staffNationalId,
        string admissionId,
        AssignOrTransferBedRequest req,
        CancellationToken ct)
    {
        var staffCheck = await EnsureStaffAsync(staffNationalId, ct);
        if (staffCheck is not null) return staffCheck;

        var admission = await db.Admissions.FirstOrDefaultAsync(a => a.AdmissionId == admissionId, ct);
        if (admission is null)
            return ServiceResult.NotFound("Admission not found.");

        if (!DomainHelpers.IsAdmissionActive(admission))
            return ServiceResult.ValidationFailed($"Cannot assign or transfer bed for an admission with status '{admission.AdmissionStatus}'.");

        var occupiedByOther = await db.Admissions.AnyAsync(a =>
            a.AdmissionId != admissionId
            && a.RoomBedNo == req.RoomBedNo
            && a.DischargeDate == null
            && a.AdmissionStatus != MediTrackConstants.AdmissionStatus.Discharged
            && a.AdmissionStatus != MediTrackConstants.AdmissionStatus.Cancelled, ct);

        if (occupiedByOther)
            return ServiceResult.Conflict($"Room/bed {req.RoomBedNo} is already occupied by another active patient.");

        var previousBed = admission.RoomBedNo;
        admission.RoomBedNo = req.RoomBedNo;
        await db.SaveChangesAsync(ct);

        var msg = previousBed.HasValue
            ? $"Patient transferred from bed {previousBed.Value} to bed {req.RoomBedNo}."
            : $"Patient assigned to bed {req.RoomBedNo}.";
        return ServiceResult.Ok(msg);
    }

    public async Task<ServiceResult<VitalSignDto>> RecordVitalSignsAsync(
        string? staffNationalId,
        RecordVitalSignsRequest req,
        CancellationToken ct)
    {
        var staffCheck = await EnsureStaffAsync(staffNationalId, ct);
        if (staffCheck is not null)
            return ServiceResult<VitalSignDto>.FromError(staffCheck);

        var patientId = req.PatientNationalId.Trim();
        if (!await db.Patients.AnyAsync(p => p.NationalId == patientId, ct))
            return ServiceResult<VitalSignDto>.NotFound("Patient not found.");

        var recordedAt = req.RecordedAt.HasValue
            ? DomainHelpers.TruncateToSeconds(req.RecordedAt.Value)
            : DomainHelpers.TruncateToSeconds(DateTime.UtcNow);

        var duplicate = await db.VitalSigns.AnyAsync(v =>
            v.NationalId == patientId && v.RecordedAt == recordedAt, ct);
        if (duplicate)
            return ServiceResult<VitalSignDto>.Conflict("Vital signs for this patient at the exact same timestamp already exist.");

        var vital = new VitalSign
        {
            NationalId = patientId,
            RecordedAt = recordedAt,
            BloodPressure = DomainHelpers.TrimOrNull(req.BloodPressure),
            OxygenSaturation = req.OxygenSaturation,
            Temperature = req.Temperature,
            Weight = req.Weight,
            HeartRate = req.HeartRate,
            RecordedBy = staffNationalId
        };

        db.VitalSigns.Add(vital);
        await db.SaveChangesAsync(ct);

        var staffPerson = await db.People.AsNoTracking().FirstOrDefaultAsync(p => p.NationalId == staffNationalId, ct);
        var staffName = staffPerson is not null ? DomainHelpers.BuildFullName(staffPerson) : null;

        return ServiceResult<VitalSignDto>.Ok(new VitalSignDto(
            vital.RecordedAt,
            "Staff",
            vital.BloodPressure,
            vital.OxygenSaturation,
            vital.Temperature,
            vital.Weight,
            vital.HeartRate,
            vital.RecordedBy,
            staffName,
            null,
            null,
            null,
            null,
            null,
            null));
    }

    public async Task<ServiceResult<IReadOnlyList<PatientSearchItemDto>>> SearchPatientsAsync(
        string? staffNationalId,
        string? search,
        CancellationToken ct)
    {
        var staffCheck = await EnsureStaffAsync(staffNationalId, ct);
        if (staffCheck is not null)
            return ServiceResult<IReadOnlyList<PatientSearchItemDto>>.FromError(staffCheck);

        return ServiceResult<IReadOnlyList<PatientSearchItemDto>>.Ok(
            await ClinicalQueryHelpers.SearchPatientsAsync(db, search, ct));
    }

    public async Task<ServiceResult<StaffClinicalSupportSummaryResponse>> GetClinicalSupportSummaryAsync(
        string? staffNationalId,
        string patientNationalId,
        CancellationToken ct)
    {
        var staffCheck = await EnsureStaffAsync(staffNationalId, ct);
        if (staffCheck is not null)
            return ServiceResult<StaffClinicalSupportSummaryResponse>.FromError(staffCheck);

        var patientId = patientNationalId.Trim();
        var patient = await db.Patients
            .AsNoTracking()
            .Where(p => p.NationalId == patientId)
            .Select(p => new
            {
                p.NationalId,
                p.National.FirstName,
                p.National.MiddleName,
                p.National.LastName,
                p.National.BirthDate,
                p.National.Gender,
                p.BloodType,
                Allergies = p.PatientAllergies.Select(a => a.Allergy).ToList()
            })
            .FirstOrDefaultAsync(ct);

        if (patient is null)
            return ServiceResult<StaffClinicalSupportSummaryResponse>.NotFound("Patient not found.");

        var vitals = await ClinicalQueryHelpers.GetPatientVitalSignsHistoryAsync(db, patientId, ct);

        var rawRecords = await db.MedicalRecords
            .AsNoTracking()
            .Where(r => r.PatientNationalId == patientId)
            .OrderByDescending(r => r.RecordDate)
            .Select(r => new
            {
                r.RecordId,
                r.RecordDate,
                r.LastUpdated,
                r.Diagnosis,
                r.Notes,
                Symptoms = r.MedicalRecordSymptoms.Select(s => s.Symptom).ToList(),
                r.DoctorNationalId,
                DocFirst = r.DoctorNational.National.National.FirstName,
                DocMiddle = r.DoctorNational.National.National.MiddleName,
                DocLast = r.DoctorNational.National.National.LastName
            })
            .ToListAsync(ct);

        var recordSummaries = rawRecords.Select(r => new StaffMedicalRecordSummaryDto(
            r.RecordId,
            r.RecordDate,
            r.LastUpdated,
            r.Diagnosis,
            r.Notes,
            r.Symptoms,
            r.DoctorNationalId,
            DomainHelpers.BuildFullName(r.DocFirst, r.DocMiddle, r.DocLast))).ToList();

        var orders = await ClinicalQueryHelpers.QueryTestOrdersAsync(db, t => t.Record.PatientNationalId == patientId, ct);

        var rawRx = await db.Prescriptions
            .AsNoTracking()
            .Where(rx => rx.Record.PatientNationalId == patientId)
            .OrderByDescending(rx => rx.Record.RecordDate)
            .Select(rx => new
            {
                rx.PrescriptionNo,
                rx.RecordId,
                rx.Record.RecordDate,
                rx.MedicationName,
                rx.Dosage,
                rx.Frequency,
                rx.Duration,
                rx.Quantity,
                rx.RxStatus,
                rx.DispensedBy,
                rx.DispensedDate,
                DocFirst = rx.Record.DoctorNational.National.National.FirstName,
                DocMiddle = rx.Record.DoctorNational.National.National.MiddleName,
                DocLast = rx.Record.DoctorNational.National.National.LastName
            })
            .ToListAsync(ct);

        var prescriptions = rawRx.Select(rx => new StaffPrescriptionSummaryDto(
            rx.PrescriptionNo,
            rx.RecordId,
            rx.RecordDate,
            rx.MedicationName,
            (double)rx.Dosage,
            rx.Frequency,
            rx.Duration,
            rx.Quantity,
            rx.RxStatus,
            rx.DispensedBy,
            rx.DispensedDate,
            DomainHelpers.BuildFullName(rx.DocFirst, rx.DocMiddle, rx.DocLast))).ToList();

        return ServiceResult<StaffClinicalSupportSummaryResponse>.Ok(new StaffClinicalSupportSummaryResponse(
            patient.NationalId,
            DomainHelpers.BuildFullName(patient.FirstName, patient.MiddleName, patient.LastName),
            DomainHelpers.CalculateAge(patient.BirthDate),
            patient.Gender,
            patient.BloodType,
            patient.Allergies,
            vitals,
            recordSummaries,
            orders,
            prescriptions));
    }

    public async Task<ServiceResult<IReadOnlyList<StaffTestOrderDto>>> GetTestOrdersAsync(
        string? staffNationalId,
        string? status,
        string? patientNationalId,
        bool pendingPipelineOnly,
        CancellationToken ct)
    {
        var staffCheck = await EnsureStaffAsync(staffNationalId, ct);
        if (staffCheck is not null)
            return ServiceResult<IReadOnlyList<StaffTestOrderDto>>.FromError(staffCheck);

        var query = db.TestOrders.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(patientNationalId))
        {
            var pid = patientNationalId.Trim();
            query = query.Where(t => t.Record.PatientNationalId == pid);
        }

        if (!string.IsNullOrWhiteSpace(status))
        {
            var sTrim = status.Trim();
            if (!string.Equals(sTrim, "all", StringComparison.OrdinalIgnoreCase))
                query = query.Where(t => t.OrderStatus == sTrim);
        }
        else if (pendingPipelineOnly)
        {
            query = query.Where(t => t.OrderStatus != MediTrackConstants.TestOrderStatus.Completed && t.OrderStatus != "Cancelled");
        }

        var raw = await query
            .OrderBy(t => t.OrderDate)
            .Select(t => new
            {
                t.OrderNo,
                t.RecordId,
                t.Record.PatientNationalId,
                PatFirst = t.Record.PatientNational.National.FirstName,
                PatMiddle = t.Record.PatientNational.National.MiddleName,
                PatLast = t.Record.PatientNational.National.LastName,
                t.TestId,
                t.Test.TestName,
                t.Test.Category,
                t.Test.SampleType,
                t.Test.NormalRange,
                t.OrderStatus,
                t.OrderDate,
                DocFirst = t.Record.DoctorNational.National.National.FirstName,
                DocMiddle = t.Record.DoctorNational.National.National.MiddleName,
                DocLast = t.Record.DoctorNational.National.National.LastName,
                t.ResultValue,
                t.ResultNotes,
                t.ResultUploadDate,
                t.PerformedBy
            })
            .ToListAsync(ct);

        var list = raw.Select(t => new StaffTestOrderDto(
            t.OrderNo,
            t.RecordId,
            t.PatientNationalId,
            DomainHelpers.BuildFullName(t.PatFirst, t.PatMiddle, t.PatLast),
            t.TestId,
            t.TestName,
            t.Category,
            t.SampleType,
            t.NormalRange,
            t.OrderStatus,
            t.OrderDate,
            DomainHelpers.BuildFullName(t.DocFirst, t.DocMiddle, t.DocLast),
            t.ResultValue,
            t.ResultNotes,
            t.ResultUploadDate,
            t.PerformedBy)).ToList();

        return ServiceResult<IReadOnlyList<StaffTestOrderDto>>.Ok(list);
    }

    public async Task<ServiceResult> UpdateTestOrderStatusAsync(
        string? staffNationalId,
        string recordId,
        string orderNo,
        UpdateTestOrderStatusRequest req,
        CancellationToken ct)
    {
        var staffCheck = await EnsureStaffAsync(staffNationalId, ct);
        if (staffCheck is not null) return staffCheck;

        if (!DomainHelpers.TryNormalizeStatus(req.OrderStatus, MediTrackConstants.TestOrderStatus.StaffAllowed, out var normalizedStatus))
        {
            return ServiceResult.ValidationFailed(
                "OrderStatus must be one of: Pending, Sample Collected, In Progress, Completed.");
        }

        var order = await db.TestOrders.FirstOrDefaultAsync(t => t.RecordId == recordId && t.OrderNo == orderNo, ct);
        if (order is null)
            return ServiceResult.NotFound("Test order not found.");

        if (string.Equals(order.OrderStatus, "Cancelled", StringComparison.OrdinalIgnoreCase))
            return ServiceResult.ValidationFailed("Cannot update a cancelled test order.");

        order.OrderStatus = normalizedStatus;
        order.PerformedBy = staffNationalId;
        await db.SaveChangesAsync(ct);
        return ServiceResult.Ok($"Test order status updated to {normalizedStatus}.");
    }

    public async Task<ServiceResult<TestOrderResultDto>> UploadTestResultAsync(
        string? staffNationalId,
        string recordId,
        string orderNo,
        UploadTestResultRequest req,
        CancellationToken ct)
    {
        var staffCheck = await EnsureStaffAsync(staffNationalId, ct);
        if (staffCheck is not null)
            return ServiceResult<TestOrderResultDto>.FromError(staffCheck);

        var order = await db.TestOrders
            .Include(t => t.Test)
            .FirstOrDefaultAsync(t => t.RecordId == recordId && t.OrderNo == orderNo, ct);

        if (order is null)
            return ServiceResult<TestOrderResultDto>.NotFound("Test order not found.");

        if (string.Equals(order.OrderStatus, "Cancelled", StringComparison.OrdinalIgnoreCase))
            return ServiceResult<TestOrderResultDto>.ValidationFailed("Cannot upload results for a cancelled test order.");

        var nextStatus = MediTrackConstants.TestOrderStatus.Completed;
        if (!string.IsNullOrWhiteSpace(req.OrderStatus))
        {
            if (!DomainHelpers.TryNormalizeStatus(req.OrderStatus, MediTrackConstants.TestOrderStatus.StaffAllowed, out nextStatus))
                return ServiceResult<TestOrderResultDto>.ValidationFailed("OrderStatus must be one of: Pending, Sample Collected, In Progress, Completed.");
        }

        order.ResultValue = req.ResultValue.Trim();
        order.ResultNotes = DomainHelpers.TrimOrNull(req.ResultNotes);
        order.ResultUploadDate = DateTime.UtcNow;
        order.PerformedBy = staffNationalId;
        order.OrderStatus = nextStatus;

        await db.SaveChangesAsync(ct);

        var staffPerson = await db.People.AsNoTracking().FirstOrDefaultAsync(p => p.NationalId == staffNationalId, ct);
        var staffName = staffPerson is not null ? DomainHelpers.BuildFullName(staffPerson) : null;

        return ServiceResult<TestOrderResultDto>.Ok(new TestOrderResultDto(
            order.OrderNo,
            order.RecordId,
            order.TestId,
            order.Test.TestName,
            order.Test.Category,
            order.Test.SampleType,
            order.Test.NormalRange,
            order.OrderStatus,
            order.OrderDate,
            order.ResultValue,
            order.ResultNotes,
            order.ResultUploadDate,
            order.PerformedBy,
            staffName));
    }

    public async Task<ServiceResult<IReadOnlyList<StaffActivePrescriptionDto>>> GetActivePrescriptionsAsync(
        string? staffNationalId,
        string? patientNationalId,
        CancellationToken ct)
    {
        var staffCheck = await EnsureStaffAsync(staffNationalId, ct);
        if (staffCheck is not null)
            return ServiceResult<IReadOnlyList<StaffActivePrescriptionDto>>.FromError(staffCheck);

        var query = db.Prescriptions
            .AsNoTracking()
            .Where(rx => rx.RxStatus != MediTrackConstants.PrescriptionStatus.Dispensed && rx.RxStatus != MediTrackConstants.PrescriptionStatus.Cancelled);

        if (!string.IsNullOrWhiteSpace(patientNationalId))
        {
            var pid = patientNationalId.Trim();
            query = query.Where(rx => rx.Record.PatientNationalId == pid);
        }

        var raw = await query
            .OrderByDescending(rx => rx.Record.RecordDate)
            .Select(rx => new
            {
                rx.PrescriptionNo,
                rx.RecordId,
                rx.Record.RecordDate,
                rx.Record.PatientNationalId,
                PatFirst = rx.Record.PatientNational.National.FirstName,
                PatMiddle = rx.Record.PatientNational.National.MiddleName,
                PatLast = rx.Record.PatientNational.National.LastName,
                Allergies = rx.Record.PatientNational.PatientAllergies.Select(a => a.Allergy).ToList(),
                DocFirst = rx.Record.DoctorNational.National.National.FirstName,
                DocMiddle = rx.Record.DoctorNational.National.National.MiddleName,
                DocLast = rx.Record.DoctorNational.National.National.LastName,
                rx.MedicationName,
                rx.Dosage,
                rx.Frequency,
                rx.Duration,
                rx.Quantity,
                rx.RxStatus,
                rx.DispensedBy,
                rx.DispensedDate
            })
            .ToListAsync(ct);

        var list = raw.Select(rx => new StaffActivePrescriptionDto(
            rx.PrescriptionNo,
            rx.RecordId,
            rx.RecordDate,
            rx.PatientNationalId,
            DomainHelpers.BuildFullName(rx.PatFirst, rx.PatMiddle, rx.PatLast),
            rx.Allergies,
            DomainHelpers.BuildFullName(rx.DocFirst, rx.DocMiddle, rx.DocLast),
            rx.MedicationName,
            (double)rx.Dosage,
            rx.Frequency,
            rx.Duration,
            rx.Quantity,
            rx.RxStatus,
            rx.DispensedBy,
            rx.DispensedDate)).ToList();

        return ServiceResult<IReadOnlyList<StaffActivePrescriptionDto>>.Ok(list);
    }

    public async Task<ServiceResult<PatientAllergiesResponse>> GetPatientAllergiesAsync(
        string? staffNationalId,
        string patientNationalId,
        CancellationToken ct)
    {
        var staffCheck = await EnsureStaffAsync(staffNationalId, ct);
        if (staffCheck is not null)
            return ServiceResult<PatientAllergiesResponse>.FromError(staffCheck);

        var patientId = patientNationalId.Trim();
        var raw = await db.Patients
            .AsNoTracking()
            .Where(p => p.NationalId == patientId)
            .Select(p => new
            {
                p.NationalId,
                p.National.FirstName,
                p.National.MiddleName,
                p.National.LastName,
                Allergies = p.PatientAllergies.Select(a => a.Allergy).ToList()
            })
            .FirstOrDefaultAsync(ct);

        if (raw is null)
            return ServiceResult<PatientAllergiesResponse>.NotFound("Patient not found.");

        return ServiceResult<PatientAllergiesResponse>.Ok(new PatientAllergiesResponse(
            raw.NationalId,
            DomainHelpers.BuildFullName(raw.FirstName, raw.MiddleName, raw.LastName),
            raw.Allergies));
    }

    public async Task<ServiceResult<DoctorPrescriptionDto>> DispensePrescriptionAsync(
        string? staffNationalId,
        string recordId,
        string prescriptionNo,
        DispensePrescriptionRequest req,
        CancellationToken ct)
    {
        var staffCheck = await EnsureStaffAsync(staffNationalId, ct);
        if (staffCheck is not null)
            return ServiceResult<DoctorPrescriptionDto>.FromError(staffCheck);

        if (!req.AllergiesVerified)
            return ServiceResult<DoctorPrescriptionDto>.ValidationFailed("Patient allergies must be verified before dispensing medication.");

        var rx = await db.Prescriptions
            .FirstOrDefaultAsync(p => p.RecordId == recordId && p.PrescriptionNo == prescriptionNo, ct);

        if (rx is null)
            return ServiceResult<DoctorPrescriptionDto>.NotFound("Prescription not found.");

        if (string.Equals(rx.RxStatus, MediTrackConstants.PrescriptionStatus.Cancelled, StringComparison.OrdinalIgnoreCase))
            return ServiceResult<DoctorPrescriptionDto>.ValidationFailed("Cannot dispense a cancelled prescription.");

        if (string.Equals(rx.RxStatus, MediTrackConstants.PrescriptionStatus.Dispensed, StringComparison.OrdinalIgnoreCase) || rx.DispensedDate.HasValue)
            return ServiceResult<DoctorPrescriptionDto>.Conflict("Prescription has already been dispensed.");

        var nextStatus = string.IsNullOrWhiteSpace(req.RxStatus) ? MediTrackConstants.PrescriptionStatus.Dispensed : req.RxStatus.Trim();
        if (string.Equals(nextStatus, MediTrackConstants.PrescriptionStatus.Cancelled, StringComparison.OrdinalIgnoreCase))
            return ServiceResult<DoctorPrescriptionDto>.ValidationFailed("Dispensing cannot set status to Cancelled.");

        rx.DispensedBy = staffNationalId;
        rx.DispensedDate = req.DispensedDate ?? DateOnly.FromDateTime(DateTime.UtcNow);
        rx.RxStatus = nextStatus;

        await db.SaveChangesAsync(ct);

        return ServiceResult<DoctorPrescriptionDto>.Ok(new DoctorPrescriptionDto(
            rx.PrescriptionNo,
            rx.RecordId,
            rx.MedicationName,
            (double)rx.Dosage,
            rx.Frequency,
            rx.Duration,
            rx.Quantity,
            rx.RxStatus,
            rx.DispensedBy,
            rx.DispensedDate));
    }

    public async Task<ServiceResult> UpdatePrescriptionStatusAsync(
        string? staffNationalId,
        string recordId,
        string prescriptionNo,
        UpdatePrescriptionStatusRequest req,
        CancellationToken ct)
    {
        var staffCheck = await EnsureStaffAsync(staffNationalId, ct);
        if (staffCheck is not null) return staffCheck;

        if (!DomainHelpers.TryNormalizeStatus(req.RxStatus, MediTrackConstants.PrescriptionStatus.Allowed, out var normalizedStatus))
        {
            return ServiceResult.ValidationFailed(
                "RxStatus must be one of: Active, Ready, On Hold, Dispensed, Cancelled.");
        }

        var rx = await db.Prescriptions
            .FirstOrDefaultAsync(p => p.RecordId == recordId && p.PrescriptionNo == prescriptionNo, ct);
        if (rx is null)
            return ServiceResult.NotFound("Prescription not found.");

        if (string.Equals(rx.RxStatus, MediTrackConstants.PrescriptionStatus.Cancelled, StringComparison.OrdinalIgnoreCase))
            return ServiceResult.ValidationFailed("Cannot update a cancelled prescription.");

        if (string.Equals(normalizedStatus, MediTrackConstants.PrescriptionStatus.Dispensed, StringComparison.OrdinalIgnoreCase))
        {
            if (!req.AllergiesVerified)
                return ServiceResult.ValidationFailed("Patient allergies must be verified before marking a prescription as Dispensed.");

            rx.DispensedBy ??= staffNationalId;
            rx.DispensedDate ??= DateOnly.FromDateTime(DateTime.UtcNow);
        }

        rx.RxStatus = normalizedStatus;
        await db.SaveChangesAsync(ct);
        return ServiceResult.Ok($"Prescription status updated to {normalizedStatus}.");
    }

    private async Task<ServiceResult?> EnsureStaffAsync(string? staffNationalId, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(staffNationalId))
            return ServiceResult.Unauthorized();

        var exists = await db.Staff.AnyAsync(s => s.NationalId == staffNationalId, ct);
        return exists
            ? null
            : ServiceResult.Forbidden("Staff profile not found.");
    }
}

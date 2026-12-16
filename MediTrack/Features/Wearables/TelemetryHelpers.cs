using MediTrack.Common.Constants;
using MediTrack.Common.Dtos;
using MediTrack.Common.Helpers;
using MediTrack.Data.Entities;

namespace MediTrack.Features.Wearables;

/// <summary>
/// Computes wearable telemetry anomaly scores and alert severities matching <c>sp_ProcessTelemetryAndEmergencyResponse</c>.
/// </summary>
public static class TelemetryAnomalyHelper
{
    private static readonly HashSet<string> NormalRhythms = new(StringComparer.OrdinalIgnoreCase)
    {
        "normal", "normal sinus", "sinus rhythm", "nsr"
    };

    private static readonly HashSet<string> CriticalRhythms = new(StringComparer.OrdinalIgnoreCase)
    {
        "vtach", "ventricular tachycardia", "vfib", "ventricular fibrillation",
        "asystole", "st elevation", "stemi"
    };

    private static readonly HashSet<string> HighRiskRhythms = new(StringComparer.OrdinalIgnoreCase)
    {
        "afib", "atrial fibrillation", "svt", "bradycardia", "tachycardia", "arrhythmia"
    };

    public static double ComputeAnomalyScore(int? heartRateBpm, double? spO2Percentage, string? ecgRhythm)
    {
        double score = 0.0;

        if (heartRateBpm is int hr)
        {
            if (hr is < 40 or > 140) score += 45.0;
            else if (hr is < 50 or > 120) score += 30.0;
            else if (hr is < 60 or > 100) score += 15.0;
        }

        if (spO2Percentage is double spo2)
        {
            if (spo2 < 88.0) score += 45.0;
            else if (spo2 < 92.0) score += 30.0;
            else if (spo2 < 95.0) score += 15.0;
        }

        var normalizedEcg = ecgRhythm?.Trim() ?? string.Empty;
        if (normalizedEcg.Length > 0 && !NormalRhythms.Contains(normalizedEcg))
        {
            if (CriticalRhythms.Contains(normalizedEcg)) score += 50.0;
            else if (HighRiskRhythms.Contains(normalizedEcg)) score += 30.0;
            else score += 20.0;
        }

        return Math.Min(100.0, score);
    }

    public static (double Score, string? SeverityLevel, string? AlertType) Evaluate(
        int? heartRateBpm,
        double? spO2Percentage,
        string? ecgRhythm)
    {
        var score = ComputeAnomalyScore(heartRateBpm, spO2Percentage, ecgRhythm);
        var normalizedEcg = ecgRhythm?.Trim() ?? string.Empty;

        if (score >= 70.0
            || heartRateBpm is < 40 or > 140
            || spO2Percentage is < 88.0
            || (normalizedEcg.Length > 0 && CriticalRhythms.Contains(normalizedEcg)))
        {
            return (score, MediTrackConstants.AlertSeverity.Critical, "Critical Telemetry Emergency");
        }

        if (score >= 40.0)
            return (score, MediTrackConstants.AlertSeverity.High, "High-Risk Telemetry Anomaly");

        if (score >= 20.0)
            return (score, MediTrackConstants.AlertSeverity.Medium, "Telemetry Vital Anomaly");

        return (score, null, null);
    }
}

/// <summary>
/// Maps <see cref="ClinicalAlert"/> entities to staff/doctor and patient alert DTOs.
/// </summary>
public static class ClinicalAlertMapper
{
    public static ClinicalAlertDto ToClinicalAlertDto(ClinicalAlert a)
    {
        var patientName = DomainHelpers.BuildFullName(a.PatientNational.National);
        var doctorName = a.ReviewedByNavigation?.National?.National is Person docPerson
            ? DomainHelpers.BuildFullName(docPerson)
            : null;

        var tr = a.TelemetryReading;
        var score = TelemetryAnomalyHelper.ComputeAnomalyScore(tr.HeartRateBpm, tr.SpO2Percentage, tr.EcgRhythm);

        return new ClinicalAlertDto(
            a.AlertId,
            a.AlertStatus,
            a.SeverityLevel,
            a.AlertType,
            a.TriggeredAt,
            a.AckTime,
            a.ReviewedBy,
            doctorName,
            a.PatientNationalId,
            patientName,
            a.TeleDeviceId,
            a.TeleReadingTime,
            tr.HeartRateBpm,
            tr.SpO2Percentage,
            tr.EcgRhythm,
            score,
            MapDispatch(a.AmbulanceDispatch));
    }

    public static PatientAlertDto ToPatientAlertDto(ClinicalAlert a)
    {
        var doctorName = a.ReviewedByNavigation?.National?.National is Person docPerson
            ? DomainHelpers.BuildFullName(docPerson)
            : null;

        var tr = a.TelemetryReading;
        var score = TelemetryAnomalyHelper.ComputeAnomalyScore(tr.HeartRateBpm, tr.SpO2Percentage, tr.EcgRhythm);

        return new PatientAlertDto(
            a.AlertId,
            a.AlertType,
            a.SeverityLevel,
            a.AlertStatus,
            a.TriggeredAt,
            a.AckTime,
            doctorName,
            a.TeleDeviceId,
            a.TeleReadingTime,
            tr.HeartRateBpm,
            tr.SpO2Percentage,
            tr.EcgRhythm,
            score,
            MapDispatch(a.AmbulanceDispatch));
    }

    private static AlertDispatchSummaryDto? MapDispatch(AmbulanceDispatch? dispatch) =>
        dispatch is null
            ? null
            : new AlertDispatchSummaryDto(
                dispatch.DispatchId,
                dispatch.VehiclePlate,
                dispatch.DispatchTime,
                dispatch.DispatchStatus,
                dispatch.GpsLatitude,
                dispatch.GpsLongitude);
}

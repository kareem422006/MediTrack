using MediTrack.Data.Entities;
using MediTrack.Dtos;

namespace MediTrack.Services;

public static class ClinicalAlertMapper
{
    public static ClinicalAlertDto ToClinicalAlertDto(ClinicalAlert a)
    {
        var p = a.PatientNational.National;
        var patientName = $"{p.FirstName} {p.MiddleName} {p.LastName}".Trim();

        string? doctorName = null;
        if (a.ReviewedByNavigation?.National?.National is Person docPerson)
            doctorName = $"{docPerson.FirstName} {docPerson.MiddleName} {docPerson.LastName}".Trim();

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
        string? docName = null;
        if (a.ReviewedByNavigation?.National?.National is Person docPerson)
            docName = $"{docPerson.FirstName} {docPerson.MiddleName} {docPerson.LastName}".Trim();

        var tr = a.TelemetryReading;
        var score = TelemetryAnomalyHelper.ComputeAnomalyScore(tr.HeartRateBpm, tr.SpO2Percentage, tr.EcgRhythm);

        return new PatientAlertDto(
            a.AlertId,
            a.AlertType,
            a.SeverityLevel,
            a.AlertStatus,
            a.TriggeredAt,
            a.AckTime,
            docName,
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

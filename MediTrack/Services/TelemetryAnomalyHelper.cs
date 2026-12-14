namespace MediTrack.Services;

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
            return (score, "Critical", "Critical Telemetry Emergency");
        }

        if (score >= 40.0)
            return (score, "High", "High-Risk Telemetry Anomaly");

        if (score >= 20.0)
            return (score, "Medium", "Telemetry Vital Anomaly");

        return (score, null, null);
    }
}

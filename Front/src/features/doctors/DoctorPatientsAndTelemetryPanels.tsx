import { useEffect, useState, type FormEvent } from 'react';
import { extractApiError, fetchWithAuth, unwrapApiData } from '../auth/authSession';
import type {
  DiagnosticTestCatalogItem,
  DoctorPrescriptionDto,
  MonitoredPatientTelemetryDto,
  PatientClinicalDetail,
  PatientSearchItem,
  TestOrderResultDto,
  VitalSignsHistoryResponse,
} from './doctorWorkspaceTypes';

const EDITABLE_RX_STATUSES = ['Active', 'Ready', 'On Hold'] as const;

export function DoctorPatientsPanel({
  accessToken,
  patients,
  loadingPatients,
  patientSearch,
  onSearchChange,
  selectedPatient,
  loadingPatientDetail,
  vitalSignsData,
  patientTestResults,
  testCatalog,
  onSelectPatient,
  onReloadPatient,
  onOpenFollowUp,
  onViewTelemetryForPatient,
  onStatus,
  onError,
}: {
  accessToken: string;
  patients: PatientSearchItem[];
  loadingPatients: boolean;
  patientSearch: string;
  onSearchChange: (val: string) => void;
  selectedPatient: PatientClinicalDetail | null;
  loadingPatientDetail: boolean;
  vitalSignsData: VitalSignsHistoryResponse | null;
  patientTestResults: TestOrderResultDto[];
  testCatalog: DiagnosticTestCatalogItem[];
  onSelectPatient: (nationalId: string) => Promise<void>;
  onReloadPatient: () => Promise<void>;
  onOpenFollowUp: (patientNationalId: string) => void;
  onViewTelemetryForPatient: (patientNationalId: string) => void;
  onStatus: (msg: string | null) => void;
  onError: (msg: string | null) => void;
}) {
  const [chartSection, setChartSection] = useState<
    'records' | 'vitals' | 'labs' | 'history'
  >('records');

  // Create medical record
  const [recDiagnosis, setRecDiagnosis] = useState('');
  const [recNotes, setRecNotes] = useState('');
  const [recSymptoms, setRecSymptoms] = useState('');
  const [recSaving, setRecSaving] = useState(false);

  // Edit medical record modal
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [editRecDiagnosis, setEditRecDiagnosis] = useState('');
  const [editRecNotes, setEditRecNotes] = useState('');
  const [editRecSymptoms, setEditRecSymptoms] = useState('');
  const [editRecSaving, setEditRecSaving] = useState(false);

  // Order diagnostic test modal
  const [testOrderRecordId, setTestOrderRecordId] = useState<string | null>(null);
  const [selectedTestId, setSelectedTestId] = useState('');
  const [orderingTest, setOrderingTest] = useState(false);

  // Write / Edit prescription modal
  const [rxRecordId, setRxRecordId] = useState<string | null>(null);
  const [editingRx, setEditingRx] = useState<DoctorPrescriptionDto | null>(null);
  const [rxMedName, setRxMedName] = useState('');
  const [rxDosage, setRxDosage] = useState('500');
  const [rxFrequency, setRxFrequency] = useState('Twice daily');
  const [rxDuration, setRxDuration] = useState('7 days');
  const [rxQuantity, setRxQuantity] = useState('14');
  const [rxStatus, setRxStatus] = useState<string>('Active');
  const [rxSaving, setRxSaving] = useState(false);
  const [modalErr, setModalErr] = useState<string | null>(null);

  const handleCreateMedicalRecord = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedPatient || recSaving) return;
    onStatus(null);
    onError(null);

    if (!recDiagnosis.trim()) {
      onError('Diagnosis is required.');
      return;
    }

    const symptoms = recSymptoms
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setRecSaving(true);
    try {
      const res = await fetchWithAuth(
        '/api/v1/doctor/medical-records',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            patientNationalId: selectedPatient.nationalId,
            diagnosis: recDiagnosis.trim(),
            notes: recNotes.trim() || null,
            symptoms,
          }),
        },
        accessToken,
      );
      if (res.ok) {
        setRecDiagnosis('');
        setRecNotes('');
        setRecSymptoms('');
        onStatus('Medical record created.');
        await onReloadPatient();
      } else {
        onError(await extractApiError(res, 'Unable to save medical record.'));
      }
    } catch {
      onError('Connection interrupted while saving medical record.');
    } finally {
      setRecSaving(false);
    }
  };

  const handleUpdateMedicalRecord = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingRecordId || editRecSaving) return;
    onStatus(null);
    onError(null);
    setModalErr(null);

    if (!editRecDiagnosis.trim()) {
      setModalErr('Diagnosis is required.');
      return;
    }

    const symptoms = editRecSymptoms
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setEditRecSaving(true);
    try {
      const res = await fetchWithAuth(
        `/api/v1/doctor/medical-records/${encodeURIComponent(editingRecordId)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            diagnosis: editRecDiagnosis.trim(),
            notes: editRecNotes.trim() || null,
            symptoms,
          }),
        },
        accessToken,
      );
      if (res.ok) {
        setEditingRecordId(null);
        onStatus(`Medical record ${editingRecordId} updated.`);
        await onReloadPatient();
      } else {
        setModalErr(await extractApiError(res, 'Unable to update medical record.'));
      }
    } catch {
      setModalErr('Connection interrupted while updating medical record.');
    } finally {
      setEditRecSaving(false);
    }
  };

  const handleOrderTest = async (e: FormEvent) => {
    e.preventDefault();
    if (!testOrderRecordId || !selectedTestId || orderingTest) return;
    onStatus(null);
    onError(null);
    setModalErr(null);
    setOrderingTest(true);
    try {
      const res = await fetchWithAuth(
        `/api/v1/doctor/medical-records/${encodeURIComponent(testOrderRecordId)}/test-orders`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ testId: selectedTestId }),
        },
        accessToken,
      );
      if (res.ok) {
        setTestOrderRecordId(null);
        setSelectedTestId('');
        onStatus('Diagnostic test ordered.');
        await onReloadPatient();
      } else {
        setModalErr(await extractApiError(res, 'Unable to order diagnostic test.'));
      }
    } catch {
      setModalErr('Connection interrupted.');
    } finally {
      setOrderingTest(false);
    }
  };

  const handleCancelTestOrder = async (recordId: string, orderNo: string) => {
    onStatus(null);
    onError(null);
    try {
      const res = await fetchWithAuth(
        `/api/v1/doctor/medical-records/${encodeURIComponent(recordId)}/test-orders/${encodeURIComponent(orderNo)}/cancel`,
        { method: 'PATCH' },
        accessToken,
      );
      if (res.ok) {
        onStatus(`Test order ${orderNo} cancelled.`);
        await onReloadPatient();
      } else {
        onError(await extractApiError(res, 'Unable to cancel test order.'));
      }
    } catch {
      onError('Connection interrupted.');
    }
  };

  const openNewRxModal = (recordId: string) => {
    setEditingRx(null);
    setRxRecordId(recordId);
    setRxMedName('');
    setRxDosage('500');
    setRxFrequency('Twice daily');
    setRxDuration('7 days');
    setRxQuantity('14');
    setRxStatus('Active');
  };

  const openEditRxModal = (rx: DoctorPrescriptionDto) => {
    setEditingRx(rx);
    setRxRecordId(rx.recordId);
    setRxMedName(rx.medicationName);
    setRxDosage(String(rx.dosage));
    setRxFrequency(rx.frequency);
    setRxDuration(rx.duration);
    setRxQuantity(String(rx.quantity));
    setRxStatus(rx.rxStatus || 'Active');
  };

  const handleSavePrescription = async (e: FormEvent) => {
    e.preventDefault();
    if (!rxRecordId || rxSaving) return;
    onStatus(null);
    onError(null);
    setModalErr(null);

    const dosage = Number(rxDosage);
    const quantity = Number(rxQuantity);
    if (
      !rxMedName.trim() ||
      !Number.isFinite(dosage) ||
      dosage <= 0 ||
      !Number.isInteger(quantity) ||
      quantity < 1
    ) {
      setModalErr('Enter a valid medication name, positive dosage, and quantity >= 1.');
      return;
    }

    setRxSaving(true);
    try {
      const url = editingRx
        ? `/api/v1/doctor/medical-records/${encodeURIComponent(rxRecordId)}/prescriptions/${encodeURIComponent(editingRx.prescriptionNo)}`
        : `/api/v1/doctor/medical-records/${encodeURIComponent(rxRecordId)}/prescriptions`;
      const method = editingRx ? 'PUT' : 'POST';

      const res = await fetchWithAuth(
        url,
        {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            medicationName: rxMedName.trim(),
            dosage,
            frequency: rxFrequency.trim() || 'Once daily',
            duration: rxDuration.trim() || '7 days',
            quantity,
            rxStatus,
          }),
        },
        accessToken,
      );
      if (res.ok) {
        setRxRecordId(null);
        setEditingRx(null);
        onStatus(editingRx ? `Prescription ${editingRx.prescriptionNo} updated.` : 'Prescription issued.');
        await onReloadPatient();
      } else {
        setModalErr(await extractApiError(res, 'Unable to save prescription.'));
      }
    } catch {
      setModalErr('Connection interrupted.');
    } finally {
      setRxSaving(false);
    }
  };

  const handleCancelPrescription = async (recordId: string, prescriptionNo: string) => {
    onStatus(null);
    onError(null);
    try {
      const res = await fetchWithAuth(
        `/api/v1/doctor/medical-records/${encodeURIComponent(recordId)}/prescriptions/${encodeURIComponent(prescriptionNo)}/cancel`,
        { method: 'PATCH' },
        accessToken,
      );
      if (res.ok) {
        onStatus(`Prescription ${prescriptionNo} cancelled.`);
        await onReloadPatient();
      } else {
        onError(await extractApiError(res, 'Unable to cancel prescription.'));
      }
    } catch {
      onError('Connection interrupted.');
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Search */}
      <div className="space-y-3 lg:col-span-4">
        <input
          type="search"
          aria-label="Search patients by name or National ID"
          value={patientSearch}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search patients by name or National ID…"
          className="field-input"
        />
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-[var(--shadow-card)]">
          {loadingPatients ? (
            <p className="text-xs text-[var(--ink-muted)]">Searching patients…</p>
          ) : patients.length === 0 ? (
            <p className="text-xs text-[var(--ink-muted)]">No matching patients found.</p>
          ) : (
            <ul className="max-h-[34rem] space-y-2 overflow-y-auto">
              {patients.map((p) => {
                const active = selectedPatient?.nationalId === p.nationalId;
                return (
                  <li key={p.nationalId}>
                    <button
                      type="button"
                      onClick={() => void onSelectPatient(p.nationalId)}
                      className={`w-full rounded-xl border p-3 text-left transition-colors ${
                        active
                          ? 'border-[var(--brand-primary)] bg-[var(--surface-tint)]'
                          : 'border-[var(--border-subtle)] hover:bg-[var(--surface-subtle)]'
                      }`}
                    >
                      <p className="text-sm font-semibold text-[var(--ink-primary)]">
                        {p.fullName}
                      </p>
                      <p className="text-xs text-[var(--ink-muted)]">
                        {p.nationalId} · {p.age}y · {p.gender}
                        {p.bloodType ? ` · ${p.bloodType}` : ''}
                      </p>
                      {p.allergies && p.allergies.length > 0 && (
                        <p className="mt-1 text-xs font-medium text-[var(--status-error)]">
                          Allergies: {p.allergies.join(', ')}
                        </p>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Right: Patient Clinical Chart */}
      <div className="space-y-4 lg:col-span-8">
        {loadingPatientDetail ? (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 text-sm text-[var(--ink-muted)]">
            Loading patient clinical chart…
          </div>
        ) : !selectedPatient ? (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 text-sm text-[var(--ink-muted)]">
            Select a patient on the left to inspect emergency contacts, vitals, medical records,
            test results, prescriptions, and admissions/surgeries history.
          </div>
        ) : (
          <>
            {/* Demographics & Emergency Contact Card */}
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-[var(--ink-primary)]">
                    {selectedPatient.fullName}
                  </h3>
                  <p className="text-xs text-[var(--ink-muted)]">
                    ID: {selectedPatient.nationalId} · DOB: {selectedPatient.birthDate} ({selectedPatient.age}y) ·{' '}
                    {selectedPatient.gender} · Blood: {selectedPatient.bloodType || 'Unknown'}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                    {selectedPatient.street}, {selectedPatient.city}, {selectedPatient.governorate}
                    {selectedPatient.phoneNumbers.length > 0
                      ? ` · Tel: ${selectedPatient.phoneNumbers.join(', ')}`
                      : ''}
                    {selectedPatient.email ? ` · ${selectedPatient.email}` : ''}
                  </p>
                  {selectedPatient.insuranceCompanyName && (
                    <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                      Insurance: {selectedPatient.insuranceCompanyName}
                      {selectedPatient.policyNo ? ` (Policy #${selectedPatient.policyNo})` : ''}
                      {selectedPatient.insuranceExpiryDate
                        ? ` · Expires ${selectedPatient.insuranceExpiryDate}`
                        : ''}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onViewTelemetryForPatient(selectedPatient.nationalId)}
                    className="rounded-full border border-[var(--border-strong)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
                  >
                    Wearable Telemetry
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenFollowUp(selectedPatient.nationalId)}
                    className="rounded-full border border-[var(--border-strong)] px-3 py-1.5 text-xs font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-subtle)]"
                  >
                    Book Follow-Up
                  </button>
                </div>
              </div>

              {/* Emergency Contact (Doctor 7) */}
              <div className="mt-3 rounded-xl bg-[var(--surface-subtle)]/70 p-3 text-xs">
                <span className="font-bold text-[var(--ink-primary)]">Emergency Contact: </span>
                {selectedPatient.emergencyContactName || selectedPatient.emergencyContactPhone ? (
                  <span className="text-[var(--ink-primary)]">
                    {selectedPatient.emergencyContactName ?? 'Contact'}{' '}
                    {selectedPatient.emergencyRelationship
                      ? `(${selectedPatient.emergencyRelationship})`
                      : ''}
                    {selectedPatient.emergencyContactPhone
                      ? ` · ${selectedPatient.emergencyContactPhone}`
                      : ''}
                  </span>
                ) : (
                  <span className="text-[var(--ink-muted)]">Not provided</span>
                )}
              </div>

              {selectedPatient.allergies.length > 0 && (
                <p className="mt-2 rounded-lg bg-[var(--status-error-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--status-error)]">
                  Allergies: {selectedPatient.allergies.join(', ')}
                </p>
              )}

              {/* Chart Section Switcher */}
              <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[var(--border-subtle)] pt-3">
                {(
                  [
                    {
                      id: 'records',
                      label: `Medical Records (${selectedPatient.medicalRecords.length})`,
                    },
                    {
                      id: 'vitals',
                      label: `Vital Signs (${vitalSignsData?.vitalSigns.length ?? 0})`,
                    },
                    {
                      id: 'labs',
                      label: `Test Results (${patientTestResults.length})`,
                    },
                    {
                      id: 'history',
                      label: `Admissions (${selectedPatient.admissions.length}) & Surgeries (${selectedPatient.surgeries.length})`,
                    },
                  ] as const
                ).map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setChartSection(sec.id)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      chartSection === sec.id
                        ? 'bg-[var(--brand-solid)] text-[var(--brand-solid-ink)]'
                        : 'border border-[var(--border-subtle)] text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    {sec.label}
                  </button>
                ))}
              </div>
            </div>

            {chartSection === 'records' && (
              <>
                <form
                  onSubmit={(e) => void handleCreateMedicalRecord(e)}
                  className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]"
                >
                  <h4 className="text-sm font-bold text-[var(--ink-primary)]">
                    Add Medical Record
                  </h4>
                  <input
                    type="text"
                    required
                    maxLength={500}
                    value={recDiagnosis}
                    onChange={(e) => setRecDiagnosis(e.target.value)}
                    placeholder="Diagnosis *"
                    className="field-input"
                  />
                  <input
                    type="text"
                    value={recSymptoms}
                    onChange={(e) => setRecSymptoms(e.target.value)}
                    placeholder="Symptoms (comma-separated, e.g. Fever, Cough)"
                    className="field-input"
                  />
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={recNotes}
                    onChange={(e) => setRecNotes(e.target.value)}
                    placeholder="Clinical notes (optional)"
                    className="field-input min-h-[64px] py-2"
                  />
                  <button
                    type="submit"
                    disabled={recSaving}
                    className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)] disabled:opacity-60"
                  >
                    {recSaving ? 'Saving…' : 'Save Medical Record'}
                  </button>
                </form>

                <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
                  <h4 className="text-sm font-bold text-[var(--ink-primary)]">
                    Medical Records ({selectedPatient.medicalRecords.length})
                  </h4>
                  {selectedPatient.medicalRecords.length === 0 ? (
                    <p className="text-xs text-[var(--ink-muted)]">No medical records yet.</p>
                  ) : (
                    <ul className="space-y-3">
                      {selectedPatient.medicalRecords.map((rec) => (
                        <li
                          key={rec.recordId}
                          className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)]/40 p-4 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-bold text-[var(--ink-primary)]">
                              {rec.diagnosis} ({rec.recordId})
                            </p>
                            <div className="flex items-center gap-2">
                              <span className="tabular-nums text-[var(--ink-muted)]">
                                {rec.recordDate.slice(0, 10)} · {rec.doctorName}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingRecordId(rec.recordId);
                                  setEditRecDiagnosis(rec.diagnosis);
                                  setEditRecNotes(rec.notes ?? '');
                                  setEditRecSymptoms(rec.symptoms.join(', '));
                                }}
                                className="rounded-full border border-[var(--border-strong)] px-2.5 py-0.5 font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-card)]"
                              >
                                Edit Record
                              </button>
                            </div>
                          </div>
                          {rec.symptoms.length > 0 && (
                            <p className="text-[var(--ink-muted)]">
                              Symptoms: {rec.symptoms.join(', ')}
                            </p>
                          )}
                          {rec.notes && <p className="text-[var(--ink-primary)]">{rec.notes}</p>}

                          {rec.testOrders.length > 0 && (
                            <div className="pt-1">
                              <p className="font-semibold text-[var(--ink-muted)]">Lab Orders:</p>
                              <ul className="mt-1 space-y-1.5">
                                {rec.testOrders.map((t) => (
                                  <li
                                    key={t.orderNo}
                                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--surface-card)] px-2.5 py-1.5"
                                  >
                                    <div>
                                      <span className="font-semibold text-[var(--ink-primary)]">
                                        {t.testName}
                                      </span>{' '}
                                      — <span className="font-semibold">{t.orderStatus}</span>
                                      {t.resultValue && (
                                        <span className="ml-1 font-semibold text-[var(--brand-primary)]">
                                          · Result: {t.resultValue}
                                        </span>
                                      )}
                                      <span className="ml-1 text-[var(--ink-muted)]">
                                        (Normal: {t.normalRange})
                                      </span>
                                      {t.resultNotes && (
                                        <p className="text-[var(--ink-muted)]">Notes: {t.resultNotes}</p>
                                      )}
                                    </div>
                                    {t.orderStatus.toLowerCase() === 'pending' && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void handleCancelTestOrder(rec.recordId, t.orderNo)
                                        }
                                        className="rounded-full border border-[var(--status-error)] px-2.5 py-0.5 font-semibold text-[var(--status-error)] hover:bg-[var(--status-error-surface)]"
                                      >
                                        Cancel Order
                                      </button>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {rec.prescriptions.length > 0 && (
                            <div className="pt-1">
                              <p className="font-semibold text-[var(--ink-muted)]">Prescriptions:</p>
                              <ul className="mt-1 space-y-1.5">
                                {rec.prescriptions.map((rx) => {
                                  const canModify =
                                    !rx.dispensedDate &&
                                    rx.rxStatus.toLowerCase() !== 'dispensed' &&
                                    rx.rxStatus.toLowerCase() !== 'cancelled';
                                  return (
                                    <li
                                      key={rx.prescriptionNo}
                                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--surface-card)] px-2.5 py-1.5"
                                    >
                                      <div>
                                        <span className="font-semibold text-[var(--ink-primary)]">
                                          {rx.medicationName}
                                        </span>{' '}
                                        ({rx.dosage} mg · {rx.frequency} · {rx.duration} · Qty{' '}
                                        {rx.quantity}) —{' '}
                                        <span className="font-semibold">{rx.rxStatus}</span>
                                      </div>
                                      {canModify && (
                                        <div className="flex gap-1.5">
                                          <button
                                            type="button"
                                            onClick={() => openEditRxModal(rx)}
                                            className="rounded-full border border-[var(--border-strong)] px-2.5 py-0.5 font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-subtle)]"
                                          >
                                            Edit Rx
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              void handleCancelPrescription(
                                                rec.recordId,
                                                rx.prescriptionNo,
                                              )
                                            }
                                            className="rounded-full border border-[var(--status-error)] px-2.5 py-0.5 font-semibold text-[var(--status-error)] hover:bg-[var(--status-error-surface)]"
                                          >
                                            Cancel Rx
                                          </button>
                                        </div>
                                      )}
                                    </li>
                                  );
                                })}
                              </ul>
                            </div>
                          )}

                          <div className="flex flex-wrap gap-2 pt-2">
                            <button
                              type="button"
                              onClick={() => {
                                setTestOrderRecordId(rec.recordId);
                                setSelectedTestId(testCatalog[0]?.testId ?? '');
                              }}
                              className="rounded-full border border-[var(--border-strong)] px-3 py-1 text-xs font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-card)]"
                            >
                              + Order Lab Test
                            </button>
                            <button
                              type="button"
                              onClick={() => openNewRxModal(rec.recordId)}
                              className="rounded-full border border-[var(--border-strong)] px-3 py-1 text-xs font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-card)]"
                            >
                              + Write Prescription
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )}

            {/* Vital Signs History (Doctor 8) */}
            {chartSection === 'vitals' && (
              <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
                <h4 className="text-sm font-bold text-[var(--ink-primary)]">
                  Vital Signs History ({vitalSignsData?.vitalSigns.length ?? 0})
                </h4>
                {!vitalSignsData || vitalSignsData.vitalSigns.length === 0 ? (
                  <p className="text-xs text-[var(--ink-muted)]">No vital signs recorded yet.</p>
                ) : (
                  <ul className="space-y-2.5">
                    {vitalSignsData.vitalSigns.map((v, idx) => (
                      <li
                        key={`${v.recordedAt}-${idx}`}
                        className="rounded-xl border border-[var(--border-subtle)] p-3.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="rounded-full bg-[var(--surface-tint)] px-2.5 py-0.5 font-semibold text-[var(--brand-primary)]">
                            {v.source}
                          </span>
                          <span className="tabular-nums text-[var(--ink-muted)]">
                            {v.recordedAt.slice(0, 16).replace('T', ' ')}
                            {v.recordedByName ? ` · By ${v.recordedByName}` : ''}
                            {v.deviceModel ? ` · ${v.deviceModel}` : ''}
                          </span>
                        </div>
                        <div className="tabular-nums mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
                          <div>
                            <span className="text-[var(--ink-muted)]">BP:</span>{' '}
                            <strong>{v.bloodPressure ?? '—'}</strong>
                          </div>
                          <div>
                            <span className="text-[var(--ink-muted)]">HR:</span>{' '}
                            <strong>
                              {v.heartRate ?? v.telemetryHeartRateBpm ?? '—'} bpm
                            </strong>
                          </div>
                          <div>
                            <span className="text-[var(--ink-muted)]">SpO2:</span>{' '}
                            <strong>
                              {v.oxygenSaturation ?? v.telemetrySpO2Percentage ?? '—'}%
                            </strong>
                          </div>
                          <div>
                            <span className="text-[var(--ink-muted)]">Temp:</span>{' '}
                            <strong>{v.temperature ?? '—'} °C</strong>
                          </div>
                          <div>
                            <span className="text-[var(--ink-muted)]">Weight:</span>{' '}
                            <strong>{v.weight ?? '—'} kg</strong>
                          </div>
                        </div>
                        {v.telemetryEcgRhythm && (
                          <p className="mt-1 text-[var(--ink-muted)]">
                            ECG Rhythm: <strong>{v.telemetryEcgRhythm}</strong>
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                {vitalSignsData && vitalSignsData.unlinkedTelemetryReadings.length > 0 && (
                  <div className="border-t border-[var(--border-subtle)] pt-3">
                    <h5 className="mb-2 text-xs font-bold text-[var(--ink-primary)]">
                      Unlinked Telemetry Readings ({vitalSignsData.unlinkedTelemetryReadings.length})
                    </h5>
                    <ul className="space-y-1.5 text-xs">
                      {vitalSignsData.unlinkedTelemetryReadings.map((tr, i) => (
                        <li
                          key={`${tr.deviceId}-${tr.readingTime}-${i}`}
                          className="tabular-nums rounded-lg bg-[var(--surface-subtle)]/50 px-3 py-2"
                        >
                          {tr.readingTime.slice(0, 16).replace('T', ' ')} · {tr.deviceModel} ({tr.serialCode}) — HR:{' '}
                          {tr.heartRateBpm ?? '—'} bpm · SpO2: {tr.spO2Percentage ?? '—'}% · ECG:{' '}
                          {tr.ecgRhythm ?? '—'}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Diagnostic Test Results (Doctor 12) */}
            {chartSection === 'labs' && (
              <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
                <h4 className="text-sm font-bold text-[var(--ink-primary)]">
                  Diagnostic Test Results ({patientTestResults.length})
                </h4>
                {patientTestResults.length === 0 ? (
                  <p className="text-xs text-[var(--ink-muted)]">No diagnostic test orders found.</p>
                ) : (
                  <ul className="space-y-2.5">
                    {patientTestResults.map((tr) => (
                      <li
                        key={tr.orderNo}
                        className="rounded-xl border border-[var(--border-subtle)] p-3.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-bold text-[var(--ink-primary)]">
                            {tr.testName} ({tr.orderNo})
                          </p>
                          <span className="rounded-full bg-[var(--surface-tint)] px-2.5 py-0.5 font-semibold text-[var(--brand-primary)]">
                            {tr.orderStatus}
                          </span>
                        </div>
                        <p className="mt-1 text-[var(--ink-muted)]">
                          {tr.category} · Sample: {tr.sampleType} · Ordered:{' '}
                          {tr.orderDate.slice(0, 10)}
                        </p>
                        <div className="mt-2 grid grid-cols-1 gap-2 rounded-lg bg-[var(--surface-subtle)]/60 p-2.5 sm:grid-cols-2">
                          <div>
                            <span className="text-[var(--ink-muted)]">Result Value: </span>
                            <strong className="text-[var(--ink-primary)]">
                              {tr.resultValue ?? 'Pending'}
                            </strong>
                          </div>
                          <div>
                            <span className="text-[var(--ink-muted)]">Normal Range: </span>
                            <strong className="text-[var(--ink-primary)]">{tr.normalRange}</strong>
                          </div>
                        </div>
                        {tr.resultNotes && (
                          <p className="mt-1.5 text-[var(--ink-primary)]">
                            Result Notes: {tr.resultNotes}
                          </p>
                        )}
                        {tr.resultUploadDate && (
                          <p className="tabular-nums mt-1 text-[var(--ink-muted)]">
                            Uploaded: {tr.resultUploadDate.slice(0, 16).replace('T', ' ')}
                            {tr.performedByName ? ` · Performed by ${tr.performedByName}` : ''}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* Past Admissions & Surgeries History (Doctor 7) */}
            {chartSection === 'history' && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
                  <h4 className="mb-3 text-sm font-bold text-[var(--ink-primary)]">
                    Admissions History ({selectedPatient.admissions.length})
                  </h4>
                  {selectedPatient.admissions.length === 0 ? (
                    <p className="text-xs text-[var(--ink-muted)]">No admissions recorded.</p>
                  ) : (
                    <ul className="space-y-2 text-xs">
                      {selectedPatient.admissions.map((adm) => (
                        <li
                          key={adm.admissionId}
                          className="rounded-xl border border-[var(--border-subtle)] p-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-[var(--ink-primary)]">
                              {adm.admissionId} · {adm.admissionStatus}
                            </span>
                            <span className="tabular-nums text-[var(--ink-muted)]">
                              Admitted: {adm.admissionDate.slice(0, 10)}
                              {adm.dischargeDate ? ` · Discharged: ${adm.dischargeDate}` : ''} ·{' '}
                              {adm.lengthOfStayDays}d
                            </span>
                          </div>
                          <p className="mt-1 text-[var(--ink-muted)]">
                            Bed: {adm.roomBedNo ?? '—'} · Doctor: {adm.admittingDoctorName}
                          </p>
                          <p className="text-[var(--ink-primary)]">{adm.reason}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
                  <h4 className="mb-3 text-sm font-bold text-[var(--ink-primary)]">
                    Surgeries History ({selectedPatient.surgeries.length})
                  </h4>
                  {selectedPatient.surgeries.length === 0 ? (
                    <p className="text-xs text-[var(--ink-muted)]">No surgeries recorded.</p>
                  ) : (
                    <ul className="space-y-2 text-xs">
                      {selectedPatient.surgeries.map((s) => (
                        <li
                          key={s.surgeryId}
                          className="rounded-xl border border-[var(--border-subtle)] p-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-[var(--ink-primary)]">
                              {s.procedureName}
                            </span>
                            <span className="rounded-full bg-[var(--surface-tint)] px-2 py-0.5 font-semibold text-[var(--brand-primary)]">
                              {s.surgeryStatus}
                            </span>
                          </div>
                          <p className="tabular-nums mt-1 text-[var(--ink-muted)]">
                            {s.surgeryDate} · {s.startTime.slice(0, 5)}–{s.endTime.slice(0, 5)} ·{' '}
                            {s.orName} · {s.doctorName}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Edit Medical Record Modal */}
      {editingRecordId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-record-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setEditingRecordId(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="edit-record-title" className="text-lg font-bold text-[var(--ink-primary)]">
              Edit Medical Record ({editingRecordId})
            </h2>
            {modalErr && (
              <p role="alert" className="mt-2 rounded-lg bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]">
                {modalErr}
              </p>
            )}
            <form onSubmit={(e) => void handleUpdateMedicalRecord(e)} className="mt-4 space-y-3">
              <input
                type="text"
                required
                maxLength={500}
                value={editRecDiagnosis}
                onChange={(e) => setEditRecDiagnosis(e.target.value)}
                placeholder="Diagnosis *"
                className="field-input"
              />
              <input
                type="text"
                value={editRecSymptoms}
                onChange={(e) => setEditRecSymptoms(e.target.value)}
                placeholder="Symptoms (comma-separated)"
                className="field-input"
              />
              <textarea
                rows={3}
                maxLength={500}
                value={editRecNotes}
                onChange={(e) => setEditRecNotes(e.target.value)}
                placeholder="Clinical notes"
                className="field-input min-h-[72px] py-2"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingRecordId(null)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editRecSaving}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 text-xs font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {editRecSaving ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Order Lab Test Modal */}
      {testOrderRecordId && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setTestOrderRecordId(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">
              Order Diagnostic Test ({testOrderRecordId})
            </h2>
            {modalErr && (
              <p role="alert" className="mt-2 rounded-lg bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]">
                {modalErr}
              </p>
            )}
            <form onSubmit={(e) => void handleOrderTest(e)} className="mt-4 space-y-3">
              <select
                required
                value={selectedTestId}
                onChange={(e) => setSelectedTestId(e.target.value)}
                className="field-input"
              >
                <option value="">Select diagnostic test…</option>
                {testCatalog.map((t) => (
                  <option key={t.testId} value={t.testId}>
                    {t.testName} ({t.category} · {t.price} EGP)
                  </option>
                ))}
              </select>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTestOrderRecordId(null)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={orderingTest || !selectedTestId}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 text-xs font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {orderingTest ? 'Ordering…' : 'Place Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Write / Edit Prescription Modal */}
      {rxRecordId && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => {
            setRxRecordId(null);
            setEditingRx(null);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">
              {editingRx
                ? `Edit Prescription ${editingRx.prescriptionNo}`
                : `Write Prescription (${rxRecordId})`}
            </h2>
            {modalErr && (
              <p role="alert" className="mt-2 rounded-lg bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]">
                {modalErr}
              </p>
            )}
            <form onSubmit={(e) => void handleSavePrescription(e)} className="mt-4 space-y-3">
              <input
                type="text"
                required
                maxLength={50}
                value={rxMedName}
                onChange={(e) => setRxMedName(e.target.value)}
                placeholder="Medication name *"
                className="field-input"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  step="any"
                  min={0.1}
                  required
                  value={rxDosage}
                  onChange={(e) => setRxDosage(e.target.value)}
                  placeholder="Dosage (mg) *"
                  className="field-input"
                />
                <input
                  type="number"
                  min={1}
                  required
                  value={rxQuantity}
                  onChange={(e) => setRxQuantity(e.target.value)}
                  placeholder="Quantity *"
                  className="field-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  maxLength={50}
                  value={rxFrequency}
                  onChange={(e) => setRxFrequency(e.target.value)}
                  placeholder="Frequency *"
                  className="field-input"
                />
                <input
                  type="text"
                  required
                  maxLength={50}
                  value={rxDuration}
                  onChange={(e) => setRxDuration(e.target.value)}
                  placeholder="Duration *"
                  className="field-input"
                />
              </div>
              <div>
                <label htmlFor="rx-status-select" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
                  Status
                </label>
                <select
                  id="rx-status-select"
                  value={rxStatus}
                  onChange={(e) => setRxStatus(e.target.value)}
                  className="field-input"
                >
                  {EDITABLE_RX_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setRxRecordId(null);
                    setEditingRx(null);
                  }}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={rxSaving}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 text-xs font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {rxSaving
                    ? 'Saving…'
                    : editingRx
                      ? 'Save Prescription'
                      : 'Issue Prescription'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function DoctorTelemetryPanel({
  accessToken,
  initialPatientFilter = '',
  onError,
}: {
  accessToken: string;
  initialPatientFilter?: string;
  onError: (msg: string | null) => void;
}) {
  const [patientFilter, setPatientFilter] = useState(initialPatientFilter);
  const [anomaliesOnly, setAnomaliesOnly] = useState(false);
  const [activeOnly, setActiveOnly] = useState(true);
  const [items, setItems] = useState<MonitoredPatientTelemetryDto[]>([]);
  const [fetchedKey, setFetchedKey] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  const requestKey = `${patientFilter.trim()}|${anomaliesOnly}|${activeOnly}|${refreshTick}`;
  const loading = fetchedKey !== requestKey;

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const params = new URLSearchParams({
          activeOnly: String(activeOnly),
          anomaliesOnly: String(anomaliesOnly),
          maxReadingsPerPatient: '25',
        });
        if (patientFilter.trim()) {
          params.set('patientNationalId', patientFilter.trim());
        }
        const res = await fetchWithAuth(
          `/api/v1/doctor/telemetry?${params.toString()}`,
          { signal: controller.signal },
          accessToken,
        );
        if (res.ok && !controller.signal.aborted) {
          const data = unwrapApiData<MonitoredPatientTelemetryDto[]>(await res.json());
          setItems(Array.isArray(data) ? data : []);
        } else if (!controller.signal.aborted) {
          onError(await extractApiError(res, 'Unable to load wearable telemetry.'));
        }
      } catch {
        if (!controller.signal.aborted) {
          onError('Connection interrupted while loading telemetry.');
        }
      } finally {
        if (!controller.signal.aborted) setFetchedKey(requestKey);
      }
    })();
    return () => controller.abort();
  }, [accessToken, activeOnly, anomaliesOnly, onError, patientFilter, requestKey]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            aria-label="Filter telemetry by Patient National ID"
            value={patientFilter}
            onChange={(e) => setPatientFilter(e.target.value)}
            placeholder="Filter by Patient National ID…"
            className="field-input !min-h-9 !w-56 text-xs"
          />
          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-primary)]">
            <input
              type="checkbox"
              checked={anomaliesOnly}
              onChange={(e) => setAnomaliesOnly(e.target.checked)}
            />
            Anomalies only
          </label>
          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-primary)]">
            <input
              type="checkbox"
              checked={activeOnly}
              onChange={(e) => setActiveOnly(e.target.checked)}
            />
            Active devices only
          </label>
        </div>
        <button
          type="button"
          onClick={() => setRefreshTick((t) => t + 1)}
          className="rounded-full border border-[var(--border-strong)] px-3.5 py-1.5 text-xs font-semibold hover:bg-[var(--surface-subtle)]"
        >
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 text-sm text-[var(--ink-muted)]">
          Loading wearable telemetry readings…
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 text-sm text-[var(--ink-muted)]">
          No monitored wearable devices match your filter.
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((dev) => (
            <div
              key={`${dev.patientNationalId}-${dev.deviceId}`}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[var(--ink-primary)]">
                    {dev.patientName}{' '}
                    <span className="font-normal text-[var(--ink-muted)]">
                      ({dev.patientNationalId})
                    </span>
                  </h3>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {dev.deviceModel} · SN: {dev.serialCode} · Status: {dev.deviceStatus} · Battery:{' '}
                    {dev.batteryLevel}% · Issued {dev.issuedDate}
                    {dev.returnedDate ? ` · Returned ${dev.returnedDate}` : ''}
                  </p>
                </div>
                <span className="rounded-full bg-[var(--surface-tint)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-primary)]">
                  {dev.readings.length} readings
                </span>
              </div>

              {dev.readings.length === 0 ? (
                <p className="mt-3 text-xs text-[var(--ink-muted)]">
                  No readings matching current filter.
                </p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)] text-[var(--ink-muted)]">
                        <th className="py-1.5 pr-3">Time</th>
                        <th className="py-1.5 pr-3">HR (bpm)</th>
                        <th className="py-1.5 pr-3">SpO2 (%)</th>
                        <th className="py-1.5 pr-3">ECG Rhythm</th>
                        <th className="py-1.5 pr-3">Anomaly Score</th>
                        <th className="py-1.5">Severity</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {dev.readings.map((r, idx) => (
                        <tr key={`${r.deviceId}-${r.readingTime}-${idx}`}>
                          <td className="tabular-nums py-1.5 pr-3 text-[var(--ink-primary)]">
                            {r.readingTime.slice(0, 16).replace('T', ' ')}
                          </td>
                          <td className="tabular-nums py-1.5 pr-3 font-medium">
                            {r.heartRateBpm ?? '—'}
                          </td>
                          <td className="tabular-nums py-1.5 pr-3 font-medium">
                            {r.spO2Percentage ?? '—'}
                          </td>
                          <td className="py-1.5 pr-3">{r.ecgRhythm ?? '—'}</td>
                          <td className="tabular-nums py-1.5 pr-3">
                            {r.anomalyScore.toFixed(2)}
                          </td>
                          <td className="py-1.5">
                            {r.severityLevel ? (
                              <span className="rounded-full bg-[var(--status-error-surface)] px-2 py-0.5 font-semibold text-[var(--status-error)]">
                                {r.severityLevel}
                              </span>
                            ) : (
                              <span className="text-[var(--ink-muted)]">Normal</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

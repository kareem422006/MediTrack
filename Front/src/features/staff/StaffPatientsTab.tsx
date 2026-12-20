import { useEffect, useState, type FormEvent } from 'react';
import { extractApiError, fetchWithAuth, unwrapApiData } from '../auth/authSession';
import {
  formatDateTimeShort,
  todayIso,
  type PatientDetailDto,
  type PatientSearchItemDto,
  type StaffClinicalSupportSummaryResponse,
  type StaffInsuranceCompanyDto,
} from './staffTypes';

interface StaffPatientsTabProps {
  accessToken: string;
  onStatus: (msg: string) => void;
  onError: (msg: string) => void;
}

const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

function parseCsvList(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export function StaffPatientsTab({ accessToken, onStatus, onError }: StaffPatientsTabProps) {
  const [search, setSearch] = useState('');
  const [patients, setPatients] = useState<PatientSearchItemDto[]>([]);
  const [companies, setCompanies] = useState<StaffInsuranceCompanyDto[]>([]);
  const [reloadTick, setReloadTick] = useState(0);
  const [fetchedKey, setFetchedKey] = useState('');

  // Register New Patient modal
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [regNationalId, setRegNationalId] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regFirstName, setRegFirstName] = useState('');
  const [regMiddleName, setRegMiddleName] = useState('');
  const [regLastName, setRegLastName] = useState('');
  const [regGender, setRegGender] = useState('Male');
  const [regBirthDate, setRegBirthDate] = useState('1995-01-01');
  const [regStreet, setRegStreet] = useState('');
  const [regCity, setRegCity] = useState('');
  const [regGovernorate, setRegGovernorate] = useState('');
  const [regPhones, setRegPhones] = useState('');
  const [regDate, setRegDate] = useState(todayIso);
  const [regBloodType, setRegBloodType] = useState('');
  const [regAllergies, setRegAllergies] = useState('');
  const [regEmName, setRegEmName] = useState('');
  const [regEmPhone, setRegEmPhone] = useState('');
  const [regEmRel, setRegEmRel] = useState('');
  const [regCompanyId, setRegCompanyId] = useState('');
  const [regPolicyNo, setRegPolicyNo] = useState('');
  const [regExpiryDate, setRegExpiryDate] = useState('');
  const [regSaving, setRegSaving] = useState(false);

  // Link Employee modal
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkEmpId, setLinkEmpId] = useState('');
  const [linkRegDate, setLinkRegDate] = useState(todayIso);
  const [linkBloodType, setLinkBloodType] = useState('');
  const [linkAllergies, setLinkAllergies] = useState('');
  const [linkEmName, setLinkEmName] = useState('');
  const [linkEmPhone, setLinkEmPhone] = useState('');
  const [linkEmRel, setLinkEmRel] = useState('');
  const [linkCompanyId, setLinkCompanyId] = useState('');
  const [linkPolicyNo, setLinkPolicyNo] = useState('');
  const [linkExpiryDate, setLinkExpiryDate] = useState('');
  const [linkSaving, setLinkSaving] = useState(false);

  // Update Patient modal
  const [editTargetId, setEditTargetId] = useState<string | null>(null);
  const [editLoading, setEditLoading] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editFirstName, setEditFirstName] = useState('');
  const [editMiddleName, setEditMiddleName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editGender, setEditGender] = useState('Male');
  const [editBirthDate, setEditBirthDate] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editStreet, setEditStreet] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editGovernorate, setEditGovernorate] = useState('');
  const [editPhones, setEditPhones] = useState('');
  const [editBloodType, setEditBloodType] = useState('');
  const [editAllergies, setEditAllergies] = useState('');
  const [editEmName, setEditEmName] = useState('');
  const [editEmPhone, setEditEmPhone] = useState('');
  const [editEmRel, setEditEmRel] = useState('');

  // Insurance modal
  const [insTarget, setInsTarget] = useState<PatientDetailDto | null>(null);
  const [insCompanyId, setInsCompanyId] = useState('');
  const [insPolicyNo, setInsPolicyNo] = useState('');
  const [insExpiryDate, setInsExpiryDate] = useState('');
  const [insSaving, setInsSaving] = useState(false);
  const [modalErr, setModalErr] = useState<string | null>(null);

  // Clinical Support Summary modal
  const [summaryData, setSummaryData] = useState<StaffClinicalSupportSummaryResponse | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);

  const requestKey = `${search.trim()}|${reloadTick}`;
  const loading = fetchedKey !== requestKey;

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const qs = new URLSearchParams();
        if (search.trim()) qs.set('search', search.trim());
        const suffix = qs.toString() ? `?${qs.toString()}` : '';
        const [patRes, insRes] = await Promise.all([
          fetchWithAuth(
            `/api/v1/staff/patients${suffix}`,
            { signal: controller.signal },
            accessToken,
          ),
          fetchWithAuth(
            '/api/v1/staff/patients/insurance-companies',
            { signal: controller.signal },
            accessToken,
          ),
        ]);
        if (patRes.ok && !controller.signal.aborted) {
          const data = unwrapApiData<PatientSearchItemDto[]>(await patRes.json());
          setPatients(Array.isArray(data) ? data : []);
        } else if (!controller.signal.aborted) {
          onError(await extractApiError(patRes, 'Unable to load patients.'));
        }
        if (insRes.ok && !controller.signal.aborted) {
          const comp = unwrapApiData<StaffInsuranceCompanyDto[]>(await insRes.json());
          setCompanies(Array.isArray(comp) ? comp : []);
        } else if (!controller.signal.aborted) {
          onError(await extractApiError(insRes, 'Unable to load insurance companies.'));
        }
      } catch {
        // Ignore transient error
      } finally {
        if (!controller.signal.aborted) {
          setFetchedKey(requestKey);
        }
      }
    })();
    return () => controller.abort();
  }, [accessToken, onError, requestKey, search]);

  const reload = () => setReloadTick((t) => t + 1);

  const handleRegisterPatient = async (e: FormEvent) => {
    e.preventDefault();
    if (regSaving) return;
    onError('');
    onStatus('');
    setModalErr(null);

    if (regCompanyId && !regPolicyNo.trim()) {
      setModalErr('Policy number is required when selecting an insurance company.');
      return;
    }

    setRegSaving(true);
    try {
      const phones = parseCsvList(regPhones);
      const allergies = parseCsvList(regAllergies);
      const payload = {
        nationalId: regNationalId.trim(),
        username: regUsername.trim() || null,
        email: regEmail.trim(),
        password: regPassword,
        firstName: regFirstName.trim(),
        middleName: regMiddleName.trim() || null,
        lastName: regLastName.trim(),
        gender: regGender,
        birthDate: regBirthDate,
        street: regStreet.trim(),
        city: regCity.trim(),
        governorate: regGovernorate.trim(),
        phoneNumbers: phones.length > 0 ? phones : null,
        registrationDate: regDate || null,
        confirmEmailImmediately: true,
        allergies: allergies.length > 0 ? allergies : null,
        patient: {
          bloodType: regBloodType || null,
          emergencyContactName: regEmName.trim() || null,
          emergencyContactPhone: regEmPhone.trim() || null,
          emergencyRelationship: regEmRel.trim() || null,
          companyId: regCompanyId || null,
          policyNo: regCompanyId ? regPolicyNo.trim() : null,
          expiryDate: regCompanyId && regExpiryDate ? regExpiryDate : null,
        },
      };

      const res = await fetchWithAuth(
        '/api/v1/staff/patients',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        accessToken,
      );

      if (res.ok) {
        const created = unwrapApiData<PatientDetailDto>(await res.json());
        setShowRegisterModal(false);
        setRegNationalId('');
        setRegUsername('');
        setRegEmail('');
        setRegPassword('');
        setRegFirstName('');
        setRegMiddleName('');
        setRegLastName('');
        setRegStreet('');
        setRegCity('');
        setRegGovernorate('');
        setRegPhones('');
        setRegBloodType('');
        setRegAllergies('');
        setRegEmName('');
        setRegEmPhone('');
        setRegEmRel('');
        setRegCompanyId('');
        setRegPolicyNo('');
        setRegExpiryDate('');
        onStatus(`Patient ${created.firstName} ${created.lastName} (${created.nationalId}) registered.`);
        reload();
      } else {
        setModalErr(await extractApiError(res, 'Unable to register patient.'));
      }
    } catch {
      setModalErr('Connection interrupted while registering patient.');
    } finally {
      setRegSaving(false);
    }
  };

  const handleLinkEmployee = async (e: FormEvent) => {
    e.preventDefault();
    if (linkSaving) return;
    onError('');
    onStatus('');
    setModalErr(null);

    if (!linkEmpId.trim()) {
      setModalErr('Employee National ID is required.');
      return;
    }
    if (linkCompanyId && !linkPolicyNo.trim()) {
      setModalErr('Policy number is required when selecting an insurance company.');
      return;
    }

    setLinkSaving(true);
    try {
      const allergies = parseCsvList(linkAllergies);
      const payload = {
        employeeNationalId: linkEmpId.trim(),
        registrationDate: linkRegDate || null,
        allergies: allergies.length > 0 ? allergies : null,
        patient: {
          bloodType: linkBloodType || null,
          emergencyContactName: linkEmName.trim() || null,
          emergencyContactPhone: linkEmPhone.trim() || null,
          emergencyRelationship: linkEmRel.trim() || null,
          companyId: linkCompanyId || null,
          policyNo: linkCompanyId ? linkPolicyNo.trim() : null,
          expiryDate: linkCompanyId && linkExpiryDate ? linkExpiryDate : null,
        },
      };

      const res = await fetchWithAuth(
        '/api/v1/staff/patients/link-employee',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        accessToken,
      );

      if (res.ok) {
        const created = unwrapApiData<PatientDetailDto>(await res.json());
        setShowLinkModal(false);
        setLinkEmpId('');
        setLinkBloodType('');
        setLinkAllergies('');
        setLinkEmName('');
        setLinkEmPhone('');
        setLinkEmRel('');
        setLinkCompanyId('');
        setLinkPolicyNo('');
        setLinkExpiryDate('');
        onStatus(`Employee ${created.nationalId} linked to patient profile.`);
        reload();
      } else {
        setModalErr(await extractApiError(res, 'Unable to link employee to patient profile.'));
      }
    } catch {
      setModalErr('Connection interrupted while linking employee.');
    } finally {
      setLinkSaving(false);
    }
  };

  const openEditModal = async (nationalId: string) => {
    onError('');
    setModalErr(null);
    setEditTargetId(nationalId);
    setEditLoading(true);
    try {
      const res = await fetchWithAuth(
        `/api/v1/staff/patients/${encodeURIComponent(nationalId)}`,
        {},
        accessToken,
      );
      if (res.ok) {
        const detail = unwrapApiData<PatientDetailDto>(await res.json());
        setEditFirstName(detail.firstName);
        setEditMiddleName(detail.middleName ?? '');
        setEditLastName(detail.lastName);
        setEditGender(detail.gender);
        setEditBirthDate(detail.birthDate);
        setEditEmail(detail.email ?? '');
        setEditStreet(detail.street);
        setEditCity(detail.city);
        setEditGovernorate(detail.governorate);
        setEditPhones((detail.phoneNumbers ?? []).join(', '));
        setEditBloodType(detail.bloodType ?? '');
        setEditAllergies((detail.allergies ?? []).join(', '));
        setEditEmName(detail.emergencyContactName ?? '');
        setEditEmPhone(detail.emergencyContactPhone ?? '');
        setEditEmRel(detail.emergencyRelationship ?? '');
      } else {
        setEditTargetId(null);
        onError(await extractApiError(res, 'Unable to load patient details.'));
      }
    } catch {
      setEditTargetId(null);
      onError('Connection interrupted while loading patient details.');
    } finally {
      setEditLoading(false);
    }
  };

  const handleUpdatePatient = async (e: FormEvent) => {
    e.preventDefault();
    if (!editTargetId || editSaving) return;
    onError('');
    onStatus('');
    setEditSaving(true);
    try {
      const payload = {
        firstName: editFirstName.trim() || null,
        middleName: editMiddleName.trim() || null,
        lastName: editLastName.trim() || null,
        gender: editGender,
        birthDate: editBirthDate || null,
        email: editEmail.trim() || null,
        street: editStreet.trim() || null,
        city: editCity.trim() || null,
        governorate: editGovernorate.trim() || null,
        phoneNumbers: parseCsvList(editPhones),
        bloodType: editBloodType,
        emergencyContactName: editEmName.trim(),
        emergencyContactPhone: editEmPhone.trim(),
        emergencyRelationship: editEmRel.trim(),
        allergies: parseCsvList(editAllergies),
      };

      const res = await fetchWithAuth(
        `/api/v1/staff/patients/${encodeURIComponent(editTargetId)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        accessToken,
      );
      if (res.ok) {
        onStatus(`Patient ${editTargetId} updated.`);
        setEditTargetId(null);
        reload();
      } else {
        setModalErr(await extractApiError(res, 'Unable to update patient details.'));
      }
    } catch {
      setModalErr('Connection interrupted while updating patient.');
    } finally {
      setEditSaving(false);
    }
  };

  const openInsuranceModal = async (nationalId: string) => {
    onError('');
    try {
      const res = await fetchWithAuth(
        `/api/v1/staff/patients/${encodeURIComponent(nationalId)}`,
        {},
        accessToken,
      );
      if (res.ok) {
        const detail = unwrapApiData<PatientDetailDto>(await res.json());
        setInsTarget(detail);
        setInsCompanyId(detail.companyId ?? '');
        setInsPolicyNo(detail.policyNo ?? '');
        setInsExpiryDate(detail.expiryDate ?? '');
      } else {
        onError(await extractApiError(res, 'Unable to load patient insurance details.'));
      }
    } catch {
      onError('Connection interrupted while loading insurance details.');
    }
  };

  const handleSaveInsurance = async (e: FormEvent) => {
    e.preventDefault();
    if (!insTarget || insSaving) return;
    onError('');
    onStatus('');
    setModalErr(null);
    if (insCompanyId && !insPolicyNo.trim()) {
      setModalErr('Policy number is required when enrolling in an insurance company.');
      return;
    }
    setInsSaving(true);
    try {
      const res = await fetchWithAuth(
        `/api/v1/staff/patients/${encodeURIComponent(insTarget.nationalId)}/insurance`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            companyId: insCompanyId || null,
            policyNo: insCompanyId ? insPolicyNo.trim() : null,
            expiryDate: insCompanyId && insExpiryDate ? insExpiryDate : null,
          }),
        },
        accessToken,
      );
      if (res.ok) {
        onStatus(
          insCompanyId
            ? `Insurance updated for ${insTarget.firstName} ${insTarget.lastName}.`
            : `Insurance cleared for ${insTarget.firstName} ${insTarget.lastName}.`,
        );
        setInsTarget(null);
        reload();
      } else {
        setModalErr(await extractApiError(res, 'Unable to update patient insurance.'));
      }
    } catch {
      setModalErr('Connection interrupted while saving insurance.');
    } finally {
      setInsSaving(false);
    }
  };

  const openClinicalSummary = async (nationalId: string) => {
    onError('');
    setSummaryLoading(true);
    try {
      const res = await fetchWithAuth(
        `/api/v1/staff/patients/${encodeURIComponent(nationalId)}/clinical-summary`,
        {},
        accessToken,
      );
      if (res.ok) {
        setSummaryData(unwrapApiData<StaffClinicalSupportSummaryResponse>(await res.json()));
      } else {
        onError(await extractApiError(res, 'Unable to load clinical support summary.'));
      }
    } catch {
      onError('Connection interrupted while loading clinical summary.');
    } finally {
      setSummaryLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search patients by name or National ID…"
          className="field-input max-w-sm"
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowLinkModal(true)}
            className="inline-flex min-h-10 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
          >
            Link Employee as Patient
          </button>
          <button
            type="button"
            onClick={() => setShowRegisterModal(true)}
            className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-4 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
          >
            + Register New Patient
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
        <h3 className="mb-3 text-sm font-bold text-[var(--ink-primary)]">
          Patient Registry ({patients.length})
        </h3>
        {loading ? (
          <p className="text-sm text-[var(--ink-muted)]">Searching patients…</p>
        ) : patients.length === 0 ? (
          <p className="text-sm text-[var(--ink-muted)]">No matching patients found.</p>
        ) : (
          <ul className="space-y-2.5">
            {patients.map((p) => (
              <li
                key={p.nationalId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-4 text-xs"
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-[var(--ink-primary)]">
                    {p.fullName}{' '}
                    <span className="tabular-nums text-xs font-normal text-[var(--ink-muted)]">
                      ({p.nationalId})
                    </span>
                  </p>
                  <p className="text-[var(--ink-muted)]">
                    {p.gender} · Age {p.age} · Blood Type: {p.bloodType || 'Unknown'}
                  </p>
                  <p
                    className={
                      p.allergies.length > 0
                        ? 'font-semibold text-[var(--status-error)]'
                        : 'text-[var(--ink-muted)]'
                    }
                  >
                    Allergies: {p.allergies.length > 0 ? p.allergies.join(', ') : 'None recorded'}
                  </p>
                  {p.emergencyContactName && (
                    <p className="text-[var(--ink-muted)]">
                      Emergency Contact: {p.emergencyContactName} ({p.emergencyRelationship || 'Contact'}) ·{' '}
                      {p.emergencyContactPhone || '—'}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void openClinicalSummary(p.nationalId)}
                    className="rounded-full bg-[var(--brand-solid)] px-3.5 py-1.5 font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
                  >
                    Clinical Summary
                  </button>
                  <button
                    type="button"
                    onClick={() => void openEditModal(p.nationalId)}
                    className="rounded-full border border-[var(--border-strong)] px-3.5 py-1.5 font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
                  >
                    Edit Details
                  </button>
                  <button
                    type="button"
                    onClick={() => void openInsuranceModal(p.nationalId)}
                    className="rounded-full border border-[var(--brand-primary)] px-3.5 py-1.5 font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-subtle)]"
                  >
                    Insurance
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Register New Patient Modal */}
      {showRegisterModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setShowRegisterModal(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">Register New Patient</h2>
            {modalErr && (
              <p role="alert" className="mt-2 rounded-lg bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]">
                {modalErr}
              </p>
            )}
            <form onSubmit={(e) => void handleRegisterPatient(e)} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  pattern="\d+"
                  value={regNationalId}
                  onChange={(e) => setRegNationalId(e.target.value)}
                  placeholder="National ID (digits) *"
                  className="field-input"
                />
                <input
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="Email *"
                  className="field-input"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Initial Password (8+ chars) *"
                  className="field-input"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <input
                  type="text"
                  required
                  value={regFirstName}
                  onChange={(e) => setRegFirstName(e.target.value)}
                  placeholder="First Name *"
                  className="field-input"
                />
                <input
                  type="text"
                  value={regMiddleName}
                  onChange={(e) => setRegMiddleName(e.target.value)}
                  placeholder="Middle Name"
                  className="field-input"
                />
                <input
                  type="text"
                  required
                  value={regLastName}
                  onChange={(e) => setRegLastName(e.target.value)}
                  placeholder="Last Name *"
                  className="field-input"
                />
                <input
                  type="text"
                  value={regUsername}
                  onChange={(e) => setRegUsername(e.target.value)}
                  placeholder="Username (optional)"
                  className="field-input"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <select
                  value={regGender}
                  onChange={(e) => setRegGender(e.target.value)}
                  className="field-input"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                </select>
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ink-muted)]">Birth Date *</label>
                  <input
                    type="date"
                    required
                    max={todayIso()}
                    value={regBirthDate}
                    onChange={(e) => setRegBirthDate(e.target.value)}
                    className="field-input"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ink-muted)]">Registration Date</label>
                  <input
                    type="date"
                    value={regDate}
                    onChange={(e) => setRegDate(e.target.value)}
                    className="field-input"
                  />
                </div>
                <select
                  value={regBloodType}
                  onChange={(e) => setRegBloodType(e.target.value)}
                  className="field-input self-end"
                >
                  <option value="">Blood Type (optional)</option>
                  {BLOOD_TYPES.map((bt) => (
                    <option key={bt} value={bt}>
                      {bt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  value={regStreet}
                  onChange={(e) => setRegStreet(e.target.value)}
                  placeholder="Street *"
                  className="field-input"
                />
                <input
                  type="text"
                  required
                  value={regCity}
                  onChange={(e) => setRegCity(e.target.value)}
                  placeholder="City *"
                  className="field-input"
                />
                <input
                  type="text"
                  required
                  value={regGovernorate}
                  onChange={(e) => setRegGovernorate(e.target.value)}
                  placeholder="Governorate *"
                  className="field-input"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={regPhones}
                  onChange={(e) => setRegPhones(e.target.value)}
                  placeholder="Phone numbers (comma-separated)"
                  className="field-input"
                />
                <input
                  type="text"
                  value={regAllergies}
                  onChange={(e) => setRegAllergies(e.target.value)}
                  placeholder="Allergies (comma-separated, e.g. Penicillin, Sulfa)"
                  className="field-input"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  value={regEmName}
                  onChange={(e) => setRegEmName(e.target.value)}
                  placeholder="Emergency Contact Name"
                  className="field-input"
                />
                <input
                  type="text"
                  value={regEmPhone}
                  onChange={(e) => setRegEmPhone(e.target.value)}
                  placeholder="Emergency Contact Phone"
                  className="field-input"
                />
                <input
                  type="text"
                  value={regEmRel}
                  onChange={(e) => setRegEmRel(e.target.value)}
                  placeholder="Relationship (e.g. Spouse)"
                  className="field-input"
                />
              </div>

              <div className="rounded-xl bg-[var(--surface-subtle)] p-3">
                <p className="mb-2 font-semibold text-[var(--ink-primary)]">Optional Insurance Enrollment</p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <select
                    value={regCompanyId}
                    onChange={(e) => setRegCompanyId(e.target.value)}
                    className="field-input"
                  >
                    <option value="">No Insurance</option>
                    {companies.map((c) => (
                      <option key={c.companyId} value={c.companyId}>
                        {c.companyName} ({c.discountPercentage}% off)
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={regPolicyNo}
                    onChange={(e) => setRegPolicyNo(e.target.value)}
                    placeholder="Policy Number"
                    disabled={!regCompanyId}
                    className="field-input disabled:opacity-50"
                  />
                  <input
                    type="date"
                    value={regExpiryDate}
                    onChange={(e) => setRegExpiryDate(e.target.value)}
                    disabled={!regCompanyId}
                    className="field-input disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRegisterModal(false)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={regSaving}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {regSaving ? 'Registering…' : 'Register Patient'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Link Employee to Patient Modal */}
      {showLinkModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setShowLinkModal(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">
              Link Existing Employee as Patient
            </h2>
            {modalErr && (
              <p role="alert" className="mt-2 rounded-lg bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]">
                {modalErr}
              </p>
            )}
            <form onSubmit={(e) => void handleLinkEmployee(e)} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={linkEmpId}
                  onChange={(e) => setLinkEmpId(e.target.value)}
                  placeholder="Employee National ID *"
                  className="field-input"
                />
                <input
                  type="date"
                  value={linkRegDate}
                  onChange={(e) => setLinkRegDate(e.target.value)}
                  className="field-input"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <select
                  value={linkBloodType}
                  onChange={(e) => setLinkBloodType(e.target.value)}
                  className="field-input"
                >
                  <option value="">Blood Type (optional)</option>
                  {BLOOD_TYPES.map((bt) => (
                    <option key={bt} value={bt}>
                      {bt}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={linkAllergies}
                  onChange={(e) => setLinkAllergies(e.target.value)}
                  placeholder="Allergies (comma-separated)"
                  className="field-input"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  value={linkEmName}
                  onChange={(e) => setLinkEmName(e.target.value)}
                  placeholder="Emergency Contact"
                  className="field-input"
                />
                <input
                  type="text"
                  value={linkEmPhone}
                  onChange={(e) => setLinkEmPhone(e.target.value)}
                  placeholder="Emergency Phone"
                  className="field-input"
                />
                <input
                  type="text"
                  value={linkEmRel}
                  onChange={(e) => setLinkEmRel(e.target.value)}
                  placeholder="Relationship"
                  className="field-input"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <select
                  value={linkCompanyId}
                  onChange={(e) => setLinkCompanyId(e.target.value)}
                  className="field-input"
                >
                  <option value="">No Insurance</option>
                  {companies.map((c) => (
                    <option key={c.companyId} value={c.companyId}>
                      {c.companyName}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={linkPolicyNo}
                  onChange={(e) => setLinkPolicyNo(e.target.value)}
                  placeholder="Policy Number"
                  disabled={!linkCompanyId}
                  className="field-input disabled:opacity-50"
                />
                <input
                  type="date"
                  value={linkExpiryDate}
                  onChange={(e) => setLinkExpiryDate(e.target.value)}
                  disabled={!linkCompanyId}
                  className="field-input disabled:opacity-50"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowLinkModal(false)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={linkSaving}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {linkSaving ? 'Linking…' : 'Link Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Update Patient Details Modal */}
      {editTargetId && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setEditTargetId(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">
              Update Patient Details ({editTargetId})
            </h2>
            {modalErr && (
              <p role="alert" className="mt-2 rounded-lg bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]">
                {modalErr}
              </p>
            )}
            {editLoading ? (
              <p className="mt-4 text-xs text-[var(--ink-muted)]">Loading patient details…</p>
            ) : (
              <form onSubmit={(e) => void handleUpdatePatient(e)} className="mt-4 space-y-3 text-xs">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    value={editFirstName}
                    onChange={(e) => setEditFirstName(e.target.value)}
                    placeholder="First Name *"
                    className="field-input"
                  />
                  <input
                    type="text"
                    value={editMiddleName}
                    onChange={(e) => setEditMiddleName(e.target.value)}
                    placeholder="Middle Name"
                    className="field-input"
                  />
                  <input
                    type="text"
                    required
                    value={editLastName}
                    onChange={(e) => setEditLastName(e.target.value)}
                    placeholder="Last Name *"
                    className="field-input"
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <select
                    value={editGender}
                    onChange={(e) => setEditGender(e.target.value)}
                    className="field-input"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                  <input
                    type="date"
                    value={editBirthDate}
                    onChange={(e) => setEditBirthDate(e.target.value)}
                    className="field-input"
                  />
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    placeholder="Email"
                    className="field-input"
                  />
                  <select
                    value={editBloodType}
                    onChange={(e) => setEditBloodType(e.target.value)}
                    className="field-input"
                  >
                    <option value="">Blood Type</option>
                    {BLOOD_TYPES.map((bt) => (
                      <option key={bt} value={bt}>
                        {bt}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    value={editStreet}
                    onChange={(e) => setEditStreet(e.target.value)}
                    placeholder="Street"
                    className="field-input"
                  />
                  <input
                    type="text"
                    value={editCity}
                    onChange={(e) => setEditCity(e.target.value)}
                    placeholder="City"
                    className="field-input"
                  />
                  <input
                    type="text"
                    value={editGovernorate}
                    onChange={(e) => setEditGovernorate(e.target.value)}
                    placeholder="Governorate"
                    className="field-input"
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={editPhones}
                    onChange={(e) => setEditPhones(e.target.value)}
                    placeholder="Phone numbers (comma-separated)"
                    className="field-input"
                  />
                  <input
                    type="text"
                    value={editAllergies}
                    onChange={(e) => setEditAllergies(e.target.value)}
                    placeholder="Allergies (comma-separated)"
                    className="field-input"
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    value={editEmName}
                    onChange={(e) => setEditEmName(e.target.value)}
                    placeholder="Emergency Contact Name"
                    className="field-input"
                  />
                  <input
                    type="text"
                    value={editEmPhone}
                    onChange={(e) => setEditEmPhone(e.target.value)}
                    placeholder="Emergency Contact Phone"
                    className="field-input"
                  />
                  <input
                    type="text"
                    value={editEmRel}
                    onChange={(e) => setEditEmRel(e.target.value)}
                    placeholder="Relationship"
                    className="field-input"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditTargetId(null)}
                    className="rounded-full border border-[var(--border-strong)] px-4 py-2 font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={editSaving}
                    className="rounded-full bg-[var(--brand-solid)] px-5 py-2 font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                  >
                    {editSaving ? 'Saving…' : 'Save Changes'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Manage Patient Insurance Modal */}
      {insTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setInsTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">
              Insurance Enrollment — {insTarget.firstName} {insTarget.lastName}
            </h2>
            {modalErr && (
              <p role="alert" className="mt-2 rounded-lg bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]">
                {modalErr}
              </p>
            )}
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Current: {insTarget.companyName ? `${insTarget.companyName} (${insTarget.policyNo})` : 'Uninsured'}
            </p>
            <form onSubmit={(e) => void handleSaveInsurance(e)} className="mt-4 space-y-3 text-xs">
              <select
                value={insCompanyId}
                onChange={(e) => setInsCompanyId(e.target.value)}
                className="field-input"
              >
                <option value="">No Insurance (Unenroll)</option>
                {companies.map((c) => (
                  <option key={c.companyId} value={c.companyId}>
                    {c.companyName} — {c.policyType} ({c.discountPercentage}% · Cap {c.coverageLimit} EGP)
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={insPolicyNo}
                onChange={(e) => setInsPolicyNo(e.target.value)}
                placeholder="Policy Number *"
                disabled={!insCompanyId}
                className="field-input disabled:opacity-50"
              />
              <div>
                <label className="mb-1 block text-[11px] text-[var(--ink-muted)]">Expiry Date</label>
                <input
                  type="date"
                  value={insExpiryDate}
                  onChange={(e) => setInsExpiryDate(e.target.value)}
                  disabled={!insCompanyId}
                  className="field-input disabled:opacity-50"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setInsTarget(null)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={insSaving}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {insSaving ? 'Saving…' : 'Save Insurance'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Clinical Support Summary Modal */}
      {(summaryLoading || summaryData) && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setSummaryData(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            {summaryLoading ? (
              <p className="text-sm text-[var(--ink-muted)]">Loading clinical support summary…</p>
            ) : summaryData ? (
              <div className="space-y-4 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                  <div>
                    <h2 className="text-lg font-bold text-[var(--ink-primary)]">
                      Clinical Summary — {summaryData.fullName}
                    </h2>
                    <p className="text-[var(--ink-muted)]">
                      ID: {summaryData.nationalId} · {summaryData.gender} · Age {summaryData.age} · Blood:{' '}
                      {summaryData.bloodType || 'Unknown'}
                    </p>
                    <p className="mt-1 font-semibold text-[var(--status-error)]">
                      Allergies:{' '}
                      {summaryData.allergies.length > 0 ? summaryData.allergies.join(', ') : 'None'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSummaryData(null)}
                    className="rounded-full border border-[var(--border-strong)] px-3 py-1 font-semibold"
                  >
                    Close
                  </button>
                </div>

                <div>
                  <h3 className="mb-2 font-bold text-[var(--ink-primary)]">
                    Vital Signs ({summaryData.vitalSigns.vitalSigns.length})
                  </h3>
                  {summaryData.vitalSigns.vitalSigns.length === 0 ? (
                    <p className="text-[var(--ink-muted)]">No vital signs recorded.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {summaryData.vitalSigns.vitalSigns.slice(0, 6).map((v, idx) => (
                        <div
                          key={`${v.recordedAt}-${idx}`}
                          className="flex flex-wrap justify-between rounded-lg bg-[var(--surface-subtle)] px-3 py-2"
                        >
                          <span className="tabular-nums font-medium">
                            {formatDateTimeShort(v.recordedAt)} ({v.source})
                          </span>
                          <span className="tabular-nums">
                            BP: {v.bloodPressure || '—'} · HR: {v.heartRate ?? v.telemetryHeartRateBpm ?? '—'} bpm · SpO2:{' '}
                            {v.oxygenSaturation ?? v.telemetrySpO2Percentage ?? '—'}% · Temp: {v.temperature ?? '—'}°C
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="mb-2 font-bold text-[var(--ink-primary)]">
                    Medical Records ({summaryData.medicalRecords.length})
                  </h3>
                  {summaryData.medicalRecords.length === 0 ? (
                    <p className="text-[var(--ink-muted)]">No medical records.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {summaryData.medicalRecords.map((r) => (
                        <div key={r.recordId} className="rounded-lg border border-[var(--border-subtle)] p-3">
                          <p className="font-semibold text-[var(--ink-primary)]">
                            {r.diagnosis} ({r.recordId})
                          </p>
                          <p className="text-[var(--ink-muted)]">
                            {formatDateTimeShort(r.recordDate)} · Dr. {r.doctorName}
                            {r.symptoms.length > 0 ? ` · Symptoms: ${r.symptoms.join(', ')}` : ''}
                          </p>
                          {r.notes && <p className="mt-1 text-[var(--ink-primary)]">{r.notes}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <h3 className="mb-2 font-bold text-[var(--ink-primary)]">
                      Diagnostic Test Orders ({summaryData.testOrders.length})
                    </h3>
                    {summaryData.testOrders.length === 0 ? (
                      <p className="text-[var(--ink-muted)]">No test orders.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {summaryData.testOrders.map((t) => (
                          <div
                            key={`${t.recordId}-${t.orderNo}`}
                            className="rounded-lg border border-[var(--border-subtle)] p-2.5"
                          >
                            <p className="font-semibold text-[var(--ink-primary)]">
                              {t.testName} ({t.orderStatus})
                            </p>
                            <p className="text-[var(--ink-muted)]">
                              Order {t.orderNo} · Result: {t.resultValue || 'Pending'}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div>
                    <h3 className="mb-2 font-bold text-[var(--ink-primary)]">
                      Prescriptions ({summaryData.prescriptions.length})
                    </h3>
                    {summaryData.prescriptions.length === 0 ? (
                      <p className="text-[var(--ink-muted)]">No prescriptions.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {summaryData.prescriptions.map((rx) => (
                          <div
                            key={`${rx.recordId}-${rx.prescriptionNo}`}
                            className="rounded-lg border border-[var(--border-subtle)] p-2.5"
                          >
                            <p className="font-semibold text-[var(--ink-primary)]">
                              {rx.medicationName} ({rx.rxStatus})
                            </p>
                            <p className="text-[var(--ink-muted)]">
                              {rx.dosage} · {rx.frequency} · {rx.duration} · Dr. {rx.prescribingDoctorName}
                              {rx.dispensedDate ? ` · Dispensed ${rx.dispensedDate}` : ''}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}

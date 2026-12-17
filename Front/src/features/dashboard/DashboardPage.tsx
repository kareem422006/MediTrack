import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { PasswordChecklist } from '../../components/forms/PasswordChecklist';
import { PasswordToggleButton } from '../../components/forms/PasswordToggleButton';
import {
  evaluatePasswordRules,
  isValidEgyptianPhone,
} from '../../components/forms/passwordRules';
import { DoctorProfileModal } from '../doctors/DoctorProfileModal';
import { useDoctorPhoto } from '../doctors/useDoctorPhoto';
import type { PublicDoctor } from '../doctors/doctorsApi';
import { formatSafeStat } from '../stats/formatSafeStat';
import {
  extractApiError,
  fetchWithAuth,
  switchAccountMode,
  unwrapApiData,
  type AuthSession,
} from '../auth/authSession';

const AdminWorkspace = lazy(() =>
  import('../admin/AdminWorkspace').then((m) => ({ default: m.AdminWorkspace })),
);
const DoctorWorkspace = lazy(() =>
  import('../doctors/DoctorWorkspace').then((m) => ({ default: m.DoctorWorkspace })),
);
const StaffWorkspace = lazy(() =>
  import('../staff/StaffWorkspace').then((m) => ({ default: m.StaffWorkspace })),
);

export interface DashboardPageProps {
  session: AuthSession;
  avatarUrl: string | null;
  uploadingAvatar: boolean;
  avatarError: string | null;
  onUploadAvatar: (file: File) => Promise<void>;
  onDeleteAvatar: () => Promise<void>;
  onSignOut: () => void;
  onBrowseDoctors: () => void;
}

type PatientTab = 'appointments' | 'records' | 'labs' | 'prescriptions' | 'invoices' | 'alerts';
type EmployeeWorkspaceId = 'admin' | 'doctor' | 'staff';

interface ContactProfile {
  fullName?: string;
  firstName?: string;
  lastName?: string;
  username?: string;
  email?: string;
  street?: string;
  city?: string;
  governorate?: string;
  phoneNumbers?: string[];
}

interface PatientSummary {
  appointments: Array<Record<string, unknown>>;
  records: Array<Record<string, unknown>>;
  labs: Array<Record<string, unknown>>;
  prescriptions: Array<Record<string, unknown>>;
  invoices: Array<Record<string, unknown>>;
  alerts: Array<Record<string, unknown>>;
}

interface SavedCard {
  id: string;
  holderName: string;
  brand: string;
  last4: string;
  expiry: string;
}

function getCardsCacheKey(nationalId: string): string {
  return `meditrack:payment_cards:v1:${nationalId || 'me'}`;
}

function readSavedCards(nationalId: string): SavedCard[] {
  try {
    const raw = window.localStorage.getItem(getCardsCacheKey(nationalId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as SavedCard[]) : [];
  } catch {
    return [];
  }
}

function writeSavedCards(nationalId: string, cards: SavedCard[]): void {
  try {
    window.localStorage.setItem(getCardsCacheKey(nationalId), JSON.stringify(cards));
  } catch {
    // Ignore storage errors
  }
}

function passesLuhn(digits: string): boolean {
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let d = Number(digits[i]);
    if (shouldDouble) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

function isValidExpiry(mmYy: string): boolean {
  const m = /^(\d{2})\/(\d{2})$/.exec(mmYy.trim());
  if (!m) return false;
  const month = Number(m[1]);
  const year = 2000 + Number(m[2]);
  if (month < 1 || month > 12) return false;
  const now = new Date();
  const curYear = now.getFullYear();
  const curMonth = now.getMonth() + 1;
  return year > curYear || (year === curYear && month >= curMonth);
}

function getProfileCacheKey(nationalId: string): string {
  return `meditrack:profile_cache:v1:${nationalId || 'me'}`;
}

function readCachedProfile(nationalId: string): ContactProfile {
  try {
    const raw = window.localStorage.getItem(getProfileCacheKey(nationalId));
    if (!raw) return {};
    return JSON.parse(raw) as ContactProfile;
  } catch {
    return {};
  }
}

function writeCachedProfile(nationalId: string, profile: ContactProfile): void {
  try {
    window.localStorage.setItem(getProfileCacheKey(nationalId), JSON.stringify(profile));
  } catch {
    // Ignore storage errors
  }
}

function getAppointmentStatus(appt: Record<string, unknown>): string {
  return String(appt.apptStatus ?? appt.status ?? 'Scheduled');
}

function AppointmentDoctorAvatar({
  doctorNationalId,
  doctorName,
  publicDoctors,
  session,
}: {
  doctorNationalId: string;
  doctorName: string;
  publicDoctors: PublicDoctor[];
  session: AuthSession;
}) {
  const matched = publicDoctors.find((d) => d.nationalId === doctorNationalId);
  const photoSrc = useDoctorPhoto(
    doctorNationalId || undefined,
    Boolean(matched?.hasCustomPicture),
    matched?.photoUrl,
    session,
  );
  return (
    <img
      src={photoSrc ?? '/default-doctor.svg'}
      alt={doctorName}
      className="h-12 w-12 rounded-full border border-[var(--border-subtle)] object-cover"
    />
  );
}

export function DashboardPage({
  session,
  avatarUrl,
  uploadingAvatar,
  avatarError,
  onUploadAvatar,
  onDeleteAvatar,
  onSignOut,
  onBrowseDoctors,
}: DashboardPageProps) {
  const isPatient = session.loginAs === 'Patient';
  const hasAdminRole = !isPatient && session.roles.includes('Admin');
  const hasDoctorRole = !isPatient && session.roles.includes('Doctor');
  const hasStaffRole = !isPatient && session.roles.includes('Staff');
  const useProfileMeEndpoint = hasAdminRole || hasStaffRole;
  const isDoctorOnly = !isPatient && hasDoctorRole && !useProfileMeEndpoint;

  const availableWorkspaces: EmployeeWorkspaceId[] = [
    ...(hasAdminRole ? (['admin'] as const) : []),
    ...(hasDoctorRole ? (['doctor'] as const) : []),
    ...(hasStaffRole ? (['staff'] as const) : []),
  ];
  const [selectedWorkspace, setSelectedWorkspace] = useState<EmployeeWorkspaceId>(
    () => availableWorkspaces[0] ?? 'admin',
  );
  const effectiveWorkspace: EmployeeWorkspaceId | null = availableWorkspaces.includes(
    selectedWorkspace,
  )
    ? selectedWorkspace
    : (availableWorkspaces[0] ?? null);

  const [switchingMode, setSwitchingMode] = useState(false);
  const [modeSwitchErr, setModeSwitchErr] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<PatientTab>('appointments');
  const [patientSummary, setPatientSummary] = useState<PatientSummary | null>(null);
  const [patientReloadTick, setPatientReloadTick] = useState(0);
  const [loading, setLoading] = useState(true);

  const [publicDoctors, setPublicDoctors] = useState<PublicDoctor[]>([]);
  const [selectedDoctor, setSelectedDoctor] = useState<PublicDoctor | null>(null);
  const [selectedAppointment, setSelectedAppointment] = useState<Record<string, unknown> | null>(
    null,
  );
  const [cancellingAppt, setCancellingAppt] = useState(false);
  const [apptActionErr, setApptActionErr] = useState<string | null>(null);
  const [selectedPrescription, setSelectedPrescription] = useState<Record<string, unknown> | null>(
    null,
  );
  const [selectedInvoice, setSelectedInvoice] = useState<Record<string, unknown> | null>(null);
  const [savedCards, setSavedCards] = useState<SavedCard[]>(() =>
    readSavedCards(session.nationalId),
  );
  const [selectedCardId, setSelectedCardId] = useState<string>(
    () => readSavedCards(session.nationalId)[0]?.id ?? '',
  );
  const [showAddCardModal, setShowAddCardModal] = useState(false);
  const [cardHolder, setCardHolder] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [cardErrors, setCardErrors] = useState<{
    holder?: string;
    number?: string;
    expiry?: string;
    cvc?: string;
  }>({});
  const [payingInvoice, setPayingInvoice] = useState(false);
  const [invoicePayMsg, setInvoicePayMsg] = useState<string | null>(null);
  const [invoicePayErr, setInvoicePayErr] = useState<string | null>(null);

  const [showEditModal, setShowEditModal] = useState(false);
  const [profile, setProfile] = useState<ContactProfile>(() =>
    readCachedProfile(session.nationalId),
  );
  const [firstName, setFirstName] = useState(() => profile.firstName ?? '');
  const [lastName, setLastName] = useState(() => profile.lastName ?? '');
  const [username, setUsername] = useState(() =>
    profile.username ? `@${profile.username.replace(/^@/, '')}` : '',
  );
  const [email, setEmail] = useState(() => profile.email ?? '');
  const [street, setStreet] = useState(() => profile.street ?? '');
  const [city, setCity] = useState(() => profile.city ?? '');
  const [governorate, setGovernorate] = useState(() => profile.governorate ?? '');
  const [phonesText, setPhonesText] = useState(() =>
    Array.isArray(profile.phoneNumbers) ? profile.phoneNumbers.join(', ') : '',
  );

  const [fieldErrors, setFieldErrors] = useState<{
    username?: string;
    email?: string;
    street?: string;
    city?: string;
    governorate?: string;
    phone?: string;
    form?: string;
  }>({});
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurPwd, setShowCurPwd] = useState(false);
  const [showNewPwds, setShowNewPwds] = useState(false);
  const [pwdErrors, setPwdErrors] = useState<{
    current?: string;
    next?: string;
    confirm?: string;
    form?: string;
  }>({});
  const [pwdSubmitted, setPwdSubmitted] = useState(false);
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdMsg, setPwdMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const refreshPatientData = useCallback(() => {
    setPatientReloadTick((t) => t + 1);
  }, []);

  const openEditModal = () => {
    setFirstName(profile.firstName ?? '');
    setLastName(profile.lastName ?? '');
    setUsername(profile.username ? `@${profile.username.replace(/^@/, '')}` : '');
    setEmail(profile.email ?? '');
    setStreet(profile.street ?? '');
    setCity(profile.city ?? '');
    setGovernorate(profile.governorate ?? '');
    setPhonesText(Array.isArray(profile.phoneNumbers) ? profile.phoneNumbers.join(', ') : '');
    setProfileMsg(null);
    setFieldErrors({});
    setPwdMsg(null);
    setPwdErrors({});
    setPwdSubmitted(false);
    setShowPasswordForm(false);
    setShowEditModal(true);
  };

  const handleAvatarUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await onUploadAvatar(file);
  };

  const handleSwitchMode = async () => {
    if (switchingMode) return;
    setSwitchingMode(true);
    setModeSwitchErr(null);
    const targetMode = isPatient ? 'Employee' : 'Patient';
    const result = await switchAccountMode(targetMode);
    setSwitchingMode(false);
    if (!result.ok) {
      setModeSwitchErr(result.message);
    }
  };

  useEffect(() => {
    const controller = new AbortController();

    void (async () => {
      try {
        const profileEndpoint = isPatient
          ? '/api/v1/patient/profile/contact'
          : isDoctorOnly
            ? '/api/v1/doctor/profile'
            : '/api/v1/profile/me';

        const profileRes = await fetchWithAuth(
          profileEndpoint,
          { signal: controller.signal },
          session.accessToken,
        );
        if (profileRes.ok && !controller.signal.aborted) {
          const p = unwrapApiData<ContactProfile>(await profileRes.json());
          setProfile(p);
          writeCachedProfile(session.nationalId, p);
          setFirstName(p.firstName ?? '');
          setLastName(p.lastName ?? '');
          setUsername(p.username ? `@${p.username.replace(/^@/, '')}` : '');
          setEmail(p.email ?? '');
          setStreet(p.street ?? '');
          setCity(p.city ?? '');
          setGovernorate(p.governorate ?? '');
          setPhonesText(Array.isArray(p.phoneNumbers) ? p.phoneNumbers.join(', ') : '');
        }

        if (isPatient) {
          const [apRes, recRes, labRes, rxRes, invRes, alRes, docRes] = await Promise.all([
            fetchWithAuth('/api/v1/patient/appointments', { signal: controller.signal }, session.accessToken),
            fetchWithAuth('/api/v1/patient/medical-records', { signal: controller.signal }, session.accessToken),
            fetchWithAuth('/api/v1/patient/test-orders', { signal: controller.signal }, session.accessToken),
            fetchWithAuth('/api/v1/patient/prescriptions', { signal: controller.signal }, session.accessToken),
            fetchWithAuth('/api/v1/patient/invoices', { signal: controller.signal }, session.accessToken),
            fetchWithAuth('/api/v1/patient/alerts', { signal: controller.signal }, session.accessToken),
            fetch('/api/v1/public/doctors', { signal: controller.signal }),
          ]);
          const ap = apRes.ok ? ((await apRes.json()) as Array<Record<string, unknown>>) : [];
          const rec = recRes.ok ? ((await recRes.json()) as Array<Record<string, unknown>>) : [];
          const lab = labRes.ok ? ((await labRes.json()) as Array<Record<string, unknown>>) : [];
          const rx = rxRes.ok ? ((await rxRes.json()) as Array<Record<string, unknown>>) : [];
          const inv = invRes.ok ? ((await invRes.json()) as Array<Record<string, unknown>>) : [];
          const al = alRes.ok ? ((await alRes.json()) as Array<Record<string, unknown>>) : [];
          const docs = docRes.ok ? ((await docRes.json()) as PublicDoctor[]) : [];

          if (!controller.signal.aborted) {
            setPatientSummary({
              appointments: Array.isArray(ap) ? ap : [],
              records: Array.isArray(rec) ? rec : [],
              labs: Array.isArray(lab) ? lab : [],
              prescriptions: Array.isArray(rx) ? rx : [],
              invoices: Array.isArray(inv) ? inv : [],
              alerts: Array.isArray(al) ? al : [],
            });
            setPublicDoctors(Array.isArray(docs) ? docs : []);
          }
        }
      } catch {
        // Keep cached fallback
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, [isDoctorOnly, isPatient, patientReloadTick, session.accessToken, session.nationalId]);

  const openDoctorFromAppointment = (appt: Record<string, unknown>) => {
    const docId = String(appt.doctorNationalId ?? '');
    const docName = String(appt.doctorName ?? 'Specialist');
    const found =
      publicDoctors.find((d) => d.nationalId === docId) ||
      publicDoctors.find((d) => d.fullName.toLowerCase() === docName.toLowerCase());

    setSelectedAppointment(null);
    setSelectedDoctor(
      found ?? {
        nationalId: docId || 'doctor',
        fullName: docName,
        specialization: String(appt.specialization ?? 'Specialist'),
        consultationFee: typeof appt.consultationFee === 'number' ? appt.consultationFee : 0,
        deptId: null,
        deptName: typeof appt.deptName === 'string' ? appt.deptName : null,
        building: null,
        floor: null,
        departmentPhone: null,
        hasCustomPicture: false,
      },
    );
  };

  const handleCancelPatientAppointment = async (appointmentId: number) => {
    if (cancellingAppt) return;
    setCancellingAppt(true);
    setApptActionErr(null);
    try {
      const res = await fetchWithAuth(
        `/api/v1/patient/appointments/${appointmentId}/cancel`,
        { method: 'PATCH' },
        session.accessToken,
      );
      if (res.ok) {
        setSelectedAppointment(null);
        refreshPatientData();
      } else {
        setApptActionErr(await extractApiError(res, 'Unable to cancel appointment.'));
      }
    } catch {
      setApptActionErr('Connection interrupted. Please try again.');
    } finally {
      setCancellingAppt(false);
    }
  };

  const openInvoiceDetail = async (inv: Record<string, unknown>) => {
    setInvoicePayMsg(null);
    setInvoicePayErr(null);
    setSelectedInvoice(inv);

    const invId = inv.invoiceId;
    if (!invId) return;
    try {
      const res = await fetchWithAuth(
        `/api/v1/patient/invoices/${encodeURIComponent(String(invId))}`,
        {},
        session.accessToken,
      );
      if (res.ok) {
        const detailed = unwrapApiData<Record<string, unknown>>(await res.json());
        setSelectedInvoice(detailed);
      }
    } catch {
      // Keep summary invoice data
    }
  };

  const handlePayInvoice = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice?.invoiceId || payingInvoice) return;
    const chosenCard = savedCards.find((c) => c.id === selectedCardId) ?? savedCards[0];
    if (!chosenCard) {
      setShowAddCardModal(true);
      return;
    }
    setPayingInvoice(true);
    setInvoicePayMsg(null);
    setInvoicePayErr(null);

    try {
      const res = await fetchWithAuth(
        `/api/v1/patient/invoices/${encodeURIComponent(String(selectedInvoice.invoiceId))}/pay`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ paymentMethod: 'Card' }),
        },
        session.accessToken,
      );
      if (res.ok) {
        const updated = unwrapApiData<Record<string, unknown>>(await res.json());
        setSelectedInvoice(updated);
        setPatientSummary((prev) =>
          prev
            ? {
                ...prev,
                invoices: prev.invoices.map((i) =>
                  i.invoiceId === updated.invoiceId ? updated : i,
                ),
              }
            : prev,
        );
        setInvoicePayMsg(`Paid with ${chosenCard.brand} •••• ${chosenCard.last4}.`);
      } else {
        setInvoicePayErr(await extractApiError(res, 'Unable to process payment.'));
      }
    } catch {
      setInvoicePayErr('Connection interrupted. Please try again.');
    } finally {
      setPayingInvoice(false);
    }
  };

  const handleSaveCard = (e: FormEvent) => {
    e.preventDefault();
    const digits = cardNumber.replace(/\D+/g, '');
    const nextErrs: {
      holder?: string;
      number?: string;
      expiry?: string;
      cvc?: string;
    } = {};

    if (!cardHolder.trim()) nextErrs.holder = 'Cardholder name is required';
    if (digits.length !== 16 || !passesLuhn(digits)) {
      nextErrs.number = 'Enter a valid 16-digit card number';
    }
    if (!isValidExpiry(cardExpiry)) nextErrs.expiry = 'Use valid MM/YY';
    if (!/^\d{3,4}$/.test(cardCvc.trim())) nextErrs.cvc = '3 or 4 digits';

    if (nextErrs.holder || nextErrs.number || nextErrs.expiry || nextErrs.cvc) {
      setCardErrors(nextErrs);
      return;
    }

    const brand = digits.startsWith('4')
      ? 'Visa'
      : digits.startsWith('5')
        ? 'Mastercard'
        : 'Card';
    const newCard: SavedCard = {
      id: `card-${Date.now()}`,
      holderName: cardHolder.trim(),
      brand,
      last4: digits.slice(-4),
      expiry: cardExpiry.trim(),
    };
    const nextCards = [...savedCards, newCard];
    setSavedCards(nextCards);
    writeSavedCards(session.nationalId, nextCards);
    setSelectedCardId(newCard.id);
    setCardHolder('');
    setCardNumber('');
    setCardExpiry('');
    setCardCvc('');
    setCardErrors({});
    setShowAddCardModal(false);
  };

  const handleRemoveCard = (id: string) => {
    const nextCards = savedCards.filter((c) => c.id !== id);
    setSavedCards(nextCards);
    writeSavedCards(session.nationalId, nextCards);
    if (selectedCardId === id) {
      setSelectedCardId(nextCards[0]?.id ?? '');
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (profileSaving) return;
    setProfileMsg(null);
    const nextErrors: {
      username?: string;
      email?: string;
      street?: string;
      city?: string;
      governorate?: string;
      phone?: string;
      form?: string;
    } = {};

    const trimmedEmail = email.trim();
    if (isDoctorOnly && !trimmedEmail) {
      nextErrors.email = 'Email is required';
    } else if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = 'Enter a valid email address';
    }

    const rawUsername = username.trim();
    const cleanedUsername = rawUsername.replace(/^@/, '');
    if (useProfileMeEndpoint && rawUsername) {
      if (!rawUsername.startsWith('@')) {
        nextErrors.username = 'Username must start with @';
      } else if (!/^[A-Za-z0-9_.]{3,30}$/.test(cleanedUsername)) {
        nextErrors.username = '3–30 characters: letters, numbers, _ or .';
      }
    }

    const trimmedStreet = street.trim();
    const trimmedCity = city.trim();
    const trimmedGov = governorate.trim();
    if (isDoctorOnly && !trimmedStreet) nextErrors.street = 'Street address is required';
    else if (trimmedStreet.length > 150) nextErrors.street = 'Maximum 150 characters';

    if (isDoctorOnly && !trimmedCity) nextErrors.city = 'City is required';
    else if (trimmedCity.length > 80) nextErrors.city = 'Maximum 80 characters';

    if (isDoctorOnly && !trimmedGov) nextErrors.governorate = 'Governorate is required';
    else if (trimmedGov.length > 40) nextErrors.governorate = 'Maximum 40 characters';

    const rawPhones = phonesText
      .split(',')
      .map((s) => s.replace(/\s+/g, ''))
      .filter(Boolean);

    for (const phone of rawPhones) {
      if (!isValidEgyptianPhone(phone)) {
        nextErrors.phone = 'Invalid phone number';
        break;
      }
    }

    if (Object.values(nextErrors).some(Boolean)) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setProfileSaving(true);

    const endpoint = isPatient
      ? '/api/v1/patient/profile/contact'
      : isDoctorOnly
        ? '/api/v1/doctor/profile/contact'
        : '/api/v1/profile/me/contact';

    const payload: Record<string, unknown> = isDoctorOnly
      ? {
          email: trimmedEmail,
          street: trimmedStreet,
          city: trimmedCity,
          governorate: trimmedGov,
          phoneNumbers: rawPhones,
        }
      : {
          ...(trimmedEmail ? { email: trimmedEmail } : {}),
          ...(useProfileMeEndpoint && cleanedUsername ? { username: cleanedUsername } : {}),
          ...(trimmedStreet ? { street: trimmedStreet } : {}),
          ...(trimmedCity ? { city: trimmedCity } : {}),
          ...(trimmedGov ? { governorate: trimmedGov } : {}),
          phoneNumbers: rawPhones,
        };

    try {
      const res = await fetchWithAuth(
        endpoint,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        session.accessToken,
      );

      if (res.ok) {
        const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
        const returnedProfile =
          body && typeof body === 'object' && ('nationalId' in body || 'email' in body)
            ? unwrapApiData<ContactProfile>(body)
            : null;

        const updated: ContactProfile = returnedProfile
          ? { ...profile, ...returnedProfile }
          : {
              ...profile,
              ...(trimmedEmail ? { email: trimmedEmail } : {}),
              ...(useProfileMeEndpoint && cleanedUsername ? { username: cleanedUsername } : {}),
              ...(trimmedStreet ? { street: trimmedStreet } : {}),
              ...(trimmedCity ? { city: trimmedCity } : {}),
              ...(trimmedGov ? { governorate: trimmedGov } : {}),
              phoneNumbers: rawPhones,
            };

        setProfile(updated);
        writeCachedProfile(session.nationalId, updated);
        setProfileMsg('Profile saved.');
        return;
      }

      const errorText = await extractApiError(res, 'Unable to update profile.');
      const lower = errorText.toLowerCase();
      if (res.status === 409 || lower.includes('username') || lower.includes('email')) {
        setFieldErrors({
          username: lower.includes('username') ? errorText : undefined,
          email: lower.includes('email') ? errorText : undefined,
          form: !lower.includes('username') && !lower.includes('email') ? errorText : undefined,
        });
      } else {
        setFieldErrors({ form: errorText });
      }
    } catch {
      setFieldErrors({ form: 'Connection interrupted. Please try again.' });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (pwdSaving) return;
    setPwdSubmitted(true);
    setPwdMsg(null);

    const nextErrs: {
      current?: string;
      next?: string;
      confirm?: string;
      form?: string;
    } = {};

    const rulesMet = evaluatePasswordRules(newPassword).allMet;
    const matchMet = newPassword.length > 0 && newPassword === confirmPassword;

    if (!currentPassword) {
      nextErrs.current = 'Current password is required';
    }
    if (!rulesMet) {
      nextErrs.next = 'Complete all password requirements below';
    }
    if (!matchMet) {
      nextErrs.confirm = 'Passwords do not match';
    }

    if (nextErrs.current || nextErrs.next || nextErrs.confirm) {
      setPwdErrors(nextErrs);
      return;
    }

    setPwdErrors({});
    setPwdSaving(true);

    const endpoint = isPatient
      ? '/api/v1/patient/profile/change-password'
      : isDoctorOnly
        ? '/api/v1/doctor/profile/password'
        : '/api/v1/profile/me/password';

    const method = isPatient ? 'POST' : 'PUT';

    try {
      const res = await fetchWithAuth(
        endpoint,
        {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            currentPassword,
            newPassword,
            confirmNewPassword: confirmPassword,
          }),
        },
        session.accessToken,
      );
      if (res.ok) {
        setPwdMsg('Password updated.');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setPwdSubmitted(false);
        setShowPasswordForm(false);
      } else {
        const message = await extractApiError(res, 'Current password is incorrect');
        if (message.toLowerCase().includes('current')) {
          setPwdErrors({ current: message });
        } else {
          setPwdErrors({ form: message });
        }
      }
    } catch {
      setPwdErrors({ form: 'Connection interrupted. Please try again.' });
    } finally {
      setPwdSaving(false);
    }
  };

  const displayName =
    profile.fullName ||
    [profile.firstName, profile.lastName].filter(Boolean).join(' ') ||
    (isPatient
      ? 'Patient'
      : hasAdminRole
        ? 'Administrator'
        : hasDoctorRole
          ? 'Doctor'
          : 'Staff');

  const displaySubtitle =
    profile.email ||
    (profile.username ? `@${profile.username.replace(/^@/, '')}` : session.nationalId || '');

  const workspaceLabels: Record<EmployeeWorkspaceId, string> = {
    admin: 'Admin Workspace',
    doctor: 'Doctor Workspace',
    staff: 'Staff Workspace',
  };

  return (
    <section data-testid="dashboard-page" className="mx-auto max-w-5xl space-y-8 py-4">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)]">
        <div className="flex items-center gap-4">
          <div className="group relative h-16 w-16 shrink-0">
            <img
              src={avatarUrl ?? (hasDoctorRole ? '/default-doctor.svg' : '/default-user.svg')}
              alt="Profile avatar"
              className="h-16 w-16 rounded-full border border-[var(--border-subtle)] object-cover shadow-xs"
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              aria-label="Upload profile picture"
              onChange={(e) => void handleAvatarUpload(e)}
            />
            <button
              type="button"
              disabled={uploadingAvatar || !avatarUrl}
              onClick={() => void onDeleteAvatar()}
              aria-label="Delete profile picture"
              title="Delete picture"
              className="absolute -bottom-1 -left-1 z-10 inline-flex h-6 w-6 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--status-error)] opacity-60 shadow-sm transition-all group-hover:opacity-100 hover:scale-105 hover:bg-[var(--status-error-surface)] focus-visible:opacity-100 disabled:pointer-events-none disabled:opacity-0"
            >
              <svg
                width="11"
                height="11"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 6h18" />
                <path d="M8 6V4h8v2" />
                <path d="M19 6l-1 14H6L5 6" />
              </svg>
            </button>
            <button
              type="button"
              disabled={uploadingAvatar}
              onClick={() => fileInputRef.current?.click()}
              aria-label="Edit profile picture"
              title="Upload picture"
              className="absolute -right-1 -bottom-1 z-10 inline-flex h-6 w-6 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)] opacity-60 shadow-sm transition-all group-hover:opacity-100 hover:scale-105 hover:bg-[var(--surface-subtle)] focus-visible:opacity-100 disabled:opacity-40"
            >
              <svg
                width="11"
                height="11"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
              </svg>
            </button>
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-[var(--ink-primary)]">{displayName}</h1>
              <button
                type="button"
                onClick={openEditModal}
                aria-label="Edit profile information"
                className="inline-flex h-7 items-center gap-1 rounded-full border border-[var(--border-subtle)] px-2.5 text-xs font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-subtle)]"
              >
                Edit
              </button>
            </div>
            <p className="mt-0.5 text-sm text-[var(--ink-muted)]">{displaySubtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {isPatient && (
            <button
              type="button"
              onClick={onBrowseDoctors}
              className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-sm font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
            >
              Find a Doctor
            </button>
          )}
          <button
            type="button"
            disabled={switchingMode}
            onClick={() => void handleSwitchMode()}
            className="inline-flex min-h-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--border-strong)] disabled:opacity-60"
          >
            {switchingMode
              ? 'Switching…'
              : isPatient
                ? 'Switch to Employee Mode'
                : 'Switch to Patient Mode'}
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex min-h-10 items-center justify-center rounded-full border border-[var(--border-strong)] px-5 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
          >
            Sign out
          </button>
        </div>
      </div>

      {avatarError && (
        <p
          role="alert"
          className="rounded-xl border border-[var(--status-error)] bg-[var(--status-error-surface)] px-4 py-2.5 text-xs font-medium text-[var(--status-error)]"
        >
          {avatarError}
        </p>
      )}

      {modeSwitchErr && (
        <p
          role="alert"
          className="rounded-xl border border-[var(--status-error)] bg-[var(--status-error-surface)] px-4 py-2.5 text-xs font-medium text-[var(--status-error)]"
        >
          {modeSwitchErr}
        </p>
      )}

      {!isPatient && availableWorkspaces.length > 1 && (
        <div
          role="tablist"
          aria-label="Employee role workspaces"
          className="flex flex-wrap gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-1.5"
        >
          {availableWorkspaces.map((ws) => (
            <button
              key={ws}
              type="button"
              role="tab"
              aria-selected={effectiveWorkspace === ws}
              onClick={() => setSelectedWorkspace(ws)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
                effectiveWorkspace === ws
                  ? 'bg-[var(--surface-card)] text-[var(--brand-primary)] shadow-xs'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {workspaceLabels[ws]}
            </button>
          ))}
        </div>
      )}

      {!isPatient && effectiveWorkspace && (
        <Suspense
          fallback={
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 text-sm text-[var(--ink-muted)]">
              Loading workspace…
            </div>
          }
        >
          {effectiveWorkspace === 'admin' && (
            <AdminWorkspace accessToken={session.accessToken} />
          )}
          {effectiveWorkspace === 'doctor' && (
            <DoctorWorkspace accessToken={session.accessToken} />
          )}
          {effectiveWorkspace === 'staff' && (
            <StaffWorkspace accessToken={session.accessToken} />
          )}
        </Suspense>
      )}

      {isPatient && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {(
              [
                {
                  id: 'appointments',
                  label: 'Appointments',
                  val: patientSummary?.appointments.length,
                },
                {
                  id: 'records',
                  label: 'Medical Records',
                  val: patientSummary?.records.length,
                },
                {
                  id: 'labs',
                  label: 'Lab Results',
                  val: patientSummary?.labs.length,
                },
                {
                  id: 'prescriptions',
                  label: 'Prescriptions',
                  val: patientSummary?.prescriptions.length,
                },
                {
                  id: 'invoices',
                  label: 'Invoices',
                  val: patientSummary?.invoices.length,
                },
                {
                  id: 'alerts',
                  label: 'Health Alerts',
                  val: patientSummary?.alerts.length,
                },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-2xl border p-4 text-left shadow-[var(--shadow-card)] transition-all hover:-translate-y-0.5 hover:shadow-[var(--shadow-card-hover)] ${
                    active
                      ? 'border-[var(--brand-primary)] bg-[var(--surface-tint)]'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-card)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <p className="text-xs font-semibold text-[var(--ink-muted)]">{tab.label}</p>
                  <p className="tabular-nums mt-2 text-2xl font-bold text-[var(--ink-primary)]">
                    {loading ? '…' : formatSafeStat(tab.val, 'integer').display}
                  </p>
                </button>
              );
            })}
          </div>

          {activeTab === 'appointments' && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)]">
              <h2 className="text-base font-bold text-[var(--ink-primary)]">Appointments</h2>
              {!patientSummary?.appointments.length ? (
                <p className="mt-3 text-sm text-[var(--ink-muted)]">
                  No appointments scheduled yet.
                </p>
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {patientSummary.appointments.map((appt, idx) => (
                    <li key={String(appt.appointmentId ?? idx)}>
                      <button
                        type="button"
                        onClick={() => {
                          setApptActionErr(null);
                          setSelectedAppointment(appt);
                        }}
                        className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 text-left text-sm transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]/50"
                      >
                        <div>
                          <p className="font-semibold text-[var(--ink-primary)]">
                            {String(appt.doctorName ?? 'Specialist')}
                          </p>
                          <p className="text-xs text-[var(--ink-muted)]">
                            {String(appt.reason ?? 'Outpatient consultation')}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="tabular-nums font-medium text-[var(--ink-primary)]">
                            {String(appt.appointmentDate ?? '')} ·{' '}
                            {String(appt.appointmentTime ?? '').slice(0, 5)}
                          </p>
                          <span className="text-xs font-semibold text-[var(--brand-primary)]">
                            {getAppointmentStatus(appt)} →
                          </span>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeTab === 'records' && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)]">
              <h2 className="text-base font-bold text-[var(--ink-primary)]">Medical Records</h2>
              {!patientSummary?.records.length ? (
                <p className="mt-3 text-sm text-[var(--ink-muted)]">No medical records found.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {patientSummary.records.map((rec, idx) => (
                    <li
                      key={String(rec.recordId ?? idx)}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 text-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-[var(--ink-primary)]">
                          {String(rec.diagnosis ?? 'Clinical Visit')}
                        </p>
                        <span className="tabular-nums text-xs text-[var(--ink-muted)]">
                          {String(rec.recordDate ?? '').slice(0, 10)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--ink-muted)]">
                        Dr. {String(rec.attendingDoctorName ?? 'Specialist')}
                        {rec.attendingDoctorSpecialization
                          ? ` · ${String(rec.attendingDoctorSpecialization)}`
                          : ''}
                      </p>
                      {Array.isArray(rec.symptoms) && rec.symptoms.length > 0 && (
                        <p className="mt-1 text-xs text-[var(--ink-muted)]">
                          Symptoms: {(rec.symptoms as string[]).join(', ')}
                        </p>
                      )}
                      {rec.notes != null && String(rec.notes).trim() !== '' && (
                        <p className="mt-1.5 text-xs text-[var(--ink-primary)]">
                          {String(rec.notes)}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeTab === 'labs' && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)]">
              <h2 className="text-base font-bold text-[var(--ink-primary)]">
                Diagnostic Lab Results
              </h2>
              {!patientSummary?.labs.length ? (
                <p className="mt-3 text-sm text-[var(--ink-muted)]">No lab orders found.</p>
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {patientSummary.labs.map((lab, idx) => (
                    <li
                      key={`${String(lab.recordId ?? '')}-${String(lab.orderNo ?? idx)}`}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-[var(--ink-primary)]">
                          {String(lab.testName ?? 'Diagnostic Test')}
                        </p>
                        <p className="text-xs text-[var(--ink-muted)]">
                          {String(lab.category ?? '')} · Ordered by{' '}
                          {String(lab.orderingDoctorName ?? 'Doctor')} · Normal:{' '}
                          {String(lab.normalRange ?? '—')}
                        </p>
                        {lab.resultValue != null && String(lab.resultValue).trim() !== '' && (
                          <p className="mt-1 text-xs font-semibold text-[var(--ink-primary)]">
                            Result: {String(lab.resultValue)}
                            {lab.resultNotes ? ` — ${String(lab.resultNotes)}` : ''}
                          </p>
                        )}
                      </div>
                      <span className="text-xs font-semibold text-[var(--brand-primary)]">
                        {String(lab.orderStatus ?? 'Pending')}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeTab === 'prescriptions' && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)]">
              <h2 className="text-base font-bold text-[var(--ink-primary)]">Prescriptions</h2>
              {!patientSummary?.prescriptions.length ? (
                <p className="mt-3 text-sm text-[var(--ink-muted)]">No prescriptions found.</p>
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {patientSummary.prescriptions.map((rx, idx) => (
                    <li key={String(rx.prescriptionNo ?? idx)}>
                      <button
                        type="button"
                        onClick={() => setSelectedPrescription(rx)}
                        className="flex w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 text-left text-sm transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]/50"
                      >
                        <div>
                          <p className="font-semibold text-[var(--ink-primary)]">
                            {String(rx.medicationName ?? 'Medication')}
                          </p>
                          <p className="text-xs text-[var(--ink-muted)]">
                            {String(rx.frequency ?? '')} · {String(rx.duration ?? '')}
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-[var(--brand-primary)]">
                          {String(rx.rxStatus ?? 'Active')} →
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeTab === 'invoices' && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)]">
              <h2 className="text-base font-bold text-[var(--ink-primary)]">Invoices</h2>
              {!patientSummary?.invoices.length ? (
                <p className="mt-3 text-sm text-[var(--ink-muted)]">No invoices found.</p>
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {patientSummary.invoices.map((inv, idx) => (
                    <li key={String(inv.invoiceId ?? idx)}>
                      <button
                        type="button"
                        onClick={() => void openInvoiceDetail(inv)}
                        className="flex w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 text-left text-sm transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]/50"
                      >
                        <div>
                          <p className="font-semibold text-[var(--ink-primary)]">
                            Invoice #{String(inv.invoiceId ?? idx + 1)}
                          </p>
                          <p className="text-xs text-[var(--ink-muted)]">
                            {String(inv.issueDate ?? '').slice(0, 10)}
                          </p>
                        </div>
                        <span className="tabular-nums text-xs font-semibold text-[var(--brand-primary)]">
                          {String(inv.totalAmount ?? inv.subtotal ?? '')} EGP ·{' '}
                          {String(inv.invoiceStatus ?? '')} →
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeTab === 'alerts' && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)]">
              <h2 className="text-base font-bold text-[var(--ink-primary)]">Health Alerts</h2>
              {!patientSummary?.alerts.length ? (
                <p className="mt-3 text-sm text-[var(--ink-muted)]">No active health alerts.</p>
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {patientSummary.alerts.map((al, idx) => (
                    <li
                      key={String(al.alertId ?? idx)}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 text-sm shadow-xs"
                    >
                      <p className="font-semibold text-[var(--ink-primary)]">
                        {String(al.alertType ?? 'Alert')} ({String(al.severityLevel ?? '')})
                      </p>
                      <p className="text-xs text-[var(--ink-muted)]">
                        {String(al.alertStatus ?? '')}
                        {al.heartRateBpm != null ? ` · HR: ${String(al.heartRateBpm)} bpm` : ''}
                        {al.spO2Percentage != null ? ` · SpO2: ${String(al.spO2Percentage)}%` : ''}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      {/* Appointment Detail Modal */}
      {selectedAppointment && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="appt-detail-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setSelectedAppointment(null)}
        >
          <div
            className="w-full max-w-md rounded-t-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)] sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="appt-detail-title" className="text-lg font-bold text-[var(--ink-primary)]">
                Appointment Details
              </h2>
              <button
                type="button"
                onClick={() => setSelectedAppointment(null)}
                aria-label="Close appointment details"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)]"
              >
                ✕
              </button>
            </div>

            <button
              type="button"
              onClick={() => openDoctorFromAppointment(selectedAppointment)}
              className="mt-4 flex w-full items-center gap-3 rounded-xl border border-transparent bg-[var(--surface-subtle)] p-3.5 text-left transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-tint)]/60"
            >
              <AppointmentDoctorAvatar
                doctorNationalId={String(selectedAppointment.doctorNationalId ?? '')}
                doctorName={String(selectedAppointment.doctorName ?? 'Doctor')}
                publicDoctors={publicDoctors}
                session={session}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-[var(--ink-primary)]">
                  {String(selectedAppointment.doctorName ?? 'Specialist')}
                </p>
                {selectedAppointment.specialization != null && (
                  <p className="truncate text-xs text-[var(--ink-muted)]">
                    {String(selectedAppointment.specialization)}
                  </p>
                )}
              </div>
            </button>

            <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-[var(--surface-subtle)] p-4 text-sm">
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Date</dt>
                <dd className="tabular-nums font-semibold">
                  {String(selectedAppointment.appointmentDate ?? '')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Time</dt>
                <dd className="tabular-nums font-semibold">
                  {String(selectedAppointment.appointmentTime ?? '').slice(0, 5)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Status</dt>
                <dd className="font-semibold text-[var(--brand-primary)]">
                  {getAppointmentStatus(selectedAppointment)}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-[var(--ink-muted)]">Reason</dt>
                <dd className="font-medium">
                  {String(selectedAppointment.reason ?? 'Outpatient consultation')}
                </dd>
              </div>
            </dl>

            {apptActionErr && (
              <p role="alert" className="mt-3 text-xs font-semibold text-[var(--status-error)]">
                {apptActionErr}
              </p>
            )}

            {selectedAppointment.appointmentId != null &&
              ['scheduled', 'checked-in'].includes(
                getAppointmentStatus(selectedAppointment).toLowerCase(),
              ) && (
                <div className="mt-4 flex justify-end">
                  <button
                    type="button"
                    disabled={cancellingAppt}
                    onClick={() =>
                      void handleCancelPatientAppointment(Number(selectedAppointment.appointmentId))
                    }
                    className="inline-flex min-h-9 items-center justify-center rounded-full border border-[var(--status-error)] px-4 text-xs font-semibold text-[var(--status-error)] hover:bg-[var(--status-error-surface)] disabled:opacity-60"
                  >
                    {cancellingAppt ? 'Cancelling…' : 'Cancel Appointment'}
                  </button>
                </div>
              )}
          </div>
        </div>
      )}

      {/* Prescription Detail Modal */}
      {selectedPrescription && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rx-detail-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setSelectedPrescription(null)}
        >
          <div
            className="w-full max-w-md rounded-t-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)] sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="rx-detail-title" className="text-lg font-bold text-[var(--ink-primary)]">
                {String(selectedPrescription.medicationName ?? 'Prescription Details')}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedPrescription(null)}
                aria-label="Close prescription details"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)]"
              >
                ✕
              </button>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-[var(--surface-subtle)] p-4 text-sm">
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Dosage</dt>
                <dd className="font-semibold">{String(selectedPrescription.dosage ?? '—')}</dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Frequency</dt>
                <dd className="font-semibold">{String(selectedPrescription.frequency ?? '—')}</dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Duration</dt>
                <dd className="font-semibold">{String(selectedPrescription.duration ?? '—')}</dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Quantity</dt>
                <dd className="tabular-nums font-semibold">
                  {String(selectedPrescription.quantity ?? '—')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Status</dt>
                <dd className="font-semibold text-[var(--brand-primary)]">
                  {String(selectedPrescription.rxStatus ?? 'Active')}
                </dd>
              </div>
              {(selectedPrescription.prescribingDoctorName ?? selectedPrescription.doctorName) !=
                null && (
                <div>
                  <dt className="text-xs text-[var(--ink-muted)]">Prescribed by</dt>
                  <dd className="font-semibold">
                    {String(
                      selectedPrescription.prescribingDoctorName ?? selectedPrescription.doctorName,
                    )}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      )}

      {/* Invoice Detail & Pay Modal */}
      {selectedInvoice && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="inv-detail-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setSelectedInvoice(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)] sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="inv-detail-title" className="text-lg font-bold text-[var(--ink-primary)]">
                Invoice #{String(selectedInvoice.invoiceId ?? '')}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                aria-label="Close invoice details"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)]"
              >
                ✕
              </button>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-[var(--surface-subtle)] p-4 text-sm">
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Status</dt>
                <dd className="font-semibold text-[var(--brand-primary)]">
                  {String(selectedInvoice.invoiceStatus ?? 'Pending')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Issue date</dt>
                <dd className="tabular-nums font-semibold">
                  {String(selectedInvoice.issueDate ?? '—').slice(0, 10)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Subtotal</dt>
                <dd className="tabular-nums font-semibold">
                  {String(selectedInvoice.subtotal ?? '0')} EGP
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Discount</dt>
                <dd className="tabular-nums font-semibold">
                  {String(selectedInvoice.discountAmount ?? '0')} EGP
                </dd>
              </div>
              <div className="col-span-2 border-t border-[var(--border-subtle)] pt-2">
                <dt className="text-xs text-[var(--ink-muted)]">Total Due</dt>
                <dd className="tabular-nums text-lg font-bold text-[var(--ink-primary)]">
                  {String(selectedInvoice.totalAmount ?? selectedInvoice.subtotal ?? '0')} EGP
                </dd>
              </div>
            </dl>

            {Array.isArray(selectedInvoice.lineItems) && selectedInvoice.lineItems.length > 0 && (
              <div className="mt-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  Line Items
                </h3>
                <ul className="mt-2 divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] px-3 text-sm">
                  {(selectedInvoice.lineItems as Array<Record<string, unknown>>).map(
                    (item, idx) => (
                      <li key={idx} className="flex justify-between py-2">
                        <span>
                          {String(item.description ?? item.itemName ?? 'Service')} ×{' '}
                          {String(item.quantity ?? 1)}
                        </span>
                        <span className="tabular-nums font-semibold">
                          {String(item.lineTotal ?? item.unitPrice ?? 0)} EGP
                        </span>
                      </li>
                    ),
                  )}
                </ul>
              </div>
            )}

            {invoicePayMsg && (
              <p
                role="status"
                className="mt-4 text-xs font-semibold text-[var(--status-success-ink)]"
              >
                {invoicePayMsg}
              </p>
            )}
            {invoicePayErr && (
              <p role="alert" className="mt-4 text-xs font-semibold text-[var(--status-error)]">
                {invoicePayErr}
              </p>
            )}

            {!['paid', 'settled', 'cancelled'].includes(
              String(selectedInvoice.invoiceStatus ?? '').toLowerCase(),
            ) && (
              <form
                onSubmit={(e) => void handlePayInvoice(e)}
                className="mt-5 space-y-3 border-t border-[var(--border-subtle)] pt-4"
              >
                {savedCards.length === 0 ? (
                  <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-4 text-center">
                    <p className="text-xs font-medium text-[var(--ink-muted)]">
                      No credit card saved on your account.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setCardErrors({});
                        setShowAddCardModal(true);
                      }}
                      className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-sm font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
                    >
                      Add Payment Method
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="pay-card-select" className="text-xs font-medium">
                        Select card
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setCardErrors({});
                          setShowAddCardModal(true);
                        }}
                        className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
                      >
                        + Add new card
                      </button>
                    </div>
                    <select
                      id="pay-card-select"
                      value={selectedCardId}
                      onChange={(e) => setSelectedCardId(e.target.value)}
                      className="field-input"
                    >
                      {savedCards.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.brand} •••• {c.last4} (Exp {c.expiry})
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      disabled={payingInvoice}
                      className="inline-flex min-h-10 w-full items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-sm font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)] disabled:opacity-60"
                    >
                      {payingInvoice ? 'Processing…' : 'Pay Invoice'}
                    </button>
                  </>
                )}
              </form>
            )}
          </div>
        </div>
      )}

      <DoctorProfileModal
        doctor={selectedDoctor}
        session={session}
        onClose={() => setSelectedDoctor(null)}
        onRequireLogin={() => {}}
        onAppointmentChanged={refreshPatientData}
      />

      {showEditModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-profile-modal-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setShowEditModal(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)] sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                id="edit-profile-modal-title"
                className="text-lg font-bold text-[var(--ink-primary)]"
              >
                Edit Profile
              </h2>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                aria-label="Close edit profile modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)]"
              >
                ✕
              </button>
            </div>

            <form
              noValidate
              onSubmit={(e) => void handleSaveProfile(e)}
              className="mt-4 space-y-3"
            >
              {profileMsg && (
                <p
                  role="status"
                  className="text-xs font-semibold text-[var(--status-success-ink)]"
                >
                  {profileMsg}
                </p>
              )}
              {fieldErrors.form && (
                <p role="alert" className="text-xs font-semibold text-[var(--status-error)]">
                  {fieldErrors.form}
                </p>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="prof-national-id" className="mb-1 block text-xs font-medium">
                    National ID
                  </label>
                  <input
                    id="prof-national-id"
                    type="text"
                    value={session.nationalId || ''}
                    disabled
                    readOnly
                    className="field-input cursor-not-allowed bg-[var(--surface-subtle)] opacity-65"
                  />
                </div>
                <div>
                  <label htmlFor="prof-email" className="mb-1 block text-xs font-medium">
                    Email
                  </label>
                  <input
                    id="prof-email"
                    type="email"
                    value={email}
                    placeholder="name@example.com"
                    aria-invalid={fieldErrors.email ? 'true' : 'false'}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) {
                        setFieldErrors((prev) => ({ ...prev, email: undefined }));
                      }
                    }}
                    className="field-input"
                  />
                  {fieldErrors.email && (
                    <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="prof-first" className="mb-1 block text-xs font-medium">
                    First name
                  </label>
                  <input
                    id="prof-first"
                    type="text"
                    value={firstName}
                    disabled
                    readOnly
                    className="field-input cursor-not-allowed bg-[var(--surface-subtle)] opacity-65"
                  />
                </div>
                <div>
                  <label htmlFor="prof-last" className="mb-1 block text-xs font-medium">
                    Last name
                  </label>
                  <input
                    id="prof-last"
                    type="text"
                    value={lastName}
                    disabled
                    readOnly
                    className="field-input cursor-not-allowed bg-[var(--surface-subtle)] opacity-65"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="prof-username" className="mb-1 block text-xs font-medium">
                  Username
                </label>
                <input
                  id="prof-username"
                  type="text"
                  value={username}
                  disabled={!useProfileMeEndpoint}
                  readOnly={!useProfileMeEndpoint}
                  placeholder="@username"
                  aria-invalid={fieldErrors.username ? 'true' : 'false'}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (fieldErrors.username) {
                      setFieldErrors((prev) => ({ ...prev, username: undefined }));
                    }
                  }}
                  className={
                    useProfileMeEndpoint
                      ? 'field-input'
                      : 'field-input cursor-not-allowed bg-[var(--surface-subtle)] opacity-65'
                  }
                />
                {fieldErrors.username && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                    {fieldErrors.username}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="prof-street" className="mb-1 block text-xs font-medium">
                  Street address
                </label>
                <input
                  id="prof-street"
                  type="text"
                  maxLength={150}
                  value={street}
                  placeholder="Street address"
                  aria-invalid={fieldErrors.street ? 'true' : 'false'}
                  onChange={(e) => {
                    setStreet(e.target.value);
                    if (fieldErrors.street) {
                      setFieldErrors((prev) => ({ ...prev, street: undefined }));
                    }
                  }}
                  className="field-input"
                />
                {fieldErrors.street && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                    {fieldErrors.street}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="prof-city" className="mb-1 block text-xs font-medium">
                    City
                  </label>
                  <input
                    id="prof-city"
                    type="text"
                    maxLength={80}
                    value={city}
                    placeholder="City"
                    aria-invalid={fieldErrors.city ? 'true' : 'false'}
                    onChange={(e) => {
                      setCity(e.target.value);
                      if (fieldErrors.city) {
                        setFieldErrors((prev) => ({ ...prev, city: undefined }));
                      }
                    }}
                    className="field-input"
                  />
                  {fieldErrors.city && (
                    <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                      {fieldErrors.city}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="prof-gov" className="mb-1 block text-xs font-medium">
                    Governorate
                  </label>
                  <input
                    id="prof-gov"
                    type="text"
                    maxLength={40}
                    value={governorate}
                    placeholder="Governorate"
                    aria-invalid={fieldErrors.governorate ? 'true' : 'false'}
                    onChange={(e) => {
                      setGovernorate(e.target.value);
                      if (fieldErrors.governorate) {
                        setFieldErrors((prev) => ({ ...prev, governorate: undefined }));
                      }
                    }}
                    className="field-input"
                  />
                  {fieldErrors.governorate && (
                    <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                      {fieldErrors.governorate}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="prof-phone" className="mb-1 block text-xs font-medium">
                  Phone numbers
                </label>
                <input
                  id="prof-phone"
                  type="text"
                  value={phonesText}
                  placeholder="01012345678, +201112345678"
                  aria-invalid={fieldErrors.phone ? 'true' : 'false'}
                  onChange={(e) => {
                    setPhonesText(e.target.value);
                    if (fieldErrors.phone) {
                      setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                    }
                  }}
                  className="field-input"
                />
                {fieldErrors.phone && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                    {fieldErrors.phone}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowPasswordForm((v) => {
                      const next = !v;
                      if (!next) {
                        setCurrentPassword('');
                        setNewPassword('');
                        setConfirmPassword('');
                        setPwdSubmitted(false);
                      }
                      return next;
                    });
                    setPwdErrors({});
                    setPwdMsg(null);
                  }}
                  className="inline-flex min-h-9 items-center justify-center rounded-full border border-[var(--border-strong)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
                >
                  {showPasswordForm ? 'Hide Password' : 'Change Password'}
                </button>
                <button
                  type="submit"
                  disabled={profileSaving}
                  className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-sm font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)] disabled:opacity-60"
                >
                  {profileSaving ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </form>

            {pwdMsg && (
              <p
                role="status"
                className="mt-3 text-xs font-semibold text-[var(--status-success-ink)]"
              >
                {pwdMsg}
              </p>
            )}

            {showPasswordForm && (
              <form
                noValidate
                onSubmit={(e) => void handleChangePassword(e)}
                className="mt-5 space-y-3 border-t border-[var(--border-subtle)] pt-4"
              >
                <h3 className="text-sm font-bold text-[var(--ink-primary)]">Change Password</h3>
                {pwdErrors.form && (
                  <p role="alert" className="text-xs font-semibold text-[var(--status-error)]">
                    {pwdErrors.form}
                  </p>
                )}
                <div>
                  <label htmlFor="pwd-cur" className="mb-1 block text-xs font-medium">
                    Current password
                  </label>
                  <div className="relative">
                    <input
                      id="pwd-cur"
                      type={showCurPwd ? 'text' : 'password'}
                      value={currentPassword}
                      aria-invalid={pwdErrors.current ? 'true' : 'false'}
                      onChange={(e) => {
                        setCurrentPassword(e.target.value);
                        if (pwdErrors.current) {
                          setPwdErrors((prev) => ({ ...prev, current: undefined }));
                        }
                      }}
                      className="field-input pr-10"
                    />
                    <PasswordToggleButton
                      visible={showCurPwd}
                      onToggle={() => setShowCurPwd((v) => !v)}
                    />
                  </div>
                  {pwdErrors.current && (
                    <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                      {pwdErrors.current}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="pwd-new" className="mb-1 block text-xs font-medium">
                    New password
                  </label>
                  <div className="relative">
                    <input
                      id="pwd-new"
                      type={showNewPwds ? 'text' : 'password'}
                      value={newPassword}
                      aria-invalid={pwdErrors.next ? 'true' : 'false'}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        if (pwdErrors.next) {
                          setPwdErrors((prev) => ({ ...prev, next: undefined }));
                        }
                      }}
                      className="field-input pr-10"
                    />
                    <PasswordToggleButton
                      visible={showNewPwds}
                      onToggle={() => setShowNewPwds((v) => !v)}
                    />
                  </div>
                  {pwdErrors.next && (
                    <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                      {pwdErrors.next}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="pwd-confirm" className="mb-1 block text-xs font-medium">
                    Confirm new password
                  </label>
                  <input
                    id="pwd-confirm"
                    type={showNewPwds ? 'text' : 'password'}
                    value={confirmPassword}
                    aria-invalid={pwdErrors.confirm ? 'true' : 'false'}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (pwdErrors.confirm) {
                        setPwdErrors((prev) => ({ ...prev, confirm: undefined }));
                      }
                    }}
                    className="field-input"
                  />
                  <PasswordChecklist
                    password={newPassword}
                    confirmPassword={confirmPassword}
                    showError={pwdSubmitted}
                  />
                  {pwdErrors.confirm && pwdErrors.confirm.trim() && (
                    <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                      {pwdErrors.confirm}
                    </p>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={pwdSaving}
                  className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-sm font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)] disabled:opacity-60"
                >
                  {pwdSaving ? 'Updating…' : 'Update Password'}
                </button>
              </form>
            )}

            {isPatient && (
              <div className="mt-5 space-y-3 border-t border-[var(--border-subtle)] pt-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[var(--ink-primary)]">Payment Methods</h3>
                  <button
                    type="button"
                    onClick={() => {
                      setCardErrors({});
                      setShowAddCardModal(true);
                    }}
                    className="inline-flex min-h-8 items-center justify-center rounded-full border border-[var(--border-strong)] px-3 text-xs font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-subtle)]"
                  >
                    + Add Card
                  </button>
                </div>
                {savedCards.length === 0 ? (
                  <p className="text-xs text-[var(--ink-muted)]">No saved credit cards.</p>
                ) : (
                  <ul className="space-y-2">
                    {savedCards.map((c) => (
                      <li
                        key={c.id}
                        className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-[var(--ink-primary)]">
                            {c.brand} •••• {c.last4}
                          </p>
                          <p className="text-[var(--ink-muted)]">
                            {c.holderName} · Exp {c.expiry}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveCard(c.id)}
                          className="font-semibold text-[var(--status-error)] hover:underline"
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {showAddCardModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-card-modal-title"
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setShowAddCardModal(false)}
        >
          <div
            className="w-full max-w-md rounded-t-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)] sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="add-card-modal-title" className="text-lg font-bold text-[var(--ink-primary)]">
                Add Payment Method
              </h2>
              <button
                type="button"
                onClick={() => setShowAddCardModal(false)}
                aria-label="Close add card modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)]"
              >
                ✕
              </button>
            </div>

            <form noValidate onSubmit={handleSaveCard} className="mt-4 space-y-3">
              <div>
                <label htmlFor="card-holder" className="mb-1 block text-xs font-medium">
                  Cardholder name
                </label>
                <input
                  id="card-holder"
                  type="text"
                  value={cardHolder}
                  placeholder="Name on card"
                  aria-invalid={cardErrors.holder ? 'true' : 'false'}
                  onChange={(e) => {
                    setCardHolder(e.target.value);
                    if (cardErrors.holder) setCardErrors((p) => ({ ...p, holder: undefined }));
                  }}
                  className="field-input"
                />
                {cardErrors.holder && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                    {cardErrors.holder}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="card-number" className="mb-1 block text-xs font-medium">
                  Card number
                </label>
                <input
                  id="card-number"
                  type="text"
                  inputMode="numeric"
                  maxLength={19}
                  value={cardNumber}
                  placeholder="1234 5678 9012 3456"
                  aria-invalid={cardErrors.number ? 'true' : 'false'}
                  onChange={(e) => {
                    setCardNumber(e.target.value);
                    if (cardErrors.number) setCardErrors((p) => ({ ...p, number: undefined }));
                  }}
                  className="field-input tabular-nums"
                />
                {cardErrors.number && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                    {cardErrors.number}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="card-expiry" className="mb-1 block text-xs font-medium">
                    Expiry (MM/YY)
                  </label>
                  <input
                    id="card-expiry"
                    type="text"
                    maxLength={5}
                    value={cardExpiry}
                    placeholder="08/28"
                    aria-invalid={cardErrors.expiry ? 'true' : 'false'}
                    onChange={(e) => {
                      setCardExpiry(e.target.value);
                      if (cardErrors.expiry) setCardErrors((p) => ({ ...p, expiry: undefined }));
                    }}
                    className="field-input tabular-nums"
                  />
                  {cardErrors.expiry && (
                    <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                      {cardErrors.expiry}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="card-cvc" className="mb-1 block text-xs font-medium">
                    CVC
                  </label>
                  <input
                    id="card-cvc"
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={cardCvc}
                    placeholder="123"
                    aria-invalid={cardErrors.cvc ? 'true' : 'false'}
                    onChange={(e) => {
                      setCardCvc(e.target.value);
                      if (cardErrors.cvc) setCardErrors((p) => ({ ...p, cvc: undefined }));
                    }}
                    className="field-input tabular-nums"
                  />
                  {cardErrors.cvc && (
                    <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                      {cardErrors.cvc}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="submit"
                className="mt-2 inline-flex min-h-10 w-full items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-sm font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
              >
                Save Card
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

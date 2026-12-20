import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { extractApiError, fetchWithAuth, unwrapApiData } from '../auth/authSession';
import { CURRENCY_FMT, type InsuranceCompanyDto, type PagedResponse } from './adminTypes';

export function AdminInsuranceSection({ accessToken }: { accessToken: string }) {
  const [companies, setCompanies] = useState<InsuranceCompanyDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [search, setSearch] = useState('');
  const [policyFilter, setPolicyFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Create / Edit modal
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [fCompanyId, setFCompanyId] = useState('');
  const [fCompanyName, setFCompanyName] = useState('');
  const [fAddress, setFAddress] = useState('');
  const [fEmail, setFEmail] = useState('');
  const [fPhoneNo, setFPhoneNo] = useState('');
  const [fPolicyType, setFPolicyType] = useState('');
  const [fDiscount, setFDiscount] = useState('10');
  const [fCoverageLimit, setFCoverageLimit] = useState('50000');
  const [saving, setSaving] = useState(false);
  const [modalErr, setModalErr] = useState<string | null>(null);

  const triggerReload = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    void (async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          Page: String(page),
          PageSize: String(pageSize),
        });
        if (search.trim()) params.set('Search', search.trim());
        if (policyFilter.trim()) params.set('PolicyType', policyFilter.trim());

        const res = await fetchWithAuth(
          `/api/v1/insurance-companies?${params.toString()}`,
          { signal: controller.signal },
          accessToken,
        );
        if (!res.ok) {
          if (!controller.signal.aborted) {
            setErr(await extractApiError(res, `Failed to load insurance partners (HTTP ${res.status}).`));
          }
          return;
        }
        const data = unwrapApiData<PagedResponse<InsuranceCompanyDto>>(await res.json());
        if (!controller.signal.aborted) {
          setCompanies(Array.isArray(data.items) ? data.items : []);
          setTotalCount(typeof data.totalCount === 'number' ? data.totalCount : 0);
          setErr(null);
        }
      } catch {
        if (!controller.signal.aborted) {
          setErr('Connection interrupted while loading insurance partners.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, [accessToken, page, search, policyFilter, reloadTick]);

  const openCreateModal = () => {
    setModalMode('create');
    setEditingId(null);
    setFCompanyId('');
    setFCompanyName('');
    setFAddress('');
    setFEmail('');
    setFPhoneNo('');
    setFPolicyType('');
    setFDiscount('10');
    setFCoverageLimit('50000');
    setModalErr(null);
  };

  const openEditModal = (c: InsuranceCompanyDto) => {
    setModalMode('edit');
    setEditingId(c.companyId);
    setFCompanyId(c.companyId);
    setFCompanyName(c.companyName);
    setFAddress(c.address);
    setFEmail(c.email);
    setFPhoneNo(c.phoneNo);
    setFPolicyType(c.policyType);
    setFDiscount(String(c.discountPercentage));
    setFCoverageLimit(String(c.coverageLimit));
    setModalErr(null);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!modalMode || saving) return;
    setModalErr(null);
    setMsg(null);

    if (
      !fCompanyName.trim() ||
      !fAddress.trim() ||
      !fEmail.trim() ||
      !fPhoneNo.trim() ||
      !fPolicyType.trim()
    ) {
      setModalErr('Company name, address, email, phone number, and policy type are required.');
      return;
    }

    const discount = Number(fDiscount);
    const limit = Number(fCoverageLimit);
    if (!Number.isFinite(discount) || discount < 0 || discount > 100) {
      setModalErr('Discount percentage must be between 0 and 100.');
      return;
    }
    if (!Number.isFinite(limit) || limit < 0) {
      setModalErr('Coverage limit must be 0 or greater.');
      return;
    }

    setSaving(true);
    try {
      const isCreate = modalMode === 'create';
      const url = isCreate
        ? '/api/v1/insurance-companies'
        : `/api/v1/insurance-companies/${encodeURIComponent(editingId!)}`;

      const bodyPayload: Record<string, unknown> = {
        companyName: fCompanyName.trim(),
        address: fAddress.trim(),
        email: fEmail.trim(),
        phoneNo: fPhoneNo.trim(),
        policyType: fPolicyType.trim(),
        discountPercentage: discount,
        coverageLimit: limit,
      };
      if (isCreate && fCompanyId.trim()) {
        bodyPayload.companyId = fCompanyId.trim();
      }

      const res = await fetchWithAuth(
        url,
        {
          method: isCreate ? 'POST' : 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(bodyPayload),
        },
        accessToken,
      );

      if (res.ok) {
        const saved = unwrapApiData<InsuranceCompanyDto>(await res.json());
        setModalMode(null);
        setMsg(
          isCreate
            ? `Insurance company "${saved.companyName}" added.`
            : `Insurance company "${saved.companyName}" updated.`,
        );
        triggerReload();
      } else {
        setModalErr(await extractApiError(res, `Unable to save insurance partner (HTTP ${res.status}).`));
      }
    } catch {
      setModalErr('Connection interrupted while saving insurance partner.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (c: InsuranceCompanyDto) => {
    if (!window.confirm(`Delete insurance partner "${c.companyName}" (${c.companyId})?`)) {
      return;
    }
    setMsg(null);
    setErr(null);
    try {
      const res = await fetchWithAuth(
        `/api/v1/insurance-companies/${encodeURIComponent(c.companyId)}`,
        { method: 'DELETE' },
        accessToken,
      );
      if (res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        setMsg(body.message || 'Insurance company deleted.');
        triggerReload();
      } else {
        setErr(await extractApiError(res, `Unable to delete insurance partner (HTTP ${res.status}).`));
      }
    } catch {
      setErr('Connection interrupted while deleting insurance partner.');
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            aria-label="Search insurance partners"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search name, ID, email, phone…"
            className="field-input w-56"
          />
          <input
            type="text"
            aria-label="Filter by policy type"
            value={policyFilter}
            onChange={(e) => {
              setPage(1);
              setPolicyFilter(e.target.value);
            }}
            placeholder="Exact policy type (e.g. Gold)"
            className="field-input w-48"
          />
          <button
            type="button"
            onClick={triggerReload}
            className="inline-flex min-h-10 items-center justify-center rounded-full border border-[var(--border-strong)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
          >
            Refresh
          </button>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
        >
          + Add Insurance Partner
        </button>
      </div>

      {msg && (
        <p role="status" className="rounded-xl bg-[var(--surface-tint)] px-4 py-2 text-xs font-semibold text-[var(--status-success-ink)]">
          {msg}
        </p>
      )}
      {err && (
        <p role="alert" className="rounded-xl border border-[var(--status-error)] bg-[var(--status-error-surface)] px-4 py-2 text-xs font-semibold text-[var(--status-error)]">
          {err}
        </p>
      )}

      <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[var(--shadow-card)]">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-xs font-semibold text-[var(--ink-muted)]">
            <tr>
              <th className="px-4 py-3">Partner</th>
              <th className="px-4 py-3">Contact &amp; Address</th>
              <th className="px-4 py-3">Policy</th>
              <th className="px-4 py-3 text-right">Discount</th>
              <th className="px-4 py-3 text-right">Coverage Limit</th>
              <th className="px-4 py-3 text-right">Usage</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-xs text-[var(--ink-muted)]">
                  Loading insurance partners…
                </td>
              </tr>
            ) : companies.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-xs text-[var(--ink-muted)]">
                  No insurance partners found.
                </td>
              </tr>
            ) : (
              companies.map((c) => (
                <tr key={c.companyId} className="hover:bg-[var(--surface-subtle)]/30">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[var(--ink-primary)]">{c.companyName}</p>
                    <p className="text-xs text-[var(--ink-muted)]">{c.companyId}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <p className="text-[var(--ink-primary)]">
                      {c.phoneNo} · {c.email}
                    </p>
                    <p className="text-[var(--ink-muted)]">{c.address}</p>
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-[var(--brand-primary)]">
                    {c.policyType}
                  </td>
                  <td className="tabular-nums px-4 py-3 text-right text-xs font-semibold text-[var(--ink-primary)]">
                    {CURRENCY_FMT.format(c.discountPercentage)}%
                  </td>
                  <td className="tabular-nums px-4 py-3 text-right text-xs font-semibold text-[var(--ink-primary)]">
                    EGP {CURRENCY_FMT.format(c.coverageLimit)}
                  </td>
                  <td className="tabular-nums px-4 py-3 text-right text-xs text-[var(--ink-muted)]">
                    {c.enrolledPatientsCount} pts · {c.invoicesCount} inv
                  </td>
                  <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEditModal(c)}
                      className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(c)}
                      className="text-xs font-semibold text-[var(--status-error)] hover:underline"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalCount > 0 && (
        <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
          <span>
            Showing {companies.length} of {totalCount} insurance partners (Page {page} of {totalPages})
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-full border border-[var(--border-strong)] px-3 py-1 font-semibold text-[var(--ink-primary)] disabled:opacity-40"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-full border border-[var(--border-strong)] px-3 py-1 font-semibold text-[var(--ink-primary)] disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {modalMode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ins-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setModalMode(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="ins-modal-title" className="text-lg font-bold text-[var(--ink-primary)]">
              {modalMode === 'create' ? 'Add Insurance Partner' : `Edit Partner ${editingId}`}
            </h2>
            <form noValidate onSubmit={(e) => void handleSave(e)} className="mt-4 space-y-3">
              {modalErr && (
                <p role="alert" className="text-xs font-semibold text-[var(--status-error)]">
                  {modalErr}
                </p>
              )}
              {modalMode === 'create' && (
                <div>
                  <label htmlFor="ins-id" className="mb-1 block text-xs font-medium">
                    Company ID (optional, auto-generated if blank)
                  </label>
                  <input
                    id="ins-id"
                    type="text"
                    value={fCompanyId}
                    onChange={(e) => setFCompanyId(e.target.value)}
                    placeholder="e.g. INS-AXA01"
                    className="field-input"
                  />
                </div>
              )}
              <div>
                <label htmlFor="ins-name" className="mb-1 block text-xs font-medium">
                  Company Name
                </label>
                <input
                  id="ins-name"
                  type="text"
                  value={fCompanyName}
                  onChange={(e) => setFCompanyName(e.target.value)}
                  required
                  className="field-input"
                />
              </div>
              <div>
                <label htmlFor="ins-addr" className="mb-1 block text-xs font-medium">
                  Address
                </label>
                <input
                  id="ins-addr"
                  type="text"
                  value={fAddress}
                  onChange={(e) => setFAddress(e.target.value)}
                  required
                  className="field-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ins-phone" className="mb-1 block text-xs font-medium">
                    Phone Number
                  </label>
                  <input
                    id="ins-phone"
                    type="text"
                    value={fPhoneNo}
                    onChange={(e) => setFPhoneNo(e.target.value)}
                    required
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="ins-email" className="mb-1 block text-xs font-medium">
                    Email
                  </label>
                  <input
                    id="ins-email"
                    type="email"
                    value={fEmail}
                    onChange={(e) => setFEmail(e.target.value)}
                    required
                    className="field-input"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="ins-policy" className="mb-1 block text-xs font-medium">
                    Policy Type
                  </label>
                  <input
                    id="ins-policy"
                    type="text"
                    value={fPolicyType}
                    onChange={(e) => setFPolicyType(e.target.value)}
                    placeholder="e.g. Comprehensive"
                    required
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="ins-discount" className="mb-1 block text-xs font-medium">
                    Discount (%)
                  </label>
                  <input
                    id="ins-discount"
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    value={fDiscount}
                    onChange={(e) => setFDiscount(e.target.value)}
                    required
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="ins-limit" className="mb-1 block text-xs font-medium">
                    Coverage Limit
                  </label>
                  <input
                    id="ins-limit"
                    type="number"
                    min={0}
                    step="0.01"
                    value={fCoverageLimit}
                    onChange={(e) => setFCoverageLimit(e.target.value)}
                    required
                    className="field-input"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="inline-flex min-h-9 items-center rounded-full border border-[var(--border-strong)] px-4 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex min-h-9 items-center rounded-full bg-[var(--brand-solid)] px-4 text-xs font-semibold text-[var(--brand-solid-ink)]"
                >
                  {saving ? 'Saving…' : modalMode === 'create' ? 'Add Partner' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

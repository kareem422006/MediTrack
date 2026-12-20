import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { extractApiError, fetchWithAuth, unwrapApiData } from '../auth/authSession';
import { CURRENCY_FMT, type DiagnosticTestDto, type PagedResponse } from './adminTypes';

export function AdminDiagnosticsSection({ accessToken }: { accessToken: string }) {
  const [tests, setTests] = useState<DiagnosticTestDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sampleFilter, setSampleFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Create / Edit modal
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [fTestId, setFTestId] = useState('');
  const [fTestName, setFTestName] = useState('');
  const [fCategory, setFCategory] = useState('');
  const [fSampleType, setFSampleType] = useState('');
  const [fPrice, setFPrice] = useState('0');
  const [fNormalRange, setFNormalRange] = useState('');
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
        if (categoryFilter.trim()) params.set('Category', categoryFilter.trim());
        if (sampleFilter.trim()) params.set('SampleType', sampleFilter.trim());

        const res = await fetchWithAuth(
          `/api/v1/diagnostic-tests?${params.toString()}`,
          { signal: controller.signal },
          accessToken,
        );
        if (!res.ok) {
          if (!controller.signal.aborted) {
            setErr(await extractApiError(res, `Failed to load diagnostic tests (HTTP ${res.status}).`));
          }
          return;
        }
        const data = unwrapApiData<PagedResponse<DiagnosticTestDto>>(await res.json());
        if (!controller.signal.aborted) {
          setTests(Array.isArray(data.items) ? data.items : []);
          setTotalCount(typeof data.totalCount === 'number' ? data.totalCount : 0);
          setErr(null);
        }
      } catch {
        if (!controller.signal.aborted) {
          setErr('Connection interrupted while loading diagnostic tests.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, [accessToken, page, search, categoryFilter, sampleFilter, reloadTick]);

  const openCreateModal = () => {
    setModalMode('create');
    setEditingId(null);
    setFTestId('');
    setFTestName('');
    setFCategory('');
    setFSampleType('');
    setFPrice('0');
    setFNormalRange('');
    setModalErr(null);
  };

  const openEditModal = (t: DiagnosticTestDto) => {
    setModalMode('edit');
    setEditingId(t.testId);
    setFTestId(t.testId);
    setFTestName(t.testName);
    setFCategory(t.category);
    setFSampleType(t.sampleType);
    setFPrice(String(t.price));
    setFNormalRange(t.normalRange);
    setModalErr(null);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!modalMode || saving) return;
    setModalErr(null);
    setMsg(null);

    if (!fTestName.trim() || !fCategory.trim() || !fSampleType.trim() || !fNormalRange.trim()) {
      setModalErr('Test name, category, sample type, and normal range are required.');
      return;
    }

    const priceNum = Number(fPrice);
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      setModalErr('Price must be 0 or greater.');
      return;
    }

    setSaving(true);
    try {
      const isCreate = modalMode === 'create';
      const url = isCreate
        ? '/api/v1/diagnostic-tests'
        : `/api/v1/diagnostic-tests/${encodeURIComponent(editingId!)}`;

      const bodyPayload: Record<string, unknown> = {
        testName: fTestName.trim(),
        category: fCategory.trim(),
        sampleType: fSampleType.trim(),
        price: priceNum,
        normalRange: fNormalRange.trim(),
      };
      if (isCreate && fTestId.trim()) {
        bodyPayload.testId = fTestId.trim();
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
        const saved = unwrapApiData<DiagnosticTestDto>(await res.json());
        setModalMode(null);
        setMsg(
          isCreate
            ? `Diagnostic test "${saved.testName}" added.`
            : `Diagnostic test "${saved.testName}" updated.`,
        );
        triggerReload();
      } else {
        setModalErr(await extractApiError(res, `Unable to save diagnostic test (HTTP ${res.status}).`));
      }
    } catch {
      setModalErr('Connection interrupted while saving diagnostic test.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (t: DiagnosticTestDto) => {
    if (!window.confirm(`Delete diagnostic test "${t.testName}" (${t.testId})?`)) {
      return;
    }
    setMsg(null);
    setErr(null);
    try {
      const res = await fetchWithAuth(
        `/api/v1/diagnostic-tests/${encodeURIComponent(t.testId)}`,
        { method: 'DELETE' },
        accessToken,
      );
      if (res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        setMsg(body.message || 'Diagnostic test deleted.');
        triggerReload();
      } else {
        setErr(await extractApiError(res, `Unable to delete diagnostic test (HTTP ${res.status}).`));
      }
    } catch {
      setErr('Connection interrupted while deleting diagnostic test.');
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            aria-label="Search diagnostic tests"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search test ID, name, category…"
            className="field-input w-56"
          />
          <input
            type="text"
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => {
              setPage(1);
              setCategoryFilter(e.target.value);
            }}
            placeholder="Exact category (e.g. Hematology)"
            className="field-input w-48"
          />
          <input
            type="text"
            aria-label="Filter by sample type"
            value={sampleFilter}
            onChange={(e) => {
              setPage(1);
              setSampleFilter(e.target.value);
            }}
            placeholder="Exact sample (e.g. Blood)"
            className="field-input w-44"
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
          + Add Diagnostic Test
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
              <th className="px-4 py-3">Test</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Sample Type</th>
              <th className="px-4 py-3">Normal Range</th>
              <th className="px-4 py-3 text-right">Price (EGP)</th>
              <th className="px-4 py-3 text-right">Orders</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-xs text-[var(--ink-muted)]">
                  Loading diagnostic test catalog…
                </td>
              </tr>
            ) : tests.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-xs text-[var(--ink-muted)]">
                  No diagnostic tests found.
                </td>
              </tr>
            ) : (
              tests.map((t) => (
                <tr key={t.testId} className="hover:bg-[var(--surface-subtle)]/30">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[var(--ink-primary)]">{t.testName}</p>
                    <p className="text-xs text-[var(--ink-muted)]">{t.testId}</p>
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-[var(--brand-primary)]">
                    {t.category}
                  </td>
                  <td className="px-4 py-3 text-xs text-[var(--ink-primary)]">{t.sampleType}</td>
                  <td className="px-4 py-3 text-xs text-[var(--ink-muted)]">{t.normalRange}</td>
                  <td className="tabular-nums px-4 py-3 text-right text-xs font-semibold text-[var(--ink-primary)]">
                    {CURRENCY_FMT.format(t.price)}
                  </td>
                  <td className="tabular-nums px-4 py-3 text-right text-xs text-[var(--ink-muted)]">
                    {t.totalOrdersCount}
                  </td>
                  <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEditModal(t)}
                      className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(t)}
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
            Showing {tests.length} of {totalCount} diagnostic tests (Page {page} of {totalPages})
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
          aria-labelledby="diag-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setModalMode(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="diag-modal-title" className="text-lg font-bold text-[var(--ink-primary)]">
              {modalMode === 'create' ? 'Add Diagnostic Test' : `Edit Test ${editingId}`}
            </h2>
            <form onSubmit={(e) => void handleSave(e)} className="mt-4 space-y-3">
              {modalErr && (
                <p role="alert" className="text-xs font-semibold text-[var(--status-error)]">
                  {modalErr}
                </p>
              )}
              {modalMode === 'create' && (
                <div>
                  <label htmlFor="diag-id" className="mb-1 block text-xs font-medium">
                    Test ID (optional, auto-generated if blank)
                  </label>
                  <input
                    id="diag-id"
                    type="text"
                    value={fTestId}
                    onChange={(e) => setFTestId(e.target.value)}
                    placeholder="e.g. TST-CBC01"
                    className="field-input"
                  />
                </div>
              )}
              <div>
                <label htmlFor="diag-name" className="mb-1 block text-xs font-medium">
                  Test Name
                </label>
                <input
                  id="diag-name"
                  type="text"
                  value={fTestName}
                  onChange={(e) => setFTestName(e.target.value)}
                  required
                  className="field-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="diag-cat" className="mb-1 block text-xs font-medium">
                    Category
                  </label>
                  <input
                    id="diag-cat"
                    type="text"
                    value={fCategory}
                    onChange={(e) => setFCategory(e.target.value)}
                    placeholder="e.g. Hematology"
                    required
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="diag-sample" className="mb-1 block text-xs font-medium">
                    Sample Type
                  </label>
                  <input
                    id="diag-sample"
                    type="text"
                    value={fSampleType}
                    onChange={(e) => setFSampleType(e.target.value)}
                    placeholder="e.g. Blood"
                    required
                    className="field-input"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="diag-price" className="mb-1 block text-xs font-medium">
                    Price (EGP)
                  </label>
                  <input
                    id="diag-price"
                    type="number"
                    min={0}
                    step="0.01"
                    value={fPrice}
                    onChange={(e) => setFPrice(e.target.value)}
                    required
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="diag-range" className="mb-1 block text-xs font-medium">
                    Normal Range
                  </label>
                  <input
                    id="diag-range"
                    type="text"
                    value={fNormalRange}
                    onChange={(e) => setFNormalRange(e.target.value)}
                    placeholder="e.g. 4.5-11.0 x10^9/L"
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
                  {saving ? 'Saving…' : modalMode === 'create' ? 'Add Test' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

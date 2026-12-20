import { useEffect, useState, type FormEvent } from 'react';
import { extractApiError, fetchWithAuth, unwrapApiData } from '../auth/authSession';
import { formatDateTimeShort, type StaffInvoiceItem } from './staffTypes';

interface StaffBillingTabProps {
  accessToken: string;
  onStatus: (msg: string) => void;
  onError: (msg: string) => void;
}

interface LineItemDraft {
  description: string;
  quantity: string;
  unitPrice: string;
}

const INVOICE_MANUAL_STATUSES = ['Unpaid', 'Pending', 'Overdue', 'Adjusted', 'Cancelled'] as const;

export function StaffBillingTab({ accessToken, onStatus, onError }: StaffBillingTabProps) {
  const [invoices, setInvoices] = useState<StaffInvoiceItem[]>([]);
  const [patientFilter, setPatientFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const [fetchedKey, setFetchedKey] = useState('');

  // Auto-generate insured invoice form
  const [genPatientId, setGenPatientId] = useState('');
  const [genFromDate, setGenFromDate] = useState('');
  const [genToDate, setGenToDate] = useState('');
  const [generatingInv, setGeneratingInv] = useState(false);

  // Payment method per invoice
  const [payMethods, setPayMethods] = useState<Record<string, string>>({});
  // Status select draft per invoice
  const [statusDrafts, setStatusDrafts] = useState<Record<string, string>>({});

  // Create Manual Invoice modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createPatientId, setCreatePatientId] = useState('');
  const [createItems, setCreateItems] = useState<LineItemDraft[]>([
    { description: '', quantity: '1', unitPrice: '0' },
  ]);
  const [incAppts, setIncAppts] = useState(false);
  const [incTests, setIncTests] = useState(false);
  const [incAdmissions, setIncAdmissions] = useState(false);
  const [incSurgeries, setIncSurgeries] = useState(false);
  const [applyInsOnCreate, setApplyInsOnCreate] = useState(true);
  const [creatingInv, setCreatingInv] = useState(false);

  // Invoice detail modal
  const [detailInvoice, setDetailInvoice] = useState<StaffInvoiceItem | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Adjust invoice modal
  const [adjustTarget, setAdjustTarget] = useState<StaffInvoiceItem | null>(null);
  const [adjustItems, setAdjustItems] = useState<LineItemDraft[]>([]);
  const [adjustApplyIns, setAdjustApplyIns] = useState(true);
  const [adjustSaving, setAdjustSaving] = useState(false);
  const [modalErr, setModalErr] = useState<string | null>(null);

  const requestKey = `${patientFilter.trim()}|${statusFilter}|${reloadTick}`;
  const loading = fetchedKey !== requestKey;

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const qs = new URLSearchParams();
        if (patientFilter.trim()) qs.set('patientNationalId', patientFilter.trim());
        if (statusFilter) qs.set('status', statusFilter);
        const suffix = qs.toString() ? `?${qs.toString()}` : '';
        const res = await fetchWithAuth(
          `/api/v1/staff/invoices${suffix}`,
          { signal: controller.signal },
          accessToken,
        );
        if (res.ok && !controller.signal.aborted) {
          const list = unwrapApiData<StaffInvoiceItem[]>(await res.json());
          setInvoices(Array.isArray(list) ? list : []);
        } else if (!controller.signal.aborted) {
          onError(await extractApiError(res, 'Unable to load invoices.'));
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
  }, [accessToken, onError, patientFilter, requestKey, statusFilter]);

  const reload = () => setReloadTick((t) => t + 1);

  const handleGenerateInsuredInvoice = async (e: FormEvent) => {
    e.preventDefault();
    if (generatingInv) return;
    onStatus('');
    onError('');
    if (!genPatientId.trim()) {
      onError('Patient National ID is required.');
      return;
    }
    if (genFromDate && genToDate && genFromDate > genToDate) {
      onError('From date cannot be after To date.');
      return;
    }
    setGeneratingInv(true);
    try {
      const payload: Record<string, unknown> = {
        patientNationalId: genPatientId.trim(),
      };
      if (genFromDate) payload.fromDate = `${genFromDate}T00:00:00`;
      if (genToDate) payload.toDate = `${genToDate}T23:59:59`;

      const res = await fetchWithAuth(
        '/api/v1/staff/invoices/generate-insured',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        accessToken,
      );
      if (res.ok) {
        const created = unwrapApiData<StaffInvoiceItem>(await res.json());
        setGenPatientId('');
        onStatus(`Insured invoice ${created.invoiceId} generated (${created.totalAmount} EGP).`);
        reload();
      } else {
        onError(await extractApiError(res, 'Unable to generate invoice.'));
      }
    } catch {
      onError('Connection interrupted while generating invoice.');
    } finally {
      setGeneratingInv(false);
    }
  };

  const handleCreateManualInvoice = async (e: FormEvent) => {
    e.preventDefault();
    if (creatingInv) return;
    onStatus('');
    onError('');
    setModalErr(null);

    if (!createPatientId.trim()) {
      setModalErr('Patient National ID is required.');
      return;
    }

    const activeRows = createItems.filter((li) => li.description.trim().length > 0);
    const validLineItems: { description: string; quantity: number; unitPrice: number }[] = [];
    for (const li of activeRows) {
      const qty = Number(li.quantity);
      const price = Number(li.unitPrice);
      if (!li.quantity.trim() || !Number.isInteger(qty) || qty < 1) {
        setModalErr(`Quantity for "${li.description.trim()}" must be a positive whole number.`);
        return;
      }
      if (!li.unitPrice.trim() || !Number.isFinite(price) || price < 0) {
        setModalErr(`Unit price for "${li.description.trim()}" must be a valid non-negative amount.`);
        return;
      }
      validLineItems.push({
        description: li.description.trim(),
        quantity: qty,
        unitPrice: price,
      });
    }

    if (
      validLineItems.length === 0 &&
      !incAppts &&
      !incTests &&
      !incAdmissions &&
      !incSurgeries
    ) {
      setModalErr('Add at least one line item or include a completed clinical item source.');
      return;
    }

    setCreatingInv(true);
    try {
      const res = await fetchWithAuth(
        '/api/v1/staff/invoices',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            patientNationalId: createPatientId.trim(),
            lineItems: validLineItems.length > 0 ? validLineItems : null,
            includeCompletedAppointments: incAppts,
            includeCompletedDiagnosticTests: incTests,
            includeAdmissions: incAdmissions,
            includeCompletedSurgeries: incSurgeries,
            applyActiveInsurance: applyInsOnCreate,
          }),
        },
        accessToken,
      );
      if (res.ok) {
        const created = unwrapApiData<StaffInvoiceItem>(await res.json());
        setShowCreateModal(false);
        setCreatePatientId('');
        setCreateItems([{ description: '', quantity: '1', unitPrice: '0' }]);
        setIncAppts(false);
        setIncTests(false);
        setIncAdmissions(false);
        setIncSurgeries(false);
        onStatus(`Invoice ${created.invoiceId} created (${created.totalAmount} EGP).`);
        reload();
      } else {
        setModalErr(await extractApiError(res, 'Unable to create invoice.'));
      }
    } catch {
      setModalErr('Connection interrupted while creating invoice.');
    } finally {
      setCreatingInv(false);
    }
  };

  const openDetailModal = async (invoiceId: string) => {
    onError('');
    setDetailLoading(true);
    try {
      const res = await fetchWithAuth(
        `/api/v1/staff/invoices/${encodeURIComponent(invoiceId)}`,
        {},
        accessToken,
      );
      if (res.ok) {
        setDetailInvoice(unwrapApiData<StaffInvoiceItem>(await res.json()));
      } else {
        onError(await extractApiError(res, 'Unable to load invoice detail.'));
      }
    } catch {
      onError('Connection interrupted while loading invoice detail.');
    } finally {
      setDetailLoading(false);
    }
  };

  const openAdjustModal = async (invoiceId: string) => {
    onError('');
    try {
      const res = await fetchWithAuth(
        `/api/v1/staff/invoices/${encodeURIComponent(invoiceId)}`,
        {},
        accessToken,
      );
      if (res.ok) {
        const full = unwrapApiData<StaffInvoiceItem>(await res.json());
        setAdjustTarget(full);
        setModalErr(null);
        setAdjustApplyIns(Boolean(full.companyId));
        setAdjustItems(
          full.lineItems && full.lineItems.length > 0
            ? full.lineItems.map((li) => ({
                description: li.description,
                quantity: String(li.quantity),
                unitPrice: String(li.unitPrice),
              }))
            : [{ description: '', quantity: '1', unitPrice: '0' }],
        );
      } else {
        onError(await extractApiError(res, 'Unable to load invoice for adjustment.'));
      }
    } catch {
      onError('Connection interrupted while loading invoice.');
    }
  };

  const handleAdjustInvoice = async (e: FormEvent) => {
    e.preventDefault();
    if (!adjustTarget || adjustSaving) return;
    onStatus('');
    onError('');
    setModalErr(null);

    const activeRows = adjustItems.filter((li) => li.description.trim().length > 0);
    const lineItems: { description: string; quantity: number; unitPrice: number }[] = [];
    for (const li of activeRows) {
      const qty = Number(li.quantity);
      const price = Number(li.unitPrice);
      if (!li.quantity.trim() || !Number.isInteger(qty) || qty < 1) {
        setModalErr(`Quantity for "${li.description.trim()}" must be a positive whole number.`);
        return;
      }
      if (!li.unitPrice.trim() || !Number.isFinite(price) || price < 0) {
        setModalErr(`Unit price for "${li.description.trim()}" must be a valid non-negative amount.`);
        return;
      }
      lineItems.push({
        description: li.description.trim(),
        quantity: qty,
        unitPrice: price,
      });
    }

    if (lineItems.length === 0) {
      setModalErr('At least one line item is required.');
      return;
    }

    setAdjustSaving(true);
    try {
      const res = await fetchWithAuth(
        `/api/v1/staff/invoices/${encodeURIComponent(adjustTarget.invoiceId)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lineItems,
            applyActivePatientInsurance: adjustApplyIns,
          }),
        },
        accessToken,
      );
      if (res.ok) {
        onStatus(`Invoice ${adjustTarget.invoiceId} adjusted.`);
        setStatusDrafts((p) => {
          const next = { ...p };
          delete next[adjustTarget.invoiceId];
          return next;
        });
        setAdjustTarget(null);
        reload();
      } else {
        setModalErr(await extractApiError(res, 'Unable to adjust invoice.'));
      }
    } catch {
      setModalErr('Connection interrupted while adjusting invoice.');
    } finally {
      setAdjustSaving(false);
    }
  };

  const handleApplyInsurance = async (invoiceId: string) => {
    onStatus('');
    onError('');
    try {
      const res = await fetchWithAuth(
        `/api/v1/staff/invoices/${encodeURIComponent(invoiceId)}/apply-insurance`,
        { method: 'POST' },
        accessToken,
      );
      if (res.ok) {
        const updated = unwrapApiData<StaffInvoiceItem>(await res.json());
        onStatus(
          `Active insurance applied to ${invoiceId} (Discount: ${updated.discountAmount} EGP, Total: ${updated.totalAmount} EGP).`,
        );
        reload();
      } else {
        onError(await extractApiError(res, 'Unable to apply patient insurance.'));
      }
    } catch {
      onError('Connection interrupted while applying insurance.');
    }
  };

  const handleUpdateStatus = async (invoiceId: string, nextStatus: string) => {
    onStatus('');
    onError('');
    try {
      const res = await fetchWithAuth(
        `/api/v1/staff/invoices/${encodeURIComponent(invoiceId)}/status`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ invoiceStatus: nextStatus }),
        },
        accessToken,
      );
      if (res.ok) {
        onStatus(`Invoice ${invoiceId} status updated to ${nextStatus}.`);
        setStatusDrafts((p) => {
          const copy = { ...p };
          delete copy[invoiceId];
          return copy;
        });
        reload();
      } else {
        setStatusDrafts((p) => {
          const copy = { ...p };
          delete copy[invoiceId];
          return copy;
        });
        onError(await extractApiError(res, 'Unable to update invoice status.'));
      }
    } catch {
      setStatusDrafts((p) => {
        const copy = { ...p };
        delete copy[invoiceId];
        return copy;
      });
      onError('Connection interrupted while updating invoice status.');
    }
  };

  const handleRecordPayment = async (invoiceId: string) => {
    onStatus('');
    onError('');
    const paymentMethod = payMethods[invoiceId] || 'Cash';
    try {
      const res = await fetchWithAuth(
        `/api/v1/staff/invoices/${encodeURIComponent(invoiceId)}/pay`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ paymentMethod }),
        },
        accessToken,
      );
      if (res.ok) {
        onStatus(`Invoice ${invoiceId} paid via ${paymentMethod}.`);
        reload();
      } else {
        onError(await extractApiError(res, 'Unable to record payment.'));
      }
    } catch {
      onError('Connection interrupted while recording payment.');
    }
  };

  const handleCancelInvoice = async (invoiceId: string) => {
    onStatus('');
    onError('');
    try {
      const res = await fetchWithAuth(
        `/api/v1/staff/invoices/${encodeURIComponent(invoiceId)}/cancel`,
        { method: 'POST' },
        accessToken,
      );
      if (res.ok) {
        onStatus(`Invoice ${invoiceId} cancelled.`);
        reload();
      } else {
        onError(await extractApiError(res, 'Unable to cancel invoice.'));
      }
    } catch {
      onError('Connection interrupted while cancelling invoice.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-[var(--shadow-card)]">
        <form
          onSubmit={(e) => void handleGenerateInsuredInvoice(e)}
          className="flex flex-1 flex-wrap items-center gap-2"
        >
          <input
            type="text"
            value={genPatientId}
            onChange={(e) => setGenPatientId(e.target.value)}
            placeholder="Patient National ID for auto-insured invoice…"
            className="field-input min-w-[200px] flex-1"
          />
          <input
            type="date"
            aria-label="Invoice from date"
            value={genFromDate}
            onChange={(e) => setGenFromDate(e.target.value)}
            className="field-input !w-auto"
          />
          <input
            type="date"
            aria-label="Invoice to date"
            value={genToDate}
            onChange={(e) => setGenToDate(e.target.value)}
            className="field-input !w-auto"
          />
          <button
            type="submit"
            disabled={generatingInv}
            className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-4 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)] disabled:opacity-60"
          >
            {generatingInv ? 'Generating…' : 'Auto-Generate Insured Invoice'}
          </button>
        </form>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex min-h-10 items-center justify-center rounded-full border border-[var(--brand-primary)] px-4 text-xs font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-subtle)]"
        >
          + Create Manual Invoice
        </button>
      </div>

      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[var(--ink-primary)]">
            Invoices ({invoices.length})
          </h3>
          <div className="flex flex-wrap gap-2 text-xs">
            <input
              type="search"
              value={patientFilter}
              onChange={(e) => setPatientFilter(e.target.value)}
              placeholder="Filter by Patient ID…"
              className="field-input !min-h-9 !w-48 !py-1.5 text-xs"
            />
            <select
              aria-label="Filter invoices by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="field-input !min-h-9 !w-auto !py-1.5 text-xs"
            >
              <option value="">All Statuses</option>
              <option value="Unpaid">Unpaid</option>
              <option value="Pending">Pending</option>
              <option value="Overdue">Overdue</option>
              <option value="Adjusted">Adjusted</option>
              <option value="Paid">Paid</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        {loading ? (
          <p className="text-sm text-[var(--ink-muted)]">Loading invoices…</p>
        ) : invoices.length === 0 ? (
          <p className="text-sm text-[var(--ink-muted)]">No invoices found.</p>
        ) : (
          <ul className="space-y-3">
            {invoices.map((inv) => {
              const statusLower = inv.invoiceStatus.toLowerCase();
              const isFinal =
                statusLower === 'paid' || statusLower === 'settled' || statusLower === 'cancelled';
              const currentStatusChoice = statusDrafts[inv.invoiceId] ?? inv.invoiceStatus;

              return (
                <li
                  key={inv.invoiceId}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-4 text-xs"
                >
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-[var(--ink-primary)]">
                      {inv.invoiceId} — {inv.patientName} ({inv.patientNationalId})
                    </p>
                    <p className="tabular-nums text-[var(--ink-muted)]">
                      Issued {inv.issueDate.slice(0, 10)} · Subtotal: {inv.subtotal} EGP ·
                      Discount: {inv.discountAmount} EGP ·{' '}
                      <strong className="text-[var(--ink-primary)]">Total: {inv.totalAmount} EGP</strong>
                    </p>
                    <p className="text-[var(--ink-muted)]">
                      Status:{' '}
                      <span className="font-semibold text-[var(--brand-primary)]">
                        {inv.invoiceStatus}
                      </span>
                      {inv.companyName ? ` · Insurance: ${inv.companyName}` : ' · Self-Pay'}
                      {inv.paymentMethod ? ` · Paid via ${inv.paymentMethod}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void openDetailModal(inv.invoiceId)}
                      className="rounded-full border border-[var(--border-strong)] px-3 py-1.5 font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
                    >
                      Line Items
                    </button>

                    {!isFinal && (
                      <>
                        <button
                          type="button"
                          onClick={() => void openAdjustModal(inv.invoiceId)}
                          className="rounded-full border border-[var(--border-strong)] px-3 py-1.5 font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
                        >
                          Adjust Items
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleApplyInsurance(inv.invoiceId)}
                          className="rounded-full border border-[var(--brand-primary)] px-3 py-1.5 font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-subtle)]"
                        >
                          Apply Insurance
                        </button>
                        <select
                          aria-label={`Status for ${inv.invoiceId}`}
                          value={currentStatusChoice}
                          onChange={(e) => {
                            const next = e.target.value;
                            setStatusDrafts((p) => ({ ...p, [inv.invoiceId]: next }));
                            void handleUpdateStatus(inv.invoiceId, next);
                          }}
                          className="field-input !min-h-8 !w-auto !py-1 text-xs"
                        >
                          {INVOICE_MANUAL_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label={`Payment method for ${inv.invoiceId}`}
                          value={payMethods[inv.invoiceId] ?? 'Cash'}
                          onChange={(e) =>
                            setPayMethods((p) => ({ ...p, [inv.invoiceId]: e.target.value }))
                          }
                          className="field-input !min-h-8 !w-auto !py-1 text-xs"
                        >
                          <option value="Cash">Cash</option>
                          <option value="Card">Card</option>
                          <option value="Insurance">Insurance</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => void handleRecordPayment(inv.invoiceId)}
                          className="rounded-full bg-[var(--brand-solid)] px-3.5 py-1.5 font-semibold text-[var(--brand-solid-ink)]"
                        >
                          Record Pay
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCancelInvoice(inv.invoiceId)}
                          className="rounded-full border border-[var(--status-error)] px-3 py-1.5 font-semibold text-[var(--status-error)]"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Create Manual Invoice Modal */}
      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setShowCreateModal(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">
              Create Manual Itemized Invoice
            </h2>
            {modalErr && (
              <p role="alert" className="mt-2 rounded-lg bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]">
                {modalErr}
              </p>
            )}
            <form
              noValidate
              onSubmit={(e) => void handleCreateManualInvoice(e)}
              className="mt-4 space-y-4 text-xs"
            >
              <input
                type="text"
                required
                value={createPatientId}
                onChange={(e) => setCreatePatientId(e.target.value)}
                placeholder="Patient National ID *"
                className="field-input"
              />

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--ink-primary)]">Line Items</span>
                  <button
                    type="button"
                    onClick={() =>
                      setCreateItems((prev) => [
                        ...prev,
                        { description: '', quantity: '1', unitPrice: '0' },
                      ])
                    }
                    className="rounded-full border border-[var(--border-strong)] px-3 py-1 font-semibold hover:bg-[var(--surface-subtle)]"
                  >
                    + Add Line Item
                  </button>
                </div>
                {createItems.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2">
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) =>
                        setCreateItems((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, description: e.target.value } : row,
                          ),
                        )
                      }
                      placeholder="Description"
                      className="field-input col-span-6"
                    />
                    <input
                      type="number"
                      min={1}
                      value={item.quantity}
                      onChange={(e) =>
                        setCreateItems((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, quantity: e.target.value } : row,
                          ),
                        )
                      }
                      placeholder="Qty"
                      className="field-input col-span-2"
                    />
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={item.unitPrice}
                      onChange={(e) =>
                        setCreateItems((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, unitPrice: e.target.value } : row,
                          ),
                        )
                      }
                      placeholder="Unit EGP"
                      className="field-input col-span-3"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setCreateItems((prev) =>
                          prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev,
                        )
                      }
                      className="col-span-1 rounded-lg border border-[var(--border-subtle)] text-[var(--status-error)] hover:bg-[var(--status-error-surface)]"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-xl bg-[var(--surface-subtle)] p-3">
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={incAppts}
                    onChange={(e) => setIncAppts(e.target.checked)}
                  />
                  Include completed appointments
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={incTests}
                    onChange={(e) => setIncTests(e.target.checked)}
                  />
                  Include completed lab tests
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={incAdmissions}
                    onChange={(e) => setIncAdmissions(e.target.checked)}
                  />
                  Include inpatient admissions
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={incSurgeries}
                    onChange={(e) => setIncSurgeries(e.target.checked)}
                  />
                  Include completed surgeries
                </label>
              </div>

              <label className="flex items-center gap-1.5 font-medium">
                <input
                  type="checkbox"
                  checked={applyInsOnCreate}
                  onChange={(e) => setApplyInsOnCreate(e.target.checked)}
                />
                Apply patient active insurance discount if available
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingInv}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {creatingInv ? 'Creating…' : 'Create Invoice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Invoice Detail Modal */}
      {(detailLoading || detailInvoice) && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setDetailInvoice(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            {detailLoading ? (
              <p className="text-sm text-[var(--ink-muted)]">Loading invoice detail…</p>
            ) : detailInvoice ? (
              <div className="space-y-4 text-xs">
                <div className="flex items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                  <div>
                    <h2 className="text-lg font-bold text-[var(--ink-primary)]">
                      Invoice {detailInvoice.invoiceId}
                    </h2>
                    <p className="text-[var(--ink-muted)]">
                      Patient: {detailInvoice.patientName} ({detailInvoice.patientNationalId}) · Issued{' '}
                      {formatDateTimeShort(detailInvoice.issueDate)}
                    </p>
                    <p className="mt-1 font-semibold text-[var(--brand-primary)]">
                      Status: {detailInvoice.invoiceStatus}
                      {detailInvoice.companyName
                        ? ` · Insurance: ${detailInvoice.companyName} (${detailInvoice.discountPercentage ?? 0}% / Cap ${detailInvoice.coverageLimit ?? 0} EGP)`
                        : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDetailInvoice(null)}
                    className="rounded-full border border-[var(--border-strong)] px-3 py-1 font-semibold"
                  >
                    Close
                  </button>
                </div>

                <div className="space-y-1.5">
                  <p className="font-bold text-[var(--ink-primary)]">Line Items</p>
                  {(detailInvoice.lineItems ?? []).map((li) => (
                    <div
                      key={li.lineNo}
                      className="flex items-center justify-between rounded-lg bg-[var(--surface-subtle)] px-3 py-2"
                    >
                      <span>
                        #{li.lineNo} {li.description} ({li.quantity} × {li.unitPrice} EGP)
                      </span>
                      <span className="tabular-nums font-semibold">{li.lineTotal} EGP</span>
                    </div>
                  ))}
                </div>

                <div className="space-y-1 border-t border-[var(--border-subtle)] pt-3 text-right tabular-nums">
                  <p className="text-[var(--ink-muted)]">Subtotal: {detailInvoice.subtotal} EGP</p>
                  <p className="text-[var(--ink-muted)]">Discount: -{detailInvoice.discountAmount} EGP</p>
                  <p className="text-sm font-bold text-[var(--ink-primary)]">
                    Total Due: {detailInvoice.totalAmount} EGP
                  </p>
                  {detailInvoice.paymentMethod && (
                    <p className="text-[var(--status-success-ink)]">
                      Paid via {detailInvoice.paymentMethod} on{' '}
                      {formatDateTimeShort(detailInvoice.paymentDate)}
                    </p>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Adjust Unpaid Invoice Line Items Modal */}
      {adjustTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setAdjustTarget(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">
              Adjust Invoice — {adjustTarget.invoiceId}
            </h2>
            {modalErr && (
              <p role="alert" className="mt-2 rounded-lg bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]">
                {modalErr}
              </p>
            )}
            <form noValidate onSubmit={(e) => void handleAdjustInvoice(e)} className="mt-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[var(--ink-primary)]">Line Items</span>
                <button
                  type="button"
                  onClick={() =>
                    setAdjustItems((prev) => [
                      ...prev,
                      { description: '', quantity: '1', unitPrice: '0' },
                    ])
                  }
                  className="rounded-full border border-[var(--border-strong)] px-3 py-1 font-semibold hover:bg-[var(--surface-subtle)]"
                >
                  + Add Row
                </button>
              </div>
              {adjustItems.map((item, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2">
                  <input
                    type="text"
                    required
                    value={item.description}
                    onChange={(e) =>
                      setAdjustItems((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, description: e.target.value } : row,
                        ),
                      )
                    }
                    placeholder="Description *"
                    className="field-input col-span-6"
                  />
                  <input
                    type="number"
                    required
                    min={1}
                    value={item.quantity}
                    onChange={(e) =>
                      setAdjustItems((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, quantity: e.target.value } : row,
                        ),
                      )
                    }
                    placeholder="Qty"
                    className="field-input col-span-2"
                  />
                  <input
                    type="number"
                    required
                    min={0}
                    step="0.01"
                    value={item.unitPrice}
                    onChange={(e) =>
                      setAdjustItems((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, unitPrice: e.target.value } : row,
                        ),
                      )
                    }
                    placeholder="Unit EGP"
                    className="field-input col-span-3"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setAdjustItems((prev) =>
                        prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev,
                      )
                    }
                    className="col-span-1 rounded-lg border border-[var(--border-subtle)] text-[var(--status-error)] hover:bg-[var(--status-error-surface)]"
                  >
                    ✕
                  </button>
                </div>
              ))}

              <label className="flex items-center gap-1.5 font-medium">
                <input
                  type="checkbox"
                  checked={adjustApplyIns}
                  onChange={(e) => setAdjustApplyIns(e.target.checked)}
                />
                Apply patient active insurance discount
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjustTarget(null)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={adjustSaving}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {adjustSaving ? 'Saving…' : 'Save Adjustments'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

'use client';

import { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { AdminDialog } from '@/components/ui/admin-dialog';
import {
  rejectPaymentAction,
  verifyPaymentAction,
  type OrderActionResult,
} from '@/actions/admin-order.actions';
import type { AdminOrder } from '@/lib/api/types';

/**
 * Manual transfer verification (D03): the operator compares the received
 * transfer against the order total and decides. Approval requires typing
 * the received amount; the API refuses any amount that is not the total,
 * and refuses a second decision — this panel is a form, not the authority.
 */
export function PaymentVerificationPanel({
  order,
  onDone,
  ownOrder,
}: {
  order: AdminOrder;
  onDone: (result: OrderActionResult) => void;
  /** True when the signed-in operator placed this order (SoD hint). */
  ownOrder?: boolean;
}) {
  const [amount, setAmount] = useState((order.pricing.grandTotal.amount / 100).toFixed(2));
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState<'verify' | 'reject' | null>(null);
  const [confirm, setConfirm] = useState<'verify' | 'reject' | null>(null);
  const payment = order.payment;

  // The panel is only rendered for PENDING_VERIFICATION orders, which by
  // construction have payment data; this guard is for the type checker
  // and for defence in depth, not an expected path.
  if (payment === null) return null;

  // The API is the authority on the amount, but the console must not let an
  // operator submit a figure that cannot be the total: a cleared field used
  // to submit 0, and a typo used to submit a wrong total that only the API
  // would refuse. Approve stays disabled until the entered amount equals
  // the order total to the piastre.
  const totalMinor = order.pricing.grandTotal.amount;
  const enteredMinor = Number.isFinite(Number(amount)) ? Math.round(Number(amount) * 100) : null;
  const amountMatchesTotal = enteredMinor === totalMinor;

  async function decide(kind: 'verify' | 'reject'): Promise<void> {
    setBusy(kind);
    try {
      const result =
        kind === 'verify'
          ? await verifyPaymentAction(order.id, Number(amount))
          : await rejectPaymentAction(order.id, reason);
      onDone(result);
    } finally {
      // A thrown action (network failure, expired session) must not leave
      // the buttons disabled until navigation.
      setBusy(null);
    }
  }

  return (
    <div className="rounded-xl border border-warning/30 bg-warning/5 p-4 space-y-3">
      <p className="text-xs font-bold uppercase tracking-wider text-warning">
        Manual transfer awaiting verification
      </p>
      <p className="text-sm text-muted-foreground">
        {payment.method} transfer of{' '}
        <strong className="text-foreground">{order.pricing.grandTotal.formatted}</strong>
        {payment.verification?.transferSender != null && (
          <>
            {' '}declared from{' '}
            <strong className="text-foreground">{payment.verification.transferSender}</strong>
          </>
        )}
        {payment.verification?.submittedAt != null && (
          <> · submitted {new Date(payment.verification.submittedAt).toLocaleString('en-GB')}</>
        )}
        . Check the screenshot the customer sent on WhatsApp against the actual transfer before deciding.
      </p>

      {ownOrder === true && (
        <div
          data-testid="sod-notice"
          className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning flex items-start gap-2"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          <span>
            <span className="font-semibold">You placed this order.</span> Segregation of duties:
            the administrator who placed an order cannot approve or reject its payment — another
            administrator must review it. The API enforces this and audits any attempt.
          </span>
        </div>
      )}

      {/* The amount row is a form so Enter submits (with native validation)
          and the approve is a submit button; the reject row is a separate
          action and stays outside it, so Enter in the reason field cannot
          approve a payment by accident. Both decisions go through the
          confirm dialog below — approve/reject are irreversible and
          customer-visible, and no other destructive action in this console
          ships without one. */}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (amountMatchesTotal) setConfirm('verify');
        }}
        className="flex flex-wrap items-end gap-3"
      >
        <label className="block" htmlFor="payment-amount">
          <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Amount actually received
          </span>
          <input
            id="payment-amount"
            type="number"
            min="0"
            step="0.01"
            required
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            inputMode="decimal"
            aria-describedby="payment-amount-hint"
            className="w-40 rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
        </label>
        <button
          type="submit"
          disabled={busy !== null || ownOrder === true || !amountMatchesTotal}
          className="rounded-lg bg-primary px-4 py-2 text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50"
        >
          {busy === 'verify' ? 'Verifying…' : 'Approve — mark paid'}
        </button>
        <p id="payment-amount-hint" className="w-full text-[11px] text-muted-foreground">
          Must equal the order total ({order.pricing.grandTotal.formatted}).
          {enteredMinor !== null && !amountMatchesTotal && (
            <> The entered amount does not match — check the transfer again before approving.</>
          )}
        </p>
      </form>

      <div className="flex flex-wrap items-end gap-3">
        <label className="block grow">
          <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Rejection reason (customer sees this)
          </span>
          <input
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={500}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            placeholder="e.g. Screenshot total does not match the order total"
          />
        </label>
        <button
          type="button"
          disabled={busy !== null || ownOrder === true || reason.trim().length < 3}
          onClick={() => setConfirm('reject')}
          className="rounded-lg border border-destructive px-4 py-2 text-xs font-bold uppercase tracking-wider text-destructive disabled:opacity-50"
        >
          {busy === 'reject' ? 'Rejecting…' : 'Reject transfer'}
        </button>
      </div>

      {confirm !== null && (
        <AdminDialog
          title={confirm === 'verify' ? 'Approve this transfer?' : 'Reject this transfer?'}
          onClose={() => setConfirm(null)}
        >
          <div className="w-full max-w-md rounded-xl border border-border bg-card shadow-elevated">
            <div className="space-y-2 px-5 py-4 text-sm text-foreground">
              {confirm === 'verify' ? (
                <>
                  <p>
                    Mark this order <strong>paid</strong> for a received transfer of{' '}
                    <strong>{order.pricing.grandTotal.formatted}</strong>?
                  </p>
                  <p className="text-xs text-muted-foreground">
                    This is the irreversible financial decision: the order enters fulfilment as
                    paid. The API still re-checks the amount against the order total.
                  </p>
                </>
              ) : (
                <>
                  <p>Reject this transfer? The customer will see the reason:</p>
                  <p className="text-xs italic text-muted-foreground">
                    &ldquo;{reason.trim()}&rdquo;
                  </p>
                </>
              )}
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-border px-5 py-3">
              <button
                type="button"
                onClick={() => setConfirm(null)}
                className="rounded-lg px-3 py-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const kind = confirm;
                  setConfirm(null);
                  void decide(kind);
                }}
                className={
                  confirm === 'verify'
                    ? 'rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-primary/90'
                    : 'rounded-lg bg-destructive px-4 py-2 text-xs font-bold text-destructive-foreground transition-colors hover:bg-destructive/90'
                }
              >
                {confirm === 'verify' ? 'Approve — mark paid' : 'Reject transfer'}
              </button>
            </div>
          </div>
        </AdminDialog>
      )}
    </div>
  );
}

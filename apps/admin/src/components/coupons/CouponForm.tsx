'use client';

import { useState } from 'react';
import { Loader2, X } from 'lucide-react';

/**
 * The coupon form, extracted from `CouponsTable`.
 *
 * The table owns the list, the filters and the row actions; the form owns
 * its own draft state. It is keyed by the edited coupon (`key={initial.id
 * ?? 'new'}` at the call site) so opening a different coupon remounts it
 * with fresh state instead of showing the previous draft — `useState`
 * only reads `initial` on mount.
 */
export interface CouponFormData {
  id?: string;
  code: string;
  type: 'percentage' | 'fixed';
  value: string;
  min_order: string;
  max_discount: string;
  usage_limit: string;
  starts_at: string;
  expires_at: string;
  is_active: boolean;
}

export const emptyForm: CouponFormData = {
  code: '',
  type: 'percentage',
  value: '',
  min_order: '',
  max_discount: '',
  usage_limit: '',
  starts_at: '',
  expires_at: '',
  is_active: true,
};

export function CouponForm({
  initial,
  editingId,
  loading,
  onSave,
  onClose,
}: {
  initial: CouponFormData;
  editingId: string | null;
  loading: boolean;
  onSave: (form: CouponFormData) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<CouponFormData>({ ...initial });

  return (

        <div className="rounded-xl border border-border bg-card shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
              {editingId ? 'Edit Coupon' : 'New Coupon'}
            </h3>
            <button onClick={onClose} className="p-1.5 rounded-md hover:bg-muted transition-colors">
              <X className="w-4 h-4 text-muted-foreground" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label htmlFor="coupons-code-" className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1.5">Code *</label>
              <input id="coupons-code-"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm font-mono focus:ring-2 focus:ring-primary/10 outline-none"
                placeholder="SUMMER25"
              />
            </div>
            <div>
              <label htmlFor="coupons-type-" className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1.5">Type *</label>
              <select id="coupons-type-"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as 'percentage' | 'fixed' })}
                className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm focus:ring-2 focus:ring-primary/10 outline-none"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed Amount (EGP)</option>
              </select>
            </div>
            <div>
              <label htmlFor="coupons-value-" className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1.5">Value *</label>
              <input id="coupons-value-"
                type="number"
                min={0}
                step={form.type === 'percentage' ? 1 : 0.01}
                value={form.value}
                onChange={(e) => setForm({ ...form, value: e.target.value })}
                className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm focus:ring-2 focus:ring-primary/10 outline-none"
                placeholder={form.type === 'percentage' ? '25' : '100'}
              />
            </div>
            <div>
              <label htmlFor="coupons-usage-limit" className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1.5">Usage Limit</label>
              <input id="coupons-usage-limit"
                type="number"
                min={0}
                value={form.usage_limit}
                onChange={(e) => setForm({ ...form, usage_limit: e.target.value })}
                className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm focus:ring-2 focus:ring-primary/10 outline-none"
                placeholder="Unlimited"
              />
            </div>
            <div>
              <label htmlFor="coupons-min-order" className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1.5">Min Order</label>
              <input id="coupons-min-order"
                type="number"
                min={0}
                step={0.01}
                value={form.min_order}
                onChange={(e) => setForm({ ...form, min_order: e.target.value })}
                className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm focus:ring-2 focus:ring-primary/10 outline-none"
                placeholder="0"
              />
            </div>
            <div>
              <label htmlFor="coupons-max-discount" className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1.5">Max Discount</label>
              <input id="coupons-max-discount"
                type="number"
                min={0}
                step={0.01}
                value={form.max_discount}
                onChange={(e) => setForm({ ...form, max_discount: e.target.value })}
                className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm focus:ring-2 focus:ring-primary/10 outline-none"
                placeholder="None"
              />
            </div>
            <div>
              <label htmlFor="coupons-starts-at" className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1.5">Starts At</label>
              <input id="coupons-starts-at"
                type="date"
                value={form.starts_at}
                onChange={(e) => setForm({ ...form, starts_at: e.target.value })}
                className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm focus:ring-2 focus:ring-primary/10 outline-none"
              />
            </div>
            <div>
              <label htmlFor="coupons-expires-at" className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1.5">Expires At</label>
              <input id="coupons-expires-at"
                type="date"
                value={form.expires_at}
                onChange={(e) => setForm({ ...form, expires_at: e.target.value })}
                className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm focus:ring-2 focus:ring-primary/10 outline-none"
              />
            </div>
          </div>
          <div className="flex items-center gap-3 pt-1">
            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                className="h-4 w-4 rounded border-border"
              />
              Active
            </label>
            <div className="flex-1" />
            <div className="flex items-center gap-2">
              <button
                onClick={onClose}
                className="rounded-lg border border-border bg-background px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground transition-all"
              >
                Cancel
              </button>
              <button
                onClick={() => onSave(form)}
                disabled={loading || !form.code || !form.value}
                className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-all disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                {loading && <Loader2 className="w-3 h-3 animate-spin" />}
                {editingId ? 'Save Changes' : 'Create Coupon'}
              </button>
            </div>
          </div>
        </div>

  );
}

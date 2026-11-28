'use server'

import { createClient } from '@/lib/supabase'
import { requireAdminActor } from '@/lib/api/identity'
import { logAdminAction } from '@/lib/audit/log-action'
import { logger } from '@/lib/logger'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { strictFormNumber } from '@/lib/api/number-input'

const couponSchema = z.object({
  code: z.string().min(1, 'Code is required').max(50),
  type: z.enum(['percentage', 'fixed']),
  value: z.number().min(0),
  min_order: z.number().min(0).nullable().optional(),
  max_discount: z.number().min(0).nullable().optional(),
  usage_limit: z.number().int().min(0).nullable().optional(),
  starts_at: z.string().nullable().optional(),
  expires_at: z.string().nullable().optional(),
  is_active: z.boolean().default(true),
})

export async function createCouponAction(formData: FormData) {
  const admin = await requireAdminActor()
  const supabase = await createClient()

  const raw = {
    code: (formData.get('code') as string)?.trim().toUpperCase(),
    type: formData.get('type') as string,
    value: strictFormNumber(formData, 'value'),
    min_order: formData.get('min_order') ? parseFloat(formData.get('min_order') as string) : null,
    max_discount: formData.get('max_discount') ? parseFloat(formData.get('max_discount') as string) : null,
    usage_limit: formData.get('usage_limit') ? parseInt(formData.get('usage_limit') as string, 10) : null,
    starts_at: (formData.get('starts_at') as string) || null,
    expires_at: (formData.get('expires_at') as string) || null,
    is_active: formData.get('is_active') === 'true',
  }

  const parsed = couponSchema.safeParse(raw)
  if (!parsed.success) {
    const messages = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(', ')
    return { ok: false, error: messages }
  }

  try {
    // The generated `Insert` type declares optional columns as
    // `T | null` without `| undefined`, and this app compiles with
    // `exactOptionalPropertyTypes` — so an absent optional must be
    // OMITTED, not sent as explicit `undefined` (which is also what the
    // old `(supabase as any)` cast was hiding).
    const { data, error } = await supabase
      .from('coupons')
      .insert({
        code: parsed.data.code,
        type: parsed.data.type,
        value: parsed.data.value,
        is_active: parsed.data.is_active,
        used_count: 0,
        ...(parsed.data.min_order !== undefined ? { min_order: parsed.data.min_order } : {}),
        ...(parsed.data.max_discount !== undefined ? { max_discount: parsed.data.max_discount } : {}),
        ...(parsed.data.usage_limit !== undefined ? { usage_limit: parsed.data.usage_limit } : {}),
        ...(parsed.data.starts_at !== undefined ? { starts_at: parsed.data.starts_at } : {}),
        ...(parsed.data.expires_at !== undefined ? { expires_at: parsed.data.expires_at } : {}),
      })
      .select('id')
      .single()

    if (error || !data) {
      return { ok: false, error: error?.message ?? 'Failed to create coupon' }
    }

    await logAdminAction({
      adminId: admin.id,
      action: 'coupon:create',
      entityType: 'coupon',
      entityId: data.id,
      changes: parsed.data,
    })

    revalidatePath('/coupons')
    logger.info(`Coupon created: id=${data.id} code=${parsed.data.code} by=${admin.id}`)
    return { ok: true, couponId: data.id }
  } catch (e) {
    logger.error('createCouponAction failed', e)
    return { ok: false, error: 'Internal server error' }
  }
}

export async function updateCouponAction(formData: FormData) {
  const admin = await requireAdminActor()
  const supabase = await createClient()

  const id = formData.get('id') as string
  if (!id) return { ok: false, error: 'Coupon ID is required' }

  const raw = {
    code: (formData.get('code') as string)?.trim().toUpperCase(),
    type: formData.get('type') as string,
    value: strictFormNumber(formData, 'value'),
    min_order: formData.get('min_order') ? parseFloat(formData.get('min_order') as string) : null,
    max_discount: formData.get('max_discount') ? parseFloat(formData.get('max_discount') as string) : null,
    usage_limit: formData.get('usage_limit') ? parseInt(formData.get('usage_limit') as string, 10) : null,
    starts_at: (formData.get('starts_at') as string) || null,
    expires_at: (formData.get('expires_at') as string) || null,
    is_active: formData.get('is_active') === 'true',
  }

  const parsed = couponSchema.safeParse(raw)
  if (!parsed.success) {
    const messages = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(', ')
    return { ok: false, error: messages }
  }

  try {
    // Same `exactOptionalPropertyTypes` rule as the insert above: omit
    // absent optionals instead of sending explicit `undefined`.
    const { error } = await supabase
      .from('coupons')
      .update({
        code: parsed.data.code,
        type: parsed.data.type,
        value: parsed.data.value,
        is_active: parsed.data.is_active,
        ...(parsed.data.min_order !== undefined ? { min_order: parsed.data.min_order } : {}),
        ...(parsed.data.max_discount !== undefined ? { max_discount: parsed.data.max_discount } : {}),
        ...(parsed.data.usage_limit !== undefined ? { usage_limit: parsed.data.usage_limit } : {}),
        ...(parsed.data.starts_at !== undefined ? { starts_at: parsed.data.starts_at } : {}),
        ...(parsed.data.expires_at !== undefined ? { expires_at: parsed.data.expires_at } : {}),
      })
      .eq('id', id)

    if (error) {
      return { ok: false, error: error.message }
    }

    await logAdminAction({
      adminId: admin.id,
      action: 'coupon:update',
      entityType: 'coupon',
      entityId: id,
      changes: parsed.data,
    })

    revalidatePath('/coupons')
    logger.info(`Coupon updated: id=${id} by=${admin.id}`)
    return { ok: true }
  } catch (e) {
    logger.error('updateCouponAction failed', e)
    return { ok: false, error: 'Internal server error' }
  }
}

export async function toggleCouponActiveAction(id: string, isActive: boolean) {
  const admin = await requireAdminActor()
  const supabase = await createClient()

  try {
    const { error } = await supabase
      .from('coupons')
      .update({ is_active: isActive })
      .eq('id', id)

    if (error) {
      return { ok: false, error: error.message }
    }

    await logAdminAction({
      adminId: admin.id,
      action: isActive ? 'coupon:activate' : 'coupon:deactivate',
      entityType: 'coupon',
      entityId: id,
    })

    revalidatePath('/coupons')
    logger.info(`Coupon ${isActive ? 'activated' : 'deactivated'}: id=${id} by=${admin.id}`)
    return { ok: true }
  } catch (e) {
    logger.error('toggleCouponActiveAction failed', e)
    return { ok: false, error: 'Internal server error' }
  }
}

export async function deleteCouponAction(id: string) {
  const admin = await requireAdminActor()
  const supabase = await createClient()

  try {
    const { error } = await supabase
      .from('coupons')
      .delete()
      .eq('id', id)

    if (error) {
      return { ok: false, error: error.message }
    }

    await logAdminAction({
      adminId: admin.id,
      action: 'coupon:delete',
      entityType: 'coupon',
      entityId: id,
    })

    revalidatePath('/coupons')
    logger.info(`Coupon deleted: id=${id} by=${admin.id}`)
    return { ok: true }
  } catch (e) {
    logger.error('deleteCouponAction failed', e)
    return { ok: false, error: 'Internal server error' }
  }
}

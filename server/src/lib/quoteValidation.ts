import { z } from 'zod';
import { clean } from './validation.js';

const pre = (v: unknown) => (typeof v === 'string' ? clean(v) : v);
const text = (min: number, max: number) => z.preprocess(pre, z.string().min(min).max(max));
const optText = (max: number) => z.preprocess(pre, z.string().max(max).optional().nullable());
const uuid = z.string().uuid();
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date invalide.').refine((d) => !Number.isNaN(Date.parse(d)), 'Date invalide.');
const dec4 = (n: number) => Math.abs(n * 10000 - Math.round(n * 10000)) < 1e-6;

export const round4 = (n: number) => Math.round(n * 10000) / 10000;

/** Demande de devis du client : les besoins, jamais de montant. */
export const quoteRequestSchema = z
  .object({
    product_id: uuid.optional().nullable(),
    service_title: optText(160),
    contact_name: text(2, 80),
    phone: z.preprocess(pre, z.string().regex(/^[+0-9 ()-]{6,30}$/, 'Numéro de téléphone invalide.')),
    guests: z.number().int().min(1).max(5000).optional().nullable(),
    event_date: day.optional().nullable(),
    event_place: optText(200),
    details: text(10, 2000),
  })
  .strict();

/** Ligne de devis : le serveur recalcule tout (la quantité × le prix unitaire). */
const lineSchema = z
  .object({
    label: text(2, 120),
    qty: z.number().positive().max(100000).refine(dec4, '4 décimales au maximum.'),
    unit_pi: z.number().positive().max(1_000_000).refine(dec4, '4 décimales au maximum.'),
  })
  .strict();

export const quoteUpsertSchema = z
  .object({
    lines: z.array(lineSchema).min(1, 'Ajoutez au moins une ligne.').max(30),
    extra_pi: z.number().min(0).max(1_000_000).refine(dec4, '4 décimales au maximum.').default(0),
    deposit_pi: z.number().min(0).max(1_000_000).refine(dec4, '4 décimales au maximum.').default(0),
    valid_until: day.optional().nullable(),
    description: optText(2000),
    send: z.boolean().default(false),
  })
  .strict();

export type QuoteLine = z.infer<typeof lineSchema>;

/** Total d'un devis : somme (quantité × prix unitaire) + frais supplémentaires, en nombres à 4 décimales. */
export function quoteTotal(lines: QuoteLine[], extra: number): number {
  return round4(lines.reduce((s, l) => s + round4(l.qty * l.unit_pi), 0) + extra);
}

export const paymentKindSchema = z.object({ kind: z.enum(['fee', 'deposit', 'balance', 'full']) }).strict();
export const scheduleSchema = z.object({ date: day }).strict();
export const quoteStatusSchema = z.object({ status: z.enum(['in_progress', 'completed', 'cancelled']) }).strict();
export const quotePaymentIdSchema = z.object({ paymentId: z.string().min(3).max(200) }).strict();
export const quotePaymentCompleteSchema = z.object({ paymentId: z.string().min(3).max(200), txid: z.string().min(3).max(200) }).strict();

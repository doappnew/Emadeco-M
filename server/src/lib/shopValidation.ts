import { z } from 'zod';
import { clean } from './validation.js';

const pre = (v: unknown) => (typeof v === 'string' ? clean(v) : v);
const text = (min: number, max: number) => z.preprocess(pre, z.string().min(min).max(max));
const optText = (max: number) => z.preprocess(pre, z.string().max(max).optional().nullable());
const uuid = z.string().uuid();

const imagePath = z
  .string()
  .max(300)
  .refine((u) => u.startsWith('/img/') || u.startsWith('products/'), 'Chemin d’image invalide.');

/** Prix en Pi : positif, 4 décimales au plus. */
const pricePi = z
  .number()
  .positive('Le prix doit être supérieur à 0.')
  .max(100000)
  .refine((n) => Math.abs(n * 10000 - Math.round(n * 10000)) < 1e-6, '4 décimales au maximum.');

export const PROVINCES = ['AB', 'BC', 'MB', 'NB', 'NL', 'NS', 'NT', 'NU', 'ON', 'PE', 'QC', 'SK', 'YT'] as const;

/** Code postal canadien : A1A 1A1 (espace facultatif à la saisie, majuscules ensuite). */
const postalCode = z.preprocess(
  (v) => {
    if (typeof v !== 'string') return v;
    const c = v.replace(/\s+/g, '').toUpperCase();
    return /^[A-Z][0-9][A-Z][0-9][A-Z][0-9]$/.test(c) ? `${c.slice(0, 3)} ${c.slice(3)}` : v;
  },
  z.string().regex(/^[A-Z][0-9][A-Z] [0-9][A-Z][0-9]$/, 'Code postal invalide (exemple : H2X 1Y4).'),
);

/** Province ou territoire déduit de la première lettre du code postal canadien (la ville n'est pas demandée). */
export function provinceOfPostal(code: string): string | null {
  const c = code.replace(/\s+/g, '').toUpperCase();
  const map: Record<string, string> = { A: 'NL', B: 'NS', C: 'PE', E: 'NB', G: 'QC', H: 'QC', J: 'QC', K: 'ON', L: 'ON', M: 'ON', N: 'ON', P: 'ON', R: 'MB', S: 'SK', T: 'AB', V: 'BC', Y: 'YT' };
  if (c[0] === 'X') return /^X0[ABC]/.test(c) ? 'NU' : 'NT';
  return map[c[0] ?? ''] ?? null;
}

/** Adresse de livraison au Canada : appartement, numéro civique, rue et code postal (comme dans les pays développés). */
export const deliverySchema = z
  .object({
    recipient_name: text(2, 80),
    phone: z.preprocess(pre, z.string().regex(/^[+0-9 ()-]{6,30}$/, 'Numéro de téléphone invalide.')),
    apartment: optText(20),
    street_number: text(1, 12),
    street_name: text(3, 120),
    postal_code: postalCode,
    notes: optText(500),
  })
  .strict()
  .refine((d) => provinceOfPostal(d.postal_code) !== null, { message: 'Code postal canadien invalide.', path: ['postal_code'] });

export const orderCreateSchema = z
  .object({
    product_id: uuid,
    quantity: z.number().int().min(1).max(50),
    delivery: deliverySchema,
  })
  .strict();

export const productCreateSchema = z
  .object({
    title: text(2, 120),
    description: optText(1500),
    category_id: uuid.nullable().optional(),
    price_pi: pricePi,
    image_path: imagePath.nullable().optional(),
    is_active: z.boolean().default(true),
    sort_order: z.number().int().min(0).max(100000).default(0),
    kind: z.enum(['service', 'product']).default('product'),
  })
  .strict();

export const productUpdateSchema = z
  .object({
    kind: z.enum(['service', 'product']).optional(),
    title: text(2, 120).optional(),
    description: optText(1500),
    category_id: uuid.nullable().optional(),
    price_pi: pricePi.optional(),
    image_path: imagePath.nullable().optional(),
    is_active: z.boolean().optional(),
    sort_order: z.number().int().min(0).max(100000).optional(),
  })
  .strict();

export const orderAdminSchema = z
  .object({
    status: z.enum(['preparing', 'delivered', 'cancelled']),
    admin_note: optText(500),
  })
  .strict();

export const paymentIdSchema = z.object({ paymentId: z.string().min(1).max(128) }).strict();
export const paymentCompleteSchema = z
  .object({ paymentId: z.string().min(1).max(128), txid: z.string().min(1).max(256) })
  .strict();

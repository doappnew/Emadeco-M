import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { logAdmin, notify, type Ctx } from '../domain.js';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors.js';
import { ah, idParam, parse } from '../lib/http.js';
import { amt, approvePayment, completePayment, getPayment, type PiPayment } from '../lib/piPayments.js';
import {
  paymentKindSchema,
  quotePaymentCompleteSchema,
  quotePaymentIdSchema,
  quoteRequestSchema,
  quoteStatusSchema,
  quoteTotal,
  quoteUpsertSchema,
  round4,
  scheduleSchema,
} from '../lib/quoteValidation.js';
import { nn } from '../lib/validation.js';
import { requireAuth, requireRole } from '../middleware.js';
import { StoreError, type Row } from '../store/types.js';

export const QUOTE_LABELS: Record<string, string> = {
  awaiting_fee: 'Frais de demande à régler',
  new: 'Demande envoyée',
  quote_sent: 'Devis reçu',
  declined: 'Devis décliné',
  accepted: 'Devis accepté',
  scheduled: 'Prestation planifiée',
  in_progress: 'En cours',
  completed: 'Terminée',
  cancelled: 'Annulée',
};
const KIND_LABELS: Record<string, string> = { fee: 'frais de demande', deposit: 'acompte', balance: 'solde', full: 'paiement total' };
const PAYABLE_REQUEST = ['quote_sent', 'accepted', 'scheduled', 'in_progress'];
const today = () => new Date().toISOString().slice(0, 10);

type Kind = 'fee' | 'deposit' | 'balance' | 'full';

/**
 * Montant attendu pour un type de paiement — décidé UNIQUEMENT par le serveur, à partir de la demande,
 * du devis et des paiements déjà confirmés. Sert à préparer, approuver et terminer un paiement.
 */
export function expectedAmount(kind: Kind, req: Row, quote: Row | undefined, pays: Row[], feePi: number): number {
  if (kind === 'fee') {
    if (req.status !== 'awaiting_fee') throw conflict('Les frais de demande sont déjà réglés ou la demande est fermée.', 'not_payable');
    if (feePi <= 0) throw conflict('Aucun frais à régler pour cette demande.', 'not_payable');
    return feePi;
  }
  if (!quote || !['sent', 'accepted'].includes(quote.status as string)) throw conflict('Aucun devis à payer pour cette demande.', 'no_quote');
  if (!PAYABLE_REQUEST.includes(req.status as string)) throw conflict('Cette demande n’accepte plus de paiement.', 'not_payable');
  const paid = round4(pays.filter((p) => p.status === 'confirmed' && p.kind !== 'fee').reduce((s, p) => s + Number(p.amount_pi), 0));
  const total = Number(quote.total_pi);
  const dep = Number(quote.deposit_pi);
  if (quote.status === 'sent' && quote.valid_until && (quote.valid_until as string) < today()) throw conflict('Ce devis a expiré. Demandez-en un nouveau.', 'quote_expired');
  if (paid >= total) throw conflict('Ce devis est déjà entièrement payé.', 'already_paid');
  if (kind === 'deposit') {
    if (dep <= 0 || paid > 0) throw conflict('L’acompte n’est pas disponible pour ce devis.', 'not_payable');
    return dep;
  }
  if (kind === 'full') {
    if (paid > 0) throw conflict('Un paiement a déjà été effectué : réglez le solde.', 'not_payable');
    return total;
  }
  if (paid <= 0) throw conflict('Réglez d’abord l’acompte ou la totalité.', 'not_payable');
  return round4(total - paid);
}

function quoteView(q: Row) {
  return {
    id: q.id as string,
    status: q.status as string,
    lines: (q.lines as { label: string; qty: number; unit_pi: number }[]).map((l) => ({ ...l, subtotal_pi: round4(l.qty * l.unit_pi) })),
    extra_pi: Number(q.extra_pi),
    total_pi: Number(q.total_pi),
    deposit_pi: Number(q.deposit_pi),
    valid_until: (q.valid_until as string | null) ?? null,
    description: (q.description as string | null) ?? null,
    sent_at: (q.sent_at as string | null) ?? null,
  };
}

const paymentView = (p: Row) => ({
  id: p.id as string,
  kind: p.kind as string,
  kind_label: KIND_LABELS[p.kind as string] ?? (p.kind as string),
  amount_pi: Number(p.amount_pi),
  status: p.status as string,
  confirmed_at: (p.confirmed_at as string | null) ?? null,
});

/** Demandes de devis : côté client (création, paiement Pi, réponse au devis) et côté administrateur. */
export function quoteRoutes(ctx: Ctx) {
  const { store, config } = ctx;
  const pi = { apiBase: config.pi.apiBase, apiKey: config.pi.apiKey, fetchImpl: ctx.fetchImpl };
  const feePi = config.quoteFeePi;
  const r = Router();
  r.use(requireAuth);

  const createLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 20,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: { message: 'Trop de demandes. Réessayez plus tard.', code: 'rate_limited' } },
  });

  const load = async (requestId: string) => {
    const [req] = await store.select('quote_requests', { eq: { id: requestId }, limit: 1 });
    if (!req) return null;
    const [quote] = await store.select('quotes', { eq: { request_id: requestId }, limit: 1 });
    const pays = await store.select('quote_payments', { eq: { request_id: requestId }, order: { col: 'created_at', asc: true } });
    return { req, quote, pays };
  };

  /** Paiements que le client peut lancer maintenant (le montant vient du serveur). */
  function payOptions(req: Row, quote: Row | undefined, pays: Row[]) {
    const out: { kind: Kind; amount_pi: number }[] = [];
    for (const kind of ['fee', 'deposit', 'full', 'balance'] as Kind[]) {
      try {
        out.push({ kind, amount_pi: expectedAmount(kind, req, quote, pays, feePi) });
      } catch {
        /* non disponible */
      }
    }
    return out;
  }

  const clientView = (d: NonNullable<Awaited<ReturnType<typeof load>>>) => {
    const { req, quote, pays } = d;
    const visibleQuote = quote && quote.status !== 'draft' ? quote : undefined;
    const confirmed = pays.filter((p) => p.status === 'confirmed');
    return {
      id: req.id as string,
      status: req.status as string,
      status_label: QUOTE_LABELS[req.status as string] ?? (req.status as string),
      service_title: req.service_title as string,
      product_id: (req.product_id as string | null) ?? null,
      contact_name: req.contact_name as string,
      phone: req.phone as string,
      guests: (req.guests as number | null) ?? null,
      event_date: (req.event_date as string | null) ?? null,
      event_place: (req.event_place as string | null) ?? null,
      details: req.details as string,
      scheduled_for: (req.scheduled_for as string | null) ?? null,
      created_at: req.created_at as string,
      fee_pi: feePi,
      quote: visibleQuote ? quoteView(visibleQuote) : null,
      payments: confirmed.map(paymentView),
      paid_pi: round4(confirmed.filter((p) => p.kind !== 'fee').reduce((s, p) => s + Number(p.amount_pi), 0)),
      pay_options: payOptions(req, visibleQuote, pays),
    };
  };

  const mine = async (id: string, clientId: string) => {
    const d = await load(id);
    if (!d || d.req.client_id !== clientId) throw notFound('Demande introuvable.');
    return d;
  };

  const notifyAdmins = async (title: string, body: string) => {
    const admins = await store.select('profiles', { eq: { role: 'admin', status: 'active' } });
    await Promise.all(admins.map((a) => notify(store, { user_id: a.id, type: 'system', title, body })));
  };

  // ------------------------------------------------------------ Demande de devis
  r.post(
    '/requests',
    createLimiter,
    ah(async (req, res) => {
      const b = parse(quoteRequestSchema, req.body);
      let title = nn(b.service_title) ?? 'Demande personnalisée';
      let productId: string | null = null;
      if (b.product_id) {
        const [p] = await store.select('products', { eq: { id: b.product_id, is_active: true }, limit: 1 });
        if (!p || ((p.kind as string | undefined) ?? 'product') === 'product') throw notFound('Ce service n’est plus disponible.');
        title = p.title as string;
        productId = p.id as string;
      }
      if (title.length < 2) title = 'Demande personnalisée';
      if (b.event_date && b.event_date < today()) throw badRequest('La date de l’événement ne peut pas être passée.');
      const open = await store.count('quote_requests', { eq: { client_id: req.user!.id, status: 'awaiting_fee' } });
      if (open >= 10) throw conflict('Vous avez trop de demandes dont les frais ne sont pas réglés. Réglez ou annulez-en.', 'too_many_open');
      const free = feePi <= 0;
      const [row] = await store.insert('quote_requests', {
        client_id: req.user!.id,
        product_id: productId,
        service_title: title.slice(0, 160),
        contact_name: b.contact_name,
        phone: b.phone,
        guests: b.guests ?? null,
        event_date: b.event_date ?? null,
        event_place: nn(b.event_place),
        details: b.details,
        status: free ? 'new' : 'awaiting_fee',
        scheduled_for: null,
        fee_paid_at: free ? new Date().toISOString() : null,
      });
      if (free) await notifyAdmins('Nouvelle demande de devis', `${title} — ${b.contact_name}`);
      res.status(201).json({ request: clientView((await load(row!.id as string))!) });
    }),
  );

  r.get(
    '/requests',
    ah(async (req, res) => {
      const rows = await store.select('quote_requests', { eq: { client_id: req.user!.id }, order: { col: 'created_at', asc: false }, limit: 100 });
      const out = await Promise.all(rows.map(async (row) => clientView((await load(row.id as string))!)));
      res.json({ requests: out });
    }),
  );

  r.get(
    '/requests/:id',
    ah(async (req, res) => {
      res.json({ request: clientView(await mine(idParam(req), req.user!.id)) });
    }),
  );

  r.post(
    '/requests/:id/cancel',
    ah(async (req, res) => {
      const d = await mine(idParam(req), req.user!.id);
      if (d.req.status !== 'awaiting_fee') throw conflict('Seule une demande dont les frais ne sont pas réglés peut être annulée.');
      await store.update('quote_requests', { eq: { id: d.req.id, status: 'awaiting_fee' } }, { status: 'cancelled' });
      await store.update('quote_payments', { eq: { request_id: d.req.id, status: 'pending' } }, { status: 'cancelled' });
      res.json({ request: clientView((await load(d.req.id as string))!) });
    }),
  );

  r.post(
    '/requests/:id/decline',
    ah(async (req, res) => {
      const d = await mine(idParam(req), req.user!.id);
      const paid = d.pays.some((p) => p.status === 'confirmed' && p.kind !== 'fee');
      if (d.req.status !== 'quote_sent' || !d.quote || d.quote.status !== 'sent' || paid) throw conflict('Ce devis ne peut plus être décliné.');
      await store.update('quotes', { eq: { id: d.quote.id, status: 'sent' } }, { status: 'declined' });
      await store.update('quote_requests', { eq: { id: d.req.id, status: 'quote_sent' } }, { status: 'declined' });
      await store.update('quote_payments', { eq: { request_id: d.req.id, status: 'pending' } }, { status: 'cancelled' });
      await notifyAdmins('Devis décliné', `${d.req.service_title} — ${d.req.contact_name}`);
      res.json({ request: clientView((await load(d.req.id as string))!) });
    }),
  );

  // ------------------------------------------------------------ Paiement : préparer (le serveur fixe le montant)
  r.post(
    '/requests/:id/payments',
    createLimiter,
    ah(async (req, res) => {
      const { kind } = parse(paymentKindSchema, req.body);
      const d = await mine(idParam(req), req.user!.id);
      const amount = expectedAmount(kind, d.req, d.quote, d.pays, feePi);
      const max = config.pi.maxPayment;
      if (max !== null && amount > max) throw badRequest(`Montant maximal autorisé par paiement : ${max} Pi.`, 'max_payment_exceeded');
      // Un seul paiement en préparation à la fois pour cette demande.
      await store.update('quote_payments', { eq: { request_id: d.req.id, status: 'pending' }, neq: { kind } }, { status: 'cancelled' });
      const [again] = await store.select('quote_payments', { eq: { request_id: d.req.id, status: 'pending', kind }, limit: 1 });
      let row: Row;
      if (again) {
        [row] = await store.update('quote_payments', { eq: { id: again.id, status: 'pending' } }, { amount_pi: amount, pi_payment_id: null }) as Row[];
      } else {
        [row] = await store.insert('quote_payments', { request_id: d.req.id, client_id: req.user!.id, kind, amount_pi: amount, status: 'pending', pi_payment_id: null, pi_txid: null, confirmed_at: null });
      }
      res.status(201).json({
        payment: { id: row!.id as string, kind, amount_pi: amount },
        memo: `EMADECO — ${KIND_LABELS[kind]} — ${String(d.req.service_title).slice(0, 60)}`,
      });
    }),
  );

  // ------------------------------------------------------------ Paiement Pi : approuver / terminer / reprendre
  async function paymentRow(payment: PiPayment, user: Row) {
    const rowId = payment.metadata?.quote_payment_id;
    if (typeof rowId !== 'string' || !/^[0-9a-f-]{36}$/i.test(rowId)) throw badRequest('Paiement sans demande de devis associée.');
    const [row] = await store.select('quote_payments', { eq: { id: rowId }, limit: 1 });
    if (!row || row.client_id !== user.id) throw forbidden('Ce paiement ne correspond à aucune de vos demandes.');
    if (payment.user_uid !== user.pi_uid) throw forbidden('Ce paiement appartient à un autre compte Pi.');
    if (amt(payment.amount) !== amt(row.amount_pi)) throw conflict('Le montant du paiement ne correspond pas à la demande.', 'amount_mismatch');
    return row;
  }

  /** Revérifie que le montant du paiement est toujours exactement celui que le serveur attend. */
  async function recheck(row: Row) {
    const d = (await load(row.request_id as string))!;
    const exp = expectedAmount(row.kind as Kind, d.req, d.quote, d.pays, feePi);
    if (amt(exp) !== amt(row.amount_pi)) throw conflict('Le montant du paiement ne correspond plus à la demande.', 'amount_mismatch');
    return d;
  }

  async function approveFlow(payment: PiPayment, user: Row) {
    const row = await paymentRow(payment, user);
    if (row.status === 'confirmed') {
      if (row.pi_payment_id === payment.identifier) return row;
      throw conflict('Ce paiement est déjà réglé.', 'not_payable');
    }
    if (row.status !== 'pending') throw conflict('Ce paiement n’est plus en attente.', 'not_payable');
    await recheck(row);
    if (row.pi_payment_id && row.pi_payment_id !== payment.identifier) throw conflict('Un autre paiement Pi est déjà associé.', 'not_payable');
    if (!row.pi_payment_id) await store.update('quote_payments', { eq: { id: row.id, status: 'pending' } }, { pi_payment_id: payment.identifier });
    if (!payment.status?.developer_approved) await approvePayment(pi, payment.identifier);
    return row;
  }

  async function applyConfirmed(row: Row, user: Row) {
    const d = (await load(row.request_id as string))!;
    const title = d.req.service_title as string;
    if (row.kind === 'fee') {
      await store.update('quote_requests', { eq: { id: d.req.id, status: 'awaiting_fee' } }, { status: 'new', fee_paid_at: new Date().toISOString() });
      await notify(store, { user_id: user.id as string, type: 'system', title: 'Demande de devis envoyée', body: `Frais réglés. Nous étudions « ${title} » et vous envoyons un devis.` });
      await notifyAdmins('Nouvelle demande de devis', `${title} — ${d.req.contact_name}`);
      return;
    }
    if (d.quote?.status === 'sent') await store.update('quotes', { eq: { id: d.quote.id, status: 'sent' } }, { status: 'accepted' });
    await store.update('quote_requests', { eq: { id: d.req.id, status: 'quote_sent' } }, { status: 'accepted' });
    await notify(store, { user_id: user.id as string, type: 'system', title: 'Paiement reçu', body: `Votre ${KIND_LABELS[row.kind as string]} pour « ${title} » est bien reçu.` });
    await notifyAdmins('Paiement de devis reçu', `${title} — ${KIND_LABELS[row.kind as string]} de ${Number(row.amount_pi)} Pi (${d.req.contact_name})`);
  }

  async function completeFlow(payment: PiPayment, user: Row, txid: string) {
    const [row] = await store.select('quote_payments', { eq: { pi_payment_id: payment.identifier }, limit: 1 });
    if (!row || row.client_id !== user.id) throw notFound('Paiement introuvable.');
    if (row.status === 'confirmed') return row; // idempotent : rappel en double du SDK Pi
    if (row.status !== 'pending') throw conflict('Ce paiement n’est plus en attente.', 'not_payable');
    if (payment.user_uid !== user.pi_uid) throw forbidden('Ce paiement appartient à un autre compte Pi.');
    if (amt(payment.amount) !== amt(row.amount_pi)) throw conflict('Le montant du paiement ne correspond pas à la demande.', 'amount_mismatch');
    await recheck(row);
    const chainTx = payment.transaction?.txid;
    if (chainTx && chainTx !== txid) throw badRequest('Identifiant de transaction incohérent.');
    // Le paiement n'est confirmé qu'après l'accord de la plateforme Pi (si elle refuse, rien ne change ici).
    if (!payment.status?.developer_completed) await completePayment(pi, payment.identifier, chainTx ?? txid);
    let done: Row[];
    try {
      done = await store.update('quote_payments', { eq: { id: row.id, status: 'pending' } }, { status: 'confirmed', pi_txid: chainTx ?? txid, confirmed_at: new Date().toISOString() });
    } catch (e) {
      if (e instanceof StoreError && e.code === '23505') return (await store.select('quote_payments', { eq: { id: row.id }, limit: 1 }))[0]!;
      throw e;
    }
    if (!done[0]) return (await store.select('quote_payments', { eq: { id: row.id }, limit: 1 }))[0]!;
    await applyConfirmed(done[0], user);
    return done[0];
  }

  r.post(
    '/payments/approve',
    ah(async (req, res) => {
      const { paymentId } = parse(quotePaymentIdSchema, req.body);
      await approveFlow(await getPayment(pi, paymentId), req.user!);
      res.json({ ok: true });
    }),
  );

  r.post(
    '/payments/complete',
    ah(async (req, res) => {
      const { paymentId, txid } = parse(quotePaymentCompleteSchema, req.body);
      const row = await completeFlow(await getPayment(pi, paymentId), req.user!, txid);
      res.json({ ok: true, request: clientView((await load(row.request_id as string))!) });
    }),
  );

  r.post(
    '/payments/incomplete',
    ah(async (req, res) => {
      const { paymentId } = parse(quotePaymentIdSchema, req.body);
      const payment = await getPayment(pi, paymentId);
      if (payment.status?.cancelled || payment.status?.user_cancelled) return res.json({ ok: true, state: 'cancelled' });
      await approveFlow(payment, req.user!);
      const txid = payment.transaction?.txid;
      if (txid) {
        const row = await completeFlow(payment, req.user!, txid);
        return res.json({ ok: true, state: 'completed', request: clientView((await load(row.request_id as string))!) });
      }
      res.json({ ok: true, state: 'approved' });
    }),
  );

  return r;
}

/** Côté administrateur : demandes payées, établissement du devis, planification. Les demandes non payées restent invisibles. */
export function adminQuoteRoutes(ctx: Ctx) {
  const { store } = ctx;
  const r = Router();
  r.use(requireRole('admin'));

  const visible = (q: Row) => q.fee_paid_at !== null && q.fee_paid_at !== undefined;

  async function adminView(req: Row) {
    const [quote] = await store.select('quotes', { eq: { request_id: req.id }, limit: 1 });
    const pays = (await store.select('quote_payments', { eq: { request_id: req.id, status: 'confirmed' }, order: { col: 'created_at', asc: true } })).map(paymentView);
    const [client] = await store.select('profiles', { eq: { id: req.client_id }, limit: 1 });
    return {
      id: req.id as string,
      status: req.status as string,
      status_label: QUOTE_LABELS[req.status as string] ?? (req.status as string),
      service_title: req.service_title as string,
      contact_name: req.contact_name as string,
      phone: req.phone as string,
      guests: (req.guests as number | null) ?? null,
      event_date: (req.event_date as string | null) ?? null,
      event_place: (req.event_place as string | null) ?? null,
      details: req.details as string,
      scheduled_for: (req.scheduled_for as string | null) ?? null,
      created_at: req.created_at as string,
      client: client ? { id: client.id as string, display_name: (client.display_name as string | null) ?? null, pi_username: client.pi_username as string } : null,
      quote: quote ? quoteView(quote) : null,
      payments: pays,
      paid_pi: round4(pays.filter((p) => p.kind !== 'fee').reduce((s, p) => s + p.amount_pi, 0)),
    };
  }

  const one = async (id: string) => {
    const [row] = await store.select('quote_requests', { eq: { id }, limit: 1 });
    if (!row || !visible(row)) throw notFound('Demande introuvable.');
    return row;
  };

  r.get(
    '/',
    ah(async (req, res) => {
      const status = typeof req.query.status === 'string' ? req.query.status : '';
      const rows = (await store.select('quote_requests', { order: { col: 'created_at', asc: false }, limit: 300 })).filter((q) => visible(q) && (!status || q.status === status));
      res.json({ requests: await Promise.all(rows.map(adminView)) });
    }),
  );

  r.get(
    '/:id',
    ah(async (req, res) => {
      res.json({ request: await adminView(await one(idParam(req))) });
    }),
  );

  /** Établit (ou modifie) le devis. Le serveur recalcule le total : le montant affiché par l'écran n'est qu'un aperçu. */
  r.put(
    '/:id/quote',
    ah(async (req, res) => {
      const b = parse(quoteUpsertSchema, req.body);
      const rq = await one(idParam(req));
      if (!['new', 'quote_sent'].includes(rq.status as string)) throw conflict('Le devis ne peut plus être modifié à ce stade.');
      const [existing] = await store.select('quotes', { eq: { request_id: rq.id }, limit: 1 });
      if (existing && !['draft', 'sent'].includes(existing.status as string)) throw conflict('Le devis ne peut plus être modifié.');
      const total = quoteTotal(b.lines, b.extra_pi);
      if (total <= 0) throw badRequest('Le total du devis doit être supérieur à 0.');
      if (b.deposit_pi >= total) throw badRequest('L’acompte doit être inférieur au total (laissez 0 pour aucun acompte).');
      if (b.valid_until && b.valid_until < new Date().toISOString().slice(0, 10)) throw badRequest('La date de validité ne peut pas être passée.');
      const patch = {
        lines: b.lines,
        extra_pi: b.extra_pi,
        total_pi: total,
        deposit_pi: b.deposit_pi,
        valid_until: b.valid_until ?? null,
        description: nn(b.description),
        status: b.send ? 'sent' : 'draft',
        sent_at: b.send ? new Date().toISOString() : null,
      };
      if (existing) await store.update('quotes', { eq: { id: existing.id } }, patch);
      else await store.insert('quotes', { request_id: rq.id, ...patch });
      if (b.send) {
        await store.update('quote_requests', { eq: { id: rq.id } }, { status: 'quote_sent' });
        await notify(store, { user_id: rq.client_id as string, type: 'system', title: 'Votre devis est prêt', body: `« ${rq.service_title} » : ${total} Pi. Consultez-le pour payer ou décliner.` });
      }
      await logAdmin(store, req.user!.id, b.send ? 'quote.send' : 'quote.draft', 'quote_request', rq.id as string, { total });
      res.json({ request: await adminView((await one(rq.id as string))) });
    }),
  );

  r.post(
    '/:id/schedule',
    ah(async (req, res) => {
      const { date } = parse(scheduleSchema, req.body);
      const rq = await one(idParam(req));
      if (!['accepted', 'scheduled'].includes(rq.status as string)) throw conflict('Planifiez après l’acceptation du devis par le client.');
      if (date < new Date().toISOString().slice(0, 10)) throw badRequest('La date de prestation ne peut pas être passée.');
      await store.update('quote_requests', { eq: { id: rq.id } }, { status: 'scheduled', scheduled_for: date });
      await notify(store, { user_id: rq.client_id as string, type: 'system', title: 'Prestation planifiée', body: `« ${rq.service_title} » : le ${date}.` });
      await logAdmin(store, req.user!.id, 'quote.schedule', 'quote_request', rq.id as string, { date });
      res.json({ request: await adminView(await one(rq.id as string)) });
    }),
  );

  const NEXT: Record<string, string[]> = {
    in_progress: ['scheduled'],
    completed: ['in_progress', 'scheduled'],
    cancelled: ['new', 'quote_sent'],
  };
  r.post(
    '/:id/status',
    ah(async (req, res) => {
      const { status } = parse(quoteStatusSchema, req.body);
      const rq = await one(idParam(req));
      if (!NEXT[status]!.includes(rq.status as string)) throw conflict('Ce changement de statut n’est pas possible à ce stade.');
      await store.update('quote_requests', { eq: { id: rq.id } }, { status });
      await notify(store, { user_id: rq.client_id as string, type: 'system', title: QUOTE_LABELS[status]!, body: `« ${rq.service_title} »` });
      await logAdmin(store, req.user!.id, 'quote.status', 'quote_request', rq.id as string, { status });
      res.json({ request: await adminView(await one(rq.id as string)) });
    }),
  );

  return r;
}

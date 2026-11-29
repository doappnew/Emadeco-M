import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { seedCategories, seedDemo } from '../src/store/demoData.js';
import { MemoryStore } from '../src/store/memory.js';
import { fakePiFetch } from './helpers.js';

function makePi() {
  const payments = new Map<string, any>();
  const calls: string[] = [];
  const fetchImpl = async (url: string, init?: RequestInit): Promise<Response> => {
    if (url.endsWith('/me')) return fakePiFetch(url, init);
    const m = url.match(/\/payments\/([^/]+)(?:\/(approve|complete))?$/);
    if (!m) return new Response('{}', { status: 404 });
    const p = payments.get(m[1]!);
    if (!p) return new Response('{"error":"payment_not_found"}', { status: 404 });
    if (!m[2]) return new Response(JSON.stringify(p), { status: 200 });
    calls.push(`${m[2]}:${m[1]}`);
    if (m[2] === 'approve') p.status.developer_approved = true;
    else {
      p.status.developer_completed = true;
      p.transaction = { txid: JSON.parse(String(init?.body)).txid, verified: true };
    }
    return new Response(JSON.stringify(p), { status: 200 });
  };
  const add = (id: string, over: Record<string, unknown>) =>
    payments.set(id, { identifier: id, status: { developer_approved: false, developer_completed: false, cancelled: false, user_cancelled: false }, transaction: null, ...over });
  return { fetchImpl, calls, add };
}

async function setup(extra: Record<string, string> = {}) {
  const config = loadConfig({ NODE_ENV: 'test', SESSION_SECRET: 'test-secret-test-secret-test-secret-123456', ADMIN_PI_USERNAMES: 'boss', PI_API_KEY: 'test-api-key', ...extra } as NodeJS.ProcessEnv);
  const store = new MemoryStore();
  await seedCategories(store);
  await seedDemo(store);
  const pi = makePi();
  const http = request(createApp({ config, store, fetchImpl: pi.fetchImpl }));
  const login = async (name: string) => {
    const r = await http.post('/api/auth/pi').send({ accessToken: `tok-${name}-0123456789` });
    return { auth: { Authorization: `Bearer ${r.body.token}` }, id: r.body.profile.id as string, uid: `pi-uid-${name}` };
  };
  return { http, store, pi, login };
}

const body = { contact_name: 'Awa Koffi', phone: '+229 97 00 00 00', guests: 80, details: 'Mariage de 80 invités, salle à décorer en rose et or.' };
const lines = [{ label: 'Décoration salle', qty: 1, unit_pi: 2 }, { label: 'Chaises', qty: 80, unit_pi: 0.01 }];

async function pay(s: Awaited<ReturnType<typeof setup>>, u: { auth: any; uid: string }, requestId: string, kind: string, pid: string) {
  const prep = await s.http.post(`/api/quotes/requests/${requestId}/payments`).set(u.auth).send({ kind });
  expect(prep.status).toBe(201);
  s.pi.add(pid, { user_uid: u.uid, amount: prep.body.payment.amount_pi, metadata: { quote_payment_id: prep.body.payment.id } });
  expect((await s.http.post('/api/quotes/payments/approve').set(u.auth).send({ paymentId: pid })).status).toBe(200);
  return s.http.post('/api/quotes/payments/complete').set(u.auth).send({ paymentId: pid, txid: `tx-${pid}` });
}

describe('devis — demande et frais', () => {
  it('exige une connexion ; refuse tout montant envoyé par le navigateur', async () => {
    const s = await setup();
    expect((await s.http.post('/api/quotes/requests').send(body)).status).toBe(401);
    const u = await s.login('alice');
    expect((await s.http.post('/api/quotes/requests').set(u.auth).send({ ...body, total_pi: 1 })).status).toBe(400);
  });

  it('demande invisible de l’admin tant que les frais ne sont pas réglés, puis visible', async () => {
    const s = await setup();
    const u = await s.login('alice');
    const adm = await s.login('boss');
    const r = await s.http.post('/api/quotes/requests').set(u.auth).send(body);
    expect(r.status).toBe(201);
    expect(r.body.request.status).toBe('awaiting_fee');
    expect(r.body.request.pay_options).toEqual([{ kind: 'fee', amount_pi: 0.5 }]);
    expect((await s.http.get('/api/admin/quotes').set(adm.auth)).body.requests).toEqual([]);
    expect((await s.http.get(`/api/admin/quotes/${r.body.request.id}`).set(adm.auth)).status).toBe(404);
    const done = await pay(s, u, r.body.request.id, 'fee', 'pay-fee');
    expect(done.body.request.status).toBe('new');
    expect((await s.http.get('/api/admin/quotes').set(adm.auth)).body.requests.length).toBe(1);
    // idempotent
    expect((await s.http.post('/api/quotes/payments/complete').set(u.auth).send({ paymentId: 'pay-fee', txid: 'tx-pay-fee' })).status).toBe(200);
    expect(s.pi.calls.filter((c) => c.startsWith('complete:')).length).toBe(1);
  });

  it('frais à 0 : la demande arrive directement chez l’admin', async () => {
    const s = await setup({ QUOTE_FEE_PI: '0' });
    const u = await s.login('alice');
    const adm = await s.login('boss');
    expect((await s.http.post('/api/quotes/requests').set(u.auth).send(body)).body.request.status).toBe('new');
    expect((await s.http.get('/api/admin/quotes').set(adm.auth)).body.requests.length).toBe(1);
  });

  it('refuse un montant Pi différent et le paiement d’un autre client', async () => {
    const s = await setup();
    const u = await s.login('alice');
    const b = await s.login('bob');
    const r = (await s.http.post('/api/quotes/requests').set(u.auth).send(body)).body.request;
    const prep = await s.http.post(`/api/quotes/requests/${r.id}/payments`).set(u.auth).send({ kind: 'fee' });
    s.pi.add('pay-cheap', { user_uid: u.uid, amount: 0.0001, metadata: { quote_payment_id: prep.body.payment.id } });
    expect((await s.http.post('/api/quotes/payments/approve').set(u.auth).send({ paymentId: 'pay-cheap' })).status).toBe(409);
    s.pi.add('pay-ok', { user_uid: u.uid, amount: 0.5, metadata: { quote_payment_id: prep.body.payment.id } });
    expect((await s.http.post('/api/quotes/payments/approve').set(b.auth).send({ paymentId: 'pay-ok' })).status).toBe(403);
    expect((await s.http.get(`/api/quotes/requests/${r.id}`).set(b.auth)).status).toBe(404);
  });
});

describe('devis — parcours complet', () => {
  async function toSent() {
    const s = await setup();
    const u = await s.login('alice');
    const adm = await s.login('boss');
    const r = (await s.http.post('/api/quotes/requests').set(u.auth).send(body)).body.request;
    await pay(s, u, r.id, 'fee', 'pay-fee');
    return { s, u, adm, id: r.id as string };
  }

  it('le serveur recalcule le total ; client paie acompte puis solde ; admin planifie', async () => {
    const { s, u, adm, id } = await toSent();
    expect((await s.http.put(`/api/quotes/requests/${id}`).set(u.auth).send({})).status).toBe(404);
    expect((await s.http.put(`/api/admin/quotes/${id}/quote`).set(u.auth).send({ lines, send: true })).status).toBe(403);
    const q = await s.http.put(`/api/admin/quotes/${id}/quote`).set(adm.auth).send({ lines, extra_pi: 0.2, deposit_pi: 1, send: true, total_pi: 99 });
    expect(q.status).toBe(400); // total envoyé refusé
    const ok = await s.http.put(`/api/admin/quotes/${id}/quote`).set(adm.auth).send({ lines, extra_pi: 0.2, deposit_pi: 1, send: true });
    expect(ok.status).toBe(200);
    expect(ok.body.request.quote.total_pi).toBe(3);
    const view = (await s.http.get(`/api/quotes/requests/${id}`).set(u.auth)).body.request;
    expect(view.status).toBe('quote_sent');
    expect(view.pay_options.map((o: any) => `${o.kind}:${o.amount_pi}`).sort()).toEqual(['deposit:1', 'full:3']);
    const dep = await pay(s, u, id, 'deposit', 'pay-dep');
    expect(dep.body.request.status).toBe('accepted');
    expect(dep.body.request.pay_options).toEqual([{ kind: 'balance', amount_pi: 2 }]);
    expect((await s.http.post(`/api/quotes/requests/${id}/payments`).set(u.auth).send({ kind: 'full' })).status).toBe(409);
    expect((await s.http.post(`/api/quotes/requests/${id}/decline`).set(u.auth)).status).toBe(409);
    await pay(s, u, id, 'balance', 'pay-bal');
    expect((await s.http.post(`/api/quotes/requests/${id}/payments`).set(u.auth).send({ kind: 'balance' })).status).toBe(409);
    const sch = await s.http.post(`/api/admin/quotes/${id}/schedule`).set(adm.auth).send({ date: '2099-01-15' });
    expect(sch.body.request.status).toBe('scheduled');
    expect(sch.body.request.paid_pi).toBe(3);
    expect((await s.store.select('notifications', { eq: { user_id: adm.id } })).some((n) => n.title === 'Paiement de devis reçu')).toBe(true);
    const done = await s.http.post(`/api/admin/quotes/${id}/status`).set(adm.auth).send({ status: 'in_progress' });
    expect(done.body.request.status).toBe('in_progress');
  });

  it('paiement total, puis refus d’un devis', async () => {
    const { s, u, adm, id } = await toSent();
    await s.http.put(`/api/admin/quotes/${id}/quote`).set(adm.auth).send({ lines, send: true });
    const full = await pay(s, u, id, 'full', 'pay-full');
    expect(full.body.request.status).toBe('accepted');
    expect(full.body.request.pay_options).toEqual([]);
    const t = await toSent();
    await t.s.http.put(`/api/admin/quotes/${t.id}/quote`).set(t.adm.auth).send({ lines, send: true });
    const d = await t.s.http.post(`/api/quotes/requests/${t.id}/decline`).set(t.u.auth);
    expect(d.body.request.status).toBe('declined');
    expect((await t.s.http.post(`/api/quotes/requests/${t.id}/payments`).set(t.u.auth).send({ kind: 'full' })).status).toBe(409);
  });

  it('pas de devis ni de paiement avant le règlement des frais ; acompte ≥ total refusé', async () => {
    const s = await setup();
    const u = await s.login('alice');
    const adm = await s.login('boss');
    const r = (await s.http.post('/api/quotes/requests').set(u.auth).send(body)).body.request;
    expect((await s.http.put(`/api/admin/quotes/${r.id}/quote`).set(adm.auth).send({ lines, send: true })).status).toBe(404);
    expect((await s.http.post(`/api/quotes/requests/${r.id}/payments`).set(u.auth).send({ kind: 'full' })).status).toBe(409);
    const t = await toSent();
    expect((await t.s.http.put(`/api/admin/quotes/${t.id}/quote`).set(t.adm.auth).send({ lines, deposit_pi: 5 })).status).toBe(400);
  });
});

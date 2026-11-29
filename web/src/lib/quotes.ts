import { api } from './api';
import { piPay } from './pi';

export type PayKind = 'fee' | 'deposit' | 'balance' | 'full';
export interface QuoteLine { label: string; qty: number; unit_pi: number; subtotal_pi?: number }
export interface QuoteDoc {
  id: string; status: string; lines: QuoteLine[]; extra_pi: number; total_pi: number; deposit_pi: number;
  valid_until: string | null; description: string | null; sent_at: string | null;
}
export interface QuotePay { id: string; kind: string; kind_label: string; amount_pi: number; status: string; confirmed_at: string | null }
export interface QuoteReq {
  id: string; status: string; status_label: string; service_title: string; product_id?: string | null;
  contact_name: string; phone: string; guests: number | null; event_date: string | null; event_place: string | null;
  details: string; scheduled_for: string | null; created_at: string; fee_pi?: number;
  quote: QuoteDoc | null; payments: QuotePay[]; paid_pi: number; pay_options?: { kind: PayKind; amount_pi: number }[];
  client?: { id: string; display_name: string | null; pi_username: string } | null;
}

export const QUOTE_TONE: Record<string, 'info' | 'warn' | 'ok' | 'bad' | 'muted'> = {
  awaiting_fee: 'warn', new: 'info', quote_sent: 'warn', accepted: 'ok', scheduled: 'ok', in_progress: 'info', completed: 'ok', declined: 'bad', cancelled: 'muted',
};
export const KIND_LABEL: Record<PayKind, string> = { fee: 'Régler les frais de demande', deposit: 'Payer l’acompte', full: 'Payer la totalité', balance: 'Payer le solde' };

/** Prépare un paiement (le serveur fixe le montant), puis le lance : le navigateur ne décide d'aucun montant. */
export async function payQuote(requestId: string, kind: PayKind, sandbox: boolean) {
  const prep = await api.post<{ payment: { id: string; amount_pi: number }; memo: string }>(`/quotes/requests/${requestId}/payments`, { kind });
  return piPay({
    sandbox,
    amount: prep.payment.amount_pi,
    memo: prep.memo,
    metadata: { quote_payment_id: prep.payment.id },
    onApprove: (paymentId) => api.post('/quotes/payments/approve', { paymentId }).then(() => undefined),
    onComplete: (paymentId, txid) => api.post('/quotes/payments/complete', { paymentId, txid }).then(() => undefined),
    onIncomplete: (paymentId) => api.post('/quotes/payments/incomplete', { paymentId }).then(() => undefined),
  });
}

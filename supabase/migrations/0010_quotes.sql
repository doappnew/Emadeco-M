-- EMADECO — demandes de devis : demande payante (frais), devis établi par l'administrateur,
-- paiements (frais, acompte, solde, totalité) vérifiés côté serveur.
-- Séparé des demandes aux prestataires (service_requests), qui ne contiennent aucun montant.

create table public.quote_requests (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid not null references public.profiles(id) on delete cascade,
  product_id    uuid references public.products(id) on delete set null,
  service_title text not null check (char_length(service_title) between 2 and 160),
  contact_name  text not null check (char_length(contact_name) between 2 and 80),
  phone         text not null check (phone ~ '^[+0-9 ()-]{6,30}$'),
  guests        integer check (guests is null or guests between 1 and 5000),
  event_date    date,
  event_place   text check (event_place is null or char_length(event_place) <= 200),
  details       text not null check (char_length(details) between 10 and 2000),
  status        text not null default 'awaiting_fee'
                check (status in ('awaiting_fee','new','quote_sent','declined','accepted','scheduled','in_progress','completed','cancelled')),
  scheduled_for date,
  fee_paid_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index quote_requests_client on public.quote_requests (client_id, created_at desc);
create index quote_requests_status on public.quote_requests (status, created_at desc);
create trigger quote_requests_updated before update on public.quote_requests
  for each row execute function public.set_updated_at();

create table public.quotes (
  id          uuid primary key default gen_random_uuid(),
  request_id  uuid not null unique references public.quote_requests(id) on delete cascade,
  lines       jsonb not null default '[]'::jsonb,
  extra_pi    numeric(14,4) not null default 0 check (extra_pi >= 0),
  total_pi    numeric(14,4) not null check (total_pi > 0),
  deposit_pi  numeric(14,4) not null default 0 check (deposit_pi >= 0),
  valid_until date,
  description text check (description is null or char_length(description) <= 2000),
  status      text not null default 'draft' check (status in ('draft','sent','accepted','declined')),
  sent_at     timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (deposit_pi < total_pi)
);
create trigger quotes_updated before update on public.quotes
  for each row execute function public.set_updated_at();

create table public.quote_payments (
  id            uuid primary key default gen_random_uuid(),
  request_id    uuid not null references public.quote_requests(id) on delete cascade,
  client_id     uuid not null references public.profiles(id) on delete cascade,
  kind          text not null check (kind in ('fee','deposit','balance','full')),
  amount_pi     numeric(14,4) not null check (amount_pi > 0),
  status        text not null default 'pending' check (status in ('pending','confirmed','cancelled')),
  pi_payment_id text,
  pi_txid       text,
  confirmed_at  timestamptz,
  created_at    timestamptz not null default now()
);
create index quote_payments_request on public.quote_payments (request_id);
-- Un seul paiement confirmé de chaque type par demande (jamais deux fois les frais, l'acompte, le solde ou la totalité).
create unique index quote_payments_once on public.quote_payments (request_id, kind) where status = 'confirmed';
-- Un identifiant de paiement Pi ne sert qu'une fois.
create unique index quote_payments_pi_id on public.quote_payments (pi_payment_id) where pi_payment_id is not null;

alter table public.quote_requests enable row level security;
alter table public.quotes         enable row level security;
alter table public.quote_payments enable row level security;
-- Aucune politique : l'accès se fait uniquement par le serveur (clé de service).

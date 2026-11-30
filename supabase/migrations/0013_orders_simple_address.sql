-- EMADECO — adresse canadienne simplifiée : la ville n'est plus demandée (code postal, rue, numéro civique, appartement).
alter table public.orders alter column city drop not null;

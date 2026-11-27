-- EMADECO — adresse de livraison canadienne : province et code postal.
-- L'adresse (appartement, numéro, rue) reste dans la colonne « address », composée par le serveur.
alter table public.orders
  add column province    text check (province is null or province in ('AB','BC','MB','NB','NL','NS','NT','NU','ON','PE','QC','SK','YT')),
  add column postal_code text check (postal_code is null or postal_code ~ '^[A-Z][0-9][A-Z] [0-9][A-Z][0-9]$');

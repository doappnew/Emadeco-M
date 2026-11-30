-- EMADECO — le catalogue de services est aligné sur Testnet : 26 services (photos u14–u39). Retire les 13 premiers exemples.
delete from public.products where kind = 'service' and image_path ~ '^/img/shop/u(0[1-9]|1[0-3])\.webp$';

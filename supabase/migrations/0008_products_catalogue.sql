-- EMADECO — catalogue de départ : produits d'exemple avec prix d'exemple (en Pi).
-- Les prix et les textes sont modifiables à tout moment dans Administration → Produits.
insert into public.products (category_id, title, description, image_path, price_pi, sort_order)
select c.id, v.title, v.descr, v.img, v.tarif_pi, v.ord
from (values
  ('mariages-ceremonies',   'Scène des mariés drapée champagne',           'Fauteuil des mariés sur estrade blanche, drapés champagne, lustres et massifs de roses pastel.',                '/img/shop/u04.webp', 180, 10),
  ('mariages-ceremonies',   'Décor de salle lavande et chandelier',        'Tables d’honneur fleuries dans des tons lavande et rose, chandelier, chaises blanches et arches en fond.',    '/img/shop/u03.webp', 150, 20),
  ('mariages-ceremonies',   'Plafond floral blanc suspendu',               'Nuage de fleurs blanches suspendu sur arches, pour une salle de réception lumineuse.',                         '/img/shop/u02.webp', 120, 30),
  ('mariages-ceremonies',   'Décor d’église, bancs fleuris',               'Bouquets blancs et rubans de tulle sur les bancs, pour une allée de cérémonie élégante.',                      '/img/shop/u13.webp', 110, 40),
  ('mariages-ceremonies',   'Allée de cérémonie avec tapis rouge',         'Arche fleurie, tapis rouge, bouquets d’allée et décor d’autel pour une cérémonie en salle.',                  '/img/shop/u06.webp', 95,  50),
  ('mariages-ceremonies',   'Centres de table bleu royal et blanc (lot de 3)', 'Compositions florales basses bleu royal, blanc et pêche, avec verdure.',                                    '/img/shop/u10.webp', 60,  60),
  ('anniversaires-fetes',   'Arche de ballons rose poudré et roses',       'Arche de ballons dans des tons de rose et pêche, fleurs fraîches et papillons dorés, avec enseigne lumineuse.', '/img/shop/u01.webp', 45,  70),
  ('anniversaires-fetes',   'Décor « Let’s Party » ballons rose et or',    'Guirlande de ballons rose, nude et métallisés, feuilles de palmier séchées et lettrage « Let’s Party ».',      '/img/shop/u12.webp', 55,  80),
  ('baby-showers-baptemes', 'Backdrop baby shower ourson',                 'Panneaux arqués blancs, cubes BABY, ourson en peluche, roses blanches et guirlande de ballons.',               '/img/shop/u08.webp', 70,  90),
  ('baby-showers-baptemes', 'Arche de ballons baby shower rose',           'Grand cadre de ballons rose et blanc nacré, hortensias roses, pampas et enseigne « baby shower ».',            '/img/shop/u11.webp', 65,  100),
  ('location-materiel',     'Fleurs géantes en papier sur pied (blanc et lilas)', 'Trois fleurs géantes sur tiges, feuillage tropical : décor de scène ou de photo.',                          '/img/shop/u09.webp', 55,  110),
  ('location-materiel',     'Fleurs géantes en papier, grand format',      'Fleurs géantes blanches et lilas au cœur doré, idéales pour un mur de fond ou une entrée.',                    '/img/shop/u07.webp', 40,  120),
  ('location-materiel',     'Trio de fleurs géantes en papier',            'Fleurs géantes blanches sur tiges vertes, pour allées et salles de réception.',                                '/img/shop/u05.webp', 35,  130)
) as v(slug, title, descr, img, tarif_pi, ord)
join public.service_categories c on c.slug = v.slug
where not exists (select 1 from public.products p where p.title = v.title);

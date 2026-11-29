-- EMADECO — 20 services de décoration supplémentaires (prix d'exemple en Pi, modifiables par l'administrateur).
insert into public.products (category_id, title, description, image_path, price_pi, sort_order)
select c.id, v.title, v.descr, v.img, v.tarif_pi, v.ord
from (values
  ('anniversaires-fetes', 'Backdrop rose poudré, éventails de palmes et roses', 'Fond rose poudré, éventails de palmes dorées, plumes de pampas et roses, table drapée de tulle pêche.', '/img/shop/u14.webp', 0.5, 140),
  ('mariages-ceremonies', 'Arche de roses et table d’honneur en tulle rose', 'Arche de roses roses et blanches, drapés de tulle rose lumineux et table d’honneur assortie.', '/img/shop/u15.webp', 1, 150),
  ('mariages-ceremonies', 'Backdrop rouge et blanc, lys et roses', 'Rideau lumineux blanc, drapé de velours rouge, lys, roses rouges et feuillage doré.', '/img/shop/u16.webp', 1, 160),
  ('mariages-ceremonies', 'Mur de drapés blancs et glycines fleuries', 'Drapés blancs noués, glycines suspendues et bouquets de roses blanches pour un fond romantique.', '/img/shop/u17.webp', 0.5, 170),
  ('mariages-ceremonies', 'Scène d’arche de grandes fleurs en papier', 'Arche de gypsophile et grandes fleurs en papier rose pêche, rideaux de voile et estrade fleurie.', '/img/shop/u18.webp', 1, 180),
  ('anniversaires-fetes', 'Pompons roses et drapés pêche', 'Grands pompons rose poudré suspendus, drapés pêche et guirlande de roses sur fond blanc.', '/img/shop/u19.webp', 0.5, 190),
  ('mariages-ceremonies', 'Backdrop drapé blanc et bouquets fleuris', 'Grands drapés blancs relevés et bouquets de roses pastel, pour une cérémonie ou une photo.', '/img/shop/u20.webp', 0.5, 200),
  ('baby-showers-baptemes', 'Backdrop drapé bleu ciel et fleurs', 'Drapés bleu ciel, guirlande de fleurs bleues et crème et tapis assorti.', '/img/shop/u21.webp', 0.5, 210),
  ('anniversaires-fetes', 'Backdrop drapé rose et colonnes fleuries', 'Drapés rose sur colonnes ornées de bouquets, couronne de fleurs et tapis de pétales roses.', '/img/shop/u22.webp', 0.5, 220),
  ('mariages-ceremonies', 'Allée sous tente avec grand nœud rose', 'Grand nœud en tulle rose, colonnes de fleurs blanches et roses, allée de gazon et lustres.', '/img/shop/u23.webp', 1, 230),
  ('mariages-ceremonies', 'Plafond drapé rose et blanc, tables de réception', 'Voiles roses et blancs, guirlandes de feuillage, lustres et centres de table fleuris.', '/img/shop/u24.webp', 1, 240),
  ('mariages-ceremonies', 'Plafond drapé vert sauge sous verrière', 'Drapés vert sauge, suspensions en rotin, tables en lin et chaises en bois.', '/img/shop/u25.webp', 1, 250),
  ('mariages-ceremonies', 'Allée de cérémonie drapés vert menthe', 'Drapés menthe, lustres, bougies et colonnes fleuries de roses pêche et blanches.', '/img/shop/u26.webp', 1, 260),
  ('anniversaires-fetes', 'Tables vert menthe, chandeliers et lustres', 'Nappes menthe, chandeliers, centres de table blancs, assiettes à bordure dorée.', '/img/shop/u27.webp', 0.5, 270),
  ('anniversaires-fetes', 'Buffet crème et centre floral bleu et pêche', 'Buffet drapé crème, rechauds, compositions de roses pêche et hortensias bleus.', '/img/shop/u28.webp', 0.2, 280),
  ('baby-showers-baptemes', 'Scène canapé turquoise et drapés', 'Drapés turquoise, canapé rayé, vases sur colonnes et boule de roses blanches.', '/img/shop/u29.webp', 0.5, 290),
  ('mariages-ceremonies', 'Arche de roses roses, canapé et pétales', 'Grande arche de roses, rideaux de cristal, canapé rose capitonné et tapis de pétales.', '/img/shop/u30.webp', 1, 300),
  ('baby-showers-baptemes', 'Scène bleu et blanc, canapé et fleurs', 'Drapés bleus, structures dorées, bougeoirs, canapé crème et bouquets bleus et blancs.', '/img/shop/u31.webp', 1, 310),
  ('baby-showers-baptemes', 'Arche bleu pastel et allée bleue', 'Arche de fleurs bleues et blanches, estrade, canapé coquille, allée bleue et chaises à nœuds.', '/img/shop/u32.webp', 1, 320),
  ('baby-showers-baptemes', 'Mur drapé bleu royal et banc doré', 'Mur de voiles bleu royal, colonnes, banc doré et tapis de fleurs bleues.', '/img/shop/u33.webp', 0.5, 330)
,
  ('baby-showers-baptemes', 'Backdrop bleu et blanc, cercle doré et table drapée', 'Drapés bleu ciel, cercle doré orné de fleurs, suspensions lumineuses et table ronde en tulle bleu.', '/img/shop/u34.webp', 1, 340),
  ('mariages-ceremonies', 'Scène dorée et blanche, arches et table d’honneur', 'Arches éclairées, drapés blanc et or, fauteuils dorés, gâteau et grandes compositions de fleurs blanches.', '/img/shop/u35.webp', 1, 350),
  ('mariages-ceremonies', 'Centre de table sur pied doré, roses pêche', 'Haute composition de roses pêche et blanches sur pied doré, avec couronne fleurie à la base.', '/img/shop/u36.webp', 0.2, 360),
  ('mariages-ceremonies', 'Centre de table sur pied doré, roses rouges et blanches', 'Haute composition de roses rouges et blanches sur pied doré, avec couronne fleurie à la base.', '/img/shop/u37.webp', 0.2, 370),
  ('mariages-ceremonies', 'Centre de table haut, roses roses et feuillage', 'Grand bouquet de roses roses, astilbes et eucalyptus sur pied doré pour tables rondes.', '/img/shop/u38.webp', 0.2, 380),
  ('mariages-ceremonies', 'Salle de réception, centres hauts blancs et bougies', 'Tables rondes habillées de blanc, hauts bouquets de roses blanches, feuillage et bougies.', '/img/shop/u39.webp', 0.5, 390)
) as v(slug, title, descr, img, tarif_pi, ord)
join public.service_categories c on c.slug = v.slug
where not exists (select 1 from public.products p where p.title = v.title);

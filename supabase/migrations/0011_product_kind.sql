-- EMADECO — sépare les services (sur devis) des produits de la boutique (achat direct).
alter table public.products add column kind text not null default 'product' check (kind in ('service','product'));
update public.products set kind = 'service';
create index products_kind_idx on public.products (kind, is_active, sort_order);

insert into public.products (kind, title, description, image_path, price_pi, sort_order) values
  ('product', 'Bouquet de roses rouges, gypsophile et ruban bordeaux', 'Roses rouges, gypsophile et papier doré, noué d’un ruban de satin bordeaux avec perles et carte « Just for you ».', '/img/shop/b01.webp', 1, 1010),
  ('product', 'Bouquet de roses blanches, eucalyptus et dentelle', 'Roses blanches, eucalyptus et gypsophile enveloppés de dentelle ivoire, ruban de satin.', '/img/shop/b02.webp', 1, 1020),
  ('product', 'Bouquet de roses roses et blanches, ruban rose', 'Roses roses et blanches, eucalyptus, papier et tulle rose, grand ruban de satin.', '/img/shop/b03.webp', 1, 1030),
  ('product', 'Bouquet pyramide de roses blanches', 'Roses blanches disposées en pyramide, feuillage frais, pour offrir ou décorer.', '/img/shop/b04.webp', 0.5, 1040),
  ('product', 'Bouquet de roses blanches et gypsophile, papier gris', 'Sept roses blanches entourées de gypsophile, papier gris et ruban crème.', '/img/shop/b05.webp', 0.5, 1050),
  ('product', 'Vase de roses roses et blanches scintillantes', 'Composition de roses roses et blanches et gypsophile, dans un vase blanc noué d’un ruban rose.', '/img/shop/b06.webp', 1, 1060),
  ('product', 'Bouquet de marguerites et gypsophile', 'Marguerites blanches et gypsophile, ruban crème : frais et lumineux.', '/img/shop/b07.webp', 0.5, 1070),
  ('product', 'Panier de gerberas et fleurs blanches', 'Panier blanc de gerberas, renoncules, hortensias et gypsophile, nœud de satin.', '/img/shop/b08.webp', 1, 1080),
  ('product', 'Bouquet de roses blanches, perles et ruban satin', 'Roses ivoire, eucalyptus et gypsophile, grand nœud de satin orné de perles et de broches.', '/img/shop/b09.webp', 1, 1090),
  ('product', 'Grand vase de roses blanches et gypsophile', 'Roses blanches, muflier et gypsophile dans un vase blanc, pour tables et réceptions.', '/img/shop/b10.webp', 1, 1100),
  ('product', 'Bouquet de roses bleues et gypsophile', 'Roses bleu royal et gypsophile, papier bleu et blanc liseré d’or, nœud de satin.', '/img/shop/b11.webp', 1, 1110),
  ('product', 'Bouquet de roses rouges et blanches, papier rose', 'Roses rouges et blanches, solidago et gypsophile, papier rose poudré et raphia.', '/img/shop/b12.webp', 0.5, 1120),
  ('product', 'Panier doré de roses, lys et fleurs blanches', 'Panier orné d’or et de petites fleurs, roses ivoire, lys et gypsophile.', '/img/shop/b13.webp', 1, 1130),
  ('product', 'Bouquet de mariée de roses ivoire', 'Roses ivoire et lisianthus, tige enrubannée de satin et de strass, bracelet de perles.', '/img/shop/b14.webp', 1, 1140),
  ('product', 'Mitaines en dentelle et fleur perlée', 'Mitaines de dentelle brodée, fleur en perles et strass, attache au doigt.', '/img/shop/b15.webp', 0.2, 1150),
  ('product', 'Mitaines en dentelle, nœud satin et strass', 'Dentelle ivoire, nœud de satin et strass, ruban au poignet.', '/img/shop/b16.webp', 0.2, 1160),
  ('product', 'Gants longs en dentelle, strass et perles', 'Gants sans doigts en satin et dentelle brodée de strass et de perles.', '/img/shop/b17.webp', 0.5, 1170),
  ('product', 'Gants longs en satin ivoire à perles', 'Longs gants de satin ivoire, plissés et ornés de perles, pour robe de mariée.', '/img/shop/b18.webp', 0.5, 1180),
  ('product', 'Gants longs en dentelle et sequins argentés', 'Gants sans doigts en tulle brodé de fleurs, feuilles et sequins argentés.', '/img/shop/b19.webp', 0.5, 1190),
  ('product', 'Mitaines à nœud et cristaux', 'Mitaines de dentelle avec grand nœud de satin et cristaux brillants.', '/img/shop/b20.webp', 0.2, 1200),
  ('product', 'Gants de mariée en dentelle et cristaux', 'Gants sans doigts en dentelle, sequins et cristaux, lien de satin au poignet.', '/img/shop/b21.webp', 0.5, 1210),
  ('product', 'Composition de roses rouges en arceau, pot noir', 'Roses rouges, gypsophile et feuillage en arceau perlé, dans un pot noir noué d’un ruban rouge.', '/img/shop/b22.webp', 1, 1220),
  ('product', 'Bouquet de mariée cascade, roses ivoire et perles', 'Cascade de roses ivoire, fleurs blanches et broches de perles pour la mariée.', '/img/shop/b23.webp', 1, 1230),
  ('product', 'Vase en cristal, lys et pivoines roses', 'Lys blancs et roses, pivoines roses et feuillage dans un vase de cristal.', '/img/shop/b24.webp', 1, 1240),
  ('product', 'Panier d’osier de roses blanches', 'Panier d’osier garni de roses blanches, petites fleurs et feuillage.', '/img/shop/b25.webp', 1, 1250),
  ('product', 'Composition de roses et lys blancs sur fougères', 'Roses et lys blancs dressés sur un lit de fougères, dans une coupe crème.', '/img/shop/b26.webp', 1, 1260),
  ('product', 'Composition de roses bleues et blanches', 'Roses bleues et blanches, gypsophile, eucalyptus et feuilles recourbées.', '/img/shop/b27.webp', 1, 1270),
  ('product', 'Grand vase de lys, roses et orchidées blanches', 'Imposante composition de lys, roses ivoire et orchidées dans une urne blanche et or.', '/img/shop/b28.webp', 1, 1280);

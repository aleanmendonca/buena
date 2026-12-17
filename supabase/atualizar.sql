-- Buena Carne · atualização de 17/12/2026 (cozinha + fotos)
-- Cole no SQL Editor do Supabase e clique em Run. Pode rodar mais de uma vez.
begin;

-- Fotos ilustrativas do Pexels (licença gratuita para uso comercial, sem atribuição obrigatória).
-- Só preenche produtos que ainda não têm foto: fotos reais enviadas pelo admin não são trocadas.
update produtos p set foto = v.foto from (values
  ('Picanha', 'https://images.pexels.com/photos/40646907/pexels-photo-40646907/free-photo-of-sliced-picanha-steak-on-skewer-in-restaurant.jpeg'),
  ('Churrasco', 'https://images.pexels.com/photos/6545671/pexels-photo-6545671.jpeg'),
  ('Costela de porco com acompanhamento', 'https://images.pexels.com/photos/38843571/pexels-photo-38843571.jpeg'),
  ('Costela de porco sem acompanhamento', 'https://images.pexels.com/photos/38843571/pexels-photo-38843571.jpeg'),
  ('Medalhão de frango', 'https://images.pexels.com/photos/6864354/pexels-photo-6864354.jpeg'),
  ('Linguiça', 'https://images.pexels.com/photos/10794112/pexels-photo-10794112.jpeg'),
  ('Pão de alho', 'https://images.pexels.com/photos/40321541/pexels-photo-40321541.jpeg'),
  ('Fritas', 'https://images.pexels.com/photos/15754939/pexels-photo-15754939.jpeg'),
  ('Tripa', 'https://images.pexels.com/photos/8159483/pexels-photo-8159483.jpeg'),
  ('Arroz de leite', 'https://images.pexels.com/photos/5652188/pexels-photo-5652188.jpeg'),
  ('Arroz solto', 'https://images.pexels.com/photos/39983836/pexels-photo-39983836.jpeg'),
  ('Macaxeira', 'https://images.pexels.com/photos/30893344/pexels-photo-30893344/free-photo-of-freshly-cut-yucca-on-display-at-market-stall.jpeg'),
  ('Farofa', 'https://images.pexels.com/photos/21531724/pexels-photo-21531724.jpeg'),
  ('Caldo de camarão', 'https://images.pexels.com/photos/17302314/pexels-photo-17302314.jpeg'),
  ('Caldo de peixe', 'https://images.pexels.com/photos/35532828/pexels-photo-35532828.jpeg'),
  ('Aperol Spritz', 'https://images.pexels.com/photos/27668706/pexels-photo-27668706/free-photo-of-a-glass-of-orange-drink-sitting-on-top-of-a-table.jpeg'),
  ('Buena Tropical', 'https://images.pexels.com/photos/30620864/pexels-photo-30620864.jpeg'),
  ('Buena Tentación', 'https://images.pexels.com/photos/20104040/pexels-photo-20104040.jpeg'),
  ('Caipirinha', 'https://images.pexels.com/photos/15523624/pexels-photo-15523624/free-photo-of-a-glass-of-limeade-with-a-lime-slice-on-a-wooden-tray.jpeg'),
  ('Caipiroska', 'https://images.pexels.com/photos/27850591/pexels-photo-27850591/free-photo-of-a-cocktail-with-lime-and-a-shot-glass-on-a-wooden-tray.jpeg'),
  ('Margarita', 'https://images.pexels.com/photos/28525104/pexels-photo-28525104/free-photo-of-refreshing-margarita-with-lime-on-wooden-table.jpeg'),
  ('Mojito', 'https://images.pexels.com/photos/37662775/pexels-photo-37662775.jpeg'),
  ('Moscow Mule', 'https://images.pexels.com/photos/5433780/pexels-photo-5433780.jpeg'),
  ('Piña Colada', 'https://images.pexels.com/photos/28525186/pexels-photo-28525186/free-photo-of-refreshing-pineapple-cherry-cocktail-on-a-wooden-table.jpeg'),
  ('Negroni', 'https://images.pexels.com/photos/27851286/pexels-photo-27851286/free-photo-of-a-glass-of-red-wine-with-an-orange-slice-on-top.jpeg'),
  ('Cosmopolitan', 'https://images.pexels.com/photos/31331986/pexels-photo-31331986/free-photo-of-vibrant-red-frozen-cocktail-in-martini-glass.jpeg'),
  ('French 75', 'https://images.pexels.com/photos/19118849/pexels-photo-19118849/free-photo-of-close-up-of-a-glass-of-champagne.jpeg'),
  ('Dry Martini', 'https://images.pexels.com/photos/29707918/pexels-photo-29707918/free-photo-of-elegant-martini-cocktail-on-bar-counter.jpeg'),
  ('Gin Tônica', 'https://images.pexels.com/photos/14151870/pexels-photo-14151870.jpeg'),
  ('Tom Collins', 'https://images.pexels.com/photos/27551844/pexels-photo-27551844.jpeg'),
  ('Sex on the Beach', 'https://images.pexels.com/photos/33228848/pexels-photo-33228848.jpeg'),
  ('Lagoa Azul', 'https://images.pexels.com/photos/8771967/pexels-photo-8771967.jpeg'),
  ('Suco de laranja', 'https://images.pexels.com/photos/14510445/pexels-photo-14510445.jpeg'),
  ('Suco de maracujá', 'https://images.pexels.com/photos/30620864/pexels-photo-30620864.jpeg'),
  ('Suco de fruta', 'https://images.pexels.com/photos/8215113/pexels-photo-8215113.jpeg')
) as v(nome, foto) where p.nome = v.nome and p.foto is null;

-- Cozinha: novo tipo de usuário e status "pronto" (cozinha terminou, garçom é avisado)
alter table usuarios drop constraint if exists usuarios_papel_check;
alter table usuarios add constraint usuarios_papel_check check (papel in ('admin', 'garcom', 'cozinha'));
alter table pedidos drop constraint if exists pedidos_status_check;
alter table pedidos add constraint pedidos_status_check check (status in ('novo', 'cozinha', 'pronto', 'entregue', 'cancelado'));
create index if not exists pedidos_status_idx on pedidos(status, criado_em desc);

-- Fotos ilustrativas de bebidas e caldo de feijão (Pexels, uso comercial gratuito).
-- Cervejas sem foto livre da marca usam uma garrafa sem rótulo visível. Só preenche produtos sem foto.
update produtos p set foto = v.foto from (values
  ('Caldo de feijão', 'https://images.pexels.com/photos/30635687/pexels-photo-30635687/free-photo-of-delicious-homemade-bean-soup-in-white-bowl.jpeg'),
  ('Coca-Cola lata', 'https://images.pexels.com/photos/11256166/pexels-photo-11256166.jpeg'),
  ('Coca-Cola 1 litro', 'https://images.pexels.com/photos/35020136/pexels-photo-35020136/free-photo-of-close-up-of-a-coca-cola-bottle-on-white-background.jpeg'),
  ('Refrigerante lata', 'https://images.pexels.com/photos/32183186/pexels-photo-32183186/free-photo-of-holding-guarana-antarctica-can-outdoors.jpeg'),
  ('Refrigerante lata zero', 'https://images.pexels.com/photos/12040254/pexels-photo-12040254.jpeg'),
  ('H2O', 'https://images.pexels.com/photos/6467798/pexels-photo-6467798.jpeg'),
  ('Água mineral sem gás', 'https://images.pexels.com/photos/1540235/pexels-photo-1540235.jpeg'),
  ('Água mineral com gás', 'https://images.pexels.com/photos/4612341/pexels-photo-4612341.jpeg'),
  ('Água tônica', 'https://images.pexels.com/photos/3743524/pexels-photo-3743524.jpeg'),
  ('Red Bull', 'https://images.pexels.com/photos/17423270/pexels-photo-17423270/free-photo-of-red-bull-can-covered-in-water-droplets.jpeg'),
  ('Corona', 'https://images.pexels.com/photos/30848808/pexels-photo-30848808/free-photo-of-corona-beer-bottle-by-tropical-poolside.jpeg'),
  ('Heineken', 'https://images.pexels.com/photos/11098951/pexels-photo-11098951.jpeg'),
  ('Heineken Zero', 'https://images.pexels.com/photos/34680305/pexels-photo-34680305/free-photo-of-green-glass-bottle-floating-in-water-surface.jpeg'),
  ('Heineken Ultimate', 'https://images.pexels.com/photos/34680305/pexels-photo-34680305/free-photo-of-green-glass-bottle-floating-in-water-surface.jpeg'),
  ('Michelob Ultra', 'https://images.pexels.com/photos/5659174/pexels-photo-5659174.jpeg'),
  ('Stella Artois', 'https://images.pexels.com/photos/36796739/pexels-photo-36796739/free-photo-of-stella-artois-beer-bottle-on-black-background.jpeg'),
  ('Budweiser', 'https://images.pexels.com/photos/6058496/pexels-photo-6058496.jpeg'),
  ('Amstel', 'https://images.pexels.com/photos/28902912/pexels-photo-28902912/free-photo-of-chilled-amstel-lager-bottles-in-ice-bucket.jpeg'),
  ('Stella Pure Gold', 'https://images.pexels.com/photos/5537952/pexels-photo-5537952.jpeg'),
  ('Spaten', 'https://images.pexels.com/photos/5537952/pexels-photo-5537952.jpeg'),
  ('Original', 'https://images.pexels.com/photos/5537952/pexels-photo-5537952.jpeg'),
  ('Brahma Chopp', 'https://images.pexels.com/photos/5537952/pexels-photo-5537952.jpeg'),
  ('Skol', 'https://images.pexels.com/photos/5537952/pexels-photo-5537952.jpeg'),
  ('Petra', 'https://images.pexels.com/photos/5537952/pexels-photo-5537952.jpeg'),
  ('Itaipava Premium', 'https://images.pexels.com/photos/5537952/pexels-photo-5537952.jpeg'),
  ('Devassa', 'https://images.pexels.com/photos/5537952/pexels-photo-5537952.jpeg'),
  ('Old Parr', 'https://images.pexels.com/photos/36322544/pexels-photo-36322544/free-photo-of-close-up-of-whiskey-in-crystal-glasses.jpeg'),
  ('Black & White', 'https://images.pexels.com/photos/36322544/pexels-photo-36322544/free-photo-of-close-up-of-whiskey-in-crystal-glasses.jpeg'),
  ('Red Label', 'https://images.pexels.com/photos/36322544/pexels-photo-36322544/free-photo-of-close-up-of-whiskey-in-crystal-glasses.jpeg'),
  ('Absolut', 'https://images.pexels.com/photos/17722186/pexels-photo-17722186/free-photo-of-absolut-vodka-is-a-bottle-of-vodka.jpeg'),
  ('Campari', 'https://images.pexels.com/photos/32900921/pexels-photo-32900921/free-photo-of-campari-cocktail-with-orange-peel-on-grey-table.jpeg'),
  ('Tequila José Cuervo', 'https://images.pexels.com/photos/32912385/pexels-photo-32912385/free-photo-of-tequila-shot-with-lime-and-salt-rim.jpeg'),
  ('Quinta do Morgado', 'https://images.pexels.com/photos/41170113/pexels-photo-41170113/free-photo-of-still-life-with-red-wine-and-vase-on-reflective-surface.jpeg'),
  ('Pérgola', 'https://images.pexels.com/photos/41170113/pexels-photo-41170113/free-photo-of-still-life-with-red-wine-and-vase-on-reflective-surface.jpeg')
) as v(nome, foto) where p.nome = v.nome and p.foto is null;

commit;

select (select count(*) from produtos where foto is not null) as produtos_com_foto, (select count(*) from produtos) as produtos;

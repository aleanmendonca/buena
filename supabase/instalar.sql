-- =====================================================================
-- Buena Carne · instalação completa do banco no Supabase
-- Como usar: Supabase > SQL Editor > New query > cole este arquivo > Run.
-- Pode rodar de novo sem problema: nada é duplicado.
-- Cria: usuarios, sessoes, mesas (160), categorias, produtos (cardápio),
--       pedidos e push_inscricoes. RLS ligado: só o servidor acessa.
-- =====================================================================

begin;

-- O acesso é feito só pelo servidor (Cloudflare Worker via Hyperdrive).
-- RLS ligado sem políticas: as chaves anon/authenticated do Supabase não leem nada.

create table if not exists usuarios (
  id bigint generated always as identity primary key,
  nome text not null,
  usuario text not null unique check (usuario = lower(usuario)),
  senha_hash text not null,
  papel text not null check (papel in ('admin', 'garcom', 'cozinha')),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create table if not exists sessoes (
  token_hash text primary key,
  usuario_id bigint not null references usuarios(id) on delete cascade,
  expira_em timestamptz not null
);
create index if not exists sessoes_usuario_idx on sessoes(usuario_id);

create table if not exists mesas (
  id bigint generated always as identity primary key,
  numero int not null unique,
  codigo text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
  garcom_id bigint references usuarios(id) on delete set null,
  ativa boolean not null default true
);
create index if not exists mesas_garcom_idx on mesas(garcom_id);

create table if not exists categorias (
  id bigint generated always as identity primary key,
  nome text not null,
  ordem int not null default 0,
  ativa boolean not null default true
);

-- variacoes: [{"n":"1 kg","p":16500}]  (preço em centavos; "n" vazio = preço único)
-- escolha:   {"label":"Sabor","items":["Cajá","Caju"]} ou null
create table if not exists produtos (
  id bigint generated always as identity primary key,
  categoria_id bigint not null references categorias(id) on delete cascade,
  nome text not null,
  descricao text not null default '',
  variacoes jsonb not null,
  escolha jsonb,
  foto text,
  disponivel boolean not null default true,
  ordem int not null default 0
);
create index if not exists produtos_categoria_idx on produtos(categoria_id, ordem);

create table if not exists pedidos (
  id bigint generated always as identity primary key,
  mesa_id bigint not null references mesas(id),
  mesa_numero int not null,
  garcom_id bigint references usuarios(id) on delete set null,
  status text not null default 'novo' check (status in ('novo', 'cozinha', 'pronto', 'entregue', 'cancelado')),
  itens jsonb not null,
  observacao text not null default '',
  total_centavos int not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  atendido_por bigint references usuarios(id) on delete set null
);
create index if not exists pedidos_garcom_idx on pedidos(garcom_id, criado_em desc);
create index if not exists pedidos_mesa_idx on pedidos(mesa_id, id desc);
create index if not exists pedidos_criado_idx on pedidos(criado_em desc);

create table if not exists push_inscricoes (
  id bigint generated always as identity primary key,
  usuario_id bigint not null references usuarios(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  criado_em timestamptz not null default now()
);
create index if not exists push_usuario_idx on push_inscricoes(usuario_id);

alter table usuarios enable row level security;
alter table sessoes enable row level security;
alter table mesas enable row level security;
alter table categorias enable row level security;
alter table produtos enable row level security;
alter table pedidos enable row level security;
alter table push_inscricoes enable row level security;

-- 160 mesas
insert into mesas (numero) select g from generate_series(1, 160) g on conflict (numero) do nothing;

-- Cardápio inicial (só entra se ainda não houver nenhuma categoria)
do $cardapio$
begin
  if exists (select 1 from categorias) then
    raise notice 'Cardápio já existe, nada foi alterado.';
    return;
  end if;
  with c as (insert into categorias (nome, ordem) values ('Carnes', 1) returning id)
  insert into produtos (categoria_id, nome, descricao, variacoes, escolha, ordem) select c.id, v.* from c, (values
    ('Picanha', 'Acompanha arroz de leite, arroz solto, farofa, vinagrete e macaxeira.', '[{"n":"1 kg","p":16500},{"n":"800 g","p":14700},{"n":"500 g","p":9300}]'::jsonb, null::jsonb, 1),
    ('Churrasco', 'Contra filé, alcatra ou maminha. Acompanha arroz de leite, arroz solto, farofa, vinagrete e macaxeira.', '[{"n":"1 kg","p":15000},{"n":"800 g","p":13500},{"n":"500 g","p":8500}]'::jsonb, '{"label":"Corte","items":["Contra filé","Alcatra","Maminha"]}'::jsonb, 2),
    ('Costela de porco com acompanhamento', '500 g. Acompanha farofa, vinagrete e macaxeira.', '[{"n":"","p":3800}]'::jsonb, null::jsonb, 3),
    ('Costela de porco sem acompanhamento', '500 g.', '[{"n":"","p":3100}]'::jsonb, null::jsonb, 4),
    ('Medalhão de frango', 'Com farofa e vinagrete.', '[{"n":"","p":1200}]'::jsonb, null::jsonb, 5),
    ('Linguiça', '', '[{"n":"","p":500}]'::jsonb, null::jsonb, 6),
    ('Pão de alho', '', '[{"n":"","p":500}]'::jsonb, null::jsonb, 7),
    ('Fritas', '', '[{"n":"","p":2290}]'::jsonb, null::jsonb, 8),
    ('Tripa', '', '[{"n":"","p":2000}]'::jsonb, null::jsonb, 9)
  ) as v(nome, descricao, variacoes, escolha, ordem);
  
  with c as (insert into categorias (nome, ordem) values ('Porções extras', 2) returning id)
  insert into produtos (categoria_id, nome, descricao, variacoes, escolha, ordem) select c.id, v.* from c, (values
    ('Arroz de leite', '', '[{"n":"Pequena","p":800},{"n":"Grande","p":900}]'::jsonb, null::jsonb, 1),
    ('Arroz solto', '', '[{"n":"Pequena","p":600},{"n":"Grande","p":700}]'::jsonb, null::jsonb, 2),
    ('Macaxeira', '', '[{"n":"Pequena","p":700},{"n":"Grande","p":800}]'::jsonb, null::jsonb, 3),
    ('Vinagrete', '', '[{"n":"Pequena","p":700},{"n":"Grande","p":800}]'::jsonb, null::jsonb, 4),
    ('Farofa', '', '[{"n":"Pequena","p":600},{"n":"Grande","p":700}]'::jsonb, null::jsonb, 5)
  ) as v(nome, descricao, variacoes, escolha, ordem);
  
  with c as (insert into categorias (nome, ordem) values ('Caldos', 3) returning id)
  insert into produtos (categoria_id, nome, descricao, variacoes, escolha, ordem) select c.id, v.* from c, (values
    ('Caldo de camarão', '', '[{"n":"","p":1800}]'::jsonb, null::jsonb, 1),
    ('Caldo de peixe', '', '[{"n":"","p":1400}]'::jsonb, null::jsonb, 2),
    ('Caldo de feijão', '', '[{"n":"","p":1100}]'::jsonb, null::jsonb, 3)
  ) as v(nome, descricao, variacoes, escolha, ordem);
  
  with c as (insert into categorias (nome, ordem) values ('Drinks', 4) returning id)
  insert into produtos (categoria_id, nome, descricao, variacoes, escolha, ordem) select c.id, v.* from c, (values
    ('Aperol Spritz', 'Aperol, espumante, água com gás e laranja.', '[{"n":"","p":3190}]'::jsonb, null::jsonb, 1),
    ('Buena Tropical', 'Gin, maracujá, limão-taiti, xarope de açúcar e água com gás.', '[{"n":"","p":2990}]'::jsonb, null::jsonb, 2),
    ('Buena Tentación', 'Conhaque, creme de leite, licor de cacau e canela em pó.', '[{"n":"","p":2990}]'::jsonb, null::jsonb, 3),
    ('Sol do Sertão', 'Rum branco, abacaxi fresco, limão, xarope de gengibre e água com gás.', '[{"n":"","p":2890}]'::jsonb, null::jsonb, 4),
    ('Caipirinha', 'Cachaça, limão fresco, xarope de açúcar e gelo.', '[{"n":"","p":1490}]'::jsonb, null::jsonb, 5),
    ('Caipiroska', 'Vodka, limão fresco, xarope de açúcar e gelo.', '[{"n":"","p":1790}]'::jsonb, null::jsonb, 6),
    ('Margarita', 'Tequila, licor de laranja, limão e borda de sal.', '[{"n":"","p":2490}]'::jsonb, null::jsonb, 7),
    ('Mojito', 'Rum, limão, hortelã, xarope de açúcar e água com gás.', '[{"n":"","p":2690}]'::jsonb, null::jsonb, 8),
    ('Moscow Mule', 'Vodka, limão, xarope de gengibre e espuma de gengibre.', '[{"n":"","p":3290}]'::jsonb, null::jsonb, 9),
    ('Piña Colada', 'Rum, abacaxi, leite de coco e gelo.', '[{"n":"","p":2990}]'::jsonb, null::jsonb, 10),
    ('Negroni', 'Gin, Campari, vermute tinto e laranja.', '[{"n":"","p":3290}]'::jsonb, null::jsonb, 11),
    ('Cosmopolitan', 'Vodka, licor de laranja, grenadine e limão.', '[{"n":"","p":3290}]'::jsonb, null::jsonb, 12),
    ('French 75', 'Gin, limão-siciliano, xarope de açúcar e espumante brut.', '[{"n":"","p":3490}]'::jsonb, null::jsonb, 13),
    ('Dry Martini', 'Gin, vermute seco e azeitona.', '[{"n":"","p":2990}]'::jsonb, null::jsonb, 14),
    ('Gin Tônica', 'Gin, água tônica, limão e gelo.', '[{"n":"","p":2990}]'::jsonb, null::jsonb, 15),
    ('Tom Collins', 'Gin, limão, xarope de açúcar e água com gás.', '[{"n":"","p":2790}]'::jsonb, null::jsonb, 16),
    ('Sex on the Beach', 'Vodka, licor de pêssego, laranja e grenadine.', '[{"n":"","p":2590}]'::jsonb, null::jsonb, 17),
    ('Lagoa Azul', 'Vodka e Curaçau Blue.', '[{"n":"","p":2590}]'::jsonb, null::jsonb, 18)
  ) as v(nome, descricao, variacoes, escolha, ordem);
  
  with c as (insert into categorias (nome, ordem) values ('Cervejas 600 ml', 5) returning id)
  insert into produtos (categoria_id, nome, descricao, variacoes, escolha, ordem) select c.id, v.* from c, (values
    ('Stella Pure Gold', '', '[{"n":"","p":1700}]'::jsonb, null::jsonb, 1),
    ('Stella Artois', '', '[{"n":"","p":1350}]'::jsonb, null::jsonb, 2),
    ('Spaten', '', '[{"n":"","p":1200}]'::jsonb, null::jsonb, 3),
    ('Original', '', '[{"n":"","p":1200}]'::jsonb, null::jsonb, 4),
    ('Budweiser', '', '[{"n":"","p":1000}]'::jsonb, null::jsonb, 5),
    ('Brahma Chopp', '', '[{"n":"","p":900}]'::jsonb, null::jsonb, 6),
    ('Skol', '', '[{"n":"","p":800}]'::jsonb, null::jsonb, 7),
    ('Petra', '', '[{"n":"","p":1000}]'::jsonb, null::jsonb, 8),
    ('Itaipava Premium', '', '[{"n":"","p":1000}]'::jsonb, null::jsonb, 9),
    ('Heineken', '', '[{"n":"","p":1450}]'::jsonb, null::jsonb, 10),
    ('Amstel', '', '[{"n":"","p":1000}]'::jsonb, null::jsonb, 11),
    ('Devassa', '', '[{"n":"","p":800}]'::jsonb, null::jsonb, 12)
  ) as v(nome, descricao, variacoes, escolha, ordem);
  
  with c as (insert into categorias (nome, ordem) values ('Long neck', 6) returning id)
  insert into produtos (categoria_id, nome, descricao, variacoes, escolha, ordem) select c.id, v.* from c, (values
    ('Corona', '', '[{"n":"","p":1000}]'::jsonb, null::jsonb, 1),
    ('Michelob Ultra', '', '[{"n":"","p":1000}]'::jsonb, null::jsonb, 2),
    ('Heineken Zero', '', '[{"n":"","p":1100}]'::jsonb, null::jsonb, 3),
    ('Heineken Ultimate', '', '[{"n":"","p":1100}]'::jsonb, null::jsonb, 4),
    ('Beats Senses', '', '[{"n":"","p":1000}]'::jsonb, null::jsonb, 5)
  ) as v(nome, descricao, variacoes, escolha, ordem);
  
  with c as (insert into categorias (nome, ordem) values ('Destilados', 7) returning id)
  insert into produtos (categoria_id, nome, descricao, variacoes, escolha, ordem) select c.id, v.* from c, (values
    ('Old Parr', '', '[{"n":"Dose","p":1900},{"n":"Litro","p":30000}]'::jsonb, null::jsonb, 1),
    ('Black & White', '', '[{"n":"Dose","p":800},{"n":"Litro","p":14000}]'::jsonb, null::jsonb, 2),
    ('Red Label', '', '[{"n":"Dose","p":1200},{"n":"Litro","p":20000}]'::jsonb, null::jsonb, 3),
    ('Absolut', 'Dose.', '[{"n":"","p":1000}]'::jsonb, null::jsonb, 4),
    ('Smirnoff', 'Dose.', '[{"n":"","p":700}]'::jsonb, null::jsonb, 5),
    ('Montilla', 'Dose.', '[{"n":"","p":500}]'::jsonb, null::jsonb, 6),
    ('Campari', 'Dose.', '[{"n":"","p":800}]'::jsonb, null::jsonb, 7),
    ('Tequila José Cuervo', 'Dose.', '[{"n":"","p":1200}]'::jsonb, '{"label":"Tipo","items":["Ouro","Prata"]}'::jsonb, 8)
  ) as v(nome, descricao, variacoes, escolha, ordem);
  
  with c as (insert into categorias (nome, ordem) values ('Cachaças', 8) returning id)
  insert into produtos (categoria_id, nome, descricao, variacoes, escolha, ordem) select c.id, v.* from c, (values
    ('Matuta Umburana', '', '[{"n":"","p":2100}]'::jsonb, null::jsonb, 1),
    ('Matuta Lata Cristal', '', '[{"n":"","p":1200}]'::jsonb, null::jsonb, 2),
    ('Matuta Bálsamo', '', '[{"n":"","p":2200}]'::jsonb, null::jsonb, 3)
  ) as v(nome, descricao, variacoes, escolha, ordem);
  
  with c as (insert into categorias (nome, ordem) values ('Sucos', 9) returning id)
  insert into produtos (categoria_id, nome, descricao, variacoes, escolha, ordem) select c.id, v.* from c, (values
    ('Suco de laranja', '', '[{"n":"Copo 400 ml","p":1000},{"n":"Jarra 1 litro","p":2390}]'::jsonb, null::jsonb, 1),
    ('Suco de maracujá', '', '[{"n":"Copo 400 ml","p":800},{"n":"Jarra 1 litro","p":1990}]'::jsonb, null::jsonb, 2),
    ('Suco de fruta', 'Cajá, caju ou abacaxi.', '[{"n":"Copo 400 ml","p":700},{"n":"Jarra 1 litro","p":1790}]'::jsonb, '{"label":"Sabor","items":["Cajá","Caju","Abacaxi"]}'::jsonb, 3)
  ) as v(nome, descricao, variacoes, escolha, ordem);
  
  with c as (insert into categorias (nome, ordem) values ('Refrigerantes e água', 10) returning id)
  insert into produtos (categoria_id, nome, descricao, variacoes, escolha, ordem) select c.id, v.* from c, (values
    ('Refrigerante lata', 'Guaraná ou Pepsi.', '[{"n":"","p":650}]'::jsonb, '{"label":"Qual","items":["Guaraná","Pepsi"]}'::jsonb, 1),
    ('Refrigerante lata zero', 'Guaraná Zero ou Pepsi Black.', '[{"n":"","p":650}]'::jsonb, '{"label":"Qual","items":["Guaraná Zero","Pepsi Black"]}'::jsonb, 2),
    ('Coca-Cola lata', '', '[{"n":"","p":650}]'::jsonb, null::jsonb, 3),
    ('Guaraná 1 litro', '', '[{"n":"","p":1300}]'::jsonb, null::jsonb, 4),
    ('Coca-Cola 1 litro', '', '[{"n":"","p":1300}]'::jsonb, null::jsonb, 5),
    ('H2O', '', '[{"n":"","p":850}]'::jsonb, null::jsonb, 6),
    ('Água mineral sem gás', '', '[{"n":"","p":350}]'::jsonb, null::jsonb, 7),
    ('Água mineral com gás', '', '[{"n":"","p":450}]'::jsonb, null::jsonb, 8),
    ('Água tônica', '', '[{"n":"","p":650}]'::jsonb, null::jsonb, 9),
    ('Red Bull', '', '[{"n":"","p":1400}]'::jsonb, null::jsonb, 10)
  ) as v(nome, descricao, variacoes, escolha, ordem);
  
  with c as (insert into categorias (nome, ordem) values ('Vinhos', 11) returning id)
  insert into produtos (categoria_id, nome, descricao, variacoes, escolha, ordem) select c.id, v.* from c, (values
    ('Quinta do Morgado', '', '[{"n":"","p":3500}]'::jsonb, null::jsonb, 1),
    ('Pérgola', '', '[{"n":"","p":4000}]'::jsonb, null::jsonb, 2)
  ) as v(nome, descricao, variacoes, escolha, ordem);
  
  with c as (insert into categorias (nome, ordem) values ('Espaço kids', 12) returning id)
  insert into produtos (categoria_id, nome, descricao, variacoes, escolha, ordem) select c.id, v.* from c, (values
    ('Pulseira Buena Play', 'Tempo ilimitado no espaço de brinquedos, com monitores.', '[{"n":"","p":3000}]'::jsonb, null::jsonb, 1)
  ) as v(nome, descricao, variacoes, escolha, ordem);
end
$cardapio$;

-- Cozinha (para bancos criados antes desta versão)
alter table usuarios drop constraint if exists usuarios_papel_check;
alter table usuarios add constraint usuarios_papel_check check (papel in ('admin', 'garcom', 'cozinha'));
alter table pedidos drop constraint if exists pedidos_status_check;
alter table pedidos add constraint pedidos_status_check check (status in ('novo', 'cozinha', 'pronto', 'entregue', 'cancelado'));
create index if not exists pedidos_status_idx on pedidos(status, criado_em desc);

-- Fotos ilustrativas (Pexels). Só preenche produtos sem foto.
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

-- Fotos de bebidas e caldo de feijão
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

-- Conferência: deve mostrar 160 mesas, 12 categorias e 79 produtos
select (select count(*) from mesas) as mesas,
       (select count(*) from categorias) as categorias,
       (select count(*) from produtos) as produtos;

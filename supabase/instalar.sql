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

-- Sem fotos de banco de imagens: os produtos só mostram foto enviada pelo admin.
update produtos set foto = null where foto like 'https://images.pexels.com/%';

-- Limpar a mesa: o garçom marca quando um grupo sai e outro chega.
-- Os pedidos de antes somem do acompanhamento do cliente e do mapa do salão.
alter table mesas add column if not exists limpa_em timestamptz;

commit;

-- Conferência: deve mostrar 160 mesas, 12 categorias e 79 produtos
select (select count(*) from mesas) as mesas,
       (select count(*) from categorias) as categorias,
       (select count(*) from produtos) as produtos;

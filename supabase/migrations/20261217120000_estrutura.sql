-- Buena Carne · estrutura do banco (Supabase / Postgres)
-- Rode no SQL Editor do Supabase ou com: supabase db push
-- O acesso é feito só pelo servidor (Cloudflare Worker via Hyperdrive).
-- RLS ligado sem políticas: as chaves anon/authenticated do Supabase não leem nada.

create table if not exists usuarios (
  id bigint generated always as identity primary key,
  nome text not null,
  usuario text not null unique check (usuario = lower(usuario)),
  senha_hash text not null,
  papel text not null check (papel in ('admin', 'garcom')),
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
  status text not null default 'novo' check (status in ('novo', 'cozinha', 'entregue', 'cancelado')),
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

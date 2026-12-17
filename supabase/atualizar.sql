-- Buena Carne · atualização de 17/12/2026 (cozinha, fotos e limpar mesa)
-- Cole no SQL Editor do Supabase e clique em Run. Pode rodar mais de uma vez.
begin;

-- Cozinha: novo tipo de usuário e status "pronto" (cozinha terminou, garçom é avisado)
alter table usuarios drop constraint if exists usuarios_papel_check;
alter table usuarios add constraint usuarios_papel_check check (papel in ('admin', 'garcom', 'cozinha'));
alter table pedidos drop constraint if exists pedidos_status_check;
alter table pedidos add constraint pedidos_status_check check (status in ('novo', 'cozinha', 'pronto', 'entregue', 'cancelado'));
create index if not exists pedidos_status_idx on pedidos(status, criado_em desc);

-- Tira as fotos de banco de imagens (Pexels). Ficam só as fotos enviadas pelo admin.
update produtos set foto = null where foto like 'https://images.pexels.com/%';

-- Limpar a mesa: o garçom marca quando um grupo sai e outro chega.
-- Os pedidos de antes somem do acompanhamento do cliente e do mapa do salão.
alter table mesas add column if not exists limpa_em timestamptz;

commit;

-- Cozinha: novo tipo de usuário e status "pronto" (cozinha terminou, garçom é avisado)
alter table usuarios drop constraint if exists usuarios_papel_check;
alter table usuarios add constraint usuarios_papel_check check (papel in ('admin', 'garcom', 'cozinha'));
alter table pedidos drop constraint if exists pedidos_status_check;
alter table pedidos add constraint pedidos_status_check check (status in ('novo', 'cozinha', 'pronto', 'entregue', 'cancelado'));
create index if not exists pedidos_status_idx on pedidos(status, criado_em desc);

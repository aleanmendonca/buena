-- Limpar a mesa: o garçom marca quando um grupo sai e outro chega.
-- Os pedidos de antes somem do acompanhamento do cliente e do mapa do salão.
alter table mesas add column if not exists limpa_em timestamptz;

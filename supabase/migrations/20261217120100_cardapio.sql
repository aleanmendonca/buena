-- Cardápio Buena Carne (transcrito das fotos do cardápio impresso)
-- Roda uma vez, depois da estrutura. Edite preços e itens pelo painel /admin.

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

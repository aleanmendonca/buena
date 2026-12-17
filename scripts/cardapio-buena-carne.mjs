// Cardápio transcrito das fotos. Preços em reais.
// Uso: node scripts/cardapio-buena-carne.mjs > supabase/migrations/20261217120100_cardapio.sql
const ACOMP = 'Acompanha arroz de leite, arroz solto, farofa, vinagrete e macaxeira.';
const one = (p) => [['', p]];

const menu = [
  ['Carnes', [
    ['Picanha', ACOMP, [['1 kg', 165], ['800 g', 147], ['500 g', 93]]],
    ['Churrasco', 'Contra filé, alcatra ou maminha. ' + ACOMP, [['1 kg', 150], ['800 g', 135], ['500 g', 85]], { label: 'Corte', items: ['Contra filé', 'Alcatra', 'Maminha'] }],
    ['Costela de porco com acompanhamento', '500 g. Acompanha farofa, vinagrete e macaxeira.', one(38)],
    ['Costela de porco sem acompanhamento', '500 g.', one(31)],
    ['Medalhão de frango', 'Com farofa e vinagrete.', one(12)],
    ['Linguiça', '', one(5)],
    ['Pão de alho', '', one(5)],
    ['Fritas', '', one(22.9)],
    ['Tripa', '', one(20)],
  ]],
  ['Porções extras', [
    ['Arroz de leite', '', [['Pequena', 8], ['Grande', 9]]],
    ['Arroz solto', '', [['Pequena', 6], ['Grande', 7]]],
    ['Macaxeira', '', [['Pequena', 7], ['Grande', 8]]],
    ['Vinagrete', '', [['Pequena', 7], ['Grande', 8]]],
    ['Farofa', '', [['Pequena', 6], ['Grande', 7]]],
  ]],
  ['Caldos', [
    ['Caldo de camarão', '', one(18)],
    ['Caldo de peixe', '', one(14)],
    ['Caldo de feijão', '', one(11)],
  ]],
  ['Drinks', [
    ['Aperol Spritz', 'Aperol, espumante, água com gás e laranja.', one(31.9)],
    ['Buena Tropical', 'Gin, maracujá, limão-taiti, xarope de açúcar e água com gás.', one(29.9)],
    ['Buena Tentación', 'Conhaque, creme de leite, licor de cacau e canela em pó.', one(29.9)],
    ['Sol do Sertão', 'Rum branco, abacaxi fresco, limão, xarope de gengibre e água com gás.', one(28.9)],
    ['Caipirinha', 'Cachaça, limão fresco, xarope de açúcar e gelo.', one(14.9)],
    ['Caipiroska', 'Vodka, limão fresco, xarope de açúcar e gelo.', one(17.9)],
    ['Margarita', 'Tequila, licor de laranja, limão e borda de sal.', one(24.9)],
    ['Mojito', 'Rum, limão, hortelã, xarope de açúcar e água com gás.', one(26.9)],
    ['Moscow Mule', 'Vodka, limão, xarope de gengibre e espuma de gengibre.', one(32.9)],
    ['Piña Colada', 'Rum, abacaxi, leite de coco e gelo.', one(29.9)],
    ['Negroni', 'Gin, Campari, vermute tinto e laranja.', one(32.9)],
    ['Cosmopolitan', 'Vodka, licor de laranja, grenadine e limão.', one(32.9)],
    ['French 75', 'Gin, limão-siciliano, xarope de açúcar e espumante brut.', one(34.9)],
    ['Dry Martini', 'Gin, vermute seco e azeitona.', one(29.9)],
    ['Gin Tônica', 'Gin, água tônica, limão e gelo.', one(29.9)],
    ['Tom Collins', 'Gin, limão, xarope de açúcar e água com gás.', one(27.9)],
    ['Sex on the Beach', 'Vodka, licor de pêssego, laranja e grenadine.', one(25.9)],
    ['Lagoa Azul', 'Vodka e Curaçau Blue.', one(25.9)],
  ]],
  ['Cervejas 600 ml', [
    ['Stella Pure Gold', '', one(17)],
    ['Stella Artois', '', one(13.5)],
    ['Spaten', '', one(12)],
    ['Original', '', one(12)],
    ['Budweiser', '', one(10)],
    ['Brahma Chopp', '', one(9)],
    ['Skol', '', one(8)],
    ['Petra', '', one(10)],
    ['Itaipava Premium', '', one(10)],
    ['Heineken', '', one(14.5)],
    ['Amstel', '', one(10)],
    ['Devassa', '', one(8)],
  ]],
  ['Long neck', [
    ['Corona', '', one(10)],
    ['Michelob Ultra', '', one(10)],
    ['Heineken Zero', '', one(11)],
    ['Heineken Ultimate', '', one(11)],
    ['Beats Senses', '', one(10)],
  ]],
  ['Destilados', [
    ['Old Parr', '', [['Dose', 19], ['Litro', 300]]],
    ['Black & White', '', [['Dose', 8], ['Litro', 140]]],
    ['Red Label', '', [['Dose', 12], ['Litro', 200]]],
    ['Absolut', 'Dose.', one(10)],
    ['Smirnoff', 'Dose.', one(7)],
    ['Montilla', 'Dose.', one(5)],
    ['Campari', 'Dose.', one(8)],
    ['Tequila José Cuervo', 'Dose.', one(12), { label: 'Tipo', items: ['Ouro', 'Prata'] }],
  ]],
  ['Cachaças', [
    ['Matuta Umburana', '', one(21)],
    ['Matuta Lata Cristal', '', one(12)],
    ['Matuta Bálsamo', '', one(22)],
  ]],
  ['Sucos', [
    ['Suco de laranja', '', [['Copo 400 ml', 10], ['Jarra 1 litro', 23.9]]],
    ['Suco de maracujá', '', [['Copo 400 ml', 8], ['Jarra 1 litro', 19.9]]],
    ['Suco de fruta', 'Cajá, caju ou abacaxi.', [['Copo 400 ml', 7], ['Jarra 1 litro', 17.9]], { label: 'Sabor', items: ['Cajá', 'Caju', 'Abacaxi'] }],
  ]],
  ['Refrigerantes e água', [
    ['Refrigerante lata', 'Guaraná ou Pepsi.', one(6.5), { label: 'Qual', items: ['Guaraná', 'Pepsi'] }],
    ['Refrigerante lata zero', 'Guaraná Zero ou Pepsi Black.', one(6.5), { label: 'Qual', items: ['Guaraná Zero', 'Pepsi Black'] }],
    ['Coca-Cola lata', '', one(6.5)],
    ['Guaraná 1 litro', '', one(13)],
    ['Coca-Cola 1 litro', '', one(13)],
    ['H2O', '', one(8.5)],
    ['Água mineral sem gás', '', one(3.5)],
    ['Água mineral com gás', '', one(4.5)],
    ['Água tônica', '', one(6.5)],
    ['Red Bull', '', one(14)],
  ]],
  ['Vinhos', [
    ['Quinta do Morgado', '', one(35)],
    ['Pérgola', '', one(40)],
  ]],
  ['Espaço kids', [
    ['Pulseira Buena Play', 'Tempo ilimitado no espaço de brinquedos, com monitores.', one(30)],
  ]],
];

const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
let out = '-- Cardápio Buena Carne (transcrito das fotos do cardápio impresso)\n';
out += '-- Roda uma vez, depois da estrutura. Edite preços e itens pelo painel /admin.\n';
menu.forEach(([cat, items], ci) => {
  out += `\nwith c as (insert into categorias (nome, ordem) values (${q(cat)}, ${ci + 1}) returning id)\n`;
  out += 'insert into produtos (categoria_id, nome, descricao, variacoes, escolha, ordem) select c.id, v.* from c, (values\n';
  out += items.map(([name, desc, vars, choice], pi) => {
    const v = JSON.stringify(vars.map(([n, p]) => ({ n, p: Math.round(p * 100) })));
    return `  (${q(name)}, ${q(desc)}, ${q(v)}::jsonb, ${choice ? q(JSON.stringify(choice)) + '::jsonb' : 'null::jsonb'}, ${pi + 1})`;
  }).join(',\n');
  out += '\n) as v(nome, descricao, variacoes, escolha, ordem);\n';
});
process.stdout.write(out);

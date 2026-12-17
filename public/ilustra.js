// Ilustrações dos produtos e ícones das categorias (SVG desenhado em código, sem download).
// Quando o produto tem foto enviada pelo admin, a foto aparece no lugar da ilustração.
(function () {
  const N = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const sombra = '<ellipse cx="32" cy="56.5" rx="17" ry="2.6" fill="#3b0f17" opacity=".12"/>';
  const VIDRO = 'fill="#ffffff" fill-opacity=".55" stroke="#b7ccd3" stroke-width="1.6"';

  // ---------- guarnições ----------
  const G = {
    limao: (x, y) => `<circle cx="${x}" cy="${y}" r="6" fill="#6fb33a"/><circle cx="${x}" cy="${y}" r="4.6" fill="#c9e88f"/><path d="M${x} ${y - 4.6}V${y + 4.6}M${x - 4.6} ${y}H${x + 4.6}M${x - 3.2} ${y - 3.2}l6.4 6.4M${x + 3.2} ${y - 3.2}l-6.4 6.4" stroke="#8fc95a" stroke-width=".8"/>`,
    laranja: (x, y) => `<circle cx="${x}" cy="${y}" r="6" fill="#f08a1c"/><circle cx="${x}" cy="${y}" r="4.6" fill="#ffc163"/><path d="M${x} ${y - 4.6}V${y + 4.6}M${x - 4.6} ${y}H${x + 4.6}" stroke="#f5a43a" stroke-width=".8"/>`,
    cereja: (x, y) => `<path d="M${x} ${y}q2-6 6-8" stroke="#3f7a2a" stroke-width="1.2" fill="none"/><circle cx="${x}" cy="${y + 1}" r="3.2" fill="#c8102e"/><circle cx="${x - 1}" cy="${y}" r="1" fill="#fff" opacity=".6"/>`,
    hortela: (x, y) => `<path d="M${x} ${y}c-5-1-7-5-6-8 4 0 7 3 6 8zm0 0c3-3 7-3 9-1-2 3-6 4-9 1z" fill="#3e9b4a"/>`,
    abacaxi: (x, y) => `<path d="M${x - 6} ${y + 4}l6-10 6 10z" fill="#f6c443"/><path d="M${x - 2} ${y - 6}l2-5 2 5" fill="#4a9a3c"/>`,
    azeitona: (x, y) => `<path d="M${x - 8} ${y - 8}L${x + 2} ${y + 2}" stroke="#8a6a3a" stroke-width="1.2"/><ellipse cx="${x}" cy="${y}" rx="3.4" ry="2.6" fill="#6b8e23"/><circle cx="${x + 1}" cy="${y}" r="1" fill="#c8102e"/>`,
    canudo: (x, y, c = '#7a1f2e') => `<path d="M${x} ${y}l6-14" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/>`,
    gelo: (x, y) => `<rect x="${x}" y="${y}" width="7" height="7" rx="1.6" fill="#fff" opacity=".75" transform="rotate(12 ${x + 3.5} ${y + 3.5})"/>`,
  };

  // ---------- copos ----------
  function copoBaixo(liq, extra = '') {
    return `${sombra}<path d="M17 22h30l-3 29a4 4 0 0 1-4 3.6H24a4 4 0 0 1-4-3.6z" ${VIDRO}/>
      <path d="M18.6 32h26.8l-2 19a3 3 0 0 1-3 2.6H23.6a3 3 0 0 1-3-2.6z" fill="${liq}"/>${G.gelo(23, 34)}${G.gelo(33, 37)}${extra}`;
  }
  function copoAlto(liq, extra = '', liq2) {
    const grad = liq2 ? `<defs><linearGradient id="g${liq2.slice(1)}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${liq}"/><stop offset="1" stop-color="${liq2}"/></linearGradient></defs>` : '';
    const fill = liq2 ? `url(#g${liq2.slice(1)})` : liq;
    return `${grad}${sombra}<rect x="21" y="12" width="22" height="43" rx="3" ${VIDRO}/>
      <rect x="22.6" y="20" width="18.8" height="33.4" rx="2" fill="${fill}"/>${G.gelo(25, 23)}${G.gelo(32, 30)}${extra}`;
  }
  function taca(liq, extra = '') {
    return `${sombra}<path d="M14 15h36L32 35z" ${VIDRO}/><path d="M18.5 18h27L32 31.6z" fill="${liq}"/>
      <path d="M32 35v17M24 55h16" stroke="#b7ccd3" stroke-width="2" stroke-linecap="round"/>${extra}`;
  }
  function coupe(liq, extra = '') {
    return `${sombra}<path d="M14 18h36c0 9-8 15-18 15S14 27 14 18z" ${VIDRO}/><path d="M16.5 21h31c-1.4 6.6-8 10-15.5 10S18 27.6 16.5 21z" fill="${liq}"/>
      <path d="M32 33v19M24 55h16" stroke="#b7ccd3" stroke-width="2" stroke-linecap="round"/>${extra}`;
  }
  function copaVinho(liq, extra = '') {
    return `${sombra}<path d="M19 11h26c1 14-4 24-13 24S18 25 19 11z" ${VIDRO}/><path d="M20 22h24c-1 7.6-5.4 11-12 11s-11-3.4-12-11z" fill="${liq}"/>
      <path d="M32 35v17M24 55h16" stroke="#b7ccd3" stroke-width="2" stroke-linecap="round"/>${extra}`;
  }
  const caneca = () => `${sombra}<path d="M44 26h4a6 6 0 0 1 0 12h-4" fill="none" stroke="#b5652c" stroke-width="3"/>
    <path d="M16 20h30l-2 32a4 4 0 0 1-4 3.6H22a4 4 0 0 1-4-3.6z" fill="#c8773e"/><path d="M19 24h24l-.6 8H19.6z" fill="#e39a5f" opacity=".7"/>
    <path d="M15 20c2-5 7-6 10-4 3-4 9-4 12 0 3-2 8-1 10 4z" fill="#fbf3e2"/>${G.limao(40, 17)}`;

  // ---------- garrafas e latas ----------
  function garrafa({ vidro = '#8c4a12', rotulo = '#f3e3c3', faixa = '#7a1f2e', alta = true, tampa = '#c9a24b', liq }) {
    const y0 = alta ? 6 : 14;
    return `${sombra}<path d="M28 ${y0}h8v${alta ? 9 : 7}c0 3 6 5 6 11v24a4 4 0 0 1-4 4H26a4 4 0 0 1-4-4V${y0 + (alta ? 20 : 18)}c0-6 6-8 6-11z" fill="${vidro}"/>
      ${liq ? `<path d="M23.4 ${y0 + 22}h17.2v20.6a3 3 0 0 1-3 3H26.4a3 3 0 0 1-3-3z" fill="${liq}" opacity=".85"/>` : ''}
      <rect x="27.6" y="${y0 - 3}" width="8.8" height="4" rx="1" fill="${tampa}"/>
      <rect x="22" y="${alta ? 33 : 35}" width="20" height="${alta ? 13 : 11}" rx="1.5" fill="${rotulo}"/>
      <rect x="22" y="${alta ? 37 : 38.5}" width="20" height="4" fill="${faixa}"/>
      <path d="M25 ${y0 + 16}v28" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".25"/>`;
  }
  function garrafaDestilado({ vidro = '#c98a2a', rotulo = '#f7ecd6', faixa = '#3b0f17', quadrada = true, copo }) {
    const corpo = quadrada
      ? `<rect x="14" y="20" width="20" height="35" rx="2.5" fill="${vidro}"/>`
      : `<path d="M14 26c0-4 4-6 4-6h12s4 2 4 6v26a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3z" fill="${vidro}"/>`;
    return `${sombra}<rect x="20" y="9" width="8" height="12" rx="1.5" fill="${vidro}"/><rect x="19.5" y="6" width="9" height="5" rx="1" fill="#3b0f17"/>${corpo}
      <rect x="16" y="32" width="16" height="12" rx="1" fill="${rotulo}"/><rect x="16" y="36" width="16" height="3" fill="${faixa}"/>
      <path d="M37 38h13l-1.4 15a2.4 2.4 0 0 1-2.4 2.2h-5.8a2.4 2.4 0 0 1-2.4-2.2z" ${VIDRO}/><path d="M37.8 45h11.4l-.7 7.6a1.8 1.8 0 0 1-1.8 1.6h-6.4a1.8 1.8 0 0 1-1.8-1.6z" fill="${copo || vidro}"/>`;
  }
  function lata({ cor = '#c8102e', faixa = '#ffffff', fina = false }) {
    const x = fina ? 24 : 21, w = fina ? 16 : 22;
    return `${sombra}<rect x="${x}" y="12" width="${w}" height="43" rx="4" fill="${cor}"/>
      <rect x="${x}" y="12" width="${w}" height="4" rx="2" fill="#c9ccd1"/><rect x="${x}" y="51" width="${w}" height="4" rx="2" fill="#aeb2b8"/>
      <path d="M${x} 30c${w / 3} 6 ${w * 2 / 3} -6 ${w} 0v6c-${w / 3} -6 -${w * 2 / 3} 6 -${w} 0z" fill="${faixa}" opacity=".9"/>
      <path d="M${x + 4} 19v28" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".3"/>`;
  }
  function pet({ liq = '#3b1f12', rotulo = '#c8102e', cor = '#ffffff' }) {
    return `${sombra}<path d="M27 6h10v6c0 3 7 5 7 12v28a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4V24c0-7 7-9 7-12z" fill="${cor}" fill-opacity=".6" stroke="#b7ccd3" stroke-width="1.4"/>
      <path d="M21.6 24h20.8v28a2.6 2.6 0 0 1-2.6 2.6H24.2a2.6 2.6 0 0 1-2.6-2.6z" fill="${liq}"/>
      <rect x="26.5" y="3" width="11" height="4.6" rx="1.4" fill="${rotulo}"/><rect x="20.8" y="32" width="22.4" height="10" fill="${rotulo}"/>`;
  }
  function aguaGarrafa(gas) {
    return `${sombra}<path d="M27 8h10v5c0 3 6 4 6 10v29a4 4 0 0 1-4 4H25a4 4 0 0 1-4-4V23c0-6 6-7 6-10z" fill="#dff1fb" stroke="#9fc6dc" stroke-width="1.4"/>
      <rect x="26.5" y="4.6" width="11" height="4.4" rx="1.4" fill="${gas ? '#2e7d32' : '#1f6fb2'}"/><rect x="21" y="30" width="22" height="9" fill="${gas ? '#2e7d32' : '#1f6fb2'}" opacity=".85"/>
      ${gas ? '<circle cx="28" cy="46" r="1.4" fill="#fff"/><circle cx="34" cy="50" r="1.1" fill="#fff"/><circle cx="36" cy="44" r=".9" fill="#fff"/>' : ''}`;
  }
  function jarra(liq) {
    return `${sombra}<path d="M42 22h4a6 6 0 0 1 0 12h-3" fill="none" stroke="#b7ccd3" stroke-width="2.6"/>
      <path d="M18 12h24l-1 40a4 4 0 0 1-4 3.6H23a4 4 0 0 1-4-3.6L18 12l-3-2" ${VIDRO}/><path d="M19.6 24h21l-.7 27.6a2.6 2.6 0 0 1-2.6 2.4H22.8a2.6 2.6 0 0 1-2.6-2.4z" fill="${liq}"/>`;
  }
  function copoSuco(liq, fruta) {
    return `${sombra}<path d="M20 16h24l-3 37a3.6 3.6 0 0 1-3.6 3.2H26.6A3.6 3.6 0 0 1 23 53z" ${VIDRO}/><path d="M21.4 23h21.2l-2.5 29.6a2.4 2.4 0 0 1-2.4 2.2H26.3a2.4 2.4 0 0 1-2.4-2.2z" fill="${liq}"/>${G.canudo(33, 23, '#3b0f17')}${fruta || ''}`;
  }

  // ---------- comidas ----------
  const tabua = '<rect x="6" y="40" width="52" height="10" rx="5" fill="#c99a63"/><rect x="6" y="40" width="52" height="4" rx="2" fill="#dbb27e"/>';
  const bife = (cor = '#a83a28') => `${sombra}${tabua}<path d="M12 33c0-10 9-17 21-17s19 6 19 14-6 12-12 14-10 6-18 4-10-7-10-15z" fill="${cor}"/>
    <path d="M14.4 29c2-7.6 9.6-11.6 18.6-11.6S49 21.2 50.6 27" fill="none" stroke="#f4dfbf" stroke-width="4" stroke-linecap="round"/>
    <path d="M21 30l10 10M29 27l12 12M37 26l8 8" stroke="#5e1b12" stroke-width="2.4" stroke-linecap="round" opacity=".55"/>`;
  const fatias = () => `${sombra}${tabua}${[[16, 30, -14], [28, 27, -4], [40, 29, 8]].map(([x, y, r]) => `<g transform="rotate(${r} ${x + 5} ${y + 7})"><rect x="${x}" y="${y}" width="11" height="15" rx="3" fill="#b8412c"/><rect x="${x}" y="${y}" width="11" height="4" rx="2" fill="#f4dfbf"/><rect x="${x + 2}" y="${y + 6}" width="7" height="7" rx="2" fill="#d9705a"/></g>`).join('')}`;
  const costela = () => `${sombra}${tabua}${[18, 26, 34, 42].map((x) => `<rect x="${x}" y="14" width="4.4" height="32" rx="2.2" fill="#f1e4cc"/>`).join('')}
    <rect x="11" y="21" width="42" height="18" rx="9" fill="#a8492f"/><path d="M15 26h34" stroke="#c96a48" stroke-width="3" stroke-linecap="round" opacity=".8"/>
    <path d="M18 33h28" stroke="#7a2e1c" stroke-width="2" stroke-linecap="round" opacity=".5"/>`;
  const linguica = () => `${sombra}${tabua}<path d="M12 36c4-12 16-17 28-15s14 8 12 13" stroke="#9c3b25" stroke-width="11" stroke-linecap="round" fill="none"/>
    <path d="M15 33c4-8 13-12 23-11" stroke="#c9614a" stroke-width="2.6" stroke-linecap="round" fill="none"/>
    <path d="M22 25l3 4M31 22l2 4M40 23l1 4" stroke="#5e1b12" stroke-width="2" stroke-linecap="round" opacity=".5"/>`;
  const medalhao = () => `${sombra}${tabua}<circle cx="23" cy="34" r="10" fill="#e8b46a"/><circle cx="23" cy="34" r="10" fill="none" stroke="#a8492f" stroke-width="4"/>
    <circle cx="41" cy="31" r="10" fill="#e8b46a"/><circle cx="41" cy="31" r="10" fill="none" stroke="#a8492f" stroke-width="4"/>
    <path d="M37 28c2-2 6-2 8 0" stroke="#c98a3e" stroke-width="1.6" fill="none"/>`;
  const paoAlho = () => `${sombra}${tabua}${[[20, 32], [32, 29], [44, 32]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="9" ry="7" fill="#d9944a"/><ellipse cx="${x}" cy="${y - 1}" rx="6.6" ry="4.8" fill="#f6e1ae"/><circle cx="${x - 2}" cy="${y - 2}" r=".9" fill="#4a9a3c"/><circle cx="${x + 2}" cy="${y}" r=".9" fill="#4a9a3c"/>`).join('')}`;
  const fritas = () => `${sombra}${[[22, 10], [27, 7], [32, 9], [37, 6], [42, 10]].map(([x, y]) => `<rect x="${x - 2}" y="${y}" width="4" height="26" rx="1.6" fill="#f5c242" transform="rotate(${(x - 32) / 2} ${x} 30)"/>`).join('')}
    <path d="M17 26h30l-4 28H21z" fill="#c8102e"/><path d="M17 26h30l-1 6H18z" fill="#a50d26"/><path d="M27 40l5 5 5-5" stroke="#f5c242" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  const espeto = () => `${sombra}${tabua}<path d="M8 32h48" stroke="#8a6a3a" stroke-width="2" stroke-linecap="round"/>
    ${[16, 28, 40].map((x) => `<rect x="${x - 5}" y="25" width="10" height="14" rx="4" fill="#9c4a2c"/><path d="M${x - 3} 29h6" stroke="#c97a54" stroke-width="2" stroke-linecap="round"/>`).join('')}`;
  function tigela(conteudo, cor = '#f6ead2') {
    return `${sombra}<path d="M8 30h48c0 13-10 22-24 22S8 43 8 30z" fill="#7a1f2e"/><path d="M8 30h48" stroke="#5e1622" stroke-width="2"/>
      <path d="M11 30c2-8 10-12 21-12s19 4 21 12z" fill="${cor}"/>${conteudo}<path d="M14 36c4 8 10 12 18 12" stroke="#a8394c" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  }
  const pontos = (cores, n = 14) => Array.from({ length: n }, (_, i) => {
    const x = 16 + ((i * 37) % 32), y = 21 + ((i * 13) % 8);
    return `<circle cx="${x}" cy="${y}" r="1.5" fill="${cores[i % cores.length]}"/>`;
  }).join('');
  const graos = Array.from({ length: 12 }, (_, i) => `<ellipse cx="${15 + ((i * 29) % 34)}" cy="${21 + ((i * 7) % 8)}" rx="1.8" ry=".9" fill="#ffffff" transform="rotate(${i * 30} ${15 + ((i * 29) % 34)} ${21 + ((i * 7) % 8)})"/>`).join('');
  const macaxeira = () => tigela(`<rect x="16" y="18" width="12" height="9" rx="2" fill="#f6e3a8" stroke="#d9bc7a"/><rect x="29" y="16" width="13" height="10" rx="2" fill="#f2dc98" stroke="#d9bc7a"/><rect x="38" y="21" width="10" height="7" rx="2" fill="#f6e3a8" stroke="#d9bc7a"/>`, '#efe3c0');
  function caldo(cor, extra = '') {
    return `${tigela(extra, cor)}<path d="M24 14c-2-3 2-5 0-8M32 13c-2-3 2-5 0-8M40 14c-2-3 2-5 0-8" stroke="#b9a99b" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
  }
  const pulseira = () => `${sombra}<ellipse cx="32" cy="36" rx="20" ry="12" fill="none" stroke="#f5c400" stroke-width="7"/><ellipse cx="32" cy="36" rx="20" ry="12" fill="none" stroke="#e0a800" stroke-width="2" stroke-dasharray="4 4"/>
    <path d="M32 12l3 6.4 7 .8-5.2 4.8 1.4 7-6.2-3.6-6.2 3.6 1.4-7-5.2-4.8 7-.8z" fill="#7a1f2e"/>`;
  const garfoFaca = () => `${sombra}<path d="M24 10v14m-4-14v10a4 4 0 0 0 8 0V10m-4 14v30" stroke="#7a1f2e" stroke-width="2.6" stroke-linecap="round" fill="none"/><path d="M40 10c-4 3-5 12-1 18v26" stroke="#7a1f2e" stroke-width="2.6" stroke-linecap="round" fill="none"/>`;

  // ---------- regras: nome do produto -> desenho ----------
  const AMBAR = '#8c4a12', VERDE = '#2f6b2f';
  const cerveja = (rotulo, faixa, vidro = AMBAR) => garrafa({ vidro, rotulo, faixa });
  const longneck = (rotulo, faixa, vidro = AMBAR, liq) => garrafa({ vidro, rotulo, faixa, alta: false, liq });
  const REGRAS = [
    [/picanha/, () => bife('#a83a28')],
    [/churrasco/, fatias],
    [/costela de porco com/, () => costela() + '<rect x="40" y="44" width="8" height="6" rx="1.5" fill="#f6e3a8" stroke="#d9bc7a"/><rect x="48" y="42" width="7" height="7" rx="1.5" fill="#f2dc98" stroke="#d9bc7a"/><circle cx="14" cy="46" r="4" fill="#d9a85b"/>'],
    [/costela/, costela],
    [/medalhao/, medalhao],
    [/linguica/, linguica],
    [/pao de alho/, paoAlho],
    [/fritas/, fritas],
    [/tripa/, espeto],
    [/arroz de leite/, () => tigela('<path d="M15 26c6-4 28-4 34 0" stroke="#fffaf0" stroke-width="3" fill="none" stroke-linecap="round"/>', '#f7ecd2')],
    [/arroz/, () => tigela(graos, '#f3eee2')],
    [/macaxeira/, macaxeira],
    [/vinagrete/, () => tigela(pontos(['#d93a2b', '#4a9a3c', '#f2c94c', '#d93a2b']), '#f6e8d0')],
    [/farofa/, () => tigela(pontos(['#a8692f', '#7a4a1e', '#c98a3e']), '#d9a85b')],
    [/caldo de camarao/, () => caldo('#e08a52', '<path d="M24 22c3-4 8-4 10 0-3 1-7 2-10 0z" fill="#f26b4a"/><path d="M34 24c3-4 8-4 10 0-3 1-7 2-10 0z" fill="#f26b4a"/>')],
    [/caldo de peixe/, () => caldo('#e9c77b', '<circle cx="26" cy="22" r="1.6" fill="#4a9a3c"/><circle cx="38" cy="23" r="1.6" fill="#4a9a3c"/>')],
    [/caldo/, () => caldo('#6b3a1f', '<circle cx="26" cy="22" r="1.6" fill="#4a9a3c"/><circle cx="36" cy="21" r="1.4" fill="#f6e1ae"/>')],
    [/aperol/, () => copaVinho('#f26b1d', G.laranja(44, 15))],
    [/buena tropical/, () => copoAlto('#f2b233', G.limao(44, 13) + G.canudo(30, 20))],
    [/tentacion/, () => coupe('#c9a27a', '<circle cx="28" cy="23" r=".9" fill="#7a4a1e"/><circle cx="34" cy="24" r=".9" fill="#7a4a1e"/><circle cx="38" cy="22" r=".9" fill="#7a4a1e"/>')],
    [/sol do sertao/, () => copoAlto('#f6c54a', G.abacaxi(43, 12), '#f08a1c')],
    [/caipirinha/, () => copoBaixo('#dcefc0', G.limao(27, 44) + G.limao(37, 46))],
    [/caipiroska/, () => copoBaixo('#e9f3dc', G.limao(30, 45) + G.canudo(36, 32))],
    [/margarita/, () => coupe('#d8e98c', '<path d="M14 18h36" stroke="#ffffff" stroke-width="2.6" stroke-dasharray="1.5 1.5"/>' + G.limao(48, 17))],
    [/mojito/, () => copoAlto('#cfeab8', G.hortela(30, 30) + G.hortela(36, 42) + G.limao(44, 13))],
    [/moscow/, caneca],
    [/pina colada/, () => copoAlto('#fff3d6', G.abacaxi(44, 12) + G.cereja(28, 14))],
    [/negroni/, () => copoBaixo('#b3202e', G.laranja(41, 21))],
    [/cosmopolitan/, () => taca('#e2557a', G.limao(47, 15))],
    [/french 75/, () => coupe('#f3e3a1', '<circle cx="28" cy="25" r="1" fill="#fff"/><circle cx="34" cy="27" r="1" fill="#fff"/><circle cx="37" cy="24" r=".8" fill="#fff"/>')],
    [/martini/, () => taca('#eef0e2', G.azeitona(34, 22))],
    [/gin tonica/, () => copaVinho('#e6f3f5', G.limao(42, 26) + '<circle cx="27" cy="27" r="1" fill="#fff"/>')],
    [/tom collins/, () => copoAlto('#f1f2da', G.limao(44, 13) + G.cereja(27, 15))],
    [/sex on the beach/, () => copoAlto('#f6a33b', G.laranja(44, 13) + G.canudo(30, 20), '#d8344a')],
    [/lagoa azul/, () => copoAlto('#3ba7e0', G.limao(44, 13) + G.canudo(30, 20))],
    // cervejas 600 ml
    [/stella pure gold/, () => cerveja('#f4e2a8', '#c9a24b')],
    [/stella/, () => cerveja('#f5efe2', '#c8102e')],
    [/spaten/, () => cerveja('#f5efe2', '#1f5130')],
    [/original/, () => cerveja('#f2d48a', '#7a1f2e')],
    [/budweiser/, () => cerveja('#ffffff', '#c8102e')],
    [/brahma/, () => cerveja('#c8102e', '#ffffff')],
    [/skol/, () => cerveja('#f5c400', '#1f4fa3')],
    [/petra/, () => cerveja('#1e3a5f', '#d9ab4f')],
    [/itaipava/, () => cerveja('#ffffff', '#c8102e')],
    [/heineken zero/, () => longneck('#1f4fa3', '#ffffff', VERDE)],
    [/heineken ultimate/, () => longneck('#e8f1ea', '#2f6b2f', VERDE)],
    [/heineken/, (cat) => (/long/.test(cat) ? longneck('#ffffff', '#c8102e', VERDE) : cerveja('#ffffff', '#c8102e', VERDE))],
    [/amstel/, () => cerveja('#ffffff', '#c8102e')],
    [/devassa/, () => cerveja('#c8102e', '#f5c400')],
    [/corona/, () => longneck('#f2f0e6', '#1f4fa3', '#f3e6b8', '#f2c94c')],
    [/michelob/, () => longneck('#ffffff', '#1f4fa3')],
    [/beats/, () => lata({ cor: '#5b2a86', faixa: '#ff4f9a', fina: true })],
    // destilados e cachaças
    [/old parr/, () => garrafaDestilado({ vidro: '#7a3f12', rotulo: '#f2e3c4', faixa: '#3b0f17' })],
    [/black/, () => garrafaDestilado({ vidro: '#2b2b2b', rotulo: '#ffffff', faixa: '#111111', copo: '#b9772a' })],
    [/red label/, () => garrafaDestilado({ vidro: '#b9772a', rotulo: '#ffffff', faixa: '#c8102e' })],
    [/absolut|smirnoff/, () => garrafaDestilado({ vidro: '#dfeef3', rotulo: '#ffffff', faixa: '#1f4fa3', quadrada: false, copo: '#eef6f8' })],
    [/montilla/, () => garrafaDestilado({ vidro: '#8c4a12', rotulo: '#f2e3c4', faixa: '#7a1f2e', quadrada: false })],
    [/campari/, () => garrafaDestilado({ vidro: '#c8102e', rotulo: '#ffffff', faixa: '#7a1f2e', quadrada: false })],
    [/tequila/, () => garrafaDestilado({ vidro: '#e0b04a', rotulo: '#f7ecd6', faixa: '#2f6b2f', quadrada: false })],
    [/matuta lata|cristal/, () => garrafaDestilado({ vidro: '#e6f0f2', rotulo: '#f7ecd6', faixa: '#7a1f2e', quadrada: false, copo: '#f4f7f2' })],
    [/matuta/, () => garrafaDestilado({ vidro: '#c9902f', rotulo: '#f7ecd6', faixa: '#7a1f2e', quadrada: false })],
    // sucos, refrigerantes e águas
    [/suco de laranja/, () => copoSuco('#f5a623', G.laranja(44, 16))],
    [/suco de maracuja/, () => copoSuco('#f2c230', '<circle cx="45" cy="16" r="6" fill="#7b3f8c"/><circle cx="45" cy="16" r="4.2" fill="#f6d14a"/>')],
    [/suco/, () => copoSuco('#f2a948', G.abacaxi(44, 16))],
    [/refrigerante lata zero/, () => lata({ cor: '#1d1d1f', faixa: '#c9ccd1' })],
    [/refrigerante lata/, () => lata({ cor: '#2e8b3a', faixa: '#f5c400' })],
    [/coca-cola lata/, () => lata({ cor: '#d0111b', faixa: '#ffffff' })],
    [/coca-cola 1/, () => pet({ liq: '#3b1f12', rotulo: '#d0111b' })],
    [/guarana 1/, () => pet({ liq: '#b8641a', rotulo: '#2e8b3a' })],
    [/h2o/, () => pet({ liq: '#eef6d8', rotulo: '#8bc34a' })],
    [/agua tonica/, () => lata({ cor: '#f2e6a8', faixa: '#2e7d32' })],
    [/agua mineral com gas/, () => aguaGarrafa(true)],
    [/agua/, () => aguaGarrafa(false)],
    [/red bull/, () => lata({ cor: '#1f3f8a', faixa: '#c9ccd1', fina: true })],
    [/quinta do morgado|pergola|vinho/, () => `${sombra}<path d="M18 6h7v11c0 3 5 5 5 10v25a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3V27c0-5 5-7 5-10z" fill="#3d1520"/>
      <rect x="13" y="33" width="17" height="11" rx="1" fill="#f2e3c4"/><rect x="17.5" y="3" width="8" height="4" rx="1" fill="#7a1f2e"/>${copaVinho('#7a1f2e').replace(sombra, '').replace(/M19 11h26c1 14-4 24-13 24S18 25 19 11z/, 'M33 22h20c1 11-3 18-10 18s-11-7-10-18z').replace(/M20 22h24c-1 7.6-5.4 11-12 11s-11-3.4-12-11z/, 'M34 30h18c-1 6-4 8.6-9 8.6s-8-2.6-9-8.6z').replace('M32 35v17M24 55h16', 'M43 40v12M37 55h12')}`],
    [/pulseira|kids|play/, pulseira],
  ];
  const PORCATEGORIA = [
    [/carne/, () => bife()], [/porc/, () => tigela(graos)], [/caldo/, () => caldo('#c9862e')], [/drink/, () => copoBaixo('#f2b233')],
    [/cervej/, () => cerveja('#f5efe2', '#7a1f2e')], [/long/, () => longneck('#f5efe2', '#7a1f2e')], [/destil/, () => garrafaDestilado({})],
    [/cachac/, () => garrafaDestilado({ quadrada: false })], [/suco/, () => copoSuco('#f5a623')], [/refri|agua/, () => lata({})],
    [/vinho/, () => copaVinho('#7a1f2e')],
  ];

  function produto(nome, categoria) {
    const n = N(nome), c = N(categoria);
    let desenho = REGRAS.find(([re]) => re.test(n))?.[1];
    if (!desenho) desenho = PORCATEGORIA.find(([re]) => re.test(c))?.[1] || garfoFaca;
    return `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">${desenho(c)}</svg>`;
  }

  // ---------- ícones das categorias (traço, cor do texto) ----------
  const I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
  const ICONES = [
    [/carne/, I('<path d="M4 13c0-5 4-8 9-8s7 3 7 6-3 5-5 6-4 3-7 2-4-2-4-6z"/><path d="M5 11c1-3 4-4.6 8-4.6"/><circle cx="12" cy="13" r="1.4"/>')],
    [/porc/, I('<path d="M3 11h18c0 5-4 9-9 9s-9-4-9-9z"/><path d="M6 11c1-3 3.4-4.4 6-4.4S17 8 18 11"/>')],
    [/caldo/, I('<path d="M3 12h18c0 5-4 8-9 8s-9-3-9-8z"/><path d="M9 8c-1-1.4 1-2.4 0-4M13 8c-1-1.4 1-2.4 0-4M17 8c-1-1.4 1-2.4 0-4"/>')],
    [/drink/, I('<path d="M4 5h16l-8 9z"/><path d="M12 14v6M8 20h8M15 5l3-3"/>')],
    [/cervej/, I('<path d="M6 8h10v11a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/><path d="M16 11h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2"/><path d="M6 8c0-2 1.6-3.4 3.4-3 1-1.6 3.6-1.6 4.6 0 1.6-.2 2.4 1.2 2 3"/>')],
    [/long/, I('<path d="M10 3h4v4c0 1.4 2 2 2 4.4V20a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1v-8.6C8 9 10 8.4 10 7z"/><path d="M8 13h8"/>')],
    [/destil/, I('<path d="M6 10h12l-1.2 9.4a2 2 0 0 1-2 1.6H9.2a2 2 0 0 1-2-1.6z"/><path d="M7 14h10"/><rect x="9" y="12" width="3" height="3" rx=".6"/>')],
    [/cachac/, I('<path d="M8 8h8l-1 12H9z"/><path d="M8.6 13h6.8"/><path d="M11 8V4h2v4"/>')],
    [/suco/, I('<path d="M6 7h12l-1.6 13a1.6 1.6 0 0 1-1.6 1.4H9.2a1.6 1.6 0 0 1-1.6-1.4z"/><path d="M12 7l3-5"/><circle cx="18" cy="6" r="2.4"/>')],
    [/refri|agua/, I('<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M7 7h10M7 17h10"/>')],
    [/vinho/, I('<path d="M7 3h10c.6 5.6-1.6 9-5 9s-5.6-3.4-5-9z"/><path d="M12 12v8M8.5 21h7M7.4 7h9.2"/>')],
    [/kids|crianca|play/, I('<path d="M12 3l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.4l-5.2 2.7 1-5.8L3.5 9.2l5.9-.8z"/>')],
  ];
  const ICONE_PADRAO = I('<path d="M8 3v8m-3-8v6a3 3 0 0 0 6 0V3M8 11v10M17 3c-3 2-4 8-1 12v6"/>');
  function icone(categoria) {
    const c = N(categoria);
    return ICONES.find(([re]) => re.test(c))?.[1] || ICONE_PADRAO;
  }

  window.Ilustra = { produto, icone };
})();

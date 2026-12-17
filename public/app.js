// Funções compartilhadas pelo app do garçom e pelo painel do administrador
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
// novo: garçom chamado · cozinha: confirmado na mesa e em preparo · pronto: cozinha terminou
const STATUS = { novo: 'Aguardando o garçom', cozinha: 'Na cozinha', pronto: 'Pronto', entregue: 'Entregue', cancelado: 'Cancelado' };
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const ICON = {
  x: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="m1 1 10 10M11 1 1 11" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
};

/** Sessão expirou: avisa quem chamou, sem recarregar a página. */
let onUnauthorized = () => {};
function setUnauthorizedHandler(fn) { onUnauthorized = fn; }

async function api(path, opts = {}) {
  const init = { method: opts.method || 'GET', headers: {}, credentials: 'same-origin' };
  if (opts.body !== undefined) {
    if (opts.raw) { init.body = opts.body; init.headers['content-type'] = opts.type; }
    else { init.body = JSON.stringify(opts.body); init.headers['content-type'] = 'application/json'; }
  }
  let res;
  try { res = await fetch(path, init); } catch { throw new Error('Sem conexão com o servidor. Verifique a internet.'); }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/api/login' && path !== '/api/me') { onUnauthorized(); throw new Error('Sua sessão terminou. Entre de novo.'); }
  if (!res.ok) throw new Error(data.error || 'Algo deu errado. Tente novamente.');
  return data;
}

function ago(ts) {
  const s = Math.max(0, Math.floor(Date.now() / 1000 - ts));
  if (s < 60) return 'agora';
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  return new Date(ts * 1000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}
function timeEl(ts) { return `<time data-ts="${ts}" datetime="${new Date(ts * 1000).toISOString()}">${ago(ts)}</time>`; }
/** Atualiza só os textos de tempo ("há 3 min"), sem tocar no resto da tela. */
function tickTimes() { document.querySelectorAll('time[data-ts]').forEach((t) => { const v = ago(Number(t.dataset.ts)); if (t.textContent !== v) t.textContent = v; }); }
setInterval(() => { if (document.visibilityState === 'visible') tickTimes(); }, 20000);

function itemLine(i) {
  const extra = [i.v, i.ch].filter(Boolean).map(esc).join(' · ');
  return `<li><b class="q num">${i.q}×</b><span>${esc(i.name)}${extra ? ` <small>${extra}</small>` : ''}${i.note ? `<em>${esc(i.note)}</em>` : ''}</span></li>`;
}

function rangeText(nums) {
  const out = [];
  let a = nums[0], b = nums[0];
  for (let i = 1; i <= nums.length; i++) {
    if (nums[i] === b + 1) { b = nums[i]; continue; }
    out.push(a === b ? `${a}` : `${a}–${b}`);
    a = b = nums[i];
  }
  return out.join(', ');
}

/**
 * Atualiza uma lista sem redesenhar tudo: mantém os elementos que não mudaram,
 * troca só os que mudaram, insere os novos (com animação) e remove os que saíram.
 */
function reconcile(parent, items, { key, sig, render, animateNew = true }) {
  const existing = new Map();
  for (const el of parent.children) if (el.dataset.key) existing.set(el.dataset.key, el);
  let prev = null;
  for (const it of items) {
    const k = String(key(it)), s = sig(it);
    let el = existing.get(k);
    if (el) {
      existing.delete(k);
      if (el.dataset.sig !== s) {
        const hadFocus = el.contains(document.activeElement);
        const n = build(render(it), k, s);
        el.replaceWith(n); el = n;
        if (hadFocus) el.querySelector('button')?.focus();
      }
    } else {
      el = build(render(it), k, s);
      if (animateNew) el.classList.add('entra');
    }
    const want = prev ? prev.nextElementSibling : parent.firstElementChild;
    if (el !== want) parent.insertBefore(el, want);
    prev = el;
  }
  existing.forEach((el) => el.remove());
}
function build(html, k, s) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  const el = t.content.firstElementChild;
  el.dataset.key = k; el.dataset.sig = s;
  return el;
}

let toastT;
function toast(msg, erro, ms = 3200) {
  const t = $('#toast'); t.textContent = msg; t.className = 'toast glass' + (erro ? ' erro' : '');
  try { t.hidePopover(); t.showPopover(); } catch { t.hidden = false; }
  clearTimeout(toastT); toastT = setTimeout(() => { try { t.hidePopover(); } catch { t.hidden = true; } }, ms);
}
function hideToast() { clearTimeout(toastT); try { $('#toast').hidePopover(); } catch {} }

function confirmBtn(b, texto = 'Toque de novo para confirmar') {
  if (b.dataset.armed) return true;
  b.dataset.armed = '1'; const old = b.innerHTML; b.textContent = texto;
  setTimeout(() => { delete b.dataset.armed; b.innerHTML = old; }, 3000);
  return false;
}

// ---------- som de aviso ----------
let audioCtx;
document.addEventListener('pointerdown', () => { try { audioCtx ??= new AudioContext(); audioCtx.resume(); } catch {} }, { passive: true });
function beep() {
  try {
    audioCtx ??= new AudioContext();
    const t = audioCtx.currentTime;
    [0, 0.18].forEach((d, i) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.frequency.value = i ? 1175 : 880; o.type = 'sine';
      g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.4, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.16);
      o.connect(g).connect(audioCtx.destination); o.start(t + d); o.stop(t + d + 0.17);
    });
  } catch {}
}

// ---------- tempo real ----------
function live({ onOrder, onTable, onReconnect, onState }) {
  let ws, tries = 0, pingT, first = true, stopped = false;
  const connect = () => {
    if (stopped) return;
    onState('wait');
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/ws`);
    ws.onopen = () => {
      tries = 0; onState('ok');
      if (!first) onReconnect(); first = false;
      clearInterval(pingT); pingT = setInterval(() => ws.readyState === 1 && ws.send('ping'), 25000);
    };
    ws.onmessage = (e) => { if (e.data === 'pong') return; try { const m = JSON.parse(e.data); if (m.type === 'order') onOrder(m.order); else if (m.type === 'table') onTable?.(m); } catch {} };
    ws.onclose = () => { clearInterval(pingT); onState('off'); if (!stopped) setTimeout(connect, Math.min(15000, 1000 * 2 ** tries++)); };
  };
  connect();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || stopped) return;
    if (!ws || ws.readyState > 1) { tries = 0; connect(); } else onReconnect();
  });
  return { stop() { stopped = true; try { ws.close(); } catch {} } };
}

// ---------- notificações (PWA) ----------
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;

function b64ToBytes(s) {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

async function setupPush(serverReady) {
  const box = $('#pushBox');
  const show = (html) => { box.innerHTML = html; box.hidden = false; };
  if (!('serviceWorker' in navigator)) return;
  const reg = await navigator.serviceWorker.register('/sw.js');
  if (!serverReady) { show('<p><b>Notificações desligadas no servidor.</b> O administrador precisa cadastrar o segredo VAPID_PRIVATE_JWK na Cloudflare. Por enquanto, os pedidos só aparecem com esta tela aberta.</p>'); return; }
  if (!('PushManager' in window) || !('Notification' in window)) {
    if (isIOS && !standalone) show('<p><b>Para receber pedidos com o iPhone bloqueado:</b> toque em Compartilhar e depois em “Adicionar à Tela de Início”. Abra o app pelo ícone e ative as notificações.</p>');
    else show('<p>Este navegador não recebe notificações. Use o Chrome no Android ou instale o app na Tela de Início do iPhone.</p>');
    return;
  }
  if (Notification.permission === 'denied') {
    show('<p><b>Notificações bloqueadas.</b> Libere nas configurações do navegador para este site e abra o app de novo.</p>');
    return;
  }
  const subscribe = async () => {
    const { key } = await api('/api/push/key');
    let sub = await reg.pushManager.getSubscription();
    const want = b64ToBytes(key);
    // Se a chave do servidor mudou, a inscrição antiga não funciona mais: refaz.
    if (sub && sub.options?.applicationServerKey) {
      const have = new Uint8Array(sub.options.applicationServerKey);
      if (have.length !== want.length || have.some((v, i) => v !== want[i])) { await sub.unsubscribe(); sub = null; }
    }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: want });
    await api('/api/push/subscribe', { method: 'POST', body: sub.toJSON() });
  };
  const testar = async (btn) => {
    btn.disabled = true; const old = btn.textContent; btn.textContent = 'Enviando…';
    try { await subscribe(); const r = await api('/api/push/test', { method: 'POST' }); toast(r.failed ? `Enviado para ${r.devices - r.failed} de ${r.devices} aparelhos` : 'Notificação de teste enviada'); }
    catch (e) { toast(e.message, true); }
    btn.disabled = false; btn.textContent = old;
  };
  if (Notification.permission === 'granted') {
    try { await subscribe(); } catch (e) { show(`<p>Não foi possível ativar as notificações: ${esc(e.message)}</p>`); return; }
    const t = $('#btnTestePush'); if (t) { t.hidden = false; t.onclick = () => testar(t); }
    box.hidden = true;
    return;
  }
  show(`<div class="alerta-row"><p><b>Ative as notificações</b> para receber os pedidos com o celular bloqueado.</p><button class="btn prom" id="btnPush">Ativar</button></div>`);
  $('#btnPush').onclick = async (e) => {
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { show('<p>Sem permissão, os pedidos só aparecem com esta tela aberta. Libere as notificações nas configurações do navegador.</p>'); return; }
      box.hidden = true;
      const t = $('#btnTestePush'); if (t) { t.hidden = false; t.onclick = () => testar(t); testar(t); }
    } catch (err) { toast('Não foi possível ativar: ' + err.message, true); }
  };
}

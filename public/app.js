// Funções compartilhadas pelo painel do garçom e do administrador
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const STATUS = { novo: 'Novo', cozinha: 'Na cozinha', entregue: 'Entregue', cancelado: 'Cancelado' };

async function api(path, opts = {}) {
  const init = { method: opts.method || 'GET', headers: {} , credentials: 'same-origin' };
  if (opts.body !== undefined) {
    if (opts.raw) { init.body = opts.body; init.headers['content-type'] = opts.type; }
    else { init.body = JSON.stringify(opts.body); init.headers['content-type'] = 'application/json'; }
  }
  let res;
  try { res = await fetch(path, init); } catch { throw new Error('Sem conexão com o servidor'); }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/api/login' && path !== '/api/me') { location.reload(); throw new Error('Sessão expirada'); }
  if (!res.ok) throw new Error(data.error || 'Algo deu errado');
  return data;
}

function ago(ts) {
  const s = Math.max(0, Math.floor(Date.now() / 1000 - ts));
  if (s < 60) return 'agora';
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  return new Date(ts * 1000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function itemLine(i) {
  const extra = [i.v, i.ch].filter(Boolean).map(esc).join(' · ');
  return `<li><b class="q">${i.q}×</b><span>${esc(i.name)}${extra ? ` <small>${extra}</small>` : ''}${i.note ? `<em>${esc(i.note)}</em>` : ''}</span></li>`;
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

let toastT;
function toast(msg, erro) {
  const t = $('#toast'); t.textContent = msg; t.className = 'toast' + (erro ? ' erro' : ''); t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 3200);
}

function confirmBtn(b) {
  if (b.dataset.armed) return true;
  b.dataset.armed = '1'; const old = b.textContent; b.textContent = 'Toque de novo para confirmar';
  setTimeout(() => { delete b.dataset.armed; b.textContent = old; }, 3000);
  return false;
}

// ---------- som de aviso ----------
let audioCtx;
document.addEventListener('pointerdown', () => { try { audioCtx ??= new AudioContext(); audioCtx.resume(); } catch {} }, { once: false, passive: true });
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
function live({ onOrder, onReconnect, onState }) {
  let ws, tries = 0, pingT, first = true;
  const connect = () => {
    onState('wait');
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/ws`);
    ws.onopen = () => {
      tries = 0; onState('ok');
      if (!first) onReconnect(); first = false;
      clearInterval(pingT); pingT = setInterval(() => ws.readyState === 1 && ws.send('ping'), 25000);
    };
    ws.onmessage = (e) => { if (e.data === 'pong') return; try { const m = JSON.parse(e.data); if (m.type === 'order') onOrder(m.order); } catch {} };
    ws.onclose = () => { clearInterval(pingT); onState('off'); setTimeout(connect, Math.min(15000, 1000 * 2 ** tries++)); };
  };
  connect();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { if (!ws || ws.readyState > 1) { tries = 0; connect(); } else onReconnect(); }
  });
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
  if (!serverReady) return;
  if (!('PushManager' in window) || !('Notification' in window)) {
    if (isIOS && !standalone) show('<b>Para receber notificações no iPhone:</b> toque em Compartilhar <span aria-hidden="true">⎋</span> e depois em <b>Adicionar à Tela de Início</b>. Abra o app pelo ícone e ative as notificações.');
    else show('Este navegador não recebe notificações. Use o Chrome (Android) ou instale o app na tela de início (iPhone).');
    return;
  }
  if (Notification.permission === 'denied') {
    show('As notificações estão bloqueadas. Libere nas configurações do navegador para este site e recarregue a página.');
    return;
  }
  const subscribe = async () => {
    const { key } = await api('/api/push/key');
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) });
    await api('/api/push/subscribe', { method: 'POST', body: sub.toJSON() });
    return sub;
  };
  if (Notification.permission === 'granted') {
    subscribe().catch(() => {});
    box.hidden = true;
    return;
  }
  show(`<div class="alerta-row"><span><b>Ative as notificações</b> para receber os pedidos mesmo com o celular bloqueado.</span><button class="btn primario" id="btnPush">Ativar</button></div>`);
  $('#btnPush').onclick = async () => {
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { show('Sem permissão, você só vê os pedidos com esta tela aberta. Libere as notificações nas configurações do navegador.'); return; }
      await subscribe();
      await api('/api/push/test', { method: 'POST' });
      box.hidden = true;
      toast('Notificações ativadas');
    } catch (e) { toast('Não foi possível ativar: ' + e.message, true); }
  };
}

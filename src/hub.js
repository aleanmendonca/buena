// Durable Object com WebSockets em hibernação: garçons e admin recebem
// pedidos em tempo real sem custo enquanto as conexões ficam paradas.
import { DurableObject } from 'cloudflare:workers';

export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/connect') {
      const tags = JSON.parse(request.headers.get('x-tags') || '[]');
      const pair = new WebSocketPair();
      this.ctx.acceptWebSocket(pair[1], tags);
      return new Response(null, { status: 101, webSocket: pair[0] });
    }
    if (url.pathname === '/broadcast') {
      const { tags, message } = await request.json();
      const data = JSON.stringify(message);
      const sent = new Set();
      for (const tag of tags) {
        for (const ws of this.ctx.getWebSockets(tag)) {
          if (sent.has(ws)) continue;
          sent.add(ws);
          try {
            ws.send(data);
          } catch {}
        }
      }
      return new Response(String(sent.size));
    }
    return new Response('not found', { status: 404 });
  }

  webSocketMessage() {}
  webSocketClose(ws, code) {
    try {
      ws.close(code, 'bye');
    } catch {}
  }
  webSocketError() {}
}

export function hub(env) {
  return env.HUB.get(env.HUB.idFromName('principal'));
}

export async function broadcast(env, tags, message) {
  await hub(env).fetch('https://hub/broadcast', {
    method: 'POST',
    body: JSON.stringify({ tags, message }),
  });
}

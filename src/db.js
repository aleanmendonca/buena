// Conexão com o Postgres do Supabase através do Hyperdrive da Cloudflare.
// O Hyperdrive mantém o pool de conexões aberto perto do banco, então abrir
// uma conexão por requisição aqui é barato. Ela é fechada no fim da requisição.
import postgres from 'postgres';

const int8 = { to: 20, from: [20], serialize: (x) => String(x), parse: (x) => Number(x) };

export function lazyDb(env, ctx) {
  let sql = null;
  const get = () => {
    if (!sql) {
      if (!env.HYPERDRIVE) throw new Error('Configure o binding HYPERDRIVE (conexão com o Supabase)');
      sql = postgres(env.HYPERDRIVE.connectionString, {
        max: 1, // consultas da mesma requisição usam a mesma conexão
        fetch_types: false,
        connect_timeout: 5,
        idle_timeout: 2,
        types: { int8 },
      });
    }
    return sql;
  };
  return {
    get sql() {
      return get();
    },
    close() {
      if (sql) ctx.waitUntil(sql.end({ timeout: 3 }).catch(() => {}));
    },
  };
}

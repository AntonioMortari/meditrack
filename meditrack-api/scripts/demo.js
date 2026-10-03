// Roteiro de demonstração PostgreSQL + Redis: docker compose exec api node scripts/demo.js [--all]
const Redis = require('ioredis');
const { Client } = require('pg');

const API = process.env.DEMO_API_URL || 'http://localhost:3000';
const PREFIX = 'meditrack:v1:';
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
const pg = new Client({ connectionString: process.env.DATABASE_URL });
const SHOW_ALL = process.argv.includes('--all');

let failures = 0;
let monitor = null;
let sqlTrace = false;
let redisLog = [];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const info = (msg) => console.log(`   ${msg}`);
function check(ok, msg) {
  console.log(`   ${ok ? '\x1b[32m✔\x1b[0m' : '\x1b[31m✘\x1b[0m'} ${msg}`);
  if (!ok) failures++;
}

// Redis: MONITOR mostra todos os comandos que o servidor recebe; ficam só os da API.
async function startTrace() {
  await redis.ping();
  const ownPort = String(redis.stream.localPort);
  monitor = await redis.monitor();
  monitor.on('monitor', (_time, args, source) => {
    if (source.endsWith(`:${ownPort}`)) return;
    if (!args.some((a) => String(a).includes(PREFIX))) return;
    if (!SHOW_ALL && args.some((a) => String(a).includes(`${PREFIX}throttle:`))) return;
    redisLog.push(formatRedis(args));
  });

  // PostgreSQL: pg_stat_statements registra o SQL que o banco recebeu.
  try {
    await pg.connect();
    await pg.query('CREATE EXTENSION IF NOT EXISTS pg_stat_statements');
    await pg.query('SELECT pg_stat_statements_reset()');
    sqlTrace = true;
  } catch (err) {
    info(`(SQL não disponível: ${err.message})`);
  }
}

function formatRedis(args) {
  const parts = args.map((a, i) => {
    a = String(a);
    if (args[0].toLowerCase() === 'eval' && i === 1) return '<script Lua>';
    if (a.length > 100 || /^[\[{]/.test(a)) return /^[\[{]/.test(a) ? `<JSON, ${a.length} bytes>` : `<${a.length} caracteres>`;
    return a;
  });
  parts[0] = parts[0].toUpperCase();
  return parts.join(' ');
}

function formatSql(query) {
  const q = query.replace(/\s+/g, ' ').trim().replace(/^SELECT (.{80,}?) FROM /i, 'SELECT … FROM ');
  return q.length > 230 ? `${q.slice(0, 227)}…` : q;
}

const SQL_EXECUTED = String.raw`
  SELECT calls, query FROM pg_stat_statements
  WHERE dbid = (SELECT oid FROM pg_database WHERE datname = current_database())
    AND query !~* 'pg_stat_statements'
    AND query !~* '^\s*(BEGIN|COMMIT|ROLLBACK|SET|SHOW|DEALLOCATE|CREATE EXTENSION)'
  ORDER BY calls DESC, query`;

async function resetTrace() {
  redisLog = [];
  if (sqlTrace) await pg.query('SELECT pg_stat_statements_reset()');
}

async function showTrace() {
  await sleep(250);
  if (sqlTrace) {
    const { rows } = await pg.query(SQL_EXECUTED);
    if (rows.length) {
      info('\x1b[36mSQL executado no PostgreSQL:\x1b[0m');
      for (const r of rows) info(`  ${r.calls}x  ${formatSql(r.query)}`);
    } else {
      info('\x1b[36mSQL executado no PostgreSQL:\x1b[0m nenhum');
    }
  }
  const counts = new Map();
  for (const cmd of redisLog) counts.set(cmd, (counts.get(cmd) || 0) + 1);
  if (counts.size) {
    info('\x1b[35mComandos Redis enviados pela API:\x1b[0m');
    for (const [cmd, n] of counts) info(`  ${n > 1 ? `${n}x ` : '   '}${cmd}`);
  } else {
    info('\x1b[35mComandos Redis enviados pela API:\x1b[0m nenhum');
  }
}

async function step(n, title) {
  await resetTrace();
  console.log(`\n\x1b[1m=== ${n}. ${title}\x1b[0m`);
}

async function http(method, path, { token, body } = {}) {
  const t0 = Date.now();
  const res = await fetch(API + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try {
    json = await res.json();
  } catch {}
  return { status: res.status, json, ms: Date.now() - t0 };
}

const keys = (pattern) => redis.keys(`${PREFIX}${pattern}`);
const show = async (pattern) => {
  const found = await keys(pattern);
  if (!found.length) return info('(nenhuma chave no Redis)');
  for (const k of found) info(`Redis: ${k}  TTL=${await redis.ttl(k)}s`);
};

async function main() {
  await startTrace();
  info('SQL: lido do pg_stat_statements (listas de colunas do SELECT abreviadas com "…").');
  info(`Redis: comandos da API vistos pelo MONITOR${SHOW_ALL ? '' : ' (rate limit global omitido; use --all para incluir)'}.`);

  await step(1, 'Login (PostgreSQL valida o usuário; o JWT recebe um jti único)');
  const login = await http('POST', '/auth/login', {
    body: { email: 'superadmin@meditrack.com', password: 'admin123' },
  });
  check(login.status === 201, `POST /auth/login -> ${login.status}`);
  const token = login.json.access_token;
  const jti = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).jti;
  info(`jti do token: ${jti}`);
  await showTrace();

  await step(2, 'Cache-aside: 1ª leitura vai ao PostgreSQL, 2ª vem do Redis');
  await redis.del(PREFIX + 'residents:stats');
  await resetTrace();
  const r1 = await http('GET', '/residents', { token });
  info(`1ª leitura: GET /residents -> ${r1.status}, ${r1.json.length} residentes, ${r1.ms} ms (miss -> PostgreSQL)`);
  await showTrace();
  await show('residents:stats');
  await resetTrace();
  const r2 = await http('GET', '/residents', { token });
  info(`2ª leitura: GET /residents -> ${r2.status}, ${r2.ms} ms (hit -> Redis)`);
  await showTrace();
  check(r1.status === 200 && r2.status === 200, 'as duas leituras retornaram 200');
  check((await keys('residents:stats')).length === 1, 'chave residents:stats existe no Redis');

  await step(3, 'Invalidação: escrever no PostgreSQL apaga o cache');
  const created = await http('POST', '/residents', {
    token,
    body: { name: 'Residente Demo', initials: 'RD', room: '999', age: 80 },
  });
  check(created.status === 201, `POST /residents -> ${created.status}`);
  await showTrace();
  check((await keys('residents:stats')).length === 0, 'chave residents:stats foi apagada');
  const after = await http('GET', '/residents', { token });
  check(after.json.some((r) => r.name === 'Residente Demo'), 'nova leitura já mostra o residente criado');
  await http('DELETE', `/residents/${created.json.id}`, { token });
  info('(residente de demonstração removido)');

  await step(4, 'Relatórios também em cache (consulta pesada sobre DoseEvent)');
  await redis.del(PREFIX + 'reports:dashboard');
  await resetTrace();
  const d1 = await http('GET', '/reports/dashboard', { token });
  info(`1ª leitura: GET /reports/dashboard -> ${d1.status}, ${d1.ms} ms`);
  await showTrace();
  await resetTrace();
  const d2 = await http('GET', '/reports/dashboard', { token });
  info(`2ª leitura: GET /reports/dashboard -> ${d2.status}, ${d2.ms} ms`);
  await showTrace();
  await show('reports:*');
  check(d1.status === 200 && (await keys('reports:dashboard')).length === 1, 'reports:dashboard em cache');

  await step(5, 'Logout: o jti entra no Redis com TTL = tempo restante do token');
  const before = await http('GET', '/users/me', { token });
  check(before.status === 200, `GET /users/me antes do logout -> ${before.status}`);
  await resetTrace();
  const out = await http('POST', '/auth/logout', { token });
  check(out.status === 201, `POST /auth/logout -> ${out.status}`);
  await showTrace();
  await show(`revoked:${jti}`);
  await resetTrace();
  const reuse = await http('GET', '/users/me', { token });
  check(reuse.status === 401, `mesmo token depois do logout -> ${reuse.status} (esperado 401)`);
  await showTrace();
  info('A chave revoked:<jti> some sozinha quando o token expiraria (expiração automática).');

  await step(6, 'Rate limit de login: 5 falhas e a tentativa seguinte recebe 429');
  const email = 'demo-bloqueio@meditrack.com';
  const statuses = [];
  for (let i = 0; i < 6; i++) {
    statuses.push((await http('POST', '/auth/login', { body: { email, password: 'senha-errada' } })).status);
  }
  info(`status das 6 tentativas: ${statuses.join(', ')}`);
  await showTrace();
  await show('login:fail:*');
  check(statuses.slice(0, 5).every((s) => s === 401) && statuses[5] === 429, '5x 401 e depois 429');
  for (const k of await keys('login:fail:*')) await redis.del(k);
  info('(contador de demonstração removido)');

  console.log(
    failures
      ? `\n\x1b[31m${failures} verificação(ões) falharam.\x1b[0m`
      : '\n\x1b[32mTodos os passos se comportaram como esperado.\x1b[0m',
  );
  console.log(
    'Passo manual: `docker compose stop redis` e repita um GET /residents -> a API continua respondendo (fail-open).',
  );
}

main()
  .catch((err) => {
    console.error(err);
    failures++;
  })
  .finally(async () => {
    if (monitor) monitor.disconnect();
    await pg.end().catch(() => {});
    await redis.quit().catch(() => {});
    process.exit(failures ? 1 : 0);
  });

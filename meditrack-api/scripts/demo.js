/**
 * Roteiro de demonstração PostgreSQL + Redis, executado dentro do contêiner da API:
 *
 *   docker compose exec api node scripts/demo.js
 *
 * Cada passo mostra o que a API fez e o que apareceu no Redis (chaves e TTL).
 * Sai com código != 0 se algum passo não se comportar como esperado.
 */
const Redis = require('ioredis');

const API = process.env.DEMO_API_URL || 'http://localhost:3000';
const PREFIX = 'meditrack:v1:';
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

let failures = 0;
const step = (n, title) => console.log(`\n\x1b[1m=== ${n}. ${title}\x1b[0m`);
const info = (msg) => console.log(`   ${msg}`);
function check(ok, msg) {
  console.log(`   ${ok ? '\x1b[32m✔\x1b[0m' : '\x1b[31m✘\x1b[0m'} ${msg}`);
  if (!ok) failures++;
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
  step(1, 'Login (PostgreSQL valida o usuário; o JWT recebe um jti único)');
  const login = await http('POST', '/auth/login', {
    body: { email: 'superadmin@meditrack.com', password: 'admin123' },
  });
  check(login.status === 201, `POST /auth/login -> ${login.status}`);
  const token = login.json.access_token;
  const jti = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).jti;
  info(`jti do token: ${jti}`);

  step(2, 'Cache-aside: 1ª leitura vai ao PostgreSQL, 2ª vem do Redis');
  await redis.del(PREFIX + 'residents:stats');
  const r1 = await http('GET', '/residents', { token });
  info(`1ª leitura: ${r1.status}, ${r1.json.length} residentes, ${r1.ms} ms (miss -> PostgreSQL)`);
  await show('residents:stats');
  const r2 = await http('GET', '/residents', { token });
  info(`2ª leitura: ${r2.status}, ${r2.ms} ms (hit -> Redis)`);
  check(r1.status === 200 && r2.status === 200, 'as duas leituras retornaram 200');
  check((await keys('residents:stats')).length === 1, 'chave residents:stats existe no Redis');

  step(3, 'Invalidação: escrever no PostgreSQL apaga o cache');
  const created = await http('POST', '/residents', {
    token,
    body: { name: 'Residente Demo', initials: 'RD', room: '999', age: 80 },
  });
  check(created.status === 201, `POST /residents -> ${created.status}`);
  check((await keys('residents:stats')).length === 0, 'chave residents:stats foi apagada');
  const after = await http('GET', '/residents', { token });
  check(after.json.some((r) => r.name === 'Residente Demo'), 'nova leitura já mostra o residente criado');
  await http('DELETE', `/residents/${created.json.id}`, { token });
  info('(residente de demonstração removido)');

  step(4, 'Relatórios também em cache (consulta pesada sobre DoseEvent)');
  await redis.del(PREFIX + 'reports:dashboard');
  const d1 = await http('GET', '/reports/dashboard', { token });
  const d2 = await http('GET', '/reports/dashboard', { token });
  info(`dashboard: 1ª ${d1.ms} ms, 2ª ${d2.ms} ms`);
  await show('reports:*');
  check(d1.status === 200 && (await keys('reports:dashboard')).length === 1, 'reports:dashboard em cache');

  step(5, 'Logout: o jti entra no Redis com TTL = tempo restante do token');
  const before = await http('GET', '/users/me', { token });
  check(before.status === 200, `GET /users/me antes do logout -> ${before.status}`);
  const out = await http('POST', '/auth/logout', { token });
  check(out.status === 201, `POST /auth/logout -> ${out.status}`);
  await show(`revoked:${jti}`);
  const reuse = await http('GET', '/users/me', { token });
  check(reuse.status === 401, `mesmo token depois do logout -> ${reuse.status} (esperado 401)`);
  info('A chave revoked:<jti> some sozinha quando o token expiraria (expiração automática).');

  step(6, 'Rate limit de login: 5 falhas e a tentativa seguinte recebe 429');
  const email = 'demo-bloqueio@meditrack.com';
  const statuses = [];
  for (let i = 0; i < 6; i++) {
    statuses.push((await http('POST', '/auth/login', { body: { email, password: 'senha-errada' } })).status);
  }
  info(`status das 6 tentativas: ${statuses.join(', ')}`);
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
    await redis.quit().catch(() => {});
    process.exit(failures ? 1 : 0);
  });

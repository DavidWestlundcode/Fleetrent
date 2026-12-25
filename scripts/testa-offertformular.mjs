/*
 * Try the public lead forms (/truckutbildning and /kom-igang) on this computer, without real
 * emails and without the real database.
 *
 *   node scripts/testa-offertformular.mjs                  the site on :3060, received leads on :3061
 *   node scripts/testa-offertformular.mjs --bara-mottagare only the receiver on :3061
 *
 * The receiver answers in place of Supabase (POST /rest/v1/leads) and Resend (POST /emails). The
 * values in ENV are set on the process, which goes before .env.local, so nothing that is sent from
 * the forms leaves the computer. http://localhost:3061 shows every lead and email, and can simulate
 * failures. The forms accept 5 requests per 10 minutes: restart the script to start over.
 */
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

const SITE_PORT = 3060;
const RECEIVER_PORT = 3061;
const RECEIVER = `http://127.0.0.1:${RECEIVER_PORT}`;

const ENV = {
  NEXT_PUBLIC_SUPABASE_URL: RECEIVER,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'test',
  SUPABASE_SERVICE_ROLE_KEY: 'test',
  RESEND_API_KEY: 're_test',
  RESEND_BASE_URL: RECEIVER,
  UPSTASH_REDIS_REST_URL: '',
  UPSTASH_REDIS_REST_TOKEN: '',
};

const FAILURES = {
  '': 'Allt fungerar',
  mejl: 'Mejltjänsten svarar med fel',
  'mejl-tyst': 'Mejltjänsten svarar inte alls',
  databas: 'Databasen svarar med fel',
  'databas-tyst': 'Databasen svarar inte alls',
};

let failure = '';
let leads = [];
let emails = [];
/** Resend's idempotency: a key that has been used gives the first answer again, never a second email. */
const keys = new Map();

const json = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(body === undefined ? '' : JSON.stringify(body));
};
const read = async (req) => {
  let raw = '';
  for await (const chunk of req.setEncoding('utf8')) raw += chunk;
  return raw;
};
const now = () => new Date().toLocaleTimeString('sv-SE');

async function saveLead(req, res) {
  const row = JSON.parse(await read(req));
  if (failure === 'databas-tyst') return;
  if (failure === 'databas') return json(res, 500, { code: 'XX000', message: 'Simulerat fel i databasen' });
  if (row.id && leads.some((l) => l.id === row.id)) {
    return json(res, 409, { code: '23505', message: 'duplicate key value violates unique constraint "leads_pkey"' });
  }
  leads.push({ time: now(), ...row });
  console.log(`[testmottagare] ${now()} sparat ärende: ${row.company}`);
  json(res, 201);
}

async function sendEmail(req, res) {
  const raw = await read(req);
  if (failure === 'mejl-tyst') return;
  if (failure === 'mejl') return json(res, 500, { statusCode: 500, name: 'application_error', message: 'Simulerat fel i mejltjänsten' });
  const key = req.headers['idempotency-key'];
  const used = key && keys.get(key);
  if (used) {
    if (used.raw === raw) return json(res, 200, { id: used.id });
    return json(res, 409, { statusCode: 409, name: 'invalid_idempotent_request', message: 'Same idempotency key, other content' });
  }
  const id = crypto.randomUUID();
  if (key) keys.set(key, { raw, id });
  const email = JSON.parse(raw);
  emails.push({ time: now(), ...email });
  console.log(`[testmottagare] ${now()} mejl till ${[email.to].flat().join(' och ')}: ${email.subject}`);
  json(res, 200, { id });
}

const escape = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function overview() {
  const mail = (m) => `<article><h2>${escape(m.subject)}</h2>
    <p>${m.time}. Till ${escape([m.to].flat().join(', '))}. Svar går till ${escape(m.reply_to || 'avsändaren')}.</p><pre>${escape(m.text)}</pre></article>`;
  const options = Object.entries(FAILURES).map(([id, label]) =>
    `<button name="fel" value="${id}"${id === failure ? ' aria-pressed="true"' : ''}>${label}</button>`).join('');
  return `<!doctype html><html lang="sv"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Testmottagare</title>
<style>body{font:16px/1.5 system-ui;max-width:760px;margin:40px auto;padding:0 16px;color:#0b1630}h1{font-size:26px}h2{font-size:18px;margin:0}
article{border:1px solid #cbd5e1;border-radius:14px;padding:18px;margin:16px 0}pre{white-space:pre-wrap;font:14px/1.55 ui-monospace,monospace;background:#f8fafc;padding:14px;border-radius:10px}
button{font:inherit;padding:8px 12px;margin:0 6px 6px 0;border:1px solid #94a3b8;border-radius:10px;background:#fff;cursor:pointer}[aria-pressed]{background:#0b1630;color:#fff}</style>
<h1>Testmottagare för FleetOS formulär</h1>
<p>Inget härifrån når riktiga inkorgar eller den riktiga databasen. Sparade ärenden: ${leads.length}. Mejl: ${emails.length}. <a href="/">Uppdatera</a></p>
<form method="post" action="/installning"><p>Så svarar mottagaren nu:</p>${options}<button name="rensa" value="1">Rensa listan</button></form>
${emails.length ? emails.map(mail).reverse().join('') : '<p>Inga mejl än. Skicka formuläret på <a href="http://localhost:' + SITE_PORT + '/truckutbildning#offert">truckutbildningssidan</a>.</p>'}`;
}

async function changeSetting(req, res) {
  const form = new URLSearchParams(await read(req));
  if (form.get('rensa')) {
    leads = [];
    emails = [];
    keys.clear();
  } else if (form.get('fel') in FAILURES) {
    failure = form.get('fel');
  }
  res.writeHead(303, { Location: '/' }).end();
}

const receiver = createServer(async (req, res) => {
  const { pathname } = new URL(req.url, RECEIVER);
  try {
    if (req.method === 'POST' && pathname === '/rest/v1/leads') return await saveLead(req, res);
    if (req.method === 'POST' && pathname === '/emails') return await sendEmail(req, res);
    if (req.method === 'POST' && pathname === '/installning') return await changeSetting(req, res);
    if (pathname === '/data') return json(res, 200, { failure, leads, emails });
    if (pathname === '/') return res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(overview());
    // Everything else the public pages ask Supabase for (e.g. news on the home page): nothing there.
    if (req.method === 'GET' && pathname.startsWith('/rest/v1/')) return json(res, 200, []);
    json(res, 404, { message: 'Finns inte i testmottagaren' });
  } catch (e) {
    json(res, 500, { message: String(e) });
  }
});

receiver.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${RECEIVER_PORT} är upptagen. Körs testmottagaren redan?` : e);
  process.exit(1);
});

receiver.listen(RECEIVER_PORT, '127.0.0.1', () => {
  console.log(`Mottagna ärenden: http://localhost:${RECEIVER_PORT}`);
  if (process.argv.includes('--bara-mottagare')) return;
  console.log(`Sidan:            http://localhost:${SITE_PORT}/truckutbildning\n`);
  const next = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev', '-p', String(SITE_PORT)], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: { ...process.env, ...ENV },
    stdio: 'inherit',
  });
  next.on('exit', (code) => process.exit(code ?? 0));
});

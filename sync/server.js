'use strict';
const { Pool } = require('pg');
const { randomUUID } = require('node:crypto');
const { isIPv4 } = require('node:net');
const app = require('./package.json').name.split('-')[0];
const collection = { libra: 'books', muv: 'movies' }[app];

function valid(payload) {
  const list = payload?.[collection];
  return payload?.app === app && payload.format === 'acervo-pessoal' && payload.version === 2 &&
    Array.isArray(list) && list.length > 0 &&
    list.every(item => typeof item?.title === 'string' && item.title.trim().length > 0);
}

// Uma instalação sem revisão só pode inserir. Duas atualizações simultâneas
// com a mesma revisão nunca podem substituir uma à outra silenciosamente.
async function save(db, payload, expected) {
  if (!valid(payload)) return { status: 422 };
  const values = [randomUUID(), payload[collection].length, payload];
  const result = expected == null
    ? await db.query(`INSERT INTO acervo_snapshot(id,revision,total,payload)
        VALUES (1,$1,$2,$3) ON CONFLICT (id) DO NOTHING RETURNING revision`, values)
    : await db.query(`UPDATE acervo_snapshot SET revision=$1,total=$2,payload=$3,synced_at=now()
        WHERE id=1 AND revision=$4 RETURNING revision`, [...values, expected]);
  if (result.rowCount) return { status: 200, revision: result.rows[0].revision };
  const current = await db.query('SELECT revision,total FROM acervo_snapshot WHERE id=1');
  return { status: 409, ...current.rows[0] };
}

function createServer(db, phone, origin) {
  const origins = new Set(['https://appassets.androidplatform.net', origin].filter(Boolean));
  return require('node:http').createServer(async (req, res) => {
    const end = (status, data = {}) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(data));
    };
    res.on('finish', () => console.info(req.method, res.statusCode));
    if (req.socket.remoteAddress !== phone) return end(403);
    if (req.method === 'GET' && req.url === '/' + app + '/status') return end(200, { app, online: true });
    if (!origins.has(req.headers.origin)) return end(403);
    if (req.url !== '/' + app + '/sync') return end(404);
    res.setHeader('Access-Control-Allow-Origin', req.headers.origin);
    res.setHeader('Access-Control-Allow-Methods', 'POST');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Private-Network', 'true');
      return end(204);
    }
    if (req.method !== 'POST') return end(405);
    if (req.headers['content-type'] !== 'application/json') return end(415);
    let size = 0, input;
    const chunks = [];
    try {
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 16 * 1024 * 1024) return end(413);
        chunks.push(chunk);
      }
      input = JSON.parse(Buffer.concat(chunks).toString());
    } catch { return end(400); }
    const revision = input?.revision;
    if (revision != null && (typeof revision !== 'string' ||
        !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(revision))) return end(400);
    try {
      const { status, ...meta } = await save(db, input?.payload, revision);
      end(status, meta);
    } catch (err) {
      console.error('Falha ao gravar', err.code);
      end(503);
    }
  });
}

if (require.main === module) {
  const { VPN_IP, PHONE_IP, SYNC_PORT, APP_ORIGIN } = process.env;
  if (![VPN_IP, PHONE_IP].every(ip => isIPv4(ip) && ip !== '0.0.0.0')) throw Error('Confira VPN_IP e PHONE_IP');
  if (process.env.PGDATABASE !== app) throw Error('Use o banco ' + app);
  const pool = new Pool({ host: '127.0.0.1', max: 2, connectionTimeoutMillis: 4000, statement_timeout: 8000 });
  pool.on('error', err => console.error('Banco indisponível', err.code));
  const server = createServer(pool, PHONE_IP, APP_ORIGIN);
  server.requestTimeout = 20000;
  server.listen(Number(SYNC_PORT || (app === 'libra' ? 8788 : 8789)), VPN_IP);
}
module.exports = { createServer, save, app, collection };

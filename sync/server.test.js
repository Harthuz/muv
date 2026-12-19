const test = require('node:test');
const assert = require('node:assert/strict');
const { Client } = require('pg');
const { app, collection, createServer, save } = require('./server');

const sample = { app, format: 'acervo-pessoal', version: 2, [collection]: [{title: 'Teste'}] };

test('rejeita acervo vazio ou inválido antes de acessar o banco', async () => {
  for (const list of [undefined, null, [], [{}], [{title: ' '}]]) {
    for (const revision of [null, 'rev']) {
      const result = await save(null, { ...sample, [collection]: list }, revision);
      assert.equal(result.status, 422);
    }
  }
  assert.equal((await save(null, { ...sample, app: 'outro' })).status, 422);
});

// O teste usa uma transação revertida em um banco recém-criado.
test('primeiro envio, conflito, revisão antiga e acervo vazio', { skip: !process.env.TEST_PG }, async t => {
  const db = new Client({host: '127.0.0.1'});
  await db.connect();
  t.after(async () => { await db.query('ROLLBACK'); await db.end(); });
  await db.query('BEGIN');
  assert.equal((await db.query('SELECT id FROM acervo_snapshot')).rowCount, 0);
  const server = createServer(db, '127.0.0.1');
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  async function send(payload, revision, origin = 'https://appassets.androidplatform.net') {
    const r = await fetch('http://127.0.0.1:' + server.address().port + '/' + app + '/sync', {
      method:'POST', headers: {origin, 'Content-Type':'application/json'}, body:JSON.stringify({payload,revision})
    });
    const meta = await r.json();
    assert.equal(meta.payload, undefined);
    return { ...meta, status: r.status };
  }
  assert.equal((await send(sample, null, 'https://invalid.example')).status, 403);
  const empty = {...sample, [collection]: []};
  assert.equal((await send(empty)).status, 422);
  const initial = await send(sample);
  assert.equal(initial.status, 200);
  const conflict = await send(sample);
  assert.equal(conflict.status, 409);
  assert.equal(conflict.total, 1);
  assert.equal(conflict.revision, initial.revision);
  assert.equal((await send(empty, initial.revision)).status, 422);
  const update = await send(sample, initial.revision);
  assert.equal(update.status, 200);
  assert.notEqual(update.revision, initial.revision);
  assert.equal((await send(sample, initial.revision)).status, 409);
});

/* Cópia manual do acervo. A resposta contém apenas o estado da gravação. */
function collectionSync(cfg, getItems) {
  const C = Core, key = cfg.id + '_sync_v1';
  const defaultPort = cfg.id === 'libra' ? 8788 : 8789;
  let state = {}, busy = false, changedDuringSend = false;
  try { state = JSON.parse(C.ls.get(key, '{}')) || {}; } catch {}
  const quantity = n => n === 1 ? '1 item' : n + ' itens';
  function status() {
    if (busy) return 'Enviando…';
    if (!getItems().length) return 'Acervo vazio · envio bloqueado';
    if (!state.ip) return 'Configurar IP e porta da VPN';
    if (state.error) return state.error;
    if (!state.revision) return 'Primeiro envio pendente';
    return state.pending ? 'Alterações pendentes' : 'Sincronizado';
  }
  function refresh() {
    for (const el of document.querySelectorAll('[data-sync-status]')) el.textContent = status();
    const date = C.$('lastSync');
    if (date) date.textContent = state.at ? 'Último envio em ' + new Date(state.at).toLocaleString('pt-BR') : '';
    for (const el of document.querySelectorAll('#syncForm input, #syncForm button')) el.disabled = busy;
    if (C.$('syncSend')) C.$('syncSend').disabled = busy || !getItems().length;
  }
  function persist() {
    if (!C.ls.set(key, JSON.stringify(state))) C.toast('Não foi possível guardar o status neste aparelho.');
    refresh();
  }
  function changed() {
    changedDuringSend = true;
    if (state.ip) { state.pending = true; delete state.error; persist(); }
  }
  function open() {
    const sh = C.sheet(`<h3>Sincronizar com PostgreSQL</h3>
      <p role="status" data-sync-status></p><p id="lastSync"></p>
      <p>${quantity(getItems().length)} neste aparelho. Cada envio substitui a cópia remota pelo acervo local. Arquivos de mídia ficam no aparelho. Use o backup ZIP para guardá-los.</p>
      <form id="syncForm">
        <div class="field"><label for="syncIp">IPv4 do computador na VPN</label>
          <input id="syncIp" required placeholder="10.8.0.1" value="${C.esc(state.ip)}"></div>
        <div class="field" style="margin-top:12px"><label for="syncPort">Porta de sincronização</label>
          <input type="number" required min="1" max="65535" id="syncPort" value="${C.esc(state.port || defaultPort)}"></div>
        <div class="sheet-actions"><button class="btn ghost" type="button" id="syncForget">Desconectar</button>
        <button class="btn primary" id="syncSend">Sincronizar agora</button></div>
      </form><div class="sheet-actions"><button class="btn" id="syncClose">Fechar</button></div>`);
    C.$('syncClose').onclick = sh.close;
    C.$('syncForget').onclick = () => { state = {}; C.ls.del(key); refresh(); sh.close(); };
    C.$('syncForm').onsubmit = e => {
      e.preventDefault();
      const ip = C.$('syncIp').value.trim(), port = +C.$('syncPort').value;
      const parts = ip.split('.');
      if (parts.length !== 4 || parts.some(n => !/^(0|[1-9]\d{0,2})$/.test(n) || +n > 255))
        return C.toast('Confira o IPv4 da VPN.');
      send(ip, port);
    };
    refresh();
  }
  async function send(ip, port) {
    const items = getItems();
    if (busy || !items.length) return refresh();
    if (items.some(item => !item.title?.trim())) return C.toast('Confira os itens sem título antes de enviar.');
    const payload = C.packBackup(cfg.id, cfg.collection, items);
    const count = items.length;
    if (state.ip !== ip || state.port !== port) state = { ip, port };
    busy = true;
    changedDuringSend = false;
    state.pending = true;
    delete state.error;
    persist();
    try {
      const post = revision => C.postSnapshot(cfg.id, ip, port, JSON.stringify({ revision, payload }));
      if (count < state.count && !await C.ask('Acervo menor', `O último envio tinha ${quantity(state.count)}. Substituir por ${quantity(count)}?`, 'Substituir', true)) return;
      if (changedDuringSend) return;
      let result = await post(state.revision);
      if (result.status === 409) {
        const text = result.revision
          ? `Já existe uma cópia com ${quantity(result.total)} no servidor. Substituir pelo acervo deste aparelho (${quantity(count)})? Não haverá mesclagem.`
          : 'O servidor está sem cópia. Criar uma nova com os dados deste aparelho?';
        if (!await C.ask('Conferir destino', text, 'Confirmar envio', true) || changedDuringSend) return;
        result = await post(result.revision);
      }
      if (result.status !== 200 || !result.revision) throw Error('HTTP ' + result.status);
      Object.assign(state, { revision: result.revision, at: Date.now(), count, pending: changedDuringSend });
      C.toast('Cópia gravada no PostgreSQL.');
    } catch (err) {
      state.error = 'Falha no envio · ' + (/^HTTP \d+$/.test(err.message) ? err.message : 'confira a VPN, o IP e a porta');
    } finally { busy = false; persist(); }
  }
  return { open, changed, status };
}

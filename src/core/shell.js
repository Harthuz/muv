/* ===== Estrutura de app compartilhada ===== */
const App=(()=>{'use strict';const C=Core,{esc,I}=C;
let cfg,sync,items=[],viewMode='grid',sortBy,current=null,detailTab=null,editing=null;
const filters={};
const save=()=>{if(!C.ls.set(cfg.storageKey,JSON.stringify(items)))C.toast('Não foi possível salvar. Exporte um backup.');else sync?.changed()};
const byId=id=>items.find(x=>x.id===id);

function shell(){document.body.insertAdjacentHTML('afterbegin',`
<svg width="0" height="0" style="position:absolute"><defs><linearGradient id="halfgrad"><stop offset="50%" style="stop-color:var(--star)"/><stop offset="50%" style="stop-color:transparent"/></linearGradient></defs></svg>
<main class="view" id="view-home"><div class="col"><div class="bigbar"><div><div class="eyebrow" id="hello"></div><h1>${esc(cfg.title)}</h1></div></div><div id="home"></div></div></main>
<main class="view hidden" id="view-lib"><div class="col">
  <div class="bigbar"><div><div class="eyebrow">Acervo</div><h1>${esc(cfg.libLabel)}</h1></div><div class="seg"><button id="gridBtn" aria-label="Galeria">${I.grid}</button><button id="listBtn" aria-label="Lista">${I.list}</button></div></div>
  <label class="searchwrap">${I.search}<input id="q" type="search" placeholder="${esc(cfg.searchPlaceholder)}" autocomplete="off"></label>
  <div class="chips" id="chips"></div>
  <div class="libmeta"><span id="count"></span><button class="linkbtn hidden" id="clearAll">Limpar filtros</button></div>
  <div id="grid" class="grid"></div><div id="list" class="list hidden"></div></div></main>
${(cfg.tabs||[]).map(t=>`<main class="view hidden" id="view-${t.id}"><div class="col"><div class="bigbar"><div><div class="eyebrow">${esc(t.eyebrow||cfg.title)}</div><h1>${esc(t.title||t.label)}</h1></div></div><div id="tab-${t.id}"></div></div></main>`).join('')}
<main class="view hidden" id="view-settings"><div class="col"><div class="bigbar"><div><div class="eyebrow">${esc(cfg.title)}</div><h1>Ajustes</h1></div></div><div id="settings"></div></div></main>
<nav class="tabbar"><button data-tab="home" class="on">${I.home}<span>Início</span></button><button data-tab="lib">${cfg.libIcon}<span>${esc(cfg.libLabel)}</span></button>${(cfg.tabs||[]).map(t=>`<button data-tab="${t.id}">${t.icon}<span>${esc(t.label)}</span></button>`).join('')}<button data-tab="settings">${I.gear}<span>Ajustes</span></button></nav>
<button class="fab" id="fab" aria-label="Novo ${esc(cfg.noun)}">${I.plus}</button>
<section class="page" id="page-detail"><div class="pagebar"><button class="iconbtn" data-back aria-label="Voltar">${I.back}</button><h2 id="dTitle"></h2><button class="iconbtn" id="dMore" aria-label="Opções">${I.more}</button></div><div class="pagebody col" id="detail"></div></section>
<section class="page" id="page-edit"><div class="pagebar"><button class="iconbtn" data-back aria-label="Fechar">${I.x}</button><h2 id="eTitle"></h2><button class="save" id="eSave">Salvar</button></div><div class="pagebody col"><form id="editForm" novalidate>${cfg.formHTML}</form></div></section>
<input id="importInput" type="file" accept=".json,.csv,.zip,application/json,text/csv,application/zip" hidden>`)}

/* ---------- biblioteca ---------- */
function matches(m,skip){const q=C.$('q').value.trim().toLocaleLowerCase('pt-BR');if(q&&!cfg.searchText(m).toLocaleLowerCase('pt-BR').includes(q))return false;
  for(const f of cfg.filters)if(f.k!==skip&&filters[f.k].size&&!f.keyOf(m).some(v=>filters[f.k].has(v)))return false;return true}
function filtered(){const s=cfg.sorts.find(x=>x[0]===sortBy)||cfg.sorts[0];return items.filter(m=>matches(m)).sort(s[2])}
function options(f){const cnt=new Map();for(const m of items)if(matches(m,f.k))for(const v of f.keyOf(m))cnt.set(v,(cnt.get(v)||0)+1);
  const base=[...new Set([...items.flatMap(f.keyOf),...filters[f.k]])];const last=v=>/^(Sem |Não )/.test(v);
  base.sort(f.order||((a,b)=>last(a)-last(b)||(cnt.get(b)||0)-(cnt.get(a)||0)||a.localeCompare(b,'pt-BR')));return base.map(v=>[v,cnt.get(v)||0])}
function renderLib(){const sl=cfg.sorts.find(x=>x[0]===sortBy)||cfg.sorts[0];
  C.$('chips').innerHTML=`<button class="chip" data-sort>${I.sort}${esc(sl[1])}</button>`+cfg.filters.map(f=>{const n=filters[f.k].size;return`<button class="chip ${n?'on':''}" data-f="${f.k}">${esc(f.label)}${n?` <span class="n">${n}</span>`:''}${I.down}</button>`}).join('');
  const a=filtered(),active=cfg.filters.some(f=>filters[f.k].size)||C.$('q').value.trim();
  C.$('count').textContent=a.length===items.length?`${items.length} ${items.length===1?cfg.noun:cfg.nounPl}`:`${a.length} de ${items.length}`;C.$('clearAll').classList.toggle('hidden',!active);
  const empty=`<div class="empty"><p>${active?'Nada encontrado':'Nenhum '+cfg.noun+' ainda'}</p>${active?'Ajuste a busca ou os filtros.':'Toque em + para adicionar.'}</div>`;
  C.$('grid').innerHTML=a.length?a.map(cfg.card).join(''):empty;C.$('list').innerHTML=a.length?a.map(cfg.row).join(''):empty;
  C.$('grid').classList.toggle('hidden',viewMode!=='grid');C.$('list').classList.toggle('hidden',viewMode!=='list');C.$('gridBtn').classList.toggle('on',viewMode==='grid');C.$('listBtn').classList.toggle('on',viewMode==='list')}
function renderHome(){const h=new Date().getHours();C.$('hello').textContent=h<5?'Boa noite':h<12?'Bom dia':h<18?'Boa tarde':'Boa noite';C.$('home').innerHTML=cfg.homeHTML(items,api);C.hydrate(C.$('home'))}
const extraTab=id=>(cfg.tabs||[]).find(t=>t.id===id);
function renderTab(t){const el=C.$('tab-'+t.id);el.innerHTML=t.render(api);C.hydrate(el)}
function render(){renderHome();renderLib();if(C.tab==='settings')renderSettings();const t=extraTab(C.tab);if(t)renderTab(t)}

/* ---------- detalhe ---------- */
function openDetail(id,tab){const m=byId(id);if(!m)return;current=id;detailTab=tab||((m.posts||[]).length?'posts':'ficha');drawDetail();const pg=C.$('page-detail');if(!pg.classList.contains('open'))C.openPage(pg)}
function drawDetail(){const m=byId(current);if(!m)return;C.$('dTitle').textContent=m.title;const n=(m.posts||[]).length;
  const acts=cfg.actions(m);
  C.$('detail').innerHTML=cfg.heroHTML(m)+`<div class="actions">${acts.map((a,i)=>`<button class="btn sm ${a.primary?'primary':''}" data-a="${i}">${a.icon||''}${esc(a.label)}</button>`).join('')}</div>
    <div class="tabs2"><button data-t="posts" class="${detailTab==='posts'?'on':''}">Postagens${n?' ('+n+')':''}</button><button data-t="ficha" class="${detailTab==='ficha'?'on':''}">Ficha</button></div>
    <div id="dPanel">${detailTab==='posts'?C.postsHTML(m):cfg.fichaHTML(m)}</div>`;
  C.hydrate(C.$('detail'));C.$('detail')._acts=acts}
function bindDetail(){const d=C.$('detail');
  d.addEventListener('click',e=>{const t=e.target.closest('[data-t]');if(t){detailTab=t.dataset.t;drawDetail();return}const a=e.target.closest('[data-a]');if(a){d._acts[a.dataset.a].run();return}});
  const proxy={get posts(){return byId(current)?.posts},set posts(v){byId(current).posts=v},get title(){return byId(current)?.title},get id(){return current}};
  C.bindPosts(d,proxy,()=>{detailTab='posts';drawDetail();renderHome()});
  C.$('dMore').onclick=async()=>{const m=byId(current);const v=await C.menu([{label:'Editar '+cfg.noun,value:'edit',icon:I.edit},{label:'Excluir '+cfg.noun,value:'del',icon:I.trash,bad:true}]);
    if(v==='edit')openForm(m);if(v==='del')del(m)}}
async function del(m){if(!await C.ask('Excluir '+cfg.noun,`“${m.title}” e as postagens dele serão apagados.`,'Excluir',true))return;await C.deleteItemMedia(m);items=items.filter(x=>x.id!==m.id);save();C.closePage(C.$('page-detail'));render();C.toast(cfg.Noun+' excluído.')}

/* ---------- formulário ---------- */
function openForm(m,preset){editing=m?.id||null;C.$('eTitle').textContent=m?'Editar '+cfg.noun:'Novo '+cfg.noun;cfg.fill(m||preset||null,api);C.openPage(C.$('page-edit'))}
function submit(){const old=editing?byId(editing):null;const entry=cfg.read(old,api);if(!entry)return;
  entry.posts=old?.posts||entry.posts||[];entry.id=old?.id||entry.id||C.uid(cfg.id);entry.added=old?.added||new Date().toISOString();const n=cfg.normal(entry);
  if(old)items=items.map(x=>x.id===old.id?n:x);else items.push(n);save();C.closePage(C.$('page-edit'));render();
  if(C.$('page-detail').classList.contains('open')&&current===n.id)drawDetail();else if(!old)openDetail(n.id,'ficha');C.toast(old?'Alterações salvas.':cfg.Noun+' adicionado.')}

/* ---------- ajustes, backup ---------- */
function renderSettings(){const media=items.reduce((s,m)=>s+(m.posts||[]).reduce((t,p)=>t+(p.media||[]).length,0),0),posts=items.reduce((s,m)=>s+(m.posts||[]).length,0);
  C.$('settings').innerHTML=(cfg.settingsTop?cfg.settingsTop(api):'')+`
  <div class="sec"><div class="sec-h"><h3>Dados</h3></div><div class="group">
   <button class="gi" data-s="sync">${I.ul}<span>Sincronizar<small data-sync-status>${esc(sync.status())}</small></span><span class="chev">${I.chev}</span></button>
   ${cfg.fill_covers?`<button class="gi" data-s="covers">${I.img}<span>${esc(cfg.fill_covers.label)}<small>${esc(cfg.fill_covers.hint)}</small></span></button>`:''}
   <button class="gi" data-s="import">${I.ul}<span>Importar<small>Backup do app (.json ou .zip) ou CSV do Notion</small></span><span class="chev">${I.chev}</span></button>
   <button class="gi" data-s="json">${I.dl}<span>Exportar backup<small>Dados e postagens em texto (.json)</small></span></button>
   <button class="gi" data-s="zip">${I.dl}<span>Exportar backup completo<small>Inclui fotos, vídeos e áudios (.zip)</small></span></button>
   <button class="gi" data-s="csv">${I.sheet}<span>Exportar planilha<small>Colunas do Notion + postagens, para IA ou Notion (.csv)</small></span></button>
  </div></div>
  ${cfg.settingsExtra?cfg.settingsExtra(api):''}
  <div class="sec"><div class="sec-h"><h3>Zona de perigo</h3></div><div class="group"><button class="gi bad" data-s="reset">${I.trash}<span>Apagar tudo<small>Remove ${esc(cfg.nounPl)}, postagens e mídias deste aparelho</small></span></button></div></div>
  <div class="about">${esc(cfg.title)} · versão ${esc(cfg.version)}<br>${items.length} ${esc(items.length===1?cfg.noun:cfg.nounPl)} · ${posts} ${posts===1?'postagem':'postagens'} · ${media} ${media===1?'mídia':'mídias'}<br><span id="usage"></span><br>Backups do Libra e do Muv usam o mesmo formato.</div>`;
  if(navigator.storage?.estimate)navigator.storage.estimate().then(e=>{const u=C.$('usage');if(u&&e.usage)u.textContent='Espaço usado: '+C.fmtSize(e.usage)});cfg.bindSettings&&cfg.bindSettings(api)}
async function settingsAction(s){
  if(s==='sync')return sync.open();
  if(s==='import')C.$('importInput').click();
  if(s==='json')C.saveText(`backup-${cfg.id}-${C.todayISO()}.json`,JSON.stringify(C.packBackup(cfg.id,cfg.collection,items),null,2),'application/json');
  if(s==='csv')C.saveText(`${cfg.id}-planilha-${C.todayISO()}.csv`,C.toCSV(cfg.toCSV(items)),'text/csv');
  if(s==='zip')exportZip();
  if(s==='covers')fillCovers();
  if(s==='reset'){if(!items.length){C.toast('Não há nada para apagar.');return}
    if(!await C.ask('Apagar tudo',`${items.length} ${cfg.nounPl} e todas as postagens e mídias serão apagados deste aparelho. Exporte um backup antes se quiser guardar.`,'Continuar',true))return;
    if(!await C.ask('Tem certeza?','Última confirmação: o acervo ficará vazio.','Apagar tudo',true))return;
    items=[];for(const f of cfg.filters)filters[f.k].clear();C.$('q').value='';save();await C.idb.clear().catch(()=>{});render();C.toast('Tudo apagado.')}}
async function exportZip(){const ids=new Map();for(const m of items)for(const p of m.posts||[])for(const md of p.media||[])ids.set(md.id,md);
  const entries=[{name:'backup.json',blob:new Blob([JSON.stringify(C.packBackup(cfg.id,cfg.collection,items),null,2)],{type:'application/json'})}];let miss=0;
  for(const [id] of ids){const b=await C.idb.get(id);if(b)entries.push({name:'media/'+id,blob:b});else miss++}
  const total=entries.reduce((s,e)=>s+e.blob.size,0);C.toast(`Preparando backup (${C.fmtSize(total)})…`);
  try{await C.saveZip(`backup-${cfg.id}-${C.todayISO()}.zip`,entries,(k,n)=>{if(n>8&&k%5===0)C.toast(`Empacotando ${k}/${n}…`)});if(miss)setTimeout(()=>C.toast(miss+' mídias não estavam neste aparelho.'),3400)}
  catch(e){C.toast('Falha ao exportar: '+e.message)}}
function extract(obj){if(Array.isArray(obj))return obj;if(obj&&obj.format===C.FORMAT){if(Array.isArray(obj[cfg.collection]))return obj[cfg.collection];
    if(Array.isArray(obj[cfg.otherCollection]))throw Error(`este backup é do ${cfg.otherApp} (${obj[cfg.otherCollection].length} ${cfg.otherNounPl}). Importe-o no ${cfg.otherApp}`)}
  const l=cfg.legacy(obj);if(l)return l;throw Error('formato não reconhecido')}
async function importFile(f){const head=new Uint8Array(await f.slice(0,4).arrayBuffer());let inc,media=null,src;
  if(head[0]===0x50&&head[1]===0x4b){const z=await C.readZip(f);const j=await z.get('backup.json');if(!j)throw Error('backup.json não encontrado no ZIP');inc=extract(JSON.parse(await j.text()));media=z;src='backup completo'}
  else{const text=await f.text();if(/^\s*[\[{]/.test(text)){inc=extract(JSON.parse(text));src='backup'}else{inc=cfg.fromCSV(C.parseCSV(text));src='planilha CSV'}}
  inc=inc.map(cfg.normal);if(!inc.length)throw Error('nenhum '+cfg.noun+' no arquivo');
  let mode='alt';if(items.length){mode=await C.ask('Importar '+src,`${inc.length} ${cfg.nounPl} no arquivo. Juntar ao acervo atual (${items.length}) ou substituir tudo? Ao juntar, itens iguais são atualizados e as postagens somadas.`,'Juntar',false,'Substituir');if(!mode)return}
  if(media){let n=0;const want=new Set(inc.flatMap(m=>(m.posts||[]).flatMap(p=>(p.media||[]).map(x=>x.id))));
    for(const name of media.names){const id=name.replace(/^media\//,'');if(!name.startsWith('media/')||!want.has(id))continue;const b=await media.get(name);const meta=inc.flatMap(m=>(m.posts||[]).flatMap(p=>p.media||[])).find(x=>x.id===id);
      await C.idb.put(id,meta?.mime&&b.type!==meta.mime?new Blob([b],{type:meta.mime}):b);n++}C.toast(n+' mídias restauradas…')}
  let msg;if(mode==='alt'){items=inc;msg=`Importação concluída: ${items.length} ${cfg.nounPl}.`}
  else{let add=0,upd=0;for(const m of inc){const i=items.findIndex(x=>x.id===m.id||cfg.mkey(x)===cfg.mkey(m));if(i<0){items.push(m);add++;continue}
      const old=items[i],mg={...old};for(const[k,v]of Object.entries(m)){if(['id','added','posts','sessions'].includes(k))continue;if(Array.isArray(v)?v.length:(v!==''&&v!==0&&v!==false&&v!=null))mg[k]=v}
      if(m.status&&m.status!==old.status)mg.status=m.status;const ps=[...(old.posts||[])];for(const p of m.posts||[])if(!ps.some(x=>x.id===p.id))ps.push(p);mg.posts=ps;if(old.sessions||m.sessions){const ss=[...(old.sessions||[])];for(const x of m.sessions||[])if(!ss.some(y=>y.id===x.id))ss.push(x);mg.sessions=ss}items[i]=cfg.normal(mg);upd++}
    msg=`${add} adicionados, ${upd} atualizados.`}
  save();render();sweep();setTimeout(()=>C.toast(msg),media?1200:0)}
async function sweep(){try{const keep=new Set(items.flatMap(m=>(m.posts||[]).flatMap(p=>(p.media||[]).map(x=>x.id))));for(const k of await C.idb.keys())if(!keep.has(k))await C.idb.del(k)}catch{}}
let filling=false;
async function fillCovers(){if(filling)return;const fc=cfg.fill_covers,missing=items.filter(fc.need);if(!missing.length){C.toast(fc.none);return}
  if(!await C.ask(fc.label,fc.confirm(missing.length),'Buscar'))return;filling=true;let found=0;
  try{for(let i=0;i<missing.length;i++){if(i%3===0)C.toast(`Buscando ${i+1}/${missing.length}…`);const cur=byId(missing[i].id);if(cur&&await fc.run(cur)){found++;save()}if(i%5===4)render();await new Promise(r=>setTimeout(r,180))}}
  finally{filling=false;render()}C.toast(`${found} encontrados; ${missing.length-found} sem correspondência.`)}

const api={get items(){return items},save,render,openDetail,refreshDetail:()=>{if(C.$('page-detail').classList.contains('open'))drawDetail()},get currentId(){return current},openForm,byId,goLib:()=>C.showTab('lib'),
  setFilter(k,v){for(const f of cfg.filters)filters[f.k].clear();if(k)filters[k].add(v);C.showTab('lib')}};

function init(c){cfg=c;C.init(c);shell();for(const f of cfg.filters)filters[f.k]=new Set();sortBy=C.ls.get(cfg.id+'_sort',cfg.sorts[0][0]);viewMode=C.ls.get(cfg.id+'_view','grid');
  let raw=C.ls.get(cfg.storageKey,null);try{items=raw==null?cfg.seed():JSON.parse(raw).map(cfg.normal)}catch{items=cfg.seed()}if(raw==null){items=items.map(cfg.normal);save()}
  sync=collectionSync(cfg,()=>items);
  document.querySelector('.tabbar').onclick=e=>{const b=e.target.closest('[data-tab]');if(b)C.showTab(b.dataset.tab)};
  C.onTab(t=>{const x=extraTab(t);C.$('fab').classList.toggle('hidden',t==='settings'||!!x&&!x.fab);if(t==='settings')renderSettings();if(x)renderTab(x)});
  C.$('fab').onclick=()=>{const x=extraTab(C.tab);x&&x.fab?x.fab(api):openForm(null)};
  document.addEventListener('click',e=>{const b=e.target.closest('[data-back]');if(b){C.closePage(b.closest('.page'));return}
    const o=e.target.closest('[data-open]');if(o&&!e.target.closest('#detail')){openDetail(o.dataset.open,o.dataset.tab);return}
    if(o&&e.target.closest('#detail')&&o.dataset.open!==current){openDetail(o.dataset.open)}
    const g=e.target.closest('[data-go]');if(g){C.showTab(g.dataset.go);return}
    const s=e.target.closest('#settings [data-s]');if(s)settingsAction(s.dataset.s)});
  C.$('q').addEventListener('input',renderLib);
  C.$('chips').onclick=e=>{const c=e.target.closest('.chip');if(!c)return;if(c.hasAttribute('data-sort')){C.radioSheet('Ordenar por',cfg.sorts.map(s=>[s[0],s[1]]),sortBy,v=>{sortBy=v;C.ls.set(cfg.id+'_sort',v);renderLib()});return}
    const f=cfg.filters.find(x=>x.k===c.dataset.f);C.filterSheet(f.label,options(f),filters[f.k],renderLib,f.dot)};
  C.$('clearAll').onclick=()=>{for(const f of cfg.filters)filters[f.k].clear();C.$('q').value='';renderLib()};
  C.$('gridBtn').onclick=()=>{viewMode='grid';C.ls.set(cfg.id+'_view',viewMode);renderLib()};C.$('listBtn').onclick=()=>{viewMode='list';C.ls.set(cfg.id+'_view',viewMode);renderLib()};
  C.$('eSave').onclick=submit;C.$('editForm').addEventListener('submit',e=>{e.preventDefault();submit()});
  C.$('importInput').onchange=async e=>{const f=e.target.files?.[0];if(!f)return;try{await importFile(f)}catch(err){C.toast('Não foi possível importar: '+err.message)}finally{e.target.value=''}};
  bindDetail();render()}
return{init,api}})();

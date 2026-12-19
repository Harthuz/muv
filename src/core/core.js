/* ===== Núcleo compartilhado Libra / Muv ===== */
const Core=(()=>{'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=(p='x')=>p+'-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);
const arr=x=>Array.isArray(x)?x.map(s=>String(s).trim()).filter(Boolean):String(x||'').split(',').map(s=>s.trim()).filter(Boolean);
const norm=t=>String(t||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const safeUrl=s=>/^https:\/\//i.test(s||'')?s:'';
const ls={get:(k,d='')=>{try{return localStorage.getItem(k)??d}catch{return d}},set:(k,v)=>{try{localStorage.setItem(k,v);return true}catch{return false}},del:k=>{try{localStorage.removeItem(k)}catch{}}};

/* dados vindos da versão anterior do app (origem file://) */
try{if(window.Android&&Android.takeMigration){const s=Android.takeMigration();if(s){const o=JSON.parse(s);for(const k in o)if(localStorage.getItem(k)===null)localStorage.setItem(k,o[k])}}}catch(e){}

/* ---------- datas ---------- */
const pad=n=>String(n).padStart(2,'0');
const todayISO=()=>{const d=new Date();return`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`};
const nowLocal=()=>{const d=new Date();return`${todayISO()}T${pad(d.getHours())}:${pad(d.getMinutes())}`};
const WD=['dom','seg','ter','qua','qui','sex','sáb'],MO=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const dateLabel=s=>s?String(s).slice(0,10).split('-').reverse().join('/'):'';
const dayLabel=s=>{if(!s)return'';const d=new Date(String(s).slice(0,10)+'T12:00');return WD[d.getDay()]+' '+s.slice(8,10)+'/'+s.slice(5,7)};
const longDate=s=>{if(!s)return'';const d=new Date(s.length<=10?s+'T12:00':s);if(isNaN(d))return s;const t=s.length>10?`, ${pad(d.getHours())}:${pad(d.getMinutes())}`:'';return`${WD[d.getDay()]}, ${d.getDate()} ${MO[d.getMonth()]} ${d.getFullYear()}${t}`};
const daysBetween=(a,b)=>Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5);
const relDay=s=>{const n=daysBetween(todayISO(),s.slice(0,10));return n===0?'hoje':n===1?'amanhã':n===-1?'ontem':n>1&&n<7?WD[new Date(s.slice(0,10)+'T12:00').getDay()]:dayLabel(s)};

/* ---------- toast / sheets / confirmação ---------- */
let toastT;
function toast(msg){document.querySelectorAll('.toast').forEach(t=>t.remove());const t=document.createElement('div');t.className='toast'+(document.querySelector('.page.open')?' low':'');t.textContent=msg;document.body.appendChild(t);clearTimeout(toastT);toastT=setTimeout(()=>t.remove(),3200)}
const layers=[];
function pushLayer(close){const l={close};layers.push(l);return()=>{const i=layers.indexOf(l);if(i>=0)layers.splice(i,1)}}
function sheet(html,{onClose}={}){const s=document.createElement('div');s.className='scrim';s.innerHTML=`<div class="sheet"><div class="grab"></div>${html}</div>`;document.body.appendChild(s);
  let done=false;const close=()=>{if(done)return;done=true;pop();s.remove();onClose&&onClose()};const pop=pushLayer(close);
  s.addEventListener('click',e=>{if(e.target===s)close()});return{el:s.firstElementChild,close}}
function ask(title,text,yes='Confirmar',warn=false,alt=''){return new Promise(res=>{let v=false;
  const sh=sheet(`<h3>${esc(title)}</h3><p>${esc(text)}</p><div class="sheet-actions"><button class="btn ghost" data-v="0">Cancelar</button>${alt?`<button class="btn" data-v="alt">${esc(alt)}</button>`:''}<button class="btn ${warn?'warn':'primary'}" data-v="1">${esc(yes)}</button></div>`,{onClose:()=>res(v)});
  sh.el.addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;v=b.dataset.v==='1'?true:b.dataset.v==='alt'?'alt':false;sh.close()})})}
function menu(items){return new Promise(res=>{let v=null;const sh=sheet(items.map((it,i)=>`<button class="menu-i ${it.bad?'bad':''}" data-i="${i}">${it.icon||''}<span>${esc(it.label)}</span></button>`).join(''),{onClose:()=>res(v)});
  sh.el.addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(!b)return;v=items[b.dataset.i].value;sh.close()})})}

/* ---------- páginas e abas ---------- */
function openPage(el){el.classList.add('open');el.scrollTop=0;const pop=pushLayer(()=>{el.classList.remove('open');pop()});el._pop=pop;document.body.style.overflow='hidden'}
function closePage(el){if(!el.classList.contains('open'))return;el.classList.remove('open');el._pop&&el._pop();if(!document.querySelector('.page.open'))document.body.style.overflow=''}
let tabHandler=null,curTab='home';
function showTab(t){curTab=t;document.querySelectorAll('.view').forEach(v=>v.classList.toggle('hidden',v.id!=='view-'+t));document.querySelectorAll('.tabbar [data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===t));window.scrollTo(0,0);tabHandler&&tabHandler(t)}
function back(){const l=layers[layers.length-1];if(l){l.close();if(!document.querySelector('.page.open'))document.body.style.overflow='';return true}if(curTab!=='home'){showTab('home');return true}return false}
window.appBack=back;
document.addEventListener('keydown',e=>{if(e.key==='Escape')back()});

/* ---------- HTTP (ponte nativa no APK) ---------- */
const pend={};let seq=0;
window.__appHttp=(id,status,body)=>{const p=pend[id];if(!p)return;delete pend[id];if(p.finish)return p.finish(status,body);if(status>=200&&status<300){try{p.res(JSON.parse(body))}catch{p.rej(Error('resposta inválida'))}}else p.rej(Error(status?'HTTP '+status:(body||'sem conexão')))};
async function postSnapshot(app, ip, port, body) {
  if (window.Android && Android.sync) {
    return new Promise((res, rej) => {
      const id = 's' + (++seq);
      const timeout = setTimeout(() => { delete pend[id]; rej(Error('timeout')); }, 22000);
      pend[id] = { finish(status, text) {
        clearTimeout(timeout);
        try { res({ ...JSON.parse(text), status }); } catch { rej(Error('rede')); }
      }};
      Android.sync(id, ip, port, body);
    });
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const protocol = location.protocol === 'https:' ? 'https:' : 'http:';
    const r = await fetch(`${protocol}//${ip}:${port}/${app}/sync`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body,
      credentials: 'omit', redirect: 'error', signal: controller.signal
    });
    return { ...await r.json(), status: r.status };
  } finally { clearTimeout(timeout); }
}

function getJSON(url,headers={}){if(window.Android&&Android.http)return new Promise((res,rej)=>{const id='r'+(++seq);pend[id]={res,rej};Android.http(id,url,JSON.stringify(headers));setTimeout(()=>{if(pend[id]){delete pend[id];rej(Error('tempo esgotado'))}},20000)});
  return fetch(url,{headers}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()})}

/* ---------- mídia (IndexedDB) ---------- */
let DBNAME='acervo-media';
const idb={p:null,open(){return this.p||(this.p=new Promise((res,rej)=>{const r=indexedDB.open(DBNAME,1);r.onupgradeneeded=()=>r.result.createObjectStore('media');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}))},
  async tx(mode,fn){const db=await this.open();return new Promise((res,rej)=>{const t=db.transaction('media',mode);const st=t.objectStore('media');const r=fn(st);t.oncomplete=()=>res(r&&'result'in r?r.result:undefined);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error||Error('abortado'))})},
  put(id,blob){return this.tx('readwrite',s=>s.put(blob,id))},get(id){return this.tx('readonly',s=>s.get(id))},del(id){urls.delete(id);return this.tx('readwrite',s=>s.delete(id))},
  keys(){return this.tx('readonly',s=>s.getAllKeys())},clear(){urls.clear();return this.tx('readwrite',s=>s.clear())}};
const urls=new Map();
async function mediaURL(id){if(urls.has(id))return urls.get(id);const b=await idb.get(id);if(!b)return'';const u=URL.createObjectURL(b);urls.set(id,u);return u}
async function hydrate(root){for(const el of root.querySelectorAll('[data-mid]:not([data-ok])')){el.dataset.ok=1;const u=await mediaURL(el.dataset.mid);if(!u){el.closest('.m,.aud')?.classList.add('missing');continue}
  if(el.tagName==='IMG'||el.tagName==='VIDEO')el.src=u;else el.dataset.src=u}}
async function compressImage(file){if(!/^image\/(jpeg|png|webp|heic|heif)/.test(file.type)||file.size<350e3)return file;
  try{const url=URL.createObjectURL(file);const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=url});
    const max=1800,sc=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));const c=document.createElement('canvas');c.width=Math.round(img.naturalWidth*sc);c.height=Math.round(img.naturalHeight*sc);
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.86));return b&&b.size<file.size?b:file}catch{return file}}
const fmtSize=n=>n>1e9?(n/1e9).toFixed(1)+' GB':n>1e6?(n/1e6).toFixed(1)+' MB':Math.max(1,Math.round(n/1e3))+' KB';
const fmtDur=s=>{s=Math.max(0,Math.round(s||0));return Math.floor(s/60)+':'+pad(s%60)};

/* ---------- capa / estrelas ---------- */
const TONES=['#4a5148','#5a4b44','#3f4752','#5b5747','#4b4555','#3f504d','#5e4a4a','#45474a'];
const tone=s=>{let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))|0;return TONES[Math.abs(h)%TONES.length]};
function ph(title,sub,year){return`<div class="ph" style="background:${tone(title)}">${year?`<span class="y">${esc(year)}</span>`:''}<span class="t">${esc(title)}</span>${sub?`<span class="a">${esc(sub)}</span>`:''}</div>`}
function coverHTML(url,title,sub,year,cls='cover'){const u=safeUrl(url);return`<div class="${cls}" data-ph="${esc(JSON.stringify([title,sub,year]))}">${u?`<img src="${esc(u)}" loading="lazy" alt="">`:ph(title,sub,year)}</div>`}
document.addEventListener('error',e=>{const i=e.target;if(i.tagName==='IMG'&&i.parentElement?.dataset.ph){try{const[t,s,y]=JSON.parse(i.parentElement.dataset.ph);i.outerHTML=ph(t,s,y)}catch{i.remove()}}},true);
const fmtRate=r=>r?String(r).replace('.',','):'';
function stars(r){if(!r)return'';let s='';for(let i=1;i<=5;i++)s+=r>=i?'★':r>=i-.5?'<span class="h">★</span>':'<span class="off">★</span>';return`<span class="stars">${s}</span>`}
const STAR='<svg viewBox="0 0 24 24"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/></svg>';
function rateWidget(box,getV,setV){const draw=()=>{const r=getV();box.innerHTML=`<div class="rate-stars">${[1,2,3,4,5].map(i=>`<button type="button" data-i="${i}">${STAR.replace('<path','<path class="'+(r>=i?'fill':r>=i-.5?'half':'')+'"')}</button>`).join('')}</div><span class="hint">${r?fmtRate(r):'—'}</span>${r?'<button type="button" class="linkbtn" data-clear>limpar</button>':''}`};
  box.onclick=e=>{if(e.target.closest('[data-clear]')){setV(0);draw();return}const b=e.target.closest('[data-i]');if(!b)return;const i=+b.dataset.i,rc=b.getBoundingClientRect(),half=(e.clientX||rc.right)-rc.left<rc.width/2,v=half?i-.5:i;setV(getV()===v?0:v);draw()};draw();return draw}

/* ---------- ícones ---------- */
const I={
  home:'<svg viewBox="0 0 24 24"><path d="M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z"/></svg>',
  gear:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M4.2 7.5l2.1 1.2M17.7 15.3l2.1 1.2M4.2 16.5l2.1-1.2M17.7 8.7l2.1-1.2"/><circle cx="12" cy="12" r="7"/></svg>',
  plus:'<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',back:'<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  more:'<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/></svg>',
  search:'<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/></svg>',down:'<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
  grid:'<svg viewBox="0 0 24 24"><rect x="4" y="4" width="6" height="7"/><rect x="14" y="4" width="6" height="7"/><rect x="4" y="14" width="6" height="7"/><rect x="14" y="14" width="6" height="7"/></svg>',
  list:'<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',chev:'<svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>',
  img:'<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m21 16-5-5-8 8"/></svg>',
  mic:'<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  edit:'<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',trash:'<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
  play:'<svg viewBox="0 0 24 24"><path d="M7 4v16l13-8z"/></svg>',pause:'<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
  x:'<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',check:'<svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></svg>',
  dl:'<svg viewBox="0 0 24 24"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',ul:'<svg viewBox="0 0 24 24"><path d="M12 15V4M7 9l5-5 5 5M5 20h14"/></svg>',
  sheet:'<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 10h16M10 4v16"/></svg>',sort:'<svg viewBox="0 0 24 24"><path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/></svg>',
  text:'<svg viewBox="0 0 24 24"><path d="M5 6h14M5 12h14M5 18h9"/></svg>',key:'<svg viewBox="0 0 24 24"><circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3"/></svg>'};

/* ---------- postagens ---------- */
let CFG=null;
function postsHTML(item){const ps=[...(item.posts||[])].sort((a,b)=>String(b.at).localeCompare(String(a.at)));
  return`<button class="composer-cta" data-act="newpost">${I.edit}<span>Nova postagem — texto, foto, vídeo ou áudio</span></button>`+(ps.length?ps.map(p=>postCard(p)).join(''):`<div class="empty" style="padding:36px 10px"><p>Nenhuma postagem</p>Registre impressões, fotos da sessão, áudios…</div>`)}
function mediaBlock(p){const vis=(p.media||[]).filter(m=>m.type!=='audio'),aud=(p.media||[]).filter(m=>m.type==='audio');let h='';
  if(vis.length){const n=Math.min(vis.length,4);h+=`<div class="mgrid n${vis.length>=5?3:n===3?3:n}">`+vis.map((m,i)=>`<div class="m" data-view="${esc(p.id)}" data-i="${i}">${m.type==='video'?`<video data-mid="${esc(m.id)}" preload="metadata" muted playsinline></video><div class="play">${I.play}</div>`:`<img data-mid="${esc(m.id)}" alt="">`}</div>`).join('')+'</div>'}
  h+=aud.map(m=>`<div class="aud" data-aud="${esc(m.id)}"><button type="button" aria-label="Tocar">${I.play}</button><div class="bar"><i></i></div><span class="tm">${m.dur?fmtDur(m.dur):'áudio'}</span></div>`).join('');return h}
function postCard(p,ofItem){return`<article class="post" data-post="${esc(p.id)}">${ofItem?`<div class="post-of" data-open="${esc(ofItem.id)}">em <b>${esc(ofItem.title)}</b></div>`:''}<div class="post-h"><span>${esc(longDate(p.at))}</span>${ofItem?'':`<button class="iconbtn" style="width:32px;height:32px" data-act="postmenu" aria-label="Opções">${I.more}</button>`}</div>${p.text?`<div class="post-t">${esc(p.text)}</div>`:''}${mediaBlock(p)}</article>`}
/* player de áudio */
let curAudio=null,curBtn=null;
document.addEventListener('click',async e=>{const b=e.target.closest('.aud button');if(!b)return;e.stopImmediatePropagation();const box=b.closest('.aud');const id=box.dataset.aud;
  if(curAudio&&curBtn===b){if(curAudio.paused){curAudio.play();b.innerHTML=I.pause}else{curAudio.pause();b.innerHTML=I.play}return}
  if(curAudio){curAudio.pause();curBtn.innerHTML=I.play}
  const u=await mediaURL(id);if(!u){toast('Áudio não encontrado neste aparelho.');return}
  const a=new Audio(u);curAudio=a;curBtn=b;b.innerHTML=I.pause;const bar=box.querySelector('.bar i'),tm=box.querySelector('.tm');
  a.ontimeupdate=()=>{if(isFinite(a.duration)){bar.style.width=(a.currentTime/a.duration*100)+'%';tm.textContent=fmtDur(a.duration-a.currentTime)}};
  a.onended=()=>{b.innerHTML=I.play;bar.style.width='0';curAudio=null};a.play().catch(()=>toast('Não foi possível tocar este áudio.'))});
document.addEventListener('click',e=>{const bar=e.target.closest('.aud .bar');if(bar&&curAudio&&curBtn.closest('.aud')===bar.closest('.aud')&&isFinite(curAudio.duration)){const r=bar.getBoundingClientRect();curAudio.currentTime=(e.clientX-r.left)/r.width*curAudio.duration}});
/* visualizador */
function viewer(list,start){let i=start;const v=document.createElement('div');v.className='viewer';document.body.appendChild(v);
  const draw=async()=>{const m=list[i];const u=await mediaURL(m.id);v.innerHTML=(m.type==='video'?`<video src="${u}" controls autoplay playsinline></video>`:`<img src="${u}" alt="">`)+`<button class="iconbtn close">${I.x}</button>`+(list.length>1?`<button class="iconbtn nav" style="left:8px">${I.back}</button><button class="iconbtn nav" style="right:8px">${I.chev}</button>`:'')};
  const close=()=>{pop();v.remove()};const pop=pushLayer(close);
  v.onclick=e=>{if(e.target.closest('.close'))return close();const n=e.target.closest('.nav');if(n){i=(i+(n.style.left?-1:1)+list.length)%list.length;draw();return}if(e.target===v||e.target.tagName==='IMG')close()};
  let sx=null;v.addEventListener('touchstart',e=>sx=e.touches[0].clientX,{passive:true});v.addEventListener('touchend',e=>{if(sx==null||list.length<2)return;const dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>60){i=(i+(dx<0?1:-1)+list.length)%list.length;draw()}sx=null});draw()}
/* compositor */
function composer(item,post,onSaved){const isNew=!post;const st={text:post?.text||'',at:post?.at||nowLocal(),media:[...(post?.media||[])],added:[],removed:[]};let rec=null;
  const sh=sheet(`<div class="comp"><h3>${isNew?'Nova postagem':'Editar postagem'}</h3><textarea id="cpText" placeholder="Escreva sobre ${esc(item.title)}…">${esc(st.text)}</textarea>
    <div class="att" id="cpAtt"></div><div id="cpRec"></div>
    <div class="tools"><label class="btn sm">${I.img}<span>Foto / vídeo / áudio</span><input type="file" id="cpFile" accept="image/*,video/*,audio/*" multiple hidden></label><button type="button" class="btn sm" id="cpMic">${I.mic}<span>Gravar</span></button></div>
    <div class="field" style="margin-top:14px"><label for="cpAt">Data da postagem</label><input type="datetime-local" id="cpAt" value="${esc(st.at.slice(0,16))}"></div>
    <div class="sheet-actions"><button class="btn ghost" id="cpCancel">Cancelar</button><button class="btn primary" id="cpSave">${isNew?'Publicar':'Salvar'}</button></div></div>`,{onClose:()=>{if(rec){try{rec.r.stop()}catch{}rec.s.getTracks().forEach(t=>t.stop())}for(const a of st.added)URL.revokeObjectURL(a.url)}});
  const el=sh.el,q=s=>el.querySelector(s);
  const drawAtt=async()=>{const all=[...st.media.map(m=>({...m,old:1})),...st.added];
    q('#cpAtt').innerHTML=all.map((m,i)=>`<div class="a" data-k="${i}">${m.type==='image'?`<img ${m.old?`data-mid="${esc(m.id)}"`:`src="${m.url}"`}>`:m.type==='video'?`<video ${m.old?`data-mid="${esc(m.id)}"`:`src="${m.url}"`} muted preload="metadata"></video><span class="k">vídeo</span>`:`<span>${I.mic}<br>${m.dur?fmtDur(m.dur):'áudio'}</span>`}<button type="button" class="x" data-rm="${i}">×</button></div>`).join('');hydrate(q('#cpAtt'))};
  q('#cpAtt').onclick=e=>{const b=e.target.closest('[data-rm]');if(!b)return;const i=+b.dataset.rm;if(i<st.media.length)st.removed.push(st.media.splice(i,1)[0]);else{const a=st.added.splice(i-st.media.length,1)[0];URL.revokeObjectURL(a.url)}drawAtt()};
  q('#cpFile').onchange=async e=>{for(const f of e.target.files){const type=f.type.startsWith('image/')?'image':f.type.startsWith('video/')?'video':f.type.startsWith('audio/')?'audio':null;if(!type){toast('Arquivo não suportado: '+f.name);continue}
      if(f.size>300e6){toast('Arquivo grande demais (máx. 300 MB): '+f.name);continue}
      const blob=type==='image'?await compressImage(f):f;const a={id:uid('md'),type,mime:blob.type||f.type,name:f.name,size:blob.size,blob,url:URL.createObjectURL(blob)};
      if(type!=='image'){await new Promise(r=>{const m=document.createElement(type);m.preload='metadata';m.onloadedmetadata=()=>{if(isFinite(m.duration))a.dur=Math.round(m.duration);r()};m.onerror=r;m.src=a.url;setTimeout(r,3000)})}
      st.added.push(a)}e.target.value='';drawAtt()};
  q('#cpMic').onclick=async()=>{if(rec){rec.r.stop();return}
    if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){toast('Gravação de áudio indisponível aqui.');return}
    try{const s=await navigator.mediaDevices.getUserMedia({audio:true});const mt=['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/ogg'].find(t=>MediaRecorder.isTypeSupported?.(t))||'';
      const r=new MediaRecorder(s,mt?{mimeType:mt}:{});const chunks=[];const t0=Date.now();rec={r,s};
      r.ondataavailable=e=>e.data.size&&chunks.push(e.data);
      r.onstop=()=>{s.getTracks().forEach(t=>t.stop());clearInterval(rec.iv);const blob=new Blob(chunks,{type:r.mimeType||'audio/webm'});rec=null;q('#cpRec').innerHTML='';q('#cpMic').innerHTML=I.mic+'<span>Gravar</span>';
        if(blob.size){st.added.push({id:uid('md'),type:'audio',mime:blob.type,name:'gravacao.'+(blob.type.includes('mp4')?'m4a':blob.type.includes('ogg')?'ogg':'webm'),size:blob.size,blob,url:URL.createObjectURL(blob),dur:Math.round((Date.now()-t0)/1000)});drawAtt()}};
      r.start(1000);q('#cpMic').innerHTML=I.check+'<span>Parar</span>';
      q('#cpRec').innerHTML='<div class="rec"><span class="dotrec"></span><span class="tm">0:00</span><span class="hint">gravando…</span></div>';
      rec.iv=setInterval(()=>{const tm=q('#cpRec .tm');if(tm)tm.textContent=fmtDur((Date.now()-t0)/1000)},500)}
    catch(err){toast(/denied|permission|notallowed/i.test(err.name+err.message)?'Permita o uso do microfone para gravar.':'Não foi possível gravar: '+err.message)}};
  q('#cpCancel').onclick=()=>sh.close();
  q('#cpSave').onclick=async()=>{if(rec){toast('Pare a gravação antes de publicar.');return}const text=q('#cpText').value.trim();
    if(!text&&!st.media.length&&!st.added.length){toast('Escreva algo ou anexe uma mídia.');return}
    q('#cpSave').disabled=true;
    try{for(const a of st.added)await idb.put(a.id,a.blob)}catch(err){q('#cpSave').disabled=false;toast('Sem espaço para salvar a mídia: '+err.message);return}
    for(const m of st.removed)idb.del(m.id).catch(()=>{});
    const p={id:post?.id||uid('p'),at:q('#cpAt').value||nowLocal(),text,media:[...st.media,...st.added.map(({blob,url,...m})=>m)]};
    item.posts=item.posts||[];const i=item.posts.findIndex(x=>x.id===p.id);if(i>=0)item.posts[i]=p;else item.posts.push(p);
    sh.close();onSaved&&onSaved(p);toast(isNew?'Postagem publicada.':'Postagem atualizada.')};
  drawAtt();setTimeout(()=>q('#cpText').focus(),250)}
function bindPosts(root,item,refresh){
  root.addEventListener('click',async e=>{const t=e.target.closest('[data-act],[data-view]');if(!t||!root.contains(t))return;
    if(t.dataset.act==='newpost'){composer(item,null,()=>{CFG.save();refresh()});return}
    const pid=t.closest('[data-post]')?.dataset.post;const p=(item.posts||[]).find(x=>x.id===pid);if(!p)return;
    if(t.dataset.view!=null){const vis=p.media.filter(m=>m.type!=='audio');viewer(vis,+t.dataset.i);return}
    if(t.dataset.act==='postmenu'){const v=await menu([{label:'Editar postagem',value:'edit',icon:I.edit},{label:'Excluir postagem',value:'del',icon:I.trash,bad:true}]);
      if(v==='edit')composer(item,p,()=>{CFG.save();refresh()});
      if(v==='del'&&await ask('Excluir postagem','A postagem e as mídias dela serão apagadas.','Excluir',true)){for(const m of p.media||[])idb.del(m.id).catch(()=>{});item.posts=item.posts.filter(x=>x.id!==p.id);CFG.save();refresh();toast('Postagem excluída.')}}})}
function allPosts(items){return items.flatMap(it=>(it.posts||[]).map(p=>({p,it}))).sort((a,b)=>String(b.p.at).localeCompare(String(a.p.at)))}
async function deleteItemMedia(item){for(const p of item.posts||[])for(const m of p.media||[])await idb.del(m.id).catch(()=>{})}

/* ---------- CSV ---------- */
function parseCSV(s){const rows=[];let row=[],f='',q=false;s=s.replace(/^﻿/,'');
  for(let i=0;i<s.length;i++){const c=s[i];if(q){if(c==='"'){if(s[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
    else if(c==='"')q=true;else if(c===','){row.push(f);f=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&s[i+1]==='\n')i++;row.push(f);rows.push(row);row=[];f=''}else f+=c}
  if(f||row.length){row.push(f);rows.push(row)}return rows.filter(r=>r.some(x=>x.trim()))}
const csvCell=v=>{v=Array.isArray(v)?v.join(', '):v===true?'Yes':v===false?'No':String(v??'');return/[",\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
const toCSV=rows=>'﻿'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n');
const MONTHS={january:1,february:2,march:3,april:4,may:5,june:6,july:7,august:8,september:9,october:10,november:11,december:12,janeiro:1,fevereiro:2,'março':3,marco:3,abril:4,maio:5,junho:6,julho:7,agosto:8,setembro:9,outubro:10,novembro:11,dezembro:12};
function parseDate(s){s=String(s||'').trim();if(!s)return'';let m=s.match(/^(\d{4})-(\d{2})-(\d{2})/);if(m)return m[0];
  m=s.match(/^([A-Za-zçÇ]+)\s+(\d{1,2}),?\s+(\d{4})/);if(m&&MONTHS[m[1].toLowerCase()])return`${m[3]}-${pad(MONTHS[m[1].toLowerCase()])}-${pad(m[2])}`;
  m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);if(m)return`${m[3]}-${pad(m[2])}-${pad(m[1])}`;
  m=s.match(/^(\d{1,2})\s+de\s+([a-zç]+)\.?\s+de\s+(\d{4})/i);if(m&&MONTHS[m[2].toLowerCase()])return`${m[3]}-${pad(MONTHS[m[2].toLowerCase()])}-${pad(m[1])}`;return''}
const notionDate=iso=>{if(!iso)return'';const d=new Date(iso.slice(0,10)+'T12:00');return['January','February','March','April','May','June','July','August','September','October','November','December'][d.getMonth()]+' '+d.getDate()+', '+d.getFullYear()};
const yes=v=>/^(yes|sim|true|1|x|✓|☑)$/i.test(String(v||'').trim());

/* ---------- ZIP (store; leitura também de deflate) ---------- */
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
async function crcBlob(b){let c=0xFFFFFFFF;for(let o=0;o<b.size;o+=4<<20){const u=new Uint8Array(await b.slice(o,o+(4<<20)).arrayBuffer());for(let i=0;i<u.length;i++)c=CRC[(c^u[i])&255]^(c>>>8)}return(c^0xFFFFFFFF)>>>0}
const enc=new TextEncoder();
async function writeZip(entries,sink,progress){const files=[];let off=0;const d=new Date(),dt=((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate(),tm=(d.getHours()<<11)|(d.getMinutes()<<5);
  for(let k=0;k<entries.length;k++){const e=entries[k];const blob=e.blob instanceof Blob?e.blob:new Blob([e.blob]);const nb=enc.encode(e.name);const crc=await crcBlob(blob);
    const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,0,true);h.setUint16(10,tm,true);h.setUint16(12,dt,true);h.setUint32(14,crc,true);h.setUint32(18,blob.size,true);h.setUint32(22,blob.size,true);h.setUint16(26,nb.length,true);h.setUint16(28,0,true);
    await sink.write(new Uint8Array(h.buffer));await sink.write(nb);await sink.write(blob);files.push({nb,crc,size:blob.size,off});off+=30+nb.length+blob.size;progress&&progress(k+1,entries.length)}
  let cd=0;for(const f of files){const h=new DataView(new ArrayBuffer(46));h.setUint32(0,0x02014b50,true);h.setUint16(4,20,true);h.setUint16(6,20,true);h.setUint16(8,0x0800,true);h.setUint16(10,0,true);h.setUint16(12,tm,true);h.setUint16(14,dt,true);h.setUint32(16,f.crc,true);h.setUint32(20,f.size,true);h.setUint32(24,f.size,true);h.setUint16(28,f.nb.length,true);h.setUint32(42,f.off,true);
    await sink.write(new Uint8Array(h.buffer));await sink.write(f.nb);cd+=46+f.nb.length}
  const e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cd,true);e.setUint32(16,off,true);await sink.write(new Uint8Array(e.buffer))}
async function readZip(file){const tail=new DataView(await file.slice(Math.max(0,file.size-65558)).arrayBuffer());let p=-1;for(let i=tail.byteLength-22;i>=0;i--)if(tail.getUint32(i,true)===0x06054b50){p=i;break}
  if(p<0)throw Error('ZIP inválido');const n=tail.getUint16(p+10,true),cdSize=tail.getUint32(p+12,true),cdOff=tail.getUint32(p+16,true);
  const cd=new DataView(await file.slice(cdOff,cdOff+cdSize).arrayBuffer());const out={};let o=0;const dec=new TextDecoder();
  for(let k=0;k<n;k++){const method=cd.getUint16(o+10,true),size=cd.getUint32(o+20,true),nl=cd.getUint16(o+28,true),xl=cd.getUint16(o+30,true),cl=cd.getUint16(o+32,true),lo=cd.getUint32(o+42,true);
    const name=dec.decode(new Uint8Array(cd.buffer,o+46,nl));o+=46+nl+xl+cl;
    const lh=new DataView(await file.slice(lo,lo+30).arrayBuffer());const start=lo+30+lh.getUint16(26,true)+lh.getUint16(28,true);
    out[name]={method,blob:file.slice(start,start+size)}}
  const get=async name=>{const e=out[name];if(!e)return null;if(e.method===0)return e.blob;if(e.method===8&&window.DecompressionStream)return new Response(e.blob.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();throw Error('compressão não suportada em '+name)};
  return{names:Object.keys(out),get}}

/* ---------- salvar arquivos ---------- */
let savedCb=null;window.appSaved=ok=>{toast(ok?'Arquivo salvo.':'Exportação cancelada.');savedCb&&savedCb(ok)};
function downloadBlob(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)}
function saveText(name,text,mime){if(window.Android&&Android.saveFile){Android.saveFile(name,text);return}downloadBlob(new Blob([text],{type:mime}),name);toast('Arquivo exportado.')}
function b64(u8){let s='';for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s)}
async function saveZip(name,entries,progress){
  if(window.Android&&Android.fileBegin){Android.fileBegin(name,'application/zip');
    const sink={async write(x){if(x instanceof Blob){for(let o=0;o<x.size;o+=768<<10)Android.fileChunk(b64(new Uint8Array(await x.slice(o,o+(768<<10)).arrayBuffer())))}else Android.fileChunk(b64(x))}};
    try{await writeZip(entries,sink,progress);Android.fileEnd()}catch(e){Android.fileAbort&&Android.fileAbort();throw e}return}
  const parts=[];await writeZip(entries,{write:async x=>{parts.push(x)}},progress);downloadBlob(new Blob(parts,{type:'application/zip'}),name);toast('Backup exportado.')}

/* ---------- filtros / ordenação (sheets) ---------- */
function filterSheet(label,opts,set,onChange,dotFn){const sh=sheet(`<h3>${esc(label)}</h3><div id="fo">${opts.length?opts.map(([v,n])=>`<label class="opt"><input type="checkbox" value="${esc(v)}" ${set.has(v)?'checked':''}>${dotFn?dotFn(v):''}<span>${esc(v)}</span><span class="c">${n}</span></label>`).join(''):'<p>Nenhuma opção ainda.</p>'}</div><div class="sheet-actions"><button class="btn ghost" data-clr>Limpar</button><button class="btn primary" data-ok>Ver resultados</button></div>`);
  sh.el.addEventListener('change',e=>{const i=e.target;i.checked?set.add(i.value):set.delete(i.value);onChange()});
  sh.el.querySelector('[data-clr]').onclick=()=>{set.clear();sh.el.querySelectorAll('input').forEach(i=>i.checked=false);onChange()};sh.el.querySelector('[data-ok]').onclick=()=>sh.close()}
function radioSheet(label,opts,cur,onPick){const sh=sheet(`<h3>${esc(label)}</h3>${opts.map(([v,l])=>`<label class="opt"><input type="radio" name="rs" value="${esc(v)}" ${v===cur?'checked':''}><span>${esc(l)}</span></label>`).join('')}`);
  sh.el.addEventListener('change',e=>{onPick(e.target.value);setTimeout(sh.close,120)})}

/* ---------- formato de backup comum ---------- */
const FORMAT='acervo-pessoal';
function packBackup(app,collection,items){return{format:FORMAT,version:2,app,exportedAt:new Date().toISOString(),[collection]:items}}

/* ---------- campos de tags com sugestões ---------- */
function tagField(input,box,suggest){const draw=()=>{const cur=arr(input.value);box.innerHTML=[...new Set([...cur,...suggest()])].slice(0,24).map(v=>`<button type="button" class="${cur.includes(v)?'on':''}">${esc(v)}</button>`).join('')};
  box.onclick=e=>{const b=e.target.closest('button');if(!b)return;let cur=arr(input.value);const v=b.textContent;cur=cur.includes(v)?cur.filter(x=>x!==v):[...cur,v];input.value=cur.join(', ');draw()};input.oninput=draw;return draw}

return{$,esc,uid,arr,norm,safeUrl,ls,pad,todayISO,nowLocal,WD,MO,dateLabel,dayLabel,longDate,daysBetween,relDay,toast,sheet,ask,menu,pushLayer,openPage,closePage,showTab,back,
  get tab(){return curTab},onTab:f=>tabHandler=f,getJSON,postSnapshot,idb,mediaURL,hydrate,fmtSize,fmtDur,tone,ph,coverHTML,fmtRate,stars,rateWidget,I,postsHTML,postCard,bindPosts,allPosts,deleteItemMedia,composer,
  parseCSV,toCSV,parseDate,notionDate,yes,readZip,saveText,saveZip,filterSheet,radioSheet,packBackup,FORMAT,tagField,
  init(cfg){CFG=cfg;DBNAME=cfg.id+'-media'}}
})();

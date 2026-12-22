/* ===== Muv — diário de filmes e séries ===== */
(()=>{'use strict';const C=Core,{esc,I,arr}=C;
const STATUSES=['Assistido','Assistindo','Quero ver','Abandonado'];
const TYPES=['Filme','Série','Minissérie','Documentário','Curta','Especial'];
const WHERE=['Cinema','Netflix','Prime Video','Max','Disney+','Apple TV+','Globoplay','Jellyfin','Mubi','TV aberta','Mídia física'];
const WHO=['Sozinho','Amigos','Família','Parceiro(a)'];
const SUGG={tone:['Emocional','Reflexivo','Engraçado','Leve','Tenso','Sombrio','Melancólico','Realista','Inspirador','Violento','Nojento'],themes:['Família','Amizade','Superação','Relacionamentos','Sociedade','Crime'],highlights:['Personagens fortes','Final marcante','Trilha sonora','Diálogo forte','Visual marcante','Atuação','Roteiro']};
const LANG={en:'Inglês',pt:'Português',es:'Espanhol',fr:'Francês',it:'Italiano',de:'Alemão',ja:'Japonês',ko:'Coreano',zh:'Chinês',cn:'Chinês',hi:'Hindi',ru:'Russo',sv:'Sueco',da:'Dinamarquês',no:'Norueguês',nl:'Holandês',pl:'Polonês',tr:'Turco',ar:'Árabe',fa:'Persa',th:'Tailandês',id:'Indonésio',he:'Hebraico',fi:'Finlandês',cs:'Tcheco',hu:'Húngaro',el:'Grego',ro:'Romeno',uk:'Ucraniano',ta:'Tâmil',te:'Telugo',ml:'Malaiala'};
const COUNTRY={US:'EUA',GB:'Reino Unido',BR:'Brasil',FR:'França',DE:'Alemanha',IT:'Itália',ES:'Espanha',JP:'Japão',KR:'Coreia do Sul',CN:'China',IN:'Índia',CA:'Canadá',AU:'Austrália',MX:'México',AR:'Argentina',IE:'Irlanda',NZ:'Nova Zelândia',SE:'Suécia',DK:'Dinamarca',NO:'Noruega',RU:'Rússia',HK:'Hong Kong',TW:'Taiwan',BE:'Bélgica',NL:'Holanda',PL:'Polônia',CL:'Chile',CO:'Colômbia',PT:'Portugal',ZA:'África do Sul',IR:'Irã',TR:'Turquia',FI:'Finlândia',AT:'Áustria',CH:'Suíça',CZ:'Tchéquia',HU:'Hungria',TH:'Tailândia',IL:'Israel',UY:'Uruguai',PE:'Peru'};
const KEY_TMDB='muv_tmdb_key';
const dot=s=>`<span class="dot" style="background:var(--${s==='Assistido'?'ok':s==='Assistindo'?'warn':s==='Quero ver'?'info':s==='Abandonado'?'bad':'none'})"></span>`;

function normal(x){return{id:x.id||C.uid('m'),title:String(x.title||'').trim(),original:x.original||'',directors:arr(x.directors),release:String(x.release||'').slice(0,4),runtime:Number(x.runtime)||'',seasons:Number(x.seasons)||'',
  genres:arr(x.genres),poster:x.poster||'',overview:x.overview||'',type:TYPES.includes(x.type)?x.type:(x.type||'Filme'),language:x.language||'',country:x.country||'',
  status:STATUSES.includes(x.status)?x.status:'Assistido',watched:x.watched||'',planned:x.planned||'',where:x.where||'',withWhom:x.withWhom||'',
  rewatch:!!x.rewatch,favorite:!!x.favorite,recommend:!!x.recommend,wantRewatch:!!x.wantRewatch,pace:x.pace||'',tone:arr(x.tone),themes:arr(x.themes),highlights:arr(x.highlights),
  rating:Math.max(0,Math.min(5,Math.round((parseFloat(String(x.rating??'').replace(',','.'))||0)*2)/2)),notes:x.notes||'',tmdbId:x.tmdbId||'',tmdbType:x.tmdbType||'',itunesId:x.itunesId||'',posts:Array.isArray(x.posts)?x.posts:[],added:x.added||new Date().toISOString()}}
const decade=m=>m.release?m.release.slice(0,3)+'0s':'';
const cover=(m,cls)=>C.coverHTML(m.poster,m.title,m.directors[0]||'',m.release,cls);
const seen=items=>items.filter(m=>m.status==='Assistido'&&m.watched);
const hours=min=>{const h=Math.floor(min/60);return h+'h'+(min%60&&h<100?C.pad(min%60):'')};
const top=list=>{const c=new Map();for(const v of list)if(v)c.set(v,(c.get(v)||0)+1);return[...c].sort((a,b)=>b[1]-a[1])[0]?.[0]||'—'};
const withLabel=w=>!w?'':/^sozinh/i.test(w)?'sozinho':'com '+w.toLowerCase();

/* ---------- catálogo ---------- */
const tmdbKey=()=>C.ls.get(KEY_TMDB,'').trim();
const IMG='https://image.tmdb.org/t/p/';
function tmdb(path,params={},key=tmdbKey()){const p=new URLSearchParams({language:'pt-BR',...params});const h={accept:'application/json'};if(key.startsWith('eyJ'))h.Authorization='Bearer '+key;else p.set('api_key',key);return C.getJSON('https://api.themoviedb.org/3'+path+'?'+p,h)}
const yearOf=d=>String(d||'').slice(0,4);
async function searchCatalog(q){
  if(tmdbKey()){const d=await tmdb('/search/multi',{query:q,include_adult:'false'});
    return(d.results||[]).filter(r=>r.media_type==='movie'||r.media_type==='tv').slice(0,14).map(r=>{const tv=r.media_type==='tv';const title=tv?r.name:r.title,orig=tv?r.original_name:r.original_title;
      return{src:'tmdb',tmdbId:r.id,tmdbType:r.media_type,type:tv?'Série':'Filme',title,original:orig!==title?orig:'',release:yearOf(tv?r.first_air_date:r.release_date),poster:r.poster_path?IMG+'w500'+r.poster_path:'',thumb:r.poster_path?IMG+'w92'+r.poster_path:'',overview:r.overview||'',language:LANG[r.original_language]||''}})}
  const it=async(params)=>{const url='https://itunes.apple.com/search?'+new URLSearchParams(params);return window.Android&&Android.http?C.getJSON(url):jsonp(url)};
  let errs=0;const go=async country=>{const r=await Promise.all([it({term:q,media:'movie',entity:'movie',country,lang:country==='BR'?'pt_br':'en_us',limit:'12'}).catch(()=>{errs++;return{results:[]}}),
    it({term:q,media:'tvShow',entity:'tvSeason',country,lang:country==='BR'?'pt_br':'en_us',limit:'6'}).catch(()=>{errs++;return{results:[]}})]);return r};
  let [mv,tv]=await go('BR');if(!(mv.results||[]).length&&!(tv.results||[]).length){[mv,tv]=await go('US')}
  if(errs>=4)throw Error('sem resposta do iTunes');
  const art=u=>u?u.replace(/\/\d+x\d+bb\./,'/600x900bb.'):'';
  const seenTv=new Set();
  return[...(mv.results||[]).map(r=>({src:'itunes',itunesId:r.trackId,type:'Filme',title:r.trackName||'',release:yearOf(r.releaseDate),directors:r.artistName?[r.artistName]:[],genres:r.primaryGenreName?[r.primaryGenreName]:[],runtime:r.trackTimeMillis?Math.round(r.trackTimeMillis/60000):'',poster:art(r.artworkUrl100),thumb:r.artworkUrl100||'',overview:r.longDescription||r.shortDescription||''})),
    ...(tv.results||[]).filter(r=>!seenTv.has(r.artistName)&&seenTv.add(r.artistName)).map(r=>({src:'itunes',itunesId:r.artistId,type:'Série',title:r.artistName||'',release:yearOf(r.releaseDate),genres:r.primaryGenreName?[r.primaryGenreName]:[],poster:art(r.artworkUrl100),thumb:r.artworkUrl100||'',overview:r.longDescription||''}))]}
async function details(r){if(r.src!=='tmdb')return r;
  try{const tv=r.tmdbType==='tv';const d=await tmdb((tv?'/tv/':'/movie/')+r.tmdbId,{append_to_response:'credits'});
    const dirs=tv?(d.created_by||[]).map(c=>c.name):(d.credits?.crew||[]).filter(c=>c.job==='Director').map(c=>c.name);
    const ctry=tv?(d.origin_country||[]):(d.production_countries||[]).map(c=>c.iso_3166_1);
    return{...r,directors:dirs.length?dirs:(tv?(d.credits?.crew||[]).filter(c=>c.job==='Executive Producer').slice(0,2).map(c=>c.name):[]),runtime:tv?(d.episode_run_time?.[0]||d.last_episode_to_air?.runtime||''):(d.runtime||''),seasons:tv?d.number_of_seasons||'':'',
      genres:(d.genres||[]).map(g=>g.name),overview:d.overview||r.overview,language:LANG[d.original_language]||r.language||'',country:ctry.slice(0,2).map(c=>COUNTRY[c]||c).join(', '),type:tv?(d.number_of_seasons===1&&d.status==='Ended'?'Minissérie':'Série'):r.type}}catch{return r}}
const srcName=()=>tmdbKey()?'TMDB':'iTunes';
/* JSONP: o iTunes não libera CORS para páginas abertas no navegador */
let jn=0;function jsonp(url){return new Promise((res,rej)=>{const cb='__itcb'+(++jn);const sc=document.createElement('script');const done=()=>{delete window[cb];sc.remove();clearTimeout(t)};
  window[cb]=d=>{done();res(d)};sc.onerror=()=>{done();rej(Error('sem conexão'))};const t=setTimeout(()=>{done();rej(Error('tempo esgotado'))},15000);sc.src=url+'&callback='+cb;document.head.appendChild(sc)})}

/* ---------- formulário ---------- */
const formHTML=`
<div class="catalog"><div class="row"><input id="cq" type="search" placeholder="Buscar filme ou série…" autocomplete="off" enterkeyhint="search"><button type="button" class="btn" id="cqBtn">${I.search}</button></div><div class="results" id="cqRes"></div><div class="src" id="cqSrc"></div></div>
<div class="form">
 <div class="field w"><label for="f_title">Título</label><input id="f_title" autocomplete="off"></div>
 <div class="field w"><span class="lb">Status</span><div class="toggles" id="f_status">${STATUSES.map(s=>`<label class="tg"><input type="radio" name="f_status" value="${s}"><span>${s}</span></label>`).join('')}</div></div>
 <div class="field w" id="w_rate"><span class="lb">Nota</span><div class="rate" id="f_rate"></div></div>
 <div class="field" id="w_watched"><label for="f_watched">Data assistida</label><input id="f_watched" type="date"></div>
 <div class="field hidden" id="w_planned"><label for="f_planned">Planejado para</label><input id="f_planned" type="date"></div>
 <div class="field"><label for="f_with">Com quem</label><input id="f_with" list="l_with" autocomplete="off" placeholder="Sozinho, Amigos…"><datalist id="l_with"></datalist></div>
 <div class="field w"><label for="f_where">Onde assisti</label><input id="f_where" list="l_where" autocomplete="off" placeholder="Cinema, Netflix, Jellyfin…"><datalist id="l_where"></datalist></div>
  <div class="field w"><span class="lb">Marcações</span><div class="toggles"><label class="tg"><input type="checkbox" id="f_fav"><span>♥ Favorito</span></label><label class="tg"><input type="checkbox" id="f_rec"><span>Recomendaria</span></label><label class="tg"><input type="checkbox" id="f_wre"><span>Gostaria de rever</span></label><label class="tg"><input type="checkbox" id="f_rw"><span>Revisto</span></label></div></div>
 <div class="field w"><span class="lb">Ritmo</span><div class="toggles" id="f_pace">${['Lento','Moderado','Rápido'].map(s=>`<label class="tg"><input type="radio" name="f_pace" value="${s}"><span>${s}</span></label>`).join('')}</div></div>
 <div class="field w"><label for="f_tone">Tom</label><input id="f_tone" autocomplete="off" placeholder="Separe por vírgula"><div class="sugg" id="s_tone"></div></div>
 <div class="field w"><label for="f_themes">Temas</label><input id="f_themes" autocomplete="off" placeholder="Separe por vírgula"><div class="sugg" id="s_themes"></div></div>
 <div class="field w"><label for="f_hl">Tags IA</label><input id="f_hl" autocomplete="off" placeholder="Separe por vírgula"><div class="sugg" id="s_hl"></div></div>
 <div class="field w"><label for="f_notes">Impressão</label><textarea id="f_notes" rows="5" placeholder="O que achou?"></textarea></div>
 <div class="sect">Dados fixos (catálogo)</div>
 <div class="field"><label for="f_type">Tipo</label><select id="f_type">${TYPES.map(t=>`<option>${t}</option>`).join('')}</select></div>
 <div class="field"><label for="f_release">Ano lançamento</label><input id="f_release" inputmode="numeric" placeholder="1999"></div>
 <div class="field w"><label for="f_orig">Título original</label><input id="f_orig" autocomplete="off"></div>
 <div class="field w"><label for="f_dir">Diretor / Criador</label><input id="f_dir" autocomplete="off" placeholder="Separe por vírgula"></div>
 <div class="field"><label for="f_runtime" id="l_runtime">Duração (min)</label><input id="f_runtime" inputmode="numeric"></div>
 <div class="field"><label for="f_seasons">Temporadas</label><input id="f_seasons" inputmode="numeric"></div>
 <div class="field w"><label for="f_genres">Gêneros</label><input id="f_genres" autocomplete="off" placeholder="Separe por vírgula"></div>
 <div class="field"><label for="f_lang">Idioma original</label><input id="f_lang" autocomplete="off"></div>
 <div class="field"><label for="f_country">País</label><input id="f_country" autocomplete="off"></div>
 <div class="field w"><label for="f_poster">Pôster (link)</label><div class="cover-row"><input id="f_poster" type="url" inputmode="url" placeholder="https://…"><img id="f_prev" class="prev hidden" alt=""></div></div>
 <div class="field w"><label for="f_over">Sinopse</label><textarea id="f_over" rows="4"></textarea></div>
</div>`;
let picked=null,lastRes=[],tagDraws=[],curRating=0;
const $=C.$;
function setFixed(m){$('f_orig').value=m.original||'';$('f_dir').value=(m.directors||[]).join(', ');$('f_release').value=m.release||'';$('f_runtime').value=m.runtime||'';$('f_seasons').value=m.seasons||'';
  $('f_genres').value=(m.genres||[]).join(', ');$('f_lang').value=m.language||'';$('f_country').value=m.country||'';$('f_poster').value=m.poster||'';$('f_over').value=m.overview||'';if(m.type)$('f_type').value=TYPES.includes(m.type)?m.type:'Filme';prev();syncType()}
function prev(){const u=C.safeUrl($('f_poster').value.trim());$('f_prev').src=u;$('f_prev').classList.toggle('hidden',!u)}
function syncStatus(){const s=document.querySelector('[name=f_status]:checked')?.value,q=s==='Quero ver';$('w_watched').classList.toggle('hidden',q);$('w_planned').classList.toggle('hidden',!q);$('w_rate').classList.toggle('hidden',q);
  $('w_watched').querySelector('label').textContent=s==='Assistindo'?'Comecei em':s==='Abandonado'?'Parei em':'Data assistida'}
function syncType(){const tv=/Série|Minissérie/.test($('f_type').value);$('f_seasons').closest('.field').classList.toggle('hidden',!tv);$('l_runtime').textContent=tv?'Duração do episódio (min)':'Duração (min)'}
function fill(m,api){picked=null;const it=api.items;m=m||{};
  $('f_title').value=m.title||'';document.querySelectorAll('[name=f_status]').forEach(r=>r.checked=r.value===(m.status||'Assistido'));
  curRating=m.rating||0;C.rateWidget($('f_rate'),()=>curRating,v=>curRating=v);$('f_watched').value=m.id?m.watched:C.todayISO();$('f_planned').value=m.planned||'';$('f_with').value=m.withWhom||'';$('f_where').value=m.where||'';
  $('f_fav').checked=!!m.favorite;$('f_rec').checked=!!m.recommend;$('f_wre').checked=!!m.wantRewatch;$('f_rw').checked=!!m.rewatch;
  document.querySelectorAll('[name=f_pace]').forEach(r=>r.checked=r.value===m.pace);$('f_tone').value=(m.tone||[]).join(', ');$('f_themes').value=(m.themes||[]).join(', ');$('f_hl').value=(m.highlights||[]).join(', ');
  $('f_notes').value=m.notes||'';setFixed(m);
  $('l_with').innerHTML=[...new Set([...it.map(x=>x.withWhom).filter(Boolean),...WHO])].map(w=>`<option value="${esc(w)}">`).join('');
  $('l_where').innerHTML=[...new Set([...it.map(x=>x.where).filter(Boolean),...WHERE])].map(w=>`<option value="${esc(w)}">`).join('');
  tagDraws=[['f_tone','s_tone','tone'],['f_themes','s_themes','themes'],['f_hl','s_hl','highlights']].map(([i,s,k])=>C.tagField($(i),$(s),()=>[...new Set([...it.flatMap(x=>x[k]),...SUGG[k]])]));tagDraws.forEach(f=>f());
  $('cq').value=m.id?m.title:'';$('cqRes').innerHTML='';$('cqSrc').textContent='Fonte: '+srcName()+(tmdbKey()?'':' · configure o TMDB em Ajustes para dados completos');syncStatus()}
function read(old){const title=$('f_title').value.trim();if(!title){C.toast('Informe o título.');$('f_title').focus();return null}
  const rel=$('f_release').value.trim();if(rel&&!/^\d{4}$/.test(rel)){C.toast('Ano lançamento: use 4 dígitos.');return null}
  const status=document.querySelector('[name=f_status]:checked')?.value||'Assistido',q=status==='Quero ver';
  return{...(old||{}),title,status,rating:curRating,watched:q?'':$('f_watched').value,planned:q?$('f_planned').value:'',withWhom:$('f_with').value.trim(),where:$('f_where').value.trim(),
    favorite:$('f_fav').checked,recommend:$('f_rec').checked,wantRewatch:$('f_wre').checked,rewatch:$('f_rw').checked,pace:document.querySelector('[name=f_pace]:checked')?.value||'',
    tone:$('f_tone').value,themes:$('f_themes').value,highlights:$('f_hl').value,notes:$('f_notes').value.trim(),type:$('f_type').value,release:rel,original:$('f_orig').value.trim(),directors:$('f_dir').value,
    runtime:parseInt($('f_runtime').value)||'',seasons:parseInt($('f_seasons').value)||'',genres:$('f_genres').value,language:$('f_lang').value.trim(),country:$('f_country').value.trim(),poster:$('f_poster').value.trim(),overview:$('f_over').value.trim(),
    tmdbId:picked?.tmdbId||old?.tmdbId||'',tmdbType:picked?.tmdbType||old?.tmdbType||'',itunesId:picked?.itunesId||old?.itunesId||''}}
async function runSearch(){const q=$('cq').value.trim();if(!q)return;$('cqRes').innerHTML='<div class="res-empty">Buscando…</div>';
  try{lastRes=await searchCatalog(q);$('cqRes').innerHTML=lastRes.length?lastRes.map((r,i)=>`<button type="button" class="res" data-i="${i}"><div class="thumb">${C.safeUrl(r.thumb)?`<img src="${esc(r.thumb)}" alt="" onerror="this.remove()">`:''}</div><div style="min-width:0"><b>${esc(r.title)} <span style="color:var(--faint);font-weight:400">${r.release?'('+esc(r.release)+')':''} · ${esc(r.type)}</span></b><small>${esc(r.original||(r.directors||[]).join(', ')||r.overview||'')}</small></div></button>`).join(''):'<div class="res-empty">Nada encontrado. Tente outro título ou preencha à mão.</div>'}
  catch(e){$('cqRes').innerHTML=`<div class="res-empty">Não foi possível consultar o ${srcName()} (${esc(e.message)}). ${tmdbKey()?'Confira a chave em Ajustes.':'Verifique a conexão.'}</div>`}}

/* ---------- telas ---------- */
const STAR_I='<svg viewBox="0 0 24 24"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/></svg>';
const yr=m=>m.release?`<small>${esc(m.release)}</small>`:'';
const heart=m=>m.favorite?'<span class="hrt" aria-label="favorito">♥</span>':'';
const stColor=s=>s==='Assistindo'?'warn':s==='Quero ver'?'info':s==='Abandonado'?'bad':'ok';
function card(m){const st=m.status!=='Assistido'?`<span class="stt" style="color:var(--${stColor(m.status)})">${esc(m.status==='Quero ver'?(m.planned?C.dayLabel(m.planned):'na lista'):m.status==='Assistindo'?'vendo':'parou')}</span>`:'';
  return`<article class="card lb" data-open="${esc(m.id)}" title="${esc(m.title+(m.release?' ('+m.release+')':''))}">${cover(m)}<div class="lbmeta">${m.rating?C.stars(m.rating):''}${heart(m)}${m.rewatch?'<span class="rw">↻</span>':''}${st}</div></article>`}
function row(m){return`<div class="li" data-open="${esc(m.id)}">${cover(m,'thumb')}<div style="min-width:0"><div class="tt">${esc(m.title)}${yr(m)}</div><div class="sm">${m.rating?C.stars(m.rating)+' ':''}${esc(m.directors.join(', ')||m.type)}</div></div><div class="r"><div class="st">${dot(m.status)}${esc(m.watched?C.dateLabel(m.watched):m.planned?C.dayLabel(m.planned):m.status)}</div>${heart(m)}</div></div>`}
function diaryRow(m){const d=m.watched,n=(m.posts||[]).length;return`<div class="dr" data-open="${esc(m.id)}"><div><div class="mo">${C.MO[+d.slice(5,7)-1]}</div><div class="dd">${+d.slice(8,10)}</div></div>${cover(m,'thumb')}<div style="min-width:0"><b>${esc(m.title)}${yr(m)}</b><div class="ln">${m.rating?C.stars(m.rating):''}<span class="ic">${heart(m)}${m.rewatch?'<span title="revisto">↻</span>':''}${n||m.notes?'<span title="tem impressão">≡</span>':''}</span></div></div><span class="ic">${esc(m.where||'')}</span></div>`}
function homeHTML(items){const S=seen(items).sort((a,b)=>b.watched.localeCompare(a.watched)||String(b.added).localeCompare(String(a.added))),last=S[0],td=C.todayISO(),yr0=td.slice(0,4),mo=td.slice(0,7);
  const lastPost=last&&[...(last.posts||[])].sort((a,b)=>String(b.at).localeCompare(String(a.at)))[0];let h;
  if(last){const u=C.safeUrl(last.poster),snip=lastPost&&lastPost.text||last.notes;
    h=`<div class="lbhero" data-open="${esc(last.id)}">${u?`<div class="bd" style="background-image:url('${esc(u)}')"></div>`:`<div class="bd tone" style="background:${C.tone(last.title)}"></div>`}${cover(last)}<div style="min-width:0"><div class="lbl">Último assistido · ${esc(C.relDay(last.watched))}</div><h2>${esc(last.title)}${yr(last)}</h2><div class="by">${esc([withLabel(last.withWhom),last.where].filter(Boolean).join(' · ')||last.directors.join(', '))}</div>
      ${last.rating||last.favorite?`<div>${last.rating?C.stars(last.rating):''}${heart(last)}</div>`:''}${snip?`<div class="snip">“${esc(snip)}”</div>`:''}</div></div>`}
  else h=`<div class="hero hero-empty"><div><p style="font:700 19px var(--sans);margin:0 0 6px;color:#fff">Nenhum filme no diário</p>Toque em + para registrar o primeiro.</div></div>`;
  if(S.length)h+=`<div class="sec"><div class="sec-h"><h3>Diário</h3><button class="more" data-go="lib">ver tudo</button></div><div class="diary">${S.slice(0,8).map(diaryRow).join('')}</div></div>`;
  const watching=items.filter(m=>m.status==='Assistindo');
  if(watching.length)h+=`<div class="sec"><div class="sec-h"><h3>Assistindo agora</h3></div><div class="rowlist">${watching.map(m=>`<div class="rowi" data-open="${esc(m.id)}">${cover(m,'thumb')}<div class="what"><b>${esc(m.title)}</b><small>${esc([m.type,m.watched&&'desde '+C.dateLabel(m.watched)].filter(Boolean).join(' · '))}</small></div><span class="pill">${m.watched?C.daysBetween(m.watched,td)+' dias':''}</span></div>`).join('')}</div></div>`;
  const plan=items.filter(m=>m.status==='Quero ver'&&m.planned).sort((a,b)=>a.planned.localeCompare(b.planned));
  if(plan.length)h+=`<div class="sec"><div class="sec-h"><h3>Próximas sessões</h3></div><div class="rowlist">${plan.map(m=>{const d=new Date(m.planned+'T12:00');const n=C.daysBetween(td,m.planned);
    return`<div class="rowi" data-open="${esc(m.id)}"><div class="when">${C.WD[d.getDay()]}<b>${m.planned.slice(8,10)}/${m.planned.slice(5,7)}</b></div><div class="what"><b>${esc(m.title)}</b><small>${esc([m.release,withLabel(m.withWhom),m.where].filter(Boolean).join(' · '))}</small></div>${n===0?'<span class="pill hot">hoje</span>':n===1?'<span class="pill">amanhã</span>':n<0?'<span class="pill late">passou</span>':''}</div>`}).join('')}</div></div>`;
  const favs=S.filter(m=>m.favorite).slice(0,12);
  if(favs.length)h+=`<div class="sec"><div class="sec-h"><h3>Favoritos</h3></div><div class="hscroll">${favs.map(m=>`<div class="mini" data-open="${esc(m.id)}">${cover(m)}<b>${esc(m.title)}</b>${m.rating?C.stars(m.rating):''}</div>`).join('')}</div></div>`;
  const y=S.filter(m=>m.watched.startsWith(yr0)),mins=S.reduce((s,m)=>s+(Number(m.runtime)||0),0),rated=S.filter(m=>m.rating),avg=rated.length?rated.reduce((s,m)=>s+m.rating,0)/rated.length:0;
  const st=[[S.length,'assistidos'],[y.length,'em '+yr0],[S.filter(m=>m.watched.startsWith(mo)).length,'em '+['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'][+mo.slice(5)-1]],
    [mins?hours(mins):'0h','de tela'],[avg?avg.toFixed(1).replace('.',',')+' ★':'—','nota média'],[S.filter(m=>m.favorite).length,'favoritos'],
    [top(S.flatMap(m=>m.genres)),'gênero mais visto'],[top(S.map(m=>m.withWhom)),'companhia'],[items.filter(m=>m.status==='Quero ver').length,'na lista']];
  h+=`<div class="sec"><div class="sec-h"><h3>Estatísticas</h3></div><div class="statgrid">${st.map(([v,k])=>`<div class="statc"><b>${esc(v)}</b><span>${esc(k)}</span></div>`).join('')}</div></div>`;
  const ps=C.allPosts(items).slice(0,3);if(ps.length)h+=`<div class="sec"><div class="sec-h"><h3>Impressões recentes</h3></div>${ps.map(({p,it})=>`<div data-open="${esc(it.id)}" data-tab="posts">${C.postCard(p,it)}</div>`).join('')}</div>`;
  h+=`<button class="expand" data-go="lib"><span>Ver todos os filmes e séries<small>${items.length} no acervo</small></span>${I.chev}</button>`;return h}
function heroHTML(m){const u=C.safeUrl(m.poster),tv=/Série|Minissérie/.test(m.type);const sub=[m.type!=='Filme'?m.type:'',m.runtime?m.runtime+' min'+(tv?'/ep':''):'',m.seasons?m.seasons+' temp.':'',m.genres.slice(0,3).join(', ')].filter(Boolean).join(' · ');
  const when=m.status==='Quero ver'&&m.planned?' · '+C.dayLabel(m.planned):m.watched?' · '+C.dateLabel(m.watched):'';
  return`<div class="dhero ${u?'':'nobd'}">${u?`<div class="bgimg" style="background-image:url('${esc(u)}')"></div>`:''}<div class="dtop">${cover(m)}<div style="min-width:0"><h1>${esc(m.title)}${m.release?`<small>${esc(m.release)}</small>`:''}</h1>${m.original?`<div class="orig">${esc(m.original)}</div>`:''}
   ${m.directors.length?`<div class="dir">${tv?'Criado por':'Dirigido por'} <b>${esc(m.directors.join(', '))}</b></div>`:''}${sub?`<div class="sub" style="margin-top:6px">${esc(sub)}</div>`:''}
   <div class="myrate">${m.rating?C.stars(m.rating):''}${heart(m)}<span class="st">${dot(m.status)}${esc(m.status+when)}</span></div>
   ${m.recommend||m.wantRewatch||m.rewatch?`<div class="flags">${m.recommend?'<span class="flag">Recomendaria</span>':''}${m.wantRewatch?'<span class="flag">Gostaria de rever</span>':''}${m.rewatch?'<span class="flag">Revisto</span>':''}</div>`:''}</div></div></div>`}
function fichaHTML(m){const rows=[['Nota',m.rating?C.fmtRate(m.rating)+' de 5':''],['Diretor / Criador',m.directors.join(', ')],[m.status==='Quero ver'?'Planejado para':'Data assistida',m.status==='Quero ver'?(m.planned?C.longDate(m.planned):''):(m.watched?C.longDate(m.watched):'')],['Com quem',m.withWhom],['Onde assisti',m.where],
    ['Ritmo',m.pace],['Tom',m.tone],['Temas',m.themes],['Tags IA',m.highlights],['Gêneros',m.genres],['Tipo',m.type],['Década',decade(m)],['Idioma original',m.language],['País',m.country]].filter(([k,v])=>v&&v.length);
  return`<dl class="kv">${rows.map(([k,v])=>`<dt>${k}</dt><dd>${Array.isArray(v)?`<div class="taglist">${v.map(x=>`<span>${esc(x)}</span>`).join('')}</div>`:esc(v)}</dd>`).join('')}</dl>${m.notes?`<div class="quote selectable">${esc(m.notes)}</div>`:''}${m.overview?`<p class="prose selectable">${esc(m.overview)}</p>`:''}`}
function actions(m){const api=App.api,a=[];
  if(m.status!=='Assistido')a.push({label:'Assisti',icon:I.check,primary:true,run(){const td=C.todayISO();m.status='Assistido';m.watched=m.planned&&m.planned<=td?m.planned:td;m.planned='';api.save();api.render();api.openForm(m);C.toast('Marcado como assistido. Registre sua impressão.')}});
  if(m.status!=='Quero ver')a.push({label:m.rating?'Nota '+C.fmtRate(m.rating):'Avaliar',icon:STAR_I,run(){rateSheet(m)}});
  a.push({label:m.favorite?'♥ Favorito':'♡ Favoritar',run(){m.favorite=!m.favorite;api.save();api.render();api.refreshDetail();C.toast(m.favorite?'Adicionado aos favoritos.':'Removido dos favoritos.')}});
  a.push({label:'Postar',icon:I.edit,primary:m.status==='Assistido',run(){C.composer(m,null,()=>{api.save();App.api.openDetail(m.id,'posts');api.render()})}});
  a.push({label:'Editar',icon:'',run(){api.openForm(m)}});return a}

function rateSheet(m){let v=m.rating||0;const sh=C.sheet(`<h3>${esc(m.title)}</h3><p>Sua nota. Toque na metade esquerda de uma estrela para meio ponto.</p><div class="rate" id="qRate"></div><div class="sheet-actions"><button class="btn ghost" data-x>Cancelar</button><button class="btn primary" data-ok>Salvar</button></div>`);
  C.rateWidget(sh.el.querySelector('#qRate'),()=>v,x=>v=x);sh.el.querySelector('[data-x]').onclick=()=>sh.close();
  sh.el.querySelector('[data-ok]').onclick=()=>{m.rating=v;App.api.save();App.api.render();App.api.refreshDetail();sh.close();C.toast(v?'Nota '+C.fmtRate(v)+' salva.':'Nota removida.')}}

/* ---------- CSV (colunas do Notion) ---------- */
const NOTION=['Título','Ano lançamento','Com quem','Data assistida','Diretor / Criador','Década','Favorito','Gostaria de rever','Gêneros','Idioma original','Impressão','Onde assisti','País','Recomendaria','Ritmo','Status','Tags IA','Temas','Tipo','Tom'];
const EXTRA=['Título original','Duração (min)','Temporadas','Data planejada','Revisto','Sinopse','Pôster','TMDB ID','Nota','Postagens'];
function toCSV(items){return[[...NOTION,...EXTRA],...items.map(m=>[m.title,m.release,m.withWhom,C.notionDate(m.watched),m.directors,decade(m),m.favorite,m.wantRewatch,m.genres,m.language,m.notes,m.where,m.country,m.recommend,m.pace,m.status,m.highlights,m.themes,m.type,m.tone,
  m.original,m.runtime,m.seasons,m.planned,m.rewatch,m.overview,m.poster,m.tmdbId?(m.tmdbType||'movie')+'/'+m.tmdbId:'',m.rating?C.fmtRate(m.rating):'',
  (m.posts||[]).slice().sort((a,b)=>String(a.at).localeCompare(String(b.at))).map(p=>`[${p.at.replace('T',' ')}] ${p.text||''}${(p.media||[]).length?` (${p.media.map(x=>x.type==='image'?'foto':x.type==='video'?'vídeo':'áudio').join(', ')})`:''}`).join('\n')])]}
function fromCSV(rows){if(rows.length<2)throw Error('CSV vazio');const h=rows[0].map(x=>x.trim().toLowerCase());const col=(...n)=>{for(const x of n){const i=h.indexOf(x.toLowerCase());if(i>=0)return i}return-1};
  const K={title:col('Título','Titulo','Name','Nome'),release:col('Ano lançamento','Ano de lançamento','Ano'),who:col('Com quem'),date:col('Data assistida','Data','Assistido em'),dir:col('Diretor / Criador','Diretor','Direção'),fav:col('Favorito'),rew:col('Gostaria de rever'),
    gen:col('Gêneros','Gênero'),lang:col('Idioma original','Idioma'),imp:col('Impressão','Comentário'),where:col('Onde assisti','Onde'),country:col('País'),rec:col('Recomendaria'),pace:col('Ritmo'),status:col('Status'),tags:col('Tags IA','Destaques'),themes:col('Temas'),type:col('Tipo'),tone:col('Tom'),
    orig:col('Título original'),rt:col('Duração (min)','Duração'),seas:col('Temporadas'),plan:col('Data planejada','Planejado para'),rw:col('Revisto'),over:col('Sinopse'),poster:col('Pôster','Poster','Capa'),tmdb:col('TMDB ID'),rate:col('Nota','Rating','Avaliação'),posts:col('Postagens')};
  if(K.title<0)throw Error('coluna “Título” não encontrada');
  return rows.slice(1).map(r=>{const g=k=>K[k]>=0?String(r[K[k]]??'').trim():'';if(!g('title'))return null;const date=C.parseDate(g('date')),st=g('status').toLowerCase();
    const status=/abandon/.test(st)?'Abandonado':/assistindo|vendo/.test(st)?'Assistindo':/quero|ver depois|para ver|planej|fila|não assist|nao assist/.test(st)?'Quero ver':(st||date)?'Assistido':'Quero ver';
    const tm=g('tmdb').match(/^(movie|tv)\/(\d+)$/);
    const posts=g('posts')?g('posts').split('\n').map(l=>{const mm=l.match(/^\[(\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2})\]\s?(.*)$/);return mm?{id:C.uid('p'),at:mm[1].replace(' ','T'),text:mm[2].replace(/\s\((foto|vídeo|áudio)(, (foto|vídeo|áudio))*\)$/,''),media:[]}:null}).filter(Boolean):[];
    return{title:g('title'),release:(g('release').match(/\d{4}/)||[''])[0],withWhom:g('who'),directors:g('dir'),favorite:C.yes(g('fav')),wantRewatch:C.yes(g('rew')),genres:g('gen'),language:g('lang'),notes:g('imp'),where:g('where'),country:g('country'),
      recommend:C.yes(g('rec')),pace:g('pace'),status,watched:status==='Quero ver'?'':date,planned:status==='Quero ver'?(C.parseDate(g('plan'))||date):'',highlights:g('tags'),themes:g('themes'),type:g('type')||'Filme',tone:g('tone'),
      original:g('orig'),runtime:parseInt(g('rt'))||'',seasons:parseInt(g('seas'))||'',rewatch:C.yes(g('rw')),overview:g('over'),poster:g('poster'),tmdbType:tm?tm[1]:'',tmdbId:tm?tm[2]:'',rating:g('rate'),posts}}).filter(Boolean)}
function legacy(o){return o&&Array.isArray(o.movies)?o.movies:null}

/* ---------- ajustes ---------- */
function settingsTop(){return`<div class="sec" style="margin-top:6px"><div class="sec-h"><h3>Catálogo de filmes e séries</h3><span class="pill">usando ${srcName()}</span></div><div class="group"><div class="gpad">
  <p>Com uma chave do TMDB (gratuita) a busca traz filmes <b>e séries</b> com diretor/criador, duração, ano, gêneros, idioma, país e sinopse em português. Crie uma conta em themoviedb.org → Configurações → API e cole a “Chave da API” ou o “Token de leitura”. Sem chave, usa o catálogo do iTunes.</p>
  <div class="keyrow"><input id="tmdbKey" placeholder="Chave ou token do TMDB" autocomplete="off" spellcheck="false"><button class="btn sm" id="keyTest">Testar</button></div>
  <div style="display:flex;gap:8px;margin-top:10px"><button class="btn sm primary" id="keySave">Salvar</button><button class="btn sm ghost" id="keyDel">Remover</button></div></div></div></div>`}
function settingsExtra(){return`<div class="sec"><div class="sec-h"><h3>Notion</h3></div><div class="group"><button class="gi" id="restoreNotion">${I.ul}<span>Reimportar dados iniciais do Notion<small>Os ${SEED.length} registros do CSV + agenda de Rocky, Rocky II e Soul (junta, não apaga)</small></span></button></div></div>`}
function bindSettings(api){$('tmdbKey').value=tmdbKey();
  $('keyTest').onclick=async()=>{const k=$('tmdbKey').value.trim();if(!k)return C.toast('Cole a chave primeiro.');C.toast('Testando…');try{const d=await tmdb('/search/multi',{query:'Matrix'},k);C.toast(d.results?'Chave válida ✓':'Resposta inesperada.')}catch(e){C.toast('Chave recusada ('+e.message+').')}};
  $('keySave').onclick=()=>{C.ls.set(KEY_TMDB,$('tmdbKey').value.trim());C.toast(tmdbKey()?'Chave salva. Buscas usarão o TMDB.':'Sem chave: buscas usarão o iTunes.');api.render()};
  $('keyDel').onclick=()=>{C.ls.set(KEY_TMDB,'');$('tmdbKey').value='';C.toast('Chave removida.');api.render()};
  $('restoreNotion').onclick=async()=>{const its=api.items;let add=0;for(const s of SEED){const n=normal(s);if(!its.some(x=>x.id===n.id||mkey(x)===mkey(n))){its.push(n);add++}}api.save();api.render();C.toast(add?add+' registros adicionados.':'Todos já estão no acervo.')}}
const mkey=m=>C.norm(m.title)+'|'+(m.release||'');
const fill_covers={label:'Completar pôsteres e dados',hint:'Busca no catálogo o que estiver faltando',none:'Todos já têm pôster e dados.',need:m=>!m.poster||!m.runtime||!m.directors.length,
  confirm:n=>`Buscar pôster, duração, diretor e outros campos vazios de ${n} itens no ${srcName()}? Nada que você preencheu é substituído.`,
  async run(m){try{const exp=C.norm(m.title),exp2=C.norm(m.original);let res=await searchCatalog(m.title);if(m.original&&!res.some(r=>C.norm(r.title)===exp))res=res.concat(await searchCatalog(m.original).catch(()=>[]));
    const ok=r=>[C.norm(r.title),C.norm(r.original)].some(v=>v&&(v===exp||v===exp2));const hit=res.find(r=>ok(r)&&(!m.release||r.release===m.release))||res.find(ok);if(!hit)return false;const d=await details(hit);let ch=false;
    for(const k of['poster','original','release','runtime','seasons','overview','language','country'])if(!m[k]&&d[k]){m[k]=d[k];ch=true}
    for(const k of['directors','genres'])if(!m[k].length&&d[k]?.length){m[k]=d[k];ch=true}if(!m.tmdbId&&d.tmdbId){m.tmdbId=d.tmdbId;m.tmdbType=d.tmdbType}return ch}catch{return false}}};

/* ---------- dados iniciais (Notion) ---------- */
const SEED=JSON.parse(document.getElementById('seed').textContent);

App.init({id:'muv',collection:'movies',otherCollection:'books',otherApp:'Libra',otherNounPl:'livros',storageKey:'muv_filmes_v1',version:'2.3.0',
  title:'Muv',libLabel:'Filmes',noun:'filme',Noun:'Filme',nounPl:'filmes',searchPlaceholder:'Título, diretor, gênero, tema…',
  libIcon:'<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 3v18M16 3v18M4 8h4M4 13h4M4 18h4M16 8h4M16 13h4M16 18h4"/></svg>',
  normal,seed:()=>SEED.map(normal),legacy,mkey,card,row,homeHTML,heroHTML,fichaHTML,actions,formHTML,fill,read,toCSV,fromCSV,settingsTop,settingsExtra,bindSettings,fill_covers,
  searchText:m=>[m.title,m.original,m.directors.join(' '),m.genres.join(' '),m.withWhom,m.where,m.tone.join(' '),m.themes.join(' '),m.highlights.join(' '),m.notes,(m.posts||[]).map(p=>p.text).join(' ')].join(' '),
  filters:[{k:'status',label:'Status',keyOf:m=>[m.status],dot,order:(a,b)=>STATUSES.indexOf(a)-STATUSES.indexOf(b)},
    {k:'rating',label:'Nota',keyOf:m=>[m.rating?'★ '+C.fmtRate(m.rating):'Sem nota'],order:(a,b)=>{const n=v=>v==='Sem nota'?-1:parseFloat(v.slice(2).replace(',','.'));return n(b)-n(a)}},
    {k:'type',label:'Tipo',keyOf:m=>[m.type||'Filme']},
    {k:'year',label:'Ano assistido',keyOf:m=>[m.watched?m.watched.slice(0,4):'Sem data'],order:(a,b)=>(a==='Sem data')-(b==='Sem data')||b.localeCompare(a)},
    {k:'genre',label:'Gênero',keyOf:m=>m.genres.length?m.genres:['Sem gênero']},
    {k:'with',label:'Com quem',keyOf:m=>[m.withWhom||'Não informado']},
    {k:'where',label:'Onde',keyOf:m=>[m.where||'Não informado']},
    {k:'tone',label:'Tom',keyOf:m=>m.tone.length?m.tone:['Sem tom']},
    {k:'flags',label:'Marcações',keyOf:m=>[m.favorite&&'Favorito',m.recommend&&'Recomendaria',m.wantRewatch&&'Gostaria de rever',m.rewatch&&'Revisto'].filter(Boolean).concat(m.favorite||m.recommend||m.wantRewatch||m.rewatch?[]:['Sem marcação'])}],
  sorts:[['watched','Assistidos recentes',(x,y)=>String(y.watched||y.planned||'').localeCompare(String(x.watched||x.planned||''))||String(y.added).localeCompare(String(x.added))],
    ['added','Adicionados recentes',(x,y)=>String(y.added).localeCompare(String(x.added))],['fav','Favoritos primeiro',(x,y)=>(y.favorite-x.favorite)||(y.recommend-x.recommend)||String(y.watched).localeCompare(String(x.watched))],
    ['rating','Maior nota',(x,y)=>(y.rating||0)-(x.rating||0)||String(y.watched).localeCompare(String(x.watched))],
    ['release','Lançamento',(x,y)=>(+y.release||0)-(+x.release||0)],['title','Título A–Z',(x,y)=>x.title.localeCompare(y.title,'pt-BR')]],
  save:()=>App.api.save()});

/* eventos do formulário */
$('cqBtn').onclick=runSearch;$('cq').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();runSearch()}});
$('cqRes').addEventListener('click',async e=>{const b=e.target.closest('.res');if(!b)return;const r=lastRes[b.dataset.i];$('cqRes').innerHTML='<div class="res-empty">Carregando dados…</div>';
  const d=await details(r);picked=d;$('f_title').value=d.title;setFixed(d);$('cqRes').innerHTML=`<div class="res-empty">✓ Dados fixos preenchidos pelo ${d.src==='tmdb'?'TMDB':'iTunes'}.</div>`});
$('f_status').addEventListener('change',syncStatus);$('f_type').addEventListener('change',syncType);$('f_poster').addEventListener('input',prev);$('f_prev').onerror=()=>$('f_prev').classList.add('hidden');
let paceWas='';$('f_pace').addEventListener('pointerdown',e=>{const i=e.target.closest('label')?.querySelector('input');paceWas=i&&i.checked?i.value:''});
$('f_pace').addEventListener('click',e=>{const i=e.target.closest('label')?.querySelector('input');if(i&&e.target===i&&paceWas===i.value){i.checked=false;paceWas=''}});
})();

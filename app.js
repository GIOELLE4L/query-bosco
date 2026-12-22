// Interfaccia SQL Practice: collega gli eventi UI agli endpoint locali e mostra i risultati.
const $ = s => document.querySelector(s);
const api = async (path, body) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), /\/api\/(ai|check)/.test(path) ? 120000 : 15000);
  try {
    const options = body ? {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)} : {};
    const res = await fetch(path, {...options,signal:controller.signal});
    const data = await res.json().catch(()=>({error:'Risposta non valida dal server.'}));
    if (!res.ok) throw new Error(data.error || 'Richiesta non riuscita.');
    return data;
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('Il server non ha risposto in tempo. Controlla che SQL Practice sia ancora in esecuzione e riprova.');
    throw error;
  } finally {
    clearTimeout(timeout);
  }
};
const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let catalog={categories:[],exercises:[],puzzles:[],databases:[]}, progress={hints:0,solvedExercises:[],solvedPuzzles:[]};
let selectedCategory='sql', selectedExercise=null, selectedPuzzle=null, activeDB='film', toastTimer, exerciseFilter='';
const selectedTopics=new Set();
const showToast = msg => {const t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),2800)};
const feedback = (el,msg,kind='')=>{el.textContent=msg;el.classList.add('feedback');el.classList.remove('success','error');if(kind)el.classList.add(kind)};
// Aggiorna i contatori e la barra di avanzamento condivisi tra esercizi e rompicapi.
function setProgress(p){progress=p;$('#hint-count').textContent=p.hints??0;$('#solved-count').textContent=p.solvedExercises?.length||0;$('#puzzle-count').textContent=p.solvedPuzzles?.length||0;let done=(p.solvedExercises?.length||0),total=catalog.exercises.length;$('#progress-label').textContent=`${done} di ${total} completati`;$('#progress-bar').style.width=`${total?Math.min(done/total*100,100):0}%`;exerciseChoices();puzzleChoices()}
function switchSection(name){if(name==='progress'){showToast(`Hai ${progress.hints||0} indizi · ${progress.solvedExercises?.length||0} esercizi · ${progress.solvedPuzzles?.length||0} rompicapi`);return}document.querySelectorAll('.section').forEach(x=>x.classList.toggle('active',x.id===`section-${name}`));document.querySelectorAll('.nav-link').forEach(x=>x.classList.toggle('active',x.dataset.section===name));window.scrollTo({top:0,behavior:'smooth'})}
function initNavigation(){document.querySelectorAll('[data-section]').forEach(b=>b.addEventListener('click',()=>switchSection(b.dataset.section)));$('#theme-toggle').onclick=()=>{document.body.classList.toggle('dark');localStorage.setItem('qb-theme',document.body.classList.contains('dark')?'dark':'light');$('#theme-toggle').textContent=document.body.classList.contains('dark')?'☀':'☾'};if(localStorage.getItem('qb-theme')==='dark'){document.body.classList.add('dark');$('#theme-toggle').textContent='☀'}$('#solution-dialog .dialog-close').onclick=()=>$('#solution-dialog').close();$('#solution-dialog').onclick=e=>{if(e.target===$('#solution-dialog'))$('#solution-dialog').close()}}
// Renderizza categorie e conteggi e mantiene selezionata la categoria attiva.
function categoryRender(){
  const counts=Object.fromEntries(catalog.categories.map(c=>[c.id,catalog.exercises.filter(e=>e.category===c.id).length]));
  $('#category-list').innerHTML=catalog.categories.map(c=>`<button class="category-button ${selectedCategory===c.id?'active':''}" data-cat="${esc(c.id)}">${esc(c.name)}<span>${counts[c.id]||0}</span></button>`).join('');
  const cat=catalog.categories.find(c=>c.id===selectedCategory);$('#exercise-category-title').textContent=cat?.name||'Esercizi';
  document.querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>{selectedCategory=b.dataset.cat;selectedExercise=null;categoryRender();exerciseChoices();$('#exercise-work').className='workbench empty-state';$('#exercise-work').innerHTML='<div class="empty-icon">⌁</div><h3>Scegli una traccia</h3><p>Seleziona un esercizio dalla lista per iniziare a lavorare.</p>'});
}
function exerciseChoices(){
  let es=catalog.exercises.filter(e=>e.category===selectedCategory),q=exerciseFilter.trim().toLowerCase();
  let visible=es.filter(e=>!q||`${e.title} ${e.prompt} ${e.source}`.toLowerCase().includes(q));
  $('#exercise-count-label').textContent=q?`${visible.length} di ${es.length} tracce`:`${es.length} tracce disponibili`;
  $('#exercise-list').innerHTML=visible.length?visible.map(e=>`<button class="exercise-choice ${selectedExercise?.id===e.id?'active':''} ${progress.solvedExercises?.includes(e.id)?'solved':''}" data-ex="${esc(e.id)}"><span class="choice-symbol">${e.mode==='sql'?'⌘':'✳'}</span><span class="choice-info"><strong>${esc(e.title)}${progress.solvedExercises?.includes(e.id)?' <b class="done-tag">✓ Fatto</b>':''}</strong><small>${esc(e.source||'Esercizio del corso')}</small></span><span class="choice-arrow" aria-hidden="true">↗</span></button>`).join(''):'<div class="no-exercises">Nessuna traccia corrisponde al filtro.</div>';
  document.querySelectorAll('[data-ex]').forEach(b=>b.onclick=()=>{selectedExercise=visible.find(e=>e.id===b.dataset.ex);exerciseChoices();renderWork(selectedExercise,'exercise-work','exercises')});
}
function puzzleChoices(){let ps=catalog.puzzles||[];$('#puzzle-list').innerHTML=ps.map(p=>`<button class="category-button ${selectedPuzzle?.id===p.id?'active':''} ${progress.solvedPuzzles?.includes(p.id)?'solved':''}" data-puzzle="${esc(p.id)}">${esc(p.title)} ${progress.solvedPuzzles?.includes(p.id)?'<b class="done-tag">✓ Fatto</b>':'<span>+2✦</span>'}</button>`).join('');document.querySelectorAll('[data-puzzle]').forEach(b=>b.onclick=()=>{selectedPuzzle=ps.find(p=>p.id===b.dataset.puzzle);puzzleChoices();renderWork(selectedPuzzle,'puzzle-work','puzzles')})}
// Disegna il banco di lavoro per una traccia SQL, teorica o investigativa.
function renderWork(item,target,section){
  const root=$('#'+target), isSQL=item.mode==='sql', editorId=`${target}-answer-editor`;
  root.className='workbench';
  const casePanel=section==='puzzles'&&item.story?`<section class="case-file"><div class="case-meta"><span>${esc(item.caseNumber||'FASCICOLO')}</span><span>${esc(item.difficulty||'')}</span></div><p class="case-story">${esc(item.story)}</p><h3>Linee d’indagine</h3><div class="case-objectives">${(item.objectives||[]).map((o,i)=>`<label class="case-check"><input type="checkbox" data-objective="${i}"><span>${esc(o)}</span></label>`).join('')}</div></section>`:'';
  root.innerHTML=`<div class="work-head"><div><span class="tag">${esc(section==='puzzles'?'FASCICOLO':item.category==='sql'?'SQL':item.category)}</span><h2>${esc(item.title)}</h2><span class="source">${esc(item.source||'Esercizio generato con AI')}</span></div><span class="tag">${esc(item.database||'teoria')}</span></div>${casePanel}<p class="work-prompt">${esc(item.prompt)}</p>${item.schema?`<div class="schema-box">${esc(item.schema)}</div>`:''}<label class="editor-label" for="${editorId}">${isSQL?(section==='puzzles'?'Query conclusiva':'La tua query SQL'):'Scrivi il tuo ragionamento'}<span>${isSQL?'Ctrl/Cmd + Invio per eseguire':''}</span></label><textarea id="${editorId}" class="${isSQL?'sql-editor':'theory-editor'}" placeholder="${isSQL?'SELECT ...':'Organizza qui i passaggi del tuo ragionamento…'}"></textarea><div class="work-actions">${isSQL?`<button class="button primary run-query">${section==='puzzles'?'Interroga database':'Esegui query'}</button><button class="button secondary check-query">${section==='puzzles'?'Verifica conclusione':'Verifica risultato'}</button>`:'<button class="button primary ai-check-theory">Verifica con IA</button><button class="button primary mark-theory">Ho completato il ragionamento</button>'}<button class="button secondary get-hint">✦ Chiedi un indizio</button><button class="button ghost show-solution">Mostra soluzione</button></div><div class="feedback work-feedback"></div>${isSQL?'<div class="output-area"><div class="output-title"><span>Risultato</span><span class="muted row-count"></span></div><div class="query-result"></div></div>':''}`;
  if(section==='puzzles'&&item.story){const key='qb-case-'+item.id;let marked=[];try{marked=JSON.parse(localStorage.getItem(key)||'[]')}catch{};root.querySelectorAll('[data-objective]').forEach((box,i)=>{box.checked=!!marked[i];box.onchange=()=>{marked[i]=box.checked;localStorage.setItem(key,JSON.stringify(marked))}})}
  const editor=root.querySelector(`#${editorId}`), fb=root.querySelector('.work-feedback');
  editor.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();root.querySelector('.run-query')?.click()}});
  root.querySelector('.get-hint').onclick=async()=>{try{const d=await api('/api/hint',{id:item.id});setProgress(d.progress);feedback(fb,`Indizio ${d.index}/${d.total}: ${d.hint}`,'success')}catch(e){feedback(fb,e.message,'error')}};
  root.querySelector('.show-solution').onclick=async()=>{try{const d=await api('/api/solution',{id:item.id});const mine=progress.solutions?.[item.id];$('#solution-sql').textContent=d.sql?(mine?`-- La tua soluzione\n${mine}\n\n-- Soluzione di riferimento\n${d.sql}`:d.sql):'Per questa traccia non c’è un’unica risposta SQL.';$('#solution-explanation').textContent=d.explanation||'';$('#solution-dialog').showModal()}catch(e){feedback(fb,e.message,'error')}};
  if(isSQL){editor.value=progress.solutions?.[item.id]||'';const schemaBox=root.querySelector('.schema-box');if(schemaBox&&item.database)showSchemaTables(schemaBox,item.schema,item.database);attachAutocomplete(editor,item.database);root.querySelector('.run-query').onclick=()=>runQuery(item,editor.value,root);root.querySelector('.check-query').onclick=()=>checkQuery(item,editor.value,section,root)}
  else root.querySelector('.ai-check-theory').onclick=async e=>{const button=e.currentTarget;if(!editor.value.trim()){feedback(fb,'Scrivi prima la tua risposta.','error');return}button.disabled=true;feedback(fb,'L’IA sta controllando la risposta…');try{const d=await api('/api/ai/check-theory',{id:item.id,answer:editor.value});setProgress(d.progress);feedback(fb,d.message,d.correct?'success':'error')}catch(err){feedback(fb,err.message,'error')}finally{button.disabled=false}};
  if(!isSQL)root.querySelector('.mark-theory').onclick=async()=>{if(editor.value.trim().length<15){feedback(fb,'Aggiungi qualche passaggio del tuo ragionamento prima di registrare l’autovalutazione.','error');return}try{const d=await api('/api/mark-theory',{id:item.id});setProgress(d.progress);feedback(fb,d.message+(d.awarded?' Hai guadagnato 1 indizio.':''),'success')}catch(e){feedback(fb,e.message,'error')}};
  if(item.database){activeDB=item.database;if(target==='exercise-work')$('#db-select').value=item.database;}
}
// Autocompletamento dell'editor SQL: parole chiave, tabelle e colonne del database.
const SQL_WORDS=['SELECT','DISTINCT','FROM','WHERE','JOIN','LEFT JOIN','INNER JOIN','ON','AS','AND','OR','NOT','IN','EXISTS','NOT EXISTS','BETWEEN','LIKE','IS NULL','IS NOT NULL','GROUP BY','HAVING','ORDER BY','ASC','DESC','LIMIT','UNION','UNION ALL','INTERSECT','EXCEPT','WITH','CASE','WHEN','THEN','ELSE','END','COUNT','SUM','AVG','MIN','MAX','YEAR','ROUND','COALESCE'];
function caretPosition(editor){
  const style=getComputedStyle(editor),mirror=document.createElement('div'),mark=document.createElement('span'),box=editor.getBoundingClientRect();
  ['boxSizing','width','paddingTop','paddingRight','paddingBottom','paddingLeft','borderTopWidth','borderRightWidth','borderBottomWidth','borderLeftWidth','borderStyle','fontFamily','fontSize','fontWeight','fontStyle','letterSpacing','lineHeight','textTransform','textIndent','tabSize','wordSpacing'].forEach(p=>mirror.style[p]=style[p]);
  Object.assign(mirror.style,{position:'absolute',visibility:'hidden',whiteSpace:'pre-wrap',overflowWrap:'break-word',top:'0',left:'0'});
  mirror.textContent=editor.value.slice(0,editor.selectionStart);mark.textContent='\u200b';mirror.appendChild(mark);document.body.appendChild(mirror);
  const pos={left:box.left+mark.offsetLeft-editor.scrollLeft,top:box.top+mark.offsetTop-editor.scrollTop,height:mark.offsetHeight};mirror.remove();return pos;
}
function attachAutocomplete(editor,database){
  document.querySelectorAll('.sql-suggest').forEach(x=>x.remove());
  const list=document.createElement('div');list.className='sql-suggest';list.setAttribute('role','listbox');list.hidden=true;document.body.appendChild(list);
  let tables=[],items=[],index=0,start=0;
  api('/api/db-info?name='+encodeURIComponent(database||activeDB)).then(d=>tables=d.tables).catch(()=>{});
  const close=()=>{list.hidden=true;items=[]};
  const draw=()=>{list.innerHTML=items.map((s,i)=>`<div class="sql-suggest-item${i===index?' active':''}" role="option" aria-selected="${i===index}" data-i="${i}"><span>${esc(s.text)}</span><small>${esc(s.kind)}</small></div>`).join('');list.querySelector('.active')?.scrollIntoView({block:'nearest'})};
  const accept=i=>{const s=items[i];if(!s)return;editor.focus();editor.setSelectionRange(start,editor.selectionStart);if(!document.execCommand('insertText',false,s.text))editor.setRangeText(s.text,start,editor.selectionEnd,'end');close()};
  const update=(forced=false)=>{
    const before=editor.value.slice(0,editor.selectionStart);
    // Niente suggerimenti dentro stringhe e commenti.
    const code=before.replace(/'[^']*'|--[^\n]*|\/\*[\s\S]*?\*\//g,' ');
    if(/'|--|\/\*/.test(code))return close();
    const word=before.match(/[A-Za-zÀ-ÿ_][\wÀ-ÿ]*$/)?.[0]||'',head=before.slice(0,before.length-word.length);
    const owner=head.match(/([A-Za-z_]\w*)\.$/)?.[1]?.toLowerCase(),afterFrom=/\b(from|join)\s+$/i.test(head);
    if(!word&&!owner&&!afterFrom&&!forced)return close();
    const column=(c,t)=>({text:c.name,kind:'colonna · '+t.name}),tableItems=tables.map(t=>({text:t.name,kind:'tabella'}));
    let pool;
    if(owner){
      const table=tables.find(t=>t.name.toLowerCase()===owner)||tables.find(t=>new RegExp('\\b'+t.name+'\\s+(as\\s+)?'+owner+'\\b','i').test(editor.value));
      pool=table?table.columns.map(c=>column(c,table)):[];
    }else if(afterFrom)pool=tableItems;
    else{
      // Prima le colonne delle tabelle già citate nella query.
      const used=t=>new RegExp('\\b'+t.name+'\\b','i').test(editor.value);
      pool=[...tables.filter(used).flatMap(t=>t.columns.map(c=>column(c,t))),...SQL_WORDS.map(w=>({text:w,kind:'SQL'})),...tableItems,...tables.filter(t=>!used(t)).flatMap(t=>t.columns.map(c=>column(c,t)))];
    }
    const typed=word.toLowerCase(),seen=new Set();
    items=pool.filter(s=>{const key=s.text.toLowerCase();if(!key.startsWith(typed)||seen.has(key))return false;seen.add(key);return true});
    // Se la parola è già completa, Invio deve andare a capo normalmente.
    if(!items.length||(!forced&&typed&&seen.has(typed)))return close();
    start=editor.selectionStart-word.length;index=0;list.hidden=false;draw();
    const pos=caretPosition(editor);
    list.style.left=Math.max(8,Math.min(pos.left,innerWidth-list.offsetWidth-8))+'px';
    const below=pos.top+pos.height+4;
    list.style.top=(below+list.offsetHeight>innerHeight?pos.top-list.offsetHeight-4:below)+'px';
  };
  editor.addEventListener('input',()=>update());
  editor.addEventListener('click',close);
  editor.addEventListener('blur',close);
  editor.addEventListener('scroll',close);
  addEventListener('scroll',e=>{if(e.target!==list)close()},{capture:true,passive:true});
  editor.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&e.code==='Space'){e.preventDefault();update(true);return}
    if(list.hidden)return;
    if(e.ctrlKey||e.metaKey||e.altKey){close();return}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();index=(index+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;draw()}
    else if(e.key==='Enter'||(e.key==='Tab'&&!e.shiftKey)){e.preventDefault();accept(index)}
    else if(e.key==='Escape'){e.preventDefault();close()}
    else if(['ArrowLeft','ArrowRight','Home','End','Tab'].includes(e.key))close();
  });
  list.addEventListener('mousedown',e=>e.preventDefault());
  list.addEventListener('click',e=>{const row=e.target.closest('[data-i]');if(row)accept(Number(row.dataset.i))});
}
// Etichette per chiave primaria (PK) e chiave esterna (FK) di una colonna.
function keyTags(table,name){const col=table.columns.find(c=>c.name.toLowerCase()===name.toLowerCase());if(!col)return '';const fk=(table.foreignKeys||[]).some(f=>f.toLowerCase()===col.name.toLowerCase());return (col.pk?' <b class="key-tag key-pk">PK</b>':'')+(fk?' <b class="key-tag key-fk">FK</b>':'')}
// Mostra lo schema sopra l'editor come tabelle separate, una per relazione.
async function showSchemaTables(box,schema,database){try{const d=await api('/api/db-info?name='+encodeURIComponent(database));
  const parts=schema.split('·').map(part=>{const m=part.trim().match(/^(\w+)\s*(?:\(([^)]*)\))?$/),table=m&&d.tables.find(t=>t.name.toLowerCase()===m[1].toLowerCase());return table?{table,columns:m[2]?m[2].split(',').map(c=>c.trim()):table.columns.map(c=>c.name)}:null});
  // Se qualche parte non è una tabella del database, resta il testo originale.
  if(parts.some(p=>!p))return;
  box.className='schema-tables';
  box.innerHTML=parts.map(({table,columns})=>`<table class="schema-table"><caption>${esc(table.name)}</caption><tbody>${columns.map(name=>{const col=table.columns.find(c=>c.name.toLowerCase()===name.toLowerCase());return `<tr><td>${esc(name)}</td><td>${esc(col?.type||'')}</td><td>${keyTags(table,name)}</td></tr>`}).join('')}</tbody></table>`).join('')}catch{}}
// Converte il risultato SQL in tabella HTML, escapando i valori mostrati.
function resultTable(data){if(!data.columns.length)return '<p class="muted">La query non ha prodotto colonne.</p>';return `<div class="table-wrap"><table><thead><tr>${data.columns.map(c=>`<th>${esc(c)}${data.table?keyTags(data.table,c):''}</th>`).join('')}</tr></thead><tbody>${data.rows.map(r=>`<tr>${r.map(v=>`<td>${esc(v===null?'NULL':v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${data.truncated?'<p class="muted">Visualizzate solo le prime 500 righe.</p>':''}`}
// Esegue la query nel database attivo e aggiorna tabella, conteggio e messaggio.
async function runQuery(item,sql,root){const out=root.querySelector('.query-result'),fb=root.querySelector('.work-feedback'),count=root.querySelector('.row-count');if(!sql.trim()){feedback(fb,'Scrivi prima una query SQL.','error');return}feedback(fb,'Esecuzione…');try{let db=item.database||activeDB;let d=await api('/api/query',{database:db,sql});out.innerHTML=resultTable(d);count.textContent=`${d.rows.length}${d.truncated?'+':''} righe`;feedback(fb,'Query eseguita in ambiente di sola lettura.','success')}catch(e){out.innerHTML='';count.textContent='';feedback(fb,e.message,'error')}}
// Confronta la query con la soluzione e aggiorna la ricompensa di avanzamento.
async function checkQuery(item,sql,section,root){const fb=root.querySelector('.work-feedback');if(!sql.trim()){const message='Scrivi prima una query SQL.';feedback(fb,message,'error');showToast(message);return}feedback(fb,'Confronto dei risultati…');try{let d=await api('/api/check',{id:item.id,database:item.database||activeDB,sql,section});setProgress(d.progress);feedback(fb,d.message,d.correct?'success':'error');showToast(d.message);fb.scrollIntoView({behavior:'smooth',block:'nearest'})}catch(e){feedback(fb,e.message,'error');showToast('Verifica non riuscita: '+e.message);fb.scrollIntoView({behavior:'smooth',block:'nearest'})}}
// Carica catalogo e database, poi aggiorna i selettori e le liste dell’interfaccia.
async function reloadDatabases(){catalog=await api('/api/catalog');const opts=catalog.databases.map(d=>`<option value="${esc(d)}">${esc(d)}</option>`).join('');['#db-select','#table-db-select','#ai-database'].forEach(s=>$(s).innerHTML=opts);if(!catalog.databases.includes(activeDB))activeDB=catalog.databases[0]||'';$('#db-select').value=activeDB;$('#table-db-select').value=activeDB;$('#ai-database').value=activeDB;refreshTableSelect();await loadDBInfo(activeDB);categoryRender();exerciseChoices();puzzleChoices()}
async function loadDBInfo(name){if(!name)return;try{const d=await api('/api/db-info?name='+encodeURIComponent(name));$('#db-details').innerHTML=d.tables.map(t=>`<details class="table-card"><summary>${esc(t.name)} <span class="muted">· ${t.columns.length} colonne</span></summary><div class="schema-box">${t.columns.map(c=>`${esc(c.name)}${keyTags(t,c.name)} ${esc(c.type)}${c.notnull?' · NOT NULL':''}`).join(' · ')}</div>${t.sample.length?resultTable({table:t,columns:t.columns.map(c=>c.name),rows:t.sample.map(r=>t.columns.map(c=>r[c.name]))}):'<p class="muted" style="padding:8px 12px">Tabella vuota</p>'}</details>`).join('')||'<p class="muted">Nessuna tabella: creane una qui accanto.</p>'}catch(e){$('#db-details').textContent=e.message}}
async function refreshTableSelect(){const s=$('#csv-table-select');if(!s)return;try{const info=await api('/api/db-info?name='+encodeURIComponent($('#table-db-select').value));s.innerHTML=info.tables.map(t=>`<option value="${esc(t.name)}">${esc(t.name)}</option>`).join('')}catch{s.innerHTML=''}}
async function loadProgress(){setProgress(await api('/api/progress'))}
// Gestisce creazione database/tabelle e importazione di file CSV.
async function setupDB(){ $('#db-select').onchange=async e=>{activeDB=e.target.value;$('#table-db-select').value=activeDB;await loadDBInfo(activeDB);await refreshTableSelect()};$('#table-db-select').onchange=refreshTableSelect;
  $('#create-db-form').onsubmit=async e=>{e.preventDefault();let name=new FormData(e.target).get('name');try{await api('/api/create-database',{name});await reloadDatabases();$('#db-feedback').textContent=`Database “${name}” creato.`;e.target.reset()}catch(err){$('#db-feedback').textContent=err.message}};
  $('#create-table-form').onsubmit=async e=>{e.preventDefault();try{const f=new FormData(e.target), raw=String(f.get('columns')).split('\n').map(x=>x.trim()).filter(Boolean),cols=raw.map(line=>{const [name,type='TEXT',...flags]=line.split(',').map(x=>x.trim());return{name,type:type.toUpperCase(),primaryKey:flags.some(x=>x.toUpperCase()==='PK'),notNull:flags.some(x=>x.toUpperCase()==='NOT NULL')}});let d=await api('/api/create-table',{database:$('#table-db-select').value,table:f.get('table'),columns:cols});$('#db-feedback').textContent='Tabella creata.';await loadDBInfo($('#table-db-select').value);await refreshTableSelect()}catch(err){$('#db-feedback').textContent=err.message}};
  $('#csv-form').onsubmit=async e=>{e.preventDefault();let file=$('#csv-file').files[0];if(!file)return;try{let content=await file.text();let d=await api('/api/import-csv',{database:$('#table-db-select').value,table:$('#csv-table-select').value,content});$('#db-feedback').textContent=`Importate ${d.rowsImported} righe.`;await loadDBInfo($('#table-db-select').value)}catch(err){$('#db-feedback').textContent=err.message}};
}
// Chiede al server locale i modelli esposti dall'endpoint OpenAI-compatible configurato.
async function models(){const status=$('#model-status');status.textContent='Controllo dei modelli disponibili…';try{const d=await api('/api/ai/models');status.textContent=d.models.length?`${d.models.length} modelli disponibili · scelta e tentativi automatici`:'Nessun modello compatibile trovato'}catch(e){status.textContent=e.message}}
// Calcola una corrispondenza semplice per trovare tracce nel catalogo locale.
function similarityScore(text,q){const words=q.toLowerCase().split(/[^a-zà-ÿ0-9]+/).filter(w=>w.length>2);return words.reduce((n,w)=>n+(text.toLowerCase().includes(w)?1:0),0)}
function localSearch(q){return catalog.exercises.concat(catalog.puzzles).map(e=>({...e,score:similarityScore([e.title,e.prompt,e.category,e.schema,e.source,e.solutionSQL,e.solutionText,(e.hints||[]).join(' '),(e.tags||[]).join(' ')].join(' '),q)})).filter(e=>e.score>0).sort((a,b)=>b.score-a.score).slice(0,5)}
function renderAiMatches(matches){$('#ai-results').innerHTML=matches.length?matches.map(e=>`<div class="ai-result"><h3>${esc(e.title)}</h3><p>${esc(e.prompt)}</p><button class="button secondary" data-open-ex="${esc(e.id)}">Apri esercizio</button></div>`).join(''):'<p class="muted">Nessuna corrispondenza nel catalogo.</p>';document.querySelectorAll('[data-open-ex]').forEach(b=>b.onclick=()=>{let e=catalog.exercises.find(x=>x.id===b.dataset.openEx);if(!e){let p=catalog.puzzles.find(x=>x.id===b.dataset.openEx);if(p){selectedPuzzle=p;puzzleChoices();renderWork(p,'puzzle-work','puzzles');switchSection('puzzles')}return}selectedCategory=e.category;categoryRender();exerciseChoices();selectedExercise=e;exerciseChoices();renderWork(e,'exercise-work','exercises');switchSection('exercises')})}
// Rimuove eventuali fence Markdown prima di leggere il JSON restituito dal modello.
function parseAIJSON(text){let t=text.replace(/^```(?:json)?\s*/i,'').replace(/```\s*$/,'').trim();return JSON.parse(t)}
// Prepara il prompt con esempi del catalogo e schema reale, senza inviare i record.
async function askAI(query,db,topics=[]){
  const details=await api('/api/db-info?name='+encodeURIComponent(db));
  const schema=details.tables.map(t=>`${t.name}(${t.columns.map(c=>c.name+' '+c.type).join(', ')})`).join('\n');
  const references=localSearch(query).slice(0,4).map(e=>({argomento:e.category,traccia:e.prompt,formato_soluzione:e.mode==='sql'?'query SQL e breve spiegazione':'risposta teorica breve'}));
  const prompt=`Sei un tutor universitario di Basi di Dati. Genera esercizi ORIGINALI che imitano lo stile sintetico delle tracce dell'eserciziario del corso, non copiare le tracce di esempio. La richiesta dell'allievo è: ${query}\n\nArgomenti scelti: ${topics.join(', ')||'deduci dalla richiesta'}\n\nEsempi di stile dal catalogo del corso:\n${JSON.stringify(references,null,2)}\n\nDatabase scelto: ${db}\nSchema reale disponibile:\n${schema}\n\nScegli un formato adatto all'argomento: per esercizi di interrogazione usa mode="sql" e scrivi una soluzione SQL SQLite eseguibile solo sulle tabelle e colonne sopra; per argomenti teorici usa mode="text" e fornisci una soluzione testuale breve ma completa. Non inventare nomi di tabelle o colonne. L'esercizio deve essere diverso dagli esempi, di difficoltà intermedia salvo richiesta diversa, avere una traccia chiara e 3 indizi progressivi. Restituisci SOLO JSON valido con questa forma: {"matches":[{"id":"id catalogo noto"}],"exercise":{"title":"...","prompt":"...","category":"sql|algebra|keys|synthesis|normalization|plans|design|transactions","mode":"sql|text","solutionSQL":"... solo per sql","solutionText":"...","hints":["...","...","..."]}}. Se trovi una corrispondenza davvero adatta usa matches; se la richiesta chiede una traccia nuova genera exercise e lascia matches vuoto.`;
  const d=await api('/api/ai/generate',{prompt});
  if(!d.text)throw Error('Il modello non ha restituito un contenuto leggibile.');
  const answer=parseAIJSON(d.text);answer._model=d.model;answer._attempted=d.attempted;return answer
}
// Combina la ricerca locale con la generazione remota quando un provider è configurato.
async function aiSearch(){
  const typed=$('#ai-prompt').value.trim(),db=$('#ai-database').value,topics=[...selectedTopics];
  if(!typed&&!topics.length){feedback($('#ai-feedback'),'Scegli almeno un argomento o scrivi cosa vuoi esercitare.','error');return}
  const q=[topics.length?'Argomenti scelti: '+topics.join(', '):'',typed?'Richiesta aggiuntiva: '+typed:''].filter(Boolean).join('\n');
  const button=$('#ai-search-button');button.disabled=true;feedback($('#ai-feedback'),'Cerco nel catalogo del corso…');
  let matches=localSearch(q);renderAiMatches(matches);
  if(matches.length)feedback($('#ai-feedback'),`Ho trovato ${matches.length} tracce utili nel catalogo.`, 'success');
  {
    try{const answer=await askAI(q,db,topics);const all=catalog.exercises.concat(catalog.puzzles);const found=(answer.matches||[]).map(m=>all.find(e=>e.id===m.id)).filter(Boolean);
      if(found.length){renderAiMatches(found);feedback($('#ai-feedback'),`L'AI (${answer._model}) ha selezionato tracce del corso pertinenti alla tua richiesta.`,'success')}
      else if(answer.exercise){const mode=answer.exercise.mode==='text'?'text':'sql';let category=catalog.categories.some(c=>c.id===answer.exercise.category)?answer.exercise.category:'sql';let schema='';if(mode==='sql')schema=(await api('/api/db-info?name='+encodeURIComponent(db))).tables.map(t=>t.name+'('+t.columns.map(c=>c.name).join(', ')+')').join(' · ');const e={id:'ai-'+Date.now().toString(36),category,title:answer.exercise.title||'Esercizio generato',source:'Traccia originale · stile eserciziario del corso',mode,database:mode==='sql'?db:null,prompt:answer.exercise.prompt,schema,solutionSQL:mode==='sql'?answer.exercise.solutionSQL:null,solutionText:answer.exercise.solutionText||'',hints:answer.exercise.hints||['Individua le informazioni e gli operatori richiesti.','Imposta i passaggi in ordine e controlla i vincoli.','Verifica che la risposta rispetti tutta la traccia.'],reward:1};if(!e.prompt||(mode==='sql'&&!e.solutionSQL)||(mode==='text'&&!e.solutionText))throw Error('Bozza incompleta: riprova con una richiesta più specifica.');renderGenerated(e);feedback($('#ai-feedback'),`Ho preparato una traccia nuova con ${answer._model} (modello disponibile n. ${answer._attempted}).`,'success')}
    }catch(e){feedback($('#ai-feedback'),`La ricerca nel catalogo resta disponibile. API AI: ${e.message}`,'error')}
  }
  button.disabled=false
}
// Mostra una traccia generata e consente di salvarla nel catalogo locale.
function renderGenerated(e){$('#ai-results').innerHTML=`<div class="ai-result"><h3>${esc(e.title)}</h3><p>${esc(e.prompt)}</p><div class="schema-box">${esc(e.schema)}</div><button id="open-generated" class="button secondary">Salva e apri nell’eserciziario</button> <button id="save-generated" class="button primary">Salva bozza</button></div>`;$('#open-generated').onclick=async()=>{try{await api('/api/save-exercise',{exercise:e});catalog.exercises.push(e);exerciseFilter='';$('#exercise-filter').value='';selectedCategory=e.category;categoryRender();exerciseChoices();selectedExercise=e;exerciseChoices();renderWork(e,'exercise-work','exercises');switchSection('exercises')}catch(err){feedback($('#ai-feedback'),err.message,'error')}};$('#save-generated').onclick=async()=>{try{await api('/api/save-exercise',{exercise:e});showToast('Bozza salvata nel catalogo locale.');await reloadDatabases()}catch(err){feedback($('#ai-feedback'),err.message,'error')}}}
function renderSelectedTopics(){document.querySelectorAll('[data-ai-topic]').forEach(b=>b.classList.toggle('selected',selectedTopics.has(b.dataset.aiTopic)));const host=$('#selected-topics');host.innerHTML=selectedTopics.size?[...selectedTopics].map(t=>`<button type="button" class="selected-topic" data-remove-topic="${esc(t)}">${esc(t)} <span aria-hidden="true">×</span></button>`).join(''):'<span class="composer-placeholder">Gli argomenti scelti appariranno qui</span>';host.querySelectorAll('[data-remove-topic]').forEach(b=>b.onclick=()=>{selectedTopics.delete(b.dataset.removeTopic);renderSelectedTopics()})}
function initAI(){$('#models-button').onclick=models;$('#ai-search-button').onclick=aiSearch;document.querySelectorAll('[data-ai-topic]').forEach(b=>b.onclick=()=>{const t=b.dataset.aiTopic;if(selectedTopics.has(t))selectedTopics.delete(t);else selectedTopics.add(t);renderSelectedTopics()});renderSelectedTopics();models();$('#ai-prompt').addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();aiSearch()}})}
// Avvia i componenti dell’interfaccia e carica catalogo e stato iniziale.
async function init(){initNavigation();setupDB();initAI();$('#exercise-filter').addEventListener('input',e=>{exerciseFilter=e.target.value;exerciseChoices()});$('#progress-open').onclick=()=>switchSection('progress');try{await reloadDatabases();await loadProgress();selectedExercise=catalog.exercises.find(e=>e.category===selectedCategory)||null;if(selectedExercise){exerciseChoices();renderWork(selectedExercise,'exercise-work','exercises')}}catch(e){showToast('Avvia il server locale per caricare il catalogo. '+e.message)}}
init();

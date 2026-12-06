import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm';
const recoveryLink=new URLSearchParams(location.hash.slice(1)).get('type')==='recovery';
const db=createClient('https://wrwyyuuqdunfjgmkvrfw.supabase.co','sb_publishable_WH3hIotWuZ71dif__4jfcw_FUEN8tor');
const $=id=>document.getElementById(id);
let assessment=null;
function status(s){$('status').textContent=s;}
async function run(fn){try{await fn();}catch(e){status(e.message||'Verbindung fehlgeschlagen.');}}
async function load(){
 if(recoveryMode){showRecovery();return;}
 const {data:{session}}=await db.auth.getSession();
 $('auth').hidden=!!session;$('portal').hidden=!session;
 document.body.classList.toggle('authenticated',!!session);if(!session){++profileSeq;ownProfilePanel.replaceChildren();ownProfilePanel.hidden=true;++personnelSeq;directoryPanel.replaceChildren();threadsPanel.replaceChildren();directoryPanel.hidden=true;threadsPanel.hidden=true;currentPeer=null;searchPanel.hidden=true;searchPanel.replaceChildren();unreadIds=new Set();accountPanel.hidden=true;accountForm.reset();opsPanel.hidden=true;opsPanel.replaceChildren();networkData=null;++requestNumber;nav.hidden=true;net.hidden=true;$('netPosts').replaceChildren();$('netBody').value='';return;}
 const {data,error}=await db.from('characters').select('id,pseudonym,clearance').order('created_at');if(error)throw error;
 $('records').hidden=!data.length;$('characters').replaceChildren();
 for(const c of data){const o=document.createElement('option');o.value=c.id;o.textContent=c.pseudonym+' // '+c.clearance.toUpperCase();$('characters').append(o);}
 if(data.length){await openCharacter();}else{networkData=null;assessment=null;$('assessment').hidden=true;$('questions').replaceChildren();$('response').value='';setMenu('invite',false,'applicant');}
}
async function openCharacter(){
 const requested=$('characters').value;net.hidden=true;$('netPosts').replaceChildren();
 const id=$('characters').value;
 const {data,error}=await db.from('assessments').select('*').eq('character_id',id).single();if(error)throw error;if(requested!==$('characters').value)return;assessment=data;
 $('clearance').textContent='STATUS // '+data.status.toUpperCase();
 $('assessment').hidden=false;$('questions').replaceChildren();
 const editable=['draft','returned'].includes(data.status);
 for(const [i,q] of data.questions.entries()){const l=document.createElement('label');l.textContent=q;l.htmlFor='q'+i;const t=document.createElement('textarea');t.id='q'+i;t.maxLength=4000;t.value=data.answers[q]||'';t.disabled=!editable;$('questions').append(l,t);}
 $('challenge').textContent=data.challenge||'';$('response').value=data.challenge_response||'';$('response').disabled=!editable;$('save').hidden=!editable;$('submit').hidden=!editable;await loadNetwork(true);
}
$('login').addEventListener('submit',e=>{e.preventDefault();run(async()=>{const {error}=await db.auth.signInWithPassword({email:$('email').value,password:$('password').value});if(error)throw error;$('password').value='';status('Identität bestätigt.');await load();});});
const signup=document.createElement('form');signup.hidden=true;signup.innerHTML='<h2>RECRUITMENT // REGISTRIERUNG</h2><label for="signupCode">Identifikationsschlüssel</label><input id="signupCode" required minlength="32" maxlength="128" autocomplete="off" spellcheck="false"><label for="signupName">Name des Charakters</label><input id="signupName" required maxlength="120"><label for="signupEmail">E-Mail (OOC)</label><input id="signupEmail" type="email" required autocomplete="email"><label for="signupPassword">Passwort</label><input id="signupPassword" type="password" required minlength="12" autocomplete="new-password"><label for="signupConfirm">Passwort bestätigen</label><input id="signupConfirm" type="password" required minlength="12" autocomplete="new-password"><button>Konto mit Einladung anlegen</button><button type="button" id="signupCancel" class="secondary">Zurück zur Anmeldung</button>';
$('auth').append(signup);
$('register').onclick=()=>{$('signupEmail').value=$('email').value;$('password').value='';$('login').hidden=true;signup.hidden=false;$('signupCode').focus();};
$('signupCancel').onclick=()=>{signup.reset();signup.hidden=true;$('login').hidden=false;};
signup.onsubmit=e=>{e.preventDefault();const button=signup.querySelector('button');if(button.disabled)return;run(async()=>{button.disabled=true;try{const password=$('signupPassword').value;if(password!==$('signupConfirm').value)throw Error('Die Passwörter stimmen nicht überein.');if(new TextEncoder().encode(password).length>72)throw Error('Passwort zu lang.');const {data,error}=await db.auth.signUp({email:$('signupEmail').value.trim(),password,options:{emailRedirectTo:location.origin+'/',data:{invitation_code:$('signupCode').value.trim(),character_name:$('signupName').value.trim()}}});if(error)throw Error('Registrierung fehlgeschlagen. Prüfen Sie den Einladungsschlüssel, die E-Mail-Adresse und die Kontenkapazität.');signup.reset();signup.hidden=true;$('login').hidden=false;status(data.session?'Konto erstellt.':'Bitte bestätigen Sie Ihre E-Mail-Adresse und melden Sie sich an.');await load();}finally{button.disabled=false;}});};
$('access').addEventListener('submit',e=>{e.preventDefault();run(async()=>{const {error}=await db.rpc('redeem_invitation',{p_code:$('key').value.trim(),p_name:$('name').value.trim()});if(error){status('Identifikation fehlgeschlagen. Prüfen Sie Ihren Zugangsschlüssel.');return;}$('key').value='';$('name').value='';await load();status('Identifikation bestätigt. Ihr Assessment wurde freigegeben.');});});
$('characters').onchange=()=>{networkData=null;net.hidden=true;$('netPosts').replaceChildren();run(openCharacter);};
async function save(submit){if(!assessment)return;const answers=Object.fromEntries(assessment.questions.map((q,i)=>[q,$('q'+i).value]));const {error}=await db.rpc('submit_assessment',{p_id:assessment.id,p_answers:answers,p_response:$('response').value,p_submit:submit});if(error)throw error;await openCharacter();status(submit?'Bewerbung eingereicht. Evaluation ausstehend.':'Antworten gespeichert.');}
$('save').onclick=()=>run(()=>save(false));$('assessment').onsubmit=e=>{e.preventDefault();run(()=>save(true));};
$('logout').onclick=()=>run(async()=>{const {error}=await db.auth.signOut();if(error)throw error;assessment=null;$('questions').replaceChildren();$('response').value='';$('key').value='';$('name').value='';await load();status('Verbindung getrennt.');});

const net=document.createElement('section');net.hidden=true;net.innerHTML='<h2>INTERNAL NETWORK</h2><button type="button" id="netRefresh">Aktualisieren</button><div id="netPosts"></div><form id="netForm"><label for="netBody">Beitrag verfassen</label><textarea id="netBody" maxlength="10000" required></textarea><button>Übermitteln</button></form>';
$('records').append(net);
async function netRpc(action,extra={}){const r=await db.rpc('network_action',{p_action:action,p_data:{character:$('characters').value,...extra}});if(r.error)throw r.error;return r.data;}
let active='assessment', networkData=null;
const nav=document.createElement('nav');nav.setAttribute('aria-label','Ingame Navigation');nav.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin:20px 0';nav.hidden=true;
$('portal').prepend(nav);
const identityLabel=$('records').querySelector('label[for="characters"]');
$('portal').insertBefore(identityLabel,nav);
$('portal').insertBefore($('characters'),nav);
function setMenu(which,hasCharacter,clearance){
 nav.hidden=false;identityLabel.hidden=true;$('characters').hidden=true;
 const items=hasCharacter?[]:[['invite','Bewerbung']];
 if(hasCharacter){items.unshift(['assessment','Aufnahmeakte'],['message','Postfach']);if(clearance!=='applicant')items.splice(2,0,['directive','Direktiven'],['forum','Anwärterforum'],['operations','Fallakten']);if(['observer','custodian','archivist','axiom'].includes(clearance))items.push(['archive','Zentralarchiv']);}
 if(hasCharacter&&['observer','custodian','archivist','axiom'].includes(clearance))items.push(['directory','Mitglieder']);if(hasCharacter)items.push(['profile','Meine Personalakte'],['search','Suche']);items.push(['account','Kontoeinstellungen']);active=items.some(([id])=>id===which)?which:items[0][0];
 nav.replaceChildren();
 for(const [id,title] of items){const b=document.createElement('button');b.type='button';b.textContent=id==='message'&&unreadIds.size?title+' ('+unreadIds.size+')':title;b.style.cssText='width:auto;flex:0 1 auto;margin:0;padding:10px 12px';b.setAttribute('aria-current',id===active?'page':'false');if(id===active){b.style.background='#52504b';b.style.borderColor='#bcb4a2';}b.onclick=()=>{setMenu(id,hasCharacter,clearance);if(['operations','archive'].includes(id))run(loadOperations);if(id==='search')run(loadSearch);if(id==='message'){currentPeer=null;run(loadThreads);}if(id==='directory')run(loadDirectory);if(id==='profile')run(loadOwnProfile);};nav.append(b);}
 $('access').hidden=active!=='invite';$('records').hidden=!hasCharacter||active==='invite'||active==='account';searchPanel.hidden=active!=='search';accountPanel.hidden=active!=='account';if(active!=='account')accountForm.reset();$('assessment').hidden=active!=='assessment';$('clearance').hidden=active==='invite';net.hidden=!['directive','forum'].includes(active);ownProfilePanel.hidden=active!=='profile';directoryPanel.hidden=active!=='directory';threadsPanel.hidden=active!=='message';$('netForm').hidden=active!=='forum';opsPanel.hidden=!['operations','archive'].includes(active);renderNetwork();
}
function renderNetwork(){
 $('netPosts').replaceChildren();if(!networkData||!['directive','forum'].includes(active))return;
 const heading=document.createElement('h2');heading.textContent={message:'Persönliches Postfach',directive:'Direktiven',forum:'Anwärterforum'}[active];$('netPosts').append(heading);
 const posts=networkData.posts.filter(p=>p.kind===active);if(!posts.length){const p=document.createElement('p');p.textContent='Keine Einträge.';$('netPosts').append(p);}
 for(const p of posts){const article=document.createElement('article');article.style.cssText='border-top:1px solid #444;padding:12px 0;overflow-wrap:anywhere';const title=document.createElement('small');title.textContent=p.author_name+' // '+new Date(p.created_at).toLocaleString('de-DE');const body=document.createElement('p');body.style.whiteSpace='pre-wrap';body.textContent=p.body;article.append(title,body);if(active==='message'&&unreadIds.has(p.id)){const badge=opEl('strong','UNGelesen',article);badge.textContent='UNGELESEN';badge.style.color='#d8b394';opButton('Als gelesen markieren',article,async()=>{await maintenance('mark_read',{ids:[p.id]});await loadNetwork();});}$('netPosts').append(article);}
}
let requestNumber=0;
async function loadNetwork(reset=false){const seq=++requestNumber;const id=$('characters').value;const [d,unread]=await Promise.all([netRpc('read'),maintenance('unread')]);if(seq!==requestNumber||id!==$('characters').value||$('portal').hidden)return;networkData=d;unreadIds=new Set(unread);if(reset)$('netBody').value='';setMenu(reset?'assessment':active,true,d.clearance);}
$('netRefresh').onclick=()=>run(loadNetwork);$('netForm').onsubmit=e=>{e.preventDefault();run(async()=>{await netRpc('post',{body:$('netBody').value});$('netBody').value='';await loadNetwork();status('Beitrag übermittelt.');});};


const opsPanel=document.createElement('section');opsPanel.hidden=true;$('records').append(opsPanel);
function opEl(tag,value,parent){const n=document.createElement(tag);if(value!==null)n.textContent=value;if(parent)parent.append(n);return n;}
function opButton(label,parent,fn){const b=opEl('button',label,parent);b.type='button';b.onclick=()=>run(fn);return b;}
function opText(body,parent){const p=opEl('p',body,parent);p.style.whiteSpace='pre-wrap';p.style.overflowWrap='anywhere';return p;}
async function opRpc(action,data={}){const r=await db.rpc('operations_action',{p_action:action,p_data:{character:$('characters').value,...data}});if(r.error)throw r.error;return r.data;}
let opsSeq=0;
async function loadOperations(){const seq=++opsSeq,view=active,identity=$('characters').value;opsPanel.replaceChildren();opEl('p','Synchronisiere Akten …',opsPanel);const d=await opRpc('read');if(seq!==opsSeq||view!==active||identity!==$('characters').value||$('portal').hidden)return;opsPanel.replaceChildren();opEl('h2',view==='operations'?'OPERATIONS // FALLAKTEN':'ARCHIVES // ZENTRALARCHIV',opsPanel);opButton('Aktualisieren',opsPanel,loadOperations);
if(view==='operations'){if(!d.operations.length)opEl('p','Keine Fallakten freigegeben.',opsPanel);for(const o of d.operations){const card=opEl('details',null,opsPanel);card.style.cssText='border-top:1px solid #444;padding:14px 0';card.dataset.recordId=o.id;opEl('summary',o.reference+' // '+o.title+' // '+o.status.toUpperCase(),card);opEl('small','CLEARANCE '+o.min_level,card);opEl('h2','Briefing',card);opText(o.briefing,card);opEl('h2','Dokumente',card);if(!o.documents.length)opEl('p','Keine Dokumente freigegeben.',card);for(const doc of o.documents){const detail=opEl('details',null,card);opEl('summary',doc.title,detail);opText(doc.body,detail);evidencePanel(detail,{document:doc.id});}opEl('h2','Ermittlungsprotokoll',card);for(const r of o.reports){opEl('small',r.author+' // '+new Date(r.created_at).toLocaleString('de-DE'),card);opText(r.body,card);}if(o.actual_open??(o.status==='open')){const form=opEl('form',null,card);const t=opEl('textarea',null,form);t.required=true;t.maxLength=30000;t.setAttribute('aria-label','Ermittlungsbericht');opEl('button','Bericht einreichen',form);form.onsubmit=e=>{e.preventDefault();run(async()=>{await opRpc('report',{id:o.id,body:t.value});await loadOperations();status('Bericht übermittelt.');});};}}}
else{const search=opEl('input',null,opsPanel);search.placeholder='Archiv durchsuchen';search.setAttribute('aria-label','Archiv durchsuchen');const list=opEl('div',null,opsPanel);function draw(){list.replaceChildren();const term=search.value.toLowerCase();const entries=d.archive.filter(e=>(e.category+' '+e.title+' '+e.body).toLowerCase().includes(term));if(!entries.length)opEl('p','Keine freigegebenen Einträge.',list);for(const e of entries){const card=opEl('details',null,list);card.dataset.recordId=e.id;opEl('summary',e.category+' // '+e.title,card);opEl('small','CLEARANCE '+e.min_level,card);opText(e.body,card);evidencePanel(card,{entry:e.id});}}search.oninput=draw;draw();}}

async function evidenceRpc(action,data){const r=await db.rpc('evidence_action',{p_action:action,p_data:data});if(r.error)throw r.error;return r.data;}
const evidenceBucket=db.storage.from('nullaxiom-evidence');
async function downloadEvidence(file){const r=await evidenceBucket.download(file.id);if(r.error)throw r.error;const url=URL.createObjectURL(r.data);const link=document.createElement('a');link.href=url;link.download=file.filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}

function evidencePanel(parent,target){const area=opEl('section',null,parent);let loaded=false;opButton('Dateianhänge anzeigen',area,async()=>{if(loaded)return;const files=await evidenceRpc('list',target);loaded=true;if(!files.length)opEl('p','Keine Dateianhänge.',area);for(const file of files){const row=opEl('div',null,area);opEl('small',file.filename+' // '+Math.ceil(file.size_bytes/1024)+' KB',row);opButton('Datei herunterladen',row,()=>downloadEvidence(file));if(file.mime.startsWith('image/')||file.mime.startsWith('audio/')||file.mime==='application/pdf'){
 let media=null,previewUrl=null,loading=false;
 const previewButton=opButton('Vorschau',row,async()=>{
  if(loading)return;
  if(media){if(media.tagName==='AUDIO')media.pause();media.remove();media=null;URL.revokeObjectURL(previewUrl);previewUrl=null;previewButton.textContent='Vorschau';previewButton.setAttribute('aria-expanded','false');return;}
  loading=true;previewButton.disabled=true;previewButton.textContent='Vorschau wird geladen …';
  try{const r=await evidenceBucket.download(file.id);if(r.error)throw r.error;if(!row.isConnected)return;
   previewUrl=URL.createObjectURL(file.mime==='application/pdf'?new Blob([r.data],{type:'application/pdf'}):r.data);media=document.createElement(file.mime==='application/pdf'?'iframe':file.mime.startsWith('image/')?'img':'audio');media.src=previewUrl;media.style.cssText='display:block;max-width:100%;margin-top:12px';media.alt=file.filename;media.controls=true;if(file.mime==='application/pdf'){media.title=file.filename;media.style.width='100%';media.style.height='min(75vh,760px)';media.style.border='1px solid #444';}row.append(media);
   const currentUrl=previewUrl;const currentMedia=media;const observer=new MutationObserver(()=>{if(!currentMedia.isConnected){URL.revokeObjectURL(currentUrl);observer.disconnect();}});observer.observe(document.body,{childList:true,subtree:true});
   previewButton.setAttribute('aria-expanded','true');
  }finally{loading=false;previewButton.disabled=false;previewButton.textContent=media?'Vorschau schließen':'Vorschau';}
 });previewButton.setAttribute('aria-expanded','false');
}}});}


function passwordForm(parent){
 const form=document.createElement('form');parent.append(form);const fields=[];
 for(const [label,auto] of [['Aktuelles Passwort','current-password'],['Neues Passwort','new-password'],['Neues Passwort bestätigen','new-password']]){const l=document.createElement('label');l.textContent=label;const i=document.createElement('input');i.type='password';i.autocomplete=auto;i.required=true;if(auto==='new-password'){i.minLength=12;i.maxLength=72;}l.append(i);form.append(l);fields.push(i);}
 const b=document.createElement('button');b.textContent='Passwort ändern';form.append(b);
 form.onsubmit=e=>{e.preventDefault();if(b.disabled)return;run(async()=>{b.disabled=true;try{const [current,next,confirm]=fields.map(i=>i.value);if(next!==confirm)throw Error('Die neuen Passwörter stimmen nicht überein.');if(next===current)throw Error('Bitte ein anderes Passwort wählen.');if(new TextEncoder().encode(next).length>72)throw Error('Das neue Passwort darf maximal 72 UTF-8-Bytes umfassen.');const {data:{user},error:ue}=await db.auth.getUser();if(ue||!user?.email)throw Error('Bitte erneut anmelden.');const {data,error}=await db.auth.signInWithPassword({email:user.email,password:current});if(error||data.user?.id!==user.id)throw Error('Das aktuelle Passwort konnte nicht bestätigt werden.');const r=await db.auth.updateUser({password:next});if(r.error)throw r.error;form.reset();status('Passwort erfolgreich geändert.');}finally{b.disabled=false;fields[0].value='';}});};
 return form;
}

const accountPanel=document.createElement('section');accountPanel.hidden=true;const accountTitle=document.createElement('h2');accountTitle.textContent='Kontoeinstellungen (OOC)';accountPanel.append(accountTitle);const accountForm=passwordForm(accountPanel);$('portal').insertBefore(accountPanel,$('logout'));

let unreadIds=new Set();
async function maintenance(action,data={}){const r=await db.rpc('maintenance_action',{p_action:action,p_data:{character:$('characters').value,...data}});if(r.error)throw r.error;return r.data;}
const searchPanel=document.createElement('section');searchPanel.hidden=true;$('records').append(searchPanel);
let searchSeq=0;
async function loadSearch(){const seq=++searchSeq,identity=$('characters').value;searchPanel.replaceChildren();opEl('h2','INTELLIGENCE // SUCHE',searchPanel);const loading=opEl('p','Freigegebene Inhalte werden geladen …',searchPanel);
const network=await netRpc('read');const records=network.clearance==='applicant'?{operations:[],archive:[]}:await opRpc('read');if(seq!==searchSeq||identity!==$('characters').value||active!=='search'||$('portal').hidden)return;loading.remove();
const index=[];for(const o of records.operations){index.push({kind:'Fallakte',title:o.reference+' // '+o.title,body:o.briefing});for(const d of o.documents)index.push({kind:'Dokument',title:o.reference+' // '+d.title,body:d.body});for(const r of o.reports)index.push({kind:'Ermittlungsbericht',title:o.reference+' // '+r.author,body:r.body});}
for(const a of records.archive)index.push({kind:'Zentralarchiv',title:a.category+' // '+a.title,body:a.body});for(const p of network.posts.filter(p=>p.kind!=='message'))index.push({kind:{message:'Postfach',forum:'Forum',directive:'Direktive'}[p.kind]||p.kind,title:p.author_name+' // '+new Date(p.created_at).toLocaleString('de-DE'),body:p.body});
const messages=await personnel('threads');if(seq!==searchSeq||identity!==$('characters').value||active!=='search'||$('portal').hidden)return;for(const m of messages)index.push({kind:'Postfach',title:m.author+' // '+new Date(m.created_at).toLocaleString('de-DE'),body:m.body});const input=opEl('input',null,searchPanel);input.type='search';input.placeholder='Suchbegriff eingeben';input.setAttribute('aria-label','Globale Suche');const results=opEl('div',null,searchPanel);function draw(){results.replaceChildren();const term=input.value.trim().toLocaleLowerCase('de-DE');if(!term){opEl('p','Suche in allen aktuell zugänglichen Fallakten, Dokumenten, Berichten, Archiv- und Netzwerkbeiträgen.',results);return;}const matches=index.filter(x=>(x.kind+' '+x.title+' '+x.body).toLocaleLowerCase('de-DE').includes(term));opEl('p',matches.length+' Treffer',results);for(const x of matches){const d=opEl('details',null,results);opEl('summary',x.kind+' // '+x.title,d);opText(x.body,d);}}input.oninput=draw;draw();}
let recoveryMode=recoveryLink;
const resetRequest=document.createElement('form');resetRequest.hidden=true;resetRequest.innerHTML='<h2>Passwort vergessen</h2><label>E-Mail-Adresse<input type="email" required autocomplete="email"></label><button>Wiederherstellungslink anfordern</button><button type="button" class="secondary">Zurück</button>';$('auth').append(resetRequest);
const forgot=opButton('Passwort vergessen', $('login'), async()=>{resetRequest.querySelector('input').value=$('email').value;$('login').hidden=true;signup.hidden=true;resetRequest.hidden=false;});forgot.className='secondary';
resetRequest.querySelector('button[type="button"]').onclick=()=>{resetRequest.reset();resetRequest.hidden=true;$('login').hidden=false;};
resetRequest.onsubmit=e=>{e.preventDefault();run(async()=>{const email=resetRequest.querySelector('input').value.trim();const r=await db.auth.resetPasswordForEmail(email,{redirectTo:location.origin+'/'});if(r.error)throw r.error;resetRequest.reset();resetRequest.hidden=true;$('login').hidden=false;status('Sofern ein Konto existiert, wurde ein Wiederherstellungslink angefordert.');});};
const recoveryForm=document.createElement('form');recoveryForm.hidden=true;recoveryForm.innerHTML='<h2>Neues Passwort festlegen</h2><label>Neues Passwort<input type="password" minlength="12" maxlength="72" required autocomplete="new-password"></label><label>Passwort bestätigen<input type="password" minlength="12" maxlength="72" required autocomplete="new-password"></label><button>Passwort speichern</button><button type="button" class="secondary">Abbrechen</button>';$('auth').append(recoveryForm);
function showRecovery(){$('auth').hidden=false;$('portal').hidden=true;$('login').hidden=true;signup.hidden=true;resetRequest.hidden=true;recoveryForm.hidden=false;}
async function endRecovery(){await db.auth.signOut({scope:'local'});recoveryMode=false;recoveryForm.reset();recoveryForm.hidden=true;$('login').hidden=false;await load();}
recoveryForm.querySelector('button[type="button"]').onclick=()=>run(endRecovery);
recoveryForm.onsubmit=e=>{e.preventDefault();run(async()=>{const [a,b]=Array.from(recoveryForm.querySelectorAll('input'),i=>i.value);if(a!==b)throw Error('Die Passwörter stimmen nicht überein.');if(new TextEncoder().encode(a).length>72)throw Error('Passwort zu lang.');const {data:{session}}=await db.auth.getSession();if(!session)throw Error('Wiederherstellungslink ungültig oder abgelaufen.');const r=await db.auth.updateUser({password:a});if(r.error)throw r.error;await endRecovery();status('Passwort geändert. Bitte erneut anmelden.');});};
db.auth.onAuthStateChange(event=>{if(event==='PASSWORD_RECOVERY'){recoveryMode=true;showRecovery();}});

const directoryPanel=opEl('section',null,$('records'));directoryPanel.hidden=true;
const threadsPanel=opEl('section',null,$('records'));threadsPanel.hidden=true;
let personnelSeq=0,currentPeer=null;
async function personnel(action,data={}){const r=await db.rpc('personnel_action',{p_action:action,p_data:{character:$('characters').value,...data}});if(r.error)throw r.error;return r.data;}
function stillHere(seq,id,view){return seq===personnelSeq&&id===$('characters').value&&active===view&&!$('portal').hidden;}
async function loadDirectory(){const seq=++personnelSeq,id=$('characters').value;directoryPanel.replaceChildren();opEl('h2','PERSONNEL // MITGLIEDER',directoryPanel);const rows=await personnel('directory');if(!stillHere(seq,id,'directory'))return;opButton('Aktualisieren',directoryPanel,loadDirectory);const search=opEl('input',null,directoryPanel);search.type='search';search.placeholder='Pseudonym suchen';search.setAttribute('aria-label','Mitglieder suchen');const list=opEl('div',null,directoryPanel);function draw(){list.replaceChildren();for(const m of rows.filter(x=>x.pseudonym.toLowerCase().includes(search.value.trim().toLowerCase()))){const card=opEl('article',null,list);card.style.cssText='border-top:1px solid #444;padding:12px 0';opEl('h3',m.pseudonym,card);opEl('small',m.clearance.toUpperCase()+' // '+m.lifecycle.toUpperCase(),card);const profileArea=opEl('div',null,card);opButton('Personalakte öffnen',card,()=>renderProfile(m.id,profileArea));if(m.lifecycle==='active')opButton('Nachricht verfassen',card,async()=>{currentPeer=m.id;setMenu('message',true,networkData.clearance);await loadThreads();});}}search.oninput=draw;draw();}
async function loadThreads(){const seq=++personnelSeq,id=$('characters').value;threadsPanel.replaceChildren();opEl('h2','COMMUNICATION // POSTFACH',threadsPanel);
const [messages,directory]=await Promise.all([personnel('threads'),personnel('directory')]);if(!stillHere(seq,id,'message'))return;
unreadIds=new Set(messages.filter(m=>m.unread).map(m=>m.id));setMenu('message',true,networkData.clearance);
opButton('Aktualisieren',threadsPanel,loadThreads);
const peers=new Map();for(const m of messages){if(!peers.has(m.peer))peers.set(m.peer,{id:m.peer,alias:m.peer_alias,active:m.peer_active,messages:[]});peers.get(m.peer).messages.push(m);}
for(const d of directory.filter(x=>x.lifecycle==='active'))if(!peers.has(d.id))peers.set(d.id,{id:d.id,alias:d.pseudonym,active:true,messages:[]});
const ordered=[...peers.values()].sort((a,b)=>(b.messages.at(-1)?.created_at||'').localeCompare(a.messages.at(-1)?.created_at||''));
const contacts=opEl('div',null,threadsPanel);for(const peer of ordered.filter(p=>p.messages.length)){const n=peer.messages.filter(m=>m.unread).length;opButton(peer.alias+(n?' // '+n+' UNGELESEN':''),contacts,async()=>{currentPeer=peer.id;await loadThreads();});}
if(!messages.length)opEl('p','Keine Nachrichten vorhanden.',contacts);
if(directory.some(x=>x.lifecycle==='active')){const select=opEl('select',null,threadsPanel);select.setAttribute('aria-label','Neuen Empfänger auswählen');const placeholder=opEl('option','Neues Gespräch beginnen …',select);placeholder.value='';for(const d of directory.filter(x=>x.lifecycle==='active')){const o=opEl('option',d.pseudonym,select);o.value=d.id;}select.onchange=()=>{if(select.value){currentPeer=select.value;run(loadThreads);}};}
const peer=peers.get(currentPeer);if(!peer)return;const card=opEl('section',null,threadsPanel);opEl('h2',peer.alias,card);for(const m of peer.messages){const item=opEl('article',null,card);item.style.cssText='border-top:1px solid #444;padding:12px 0;'+(m.outgoing?'margin-left:12%':'margin-right:12%');opEl('small',m.author+' // '+new Date(m.created_at).toLocaleString('de-DE')+(m.unread?' // UNGELESEN':''),item);opText(m.body,item);}
const unread=peer.messages.filter(m=>m.unread).map(m=>m.id);if(unread.length)opButton('Gespräch als gelesen markieren',card,async()=>{await maintenance('mark_read',{ids:unread});await loadThreads();});
const canSend=peer.active&&(directory.some(x=>x.id===peer.id&&x.lifecycle==='active')||peer.messages.some(m=>!m.outgoing));
if(canSend){const form=opEl('form',null,card);const t=opEl('textarea',null,form);t.required=true;t.maxLength=10000;t.placeholder='Nachricht verfassen …';t.setAttribute('aria-label','Nachricht verfassen');const b=opEl('button','Nachricht senden',form);form.onsubmit=e=>{e.preventDefault();if(b.disabled)return;run(async()=>{b.disabled=true;try{await personnel('send',{peer:peer.id,body:t.value});await loadThreads();status('Nachricht übermittelt.');}finally{b.disabled=false;}});};}else opEl('p','Keine Schreibberechtigung oder Identität inaktiv.',card);
}

const ownProfilePanel=opEl('section',null,$('records'));ownProfilePanel.hidden=true;
let profileSeq=0;
async function profileRpc(member){const r=await db.rpc('profile_action',{p_action:'read',p_data:{character:$('characters').value,member}});if(r.error)throw r.error;return r.data;}
async function loadOwnProfile(){const seq=++profileSeq;const id=$('characters').value;ownProfilePanel.replaceChildren();opEl('h2','PERSONNEL // EIGENE PERSONALAKTE',ownProfilePanel);const area=opEl('div',null,ownProfilePanel);await renderProfile(id,area);if(seq!==profileSeq||active!=='profile'||id!==$('characters').value)return;}
async function renderProfile(member,area){const identity=$('characters').value;const view=active;const d=await profileRpc(member);if(!area.isConnected||identity!==$('characters').value||active!==view||$('portal').hidden)return;area.replaceChildren();opEl('h2',d.pseudonym,area);opEl('small',d.clearance.toUpperCase()+' // '+d.lifecycle.toUpperCase(),area);
if(d.photo_path){const image=opEl('div',null,area);let loaded=false;opButton('Profilbild anzeigen',image,async()=>{if(loaded)return;const r=await db.storage.from('nullaxiom-portraits').download(d.photo_path);if(r.error)throw r.error;if(!image.isConnected||identity!==$('characters').value||active!==view||$('portal').hidden)return;loaded=true;const url=URL.createObjectURL(r.data);const img=opEl('img',null,image);img.alt='Profilbild '+d.pseudonym;img.style.cssText='display:block;max-width:180px;max-height:240px;object-fit:contain';img.src=url;const observer=new MutationObserver(()=>{if(!img.isConnected){URL.revokeObjectURL(url);observer.disconnect();}});observer.observe(document.body,{childList:true,subtree:true});});}
if(d.biography){opEl('h3','Kurzbiografie',area);opText(d.biography,area);}if(d.skills){opEl('h3','Besondere Fähigkeiten',area);opText(d.skills,area);}if(!d.biography&&!d.skills&&!d.photo_path)opEl('p','Keine weiteren Profilinformationen freigegeben.',area);
if(d.links.length){opEl('h3','Verknüpfte Akten',area);for(const l of d.links){opButton((l.kind==='operation'?'FALL // ':'ARCHIV // ')+l.title,area,async()=>{const destination=l.kind==='operation'?'operations':'archive';setMenu(destination,true,networkData.clearance);if(active!==destination)return;await loadOperations();const target=[...opsPanel.querySelectorAll('[data-record-id]')].find(x=>x.dataset.recordId===l.target);if(target){target.open=true;target.scrollIntoView({block:'start'});}else status('Akte nicht mehr verfügbar.');});}}
}
run(load);
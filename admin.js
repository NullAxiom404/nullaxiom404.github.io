import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm';
const db=createClient('https://wrwyyuuqdunfjgmkvrfw.supabase.co','sb_publishable_WH3hIotWuZ71dif__4jfcw_FUEN8tor');
const $=id=>document.getElementById(id); const status=s=>$('status').textContent=s;
let busy=false;
async function run(fn){if(busy)return;busy=true;try{await fn();}catch(e){status(e.message||'Fehler');}finally{busy=false;}}
async function rpc(action,data={}){const r=await db.rpc('gm_action',{p_action:action,p_data:data});if(r.error)throw r.error;return r.data;}
function el(tag,text,parent){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(parent)parent.append(n);return n;}
function btn(text,parent,fn){const b=el('button',text,parent);b.type='button';b.onclick=()=>run(fn);return b;}
function clear(){ $('moderation').replaceChildren();$('sender').replaceChildren();$('recipient').replaceChildren();$('body').value=''; $('console').hidden=true;$('invitations').replaceChildren();$('applications').replaceChildren();$('issued').hidden=true;$('code').textContent=''; }
async function init(){clear();showPanel('Übersicht');const {data:{session}}=await db.auth.getSession();$('login').hidden=!!session;$('logout').hidden=!session;if(!session)return;await rpc('check');$('console').hidden=false;await refresh();await refreshNetwork();status('Administratorzugriff bestätigt.');}
async function refresh(){const d=await rpc('list');$('invitations').replaceChildren();$('applications').replaceChildren();if(!d.invitations.length)el('p','Keine Einladungen vorhanden.',$('invitations'));
for(const i of d.invitations){const a=el('article',undefined,$('invitations'));el('strong',i.label,a);el('p',i.revoked_at?'Widerrufen':i.redeemed_at?'Eingelöst':new Date(i.expires_at)<new Date()?'Abgelaufen':'Offen',a);el('small','Gültig bis '+new Date(i.expires_at).toLocaleString('de-DE'),a);if(!i.revoked_at&&!i.redeemed_at)btn('Widerrufen',a,async()=>{if(confirm('Einladung widerrufen?')){await rpc('revoke',{id:i.id});await refresh();}});}
if(!d.applications.length)el('p','Noch keine Bewerbungen.',$('applications'));
for(const a of d.applications){const card=el('article',undefined,$('applications'));el('h3',a.name,card);el('p',a.status+' // '+a.clearance,card);const details=el('details',undefined,card);el('summary','Fragebogen und Prüfung',details);for(const q of a.questions){el('strong',q,details);el('pre',String(a.answers?.[q]??'—'),details);}el('strong','Aufnahmeprüfung',details);el('pre',a.challenge||'—',details);el('strong','Antwort',details);el('pre',a.response||'—',details);el('strong','Musterlösung',details);el('pre',a.solution||'—',details);el('strong','Spielleiternotizen',details);const notes=el('textarea',undefined,details);notes.value=a.notes||'';notes.setAttribute('aria-label','Spielleiternotizen');if(a.status==='submitted'){for(const [label,s] of [['Annehmen / Prospect','accepted'],['Zurückgeben','returned'],['Ablehnen','rejected']])btn(label,card,async()=>{if(confirm(label+'?')){await rpc('evaluate',{id:a.id,status:s,notes:notes.value});await refresh();}});}
if(a.status==='accepted'){const sel=el('select',undefined,card);sel.setAttribute('aria-label','Geheimhaltungsstufe');for(const level of ['applicant','prospect','observer','custodian','archivist','axiom']){const o=el('option',level,sel);o.value=level;}sel.value=a.clearance;btn('Freigabestufe speichern',card,async()=>{await rpc('clearance',{id:a.character_id,clearance:sel.value});await refresh();});}}
}
$('loginform').onsubmit=e=>{e.preventDefault();run(async()=>{const {error}=await db.auth.signInWithPassword({email:$('email').value,password:$('password').value});$('password').value='';if(error)throw error;await init();});};
$('logout').onclick=()=>run(async()=>{clear();const {error}=await db.auth.signOut();if(error)throw error;await init();status('Abgemeldet.');});
$('invite').onsubmit=e=>{e.preventDefault();run(async()=>{const d=await rpc('create',{label:$('label').value,days:Number($('days').value),questions:$('questions').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),challenge:$('challenge').value,solution:$('solution').value});$('code').textContent=d.code;$('issued').hidden=false;$('label').value='';$('challenge').value='';$('solution').value='';await refresh();status('Einladung erstellt. Schlüssel jetzt sichern.');});};
$('copy').onclick=()=>run(async()=>{await navigator.clipboard.writeText('Wir sind auf Sie aufmerksam geworden. Bitte vervollständigen Sie den hinterlegten Fragebogen und bearbeiten Sie die zugewiesene Fragestellung.\n\nhttps://nullaxiom404.github.io/\nIdentifikationsschlüssel: '+$('code').textContent+'\n\nNULLAXIOM');status('Einladungstext kopiert.');});
$('refresh').onclick=()=>run(refresh);
const network=document.createElement('section');network.innerHTML='<h2>Communication & NSC</h2><form id="npcForm"><label for="npcName">Neue NSC-Identität</label><input id="npcName" required maxlength="120"><button>NSC anlegen</button></form><form id="sendForm"><label for="sender">Absender</label><select id="sender" required></select><label for="kind">Kanal</label><select id="kind"><option value="directive">Direktive an Anwärter und Mitglieder</option><option value="forum">Anwärterforum</option><option value="message">Persönliche Nachricht</option></select><label for="recipient">Empfänger (nur persönliche Nachricht)</label><select id="recipient" disabled></select><label for="body">Mitteilung</label><textarea id="body" required maxlength="10000"></textarea><button>Veröffentlichen</button></form><h3>Moderation</h3><button type="button" id="networkRefresh">Aktualisieren</button><div id="moderation"></div>';
$('console').append(network);
async function nrpc(action,data={}){const r=await db.rpc('network_action',{p_action:action,p_data:data});if(r.error)throw r.error;return r.data;}
async function refreshNetwork(){const d=await nrpc('gm_list');$('sender').replaceChildren();$('recipient').replaceChildren();$('moderation').replaceChildren();for(const n of d.npcs){const o=el('option',n.name,$('sender'));o.value=n.id;}for(const c of d.characters){const o=el('option',c.name+' // '+c.clearance,$('recipient'));o.value=c.id;}for(const p of d.posts){const a=el('article',undefined,$('moderation'));el('strong',p.author_name+' // '+p.kind+(p.hidden?' // VERBORGEN':''),a);if(p.recipient)el('small','Empfänger: '+(d.characters.find(c=>c.id===p.recipient)?.name||'—'),a);el('pre',p.body,a);if(!p.hidden)btn('Ausblenden',a,async()=>{if(confirm('Beitrag ausblenden?')){await nrpc('gm_hide',{id:p.id});await refreshNetwork();}});}}
$('kind').onchange=()=>{$('recipient').disabled=$('kind').value!=='message';};
$('npcForm').onsubmit=e=>{e.preventDefault();run(async()=>{await nrpc('gm_npc',{name:$('npcName').value});$('npcName').value='';await refreshNetwork();status('NSC angelegt.');});};
$('sendForm').onsubmit=e=>{e.preventDefault();run(async()=>{await nrpc('gm_send',{npc:$('sender').value,kind:$('kind').value,recipient:$('kind').value==='message'?$('recipient').value:null,body:$('body').value});$('body').value='';await refreshNetwork();status('Mitteilung veröffentlicht.');});};
$('networkRefresh').onclick=()=>run(refreshNetwork);


const menu=document.createElement('nav');menu.setAttribute('aria-label','Spielleiter Navigation');menu.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin:20px 0';
const root=$('console'), grid=root.querySelector('.grid'), recruitment=grid.children[0], invitations=grid.children[1], evaluation=$('applications').parentElement;
const npc=document.createElement('section'), send=document.createElement('section'), mod=document.createElement('section');
function heading(node,t){el('h2',t,node);}
heading(npc,'NSC-Verwaltung');npc.append($('npcForm'));
heading(send,'Nachrichten und Direktiven');send.append($('sendForm'));
heading(mod,'Moderation');mod.append($('networkRefresh'),$('moderation'));
const overview=document.createElement('section');heading(overview,'Übersicht');el('p','Willkommen in der Spielleiterkonsole. Wähle einen Verwaltungsbereich aus.',overview);
const panels=[['Übersicht',overview],['Einladung erstellen',recruitment],['Einladungen',invitations],['Bewerbungen & Charaktere',evaluation],['NSC',npc],['Kommunikation',send],['Moderation',mod]];
root.prepend(menu);for(const [,node] of panels)root.append(node);grid.remove();network.remove();
let currentMenu='Übersicht';
function showPanel(name){currentMenu=name;for(const [label,node] of panels)node.hidden=label!==name;for(const b of menu.children){const selected=b.textContent===name;b.setAttribute('aria-current',selected?'page':'false');b.style.background=selected?'#52504b':'';b.style.borderColor=selected?'#bcb4a2':'';}}
for(const [label] of panels){const b=el('button',label,menu);b.type='button';b.style.margin='0';b.onclick=()=>showPanel(label);}
showPanel('Übersicht');
run(init);
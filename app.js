import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm';
const db=createClient('https://wrwyyuuqdunfjgmkvrfw.supabase.co','sb_publishable_WH3hIotWuZ71dif__4jfcw_FUEN8tor');
const $=id=>document.getElementById(id);
let assessment=null;
function status(s){$('status').textContent=s;}
async function run(fn){try{await fn();}catch(e){status(e.message||'Verbindung fehlgeschlagen.');}}
async function load(){
 const {data:{session}}=await db.auth.getSession();
 $('auth').hidden=!!session;$('portal').hidden=!session;
 if(!session){net.hidden=true;$('netPosts').replaceChildren();$('netBody').value='';return;}
 const {data,error}=await db.from('characters').select('id,display_name,clearance').order('created_at');if(error)throw error;
 $('records').hidden=!data.length;$('characters').replaceChildren();
 for(const c of data){const o=document.createElement('option');o.value=c.id;o.textContent=c.display_name+' // '+c.clearance.toUpperCase();$('characters').append(o);}
 if(data.length)await openCharacter();else $('assessment').hidden=true;
}
async function openCharacter(){
 net.hidden=true;$('netPosts').replaceChildren();
 const id=$('characters').value;
 const {data,error}=await db.from('assessments').select('*').eq('character_id',id).single();if(error)throw error;assessment=data;
 $('clearance').textContent='STATUS // '+data.status.toUpperCase();
 $('assessment').hidden=false;$('questions').replaceChildren();
 const editable=['draft','returned'].includes(data.status);
 for(const [i,q] of data.questions.entries()){const l=document.createElement('label');l.textContent=q;l.htmlFor='q'+i;const t=document.createElement('textarea');t.id='q'+i;t.maxLength=4000;t.value=data.answers[q]||'';t.disabled=!editable;$('questions').append(l,t);}
 $('challenge').textContent=data.challenge||'';$('response').value=data.challenge_response||'';$('response').disabled=!editable;$('save').hidden=!editable;$('submit').hidden=!editable;await loadNetwork();
}
$('login').addEventListener('submit',e=>{e.preventDefault();run(async()=>{const {error}=await db.auth.signInWithPassword({email:$('email').value,password:$('password').value});if(error)throw error;$('password').value='';status('Identität bestätigt.');await load();});});
$('register').onclick=()=>run(async()=>{if(!$('login').reportValidity())return;const {data,error}=await db.auth.signUp({email:$('email').value,password:$('password').value,options:{emailRedirectTo:location.origin+'/'}});if(error)throw error;$('password').value='';status(data.session?'Konto erstellt.':'Bitte bestätigen Sie Ihre E-Mail-Adresse und melden Sie sich an.');await load();});
$('access').addEventListener('submit',e=>{e.preventDefault();run(async()=>{const {error}=await db.rpc('redeem_invitation',{p_code:$('key').value.trim(),p_name:$('name').value.trim()});if(error){status('Identifikation fehlgeschlagen. Prüfen Sie Ihren Zugangsschlüssel.');return;}$('key').value='';$('name').value='';await load();status('Identifikation bestätigt. Ihr Assessment wurde freigegeben.');});});
$('characters').onchange=()=>run(openCharacter);
async function save(submit){if(!assessment)return;const answers=Object.fromEntries(assessment.questions.map((q,i)=>[q,$('q'+i).value]));const {error}=await db.rpc('submit_assessment',{p_id:assessment.id,p_answers:answers,p_response:$('response').value,p_submit:submit});if(error)throw error;await openCharacter();status(submit?'Bewerbung eingereicht. Evaluation ausstehend.':'Antworten gespeichert.');}
$('save').onclick=()=>run(()=>save(false));$('assessment').onsubmit=e=>{e.preventDefault();run(()=>save(true));};
$('logout').onclick=()=>run(async()=>{const {error}=await db.auth.signOut();if(error)throw error;assessment=null;$('questions').replaceChildren();$('response').value='';$('key').value='';$('name').value='';await load();status('Verbindung getrennt.');});

const net=document.createElement('section');net.hidden=true;net.innerHTML='<h2>INTERNAL NETWORK</h2><button type="button" id="netRefresh">Aktualisieren</button><div id="netPosts"></div><form id="netForm"><label for="netBody">Beitrag verfassen</label><textarea id="netBody" maxlength="10000" required></textarea><button>Übermitteln</button></form>';
$('records').append(net);
async function netRpc(action,extra={}){const r=await db.rpc('network_action',{p_action:action,p_data:{character:$('characters').value,...extra}});if(r.error)throw r.error;return r.data;}
async function loadNetwork(){net.hidden=true;$('netPosts').replaceChildren();$('netBody').value='';const id=$('characters').value;const d=await netRpc('read');if(id!==$('characters').value)return;net.hidden=false;$('netForm').hidden=d.clearance==='applicant';for(const kind of ['message','directive','forum']){if(kind!=='message'&&d.clearance==='applicant')continue;const heading=document.createElement('h2');heading.textContent={message:'Persönliches Postfach',directive:'Direktiven',forum:'Anwärterforum'}[kind];$('netPosts').append(heading);const posts=d.posts.filter(p=>p.kind===kind);if(!posts.length){const p=document.createElement('p');p.textContent='Keine Einträge.';$('netPosts').append(p);}for(const p of posts){const article=document.createElement('article');article.style.cssText='border-top:1px solid #444;padding:12px 0;overflow-wrap:anywhere';const title=document.createElement('small');title.textContent=p.author_name+' // '+new Date(p.created_at).toLocaleString('de-DE');const body=document.createElement('p');body.style.whiteSpace='pre-wrap';body.textContent=p.body;article.append(title,body);$('netPosts').append(article);}}}
$('netRefresh').onclick=()=>run(loadNetwork);$('netForm').onsubmit=e=>{e.preventDefault();run(async()=>{await netRpc('post',{body:$('netBody').value});await loadNetwork();status('Beitrag übermittelt.');});};

run(load);
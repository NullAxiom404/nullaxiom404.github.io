import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
const origin='https://nullaxiom.test';
const files={'/index.html':['text/html','index.html'],'/app.js':['text/javascript','app.js'],'/interface.css':['text/css','interface.css'],'/case-map.js':['text/javascript','case-map.js']};
function mock(role){
return `let session=null;const role=${JSON.stringify(role)};const now='2026-12-07T10:00:00Z';const result=data=>({data,error:null});
const messages=[{id:'m1',peer:'npc-1',peer_alias:'CUSTODIAN-371',peer_active:true,outgoing:false,author:'CUSTODIAN-371',body:'Testnachricht',created_at:now,unread:true}];
const assessment={id:'a1',status:role==='applicant'?'draft':'accepted',questions:['Prüffrage'],answers:{'Prüffrage':'Vorhandene Antwort'},challenge:'Logikaufgabe',challenge_response:'A'};
const posts=role==='applicant'?[]:[{id:'f1',kind:'forum',author_name:'PROSPECT-379',body:'Forumtest',created_at:now},{id:'d1',kind:'directive',author_name:'CUSTODIAN-371',body:'Direktivtest',created_at:now}];
const cases=role==='applicant'?[]:[{id:'case-1',reference:'AZ-TEST',title:'Testfall',status:'open',writable:true,members:[{alias:'PROSPECT-378'},{alias:'PROSPECT-379'}],messages:[{id:'g1',author_name:'PROSPECT-379',body:'Gruppentest',created_at:now,unread:true,outgoing:false}]},{id:'case-2',reference:'AZ-CLOSED',title:'Archivfall',status:'closed',writable:false,members:[],messages:[]}];
export function createClient(){return {
auth:{getSession:async()=>result({session}),signInWithPassword:async()=>{session={user:{id:'u1'}};return result({session});},signOut:async()=>{session=null;return result({});},onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},
from:name=>({select:()=>({order:async()=>result([{id:'sc-1',pseudonym:role.toUpperCase()+'-378',clearance:role}]),eq:()=>({single:async()=>result(assessment)})})}),
storage:{from:()=>({})},
rpc:async(name,args)=>{const a=args?.p_action,d=args?.p_data;
if(name==='profile_action'&&a==='read')return result({visual_effect:'ghost:5:opening:10',pseudonym:role.toUpperCase()+'-378',clearance:role,lifecycle:'active',biography:'Testbiografie',links:[]});
if(name==='submit_assessment'){assessment.answers=args.p_answers;assessment.challenge_response=args.p_response;if(args.p_submit)assessment.status='submitted';return result({ok:true});}
if(name==='operation_group_action'&&a==='list')return result(cases);
if(name==='operation_group_action'&&a==='mark_read'){cases.find(c=>c.id===d.operation).messages.forEach(m=>{if(d.ids.includes(m.id))m.unread=false;});return result({ok:true});}
if(name==='operation_group_action'&&a==='send'){cases.find(c=>c.id===d.operation).messages.push({id:'g2',author_name:'PROSPECT-378',body:d.body,created_at:now,outgoing:true,unread:false});return result({ok:true});}
if(name==='network_action'&&a==='read')return result({clearance:role,posts});
if(name==='network_action'&&a==='post'){posts.push({id:'f2',kind:'forum',author_name:'PROSPECT-378',body:d.body,created_at:now});return result({ok:true});}
if(name==='maintenance_action'&&a==='unread')return result(messages.filter(m=>m.unread).map(m=>m.id));
if(name==='maintenance_action'&&a==='mark_read'){messages.forEach(m=>{if(d.ids.includes(m.id))m.unread=false;});return result({ok:true});}
if(name==='personnel_action'&&a==='threads')return result(messages);
if(name==='personnel_action'&&a==='directory')return result([]);
if(name==='personnel_action'&&a==='send'){messages.push({id:'m2',peer:d.peer,peer_alias:'CUSTODIAN-371',peer_active:true,outgoing:true,author:role.toUpperCase()+'-378',body:d.body,created_at:now,unread:false});return result({ok:true});}
return {data:null,error:{message:'Unexpected mock: '+name+' / '+a}};}
};}`;
}
async function prepare(page,role){
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{const u=new URL(route.request().url());if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.includes('supabase-js'))return route.fulfill({contentType:'text/javascript',body:mock(role),headers:{'access-control-allow-origin':'*'}});if(u.origin===origin&&files[u.pathname]){const [type,path]=files[u.pathname];return route.fulfill({contentType:type,body:readFileSync(path,'utf8')});}return route.fulfill({status:404,body:''});});
 await page.goto(origin+'/index.html');await expect(page.locator('#login')).toBeVisible();
 await page.locator('#email').fill('fixture@example.invalid');await page.locator('#password').fill('fixture-password');await page.locator('#login button[type="submit"], #login button:not([type])').first().click();
 await expect(page.locator('#portal')).toBeVisible();await page.getByRole('navigation').getByRole('button',{name:/^Kommunikation/}).click();await expect(page.getByRole('heading',{name:'COMMUNICATION // KOMMUNIKATION'})).toBeVisible();return errors;
}
test('prospect chats, read receipts, sending, forum and directives',async({page})=>{
 const errors=await prepare(page,'prospect');
 await expect(page.locator('.na-chat-log')).toContainText('Testnachricht');
 await page.getByRole('button',{name:'Gespräch als gelesen markieren'}).click();await expect(page.locator('.na-chat-log')).not.toContainText('UNGELESEN');
 await page.getByRole('textbox',{name:'Nachricht verfassen'}).fill('Antworttest');await page.locator('.na-chat-composer button').click();await expect(page.locator('.na-chat-log')).toContainText('Antworttest');
 await page.locator('.na-chat-item').filter({hasText:'Anwärterforum'}).click();await expect(page.locator('.na-chat-log')).toContainText('Forumtest');
 await page.getByRole('textbox',{name:'Nachricht verfassen'}).fill('Forumantwort');await page.locator('.na-chat-composer button').click();await expect(page.locator('.na-chat-log')).toContainText('Forumantwort');
 await page.locator('.na-chat-item').filter({hasText:'Direktiven'}).click();await expect(page.locator('.na-chat-log')).toContainText('Direktivtest');await expect(page.locator('.na-chat-composer')).toHaveCount(0);
 await page.locator('#logout').click();await expect(page.locator('#login')).toBeVisible();await expect(page.locator('#portal')).toBeHidden();expect(errors).toEqual([]);
});
test('applicant has personal chat but no forum or directives',async({page})=>{
 const errors=await prepare(page,'applicant');await expect(page.locator('.na-chat-log')).toContainText('Testnachricht');await expect(page.locator('.na-chat-item').filter({hasText:'Anwärterforum'})).toHaveCount(0);await expect(page.locator('.na-chat-item').filter({hasText:'Direktiven'})).toHaveCount(0);await expect(page.getByRole('textbox',{name:'Nachricht verfassen'})).toBeVisible();expect(errors).toEqual([]);
});

test('investigation groups send, mark read and closed case',async({page})=>{
 const errors=await prepare(page,'prospect');
 await page.locator('.na-chat-item').filter({hasText:'Ermittlungsgruppe AZ-TEST'}).click();
 await expect(page.locator('.na-chat-log')).toContainText('Gruppentest');
 await page.getByText('Mitglieder anzeigen',{exact:true}).click();
 await expect(page.getByText('PROSPECT-379',{exact:true}).first()).toBeVisible();
 await page.getByRole('button',{name:'Gespräch als gelesen markieren'}).click();
 await expect(page.locator('.na-chat-log')).not.toContainText('UNGELESEN');
 await page.getByRole('textbox',{name:'Nachricht verfassen'}).fill('Gruppenantwort');await page.locator('.na-chat-composer button').click();
 await expect(page.locator('.na-chat-log')).toContainText('Gruppenantwort');
 await page.locator('.na-chat-item').filter({hasText:'Ermittlungsgruppe AZ-CLOSED'}).click();
 await expect(page.locator('.na-chat-composer')).toHaveCount(0);expect(errors).toEqual([]);
});

test('accepted assessment is part of own dossier and remains read-only',async({page})=>{
 const errors=await prepare(page,'prospect');
 await expect(page.getByRole('navigation').getByRole('button',{name:'Aufnahmeakte',exact:true})).toHaveCount(0);
 await page.getByRole('navigation').getByRole('button',{name:'Meine Personalakte',exact:true}).click();
 await expect(page.getByText('Testbiografie')).toBeVisible();
 await page.locator('summary').filter({hasText:'Aufnahmeakte'}).click();
 await expect(page.getByLabel('Prüffrage',{exact:true})).toHaveValue('Vorhandene Antwort');
 await expect(page.getByLabel('Prüffrage',{exact:true})).toBeDisabled();
 await expect(page.locator('#submit')).toBeHidden();expect(errors).toEqual([]);
});
test('applicant can still edit, save and submit within own dossier',async({page})=>{
 const errors=await prepare(page,'applicant');
 await page.getByRole('navigation').getByRole('button',{name:'Meine Personalakte',exact:true}).click();
 await expect(page.getByLabel('Prüffrage',{exact:true})).toBeVisible();
 await page.getByLabel('Prüffrage',{exact:true}).fill('Neue Antwort');
 await page.locator('#save').click();
 await expect(page.locator('#status')).toContainText('Antworten gespeichert');
 await expect(page.getByLabel('Prüffrage',{exact:true})).toHaveValue('Neue Antwort');
 await page.locator('#submit').click();
 await expect(page.locator('#status')).toContainText('Bewerbung eingereicht');
 await expect(page.locator('#response')).toBeDisabled();expect(errors).toEqual([]);
});

test('dynamic effect stays inside personnel content and can be disabled',async({page})=>{
 const errors=await prepare(page,'prospect');
 await page.getByRole('navigation').getByRole('button',{name:'Meine Personalakte',exact:true}).click();
 const effect=page.locator('[data-na-effect="ghost"][data-na-level="5"]');
 await expect(effect).toBeVisible();
 await expect(effect).toHaveAttribute('data-na-running','true');
 await expect(effect.locator('h2')).not.toHaveCSS('text-shadow','none');
 await expect(effect).not.toHaveAttribute('data-na-running','true',{timeout:5000});
 await expect(effect.locator('h2')).toHaveCSS('text-shadow','none');
 await page.getByRole('button',{name:'Bewegungseffekte deaktivieren (OOC)'}).click();
 await expect(page.locator('html')).toHaveClass(/na-motion-off/);
 await expect(effect).not.toHaveAttribute('data-na-running','true');
 await page.getByRole('navigation').getByRole('button',{name:/^Kommunikation/}).click();
 await expect(page.getByRole('heading',{name:'COMMUNICATION // KOMMUNIKATION'})).toBeVisible();
 await page.locator('#logout').click();
 await expect(page.locator('#login')).toBeVisible();expect(errors).toEqual([]);
});

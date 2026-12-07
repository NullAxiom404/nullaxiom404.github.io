import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const origin='https://nullaxiom.test';
const files={
 '/admin.html': ['text/html','admin.html'],
 '/admin.js': ['text/javascript','admin.js'],
 '/interface.css': ['text/css','interface.css'],
 '/case-map.js': ['text/javascript','case-map.js'],
};
const mock=String.raw`
const identity={id:'fixture-gm',email:'gm@example.invalid'};
let session=null;
const result=data=>({data,error:null});
const storage={from:()=>({})};
export function createClient(){
 return {
  auth:{
   getSession:async()=>result({session}),
   signInWithPassword:async()=>{session={user:identity};return result({session,user:identity});},
   signOut:async()=>{session=null;return result({});},
   getUser:async()=>result({user:session?.user||null})
  },
  rpc:async(name,args)=>{
   const action=args?.p_action;
   if(name==='gm_action'&&action==='check')return result({ok:true});
   if(name==='gm_action'&&action==='list')return result({invitations:[],applications:[]});
   if(name==='gm_action'&&action==='create'){globalThis.__createdInvite=args.p_data;return result({code:'FIXTURE-INVITATION'});}
   if(name==='network_action'&&action==='gm_list'){
    if(globalThis.__failNetwork)return {data:null,error:{message:'fixture module failure'}};
    return result({npcs:[{id:'npc-1',name:'Testfigur',pseudonym:'PROSPECT-999',clearance:'prospect',lifecycle:'active',biography:'',notes:''}],characters:[],posts:[]});
   }
   if(name==='account_usage')return result({used:1,limit:50});
   if(name==='personnel_action'&&action==='gm_directory')return result([]);
   if(name==='operation_group_action'&&action==='gm_list')return result([{id:'case-1',reference:'AZ-TEST',title:'Testfall',status:'open',writable:true,members:[{id:'npc-1',type:'npc',alias:'PROSPECT-999'}]}]);
   if(name==='chat_admin'&&action==='list')return result([]);
   if(name==='ai_action'&&action==='list')return result({settings:{enabled:false,monthly_budget:2},month_cost:0,npcs:[],profiles:[],models:[],jobs:[]});
   return {data:null,error:{message:'Unexpected mock call: '+name+' / '+action}};
  },
  storage,functions:{invoke:async()=>result({ok:true})}
 };
}
`;
async function prepare(page){
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.includes('supabase-js'))return route.fulfill({contentType:'text/javascript',body:mock,headers:{'access-control-allow-origin':'*'}});
  if(u.origin===origin&&files[u.pathname]){const [type,path]=files[u.pathname];return route.fulfill({contentType:type,body:readFileSync(path,'utf8')});}
  return route.fulfill({status:404,body:''});
 });
 await page.goto(origin+'/admin.html');
 await expect(page.locator('#login')).toBeVisible();
 return errors;
}
async function login(page){
 await page.locator('#email').fill('gm@example.invalid');
 await page.locator('#password').fill('fixture-password');
 await page.locator('#loginform button').click();
 await expect(page.locator('#console')).toBeVisible();
 await expect(page.locator('#status')).toContainText('Administratorzugriff bestätigt.');
}
test('admin login, communication, NPC settings, AI operation, logout',async({page})=>{
 const errors=await prepare(page);
 await login(page);
 await page.getByRole('navigation').getByRole('button',{name:'Kommunikation',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Communication // Zentrale'})).toBeVisible();
 await page.locator('.na-chat-item').filter({hasText:'Ermittlungsgruppe AZ-TEST'}).click();await expect(page.getByRole('heading',{name:'Ermittlungsgruppe AZ-TEST'})).toBeVisible();
 await page.getByRole('navigation').getByRole('button',{name:'NSC',exact:true}).click();
 await expect(page.getByText('PROSPECT-999 // Testfigur',{exact:true})).toBeVisible();
 await page.getByRole('navigation').getByRole('button',{name:'KI-Betrieb',exact:true}).click();
 await expect(page.getByRole('heading',{name:'KI-BETRIEB // 00.09'})).toBeVisible();
 await page.locator('#logout').click();
 await expect(page.locator('#login')).toBeVisible();
 await expect(page.locator('#console')).toBeHidden();
 await login(page);
 expect(errors).toEqual([]);
});
test('failed NPC module does not prevent login or logout',async({page})=>{
 const errors=await prepare(page);
 await page.evaluate(()=>{globalThis.__failNetwork=true});
 await login(page);
 await expect(page.locator('#status')).toContainText('fixture module failure');
 await page.locator('#logout').click();
 await expect(page.locator('#login')).toBeVisible();
 expect(errors).toEqual([]);
});

test('short invitation questionnaire and editable default challenge',async({page})=>{
 const errors=await prepare(page);await login(page);
 await page.getByRole('navigation').getByRole('button',{name:'Einladung erstellen',exact:true}).click();
 const questions=page.locator('#questions'),challenge=page.locator('#challenge'),solution=page.locator('#solution');
 await expect(questions).toHaveValue(/Wie lautet Ihr Nachname\?/);
 await expect(questions).toHaveValue(/Wie lautet Ihr Vorname\?/);
 expect((await questions.inputValue()).split('\n')).toHaveLength(5);
 expect(await questions.inputValue()).not.toContain('Name Ihres Charakters');
 await expect(challenge).toHaveValue(/Genau eine dieser drei Aussagen ist wahr/);
 await expect(solution).toHaveValue(/Mappe A/);
 const original=await challenge.inputValue();
 await page.locator('#label').fill('Testeinladung');
 await challenge.fill('Individuelle Prüfaufgabe');
 await page.getByRole('button',{name:'Einladung generieren'}).click();
 await expect(page.locator('#code')).toHaveText('FIXTURE-INVITATION');
 const sent=await page.evaluate(()=>globalThis.__createdInvite);
 expect(sent.questions).toHaveLength(5);expect(sent.challenge).toBe('Individuelle Prüfaufgabe');
 await expect(challenge).toHaveValue(original);
 await expect(solution).toHaveValue(/Mappe A/);
 expect(errors).toEqual([]);
});

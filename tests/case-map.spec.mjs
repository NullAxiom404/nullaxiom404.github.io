import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
test('map module lazy loading and isolated per-case editor',async({page})=>{
 const requests=[];
 await page.route('https://map.test/**',async route=>{
 const path=new URL(route.request().url()).pathname;
 if(path==='/case-map.js')return route.fulfill({contentType:'text/javascript',body:readFileSync('case-map.js','utf8')});
 return route.fulfill({contentType:'text/html',body:'<main id="root"></main>'});
 });
 await page.goto('https://map.test/');
 await page.evaluate(async()=>{
 const layer=()=>({addTo(){return this},clearLayers(){},bindTooltip(){return this},on(){return this}});
 const map={setView(){return this},fitBounds(){return this},getContainer(){return document.querySelector('.case-map-canvas')},on(){},remove(){},invalidateSize(){}};
 window.L={version:'1.9.4',map:()=>map,tileLayer:layer,layerGroup:layer,circleMarker:layer,polyline:layer,polygon:layer,latLngBounds:x=>x};
 window.calls=[];const rows={one:[],two:[]};
 const db={rpc:async(_,args)=>{window.calls.push(args);const p=args.p_data;const features=rows[p.operation];if(args.p_action==='gm_list')return {data:{writable:true,features,documents:[],min_level:1}};if(args.p_action==='gm_save'){features.push({...p,id:'f1',number:1,author:'LEITUNG',created_at:new Date().toISOString(),editable:true});return {data:{id:'f1'}};}throw Error('Unexpected call');}};
 const {attachCaseMap}=await import('/case-map.js');const root=document.querySelector('#root');for(const operation of ['one','two']){const section=document.createElement('section');section.id=operation;root.append(section);attachCaseMap(section,{db,operation,gm:true});}
 });
 expect(await page.evaluate(()=>window.calls.length)).toBe(0);
 await page.locator('#one summary').click();await page.locator('#one').getByRole('button',{name:'Fundelement anlegen'}).click();
 await page.locator('#one').getByLabel('Bezeichnung',{exact:true}).fill('Testfund');
 await page.locator('#one').getByLabel('Koordinaten (Breitengrad, Längengrad je Zeile)').fill('52.46, 13.38');
 await page.locator('#one').getByRole('button',{name:'Fundelement speichern'}).click();
 await expect(page.locator('#one .case-map-list')).toContainText('Testfund');
 await page.locator('#two summary').click();await expect(page.locator('#two .case-map-list')).toContainText('Keine sichtbaren Fundpunkte.');
 expect(await page.evaluate(()=>window.calls.filter(x=>x.p_action==='gm_save').map(x=>x.p_data.operation))).toEqual(['one']);
});

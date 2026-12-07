const categories={yellow:['Gelbe Markierung','#d5b942'],green:['Grüne Markierung','#71a882'],blue:['Blaue Markierung','#6098cf'],white:['Weiße Markierung','#d2d2d2'],anomaly:['Anomalie','#b56b68'],location:['Relevanter Ort','#a78bc5'],evidence:['Spur / Beweismittel','#c58c56'],other:['Sonstiges','#9c9b96']};
const types={point:'Fundpunkt',line:'Verbindungslinie',polygon:'Untersuchungsgebiet'};
const states={open:'Offen',investigating:'In Untersuchung',closed:'Abgeschlossen'};
function node(tag,text,parent){const n=document.createElement(tag);if(text!=null)n.textContent=text;if(parent)parent.append(n);return n;}
function button(parent,text,fn){const b=node('button',text,parent);b.type='button';b.onclick=fn;return b;}
function field(parent,title,tag='input',choices){const l=node('label',title,parent);const n=node(tag,null,l);if(choices)for(const [v,t] of choices){const o=node('option',t,n);o.value=v;}return n;}
let leafletPromise;
function leaflet(){
 if(window.L?.version==='1.9.4')return Promise.resolve(window.L);
 if(!leafletPromise)leafletPromise=new Promise((resolve,reject)=>{
  const css=document.createElement('link');css.rel='stylesheet';css.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';css.integrity='sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=';css.crossOrigin='anonymous';document.head.append(css);
  const s=document.createElement('script');s.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';s.integrity='sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=';s.crossOrigin='anonymous';s.onload=()=>window.L?resolve(window.L):reject(Error('Kartenbibliothek nicht verfügbar'));s.onerror=()=>reject(Error('Kartenbibliothek konnte nicht geladen werden.'));document.head.append(s);
 }).catch(e=>{leafletPromise=null;throw e;});
 return leafletPromise;
}
export function attachCaseMap(parent,{db,operation,gm=false,character=null,showDocument}){
 const detail=node('details',null,parent);detail.className='case-map-panel';node('summary','FUNDKARTE // Interaktive Karte',detail);
 const area=node('div',null,detail);let loaded=false,loading=false,map=null,observer=null,disposed=false;
 const rpc=async(action,data={})=>{const r=await db.rpc('case_map_action',{p_action:(gm?'gm_':'')+action,p_data:{operation,character,...data}});if(r.error)throw r.error;return r.data;};
 detail.addEventListener('toggle',()=>{if(detail.open&&!loaded&&!loading)void init();else if(detail.open&&map)setTimeout(()=>map?.invalidateSize(),0);});
 async function init(){
 loading=true;area.replaceChildren();const info=node('p','Fundkarte wird geladen …',area);
 try{
 const [L,data]=await Promise.all([leaflet(),rpc('list')]);if(!detail.isConnected||disposed)return;area.replaceChildren();loaded=true;
 const bar=node('div',null,area);bar.className='case-map-toolbar';
 const canvas=node('div',null,area);canvas.className='case-map-canvas';canvas.setAttribute('aria-label','Interaktive Fundkarte');
 map=L.map(canvas,{scrollWheelZoom:false}).setView([51.1,10.4],6);
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',noWrap:true}).addTo(map);
 const layer=L.layerGroup().addTo(map),draft=L.layerGroup().addTo(map);
 const feedback=node('p','',area);feedback.setAttribute('role','status');
 const legend=node('div',null,area);legend.className='case-map-legend';const filters=new Set(Object.keys(categories));
 for(const [key,[name,color]] of Object.entries(categories)){const label=node('label',null,legend);const c=node('input',null,label);c.type='checkbox';c.checked=true;c.onchange=()=>{if(c.checked)filters.add(key);else filters.delete(key);render();};const dot=node('span','●',label);dot.style.color=color;label.append(document.createTextNode(' '+name));}
 const list=node('div',null,area);list.className='case-map-list';const editor=node('div',null,area);editor.className='case-map-editor';let current=data,selection=null,draw=null,busy=false;
 const say=t=>feedback.textContent=t;
 const safe=fn=>async()=>{if(busy)return;busy=true;try{await fn();}catch(e){say(e.message||'Kartenaktion fehlgeschlagen.');}finally{busy=false;}};
 function shape(feature,group){const color=categories[feature.category]?.[1]||'#aaa';const opt={color,fillColor:color,fillOpacity:.22,weight:3};const x=feature.geometry_type==='point'?L.circleMarker(feature.coordinates[0],{...opt,radius:8,fillOpacity:.9}):feature.geometry_type==='line'?L.polyline(feature.coordinates,opt):L.polygon(feature.coordinates,opt);x.addTo(group);return x;}
 function render(fit=false){layer.clearLayers();list.replaceChildren();const points=[];
 for(const f of current.features.filter(f=>filters.has(f.category))){const x=shape(f,layer);const label=node('span','F-'+String(f.number).padStart(4,'0')+' // '+f.title);x.bindTooltip(label);x.on('click',()=>select(f));points.push(...f.coordinates);const b=button(list,'F-'+String(f.number).padStart(4,'0')+' // '+f.title+(gm&&!f.released?' // VERBORGEN':''),()=>{map.fitBounds(L.latLngBounds(f.coordinates),{maxZoom:18,padding:[25,25]});select(f);});b.className='case-map-entry';b.style.borderLeft='4px solid '+categories[f.category][1];}
 if(!list.children.length)node('p','Keine sichtbaren Fundpunkte.',list);
 if(fit&&points.length)map.fitBounds(L.latLngBounds(points),{maxZoom:17,padding:[25,25]});
 }
 function reset(){draw=null;selection=null;draft.clearLayers();editor.replaceChildren();map.getContainer().style.cursor='';}
 async function reload(){current=await rpc('list');if(disposed)return;reset();render();}
 button(bar,'Aktualisieren',safe(reload));
 button(bar,'Alle Fundorte anzeigen',()=>render(true));
 const jumpLat=field(bar,'Breitengrad');jumpLat.type='number';jumpLat.step='any';jumpLat.placeholder='52.46';const jumpLng=field(bar,'Längengrad');jumpLng.type='number';jumpLng.step='any';jumpLng.placeholder='13.38';button(bar,'Position anzeigen',()=>{const lat=Number(jumpLat.value),lng=Number(jumpLng.value);if(!jumpLat.value||!jumpLng.value||!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>85||Math.abs(lng)>180){say('Ungültige Koordinaten.');return;}map.setView([lat,lng],17);});
 if(current.writable)button(bar,'Fundelement anlegen',()=>form(null));
 function select(f){reset();selection=f;node('h3','F-'+String(f.number).padStart(4,'0')+' // '+f.title,editor);node('small',types[f.geometry_type]+' // '+states[f.status]+' // '+f.author+' // '+new Date(f.created_at).toLocaleString('de-DE'),editor);const text=node('p',f.body,editor);text.style.whiteSpace='pre-wrap';node('p',f.coordinates.map(p=>p.map(x=>Number(x).toFixed(6)).join(', ')).join(' · '),editor);if(gm)node('small','Freigabe '+f.min_level+' // '+(f.released?'FREIGEGEBEN':'VERBORGEN'),editor);const doc=current.documents.find(d=>d.id===f.document_id);if(doc){node('p','Beweismittel: '+doc.title,editor);if(showDocument)button(editor,'Dokument öffnen',()=>showDocument(doc.id));}if(f.editable)button(editor,'Bearbeiten',()=>form(f));if(gm)button(editor,'Löschen',safe(async()=>{if(confirm('Fundelement endgültig löschen?')){await rpc('remove',{id:f.id});await reload();say('Fundelement gelöscht.');}}));}
 function form(f){reset();const form=node('form',null,editor);node('h3',f?'Fundelement bearbeiten':'Neues Fundelement',form);const title=field(form,'Bezeichnung');title.required=true;title.maxLength=200;title.value=f?.title||'';const body=field(form,'Beschreibung','textarea');body.maxLength=10000;body.value=f?.body||'';const cat=field(form,'Kategorie','select',Object.entries(categories).map(([v,[t]])=>[v,t]));cat.value=f?.category||'evidence';const type=field(form,'Geometrie','select',Object.entries(types));type.value=f?.geometry_type||'point';const st=field(form,'Status','select',Object.entries(states));st.value=f?.status||'open';const doc=field(form,'Beweismitteldokument','select',[['','Keines'],...current.documents.map(x=>[x.id,x.title])]);doc.value=f?.document_id||'';let level,release;
 if(gm){level=field(form,'Mindestfreigabe','select',['APPLICANT','PROSPECT','OBSERVER','CUSTODIAN','ARCHIVIST','AXIOM','NUR LEITUNG'].map((x,i)=>[String(i),x]).filter(([i])=>Number(i)>=current.min_level));level.value=String(f?.min_level??current.min_level);release=field(form,'Sichtbarkeit','select',[['true','Freigegeben'],['false','Verborgen']]);release.value=String(f?.released??true);}
 const coords=field(form,'Koordinaten (Breitengrad, Längengrad je Zeile)','textarea');coords.value=(f?.coordinates||[]).map(p=>p.join(', ')).join('\n');coords.required=true;
 const readCoords=()=>{const rows=coords.value.trim().split(/\n/).filter(Boolean).map(s=>s.trim().split(/[,;\s]+/).map(Number));if(!coords.value.trim()||rows.some(p=>p.length!==2||!p.every(Number.isFinite)||Math.abs(p[0])>85||Math.abs(p[1])>180))throw Error('Bitte gültige Koordinaten eingeben.');return rows;};
 const preview=()=>{draft.clearLayers();try{const p=readCoords();if(p.length)shape({geometry_type:type.value==='point'?'point':p.length<3?'line':type.value,category:cat.value,coordinates:p},draft);}catch{}};
 coords.oninput=preview;cat.onchange=preview;type.onchange=()=>{draw=null;preview();};
 button(form,'Auf Karte zeichnen',()=>{draw={type:type.value,coords};coords.value='';draft.clearLayers();map.getContainer().style.cursor='crosshair';say('Klicken Sie auf die Karte. Bei Linien und Flächen mehrere Punkte setzen.');});
 button(form,'Zeichnen beenden',()=>{draw=null;map.getContainer().style.cursor='';say('Koordinaten übernommen.');});
 button(form,'Koordinaten zurücksetzen',()=>{coords.value='';draft.clearLayers();});
 button(form,'Abbrechen',reset);
 const save=node('button','Fundelement speichern',form);save.type='submit';form.onsubmit=e=>{e.preventDefault();void safe(async()=>{const coordinates=readCoords();await rpc('save',{id:f?.id||null,title:title.value,body:body.value,category:cat.value,geometry_type:type.value,coordinates,status:st.value,document_id:doc.value||null,...(gm?{min_level:Number(level.value),released:release.value==='true'}:{})});await reload();say('Fundelement gespeichert.');})();};preview();
 }
 map.on('click',e=>{if(!draw)return;const value=[Number(e.latlng.lat.toFixed(7)),Number(e.latlng.lng.toFixed(7))].join(', ');if(draw.type==='point'){draw.coords.value=value;draw.coords.dispatchEvent(new Event('input'));draw=null;map.getContainer().style.cursor='';}else{draw.coords.value+=(draw.coords.value?'\n':'')+value;draw.coords.dispatchEvent(new Event('input'));}});
 observer=new MutationObserver(()=>{if(!detail.isConnected){disposed=true;map?.remove();map=null;observer.disconnect();}});observer.observe(document.body,{childList:true,subtree:true});render(true);setTimeout(()=>map?.invalidateSize(),0);
 }catch(e){loaded=false;info.textContent=e.message||'Fundkarte nicht verfügbar.';if(!info.isConnected)area.append(info);button(area,'Erneut versuchen',()=>void init());}finally{loading=false;}
 }
}

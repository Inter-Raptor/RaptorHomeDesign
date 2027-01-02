// Home Assistant dashboard card, no backend access or credentials.
const ENTITY_RE=/^[a-z][a-z0-9_]*\.[a-z0-9_]+$/;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
// Validation intentionally accepts only generated local paths or embedded PNGs.
function safeFixed(input,project){
 if(input===undefined||input===null)return null;
 if(!input||input.version!==1||!Number.isInteger(input.width)||!Number.isInteger(input.height)||input.width<1||input.width>3200||input.height<1||input.height>2720||!Array.isArray(input.views)||![1,4].includes(input.views.length))throw Error('Vue fixe invalide.');
 let bytes=0;const w=input.width,h=input.height,objects=new Map(project.objects.map(o=>[o.id,o])),ids=new Set([...objects.keys(),...project.rooms.map(r=>r.id)]);
 const src=v=>{if(typeof v!=='string')throw Error('Image de vue fixe absente.');if(/^\/local\/raptorhome-[a-z0-9-]+\/img-\d+\.png$/.test(v)&&v.length<160)return v;if(v.length>13e6||!/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(v))throw Error('Image invalide : seuls les PNG locaux sont autorisés.');bytes+=v.length;if(bytes>13e6)throw Error('Images intégrées trop volumineuses. Utilisez l’export ZIP.');return v};
 const crop=(v,kind)=>{if(v===null)return null;if(!v||!['x','y','w','h'].every(k=>Number.isInteger(v[k]))||v.x<0||v.y<0||v.w<1||v.h<1||v.x+v.w>w||v.y+v.h>h)throw Error('Calque hors image.');const sampled=v.sw!==undefined||v.sh!==undefined;if(sampled&&(kind!=='light'||!Number.isInteger(v.sw)||!Number.isInteger(v.sh)||v.sw<1||v.sh<1||v.sw>v.w||v.sh>v.h))throw Error('Résolution de masque invalide.');return{x:v.x,y:v.y,w:v.w,h:v.h,...(sampled?{sw:v.sw,sh:v.sh}:{}),src:src(v.src)}};
 const views=input.views.map(v=>{
  if(!v||!Number.isFinite(v.angle)||!Array.isArray(v.anchors)||v.anchors.length>ids.size||!Array.isArray(v.layers)||v.layers.length>objects.size)throw Error('Vue fixe incomplète.');
  const seen=new Set(),anchors=v.anchors.map(a=>{if(!a||seen.has(a.id)||!ids.has(a.id)||!Number.isFinite(a.x)||!Number.isFinite(a.y)||Math.abs(a.x)>20||Math.abs(a.y)>20)throw Error('Point d’ancrage invalide.');seen.add(a.id);return{id:a.id,x:a.x,y:a.y}}),layerIds=new Set();
  const layers=v.layers.map(l=>{let o=objects.get(l?.id),kind=o&&layerKind(o);if(!o||kind!==l.kind||layerIds.has(l.id))throw Error('Calque sans objet correspondant.');layerIds.add(l.id);const levels=d=>{if(!d||typeof d!=='object'||Array.isArray(d))throw Error('Calque invalide.');let keys=Object.keys(d);if(keys.length>11||keys.some(k=>!/^\d{1,3}$/.test(k)||+k<0||+k>100||kind!=='cover'&&k!=='100'))throw Error('Position de calque invalide.');return Object.fromEntries(keys.map(k=>[k,crop(d[k],kind)]))};return{id:l.id,kind,day:levels(l.day),night:levels(l.night)}});
  return{angle:v.angle,base:{day:src(v.base?.day),night:src(v.base?.night)},anchors,layers};
 });
 return{version:1,width:w,height:h,views};
}
function fixedMotionStates(project,states,now=Date.now()){let result={...states};for(let o of project.objects)if(motionTypes.has(o.type)&&states[o.id]?.available&&states[o.id].on)result[o.id]={...states[o.id],on:Math.floor(now/450)%2===0};return result}
function fixedLevel(layer,period,state){
 if(!state||state.available===false)return null;
 const table=layer[period];
 if(layer.kind==='cover'){if(!Number.isFinite(state.position))return null;let keys=[...Object.keys(table).map(Number),100];let closest=keys.reduce((a,b)=>Math.abs(a-state.position)<=Math.abs(b-state.position)?a:b,100);return closest===100?null:table[closest]}
 return state.on?table[100]:null;
}
function fixedFrame(meta,rect){const scale=Math.min(rect.width/meta.width,rect.height/meta.height);return{scale,x:(rect.width-meta.width*scale)/2,y:(rect.height-meta.height*scale)/2}}
class FixedImageRenderer{
 constructor(canvas,onChange){this.canvas=canvas;this.onChange=onChange;this.cache=new Map();this.currentKey=null;this.disposed=false}
 dispose(){this.disposed=true;for(let i of this.cache.values()){i.image.onload=null;i.image.onerror=null}this.cache.clear()}
 load(src,w,h){if(this.cache.has(src))return this.cache.get(src);
  const image=new Image(),rec={image,status:'loading'};this.cache.set(src,rec);image.onload=()=>{rec.status=image.naturalWidth===w&&image.naturalHeight===h?'ready':'error';if(!this.disposed)this.onChange()};image.onerror=()=>{rec.status='error';if(!this.disposed)this.onChange()};image.src=src;return rec
 }
 draw(meta,index,states,night){
  const period=night?'night':'day',v=meta.views[index]||meta.views[0],key=index+':'+period;
  if(this.currentKey!==key){for(let i of this.cache.values()){i.image.onload=null;i.image.onerror=null}this.cache.clear();this.currentKey=key}
  const c=this.canvas;if(c.width!==meta.width)c.width=meta.width;if(c.height!==meta.height)c.height=meta.height;
  const g=c.getContext('2d');if(!g)return {error:true,loading:false};
  const base=this.load(v.base[period],meta.width,meta.height);g.clearRect(0,0,c.width,c.height);
  if(base.status!=='ready')return {loading:base.status==='loading',error:base.status==='error'};
  g.drawImage(base.image,0,0);let loading=false,error=false;
  // State-dependent pixels first, then illumination. The canvas is plain 2D.
  for(let kind of ['cover','state','screen','light'])for(let l of v.layers){if(l.kind!==kind)continue;const state=states[l.id],crop=fixedLevel(l,period,state);if(!crop)continue;const img=this.load(crop.src,crop.sw||crop.w,crop.sh||crop.h);if(img.status!=='ready'){loading||=img.status==='loading';error||=img.status==='error';continue}
   if(kind==='light'){
    if(!this.tint)this.tint=el('canvas');this.tint.width=crop.sw||crop.w;this.tint.height=crop.sh||crop.h;const t=this.tint.getContext('2d');if(!t)continue;t.drawImage(img.image,0,0);t.globalCompositeOperation='source-in';t.fillStyle=/^#[0-9a-f]{6}$/i.test(state.color)?state.color:'#ffd49a';t.fillRect(0,0,this.tint.width,this.tint.height);t.globalCompositeOperation='source-over';g.save();g.globalCompositeOperation='lighter';g.globalAlpha=clamp(state.brightness/100,0,1);g.drawImage(this.tint,crop.x,crop.y,crop.w,crop.h);g.restore()
   }else g.drawImage(img.image,crop.x,crop.y);
  }
  return{loading,error};
 }
 project(meta,index,id,rect){const v=meta.views[index]||meta.views[0],a=v.anchors.find(x=>x.id===id);if(!a||a.x<0||a.x>1||a.y<0||a.y>1)return null;const f=fixedFrame(meta,rect);return{x:f.x+a.x*meta.width*f.scale,y:f.y+a.y*meta.height*f.scale}}
}

function safeProject(input){
 if(!valid(input))throw Error('Projet .raptorhome invalide (schéma 1 attendu).');
 if(input.rooms.reduce((n,r)=>n+r.w*r.d,0)>1500)throw Error('Plan trop grand pour cette alpha (1500 m²).');
 if(input.objects.reduce((n,o)=>n+(o.texture?.frames?.reduce((a,f)=>a+f.src.length,0)||0),0)>8e6)throw Error('Textures trop volumineuses.');
 if(input.objects.some(o=>o.w>30||o.d>30||o.h>10))throw Error('Dimensions de meuble trop grandes.');
 const select=(items,keys)=>items.map(o=>Object.fromEntries(keys.filter(k=>own(o,k)).map(k=>[k,o[k]])));
 const project={schemaVersion:1,units:'m',name:input.name,rooms:select(input.rooms,['id','name','x','z','w','d','color','wallColor','floorMaterial','autoWalls','tileSize','outline']),walls:select(input.walls,['id','x1','z1','x2','z2','height','thickness','heightStart','heightEnd']),openings:select(input.openings,['id','wallId','kind','t','width','sillHeight','windowHeight','sillOverhang','sillThickness','sillColor']),objects:select(input.objects,['id','type','name','x','z','w','d','h','rotation','color','elevation','entity','parts','lightRange','visible','windowId','texture','modelVisible','lightEffect','showMarker','lightCone','lightYaw','lightTilt','controlEntities','presenceEntities','presenceRule','presenceWhenCharging','presenceSchedule','lockEntity','stateEntity','visualThreshold','hideDoorOnUnknown','ghostWhenAbsent','season','rugPattern','markerSize','markerColor','confirmOff','energyEntity','energyMetric','energyPeriod','energyGhost','sharedFixture','slatSlope','ladderLeft','externalShowerScreen','asymmetricGlass','centralGlass','pendantCanopy','curtainCoverage','structureOpacity','mountWallId']),ghostWindows:input.ghostWindows===true,...(input.hideWindows===true?{hideWindows:true}:{}),...(input.weatherEntity?{weatherEntity:input.weatherEntity}:{}),wallFinishes:copy(input.wallFinishes||{}),wallOptions:copy(input.wallOptions||{}),wallThickness:copy(input.wallThickness||{}),wallThicknessOverrides:copy(input.wallThicknessOverrides||{}),annotations:(input.annotations||[]).map(a=>({id:a.id,title:a.title.slice(0,100),targetId:a.targetId,dx:clamp(a.dx,-800,800),dy:clamp(a.dy,-800,800),leader:a.leader===true,visible:a.visible!==false,rows:a.rows.map(r=>({label:r.label.slice(0,100),entity:ENTITY_RE.test(r.entity)?r.entity:'',value:r.value.slice(0,100),unit:r.unit.slice(0,20),...(ENTITY_RE.test(r.powerEntity||'')?{powerEntity:r.powerEntity}:{})}))}))};
 const fixed=safeFixed(input.fixedView,project);if(fixed)project.fixedView=fixed;return project;
}
function cleanFloor(c){
 const project=safeProject(c.project||fresh(false));
 const bindings=Object.fromEntries(project.objects.flatMap(o=>{const v=c.bindings&&own(c.bindings,o.id)?c.bindings[o.id]:null;return typeof v==='string'&&ENTITY_RE.test(v)?[[o.id,v]]:[]}));
 return{project,bindings,floorName:typeof c.floorName==='string'&&c.floorName.trim()?c.floorName.slice(0,50):'Rez-de-chaussée',angle:Number.isFinite(c.angle)?c.angle:(project.fixedView?.views[0].angle??(project.objects.some(o=>o.type==='creator_wall')?3*Math.PI/4:-Math.PI/4))};
}
function setFloorBinding(config,floor,o,value){
 const targets=o.sharedFixture?[config,...config.additionalFloors].filter(f=>f.project.objects.some(v=>v.sharedFixture===true&&v.id===o.id)):[floor];
 for(let f of targets){if(value&&ENTITY_RE.test(value))f.bindings={...f.bindings,[o.id]:value};else f.bindings=Object.fromEntries(Object.entries(f.bindings).filter(([id])=>id!==o.id))}
}
function syncSharedBindings(config){const floors=[config,...config.additionalFloors],seen=new Set();for(let f of floors)for(let o of f.project.objects){if(!o.sharedFixture||seen.has(o.id))continue;seen.add(o.id);let source=floors.find(v=>v.project.objects.some(p=>p.sharedFixture===true&&p.id===o.id)&&v.bindings[o.id]);if(source)setFloorBinding(config,f,o,source.bindings[o.id])}return config}
function importBuilding(config,input,index=0,replaceRoot=false){
 if(!validBuilding(input))throw Error('Projet multi-étages invalide.');
 const update=(old,project,floorName,angle)=>{project=safeProject(project);return {...old,project,floorName:floorName||old.floorName,angle:project.fixedView?.views[0]?.angle??angle??old.angle,bindings:Object.fromEntries(project.objects.filter(o=>own(old.bindings||{},o.id)).map(o=>[o.id,old.bindings[o.id]]))}};
 if(!input.additionalFloors?.length){let old=index?config.additionalFloors[index-1]:config,next=update(old,input);if(index)config.additionalFloors[index-1]=next;else Object.assign(config,next);return syncSharedBindings(config)}
 const {floorName,additionalFloors,...base}=input,original=config.additionalFloors.slice(),used=new Set();
 const hasRoot=config.project.rooms.length||config.project.walls.length||config.project.objects.length;const nextRoot=hasRoot&&!replaceRoot?config:update(config,base,floorName);
 const nextFloors=additionalFloors.map(f=>{let i=original.findIndex((o,i)=>!used.has(i)&&[...o.project.objects,...o.project.rooms].some(obj=>[...f.project.objects,...f.project.rooms].some(n=>n.id===obj.id)));if(i<0)i=original.findIndex((o,i)=>!used.has(i)&&o.floorName===f.floorName&&!o.project.rooms.length&&!o.project.objects.length);if(i>=0)used.add(i);let old=i>=0?original[i]:cleanFloor({floorName:f.floorName,project:fresh(false)});return update(old,f.project,f.floorName,f.angle)});
 const retained=original.filter((_,i)=>!used.has(i));if(nextFloors.length+retained.length>11)throw Error('Limite de 12 niveaux : aucun étage n’a été modifié.');
 Object.assign(config,nextRoot,{additionalFloors:[...nextFloors,...retained]});return syncSharedBindings(config)
}
function cleanConfig(c){
 const floor=cleanFloor(c);
 const additionalFloors=Array.isArray(c.additionalFloors)?c.additionalFloors.slice(0,11).map(cleanFloor):[];
 return syncSharedBindings({type:['custom:raptor-home-design-v15','custom:raptor-home-design-multi-test'].includes(c.type)?c.type:'custom:raptor-home-design',...floor,additionalFloors,renderMode:['fixed','3d','auto'].includes(c.renderMode)?c.renderMode:'auto',title:typeof c.title==='string'?c.title.slice(0,100):floor.project.name,wallIdle:c.wallIdle===true,controls:c.controls===true,night:c.night===true,autoNight:c.autoNight===true,height:Number.isFinite(c.height)?clamp(c.height,260,850):460});
}
function entityFor(config,o){return config.bindings&&own(config.bindings,o.id)?config.bindings[o.id]:null}
function entitiesFor(config,o){let main=entityFor(config,o);return [...new Set([main,...(o.type==='control_button'?o.controlEntities||[]:[])].filter(x=>typeof x==='string'&&ENTITY_RE.test(x)))]}
function stateOf(hass,id){return hass?.connected===false?null:hass?.states?.[id]}
function sensorActive(s){return available(s)&&['on','home','open','occupied','detected'].includes(s.state)}
function objectVisual(o,config,hass){
 const id=entityFor(config,o),s=stateOf(hass,id),v=visualState(s,id);
 if(domain(id)==='sensor'&&Number.isFinite(o.visualThreshold))v.on=available(s)&&s.state!==''&&Number.isFinite(Number(s.state))&&Number(s.state)>=o.visualThreshold;
 if(domain(id)==='climate')v.on=available(s)&&s.attributes?.hvac_action==='heating';
 if(doorTypes.has(o.type)||o.type==='door_contact')v.on=available(s)&&['on','open','opening'].includes(s.state);
 if(o.stateEntity){let real=stateOf(hass,o.stateEntity);v.available=available(real);v.on=available(real)&&(Number.isFinite(o.visualThreshold)&&domain(o.stateEntity)==='sensor'?real.state!==''&&Number.isFinite(Number(real.state))&&Number(real.state)>=o.visualThreshold:['on','heat','heating','running','ON'].includes(real.state))}
 if(o.type==='heart_chain')v.color='#fff6e2';
 if(o.type==='vacuum'){v.on=v.vacuumAway=available(s)&&['cleaning','returning','paused','spot_cleaning'].includes(s.state)}
 if(o.type==='control_button'){let states=entitiesFor(config,o).map(id=>stateOf(hass,id));v.available=states.some(available);v.on=states.some(sensorActive)}
 if(conditionObject(o)){let ids=o.presenceEntities?.length?o.presenceEntities:id?[id]:[];let vals=ids.map(x=>stateOf(hass,x));let condition=ids.length?conditionPass(vals.map(s=>(o.type==='phone_charge'||o.presenceWhenCharging)?available(s)&&['on','charging'].includes(s.state):sensorActive(s)),o.presenceRule)&&(o.presenceRule!=='one'||vals.every(available)):o.type!=='phone_charge'&&!o.presenceWhenCharging&&!o.presenceSchedule;const scheduled=scheduledPresence(o.presenceSchedule,new Date(),hass?.config?.time_zone);v.available=scheduled|| (ids.length?vals.some(available):!o.presenceWhenCharging&&!o.presenceSchedule&&o.type!=='phone_charge');v.on=(condition||scheduled)&&seasonalActive(o.season)}
 if(o.lockEntity){let lock=stateOf(hass,o.lockEntity);v.locked=available(lock)?lock.state==='locked':null}
 return v;
}
function domain(id){return id?.split('.')[0]||''}
function available(s){return !!s&&!['unavailable','unknown'].includes(s.state)}
function colorHex(a){if(Array.isArray(a)&&a.length===3&&a.every(Number.isFinite))return '#'+a.map(v=>Math.round(clamp(v,0,255)).toString(16).padStart(2,'0')).join('');return '#ffd49a'}
function visualState(s,id=s?.entity_id){
 const a=s?.attributes||{},ok=available(s),raw=a.current_position;
 return {available:ok,on:ok&&(s.state==='on'||domain(id)==='media_player'&&['playing','paused','idle','buffering'].includes(s.state)),brightness:Number.isFinite(a.brightness_pct)?clamp(a.brightness_pct,0,100):Number.isFinite(a.brightness)?clamp(a.brightness/255*100,0,100):100,color:colorHex(a.rgb_color),position:ok&&Number.isFinite(raw)?clamp(raw,0,100):ok&&s.state==='closed'?0:ok&&s.state==='open'?100:45};
}
function capability(s){const a=s?.attributes||{},m=Array.isArray(a.supported_color_modes)?a.supported_color_modes:[];return {brightness:m.some(x=>x!=='onoff'&&x!=='unknown'),color:m.some(x=>['rgb','rgbw','rgbww','hs','xy'].includes(x)),features:Number(a.supported_features)||0}}
function actionFor(id,s,action,value){
 if(typeof id!=='string'||!ENTITY_RE.test(id)||!available(s))return null;
 const d=domain(id),cap=capability(s),data={entity_id:id};
 if(['light','switch','fan','input_boolean','humidifier'].includes(d)&&['on','off'].includes(action))return [d,'turn_'+action,data];
 if(d==='light'&&action==='brightness'&&cap.brightness&&Number.isFinite(value))return[d,'turn_on',{...data,brightness_pct:clamp(Math.round(value),1,100)}];
 if(d==='light'&&action==='color'&&cap.color&&typeof value==='string'&&/^#[a-f0-9]{6}$/i.test(value))return[d,'turn_on',{...data,rgb_color:[1,3,5].map(i=>parseInt(value.slice(i,i+2),16))}];
 if(d==='vacuum'){if(action==='start'&&(cap.features&8192))return[d,'start',data];if(action==='dock'&&(cap.features&16))return[d,'return_to_base',data]}
 if(d==='cover'){if(action==='open'&&(cap.features&1))return[d,'open_cover',data];if(action==='close'&&(cap.features&2))return[d,'close_cover',data];if(action==='stop'&&(cap.features&8))return[d,'stop_cover',data];if(action==='position'&&(cap.features&4)&&Number.isFinite(value))return[d,'set_cover_position',{...data,position:clamp(Math.round(value),0,100)}]}
 return null;
}
function historyValue(rows,start,end,metric){
 if(!Array.isArray(rows)||!rows.length)return null;let a=+start,b=+end;if(!(b>a))return null;
 let points=rows.map(r=>({t:Date.parse(r.last_changed||r.last_updated),v:r.state==='unknown'||r.state==='unavailable'||r.state===''?NaN:Number(r.state)})).filter(r=>Number.isFinite(r.t)).sort((x,y)=>x.t-y.t);if(!points.length)return null;
 if(metric==='energy'){let first=points.find(p=>p.t<=a+60000&&Number.isFinite(p.v)),last=points.filter(p=>p.t<=b&&Number.isFinite(p.v)).at(-1);if(!first||!last||last.t<first.t)return null;let sum=0,prior=first.v;for(let p of points.filter(p=>p.t>first.t&&p.t<=last.t)){if(!Number.isFinite(p.v))return null;if(p.v<prior)return null;sum+=p.v-prior;prior=p.v}return sum}
 let area=0,duration=0;for(let i=0;i<points.length;i++){let p=points[i],left=Math.max(a,p.t),right=Math.min(b,points[i+1]?.t??b);if(right>left&&Number.isFinite(p.v)){area+=p.v*(right-left);duration+=right-left}}return duration>=(b-a)*.75?area/duration:null;
}
function stateLabel(hass,s){if(!s)return 'Entité introuvable';if(s.state==='unavailable')return 'Indisponible';if(s.state==='unknown')return 'Inconnu';try{return hass?.formatEntityState?.(s)||s.state}catch{return s.state}}
function el(tag,txt){let e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;return e}
function button(txt,fn){let b=el('button',txt);b.type='button';b.addEventListener('click',fn);return b}
function field(name,input){let l=el('label');l.append(el('span',name),input);return l}
const STYLE=`
:host{display:block;color:var(--primary-text-color,#263f35);font-family:var(--paper-font-body1_-_font-family,system-ui,sans-serif)}
ha-card{overflow:hidden;padding:0;display:block;border-radius:var(--ha-card-border-radius,14px);background:var(--ha-card-background,#f8f7ef);border:1px solid var(--divider-color,#d7e0d1)}
header{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;padding:12px 14px}h2{font-size:17px;margin:0;font-weight:650}small,.muted{color:var(--secondary-text-color,#66786a);font-size:12px}
.actions{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.view-nav{display:flex;align-items:center;gap:4px;padding:4px;border-radius:13px;background:#e0e9e1;border:1px solid #cddbd0}.view-nav button{font-weight:650;font-size:18px;border-radius:10px;padding:7px 12px;box-shadow:0 2px 4px #24372d15}.view-nav select{font-weight:650;width:auto;max-width:145px;border-radius:10px;background:#386c58;color:white;border:0}.view-nav select option{background:#fff;color:#203a2b}button,select,input{font:inherit;color:inherit}button{border:1px solid var(--divider-color,#d7dfd1);background:var(--card-background-color,#fff);border-radius:8px;padding:8px 11px;cursor:pointer;min-height:36px}button:hover{background:#98b49738}button:disabled{opacity:.5;cursor:default}
.stage{position:relative;background:radial-gradient(ellipse at 50% 40%,#f6f3e7,#d9e3d6);overflow:hidden}.fixed-canvas{object-fit:contain;touch-action:pan-y}.stage.night{background:radial-gradient(ellipse at 50% 40%,#4c6076,#222d40)}canvas{display:block;width:100%;height:100%;touch-action:pan-y}.markers{position:absolute;inset:0;pointer-events:none}.marker{position:absolute;transform:translate(-50%,-50%);pointer-events:auto;border:2px solid #fff;box-shadow:0 2px 6px #0005;background:#34483e;color:white;border-radius:50%;min-width:32px;min-height:32px;padding:3px;font-size:15px}.weather-tag{position:absolute;top:7px;right:9px;display:flex;align-items:center;gap:6px;border-radius:12px;padding:6px 9px;background:#ffffffdb;color:#30453c;font-size:12px;box-shadow:0 2px 6px #0002}.stage[data-weather=rainy],.stage[data-weather=pouring],.stage[data-weather=lightning-rainy]{background:radial-gradient(ellipse,#dce5e9,#8399aa)}.stage[data-weather=snowy]{background:radial-gradient(ellipse,#fdfefe,#c1d3e2)}.stage[data-weather=cloudy],.stage[data-weather=fog]{background:radial-gradient(ellipse,#e6e9e9,#a8b8ba)}.energy-plot{position:absolute;transform:translate(-50%,-50%);background:#fffffff0;color:#253f34;box-shadow:0 3px 12px #20352d33;border-radius:10px;padding:7px;width:144px;text-align:center;display:grid;gap:3px;font-size:12px}.energy-bars{height:56px;position:relative;background:linear-gradient(to top,#b6c8bc 1px,transparent 1px);background-size:100% 25%;overflow:hidden}.energy-past,.energy-current{position:absolute;bottom:0;border-radius:3px 3px 0 0}.energy-past{left:28%;width:44%;border:1px dashed #7e8f91;background:#a5afb578}.energy-current{left:35%;width:30%;background:linear-gradient(90deg,#7bbb9e,#438569);box-shadow:4px 0 #30634b}.clock-tag{position:absolute;transform:translate(-50%,-50%);background:#263f35df;color:#fff;border-radius:4px;padding:2px 5px;font:bold 10px system-ui}.marker.on{background:#e2af3e;color:#292b20}.marker.bad{background:#788184}.marker.selected{outline:3px solid #6fbd91}.readout{position:absolute;transform:translate(-50%,-50%);background:#fffffff0;color:#253f34;box-shadow:0 3px 12px #20352d33;border:1px solid #aebfb0;border-radius:8px;padding:7px 10px;min-width:100px;max-width:210px;font-size:12px}.readout strong{display:block}.readout-row{display:flex;justify-content:space-between;gap:12px}.leader{position:absolute;height:2px;background:#486f58;transform-origin:0 50%}.leader:before{content:'';position:absolute;left:0;top:-3px;border-right:7px solid #486f58;border-top:4px solid transparent;border-bottom:4px solid transparent}.notice{padding:10px 14px;font-size:12px}.panel{padding:12px 14px;border-top:1px solid var(--divider-color,#d7dfd1);display:grid;gap:8px}label{display:grid;gap:5px;font-size:13px}select,input:not([type=checkbox]){width:100%;box-sizing:border-box;padding:9px;border:1px solid var(--divider-color,#d7dfd1);border-radius:7px;background:var(--card-background-color,#fff)}input[type=range]{accent-color:#5a8b6c;padding:0}input[type=color]{height:40px;padding:4px}p{margin:0}.error{color:var(--error-color,#b04938)}.editor{display:grid;gap:12px;padding:12px}.editor h3{margin:6px 0 0}.editor input[type=file]{font-size:12px}.editor button{justify-self:start}

.vmc-dock{display:flex;flex-wrap:wrap;gap:8px;padding:8px 12px;border-top:1px solid var(--divider-color,#dce5d8);background:var(--ha-card-background,#f8f7ef)}
.vmc-readout{display:grid;grid-template-columns:34px minmax(88px,1fr) auto;align-items:center;gap:9px;padding:8px 10px;border:1px solid var(--divider-color,#b8cdbd);border-radius:11px;background:var(--card-background-color,#fff);color:var(--primary-text-color,#294338);box-shadow:0 2px 6px #20352d14}
.leak-readout{display:flex;flex-direction:column;align-items:flex-start;gap:3px;padding:8px 12px;border-radius:11px;background:var(--card-background-color,#fff);border:1px solid var(--divider-color,#b8cdbd)}.leak-readout.wet{color:#8e2020;background:#ffe5e5;border-color:#bc3434}.leak-readout.wet small{color:inherit}.leak-readout:disabled{opacity:.8}.vmc-readout strong,.vmc-readout small{display:block}.vmc-readout .vmc-fan{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;border:1px solid #b7cfbb;background:#e3eee4;color:#3b7451;font-size:23px}.vmc-readout.high .vmc-fan{background:#dbf0e2;color:#176738}.vmc-readout button{border-radius:8px;padding:7px 10px;font-size:12px;font-weight:650}.vmc-readout.high button:not(:disabled){background:#386c58;color:#fff;border-color:#386c58}
`;
class RaptorHomeCard extends HTMLElement{
 constructor(){super();this.attachShadow({mode:'open'});this._view={angle:-Math.PI/4,zoom:1,night:false,fullWalls:false};this._selected=null;this._showInfo=true;this._pending=false;this._signature='';this._preview=false;this._showMarkers=true;this._energyCache=new Map();this._energyPending=new Set()}
 static getStubConfig(){return {type:'custom:raptor-home-design',controls:false,project:fresh(false),bindings:{},height:460}}
 static getConfigElement(){return document.createElement('raptor-home-design-editor')}
 getCardSize(){return Math.ceil((this._config?.height||460)/50)+3}
 getGridOptions(){return {columns:12,rows:10,min_rows:5}}
 set preview(v){this._preview=!!v;if(this.isConnected)this._renderPanel()}
 setConfig(raw){this._overrideMode=null;this._rootConfig=cleanConfig(raw);this._floorIndex=clamp(this._floorIndex||0,0,this._rootConfig.additionalFloors.length);this._selectFloor(this._floorIndex,false);this._view.night=this._config.night;this._nightMode=this._config.autoNight?'auto':this._config.night?'night':'day';if(this.isConnected)this._mount()}
 _selectFloor(i,mount=true){const root=this._rootConfig;this._floorIndex=i;let floor=i?root.additionalFloors[i-1]:root;this._config={...root,project:floor.project,bindings:floor.bindings,angle:floor.angle,floorName:floor.floorName,renderMode:this._overrideMode||root.renderMode};this._view.angle=this._config.angle;this._view.ghostWindows=this._config.project.ghostWindows;this._view.hideWindows=this._windowState?.[i]??(this._config.project.hideWindows===true);this._view.zoom=1;this._fixedIndex=0;this._selected=null;this._signature='';this._energyCache?.clear();if(mount&&this.isConnected)this._mount()}
 set hass(h){this._hass=h;if(this.isConnected&&this._config)this._sync()}
 _resetIdle(){
  if(this._idleTimer)clearTimeout(this._idleTimer);
  if(this._rootConfig?.wallIdle)this._idleTimer=setTimeout(()=>{if(this.isConnected)this._selectFloor(0)},120000)
 }
 connectedCallback(){if(this._config)this._mount();if(!this._idleEvent)this._idleEvent=()=>this._resetIdle();for(let key of ['pointerdown','keydown'])this.addEventListener(key,this._idleEvent,true)}
 disconnectedCallback(){if(this._idleTimer)clearTimeout(this._idleTimer);this._resize?.disconnect();this._resize=null;this._renderer?.dispose();this._renderer=null;this._fixedRenderer?.dispose();this._fixedRenderer=null;if(this._raf)cancelAnimationFrame(this._raf);this._raf=null;if(this._minuteTimer)clearInterval(this._minuteTimer);this._minuteTimer=null;if(this._motionTimer)clearTimeout(this._motionTimer);this._motionTimer=null}
 _mount(){
  this.disconnectedCallback();const root=this.shadowRoot;root.replaceChildren();let style=el('style',STYLE),card=el('ha-card'),head=el('header'),left=el('div'),title=el('h2',this._config.title||'Raptor Home Design');this._summary=el('small');left.append(title,this._summary);let actions=el('div');actions.className='actions';
  const meta=this._config.project.fixedView;this._displayMode=this._config.renderMode==='3d'?'3d':this._config.renderMode==='fixed'||meta?'fixed':'3d';
  this._rotationBtns=[button('↶',()=>this._turn(-1)),button('↷',()=>this._turn(1))];
  this._zoomBtns=[button('−',()=>{this._view.zoom=clamp(this._view.zoom/1.2,.4,3);this._schedule()}),button('+',()=>{this._view.zoom=clamp(this._view.zoom*1.2,.4,3);this._schedule()})];
  this._centerBtn=button('Centrer',()=>{this._view.zoom=1;this._view.angle=this._config.angle;this._fixedIndex=0;this._schedule()});
  let viewNav=el('div');viewNav.className='view-nav';viewNav.append(...this._rotationBtns);actions.append(viewNav,...this._zoomBtns,this._centerBtn,(this._nightBtn=button('Jour / Nuit',()=>{this._nightMode=({auto:'day',day:'night',night:'auto'})[this._nightMode]||'auto';this._schedule()})),button('Infos',()=>{this._showInfo=!this._showInfo;this._schedule()}),button('Commandes',()=>{this._showMarkers=!this._showMarkers;this._schedule()}));
  this._ghostBtn=button('Fenêtres',()=>{this._view.ghostWindows=!this._view.ghostWindows;this._schedule()});actions.append(this._ghostBtn);this._hideWindowsBtn=button('Masquer fenêtres',()=>{this._view.hideWindows=!this._view.hideWindows;(this._windowState??={})[this._floorIndex]=this._view.hideWindows;this._schedule()});actions.append(this._hideWindowsBtn);if(meta)actions.append(button(this._displayMode==='fixed'?'Passer en 3D':'Passer en images',()=>{this._overrideMode=this._displayMode==='fixed'?'3d':'fixed';this._config.renderMode=this._overrideMode;this._mount()}));
  if(this._rootConfig.additionalFloors.length){let sel=el('select');sel.setAttribute('aria-label','Étage');for(let [i,f] of [this._rootConfig,...this._rootConfig.additionalFloors].entries())sel.append(new Option(f.floorName,String(i)));sel.value=String(this._floorIndex);sel.addEventListener('change',()=>this._selectFloor(+sel.value));let down=button('↓',()=>this._selectFloor(this._floorIndex-1)),up=button('↑',()=>this._selectFloor(this._floorIndex+1));down.disabled=this._floorIndex===0;up.disabled=this._floorIndex===this._rootConfig.additionalFloors.length;down.setAttribute('aria-label','Niveau inférieur');up.setAttribute('aria-label','Niveau supérieur');viewNav.append(down,sel,up)}
  head.append(left,actions);this._stage=el('div');this._stage.className='stage';this._stage.style.height=this._config.height+'px';this._canvas=el('canvas');this._canvas.setAttribute('aria-label','Maquette interactive');this._markers=el('div');this._markers.className='markers';this._fixedCanvas=el('canvas');this._fixedCanvas.className='fixed-canvas';this._fixedCanvas.setAttribute('aria-label','Maquette en images fixes');this._fixedCanvas.style.display='none';this._stage.append(this._canvas,this._fixedCanvas,this._markers);this._vmcDock=el('div');this._vmcDock.className='vmc-dock';this._panel=el('div');this._panel.className='panel';this._status=el('div');this._status.className='notice';this._status.setAttribute('role','status');this._renderNotice=el('div');this._renderNotice.className='notice';this._renderNotice.style.display='none';card.append(head,this._stage,this._vmcDock,this._renderNotice,this._panel,this._status);root.append(style,card);this._fallback=null;
  if(this._displayMode==='3d')try{this._renderer=createRenderer(this._canvas,()=>this._schedule())}catch{this._renderer=null};if(meta)this._fixedRenderer=new FixedImageRenderer(this._fixedCanvas,()=>this._schedule());
  let drag=null;this._canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,a:this._view.angle};this._canvas.setPointerCapture?.(e.pointerId)});this._canvas.addEventListener('pointermove',e=>{if(drag&&Math.abs(e.clientX-drag.x)>4){this._view.angle=drag.a+(e.clientX-drag.x)*.012;this._schedule()}});for(const n of ['pointerup','pointercancel'])this._canvas.addEventListener(n,()=>drag=null);
  if(typeof ResizeObserver==='function'){this._resize=new ResizeObserver(()=>this._schedule());this._resize.observe(this._stage)}
  this._renderPanel();this._sync(true);if(typeof setInterval==='function')this._minuteTimer=setInterval(()=>this._schedule(),60000);
 }
 _turn(delta){if(this._actualMode==='fixed'){let n=this._config.project.fixedView?.views.length||1;this._fixedIndex=((this._fixedIndex||0)+delta+n)%n}else{this._view.angle+=delta*Math.PI/2}this._schedule()}
 _sync(force=false){
  if(!this._canvas)return;const p=this._config.project,ids=new Set(p.objects.flatMap(o=>[...entitiesFor(this._config,o),...(o.presenceEntities||[]),o.lockEntity,o.stateEntity,o.energyEntity]).filter(Boolean));
  if(p.weatherEntity)ids.add(p.weatherEntity);if(this._nightMode==='auto')ids.add('sun.sun');for(let a of p.annotations||[])for(let r of a.rows){if(r.entity)ids.add(r.entity);if(r.powerEntity)ids.add(r.powerEntity)}
  const states=[...ids].map(id=>{let st=stateOf(this._hass,id);return[id,st?.state,st?.attributes?.brightness,st?.attributes?.rgb_color,st?.attributes?.current_position,st?.attributes?.hvac_action,st?.attributes?.current_temperature,st?.attributes?.temperature]});
  let sig=JSON.stringify(states);if(force||sig!==this._signature){this._signature=sig;this._renderPanel();this._schedule()}
 }
 _schedule(){if(this._raf)return;this._raf=requestAnimationFrame(()=>{this._raf=null;if(this.isConnected)this._draw()})}
 _draw(){
  const p=this._config.project,states=Object.create(null),bound=p.objects.filter(o=>o.visible!==false&&(entitiesFor(this._config,o).length||o.lockEntity||o.stateEntity||o.presenceSchedule||o.presenceWhenCharging||o.presenceEntities?.length||o.season&&o.season!=='manual'||o.energyEntity));for(let o of bound)states[o.id]=objectVisual(o,this._config,this._hass);
  const sun=stateOf(this._hass,'sun.sun');this._view.night=this._nightMode==='auto'?(available(sun)?sun.state==='below_horizon':this._config.night):this._nightMode==='night';this._nightBtn.textContent=this._nightMode==='auto'?(this._view.night?'Auto · Nuit':'Auto · Jour'):this._view.night?'Nuit':'Jour';this._stage.classList.toggle('night',this._view.night);let weather=stateOf(this._hass,p.weatherEntity);this._stage.setAttribute('data-weather',available(weather)?weather.state:'');this._summary.textContent=p.rooms.length+' pièce(s) · '+bound.length+' entité(s) associée(s)';
  const meta=p.fixedView;let rendered=false,staticMode=false,result=null;
  if(this._displayMode==='3d')try{rendered=!!this._renderer?.draw(p,states,this._view)}catch{rendered=false}
  if(!rendered&&meta&&this._fixedRenderer){staticMode=true;try{result=this._fixedRenderer.draw(meta,this._fixedIndex||0,fixedMotionStates(p,states),this._view.night)}catch{result={error:true}}}
  this._actualMode=rendered?'3d':staticMode?'fixed':'plan';
  this._canvas.style.display=rendered?'block':'none';this._fixedCanvas.style.display=staticMode?'block':'none';if(this._fallback)this._fallback.style.display='none';
  if(!rendered&&!staticMode)this._fallbackDraw(p);
  this._summary.textContent+=(rendered?' · 3D interactive':staticMode?' · Vue fixe '+((this._fixedIndex||0)+1)+' / '+meta.views.length:' · Plan de secours');
  const msg=staticMode?(result?.error?'Image introuvable ou invalide : vérifier le dossier www ou réimporter le projet.':result?.loading?'Chargement des images locales…':''):!rendered?'Vue 2D de secours · aucune vue fixe disponible.':'';
  this._renderNotice.textContent=msg;this._renderNotice.style.display=msg?'block':'none';
  for(let b of this._rotationBtns)b.disabled=!rendered&&(!staticMode||meta.views.length<2);
  for(let b of this._zoomBtns)b.disabled=!rendered;this._ghostBtn.disabled=!rendered;this._hideWindowsBtn.disabled=!rendered;this._hideWindowsBtn.textContent=this._view.hideWindows?'Afficher fenêtres':'Masquer fenêtres';this._hideWindowsBtn.setAttribute('aria-pressed',String(!!this._view.hideWindows));if(this._motionTimer)clearTimeout(this._motionTimer);this._motionTimer=null;if(rendered&&typeof setTimeout==='function'&&bound.some(o=>states[o.id]?.available&&(o.type==='vmc_unit'&&o.modelVisible!==false||motionTypes.has(o.type)&&states[o.id]?.on))){const tick=()=>{if(!this.isConnected||!this._renderer){this._motionTimer=null;return}try{this._renderer.draw(p,states,this._view)}catch{}this._motionTimer=setTimeout(tick,120)};this._motionTimer=setTimeout(tick,120)};if(staticMode&&bound.some(o=>motionTypes.has(o.type)&&states[o.id]?.available&&states[o.id].on)&&meta.views[this._fixedIndex||0]?.layers.some(l=>motionTypes.has(p.objects.find(o=>o.id===l.id)?.type))){this._motionTimer=setTimeout(()=>{this._motionTimer=null;if(this.isConnected)this._schedule()},450)}this._ghostBtn.setAttribute('aria-pressed',String(!!this._view.ghostWindows));this._centerBtn.disabled=!rendered&&!staticMode;
  const point=(o,id=o.id)=>rendered?this._renderer.project(o):staticMode?this._fixedRenderer.project(meta,this._fixedIndex||0,id,this._stage.getBoundingClientRect()):this._fallbackProject(o);
  this._markers.replaceChildren();this._renderVmcDock(p,states);
  if(this._rootConfig.additionalFloors.length){let stairs=p.objects.find(o=>o.type==='stair_access'||o.type==='doublequarterstairs');if(stairs){let target=this._floorIndex+(stairs.type==='stair_access'?-1:1),pt=point(stairs);if(pt&&target>=0&&target<=this._rootConfig.additionalFloors.length){let b=button(target>this._floorIndex?'↑':'↓',()=>this._selectFloor(target));b.className='marker';b.title='Changer de niveau';b.setAttribute('aria-label',b.title);b.style.left=pt.x+'px';b.style.top=pt.y+'px';this._markers.append(b)}}}
  if(this._showMarkers)for(let o of bound){if(o.showMarker===false||o.type==='energy_chart'||o.type==='vmc_unit'||personTypes.has(o.type)||seasonalTypes.has(o.type))continue;let id=entityFor(this._config,o)||entitiesFor(this._config,o)[0],s=stateOf(this._hass,id),pt=point(o);
   if(o.id==='up-stair-light-1')pt=point(p.objects.find(x=>x.type==='stair_access')||o)||pt;
   if(['up-spot-parent-a','up-spot-bath-a'].includes(o.id)){let other=p.objects.find(x=>x.id===o.id.slice(0,-1)+'b'),q=other&&point(other);if(pt&&q)pt={x:(pt.x+q.x)/2,y:(pt.y+q.y)/2}}
   if(!pt)continue;let d=domain(id),st=states[o.id],icon=o.type==='leak_sensor'?'💧':o.type==='door_contact'?'▯':o.type==='vmc_unit'?(st.available?(st.on?'2':'1'):'?'):o.lockEntity&&st.locked===true?'🔒':o.lockEntity&&st.locked===false?'🔓':cameraTypes.has(o.type)?'◉':doorTypes.has(o.type)?(!st.available?'?':st.on?'▯':'▮'):({light:'✦',cover:'▤',climate:'♨',vacuum:'⦿',sensor:'ℹ',switch:'⏻',binary_sensor:'ℹ',camera:'◉',lock:'🔒'})[d]||'•';
   let b=button(icon,()=>{this._selected=o.id;this._renderPanel();this._schedule();if(cameraTypes.has(o.type)&&available(s)){this._showCamera(id);return}if(o.type==='control_button'&&this._canControl())this._actGroup(o,st.on?'off':'on')});
   b.className='marker'+(st.on?' on':'')+(!st.available?' bad':'')+(o.id===this._selected?' selected':'');if(d==='climate'&&st.available&&st.on)b.style.background='#b65b27';b.title=o.name+' · '+(d==='climate'?(st.available?(st.on?'Chauffage en cours':'Chauffage à l’arrêt'):'État inconnu'):o.type==='vmc_unit'?(st.available?(st.on?'Grande vitesse':'Petite vitesse'):'Vitesse inconnue'):stateLabel(this._hass,s))+(o.lockEntity?' · '+(st.locked===true?'Verrouillée':st.locked===false?'Déverrouillée':'Serrure inconnue'):'');b.setAttribute('aria-label',b.title);b.style.left=pt.x+'px';b.style.top=pt.y+'px';if(o.markerSize){b.style.width=o.markerSize+'px';b.style.height=o.markerSize+'px'}if(o.markerColor&&!st.on&&st.available)b.style.background=o.markerColor;if(o.type==='leak_sensor'&&st.on)b.style.background='#c73939';
   if(o.type==='control_button'){b.addEventListener('contextmenu',e=>{e.preventDefault();this._selected=o.id;this._renderPanel()})}
   this._markers.append(b)}
  if(this._showInfo){
   if(available(weather)){let box=el('div',({sunny:'☀','clear-night':'☾',cloudy:'☁',partlycloudy:'⛅',rainy:'🌧',pouring:'🌧',snowy:'❄',fog:'≋',lightning:'ϟ','lightning-rainy':'⛈'})[weather.state]||'☁');box.className='weather-tag';box.append(el('span',stateLabel(this._hass,weather)+(Number.isFinite(weather.attributes?.temperature)?' · '+weather.attributes.temperature+'°':'')));this._markers.append(box)}
   for(let o of p.objects.filter(o=>o.visible!==false&&o.type==='energy_chart')){let pt=point(o);if(pt)this._energyOverlay(o,pt)}
   for(let o of p.objects.filter(o=>o.visible!==false&&['wall_clock','clockgear','alarmclock'].includes(o.type)&&o.showMarker!==false)){let pt=point(o);if(!pt)continue;let v=el('div',new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}));v.className='clock-tag';v.style.left=pt.x+'px';v.style.top=(pt.y-21)+'px';this._markers.append(v)}
  }
  if(this._showInfo)for(let a of p.annotations||[]){if(a.visible===false)continue;const rows=a.rows.filter(r=>!r.powerEntity||stateOf(this._hass,r.powerEntity)?.state!=='off');if(!rows.length)continue;let room=p.rooms.find(r=>r.id===a.targetId),obj=p.objects.find(o=>o.id===a.targetId);if(!room&&!obj||obj?.visible===false)continue;let anchor=room?{x:room.x+room.w/2,z:room.z+room.d/2,h:0,elevation:.25,type:'rug'}:obj,pt=point(anchor,a.targetId);if(!pt)continue;let x=pt.x+a.dx,y=pt.y+a.dy;if(a.leader){let line=el('div');line.className='leader';line.style.left=pt.x+'px';line.style.top=pt.y+'px';line.style.width=Math.hypot(a.dx,a.dy)+'px';line.style.transform='rotate('+Math.atan2(a.dy,a.dx)+'rad)';this._markers.append(line)}let card=el('div');card.className='readout';card.style.left=x+'px';card.style.top=y+'px';if(a.title)card.append(el('strong',a.title));for(let r of rows){let row=el('div');row.className='readout-row';let st=this._hass?.connected===false?null:this._hass?.states?.[r.entity];let value=r.entity?(available(st)?stateLabel(this._hass,st):stateLabel(this._hass,st)):'—';row.append(el('span',r.label),el('b',value));card.append(row)}this._markers.append(card)}
 }
 _renderVmcDock(p,states){
  if(!this._vmcDock)return;let dock=this._vmcDock,vmcs=p.objects.filter(o=>o.type==='vmc_unit'&&o.visible!==false);dock.replaceChildren();let leaks=p.objects.filter(o=>o.type==='leak_sensor'&&o.visible!==false&&o.modelVisible===false&&entityFor(this._config,o));dock.style.display=vmcs.length||leaks.length?'flex':'none';
  for(let o of vmcs){let id=entityFor(this._config,o),s=stateOf(this._hass,id),st=states[o.id],ok=available(s),high=ok&&st?.on,box=el('div');box.className='vmc-readout'+(high?' high':'');let fan=el('span','✣');fan.className='vmc-fan';fan.setAttribute('aria-hidden','true');let details=el('div');details.append(el('strong','VMC'),el('small',!id?'Non associée':!ok?'Vitesse inconnue':high?'Grande vitesse':'Petite vitesse'));let b=button(ok?(high?'Petite vitesse':'Grande vitesse'):'Indisponible',()=>this._act(o.id,high?'off':'on'));b.disabled=!this._canControl()||!ok||this._pending||domain(id)!=='switch'||!actionFor(id,s,high?'off':'on');b.setAttribute('aria-label',ok?'Passer en '+(high?'petite vitesse':'grande vitesse'):'Vitesse VMC indisponible');box.append(fan,details,b);dock.append(box)}
  for(let o of leaks){let id=entityFor(this._config,o),s=stateOf(this._hass,id),wet=available(s)&&states[o.id]?.on,box=button('',()=>this.dispatchEvent(new CustomEvent('hass-more-info',{detail:{entityId:id},bubbles:true,composed:true})));box.className='leak-readout'+(wet?' wet':'');box.disabled=!available(s);box.append(el('strong','💧 '+o.name),el('small',!available(s)?'État inconnu — capteur indisponible':wet?'Fuite détectée !':'Aucune fuite'));if(wet)box.setAttribute('role','alert');dock.append(box)}
 }
 _fallbackDraw(p){
  if(!this._fallback){this._fallback=el('canvas');this._stage.insertBefore(this._fallback,this._markers);this._canvas.style.display='none'}this._fallback.style.display='block';const c=this._fallback,r=this._stage.getBoundingClientRect();c.width=Math.max(1,Math.round(r.width));c.height=Math.max(1,Math.round(r.height));let g=c.getContext('2d');if(!g)return;let xs=p.rooms.flatMap(v=>[v.x,v.x+v.w]).concat(p.objects.map(v=>v.x)),zs=p.rooms.flatMap(v=>[v.z,v.z+v.d]).concat(p.objects.map(v=>v.z));let lx=Math.min(0,...xs),lz=Math.min(0,...zs),hx=Math.max(1,...xs),hz=Math.max(1,...zs),scale=Math.min((c.width-35)/Math.max(1,hx-lx),(c.height-35)/Math.max(1,hz-lz));this._fallbackFrame={scale,x:c.width/2-(lx+hx)/2*scale,z:c.height/2-(lz+hz)/2*scale};let f=this._fallbackFrame;
  g.clearRect(0,0,c.width,c.height);for(let r of p.rooms){g.fillStyle=r.color;g.strokeStyle='#777b70';if(r.outline){g.beginPath();roomPoints(r).forEach(([x,z],i)=>i?g.lineTo(f.x+x*scale,f.z+z*scale):g.moveTo(f.x+x*scale,f.z+z*scale));g.closePath();g.fill();g.stroke();}else{g.fillRect(f.x+r.x*scale,f.z+r.z*scale,r.w*scale,r.d*scale);g.strokeRect(f.x+r.x*scale,f.z+r.z*scale,r.w*scale,r.d*scale);}g.fillStyle='#283c32';g.font='12px system-ui';g.fillText(r.name,f.x+r.x*scale+6,f.z+r.z*scale+15)}
  for(let o of p.objects){if(o.modelVisible===false||o.visible===false||!renderObjectVisible(o,Object.fromEntries([[o.id,objectVisual(o,this._config,this._hass)]])))continue;g.save();g.translate(f.x+o.x*scale,f.z+o.z*scale);g.rotate(o.rotation*Math.PI/180);if(o.type==='door_leaf'){let st=objectVisual(o,this._config,this._hass);if(o.hideDoorOnUnknown&&!st.available){g.restore();continue}if(st.on){g.translate(-o.w*.46*scale,0);g.rotate(Math.PI/2);g.translate(o.w*.46*scale,0)}}g.fillStyle=o.color;g.fillRect(-o.w*scale/2,-o.d*scale/2,o.w*scale,o.d*scale);g.restore()}
 }
 _fallbackProject(o){const f=this._fallbackFrame;return f?{x:f.x+o.x*f.scale,y:f.z+o.z*f.scale}:null}
 _canControl(){return this._config?.controls===true&&!this._preview&&this._hass?.connected!==false&&typeof this._hass?.callService==='function'}
 _renderPanel(){
  if(!this._panel||!this._config)return;let p=this._panel;p.replaceChildren();let objs=this._config.project.objects.filter(o=>o.visible!==false&&(entitiesFor(this._config,o).length||o.lockEntity||o.energyEntity));
  if(!this._config.project.rooms.length&&!this._config.project.objects.length){p.append(el('p','Importez un fichier .raptorhome via l’éditeur de la carte.'));return}
  if(!objs.length){p.append(el('p','Aucune entité associée. Ouvrez les paramètres de la carte pour choisir vos appareils.'));return}
  let sel=el('select');sel.append(new Option('Choisir un appareil…',''));for(let o of objs)sel.append(new Option(o.name,o.id));sel.value=this._selected||'';sel.addEventListener('change',()=>{this._selected=sel.value||null;this._renderPanel();this._schedule()});p.append(field('Appareils du plan',sel));let o=objs.find(o=>o.id===this._selected);if(!o)return;
  const id=entityFor(this._config,o)||entitiesFor(this._config,o)[0]||o.energyEntity,s=stateOf(this._hass,id);p.append(el('strong',o.name+' · '+(o.type==='vmc_unit'?(available(s)?s.state==='on'?'Grande vitesse':'Petite vitesse':'Vitesse inconnue'):stateLabel(this._hass,s))),el('small',id));if(domain(id)==='climate'){let current=s?.attributes?.current_temperature,target=s?.attributes?.temperature,v=objectVisual(o,this._config,this._hass);p.append(el('small',!v.available?'Chauffage : état inconnu':v.on?'Chauffage en cours':'Chauffage à l’arrêt'));if(Number.isFinite(current)||Number.isFinite(target))p.append(el('small',[Number.isFinite(current)?'Mesurée : '+current+' °C':'',Number.isFinite(target)?'Consigne : '+target+' °C':''].filter(Boolean).join(' · ')))}if(o.stateEntity)p.append(el('small','Retour réel : '+stateLabel(this._hass,stateOf(this._hass,o.stateEntity))));let row=el('div');row.className='actions';let more=button('Détails',()=>this.dispatchEvent(new CustomEvent('hass-more-info',{detail:{entityId:id},bubbles:true,composed:true})));more.disabled=!available(s)||this._hass?.connected===false;row.append(more);p.append(row);if(cameraTypes.has(o.type)){let cam=button('Afficher la caméra',()=>this._showCamera(id));cam.disabled=!available(s);row.append(cam)}if(o.lockEntity){p.append(el('small','Serrure : '+stateLabel(this._hass,stateOf(this._hass,o.lockEntity))))}if(o.type==='control_button'&&this._canControl()){row.append(button('Tout allumer',()=>this._actGroup(o,'on')),button('Tout éteindre',()=>this._actGroup(o,'off')));if(entitiesFor(this._config,o).length>1)return}
  if(!this._canControl()||!available(s)){p.append(el('small',this._hass?.connected===false?'Connexion perdue — commandes désactivées.':'Commandes désactivées ou état indisponible.'));return}
  const add=(name,action,value)=>{let b=button(name,()=>this._act(o.id,action,value));b.disabled=this._pending||!actionFor(id,s,action,value);row.append(b)};
  const d=domain(id),cap=capability(s);
  if(o.type==='vmc_unit'&&d==='switch'){add('Petite vitesse','off');add('Grande vitesse','on')}else if(['light','switch','fan','input_boolean','humidifier'].includes(d)){add('Allumer','on');add('Éteindre','off')}
  if(d==='vacuum'){add('Nettoyer','start');add('Retour station','dock')}
  if(d==='cover'){if(cap.features&1)add('Ouvrir','open');if(cap.features&8)add('Stop','stop');if(cap.features&2)add('Fermer','close')}
  const slider=(name,value,min,max,action)=>{let i=el('input');i.type='range';i.min=min;i.max=max;i.value=value;i.disabled=this._pending;i.addEventListener('change',()=>this._act(o.id,action,+i.value));p.append(field(name,i))};
  if(d==='light'&&cap.brightness)slider('Luminosité',Math.round(visualState(s).brightness),1,100,'brightness');
  if(d==='light'&&cap.color){let i=el('input');i.type='color';i.value=visualState(s).color;i.disabled=this._pending;i.addEventListener('change',()=>this._act(o.id,'color',i.value));p.append(field('Couleur',i))}
  if(d==='cover'&&(cap.features&4))slider('Ouverture %',visualState(s).position,0,100,'position');
 }
 _showCamera(id){if(domain(id)!=='camera'||!available(stateOf(this._hass,id)))return;this.dispatchEvent(new CustomEvent('hass-more-info',{detail:{entityId:id},bubbles:true,composed:true}))}
 async _actGroup(o,action){
  if(!this._canControl()||this._pending||!['on','off'].includes(action))return;
  const ids=entitiesFor(this._config,o),commands=ids.map(id=>({id,cmd:actionFor(id,stateOf(this._hass,id),action)})).filter(c=>c.cmd);
  if(!commands.length)return;if(action==='off'&&(o.confirmOff===true||commands.some(c=>['switch','fan','input_boolean'].includes(domain(c.id))))&&!confirm('Confirmer la coupure de '+o.name+' ?'))return;
  this._pending=true;this._status.textContent='Commande en cours…';let ok=0;try{for(let c of commands){await this._hass.callService(...c.cmd);ok++}this._status.textContent=ok+' commande(s) envoyée(s)'+(commands.length<ids.length?' · certains appareils indisponibles.':'.')}catch{this._status.textContent='Arrêt après '+ok+' commande(s) envoyée(s). Vérifiez les états.'}finally{this._pending=false;this._renderPanel();this._schedule()}
 }
 _energyOverlay(o,pt){
  let box=el('div');box.className='energy-plot';box.style.left=pt.x+'px';box.style.top=pt.y+'px';let id=o.energyEntity||entityFor(this._config,o),st=stateOf(this._hass,id);box.append(el('strong',o.name));if(!available(st)||!Number.isFinite(Number(st.state))){box.append(el('small','Capteur indisponible'));this._markers.append(box);return}
  let unit=st.attributes?.unit_of_measurement||'',period=o.energyPeriod||'day',metric=o.energyMetric||'power',key=id+':'+period+':'+metric,k=this._energyCache.get(key),fresh=k&&Date.now()-k.time<300000;
  box.append(el('small',stateLabel(this._hass,st)));if(!fresh&&!this._energyPending.has(key)&&this._hass?.callApi){this._energyPending.add(key);const generation=this._rootConfig;this._loadEnergy(id,period,metric,unit).then(v=>this._energyCache.set(key,{...v,time:Date.now()})).catch(()=>this._energyCache.set(key,{error:true,time:Date.now()})).finally(()=>{this._energyPending.delete(key);if(this.isConnected&&generation===this._rootConfig)this._schedule()})}
  if(!k)box.append(el('small',this._hass?.callApi?'Lecture de l’historique…':'Historique non disponible'));
  else if(k.error||k.current===null||k.previous===null)box.append(el('small','Historique incomplet / non disponible'));
  else{let graph=el('div');graph.className='energy-bars';let max=Math.max(k.current,k.previous,0.001),current=el('div'),past=el('div');current.className='energy-current';past.className='energy-past';current.style.height=clamp(k.current/max,0,1)*90+'%';past.style.height=clamp(k.previous/max,0,1)*90+'%';if(o.energyGhost!==false)graph.append(past);graph.append(current);box.append(graph,el('small',(period==='week'?'7 jours':'Jour')+' · '+k.current.toFixed(1)+' '+k.unit+(o.energyGhost!==false?' / préc. '+k.previous.toFixed(1):'')))}
  this._markers.append(box)
 }
 async _loadEnergy(id,period,metric,unit){
  if(!ENTITY_RE.test(id)||!this._hass?.callApi)throw Error('Historique indisponible');
  const end=new Date(),start=new Date(end);start.setHours(0,0,0,0);if(period==='week')start.setDate(start.getDate()-6);
  const prevStart=new Date(start);prevStart.setDate(prevStart.getDate()-(period==='week'?7:1));const prevEnd=new Date(prevStart.getTime()+end.getTime()-start.getTime());
  const query=(a,b)=>this._hass.callApi('GET','history/period/'+encodeURIComponent(a.toISOString())+'?filter_entity_id='+encodeURIComponent(id)+'&end_time='+encodeURIComponent(b.toISOString())+'&minimal_response&no_attributes&significant_changes_only=0');
  // One authenticated, read-only request at a time; compare equal elapsed durations.
  const current=await query(start,end),previous=await query(prevStart,prevEnd);
  return {current:historyValue(current?.[0],start,end,metric),previous:historyValue(previous?.[0],prevStart,prevEnd,metric),unit};
 }
 async _act(objectId,action,value){
  if(!this._canControl()||this._pending)return;const o=this._config.project.objects.find(o=>o.id===objectId);if(!o||o.visible===false)return;const id=entityFor(this._config,o),s=this._hass?.states?.[id],cmd=actionFor(id,s,action,value);if(!cmd)return;
  if(action==='off'&&(o.confirmOff===true||o.type!=='vmc_unit'&&['switch','fan','input_boolean'].includes(domain(id)))&&!confirm('Confirmer la coupure de '+o.name+' ?'))return;
  this._pending=true;this._renderPanel();this._schedule();this._status.textContent='Commande en cours…';
  try{await this._hass.callService(...cmd);this._status.textContent='Commande envoyée — état affiché selon Home Assistant.'}catch(e){this._status.textContent='Commande refusée ou échouée.'}finally{this._pending=false;this._renderPanel();this._schedule()}
 }
}
class RaptorHomeEditor extends HTMLElement{
 constructor(){super();this.attachShadow({mode:'open'});this._config=cleanConfig({});this._floorIndex=0;this._selected=null;this._filter='';this._error=''}
 set hass(h){const first=!this._hass;this._hass=h;if(first&&this.isConnected)this._render()}
 setConfig(raw){this._config=cleanConfig(raw);this._floorIndex=clamp(this._floorIndex||0,0,this._config.additionalFloors.length);if(this.isConnected)this._render()}
 connectedCallback(){this._render()}
 _commit(){this.dispatchEvent(new CustomEvent('config-changed',{detail:{config:copy(this._config)},bubbles:true,composed:true}));this._render()}
 _render(){
  const root=this.shadowRoot;root.replaceChildren(el('style',STYLE));let body=el('div');body.className='editor';root.append(body);
  let title=el('input');title.value=this._config.title;title.addEventListener('change',()=>{this._config.title=title.value;this._commit()});body.append(field('Titre',title));
  let floor=this._floorIndex?this._config.additionalFloors[this._floorIndex-1]:this._config;
  let selector=el('select');for(let [i,f] of [this._config,...this._config.additionalFloors].entries())selector.append(new Option(f.floorName,String(i)));selector.value=String(this._floorIndex);selector.addEventListener('change',()=>{this._floorIndex=+selector.value;this._selected=null;this._render()});body.append(field('Étage à configurer',selector));
  let floorName=el('input');floorName.value=floor.floorName;floorName.addEventListener('change',()=>{floor.floorName=floorName.value||'Étage';this._commit()});body.append(field('Nom de l’étage',floorName));
  const add=button('+ Ajouter un étage',()=>{this._config.additionalFloors.push(cleanFloor({floorName:'Étage '+(this._config.additionalFloors.length+1),project:fresh(false)}));this._floorIndex=this._config.additionalFloors.length;this._selected=null;this._commit()});add.disabled=this._config.additionalFloors.length>=11;body.append(add);
  if(this._floorIndex)body.append(button('Supprimer cet étage',()=>{if(confirm('Supprimer cet étage de la carte ? Le fichier original reste intact.')){this._config.additionalFloors.splice(this._floorIndex-1,1);this._floorIndex=0;this._selected=null;this._commit()}}));
  let replaceRoot=el('input');replaceRoot.type='checkbox';replaceRoot.checked=false;body.append(field('Pour un bâtiment complet, remplacer aussi le RDC (optionnel)',replaceRoot));let file=el('input');file.type='file';file.accept='.raptorhome,.json';file.addEventListener('change',async()=>{try{let f=file.files[0];if(!f)return;if(f.size>14e6)throw Error('Fichier trop volumineux. Utilisez l’export ZIP.');let input=JSON.parse(await f.text());if(input.additionalFloors?.length&&this._floorIndex!==0)throw Error('Sélectionnez le rez-de-chaussée pour importer le bâtiment complet.');this._config=importBuilding(this._config,input,this._floorIndex,replaceRoot.checked);this._selected=null;this._error='';this._commit()}catch(e){this._error=e.message;this._render()}});body.append(field('Importer / mettre à jour le plan .raptorhome',file));
  body.append(el('small',floor.project.name+' · '+floor.project.objects.length+' objets. Les liaisons existantes suivent les identifiants des objets. Un import multi-étages conserve le RDC par défaut.'));
  if(this._error){let e=el('p',this._error);e.className='error';body.append(e)}
  let controls=el('input');controls.type='checkbox';controls.checked=this._config.controls;controls.addEventListener('change',()=>{this._config.controls=controls.checked;this._commit()});body.append(field('Autoriser les commandes tactiles (désactivées par défaut)',controls));
  let mode=el('select');for(let [v,n] of [['auto','Automatique · vue fixe si disponible'],['fixed','Vue fixe · 1 ou 4 angles, sans WebGL'],['3d','3D interactive · rotation libre']])mode.append(new Option(n,v));mode.value=this._config.renderMode;mode.addEventListener('change',()=>{this._config.renderMode=mode.value;this._commit()});body.append(field('Mode de rendu',mode));body.append(el('small',floor.project.fixedView?'Vues fixes disponibles : '+floor.project.fixedView.views.length+' (jour et nuit).':'Aucune vue fixe exportée. Utilisez « Exporter HA fixe » dans le studio.'));
  let night=el('input');night.type='checkbox';night.checked=this._config.night;night.addEventListener('change',()=>{this._config.night=night.checked;this._commit()});body.append(field('Démarrer en mode nuit',night));
  let size=el('input');size.type='number';size.min=260;size.max=850;size.value=this._config.height;size.addEventListener('change',()=>{this._config.height=clamp(+size.value||460,260,850);this._commit()});body.append(field('Hauteur de la maquette (px)',size));
  const suggestions=floor.project.objects.filter(o=>o.entity&&ENTITY_RE.test(o.entity)&&this._hass?.states?.[o.entity]&&entityFor(floor,o)!==o.entity);
  if(suggestions.length)body.append(button('Valider les '+suggestions.length+' associations proposées',()=>{if(confirm('Associer les appareils proposés dans ce projet ? Aucune commande ne sera envoyée.')){for(let o of suggestions)setFloorBinding(this._config,floor,o,o.entity);this._commit()}}));
  body.append(el('h3','Associer un objet à une entité'));let select=el('select');select.append(new Option('Choisir un objet…',''));for(let o of floor.project.objects)select.append(new Option(o.name+(entityFor(floor,o)?' ✓':''),o.id));select.value=this._selected||'';select.addEventListener('change',()=>{this._selected=select.value||null;this._filter='';this._render()});body.append(field('Objet',select));let o=floor.project.objects.find(o=>o.id===this._selected);if(!o)return;
  let search=el('input');search.placeholder='Filtrer par nom ou identifiant…';search.value=this._filter;let entities=el('select');let current=entityFor(floor,o);
  const refreshList=()=>{entities.replaceChildren(new Option('Non associé',''));let all=Object.entries(this._hass?.states||{}).filter(([id,s])=>ENTITY_RE.test(id)&&(id+' '+(s.attributes?.friendly_name||'')).toLowerCase().includes(this._filter.toLowerCase())).sort(([a],[b])=>a.localeCompare(b)).slice(0,500);if(current&&!all.some(([id])=>id===current))all.unshift([current,this._hass?.states?.[current]||{}]);for(let [id,s] of all)entities.append(new Option((s.attributes?.friendly_name||id)+' — '+id,id));entities.value=current||''};search.addEventListener('input',()=>{this._filter=search.value;refreshList()});entities.addEventListener('change',()=>{let v=entities.value;setFloorBinding(this._config,floor,o,v);this._commit()});refreshList();body.append(field('Rechercher une entité',search),field('Entité Home Assistant',entities));
  if(o.entity&&ENTITY_RE.test(o.entity)&&o.entity!==current){let b=button('Utiliser la suggestion : '+o.entity,()=>{setFloorBinding(this._config,floor,o,o.entity);this._commit()});b.disabled=!this._hass?.states?.[o.entity];body.append(b)}
 }
}

if(!customElements.get('raptor-home-design'))customElements.define('raptor-home-design',RaptorHomeCard);
if(!customElements.get('raptor-home-design-editor'))customElements.define('raptor-home-design-editor',RaptorHomeEditor);
if(typeof window!=='undefined'){window.customCards=window.customCards||[];if(!window.customCards.some(c=>c.type==='raptor-home-design'))window.customCards.push({type:'raptor-home-design',name:'Raptor Home Design',description:'Maquette interactive 3D ou vues fixes légères depuis .raptorhome',preview:true})}

class RaptorHomeCardV15 extends RaptorHomeCard{
 static getStubConfig(){return {...super.getStubConfig(),type:'custom:raptor-home-design-v15'}}
 static getConfigElement(){return document.createElement('raptor-home-design-v15-editor')}
}

if(!customElements.get('raptor-home-design-v15'))customElements.define('raptor-home-design-v15',RaptorHomeCardV15);
if(!customElements.get('raptor-home-design-v15-editor'))customElements.define('raptor-home-design-v15-editor',class extends RaptorHomeEditor{});
if(typeof window!=='undefined'&&!window.customCards.some(c=>c.type==='raptor-home-design-v15'))window.customCards.push({type:'raptor-home-design-v15',name:'Raptor Home Design 0.15',description:'Maquette 3D ou PNG, compatible avec les cartes précédentes',preview:true});

class RaptorHomeCardMultiTest extends RaptorHomeCard{
 static getStubConfig(){return {...super.getStubConfig(),type:'custom:raptor-home-design-multi-test'}}
 static getConfigElement(){return document.createElement('raptor-home-design-multi-test-editor')}
}
if(!customElements.get('raptor-home-design-multi-test'))customElements.define('raptor-home-design-multi-test',RaptorHomeCardMultiTest);
if(!customElements.get('raptor-home-design-multi-test-editor'))customElements.define('raptor-home-design-multi-test-editor',class extends RaptorHomeEditor{});
if(typeof window!=='undefined'&&(window.customCards??=[] )&&!window.customCards.some(c=>c.type==='raptor-home-design-multi-test'))window.customCards.push({type:'raptor-home-design-multi-test',name:'Raptor Home Design · Multi-étages TEST',description:'Carte de validation isolée, sans remplacement de la carte actuelle.',preview:true});

// A non-destructive level host: existing card configs are passed through unchanged,
// including private/version-specific settings. It never sanitises or rebinds them.
// Read the authenticated dashboard's key only when the corresponding floor is selected.
// www serves only encrypted AES-GCM bytes; the private geometry is not retrievable anonymously.
async function unpackPrivateFloor(f,signal){
 if(!f.imagePack)return copy(f.card);
 const p=f.imagePack;if(!/^\/local\/raptorhome-[a-z0-9-]+-[0-9a-f]{16}\.bin$/.test(p.url)||!Number.isInteger(p.bytes)||p.bytes<16||p.bytes>20e6)throw Error('Paquet d’images invalide.');
 if(!globalThis.crypto?.subtle)throw Error('Les vues privées nécessitent une connexion HTTPS à Home Assistant.');
 const decode=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0)),key=decode(p.key),iv=decode(p.iv);if(key.length!==32||iv.length!==12)throw Error('Clé du plan invalide.');
 const response=await fetch(p.url,{method:'GET',mode:'same-origin',credentials:'same-origin',cache:'force-cache',signal});if(!response.ok)throw Error('Paquet d’images indisponible.');
 const cipher=await response.arrayBuffer();if(cipher.byteLength!==p.bytes)throw Error('Paquet d’images incomplet.');
 const secret=await crypto.subtle.importKey('raw',key,{name:'AES-GCM'},false,['decrypt']);const plain=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode('RaptorHome HD 1')},secret,cipher));if(signal?.aborted)throw new DOMException('Aborted','AbortError');
 if(plain.length<8||String.fromCharCode(...plain.subarray(0,4))!=='RHD1')throw Error('Format d’images invalide.');const len=new DataView(plain.buffer,plain.byteOffset,plain.byteLength).getUint32(4),start=8+len;if(len>2e6||start>plain.length)throw Error('Index d’images invalide.');
 const encoded=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(plain.subarray(8,start)));const memo=new Map();const inflate=o=>{if(Array.isArray(o))return o.map(inflate);if(o&&typeof o==='object'){if(Array.isArray(o.rhdImage)){const [off,len]=o.rhdImage;if(!Number.isInteger(off)||!Number.isInteger(len)||off<0||len<8||start+off+len>plain.length)throw Error('Référence d’image invalide.');const id=off+':'+len;if(!memo.has(id)){const data=plain.subarray(start+off,start+off+len);if(data[0]!==137||data[1]!==80||data[2]!==78||data[3]!==71)throw Error('PNG invalide.');let raw='';for(let i=0;i<data.length;i+=32766)raw+=String.fromCharCode(...data.subarray(i,i+32766));memo.set(id,'data:image/png;base64,'+btoa(raw))}return memo.get(id)}return Object.fromEntries(Object.entries(o).map(([k,v])=>[k,inflate(v)]))}return o};
 const card=copy(f.card);card.project.fixedView=inflate(encoded);return card;
}
class RaptorHomeLevelHost extends HTMLElement{
 constructor(){super();this.attachShadow({mode:'open'});this._active=0;this._cards=[];this._saved=[]}
 setConfig(config){
  if(!Array.isArray(config?.floors)||config.floors.length<1||config.floors.length>12)throw Error('Indiquer de 1 à 12 niveaux.');
  const floor=config.floors.map(f=>{if(typeof f?.floorName!=='string'||!f.floorName.trim()||!/^custom:raptor-home-design(?:-[a-z0-9-]+)?$/.test(f.card?.type||'')||f.card.type==='custom:raptor-home-design-level-host')throw Error('Chaque niveau nécessite une carte Raptor Home Design non imbriquée.');return copy(f)});
  this._floors=floor;this._saved=[];this._active=clamp(this._active,0,floor.length-1);if(this.isConnected)this._mount();
 }
 set hass(h){this._hass=h;let child=this._cards[this._active];if(child)child.hass=h;this._updateLeakDock()}
 connectedCallback(){if(this._floors)this._mount()}
 disconnectedCallback(){this._loadingFloor?.controller.abort();this._loadingFloor=null}
 getCardSize(){return this._cards[this._active]?.getCardSize?.()||6}
 _mount(){
  this._loadingFloor?.controller.abort();this._loadingFloor=null;this._cards=[];this._panels=[];this.shadowRoot.replaceChildren();let style=el('style',':host{display:block}.levels{display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;padding:8px 10px;background:var(--ha-card-background,#f7f9f7)}.levels button,.levels select{font:inherit;font-weight:650;padding:9px 14px;border-radius:12px;border:1px solid var(--divider-color,#cddbd0);background:var(--card-background-color,#fff);color:var(--primary-text-color,#263f35);box-shadow:0 2px 6px #24372d15}.levels select{background:#386c58;color:white}.levels select option{background:white;color:#24372d}.levels button:disabled{opacity:.35}.level-panel[hidden]{display:none}.leak-dock{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;padding:8px;background:var(--ha-card-background,#f7f9f7)}.leak-dock[hidden]{display:none}.leak-dock button{font:inherit;text-align:left;border:1px solid #879e95;border-radius:20px;padding:8px 14px;background:var(--card-background-color,#fff);color:var(--primary-text-color,#263f35);display:flex;flex-direction:column;gap:3px}.leak-dock button.wet{color:#8e2020;background:#ffe5e5;border-color:#bc3434}.leak-dock button:disabled{opacity:.7}.leak-dock small{font-size:.8em}.rotate{display:flex;gap:4px;padding-right:10px;border-right:1px solid var(--divider-color,#dce5d8)}');
  let card=el('ha-card'),nav=el('div');nav.className='levels';let select=el('select');select.setAttribute('aria-label','Niveau');for(let [i,f] of this._floors.entries())select.append(new Option(f.floorName,String(i)));this._select=select;select.addEventListener('change',()=>this._show(+select.value));this._prev=button('↓',()=>this._show(this._active-1));this._prev.setAttribute('aria-label','Niveau inférieur');this._next=button('↑',()=>this._show(this._active+1));this._next.setAttribute('aria-label','Niveau supérieur');let rotations=el('div');rotations.className='rotate';let left=button('↶',()=>this._cards[this._active]?._turn?.(-1)),right=button('↷',()=>this._cards[this._active]?._turn?.(1));left.setAttribute('aria-label','Tourner à gauche');right.setAttribute('aria-label','Tourner à droite');rotations.append(left,right);nav.append(rotations,this._prev,select,this._next);card.append(nav);
  this._floors.forEach(()=>{let panel=el('div');panel.className='level-panel';panel.hidden=true;card.append(panel);this._panels.push(panel);this._cards.push(null)});this._leakDock=el('div');this._leakDock.className='leak-dock';card.append(this._leakDock);this.shadowRoot.append(style,card);this._show(this._active)
 }
 _show(i){
  if(!Number.isInteger(i)||i<0||i>=this._floors.length)return;if(this._loadingFloor&&this._loadingFloor.index!==i){this._loadingFloor.controller.abort();this._loadingFloor=null}this._active=i;this._select.value=String(i);this._prev.disabled=i===0;this._next.disabled=i===this._floors.length-1;
  this._panels.forEach((p,j)=>{if(j!==i&&this._cards[j]){const child=this._cards[j];this._saved[j]={fixedIndex:child._fixedIndex||0,angle:child._view?.angle,zoom:child._view?.zoom,nightMode:child._nightMode,showInfo:child._showInfo,showMarkers:child._showMarkers,override:child._overrideMode};p.replaceChildren();this._cards[j]=null}p.hidden=j!==i});this._updateLeakDock();
  if(!this._cards[i]){
   let f=this._floors[i],tag=f.card.type.slice(7),panel=this._panels[i];
   const mount=async()=>{if(this._panels[i]!==panel||this._cards[i]||this._active!==i||this._loadingFloor?.index===i)return;const controller=new AbortController(),pending={index:i,controller};this._loadingFloor=pending;panel.replaceChildren(el('p','Chargement des images du niveau…'));try{const raw=f.imagePack?await unpackPrivateFloor(f,controller.signal):copy(f.card);if(controller.signal.aborted||this._active!==i||this._panels[i]!==panel)return;let child=el(tag),saved=this._saved[i];child.setConfig({...raw,...(saved?.override?{renderMode:saved.override}:{})});this._cards[i]=child;panel.replaceChildren(child);if(saved){child._fixedIndex=saved.fixedIndex;if(child._view){if(Number.isFinite(saved.angle))child._view.angle=saved.angle;if(Number.isFinite(saved.zoom))child._view.zoom=saved.zoom}if(saved.nightMode)child._nightMode=saved.nightMode;if(typeof saved.showInfo==='boolean')child._showInfo=saved.showInfo;if(typeof saved.showMarkers==='boolean')child._showMarkers=saved.showMarkers;child._schedule?.()}if(i===this._active&&this._hass)child.hass=this._hass}catch(e){if(!controller.signal.aborted&&this._active===i)panel.replaceChildren(el('p','Carte du niveau indisponible : '+e.message))}finally{if(this._loadingFloor===pending)this._loadingFloor=null}};
   if(customElements.get(tag))mount();else{panel.replaceChildren(el('p','Chargement de la ressource '+tag+'…'));customElements.whenDefined?.(tag).then(mount)}
  }else if(this._hass)this._cards[i].hass=this._hass;
 }
 _updateLeakDock(){
  if(!this._leakDock)return;const leaks=this._floors?.[this._active]?.leaks||[];this._leakDock.hidden=!leaks.length;const signature=JSON.stringify(leaks.map(x=>[x.entity,x.label,stateOf(this._hass,x.entity)?.state]));if(this._leakSignature===signature&&this._leakDock.childElementCount===leaks.length)return;this._leakSignature=signature;this._leakDock.replaceChildren();for(const x of leaks){if(!/^binary_sensor\.[a-z0-9_]+$/.test(x.entity))continue;const state=stateOf(this._hass,x.entity),ok=available(state)&&['on','off'].includes(state.state),wet=ok&&state.state==='on';let b=button('',()=>this.dispatchEvent(new CustomEvent('hass-more-info',{detail:{entityId:x.entity},bubbles:true,composed:true})));b.className=wet?'wet':'';b.disabled=!ok;b.append(el('strong','💧 '+x.label),el('small',!ok?'État inconnu':wet?'FUITE DÉTECTÉE':'Aucune fuite'));this._leakDock.append(b)}
 }
}
if(!customElements.get('raptor-home-design-level-host'))customElements.define('raptor-home-design-level-host',RaptorHomeLevelHost);
if(typeof window!=='undefined'&&!window.customCards.some(c=>c.type==='raptor-home-design-level-host'))window.customCards.push({type:'raptor-home-design-level-host',name:'Raptor Home Design · niveaux isolés',description:'Enveloppe non destructive pour conserver une carte Raptor existante telle quelle.',preview:false});

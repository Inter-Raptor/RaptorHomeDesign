const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');
class Element{
 constructor(){this.children=[];this.style={};this.events={};this.classList={toggle(){}};this.isConnected=false}
 attachShadow(){return this.shadowRoot=new Element()}
 append(...a){this.children.push(...a)} replaceChildren(...a){this.children=a} insertBefore(a,b){this.children.splice(this.children.indexOf(b),0,a)}
 setAttribute(){} addEventListener(n,f){this.events[n]=f}
 dispatchEvent(e){this.lastEvent=e;return true} getBoundingClientRect(){return{width:800,height:500}}
 getContext(t){return t==='webgl'?gl:null}
}
let drawCount=0,renderedStructureOpacity=false;const gl=new Proxy({getShaderParameter:()=>true,getProgramParameter:()=>true,getAttribLocation:()=>0,uniform1f:(u,v)=>{if(v===.12||v===.05)renderedStructureOpacity=true},drawArrays:(a,b,c)=>{drawCount=c},bufferData:(t,v)=>assert(v.every(Number.isFinite))},{get:(t,k)=>t[k]??(()=>{})});
const customElements={registry:{},get(n){return this.registry[n]},define(n,v){this.registry[n]=v}};
const context={console,AbortController,HTMLElement:Element,customElements,window:{},Option:class{constructor(t,v){this.textContent=t;this.value=v}},CustomEvent:class{constructor(type,v){this.type=type;Object.assign(this,v)}},document:{createElement:n=>new(customElements.get(n)||Element)},requestAnimationFrame:()=>1,cancelAnimationFrame:()=>{},confirm:()=>true,ResizeObserver:class{observe(){}disconnect(){}},devicePixelRatio:1};
vm.createContext(context);vm.runInContext(fs.readFileSync(path.join(__dirname,'../dist/RaptorHomeDesign.js'),'utf8'),context);

context.rdc=JSON.parse(fs.readFileSync(path.join(__dirname,'../examples/appartement-ouvert.raptorhome'),'utf8'));
context.building=JSON.parse(fs.readFileSync(path.join(__dirname,'../examples/appartement-deux-niveaux.raptorhome'),'utf8'));
vm.runInContext(`
const demo=apartmentMultiDemo(),upper=demo.additionalFloors[0].project;
if(!validBuilding(building)||!validBuilding(demo)||JSON.stringify(demo)!==JSON.stringify(building))throw Error('building schema or saved example mismatch');
for(let k of Object.keys(rdc))if(k!=='objects'&&JSON.stringify(rdc[k])!==JSON.stringify(demo[k]))throw Error('RDC properties changed: '+k);
if(JSON.stringify(rdc.objects)!==JSON.stringify(demo.objects.slice(0,132)))throw Error('RDC objects changed');
if(demo.objects.length!==137||upper.objects.length!==90||upper.rooms.length!==5||upper.objects.filter(o=>o.type==='roof_window').length!==2)throw Error('wrong upper/RDC counts');
for(let p of [demo,upper])for(let o of p.objects)if(o.texture||o.lockEntity||o.entity&&!/^[a-z][a-z0-9_]*\\.[a-z0-9_]+$/.test(o.entity))throw Error('personal media or invalid entity embedded');
if(demo.objects.find(o=>o.id==='v15-front-door')?.entity!=='binary_sensor.porte_entree_contact'||demo.objects.filter(o=>o.type==='leak_sensor'&&o.entity&&o.modelVisible===false).length!==2||upper.objects.filter(o=>o.entity).length!==28)throw Error('authorized example associations missing');
if(upper.rooms.some(r=>roomContains(r,.6,6.65)))throw Error('floor covers stair void');
if(upper.rooms.some(r=>!outlineValid(r))||!upper.walls.some(w=>w.heightStart&&w.heightEnd))throw Error('roof profiles missing');
let wrong=copy(demo);wrong.additionalFloors[0].project.rooms[0].outline=[[0,0],[1,1],[0,1],[1,0]];if(validBuilding(wrong))throw Error('self-intersecting floor accepted');
let p=copy(rdc),light=p.objects.find(o=>o.type==='spot');light.entity='light.private_test';light.controlEntities=['light.mock'];
let cfg=cleanConfig({type:'custom:raptor-home-design-multi-test',project:p,bindings:{[light.id]:'light.private_test'},controls:true,additionalFloors:[{floorName:'Autre niveau',project:fresh()}]});
let base=JSON.stringify(cfg.project),binding=JSON.stringify(cfg.bindings),unrelated=JSON.stringify(cfg.additionalFloors[0]);
importBuilding(cfg,demo);
if(JSON.stringify(cfg.project)!==base||JSON.stringify(cfg.bindings)!==binding||!cfg.controls||cfg.type!=='custom:raptor-home-design-multi-test')throw Error('existing RDC / binding / commands modified');
if(cfg.additionalFloors.length!==2||JSON.stringify(cfg.additionalFloors[1])!==unrelated)throw Error('unrelated floor lost');
let f=cfg.additionalFloors[0],phone=f.project.objects.find(o=>o.type==='phone_charge'),leak=f.project.objects.find(o=>o.type==='leak_sensor');
f.bindings[phone.id]='sensor.mock_charge';f.bindings[leak.id]='binary_sensor.mock_water';
importBuilding(cfg,demo);f=cfg.additionalFloors[0];
if(cfg.additionalFloors.length!==2||f.bindings[phone.id]!=='sensor.mock_charge')throw Error('floor reimport lost bindings or duplicated level');
let hs={connected:true,states:{'sensor.mock_charge':{state:'charging'},'binary_sensor.mock_water':{state:'on'}}};
if(!objectVisual(phone,f,hs).on||objectVisual(phone,{bindings:{}},hs).on||!objectVisual(leak,f,hs).on||actionFor('binary_sensor.mock_water',hs.states['binary_sensor.mock_water'],'off')!==null)throw Error('sensor or charging state invalid');
if(renderObjectVisible(phone,{})||!renderObjectVisible(phone,{[phone.id]:{on:true}}))throw Error('phone visibility invalid');
let empty=cleanConfig({project:fresh(false)});importBuilding(empty,demo);if(empty.project.objects.length!==137||empty.additionalFloors.length!==1||!empty.additionalFloors[0].project.rooms[0].outline)throw Error('new full building import failed');
let shared=empty.project.objects.find(o=>o.sharedFixture),upperShared=empty.additionalFloors[0].project.objects.find(o=>o.id===shared.id);
if(!upperShared?.sharedFixture||Math.abs(shared.elevation-upperShared.elevation-2.7)>1e-8)throw Error('shared stair fixture elevations');
setFloorBinding(empty,empty.additionalFloors[0],upperShared,'light.mock_stair');
if(empty.bindings[shared.id]!=='light.mock_stair'||empty.additionalFloors[0].bindings[shared.id]!=='light.mock_stair')throw Error('association not shared');
setFloorBinding(empty,empty,shared,'');if(empty.bindings[shared.id]||empty.additionalFloors[0].bindings[shared.id])throw Error('shared binding deletion');
if(upper.objects.find(o=>o.id==='up-beam-south').color!=='#302e2e'||upper.objects.find(o=>o.id==='up-beam-south-child').color==='#302e2e')throw Error('bath-only dark beam');
if(upper.objects.find(o=>o.id==='up-stairs-down').h!==2.7||upper.objects.find(o=>o.id==='up-atelier-cabinet').type!=='curtain_wardrobe')throw Error('upstairs stair or furniture missing');
const byId=id=>upper.objects.find(o=>o.id===id);
if(upper.objects.filter(o=>['beam','roof_brace'].includes(o.type)).some(o=>o.structureOpacity!==(o.type==='beam'?.12:.05)))throw Error('beam opacity');
if(byId('up-atelier-wardrobe').rotation!==270||byId('up-atelier-drawers').rotation!==270||byId('up-child-glass').rotation!==270||!byId('up-child-loftbed').ladderLeft)throw Error('room-facing furniture');
if(byId('up-child-glass').type!=='cube_shelf'||byId('up-child-cubes').type!=='glass_cabinet_drawers')throw Error('cabinet appearances not exchanged');
if(byId('up-child-glass').w!==.78||byId('up-child-glass').d!==.60||byId('up-child-cubes').w!==1.55||byId('up-child-cubes').d!==.42)throw Error('cabinet dimensions changed');
if(upper.objects.filter(o=>o.type==='triangle_wood_pendant').some(o=>o.lightTilt!==0||o.lightCone!==120))throw Error('bedside light not downward');
if(['up-door-parents','up-door-child'].some(id=>byId(id).showMarker!==false)||['up-contact-parents','up-contact-child','up-bath-leak'].some(id=>byId(id).modelVisible!==false))throw Error('door/leak marker still overlays model');
if(byId('up-child-glass').h!==1.3||byId('up-child-cubes').h!==2||byId('up-child-column').type!=='technical_chase'||byId('up-child-column').h!==2.28)throw Error('child room heights or technical chase');
if(byId('up-atelier-cabinet').rotation!==180||byId('up-atelier-cabinet').curtainCoverage!==.25||byId('up-landing-rail'))throw Error('curtain or blocked stair passage');
if(!byId('up-bath-shower').externalShowerScreen||!byId('up-bath-divider').asymmetricGlass||!byId('up-door-bath').centralGlass)throw Error('walk-in shower or bathroom door');
if(byId('up-bath-dehumidifier').w!==.25||byId('up-bath-dehumidifier').d!==.15||byId('up-bath-dehumidifier').h!==.5||byId('up-child-astronaut').h!==.225||!byId('up-astronaut-shelf'))throw Error('appliance or astronaut dimensions');
let parentDoor=byId('up-door-parents'),doorCfg={bindings:{[parentDoor.id]:'binary_sensor.mock_door'}},openDoor={states:{'binary_sensor.mock_door':{state:'on'}}},closedDoor={states:{'binary_sensor.mock_door':{state:'off'}}};
if(!objectVisual(parentDoor,doorCfg,openDoor).on||objectVisual(parentDoor,doorCfg,closedDoor).on||objectVisual(parentDoor,doorCfg,{connected:false}).available)throw Error('live door state');
let heat=byId('up-parent-radiator'),heatCfg={bindings:{[heat.id]:'climate.mock'}},heatRelay={...heat,stateEntity:'switch.mock_heat'},heatStates={states:{'climate.mock':{state:'heat',attributes:{hvac_action:'idle'}},'switch.mock_heat':{state:'off'}}};
if(objectVisual(heatRelay,heatCfg,heatStates).on)throw Error('thermostat heat mode mistaken for active heating');
heatStates.states['switch.mock_heat'].state='on';if(!objectVisual(heatRelay,heatCfg,heatStates).on)throw Error('heating relay ignored');heatStates.states['switch.mock_heat'].state='unavailable';if(objectVisual(heatRelay,heatCfg,heatStates).available)throw Error('unavailable relay represented as known');
let dehum=byId('up-bath-dehumidifier'),dcfg={bindings:{[dehum.id]:'switch.mock_dehum'}},ds={states:{'switch.mock_dehum':{state:'on'}}};
if(!objectVisual(dehum,dcfg,ds).on||layerKind(dehum)!=='state'||!motionTypes.has(dehum.type))throw Error('dehumidifier animation state');
let dstate={[dehum.id]:objectVisual(dehum,dcfg,ds)};if(!fixedMotionStates(upper,dstate,0)[dehum.id].on||fixedMotionStates(upper,dstate,450)[dehum.id].on||!dstate[dehum.id].on)throw Error('fixed animation phases or mutated real state');
let power={...dehum,visualThreshold:15},pcfg={bindings:{[dehum.id]:'sensor.mock_power'}};
if(objectVisual(power,pcfg,{states:{'sensor.mock_power':{state:'14'}}}).on||!objectVisual(power,pcfg,{states:{'sensor.mock_power':{state:'15'}}}).on)throw Error('laundry power threshold');
let vmc=byId('up-vmc'),vmcCfg={bindings:{[vmc.id]:'switch.mock_speed'}},low={states:{'switch.mock_speed':{state:'off'}}},high={states:{'switch.mock_speed':{state:'on'}}};
if(objectVisual(vmc,vmcCfg,low).on||!objectVisual(vmc,vmcCfg,high).on||!actionFor('switch.mock_speed',low.states['switch.mock_speed'],'on'))throw Error('VMC two speeds');
let sleeper=byId('up-parent-sleeper-left'),sleepCfg={bindings:{[sleeper.id]:'sensor.mock_phone'}};
if(!objectVisual(sleeper,sleepCfg,{states:{'sensor.mock_phone':{state:'charging'}}}).on||objectVisual(sleeper,sleepCfg,{states:{'sensor.mock_phone':{state:'discharging'}}}).on||renderObjectVisible(sleeper,{}))throw Error('sleeper charging');
let rule=byId('up-child-sleeper').presenceSchedule;
if(!scheduledPresence(rule,new Date('2027-01-01T19:00:00Z'),'Europe/Paris')||!scheduledPresence(rule,new Date('2027-01-02T06:29:00Z'),'Europe/Paris')||scheduledPresence(rule,new Date('2027-01-02T06:30:00Z'),'Europe/Paris')||scheduledPresence(rule,new Date('2027-01-01T18:59:00Z'),'Europe/Paris'))throw Error('schedule boundary');
const group=upper.objects.filter(o=>o.type==='stair_pendant');
if(group.length!==3||group.filter(o=>o.pendantCanopy).length!==1||group.some(o=>group.some(k=>Math.hypot(o.x-k.x,o.z-k.z)>.18)))throw Error('stair chandelier spacing');
if(upper.objects.filter(o=>o.type==='picture'&&o.mountWallId).length!==15||upper.objects.some(o=>o.mountWallId&&!upper.walls.some(w=>w.id===o.mountWallId)))throw Error('stair gallery');
const safe=cleanFloor({project:upper}).project;for(let o of upper.objects){let v=safe.objects.find(k=>k.id===o.id);for(let prop of ['structureOpacity','curtainCoverage','ladderLeft','centralGlass','externalShowerScreen','asymmetricGlass','pendantCanopy','mountWallId'])if(v[prop]!==o[prop])throw Error('property stripped: '+prop)}
let card=new RaptorHomeCardMultiTest();card.setConfig(cfg);card.hass={...hs,callService:()=>{throw Error('unexpected HA command')}};card.isConnected=true;card.connectedCallback();card._selectFloor(1);card._draw();if(card._config.floorName!=='Étage mansardé')throw Error('floor navigation');card._selectFloor(0);if(JSON.stringify(card._config.bindings)!==binding)throw Error('RDC bindings changed on navigation');card.disconnectedCallback();

let vmcCard=new RaptorHomeCardMultiTest();vmcCard.setConfig({project:upper,bindings:{[vmc.id]:'switch.mock_speed'},controls:true,renderMode:'3d'});vmcCard.hass={...low,callService:()=>{throw Error('unexpected automatic VMC command')}};vmcCard.isConnected=true;vmcCard.connectedCallback();vmcCard._draw();
if(vmcCard._vmcDock.style.display!=='flex'||vmcCard._vmcDock.children[0].children[1].children[1].textContent!=='Petite vitesse'||vmcCard._vmcDock.children[0].children[2].disabled)throw Error('VMC low bubble');
vmcCard.hass={...high,callService:()=>{throw Error('unexpected automatic VMC command')}};vmcCard._draw();if(vmcCard._vmcDock.children[0].children[1].children[1].textContent!=='Grande vitesse')throw Error('VMC high bubble');
vmcCard.hass={connected:false,states:high.states,callService:()=>{throw Error('disconnected command')}};vmcCard._draw();if(!vmcCard._vmcDock.children[0].children[2].disabled||vmcCard._vmcDock.children[0].children[1].children[1].textContent!=='Vitesse inconnue')throw Error('VMC unknown bubble safety');vmcCard.disconnectedCallback();
let leakObj=byId('up-bath-leak'),leakCard=new RaptorHomeCardMultiTest();
leakCard.setConfig({project:upper,bindings:{[leakObj.id]:'binary_sensor.mock_water',[parentDoor.id]:'binary_sensor.mock_door'},controls:true,renderMode:'3d'});leakCard.hass={states:{'binary_sensor.mock_water':{state:'on'},'binary_sensor.mock_door':{state:'on'}},callService:()=>{throw Error('unexpected automatic command')}};leakCard.isConnected=true;leakCard.connectedCallback();leakCard._draw();
let wetBubble=leakCard._vmcDock.children.find(x=>x.className?.includes('leak-readout'));if(!wetBubble?.className.includes('wet')||wetBubble.children[1].textContent!=='Fuite détectée !'||leakCard._markers.children.some(x=>x.title?.startsWith(parentDoor.name)))throw Error('water alert or door marker');
leakCard.hass={connected:false};leakCard._draw();let unknown=leakCard._vmcDock.children.find(x=>x.className?.includes('leak-readout'));if(!unknown.disabled||unknown.className.includes('wet')||!unknown.children[1].textContent.includes('État inconnu'))throw Error('water unavailable');
leakCard.disconnectedCallback();
class PrivateExisting extends HTMLElement{setConfig(c){this.config=c}set hass(h){this.h=h}getCardSize(){return 5}}
customElements.define('raptor-home-design-v171',PrivateExisting);
let legacy={type:'custom:raptor-home-design-v171',project:{fixedView:{format:'private-layout'}},bindings:{test:'light.mock'},controls:true,commandNotifications:true,ambiancePresets:[{name:'mock'}],wallIdle:{enabled:true}};
let host=new RaptorHomeLevelHost();host.setConfig({floors:[{floorName:'RDC',card:legacy},{floorName:'Étage',card:{type:'custom:raptor-home-design-multi-test',project:upper}}]});host.isConnected=true;host.connectedCallback();host.hass=hs;
let legacyCard=host._cards[0];if(JSON.stringify(legacyCard.config)!==JSON.stringify(legacy)||host.getCardSize()!==5)throw Error('legacy config altered');
host._show(1);host._show(0);if(host._cards[0]===legacyCard||host._cards[1]!==null||JSON.stringify(host._cards[0].config)!==JSON.stringify(legacy))throw Error('inactive card not released or legacy config altered');
`,context);assert(drawCount>0);assert(renderedStructureOpacity);console.log('PASS: identical RDC, private-association preservation, 5 polygons and stair void, rooftop windows, safe multi-floor import, isolated test card, no automatic commands, charging/leak sensors');

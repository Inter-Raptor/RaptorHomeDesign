const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(process.argv[2]||path.join(__dirname,'../editor/index.html'),'utf8').split('<script>')[1].split('</script>')[0];
const elements=new Map(),noop=()=>{},ctx=new Proxy({}, {get:()=>noop});
function element(tag='div'){return {tagName:tag,children:[],events:{},setPointerCapture:noop,classList:{toggle:noop},style:{},dataset:{},append(...a){this.children.push(...a)},setAttribute:noop,replaceChildren(...a){this.children=a},addEventListener(n,f){this.events[n]=f},getBoundingClientRect:()=>({width:1000,height:800,left:0,top:0}),getContext:t=>t==='webgl'?gl:ctx,click:noop,showModal(){this.open=true},close(){this.open=false}}}
const gl=new Proxy({getShaderParameter:()=>true,getProgramParameter:()=>true,getAttribLocation:()=>0,drawArrays:noop,bufferData:(target,v)=>assert(v.every(Number.isFinite))},{get:(t,k)=>t[k]??noop});
const context={console,document:{getElementById:id=>{if(!elements.has(id))elements.set(id,element());return elements.get(id)},querySelectorAll:()=>[],createElement:element,createTextNode:v=>v,addEventListener:noop},ResizeObserver:class{observe(){}},devicePixelRatio:1,crypto:require('node:crypto').webcrypto,setTimeout,clearTimeout,Math,confirm:()=>true,privateTest:!!process.argv[2]};
vm.createContext(context);vm.runInContext(src,context);vm.runInContext(`
if(privateTest){if(floorIndex!==1)throw Error('private boot did not show upper floor');if(editorBoundObjects().length!==28)throw Error('private upper associations missing')}
else{loadBuilding(apartmentMultiDemo());switchFloor(1);const lamps=model.objects.filter(o=>o.type==='stair_pendant');for(let o of lamps)o.entity='light.mock_stair';model.objects.find(o=>o.type==='vmc_unit').entity='switch.mock_vmc';model.objects.find(o=>o.type==='door_leaf').entity='binary_sensor.mock_door';render()}
const leak=model.objects.find(o=>o.type==='leak_sensor');
if(editorMarkers().some(o=>o.type==='leak_sensor'||o.id==='up-door-parents'||o.id==='up-door-child'))throw Error('door/leak markers still cover plan');
let leakBubble=$('infoDock').children.find(o=>o.className?.includes('leak-card'));if(!leakBubble)throw Error('water alert bubble missing');
leakBubble.onclick();if(!stateFor(leak).on||!$('infoDock').children.find(o=>o.className?.includes('leak-card')).className.includes('wet'))throw Error('leak simulation failed');
$('infoDock').children.find(o=>o.className?.includes('leak-card')).onclick();simMode=false;render();
const vmc=model.objects.find(o=>o.type==='vmc_unit');if(vmc.modelVisible!==false||renderObjectVisible(vmc,{}))throw Error('VMC mesh should be hidden');
let markers=editorMarkers();if(!markers.length||markers.some(o=>o.type==='vmc_unit'))throw Error('appliance marker selection');
if(new Set(markers.map(o=>o.entity||o.id)).size!==markers.length)throw Error('duplicate entity pins');
if(!$('overlay').children.some(o=>o.className?.startsWith('entity-pin')))throw Error('no visible pins');
let card=$('infoDock').children.find(o=>o.className?.includes('vmc-card'));if(!card)throw Error('VMC information bubble missing');
if(card.children[1].children[1].textContent!=='Vitesse inconnue · aperçu local')throw Error('invented current state');
card.children[2].onclick();if(!simMode||!stateFor(vmc).on)throw Error('VMC test high failed');
$('infoDock').children.find(o=>o.className?.includes('vmc-card')).children[2].onclick();if(stateFor(vmc).on)throw Error('VMC test low failed');
renderEntityDialog();if($('entityList').children.length!==editorBoundObjects().length)throw Error('entity dialog missing associations');
const stair=model.objects.find(o=>o.type==='stair_pendant');if(stair?.entity){editorSetSim(stair,true);if(model.objects.filter(o=>o.entity===stair.entity).some(o=>!stateFor(o).on))throw Error('duplicate shared fixture states not synchronized');}
showEntityMarkers=false;render();if($('overlay').children.some(o=>o.className?.startsWith('entity-pin')))throw Error('marker hide failed');showEntityMarkers=true;
switchFloor(0);if($('infoDock').children.some(o=>o.className?.includes('vmc-card')))throw Error('upstairs VMC leaked to ground floor');
if(privateTest&&(!$('infoDock').children.some(o=>o.dataset?.annotationId)||$('overlay').children.some(o=>o.className?.startsWith('info-card'))))throw Error('ground floor large bubbles not moved outside plan');
switchFloor(1);if(privateTest&&editorBoundObjects().length!==28)throw Error('bindings lost during navigation');
simMode=false;render();if(motionTimer)clearTimeout(motionTimer);
`,context);console.log('PASS: entity markers grouped; full entity list; VMC bubble outside canvas, local high/low; floor switching; no large default overlay');

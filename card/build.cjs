const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'editor/index.html'),'utf8');
const src=html.split('<script>')[1].split('</script>')[0];
function cut(a,b){const x=src.indexOf(a),y=src.indexOf(b,x+a.length);if(x<0||y<0)throw Error('Missing renderer anchor: '+a+' / '+b);return src.slice(x,y)}
const line=a=>cut(a,'\n');
const modelCode=cut('const catalog=','function fresh(')+line('function valid(m)')+'\n';
let engine=cut('const gl=c3.getContext','function render()').replace('preserveDrawingBuffer:true','preserveDrawingBuffer:false').replace("if(!gl){setMode('2d');toast('WebGL indisponible : plan 2D uniquement.');return}","if(!gl)return false;").replace('let {w,h,dpr}=size(c3),b=bounds();scene();','let {w,h,dpr}=size(c3),b=bounds();scene();').replace('gl.drawArrays(gl.TRIANGLES,0,verts.length/9)}','gl.drawArrays(gl.TRIANGLES,0,verts.length/9);return true}');
const common=`// Generated from editor/index.html by card/build.cjs. MIT.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),copy=v=>JSON.parse(JSON.stringify(v));
let idCounter=0;const uid=()=> 'demo-'+(++idCounter);
`;
const demo=cut('function fresh(','let model=fresh()');
const renderer=`
function createRenderer(c3,onChange=()=>{}){
let model,simStates={},angle=-Math.PI/4,zoom=1,nightMode=false,daylight=100,viewBounds3=null,fullWalls=false,pan={x:0,y:0},frame3=null;
${cut('function walls()','for(let [x,z,kind]')}
${line('function bounds()')}
function stateFor(o){return simStates[o.id]||(simStates[o.id]={on:conditionObject(o)&&!o.presenceWhenCharging&&!o.presenceSchedule&&o.type!=='phone_charge',brightness:85,color:'#ffd49a',position:100})}
function size(c){const r=c.getBoundingClientRect(),dpr=Math.min(globalThis.devicePixelRatio||1,1.5),w=Math.max(1,Math.round(r.width*dpr)),h=Math.max(1,Math.round(r.height*dpr));if(c.width!==w||c.height!==h){c.width=w;c.height=h}return{w,h,dpr}}
${engine}
textureRequestRender=onChange;
return {
 draw(project,states,view){if(!gl||gl.isContextLost?.()===true)return false;model={...project,ghostWindows:view.ghostWindows??project.ghostWindows,hideWindows:view.hideWindows??project.hideWindows};simStates=states;angle=view.angle;zoom=view.zoom;nightMode=view.night;daylight=view.daylight??(view.night?0:100);fullWalls=view.fullWalls;return draw3d()},
 project(o){if(!frame3)return null;if(o.type==='shutter'&&o.windowId)o=shutterAlignment(o)?.object||o;const f=frame3,x=o.x-f.b.x,z=o.z-f.b.z,d=x*Math.sin(angle)+z*Math.cos(angle),y=o.type==='stair_access'?0:elev(o)+o.h*.6;return{x:(f.w/2+(x*Math.cos(angle)-z*Math.sin(angle))*f.scale)/f.dpr,y:(f.h/2-((y*Math.cos(f.pitch)-d*Math.sin(f.pitch))*f.scale-f.h*(f.shift??.10)))/f.dpr}},
 dispose(){disposeTextures();if(gl){gl.deleteBuffer(buffer);gl.deleteProgram(program)}}
};
}
`;
const wrapper=fs.readFileSync(path.join(__dirname,'runtime.js'),'utf8');
const output=common+modelCode+demo+renderer+wrapper;
fs.writeFileSync(path.join(root,'dist','RaptorHomeDesign.js'),output);
const preview=fs.readFileSync(path.join(__dirname,'preview-template.html'),'utf8').replace('/* CARD_BUNDLE */',()=>output);
fs.writeFileSync(path.join(root,'card','preview.html'),preview);

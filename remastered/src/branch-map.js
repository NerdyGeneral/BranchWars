/* A single camera for the inline map and its full-window view. Temporary state
   is scoped to one player, bank and game, independent of saves and orders. */
(function(root){
'use strict';
let key,world,card,frame,art,view,land,stage;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const fmt=n=>Math.round(n*100)+'%';
const size=()=>({w:frame.clientWidth,h:frame.clientHeight});
function metrics(){
 const {w,h}=size(),unit=Math.min(w/world.width,h/world.height);
 return {w,h,unit,scale:unit*view.zoom};
}
function paint(){
 const {w,h,scale}=metrics();
 if(!scale)return;
 view.w=w;view.h=h;
 const width=world.width*scale,height=world.height*scale;
 const xRange=Math.max(0,(width-w)/2),yRange=Math.max(0,(height-h)/2);
 const panX=clamp((view.x-world.width/2)*scale,-xRange,xRange);
 const panY=clamp((view.y-world.height/2)*scale,-yRange,yRange);
 view.x=world.width/2+panX/scale;
 view.y=world.height/2+panY/scale;
 art.style.transform=`translate3d(${(w-width)/2-panX}px,${(h-height)/2-panY}px,0)`;
 if(view.scale===scale)return;
 view.scale=scale;
 art.style.width=width+'px';
 art.style.height=height+'px';
 const pitch=world.step*scale;
 art.style.setProperty('--pitch',pitch+'px');
 art.dataset.detail=pitch<99?'overview':pitch<153?'compact':pitch<220?'standard':'close';
 const readout=card.querySelector('.mapscale');
 readout.textContent=fmt(view.zoom);
 frame.classList.toggle('pannable',view.zoom>1);
 for(const action of ['in','out']){
   const button=card.querySelector('[data-act="mapzoom:'+action+'"]');
   const active=button===document.activeElement;
   button.disabled=action==='out'?view.zoom<=1:view.zoom>=6;
   if(active&&button.disabled)frame.focus({preventScroll:true});
 }
}
function pan(dx,dy){
 view.x-=dx/view.scale;view.y-=dy/view.scale;paint();
}
// The world point beneath the cursor (or between the fingers) stays put.
function zoomTo(zoom,point){
 const {w,h,unit,scale}=metrics();
 const x=point?point.x-w/2:0,y=point?point.y-h/2:0;
 view.zoom=clamp(zoom,1,6);
 view.x+=x*(1/scale-1/(unit*view.zoom));
 view.y+=y*(1/scale-1/(unit*view.zoom));
 paint();
}
function fit(){
 view.x=world.width/2;view.y=world.height/2;view.zoom=1;paint();
}
function zoom(action){
 if(action==='fit')return fit();
 // After a free wheel or pinch zoom, move to the next half step.
 const n=view.zoom*2;
 zoomTo((action==='in'?Math.floor(n)+1:Math.ceil(n)-1)/2);
}
function center(id,detail=false){
 const p=world.districts[id],{h,unit}=metrics();
 if(detail)view.zoom=clamp(Math.max(view.zoom,232/(world.step*unit)),1,6);
 // Leave space for the buildings above the label, even at maximum zoom.
 view.x=p.x;view.y=p.y-Math.min(65,h*.22/(unit*view.zoom));paint();
}
function city(index){
 const c=world.cities[index],{w,h,unit}=metrics();
 if(!c||world.count===1)return fit();
 view.x=c.x;view.y=c.y+c.height/2-24;
 view.zoom=clamp(Math.min(w/c.width,h/c.height)/unit,1,6);
 paint();
}
function controls(){
 const points=new Map();
 let dragging=false,moved=false;
 const local=e=>{
   const r=frame.getBoundingClientRect();
   return {x:e.clientX-r.left,y:e.clientY-r.top};
 };
 function gesture(){
   const [a,b]=points.values();
   return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:Math.hypot(a.x-b.x,a.y-b.y)}:a;
 }
 frame.addEventListener('pointerdown',e=>{
   if(e.button!==0||points.size>=2)return;
   if(!points.size)moved=false;
   points.set(e.pointerId,local(e));
   if(points.size===2)moved=true;
 });
 frame.addEventListener('pointermove',e=>{
   const start=points.get(e.pointerId);
   if(!start)return;
   const next=local(e),before=gesture();
   if(!moved&&Math.hypot(next.x-start.x,next.y-start.y)<5)return;
   if(!dragging){
     dragging=moved=true;
     frame.classList.add('dragging');
     for(const id of points.keys())frame.setPointerCapture(id);
   }
   points.set(e.pointerId,next);
   const after=gesture();
   if(before.span>0)zoomTo(view.zoom*after.span/before.span,before);
   pan(after.x-before.x,after.y-before.y);
 });
 function release(e){
   points.delete(e.pointerId);
   if(!points.size){dragging=false;frame.classList.remove('dragging')}
 }
 frame.addEventListener('pointerup',release);
 frame.addEventListener('pointercancel',release);
 frame.addEventListener('lostpointercapture',e=>{if(e.target===frame)release(e)});
 frame.addEventListener('pointerleave',e=>{if(!frame.hasPointerCapture(e.pointerId))release(e)});
 frame.addEventListener('click',e=>{
   if(moved&&e.detail){e.preventDefault();e.stopPropagation()}
   moved=false;
 },true);
 frame.addEventListener('dblclick',e=>{
   if(!e.target.closest('button'))zoomTo(view.zoom*1.5,local(e));
 });
 frame.addEventListener('wheel',e=>{
   if(!e.deltaY)return;
   if(!stage.open&&!e.ctrlKey&&((e.deltaY>0&&view.zoom<=1)||(e.deltaY<0&&view.zoom>=6)))return;
   e.preventDefault();
   const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?frame.clientHeight:1);
   zoomTo(view.zoom*Math.exp(-clamp(delta*(e.ctrlKey ? .007 : .002),-.5,.5)),local(e));
 },{passive:false});
 card.addEventListener('keydown',e=>{
   if(e.ctrlKey||e.metaKey||e.altKey||e.target.matches('select'))return;
   const action={'+':'in','=':'in','-':'out','0':'fit',Home:'fit'}[e.key];
   if(action){e.preventDefault();zoom(action);return}
   const shift={ArrowUp:[0,80],ArrowDown:[0,-80],ArrowLeft:[80,0],ArrowRight:[-80,0]}[e.key];
   if(shift){e.preventDefault();pan(...shift)}
 });
 // Keyboard navigation must also bring off-screen districts into view.
 frame.addEventListener('focusin',e=>{
   if(!e.target.matches('button:focus-visible'))return;
   const r=frame.getBoundingClientRect(),q=e.target.getBoundingClientRect();
   if(q.left>=r.left&&q.right<=r.right&&q.top>=r.top&&q.bottom<=r.bottom)return;
   const plot=e.target.closest('[data-district]');
   if(plot)center(plot.dataset.district);
   else if(e.target.matches('.citysign')){
     const c=world.cities[Number(e.target.dataset.act.split(':')[1])];
     view.x=c.x;view.y=c.y;paint();
   }
 });
}
function resize(){
 if(!frame?.isConnected)return;
 // Keep a visible selection on screen through rotation and window changes.
 // A player who has panned away from that district stays where they were.
 const p=world.districts[view.lastDistrict];
 const visible=p&&Math.abs(p.x-view.x)*view.scale<=view.w/2&&Math.abs(p.y-view.y)*view.scale<=view.h/2;
 paint();
 if(visible){
   const pin=card.querySelector('.pin.active').getBoundingClientRect(),r=frame.getBoundingClientRect();
   if(pin.left<r.left||pin.right>r.right||pin.top<r.top||pin.bottom>r.bottom)center(view.lastDistrict);
 }
}
const observer=new ResizeObserver(resize);
function expand(){
 if(stage.open)return;
 const dock=card.parentElement;
 stage.dataset.height=dock.offsetHeight;
 dock.style.height=stage.dataset.height+'px';
 document.body.append(stage);
 stage.replaceChildren(card);
 card.classList.add('expanded');
 stage.showModal();
 frame.focus({preventScroll:true});
 resize();
}
function close(focus=true){
 if(!stage?.open)return;
 const dock=document.querySelector('.mapdock');
 const toast=stage.querySelector('#toast');
 if(toast)document.body.append(toast);
 stage.close();
 if(dock){
   dock.style.height='';
   card.classList.remove('expanded');
   dock.append(card);
   resize();
   if(focus)card.querySelector('.expandmap').focus({preventScroll:true});
 }else card.remove();
 stage.remove();
}
function reset(){
 observer.disconnect();
 close(false);
 key=view=card=art=frame=null;
}
function mount(node,identity,layout,district){
 observer.disconnect();
 if(!node){close(false);card=frame=art=null;return}
 const fresh=key!==identity||world?.count!==layout.count;
 const returning=!card;
 const active=stage?.open&&document.activeElement;
 key=identity;world=layout;card=node;
 if(!stage){
   stage=document.createElement('dialog');
   stage.id='map-window';
   stage.setAttribute('aria-label','Regional branch map');
   stage.addEventListener('cancel',e=>{e.preventDefault();close()});
 }
 if(stage.open){
   card.parentElement.style.height=stage.dataset.height+'px';
   card.classList.add('expanded');stage.querySelector('.mapcard').replaceWith(card);
 }
 frame=card.querySelector('.mapframe');art=card.querySelector('.mapart');
 if(land?.dataset.count!==String(world.count)){
   art.insertAdjacentHTML('afterbegin',RegionArt.draw(world));
   land=art.firstElementChild;land.dataset.count=world.count;
 }else art.prepend(land);
 // Keep the cached scenery, replacing only plots that now have a landmark.
 const changed=new Set(Array.from(art.querySelectorAll('.landmark44'),el=>el.parentElement.dataset.district));
 for(const old of land.querySelectorAll('[data-skyline]'))old.style.display=changed.has(old.dataset.skyline)?'none':'';
 if(fresh){
   view={zoom:1};
   const pitch=world.step*metrics().unit;
   view.zoom=clamp(Math.max(world.count>1?1.25:1.08,165/pitch),1,4);
   if(world.count===1&&view.zoom===1.08){
     view.x=world.width/2;view.y=world.height/2;paint();
   }else center(district);
 }else{
   view.scale=null;
   if(returning&&district!==view.lastDistrict)center(district);
   else paint();
 }
 view.lastDistrict=district;
 controls();observer.observe(frame);
 if(active&&!document.querySelector('#box[open]')){
   const target=active.matches('select')?card.querySelector('[data-key="city"]'):card.querySelector('.pin.active');
   target?.focus({preventScroll:true});
 }
}
root.BranchMap={mount,reset,expand,close,fit,zoom,city,center};
})(globalThis);

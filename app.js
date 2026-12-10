import { setupMusic } from './music.js';
import { tools } from './content.js';
import { openTool, setArtifacts } from './interactions.js';
import { SmoothScroll, buildTimeline, sampleTimeline, clamp, damp } from './motion.js';

const $=selector=>document.querySelector(selector);
setupMusic();
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const walker=new SmoothScroll({reducedMotion});
const bridges=['الكلمة نفسها… وقد ترى فيها لونًا آخر.','اقتربت من اللُّب. جرّب الآن أن تبتعد.','عاد المشهد إلى حجمه. ماذا لو قلّبت الزمن؟','للزمن زاوية، وللآخر زاوية أيضًا.','وراءك حكايات. وأمامك خطوة.','ست عدسات. والمشهد الذي ستعود إليه، مشهدك.'];
let museum=null,current=-1,timeline=[],chapterOffsets=[],lastTime=0,previousShot=null,drag=null,pointer={x:-100,y:-100,sx:-100,sy:-100,visible:false,overUI:false},hovered=-1,lastPick=0;

tools.forEach((tool,index)=>{
  const chapter=document.createElement('article');chapter.className='chapter';chapter.id=`tool-${index}`;chapter.setAttribute('aria-labelledby',`title-${index}`);
  chapter.innerHTML=`<div class="exhibit-panel reveal-on-scroll"><div class="eyebrow">${tool.lens}</div><h2 id="title-${index}">${tool.name}</h2><p class="tag">${tool.tag}</p><div class="panel-separator"></div><p>${tool.desc}</p><div class="panel-meta">${tool.need}</div><button class="primary discover" data-tool="${index}">جرّب هذه العدسة <span aria-hidden="true">＋</span></button></div><div class="exhibit-panel secondary-panel reveal-on-scroll"><div class="eyebrow">سؤال يبقى معك</div><p class="question">${tool.question}</p><p>${tool.piece}</p><button class="detail-link discover" data-tool="${index}">افتح مساحة التأمل</button></div><div class="bridge reveal-on-scroll">${bridges[index]}</div>`;
  $('#chapters').append(chapter);
  const step=document.createElement('button');step.setAttribute('aria-label',tool.name);step.title=tool.name;step.onclick=()=>go(index);$('#steps').append(step);
  const item=document.createElement('button'),name=document.createElement('strong'),need=document.createElement('small');name.textContent=tool.name;need.textContent=tool.need;item.append(name,need);item.onclick=()=>{$('#index').close();go(index);if(!museum)openTool(index);};$('#toolList').append(item);
});
document.querySelectorAll('.discover').forEach(button=>button.onclick=()=>openTool(+button.dataset.tool));
document.querySelectorAll('.reveal').forEach((el,index)=>el.style.setProperty('--order',index));
const observer=new IntersectionObserver(entries=>entries.forEach(entry=>entry.target.classList.toggle('is-visible',entry.isIntersecting)),{rootMargin:'0px 0px -8% 0px',threshold:.05});
document.querySelectorAll('.reveal-on-scroll').forEach(el=>observer.observe(el));

function measure(){chapterOffsets=Array.from(document.querySelectorAll('.chapter'),el=>el.getBoundingClientRect().top+scrollY);timeline=buildTimeline(chapterOffsets,innerHeight,$('#ending').getBoundingClientRect().top+scrollY);}
function go(index){
  if(index<0){walker.to(0);return;}
  index=clamp(index,0,tools.length-1);walker.to(chapterOffsets[index]+innerHeight*.3);
}
$('#enter').onclick=()=>walker.to($('#hall').getBoundingClientRect().top+scrollY-innerHeight*.08);
$('#tour').onclick=()=>go(0);$('.brand').onclick=e=>{e.preventDefault();go(-1);};$('#restart').onclick=()=>go(-1);
$('.skip-link').onclick=e=>{e.preventDefault();walker.to(chapterOffsets[0]+innerHeight*.3);};
$('#list').onclick=()=>$('#index').showModal();$('#next').onclick=()=>go(current+1);$('#prev').onclick=()=>go(current-1);
document.querySelectorAll('.close').forEach(button=>button.onclick=()=>button.closest('dialog').close());
document.querySelectorAll('dialog').forEach(dialog=>dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}));

function updateHUD(shot,y){
  const index=shot.focus>.1?shot.index:-1;
  if(index!==current){current=index;$('#place').textContent=index<0?'القاعة / رحلة ألباب':`القاعة / ${tools[index].name}`;$('#count').textContent=index<0?'٦ أدوات':`${index+1} / ٦`;$('#prev').disabled=index<0;$('#next').disabled=index===5;document.querySelectorAll('#steps button').forEach((button,i)=>{button.classList.toggle('active',i===index);button.setAttribute('aria-current',i===index?'step':'false');});}
  $('#progress').style.transform=`scaleX(${clamp(y/Math.max(1,document.documentElement.scrollHeight-innerHeight))})`;
}
window.addEventListener('keydown',event=>{
  if(document.querySelector('dialog[open]')||event.ctrlKey||event.metaKey||event.altKey||/INPUT|TEXTAREA|SELECT/.test(event.target.tagName)||event.target.isContentEditable)return;
  if(['ArrowLeft','ArrowRight'].includes(event.key)){event.preventDefault();go(current+(event.key==='ArrowLeft'?1:-1));}
  else if(['ArrowDown','ArrowUp','w','s','PageDown','PageUp','Home','End'].includes(event.key)){
    event.preventDefault();let y=walker.target;const size=event.key.startsWith('Page')?innerHeight*.85:125;
    if(['ArrowDown','s','PageDown'].includes(event.key))y+=size;else if(event.key==='Home')y=0;else if(event.key==='End')y=walker.max();else y-=size;
    walker.to(y,.6);
  }else if(event.key.toLowerCase()==='e'&&current>=0){openTool(current);}
});
window.addEventListener('pointermove',event=>{
  if(event.pointerType==='touch')return;
  pointer.x=event.clientX;pointer.y=event.clientY;pointer.visible=true;pointer.overUI=!!event.target.closest('button,a,input,textarea,dialog');
  if(museum){museum.mouse.x=(event.clientX/innerWidth-.5)*2;museum.mouse.y=(event.clientY/innerHeight-.5)*2;}
  if(drag&&museum){const distance=event.clientX-drag.x;drag.distance=Math.max(drag.distance,Math.abs(distance));museum.artifacts[drag.index].userData.pivot.rotation.y=drag.rotation+distance*.006;}
},{passive:true});
document.addEventListener('pointerleave',()=>{pointer.visible=false;if(museum)museum.mouse.x=museum.mouse.y=0;});
$('#museum').addEventListener('pointerdown',event=>{if(!museum||document.querySelector('dialog[open]'))return;const index=museum.pick(event.clientX,event.clientY);if(index<0)return;drag={x:event.clientX,y:event.clientY,distance:0,index,rotation:museum.artifacts[index].userData.pivot.rotation.y};if(event.pointerType!=='touch')$('#museum').setPointerCapture(event.pointerId);});
$('#museum').addEventListener('pointerup',event=>{if(!drag)return;const d=drag;drag=null;if(d.distance<7&&Math.abs(event.clientY-d.y)<7){if(current===d.index)openTool(d.index);else go(d.index);}});
$('#museum').addEventListener('pointercancel',()=>drag=null);
$('#museum').addEventListener('webglcontextlost',event=>{event.preventDefault();document.documentElement.classList.add('no-3d');$('#fallback').hidden=false;museum=null;});
let resizeTimer;window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{measure();museum?.resize();},120);});

function frame(timestamp){
  const dt=lastTime?Math.min((timestamp-lastTime)/1000,.05):1/60;lastTime=timestamp;
  const y=walker.update(dt),shot=sampleTimeline(timeline,y);previousShot=shot;
  if(!document.hidden&&museum){
    try{museum.update(dt,shot);}catch(error){console.error(error);$('#fallback').hidden=false;museum=null;document.documentElement.classList.add('no-3d');}
  }
  updateHUD(shot,y);
  const cursor=$('#cursor');
  if(museum&&!reducedMotion&&matchMedia('(pointer:fine)').matches){
    pointer.sx=damp(pointer.sx,pointer.x,15,dt);pointer.sy=damp(pointer.sy,pointer.y,15,dt);cursor.style.transform=`translate(${pointer.sx-20}px,${pointer.sy-20}px)`;
    if(timestamp-lastPick>65&&!drag){hovered=pointer.overUI?-1:museum.pick(pointer.x,pointer.y);lastPick=timestamp;}
    cursor.style.opacity=pointer.visible&&hovered>=0&&!document.querySelector('dialog[open]')?'1':'0';cursor.classList.toggle('is-object',hovered>=0);cursor.classList.toggle('is-link',pointer.overUI);
  }
  requestAnimationFrame(frame);
}

measure();
try{
  await Promise.race([document.fonts.load('500 55px Alexandria'),new Promise(resolve=>setTimeout(resolve,3000))]);
  const {MuseumScene}=await import('./scene.js');museum=new MuseumScene($('#museum'),tools,{reducedMotion});setArtifacts(museum.artifacts.map(art=>art.userData.pivot));
  window.__albabDiagnostics=museum.diagnostics;
}catch(error){console.error(error);$('#fallback').hidden=false;document.documentElement.classList.add('no-3d');window.__albabDiagnostics={webgl:false,error:String(error)};}
measure();document.documentElement.classList.add('is-ready');$('#prev').disabled=true;requestAnimationFrame(frame);

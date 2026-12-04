// Official PlayCanvas GS renderer; shares the calibrated AR asset without loading its SDK.
import { createAssembly } from '../cabbage-ar/assembly.js';
const canvas=document.querySelector('#scene'), status=document.querySelector('#status');
const tellParent=type=>{if(window.parent!==window)window.parent.postMessage({type},location.origin);};
let app;
try {
  const pc=await import('../cabbage-ar/vendor/playcanvas.js');
  app=new pc.Application(canvas,{graphicsDeviceOptions:{deviceTypes:['webgl2'],antialias:false}});
  app.setCanvasFillMode(pc.FILLMODE_FILL_WINDOW);app.setCanvasResolution(pc.RESOLUTION_AUTO);
  app.graphicsDevice.maxPixelRatio=Math.min(devicePixelRatio,1.5);app.scene.toneMapping=pc.TONEMAP_NONE;
  const camera=new pc.Entity('Camera');camera.addComponent('camera',{clearColor:new pc.Color(38/255,45/255,50/255),nearClip:.015,farClip:10,fov:45});app.root.addChild(camera);
  const model=new pc.Entity('Cabbage 42cm');model.setLocalEulerAngles(0,0,180);app.root.addChild(model);
  const asset=new pc.Asset('Cabbage','gsplat',{url:'../cabbage-ar/assets/cabbage-42cm.compressed.ply'});app.assets.add(asset);
  const target=new pc.Vec3(0,.22,0),pointers=new Map();
  const fit=()=>Math.max(.86,.25/(Math.tan(Math.PI/8)*(innerWidth/innerHeight)));
  let azimuth=-Math.PI*2/3,elevation=.12,distance=fit(),gesture=null,ready=false;
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  function update(){camera.setPosition(distance*Math.sin(azimuth)*Math.cos(elevation),target.y+distance*Math.sin(elevation),distance*Math.cos(azimuth)*Math.cos(elevation));camera.lookAt(target);canvas.dataset.azimuth=String(azimuth);canvas.dataset.distance=String(distance);}
  function zoom(factor){distance=clamp(distance*factor,.38,2.5);update();}
  function gestureNow(){const p=[...pointers.values()];return p.length>=2?{count:2,span:Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y)}:p.length?{count:1,...p[0]}:null;}
  canvas.addEventListener('pointerdown',e=>{if(!ready)return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);gesture=gestureNow();});
  canvas.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});const next=gestureNow();
    if(gesture?.count===1&&next?.count===1){azimuth-=(next.x-gesture.x)*.006;elevation=clamp(elevation+(next.y-gesture.y)*.005,-1.4,1.4);update();}
    else if(gesture?.count===2&&next?.count===2&&next.span>1&&gesture.span>1)zoom(gesture.span/next.span);
    gesture=next;
  });
  const release=e=>{pointers.delete(e.pointerId);gesture=gestureNow();};
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,release);
  canvas.addEventListener('wheel',e=>{if(!ready)return;e.preventDefault();zoom(Math.exp(e.deltaY*.001));},{passive:false});
  const reset=()=>{azimuth=-Math.PI*2/3;elevation=.12;distance=fit();update();};
  document.querySelector('#left').onclick=()=>{azimuth+=Math.PI/6;update();};
  document.querySelector('#right').onclick=()=>{azimuth-=Math.PI/6;update();};
  document.querySelector('#closer').onclick=()=>zoom(.85);document.querySelector('#farther').onclick=()=>zoom(1/.85);document.querySelector('#reset').onclick=reset;
  canvas.addEventListener('keydown',e=>{if(!ready)return;const action={ArrowLeft:()=>{azimuth+=.15;},ArrowRight:()=>{azimuth-=.15;},ArrowUp:()=>{elevation=clamp(elevation+.1,-1.4,1.4);},ArrowDown:()=>{elevation=clamp(elevation-.1,-1.4,1.4);},'+':()=>zoom(.85),'=':()=>zoom(.85),'-':()=>zoom(1/.85),r:reset,R:reset}[e.key];if(action){e.preventDefault();action();update();}});
  window.addEventListener('resize',()=>{app.resizeCanvas();distance=fit();update();});
  canvas.addEventListener('webglcontextlost',()=>{ready=false;status.hidden=false;status.textContent='表示が中断されました。記事の「3Dを閉じる」から閉じ、再度読み込んでください。';tellParent('cabbage-viewer-error');});
  app.start();update();
  await new Promise((resolve,reject)=>{asset.ready(resolve);asset.once('error',reject);app.assets.load(asset);});
  model.addComponent('gsplat',{asset});ready=true;status.hidden=true;canvas.dataset.modelLoaded='true';
  const assembly=createAssembly(pc,app,model,canvas);assembly.play();
  document.querySelector('#replay').onclick=()=>assembly.play();
  document.querySelector('#replay').hidden=assembly.reducedMotion;
  document.querySelectorAll('button').forEach(b=>b.disabled=false);tellParent('cabbage-viewer-ready');
} catch(error){
  console.error(error);app?.destroy();status.hidden=false;status.textContent='3Dを表示できませんでした。WebGL2対応ブラウザで再度お試しください。';tellParent('cabbage-viewer-error');
}

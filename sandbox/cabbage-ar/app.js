import * as pc from './vendor/playcanvas.js';
import { Placement, HEIGHT_METERS } from './placement.js';
import { createAssembly } from './assembly.js';

export async function initialize({config, launch}) {
  const $ = selector => document.querySelector(selector);
  const canvas=$('#scene'), overlay=$('#overlay'), state=new Placement();
  const app = new pc.Application(canvas,{graphicsDeviceOptions:{deviceTypes:['webgl2'],alpha:true,antialias:false,xrCompatible:true,preserveDrawingBuffer:false}});
  app.setCanvasFillMode(pc.FILLMODE_FILL_WINDOW); app.setCanvasResolution(pc.RESOLUTION_AUTO);
  app.graphicsDevice.maxPixelRatio=Math.min(devicePixelRatio,1.5);
  app.scene.toneMapping=pc.TONEMAP_NONE;
  const bg=new pc.Color(32/255,43/255,41/255,1);
  const camera=new pc.Entity('Camera');camera.addComponent('camera',{clearColor:bg,nearClip:.015,farClip:40,fov:50});app.root.addChild(camera);
  const modelRoot=new pc.Entity('Measured cabbage — 0.42 m');app.root.addChild(modelRoot);
  const splat=new pc.Entity('SH3 cabbage');splat.setLocalEulerAngles(0,0,180);modelRoot.addChild(splat);
  // Asset coordinates are metres. Never fit or rescale the model in an AR session.
  const asset=new pc.Asset('Cabbage 42cm','gsplat',{url:'./assets/cabbage-42cm.compressed.ply'});
  app.assets.add(asset);
  let loaded=false, arSupported=false, hitSource=null, hitPending=false, anchor=null, anchorOrigin=null,assembly=null;
  const previewRadius=()=>Math.max(.94,.27/(Math.tan(25*Math.PI/180)*(innerWidth/innerHeight)));
  let theta=0,phi=.15,radius=previewRadius(),drag=null,showRuler=true,startPending=false;
  const target=new pc.Vec3(0,.23,0),normal=new pc.Vec3();
  const rulerColor=new pc.Color(.86,.93,.70);
  const status=text=>{if($('#status').textContent!==text)$('#status').textContent=text;};
  const updatePreview=()=>{
    camera.setPosition(radius*Math.sin(theta)*Math.cos(phi),target.y+radius*Math.sin(phi),radius*Math.cos(theta)*Math.cos(phi));camera.lookAt(target);
  };
  const clearAnchor=()=>{const old=anchor;anchor=null;anchorOrigin=null;if(old)old.destroy();};
  function setControls(){
    const inAR=app.xr.active;
    document.documentElement.classList.toggle('in-ar',inAR);
    document.body.classList.toggle('in-ar',inAR);$('#preview-controls').hidden=inAR;$('#ar-controls').hidden=!inAR;
    $('#place').hidden=state.mode==='placed';$('#reposition').hidden=state.mode!=='placed';$('#rotate').hidden=state.mode!=='placed';
    $('#replay-ar').hidden=state.mode!=='placed'||!!assembly?.reducedMotion;
    $('#hint').textContent=inAR?'実寸42cmで固定しています。近づいたり、周りを回ってご覧ください。':'ドラッグで回転・ホイールで拡大縮小。画面上の表示はプレビューです。';
  }
  function updateAvailability(){
    if(app.xr.active)return;
    const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
    const handoff=!!launch?.launchRequired&&!!window.VLaunch;
    arSupported=app.xr.isAvailable(pc.XRTYPE_AR);
    $('#launch-help').hidden=arSupported||!ios;
    $('#start').disabled=(!loaded&&!handoff)||startPending||(!arSupported&&!handoff)||!isSecureContext;
    if(!loaded&&!handoff)return;
    if(!isSecureContext)status('ARはHTTPSのページからご利用ください。');
    else if(handoff)status('iPhoneのAR画面を開き、机や床に白菜を置けます。');
    else if(arSupported)status('「実物大で置く」を押して、机や床にカメラを向けてください。');
    else if(ios)status(config.sdkKey?'iPhoneのAR起動サービスに接続できませんでした。ページを再読み込みしてください。':'iPhone向けARの起動設定は準備中です。3D表示はご覧いただけます。');
    else status('対応スマホからARを開始できます。この端末では3D表示をご覧ください。');
  }
  function failAR(message){status(message);if(app.xr.active)app.xr.end();}
  function scan(){
    assembly?.finish();
    clearAnchor();state.scan();modelRoot.enabled=false;setControls();status('机や床にカメラをゆっくり向けて、輪が出るのを待ってください。');
  }
  function beginHitTest(){
    if(hitSource||hitPending||!app.xr.active)return;
    const session=app.xr.session;
    hitPending=true;
    app.xr.hitTest.start({spaceType:pc.XRSPACE_VIEWER,entityTypes:[pc.XRTRACKABLE_PLANE],callback:(error,source)=>{
      if(app.xr.session!==session){source?.remove();return;}
      hitPending=false;
      if(error){failAR('置く位置を検出できませんでした。ARを開き直してください。');return;}
      hitSource=source;
      source.on('result',(position,rotation)=>{
        rotation.transformVector(pc.Vec3.UP,normal);
        state.updateHit([position.x,position.y,position.z],[normal.x,normal.y,normal.z],performance.now());
      });
    }});
  }
  function place(){
    if(!state.place(performance.now()))return;
    modelRoot.setPosition(...state.position);modelRoot.setEulerAngles(0,state.yaw,0);modelRoot.enabled=true;setControls();
    assembly?.play();
    status('実物大で置きました。スマホを動かして大きさを確かめてください。');
    const generation=state.generation;
    if(app.xr.anchors.available){
      app.xr.anchors.create(new pc.Vec3(...state.position),pc.Quat.IDENTITY,(error,newAnchor)=>{
        if(generation!==state.generation||state.mode!=='placed'||!app.xr.active){newAnchor?.destroy();return;}
        if(error){console.warn('Anchor unavailable; retaining local-space placement',error.message);return;}
        anchor=newAnchor;anchorOrigin=newAnchor.getPosition().clone();
      });
    }
  }
  app.xr.domOverlay.root=overlay;
  app.xr.on('available',updateAvailability);
  app.xr.hitTest.on('available',beginHitTest);
  app.xr.on('start',()=>{
    const session=app.xr.session;
    startPending=false;camera.camera.clearColor=new pc.Color(0,0,0,0);state.restoreTracking();scan();
    if(app.xr.hitTest.available)beginHitTest();
    setTimeout(()=>{if(app.xr.session===session&&!hitSource)failAR('この端末では床・机の検出を開始できませんでした。');},5000);
    app.xr.session.addEventListener('select',place);
  });
  app.xr.on('end',()=>{
    assembly?.finish();
    hitSource=null;hitPending=false;clearAnchor();state.preview();state.yaw=0;modelRoot.enabled=true;modelRoot.setPosition(0,0,0);modelRoot.setEulerAngles(0,0,0);
    camera.camera.clearColor=bg;
    // PlayCanvas clears its active session after notifying end listeners.
    queueMicrotask(()=>{updatePreview();setControls();updateAvailability();});
  });
  app.xr.on('error',error=>{console.error(error);startPending=false;updateAvailability();status('ARを開始できませんでした。カメラの許可と端末の対応をご確認ください。');});
  app.xr.on('visibility:change',value=>{if(value==='visible')state.restoreTracking();else state.loseTracking();});
  window.addEventListener('vlaunch-ar-tracking',event=>{if(event.detail.status==='normal')state.restoreTracking();else state.loseTracking();});
  $('#start').addEventListener('click',()=>{
    if(startPending)return;
    if(launch?.launchRequired&&window.VLaunch){location.href=config.launchUrl;return;}
    if(!loaded)return;
    if(!arSupported)return;
    startPending=true;$('#start').disabled=true;status('カメラとARを開始しています…');
    app.xr.start(camera.camera,pc.XRTYPE_AR,pc.XRSPACE_LOCAL,{anchors:true,framebufferScaleFactor:1,callback:error=>{if(error){startPending=false;updateAvailability();status('ARを開始できませんでした。もう一度お試しください。');}}});
  });
  $('#place').addEventListener('click',place);$('#reposition').addEventListener('click',scan);
  $('#rotate').addEventListener('click',()=>{state.yaw=(state.yaw+30)%360;modelRoot.setEulerAngles(0,state.yaw,0);});
  $('#end').addEventListener('click',()=>app.xr.end());
  $('#replay').addEventListener('click',()=>assembly?.play());
  $('#replay-ar').addEventListener('click',()=>{if(state.mode==='placed')assembly?.play();});
  $('#reset').addEventListener('click',()=>{theta=0;phi=.15;radius=previewRadius();updatePreview();});
  $('#ruler').addEventListener('click',()=>{showRuler=!showRuler;$('#ruler').setAttribute('aria-pressed',String(showRuler));$('#ruler').textContent=`寸法線 ${showRuler?'ON':'OFF'}`;});
  document.querySelectorAll('button,a').forEach(el=>el.addEventListener('beforexrselect',event=>event.preventDefault()));
  canvas.addEventListener('pointerdown',event=>{if(app.xr.active)return;drag=[event.clientX,event.clientY];canvas.setPointerCapture(event.pointerId);});
  canvas.addEventListener('pointermove',event=>{if(!drag||app.xr.active)return;theta-=(event.clientX-drag[0])*.006;phi=Math.max(-.1,Math.min(1.25,phi+(event.clientY-drag[1])*.005));drag=[event.clientX,event.clientY];updatePreview();});
  const endDrag=()=>{drag=null;};canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag);
  canvas.addEventListener('wheel',event=>{event.preventDefault();if(app.xr.active)return;radius=Math.max(.48,Math.min(1.8,radius*Math.exp(event.deltaY*.001)));updatePreview();},{passive:false});
  window.addEventListener('resize',()=>{app.resizeCanvas();if(!app.xr.active){radius=previewRadius();updatePreview();}});
  function line(a,b,color){app.drawLine(new pc.Vec3(...a),new pc.Vec3(...b),color);}
  function ring(p){
    const r=.065;for(let i=0;i<48;i++){const a=i*Math.PI/24,b=(i+1)*Math.PI/24;line([p[0]+Math.cos(a)*r,p[1]+.002,p[2]+Math.sin(a)*r],[p[0]+Math.cos(b)*r,p[1]+.002,p[2]+Math.sin(b)*r],rulerColor);}
  }
  app.on('update',()=>{
    if(app.xr.active){
      if(state.mode==='scanning'){
        const valid=state.canPlace(performance.now());$('#place').disabled=!valid;
        if(valid){ring(state.hit.position);status('輪の位置に、実物大の白菜を置きます。');}
        else if(!state.tracking)status('追跡を再開しています。机や床にカメラを向けてください。');
        else status('机や床にカメラをゆっくり向けて、輪が出るのを待ってください。');
      }
      if(anchor&&anchorOrigin&&state.tracking){const p=anchor.getPosition();modelRoot.setPosition(p.x,p.y,p.z);}
    } else if(loaded){
      if(showRuler){
        const x=-.23*Math.cos(theta),z=.23*Math.sin(theta),dx=.02*Math.cos(theta),dz=-.02*Math.sin(theta);
        line([x,0,z],[x,HEIGHT_METERS,z],rulerColor);
        for(const y of [0,HEIGHT_METERS])line([x-dx,y,z-dz],[x+dx,y,z+dz],rulerColor);
      }
    }
  });
  app.start();updatePreview();setControls();updateAvailability();
  await new Promise((resolve,reject)=>{asset.ready(resolve);asset.once('error',reject);app.assets.load(asset);});
  splat.addComponent('gsplat',{asset});loaded=true;$('#loading').hidden=true;
  assembly=createAssembly(pc,app,splat,canvas);assembly.play();
  $('#replay').disabled=false;$('#replay').hidden=assembly.reducedMotion;
  // DOM-backed status for repeatable preview QA; this never claims a hardware AR test.
  canvas.dataset.modelHeightMeters=String(HEIGHT_METERS);canvas.dataset.modelScale='1';canvas.dataset.modelLoaded='true';
  updateAvailability();
  return {setLaunch(value){launch=value;updateAvailability();}};
}

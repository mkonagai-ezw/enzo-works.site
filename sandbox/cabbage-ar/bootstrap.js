// Initialize the App Clip bridge before PlayCanvas. Keep late SDK events live after a timeout.
const status=document.querySelector('#status');
let launch=null,controller=null;
try {
  const config=await fetch('./launch-config.json').then(r=>{
    if(!r.ok)throw new Error('起動設定を読み込めませんでした。');return r.json();
  });
  const shareLink=document.querySelector('#launch-link');
  if(config.launchUrl)shareLink.href=config.launchUrl;
  function acceptLaunch(value){
    launch=value;
    document.body.dataset.launchStatus=value.webXRStatus;
    if(window.VLaunch){
      const url=new URL(window.VLaunch.getLaunchUrl(config.publicUrl));url.protocol='https:';
      shareLink.href=url.href;shareLink.textContent='AR起動ページを開く';
    }
    controller?.setLaunch(launch);
  }
  if(config.sdkKey){
    await new Promise(resolve=>{
      let settled=false;
      const finish=()=>{if(settled)return;settled=true;clearTimeout(timer);resolve();};
      const timer=setTimeout(finish,15000);
      window.addEventListener('vlaunch-initialized',event=>{acceptLaunch(event.detail);finish();});
      const script=document.createElement('script');
      script.src=`https://launchar.app/sdk/v1?key=${encodeURIComponent(config.sdkKey)}`;
      script.onerror=finish;document.head.append(script);
    });
  }
  if(!launch)document.body.dataset.launchStatus=config.sdkKey?'initialization-failed':'not-configured';
  const {initialize}=await import('./app.js');
  controller=await initialize({config,launch});
  // An SDK event may have arrived while the model was loading.
  if(launch)controller.setLaunch(launch);
} catch(error){
  console.error(error);status.textContent='表示を開始できませんでした。iPhoneは下のAR起動ページからお試しください。';
  document.querySelector('#loading').hidden=true;
}

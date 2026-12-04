// The hosted Safari page has no fallback button when its native banner is absent.
// Use the SDK's short-lived direct invocation URL, never a saved/signed URL in HTML or QR.
const status=document.querySelector('#launch-status');
const direct=document.querySelector('#direct-launch');
let expiresAt=0,expiryTimer;
document.querySelector('#retry').addEventListener('click',()=>location.reload());
function expire(){
  direct.hidden=true;direct.removeAttribute('href');expiresAt=0;
  status.textContent='起動リンクを更新してください。「起動ボタンを再読み込み」を押してください。';
}
function checkExpiry(){if(expiresAt&&Date.now()>=expiresAt)expire();}
window.addEventListener('pageshow',checkExpiry);
document.addEventListener('visibilitychange',checkExpiry);
direct.addEventListener('click',event=>{
  if(!expiresAt||Date.now()>=expiresAt){event.preventDefault();expire();}
});
const timeout=setTimeout(()=>{
  status.textContent='起動の準備に時間がかかっています。通信を確認し、「起動ボタンを再読み込み」を押してください。';
},15000);
try{
  const response=await fetch('./launch-config.json');
  if(!response.ok)throw new Error('Launch configuration unavailable');
  const config=await response.json();
  window.addEventListener('vlaunch-initialized',event=>{
    clearTimeout(timeout);clearTimeout(expiryTimer);
    const info=event.detail;
    document.body.dataset.launchStatus=info.webXRStatus;
    // The App Clip initially opens this small page; continue to the real AR scene there.
    if(info.browser==='launch-viewer'||info.platform==='android'){
      status.textContent='白菜のAR画面を開いています…';location.replace(config.publicUrl);return;
    }
    if(info.platform!=='ios'){
      status.textContent='ARはスマホから開いてください。PCでは下の3Dプレビューをご覧いただけます。';return;
    }
    let url;
    try{url=new URL(info.directAppClipUrl);}catch{}
    if(url?.protocol!=='https:'||url.hostname!=='appclip.apple.com'||url.pathname!=='/id'||url.searchParams.get('p')!=='com.variant3d.launch.Clip'){
      status.textContent='起動リンクを取得できませんでした。再読み込みするか、別の起動方法をお試しください。';return;
    }
    direct.href=url.href;direct.hidden=false;
    expiresAt=Date.now()+25*60*1000; // SDK URLs default to 30 minutes; renew early.
    expiryTimer=setTimeout(expire,25*60*1000);
    status.textContent='準備ができました。下のボタンを押してください。';
  });
  const script=document.createElement('script');
  script.src=`https://launchar.app/sdk/v1?key=${encodeURIComponent(config.sdkKey)}`;
  script.onerror=()=>{clearTimeout(timeout);status.textContent='起動サービスに接続できませんでした。通信を確認して再読み込みしてください。';};
  document.head.append(script);
}catch(error){
  clearTimeout(timeout);status.textContent='起動設定を読み込めませんでした。再読み込みしてください。';
}

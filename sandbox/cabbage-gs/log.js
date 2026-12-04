// Screen width affects layout; the OS/input hints select the AR entry route.
const mobile=navigator.userAgentData?.mobile===true||/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
document.documentElement.dataset.device=mobile?'mobile':'desktop';
const shell=document.querySelector('#viewer-shell'), load=document.querySelector('#load-viewer'), close=document.querySelector('#close-viewer'), message=document.querySelector('#viewer-message'), poster=document.querySelector('#viewer-poster');
let frame=null,slowTimer;
function stop(){
  clearTimeout(slowTimer);frame?.remove();frame=null;poster.hidden=false;load.hidden=false;close.hidden=true;
  shell.setAttribute('aria-busy','false');message.textContent='モデル約21MB＋描画エンジンを、押したときに読み込みます。';load.focus({preventScroll:true});
}
load.addEventListener('click',()=>{
  if(frame)return;load.hidden=true;close.hidden=false;shell.setAttribute('aria-busy','true');message.textContent='3Dデータを読み込んでいます…';
  frame=document.createElement('iframe');frame.title='自由に回転できる白菜の3Dビューアー';frame.src='./viewer.html';frame.setAttribute('allow','camera \'none\'; microphone \'none\'; xr-spatial-tracking \'none\'');shell.append(frame);
  slowTimer=setTimeout(()=>{if(shell.getAttribute('aria-busy')==='true')message.textContent='読み込みに時間がかかっています。回線を確認するか、閉じて再度お試しください。';},45000);
});
close.addEventListener('click',stop);
window.addEventListener('message',e=>{
  if(e.origin!==location.origin||!frame||e.source!==frame.contentWindow)return;
  if(!['cabbage-viewer-ready','cabbage-viewer-error'].includes(e.data?.type))return;
  clearTimeout(slowTimer);shell.setAttribute('aria-busy','false');
  if(e.data.type==='cabbage-viewer-ready'){poster.hidden=true;message.textContent=mobile?'指1本で回転・2本指でピンチ拡大縮小。記事は枠の外をスワイプして読めます。':'ドラッグで回転・ホイールで拡大縮小。矢印キーや画面内のボタンでも操作できます。';}
  else message.textContent='3Dを表示できませんでした。「3Dを閉じる」から閉じて再度読み込むか、別画面でお試しください。';
});

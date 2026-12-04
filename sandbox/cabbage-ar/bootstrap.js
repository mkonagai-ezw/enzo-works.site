// The App Clip bridge must initialize before PlayCanvas inspects navigator.xr.
const status = document.querySelector('#status');
try {
const config = await fetch('./launch-config.json').then(r => {
  if (!r.ok) throw new Error('起動設定を読み込めませんでした。'); return r.json();
});
let launch = null;
if (config.sdkKey) {
  launch = await new Promise(resolve => {
    let settled = false;
    const finish = value => { if (settled) return; settled = true; clearTimeout(timer); resolve(value); };
    const timer = setTimeout(() => finish(null), 15000);
    window.addEventListener('vlaunch-initialized', event => finish(event.detail), { once:true });
    const script = document.createElement('script');
    script.src = `https://launchar.app/sdk/v1?key=${encodeURIComponent(config.sdkKey)}`;
    script.onerror = () => finish(null);
    document.head.append(script);
  });
}
document.body.dataset.launchStatus = launch ? launch.webXRStatus : (config.sdkKey ? 'initialization-failed' : 'not-configured');
if(launch && window.VLaunch){
  const launchUrl=new URL(window.VLaunch.getLaunchUrl(config.publicUrl));
  launchUrl.protocol='https:';
  document.querySelector('#launch-link').href=launchUrl.href;
  document.querySelector('#launch-link').textContent='AR起動ページを開く';
}
  const { initialize } = await import('./app.js');
  await initialize({ config, launch });
} catch (error) {
  console.error(error);
  status.textContent = '表示を開始できませんでした。ページを再読み込みしてください。';
  document.querySelector('#loading').hidden = true;
}

const launch = document.getElementById('viewer-launch');
const button = document.getElementById('load-viewer');
const shell = document.getElementById('viewer-shell');
const loading = document.getElementById('viewer-loading');
const status = document.getElementById('load-status');

button.addEventListener('click', () => {
  // Keep the 42 MB self-contained viewer out of the initial article load.
  if (shell.querySelector('iframe')) return;
  button.disabled = true;
  launch.hidden = true;
  loading.hidden = false;
  shell.setAttribute('aria-busy', 'true');
  const frame = document.createElement('iframe');
  frame.title = 'エビフライ定食のGaussian Splatting 3Dビューア';
  frame.allow = 'fullscreen';
  frame.allowFullscreen = true;
  frame.src = new URL('./viewer.html', window.location.href).href;
  const slowNotice = setTimeout(() => {
    status.textContent = '読み込みを続けています。回線によって時間がかかる場合があります。「ビューアだけで開く」も利用できます。';
  }, 25000);
  frame.addEventListener('load', () => {
    clearTimeout(slowNotice);
    loading.hidden = true;
    shell.setAttribute('aria-busy', 'false');
    // The official viewer displays its own model-loading progress from here.
    frame.focus({preventScroll:true});
  }, {once:true});
  frame.addEventListener('error', () => {
    clearTimeout(slowNotice);
    frame.remove();
    shell.setAttribute('aria-busy', 'false');
    loading.hidden = true;
    launch.hidden = false;
    button.disabled = false;
    button.querySelector('span').textContent = 'もう一度読み込む';
  }, {once:true});
  shell.insertBefore(frame, loading);
});

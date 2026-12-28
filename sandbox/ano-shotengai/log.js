'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const film=$('#film'),play=$('#play'),back=$('#return');
function start(t){
  play.hidden=true;film.controls=true;
  if(t!=null)film.currentTime=t;
  film.play().catch(()=>{film.controls=true});
}
film.controls=false;play.hidden=false;play.onclick=()=>start();
film.addEventListener('play',()=>{play.hidden=true;film.controls=true});
$$('video').forEach(v=>v.addEventListener('play',()=>$$('video').forEach(other=>{if(other!==v)other.pause()})));
let anchor;
$$('[data-time]').forEach(a=>a.addEventListener('click',e=>{
  e.preventDefault();anchor=a;back.hidden=false;
  back.href='#'+(a.closest('[id]')?.id||'story');
  start(+a.dataset.time);film.scrollIntoView({block:'center'});
}));
back.onclick=e=>{e.preventDefault();film.pause();anchor?.focus({preventScroll:true});anchor?.scrollIntoView({block:'center'})};
function make(tag,parent,text,cl){
 const el=document.createElement(tag);el.textContent=text;if(cl)el.className=cl;parent.append(el);return el;
}
function active(btn){for(const b of btn.parentNode.children)b.setAttribute('aria-pressed',b===btn)}
const rail=$('.scroll'),strip=$('.strip');
const mapNodes=[
 ['明治屋',-109,0],['リバティ',-86,1],['銀座LIGHT',-70,0],['つるや',-38,1],['交差部',0,0],['HOLIC',34.4,1]
];
mapNodes.forEach(([name,y,right],i)=>{
 const pin=make('span',strip,name,'pin'+(right?' right':''));
 const fx=(119+y+(right?1.5:-1.5))/170;
 pin.style.setProperty('--x',100*fx+'%');pin.style.setProperty('--y',right?'93%':'7%');
 const button=make('button',$('.mapnav'),name);
 button.setAttribute('aria-pressed',false);
 button.onclick=()=>{
  active(button);$$('.pin').forEach(p=>p.classList.toggle('on',p===pin));
  rail.scrollTo({left:strip.clientWidth*fx-rail.clientWidth/2,behavior:motion.matches?'instant':'smooth'});
 };
});
function mapCenter(){
 const x=rail.scrollLeft+rail.clientWidth/2;
 let nearest=0,d=Infinity;
 $$('.pin').forEach((p,i)=>{const t=Math.abs(p.offsetLeft-x);if(t<d){nearest=i;d=t}});
 if(rail.scrollLeft<2)nearest=0;
 if(rail.scrollWidth-rail.clientWidth-rail.scrollLeft<2)nearest=5;
 active($('.mapnav').children[nearest]);$$('.pin').forEach((p,i)=>p.classList.toggle('on',i===nearest));
}
rail.addEventListener('scroll',mapCenter,{passive:true});mapCenter();
const stops=[
 ['shop','明治屋','アーチの中に、もう一つの奥行き','入口の柱と、その後ろのガラスの縦枠に注目。実写は日が落ちた時間帯です。店内の棚は奥へ続く通路を残して配置しました。','51%'],
 ['art','壁画','壁の継ぎ目を残す','だんじりの列から右端の「SAIJO」まで。水彩にしても、絵の下を縦に走る波板の細い筋が見えます。','48%'],
 ['cafe','青い庇','庇の下にある、小さな日陰','青い布の先端よりずっと奥に扉があり、その手前に鉢植えが並びます。水彩では、暗がりに少し青を混ぜています。','65%'],
 ['shoes','つるや','二人の影が重なるシャッター','四つのだんじりを目印に、実写とCGを見比べてください。シャッターの細かな横筋を弱めても、屋根や幕の色は遠くから読めるようにしました。','37%'],
 ['lane2','亀生堂前','柱の間隔で、通りの奥行きを描く','向かって左の金文字と、右の木の壁。近くの板の継ぎ目はくっきり、奥の柱は天窓から落ちる光になじんでいきます。','50%'],
 ['lane3','交差部','赤い床の手前から、奥を見通す','左の「売物件」の看板、右の緑のネット、その先にある赤いタイル。カメラが進むと、近くの看板がまず画面から外れます。','50%']
];
let current=3,mode=0;
const names=['実写','フォトリアル','水彩'],keys=['live','photo','paint'];
const src=i=>'assets/'+stops[current][0]+'-'+keys[i]+'.webp';
const modal=$('dialog');
function zoom(i){
 mode=i;$('#caption').textContent=stops[current][1]+'　／　'+names[i];
 const im=$('dialog img');im.src=src(i);im.alt=$('#caption').textContent;
 active($('#switch').children[i]);if(!modal.open)modal.showModal();
}
names.forEach((s,i)=>{make('button',$('#switch'),s).onclick=()=>zoom(i);$$('#panels button')[i].onclick=()=>zoom(i)});
$('#close').onclick=()=>modal.close();
modal.onclick=e=>{if(e.target===modal)modal.close()};
modal.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();zoom((mode+(e.key==='ArrowLeft'?2:1))%3)}};
const slider=$('#swipe input');
slider.oninput=()=>{$('#swipe').style.setProperty('--cut',slider.value+'%')};
function show(i){
 current=i;const [key,name,title,note,align]=stops[i];
 $('#count').textContent='0'+(i+1)+' / 06'; active($('.locations').children[i]);
 $('.comment strong').textContent=title;$('.comment p').textContent=note;
 $$('#panels img').forEach((im,k)=>{im.src=src(k);im.alt=name+'　'+names[k]+'を拡大'});
 $('#panels').style.setProperty('--align',align);
 $$('#swipe img').forEach((im,k)=>{im.src=src(2-k);im.alt=name+'　'+names[2-k]});
 slider.value=50;slider.oninput();
}
stops.forEach((s,i)=>{make('button',$('.locations'),s[1]).onclick=()=>show(i)});show(3);
$$('.views button').forEach((b,i)=>b.onclick=()=>{
 active(b);$('#panels').hidden=!!i;$('#swipe').hidden=!i;
 $('.guide').textContent=i?'境界線を左右に動かして比較':'画像を押して拡大';
});

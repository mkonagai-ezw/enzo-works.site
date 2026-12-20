'use strict';
const $=s=>document.querySelector(s),by=id=>document.getElementById(id);
const encoder=new TextEncoder(),decoder=new TextDecoder();
const gate=by('gate'),desk=by('desk'),keyBox=by('key'),a=by('a'),b=by('b');
const one=by('one'),two=by('two'),timeline=by('timeline'),screenBox=by('screen'),note=$('textarea');
let key,library,active,alternate,parallel=false,cycle=false,section=0,serial=0,notes=[],side=false;
const addresses=new Map();
const clock=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+(t%60).toFixed(2).padStart(5,'0');
const button=(text,fn)=>{const el=document.createElement('button');el.textContent=text;el.onclick=fn;return el};
for(let i=0;i<75;i++){
 const x=i/74,line=document.createElement('i');
 line.style.height=(3+94*Math.sin(x*Math.PI)**1.2*(.27+.73*Math.sin(39*x+6*Math.sin(10*x))**2))+'%';
 $('.signal').append(line);
}
async function storeKey(action,value){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('ew-screening',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('keys');
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{
   const db=req.result,tr=db.transaction('keys','readwrite'),st=tr.objectStore('keys');
   const op=action==='put'?st.put(value,'room'):st[action]('room');
   tr.oncomplete=()=>{db.close();resolve(op.result)};
   tr.onabort=()=>reject(tr.error);
  };
 });
}
async function bytes(label,k){
 const r=await fetch('/screening/'+label+'.bin',{cache:label==='catalog'?'no-store':'default',credentials:'omit'});
 if(!r.ok)throw Error('network');
 const data=new Uint8Array(await r.arrayBuffer());
 return crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12),additionalData:encoder.encode('EW1/'+label)},k,data.slice(12));
}
async function enter(saved){
 by('enter').disabled=true;by('err').textContent='確認中…';
 try{
  let candidate=saved;
  if(!candidate){
   const raw=keyBox.value.trim().replaceAll('-','+').replaceAll('_','/');
   const decoded=Uint8Array.from(atob(raw),c=>c.charCodeAt(0));
   if(decoded.length!==32)throw Error('key');
   candidate=await crypto.subtle.importKey('raw',decoded,'AES-GCM',false,['decrypt','encrypt']);
  }
  const data=JSON.parse(decoder.decode(await bytes('catalog',candidate)));
  key=candidate;keyBox.value='';library=data.cuts;
  if(!saved&&by('remember').checked)await storeKey('put',key).catch(()=>by('notice').textContent='この端末では入室キーを保存できませんでした。');
  for(let c of library)for(let s of [a,b])s.add(new Option('v'+c.id+'　'+c.caption,c.id));
  const single=library.length===1;
  b.selectedIndex=single?0:1;
  $('.selects').hidden=by('switch').hidden=by('duo').hidden=single;
  by('name').textContent=data.title;
  gate.hidden=true;by('lock').hidden=desk.hidden=false;
  await readNotes();await select(0);
 }catch(e){
  by('err').textContent=e.message==='network'||e.name==='TypeError'?'接続を確認し、再度お試しください。':'入室キーを確認してください。';
 }finally{by('enter').disabled=false}
}
$('form').onsubmit=e=>{e.preventDefault();enter(null)};
by('lock').onclick=async()=>{
 pause();await storeKey('delete').catch(()=>{});
 for(let url of addresses.values())URL.revokeObjectURL(url);
 location.reload();
};
const timeNow=()=>side&&!parallel?two.currentTime:one.currentTime;
const now=()=>side&&!parallel?two:one;
const current=()=>side&&!parallel?alternate:active;
const duration=()=>parallel?Math.min(active.duration,alternate.duration):current().duration;
const pause=()=>{one.pause();two.pause()};
function seek(t){
 if(!active)return;
 const dest=Math.min(Math.max(0,t),duration()-.001);
 one.currentTime=Math.min(active.duration-.001,dest);
 if(two.hasAttribute('src'))two.currentTime=Math.min(alternate.duration-.001,dest);
}
async function media(v,c){
 if(!addresses.has(c.label)){
  const plain=await bytes(c.label,key);
  if(!addresses.has(c.label))addresses.set(c.label,URL.createObjectURL(new Blob([plain],{type:'video/mp4'})));
 }
 const url=addresses.get(c.label);
 if(v.src===url&&v.readyState>=1)return;
 await new Promise((resolve,reject)=>{
  v.onloadedmetadata=resolve;v.onerror=reject;v.src=url;v.load();
 });
 v.playbackRate=rate;
}
let rate=1;
function chapters(){
 const nav=$('nav');nav.replaceChildren();
 for(let [i,[t,label]] of current().cues.entries()){
  if(t>=duration())continue;
  const el=button(label,()=>{section=i;seek(t);play()});
  let mark=document.createElement('b');mark.textContent=clock(t);el.prepend(mark);nav.append(el);
 }
 timeline.max=duration();
}
async function select(t=0,other=false,duo=false,run=false){
 const id=++serial;pause();cycle=false;by('repeat').classList.remove('active');
 by('msg').textContent='読み込み中…';
 if(library.length===1){other=false;duo=false}
 else if(a.value===b.value)b.value=library.find(c=>c.id!==a.value).id;
 active=library.find(c=>c.id===a.value);alternate=library.find(c=>c.id===b.value);
 side=other;parallel=duo;
 try{
  await media(one,active);
  if(id!==serial)return;
  if(side||parallel)await media(two,alternate);
  if(id!==serial)return;
  one.hidden=side&&!parallel;two.hidden=!side&&!parallel;
  one.muted=one.hidden;two.muted=!one.hidden;
  screenBox.classList.toggle('both',parallel);
  by('switch').textContent=side?'A に切替':'B に切替';
  by('duo').textContent=parallel?'単独表示':'並べる';
  by('tag').hidden=false;by('tag').textContent=library.length===1?'v'+active.id:parallel?'A  /  B':(side?'B':'A')+'   v'+current().id;
  by('msg').textContent='';chapters();seek(t);if(run)play();
 }catch{by('msg').textContent='読込失敗。再読み込みしてください。'}
}
a.onchange=()=>select(timeNow());
b.onchange=()=>{if(a.value===b.value)a.value=library.find(c=>c.id!==b.value).id;select(timeNow(),side,parallel)};
by('switch').onclick=()=>select(timeNow(),!side,false,!now().paused);
by('duo').onclick=()=>select(timeNow(),false,!parallel,!now().paused);
async function play(){
 if(!active||by('msg').textContent.startsWith('読み込み'))return;
 if(timeNow()>=duration()-.038)seek(0);
 try{
  by('msg').textContent='';
  await Promise.all(parallel?[one.play(),two.play()]:[now().play()]);
 }catch{pause();by('msg').textContent='再生ボタンを押してください'}
}
by('play').onclick=screenBox.onclick=()=>now().paused?play():pause();
timeline.oninput=()=>{cycle=false;by('repeat').classList.remove('active');seek(Number(timeline.value))};
by('prev').onclick=()=>{pause();seek((Math.round(timeNow()*30)-1)/30)};
by('next').onclick=()=>{pause();seek((Math.round(timeNow()*30)+1)/30)};
by('speed').onclick=()=>{
 rate=rate===1?.5:rate===.5?.25:1;by('speed').textContent=rate+'×';
 one.playbackRate=two.playbackRate=rate;
};
by('repeat').onclick=()=>{cycle=!cycle;by('repeat').classList.toggle('active',cycle);if(cycle){seek(current().cues[section][0]);play()}};
by('expand').onclick=async()=>{
 const v=now();if(v.webkitEnterFullscreen&&!v.requestFullscreen){v.webkitEnterFullscreen();return}
 if(!parallel){v.controls=true;v.onfullscreenchange=()=>{if(!document.fullscreenElement)v.controls=false};}
 try{await (parallel?screenBox:v).requestFullscreen()}catch{v.controls=false;by('notice').textContent='この端末では画面を横向きにしてご覧ください。'}
};
function tick(){
 if(active){
  const t=timeNow(),v=now(),c=current();
  by('time').textContent=clock(t);timeline.value=t;
  by('play').textContent=v.paused?'▶ 再生':'Ⅱ 停止';
  if(!cycle)section=Math.max(0,c.cues.findLastIndex(([s])=>s<=t+.001));
  by('which').textContent='v'+c.id+'   /   '+clock(t);
  [...$('nav').children].forEach((el,i)=>el.classList.toggle('active',section===i));
  const end=Math.min(c.cues[section+1]?.[0]??duration(),duration());
  if(cycle&&t>=end-.015&&(!v.paused||v.ended)){seek(c.cues[section][0]);if(v.paused)play()}
  else if(parallel&&!one.paused){
   if(t>=duration()-.015)pause();
   else if(!two.seeking&&Math.abs(two.currentTime-t)>.09)two.currentTime=t;
  }
 }
 requestAnimationFrame(tick);
}
const notesId='ew.review.v1';
const noteText=n=>'v'+n.id+' '+clock(n.t)+'　'+n.text;
async function copyNotes(items){
 if(!items.length){by('notice').textContent='先にメモを保存してください。';return}
 const text=items.map(noteText).join('\n');
 try{await navigator.clipboard.writeText(text);by('notice').textContent='コピーしました。Codexに貼り付けてください。'}
 catch{prompt('メモを選択してコピーしてください',text)}
}
function noteAction(label,fn){
 // Keep button labels out of the text range even when selecting across notes.
 const el=button('',fn);
 el.className='note-action';
 el.setAttribute('aria-label',label);
 return el;
}
function drawNotes(){
 by('notes').replaceChildren();
 notes.forEach((n,i)=>{
  const box=document.createElement('div');box.className='note';
  const head=document.createElement('div');head.className='note-head';
  const label='v'+n.id+'　'+clock(n.t);
  const available=library.some(c=>c.id===n.id);
  const stamp=available?button(label,()=>{a.value=n.id;select(n.t)}):document.createElement('span');
  stamp.className='stamp';
  if(!available){stamp.textContent=label;stamp.title='このテイクは配信終了しました'}
  const caption=document.createElement('p');caption.textContent=n.text;
  head.append(stamp,noteAction('コピー',()=>copyNotes([n])),noteAction('削除',async()=>{
   if(confirm('このメモを削除しますか？')){notes.splice(i,1);await saveNotes()}
  }));
  box.append(head,caption);by('notes').append(box);
 });
}
async function readNotes(){
 try{
 const raw=localStorage.getItem(notesId);
 if(!raw)return;
 const data=Uint8Array.from(atob(raw),c=>c.charCodeAt(0));
 notes=JSON.parse(decoder.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12),additionalData:encoder.encode(notesId)},key,data.slice(12))));
 drawNotes();
 }catch{by('notice').textContent='保存メモを読めません。ブラウザの設定を確認してください。'}
}
async function saveNotes(){
 drawNotes();
 try{
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(notesId)},key,encoder.encode(JSON.stringify(notes)));
 const raw=new Uint8Array(12+encrypted.byteLength);raw.set(iv);raw.set(new Uint8Array(encrypted),12);
 localStorage.setItem(notesId,btoa(Array.from(raw,b=>String.fromCharCode(b)).join('')));
 by('notice').textContent='このブラウザに保存済み。共有するにはコピーしてCodexに貼り付けてください。';
 }catch{by('notice').textContent='端末に保存できません。コピーしてから閉じてください。'}
}
note.onfocus=pause;
by('add').onclick=async()=>{
 if(!note.value.trim())return;
 pause();notes.push({id:current().id,t:timeNow(),text:note.value.trim()});
 note.value='';await saveNotes();
};
by('copy').onclick=()=>copyNotes(notes);
document.addEventListener('keydown',e=>{
 if(desk.hidden||e.target.closest('input,textarea,select,button'))return;
 if(e.code==='Space'){e.preventDefault();by('play').click()}
 if(e.key==='ArrowRight')by('next').click();
 if(e.key==='ArrowLeft')by('prev').click();
});
tick();
if(!window.crypto.subtle)by('err').textContent='HTTPSで開いてください。';
else storeKey('get').then(k=>{if(k&&!key&&!by('enter').disabled)enter(k)}).catch(()=>{});

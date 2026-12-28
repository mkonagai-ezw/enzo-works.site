'use strict';
const $=s=>document.querySelector(s),by=id=>document.getElementById(id);
const encoder=new TextEncoder(),decoder=new TextDecoder();
const gate=by('gate'),desk=by('desk'),keyBox=by('key');
const one=by('one'),timeline=by('timeline'),screenBox=by('screen'),note=$('textarea');
let key,library,active,cycle=false,section=0,serial=0,notes=[];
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
  by('name').textContent=data.title;
  gate.hidden=true;by('lock').hidden=desk.hidden=false;
  await readNotes();setup();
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
const notesId='ew.review.gin.mvfinal.v1';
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
  const stamp=available?button(label,()=>{choose(n.id,n.t)}):document.createElement('span');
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
let ctrl,ready=false,rate=1,pending=0;
const current=()=>active, timeNow=()=>one.currentTime;
function pause(){one.pause()}
const msg=by('msg'),nav=$('nav');
async function bytes(label,k,signal){
 const r=await fetch('./'+label+'.bin',{credentials:'omit',cache:label==='catalog'?'no-store':'default',signal});
 if(!r.ok)throw Error('network');
 const data=new Uint8Array(await r.arrayBuffer());
 return crypto.subtle.decrypt({name:'AES-GCM',iv:data.subarray(0,12),additionalData:encoder.encode('EW1/gin-mv-final/'+label)},k,data.subarray(12));
}
function seek(t){
 pending=Math.max(0,t);
 if(ready)one.currentTime=Math.min(pending+(pending>0&&Math.abs(pending*24-Math.round(pending*24))<1e-6?.001:0),one.duration-1/24);
}
function sync(){
 if(!ready)return;
 const previous=section;const t=timeNow(),c=active.cues;
 if(!cycle){section=0;while(section+1<c.length&&c[section+1][0]<=t+.001)section++}
 const end=c[section+1]?.[0]??one.duration;
 if(cycle&&t>=end-.014&&(!one.paused||one.ended)){seek(c[section][0]);if(one.ended||one.paused)play()}
 by('time').textContent=clock(t);timeline.value=t;
 by('which').textContent='v'+active.id+'   /   '+clock(t);
 [...nav.children].forEach((el,i)=>el.classList.toggle('active',section===i));
 if(previous!==section&&nav.scrollHeight>nav.clientHeight){const at=nav.children[section]; if(at)nav.scrollTop=at.offsetTop-64} by('play').textContent=one.paused?'▶ 再生':'Ⅱ 停止';
}
async function play(){
 if(!ready)return;
 if(one.ended)seek(0);
 msg.textContent='';
 try{await one.play()}catch(e){if(e.name!=='AbortError')msg.textContent='再生ボタンを押してください'}
}
function stopLoop(){cycle=false;by('repeat').classList.remove('active')}
async function choose(id,t=0){
 const ticket=++serial;
 ctrl?.abort();ctrl=new AbortController();
 const signal=ctrl.signal;
 ready=false;pause();stopLoop();section=0;pending=t;
 one.onloadedmetadata=null;one.onerror=null;one.removeAttribute('src');one.load();
 active=library.find(c=>c.id===id);
 const cut=active;
 by('hint').textContent='歌詞入り最終版です。表示時刻とメモの時刻は原曲と同じです。';
 for(const el of by('modes').children)el.setAttribute('aria-pressed',String(el.dataset.id===id));
 by('time').textContent=clock(t);by('which').textContent='v'+id;by('play').textContent='▶ 再生';
 by('play').disabled=by('add').disabled=true;timeline.disabled=true;timeline.value=0;
 nav.replaceChildren();
 for(const [s,name] of cut.cues){
  const el=button(name,()=>{stopLoop();seek(s);if(ready)play()});
  const mark=document.createElement('b');mark.textContent=clock(s);el.prepend(mark);
  if(name.startsWith('★'))el.className='featured';
  nav.append(el);
 }
 msg.textContent='読み込み中…';
 try{
  if(!addresses.has(id)){
   const buffers=[];let done=0,next=0;
   const worker=async()=>{
    while(next<cut.parts.length){
     const i=next++,label=cut.parts[i];
     for(let tries=0;;tries++){
      try{buffers[i]=await bytes(label,key,signal);break}
      catch(e){if(signal.aborted||tries>0)throw e}
     }
     if(signal.aborted)return;
     done+=buffers[i].byteLength;
     msg.textContent='読み込み中　'+Math.round(done/cut.bytes*100)+'%';
    }
   };
   await Promise.all([worker(),worker()]);
   if(ticket!==serial)return;
   if(done!==cut.bytes)throw Error('size');
   addresses.set(id,URL.createObjectURL(new Blob(buffers,{type:'video/mp4'})));
  }
  one.onloadedmetadata=()=>{
   if(ticket!==serial)return;
   ready=true;by("play").disabled=false;one.playbackRate=rate;msg.textContent='';
   timeline.max=one.duration;timeline.disabled=by('add').disabled=false;
   seek(pending);sync();
  };
  one.onerror=()=>{if(ticket===serial){ready=false;msg.textContent='動画名を押して再読込'}};
  one.src=addresses.get(id);one.load();
 }catch(e){if(ticket===serial){ctrl.abort();msg.textContent='通信に失敗。動画名を押して再読込'}}
}
function setup(){
 by('err').textContent='';const cut=library[0];
 const load=button(cut.caption,()=>choose(cut.id));load.dataset.id=cut.id;by('modes').replaceChildren(load);
 const i=['#title','#arcade','#sign','#chalk','#well','#quiet','#school','#snack','#walk','#step','#wave','#grip','#dusk','#alone','#glass','#corner','#crossing','#memory','#lights','#city','#photo','#album','#drop','#poster','#scale','#apron','#store','#chorus','#summer','#festival','#winter','#harmony','#shrine','#spring','#pool','#gift','#glance','#half','#offer','#palm','#scarf','#home','#last','#steps','#shadows','#echo','#look','#lamp','#tomorrow','#outro','#mural','#saijo','#tokyo','#lift','#glasses','#wind','#tiles','#bell','#ripple'].indexOf(location.hash);
 choose(cut.id,i<0?0:cut.cues[i][0]);
}
one.muted=false;
by('sound').onclick=()=>{one.muted=!one.muted};
one.onvolumechange=()=>{by('sound').textContent=one.muted?'音を出す':'消音';by('sound').setAttribute('aria-pressed',String(one.muted))};
by('play').onclick=()=>one.paused?play():pause();
screenBox.onclick=()=>{if(!one.controls)by('play').click()};
timeline.oninput=()=>{stopLoop();seek(Number(timeline.value))};
for(const [id,d] of [['prev',-1],['next',1]])by(id).onclick=()=>{if(ready){pause();stopLoop();seek((Math.round(timeNow()*24)+d)/24)}};
by('speed').onclick=()=>{rate=rate===1?.5:rate===.5?.25:1;one.playbackRate=rate;by('speed').textContent=rate+'×'};
by('repeat').onclick=()=>{if(!ready)return;cycle=!cycle;by('repeat').classList.toggle('active',cycle);if(cycle){seek(active.cues[section][0]);play()}};
by('expand').onclick=async()=>{
 if(!ready)return;
 try{
  if(one.webkitEnterFullscreen){one.webkitEnterFullscreen();return}
  one.controls=true;await one.requestFullscreen();
 }catch{one.controls=false;by('notice').textContent='端末を横向きにしてご覧ください。'}
};
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)one.controls=false});
for(const e of ['pause','play','ended','timeupdate','seeked'])one.addEventListener(e,sync);
document.addEventListener('keydown',e=>{
 if(!ready||e.target.closest('input,textarea,select,button'))return;
 if(e.code==='Space'){e.preventDefault();by('play').click()}
 if(e.key==='ArrowRight')by('next').click();
 if(e.key==='ArrowLeft')by('prev').click();
});
if(!window.crypto.subtle)by('err').textContent='HTTPSで開いてください。';
else storeKey('get').then(k=>{if(k&&!key&&!by('enter').disabled)enter(k)}).catch(()=>{});

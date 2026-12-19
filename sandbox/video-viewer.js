// Mobile viewer for the Sandbox articles. Never move a media node during playback.
(() => {
  'use strict'
  if (!navigator.maxTouchPoints && !matchMedia('(pointer: coarse)').matches) return
  const landscape = matchMedia('(orientation: landscape)')
  const icons = {
    wide: 'M3 10V4h6M21 14v6h-6M3 4l7 7m11 9-7-7',
    close:'M5 5l14 14M5 19 19 5', play:'M6 4v16l13-8z', pause:'M8 5v14M16 5v14',
    sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q7 7 0 14',
    muted:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6'
  }
  const node = (tag, cls, parent) => {
    const el = document.createElement(tag)
    el.className = 'ew-' + cls
    parent?.append(el)
    return el
  }
  function label(btn, icon, title, text = '') {
    btn.setAttribute('aria-label', title)
    btn.innerHTML = icon ? '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[icon]+'"/></svg>' : ''
    btn.append(text)
  }
  function button(parent, icon, title, action, text) {
    const b = node('button','btn',parent)
    b.type = 'button'
    label(b, icon, title, text)
    b.addEventListener('click', action)
    return b
  }
  const clamp = (n,min,max) => Math.min(max,Math.max(min,n))
  const time = t => Number.isFinite(t) ? Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0') : '–:––'
  let current, lastPlayed
  const views = Array.from(document.querySelectorAll('video[controls]'), setup)

  function setup(video) {
    const slot = node('div','slot')
    video.before(slot)
    const player = node('div','player',slot)
    const stage = node('div','stage',player)
    stage.append(video)
    const surface = node('div','touch',stage)
    const top = node('div','top',stage)
    const bar = node('div','bar',stage)
    const launch = node('div','launch',slot)
    node('span','hint',launch).textContent = '拡大中はピンチ・ダブルタップでズーム'
    const enter = button(launch,'wide','横向きで拡大',()=>open(true),'横向きで拡大')
    const back = button(top,'close','記事に戻る',close,'記事に戻る')
    const zoom = button(top,null,'ズーム切り替え',()=>toggleZoom({x:0,y:0}),'1×')
    const play = button(bar,'play','再生',togglePlay)
    const seek = node('input','seek',bar)
    seek.type='range'
    seek.setAttribute('aria-label','再生位置')
    seek.min=0
    seek.max=1000
    seek.value=0
    const clock = node('span','time',bar)
    const sound = button(bar,'sound','ミュート',()=>{video.muted=!video.muted})
    sound.hidden = video.hasAttribute('muted') && video.hasAttribute('aria-label') &&
      (video.getAttribute('aria-label').includes('音声なし') || !!video.closest('.comp'))
    const points = new Map()
    let scale=1, x=0, y=0, tap, previous, start, hideTimer, scrub, from, manual, suppressed=false
    const view = {video,slot,open,close,layout,rotation,player}
    function update() {
      const paused = video.paused || video.ended
      label(play,paused?'play':'pause',paused?'再生':'一時停止')
      label(sound,video.muted?'muted':'sound',video.muted?'ミュートを解除':'ミュート')
      progress()
      reveal()
    }
    function progress() {
      if (current!==view) return
      const dur=video.duration
      seek.disabled=!(dur>0 && Number.isFinite(dur))
      seek.value=seek.disabled?0:Math.round(video.currentTime/dur*1000)
      clock.textContent=time(video.currentTime)+' / '+time(dur)
      seek.setAttribute('aria-valuetext',clock.textContent)
    }
    function togglePlay() {
      if (!video.paused) video.pause()
      else video.play().catch(reveal)
    }
    function reveal() {
      clearTimeout(hideTimer)
      player.classList.remove('ew-hidden')
      if (current===view && !video.paused && !scrub && !points.size)
        hideTimer=setTimeout(()=>player.classList.add('ew-hidden'),3000)
    }
    function open(byButton) {
      if (current || document.fullscreenElement || video.webkitDisplayingFullscreen || document.querySelector('dialog[open]')) return
      current=view
      manual=byButton
      from=document.activeElement
      const box=video.getBoundingClientRect()
      slot.style.setProperty('--ew-ratio',box.width+' / '+Math.max(1,box.height))
      slot.classList.add('ew-open')
      player.classList.add('ew-wide')
      player.setAttribute('role','dialog')
      player.setAttribute('aria-modal','true')
      player.setAttribute('aria-label',video.getAttribute('aria-label') || '動画')
      document.documentElement.classList.add('ew-viewing')
      video.controls=false
      layout()
      update()
      back.focus({preventScroll:true})
      // Without a user gesture (rotation) or element fullscreen, stay in the fixed viewer.
      if (byButton && document.fullscreenEnabled && player.requestFullscreen)
        player.requestFullscreen({navigationUI:'hide'}).catch(()=>{})
    }
    function close() {
      if (current!==view) return
      current=null
      suppressed=landscape.matches
      clearTimeout(hideTimer)
      clearTimeout(tap?.timer)
      if (document.fullscreenElement===player) document.exitFullscreen().catch(()=>{})
      points.clear()
      tap=start=previous=scrub=null
      video.style.removeProperty('transform')
      video.controls=true
      player.classList.remove('ew-wide','ew-hidden')
      for (const attr of ['role','aria-modal','aria-label']) player.removeAttribute(attr)
      slot.classList.remove('ew-open')
      document.documentElement.classList.remove('ew-viewing')
      const target=manual?enter:from
      if (target?.isConnected) target.focus({preventScroll:true})
      const box=video.getBoundingClientRect()
      if (box.bottom<48 || box.top>innerHeight-48) slot.scrollIntoView({block:'center',behavior:'instant'})
    }
    function rotation() {
      suppressed=false
      if (current===view) {
        if (!landscape.matches) close()
        else layout()
      }
    }
    function layout() {
      if (current!==view) return
      clearTimeout(tap?.timer)
      tap=start=previous=scrub=null
      points.clear()
      transform(1,0,0)
    }
    // Coordinates are in the landscape stage, including when CSS rotates it in portrait.
    function local(e,el=stage) {
      const r=el.getBoundingClientRect()
      const dx=e.clientX-r.left-r.width/2, dy=e.clientY-r.top-r.height/2
      return landscape.matches?{x:dx,y:dy}:{x:dy,y:-dx}
    }
    function transform(z,tx,ty) {
      const w=stage.clientWidth,h=stage.clientHeight
      const ratio=video.videoWidth/video.videoHeight || 16/9
      const mx=Math.max(0,(Math.min(w,h*ratio)*z-w)/2)
      const my=Math.max(0,(Math.min(h,w/ratio)*z-h)/2)
      scale=z
      x=clamp(tx,-mx,mx)
      y=clamp(ty,-my,my)
      video.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')'
      zoom.textContent=Number(scale.toFixed(1))+'×'
    }
    function toggleZoom(p) {
      if (scale>1.01) transform(1,0,0)
      else transform(2,-p.x,-p.y)
      reveal()
    }
    function gesture() {
      const [a,b]=points.values()
      if (!a) return null
      if (!b) return {...a,distance:0}
      return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}
    }
    surface.addEventListener('pointerdown', e=>{
      if (e.button!==0 || points.size>=2) return
      surface.setPointerCapture(e.pointerId)
      clearTimeout(hideTimer)
      points.set(e.pointerId,local(e))
      previous=gesture()
      start=points.size===1?{...previous,at:e.timeStamp}:null
      if (!start) {clearTimeout(tap?.timer);tap=null}
    })
    surface.addEventListener('pointermove',e=>{
      if (!points.has(e.pointerId)) return
      points.set(e.pointerId,local(e))
      const p=gesture()
      if (start && Math.hypot(start.x-p.x,start.y-p.y)>9) start=null
      const z=previous.distance?clamp(scale*p.distance/previous.distance,1,5):scale
      transform(z,p.x+(x-previous.x)*z/scale,p.y+(y-previous.y)*z/scale)
      previous=p
    })
    function release(e) {
      if (!points.delete(e.pointerId)) return
      previous=gesture()
      const p=start
      start=null
      if (e.type==='pointerup' && p && e.timeStamp-p.at<350) {
        if (tap && e.timeStamp-tap.at<335 && Math.hypot(tap.x-p.x,tap.y-p.y)<42) {
          clearTimeout(tap.timer)
          tap=null
          toggleZoom(p)
        } else {
          clearTimeout(tap?.timer)
          tap={...p,at:e.timeStamp,timer:setTimeout(()=>{
            tap=null
            if (current===view && !points.size) {
              if (player.classList.contains('ew-hidden')) reveal()
              else player.classList.add('ew-hidden')
            }
          },340)}
        }
      } else if (!points.size) reveal()
    }
    for (const type of ['pointerup','pointercancel','lostpointercapture']) surface.addEventListener(type,release)
    seek.addEventListener('input',()=>{if(!seek.disabled) video.currentTime=video.duration*seek.value/1000})
    // Manual scrubbing also covers browsers that do not rotate a native range's hit testing.
    function slide(e) {
      if (scrub!==e.pointerId || seek.disabled) return
      video.currentTime=clamp(.5+local(e,seek).x/seek.clientWidth,0,1)*video.duration
      progress()
    }
    seek.addEventListener('pointerdown',e=>{
      e.preventDefault()
      scrub=e.pointerId
      seek.setPointerCapture(scrub)
      clearTimeout(hideTimer)
      slide(e)
    })
    seek.addEventListener('pointermove',slide)
    seek.addEventListener('lostpointercapture',()=>{scrub=null;reveal()})
    player.addEventListener('keydown',e=>{
      if (current!==view) return
      reveal()
      if (e.key==='Escape') close()
      if (e.key==='Tab') {
        const targets=[back,zoom,play,seek,sound].filter(el=>!el.hidden&&!el.disabled)
        if (e.shiftKey && e.target===back) {e.preventDefault();targets.at(-1).focus()}
        else if (!e.shiftKey && e.target===targets.at(-1)) {e.preventDefault();back.focus()}
      }
    })
    player.addEventListener('click',e=>{if(current===view && e.target!==surface)reveal()})
    video.addEventListener('play',()=>{
      lastPlayed=view
      if (landscape.matches && !suppressed && !current && mobile()) open(false)
    })
    for (const type of ['play','pause','ended','volumechange','loadedmetadata','error'])
      video.addEventListener(type,()=>{if(current===view)update()})
    video.addEventListener('timeupdate',progress)
    return view
  }
  function mobile() { return Math.min(innerWidth,innerHeight)<=1024 }
  // Reflow can push even a centered, paused video below the fold on rotation.
  // Pick the visible video while the article is still in portrait.
  let portraitTarget
  function rememberTarget() {
    if (landscape.matches || current) return
    let best=Infinity
    portraitTarget=null
    for (const v of views) {
      const r=v.video.getBoundingClientRect()
      const visible=Math.min(innerHeight,r.bottom)-Math.max(0,r.top)
      const distance=Math.abs((r.top+r.bottom-innerHeight)/2)
      if (r.height && visible>=.5*Math.min(innerHeight,r.height) && distance<best) {
        portraitTarget=v
        best=distance
      }
    }
  }
  rememberTarget()
  window.addEventListener('scroll',rememberTarget,{passive:true})
  window.addEventListener('load',rememberTarget)
  window.addEventListener('pageshow',rememberTarget)
  window.addEventListener('resize',rememberTarget)
  function rotate() {
    views.forEach(v=>v.rotation())
    if (!landscape.matches) { requestAnimationFrame(rememberTarget);return }
    if (current || !mobile()) return
    const active=lastPlayed && !lastPlayed.video.paused ? lastPlayed : portraitTarget
    active?.open(false)
  }
  landscape.addEventListener('change',rotate)
  window.addEventListener('resize',()=>{if(current)requestAnimationFrame(()=>current?.layout())})
  document.addEventListener('fullscreenchange',()=>{
    if (!document.fullscreenElement && current) current.close()
  })
  window.addEventListener('pagehide',()=>current?.close())
})()

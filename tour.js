import { makeSpace } from './space.js';
import { makeExhibit } from './depth.js';

const clamp=t=>Math.max(0,Math.min(1,t));
const smooth=(a,b,t)=>{
    const u=clamp((t-a)/(b-a));
    return u*u*(3-2*u);
};
const mix=(a,b,t)=>a+(b-a)*t;
const {sin,PI,min,max}=Math;

export function createTour(button,actor,selectedWork) {
    const main=document.querySelector('main');
    const story=main.querySelector('.signal-story');
    const stage=story.querySelector('.signal-stage');
    const seat=stage.querySelector('.guide-slot');
    const shell=document.createElement('canvas');
    shell.className='flight-space';
    shell.setAttribute('aria-hidden','true');
    const space=makeSpace(shell);
    const chapters=['about','service','sandbox','contact'].map(id=>document.getElementById(id));
    const promo=document.getElementById('hp-service');
    const exhibit=makeExhibit(main,space);
    const gallery=main.querySelector('.screens');
    const player=main.querySelector('.music-player');
    const copy=stage.querySelector('.signal-copy');
    const scenes=['welcome','about','services','gallery','contact'];
    const particles=stage.querySelector('.signal-canvas');
    let w,h,compact,home,stations,screenY,travel,last=-1;
    function measure() {
        exhibit.reset();
        w=document.documentElement.clientWidth;
        h=innerHeight;
        compact=w<=900;
        space.resize(w,h);
        const rect=seat.getBoundingClientRect(),view=stage.getBoundingClientRect();
        home=[rect.left+rect.width/2,rect.top-view.top+rect.height/2,rect.width];
        travel=Math.max(1,story.offsetHeight-view.height);
        const limit=document.documentElement.scrollHeight-h;
        const top=node=>node.getBoundingClientRect().top+scrollY;
        screenY=top(gallery)+gallery.offsetHeight*.5;
        stations=[{start:0,end:0,z:0,exit:0}];
        for(const el of chapters) {
            const bottom=el.id==='service'?promo:el;
            const start=min(limit,top(el)-max(82,(h-el.offsetHeight)*.5));
            const readingEnd=bottom===promo ? top(promo)-h*.21 :
                el.id==='sandbox' ? top(player)-h*.28 : start;
            const end=min(limit,max(start,readingEnd,top(bottom)+bottom.offsetHeight-h*.94));
            const z=stations.at(-1).exit+14;
            const speed=(el.id==='sandbox'?3.6:2.35)/h;
            const side=el.id==='service' && !compact ? 1 : -1;
            stations.push({start,end,top:top(el),z,speed,exit:z+(end-start)*speed,side});
        }
        exhibit.measure(stations,w,h);
        last=-1;
    }
    // Positions at rest. During long reads keep the flight path in the margin.
    function dock(i,scroll) {
        if(i===0) return home;
        const {start,end}=stations[i];
        // A short chapter has no reading pause. Launch from its title, bypassing the header.
        scroll=Math.max(start,Math.min(end,scroll));
        const idle=smooth(start+12,start+(i===3?h*.51:h*.24),scroll);
        if(compact) {
            const lift=i===3 ? smooth(screenY-h*.36,screenY-h*.16,scroll) : idle;
            const small=min(112,w*.28);
            const y=i===3 ? screenY-scroll+min(.14*w,70) : stations[i].top-scroll+64;
            const headerX=w>768 ? w*.32 : w-92;
            return [mix(w*.84,headerX,lift),mix(max(90,y),31,lift),mix(small,44,lift)];
        }
        if(i===3) {
            const lift=smooth(screenY-h*.45,screenY-h*.14,scroll);
            return [mix(w*.83,w*.934,lift),mix(max(h*.38,min(h*.68,screenY-scroll)),h*.46,lift),
                mix(min(w*.22,h*.43,360),min(w*.13,184),lift)];
        }
        const shift=i===2 && end>start ? smooth(start,end,scroll) : 0;
        return [w*(i===2?.145:.86),h*(.51-.11*shift),min(w*.27,h*.49,410)];
    }
    function frame({detail:{scroll,phase}}) {
        if(scroll===last) return;
        last=scroll;
        const actual=scrollY;
        const n=stations.findIndex(({end})=>scroll<=end);
        const to=n<0?4:max(1,n);
        const from=to-1;
        const u=clamp((scroll-stations[from].end)/max(1,stations[to].start-stations[from].end));
        const t=smooth(0,1,u);
        const progress=from+t;
        // Leave the seat before turning away. The camera catches up after the crest.
        const gather=smooth(.012,.092,u)*(1-smooth(.092,.17,u));
        const push=smooth(.09,.19,u)*(1-smooth(.19,.35,u));
        const landing=smooth(.828,.889,u)*(1-smooth(.889,.997,u));
        const flight=smooth(.10,.35,u)*(1-smooth(.478,.861,u));
        const glide=smooth(.122,.27,u)*(1-smooth(.54,.846,u));
        const depart=smooth(.24,.49,u);
        const distanceMix=depart*(1-smooth(.465,.925,u));
        const bank=sin(t*PI*2)*(to%2?1:-1);
        const entering=smooth(.013,.39,progress);
        shell.style.opacity=entering;
        const station=stations[to];
        const distance=mix(stations[from].exit,station.z,t)+
            max(0,min(station.end,scroll)-station.start)*station.speed;
        const camera=space.paint(distance,flight,bank);
        const focus=exhibit.render(camera,scroll,actual,w,h);
        if(focus) space.signal(focus);
        const start=dock(from,scroll),end=dock(to,scroll);
        const move=smooth(.23,.77,u);
        const anchor=start.map((v,i)=>mix(v,end[i],move));
        const size=mix(anchor[2],camera.focal/camera.lead,distanceMix);
        const z=camera.focal/size;
        const x=mix(anchor[0],camera.gx,distanceMix)-bank*size*.082;
        // The rig lifts the pelvis. Carry it along one continuous camera arc.
        const arc=min(h*.115,size*.29)*smooth(.12,.40,u)*(1-smooth(.47,.858,u));
        const base=mix(anchor[1],camera.gy,distanceMix);
        const clearance=max(0,base-size*.53-(compact?64:82));
        const y=base-min(arc,clearance);
        button.classList.toggle('in-transit',glide>.12);
        const point=[0,1,compact?1:-1,1,0];
        // The leading shoe reaches the ground before the shoulders settle.
        const stand=from && u<.5 ? 1-smooth(.044,.262,u) : smooth(.69,.963,u);
        const airborne=smooth(.024,.17,u)*(1-smooth(.69,.832,u));
        actor.setScene(scenes[t<.5?from:to],selectedWork(),{
            inputY:actual,airborne,heading:to===3 ? 1 : -1,
            seat:from===0 ? 1-smooth(.089,.29,u) : 0,flight,bank,
            x,y,progress,gather,push,landing,glide,stand,launch:u,seated:from===0,
            point:mix(point[from],point[to],move)*(1-flight),arrival:1-flight,
            pitch:flight*.18,lens:min(.28,.44/z),size
        });
        // Bring the typography into focus only when the camera reaches its plane.
        const exit=smooth(.1,.78,phase);
        particles.style.opacity=1-smooth(.78,1,phase);
        copy.style.opacity=1-exit;
        copy.style.transform='perspective(960px) translate3d('+(-exit*w*.52)+'px,0,'+(exit*320)+'px) rotateY('+(exit*33)+'deg)';
        copy.inert=exit===1;
    }
    return {
        start() {
            main.prepend(shell);
            document.documentElement.classList.add('touring');
            measure();
            main.addEventListener('signalmeasure',measure);
            main.addEventListener('signalframe',frame);
            frame({detail:{scroll:scrollY,phase:clamp(scrollY/travel)}});
        },
        stop() {
            main.removeEventListener('signalmeasure',measure);
            main.removeEventListener('signalframe',frame);
            document.documentElement.classList.remove('touring');
            shell.remove();
            exhibit.reset();
            copy.style.removeProperty('transform');
            copy.style.removeProperty('opacity');
            particles.style.removeProperty('opacity');
            copy.inert=false;
            button.style.removeProperty('transform');
            button.classList.remove('in-transit');
        }
    };
}

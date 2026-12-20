const main = document.querySelector('main');
const story = main.querySelector('.signal-story');
const stage = story.querySelector('.signal-stage');
const figure = stage.querySelector('.signal-art');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const outlet = 0.70;
const bendEnd = 0.76;
const clamp = value => Math.max(0, Math.min(1, value));
// Both renderers sample the same eased native scroll position on each frame.
let easedScroll=window.scrollY, scrollVelocity=0, lastSample=null;
function sampleScroll(now) {
    if (lastSample===now) return easedScroll;
    const target=window.scrollY;
    const delta=target-easedScroll;
    if (lastSample===null || reducedMotion.matches || Math.abs(delta)>innerHeight*.85 ||
        (Math.abs(delta)<.25 && Math.abs(scrollVelocity)<6)) {
        easedScroll=target;
        scrollVelocity=0;
    } else {
        // Wheel detents change the destination, never the current velocity.
        // Limit the first time step when a new scroll follows a long pause.
        const dt=Math.min(.04,(now-lastSample)*.001);
        const rate=26, decay=Math.exp(-rate*dt);
        const slope=scrollVelocity-rate*delta;
        easedScroll=target+(slope*dt-delta)*decay;
        scrollVelocity=(scrollVelocity-rate*slope*dt)*decay;
    }
    lastSample=now;
    return easedScroll;
}

function heroCurve(view,art) {
    const hand=stage.querySelector('[data-scene="welcome"]').getBoundingClientRect();
    const x=hand.left-view.left+hand.width*.14;
    const y=hand.top-view.top+hand.height*.36;
    const exit=view.width*outlet;
    const run=(view.height-y)*.23;
    const join=view.height-run;
    return [x,y, x-art.width*.28,y+art.height*.29,
        exit,join-run*bendEnd/(3*(1-bendEnd)), exit,join];
}

// Take particle positions from the same polygon as the static brand mark.
function sampleLogo() {
    const vertices = Array.from(document.querySelector('#brand-outline').points, ({x,y}) => [x,y]);
    const particles = [];
    let seed = 741;
    function random() {
        seed = (Math.imul(1664525,seed) + 1013904223) >>> 0;
        return seed / 4294967296;
    }
    function add(x,y,edge,depth=0) {
        const u=x/849, v=y/507;
        particles.push(u+.075*(.5-v)-depth*.045, v+.14*(.5-u)+depth*.094, random(), random(), edge);
    }
    const step = 5.6;
    for (let y=step/2, row=0; y<507; y+=step, row++) {
        const crossings = [];
        vertices.forEach(([x1,y1],i) => {
            const [x2,y2] = vertices[(i+1)%vertices.length];
            if ((y1>y) !== (y2>y)) crossings.push(x1+(y-y1)*(x2-x1)/(y2-y1));
        });
        crossings.sort((a,b)=>a-b);
        for (let i=0; i<crossings.length; i+=2) {
            const offset = row%2 * step/2;
            const first = Math.ceil((crossings[i]-offset)/step)*step + offset;
            for (let x=first; x<crossings[i+1]; x+=step) add(x,y,0);
        }
    }
    vertices.forEach(([x,y],i)=>{
        const [nextX,nextY] = vertices[(i+1)%vertices.length];
        const count = Math.ceil(Math.hypot(nextX-x,nextY-y)/4.6);
        for (let n=0; n<count; n++) {
            const px=x+(nextX-x)*n/count, py=y+(nextY-y)*n/count;
            add(px,py,1);
            if (nextX<x || nextY<y) {
                for (let j=1;j<=6;j++) add(px,py,-.45,j/6);
            }
        }
    });
    return new Float32Array(particles);
}

const vertexSource = `#version 300 es
precision highp float;
in vec4 particle;
in float edge;
uniform vec2 viewport, origin, logoSize;
uniform float clock, scrollPhase, density, strokePass;
uniform vec2 curve[4];
out vec3 ink;
out float intensity;

vec2 flight(float t,vec2 from,float lane,float salt) {
    const float joinAt=${bendEnd};
    float q=min(t/joinAt,1.),u=1.-q;
    vec2 spine=u*u*u*curve[0]+3.*u*u*q*curve[1]+3.*u*q*q*curve[2]+q*q*q*curve[3];
    spine.y+=max(0.,(t-joinAt)/(1.-joinAt))*(viewport.y-curve[3].y);
    vec2 tangent=normalize(u*u*(curve[1]-curve[0])+2.*u*q*(curve[2]-curve[1])+q*q*(curve[3]-curve[2]));
    vec2 normal=vec2(-tangent.y,tangent.x);
    float spread=smoothstep(0.,.32,t)*(1.-smoothstep(.78,.96,t));
    float offset=(lane-5.)*clamp(logoSize.x*.012,3.4,9.)+sin(t*8.+salt*5.)*5.*u;
    return spine+(from-curve[0])*(1.-smoothstep(0.,.50,t))+normal*offset*spread;
}

void main() {
    float seed=particle.z, salt=particle.w;
    vec2 uv=particle.xy;
    float assembly=max(smoothstep(seed*.48,1.45+seed*.35,clock),smoothstep(.01,.34,scrollPhase));
    float idle=sin(uv.x*9.-clock*2.+uv.y*6.);
    vec2 mark=origin+uv*logoSize;
    mark.y+=idle*logoSize.y*.0105;
    mark.x+=cos(uv.y*8.+clock*1.4)*logoSize.x*.002;
    float angle=salt*6.283185+1.8*(1.-assembly);
    vec2 scatter=vec2(cos(angle),sin(angle))*(.12+.86*seed)*logoSize.x;
    vec2 pos=mark+scatter*(1.-assembly);
    float lane=floor(salt*11.);
    float delay=.39*(1.-uv.x)+.23*seed;
    float lead=smoothstep(.88,.985,salt);
    float departure=mix(smoothstep(delay,1.,scrollPhase),smoothstep(0.,1.,scrollPhase),lead);
    float release=smoothstep(0.,.52,departure);
    float t=departure*mix(.46+.54*seed,.88+.12*seed,lead);
    float endpoint=float(gl_VertexID & 1);
    float tail=strokePass*endpoint*min(t,.003+.034*departure)*(.5+.5*seed);
    pos=flight(t-tail,pos,lane,salt);
    float highlight=pow(.5+.5*cos(uv.x*7.+uv.y*5.-clock*1.45),6.);
    float cyan=clamp(.10+edge*.46+highlight*.39+release*.67,0.,1.);
    ink=mix(vec3(.96,.97,1.),vec3(.10,.92,1.),cyan);
    float pulse=pow(.5+.5*cos((t*2.-clock*.52+lane*.09)*6.283),6.);
    float silver=.69+.30*salt+.23*edge+.48*highlight;
    intensity=mix(silver,.14+pulse*.76,release);
    if(strokePass>.5) intensity*=release*.34;
    else intensity*=mix(1.,.12+pulse*.53,release);
    float diameter=clamp(logoSize.x/235.,1.4,4.)*(.83+.36*salt+.30*edge+.31*highlight);
    gl_PointSize=max(1.,diameter*density*mix(1.,.89,release));
    gl_Position=vec4(pos/viewport*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
}`;
const fragmentSource = `#version 300 es
precision highp float;
in vec3 ink;
in float intensity;
uniform float strokePass;
out vec4 color;
void main(){
    float alpha=intensity;
    if(strokePass<.5) alpha*=1.-smoothstep(.30,.50,length(gl_PointCoord-.5));
    color=vec4(ink,clamp(alpha,0.,1.));
}`;

function startParticles() {
    const canvas = stage.querySelector('.signal-canvas');
    const gl = canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,powerPreference:'low-power'});
    if (!gl) return;
    const program = gl.createProgram();
    for (const [type,source] of [[gl.VERTEX_SHADER,vertexSource],[gl.FRAGMENT_SHADER,fragmentSource]]) {
        const shader=gl.createShader(type);
        gl.shaderSource(shader,source);
        gl.compileShader(shader);
        gl.attachShader(program,shader);
        gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const points=sampleLogo();
    // A contiguous pair of vertices per trail also supplies the point pass at double stride.
    const trails=new Float32Array(points.length*2);
    for (let i=0;i<points.length;i+=5) {
        const particle=points.subarray(i,i+5);
        trails.set(particle,i*2);
        trails.set(particle,i*2+5);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,trails,gl.STATIC_DRAW);
    function createPass(stride) {
        const vao=gl.createVertexArray();
        gl.bindVertexArray(vao);
        for (const [name,size,offset] of [['particle',4,0],['edge',1,16]]) {
            const location=gl.getAttribLocation(program,name);
            gl.enableVertexAttribArray(location);
            gl.vertexAttribPointer(location,size,gl.FLOAT,false,stride,offset);
        }
        return vao;
    }
    const lines=createPass(20),dots=createPass(40);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ONE,gl.ONE);
    const uniforms=Object.fromEntries(['clock','scrollPhase','density','strokePass','curve[0]','viewport','origin','logoSize']
        .map(name=>[name,gl.getUniformLocation(program,name)]));
    let visible=true, lost=false, frame=0, last=0, elapsed=0;
    let stageWidth=1,stageHeight=1,travel=1,needsLayout=true;
    function layout() {
        const view=stage.getBoundingClientRect();
        const art=figure.getBoundingClientRect();
        stageWidth=view.width;
        stageHeight=view.height;
        travel=Math.max(1,story.offsetHeight-stageHeight);
        const scale=Math.min(devicePixelRatio||1,1.4,1600/stageWidth);
        canvas.width=Math.round(stageWidth*scale);
        canvas.height=Math.round(stageHeight*scale);
        gl.viewport(0,0,canvas.width,canvas.height);
        gl.uniform2f(uniforms.viewport,stageWidth,stageHeight);
        gl.uniform2f(uniforms.origin,art.left-view.left,art.top-view.top);
        gl.uniform2f(uniforms.logoSize,art.width,art.height);
        gl.uniform2fv(uniforms['curve[0]'],heroCurve(view,art));
        gl.uniform1f(uniforms.density,scale);
        needsLayout=false;
    }
    function draw(ms) {
        frame=0;
        if (!visible || lost || document.hidden || reducedMotion.matches) { last=0; return; }
        if (needsLayout) layout();
        const phase=clamp((sampleScroll(ms)-story.offsetTop)/travel);
        if (phase===1 && document.documentElement.classList.contains('touring')) {
            last=0;
            return;
        }
        if (phase===0 && elapsed>1.8 && last && ms-last<31) { schedule(); return; }
        if (last) elapsed+=(ms-last)/1000;
        last=ms;
        gl.uniform1f(uniforms.clock,elapsed);
        gl.uniform1f(uniforms.scrollPhase,phase);
        gl.clear(gl.COLOR_BUFFER_BIT);
        if (phase>.02) {
            gl.uniform1f(uniforms.strokePass,1);
            gl.bindVertexArray(lines);
            gl.drawArrays(gl.LINES,0,trails.length/5);
        }
        gl.uniform1f(uniforms.strokePass,0);
        gl.bindVertexArray(dots);
        gl.drawArrays(gl.POINTS,0,points.length/5);
        story.classList.add('has-art');
        frame=requestAnimationFrame(draw);
    }
    function schedule() {
        if (!frame) frame=requestAnimationFrame(draw);
    }
    function sync() {
        const live=!lost && !reducedMotion.matches;
        story.classList.toggle('is-live',live);
        if (!live) story.classList.remove('has-art');
        needsLayout=true;
        schedule();
    }
    new IntersectionObserver(([entry])=>{
        visible=entry.isIntersecting;
        if (!visible) last=0;
        schedule();
    }).observe(story);
    const resize=new ResizeObserver(()=>{needsLayout=true;schedule();});
    window.addEventListener('scroll',()=>{if (visible) schedule();},{passive:true});
    for (const node of [stage,figure,story]) resize.observe(node);
    canvas.addEventListener('webglcontextlost',()=>{lost=true;sync();});
    document.addEventListener('visibilitychange',()=>{last=0;schedule();});
    reducedMotion.addEventListener('change',sync);
    sync();
}

function connectSections() {
    const svg=main.querySelector('.section-circuit');
    const track=svg.querySelector('.circuit-track'), signal=svg.querySelector('.circuit-signal');
    const pulse=svg.querySelector('.circuit-pulse'), tip=svg.querySelector('.circuit-tip');
    const nodes=svg.querySelector('.circuit-nodes');
    const heroTip=stage.querySelector('.hero-tip'), heroPulse=stage.querySelector('.hero-pulse');
    const seat=stage.querySelector('[data-scene="welcome"]');
    const sections=[...main.querySelectorAll('section[id]')];
    const cards=[...main.querySelectorAll('.sandbox-card')];
    let stops=[], length=0, frame=0, entry=0, heroStart=0, heroHeight=0, curve=[];
    let lastDistance=-1, lastHero=-1;

    function layout() {
        main.dispatchEvent(new Event('signalmeasure'));
        const box=main.getBoundingClientRect(), view=stage.getBoundingClientRect();
        const screen=innerHeight, maximum=document.documentElement.scrollHeight-screen;
        const width=box.width, start=story.offsetHeight;
        heroStart=box.top+scrollY+story.offsetTop;
        entry=heroStart+start-view.height;
        heroHeight=view.height;
        curve=heroCurve(view,figure.getBoundingClientRect());
        if (document.documentElement.classList.contains('touring')) {
            lastHero=-1;
            main.classList.remove('signal-sequenced');
            schedule();
            return;
        }
        svg.style.height=box.height+'px';
        svg.setAttribute('viewBox',`0 0 ${width} ${box.height}`);
        const rail=Math.max(5,Math.min(32,(sections[0].querySelector('h2').getBoundingClientRect().left-box.left-9)*.44));
        const right=width-rail;
        let side=rail,x=width*outlet,y=start,path=`M${x},${y}`;
        length=0;
        stops=[];
        nodes.replaceChildren();
        function line(nx,ny) {
            length+=Math.hypot(nx-x,ny-y);
            path+=` L${nx},${ny}`;
            x=nx; y=ny;
        }
        function waypoint(position,element) {
            const previous=stops.length ? stops[stops.length-1].scroll : entry;
            const scroll=Math.min(maximum,Math.max(previous+1,position+heroStart));
            let circle=null;
            if (element) {
                circle=document.createElementNS(svg.namespaceURI,'circle');
                circle.setAttribute('cx',x); circle.setAttribute('cy',y); circle.setAttribute('r',3.2);
                nodes.append(circle);
            }
            stops.push({distance:length,scroll,circle,element});
        }
        function crossTo(destination) {
            const direction=Math.sign(destination-x);
            const turn=Math.min(12,Math.abs(destination-x)/3);
            line(x+turn*direction,y+turn);
            line(destination-turn*direction,y);
            line(destination,y+turn);
        }

        line(x,y+6);
        crossTo(rail);
        waypoint(start-screen*.84);
        for (const section of sections) {
            const heading=section.querySelector('h2').getBoundingClientRect();
            const portX=heading.left-box.left-8;
            const portY=heading.top-box.top+Math.min(heading.height*.45,36);
            if (side!==rail) {
                line(side,section.getBoundingClientRect().top-box.top+8);
                crossTo(rail);
                side=rail;
            }
            const elbow=Math.min(8,portX-rail);
            line(rail,portY-elbow); line(rail+elbow,portY); line(portX,portY);
            waypoint(portY-screen*.73,section);
            if (section===sections.at(-1)) break;
            line(rail+elbow,portY); line(rail,portY+elbow);
            if (section.id!=='sandbox') continue;

            const gallery=section.querySelector('.showroom');
            if (gallery && !gallery.hidden) {
                const top=gallery.getBoundingClientRect().top-box.top+14;
                line(rail,top-8); line(rail+8,top); line(portX,top);
                waypoint(top-screen*.72,gallery);
                line(rail+8,top); line(rail,top+8);
            }

            // Cards in the same grid row share a horizontal trace in the gutter.
            const rows=[];
            for (const card of cards) {
                const image=card.querySelector('.sandbox-card-image').getBoundingClientRect();
                const top=image.top-box.top;
                const port={card,top,left:image.left-box.left,width:image.width};
                const row=rows.at(-1);
                if (row && Math.abs(row[0].top-top)<2) row.push(port);
                else rows.push([port]);
            }
            for (const row of rows) {
                const top=row[0].top;
                if (row.length===1 && side===rail) {
                    const portX=row[0].left-5;
                    line(rail,top+5); line(portX,top+5+Math.abs(portX-rail));
                    waypoint(top-screen*.75,row[0].card);
                    line(rail,y+Math.abs(portX-rail));
                    continue;
                }
                const direction=side===rail ? 1 : -1;
                const farSide=direction===1 ? right : rail;
                const ports=direction===1 ? row : [...row].reverse();
                const busY=top-13;
                line(side,busY-7); line(side+direction*7,busY);
                waypoint(top-screen*.89);
                ports.forEach((port,i)=>{
                    const inset=Math.min(26,port.width*.12);
                    const portX=direction===1 ? port.left+inset : port.left+port.width-inset;
                    line(portX-direction*6,busY); line(portX,busY+6); line(portX,top-1);
                    const fraction=(i+1)/(ports.length+1);
                    waypoint(top-screen*(.88-.32*fraction),port.card);
                    line(portX,busY+6); line(portX+direction*6,busY);
                });
                line(farSide-direction*7,busY); line(farSide,busY+7);
                waypoint(top-screen*.52);
                side=farSide;
            }
        }
        for (const element of [track,signal,pulse]) element.setAttribute('d',path);
        signal.style.strokeDasharray=`${length} ${length}`;
        lastDistance=lastHero=-1;
        if (!frame) frame=requestAnimationFrame(update);
    }

    function drawHeroHead(phase,live) {
        const state=live ? phase : -2;
        if (state===lastHero) return;
        lastHero=state;
        const fade=story.classList.contains('is-live') ? clamp((phase-.21)/.43) : 0;
        stage.style.setProperty('--presence',1-fade*fade*(3-2*fade));
        if (seat.inert !== (fade===1)) seat.inert=fade===1;
        const show=live;
        heroTip.style.opacity=heroPulse.style.opacity=show ? '1' : '0';
        if (!show) return;
        // The curved lead-in meets the straight outlet at the same velocity.
        const t=phase*phase*(3-2*phase), a=Math.max(0,t-.105);
        function point(t,axis) {
            const q=Math.min(1,t/bendEnd),u=1-q;
            const run=axis===1 ? Math.max(0,(t-bendEnd)/(1-bendEnd))*(heroHeight-curve[7]) : 0;
            return u*u*u*curve[axis]+3*u*u*q*curve[2+axis]+3*u*q*q*curve[4+axis]+q*q*q*curve[6+axis]+run;
        }
        let trail='';
        for (let i=0;i<=8;i++) {
            const p=a+(t-a)*i/8;
            trail+=(i===0?'M':'L')+point(p,0)+' '+point(p,1);
        }
        heroPulse.setAttribute('d',trail);
        heroTip.setAttribute('transform',`translate(${point(t,0)} ${point(t,1)})`);
    }

    function update(now) {
        frame=0;
        const scroll=sampleScroll(now);
        const phase=clamp((scroll-heroStart)/Math.max(1,entry-heroStart));
        drawHeroHead(phase,story.classList.contains('is-live') && scroll<=entry);
        // The hero dot stays at the outlet until the document dot starts moving.
        if (scroll>entry) heroTip.style.opacity=heroPulse.style.opacity='0';
        if (Math.abs(scroll-window.scrollY)>.24 || Math.abs(scrollVelocity)>=6) schedule();
        if (document.documentElement.classList.contains('touring')) {
            main.dispatchEvent(new CustomEvent('signalframe',{detail:{scroll,phase}}));
            return;
        }
        let previousScroll=entry, previousDistance=0, distance=0;
        for (const stop of stops) {
            if (scroll<stop.scroll) {
                distance=previousDistance+(stop.distance-previousDistance)*
                    clamp((scroll-previousScroll)/Math.max(.01,stop.scroll-previousScroll));
                break;
            }
            distance=previousDistance=stop.distance;
            previousScroll=stop.scroll;
        }
        if (distance!==lastDistance) {
            lastDistance=distance;
            signal.style.strokeDashoffset=String(length-distance);
            const tail=Math.min(distance,72);
            pulse.style.strokeDasharray=`${tail} ${length+1}`;
            pulse.style.strokeDashoffset=String(-(distance-tail));
            tip.style.opacity=distance>0 ? '1' : '0';
            if (distance>0) {
                const head=track.getPointAtLength(distance);
                tip.setAttribute('transform',`translate(${head.x} ${head.y})`);
            }
            for (const stop of stops) {
                if (!stop.element) continue;
                const reached=distance>=stop.distance-.1;
                stop.circle.classList.toggle('is-lit',reached);
                stop.element.classList.toggle('signal-arrived',reached);
                if (reached) stop.element.classList.add('signal-revealed');
            }
        }
        main.classList.add('signal-sequenced');
    }

    function schedule() { if (!frame) frame=requestAnimationFrame(update); }
    const observer=new ResizeObserver(layout);
    [main,story,...sections,...cards].forEach(element=>observer.observe(element));
    window.addEventListener('resize',layout);
    window.addEventListener('scroll',schedule,{passive:true});
    reducedMotion.addEventListener('change',layout);
    layout();
}

function enableParticles() {
    try { startParticles(); } catch (error) { console.warn('Using static ENZO mark',error); }
}
if (!navigator.connection?.saveData) {
    if (reducedMotion.matches) reducedMotion.addEventListener('change',enableParticles,{once:true});
    else enableParticles();
}
connectSections();

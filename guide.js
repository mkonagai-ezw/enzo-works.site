import { createTrails } from './space.js';
import { greetingPose, launchPose, landingLeg, hoverPose, stances } from './acting.js?v=flight-3';

// ENZO WORKS head90, packed by scripts/pack-enzo-guide.py.
const jointCount=62;
const vertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec2 texcoord;
layout(location=2) in vec3 normal;
layout(location=3) in vec4 joints;
layout(location=4) in vec4 weights;
layout(location=5) in vec3 blink;
layout(location=6) in vec3 smileBlink;
layout(location=7) in vec3 happyEye;
layout(location=8) in vec3 softEye;
layout(location=9) in vec3 wideEye;
layout(location=10) in vec3 happyBrow;
layout(location=11) in vec3 worryBrow;
layout(location=12) in vec3 raisedBrow;
layout(location=13) in vec3 softMouth;
layout(location=14) in vec3 happyMouth;
layout(location=15) in vec3 roundMouth;
uniform mat4 bones[${jointCount}];
// Pack the expressions to stay within 256 vertex uniform vectors on mobile.
uniform vec4 face[3];
uniform vec2 framing;
uniform vec2 camera;
out vec2 uv;
out vec3 n;
out float hand;
void main() {
    vec4 w=weights/max(dot(weights,vec4(1.)),.001);
    mat4 skin=bones[int(joints.x)]*w.x+bones[int(joints.y)]*w.y+
              bones[int(joints.z)]*w.z+bones[int(joints.w)]*w.w;
    vec3 p=position/42000.+vec3(0.,.68,0.);
    hand=smoothstep(.416,.46,abs(p.x));
    p+=face[0].x*blink+face[0].y*smileBlink+face[0].z*happyEye+face[0].w*softEye+face[1].x*wideEye
        +face[1].y*happyBrow+face[1].z*worryBrow+face[1].w*raisedBrow
        +face[2].x*softMouth+face[2].y*happyMouth+face[2].z*roundMouth;
    p=(skin*vec4(p,1.)).xyz;
    // The camera backs away from the guide and pitches down during each flight.
    float y=p.y-framing.x;
    p.y=framing.x+y*cos(camera.y)-p.z*sin(camera.y);
    p.z=p.z*cos(camera.y)+y*sin(camera.y);
    float depth=1.-p.z*camera.x;
    gl_Position=vec4((p.xy-vec2(.006,framing.x))*vec2(1.2,1.)*framing.y,-p.z,depth);
    uv=texcoord;
    n=mat3(skin)*normal;
}`;
const fragment = `#version 300 es
precision highp float;
in vec2 uv;
in vec3 n;
in float hand;
uniform sampler2D atlas;
out vec4 pixel;
void main(){
    vec3 normal=normalize(n);
    float key=dot(normal,normalize(vec3(-.45,.64,.72)));
    float rim=pow(1.-abs(normal.z),3.)*max(0.,normal.x+.28);
    vec3 texel=texture(atlas,uv).rgb;
    texel+=vec3(.06,.15,.15)*hand*smoothstep(.18,.49,texel.r-texel.b);
    pixel=vec4(texel*(.77+.30*smoothstep(-.32,.58,key))+vec3(.03,.53,.62)*rim,1.);
}`;

async function meshData() {
    const response = await fetch(new URL('./images/enzo-mesh.bin?v=head90',import.meta.url));
    if (!response.ok) throw new Error('Missing ENZO mesh');
    return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export async function createGuide(button) {
    const canvas=button.querySelector('canvas');
    const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
    if (!gl || !window.DecompressionStream) throw new Error('3D unavailable');
    const texture=new Image();
    texture.src=new URL('./images/enzo-atlas.webp?v=head90',import.meta.url).href;
    const [data]=await Promise.all([meshData(),texture.decode()]);
    const program=gl.createProgram();
    for (const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
        const shader=gl.createShader(type);
        gl.shaderSource(shader,source);
        gl.compileShader(shader);
        gl.attachShader(program,shader);
        gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const vertices=new DataView(data).getUint32(0,true);
    const pivots=new Float32Array(data,4,jointCount*3);
    const start=4+pivots.byteLength, end=start+vertices*56;
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(data,start,end-start),gl.STATIC_DRAW);
    const fields=[
        [3,gl.SHORT,false,0], [2,gl.UNSIGNED_SHORT,true,6], [3,gl.BYTE,true,10],
        [4,gl.UNSIGNED_BYTE,false,13], [4,gl.UNSIGNED_BYTE,true,17],
        ...Array.from({length:11},(_,i)=>[3,gl.BYTE,false,21+3*i])
    ];
    fields.forEach(([size,type,normalized,offset],index)=>{
        gl.enableVertexAttribArray(index);
        gl.vertexAttribPointer(index,size,type,normalized,56,offset);
    });
    const indices=new Uint16Array(data,end);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,texture);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.enable(gl.DEPTH_TEST);
    const palette=new Float32Array(jointCount*16);
    const bones=gl.getUniformLocation(program,'bones[0]');
    const expression=gl.getUniformLocation(program,'face[0]');
    const scales=[2550,3300,14300,15700,11600,11500,10700,4600,12700,1100,1100];
    const face=new Float32Array(12);
    const framing=gl.getUniformLocation(program,'framing');
    const camera=gl.getUniformLocation(program,'camera');
    // Analytic damped springs. Keep angular velocity when scroll reverses.
    // The pelvis leads, then the shoulders, elbows, wrists and loose hair.
    const angles=new Float32Array(32*4), velocity=new Float32Array(32*4);
    const stiffness=[40,34,30,27,24,13,30,24,20,30,24,20,33,29,22,33,29,22,33,33,
        0,0,17,14,17,14,17,17,17,14,17,17];
    const decay=new Float32Array(32),oscillation=new Float32Array(32);
    let resetPose=true;
    function prepareSprings(dt) {
        for(let i=0;i<32;i++) {
            if(!stiffness[i]) continue;
            const rate=stiffness[i], phase=rate*.68*dt, damping=Math.exp(-rate*dt);
            decay[i]=damping*cos(phase);
            oscillation[i]=damping*sin(phase)/(rate*.68);
        }
    }
    function springAngle(i,axis,target) {
        const k=i*4+axis;
        if(resetPose) {velocity[k]=0;return angles[k]=target;}
        const error=angles[k]-target, v=velocity[k], rate=stiffness[i];
        velocity[k]=v*decay[i]-(v*rate+error*rate*rate*1.4624)*oscillation[i];
        return angles[k]=target+error*decay[i]+(v+error*rate)*oscillation[i];
    }
    function joint(index,parent,rx=0,ry=0,rz=0,roll=0) {
        if(index<32 && index!==20 && index!==21) {
            rx=springAngle(index,0,rx);
            ry=springAngle(index,1,ry);
            rz=springAngle(index,2,rz);
            roll=springAngle(index,3,roll);
        }
        const x=pivots[index*3],y=pivots[index*3+1],z=pivots[index*3+2];
        const transform=parent.translate(x,y,z);
        if (roll) transform.rotateSelf(roll,0,0);
        transform.rotateSelf(rx,ry,rz).translateSelf(-x,-y,-z);
        palette.set(transform.toFloat32Array(),index*16);
        return transform;
    }

    let scene='',work='',frame=0,previous=0,time=0,waveStart=-10,actionStart=-10;
    let aimX=0,aimY=0,lookX=0,lookY=0;
    let route,dirty=false,lastMove=-10;
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    const {sin,cos,PI}=Math;
    // Fast eyes lead the neck. The shoulders, wrists and hair settle at different rates.
    const state={};
    function follow(key,target,rate,dt) {
        const value=state[key]??target;
        return state[key]=value+(target-value)*(1-Math.exp(-rate*dt));
    }
    function ease(lo,hi,t) {
        const u=Math.max(0,Math.min(1,(t-lo)/(hi-lo)));
        return u*u*(3-2*u);
    }
    const pulse=(t,a,b,c,d)=>ease(a,b,t)*(1-ease(c,d,t));
    const mix=(a,b,t)=>a+(b-a)*t;
    // Closed-form critically damped translation preserves velocity between wheel ticks.
    const drift={};
    const trails=createTrails();
    function coast(key,target,rate,dt,snap) {
        const axis=drift[key]??={value:target,speed:0};
        const error=axis.value-target;
        const initial=axis.speed+rate*error;
        const decay=Math.exp(-rate*dt);
        axis.value=snap ? target : target+(error+initial*dt)*decay;
        axis.speed=snap ? 0 : (axis.speed-rate*initial*dt)*decay;
        return axis.value;
    }
    // Use native input for intent, not the tail of the camera's easing.
    // Small trackpad corrections should not replay the entire turn.
    let inputY, lastInput=-10, travel=0, hover=0, hoverSide=-1;
    function updateHover(dt,snap) {
        if(snap) {
            inputY=route.inputY;
            lastInput=time;
            travel=0;
        }
        if(route.inputY!==inputY) {
            if(time-lastInput>.42) travel=0;
            travel+=Math.abs(route.inputY-inputY);
            lastInput=time;
            inputY=route.inputY;
        }
        const stillness=1-ease(0,64,travel)*(1-ease(.14,.40,time-lastInput));
        const target=(route.airborne??0)*stillness;
        if(snap || hover<.015) hoverSide=route.heading??-1;
        const blend=coast('hover',target,target>hover?7:10,dt,snap);
        hover=blend<.0001 ? 0 : Math.min(1,blend);
    }
    let previousProgress,previousTransform;
    function position(dt) {
        const {x,y,size,progress}=route;
        const snap=previousProgress===undefined || Math.abs(progress-previousProgress)>.65;
        resetPose=snap;
        if(snap) for(const key in state) delete state[key];
        previousProgress=progress;
        updateHover(dt,snap);
        const glide=mix(route.glide,1,hover);
        const width=coast('size',size,34,dt,snap);
        const cx=coast('x',x,28,dt,snap)+glide*width*(.028+.015*hover)*sin(time*1.54);
        const cy=coast('y',y,26,dt,snap)-width*(glide*(.013*sin(time*2.28)+.005*sin(time*3.91+.4))
            +hover*(.036+.046*sin(time*2.28)+.012*sin(time*.91)));
        const transform='translate3d('+(cx-width*.5).toFixed(2)+'px,'+(cy-width*.6).toFixed(2)+
            'px,0) scale('+(width/400).toFixed(5)+')';
        if (transform!==previousTransform) button.style.transform=previousTransform=transform;
        return {x:cx,y:cy,size:width};
    }
    // Five three-joint chains per hand, ordered index, middle, ring, little, thumb.
    // Delay closure down each chain so the fingertips trail both the reach and release.
    function fingers(parent,right,gesture,dt) {
        const {greeting,point,flight,hold,grip,wrist,extension,indexUp=0,spreadBias=0}=gesture;
        const start=right?47:32, sign=right?1:-1;
        for(let i=0;i<4;i++) {
            const base=start+3*i;
            const open=right ? follow('open'+base,extension,27-i*4,dt) : extension;
            const flex=1.9*sin(time*1.85-i*.62)+2.4*sin(time*.84+i*.47);
            const rest=13+i*4.2+flex+grip*21-flight*5;
            const extend=Math.max(open,point*(i===0?1:.43),hold*.68);
            const relaxed=mix(rest,1.5+i*1.7,extend)+open*wrist*(2+i);
            const curl=follow('curl'+base,mix(relaxed,i===0?2:48+i*5,indexUp),24,dt);
            const mid=follow('mid'+base,curl*1.2+4*grip,19-i,dt);
            const tip=follow('tip'+base,mid*.54+1.5,15-i,dt);
            const fan=([7,1,-5,-12][i])*(.28+.96*open+.26*hold+.16*flight+.20*point+spreadBias);
            const knuckle=joint(base,parent,0,sign*fan,sign*curl);
            const hinge=joint(base+1,knuckle,0,0,sign*mid);
            joint(base+2,hinge,0,0,sign*tip);
        }
        const reach=right ? pulse(greeting,.18,.49,1.57,2.04)*(1-flight) : 0;
        const spread=follow('thumb'+start,reach+.46*point+.5*hold+.22*flight,11,dt);
        // In the pointing pose the thumb folds across the curled middle finger.
        const thumb=joint(start+12,parent,0,sign*(17*spread+16*spreadBias-9-51*indexUp),
            sign*(10+7*grip-8*spread+29*indexUp));
        const hinge=joint(start+13,thumb,0,-sign*(5+21*indexUp),sign*(12-9*spread+9*grip+8*indexUp));
        joint(start+14,hinge,0,-sign*6,sign*(8-6*spread+5*grip));
    }
    let blinkAt=2.45,lastBlink=-10,blinkIndex=0,lastPointer=-10,liftAt=-10;
    const blinkGaps=[3.85,2.8,.34,4.55,3.14,5.03,2.15];
    function pose(dt,framePosition) {
        prepareSprings(dt);
        const {pitch,lens,arrival,bank}=route;
        const moving=1-hover;
        const gather=follow('gather',route.gather*moving,23,dt);
        const push=follow('push',route.push*moving,19,dt);
        const settle=follow('land',route.landing*moving,15,dt);
        const glide=follow('glide',mix(route.glide,1,hover),20,dt);
        const trail=follow('trail',glide,7.5,dt);
        const seat=follow('seat',route.seat*moving,18,dt);
        const flight=follow('fly',mix(route.flight,.44,hover),17,dt);
        const u=route.launch??(route.seat?0:1);
        const seated=route.seated??(route.seat>0);
        const stance=stances[scene];
        const stand=stance ? (route.stand??1-flight)*moving : 0;
        const balance=stance?.balance;
        const grounded=stance && (!seated || u>.5);
        const legStand=grounded ? (u<.5 ? 1-ease(.106,.296,u) : ease(.659,.838,u)) : 0;
        const trailing=grounded && u>.5 ? ease(.712,.903,u) : legStand;
        const aligning=grounded && u>.5 ? ease(scene==='gallery'?.503:.648,.864,u) : legStand;
        const plant=grounded ? (u<.5 ? 1-ease(.115,.184,u) : ease(.777,.851,u))*moving : 0;
        const {body,arms}=launchPose(u,seated,route.heading);
        if(stance) {
            const posture=route.stand??1-flight;
            // Swing the support leg through before blending into its final stance.
            if(u>.5 && u<.86) {
                const start=balance[0]===14 ? 7 : 10;
                const swing=landingLeg(u);
                swing[0]-=body[1];
                for(let j=0;j<3;j++) body[start+j]=mix(body[start+j],swing[j],ease(.50,.608,u));
            }
            const touch=grounded && u>.5 ? ease(.753,.86,u) : legStand;
            // The gallery pose leans over the exhibit. Carry the torso
            // directly into that lean instead of standing upright first.
            const torso=scene==='gallery' && u>.5 ? ease(.584,.958,u) : posture;
            for(let i=0;i<body.length;i++) {
                const lead=balance[0]===(i<10?14:17);
                const blend=i===0 ? aligning : i<6 ? torso : i===6 ? posture : lead ? touch : trailing;
                body[i]=mix(body[i],stance.body[i],blend);
            }
            for(let i=0;i<arms.length;i++) arms[i]=mix(arms[i],stance.arms[i],posture);
        }
        const age=time-actionStart, greeting=time-waveStart;
        // Keep the held silhouettes alive. The unloaded side is free to move
        // while the other foot stays put. Let the gaze lead each small gesture.
        if(stand>0) {
            const accent=stand*(pulse(age,.24,.73,.85,1.82)+.43*pulse(age%8.4,5.2,5.94,6.3,7.65));
            if(scene==='about') {
                arms[7]+=stand*3*sin(time*1.4)-8*accent;
                arms[9]+=5*accent;
                arms[11]-=6*accent;
            } else if(scene==='services') {
                arms[1]+=6*accent;
                arms[3]+=stand*3*sin(time*1.26-.7)-4*accent;
                arms[5]+=6*accent;
            } else if(scene==='gallery') {
                const faceVisitor=stand*pulse(greeting,0,.51,1.59,2.37);
                body[2]+=4*accent-18*faceVisitor;
                body[3]+=29*faceVisitor;
                body[4]+=14*faceVisitor;
                body[5]+=6*faceVisitor;
                body[8]+=stand*7*sin(time*2.16-.5)+8*accent;
                body[9]+=stand*4*sin(time*2.16-1.2);
            } else if(scene==='contact') {
                arms[9]+=stand*4*sin(time*1.45-.35);
                arms[11]+=stand*5*sin(time*1.45-.92);
            }
        }
        if(hover>0) {
            const idle=hoverPose(time,hoverSide);
            for(let i=0;i<body.length;i++) body[i]=mix(body[i],idle.body[i],hover);
            for(let i=0;i<arms.length;i++) arms[i]=mix(arms[i],idle.arms[i],hover);
        }
        const turnTarget=body[0];
        const turn=follow('yaw',turnTarget,29,dt);
        const point=follow('arm',route.point*moving,10,dt);
        const active=scene==='gallery';
        const reaction=stand*(1-ease(1.7,2.65,age));
        const fright=follow('shock',active && work==='toaru-ie-game' ? reaction : 0,9,dt);
        const gasp=fright*pulse(age,.03,.29,.55,1.65);
        const recoil=fright*(.12+.88*pulse(age,.16,.5,.86,2.15));
        const dance=follow('dance',active && ['rgb-mocap-log','person-gs-log','ai-music-video'].includes(work) ? reaction : 0,5,dt);
        const beat=sin(time*5.8)*dance;
        const farewell=scene==='contact' ? stand : 0;
        const greet=greetingPose(mix(greeting,.49+.54*greeting,farewell));
        const available=(1-glide)*(1-gather);
        const wave=pulse(greeting,0,.23,1.89,2.30)*available;
        const showPalm=mix(farewell,Math.min(1,greet[5]),wave);
        const wrist=follow('waveWrist',greet[4],24,dt)*wave;
        const grin=pulse(greeting,0,.38,1.61,2.25)*available;
        const giggle=pulse(greeting,.58,.74,.89,1.09)*available;
        const breathe=sin(time*1.82)+.24*sin(time*3.57+.8);
        const sway=sin(time*1.19+.75);
        const nod=pulse(age,.22,.48,.53,.95)*arrival;
        const interest=1-ease(1.35,3.45,time-lastPointer);
        const pointing=scene==='services' ? stand : 0;
        const orb=seat*(1-interest)*(1-grin)*pulse(time%10.7,4.08,4.62,5.63,6.37);
        // Look at the fingertip or the exhibit, then check back with the visitor.
        // The eyes acquire a new target before the neck catches up.
        const cue=stand*Math.max(pulse(age,.09,.25,.93,1.28),pulse(age%8.4,5.17,5.36,6.13,6.46));
        const fingerLook=scene==='services' ? cue : 0;
        const exhibit=active ? cue : 0;
        const glance=scene==='about' ? cue : 0;
        const focus=Math.max(fingerLook,exhibit,glance);
        const pointer=interest*(1-focus)*(1-flight)*(1-grin);
        const followLight=pulse(u,.095,.215,.37,.51)*moving;
        const spotLanding=pulse(u,.48,.61,.705,.827)*moving;
        const targetX=aimX*pointer+.57*fingerLook-.63*glance-.52*exhibit-.57*orb+
            (route.heading??-1)*(.33*followLight+.24*spotLanding)+.07*sin(.89*time)*(1-grin);
        const targetY=aimY*pointer-.46*fingerLook+.12*glance+.22*exhibit+.59*orb-
            .31*followLight+.43*spotLanding+.052*sin(time*1.46);
        lookX=follow('lookX',targetX,5.8,dt);
        lookY=follow('lookY',targetY,5,dt);
        const scan=(1-interest)*(1-grin)*(1-flight)*(1-focus);
        const scanX=.21*pulse(time%6.7,1.07,1.15,1.56,1.68)-.16*pulse(time%6.7,4.3,4.38,4.73,4.86);
        const eyeX=follow('eyeX',targetX+scan*scanX,26,dt);
        const eyeY=follow('eyeY',targetY-.38*scan*scanX,22,dt);
        const anticipation=50*Math.tanh((turnTarget-turn)/50);
        const tilt=follow('bank',bank*moving*(1-.62*ease(.45,.68,u))+hover*.45*sin(time*1.54-.6),9,dt);
        const support=follow('support',plant,26,dt);
        const legs=legStand*moving;
        const shift=balance ? balance[2]*legs : 0;
        const counter=balance ? balance[3]*stand : 0;
        const headTilt=balance ? balance[4]*stand : 0;
        const weight=.012*sway*(1-seat)+.022*beat+.013*glide*sin(time*1.54+.6);
        // Lift around the pelvis rather than pulling the shoulders upwards.
        // Keep the root high while the legs swing under it for touchdown.
        const forward=(body[1]+body[2])*PI/180;
        const height=.12*pulse(u,.10,.295,.62,.854)+
            .275*(1-cos(forward))*pulse(u,.10,.24,.62,.81);
        const floatY=coast('height',height*moving-.035*seat*gather,28,dt,resetPose);
        const hipX=coast('hipX',(stance?.hipX??0)*aligning*moving,30,dt,resetPose);
        const root=new DOMMatrix().translate(weight+hipX,floatY+.004*breathe+.021*beat*beat-.009*nod+.013*gasp,0);
        const bankIntoGlide=-(route.heading??-1)*5*pulse(u,.31,.43,.46,.76)*moving;
        const hips=joint(0,root,body[1],
            turn+lookX*3*(1-stand)+beat*6,tilt*7-weight*89+bankIntoGlide+shift);
        const lean=body[2]+settle*7+stand*gather*15;
        const twistBack=body[3]+anticipation*.21;
        const spine=joint(1,hips,lean*.64+nod*4-gasp*9,3*(1+stand)*lookX+twistBack*.46,beat*6+weight*112+counter*.6);
        const chest=joint(2,spine,lean*.36-1.28*breathe+2*wave-2*glide*sin(time*2.28),
            -3*point+twistBack*.54,-wave*4-tilt*3+counter*.4);
        const pitchHead=body[4]-stand*gather*9-5*settle;
        const yaw=body[5]+anticipation*.16;
        const neck=joint(3,chest,lookY*4+pitchHead*.32,5*lookX+yaw*.32,1.6*sway);
        const head=joint(4,neck,lookY*9+pitchHead*.68+nod*4-gasp*7+grin*3+.8*breathe,
            lookX*12+yaw*.68,2.1*sin(time*.92)+greet[7]*wave-4*fright+3*beat+headTilt);
        if (time>blinkAt+.32) blinkAt+=blinkGaps[blinkIndex++%blinkGaps.length];
        const blink=Math.max(pulse(time-blinkAt,0,.068,.098,.226),giggle);
        if(blink>.1) lastBlink=time;
        const open=1-blink;
        const joy=body[6]*(1-stand*(.09-.06*breathe));
        const lift=pulse(time-liftAt,0,.19,.29,.67)*moving;
        const notice=stand*pulse(age,.06,.23,.37,.73);
        const smile=Math.min(1,Math.max(grin,joy*.57)+.22*dance+.17*nod+.28*settle);
        const alert=Math.max(.88*gasp,.53*notice,.32*lift,.26*focus,.24*orb);
        const squint=Math.max(.55*settle,.30*followLight,.13*hover,.12+.08*breathe);
        const smilingEyes=Math.max(grin,.74*settle,.38*smile);
        // Expressions finish on the clock even if scrolling stops mid-gesture.
        // The pointing silhouette always has a closed, upturned mouth.
        const hello=available*Math.max(.74*pulse(greeting,.12,.39,.63,.96),
            .48*pulse(greeting,.97,1.14,1.37,1.83));
        const welcome=scene==='about' ? stand*.46*pulse(age,.19,.45,.67,1.21) : 0;
        const delight=active ? stand*.34*pulse(age,.27,.52,.65,1.07) : 0;
        const lips=1-ease(.01,.26,pointing);
        const mouth=follow('smileMouth',Math.max(hello,welcome,delight,.35*dance*(.5+.5*beat)),22,dt)
            *lips*(1-fright);
        const round=Math.max(.80*gasp,.24*lift)*lips*(1-mouth);
        const weights=[blink*(1-smilingEyes),blink*smilingEyes,open*smile*.8*(1-alert),
            open*squint*(1-alert),open*alert,.75*smile*(1-alert),fright*(1-.65*gasp),
            alert*(.64+.26*gasp),(.4+.48*smile)*(1-mouth-round)*(1-fright),mouth,round];
        for (let i=0;i<weights.length;i++) face[i]=weights[i]/scales[i];
        gl.uniform4fv(expression,face);
        for(const i of [20,21]) joint(i,head,open*(eyeY*7-lookY*4),open*(eyeX*10-lookX*6));
        const lag=follow('hair',yaw,6,dt)-yaw;
        const spring=follow('spring',tilt*10+wave*4+beat*5,6,dt);
        const flutter=12*(trail-glide)+5*settle+3*glide*cos(time*2.28);
        joint(5,head,2*breathe+flight*11+flutter*2.2,lag*.7,4*sin(time*2.5)+spring);
        for(const [base,sign] of [[22,1],[24,-1]]) {
            const lock=joint(base,head,flight*9+nod*3,lag*.36,sign*1.1*breathe+spring*.4);
            joint(base+1,lock,flight*8+sin(time*2+sign)*2+flutter,lag*.44,spring*.55+sign*beat*2);
        }
        for(let i=26;i<=28;i++) joint(i,head,flight*17+nod*4,lag*.45,spring*.5);
        joint(29,head,.85*breathe,lag*.1,spring*.14);
        for(const i of [30,31]) joint(i,chest,flight*9+nod*5,0,tilt*6+beat*4+sin(2*time+i));
        const present=pulse(age,0,.54,1.84,3.9);
        const leftPoint=Math.max(0,-point)*(.32+.68*present);
        const rightPoint=Math.max(0,point)*(.32+.68*present);
        const floatArm=glide*(4*sin(time*2.28-.7)+2*sin(time*1.4));
        const openArm=follow('openArm',push*23+flight*30+settle*15,10,dt);
        const brace=seated ? pulse(u,.02,.095,.118,.22)*moving : 0;
        const invite=pulse(u,.54,.675,.71,.84)*moving;
        const leftShoulder=joint(18,chest,0,-4*leftPoint+5*push,5*leftPoint+gasp*7+4*glide-4*gather);
        const rightShoulder=joint(19,chest,0,5*rightPoint+6*wave,-5*showPalm-4*rightPoint-4*glide+4*brace);
        const armPose=1-Math.max(recoil,.6*dance);
        // Keep the hands together in chest space during the forward lean.
        const clasp=active ? stand*armPose*(1-wave) : 0;
        const armBreath=breathe*(1-clasp);
        const left=joint(6,leftShoulder,0,mix(-14+flight*32-21*recoil+push*24,arms[0],armPose),
            mix(-73+beat*26+openArm+leftPoint*44,arms[1],armPose)+floatArm+1.3*armBreath);
        const elbow=joint(7,left,0,mix(-25-20*recoil+6*sway-9*push,arms[2],armPose),
            mix(17+114*recoil+leftPoint*19-8*flight+6*sin(time*1.7),arms[3],armPose)+floatArm*.65);
        const handL=joint(8,elbow,arms[4],6*trail,arms[5]);
        const reach=72-45*rightPoint-openArm+25*recoil+floatArm+6*gather;
        const upperDepth=mix(13+flight*52,arms[6],armPose);
        const upperDrop=mix(reach-28*beat-flight*30,arms[7],armPose);
        const right=joint(9,rightShoulder,0,mix(upperDepth,greet[0]-turn*.24,wave),
            mix(upperDrop,greet[1],wave)+1.2*armBreath);
        const flexion=mix(-19-19*rightPoint-9*gather+7*trail*cos(time*2.04),arms[9],armPose);
        const bend=mix(flexion,greet[3],wave)+3.2*sway*(1-wave)*(1-clasp);
        const inward=mix(mix(23+flight*9,arms[8],armPose),greet[2],wave);
        // Roll around the forearm to keep the open palm facing the camera.
        const basis=right.rotate(0,inward,bend);
        const facing=Math.atan2(-basis.m33,-basis.m23)*180/PI;
        const relaxed=arms[10]-orb*8;
        const twist=mix(relaxed,facing>90 ? facing-360 : facing,showPalm);
        const forearm=joint(10,right,twist*.64,inward,bend);
        const handR=joint(11,forearm,0,wrist,(arms[11]-orb*8)*(1-wave),twist*.36);
        const free=Math.max(.65*flight,brace,invite);
        const hands=stance?.hands;
        fingers(handL,false,{greeting,point:leftPoint,flight,hold:seat,grip:recoil,wrist:0,
            indexUp:scene==='services'?stand:0,spreadBias:(hands?.[1]??0)*stand,
            extension:Math.max(free,.8*seat,(hands?.[0]??0)*stand)},dt);
        fingers(handR,true,{greeting,point:rightPoint,flight,hold:0,grip:0,wrist:wrist/18,
            spreadBias:(hands?.[3]??0)*stand*(1-wave),
            extension:mix(Math.max(free,.36*seat,(hands?.[2]??0)*stand),greet[6],wave)},dt);
        const center=.69+seat*.065,zoom=1.31+.10*seat-.18*flight-.025*seat*gather;
        const feet=[];
        let planted;
        // With both feet down, compensate pelvis roll over the distance
        // between each hip and ankle. Keep pointer turns above the waist.
        const span=stance?.footSpacing;
        const hipWidth=pivots[12*3]-pivots[15*3];
        const legSway=weight*mix(65,span ? 89*span/(span-hipWidth) : 65,stand);
        for (const [index,sign] of [[12,1],[15,-1]]) {
            const tucked=follow('tuck'+index,seat,sign>0?14:8,dt);
            const bearing=balance && index+2===balance[0];
            const plantedLeg=bearing ? legs : trailing*moving;
            const swing=sign*(.58+.34*sin(time*1.65))*trail*(1-plantedLeg);
            const kick=tucked*(sign*10*sin(time*2.63+.22*sign)+4*sin(time*1.5));
            const side=sign>0 ? 0 : 1;
            const legKey=7+side*3;
            const load=plantedLeg*(bearing || span ? 1 : .38);
            const compress=load*(18*gather+23*settle)+stand*(.75*nod+.4*breathe);
            // The unweighted leg stays folded through braking. Only let it
            // lengthen once the support knee starts absorbing the descent.
            const fold=balance && !bearing ? pulse(u,.614,.746,.799,.891)*moving : 0;
            const hipAngle=body[legKey]+swing*5-compress-11*fold;
            const splay=sign*(3+tucked*4+3*flight);
            const leg=joint(index,hips,hipAngle,-sign*tucked*4,
                mix(splay,balance?.[5+side]??splay,plantedLeg)+legSway);
            const kneeAngle=body[legKey+1]+kick*(1-brace)-swing*4+32*fold;
            const knee=joint(index+1,leg,kneeAngle+compress*2,0,0);
            const toe=follow('toe'+index,body[legKey+2]-kick*.28,12,dt);
            const toeOut=stance ? plantedLeg*stance.feet[side] : 0;
            const bankFoot=stance ? plantedLeg*(stance.feet[2+side]-balance[5+side])-shift : 0;
            const foot=joint(index+2,knee,toe-compress,sign*4*trail+toeOut,bankFoot);
            if(bearing && support>.001) {
                planted=foot.transformPoint({x:pivots[(index+2)*3],y:.035,z:.01});
            }
            if (glide>.15) {
                // Mirror the vertex shader projection at the sole of each shoe.
                const at=(index+2)*3;
                const sole=foot.transformPoint({x:pivots[at],y:.035,z:.01});
                const dy=sole.y-center;
                const factor=.6*zoom/(1-lens*(sole.z*cos(pitch)+dy*sin(pitch)));
                feet.push({x:(sole.x-.006)*factor,y:(sole.z*sin(pitch)-dy*cos(pitch))*factor});
            }
        }
        // Move the whole skeleton back over the planted sole after the leg
        // chain has settled. Release the constraint progressively on takeoff.
        if(planted) {
            const dx=(balance[1]-planted.x)*support,dy=(.035-planted.y)*support,dz=(.01-planted.z)*support;
            for(let j=12;j<palette.length;j+=16) {
                palette[j]+=dx; palette[j+1]+=dy; palette[j+2]+=dz;
            }
        }
        trails.render(framePosition,feet,time,glide*glide*(1-.68*hover));
        gl.uniform2f(camera,lens,pitch);
        gl.uniform2f(framing,center,zoom);
        gl.uniformMatrix4fv(bones,false,palette);
    }
    function schedule() {
        if (!frame && scene && !document.hidden && !motion.matches && !gl.isContextLost()) {
            frame=requestAnimationFrame(draw);
        }
    }
    function draw(ms) {
        frame=0;
        if (!scene || document.hidden || motion.matches || gl.isContextLost()) return;
        const delta=Math.min(.08,(ms-previous)/1000);
        if(dirty) lastMove=time;
        const moving=time-lastMove<.55 || (route.airborne && time-lastInput<1.25) ||
            time-lastPointer<.42 || time-waveStart<2.55 || time-actionStart<2.6;
        if (previous && delta < (moving ? .015 : .031)) {schedule();return;}
        previous=ms;
        time+=delta;
        const framePosition=position(delta);
        dirty=false;
        // Quantize resolution so dollying never reallocates the framebuffer on every tick.
        const width=Math.min(620,Math.ceil(route.size*Math.min(1.7,devicePixelRatio)/128)*128);
        if (width!==canvas.width) {
            canvas.width=width;
            canvas.height=Math.round(width*1.2);
            gl.viewport(0,0,canvas.width,canvas.height);
        }
        pose(delta,framePosition);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
        if (!button.classList.contains('live')) {
            button.classList.add('live');
            button.setAttribute('aria-label','ENZO WORKSちゃんに手を振る');
        }
        schedule();
    }
    window.addEventListener('pointermove',event=>{
        if (!scene || motion.matches) return;
        lastPointer=time;
        const rect=button.getBoundingClientRect();
        aimX=Math.tanh((event.clientX-rect.left-rect.width/2)/250);
        aimY=Math.tanh((event.clientY-rect.top-rect.height*.26)/280);
    },{passive:true});
    document.addEventListener('visibilitychange',schedule);
    function portrait() {
        trails.clear();
        button.classList.remove('live');
        button.setAttribute('aria-label','ENZO WORKSちゃんの紹介作品へ');
    }
    canvas.addEventListener('webglcontextlost',portrait);
    return {
        setScene(next,id,path) {
            const arriving=(path?.stand??0)>=.65 && (route?.stand??0)<.65;
            if(path && route && path.progress>route.progress) {
                if(route.launch<.17 && path.launch>=.17 && path.launch<.4) liftAt=time;
                // One short blink on impact, never a held eyelid on a paused scroll.
                if(route.launch<.842 && path.launch>=.842 && time-lastBlink>.55) {
                    blinkAt=time+.035;
                }
            }
            route=path;
            dirty=true;
            if(arriving) {
                actionStart=time;
                if(next==='contact') waveStart=time;
            }
            if (next===scene) return;
            scene=next;
            work=id;
            actionStart=time;
            if (!scene) { previousProgress=previousTransform=undefined; portrait(); return; }
            schedule();
        },
        wave() { if (time-waveStart>2.3) waveStart=time; },
        react(id) { work=id; actionStart=time; }
    };
}

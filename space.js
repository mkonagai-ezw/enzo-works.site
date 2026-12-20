// World units. The lens, camera path and vanishing point also drive the guide's projection.
export function makeSpace(canvas) {
    const ctx=canvas.getContext('2d',{alpha:true});
    let w,h,ratio,focal,sky,cached;
    function resize(width,height) {
        w=width; h=height;
        cached=null;
        ratio=Math.min(devicePixelRatio,1.4,1800/Math.max(w,h));
        canvas.width=Math.round(w*ratio);
        canvas.height=Math.round(h*ratio);
        ctx.setTransform(ratio,0,0,ratio,0,0);
        focal=Math.min(w*.94,h*1.13);
        sky=ctx.createRadialGradient(w*.5,h*.48,0,w*.5,h*.48,Math.max(w,h)*.68);
        sky.addColorStop(0,'#16404b');
        sky.addColorStop(.26,'#0b1c24');
        sky.addColorStop(.8,'#040609');
        sky.addColorStop(1,'#010204');
    }
    const {sin,cos,PI}=Math;
    function view(z,bank=0) {
        const distance=z/14;
        const x=sin(z*.31)*.58, y=cos(z*.39)*.2;
        const cx=w*(.5+.065*bank),cy=h*(.48+.045*sin(distance*PI));
        const roll=bank*.068, c=cos(roll),s=sin(roll);
        const lane=Math.max(1.65,2.85*w/h);
        function project(X,Y,Z) {
            const k=focal/(Z-z);
            return [cx+((X-x)*c-(Y-y)*s)*k,cy+((X-x)*s+(Y-y)*c)*k];
        }
        return {x,y,z,cx,cy,c,s,lane,focal,project};
    }
    function paint(z,energy,bank) {
        if (cached?.z===z) return cached;
        const camera=view(z,bank);
        const {project,lane}=camera;
        function path(points,color,weight=1) {
            ctx.beginPath();
            for (const p of points) ctx.lineTo(...p);
            ctx.strokeStyle=color;
            ctx.lineWidth=weight;
            ctx.stroke();
        }
        ctx.globalAlpha=1;
        ctx.fillStyle=sky;
        ctx.fillRect(0,0,w,h);
        ctx.lineJoin='round';
        const far=z+33;
        const line=(a,b,tint,weight)=>path([a,b],tint,weight);
        // Fixed ribs, running lights and floor seams pass the lens at different depths.
        for(let i=Math.floor(far/2);i>z/2;i--) {
            const d=i*2, depth=d-z;
            if (depth<.32) break;
            const p=(a,b)=>project(a*lane,b,d);
            const k=focal/depth;
            ctx.globalAlpha=(.18+.82*energy)*(1-depth/34)**1.6;
            const gate=i%3===0;
            if(gate) {
                const frame=[[-1,1.22],[-1,-1.22],[-.84,-1.72],[.84,-1.72],[1,-1.22],[1,1.22],[.84,1.72],[-.84,1.72],[-1,1.22]];
                const edge=frame.map(([a,b])=>p(a,b));
                path(edge,'#30424d',Math.max(1,k*.075));
                path(edge,'#98dce9',1);
                for(const sign of [-1,1]) {
                    const corner=[p(sign*.55,-1.72),p(sign*.84,-1.72),p(sign,-1.22),p(sign,-.74)];
                    path(corner,'#00dcff40',k*.058);
                    path(corner,'#68faff',Math.max(1,k*.012));
                    line(p(sign*.84,1.72),p(sign,1.22),'#81efff',2);
                    for(let j=0;j<4;j++) line(p(sign,.62+j*.085),p(sign*.966,.62+j*.085),'#93cfdb');
                }
            }
            line(p(-.84,1.72),p(.84,1.72),'#4a6774');
            for(const sign of [-1,1]) {
                line(p(sign,-1.2),p(sign,1.2),'#344952');
                line(p(sign*.72,1.72),p(sign*.64,1.72),'#c9faff',1.4);
                const lit=p(sign,0);
                ctx.fillStyle='#ccfbff';
                ctx.fillRect(...lit,Math.min(5,k*.02),Math.min(5,k*.02));
            }
        }
        ctx.globalAlpha=.24+.76*energy;
        for(const sign of [-1,1]) {
            for(const [a,b] of [[.83,1.72],[1,.52],[1,-.86],[.53,-1.72],[.36,1.72]]) {
                const A=project(a*sign*lane,b,z+.48),B=project(a*sign*lane,b,far);
                line(A,B,'#85bbcc57');
            }
            const trace=[];
            for(let i=0;i<=48;i++) {
                const d=z+.62+i*.53;
                trace.push(project(.72*sin(d*.39)+sign*.19,1.70,d));
            }
            path(trace,'#00d9ff21',10);
            path(trace,'#02e6ff90',3);
            path(trace,'#b0fdff',1);
        }
        // Deterministic positions let the same lights retrace their paths on reverse scroll.
        for (let i=0;i<125;i++) {
            const depth=.65+(i*9.37-z+80)%20;
            const [px,py]=project(sin(i*153.2)*lane,cos(i*78.3)*1.6,z+depth);
            const r=Math.min(2.8,8/depth);
            ctx.fillStyle=i%3?'#aeebff99':'#1defff';
            ctx.fillRect(px,py,r,r);
        }
        ctx.globalAlpha=1;
        // The guide leads the camera along the inner curve of the same passage.
        const lead=Math.min(4.5,2.45+1.23*w/h);
        const [gx,gy]=project(.71*sin((z+lead)*.31),.14+.29*cos((z+lead)*.39),z+lead);
        cached={...camera,gx,gy,lead};
        return cached;
    }

    function signal({x,y,approach}) {
        if(approach<=0 || y<0 || y>h) return;
        const rim=Math.max(4,Math.min(x-8,w*.024));
        const tip=Math.max(rim+6,x);
        const elbow=Math.min(15,tip-rim);
        const path=[[rim,h],[rim,y+elbow],[rim+elbow,y],[tip,y]];
        let remaining=approach*(h-y+tip-rim+(Math.SQRT2-2)*elbow);
        ctx.save();
        ctx.globalAlpha=.85;
        ctx.strokeStyle='#33efff';
        ctx.lineWidth=1.25;
        ctx.beginPath();
        ctx.moveTo(rim,h);
        let px=rim,py=h;
        for (const [tx,ty] of path.slice(1)) {
            const d=Math.hypot(tx-px,ty-py);
            if(!d) continue;
            const f=Math.min(1,remaining/d);
            px+=(tx-px)*f;
            py+=(ty-py)*f;
            ctx.lineTo(px,py);
            remaining-=d;
            if(remaining<=0) break;
        }
        ctx.stroke();
        ctx.fillStyle='#75feff';
        ctx.shadowColor='#00e5ff';
        ctx.shadowBlur=12;
        ctx.beginPath();
        ctx.arc(px,py,3.3,0,Math.PI*2);
        ctx.fill();
        ctx.restore();
    }
    return {resize,view,paint,signal};
}

// Small transparent surface, placed behind the guide. The projected shoe joints
// drive the trail heads, while older samples drift out of the current flight path.
export function createTrails() {
    const canvas=document.createElement('canvas');
    canvas.className='shoe-trails';
    canvas.setAttribute('aria-hidden','true');
    canvas.width=canvas.height=512;
    const ctx=canvas.getContext('2d');
    const samples=[[],[]];
    function clear() {
        canvas.remove();
        for(const points of samples) points.length=0;
    }
    function render(frame,feet,time,strength) {
        if (strength<.025) {
            if(canvas.isConnected) clear();
            return;
        }
        if(!canvas.isConnected) document.body.append(canvas);
        const {x,y,size}=frame;
        const scale=256/size;
        canvas.style.transform='translate3d('+(x-size)+'px,'+(y-size*.18)+'px,0) scale('+(1/scale)+')';
        ctx.clearRect(0,0,512,512);
        for (let i=0;i<2;i++) {
            const points=samples[i];
            const tip={x:x+feet[i].x*size,y:y+feet[i].y*size,time};
            const last=points[0];
            if(last && Math.hypot(last.x-tip.x,last.y-tip.y)>size*.6) points.length=0;
            points.unshift(tip);
            while(time-points.at(-1).time>.41) points.pop();
            const tx=256+feet[i].x*256,ty=46+feet[i].y*256;
            const halo=ctx.createRadialGradient(tx,ty,0,tx,ty,46);
            halo.addColorStop(0,'#89ffff');
            halo.addColorStop(.32,'#00deff85');
            halo.addColorStop(1,'#00ccff00');
            ctx.globalAlpha=strength;
            ctx.fillStyle=halo;
            ctx.fillRect(tx-46,ty-46,92,92);
            ctx.lineCap='round';
            let px=tx,py=ty;
            for (const sample of points) {
                const age=(time-sample.time)/.41;
                const nx=tx+(sample.x-tip.x)*scale+age*(i?22:-22);
                const ny=ty+(sample.y-tip.y)*scale+age*140;
                ctx.beginPath();
                ctx.moveTo(px,py);
                ctx.lineTo(nx,ny);
                ctx.strokeStyle='#28ebff';
                ctx.globalAlpha=strength*(1-age)**2*.28;
                ctx.lineWidth=7;
                ctx.stroke();
                ctx.globalAlpha=strength*(1-age)**2;
                ctx.strokeStyle='#abffff';
                ctx.lineWidth=1.9;
                ctx.stroke();
                px=nx;py=ny;
            }
        }
    }
    return {render,clear};
}

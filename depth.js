// Back-project each element from its readable position onto a plane in the corridor.
// A CSS homography keeps the original HTML, selection, links and keyboard controls.
export function makeExhibit(main,space) {
    const layers=[];
    function add(selector,station,depth,yaw,type='text') {
        main.querySelectorAll(selector).forEach((el,i)=>{
            layers.push({el,station,depth:depth+(i%3)*.24,yaw,type});
        });
    }
    add('.about-heading',1,3.7,-8,'title');
    add('.about-image',1,4.6,10,'image');
    add('.about-text',1,5.1,-3);
    add('.services-heading',2,3.6,8,'title');
    add('.service-group',2,4.9,5,'tile');
    add('#hp-service .container',2,4.4,4,'tile');
    add('#sandbox .section-title',3,3.9,-8,'title');
    add('#sandbox .section-subtitle',3,4.2,-5);
    add('.screens',3,5.45,0,'screens');
    add('.showroom-controls,.work-title,.work-index',3,5.7,0,'control');
    add('.sandbox-card-link',3,4.6,0,'art');
    add('.music-player',3,4.35,0,'tile');
    add('#contact h2',4,3.6,-8,'title');
    add('#contact .section-desc',4,4.5,-3);
    add('.contact-btn-wrapper',4,5.1,0);
    const clamp=t=>Math.max(0,Math.min(1,t));
    const smooth=t=>clamp(t)**2*(3-2*clamp(t));
    function reset() {
        for(const {el} of layers) {
            for (const property of ['transform','opacity','pointer-events','z-index']) el.style.removeProperty(property);
        }
    }
    function measure(stations,w,h) {
        const scroll=scrollY;
        for(const a of layers) {
            const {el,station,depth,type}=a;
            const st=stations[station],rect=el.getBoundingClientRect();
            const x=rect.left+rect.width/2,y=rect.top+scroll+rect.height/2;
            const group=['screens','control','title'].includes(type) || el.classList.contains('section-subtitle');
            const dock=group ? st.start : Math.min(st.end,Math.max(st.start,y-h*.54));
            const view=space.view(st.z+(dock-st.start)*st.speed);
            const scale=depth/view.focal;
            a.originX=x;
            a.originY=y;
            a.target=dock;
            a.chapter=st;
            a.x=view.x+(x-view.cx)*scale;
            a.y=view.y+(y-dock-view.cy)*scale;
            a.z=view.z+depth;
            a.width=rect.width;
            a.height=rect.height;
            a.side=x<w*.48 ? -1 : 1;
        }
    }
    function render(camera,scroll,actual,w,h) {
        const {cx,cy,c,s,focal}=camera;
        let focus;
        for(const a of layers) {
            const {el,depth,chapter:st,type}=a;
            // While reading, the camera also travels vertically along the display wall.
            const readPosition=Math.max(st.start,Math.min(st.end,scroll));
            const reading=readPosition-a.target;
            const title=type==='title', art=type==='art', controls=type==='control';
            const offset=reading/h;
            const approach=a.z-camera.z-depth+reading*st.speed;
            // Ease each row onto the reading plane before it reaches eye level.
            // Keep rows moving up together so a close image never covers the next caption.
            const depthShift=(art ? .86 : .38)*smooth((-offset-.06)/.8);
            const travel=approach+depthShift*depth;
            const D=travel+depth;
            const near=smooth((depth*.91-D)/(depth*.55));
            const range=title?13.2:type==='screens'?11:controls?2.5:8.9;
            let alpha=(1-smooth((travel-range*.56)/(range*.44)))*(1-near);
            const outside=Math.abs(a.originY-readPosition-h*.5)-a.height/2;
            alpha*=1-smooth((outside/h-.53)/.22);
            if (art) alpha*=1-smooth(approach/2.6);
            if (alpha<.002 || D<=.15) {
                if(el.style.opacity!=='0') {
                    el.style.opacity='0';
                    el.style.pointerEvents='none';
                    el.style.removeProperty('transform');
                }
                continue;
            }
            // The screen plane can be read at rest, then sweeps past the lens on departure.
            const scale=depth/D;
            const fly=smooth(travel/7), leave=smooth(-travel/(depth*.64));
            const relative=reading*depth/focal;
            const lock=1-smooth(Math.abs(approach)/3.6);
            const [projectedX,projectedY]=camera.project(a.x,a.y-relative,camera.z+D);
            let px=projectedX+(a.originX-projectedX)*lock;
            let py=projectedY+(a.originY-readPosition-projectedY)*lock;
            const side=st.side;
            px+=side*leave*w*.42;
            py-=leave*h*.36;
            if(title) {
                py-=fly*h*.13;
                px+=side*fly*w*.12;
            }
            if(type==='screens') py+=h*.085*fly;
            if(art) px+=a.side*w*.05*smooth(-offset);
            const yaw=(a.yaw*(w<700 ? .42 : 1)+side*fly*24-side*leave*15+
                (art ? -a.side*15*smooth(-offset) : 0))*Math.PI/180;
            // The last column changes homogeneous W across the plane, so the far edge recedes.
            const k=-Math.sin(yaw)*scale/focal;
            const u=scale*Math.cos(yaw);
            const ox=a.originX,oy=a.originY-actual;
            const transform=[c*u+(cx-ox)*k,s*u+(cy-oy)*k,0,k,
                -s*scale,c*scale,0,0, 0,0,1,0, px-ox,py-oy,0,1];
            el.style.transform='matrix3d('+transform.join(',')+')';
            el.style.opacity=alpha;
            el.style.zIndex=String(Math.max(1,Math.round(60-3*D)));
            el.style.pointerEvents=alpha<.56?'none':'';
            if(title && travel>=-.1 && travel<10 && !focus) {
                const edge=-a.width*.5;
                const factor=1+edge*k;
                focus={x:cx+(px-cx+c*u*edge)/factor-10,y:cy+(py-cy+s*u*edge)/factor,
                    approach:smooth((10-travel)/9)};
            }
        }
        return focus;
    }
    return {measure,render,reset};
}

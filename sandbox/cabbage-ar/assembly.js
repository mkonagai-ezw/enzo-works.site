// WebGL2 work-buffer modifier: animate actual Gaussians, retaining the original asset/SH.
// This cabbage's asset is rotated 180 degrees around Z; asset -Y is physical up.
export const ASSEMBLY_SECONDS=2.2;
export const assemblyShader=`
uniform float uAssembly;
float assemblyQ;
float assemblySeed;
float assemblyParticle;
float assemblyHash(vec3 p) {
    p=fract(p*vec3(443.897,441.423,437.195));
    p+=dot(p,p.yzx+19.19);
    return fract((p.x+p.y)*p.z);
}
void modifySplatCenter(inout vec3 center) {
    vec3 source=getCenter();
    assemblySeed=assemblyHash(source);
    assemblyParticle=1.0-step(0.035,assemblyHash(source+vec3(9.2,3.4,0.2)));
    float h2=assemblyHash(source+vec3(1.7,4.3,2.1));
    float h3=assemblyHash(source+vec3(3.1,1.2,8.4));
    float delay=0.14*h2;
    assemblyQ=clamp((uAssembly-delay)/(1.0-delay),0.0,1.0);
    float blend=smoothstep(0.0,1.0,assemblyQ);
    float angle=6.2831853*assemblySeed+1.8*blend;
    float radius=0.18+0.08*h2;
    vec3 cloud=vec3(radius*cos(angle),-(0.02+0.40*h3),radius*sin(angle));
    vec3 position=mix(cloud,source,blend);
    position.y-=0.025*sin(3.14159265*assemblyQ)*(1.0-blend);
    center=(matrix_model*vec4(position,1.0)).xyz;
}
void modifySplatRotationScale(vec3 originalCenter,vec3 modifiedCenter,inout vec4 rotation,inout vec3 scale) {
    float settle=smoothstep(0.48,1.0,assemblyQ);
    scale=mix(vec3(0.0008+0.0006*assemblySeed),scale,settle);
}
void modifySplatColor(vec3 center,inout vec4 color) {
    // A sparse set carries the opening motion; remaining splats emerge near their destination.
    float settle=smoothstep(0.48,1.0,assemblyQ);
    float opening=smoothstep(0.0,0.07,uAssembly);
    color.a=mix(0.65*assemblyParticle,color.a,settle)*opening;
}
`;

export function createAssembly(pc,app,entity,canvas,{reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches}={}) {
  const component=entity.gsplat;
  const originalBounds=component.customAabb?.clone()??null;
  const bounds=new pc.BoundingBox(new pc.Vec3(0,-0.23,0),new pc.Vec3(.65,.65,.65));
  let active=false,elapsed=0,disposed=false;
  function record(value,state){canvas.dataset.assemblyProgress=value.toFixed(3);canvas.dataset.assemblyState=state;}
  function finish(){
    if(disposed)return;
    if(active){
      component.setWorkBufferModifier(null);component.deleteParameter('uAssembly');
      component.customAabb=originalBounds;
      // Removing the modifier dirties the buffer; explicitly leave ALWAYS mode.
      component.workBufferUpdate=pc.WORKBUFFER_UPDATE_AUTO;
    }
    active=false;elapsed=ASSEMBLY_SECONDS;record(1,reducedMotion?'reduced-motion':'complete');
  }
  function play(){
    if(disposed)return;
    if(reducedMotion){finish();return;}
    elapsed=0;active=true;component.customAabb=bounds;
    component.setWorkBufferModifier({glsl:assemblyShader});
    component.setParameter('uAssembly',0);component.workBufferUpdate=pc.WORKBUFFER_UPDATE_ALWAYS;
    record(0,'assembling');
  }
  function update(dt){
    if(!active||disposed)return;
    // Shader compilation / a restored tab must not consume the whole reveal in one frame.
    elapsed+=Math.max(0,Math.min(dt,.05));
    const value=Math.min(1,elapsed/ASSEMBLY_SECONDS);
    if(value>=1){finish();return;}
    component.setParameter('uAssembly',value);record(value,'assembling');
  }
  app.on('update',update);record(1,reducedMotion?'reduced-motion':'complete');
  return {play,finish,get active(){return active;},get reducedMotion(){return reducedMotion;},destroy(){finish();disposed=true;app.off('update',update);}};
}

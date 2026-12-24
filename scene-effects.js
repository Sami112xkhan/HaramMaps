import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'

const fullscreenVertex=`
 varying vec2 screenUV;
 void main(){
  screenUV=uv;
  gl_Position=vec4(position.xy,0.0,1.0);
 }
`

// Resolve ambient occlusion and bloom into a quarter-resolution buffer.
// Keep the authored materials and contact shadows available during gestures.
export function makePostEffects(renderer){
 const hdr=renderer.extensions.has('EXT_color_buffer_float')
 const frame=new T.WebGLRenderTarget(1,1,{
  type:hdr?T.HalfFloatType:T.UnsignedByteType,
  depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
 })
 const smallTarget=()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:frame.texture.type})
 const lighting=smallTarget(),soft=smallTarget()
 const quadScene=new T.Scene()
 const screen=new T.Camera()
 const quad=new T.Mesh(new T.PlaneGeometry(2,2))
 quad.frustumCulled=false
 quadScene.add(quad)
 const pixel=new T.Vector2()
 const step=new T.Vector2()
 const pass=(uniforms,fragmentShader)=>new T.ShaderMaterial({
  uniforms,fragmentShader,vertexShader:fullscreenVertex,depthTest:false,depthWrite:false
 })
 const extract=pass({color:{value:frame.texture},depth:{value:frame.depthTexture},stepUV:{value:step}},`
  varying vec2 screenUV;
  uniform sampler2D color,depth;
  uniform vec2 stepUV;
  float occluder(float center,vec2 offset){
   float delta=center-texture2D(depth,screenUV+offset*stepUV).r;
   return smoothstep(.00022,.00145,delta)*(1.0-smoothstep(.0028,.008,delta));
  }
  void main(){
   vec3 c=texture2D(color,screenUV).rgb;
   float d=texture2D(depth,screenUV).r;
   float occ=occluder(d,vec2(2.0,1.0))+occluder(d,vec2(-1.0,2.0))
     +occluder(d,vec2(-2.0,-1.0))+occluder(d,vec2(1.0,-2.0));
   float hot=smoothstep(.44,.93,max(c.r,max(c.g,c.b)));
   gl_FragColor=vec4(c*hot,occ*.25);
  }`)
 const blur=pass({inputMap:{value:lighting.texture},axis:{value:new T.Vector2()}},`
  varying vec2 screenUV;
  uniform sampler2D inputMap;
  uniform vec2 axis;
  void main(){
   gl_FragColor=texture2D(inputMap,screenUV)*.22
    +(texture2D(inputMap,screenUV+axis)+texture2D(inputMap,screenUV-axis))*.23
    +(texture2D(inputMap,screenUV+3.0*axis)+texture2D(inputMap,screenUV-3.0*axis))*.12
    +(texture2D(inputMap,screenUV+6.0*axis)+texture2D(inputMap,screenUV-6.0*axis))*.04;
  }`)
 const composite=pass({color:{value:frame.texture},effect:{value:lighting.texture},bloom:{value:1}},`
  varying vec2 screenUV;
  uniform sampler2D color,effect;
  uniform float bloom;
  void main(){
   vec3 base=texture2D(color,screenUV).rgb;
   vec4 fx=texture2D(effect,screenUV);
   vec3 halo=1.0-exp(-fx.rgb*bloom);
   gl_FragColor=vec4(mix(base*(1.0-.24*fx.a),vec3(1.0),halo*.78),1.0);
   #include <colorspace_fragment>
  }`)
 return {
  render(scene,camera,night){
   renderer.getDrawingBufferSize(pixel)
   // Bound memory even on a large, high density desktop display.
   const scale=Math.min(1,Math.sqrt(1350000/(pixel.x*pixel.y)))
   const width=Math.max(1,Math.round(pixel.x*scale)),height=Math.max(1,Math.round(pixel.y*scale))
   const w=Math.max(1,Math.ceil(width/4)),h=Math.max(1,Math.ceil(height/4))
   frame.setSize(width,height);lighting.setSize(w,h);soft.setSize(w,h)
   step.set(1/w,1/h)
   renderer.setRenderTarget(frame)
   renderer.render(scene,camera)
   const draw=(material,target)=>{
    quad.material=material
    renderer.setRenderTarget(target)
    renderer.render(quadScene,screen)
   }
   draw(extract,lighting)
   blur.uniforms.inputMap.value=lighting.texture;blur.uniforms.axis.value.set(1/w,0)
   draw(blur,soft)
   blur.uniforms.inputMap.value=soft.texture;blur.uniforms.axis.value.set(0,1/h)
   draw(blur,lighting)
   composite.uniforms.bloom.value=night?1.9:.14
   draw(composite,null)
  }
 }
}

export function makeReflection(renderer){
 if(!renderer.extensions.has('EXT_color_buffer_float'))return null
 const original=Reflector.ReflectorShader
 const shader={
  uniforms:{...original.uniforms,opacity:{value:.14}},
  vertexShader:original.vertexShader.replace('varying vec4 vUv;','varying vec4 vUv; varying vec2 floorUV;')
   .replace('vUv =','floorUV = uv; vUv ='),
  fragmentShader:`
   uniform sampler2D tDiffuse;
   uniform float opacity;
   varying vec4 vUv;
   varying vec2 floorUV;
   void main(){
    vec2 uv=vUv.xy/vUv.w;
    vec2 t=vec2(.003);
    vec3 reflection=(texture2D(tDiffuse,uv).rgb*2.0+texture2D(tDiffuse,uv+t).rgb+
      texture2D(tDiffuse,uv-t).rgb+texture2D(tDiffuse,uv+vec2(t.x,-t.y)).rgb+
      texture2D(tDiffuse,uv+vec2(-t.x,t.y)).rgb)/6.0;
    float edge=1.0-smoothstep(.27,.50,length(floorUV-.5));
    gl_FragColor=vec4(reflection,opacity*edge);
    #include <colorspace_fragment>
   }
  `
 }
 const mirror=new Reflector(new T.PlaneGeometry(74,74),{
  textureWidth:320,textureHeight:320,multisample:0,shader
 })
 mirror.material.transparent=true
 mirror.material.depthWrite=false
 mirror.rotation.x=-Math.PI/2
 mirror.position.y=.026
 const capture=mirror.onBeforeRender
 let stamp=null
 mirror.onBeforeRender=function(...args){
  const camera=args[2]
  const next=[camera.position.x,camera.position.y,camera.position.z,
   camera.left,camera.right,camera.top,camera.bottom,this.userData.state].join('/')
  if(next===stamp)return
  capture.apply(this,args)
  stamp=next
 }
 return mirror
}

// A translucent cone gives each floodlight a soft falloff through the air.
export function addLightVolume(scene,from,to){
 const direction=to.clone().sub(from)
 const cone=new T.Mesh(new T.ConeGeometry(11,direction.length(),12,1,true),new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
  vertexShader:`varying vec2 beamUV; varying vec3 eyeNormal,eyeDirection;
   void main(){
    beamUV=uv;
    eyeNormal=normalMatrix*normal;
    vec4 p=modelViewMatrix*vec4(position,1.0);
    eyeDirection=-p.xyz;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`varying vec2 beamUV; varying vec3 eyeNormal,eyeDirection;
   void main(){
    float soft=abs(dot(normalize(eyeNormal),normalize(eyeDirection)));
    float alpha=soft*smoothstep(.02,.28,beamUV.y)*(1.0-smoothstep(.84,1.0,beamUV.y))*.045;
    gl_FragColor=vec4(.82,.74,.55,alpha);
    #include <colorspace_fragment>
   }`
 }))
 cone.position.copy(from).lerp(to,.5)
 cone.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize().negate())
 cone.visible=false
 scene.add(cone)
 return cone
}

export function makeMist(scene,fans,density){
 const origins=[],directions=[],phases=[]
 for(const fan of fans)for(let i=0;i<density;i++){
  origins.push(fan.x,3.9,fan.z)
  directions.push(Math.sin(fan.angle),Math.cos(fan.angle))
  phases.push(((i*.618+fan.x*.18+fan.z*.23)%1+1)%1)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(origins,3))
 geometry.setAttribute('direction',new T.Float32BufferAttribute(directions,2))
 geometry.setAttribute('phase',new T.Float32BufferAttribute(phases,1))
 const points=new T.Points(geometry,new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  uniforms:{time:{value:0},density:{value:1},light:{value:.65}},
  vertexShader:`
   attribute vec2 direction;
   attribute float phase;
   uniform float time,density;
   varying float fade;
   void main(){
    float u=fract(phase+time*.00044);
    vec3 p=position+vec3(direction.x,0.0,direction.y)*(u*5.0+.24);
    p.xz+=vec2(-direction.y,direction.x)*sin(phase*83.0)*u*1.2;
    p.y+=sin(phase*42.0)*u*.53-u*.34;
    fade=smoothstep(0.0,.15,u)*(1.0-u);
    gl_PointSize=clamp(density*(.8+2.6*u),1.0,11.0);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);
   }`,
  fragmentShader:`
   varying float fade;
   uniform float light;
   void main(){
    float mask=1.0-smoothstep(.06,.5,length(gl_PointCoord-.5));
    if(mask<.01)discard;
    gl_FragColor=vec4(vec3(.76,.88,1.0)*light,mask*fade*.43);
    #include <colorspace_fragment>
   }`
 }))
 points.visible=false
 scene.add(points)
 return points
}

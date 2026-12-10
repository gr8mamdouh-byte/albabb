import * as THREE from './assets/three.module.js';
import { EffectComposer } from './assets/addons/postprocessing/EffectComposer.js';
import { RenderPass } from './assets/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './assets/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from './assets/addons/postprocessing/ShaderPass.js';
import { OutputPass } from './assets/addons/postprocessing/OutputPass.js';
import { Reflector } from './assets/addons/objects/Reflector.js';
import { RoomEnvironment } from './assets/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from './assets/addons/geometries/RoundedBoxGeometry.js';
import { createArtwork, label } from './models.js';
import { clamp, damp, mix, smooth, stationZ } from './motion.js';

const quadVertex=`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`;
const finishShader={
  uniforms:{tDiffuse:{value:null},time:{value:0},resolution:{value:new THREE.Vector2(1,1)}},vertexShader:quadVertex,
  fragmentShader:`uniform sampler2D tDiffuse;uniform float time;uniform vec2 resolution;varying vec2 vUv;
  float noise(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+time*11.0)*43758.5453);}
  void main(){vec3 c=texture2D(tDiffuse,vUv).rgb;float edge=length((vUv-.5)*vec2(1.0,.92));float vignette=1.0-smoothstep(.24,.82,edge);c*=mix(.52,1.0,vignette);c+=(noise(floor(vUv*resolution))-.5)*.032;gl_FragColor=vec4(max(c,vec3(0.0)),1.0);}`
};
// Transmission and mirror targets can contain non-finite HDR samples on some GPUs.
// Remove those before bloom so one invalid pixel cannot contaminate whole blur tiles.
const sanitizeShader={uniforms:{tDiffuse:{value:null}},vertexShader:quadVertex,fragmentShader:`uniform sampler2D tDiffuse;varying vec2 vUv;void main(){vec3 c=texture2D(tDiffuse,vUv).rgb;if(!(c.r>=0.0)||!(c.g>=0.0)||!(c.b>=0.0))c=vec3(0.0);gl_FragColor=vec4(clamp(c,vec3(0.0),vec3(24.0)),1.0);}`};

function addMesh(scene,geometry,material,x=0,y=0,z=0){const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);scene.add(m);return m;}
function rect(scene,w,h,d,material,x,y,z){return addMesh(scene,new THREE.BoxGeometry(w,h,d),material,x,y,z);}
function glowTexture(){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(222,231,245,.65)');r.addColorStop(.4,'rgba(190,209,235,.18)');r.addColorStop(1,'rgba(180,210,240,0)');g.fillStyle=r;g.fillRect(0,0,128,128);return new THREE.CanvasTexture(c);}
function floorTexture(){
  const c=document.createElement('canvas');c.width=c.height=512;const ctx=c.getContext('2d');
  ctx.fillStyle='rgba(10,14,20,.74)';ctx.fillRect(0,0,512,512);
  ctx.strokeStyle='rgba(106,122,145,.15)';ctx.lineWidth=1;ctx.strokeRect(.5,.5,511,511);
  for(let i=0;i<9000;i++){const v=Math.random()*35;ctx.fillStyle=`rgba(${v},${v+4},${v+8},.09)`;ctx.fillRect(Math.random()*512,Math.random()*512,1,1);}
  const tex=new THREE.CanvasTexture(c);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(5,29);tex.colorSpace=THREE.SRGBColorSpace;return tex;
}
function lightShaft(){return new THREE.ShaderMaterial({
  uniforms:{strength:{value:.42}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
  vertexShader:`varying float height;varying vec3 n;varying vec3 view;void main(){height=uv.y;vec4 p=modelViewMatrix*vec4(position,1.0);n=normalize(normalMatrix*normal);view=-p.xyz;gl_Position=projectionMatrix*p;}`,
  fragmentShader:`uniform float strength;varying float height;varying vec3 n;varying vec3 view;void main(){float edge=pow(abs(dot(normalize(n),normalize(view))),2.0);float light=pow(height,1.6)*edge*strength;gl_FragColor=vec4(vec3(.79,.85,.95)*light,1.0);}`
});}

export class MuseumScene {
  constructor(canvas,tools,{reducedMotion=false}={}){
    this.canvas=canvas;this.reduced=reducedMotion;this.mobile=innerWidth<=760;this.dpr=Math.min(devicePixelRatio||1,1.5);
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:!this.mobile,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(this.dpr);this.renderer.setSize(innerWidth,innerHeight,false);
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.05;
    this.renderer.shadowMap.enabled=!this.mobile;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0x040609);this.scene.fog=new THREE.FogExp2(0x040609,.043);
    this.camera=new THREE.PerspectiveCamera(this.mobile?52:40,innerWidth/innerHeight,.05,140);
    this.camera.position.set(0,1.8,7.5);this.pos=new THREE.Vector3();this.look=new THREE.Vector3();
    this.z=7.5;this.focus=new Float32Array(6);this.mouse={x:0,y:0,sx:0,sy:0};this.artifacts=[];this.stations=[];this.lights=[];this.time=0;this.frameCount=0;this.frameTime=0;
    this.diagnostics={frames:0,shaderErrors:0,quality:this.mobile?'mobile':'high',webgl:true};
    this.renderer.debug.onShaderError=(gl,program,vs,fs)=>{this.diagnostics.shaderErrors++;console.error('AlBAB shader compilation failed',gl.getProgramInfoLog(program),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs));};
    const pmrem=new THREE.PMREMGenerator(this.renderer),environment=new RoomEnvironment();
    this.scene.environment=pmrem.fromScene(environment,.04).texture;this.scene.environmentIntensity=.23;environment.dispose();pmrem.dispose();
    this.buildHall();this.buildExhibits(tools);this.buildDust();this.buildPost();
    this.scene.add(new THREE.HemisphereLight(0x9baabd,0x050609,.22));
  }
  buildHall(){
    const scene=this.scene,wall=new THREE.MeshStandardMaterial({color:0x0b1017,roughness:.88,metalness:.05});
    const trim=new THREE.MeshStandardMaterial({color:0x111820,metalness:.15,roughness:.8});
    if(!this.mobile){
      this.mirror=new Reflector(new THREE.PlaneGeometry(10,65),{clipBias:.003,textureWidth:Math.min(1024,Math.round(innerWidth*this.dpr*.5)),textureHeight:Math.min(1024,Math.round(innerHeight*this.dpr*.5)),color:0x8b95a4});
      this.mirror.rotation.x=-Math.PI/2;this.mirror.position.set(0,0,-21);scene.add(this.mirror);
    }
    const floor=addMesh(scene,new THREE.PlaneGeometry(10,65),new THREE.MeshStandardMaterial({map:floorTexture(),transparent:!this.mobile,color:this.mobile?0x303948:0xffffff,roughness:.46,metalness:.22}),0,.004,-21);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;
    const strips=new THREE.MeshStandardMaterial({color:0x141a25,emissive:0x91a8ca,emissiveIntensity:.6});
    for(let side of [-1,1]){
      const w=rect(scene,.15,6.2,65,wall,side*5,3.1,-21);w.receiveShadow=true;
      rect(scene,.025,.025,65,strips,side*4.9,.12,-21);
      for(let z=6;z>-54;z-=6)rect(scene,.25,6.2,.42,trim,side*4.86,3.1,z);
    }
    rect(scene,10,.1,65,wall,0,6.2,-21);rect(scene,10,6.2,.15,wall,0,3.1,-53.5);
    const ceilLight=new THREE.MeshStandardMaterial({color:0x27303e,emissive:0xa5bbd9,emissiveIntensity:.4});
    for(let z=3;z>-50;z-=6){rect(scene,5.5,.018,.035,ceilLight,0,6.12,z);}
    // A quiet, illuminated doorway marks the end of the exhibition.
    const door=new THREE.MeshStandardMaterial({color:0x131b27,emissive:0x6d8baf,emissiveIntensity:.22});
    rect(scene,.025,3.6,.04,door,-1.1,1.8,-53.38);rect(scene,.025,3.6,.04,door,1.1,1.8,-53.38);rect(scene,2.22,.025,.04,door,0,3.6,-53.38);
  }
  buildExhibits(tools){
    const pedestalMat=new THREE.MeshStandardMaterial({color:0x141a23,roughness:.4,metalness:.18});
    const capMat=new THREE.MeshStandardMaterial({color:0x26303b,roughness:.26,metalness:.65});
    const glassMat=new THREE.MeshPhysicalMaterial({color:0xc6d6ec,transparent:true,opacity:.035,roughness:.03,metalness:.07,depthWrite:false,side:THREE.DoubleSide});
    const edgeMat=new THREE.LineBasicMaterial({color:0xa6b7ce,transparent:true,opacity:.29});
    const glow=glowTexture();
    tools.forEach((tool,index)=>{
      const side=index%2?1:-1,x=side*2.7,z=stationZ(index),station=new THREE.Group();station.position.set(x,0,z);this.scene.add(station);this.stations.push(station);
      const base=addMesh(station,new RoundedBoxGeometry(1.6,1.12,1.5,3,.025),pedestalMat,0,.56,0);base.castShadow=base.receiveShadow=true;
      rect(station,1.65,.035,1.55,capMat,0,1.12,0);
      const art=createArtwork(index);art.position.y=1.15;station.add(art);this.artifacts.push(art);
      const glass=addMesh(station,new THREE.BoxGeometry(1.5,1.5,1.4),glassMat,0,1.91,0);
      const edges=new THREE.LineSegments(new THREE.EdgesGeometry(glass.geometry),edgeMat);edges.position.copy(glass.position);station.add(edges);
      const plaque=addMesh(station,new THREE.PlaneGeometry(.94,.35),label(tool.name,tool.lens),-side*.808,.7,0);plaque.rotation.y=-side*Math.PI/2;
      const frontPlaque=addMesh(station,new THREE.PlaneGeometry(.9,.33),label(tool.name,tool.lens),0,.7,.758);frontPlaque.material=plaque.material;
      const light=new THREE.SpotLight(0xf2f6ff,index===0?54:44,13,.34,.65,1.4);light.position.set(x-side*.45,6,z+.65);light.target.position.set(x,1.5,z);light.castShadow=!this.mobile;
      light.shadow.mapSize.set(1024,1024);light.shadow.bias=-.0005;light.shadow.normalBias=.015;light.shadow.radius=2.5;this.scene.add(light,light.target);this.lights.push(light);
      const fill=new THREE.PointLight(0x9fb4d7,1.15,5,1.6);fill.position.set(x-side*1.4,1.7,z+1.3);this.scene.add(fill);
      const cone=addMesh(station,new THREE.CylinderGeometry(.045,1.12,5,40,1,true),lightShaft(),0,3.7,0);station.userData.cone=cone;
      const pool=addMesh(station,new THREE.PlaneGeometry(3.4,3.4),new THREE.MeshBasicMaterial({map:glow,transparent:true,opacity:.28,depthWrite:false,blending:THREE.AdditiveBlending}),0,.012,0);pool.rotation.x=-Math.PI/2;
      const lightSource=addMesh(station,new THREE.CylinderGeometry(.055,.08,.07,20),new THREE.MeshBasicMaterial({color:0xdbe9ff}),0,6.15,0);
      const casing=addMesh(station,new THREE.CylinderGeometry(.12,.1,.2,20),capMat,0,6.23,0);
    });
  }
  buildDust(){
    const count=this.mobile?500:1400,positions=[],sizes=[],phases=[],alphas=[];
    for(let i=0;i<count;i++){
      const clustered=i<count*.68,index=i%6;
      positions.push(clustered?(index%2?2.7:-2.7)+(Math.random()-.5)*1.9:(Math.random()-.5)*9,Math.random()*6,clustered?stationZ(index)+(Math.random()-.5)*2:7-Math.random()*59);
      sizes.push(.012+Math.random()*.012);phases.push(Math.random()*100);alphas.push(clustered?.25:.12);
    }
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('size',new THREE.Float32BufferAttribute(sizes,1));geometry.setAttribute('seed',new THREE.Float32BufferAttribute(phases,1));geometry.setAttribute('alpha',new THREE.Float32BufferAttribute(alphas,1));
    this.dustMaterial=new THREE.ShaderMaterial({uniforms:{time:{value:0},scale:{value:1}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      vertexShader:`uniform float time;uniform float scale;attribute float seed;attribute float size;attribute float alpha;varying float opacity;void main(){vec3 p=position;p.y=mod(p.y+time*.09,6.0);p.x+=sin(time*.3+seed)*.09;p.z+=cos(time*.12+seed)*.06;vec4 view=modelViewMatrix*vec4(p,1.0);gl_Position=projectionMatrix*view;gl_PointSize=clamp(size*scale/max(.1,-view.z),.5,15.0);opacity=alpha;}`,
      fragmentShader:`varying float opacity;void main(){float d=length(gl_PointCoord-.5)*2.0;if(d>1.0)discard;float light=pow(1.0-smoothstep(0.0,1.0,d),1.35);gl_FragColor=vec4(vec3(.86,.91,1.0),light*opacity);}`});
    this.dust=new THREE.Points(geometry,this.dustMaterial);this.dust.frustumCulled=false;this.scene.add(this.dust);
  }
  buildPost(){
    this.composer=new EffectComposer(this.renderer);this.composer.setPixelRatio(this.dpr);this.composer.setSize(innerWidth,innerHeight);
    this.composer.addPass(new RenderPass(this.scene,this.camera));
    this.composer.addPass(new ShaderPass(sanitizeShader));
    this.bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.55,.55,.78);this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());this.finish=new ShaderPass(finishShader);this.composer.addPass(this.finish);this.resize();
  }
  resize(){
    const width=innerWidth,height=innerHeight;this.mobile=width<=760;
    this.camera.fov=this.mobile?52:40;this.camera.aspect=width/height;this.camera.updateProjectionMatrix();
    this.renderer.setSize(width,height,false);this.composer.setSize(width,height);
    this.finish.uniforms.resolution.value.set(width*this.dpr,height*this.dpr);
    this.dustMaterial.uniforms.scale.value=(height*this.dpr)/(2*Math.tan(THREE.MathUtils.degToRad(this.camera.fov)*.5));
  }
  update(dt,shot){
    this.time+=this.reduced?0:dt;this.diagnostics.frames++;
    const fast=this.reduced?1000:5.99;this.z=damp(this.z,shot.z,fast,dt);
    this.mouse.sx=damp(this.mouse.sx,this.reduced?0:this.mouse.x,3.91,dt);this.mouse.sy=damp(this.mouse.sy,this.reduced?0:this.mouse.y,3.91,dt);
    this.pos.set(0,1.72+clamp((this.z-3.5)/4)*.08,this.z);this.look.copy(this.pos).add(new THREE.Vector3(0,-.08,-6));
    let focus=0;
    for(let i=0;i<6;i++){
      this.focus[i]=damp(this.focus[i],shot.index===i?shot.focus:0,fast,dt);
      const weight=smooth(this.focus[i]);if(weight<.0001)continue;
      const side=i%2?1:-1,z=stationZ(i);
      const stop=new THREE.Vector3(side*(this.mobile?1:.15),this.mobile?1.8:1.68,z+(this.mobile?4.6:3.9));
      const aim=new THREE.Vector3(side*2.7,this.mobile?1.85:1.72,z);
      this.pos.lerp(stop,weight);this.look.lerp(aim,weight);focus=Math.max(focus,weight);
    }
    this.camera.position.copy(this.pos);this.camera.position.x+=this.mouse.sx*.16;this.camera.position.y-=this.mouse.sy*.08;this.camera.lookAt(this.look);
    if(this.mobile)this.camera.setViewOffset(innerWidth,innerHeight,0,innerHeight*.13*focus,innerWidth,innerHeight);
    else this.camera.setViewOffset(innerWidth,innerHeight,innerWidth*.17*focus,0,innerWidth,innerHeight);
    this.stations.forEach((s,i)=>{s.visible=Math.abs(stationZ(i)-this.z)<35;s.userData.cone.material.uniforms.strength.value=.38+this.focus[i]*.12;});
    this.lights.forEach((light,i)=>{light.castShadow=!this.mobile&&Math.abs(stationZ(i)-this.z)<10;});
    const prism=this.artifacts[0];prism.rotation.y=this.reduced?0:Math.sin(this.time*.18)*.08;
    const sand=this.artifacts[3].userData.sand;
    if(sand&&!this.reduced){const a=sand.geometry.attributes.position;for(let i=0;i<a.count;i++){let y=a.getY(i)-dt*.25;if(y<.5)y=.95;a.setY(i,y);}a.needsUpdate=true;}
    this.dustMaterial.uniforms.time.value=this.time;this.finish.uniforms.time.value=this.time;
    this.composer.render();
    if(dt<.2&&this.diagnostics.frames>120){this.frameTime+=dt;this.frameCount++;if(this.frameCount>=90){if(this.frameTime/this.frameCount>1/38&&this.dpr>1){this.dpr=Math.max(1,this.dpr-.25);this.renderer.setPixelRatio(this.dpr);this.composer.setPixelRatio(this.dpr);this.resize();this.diagnostics.quality='adaptive';}this.frameCount=0;this.frameTime=0;}}
  }
  pick(x,y){const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(x/innerWidth*2-1,-y/innerHeight*2+1),this.camera);const hit=ray.intersectObjects(this.artifacts,true)[0];return hit?hit.object.userData.index:-1;}
  dispose(){this.composer.dispose();this.renderer.dispose();}
}

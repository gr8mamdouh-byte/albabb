import * as THREE from './assets/three.module.js';
export const materials={gold:new THREE.MeshStandardMaterial({color:0xc0a576,metalness:.85,roughness:.26}),dark:new THREE.MeshStandardMaterial({color:0x11191b,metalness:.6,roughness:.3}),glass:new THREE.MeshPhysicalMaterial({color:0xf1f7ff,metalness:0,roughness:.025,transmission:.95,thickness:.65,transparent:true,opacity:1,ior:1.5,dispersion:1.8,envMapIntensity:1.3}),stone:new THREE.MeshStandardMaterial({color:0x8f948c,roughness:.85}),white:new THREE.MeshStandardMaterial({color:0xe4d8ad,roughness:.5})};
function mesh(g,m,parent,x=0,y=0,z=0){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o}
function box(p,w,h,d,m,x=0,y=0,z=0){return mesh(new THREE.BoxGeometry(w,h,d),m,p,x,y,z)}
function cyl(p,r1,r2,h,m,x=0,y=0,z=0){return mesh(new THREE.CylinderGeometry(r1,r2,h,48),m,p,x,y,z)}
function rod(p,a,b,r,m){let d=new THREE.Vector3().subVectors(b,a);const o=cyl(p,r,r,d.length(),m);o.position.copy(a).add(b).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return o}
export function label(text,sub){const c=document.createElement('canvas');c.width=1024;c.height=384;const x=c.getContext('2d');x.fillStyle='#090e10';x.fillRect(0,0,1024,384);x.strokeStyle='#51605c';x.lineWidth=2;x.strokeRect(14,14,996,356);x.textAlign='center';x.fillStyle='#e4eef5';x.font='500 55px Alexandria';x.fillText(text,512,170);x.fillStyle='#9db7c9';x.font='400 25px Alexandria';x.fillText(sub,512,255);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshBasicMaterial({map:t})}
function crystal(g){const shape=new THREE.Shape();shape.moveTo(-.67,0);shape.lineTo(.67,0);shape.lineTo(0,1.35);shape.closePath();let geo=new THREE.ExtrudeGeometry(shape,{depth:.75,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.025,bevelThickness:.025});geo.translate(0,0,-.375);mesh(geo,materials.glass,g,0,.12,0);const edge=new THREE.LineSegments(new THREE.EdgesGeometry(geo),new THREE.LineBasicMaterial({color:0xb4ded5,transparent:true,opacity:.65}));edge.position.y=.12;g.add(edge);for(let i=0;i<7;i++){const c=new THREE.Color().setHSL(i/9,.8,.5);const mat=new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.4,side:THREE.DoubleSide,depthWrite:false});let geom=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(.1,.65,0),new THREE.Vector3(2.3,.04,(i-3)*.14),new THREE.Vector3(2.3,.04,(i-2)*.14)]);geom.setIndex([0,1,2]);mesh(geom,mat,g)}rod(g,new THREE.Vector3(-2,.82,-.1),new THREE.Vector3(0,.65,0),.008,new THREE.MeshBasicMaterial({color:0xe9f9ed}));}
function magnifier(g){cyl(g,.5,.58,.12,materials.gold,0,.06);rod(g,new THREE.Vector3(0,.1,0),new THREE.Vector3(0,.6,0),.05,materials.gold);let ring=mesh(new THREE.TorusGeometry(.46,.045,12,64),materials.gold,g,0,1.08);ring.rotation.x=-.2;let glass=mesh(new THREE.CircleGeometry(.43,64),materials.glass,g,0,1.08);glass.rotation.copy(ring.rotation);rod(g,new THREE.Vector3(.3,.76,0),new THREE.Vector3(.6,.4,0),.055,materials.gold);}
function telescope(g){cyl(g,.45,.55,.1,materials.dark,0,.05);for(let i=0;i<3;i++){let a=i*Math.PI*2/3;rod(g,new THREE.Vector3(0,.9,0),new THREE.Vector3(Math.cos(a)*.6,.1,Math.sin(a)*.6),.026,materials.gold)}let tube=new THREE.Group();tube.position.y=1.05;tube.rotation.z=-.9;g.add(tube);cyl(tube,.15,.18,1.35,materials.gold);cyl(tube,.2,.2,.1,materials.dark,0,.68);cyl(tube,.16,.16,.012,materials.glass,0,.738);cyl(tube,.06,.07,.27,materials.dark,0,-.78);}
function hourglass(g){for(let y of [.08,1.53])cyl(g,.52,.52,.12,materials.gold,0,y);for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4;rod(g,new THREE.Vector3(Math.cos(a)*.4,.12,Math.sin(a)*.4),new THREE.Vector3(Math.cos(a)*.4,1.48,Math.sin(a)*.4),.018,materials.gold)}let points=[new THREE.Vector2(.32,.17),new THREE.Vector2(.34,.36),new THREE.Vector2(.2,.61),new THREE.Vector2(.035,.8),new THREE.Vector2(.2,1.02),new THREE.Vector2(.34,1.25),new THREE.Vector2(.32,1.44)];mesh(new THREE.LatheGeometry(points,48),materials.glass,g);cyl(g,.29,.31,.12,materials.white,0,.26);cyl(g,0,.28,.23,materials.white,0,.41);cyl(g,.24,.015,.35,materials.white,0,1.11);cyl(g,.004,.004,.58,materials.white,0,.76);}
function chair(g,x,z,rot){let c=new THREE.Group();g.add(c);c.position.set(x,0,z);c.rotation.y=rot;box(c,.58,.09,.57,materials.gold,0,.55);box(c,.58,.65,.07,materials.gold,0,.91,.25);for(let a of [-1,1])for(let b of [-1,1])box(c,.045,.54,.045,materials.dark,a*.23,.27,b*.22)}
function chairs(g){chair(g,-.5,-.25,.55);chair(g,.5,.25,Math.PI+.55)}
function footprints(g){box(g,1.45,.13,1.1,materials.stone,0,.08);for(let i=0;i<2;i++){let f=new THREE.Group();g.add(f);f.position.set((i-.5)*.42,.16,(i-.5)*.3);f.rotation.y=i?-.3:.15;let o=mesh(new THREE.SphereGeometry(.16,24,12),materials.dark,f,0,0,.06);o.scale.set(.65,.14,1.6);for(let j=0;j<5;j++){let t=mesh(new THREE.SphereGeometry(.047-j*.004,16,8),materials.dark,f,(j-2)*.052,0,-.22+Math.abs(j-1)*.012);t.scale.y=.25}}}

function torus(parent, radius, tube, material, x, y, z, rx=0) {
  const o=mesh(new THREE.TorusGeometry(radius,tube,12,64),material,parent,x,y,z);o.rotation.x=rx;return o;
}
function addEngraving(parent,text,x,y,z,width=.9) {
  const c=document.createElement('canvas');c.width=768;c.height=128;
  const ctx=c.getContext('2d');ctx.clearRect(0,0,768,128);ctx.fillStyle='#b8d5e8';ctx.textAlign='center';ctx.font='500 42px Alexandria';ctx.fillText(text,384,84);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  return mesh(new THREE.PlaneGeometry(width,width/6),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}),parent,x,y,z);
}

export function createArtwork(index) {
  const root=new THREE.Group(), pivot=new THREE.Group(),body=new THREE.Group();root.add(pivot);pivot.add(body);
  pivot.position.y=.8;body.position.y=-.8;
  [crystal,magnifier,telescope,hourglass,chairs,footprints][index](body);
  const detail=new THREE.MeshStandardMaterial({color:0x313b43,metalness:.8,roughness:.24});
  if(index===0){
    const pedestal=cyl(body,.59,.66,.07,materials.dark,0,.03);
    torus(body,.59,.009,materials.gold,0,.072,0,Math.PI/2);
    for(let x of [-.64,.64])box(body,.045,.11,.1,materials.gold,x,.13,.2);
    addEngraving(body,'ضوء واحد · ألوان كثيرة',0,.035,.62,1.05);
  }
  if(index===1){
    torus(body,.41,.012,materials.gold,0,1.08,.025,-.2);
    torus(body,.48,.01,detail,0,1.08,-.02,-.2);
    for(let i=0;i<9;i++){
      const y=.45+i*.03;const x=.55-(y-.45)*.86;
      const o=cyl(body,.059,.059,.012,detail,x,y,0);o.rotation.z=-.7;
    }
    for(let x of [-.22,.22])mesh(new THREE.SphereGeometry(.035,16,12),materials.gold,body,x,.16,.12);
    addEngraving(body,'ما الذي تريده حقًا؟',0,.075,.52,.86);
    const lensMark=new THREE.Group();lensMark.position.set(0,1.07,-.025);body.add(lensMark);
    const seed=mesh(new THREE.SphereGeometry(.065,16,12),materials.gold,lensMark,0,0,0);seed.scale.set(.65,1.7,.3);seed.rotation.z=-.25;
  }
  if(index===2){
    const rings=new THREE.Group();rings.position.y=1.05;rings.rotation.z=-.9;body.add(rings);
    for(let y of [-.6,-.4,.45,.6])cyl(rings,.187,.187,.035,detail,0,y);
    torus(rings,.165,.009,materials.gold,0,.74,0,Math.PI/2);
    const lens=cyl(rings,.145,.145,.015,new THREE.MeshPhysicalMaterial({color:0x284a69,metalness:.3,roughness:.06,clearcoat:1}),0,.75);
    mesh(new THREE.SphereGeometry(.05,20,16),materials.gold,body,.23,.98,.03);
    for(let angle=0;angle<Math.PI*2;angle+=Math.PI*2/3){
      const x=Math.cos(angle)*.6,z=Math.sin(angle)*.6;
      cyl(body,.045,.06,.06,materials.dark,x,.1,z);
    }
  }
  if(index===3){
    for(let y of [.14,1.47])torus(body,.44,.012,materials.gold,0,y,0,Math.PI/2);
    addEngraving(body,'الوقفة',0,.075,.525,.52);
    const sand=new THREE.BufferGeometry(),pts=[];
    for(let i=0;i<55;i++)pts.push((Math.random()-.5)*.012,.6+Math.random()*.35,(Math.random()-.5)*.012);
    sand.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
    const stream=new THREE.Points(sand,new THREE.PointsMaterial({color:0xf7dc9a,size:.009}));body.add(stream);root.userData.sand=stream;
  }
  if(index===4){
    box(body,1.6,.035,1.3,materials.dark,0,.015);
    addEngraving(body,'ماذا يرى هو؟',0,.02,.658,.8);
    const chairBodies=body.children.filter(x=>x.isGroup);
    chairBodies.forEach(c=>{
      for(let x of [-.18,0,.18])box(c,.014,.47,.012,detail,x,.92,.205);
      torus(c,.035,.006,materials.gold,0,1.08,.205);
    });
  }
  if(index===5){
    addEngraving(body,'مرّوا من هنا',0,.07,.56,.92);
    const card=box(body,.5,.65,.018,new THREE.MeshStandardMaterial({color:0xd2c8ad,roughness:.85}),.58,.43,-.28);card.rotation.z=-.1;
    const mark=addEngraving(body,'خطوة أخرى',.58,.43,-.266,.42);mark.material.color.set(0x333b37);
  }
  body.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}o.userData.index=index;});
  root.userData.index=index;root.userData.pivot=pivot;
  root.scale.setScalar(index===4?.68:.72);
  return root;
}

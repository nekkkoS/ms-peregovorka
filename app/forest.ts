import * as T from "three";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {logs} from "./model";

export function forest(scene:T.Scene) {
  let seed=183;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const sky = new T.Mesh(new T.SphereGeometry(90,48,32),new T.ShaderMaterial({
    side:T.BackSide,
    vertexShader:`varying vec3 pos;
      void main(){pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 pos;
      void main(){
        float h=normalize(pos).y;
        vec3 c=mix(vec3(.97,.53,.34),vec3(.46,.29,.56),smoothstep(.0,.26,h));
        c=mix(c,vec3(.065,.073,.19),smoothstep(.16,.57,h));
        gl_FragColor=vec4(c,1.);
      }`
  }));
  scene.add(sky);
  scene.fog = new T.FogExp2(0xbc8294,.029);
  const stars = new T.BufferGeometry();
  const points = [];
  for(let i=0;i<1700;i++){
    const a=random()*6.28;
    points.push(75*Math.sin(a),random()*61+11,75*Math.cos(a));
  }
  stars.setAttribute("position",new T.Float32BufferAttribute(points,3));
  scene.add(new T.Points(stars,new T.PointsMaterial({size:.19,color:0xffefe5,fog:false})));
  const moon = new T.Mesh(new T.SphereGeometry(2,32,24),new T.MeshBasicMaterial({color:0xfff5d1,fog:false}));
  moon.position.set(-9,17,-61);
  scene.add(moon);
  const glowMap = document.createElement("canvas");
  glowMap.width=glowMap.height=128;
  const ctx=glowMap.getContext("2d")!;
  const gradient=ctx.createRadialGradient(64,64,0,64,64,64);
  gradient.addColorStop(0,"#ffffff");
  gradient.addColorStop(.3,"#ffffff6b");
  gradient.addColorStop(1,"#ffffff00");
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,128,128);
  const texture=new T.CanvasTexture(glowMap);
  function glow(x:number,y:number,z:number,size:number,color:number,opacity:number) {
    const light=new T.Sprite(new T.SpriteMaterial({map:texture,opacity,color,depthWrite:false,blending:T.AdditiveBlending,fog:false}));
    light.position.set(x,y,z);
    light.scale.setScalar(size);
    scene.add(light);
    return light;
  }
  glow(-9,17,-61,19,0xffcd8c,.38);
  const shapes:T.BufferGeometry[]=[];
  function add(geometry:T.BufferGeometry,color:string,x:number,y:number,z:number,rx=0,ry=0,rz=0) {
    const g=geometry.index?geometry.toNonIndexed():geometry;
    g.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x,y,z);
    const tint = new T.Color(color);
    const rgb = new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<rgb.length;i+=3) tint.toArray(rgb,i);
    g.setAttribute("color",new T.BufferAttribute(rgb,3));
    shapes.push(g);
  }
  const cylinder=(a:number,b:number,h:number,n=8)=>new T.CylinderGeometry(a,b,h,n);
  const rock=(r:number,h:number)=>new T.DodecahedronGeometry(r).scale(1,h,1);
  add(cylinder(9,11,1,48),"#484c38",0,-.52,0);
  add(cylinder(3.75,3.8,.05,36),"#806047",0,-.02,0);
  const lake=new T.Mesh(new T.CircleGeometry(45,64),new T.MeshPhongMaterial({color:0x515686,shininess:32,specular:0xe59288}));
  lake.rotation.x=-Math.PI/2;
  lake.position.y=-.32;
  scene.add(lake);
  for(let i=0;i<48;i++){
    const a=i*2.4;
    const r=26+random()*9;
    const h=5+random()*7;
    add(cylinder(0,7+random()*6,h,7),"#373252",Math.sin(a)*r,h/2-1,Math.cos(a)*r,0,a);
    add(cylinder(0,2.7,h*.28,7),"#dfadba",Math.sin(a)*r,h*.86-1,Math.cos(a)*r,0,a);
  }
  for(let i=0;i<175;i++){
    const a=random()*6.28;
    const r=13.5+random()*11;
    if(Math.cos(a)<-.86 && r<18) continue;
    const h=3.6+random()*6;
    const x=Math.sin(a)*r,z=Math.cos(a)*r;
    add(cylinder(.12,.23,h*.55),"#402b2b",x,h*.15,z);
    for(let j=0;j<3;j++){
      add(cylinder(0,h*(.21-j*.045),h*.48,8),["#193632","#20403c","#274940"][j],x,h*(.42+j*.18),z,0,a+j);
    }
  }
  for(let i=0;i<500;i++){
    const a=random()*6.28, r=3.9+random()*5;
    const x=Math.sin(a)*r,z=Math.cos(a)*r;
    const h=.1+random()*.25;
    add(cylinder(0,.067,h,4),random()>.5?"#7c8847":"#445d39",x,h/2,z,0,a,random()-.5);
    if(i%7===0) add(rock(.18+random()*.22,.56),"#625456",x,0,z);
  }
  for(let i=0;i<160;i++){
    const a=random()*6.28,r=1+random()*2.7;
    add(rock(.025+random()*.07,.47),"#584239",Math.sin(a)*r,.004,Math.cos(a)*r);
  }
  for(const a of logs){
    const x=2.65*Math.sin(a),z=-2.65*Math.cos(a);
    add(cylinder(.31,.31,2.92,14),"#663621",x,.31,z,0,-a,Math.PI/2);
    for(const s of [-1,1]){
      add(cylinder(.275,.275,.02,14),"#dc9a5d",x+s*1.46*Math.cos(a),.31,z+s*1.46*Math.sin(a),0,-a,Math.PI/2);
      add(cylinder(.21,.21,.09,10),"#472821",x+s*Math.cos(a),.09,z+s*Math.sin(a));
    }
  }
  for(let i=0;i<14;i++){
    const a=i*Math.PI/7;
    add(rock(.22+random()*.06,.76),"#796062",.78*Math.sin(a),.13,.78*Math.cos(a),0,a);
  }
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    add(cylinder(.105,.13,1.35),"#4f2a1f",0,.21,0,0,a,1.33);
  }
  const ground=new T.Mesh(mergeGeometries(shapes),new T.MeshStandardMaterial({vertexColors:true,flatShading:true}));
  scene.add(ground);
  const fire=new T.PointLight(0xff7b28,17,8);
  fire.position.y=1;
  scene.add(fire);
  const halo=glow(0,.81,0,4,0xff6010,.45);
  const flames=Array.from({length:14},(_,i)=>{
    const f=new T.Mesh(new T.ConeGeometry(.2,1,7),new T.MeshBasicMaterial({color:[0xff5720,0xff9921,0xffcf50,0xfff9b0][i%4]}));
    f.position.set(Math.sin(i*2.4)*.31,.6,Math.cos(i*2.4)*.31);
    scene.add(f);
    return f;
  });
  const sparks=Array.from({length:42},()=>glow(0,1,0,.1,0xffc354,.9));
  const sun=new T.DirectionalLight(0xffcdab,2.1);
  sun.position.set(3,6,5);
  scene.add(sun,new T.HemisphereLight(0xffe4e8,0x9682b8,1.68));
  return (t:number)=>{
    flames.forEach((f,i)=>{
      const h=.45+.52*(.5+.5*Math.sin(t*7+i*3))+.28*Math.sin(t*4+i);
      f.scale.set(1,h,1);
      f.position.y=.27+h*.5;
      f.rotation.z=.18*Math.sin(t*4+i);
    });
    fire.intensity=16+2*Math.sin(t*7)+Math.sin(t*15);
    halo.material.opacity=.42+.055*Math.sin(t*7);
    sparks.forEach((s,i)=>{
      const y=(t*.49+i*.137)%1;
      s.position.set(.54*Math.cos(i+y*6),.5+3*y,.4*Math.sin(i));
      s.material.opacity=1-y;
    });
  };
}

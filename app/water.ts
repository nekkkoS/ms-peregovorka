import * as T from "three";
import type {Motion} from "./model";

export const shore=7.1;
const surface=-.22;

export function water(scene:T.Scene){
  const time={value:0};
  const lake=new T.Mesh(new T.CircleGeometry(45,96),new T.ShaderMaterial({
    uniforms:{time},
    vertexShader:`varying vec2 pos;
      void main(){
        pos=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`uniform float time;
      varying vec2 pos;
      void main(){
        float r=length(pos);
        float wave=sin(pos.y*12.+sin(pos.x*3.+time)+time*1.6);
        float wave2=sin(5.*pos.x+4.*pos.y-time)+sin(2.*pos.x-8.*pos.y+time);
        float shine=smoothstep(1.8,2.95,wave+wave2);
        vec3 color=mix(vec3(.22,.46,.56),vec3(.14,.20,.36),smoothstep(7.,15.,r));
        color+=.05*wave+.024*wave2;
        color+=shine*vec3(.29,.24,.19);
        color+=vec3(.17,.20,.17)*smoothstep(.97,1.,sin(r*17.+wave*.48-time*2.))*(1.-smoothstep(7.,8.,r));
        gl_FragColor=vec4(color,1.);
      }`
  }));
  lake.rotation.x=-Math.PI/2;
  lake.position.y=surface;
  scene.add(lake);

  const fish=new T.Group();
  scene.add(fish);
  const body=new T.Mesh(new T.SphereGeometry(1,16,10),new T.MeshStandardMaterial({color:0xff993f}));
  body.scale.set(.42,.19,.18);
  const tail=new T.Mesh(new T.ConeGeometry(.22,.33,4),new T.MeshStandardMaterial({color:0xffcc6c}));
  tail.position.x=-.46;
  tail.rotation.z=-Math.PI/2;
  tail.scale.z=.33;
  fish.add(body,tail);
  for(const s of [-1,1]){
    const eye=new T.Mesh(new T.SphereGeometry(.035,8,8),new T.MeshBasicMaterial({color:0x252437}));
    eye.position.set(.25,.045,s*.14);
    fish.add(eye);
  }
  const bubbles=Array.from({length:16},()=>{
    const group=new T.Group();
    const ring=new T.Mesh(new T.RingGeometry(.93,1,40),new T.MeshBasicMaterial({transparent:true,depthWrite:false,color:0xbdedff,side:T.DoubleSide}));
    ring.rotation.x=-Math.PI/2;
    group.add(ring);
    const drops=Array.from({length:9},()=>{
      const drop=new T.Mesh(new T.SphereGeometry(.045,6,5),new T.MeshBasicMaterial({color:0xcef6ff}));
      group.add(drop);
      return drop;
    });
    group.visible=false;
    scene.add(group);
    return {group,ring,drops,start:-10};
  });
  let splashIndex=0;
  function splash(x:number,z:number,t:number){
    const splash=bubbles[splashIndex++%bubbles.length];
    splash.start=t;
    splash.group.position.set(x,surface+.025,z);
    splash.group.visible=true;
  }

  const stones=Array.from({length:12},()=>{
    const mesh=new T.Mesh(new T.DodecahedronGeometry(.135),new T.MeshStandardMaterial({color:0xaea299,flatShading:true}));
    mesh.visible=false;
    scene.add(mesh);
    return {mesh,start:-10,x:0,z:0,dx:0,dz:0};
  });
  let stoneIndex=0;
  function toss(m:Motion,t:number){
    const stone=stones[stoneIndex++%stones.length];
    const yaw=m.yaw/100;
    stone.x=m.x/100+.42*Math.cos(yaw);
    stone.z=m.z/100-.42*Math.sin(yaw);
    stone.dx=Math.sin(yaw)*9.2;
    stone.dz=Math.cos(yaw)*9.2;
    stone.start=t;
    stone.mesh.visible=true;
  }
  let nextFish=0;
  let fishAngle=0;
  let fishStart=0;
  return {
    toss,
    reset(){
      for(const s of stones) s.mesh.visible=false;
      for(const s of bubbles) s.group.visible=false;
      fish.visible=false;
      nextFish=0;
    },
    animate(t:number,active:boolean){
      time.value=t;
      if(!active) return;
      if(!nextFish) nextFish=t+2;
      if(t>=nextFish){
        fishAngle=(Math.random()<.5?-1:1)*(1.75+Math.random()*.55);
        fish.visible=true;
        nextFish=t+6+Math.random()*7;
        fishStart=t;
        splash(Math.sin(fishAngle)*8.3,Math.cos(fishAngle)*8.3,t);
      }
      if(fish.visible){
        const p=(t-fishStart)/1.1;
        const x=Math.sin(fishAngle)*8.3+Math.cos(fishAngle)*p*2.2;
        const z=Math.cos(fishAngle)*8.3-Math.sin(fishAngle)*p*2.2;
        fish.position.set(x,surface+5.6*p*(1-p),z);
        fish.rotation.set(0,fishAngle,Math.atan(2.6*(1-2*p)),"YXZ");
        tail.rotation.y=.24*Math.sin(26*t);
        if(p>=1){fish.visible=false;splash(x,z,t)}
      }
      for(const stone of stones){
        const {mesh}=stone;
        if(!mesh.visible) continue;
        if(t<stone.start){mesh.position.set(stone.x,-2,stone.z);continue}
        const p=Math.min(1,(t-stone.start)/.9);
        const x=stone.x+stone.dx*p,z=stone.z+stone.dz*p;
        const wet=Math.hypot(x,z)>shore;
        mesh.position.set(x,1.1*(1-p)+7.6*p*(1-p),z);
        mesh.rotation.set(t*5,t*3,0);
        if(p>=1){
          mesh.visible=false;
          if(wet) splash(x,z,t);
        }
      }
      for(const s of bubbles){
        if(!s.group.visible) continue;
        const p=t-s.start;
        if(p>=1.4){s.group.visible=false;continue}
        s.ring.scale.setScalar(.12+p*.94);
        s.ring.material.opacity=1-p/1.4;
        s.drops.forEach((drop,i)=>{
          const r=p*(.5+i*.08);
          drop.visible=p<.52;
          drop.position.set(Math.sin(i*2.4)*r,p*(.52-p)*(4+i*.55),Math.cos(i*2.4)*r);
        });
      }
    }
  };
}

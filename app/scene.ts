import * as T from "three";
import {animal} from "./animals";
import {forest} from "./forest";
import {Player,seats} from "./model";

export function sceneView(canvas:HTMLCanvasElement, labels:HTMLElement) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
  renderer.setPixelRatio(Math.min(1.7,devicePixelRatio));
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(45,1,.05,115);
  const animate=forest(scene);
  const models=Array.from({length:6},(_,i)=>animal(i));
  const preview=new T.Group();
  scene.add(preview);
  const wood = new T.Mesh(new T.CylinderGeometry(.99,1.12,1.55,16),new T.MeshStandardMaterial({color:0x613626}));
  const top = new T.Mesh(new T.CylinderGeometry(.93,.94,.02,16),new T.MeshStandardMaterial({color:0xda9259}));
  wood.position.y=-.79;
  top.position.y=-.02;
  preview.add(wood,top);
  for(const r of [.66,.81]){
    const ring=new T.Mesh(new T.TorusGeometry(r,.012,5,32),new T.MeshBasicMaterial({color:0xb17345}));
    ring.rotation.x=Math.PI/2;
    preview.add(ring);
  }
  const cast=new Map<string,ReturnType<typeof animal> & {label:HTMLElement;player:Player}>();
  let me:Player|undefined;
  let selected=0, angle=0, pitch=.42;
  const keys=new Set<string>();
  const stick={x:0,z:0};
  const resize=()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight;
    renderer.setSize(w,h,false);
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener("resize",resize);
  function seat(){
    if(!me) return;
    if(me.seat>=0){me.seat=-1;return}
    const free=seats.map((s,i)=>({i,d:Math.hypot(s.x-me!.x/100,s.z-me!.z/100)}))
      .filter(s=>!Array.from(cast.values()).some(c=>c.player.seat===s.i))
      .sort((a,b)=>a.d-b.d)[0];
    if(!free) return;
    const s=seats[free.i];
    Object.assign(me,{seat:free.i,x:Math.round(s.x*100),z:Math.round(s.z*100),yaw:Math.round(s.yaw*100)});
  }
  const key=(event:KeyboardEvent)=>{
    if(event.type==="keyup"){keys.delete(event.code);return}
    if(event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
    keys.add(event.code);
    if(event.code==="KeyE" && !event.repeat) seat();
  };
  const reset=()=>keys.clear();
  window.addEventListener("keydown",key);
  window.addEventListener("keyup",key);
  window.addEventListener("blur",reset);
  canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove=e=>{
    if(me && canvas.hasPointerCapture(e.pointerId)){
      angle-=e.movementX*.008;
      pitch=T.MathUtils.clamp(pitch+e.movementY*.006,.24,1.14);
    }
  };
  function sync(players:Player[],self?:Player){
    me=self;
    preview.visible=!me;
    for(const [id,c] of cast){
      if(players.some(p=>p.id===id)) continue;
      scene.remove(c.body);
      c.label.remove();
      cast.delete(id);
    }
    for(const p of players){
      const player=p.id===me?.id?me:p;
      if(!player) continue;
      const c=cast.get(p.id);
      if(c) {c.player=player; continue}
      const model=animal(p.avatar);
      const label=document.createElement("span");
      label.className="tag";
      label.textContent=p.name;
      labels.appendChild(label);
      model.body.position.set(p.x/100,0,p.z/100);
      scene.add(model.body);
      cast.set(p.id,{...model,label,player});
    }
    if(me && me.seat>=0 && players.some(p=>p.id<me!.id && p.seat===me!.seat)) me.seat=-1;
  }
  function move(dt:number){
    if(!me) return;
    const axis=(positive:string,negative:string)=>Number(keys.has(positive))-Number(keys.has(negative));
    const x=axis("KeyD","KeyA")+axis("ArrowRight","ArrowLeft")+stick.x;
    const z=axis("KeyS","KeyW")+axis("ArrowDown","ArrowUp")+stick.z;
    if(!x && !z) return;
    me.seat=-1;
    const dir=Math.atan2(x,z)+angle;
    me.yaw=Math.round(Math.atan2(Math.sin(dir),Math.cos(dir))*100);
    const step=dt*290;
    let px=me.x+Math.sin(dir)*step,pz=me.z+Math.cos(dir)*step;
    const r=Math.hypot(px,pz);
    if(r<117 || r>620){
      const k=T.MathUtils.clamp(r,117,620)/r;
      px*=k;
      pz*=k;
    }
    me.x=Math.round(px);
    me.z=Math.round(pz);
  }
  const target=new T.Vector3();
  const point=new T.Vector3();
  let last=performance.now();
  function tick(now:number){
    const t=now/1000,dt=Math.min(.06,(now-last)/1000);
    last=now;
    animate(t);
    if(!me){
      const mobile=camera.aspect<.86;
      const d=mobile?7:6;
      camera.position.set(0,mobile?2.75:2.16,d);
      camera.lookAt(0,mobile?2.25:1.78,0);
      const h=2*Math.tan(T.MathUtils.degToRad(22.5))*(d-1.65);
      const scale=mobile?Math.min(.79,camera.aspect*1.1):Math.min(1.01,.56*camera.aspect);
      preview.scale.setScalar(scale);
      preview.position.set(mobile?0:-h*camera.aspect*.237,mobile?2.25+h*.24-scale:1.78-scale,1.65);
      const model=models[selected];
      model.body.rotation.y=-.2+.15*Math.sin(t*.8);
      model.head.rotation.z=.04*Math.sin(t*1.4);
      model.head.position.y=1.24+.02*Math.sin(t*2.4);
    }else{
      move(dt);
      const size=Math.max(9.6,9.4/camera.aspect);
      target.lerp(point.set(me.x/220,.95,me.z/220),1-Math.exp(-dt*6));
      camera.position.set(Math.sin(angle)*Math.cos(pitch),Math.sin(pitch),Math.cos(angle)*Math.cos(pitch)).multiplyScalar(size).add(target);
      camera.lookAt(target);
      camera.updateMatrixWorld();
      for(const c of cast.values()){
        const p=c.player, sitting=p.seat>=0;
        const speed=Math.hypot(p.x/100-c.body.position.x,p.z/100-c.body.position.z);
        c.body.position.lerp(point.set(p.x/100,sitting?.51:0,p.z/100),1-Math.exp(-dt*(p===me?30:10)));
        c.body.rotation.y=p.yaw/100;
        c.head.position.y=1.24+.023*Math.sin(t*2.4)+(speed>.06?.043*Math.sin(t*14):0);
        c.legs.forEach((leg,i)=>{
          leg.rotation.x=sitting?1.2:speed>.06?Math.sin(t*14+i*Math.PI)*.5:0;
          leg.position.z=sitting?.26:.08;
        });
        point.copy(c.body.position);
        point.y+=p.avatar===2?2.56:2.19;
        point.project(camera);
        c.label.style.left=(point.x+1)*50+"%";
        c.label.style.top=(1-point.y)*50+"%";
        c.label.classList.toggle("talk",!!p.mic);
      }
    }
    renderer.render(scene,camera);
  }
  renderer.setAnimationLoop(tick);
  return {
    select(i:number){preview.remove(models[selected].body);selected=i;preview.add(models[i].body)},
    sync,stick,seat,
    dispose(){
      renderer.setAnimationLoop(null);
      window.removeEventListener("resize",resize);
      window.removeEventListener("keydown",key);
      window.removeEventListener("keyup",key);
      window.removeEventListener("blur",reset);
      scene.traverse(o=>{
        if(o instanceof T.Mesh || o instanceof T.Points || o instanceof T.Sprite){
          o.geometry.dispose();
          o.material.map?.dispose();
          o.material.dispose();
        }
      });
      renderer.dispose();
      labels.replaceChildren();
    }
  };
}

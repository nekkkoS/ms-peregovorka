import * as T from "three";
import {animal} from "./animals";
import {forest} from "./forest";
import {Player,seats,logs,animals,Action,Motion,boardFrame,burnTime} from "./model";
import {pebbles} from "./pebbles";
import {whiteboard} from "./board";

function collide(x:number,z:number){
  for(const angle of logs){
    const sin=Math.sin(angle),cos=Math.cos(angle);
    const u=x*cos+z*sin,v=x*sin-z*cos-265;
    if(Math.abs(u)>=181 || Math.abs(v)>=66) continue;
    const a=181-Math.abs(u),b=66-Math.abs(v);
    if(a<b){x+=Math.sign(u)*a*cos;z+=Math.sign(u)*a*sin}
    else {x+=(v<0?-b:b)*sin;z-=(v<0?-b:b)*cos}
  }
  const boardZ=boardFrame.z*100;
  if(Math.abs(x)<boardFrame.width*50+35 && Math.abs(z-boardZ)<51) z=boardZ+(z<boardZ?-51:51);
  return {x:Math.round(x),z:Math.round(z)};
}

export function sceneView(canvas:HTMLCanvasElement, labels:HTMLElement) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
  renderer.setPixelRatio(Math.min(1.7,devicePixelRatio));
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(45,1,.05,115);
  const animate=forest(scene);
  const stones=pebbles(scene);
  const board=whiteboard();
  board.group.visible=false;
  scene.add(board.group);
  const models=animals.map((_,i)=>animal(i));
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
  let speaking=(id:string)=>false;
  let onSeat=(seat:number)=>{};
  let paused=false;
  let sendAction=(action:Action)=>{};
  let footstep=(distance:number)=>{};
  const jumps=new Map<string,number>();
  const throws=new Map<string,number>();
  const walked=new Map<string,number>();
  function animateAction(id:string,m:Motion){
    const now=performance.now()/1000;
    if(m.action==="jump") jumps.set(id,now);
    else {
      throws.set(id,now);
      stones.toss(m,now+.18);
    }
  }
  function action(type:Action){
    if(!me || paused) return;
    const now=performance.now()/1000;
    if(now-(jumps.get(me.id)??-2)<.8 || now-(throws.get(me.id)??-2)<.95) return;
    if(me.seat>=0) seat();
    animateAction(me.id,{action:type,x:me.x,z:me.z,yaw:me.yaw});
    sendAction(type);
  }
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
    if(!me || performance.now()/1000-(jumps.get(me.id)??-2)<.8) return;
    if(me.seat>=0){
      const a=logs[Math.floor(me.seat/2)];
      me.x-=Math.round(72*Math.sin(a));
      me.z+=Math.round(72*Math.cos(a));
      me.seat=-1;
      me.roast=0;
      onSeat(-1);
      return;
    }
    const free=seats.map((s,i)=>({i,d:Math.hypot(s.x-me!.x/100,s.z-me!.z/100)}))
      .filter(s=>!Array.from(cast.values()).some(c=>c.player.seat===s.i))
      .sort((a,b)=>a.d-b.d)[0];
    if(!free) return;
    const s=seats[free.i];
    onSeat(free.i);
    Object.assign(me,{seat:free.i,x:Math.round(s.x*100),z:Math.round(s.z*100),yaw:Math.round(s.yaw*100)});
  }
  const key=(event:KeyboardEvent)=>{
    if(event.type==="keyup"){keys.delete(event.code);return}
    if(event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
    if(paused) return;
    if(me && (event.code==="Space" || event.code==="KeyF")){
      event.preventDefault();
      if(!event.repeat) action(event.code==="Space"?"jump":"throw");
      return;
    }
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
    board.group.visible=!!me;
    if(!me){board.reset();stones.reset();reset()}
    for(const [id,c] of cast){
      if(players.some(p=>p.id===id)) continue;
      scene.remove(c.body);
      c.label.remove();
      cast.delete(id);
      jumps.delete(id);
      throws.delete(id);
      walked.delete(id);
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
      const icon=document.createElement("i");
      icon.className="microphone";
      label.appendChild(icon);
      labels.appendChild(label);
      model.body.position.set(p.x/100,0,p.z/100);
      scene.add(model.body);
      cast.set(p.id,{...model,label,player});
    }
    if(me && me.seat>=0 && players.some(p=>p.id<me!.id && p.seat===me!.seat)) seat();
  }
  function move(dt:number){
    if(!me || paused) return;
    const axis=(positive:string,negative:string)=>Number(keys.has(positive))-Number(keys.has(negative));
    const x=axis("KeyD","KeyA")+axis("ArrowRight","ArrowLeft")+stick.x;
    const z=axis("KeyS","KeyW")+axis("ArrowDown","ArrowUp")+stick.z;
    if(!x && !z) return;
    if(me.seat>=0) seat();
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
    Object.assign(me,collide(px,pz));
  }
  const target=new T.Vector3();
  const point=new T.Vector3();
  let last=performance.now();
  function tick(now:number){
    const t=now/1000,dt=Math.min(.06,(now-last)/1000);
    last=now;
    animate(t);
    stones.animate(t);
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
      model.animate(t,false,false,0,false);
    }else{
      move(dt);
      if(me.roast) me.roast=Math.min(burnTime,me.roast+Math.round(dt*1000));
      const size=T.MathUtils.clamp(11.4/camera.aspect,10.6,16);
      const elevation=Math.max(pitch,Math.acos(Math.min(1,9.4/size)));
      target.lerp(point.set(me.x/320,1.05,me.z/320),1-Math.exp(-dt*6));
      camera.position.set(Math.sin(angle)*Math.cos(elevation),Math.sin(elevation),Math.cos(angle)*Math.cos(elevation)).multiplyScalar(size).add(target);
      camera.lookAt(target);
      camera.updateMatrixWorld();
      for(const c of cast.values()){
        const p=c.player, sitting=p.seat>=0;
        const speed=Math.hypot(p.x/100-c.body.position.x,p.z/100-c.body.position.z);
        const jump=Math.max(0,(t-(jumps.get(p.id)??-2))/.8);
        const air=jump<1?4*jump*(1-jump):0;
        const throwTime=Math.max(0,t-(throws.get(p.id)??-2));
        const toss=throwTime<.52?Math.sin(throwTime*Math.PI/.52):0;
        const beforeX=c.body.position.x,beforeZ=c.body.position.z;
        c.body.position.lerp(point.set(p.x/100,0,p.z/100),1-Math.exp(-dt*(p===me?30:10)));
        c.body.position.y=sitting?.51:air*1.12;
        if(speed>.06 && !sitting && !air && speed<1.65){
          const stride=(walked.get(p.id)??.45)+Math.hypot(c.body.position.x-beforeX,c.body.position.z-beforeZ);
          if(stride>=.68){
            footstep(Math.hypot(p.x-me.x,p.z-me.z)/100);
            walked.set(p.id,0);
          }else walked.set(p.id,stride);
        }else if(air || sitting || speed<.02) walked.delete(p.id);
        c.body.rotation.y=p.yaw/100;
        const talking=!!p.mic && speaking(p.id);
        c.animate(t,speed>.06&&!sitting&&!air,sitting,p.roast,talking,air,toss);
        c.label.classList.toggle("talk",talking);
        c.label.classList.toggle("mic-on",!!p.mic);
        c.label.title=!p.mic?"Микрофон выключен":talking?"Говорит":"Микрофон включён";
        point.copy(c.body.position);
        point.y+=c.height;
        point.project(camera);
        c.label.style.left=(point.x+1)*50+"%";
        c.label.style.top=(1-point.y)*50+"%";

      }
    }
    renderer.render(scene,camera);
  }
  renderer.setAnimationLoop(tick);
  return {
    select(i:number){preview.remove(models[selected].body);selected=i;preview.add(models[i].body)},
    sync,stick,seat,board,action,animateAction,
    controls(active:boolean){paused=!active;reset()},
    connect(meter:(id:string)=>boolean,update:(seat:number)=>void,send:(action:Action)=>void,step:(distance:number)=>void){
      speaking=meter;
      onSeat=update;
      sendAction=send;
      footstep=step;
    },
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

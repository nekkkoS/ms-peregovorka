import * as T from "three";
import {boardFrame,type Motion} from "./model";

const radius=.135;
const gravity=2*7.6/.9**2;
const bounds=new T.Box3().setFromCenterAndSize(
  new T.Vector3(boardFrame.x,boardFrame.y,boardFrame.z),
  new T.Vector3(boardFrame.width,boardFrame.height,boardFrame.depth)
).expandByScalar(radius);

function advance(position:T.Vector3,velocity:T.Vector3,dt:number){
  const before=position.clone();
  velocity.y-=gravity*dt;
  position.addScaledVector(velocity,dt);
  if(bounds.containsPoint(position)){
    // Resolve the last face crossed, even when the stone hits a corner.
    let axis:"x"|"y"|"z"="z";
    let entry=-Infinity;
    for(const key of ["x","y","z"] as const){
      if(velocity[key]===0) continue;
      const face=velocity[key]>0?bounds.min[key]:bounds.max[key];
      const fraction=(face-before[key])/(position[key]-before[key]);
      if(fraction>entry){entry=fraction;axis=key}
    }
    position[axis]=velocity[axis]>0?bounds.min[axis]:bounds.max[axis];
    velocity.multiplyScalar(.74);
    velocity[axis]*=-1;
    position.addScaledVector(velocity,dt*(1-entry));
  }
  if(position.y>radius) return true;
  position.y=radius;
  if(velocity.y>-2) return false;
  velocity.y*=-.24;
  velocity.x*=.32;
  velocity.z*=.32;
  return true;
}

export function pebbles(scene:T.Scene){
  const stones=Array.from({length:12},()=>{
    const mesh=new T.Mesh(new T.DodecahedronGeometry(radius),new T.MeshStandardMaterial({color:0xaea299,flatShading:true}));
    mesh.visible=false;
    scene.add(mesh);
    return {mesh,start:0,velocity:new T.Vector3(),elapsed:0};
  });
  let index=0;
  return {
    toss(m:Motion,t:number){
      const stone=stones[index++%stones.length];
      const yaw=m.yaw/100;
      stone.mesh.position.set(m.x/100+.42*Math.cos(yaw),radius+1.1,m.z/100-.42*Math.sin(yaw));
      if(bounds.containsPoint(stone.mesh.position)){
        stone.mesh.position.z=m.z/100>boardFrame.z?bounds.max.z:bounds.min.z;
      }
      stone.velocity.set(Math.sin(yaw)*9.2,6.5,Math.cos(yaw)*9.2).divideScalar(.9);
      stone.elapsed=0;
      stone.start=t;
      stone.mesh.visible=false;
    },
    reset(){
      for(const stone of stones){
        stone.start=0;
        stone.mesh.visible=false;
      }
    },
    animate(t:number){
      for(const stone of stones){
        const {mesh,start}=stone;
        if(!start || t<start) continue;
        mesh.visible=true;
        while(stone.elapsed+.01<=t-start){
          stone.elapsed+=.01;
          if(!advance(mesh.position,stone.velocity,.01)){
            stone.start=0;
            break;
          }
        }
        mesh.rotation.set(t*5,t*3,0);
      }
    }
  };
}

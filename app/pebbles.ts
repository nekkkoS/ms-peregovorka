import * as T from "three";
import type {Motion} from "./model";

export function pebbles(scene:T.Scene){
  const radius=.135;
  const stones=Array.from({length:12},()=>{
    const mesh=new T.Mesh(new T.DodecahedronGeometry(radius),new T.MeshStandardMaterial({color:0xaea299,flatShading:true}));
    mesh.visible=false;
    scene.add(mesh);
    return {mesh,start:0,x:0,z:0,dx:0,dz:0};
  });
  let index=0;
  return {
    toss(m:Motion,t:number){
      const stone=stones[index++%stones.length];
      const yaw=m.yaw/100;
      stone.x=m.x/100+.42*Math.cos(yaw);
      stone.z=m.z/100-.42*Math.sin(yaw);
      stone.dx=Math.sin(yaw)*9.2;
      stone.dz=Math.cos(yaw)*9.2;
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
        const p=(t-start)/.9;
        const bounce=Math.min(1,Math.max(0,(p-1)/.25));
        const travel=Math.min(1,p)+bounce*.07;
        const height=p<1?1.1*(1-p)+7.6*p*(1-p):.76*bounce*(1-bounce);
        mesh.visible=true;
        mesh.position.set(stone.x+stone.dx*travel,radius+height,stone.z+stone.dz*travel);
        mesh.rotation.set(t*5,t*3,0);
        if(bounce===1) stone.start=0;
      }
    }
  };
}

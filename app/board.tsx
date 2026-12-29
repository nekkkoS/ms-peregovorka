import {useEffect,useRef,useState} from "react";
import {Eraser,X} from "lucide-react";
import * as T from "three";
import {colors,Stroke,BoardChange} from "./model";

export function whiteboard(){
  const canvas=document.createElement("canvas");
  canvas.width=1200;
  canvas.height=750;
  const ctx=canvas.getContext("2d")!;
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  const group=new T.Group();
  group.position.set(0,2.15,-5.35);
  function box(x:number,y:number,z:number,w:number,h:number,d:number,color:number){
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color}));
    mesh.position.set(x,y,z);
    group.add(mesh);
  }
  box(0,0,0,4.98,3.18,.12,0xbbbcca);
  box(0,-1.58,.13,4.95,.065,.3,0x9499a4);
  for(const side of [-1,1]){
    box(side*2.16,-1.85,-.15,.105,1.9,.14,0x9698a3);
    box(side*2.16,-2.09,0,.14,.12,.95,0x444457);
  }
  colors.slice(0,4).forEach((c,i)=>box(-1.85+i*.38,-1.51,.16,.3,.07,.08,parseInt(c.slice(1),16)));
  const face=new T.Mesh(new T.PlaneGeometry(4.8,3),new T.MeshBasicMaterial({map:texture}));
  face.position.z=.065;
  group.add(face);
  function clear(){
    ctx.fillStyle="#fff";
    ctx.fillRect(0,0,1200,750);
    texture.needsUpdate=true;
  }
  clear();
  const pending=new Map<string,BoardChange>();
  const settled=document.createElement("canvas");
  settled.width=canvas.width;
  settled.height=canvas.height;
  const permanent=settled.getContext("2d")!;
  function paint(target:CanvasRenderingContext2D,stroke:BoardChange){
    if("clear" in stroke){target.clearRect(0,0,1200,750);return}
    const {points,color}=stroke;
    target.lineCap=target.lineJoin="round";
    target.lineWidth=color===6?46:8;
    target.strokeStyle=colors[color];
    target.beginPath();
    target.moveTo(points[0],points[1]);
    target.lineTo(points[0]+.01,points[1]);
    for(let i=2;i<points.length;i+=2) target.lineTo(points[i],points[i+1]);
    target.stroke();
  }
  let editor:HTMLCanvasElement|null=null;
  function refresh(){
    texture.needsUpdate=true;
    editor?.getContext("2d")?.drawImage(canvas,0,0);
  }
  return {
    group,
    attach(el:HTMLCanvasElement|null){editor=el;refresh()},
    reset(){pending.clear();permanent.clearRect(0,0,1200,750);clear();refresh()},
    draw(stroke:Stroke){
      pending.set(stroke.token,stroke);
      paint(ctx,{...stroke,points:stroke.points.slice(-4)});
      refresh();
    },
    clear(change:BoardChange){pending.clear();pending.set(change.token,change);clear();refresh()},
    sync(strokes:BoardChange[]){
      if(!strokes.length) return;
      for(const stroke of strokes){
        pending.delete(stroke.token);
        paint(permanent,stroke);
      }
      clear();
      ctx.drawImage(settled,0,0);
      for(const stroke of pending.values()){
        if("clear" in stroke) clear();
        else paint(ctx,stroke);
      }
      refresh();
    }
  };
}
export type Board=ReturnType<typeof whiteboard>;

export function Editor({board,send,close}:{board:Board;send:(s:BoardChange)=>void;close:()=>void}){
  const [color,setColor]=useState(0);
  const [confirm,setConfirm]=useState(false);
  const active=useRef<Stroke|null>(null);
  const last=useRef<number[]>([]);
  const surface=useRef<HTMLCanvasElement>(null);
  function flush(){
    if(!active.current) return;
    send(active.current);
    active.current=null;
  }
  useEffect(()=>{
    board.attach(surface.current);
    const timer=window.setInterval(flush,85);
    return ()=>{clearInterval(timer);flush();board.attach(null)};
  },[board,send]);
  function draw(e:React.PointerEvent<HTMLCanvasElement>){
    const canvas=e.currentTarget;
    if(!canvas.hasPointerCapture(e.pointerId)) return;
    const rect=canvas.getBoundingClientRect();
    const x=Math.max(0,Math.min(1200,Math.round((e.clientX-rect.left)*1200/rect.width)));
    const y=Math.max(0,Math.min(750,Math.round((e.clientY-rect.top)*750/rect.height)));
    if(!active.current) active.current={color,token:crypto.randomUUID(),points:last.current.slice()};
    last.current=[x,y];
    const points=active.current.points;
    points.push(x,y);
    board.draw(active.current);
    if(points.length===256) flush();
  }
  return <section className="editor" aria-label="Общая доска">
    <div className="title">
      <span>Общая доска</span>
      <button className="erase" onClick={()=>{
        if(!confirm){setConfirm(true);return}
        flush();
        last.current=[];
        const change={token:crypto.randomUUID(),clear:true} as const;
        board.clear(change);
        send(change);
        setConfirm(false);
      }}>{confirm?"Стереть у всех?":"Стереть всё"}</button>
      <button aria-label="Закрыть доску" onClick={close}><X/></button></div>
    <canvas ref={surface} width={1200} height={750} aria-label="Рисуйте на доске"
      onPointerDown={e=>{setConfirm(false);last.current=[];e.currentTarget.setPointerCapture(e.pointerId);draw(e)}}
      onPointerMove={draw} onLostPointerCapture={flush}/>
    <div className="palette">{colors.map((c,i)=><button key={c} aria-pressed={color===i}
      aria-label={["Чёрный","Красный","Синий","Зелёный","Оранжевый","Фиолетовый","Ластик"][i]}
      style={{background:c}} onClick={()=>{flush();setColor(i)}}>{i===6&&<Eraser/>}</button>)}</div>
  </section>;
}

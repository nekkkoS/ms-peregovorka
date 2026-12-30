"use client";
import {useEffect,useRef,useState} from "react";
import {Flame,ChevronLeft,ChevronRight,Users,Link2,Mic,MicOff,Volume2,VolumeX,LogOut,MessageCircle,Send,Armchair,X,Check,Footprints,Presentation,ArrowUpFromLine,Orbit} from "lucide-react";
import {effects} from "./effects";
import {Editor} from "./board";
import {animals,Chat,Player,BoardChange,Action,goldenTime,burnTime} from "./model";
import {sceneView} from "./scene";
import {voice} from "./voice";

type View=ReturnType<typeof sceneView>;
type Session={stop:()=>void; send:(s:string)=>void; draw:(s:BoardChange)=>void; sound?:ReturnType<typeof voice>; player:Player};
export default function Camp(){
  const canvas=useRef<HTMLCanvasElement>(null);
  const labels=useRef<HTMLDivElement>(null);
  const ambient=useRef<ReturnType<typeof effects>|null>(null);
  const view=useRef<View|null>(null);
  const session=useRef<Session|null>(null);
  const bottom=useRef<HTMLDivElement>(null);
  const [name,setName]=useState("");
  const [avatar,setAvatar]=useState(0);
  const [ready,setReady]=useState(false);
  const [joined,setJoined]=useState(false);
  const [players,setPlayers]=useState<Player[]>([]);
  const [chat,setChat]=useState<Chat[]>([]);
  const [draft,setDraft]=useState("");
  const [open,setOpen]=useState(false);
  const [drawing,setDrawing]=useState(false);
  const [seated,setSeated]=useState(false);
  const [roasting,setRoasting]=useState(false);
  const [unread,setUnread]=useState(0);
  const [mic,setMic]=useState(false);
  const [busy,setBusy]=useState(false);
  const [mixer,setMixer]=useState(false);
  const [voices,setVoices]=useState(100);
  const [background,setBackground]=useState(35);
  const [status,setStatus]=useState("");
  const [error,setError]=useState("");
  const [copied,setCopied]=useState(false);
  const showChat=useRef(false);
  useEffect(()=>{
    ambient.current=effects();
    ambient.current.setVolume(35/100);
    try{
      view.current=sceneView(canvas.current!,labels.current!);
      setReady(true);
    }catch{setError("Для входа включите аппаратное ускорение WebGL в браузере.")}
    const exit=()=>session.current?.stop();
    window.addEventListener("pagehide",exit);
    return ()=>{
      window.removeEventListener("pagehide",exit);
      exit();
      ambient.current?.dispose();
      view.current?.dispose();
    };
  },[]);
  useEffect(()=>{view.current?.select(avatar)},[avatar,ready]);
  useEffect(()=>{if(open) bottom.current?.scrollIntoView()},[open,chat]);
  function toggleBoard(value:boolean){
    if(value) toggleChat(false);
    setMixer(false);
    setDrawing(value);
    view.current?.controls(!value);
  }
  function toggleChat(value:boolean){
    if(value) toggleBoard(false);
    showChat.current=value;
    setOpen(value);
    if(value) setUnread(0);
  }
  function join(){
    if(!ready || !name.trim() || session.current) return;
    ambient.current?.play();
    const id=crypto.randomUUID(),secret=crypto.randomUUID();
    const angle=Math.random()*6.28;
    const player:Player={id,name:name.trim(),avatar,x:Math.round(390*Math.sin(angle)),z:Math.round(390*Math.cos(angle)),yaw:Math.round((angle-Math.PI)*100),mic:false,seat:-1,roast:0};
    const signals:{target:string;data:string}[]=[];
    const queue:string[]=[];
    const actions:Action[]=[];
    const strokes:BoardChange[]=[];
    let boardCursor=0;
    let cursor=0, timer=0, first=true, running=false;
    let sound:Session["sound"];
    try{sound=voice(id,(target,data)=>signals.push({target,data}),setStatus);sound.setVolume(voices/100)}
    catch{setStatus("Голосовой чат недоступен в этом браузере")}
    view.current?.connect(key=>!!sound?.speaking(key),seat=>{
      setSeated(seat>=0);
      setRoasting(false);
    },type=>{actions.push(type);wake()},distance=>ambient.current?.step(distance));
    const stop=()=>{
      if(session.current?.player!==player) return;
      session.current=null;
      window.clearTimeout(timer);
      sound?.close();
      ambient.current?.stop();
      fetch("/api/room",{method:"POST",keepalive:true,body:JSON.stringify({...player,secret,cursor,leave:true})}).catch(()=>{});
      view.current?.sync([]);
      setJoined(false);
      setSeated(false);
      setRoasting(false);
      toggleBoard(false);
      setPlayers([]);
      setChat([]);
      setDraft("");
      setMic(false);
      setMixer(false);
      setBusy(false);
      setStatus("");
      setError("");
      toggleChat(false);
    };
    async function poll(){
      if(running || session.current?.player!==player) return;
      running=true;
      const count=Math.min(16,signals.length);
      const batch=strokes.slice(0,16);
      const action=actions[0];
      try{
        const response=await fetch("/api/room",{
          method:"POST",signal:AbortSignal.timeout(7000),
          body:JSON.stringify({...player,secret,cursor,boardCursor,strokes:batch,action,message:queue[0],signals:signals.slice(0,count)})
        });
        if(session.current?.player!==player) return;
        if(response.status===409){
          stop();
          setError("У костра уже 10 участников. Попробуйте зайти позже.");
          return;
        }
        if(!response.ok) throw Error();
        const result:{players:Player[];events:Chat[];strokes:{id:number;path:string}[]}=await response.json();
        if(session.current?.player!==player) return;
        strokes.splice(0,batch.length);
        boardCursor=result.strokes.at(-1)?.id??boardCursor;
        view.current?.board.sync(result.strokes.map(s=>JSON.parse(s.path)));
        if(action) actions.shift();
        signals.splice(0,count);
        queue.shift();
        setError("");
        setPlayers(result.players);
        view.current?.sync(result.players,player);
        for(const event of result.events){
          if(event.target==="motion" && event.sender!==id) view.current?.animateAction(event.sender,JSON.parse(event.payload));
        }
        const messages=result.events.filter(e=>!e.target);
        if(messages.length){
          setChat(old=>old.concat(messages).slice(-100));
          if(!first && !showChat.current) setUnread(n=>n+messages.length);
        }
        cursor=result.events.at(-1)?.id??cursor;
        first=false;
        await sound?.sync(result.players,result.events.filter(e=>e.target===id));
      }catch{
        if(session.current?.player===player) setError("Связь прервалась. Подключаемся снова…");
      }finally{
        running=false;
        if(session.current?.player===player) timer=window.setTimeout(poll,queue.length||signals.length||strokes.length||actions.length?40:350);
      }
    }
    function wake(){clearTimeout(timer);poll()}
    session.current={stop,player,sound,send:s=>{queue.push(s);wake()},draw:s=>{strokes.push(s);wake()}};
    setJoined(true);
    poll();
  }
  function roast(){
    const player=session.current?.player;
    if(!player || player.seat<0) return;
    player.roast=roasting?0:1;
    setRoasting(!roasting);
  }
  async function toggleMic(){
    const current=session.current;
    if(!current?.sound || busy) return;
    setBusy(true);
    try{
      await current.sound.enable(!mic);
      if(session.current!==current) return;
      current.player.mic=!mic;
      setMic(!mic);
    }catch{setError("Разрешите доступ к микрофону в настройках браузера.");}
    finally{setBusy(false)}
  }
  function change(i:number){
    setAvatar((i+animals.length)%animals.length);
  }
  async function copy(){
    try{
      await navigator.clipboard.writeText(location.href);
      setCopied(true);
      setTimeout(()=>setCopied(false),2200);
    }catch{window.prompt("Ссылка на поляну",location.href)}
  }
  const invite=<button className="invite" onClick={copy}>{copied?<Check/>:<Link2/>}{copied?"Скопировано":"Скопировать ссылку"}</button>;
  return <main className={joined?"lobby":"entry"}>
    <canvas ref={canvas} aria-label="Лесная поляна у костра"/>
    <div ref={labels} className="labels"/>
    <header><div className="brand"><Flame fill="currentColor"/>MS Переговорка</div>
      {joined && <span className="count"><Users/>{players.length} / 10</span>}{invite}
    </header>
    {!joined?<section className="welcome">
      <div className="preview">
        <button aria-label="Предыдущий аватар" onClick={()=>change(avatar-1)}><ChevronLeft/></button>
        <button aria-label="Следующий аватар" onClick={()=>change(avatar+1)}><ChevronRight/></button>
        <span>{animals[avatar]}</span>
      </div>
      <form className="panel" onSubmit={e=>{e.preventDefault();join()}}>
        <div className="eyebrow"><i/> Лесная поляна</div>
        <h1>Новогодний тимбилдинг</h1>
        <label htmlFor="nickname">Ваш никнейм</label>
        <input id="nickname" autoComplete="nickname" value={name} onChange={e=>setName(e.target.value)} placeholder="Как вас зовут?" maxLength={20} required/>
        <div className="choose">Выберите аватар</div>
        <div className="options">{animals.map((a,i)=><button type="button" aria-label={a} key={a} aria-pressed={i===avatar} onClick={()=>change(i)}>{["🦊","🐻","🐰","🦝","🐱","🐼","🐺","🦌","🐧","🦉","⛄","🧙"][i]}</button>)}</div>
        <button className="primary" disabled={!ready||!name.trim()}><Flame fill="currentColor"/>Войти в лобби</button>
        {error && <p role="alert">{error}</p>}
      </form>
    </section>:<>
      <div className="help"><span>WASD · ходить</span><span>Е · сесть / встать</span><span>Мышь · обзор</span></div>
      {!drawing && !open && !mixer && <div className="actions">
        <button aria-label="Прыгнуть" onClick={()=>view.current?.action("jump")}><ArrowUpFromLine/><span>Пробел · прыгнуть</span></button>
        <button aria-label="Бросить камушек" onClick={()=>view.current?.action("throw")}><Orbit/><span>F · бросить камушек</span></button>
      </div>}
      <div className="stick" onPointerDown={e=>e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={e=>{
          if(!e.currentTarget.hasPointerCapture(e.pointerId)||!view.current) return;
          const r=e.currentTarget.getBoundingClientRect();
          const x=e.clientX-r.x-r.width/2,z=e.clientY-r.y-r.height/2;
          const length=Math.max(35,Math.hypot(x,z));
          view.current.stick.x=x/length;
          view.current.stick.z=z/length;
          e.currentTarget.style.setProperty("--x",x/length*30+"px");
          e.currentTarget.style.setProperty("--z",z/length*30+"px");
        }}
        onLostPointerCapture={e=>{
          if(view.current) Object.assign(view.current.stick,{x:0,z:0});
          e.currentTarget.style.removeProperty("--x");
          e.currentTarget.style.removeProperty("--z");
        }}><Footprints/></div>
      {open && <aside>
        <div className="title">Чат у костра<button aria-label="Закрыть чат" onClick={()=>toggleChat(false)}><X/></button></div>
        <div className="messages">{chat.length===0&&<p>Напишите первое сообщение</p>}
          {chat.map(m=><div key={m.id}><strong>{m.name}</strong>{m.payload}</div>)}<div ref={bottom}/>
        </div>
        <form onSubmit={e=>{e.preventDefault();if(draft.trim()){session.current?.send(draft.trim());setDraft("")}}}>
          <input aria-label="Сообщение" placeholder="Сообщение…" value={draft} maxLength={400} onChange={e=>setDraft(e.target.value)}/>
          <button aria-label="Отправить" disabled={!draft.trim()}><Send/></button>
        </form>
      </aside>}
      {drawing && view.current && session.current && <Editor board={view.current.board} send={session.current.draw} close={()=>toggleBoard(false)}/>}
      {seated && !drawing && !mixer && <button className="roast" onClick={roast}>
        <Flame/>{roasting?"Убрать маршмеллоу":"Жарить маршмеллоу"}
        {roasting && <span className="roast-status" role="status">
          {(session.current?.player.roast??0)>=burnTime?"Сгорело":(session.current?.player.roast??0)>=goldenTime?"Готово":"Подрумянивается"}
        </span>}
      </button>}
      {mixer && <section className="mixer" aria-label="Громкость">
        <label>Голоса игроков <output>{voices}%</output>
          <input aria-label="Голоса игроков" type="range" min="0" max="100" value={voices} onChange={e=>{
            const value=e.target.valueAsNumber;
            setVoices(value);
            session.current?.sound?.setVolume(value/100);
          }}/>
        </label>
        <label>Фоновые звуки <output>{background}%</output>
          <input aria-label="Фоновые звуки" type="range" min="0" max="100" value={background} onChange={e=>{
            const value=e.target.valueAsNumber;
            setBackground(value);
            ambient.current?.setVolume(value/100);
            if(value>0) ambient.current?.play();
          }}/>
        </label>
      </section>}
      <footer>
        <button className={mic?"active":""} disabled={busy} aria-label={mic?"Выключить микрофон":"Включить микрофон"} onClick={toggleMic}>{mic?<Mic/>:<MicOff/>}</button>
        <button aria-label="Звук" aria-expanded={mixer} className={mixer?"active":""} onClick={()=>{
          if(!mixer){toggleBoard(false);toggleChat(false)}
          setMixer(!mixer);
        }}>{voices||background?<Volume2/>:<VolumeX/>}</button>
        <button aria-label="Сесть или встать" onClick={()=>view.current?.seat()}><Armchair/></button>
        <button aria-label="Чат" className={open?"active":""} onClick={()=>toggleChat(!open)}><MessageCircle/>{unread>0&&<small>{unread}</small>}</button>
        <button aria-label="Открыть доску" className={drawing?"active":""} onClick={()=>toggleBoard(!drawing)}><Presentation/></button>
        <button aria-label="Выйти" onClick={()=>session.current?.stop()}><LogOut/></button>
      </footer>
      {(error||status)&&<div className="notice" role="status">{error||status}</div>}
    </>}
  </main>;
}

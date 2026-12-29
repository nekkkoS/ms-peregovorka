import {Player} from "./model";

type Signal = {description?:RTCSessionDescriptionInit; candidate?:RTCIceCandidateInit; reset?:boolean};
type Peer = {pc:RTCPeerConnection; audio:HTMLAudioElement; pending:RTCIceCandidateInit[]; started:number};

export function voice(id:string, send:(target:string,data:string)=>void, status:(text:string)=>void) {
  const peers=new Map<string,Peer>();
  const context=new AudioContext();
  const output=context.createMediaStreamDestination();
  const track=output.stream.getAudioTracks()[0];
  let mic:MediaStream|undefined;
  let closed=false;
  let deaf=false;
  let blocked=false;
  context.resume().catch(()=>{});
  function remove(key:string){
    const peer=peers.get(key);
    if(!peer) return;
    peer.pc.close();
    peer.audio.srcObject=null;
    peers.delete(key);
  }
  function create(key:string){
    remove(key);
    const pc=new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});
    const audio=new Audio();
    audio.autoplay=true;
    audio.muted=deaf;
    const peer={pc,audio,pending:[],started:Date.now()};
    peers.set(key,peer);
    pc.addTrack(track,output.stream);
    pc.ontrack=e=>{
      audio.srcObject=e.streams[0];
      audio.play().catch(()=>{blocked=true});
    };
    pc.onicecandidate=e=>{
      if(e.candidate && peers.get(key)===peer) send(key,JSON.stringify({candidate:e.candidate}));
    };
    return peer;
  }
  async function offer(key:string){
    const {pc}=create(key);
    await pc.setLocalDescription(await pc.createOffer());
    send(key,JSON.stringify({description:pc.localDescription}));
  }
  async function receive(key:string,payload:string) {
    const data:Signal=JSON.parse(payload);
    if(data.reset){if(id<key) await offer(key); return}
    const peer=peers.get(key) || create(key);
    const pc=peer.pc;
    if(data.description){
      if(data.description.type==="offer" && id<key) return;
      await pc.setRemoteDescription(data.description);
      if(data.description.type==="offer"){
        await pc.setLocalDescription(await pc.createAnswer());
        send(key,JSON.stringify({description:pc.localDescription}));
      }
      for(const candidate of peer.pending) await pc.addIceCandidate(candidate).catch(()=>{});
      peer.pending=[];
    }
    if(data.candidate){
      if(pc.remoteDescription) await pc.addIceCandidate(data.candidate);
      else peer.pending.push(data.candidate);
    }
  }
  return {
    async sync(players:Player[],signals:{sender:string;payload:string}[]){
      for(const key of peers.keys()) if(!players.some(p=>p.id===key)) remove(key);
      for(const p of players){
        if(p.id===id) continue;
        const peer=peers.get(p.id);
        if(!peer && id<p.id) await offer(p.id).catch(()=>{});
        if(peer && peer.pc.connectionState!=="connected" && Date.now()-peer.started>18000){
          remove(p.id);
          if(id<p.id) await offer(p.id).catch(()=>{});
          else send(p.id,JSON.stringify({reset:true}));
        }
      }
      for(const signal of signals){
        if(players.some(p=>p.id===signal.sender)) await receive(signal.sender,signal.payload).catch(()=>{});
      }
      const waiting=players.some(p=>p.id!==id && peers.get(p.id)?.pc.connectionState!=="connected");
      status(blocked?"Нажмите на динамик, чтобы включить звук":waiting?"Подключаем голос…":"");
    },
    async enable(on:boolean){
      if(!on){mic?.getTracks().forEach(t=>t.stop());mic=undefined;return}
      await context.resume();
      const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
      if(closed){stream.getTracks().forEach(t=>t.stop());return}
      mic=stream;
      context.createMediaStreamSource(stream).connect(output);
    },
    listen(on:boolean){
      deaf=!on;
      blocked=false;
      context.resume().catch(()=>{});
      for(const {audio} of peers.values()){
        audio.muted=deaf;
        if(on && audio.srcObject) audio.play().catch(()=>{blocked=true});
      }
    },
    close(){
      closed=true;
      mic?.getTracks().forEach(t=>t.stop());
      for(const key of peers.keys()) remove(key);
      context.close();
    }
  };
}

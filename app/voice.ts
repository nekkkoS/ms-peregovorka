import {Player} from "./model";

type Signal = {description?:RTCSessionDescriptionInit; candidate?:RTCIceCandidateInit; reset?:boolean};
type Peer = {pc:RTCPeerConnection; audio:HTMLAudioElement; pending:RTCIceCandidateInit[]; started:number; meter?:AnalyserNode};

export function voice(id:string, send:(target:string,data:string)=>void, status:(text:string)=>void) {
  const peers=new Map<string,Peer>();
  const context=new AudioContext();
  const output=context.createMediaStreamDestination();
  const track=output.stream.getAudioTracks()[0];
  let mic:MediaStream|undefined;
  let local:AnalyserNode|undefined;
  const samples=new Float32Array(512);
  const lastVoice=new Map<string,number>();
  function meter(stream:MediaStream){
    const node=context.createAnalyser();
    node.fftSize=samples.length;
    context.createMediaStreamSource(stream).connect(node);
    return node;
  }
  let closed=false;
  let volume=1;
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
    audio.volume=volume;
    const peer:Peer={pc,audio,pending:[],started:Date.now()};
    peers.set(key,peer);
    pc.addTrack(track,output.stream);
    pc.ontrack=e=>{
      audio.srcObject=e.streams[0];
      peer.meter=meter(e.streams[0]);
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
    speaking(key:string){
      const node=key===id?local:peers.get(key)?.meter;
      if(!node) return false;
      node.getFloatTimeDomainData(samples);
      let power=0;
      for(const value of samples) power+=value*value;
      const now=performance.now();
      if(power/samples.length>.00015) lastVoice.set(key,now);
      return now-(lastVoice.get(key)??-1000)<290;
    },
    async enable(on:boolean){
      if(!on){mic?.getTracks().forEach(t=>t.stop());mic=undefined;local=undefined;return}
      await context.resume();
      const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
      if(closed){stream.getTracks().forEach(t=>t.stop());return}
      mic=stream;
      local=meter(stream);
      local.connect(output);
    },
    setVolume(value:number){
      volume=value;
      blocked=false;
      context.resume().catch(()=>{});
      for(const {audio} of peers.values()){
        audio.volume=volume;
        if(volume && audio.srcObject) audio.play().catch(()=>{blocked=true});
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

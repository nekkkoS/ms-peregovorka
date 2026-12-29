function shuffle(count:number){
  const remaining:number[]=[];
  let previous=-1;
  return ()=>{
    if(!remaining.length){
      for(let i=0;i<count;i++) remaining.push(i);
      for(let i=count-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [remaining[i],remaining[j]]=[remaining[j],remaining[i]];
      }
      if(remaining[count-1]===previous){
        [remaining[0],remaining[count-1]]=[remaining[count-1],remaining[0]];
      }
    }
    previous=remaining.pop()!;
    return previous;
  };
}

export function effects(){
  const camp=new Audio("/camp.m4a");
  camp.loop=true;
  camp.preload="none";
  const nextKey=shuffle(12);
  const nextStep=shuffle(16);
  let context:AudioContext|undefined;
  let gain:GainNode|undefined;
  let level=0;
  const samples={
    keys:fetch("/keys.wav").then(r=>r.arrayBuffer()).catch(()=>undefined),
    steps:fetch("/steps.wav").then(r=>r.arrayBuffer()).catch(()=>undefined),
  };
  const buffers:Partial<Record<keyof typeof samples,AudioBuffer>>={};
  function setVolume(value:number){
    level=value;
    camp.volume=value;
    if(gain) gain.gain.value=value*.75;
  }
  function playSample(bank:keyof typeof samples,index:number,distance=0){
    if(!level || !window.AudioContext) return;
    if(!context){
      context=new AudioContext();
      gain=context.createGain();
      gain.gain.value=level*.75;
      gain.connect(context.destination);
      const audio=context;
      for(const name of ["keys","steps"] as const){
        samples[name].then(data=>data && audio.decodeAudioData(data)).then(decoded=>{
          buffers[name]=decoded;
          if(decoded && context===audio && name===bank) playSample(bank,index,distance);
        }).catch(()=>{});
      }
    }
    if(context.state==="suspended") context.resume().catch(()=>{});
    const buffer=buffers[bank];
    if(!buffer) return;
    const duration=bank==="keys"?.15:.36;
    const source=context.createBufferSource();
    source.buffer=buffer;
    const volume=context.createGain();
    volume.gain.value=1/(1+distance*.6);
    source.connect(volume).connect(gain!);
    source.start(0,index*duration,duration);
  }
  return {
    setVolume,
    play(){camp.play().catch(()=>{})},
    stop(){
      camp.pause();
      camp.currentTime=0;
    },
    dispose(){
      camp.pause();
      context?.close();
      context=undefined;
    },
    select(){playSample("keys",12)},
    tap(){playSample("keys",nextKey())},
    step(distance:number){playSample("steps",nextStep(),distance)}
  };
}

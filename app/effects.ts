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
  const nextStep=shuffle(16);
  let context:AudioContext|undefined;
  let gain:GainNode|undefined;
  let level=0;
  const samples=fetch("/steps.wav").then(r=>r.arrayBuffer()).catch(()=>undefined);
  let buffer:AudioBuffer|undefined;
  function setVolume(value:number){
    level=value;
    camp.volume=value;
    if(gain) gain.gain.value=value*.75;
  }
  function play(){
    camp.play().catch(()=>{});
    if(!window.AudioContext) return;
    if(!context){
      context=new AudioContext();
      gain=context.createGain();
      gain.gain.value=level*.75;
      gain.connect(context.destination);
      const audio=context;
      samples.then(data=>data && audio.decodeAudioData(data)).then(decoded=>{
        if(context===audio) buffer=decoded;
      }).catch(()=>{});
    }
    if(context.state==="suspended") context.resume().catch(()=>{});
  }
  function step(distance:number){
    if(!level || !buffer || !context || !gain) return;
    const duration=.36;
    const source=context.createBufferSource();
    source.buffer=buffer;
    const volume=context.createGain();
    volume.gain.value=1/(1+distance*.6);
    source.connect(volume).connect(gain);
    source.start(0,nextStep()*duration,duration);
  }
  return {
    setVolume,
    play,
    stop(){
      camp.pause();
      camp.currentTime=0;
    },
    dispose(){
      camp.pause();
      context?.close();
      context=undefined;
    },
    step
  };
}

const keyCount=12;
const sampleSeconds=.15;

export function effects(){
  const camp=new Audio("/camp.m4a");
  camp.loop=true;
  camp.preload="none";
  let context:AudioContext|undefined;
  let buffer:AudioBuffer|undefined;
  let gain:GainNode|undefined;
  let level=0;
  let previous=-1;
  const remaining:number[]=[];
  const samples=fetch("/keys.wav").then(r=>r.arrayBuffer()).catch(()=>undefined);
  function setVolume(value:number){
    level=value;
    camp.volume=value;
    if(gain) gain.gain.value=value*.75;
  }
  function playSample(index:number){
    if(!level || !window.AudioContext) return;
    if(!context){
      context=new AudioContext();
      gain=context.createGain();
      gain.gain.value=level*.75;
      gain.connect(context.destination);
      const audio=context;
      samples.then(data=>data && audio.decodeAudioData(data.slice(0))).then(decoded=>{
        buffer=decoded;
        if(buffer && context===audio) playSample(index);
      }).catch(()=>{});
    }
    if(context.state==="suspended") context.resume().catch(()=>{});
    if(!buffer) return;
    const source=context.createBufferSource();
    source.buffer=buffer;
    source.connect(gain!);
    source.start(0,index*sampleSeconds,sampleSeconds);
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
    select(){playSample(keyCount)},
    tap(){
      if(!remaining.length){
        for(let i=0;i<keyCount;i++) remaining.push(i);
        for(let i=keyCount-1;i>0;i--){
          const j=Math.floor(Math.random()*(i+1));
          [remaining[i],remaining[j]]=[remaining[j],remaining[i]];
        }
        if(remaining[keyCount-1]===previous){
          [remaining[0],remaining[keyCount-1]]=[remaining[keyCount-1],remaining[0]];
        }
      }
      previous=remaining.pop()!;
      playSample(previous);
    }
  };
}

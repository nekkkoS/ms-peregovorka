export function effects(){
  const camp=new Audio("/camp.mp3");
  camp.loop=true;
  camp.volume=.55;
  const keys=Array.from({length:5},()=>{
    const key=new Audio("/key.wav");
    key.volume=.21;
    return key;
  });
  let index=0;
  let muted=false;
  function play(){
    if(!muted) camp.play().catch(()=>{});
  }
  return {
    play,
    stop(){
      camp.pause();
      camp.currentTime=0;
      muted=false;
    },
    listen(on:boolean){
      muted=!on;
      if(on) play();
      else {
        camp.pause();
        keys.forEach(key=>key.pause());
      }
    },
    tap(){
      if(muted) return;
      const key=keys[index++%keys.length];
      key.currentTime=0;
      key.playbackRate=.93+Math.random()*.14;
      key.play().catch(()=>{});
    }
  };
}

// Try audible autoplay without bypassing browser policy; retry on a visitor gesture.
export class BackgroundMusic {
  constructor(audio,button,status,{volume=.24,fadeIn=3.5,fadeOut=.4}={}) {
    this.audio=audio;this.button=button;this.status=status;
    this.volume=volume;this.fadeIn=fadeIn;this.fadeOut=fadeOut;
    this.context=null;this.gain=null;this.sequence=0;this.timer=null;this.frame=null;
    this.playing=false;this.starting=false;this.enabled=true;
    try{this.enabled=localStorage.getItem('albab-music-enabled')!=='false';}catch{}
    audio.loop=true;audio.volume=0;
    button.addEventListener('click',()=>{
      if(this.playing||this.starting)this.stop();else void this.start(true);
    });
    audio.addEventListener('error',()=>{this.sequence++;this.playing=this.starting=false;this.render();status.textContent='تعذّر تحميل الموسيقى. يمكنك المحاولة مجددًا.';});
    audio.addEventListener('pause',()=>{if(this.playing&&!this.starting){this.playing=false;this.render();}});
    this.render();
  }
  remember(){try{localStorage.setItem('albab-music-enabled',String(this.enabled));}catch{}}
  render(){
    const on=this.playing||this.starting;
    this.button.setAttribute('aria-pressed',String(on));
    this.button.setAttribute('aria-label',on?'إيقاف موسيقى الخلفية':'تشغيل موسيقى الخلفية');
    this.button.dataset.playing=String(on);
    this.button.querySelector('.music-label').textContent=on?'إيقاف الموسيقى':'تشغيل الموسيقى';
    this.button.title=(on?'إيقاف الموسيقى':'تشغيل الموسيقى')+' · Lusine — Faceless';
  }
  createContext(){
    if(this.context)return;
    const AudioContext=window.AudioContext||window.webkitAudioContext;
    if(!AudioContext)return;
    this.context=new AudioContext();
    this.gain=this.context.createGain();this.gain.gain.value=0;
    this.context.createMediaElementSource(this.audio).connect(this.gain);
    this.gain.connect(this.context.destination);this.audio.volume=1;
  }
  fade(target,seconds){
    cancelAnimationFrame(this.frame);
    if(this.gain){
      const time=this.context.currentTime,parameter=this.gain.gain;
      if(parameter.cancelAndHoldAtTime)parameter.cancelAndHoldAtTime(time);
      else{const value=parameter.value;parameter.cancelScheduledValues(time);parameter.setValueAtTime(value,time);}
      parameter.linearRampToValueAtTime(target,time+seconds);
    }else{
      const from=this.audio.volume,start=performance.now();
      const step=now=>{const t=Math.min(1,(now-start)/(seconds*1000));this.audio.volume=from+(target-from)*t;if(t<1)this.frame=requestAnimationFrame(step);};
      this.frame=requestAnimationFrame(step);
    }
  }
  async start(explicit=false,autoplay=false){
    if(!this.enabled&&!explicit)return false;
    if(this.playing||this.starting)return true;
    this.enabled=true;this.remember();clearTimeout(this.timer);
    const sequence=++this.sequence;this.starting=true;this.render();
    try{
      // A suspended AudioContext cannot be resumed by autoplay on many browsers.
      // Use native audible playback for the automatic attempt, Web Audio for gestures.
      if(!autoplay)this.createContext();
      if(autoplay&&!this.gain)this.audio.volume=this.volume;
      // Both calls happen before awaiting so gesture activation remains live.
      const resume=this.context?.state==='suspended'?this.context.resume():Promise.resolve();
      const play=this.audio.play();
      await Promise.all([resume,play]);
      if(sequence!==this.sequence)return false;
      if(autoplay&&!this.gain)this.audio.volume=0;
      this.starting=false;this.playing=true;this.fade(this.volume,this.fadeIn);this.render();
      this.status.textContent='الموسيقى تعمل بهدوء. يمكنك إيقافها من زر الموسيقى.';
      return true;
    }catch{
      if(sequence!==this.sequence)return false;
      this.playing=this.starting=false;this.audio.pause();this.render();
      this.status.textContent='اضغط زر الموسيقى لبدء التشغيل.';return false;
    }
  }
  stop(){
    this.sequence++;this.enabled=false;this.remember();this.playing=this.starting=false;
    this.fade(0,this.fadeOut);clearTimeout(this.timer);
    this.timer=setTimeout(()=>{if(!this.enabled)this.audio.pause();},this.fadeOut*1000+30);
    this.render();this.status.textContent='تم إيقاف الموسيقى.';
  }
}

export function setupMusic(){
  const player=new BackgroundMusic(document.querySelector('#background-music'),document.querySelector('#music-toggle'),document.querySelector('#music-status'));
  const activate=event=>{
    if(event.target.closest?.('#music-toggle')||event.repeat)return;
    void player.start();
  };
  document.addEventListener('pointerdown',activate,{capture:true});
  document.addEventListener('keydown',activate,{capture:true});
  void player.start(false,true);
  return player;
}

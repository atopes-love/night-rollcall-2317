
'use strict';
window.makeSound = function makeSound() {
  let ctx, bus, windGain, humGain, grit, ready = false, active = false, volume = .58, muted = false;
  function gain(value, out) {
    const node = ctx.createGain(); node.gain.value=value; node.connect(out); return node;
  }
  function noise() {
    const n=ctx.createBuffer(1, ctx.sampleRate*3, ctx.sampleRate);
    const data=n.getChannelData(0);
    let last=0;
    for(let i=0;i<data.length;i++){
      last=(last+Math.random()*.12-.06)*.986;
      data[i]=last*2+(Math.random()-.5)*.33;
    }
    return n;
  }
  function pan(value) {
    if(!ctx.createStereoPanner) return bus;
    const p=ctx.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,value));p.connect(bus);return p;
  }
  function tune(freq,end,seconds,level,type='sine',side=0,delay=0) {
    if(!ready || !active)return;
    const at=ctx.currentTime+delay, osc=ctx.createOscillator(), dest=pan(side), amp=gain(.0001,dest);
    osc.type=type;osc.frequency.setValueAtTime(freq,at);
    osc.frequency.exponentialRampToValueAtTime(end,at+seconds);
    amp.gain.setValueAtTime(.0001,at);
    amp.gain.exponentialRampToValueAtTime(Math.max(.0002,level),at+Math.min(.045,seconds*.31));
    amp.gain.exponentialRampToValueAtTime(.0001,at+seconds);
    osc.connect(amp);osc.start(at);osc.stop(at+seconds+.01);
    osc.onended=()=>{osc.disconnect();amp.disconnect();if(dest!==bus)dest.disconnect();};
  }
  function burst(freq, seconds, level, side=0, delay=0) {
    if(!ready || !active)return;
    const at=ctx.currentTime+delay, src=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), dest=pan(side), amp=gain(.0001,dest);
    filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=.8;
    amp.gain.setValueAtTime(.0001,at);
    amp.gain.exponentialRampToValueAtTime(Math.max(.0002,level),at+Math.min(.045,seconds*.37));
    amp.gain.exponentialRampToValueAtTime(.0001,at+seconds);
    src.buffer=grit;src.connect(filter).connect(amp);
    src.start(at,Math.random());src.stop(at+seconds);
    src.onended=()=>{src.disconnect();filter.disconnect();amp.disconnect();if(dest!==bus)dest.disconnect();};
  }
  function start() {
    if(!ready) {
      const Audio=window.AudioContext || window.webkitAudioContext;
      if(!Audio)return;
      ctx=new Audio();
      const limiter=ctx.createDynamicsCompressor();
      limiter.threshold.value=-15;limiter.ratio.value=10;limiter.attack.value=.004;
      limiter.connect(ctx.destination);
      bus=gain(0,limiter);grit=noise();
      const bed=ctx.createBufferSource(), low=ctx.createBiquadFilter();
      bed.buffer=grit;bed.loop=true;
      low.type='lowpass';low.frequency.value=320;
      windGain=gain(.15,bus);bed.connect(low).connect(windGain);bed.start();
      const hum=ctx.createOscillator();
      hum.frequency.value=46.1;hum.type='sine';
      humGain=gain(.04,bus);hum.connect(humGain);hum.start();
      ready=true;
    }
    if(ctx.state==='suspended')void ctx.resume().catch(()=>{});
  }
  function setActive(value) {
    if(value)start();
    active=value;
    mix(volume,muted);
  }
  function mix(nextVolume,nextMute) {
    volume=nextVolume;muted=nextMute;
    if(ready)bus.gain.setTargetAtTime(active&&!muted ? volume : 0,ctx.currentTime,.055);
  }
  function mood(indoor,hunting) {
    if(!ready)return;
    windGain.gain.setTargetAtTime(indoor?.052:.255,ctx.currentTime,.5);
    humGain.gain.setTargetAtTime(hunting?.12:.049,ctx.currentTime,.4);
  }
  return {
    setActive,mix,mood,
    step(fast,inside,side) {
      tune(fast?91:73,33,fast?.143:.12,fast?.18:.11,'sine',side);
      burst(inside?430:760,fast?.16:.125,fast?.55:.33,side);
    },
    pursuer(side,level) {
      tune(79,35,.22,level*.2,'triangle',side);
      burst(278,.22,level*.70,side);
    },
    heart(level) {
      tune(54,36,.14,level*.26);
      tune(59,38,.135,level*.17,'sine',0,.19);
    },
    whisper(side) { burst(850,.73,.48,side);tune(211,149,.47,.045,'sine',side,.07); },
    creak(side) { tune(370,155,.65,.047,'triangle',side);burst(435,.56,.22,side); },
    click() { burst(1250,.1,.42);tune(110,62,.11,.08,'triangle'); },
    ticket() { burst(2350,.23,.41);tune(603,388,.23,.075,'triangle'); },
    scare() {
      burst(1280,.56,.94);tune(305,63,.56,.26,'sawtooth',-.3);
      tune(684,172,.43,.13,'triangle',.32,.025);tune(59,27,.56,.35);
    },
    broadcast() { burst(1350,.8,.62);tune(355,328,.42,.12,'triangle',0,.09); },
    carousel() {
      const notes=[392,466.16,523.25,369.99,349.23,293.66,329.63,261.63];
      notes.forEach((n,i)=>{
        tune(n,n*.966,.5,.092,'triangle',-.22,i*.29);
        tune(n*2,n*1.927,.35,.037,'sine',.19,i*.29);
      });
    },
    end() {[196,233,293,392].forEach((n,i)=>tune(n,n,.8,.11,'sine',0,i*.18));}
  };
};


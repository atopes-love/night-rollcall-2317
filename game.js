
'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const T = window.THREE;
  const sceneMount=$('viewport'), panel=$('panel'), hud=$('hud'), menu=$('menu');
  const imagePath=name=>window.PARK_IMAGES?.[name] || 'assets/'+name+'.webp';
  $('scare').querySelector('img').src=imagePath('face');
  let prefs={volume:.58,muted:false,scares:true};
  try { prefs={...prefs,...JSON.parse(localStorage.getItem('night-rollcall-options')||'{}')}; } catch {}
  const audio=makeSound(), keys=new Set();
  const touch=matchMedia('(pointer:coarse)').matches;
  $('touch').hidden=!touch;
  document.body.classList.toggle('touch',touch);
  let park, renderer, view, camera, flashlight, target, cone;
  let player, state, elapsed=0, chase, ambienceAt, scareEvent, captionUntil=0, briefUntil=0;
  let active=false, mouseDragged=false, wasLocked=false, currentPanel='', checkpoint=0;
  let seen=new Set(), noteReturn=null, choice=null, gateStart=null, runningTouch=false, stickX=0,stickY=0;
  const directions=[
    ['售票口','捡起柜台旁的旧入园票','沿入口灯光走到售票亭。','ticket',-.98,21.68],
    ['旋转木马','合上旋转木马的电闸','售票亭往北，走到广场后向右。','switch',8.7,8.08],
    ['镜屋','找出原始点名簿','穿过广场往西，从青色门牌进镜屋。','list',-19.6,-.97],
    ['广播室','找到原始闭园广播带','从镜屋出来往北，广播室在主路右边。','radio',14.45,-22.03],
    ['北门','到北门操作验票机','离开广播室，回主路向北走到底。','gate',-.42,-28.55]
  ];
  const notes={
    ticket:['售票亭 · 遗留物','两张票，一张名字','1998 年 8 月 17 日。检票 23:17。票背写着：林小满，等哥哥来接。\n\n收银窗里还有一张同号票。名字是林川，字迹和你一模一样。'],
    list:['镜屋 · 失物柜','应到十三，实到十二','第十三行：林小满。状态：等亲属。去向：北门。\n\n铅笔划过纸背，留下了另一份记录的压痕：“失踪者栏按零填写。”确认人签的是林川。十八年前那一栏，本该由家属核对。'],
    doll:['镜屋 · 奖励台','兔子肚子里的字条','小满在布偶缝线里塞了一张纸条：“哥哥说会回来接我的。雨太大，我就先假装睡着。”\n\n纸背有一圈很浅的水印，像一枚迟到十八年的验票章。'],
    memo:['广播室 · 交接档案','她一直在门里','23:15，值班员陆岑要求推迟清园。23:17，管理处批准按空园结案，陆岑拒绝签字。\n\n后来陆岑被发现死在北门内侧。档案把他的死和孩子的失踪分别归档。原带里，两件事发生在同一段广播中。']
  };
  const records={
    original:'【磁带】“还有一个孩子在北门。她一直在叫哥哥。”\n【少年林川】“我看见了。”\n【林小满】“我知道。哥哥，你回头吧。”',
    clean:'【重录广播】“清园正常，失踪人数为零。”\n【广播下层】“哥，这一遍……我还要等吗？”'
  };

  function openPanel(kind, tag, title, body, actions) {
    currentPanel=kind; active=false; keys.clear(); mouseDragged=false; runningTouch=false; stickX=stickY=0;
    if(document.pointerLockElement)document.exitPointerLock();
    audio.setActive(false);
    $('panel-kicker').textContent=tag;
    $('panel-title').textContent=title;
    $('panel-body').replaceChildren();
    if(typeof body==='string')$('panel-body').textContent=body;
    else $('panel-body').append(body);
    $('panel-buttons').replaceChildren();
    for(const [label,action] of actions){
      const b=document.createElement('button');b.textContent=label;
      b.className=$('panel-buttons').childElementCount?'soft':'primary';
      b.addEventListener('click',action);$('panel-buttons').append(b);
    }
    panel.hidden=false;
  }
  function options() {
    const body=document.createElement('div');
    for(const [key,label,type] of [['volume','音量','range'],['muted','静音','checkbox'],['scares','启用全屏突脸','checkbox']]){
      const line=document.createElement('label');line.className='option';line.textContent=label;
      const input=document.createElement('input');input.type=type;
      if(type==='range'){input.min=0;input.max=1;input.step=.05;input.value=prefs[key];}
      else input.checked=prefs[key];
      input.addEventListener('input',()=>{
        prefs[key]=type==='range'?Number(input.value):input.checked;
        audio.mix(prefs.volume,prefs.muted);
        try {localStorage.setItem('night-rollcall-options',JSON.stringify(prefs));} catch {}
      });
      line.append(input);body.append(line);
    }
    const p=document.createElement('p');
    p.textContent=touch?'左侧摇杆移动，拖动场景转向。':'WASD 移动，鼠标或方向键转向，E 互动，Shift 冲刺，F 开关手电，M 地图，Esc 暂停。';
    body.append(p);
    openPanel('options','游戏设置','声音与操作',body,[[state?'返回暂停':'返回首页',state?pauseToMenu:()=>{panel.hidden=true;currentPanel='';}]]);
  }
  function initialize() {
    park=makePark();
    camera=new T.PerspectiveCamera(67,1,.055,115);
    camera.rotation.order='YXZ';
    renderer=new T.WebGLRenderer({antialias:!touch,powerPreference:'high-performance'});
    renderer.outputColorSpace=T.SRGBColorSpace;
    renderer.setPixelRatio(Math.min(devicePixelRatio,touch?1.35:1.65));
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.33;
    view=renderer.domElement;sceneMount.replaceChildren(view);
    flashlight=new T.SpotLight(0xd6e5e2,97,25,.36,.69,1.32);
    target=new T.Object3D();park.scene.add(flashlight,target);
    flashlight.target=target;
    cone=new T.PointLight(0xe0dec1,5.2,6,2);park.scene.add(cone);
    resize();
  }
  function resize() {
    if(!renderer)return;
    renderer.setSize(sceneMount.clientWidth,sceneMount.clientHeight);
    camera.aspect=sceneMount.clientWidth/Math.max(1,sceneMount.clientHeight);camera.updateProjectionMatrix();
  }
  addEventListener('resize',resize);
  function lockMouse() {
    if(touch||!view.requestPointerLock || document.pointerLockElement===view)return;
    try {const pending=view.requestPointerLock();if(pending?.catch)void pending.catch(()=>{});} catch {}
  }
  function resume(lock=true) {
    panel.hidden=true;currentPanel='';active=true;audio.setActive(true);audio.mix(prefs.volume,prefs.muted);
    if(lock)lockMouse();
  }
  function banner(value,time=4) {
    $('caption').textContent=value;$('caption').hidden=false;captionUntil=elapsed+time;
  }
  function status(value,time=3) {
    $('status').textContent=value;$('status').hidden=false;briefUntil=elapsed+time;
  }
  function pauseToMenu() {
    openPanel('pause','鹤湾游乐园','广播已暂停','园区仍停在 23:17。',[
      ['继续探索',()=>resume()],['设置',options],['返回标题',toTitle]
    ]);
  }
  function toTitle() {
    active=false;state=null;currentPanel='';audio.setActive(false);
    panel.hidden=true;menu.hidden=false;hud.hidden=true;
  }
  function scare() {
    if(!prefs.scares){audio.whisper(0);return;}
    audio.scare();
    const el=$('scare');el.classList.remove('show');void el.offsetWidth;el.classList.add('show');
  }
  function setStage(stage) {
    state.stage=stage;
    $('task').textContent=directions[stage][1];$('route').textContent=directions[stage][2];
  }
  function start(spawn=0) {
    if(!renderer) {
      try {initialize();}
      catch {
        $('load-error').textContent='当前浏览器无法开启 WebGL。可用支持硬件加速的 Chrome、Edge 或 Safari 打开游戏。';
        $('load-error').hidden=false;return;
      }
    }
    menu.hidden=true;hud.hidden=false;
    elapsed=0;ambienceAt=9;chase=null;scareEvent=null;seen=new Set();gateStart=null;park.gate.position.y=0;
    captionUntil=0;briefUntil=0;
    $('caption').hidden=true;$('status').hidden=true;$('prompt').hidden=true;
    $('scare').classList.remove('show');
    for(const m of [park.child,park.ghost,park.flashGhost,park.mirrorChild])m.visible=false;
    player={x:0,z:28.65,yaw:0,pitch:0,stamina:1,light:true,bob:0,nextStep:0,run:false};
    state={stage:spawn,power:spawn>=2,followAt:10,followUntil:0,ending:spawn===4?choice:null,ghostEvent:null,danger:false};
    checkpoint=spawn;
    if(spawn===0)choice=null;
    resume();
    if(spawn===2){
      Object.assign(player,{x:7.28,z:8.55,yaw:Math.PI/2});
      hunt(16.8,10.52,3.4,1.4);banner('【电闸】他醒了。穿过广场，跑进青色灯下的镜屋。',5);
    }
    if(spawn===3){
      Object.assign(player,{x:-8.7,z:-7.28,yaw:-.43});
      banner('【林川】带上点名簿。广播室里应该还有原带。',5);
    }
    if(spawn===4){
      Object.assign(player,{x:14.3,z:-21,yaw:Math.PI});
      hunt(18.3,-21.2,4.13,2.1);banner('【广播】北门。它只能再开这一次。',5);
    }
    setStage(spawn);
    if(spawn===0)banner('【林川】小满？刚才是你叫我吗？',5);
    update(0);renderer.render(park.scene,camera);
  }

  const gap=.8, left=-29, top=-31, cols=73,rows=78;
  function blocked(x,z,r=.28) {
    if(x<=-29.25+r||x>=29.25-r||z<=-31.3+r||z>=31.4-r)return true;
    return park.walls.some(w=>Math.abs(x-w.x)<w.w/2+r&&Math.abs(z-w.z)<w.d/2+r);
  }
  function clearLine(ax,az,bx,bz,r=.27) {
    const count=Math.ceil(Math.hypot(bx-ax,bz-az)/.24);
    for(let i=1;i<=count;i++){
      const t=i/count;
      if(blocked(ax+(bx-ax)*t,az+(bz-az)*t,r))return false;
    }
    return true;
  }
  function move(point,dx,dz, radius) {
    if(!blocked(point.x+dx,point.z,radius))point.x+=dx;
    if(!blocked(point.x,point.z+dz,radius))point.z+=dz;
  }
  const nodePoint=id=>[left+(id%cols)*gap,top+Math.floor(id/cols)*gap];
  function nodeNear(x,z) {
    const cx=Math.round((x-left)/gap),cz=Math.round((z-top)/gap);
    let best=-1, dBest=Infinity;
    for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){
      const nx=cx+dx,nz=cz+dz;
      if(nx<0||nx>=cols||nz<0||nz>=rows)continue;
      const at=nz*cols+nx,[xx,zz]=nodePoint(at),d=Math.hypot(xx-x,zz-z);
      if(d<dBest&&!blocked(xx,zz,.23)&&clearLine(x,z,xx,zz,.20)){best=at;dBest=d;}
    }
    return best;
  }
  function pathTo(ax,az,bx,bz) {
    const from=nodeNear(ax,az),to=nodeNear(bx,bz);
    if(from<0||to<0)return [];
    const queue=[from],last=new Int32Array(cols*rows).fill(-1);
    last[from]=from;
    for(let head=0;head<queue.length;head++){
      const id=queue[head],col=id%cols,row=Math.floor(id/cols),[x,z]=nodePoint(id);
      if(id===to){
        const path=[];
        for(let n=to;n!==from;n=last[n])path.push(nodePoint(n));
        path.push(nodePoint(from));return path.reverse();
      }
      for(const [nx,nz] of [[col-1,row],[col+1,row],[col,row-1],[col,row+1]]){
        if(nx<0||nx>=cols||nz<0||nz>=rows)continue;
        const next=nz*cols+nx;
        if(last[next]!==-1)continue;
        const [tx,tz]=nodePoint(next);
        if(blocked(tx,tz,.22)||!clearLine(x,z,tx,tz,.22))continue;
        last[next]=id;queue.push(next);
      }
    }
    return [];
  }
  function aimMesh(mesh,x,z,y) {
    mesh.position.set(x,y,z);mesh.rotation.y=Math.atan2(player.x-x,player.z-z);
  }
  function hunt(x,z,speed,grace) {
    chase={x,z,speed,start:elapsed+grace,repath:0,step:elapsed+grace,heart:elapsed,route:[]};
    park.ghost.visible=true;aimMesh(park.ghost,x,z,1.19);
    state.followUntil=0;state.danger=true;park.flashGhost.visible=false;
    status('点名员正在追你',99);
  }
  function catchPlayer() {
    if(!active||!chase)return;
    chase=null;state.danger=false;scare();active=false;
    $('prompt').hidden=true;
    setTimeout(()=>{
      if(!state)return;
      openPanel('death','23:17','你被点到了','你听见点名员在替你回答“到”。',[
        ['从检查点重试',()=>start(checkpoint)],['返回标题',toTitle]
      ]);
    },prefs.scares?525:160);
  }
  function updateHunt(dt) {
    if(!chase)return;
    const e=chase;
    const dist=Math.hypot(player.x-e.x,player.z-e.z);
    if(elapsed>=e.start){
      const direct=clearLine(e.x,e.z,player.x,player.z,.22);
      let point=null;
      if(direct)point=[player.x,player.z];
      else{
        if(elapsed>=e.repath){e.route=pathTo(e.x,e.z,player.x,player.z);e.repath=elapsed+.49;}
        for(let i=Math.min(e.route.length-1,6);i>=0;i--){
          const [x,z]=e.route[i];
          if(Math.hypot(x-e.x,z-e.z)>.11&&clearLine(e.x,e.z,x,z,.22)){point=[x,z];break;}
        }
      }
      if(point){
        const dx=point[0]-e.x,dz=point[1]-e.z,d=Math.hypot(dx,dz),am=Math.min(e.speed*dt,d);
        if(d>.001)move(e,dx/d*am,dz/d*am,.22);
      }
      if(dist<.91&&direct){catchPlayer();return;}
    }
    aimMesh(park.ghost,e.x,e.z,1.10+Math.sin(elapsed*16)*.07);
    const side=stereo(e.x,e.z);
    if(elapsed>e.step){
      e.step=elapsed+.35;audio.pursuer(side,Math.min(1,6/Math.max(3,dist)));
    }
    if(elapsed>e.heart){
      e.heart=elapsed+Math.max(.49,Math.min(1.1,dist/11));
      audio.heart(Math.min(1,8/Math.max(3,dist)));
    }
  }
  function stereo(x,z){
    const dx=x-player.x,dz=z-player.z,d=Math.hypot(dx,dz);
    return d>.01?(dx*Math.cos(player.yaw)-dz*Math.sin(player.yaw))/d:0;
  }
  function isMirror(){return player.x<-6.05&&player.x>-25.6&&player.z>-6&&player.z<12;}
  function isOffice(){return player.x>6.6&&player.x<25.45&&player.z<-8&&player.z>-25.35;}
  function readNote(id) {
    const [tag,title,body]=notes[id];
    openPanel('note',tag,title,body,[['收起记录',()=>{resume();noteReturn?.();noteReturn=null;}]]);
  }
  function nearest() {
    const [,,,id]=directions[state.stage];
    let best=null,score=Infinity;
    for(const prop of Object.values(park.interactables)){
      const {x,z,y}=prop;
      if(prop.id!==id&&!['memo','doll'].includes(prop.id))continue;
      const d=Math.hypot(x-player.x,z-player.z);
      if(d>2.22||!clearLine(player.x,player.z,x,z,.035))continue;
      const dx=x-player.x,dz=z-player.z;
      const dot=(-Math.sin(player.yaw)*dx-Math.cos(player.yaw)*dz)/Math.max(.1,d);
      if(dot<.38&&d>1.04)continue;
      const rank=d+(1-dot)*.25;
      if(rank<score){score=rank;best=prop;}
    }
    return best;
  }
  function chooseRecording(variant) {
    choice=variant;
    openPanel('recording','原始档案 · 23:17',variant==='original'?'公开原始广播':'播放核准口径',records[variant],[
      ['离开广播室',()=>{
        state.ending=variant;checkpoint=4;setStage(4);resume();
        audio.broadcast();hunt(18.3,-21.2,4.13,2.1);
        banner('【林小满】走北门。我在验票机旁边。',5);
      }]
    ]);
  }
  function interact() {
    if(!active || !state || gateStart!==null)return;
    const prop=nearest();
    if(!prop)return;
    $('prompt').hidden=true;
    audio.click();
    switch(prop.id){
      case 'ticket':
        setStage(1);
        noteReturn=()=>{
          audio.ticket();
          state.ghostEvent={mesh:park.child,x:-4.9,z:16.7,dx:1.5,start:elapsed+.12,end:elapsed+1.53};
          banner('【广播】二十三点十七分。请还在园内的孩子，回答一声“到”。',6);
        };
        readNote('ticket');break;
      case 'switch':
        state.power=true;checkpoint=2;setStage(2);
        audio.carousel();hunt(16.8,10.52,3.4,1.45);
        scareEvent=elapsed+.18;
        banner('【广播】请林川留在原地。',4.5);break;
      case 'list':
        chase=null;state.danger=false;park.ghost.visible=false;park.flashGhost.visible=false;$('status').hidden=true;
        checkpoint=3;setStage(3);
        noteReturn=()=>{
          state.ghostEvent={mesh:park.mirrorChild,x:-19.6,z:-2.15,dx:0,start:elapsed+.15,end:elapsed+1.42};
          audio.whisper(-.65);banner('【林小满】我的名字，被擦掉过一次。',5);
        };
        readNote('list');break;
      case 'radio':
        openPanel('radio','广播台 · 待播磁带','要让哪句话传出去？',
          '原带里有妹妹的证词，也有你当年的声音。核准带只剩一句“清园正常”。播出后，北门验票机会再通电一次。',
          [['播出原始广播',()=>chooseRecording('original')],['播出核准口径',()=>chooseRecording('clean')]]);
        break;
      case 'gate':
        chase=null;state.danger=false;park.ghost.visible=false;$('status').hidden=true;
        gateStart=elapsed;
        audio.creak(0);audio.end();
        banner('【验票机】请确认姓名。',2);
        break;
      default: readNote(prop.id);
    }
  }
  function showEnding() {
    const original=state.ending==='original';
    openPanel('ending',original?'结局 · 原始广播':'结局 · 核准广播',
      original?'我听见了':'仍在清园',
      original?'你把票贴上验票机。北门外，十八年来第一次响起孩子们的名字。\n\n有人问你，“当年的签字人是谁？”\n\n你对着仍在收音的麦克风说，“林川。我在。”\n\n广播这才第一次念到零点。':
      '门开了，你走到公路上。无人的值班亭里，广播说清园正常。\n\n你摸向口袋，带出来的只有一个名字空白的票根。\n\n前方的车灯从雾里浮出来。车载收音机显示 23:17，里面有个孩子问，“哥哥，你这次回来接我吗？”',
      [['再进一次游乐园',()=>start(0)],['返回标题',toTitle]]);
  }
  function toggleLight() {
    if(!active)return;
    player.light=!player.light;audio.click();
  }
  function showMap() {
    if(!active)return;
    const surface=document.createElement('canvas');surface.id='park-map';
    surface.width=490;surface.height=510;
    const g=surface.getContext('2d'),scale=7.25,ox=245,oz=251;
    const X=x=>ox+x*scale,Z=z=>oz+z*scale;
    g.fillStyle='#0c1518';g.fillRect(0,0,490,510);
    g.strokeStyle='#2b3c40';g.lineWidth=1;
    for(let x=-28;x<=28;x+=4){g.beginPath();g.moveTo(X(x),Z(-31));g.lineTo(X(x),Z(31));g.stroke();}
    for(let z=-28;z<=28;z+=4){g.beginPath();g.moveTo(X(-29),Z(z));g.lineTo(X(29),Z(z));g.stroke();}
    g.fillStyle='#405354';
    for(const w of park.walls)g.fillRect(X(w.x-w.w/2),Z(w.z-w.d/2),Math.max(1,w.w*scale),Math.max(1,w.d*scale));
    g.font='16px sans-serif';g.fillStyle='#cad4c9';g.textAlign='center';
    for(const [word,x,z] of [['北门',0,-26],['广播室',17,-19.4],['摩天轮',-21,-15],['镜屋',-19,3],['旋转木马',16,6],['售票亭',-5,25]])g.fillText(word,X(x),Z(z));
    const [,,,,x,z]=directions[state.stage];
    g.beginPath();g.arc(X(x),Z(z),7,0,Math.PI*2);g.fillStyle='#ec985d';g.fill();
    g.save();g.translate(X(player.x),Z(player.z));g.rotate(-player.yaw);
    g.fillStyle='#bffaf5';g.beginPath();g.moveTo(0,-9);g.lineTo(6,6);g.lineTo(-6,6);g.closePath();g.fill();g.restore();
    g.font='14px sans-serif';g.textAlign='left';g.fillStyle='#d6ddcf';g.fillText('青色：当前位置　橙色：目标　上方：北',20,499);
    openPanel('map','鹤湾游乐园','园区地图',surface,[['折起地图',()=>resume()]]);
  }
  function update(dt) {
    if(!player||!state)return;
    elapsed+=dt;
    if(gateStart!==null){
      park.gate.position.y=Math.min(3.14,(elapsed-gateStart)*2.55);
      if(elapsed-gateStart>=1.25)showEnding();
      return;
    }
    const xInput=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0)+stickX;
    const forward=(keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0)-stickY;
    const turn=(keys.has('ArrowLeft')?1:0)-(keys.has('ArrowRight')?1:0);
    const tilt=(keys.has('ArrowUp')?1:0)-(keys.has('ArrowDown')?1:0);
    player.yaw+=turn*2.1*dt;player.pitch=T.MathUtils.clamp(player.pitch+tilt*1.65*dt,-1.12,1.12);
    const length=Math.max(1,Math.hypot(xInput,forward));
    const moving=Math.hypot(xInput,forward)>.055;
    const wantsRun=keys.has('ShiftLeft')||keys.has('ShiftRight')||runningTouch;
    if(!wantsRun||!moving||player.stamina<=.005)player.run=false;
    else if(player.stamina>.12)player.run=true;
    player.stamina=T.MathUtils.clamp(player.stamina+dt*(player.run?-.142:.162),0,1);
    const speed=(player.run?6.06:3.23)*dt/length;
    const sx=Math.sin(player.yaw), cx=Math.cos(player.yaw);
    const prevX=player.x,prevZ=player.z;
    move(player,(xInput*cx-forward*sx)*speed,(-xInput*sx-forward*cx)*speed,.255);
    const walked=Math.hypot(player.x-prevX,player.z-prevZ)>.003;
    player.bob+=walked?dt*(player.run?15:10):0;
    const indoor=isMirror()||isOffice();
    if(walked&&elapsed>player.nextStep){
      player.nextStep=elapsed+(player.run?.29:.51);audio.step(player.run,indoor,Math.sin(player.bob)*.17);
    }
    camera.position.set(player.x,1.62+(walked?Math.sin(player.bob)*(player.run?.048:.024):0),player.z);
    camera.rotation.set(player.pitch,player.yaw,0,'YXZ');
    flashlight.position.copy(camera.position);cone.position.copy(camera.position);
    flashlight.position.y-=.15;
    const forwardVector=new T.Vector3(0,0,-1).applyEuler(camera.rotation);
    target.position.copy(camera.position).addScaledVector(forwardVector,15);
    flashlight.visible=player.light;cone.intensity=player.light?5.2:1.35;
    audio.mood(indoor,!!chase);
    if(state.power)park.ride.rotation.y+=dt*.34;
    else park.ride.rotation.y=0;
    park.motes.rotation.y=elapsed*.019;
    for(const haze of park.fogPlanes.children){
      haze.rotation.y=player.yaw;
      haze.position.y=.41+.095*Math.sin(elapsed*.44+haze.position.x);
    }
    for(let i=0;i<park.flicker.length;i++){
      park.flicker[i].intensity=41*(.93+.065*Math.sin(elapsed*11+i*5))*(Math.sin(elapsed*1.8+i*9)>.983?.52:1);
    }
    const ev=state.ghostEvent;
    if(ev&&elapsed>=ev.start){
      if(elapsed>=ev.end){ev.mesh.visible=false;state.ghostEvent=null;}
      else{
        ev.mesh.visible=true;
        const t=(elapsed-ev.start)/(ev.end-ev.start);
        aimMesh(ev.mesh,ev.x+ev.dx*t,ev.z,ev.mesh===park.mirrorChild?1.58:.74);
      }
    }
    if(state.stage===1&&!seen.has('glimpse')&&player.z<18&&player.z>12){
      seen.add('glimpse');state.followAt=elapsed+3;state.followUntil=elapsed+1.08;
      state.glance={x:-3,z:9,dir:5};audio.creak(-.86);
    }
    if(!chase&&(state.stage===1||state.stage===3)&&elapsed>=state.followAt){
      state.followAt=elapsed+14;
      const behind={x:player.x+sx*5.3+cx*.8,z:player.z+cx*5.3-sx*.8};
      if(!blocked(behind.x,behind.z,.3)&&clearLine(player.x,player.z,behind.x,behind.z,.18)){
        state.followUntil=elapsed+2.8;state.glance={...behind,dir:0};audio.whisper(stereo(behind.x,behind.z));
      }
    }
    if(!chase&&state.glance&&elapsed<state.followUntil){
      park.flashGhost.visible=true;
      aimMesh(park.flashGhost,state.glance.x+state.glance.dir*(1-(state.followUntil-elapsed)/1.08),state.glance.z,1.11);
    }else park.flashGhost.visible=false;
    if(elapsed>=ambienceAt){
      ambienceAt=elapsed+8+Math.random()*8;
      if(!chase)audio.creak(Math.random()*1.7-.85);
    }
    if(scareEvent!==null&&elapsed>=scareEvent){scareEvent=null;scare();}
    updateHunt(dt);
    $('stamina').style.width=(player.stamina*100)+'%';
    $('light-label').textContent=player.light?'手电开启':'手电关闭';
    $('zone').textContent=isMirror()?'镜屋':isOffice()?'广播室':player.z>16?'售票口':player.z<-25?'北门':player.x>7&&player.z>0?'旋转木马':player.x<-8&&player.z<-7?'摩天轮':'中央广场';
    $('caption').hidden=elapsed>=captionUntil;
    $('status').hidden=elapsed>=briefUntil||!state.danger;
    const visible=active&&gateStart===null?nearest():null;
    $('prompt').hidden=!visible;
    if(visible)$('prompt').querySelector('span').textContent=visible.label;
    const id=directions[state.stage][3];
    for(const prop of Object.values(park.interactables)){
      prop.beacon.visible=prop.id===id||prop.id==='doll'||prop.id==='memo';
      prop.beacon.rotation.y=elapsed*2.2;
      prop.beacon.position.y=prop.y+.40+Math.sin(elapsed*4)*.083;
    }
  }
  let lastFrame=performance.now();
  function frame(now){
    const dt=Math.min(.055,(now-lastFrame)/1000);lastFrame=now;
    if(active){update(dt);renderer.render(park.scene,camera);}
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  function look(dx,dy) {
    if(!active)return;
    player.yaw-=dx*.00242;player.pitch=T.MathUtils.clamp(player.pitch-dy*.00217,-1.12,1.12);
  }
  document.addEventListener('keydown',e=>{
    if(e.code==='Escape'){
      if(active)pauseToMenu();
      else if(currentPanel==='map'||currentPanel==='pause')resume(false);
      return;
    }
    if(!active)return;
    if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyM','KeyE','KeyF','ShiftLeft','ShiftRight'].includes(e.code))e.preventDefault();
    keys.add(e.code);
    if(e.repeat)return;
    if(e.code==='KeyE')interact();
    if(e.code==='KeyF')toggleLight();
    if(e.code==='KeyM')showMap();
  });
  document.addEventListener('keyup',e=>keys.delete(e.code));
  document.addEventListener('pointerlockchange',()=>{
    const locked=document.pointerLockElement===view;
    if(wasLocked&&!locked&&active)pauseToMenu();
    wasLocked=locked;
  });
  document.addEventListener('mousemove',e=>{
    if(document.pointerLockElement===view||mouseDragged)look(e.movementX,e.movementY);
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)pauseToMenu();});
  addEventListener('blur',()=>{keys.clear();runningTouch=false;});
  let lookId=null, px,py;
  sceneMount.addEventListener('pointerdown',e=>{
    if(!active)return;
    if(e.pointerType==='touch'){
      lookId=e.pointerId;px=e.clientX;py=e.clientY;sceneMount.setPointerCapture(e.pointerId);
    }else{
      mouseDragged=true;lockMouse();
    }
  });
  sceneMount.addEventListener('pointermove',e=>{
    if(lookId!==e.pointerId)return;
    look((e.clientX-px)*1.85,(e.clientY-py)*1.55);px=e.clientX;py=e.clientY;
  });
  for(const type of ['pointerup','pointercancel'])document.addEventListener(type,e=>{
    if(lookId===e.pointerId)lookId=null;mouseDragged=false;
  });
  const stick=$('stick');
  function stickMove(e){
    const r=stick.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2;
    const mag=Math.max(37,Math.hypot(dx,dy));
    stickX=dx/mag;stickY=dy/mag;
    stick.querySelector('span').style.transform='translate('+stickX*32+'px,'+stickY*32+'px)';
  }
  stick.addEventListener('pointerdown',e=>{stick.setPointerCapture(e.pointerId);stickMove(e);});
  stick.addEventListener('pointermove',e=>{if(stick.hasPointerCapture(e.pointerId))stickMove(e);});
  stick.addEventListener('lostpointercapture',()=>{stickX=stickY=0;stick.querySelector('span').style.transform='';});
  $('run').addEventListener('pointerdown',e=>{e.currentTarget.setPointerCapture(e.pointerId);runningTouch=true;});
  $('run').addEventListener('lostpointercapture',()=>{runningTouch=false;});
  $('start').addEventListener('click',()=>start());
  $('settings').addEventListener('click',options);
  $('pause').addEventListener('click',pauseToMenu);
  $('map-toggle').addEventListener('click',showMap);
  $('flash').addEventListener('click',toggleLight);
  $('action').addEventListener('click',interact);
})();


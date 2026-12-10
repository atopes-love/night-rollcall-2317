
'use strict';
window.makePark = function makePark() {
  const T = THREE;
  const scene = new T.Scene();
  scene.background = new T.Color(0x152226);
  scene.fog = new T.FogExp2(0x152226, .048);
  scene.add(new T.HemisphereLight(0xa9bbd2, 0x4d3429, 1.38));
  const moon = new T.DirectionalLight(0x97b7d4, 1.15);
  moon.position.set(-21, 26, -13);
  scene.add(moon);
  const walls = [], interactables = {}, flicker = [];
  const cube = new T.BoxGeometry(1, 1, 1);
  const cylinder = new T.CylinderGeometry(1, 1, 1, 12);
  const oval = new T.SphereGeometry(1, 10, 7);
  function ellipsoid(x,y,z,w,h,d,material,parent=scene,tilt=0) {
    const m=new T.Mesh(oval,material);
    m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.z=tilt;parent.add(m);
    return m;
  }
  let randomState = 51213;
  function random() {
    randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
    return randomState / 4294967296;
  }
  function surface(base, type, repeat = 1) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5200; i++) {
      g.fillStyle = i % 2 ? 'rgba(230,206,171,.09)' : 'rgba(0,0,0,.19)';
      g.fillRect(random() * 256, random() * 256, 1 + random()*4, 1 + random()*4);
    }
    if (type === 'wall') {
      g.lineWidth = 3; g.strokeStyle = '#18202388';
      for (let y = 0; y < 270; y += 32) {
        g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke();
        for (let x = (y % 64) * 2; x < 256; x += 64) {
          g.beginPath(); g.moveTo(x,y); g.lineTo(x,y+32); g.stroke();
        }
      }
    }
    for (let i = 0; i < 80; i++) {
      g.fillStyle = i % 2 ? '#37180830' : '#abc2bc10';
      g.fillRect(random()*256,random()*256,1+random()*18,type==='wall'?10+random()*80:1+random()*4);
    }
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.anisotropy = 4;
    return tex;
  }
  function mat(color, extra = {}) { return new T.MeshStandardMaterial({color, roughness:.9,...extra}); }
  const masonry = mat(0xffffff,{map:surface('#52554c','wall',2)});
  const backstage = mat(0xc0a595,{map:surface('#5e5750','wall',2)});
  const asphalt = mat(0xffffff,{map:surface('#363b39','ground',23),roughness:.76});
  const rust = mat(0xffffff,{map:surface('#674738','metal'),metalness:.32});
  const iron = mat(0x29383a,{metalness:.3});
  const teal = mat(0xffffff,{map:surface('#456160','metal'),metalness:.17});
  const red = mat(0xffffff,{map:surface('#82473a','metal'),metalness:.12});
  const gold = mat(0xe5ba88,{map:surface('#ac9574','wood')});
  const paper = mat(0xd8b991);
  const dark = mat(0x101a1d);
  const eye = mat(0xffbc6e,{emissive:0xb24c23,emissiveIntensity:1.5});
  const cyan = mat(0x9be4dd,{emissive:0x4b9691,emissiveIntensity:1.55});
  function box(x,y,z,w,h,d,material,parent=scene, angle=0) {
    const m = new T.Mesh(cube,material);
    m.position.set(x,y,z); m.scale.set(w,h,d); m.rotation.y=angle;
    parent.add(m); return m;
  }
  function column(x,y,z,r,h,material,parent=scene) {
    const m = new T.Mesh(cylinder,material);
    m.position.set(x,y,z); m.scale.set(r,h,r);
    parent.add(m); return m;
  }
  function beam(a,b,width,material,parent=scene) {
    const from=new T.Vector3(...a), to=new T.Vector3(...b);
    const m=box(0,0,0,width,from.distanceTo(to),width,material,parent);
    m.position.copy(from).lerp(to,.5);
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),to.sub(from).normalize());
    return m;
  }
  function wall(x,z,w,d,h=3.2,material=masonry) {
    walls.push({x,z,w,d}); return box(x,h/2,z,w,h,d,material);
  }
  function floor(x,z,w,d,material=iron) { return box(x,.016,z,w,.038,d,material); }
  function lamp(x,y,z,color,intensity=24,radius=14) {
    const l=new T.PointLight(color,intensity,radius,2);
    l.position.set(x,y,z); scene.add(l); return l;
  }
  function placard(label,x,y,z,w,h,rotation=0,color='#dec19a',bg='#242f2f') {
    const c=document.createElement('canvas'); c.width=512;c.height=128;
    const g=c.getContext('2d');
    g.fillStyle=bg;g.fillRect(0,0,512,128);
    g.strokeStyle=color;g.lineWidth=2;g.strokeRect(8,8,496,112);
    g.font='bold 54px "Microsoft YaHei", sans-serif';g.textAlign='center';g.textBaseline='middle';
    g.fillStyle=color;g.fillText(label,256,64,478);
    const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;
    const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tx,side:T.DoubleSide}));
    m.position.set(x,y,z);m.rotation.y=rotation;scene.add(m); return m;
  }
  function prop(id,label,x,z,y=1) {
    const beacon=new T.Mesh(new T.OctahedronGeometry(.115),cyan);
    beacon.position.set(x,y+.42,z);scene.add(beacon);
    interactables[id]={id,label,x,z,y,beacon};
  }
  const texLoader=new T.TextureLoader();
  function portrait(name,x,y,z,w,h,parent=scene) {
    const tx=texLoader.load(window.PARK_IMAGES?.[name] || 'assets/'+name+'.webp');
    tx.colorSpace=T.SRGBColorSpace;
    const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tx,side:T.DoubleSide,transparent:true,alphaTest:.1,depthWrite:true,fog:true}));
    m.position.set(x,y,z);parent.add(m);return m;
  }
  function streetLamp(x,z,broken = false) {
    column(x,2.3,z,.075,4.6,iron);
    box(x,.22,z,.45,.44,.45,rust);
    box(x+.48,4.53,z,1.17,.08,.12,rust);
    box(x+1,4.45,z,.47,.16,.38,iron);
    if (!broken) {
      box(x+1,4.35,z,.38,.045,.28,eye);
      flicker.push(lamp(x+1,4.2,z,0xffaa66,43,16));
    }
  }
  floor(0,0,95,95,asphalt);
  const paving=mat(0x4d514a,{map:surface('#dad6c5','ground',6)});
  floor(0,2,7,60,paving); floor(0,9,51,5,paving); floor(8,-15,22,4,paving);
  for(let i=0;i<12;i++) {
    const z=25-i*4.2;
    box(-3.58,.045,z,.12,.04,3.6,gold);box(3.58,.045,z,.12,.04,3.6,gold);
  }
  for(const [x,z] of [[-4,25],[5,17],[-4,10],[4,0],[-4,-13],[4,-23],[-23,15],[22,12]]) streetLamp(x,z,(x+z)%5===0);
  // Perimeter and numbered staff gate.
  wall(-29.5,0,.4,64,2.6,iron);wall(29.5,0,.4,64,2.6,iron);
  wall(0,31.7,59,.32,2.6,iron);wall(-17,-31.7,25,.32,2.6,iron);wall(17,-31.7,25,.32,2.6,iron);
  for(let x=-28;x<=28;x+=2.8) {
    box(x,1.55,31.48,.11,3.1,.1,rust);
    if(Math.abs(x)>4.5) box(x,1.55,-31.46,.11,3.1,.1,rust);
  }
  for(let z=-30;z<32;z+=2.8) {
    box(-29.27,1.55,z,.11,3.1,.12,rust); box(29.27,1.55,z,.11,3.1,.12,rust);
  }
  for(const x of [-4.2,4.2]){
    wall(x,-30,1.15,1.4,4,backstage);
    wall(x,26.5,.65,.85,4,rust);
  }
  box(0,4.25,26.5,9.3,.35,.54,iron);
  placard('鹤 湾 游 乐 园',0,3.25,26.92,6.7,1.07,0,'#e0b996');
  box(0,3.82,-30,9,.3,.75,iron);
  placard('北门 · 工作人员通道',0,3.2,-29.56,7.3,.7,0);
  const gate=new T.Group();scene.add(gate);
  for(let x=-3.55;x<4;x+=.31) box(x,1.28,-30,.08,2.65,.13,rust,gate);
  box(0,1.14,-30,7.25,.14,.24,rust,gate);
  wall(0,-30,7.3,.27,.04,iron);
  lamp(0,3.22,-29,0xa9d8cb,29,14);
  box(-.42,1.02,-28.9,.38,.35,.26,teal);
  prop('gate','操作北门验票机',-.42,-28.55,1.03);
  // Ticket kiosk, awning and roll-call clock.
  wall(-2.9,20.9,3.55,2.45,1.05,backstage);
  box(-2.9,1.09,20.9,3.78,.18,2.63,gold);
  for(const x of [-4.58,-1.24]) box(x,1.99,20.7,.13,2.06,.14,rust);
  box(-2.9,3.02,20.8,3.95,.24,2.95,teal);
  box(-2.9,2.03,19.8,3.4,1.73,.12,iron);
  placard('售 票 · 仍 在 营 业',-2.9,2.61,22.13,3.36,.52,0);
  box(-1.21,1.21,21.79,.33,.035,.18,red);
  lamp(-1.8,2.34,22.05,0xfaa56b,12,9);
  prop('ticket','拾起湿透的入园票',-.98,21.68,1.16);
  // Prize stalls and movable-looking obstacles create multiple loops in the plaza.
  for(const [x,z,tag] of [[-13,19,'落 环'],[10,22,'弹 珠'],[23,20,'赢一只兔子'],[24,1,'照片冲印']]){
    wall(x,z,4.2,2.3,1.06,teal);
    box(x,1.15,z,4.6,.18,2.63,rust);
    box(x,2.75,z,4.8,.25,2.9,red);
    box(x,1.95,z-.99,4.12,1.55,.14,iron);
    for(const dx of [-2,2]) box(x+dx,1.95,z+.95,.11,1.68,.11,rust);
    placard(tag,x,2.6,z+1.48,3.7,.49,0,'#d8bc96','#482e27');
  }
  for(const [x,z,w,d] of [[-1.9,12,2,1.7],[2.2,5,2,1.4],[-2.9,-5,2,2],[1.2,-17,2.1,1.4],[19,13,2,1.6],[7,15,2,1.4],[-10,-13,2.2,1.8],[3,-11,2.7,1.1]]){
    wall(x,z,w,d,.51,backstage);
    box(x,.51,z,w+.16,.1,d+.14,rust);
    for(let j=0;j<4;j++){
      const leaf=new T.Mesh(new T.IcosahedronGeometry(.55+random()*.3,0),mat(0x28352f));
      leaf.position.set(x+(random()-.5)*w,.51,z+(random()-.5)*d);scene.add(leaf);
    }
  }
  // Carousel and breaker.
  const carousel = new T.Group(); carousel.position.set(15,0,8); scene.add(carousel);
  const base=column(0,.24,0,5.38,.47,teal,carousel);
  base.material=mat(0x496966,{metalness:.28});
  column(0,1.8,0,.54,3.4,gold,carousel);
  column(0,3.44,0,5.14,.29,red,carousel);
  const canopy=new T.Mesh(new T.ConeGeometry(5.17,1.75,16),red);
  canopy.position.set(0,4.35,0);carousel.add(canopy);
  const ride=new T.Group();carousel.add(ride);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,x=Math.cos(a)*3.65,z=Math.sin(a)*3.65;
    const horse=new T.Group();
    horse.position.set(x,.04*Math.sin(i),z);
    horse.rotation.y=-a+Math.PI/2;
    ride.add(horse);
    const hide=i%3===0?teal:paper, tack=i%2?red:rust;
    column(x,1.73,z,.045,2.77,gold,ride);
    ellipsoid(0,1.24,0,.64,.26,.235,hide,horse);
    ellipsoid(.41,1.49,0,.198,.42,.14,hide,horse,-.39);
    ellipsoid(.63,1.79,0,.27,.16,.139,hide,horse,.16);
    ellipsoid(.81,1.73,0,.18,.10,.14,hide,horse,.27);
    ellipsoid(.49,1.93,-.083,.057,.12,.043,tack,horse,-.22);
    ellipsoid(.49,1.93,.083,.057,.12,.043,tack,horse,-.22);
    ellipsoid(.47,1.54,0,.077,.275,.14,tack,horse,-.34);
    ellipsoid(-.62,1.09,0,.085,.32,.087,tack,horse,-.44);
    ellipsoid(0,1.46,0,.26,.085,.254,tack,horse);
    for(const side of [-1,1]){
      ellipsoid(.68,1.82,side*.123,.043,.042,.016,iron,horse);
      beam([.38,1.18,side*.135],[.65,.91,side*.153],.11,hide,horse);
      beam([.65,.91,side*.153],[.50,.69,side*.153],.09,hide,horse);
      ellipsoid(.47,.65,side*.153,.11,.065,.074,tack,horse,.2);
      beam([-.37,1.17,side*.144],[-.48,.92,side*.151],.12,hide,horse);
      beam([-.48,.92,side*.151],[-.68,.76,side*.151],.085,hide,horse);
      ellipsoid(-.72,.73,side*.151,.11,.065,.074,tack,horse,.18);
    }
    const aa=a+.11;
    box(Math.cos(aa)*4.95,3.41,Math.sin(aa)*4.95,.19,.18,.19,i%2?eye:cyan,carousel);
  }
  for(const x of [12.6,17.4]) walls.push({x,z:8,w:2.1,d:3});
  column(0,3.6,0,.2,.2,eye,carousel);
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12;
    const x=Math.cos(a)*5.22,z=Math.sin(a)*5.22;
    box(x,3.33,z,.20,.29,.10,i%2?gold:rust,carousel,-a+Math.PI/2);
  }
  for(const [x,z] of [[10,12],[11,12.8],[19.9,11.7],[20.25,10.45]]){
    column(x,.44,z,.047,.82,rust);
    column(x,.85,z,.09,.11,gold);
    box(x,.055,z,.23,.09,.23,iron);
  }
  wall(8.7,7.5,.62,.72,1.32,teal);
  box(8.7,1.02,7.93,.45,.43,.12,red);
  box(8.71,1.03,8.02,.09,.24,.07,eye);
  beam([8.4,.16,7.88],[7.86,.082,7.99],.032,iron);
  beam([7.86,.082,7.99],[7.42,.071,7.39],.032,iron);
  placard('备用电源',8.7,.79,7.999,.42,.11,0,'#ddca9f','#272624');
  prop('switch','合上旋转木马的电闸',8.7,8.08,1.11);
  placard('旋 转 木 马',15,3.72,13.16,4.1,.68,0,'#efd0a1','#482c27');
  portrait('doll',0,1.02,3.58,.78,1.17,ride);
  // The Ferris wheel marks the western skyline.
  const fx=-20,fz=-16, fy=8.1;
  for(const side of [-1,1]){
    beam([fx+side*4.7,.04,fz+1.3],[fx,fy,fz+.7],.27,iron);
    beam([fx+side*4.7,.04,fz-1.3],[fx,fy,fz-.7],.27,rust);
  }
  for(const dz of [-.61,.61]){
    const rim=new T.Mesh(new T.TorusGeometry(7.05,.085,6,44),rust);
    rim.position.set(fx,fy,fz+dz);scene.add(rim);
    for(let j=0;j<12;j++){
      const a=Math.PI*j/6;
      const px=fx+7.05*Math.cos(a),py=fy+7.05*Math.sin(a);
      beam([fx,fy,fz+dz],[px,py,fz+dz],.057,iron);
      if(dz>0){
        box(px,py-.49,fz,.99,.62,.86,j%2?teal:red);
        box(px,py-.03,fz,1.14,.087,.99,iron);
        box(px,py,fz+.78,.16,.16,.13,eye);
      }
    }
  }
  wall(fx,fz,7,2.2,.6,rust);
  placard('摩天轮停运',fx,1.65,fz+2.4,3.5,.65,0);
  // Mirror maze. Entrances on the east edge and an opening on the north edge.
  floor(-16,3,19,18,teal);
  wall(-25.7,3,.45,18,3.3);
  wall(-16,12,19.5,.44,3.3);
  wall(-18.2,-6,15,.44,3.3);wall(-7.45,-6,2.8,.44,3.3);
  wall(-6,9.95,.44,4.1,3.3);wall(-6,-.75,.44,9.2,3.3);
  box(-16,3.36,3,20.1,.23,18.5,iron);
  box(-5.96,2.98,6.13,.46,.38,3.97,red);
  placard('镜 屋',-5.7,2.86,6.13,3.9,.75,Math.PI/2,'#a9d1cc','#263c40');
  for(const [x,z,w,d] of [[-12,8,.45,8],[-20,7,8,.45],[-15,-.2,7,.45],[-22.1,1.9,.4,5.3],[-15,-3.4,.42,4.6]]){
    wall(x,z,w,d,2.8,backstage);
    const pane=mat(0x527270,{metalness:.77,roughness:.27,emissive:0x182326,emissiveIntensity:.45});
    const long=w>d;
    box(x+(long?0:d*.5+.1),1.65,z+(long?d*.5+.015:0),long?w*.82:.07,1.61,long?.07:d*.83,pane);
  }
  lamp(-7.1,2.45,6.1,0x5cd0c8,17,10);
  lamp(-16,2.56,5.6,0x639bc0,22,13);
  lamp(-20.4,2.54,-2.2,0x9adcd0,27,12);
  lamp(-10,2.42,-4.65,0xa7c9bd,16,9);
  wall(-19.6,-1.5,1.25,.52,.81,red);
  box(-19.6,.86,-1.48,1.29,.06,.58,gold);
  box(-19.6,.9,-1.32,.41,.035,.27,paper);
  prop('list','拿起镜屋里的手写点名簿',-19.6,-.97,.89);
  const mirrorChild=portrait('child',-19.6,1.7,-2.15,.61,1.35);mirrorChild.visible=false;
  portrait('doll',-23.8,.51,9.8,.7,.98,scene);
  prop('doll','查看奖励台上的兔子',-23.7,9.45,.41);
  // Office, record shelves and service exit.
  floor(16,-16.6,19,17.3,backstage);
  wall(6.6,-16.6,.44,17.5,3.6,backstage);
  wall(25.5,-16.6,.44,17.5,3.6,backstage);
  wall(16.04,-25.4,19.2,.44,3.6,backstage);
  wall(9.4,-8,5.8,.44,3.6,backstage);wall(20.8,-8,9.7,.44,3.6,backstage);
  box(16,3.66,-16.7,19.5,.24,18.1,iron);
  placard('广 播 室 / 档 案',14.15,3.01,-7.735,4.2,.72,0);
  lamp(14.1,2.58,-8.1,0x83c9bf,21,11);lamp(19,2.78,-16,0xffaa79,17,14);
  lamp(14,2.79,-22.3,0xf6b586,28,13);
  for(const [x,z,w,d] of [[10.3,-13.5,5.7,.62],[20.2,-13.5,4.7,.62],[12.3,-17.7,7.1,.62],[22.4,-20,.8,6.5]]){
    wall(x,z,w,d,2.41,iron);
    for(let s=0;s<4;s++) box(x,.49+s*.53,z,w+.14,.065,d+.14,teal);
    for(let i=0;i<10;i++){
      const long=w>d;
      const dx=long?(random()-.5)*w:0,dz=long?0:(random()-.5)*d;
      box(x+dx,.64+Math.floor(random()*3)*.53,z+dz,long?.17:.55,.32,long?.54:.25,i%3?gold:paper);
    }
  }
  wall(14.4,-22.7,2.8,.92,1.01,rust);
  box(14.45,1.19,-22.5,.83,.32,.61,teal);
  box(14.45,1.224,-22.17,.59,.095,.028,eye);
  prop('radio','播放原始广播带',14.45,-22.03,1.17);
  box(19.5,1.02,-23.5,2.2,.13,.94,red);
  wall(19.5,-23.5,2.1,.87,.96,iron);
  box(19.5,1.12,-23.25,.51,.036,.32,paper);
  prop('memo','翻看闭园交接记录',19.5,-23.13,1.13);
  // Quiet, overgrown edges and wet pavement highlights.
  const twig=mat(0x393832), leaf=mat(0x283a35), puddle=new T.MeshBasicMaterial({color:0x799091,transparent:true,opacity:.16,depthWrite:false});
  for(let i=0;i<57;i++){
    const side=i%2?1:-1;
    const x=side*(26+random()*9),z=(random()-.5)*68,h=2.6+random()*5;
    column(x,h/2,z,.075+random()*.12,h,twig);
    beam([x,h*.54,z],[x+.7,h*.89,z-.65],.06,twig);
    beam([x,h*.62,z],[x-.69,h*.94,z+.38],.05,twig);
    const top=new T.Mesh(new T.IcosahedronGeometry(1.33,0),leaf);
    top.position.set(x,h,z);top.scale.set(1,.65+random(),1.02);scene.add(top);
  }
  const circle=new T.CircleGeometry(1,14);
  for(let i=0;i<67;i++){
    const x=(random()-.5)*55,z=(random()-.5)*58;
    const p=new T.Mesh(circle,puddle);p.rotation.x=-Math.PI/2;p.position.set(x,.054,z);
    p.scale.set(.3+random()*1.9,.14+random()*.65,1);scene.add(p);
  }
  const moonDisc=new T.Mesh(new T.SphereGeometry(1.28,18,12),new T.MeshBasicMaterial({color:0x9db0ad,fog:false}));
  moonDisc.position.set(-28,19,-48);scene.add(moonDisc);
  const fogCanvas=document.createElement('canvas');fogCanvas.width=fogCanvas.height=128;
  const fogCtx=fogCanvas.getContext('2d');
  const grad=fogCtx.createRadialGradient(64,64,1,64,64,63);
  grad.addColorStop(0,'rgba(178,197,192,.85)');
  grad.addColorStop(.43,'rgba(173,194,190,.31)');
  grad.addColorStop(1,'rgba(165,190,184,0)');
  fogCtx.fillStyle=grad;fogCtx.fillRect(0,0,128,128);
  const fogMap=new T.CanvasTexture(fogCanvas);
  fogMap.colorSpace=T.SRGBColorSpace;
  const fogPlanes=new T.Group();
  for(const [x,z,w,h] of [[0,13,15,1.44],[-10,13,15,1.29],[7,5,17,1.31],[-21,-13,17,1.38],[-2,-13,18,1.81],[4,-23,15,1.18],[8,19,12,1.09]]){
    const haze=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:fogMap,transparent:true,opacity:.16,depthWrite:false,side:T.DoubleSide}));
    haze.position.set(x,.5,z);fogPlanes.add(haze);
  }
  scene.add(fogPlanes);
  const skyDust=new Float32Array(480*3);
  for(let i=0;i<skyDust.length;i+=3){skyDust[i]=(random()-.5)*65;skyDust[i+1]=random()*6;skyDust[i+2]=(random()-.5)*65;}
  const specks=new T.BufferGeometry();specks.setAttribute('position',new T.BufferAttribute(skyDust,3));
  const motes=new T.Points(specks,new T.PointsMaterial({color:0x9eb9bb,size:.041,transparent:true,opacity:.42}));
  scene.add(motes);
  const ghost=portrait('shadow',0,1.08,0,1.34,2.18);
  const child=portrait('child',0,.75,0,.73,1.5);
  const flashGhost=portrait('shadow',0,1.08,0,1.36,2.18);
  ghost.visible=child.visible=flashGhost.visible=false;
  return {scene,walls,interactables,flicker,ride,ghost,child,flashGhost,mirrorChild,motes,gate,fogPlanes};
};


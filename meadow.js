/* Procedural illustrated snowfield, child and dog in the side clearings. */
window.makeMeadow = function makeMeadow(L, random = Math.random) {
  const rnd = typeof random === 'function' ? random : Math.random;
  const W = L.W, H = L.H, horizon = L.horizon;
  const off = 32;
  const surface = document.createElement('canvas');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  surface.width = Math.max(1, Math.ceil((W + off * 2) * dpr));
  surface.height = Math.max(1, Math.ceil((H + off * 2) * dpr));
  const sg = surface.getContext('2d');
  sg.setTransform(dpr, 0, 0, dpr, 0, 0);
  sg.translate(off, off);
  sg.lineCap = 'round'; sg.lineJoin = 'round';
  const wave = (x, a, b, c) => a + b * Math.sin(x / W * 4.3 + c) + b * .42 * Math.sin(x / W * 9.1 - c * 1.7);
  const bankA = x => horizon + H * .018 + wave(x,0,H*.014,.4);
  const bankB = x => horizon + H * .074 + wave(x,0,H*.022,2.2);
  const bankC = x => horizon + H * .17 + wave(x,0,H*.042,-1.4);
  const fillBank = (fn, top, bottomY, mid, bottomColor) => {
    sg.beginPath(); sg.moveTo(-off, H + off); sg.lineTo(-off, fn(-off));
    for (let x=-off; x<=W+off; x+=18) sg.lineTo(x, fn(x));
    sg.lineTo(W+off,H+off); sg.closePath();
    const g=sg.createLinearGradient(0,fn(W*.5),0,bottomY);g.addColorStop(0,top);g.addColorStop(.5,mid);g.addColorStop(1,bottomColor);sg.fillStyle=g;sg.fill();
    sg.strokeStyle='rgba(185,224,248,.30)';sg.lineWidth=1.2;sg.stroke();
  };
  fillBank(bankA,'#6386a8',H*.55,'#284b70','#0d2342');
  fillBank(bankB,'#466f94',H*.72,'#183a5b','#091a32');
  fillBank(bankC,'#345b82',H+off,'#102c4c','#051225');
  sg.globalCompositeOperation='lighter';
  const glow=sg.createRadialGradient(L.cx,L.base,0,L.cx,L.base,W*.46);glow.addColorStop(0,'rgba(255,208,126,.34)');glow.addColorStop(.42,'rgba(137,174,216,.10)');glow.addColorStop(1,'rgba(48,106,176,0)');sg.fillStyle=glow;sg.fillRect(-off,-off,W+off*2,H+off*2);
  const rim=sg.createLinearGradient(0,horizon,0,H);rim.addColorStop(0,'rgba(1,5,13,.30)');rim.addColorStop(.35,'rgba(1,5,13,0)');rim.addColorStop(1,'rgba(1,4,11,.45)');sg.fillStyle=rim;sg.fillRect(-off,-off,W+off*2,H+off*2);
  sg.globalCompositeOperation='source-over';
  // wind-carved blue seams and footprints in the open side clearings
  for(let i=0;i<18;i++){
    const x=rnd()*W,y=horizon+H*(.19+rnd()*.55),len=20+rnd()*90;
    sg.strokeStyle=`rgba(151,190,225,${.07+rnd()*.1})`;sg.lineWidth=.7+rnd()*1.4;sg.beginPath();sg.moveTo(x,y);sg.quadraticCurveTo(x+len*.5,y-3-rnd()*7,x+len,y-1-rnd()*5);sg.stroke();
  }
  const snow=[];for(let i=0;i<44;i++) snow.push({x:rnd()*W,y:rnd()*H,vy:8+rnd()*18,vx:-3+rnd()*6,r:.5+rnd()*1.5,a:.16+rnd()*.35,p:rnd()*Math.PI*2});
  function snowPass(ctx,time,reduced){ctx.save();ctx.globalCompositeOperation='lighter';for(const p of snow){const x=p.x+Math.sin(time*.45+p.p)*5;const y=(p.y+time*p.vy)%H;ctx.globalAlpha=p.a*(reduced?.55:1);ctx.fillStyle='#eef8ff';ctx.beginPath();ctx.arc(x,y,p.r,0,Math.PI*2);ctx.fill();}ctx.restore();}
  // Both figures follow the same oval in the snow; a phase lag lets the
  // dog lead into each turn while the child follows the actual tracks.
  const scale=Math.max(.57,Math.min(1.1,H/950,W/580));
  const omega=2*Math.PI/Math.max(17,W/52);
  function track(t){const a=t*omega+.57;return {x:W*(.5-.425*Math.cos(a)),y:L.base-H*.16+H*.022*Math.sin(a),dir:Math.sin(a)>=0?1:-1};}
  const dot=(g,x,y,rx,ry,color,angle=0)=>{g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,ry,angle,0,Math.PI*2);g.fill();};
  function line(g,points,color,width){g.strokeStyle=color;g.lineWidth=width;g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(...points[0]);for(let i=1;i<points.length;i++)g.lineTo(...points[i]);g.stroke();}
  function tracks(g,t,offset,dog){g.save();const interval=dog?.29:.39;for(let i=0;i<17;i++){const stamp=Math.floor((t+offset)/interval)-i,loc=track(stamp*interval),side=stamp%2===0?1:-1;g.globalAlpha=(1-i/17)*.44;dot(g,loc.x,loc.y+side*2*scale,dog?2.3*scale:3.7*scale,1.35*scale,'#142f4d',-.27*side);if(dog)dot(g,loc.x+3*loc.dir*scale,loc.y+side*2*scale-1,scale,scale*.7,'#142f4d');}g.restore();}
  function child(g,t){const loc=track(t),phase=t*8.1+.55,swing=Math.sin(phase),lift=Math.abs(Math.cos(phase))*3.7;
    dot(g,loc.x,loc.y,17*scale,3*scale,'rgba(47,74,107,.22)');g.save();g.translate(loc.x,loc.y);g.scale(loc.dir*scale,scale);g.translate(0,-lift);
    function leg(side,colour){const f=side*swing,kx=f*8,ky=-12-Math.max(0,-f)*4,fx=f*14-3,fy=-2-Math.max(0,-f)*9;line(g,[[-2,-23],[kx,ky],[fx,fy]],colour,5.4);line(g,[[fx-1,fy],[fx+4.8,fy+.3]],'#263447',4.5);}
    leg(-1,'#3b485d');line(g,[[-1,-38],[-6-swing*6,-29],[-3-swing*12,-32]],'#863c4a',5);leg(1,'#465b72');
    g.fillStyle='#bf5054';g.beginPath();g.moveTo(-6,-42);g.quadraticCurveTo(3,-46,8,-40);g.lineTo(9,-24);g.quadraticCurveTo(0,-20,-10,-24);g.closePath();g.fill();line(g,[[-8,-25],[7,-25]],'#e78c76',1.5);
    line(g,[[-2,-38],[-5+swing*8,-29],[3+swing*10,-32]],'#d26863',6);dot(g,3+swing*10,-32,3.2,2.9,'#edbc78');
    g.fillStyle='#e6bc78';g.beginPath();g.moveTo(0,-44);g.lineTo(-17,-40+Math.sin(phase)*1.8);g.lineTo(-15,-36);g.lineTo(1,-40);g.fill();dot(g,1,-42,7,2.5,'#f1d190');
    dot(g,3,-49,6.4,7.1,'#e3b59c');dot(g,8.6,-48.6,2.3,1.7,'#e3b59c');dot(g,6.7,-50,1,.95,'#30394b');dot(g,0,-52,6,6,'#795346');dot(g,2,-55,8,6.4,'#427790');line(g,[[-5,-52],[9,-53]],'#78acb7',3.4);dot(g,.6,-62,2.8,2.8,'#f4dba3');g.restore();}
  function dog(g,t){const loc=track(t+1.2),phase=t*9.4+.2,swing=Math.sin(phase),leap=Math.pow((Math.sin(phase)+1)/2,1.8)*5;
    dot(g,loc.x,loc.y,18*scale,3*scale,'rgba(47,74,107,.2)');g.save();g.translate(loc.x,loc.y-leap*scale);g.scale(loc.dir*scale,scale);
    for(const far of [1,0]){const coat=far?'#77513f':'#af7951',k=far?-swing:swing;line(g,[[-10,-11],[-11-k*6,-6],[-14-k*8,-1-Math.max(0,k)*4]],coat,3.3);line(g,[[9,-12],[11+k*5,-7],[12+k*7,-1-Math.max(0,-k)*4]],coat,3.1);}
    line(g,[[-12,-14],[-19,-17],[-23,-25+3*Math.sin(phase)]],'#c79667',4.3);dot(g,0,-14,15.5,7.7,'#b8865e',-.06);dot(g,9,-17,5,7,'#dcb48c');dot(g,15,-21,7.4,7.6,'#b78660');dot(g,12,-22,3.9,6.8,'#77513f',.23+swing*.18);dot(g,21,-19,4.8,3.7,'#ead2b3');dot(g,24.5,-20.5,1.7,1.4,'#3b3336');dot(g,18.5,-23,1.15,1.15,'#332d32');line(g,[[8,-19],[13,-15]],'#a33e48',2.5);g.restore();}
  return function draw(ctx,time,reduced=false){const t=reduced?0:time;ctx.save();ctx.drawImage(surface,-off,-off,W+off*2,H+off*2);tracks(ctx,t,1.2,true);tracks(ctx,t,0,false);if(track(t).y<track(t+1.2).y){child(ctx,t);dog(ctx,t);}else{dog(ctx,t);child(ctx,t);}snowPass(ctx,reduced?0:time,reduced);ctx.restore();};
};

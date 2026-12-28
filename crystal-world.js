/* The crystal diorama: world units are globe radii, +Y up, +Z towards eye.
   The host draws its own entrance/perimeter. No images are fetched here. */
window.makeCrystalWorld = function makeCrystalWorld(L, frameProvider) {
  const W=L.W,H=L.H,cx=W/2,cy=H*.5,R=Math.min(W*.455,H*.39),TAU=2*Math.PI;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), mix=(a,b,t)=>a+(b-a)*t, tween=(t)=>{t=clamp(t,0,1);return t*t*(3-2*t)};
  let seed=830159; const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const staticMesh=[],sleigh=[],flakes=[],hits=[]; let batch=staticMesh;
  let active=false,vis=0,pick=null,fly=0,album=null,orbit=0,clock=0;
  function face(vertices,color,edge){batch.push({v:vertices,color,edge});}
  const palette=(hex,n)=>{const rgb=parseInt(hex.slice(1),16);return `rgb(${[16,8,0].map(i=>Math.min(255,Math.round(((rgb>>i)&255)*n))).join(',')})`;};
  function prism(x,y,z,rx,rz,h,top,paint,N=8,angle=0){ // base y, tapered top radius ratio
    const bottom=[],upper=[];for(let i=0;i<N;i++){const a=i*TAU/N+angle;bottom.push([x+rx*Math.cos(a),y,z+rz*Math.sin(a)]);upper.push([x+rx*top*Math.cos(a),y+h,z+rz*top*Math.sin(a)]);}
    for(let i=0;i<N;i++){const j=(i+1)%N;face([bottom[i],bottom[j],upper[j],upper[i]],palette(paint,.83+.16*Math.cos(angle+(i+.5)*TAU/N+.8)));}if(top)face(upper,palette(paint,1.08));
  }
  function block(x,y,z,w,h,d,col){prism(x,y,z,w*.7071,d*.7071,h,1,col,4,Math.PI/4);}
  function ball(x,y,z,rx,ry,rz,col,N=8,M=5){const ring=(i,j)=>{const a=i*TAU/N,b=(j/M-.5)*Math.PI;return [x+rx*Math.cos(b)*Math.cos(a),y+ry*Math.sin(b),z+rz*Math.cos(b)*Math.sin(a)]};
    for(let j=0;j<M;j++)for(let i=0;i<N;i++){const a=(i+.5)*TAU/N,b=((j+.5)/M-.5)*Math.PI;face([ring(i,j),ring(i+1,j),ring(i+1,j+1),ring(i,j+1)],palette(col,.87+.13*(Math.sin(b)*.8+Math.cos(b)*Math.cos(a+.65)*.7)));}}
  function rod(a,b,r,col,N=5){const u=b.map((v,i)=>v-a[i]),len=Math.hypot(...u)||1;for(let i=0;i<3;i++)u[i]/=len;const az=Math.hypot(u[0],u[2]);const v=az?[u[2]/az,0,-u[0]/az]:[1,0,0],w=[u[1]*v[2],u[2]*v[0]-u[0]*v[2],-u[1]*v[0]];const p=(pos,j)=>pos.map((t,i)=>t+r*(v[i]*Math.cos(j*TAU/N)+w[i]*Math.sin(j*TAU/N)));for(let j=0;j<N;j++)face([p(a,j),p(a,j+1),p(b,j+1),p(b,j)],palette(col,.86+.12*Math.cos(j*TAU/N)));}
  // An island of stratified glacier ice supports the snowfield, not a flat backdrop.
  const ground=-.37;prism(0,-.52,0,.63,.60,.08,1.12,'#689cae',28);prism(0,-.44,0,.71,.68,.05,1.025,'#aacdd6',28);prism(0,-.39,0,.73,.70,.025,1.0,'#e4f2ef',32);
  for(let i=0;i<22;i++){const a=rand()*TAU,r=.3+rand()*.33;ball(Math.cos(a)*r,ground,Math.sin(a)*r,.06+rand()*.04,.014+rand()*.016,.055,'#e3efec',7,3);}
  // Palace: blue cut-ice masonry, gold-lit windows and capped crystalline spires.
  block(-.08,ground,-.14,.4,.25,.24,'#74b2c5');block(-.08,ground+.23,-.14,.44,.035,.27,'#dbf2f2');
  prism(-.08,ground+.25,-.14,.29,.19,.16,.12,'#96d4da',4,Math.PI/4);
  for(let i=0;i<4;i++){const x=-.24+i*.107;block(x,ground+.1,-.011,.042,.076,.012,'#ffe3a1');block(x,ground+.133,-.004,.05,.006,.014,'#7196a5');}
  const turrets=[[-.31,-.29,.38],[-.31,.008,.31],[.155,-.29,.45],[.155,.008,.33],[-.085,-.19,.52]];
  for(const [x,z,h] of turrets){prism(x,ground,z,.074,.074,h,.92,'#87c8d7');prism(x,ground+h-.015,z,.084,.084,.035,1,'#d4eeee');prism(x,ground+h+.02,z,.091,.091,.15,.02,'#79b9ca');ball(x,ground+h+.18,z,.014,.019,.014,'#f8d99d',6,3);block(x,ground+h*.67,z+.068,.028,.056,.008,'#fff0b4');}
  for(let i=0;i<10;i++){const a=i*.46+1.9,r=.49+rand()*.13,x=r*Math.cos(a),z=r*Math.sin(a),h=.12+rand()*.14;for(let j=0;j<3;j++){prism(x,ground+j*h*.25,z,.085*(1-j*.21),.085*(1-j*.21),h*.65,.02,'#397c78',7,a);prism(x,ground+j*h*.25+h*.14,z,.067*(1-j*.21),.067*(1-j*.21),h*.50,.015,'#c0dfda',7,a);}}
  // Snowman: three snowballs, stovepipe, scarf, carrot, pebble face and twigs.
  const X=-.40,Z=.27;ball(X,ground+.085,Z,.10,.092,.10,'#edf4ef');ball(X,ground+.212,Z,.073,.074,.073,'#f2f7f2');ball(X,ground+.311,Z,.057,.056,.057,'#f8faf3');prism(X,ground+.352,Z,.069,.068,.012,1,'#243e50');prism(X,ground+.364,Z,.045,.045,.065,.90,'#344e61');prism(X,ground+.365,Z,.047,.047,.012,1,'#bc6162');prism(X,ground+.26,Z,.066,.065,.018,1,'#a94e50');block(X+.035,ground+.20,Z+.061,.022,.066,.014,'#bf5253');
  for(const dx of [-.019,.019])ball(X+dx,ground+.324,Z+.052,.005,.006,.005,'#243847',5,3);
  rod([X,ground+.307,Z+.050],[X+.004,ground+.303,Z+.093],.009,'#df8f4a');for(const side of [-1,1]){rod([X+side*.06,ground+.23,Z],[X+side*.14,ground+.28,Z+.013],.006,'#765440');rod([X+side*.115,ground+.266,Z+.009],[X+side*.128,ground+.292,Z+.01],.004,'#765440');}
  // A waving child in a bell-shaped coat, striped pom-pom hat and mittens.
  const K=.31,J=.34;for(const s of [-1,1]){rod([K+.022*s,ground+.014,J],[K+.019*s,ground+.109,J],.015,'#3b5264');ball(K+.022*s,ground+.013,J+.012,.023,.018,.032,'#48383b',7,4);}prism(K,ground+.08,J,.063,.044,.105,.65,'#c77a3f',9);ball(K,ground+.213,J,.044,.051,.044,'#f3c4a0');prism(K,ground+.24,J,.052,.05,.018,.96,'#365c73');ball(K,ground+.26,J,.045,.036,.044,'#5c9aa8');ball(K,ground+.299,J,.014,.014,.014,'#f9efd7',6,4);rod([K-.031,ground+.16,J],[K-.074,ground+.19,J],.018,'#c77a3f');rod([K+.033,ground+.16,J],[K+.074,ground+.24,J],.016,'#c77a3f');ball(K+.075,ground+.246,J,.016,.018,.017,'#ac514b');
  // Flying sleigh rig in its own moving coordinate system. Santa and harness
  // are volumes and connected 3D rods; all turn with the camera.
  batch=sleigh;
  const crimson='#ad3c46',cream='#fff4df',gold='#d7af67';
  block(-.19,0,0,.21,.043,.112,crimson);block(-.285,.023,0,.025,.10,.12,crimson);
  for(const s of [-1,1]){const z=s*.059;rod([-.31,-.028,z],[-.065,-.028,z],.005,gold);rod([-.065,-.028,z],[-.036,-.014,z],.005,gold);rod([-.036,-.014,z],[-.031,.006,z],.005,gold);rod([-.245,-.025,z],[-.23,.006,z],.005,gold);rod([-.12,-.025,z],[-.12,.006,z],.005,gold);rod([-.29,.082,z],[-.17,.047,z],.009,crimson);}
  ball(-.21,.088,0,.054,.069,.045,crimson);ball(-.21,.17,0,.036,.037,.036,'#ecc3a2');ball(-.184,.152,.005,.025,.033,.035,cream);prism(-.209,.193,0,.043,.041,.015,1,cream,9);prism(-.209,.205,0,.04,.041,.058,.035,crimson,9);ball(-.21,.264,0,.012,.013,.012,cream,6,4);rod([-.184,.114,.031],[-.128,.117,.057],.014,crimson);ball(-.123,.118,.058,.012,.01,.012,cream,6,3);ball(-.274,.089,0,.05,.061,.048,'#9b7851');
  for(const z of [-.075,.075]){const x=.16;ball(x,.077,z,.091,.045,.036,'#986540',9,5);rod([x+.059,.09,z],[x+.09,.154,z],.022,'#a8764d');ball(x+.103,.166,z,.04,.026,.024,'#a97950',8,4);ball(x+.136,.16,z,.014,.014,.014,'#bd4c4b',6,4);for(const side of [-1,1]){for(const end of [-1,1]){const a=[x+end*.052,.061,z+side*.018],b=[a[0]+end*.025,.009,a[2]],d=[b[0]-end*.019,-.021,b[2]+side*.007];rod(a,b,.008,'#77533c');rod(b,d,.006,'#604331');}const a=[x+.091,.182,z+side*.014],b=[x+.072,.235,z+side*.031];rod(a,b,.005,'#b28e60');rod(b,[x+.048,.26,z+side*.04],.004,'#b28e60');rod(b,[x+.09,.264,z+side*.035],.004,'#b28e60');}rod([-.122,.116,.04],[x+.075,.115,z],.0025,gold);}
  batch=staticMesh;
  for(let i=0;i<96;i++)flakes.push([rand()*TAU,Math.sqrt(rand())*.86,rand(),.002+rand()*.0045]);
  const stars=Array.from({length:42},()=>[rand()*TAU,.12+rand()*.63,rand()*.7+.3,rand()*TAU]);
  const palaceGlow=turrets.map(([x,z,h])=>[x,ground+h+.18,z,.12,.24]);
  palaceGlow.push([-.08,ground+.31,-.08,.24,.16],[-.08,ground+.14,-.012,.14,.12]);
  const bounds={cx,cy,radius:R};
  const img=id=>(typeof frameProvider==='function'?frameProvider():frameProvider)?.get?.(id)||album?.get?.(id);
  const ink=['#ebc887','#a4e0db','#bcd6ee','#ddba99','#b5d7c4','#c4c4e8','#d7b7cd','#c6e2e5'];
  function poly(ctx,pts,col){ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.fillStyle=col;ctx.fill();}
  function draw(ctx,time,dt,reduced,yaw=0){
    dt=clamp(dt||0,0,.1);vis=clamp(vis+(active?1:-1)*(reduced?1:dt/.35),0,1);if(!vis)return;
    if(!reduced){clock+=dt;orbit+=dt*.13;}fly=clamp(fly+(pick===null?-1:1)*(reduced?1:dt/.42),0,1);
    const co=Math.cos(yaw),si=Math.sin(yaw),radius=R*(.94+.06*tween(vis)),pitch=.16,sc=Math.sin(pitch),cc=Math.cos(pitch);
    function P(v){const x=v[0]*co+v[2]*si,z=v[2]*co-v[0]*si,depth=z*cc+v[1]*sc,k=3.7/(3.7-depth);return [cx+x*radius*k,cy-(v[1]*cc-z*sc)*radius*k,depth];}
    const cmds=[];const add=(v,color,edge)=>{const pts=v.map(P);cmds.push({pts,color,edge,z:pts.reduce((a,p)=>a+p[2],0)/pts.length});};
    for(const f of staticMesh)add(f.v,f.color,f.edge);
    const flight=clock*.35, sx=Math.sin(flight)*.30,sy=.39+.04*Math.sin(flight*1.7),sz=-.03+.13*Math.cos(flight),turn=Math.cos(flight)*.38;
    const ct=Math.cos(turn),st=Math.sin(turn);for(const f of sleigh)add(f.v.map(([x,y,z])=>[sx+ct*x+st*z,sy+y,sz+ct*z-st*x]),f.color,f.edge);
    for(const f of flakes){const a=f[0]+clock*.06,y=.77-((f[2]+clock*.065)%1)*1.29;const p=P([Math.cos(a)*f[1],y,Math.sin(a)*f[1]]);cmds.push({dot:p,r:Math.max(.55,radius*f[3]),z:p[2]});}
    const positions=[];for(let id=0;id<8;id++){
      const a=id*TAU/8+orbit,center=[Math.cos(a)*.77,.025+Math.sin(id*2.31)*.21,Math.sin(a)*.77];
      const w=.122,h=.143; // tangential thickness, lightly turned toward viewer for readability
      const relative=a-yaw;const angle=-yaw+.51*Math.cos(relative);const ux=Math.cos(angle),uz=Math.sin(angle);
      const V=(dx,dy,dz=0)=>[center[0]+ux*dx-uz*dz,center[1]+dy,center[2]+uz*dx+ux*dz];
      const quad=(z)=>[V(-w,h,z),V(w,h,z),V(w,-h,z),V(-w,-h,z)].map(P);
      const p=P(center),front=quad(.01),back=quad(-.016);positions.push({id,x:p[0],y:p[1],depth:p[2],quad:front});
      if(id===pick)continue;for(let i=0;i<4;i++){const j=(i+1)%4;cmds.push({pts:[back[i],back[j],front[j],front[i]],color:i%2?'#775639':'#aa8556',z:p[2]-.01});}
      cmds.push({id,pts:front,z:p[2]+.013});
    }
    hits.splice(0,hits.length,...positions.sort((a,b)=>b.depth-a.depth));
    ctx.save();ctx.globalAlpha*=tween(vis);ctx.save();ctx.beginPath();ctx.arc(cx,cy,radius,0,TAU);ctx.clip();
    const sky=ctx.createLinearGradient(0,cy-radius,0,cy+radius);sky.addColorStop(0,'#102b45');sky.addColorStop(.47,'#407389');sky.addColorStop(1,'#b1cfd4');ctx.fillStyle=sky;ctx.fillRect(cx-radius,cy-radius,2*radius,2*radius);
    // Northern light, soft snow-atmosphere depth and a small moonlit star field.
    ctx.save();ctx.globalCompositeOperation='lighter';
    let glow=ctx.createRadialGradient(cx-radius*.26,cy-radius*.37,0,cx-radius*.26,cy-radius*.37,radius*1.02);
    glow.addColorStop(0,'rgba(148,236,218,.22)');glow.addColorStop(.45,'rgba(104,196,215,.08)');glow.addColorStop(1,'rgba(74,151,207,0)');ctx.fillStyle=glow;ctx.fillRect(cx-radius,cy-radius,2*radius,2*radius);
    glow=ctx.createRadialGradient(cx+radius*.35,cy-radius*.2,0,cx+radius*.35,cy-radius*.2,radius*.8);
    glow.addColorStop(0,'rgba(201,168,255,.14)');glow.addColorStop(.5,'rgba(129,110,210,.06)');glow.addColorStop(1,'rgba(99,86,193,0)');ctx.fillStyle=glow;ctx.fillRect(cx-radius,cy-radius,2*radius,2*radius);
    glow=ctx.createRadialGradient(cx,cy+radius*.16,0,cx,cy+radius*.16,radius*.64);
    glow.addColorStop(0,'rgba(255,222,162,.2)');glow.addColorStop(.55,'rgba(255,215,145,.06)');glow.addColorStop(1,'rgba(255,204,125,0)');ctx.fillStyle=glow;ctx.fillRect(cx-radius,cy-radius,2*radius,2*radius);
    for(const st of stars){const xx=cx+Math.cos(st[0])*radius*st[2],yy=cy-radius*.82+st[1]*radius*1.05;ctx.globalAlpha=.25+.45*(.5+.5*Math.sin(time*.65+st[3]));ctx.fillStyle='#dff8ff';ctx.beginPath();ctx.arc(xx,yy,.7+st[1]*1.6,0,TAU);ctx.fill();}
    ctx.restore();
    cmds.sort((a,b)=>a.z-b.z);for(const c of cmds){if(c.dot){ctx.fillStyle='#ebf8f7';ctx.beginPath();ctx.arc(c.dot[0],c.dot[1],c.r,0,TAU);ctx.fill();}else if(c.id!=null)cardFace(ctx,c.pts,c.id);else{poly(ctx,c.pts,c.color);}}
    // Lantern glow on the ice palace spires and the sleigh's little comet trail.
    ctx.save();ctx.globalCompositeOperation='lighter';
    for(const [gx,gy,gz,gr,ga] of palaceGlow){const q=P([gx,gy,gz]),rg=ctx.createRadialGradient(q[0],q[1],0,q[0],q[1],radius*gr);rg.addColorStop(0,`rgba(255,227,160,${ga})`);rg.addColorStop(.38,`rgba(255,192,112,${ga*.42})`);rg.addColorStop(1,'rgba(255,170,90,0)');ctx.fillStyle=rg;ctx.beginPath();ctx.arc(q[0],q[1],radius*gr,0,TAU);ctx.fill();}
    for(let i=0;i<11;i++){const tt=clock*.35-i*.055,q=P([Math.sin(tt)*.30-i*.022,.39+.04*Math.sin(tt*1.7)-i*.018,-.05+.13*Math.cos(tt)-i*.008]);ctx.globalAlpha*=.46-i*.026;ctx.fillStyle=i%3?'#ffe4a3':'#c6f1ff';ctx.beginPath();ctx.arc(q[0],q[1],Math.max(.65,radius*.0048*(1-i*.055)),0,TAU);ctx.fill();}
    ctx.restore();
    const glass=ctx.createRadialGradient(cx-radius*.22,cy-radius*.27,.05*radius,cx,cy,radius);glass.addColorStop(0,'rgba(157,224,239,0)');glass.addColorStop(.78,'rgba(157,224,239,.015)');glass.addColorStop(.965,'rgba(186,238,250,.19)');glass.addColorStop(1,'rgba(213,250,255,.55)');ctx.fillStyle=glass;ctx.fillRect(cx-radius,cy-radius,2*radius,2*radius);ctx.restore();
    ctx.strokeStyle='rgba(208,251,255,.84)';ctx.lineWidth=Math.max(1,radius*.008);ctx.beginPath();ctx.arc(cx,cy,radius,0,TAU);ctx.stroke();ctx.strokeStyle='rgba(255,255,245,.50)';ctx.lineWidth=radius*.013;ctx.beginPath();ctx.arc(cx,cy,.973*radius,3.8,4.48);ctx.stroke();ctx.lineWidth=radius*.004;ctx.beginPath();ctx.arc(cx,cy,1.022*radius,0,TAU);ctx.stroke();
    drawBase(ctx,radius,time);
    if(pick!==null){const f=positions.find(o=>o.id===pick),u=tween(fly),size=Math.min(radius*.88,W*.27),target=[[cx-size,cy-size*1.16],[cx+size,cy-size*1.16],[cx+size,cy+size*1.16],[cx-size,cy+size*1.16]];ctx.fillStyle=`rgba(3,14,24,${.42*u})`;ctx.fillRect(0,0,W,H);const pts=f.quad.map((p,i)=>{const dx=target[i][0]-cx,dy=target[i][1]-cy,ang=u*.018;return [mix(p[0],cx+dx*Math.cos(ang)-dy*Math.sin(ang),u),mix(p[1],cy+dx*Math.sin(ang)+dy*Math.cos(ang),u)-Math.sin(u*Math.PI)*radius*.16];});polaroid(ctx,pts,pick);}
    ctx.restore();
  }
  function drawBase(ctx,radius,time){
    const by=cy+radius*.915;
    ctx.save();
    ctx.fillStyle='rgba(2,8,16,.55)';
    ctx.beginPath();ctx.ellipse(cx,by+radius*.13,radius*.82,radius*.16,0,0,TAU);ctx.fill();
    const g=ctx.createLinearGradient(0,by-radius*.1,0,by+radius*.18);
    g.addColorStop(0,'#8a7d6b');g.addColorStop(.12,'#f0d9ab');g.addColorStop(.36,'#a27d4f');g.addColorStop(.64,'#4a3425');g.addColorStop(.88,'#9c7b50');g.addColorStop(1,'#2c211b');
    ctx.fillStyle=g;
    ctx.beginPath();ctx.ellipse(cx,by,radius*.72,radius*.115,0,0,TAU);ctx.fill();
    ctx.beginPath();ctx.ellipse(cx,by+radius*.07,radius*.68,radius*.12,0,0,TAU);ctx.fill();
    ctx.strokeStyle='rgba(255,232,180,.72)';ctx.lineWidth=Math.max(1,radius*.008);ctx.beginPath();ctx.ellipse(cx,by-radius*.006,radius*.72,radius*.115,0,Math.PI*1.04,Math.PI*1.96);ctx.stroke();
    ctx.strokeStyle='rgba(65,44,29,.58)';ctx.lineWidth=radius*.012;ctx.beginPath();ctx.ellipse(cx,by+radius*.07,radius*.66,radius*.112,0,.08,Math.PI-.08);ctx.stroke();
    ctx.fillStyle='rgba(255,230,177,.72)';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`italic ${radius*.095}px Georgia`;ctx.fillText('Noël',cx,by+radius*.073);
    for(let i=0;i<14;i++){const a=i*TAU/14+.2;ctx.fillStyle=i%2?'rgba(255,225,163,.6)':'rgba(213,171,108,.45)';ctx.beginPath();ctx.arc(cx+Math.cos(a)*radius*.62,by+radius*.044+Math.sin(a)*radius*.07,Math.max(.8,radius*.006),0,TAU);ctx.fill();}
    ctx.restore();
  }
  // Polaroid print for the frame that has been flung to the viewer.
  function polaroid(ctx,q,id){
    ctx.save();ctx.shadowColor='rgba(0,0,0,.55)';ctx.shadowBlur=35;ctx.shadowOffsetY=16;poly(ctx,q,'#fff9ea');ctx.restore();
    ctx.save();ctx.transform(q[1][0]-q[0][0],q[1][1]-q[0][1],q[3][0]-q[0][0],q[3][1]-q[0][1],q[0][0],q[0][1]);
    const paper=ctx.createLinearGradient(0,0,1,1);paper.addColorStop(0,'#fffdf5');paper.addColorStop(.5,'#f7eedb');paper.addColorStop(1,'#e7d7bd');ctx.fillStyle=paper;ctx.fillRect(.014,.012,.972,.976);
    ctx.strokeStyle='rgba(255,255,255,.82)';ctx.lineWidth=.006;ctx.strokeRect(.027,.025,.946,.948);
    ctx.fillStyle='#182d36';ctx.fillRect(.072,.06,.856,.698);
    const pic=img(id);if(pic){ctx.drawImage(pic,.082,.07,.836,.678);}
    else{const bg=ctx.createLinearGradient(.08,.07,.92,.75);bg.addColorStop(0,'#316773');bg.addColorStop(1,'#173845');ctx.fillStyle=bg;ctx.fillRect(.082,.07,.836,.678);ctx.fillStyle='#f2d69a';ctx.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4-Math.PI/2,rr=i%2?.065:.145;ctx.lineTo(.5+Math.cos(a)*rr,.412+Math.sin(a)*rr);}ctx.closePath();ctx.fill();ctx.fillStyle='rgba(255,246,217,.88)';ctx.font='.042px Georgia';ctx.textAlign='center';ctx.fillText('在树外轻点相框，放入一张照片',.5,.64);}
    ctx.fillStyle='#64513c';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='italic .082px Georgia';ctx.fillText('Noël  ·  0'+(id+1),.5,.855);
    ctx.fillStyle='#a28e75';ctx.font='.035px Georgia';ctx.fillText('a little wish, a little light',.5,.923);
    ctx.fillStyle='#c3b093';ctx.fillRect(.43,.892,.14,.004);
    ctx.restore();
  }
  // Projected face and its actual picture share the same screen parallelogram.
  function cardFace(ctx,q,id){poly(ctx,q,'#bd965e');ctx.save();ctx.transform(q[1][0]-q[0][0],q[1][1]-q[0][1],q[3][0]-q[0][0],q[3][1]-q[0][1],q[0][0],q[0][1]);ctx.fillStyle='#fff1ce';ctx.fillRect(.018,.016,.964,.962);ctx.fillStyle='#32565c';ctx.fillRect(.055,.048,.89,.792);const pic=img(id);if(pic)ctx.drawImage(pic,.062,.055,.876,.775);else{ctx.fillStyle=ink[id];ctx.beginPath();ctx.moveTo(.5,.19);ctx.lineTo(.524,.39);ctx.lineTo(.68,.437);ctx.lineTo(.524,.463);ctx.lineTo(.5,.66);ctx.lineTo(.476,.463);ctx.lineTo(.32,.437);ctx.lineTo(.476,.39);ctx.closePath();ctx.fill();}ctx.fillStyle='#886641';ctx.textAlign='center';ctx.font='0.070px Georgia';ctx.fillText('N O Ë L   /   0'+(id+1),.5,.928);ctx.restore();}
  function contains(x,y,quad){let sign=0;for(let i=0;i<4;i++){const a=quad[i],b=quad[(i+1)%4],cross=(b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]);if(!cross)continue;if(sign&&Math.sign(cross)!==sign)return false;sign=Math.sign(cross);}return true;}
  return {enter(){active=true;},exit(){active=false;pick=null;fly=0;},isInside:()=>active,draw,hit(x,y){if(!active||pick!==null||Math.hypot(x-cx,y-cy)>R)return null;return hits.find(o=>contains(x,y,o.quad))?.id??null;},select(id){if(active&&Number.isInteger(id)&&id>=0&&id<8){if(pick===id){pick=null;}else pick=id;fly=0;}},closePhoto(){pick=null;fly=0;},selected:()=>pick,frames:()=>hits.map(({quad,...p})=>p),setPhotos(map){album=map;},bounds};
};

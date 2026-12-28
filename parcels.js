/* Art-directed 3D present pile. Orbit owns the depth-sorted wrapping faces;
   this module adds soft, restrained light around the present clusters. */
window.makeParcels = function makeParcels(L, random) {
  const tau=Math.PI*2, presents=[], polygons=[];
  function face(v,color,rim,edge){polygons.push([v,color,rim,edge]);}
  const palette=[['#9d1f2b','#e7b8a5','#f8db92'],['#15533f','#a9d5b7','#f6d687'],['#b1832e','#f2dfb2','#fff0be'],['#2c4e77','#abc9e6','#eedda0'],['#693356','#d3adc1','#f4d896'],['#e4d8bf','#fff3dc','#cfa24b'],['#7a2f28','#d6a286','#f5d181']];
  function box(x,y,z,w,h,d,rot,pal,hero=false,stack=0){
    const narrow=L.W<640;
    const sc=narrow?.50:.66;
    w*=sc; h*=sc; d*=sc;
    x*=narrow?.62:.88; z*=narrow?.68:.86;
    y=1.018+(y-1.018)*(narrow?.61:.66);
    const c=Math.cos(rot),s=Math.sin(rot), p=(u,v,q)=>[x+u*c+q*s,y+v,z-u*s+q*c], col=palette[pal%palette.length];
    const top='#'+col[1].slice(1), front=col[0], rim=col[2];
    const V=[p(-w/2,-h,-d/2),p(w/2,-h,-d/2),p(w/2,-h,d/2),p(-w/2,-h,d/2),p(-w/2,0,-d/2),p(w/2,0,-d/2),p(w/2,0,d/2),p(-w/2,0,d/2)];
    face([V[0],V[1],V[5],V[4]],front,false,hero?'rgba(255,244,190,.55)':undefined);
    face([V[1],V[2],V[6],V[5],],col[1],false);
    face([V[0],V[3],V[2],V[1]],top,false);
    face([V[3],V[0],V[4],V[7]],col[0],false);
    face([V[2],V[3],V[7],V[6]],front,false);
    // Cross ribbon on the top and front face.
    const rw=hero?w*.105:w*.13, dw=hero?d*.105:d*.14;
    face([p(-rw/2,-h-.001,-d/2),p(rw/2,-h-.001,-d/2),p(rw/2,-h-.001,d/2),p(-rw/2,-h-.001,d/2)],rim,false);
    face([p(-w/2,-h-.001,-dw/2),p(w/2,-h-.001,-dw/2),p(w/2,-h-.001,dw/2),p(-w/2,-h-.001,dw/2)],rim,false);
    face([p(-rw/2,-h,-d/2-.001),p(rw/2,-h,-d/2-.001),p(rw/2,0,-d/2-.001),p(-rw/2,0,-d/2-.001)],rim,false);
    face([p(-rw/2,-h,d/2+.001),p(rw/2,-h,d/2+.001),p(rw/2,0,d/2+.001),p(-rw/2,0,d/2+.001)],rim,false);
    // Bow: two sculpted loops and two tails.
    const by=-h-.014, bw=hero?w*.18:w*.13;
    face([p(-bw,by,-.008),p(-.012,by-.012,-.008),p(-.012,by+.012,-.008),p(-bw*.72,by+.025,-.008)],rim,false);
    face([p(bw,by,.008),p(.012,by-.012,.008),p(.012,by+.012,.008),p(bw*.72,by+.025,.008)],rim,false);
    // Slightly overhanging lid, narrow foil piping and a folded bow knot.
    for(const sign of [-1,1]){const z=sign*(d/2+.0016);face([p(-w*.515,-h,z),p(w*.515,-h,z),p(w*.515,-h*.84,z),p(-w*.515,-h*.84,z)],top);face([p(-w*.515,-h*.86,z),p(w*.515,-h*.86,z),p(w*.515,-h*.84,z),p(-w*.515,-h*.84,z)],rim);}
    face([p(-bw*.18,by-.007,0),p(bw*.16,by-.008,0),p(bw*.22,by+.009,.01),p(-bw*.2,by+.01,.01)],top,true);
    if(hero){const z=d*.5+.002;for(let i=0;i<6;i++)for(let j=0;j<2;j++){const u=w*((i+.5)/6-.5),v=-h*(.30+j*.31),e=w*.014;face([p(u,v-e*1.6,z),p(u+e,v,z),p(u,v+e*1.6,z),p(u-e,v,z)],'#ffe3a2');}
      face([p(.045,-h*.81,z+.002),p(.089,-h*.74,z+.002),p(.082,-h*.52,z+.002),p(.037,-h*.6,z+.002)],'#f7e4bc',true);}
    presents.push({x,y,z,w,h,d,hero,stack,pal});
  }
  // Footprint boxes form three imperfect little heaps; a few parcels
  // tucked behind and above their neighbours make the pile feel collected.
  const clusters=[
    [-.34,1.01,.19,.18,.10,.14,0,2,0],[-.18,1.02,.24,.15,.09,.12,.25,4,0],[.02,1.025,.28,.19,.12,.15,-.12,1,1],[.21,1.015,.22,.16,.10,.13,.18,0,0],[.38,1.02,.19,.17,.11,.15,-.2,3,0],
    [-.48,1.005,-.02,.20,.13,.16,.12,5,0],[.48,1.008,-.01,.21,.12,.16,-.14,2,0],[-.12,.98,.02,.13,.08,.11,-.32,1,1],[.15,.985,.04,.12,.075,.1,.28,4,1],
    // nine smaller wrapping shapes add the clustered, plentiful tree-base feel
    [-.42,.996,.105,.105,.068,.082,-.25,1,0],[-.31,.99,-.13,.09,.06,.075,.18,4,0],[-.22,.975,.29,.10,.065,.085,-.12,0,1],
    [-.04,1.005,.13,.095,.06,.08,.3,5,0],[.13,1.002,-.15,.11,.07,.085,-.21,2,0],[.28,.995,.10,.10,.065,.08,.14,1,0],
    [.34,.99,-.16,.085,.055,.07,-.32,4,0],[-.49,.99,-.13,.10,.06,.08,.26,3,0],[.48,.995,.13,.10,.066,.085,-.18,5,0]
  ];
  for(const q of clusters)box(q[0],q[1],q[2],q[3],q[4],q[5],q[6],q[7],false,q[8]);
  box(.04,.985,.22,.3,.18,.22,.06,3,true,0); // hero present in front-center
  box(-.28,.91,.04,.12,.075,.1,-.18,0,false,2);box(.27,.9,.06,.14,.08,.12,.23,5,false,2);
  box(-.47,.875,-.025,.105,.057,.085,-.15,1,false,2);
  function glow(ctx,project,time,front){ctx.save();ctx.globalCompositeOperation='lighter';for(const p of presents){if(!p.hero)continue;const q=project(p.x,p.y-p.h*.5,p.z);if((q[2]>=0)!==Boolean(front))continue;const pulse=.84+.16*Math.sin(time*1.1);const r=p.w*L.treeH*q[3]*2.4;const g=ctx.createRadialGradient(q[0],q[1],0,q[0],q[1],r);g.addColorStop(0,`rgba(255,222,145,${.16*pulse})`);g.addColorStop(1,'rgba(255,178,80,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(q[0],q[1],r,0,tau);ctx.fill();}ctx.restore();}
  function build(addFace){for(const args of polygons)addFace(...args);}
  return {glow,presents,build};
};

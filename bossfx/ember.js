// All layers of Ember Wake sample the sword's original moving cutting edge.
// In particular, the head and tail of the coil must not drift off the slash.
const emberBlade=bands(0xff3403,0xffffce,0xffae18);
const emberGlints=bands(0xff4600,0xffed75,0xff9510);
const emberCoil=bands(0xf92501,0xffd42b,0xff7305);

function appendEmberWake(mesh,tip,span,opacity,t) {
  const gold=0xffca3b,flame=0xff4904,hot=0xfff8ab;
  // Retain the serpent's undulation and tapered ends, wound around the
  // crescent instead of travelling out to a separate ranged target.
  mesh.ribbon(tip,span,1,.325*TROOP_SCALE,.094*TROOP_SCALE,.127,.103,emberCoil,opacity*.94,.36,78,t,true);
  for(let i=0;i<46;i++){
    const u=(i+.41)/46;
    const age=(noise(i+21.1)+t*(1.6+noise(i*.57)))%1;
    const gain=opacity*sin(Math.PI*u)**.5*(.82+.18*sin(i*35+t*25));
    const a=tip-span*(1-u),r=1+.36*sin(3*a+4*t)*.055;
    const y=(.325+.094*(2*u-1))*TROOP_SCALE+.36*.08*cos(2*a-5*t);
    const dir=cos(a),side=sin(a),x=r*dir,z=r*side;
    const w=.024+.055*noise(i*.821);
    const h=.053+.205*noise(i+8.6)*(.61+.38*sin(12*a+t*28));
    const push=.15*noise(i+.17),drift=.088*sin(17*i+t*19);
    const b=a-Math.min(push,.75*span*u),q=r+drift;
    const tx=cos(b)*q,tz=sin(b)*q;
    // Flame tongues have a hot foot on the blade and a thin trailing end.
    for(const sign of [-1,1]){
      mesh.vertex(x,y,z,gold,gain*.89,.63);
      mesh.vertex(x+w*dir*sign,y+.03,z+w*side*sign,flame,.06*gain,.12);
      mesh.vertex(tx,y+h,tz,flame,0,0);
    }
    if(i%2===0)mesh.glow(x,y,z,.13,flame,gain*.54);
    const lift=.18+.31*noise(i+.74);
    const light=gain*(1-age)*1.22,clr=i%3?gold:hot;
    const at=(v,offset,power)=>{
      const phi=a-Math.min(u*span,v*(.07+push)),radius=r+v*drift+offset;
      mesh.vertex(cos(phi)*radius,y+lift*v*(1.13-.36*v),sin(phi)*radius,clr,power,.37);
    };
    const width=.005+noise(i*.32)*.007;
    for(const sign of [-1,1]){
      at(max(0,age-.18),0,0);at(age,0,light);at(age-.039,sign*width,light*.82);
    }
  }
  const radius=1+.36*sin(3*tip+4*t)*.055;
  const y=.419*TROOP_SCALE+.36*.08*cos(2*tip-5*t);
  const x=cos(tip)*radius,z=sin(tip)*radius;
  mesh.glow(x,y,z,.275,flame,.91*opacity);
  mesh.star(x,y,z,.38,hot,opacity,-.21);
}

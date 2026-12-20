// Board coordinates only. Combat, networking and orders use the original units.
// Each rectangle includes the frame. Text and touch padding never reserve space.
const top = 56, bottom = 68;
const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
const overlaps = (a,b) => Math.abs(a.x-b.x) < (a.w+b.w)/2-1e-6 &&
                          Math.abs(a.y-b.y) < (a.h+b.h)/2-1e-6;

export function layoutCommandCards(units, w, h, previous) {
  const points = new Map(), placed = [];
  for (const u of units) {
    const left=u.w/2, right=w-left, first=top+u.h/2, last=h-bottom-u.h/2;
    const home = {x:clamp(u.x,left,right), y:clamp(u.y,first,last), w:u.w, h:u.h};
    let best = home;
    if (placed.some(p => overlaps(p,home))) {
      // The nearest available center lies on one or two neighbors' edges.
      const xs = new Set([home.x]), ys = new Set([home.y]);
      for (const p of placed) {
        const dx=(p.w+u.w)/2, dy=(p.h+u.h)/2;
        xs.add(p.x-dx).add(p.x+dx);
        ys.add(p.y-dy).add(p.y+dy);
      }
      const old = previous?.points.get(u.id);
      let cost = Infinity;
      for (const x of xs) for (const y of ys) {
        if (x<left-1e-6 || x>right+1e-6 || y<first-1e-6 || y>last+1e-6) continue;
        const distance = (x-home.x)**2 + (y-home.y)**2;
        const score = distance + (old ? .1*((x-old.x)**2+(y-old.y)**2) : 0);
        if (score>=cost) continue;
        const candidate = {x,y,w:u.w,h:u.h};
        if (placed.some(p => overlaps(p,candidate))) continue;
        best=candidate;
        cost=score;
      }
      if (!Number.isFinite(cost)) return packCrowdedBoard(units,w,h);
    }
    points.set(u.id,best);
    placed.push(best);
  }
  return {points,scale:1};
}

// Fallback for a board completely filled by summons. Only shrink if necessary.
function packCrowdedBoard(units,w,h) {
  const width=Math.max(...units.map(u=>u.w)), height=Math.max(...units.map(u=>u.h));
  const rows=Math.max(1,Math.floor((h-top-bottom)/height));
  const columns=Math.max(Math.floor(w/width),Math.ceil(units.length/rows));
  const scale=Math.min(1,w/(columns*width),(h-top-bottom)/(rows*height));
  const cells=Array.from({length:columns*rows},(_,i)=>({
    x:(i%columns+.5)*w/columns,y:top+(Math.floor(i/columns)+.5)*(h-top-bottom)/rows
  }));
  const points=new Map();
  for (const u of units) {
    const distance=p=>(p.x-u.x)**2+(p.y-u.y)**2;
    const nearest=cells.reduce((a,b)=>distance(a)<=distance(b)?a:b);
    points.set(u.id,{...nearest,w:u.w*scale,h:u.h*scale});
    cells.splice(cells.indexOf(nearest),1);
  }
  return {points,scale};
}

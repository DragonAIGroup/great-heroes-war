  commandFootprint(u,w=this.fieldWidth(),h=this.canvas.height) {
    // Project complete rank/file cells back through boardToWorld. The center
    // slope of liveDepth excludes the compressed castle bands on both ends.
    const grid=formationLayout(u.card,this.troopTypeFor(u));
    const scale=LIVE_SCENE_SCALE.formation;
    const bossDiameter=.28*TROOP_SCALE*BOSS_HEIGHT_RATIO;
    const forward=grid.rows*grid.forwardSpacing*scale || bossDiameter;
    const across=grid.columns*grid.rightSpacing*scale || bossDiameter;
    const angle=Number(u.facing)||0;
    const c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
    const width=u.card.bossModel?bossDiameter:forward*c+across*s;
    const depth=u.card.bossModel?bossDiameter:forward*s+across*c;
    return {id:u.id,x:u.x,y:u.y,w:width*w/13.4,h:depth/(liveDepth(h/2+1,h)-liveDepth(h/2,h))};
  }

  commandLayout() {
    const w=this.fieldWidth(),h=this.canvas.height,previous=this._commandLayout;
    const origins=this.playerUnits().filter(u=>u.alive&&!u.removedFromBattle)
      .map(u=>this.commandFootprint(u,w,h));
    if(previous && previous.w===w && previous.h===h && previous.origins.length===origins.length &&
       origins.every((u,i)=>{
         const p=previous.origins[i];
         return p.id===u.id && p.x===u.x && p.y===u.y && p.w===u.w && p.h===u.h;
       })) return previous;
    this._commandLayout={w,h,origins,...layoutCommandCards(origins,w,h,previous)};
    return this._commandLayout;
  }

  commandCardPosition(u) {
    return (u.side==='player' && this.commandLayout().points.get(u.id)) || this.commandFootprint(u);
  }

  commandHit(units,p,pointerType) {
    const scale=this.canvasUnitsPerCssPixel(),touch=pointerType==='touch'||pointerType==='pen';
    const layout=this.commandLayout();
    const hits=[];
    for(const u of units) {
      if(!u.alive||u.removedFromBattle) continue;
      const c=layout.points.get(u.id)||this.commandFootprint(u);
      const dx=Math.abs(p.x-c.x),dy=Math.abs(p.y-c.y);
      // Small cards can still be selected in open space, but padding cannot
      // take priority over a direct tap on the adjacent general.
      const pad=touch?Math.min(12,Math.min(c.w/scale.x,c.h/scale.y)*.4+3):5;
      if(dx>c.w/2+pad*scale.x||dy>c.h/2+pad*scale.y)continue;
      hits.push({u,exact:dx<=c.w/2&&dy<=c.h/2,d:Math.hypot(dx/scale.x,dy/scale.y)});
    }
    hits.sort((a,b)=>Number(b.exact)-Number(a.exact)||a.d-b.d||
      Number(b.u.id===this.activeUnitId)-Number(a.u.id===this.activeUnitId));
    return hits[0]?.u||null;
  }

  findPlayerUnitAtPoint(p, pointerType='mouse') {
    return this.commandHit(this.playerUnits(),p,pointerType);
  }

  findEnemyUnitAtPoint(p, pointerType='mouse') {
    return this.commandHit(this.enemyUnits().filter(u=>u.alive&&this.isVisibleToSide(u,'player')),p,pointerType);
  }



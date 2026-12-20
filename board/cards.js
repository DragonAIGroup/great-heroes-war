  commandLabels(alive,layout,active) {
    // Fit labels in free space after the cards are positioned. Busy formations
    // retain the slot, team, health and cooldown inside each individual frame.
    const labels=new Map(), obstacles=alive.map(u=>layout.points.get(u.id)||this.commandFootprint(u));
    let handle;
    if(active?.alive) {
      const g=this.directionControlGeometry(active);
      handle={x:g.centerX,y:g.centerY,w:15*g.uiScale,h:15*g.uiScale};
      obstacles.push(handle);
    }
    const reserve=(p,above,height,widths)=>{
      let y=p.y+(above?-1:1)*(p.h/2+height/2+2);
      if(above && handle && Math.abs(p.x-handle.x)<(handle.w+p.w)/2 &&
         Math.abs(y-handle.y)<(handle.h+height)/2+1)y=handle.y-(handle.h+height)/2-2;
      if(y-height/2<66 || y+height/2>layout.h-68)return null;
      const edge=Math.min(p.x,layout.w-p.x);
      let room=2*edge;
      for(const other of obstacles){
        if(Math.abs(y-other.y)<(height+other.h)/2+1)
          room=Math.min(room,2*Math.abs(p.x-other.x)-other.w-2);
      }
      const width=widths.find(n=>n<=room+1e-6);
      if(!width)return null;
      const rect={x:p.x,y,w:width,h:height};
      obstacles.push(rect);
      return rect;
    };
    const open=r=>r.x-r.w/2>=1&&r.x+r.w/2<=layout.w-1&&r.y-r.h/2>=66&&r.y+r.h/2<=layout.h-68&&
      !obstacles.some(o=>Math.abs(r.x-o.x)<(r.w+o.w)/2+1&&Math.abs(r.y-o.y)<(r.h+o.h)/2+1);
    // Give neighbors equal shares of a row even if there is empty space above.
    for(const u of alive) {
      const p=layout.points.get(u.id)||this.commandFootprint(u);
      const beside=obstacles.some(q=>q.x!==p.x&&Math.abs(q.y-p.y)<(q.h+p.h)/2+20&&Math.abs(q.x-p.x)<114);
      const small=Math.max(28,Math.floor(p.w)-2);
      const widths=beside?[small]:[130,90,68,small];
      let name=reserve(p,true,22,widths);
      if(!name) {
        // A column can still show the names beside the outside cards.
        for(const sign of [-1,1]){
          const side={x:p.x+sign*(p.w/2+42),y:p.y,w:80,h:22};
          if(open(side)){name=side;obstacles.push(name);break;}
        }
      }
      const stats=reserve(p,false,13,beside?[small]:[74,small]);
      labels.set(u.id,{name,stats});
    }
    const preview=active?.alive&&this.getActionPreview(active);
    if(preview){
      const ctx=this.ctx;
      ctx.save();ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
      const width=Math.min(layout.w-4,Math.ceil(ctx.measureText(preview.label).width)+14);
      const x=clamp(active.x,width/2+2,layout.w-width/2-2);
      const base=clamp(active.y-preview.labelYOffset+10,78,layout.h-80);
      for(const dy of [0,23,-23,46,-46,69,-69,92,-92,115,-115]){
        const y=base+dy;
        if(!open({x,y,w:width,h:20}))continue;
        ctx.fillStyle='rgba(12,12,16,.88)';ctx.fillRect(x-width/2,y-10,width,20);
        ctx.fillStyle='#fff4db';ctx.fillText(preview.label,x,y,width-10);
        break;
      }
      ctx.restore();
    }
    return labels;
  }

  drawUnit(u,layout=this.commandLayout(),labels) {
    const ctx=this.ctx,active=u.id===this.activeUnitId,selected=this.multiSelectEnabled&&this.selectedUnitIds.has(u.id);
    const faction=FACTIONS[u.card.faction]||FACTIONS.black;
    const troopId=this.troopTypeFor(u),rarity=RARITIES[u.card.rarity]||RARITIES.N;
    const card=layout.points.get(u.id)||this.commandFootprint(u);
    const cardW=card.w,cardH=card.h,left=-cardW/2,top=-cardH/2;
    const player=u.side==='player',team=player?'#8bc4ff':'#ff9187';
    const small=Math.min(cardW,cardH),edge=Math.min(small*.1,active||selected?3:1.6);
    const cooling=u.troopCooldown>0;
    const time=cooling?u.troopCooldown.toFixed(1)+'s':'';
    const hp=String(Math.ceil(u.hp));
    this.drawUnitSpearWall(u);
    ctx.save();ctx.translate(card.x,card.y);
    ctx.save();
    ctx.beginPath();ctx.roundRect(left,top,cardW,cardH,Math.min(3,small*.1));ctx.clip();
    ctx.fillStyle=active?'#ffe38a':selected?'#73e5ff':rarity.color;
    ctx.fillRect(left,top,cardW,cardH);
    const bar=Math.min(4,cardH*.1),coolH=cooling?Math.min(2.5,cardH*.08):0;
    const innerW=cardW-edge*2,innerH=cardH-edge*2-bar-coolH;
    const ix=left+edge,iy=top+edge;
    ctx.fillStyle=faction.color;ctx.fillRect(ix,iy,innerW,innerH);
    const image=canvasCardFace(u.card);
    if(image?.complete&&image.naturalWidth&&image.naturalHeight){
      // Crop from the portrait end of the print, keeping its aspect ratio.
      const zoom=Math.max(innerW/image.naturalWidth,innerH/image.naturalHeight);
      const sw=innerW/zoom,sh=innerH/zoom;
      ctx.drawImage(image,(image.naturalWidth-sw)/2,(image.naturalHeight-sh)*.16,sw,sh,ix,iy,innerW,innerH);
    }else{
      ctx.fillStyle='#fff';ctx.font='bold 10px sans-serif';ctx.textAlign='center';
      ctx.fillText(u.card.name,0,2,innerW);
    }
    ctx.fillStyle=team;ctx.fillRect(ix,iy,innerW,Math.min(2,edge));
    if(u.chargeReady){
      ctx.strokeStyle='#ffd463';ctx.lineWidth=2;ctx.strokeRect(ix+1,iy+1,innerW-2,innerH-2);
    }
    if(player&&this.isConcealed(u)){
      ctx.strokeStyle='#b1deff';ctx.lineWidth=2;ctx.setLineDash([4,3]);
      ctx.strokeRect(ix+1,iy+1,innerW-2,innerH-2);ctx.setLineDash([]);
    }
    if(player){
      const r=Math.min(8,small*.29),x=left+edge+r,y=iy+r+1;
      ctx.fillStyle=active?'#f3ce67':'rgba(10,16,26,.95)';
      ctx.beginPath();ctx.arc(x,y,r-.5,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle=active?'#fff3c0':team;ctx.lineWidth=1;ctx.stroke();
      ctx.fillStyle=active?'#241a08':'#fff';ctx.font='bold '+(r*1.45)+'px sans-serif';
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(u.teamSlot||''),x,y+.5,1.6*r);
    }
    if(u.siegeProgress){
      const fill=clamp(u.siegeProgress/this.siegeChargeRequired(u),0,1);
      ctx.fillStyle='#35200e';ctx.fillRect(ix+innerW-5,iy,5,innerH);
      ctx.fillStyle='#ffc84e';ctx.fillRect(ix+innerW-4,iy+innerH*(1-fill),3,innerH*fill);
    }
    const barY=iy+innerH;
    ctx.fillStyle='#54191a';ctx.fillRect(ix,barY,innerW,bar);
    ctx.fillStyle='#50d684';ctx.fillRect(ix,barY,innerW*clamp(u.hp/u.maxHp,0,1),bar);
    if(cooling){
      const max=Math.max(.001,u.troopCooldownMax||this.troopActionCooldownFor(troopId));
      ctx.fillStyle='#2c190f';ctx.fillRect(ix,barY+bar,innerW,coolH);
      ctx.fillStyle='#ffc561';ctx.fillRect(ix,barY+bar,innerW*(1-clamp(u.troopCooldown/max,0,1)),coolH);
    }
    ctx.fillStyle=team;ctx.fillRect(left,-top-edge,cardW,edge);
    ctx.restore();ctx.restore();

    ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
    const plate=labels?.name;
    if(plate){
      const jp=japaneseGeneralName(u.card),narrow=plate.w<60;
      ctx.fillStyle='rgba(10,12,17,.91)';ctx.fillRect(plate.x-plate.w/2,plate.y-11,plate.w,22);
      ctx.fillStyle=player?'#d7e8ff':'#ffd8d2';ctx.font='bold 10px sans-serif';
      const words=u.card.name.split(' ');
      if(narrow&&words.length>1){
        ctx.fillText(words.shift(),plate.x,plate.y-5,plate.w-3);
        ctx.fillText(words.join(' '),plate.x,plate.y+5,plate.w-3);
      } else {
        ctx.fillText(u.card.name,plate.x,plate.y-(jp?5:0),plate.w-4);
        if(jp){
          ctx.fillStyle='#cec9bf';ctx.font='9px sans-serif';ctx.fillText(jp,plate.x,plate.y+5,plate.w-4);
        }
      }
    }
    const stats=labels?.stats;
    if(stats || (innerH>=26&&innerW>=24)){
      const width=stats?.w||innerW,y=stats?.y??card.y+barY-5.5;
      ctx.fillStyle='rgba(10,12,17,.88)';ctx.fillRect(card.x-width/2,y-5.5,width,11);
      ctx.fillStyle='#fff';ctx.font='bold 10px sans-serif';
      ctx.fillText(hp,card.x-(cooling?width*.27:0),y+.5,width*(cooling?.4:.9));
      if(cooling){
        ctx.fillStyle='#ffd484';ctx.font='bold 9px sans-serif';ctx.fillText(time,card.x+width*.21,y+.5,width*.54);
      }
    }
    ctx.restore();
  }



// Refresh names, COST and abilities on both stock and custom-cropped prints.
// Only affected printings need new text. Keep the original portrait and frame.
function updateClanPrinting(svg,card,side) {
  if (!svg) return svg;
  const xml=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  function field(id,body){
    svg=svg.replace(new RegExp('(<text id="'+id+'"[^>]*>)[\\s\\S]*?</text>'),(_,tag)=>tag+body+'</text>');
  }
  if(card.boss && side==='back')field('backCost',xml(card.cost));
  if(['BOSS-001','BOSS-002','VT-021'].includes(card.sourceCardNo)){
    field(side+'Name',xml(card.name.toUpperCase()));
    if(side==='front')field('frontJapaneseName',xml(card.originalName));
  }
  if(card.sourceCardNo==='VT-021') {
    if(side==='front')svg=svg.replace('<text id="frontName"','<text id="frontName" textLength="446" lengthAdjust="spacingAndGlyphs"');
    else field('backBio',[
      'Matsudaira Takechiyo spent two years in Oda',
      'custody. In 1549 the Oda exchanged the future',
      'Tokugawa Ieyasu for Oda Nobuhiro.'
    ].map((s,i)=>'<tspan x="42" y="'+(365+i*20)+'">'+s+'</tspan>').join(' '));
  }
  if (side!=='back'||!card.traits?.includes('Oda Clan'))return svg;
  const abilities=[...card.traitsDetailed,...(card.stackingAbilities||[])];
  const heading=abilities.map(a=>a.name.toUpperCase()).join(' | ');
  const words=abilities.map(a=>a.description).join(' | ').match(/Oda Clan|\S+/g);
  const ctx=globalThis.document?.createElement('canvas')?.getContext('2d');
  const measure=(content,size,bold=false)=>{
    if(!ctx)return content.length*size*(bold?.68:.55);
    ctx.font=(bold?'900 ':'')+size+'px Arial, sans-serif';
    return ctx.measureText(content).width;
  };
  const headerSize=Math.min(16,Math.floor(446*16/Math.max(1,measure(heading,16,true))));
  let lines,size=15;
  do{
    lines=[];
    let line='';
    for(const word of words){
      const next=line?line+' '+word:word;
      if(line&&measure(next,size)>446){lines.push(line);line=word;}
      else line=next;
    }
    if(line)lines.push(line);
    if(lines.length*(size+2)<=115 || size<=11)break;
    size--;
  }while(true);
  const line=(s,max)=>'<tspan x="42" y="'+s.y+'" textLength="'+Math.min(446,Math.ceil(max))+'" lengthAdjust="spacingAndGlyphs">'+xml(s.text)+'</tspan>';
  field('backAbilityNames',line({y:681,text:heading},measure(heading,headerSize,true)));
  field('backAbilityText',lines.map((text,i)=>line({y:706+i*(size+2),text},measure(text,size))).join(' '));
  return svg.replace(/(<text id="backAbilityNames"[^>]*?font-size=")[\d.]+"/,(_,prefix)=>prefix+headerSize+'"')
    .replace(/(<text id="backAbilityText"[^>]*?font-size=")[\d.]+"/,(_,prefix)=>prefix+size+'"');
}

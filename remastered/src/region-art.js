/* The branch board is a single vector landscape. Coordinates are for display
   only. District IDs, geography and bank records always come from the campaign. */
(function(root){
'use strict';
const dx=300,dy=222;
function layout(count,markets=[]){
 const across=count===1?1:2,down=count===4?2:1,cols=count===2?2:3,rows=6/cols;
 const width=32+dx*across*cols+88*(across-1),height=76+dy*rows*down+(count===4?110:count===1?46:0);
 const cities=[],districts={};
 for(let c=0;c<count;c++){
   const left=16+c%across*(dx*cols+88),top=Math.floor(c/across)*(dy*rows+90);
   cities.push({x:left+dx*cols/2,y:top+30,width:dx*cols,height:dy*rows+62});
   for(let j=0;j<6;j++){
     const i=c*6+j,row=Math.floor(j/cols);
     const x=left+(j%cols+.5)*dx+[-6,12,-9,6,-14,8,10,-9][i%8];
     const y=top+60+dy*row+167+(count===1&&row?46:0)+[0,15,-2,4,-11,2,-6,8,-3,10,-7][i%11];
     districts['d'+i]={x,y,city:c,kind:j};
   }
 }
 return {count,width,height,cities,districts,step:dx,towns:markets.map(c=>!!c.small)};
}

function draw(world){
 const {width:w,height:h,count,districts}=world;
 // This generator never consumes the campaign's random sequence.
 let seed=54;
 const rand=n=>{seed=(seed*16807)%2147483647;return Math.floor(seed*n/2147483647)};
 const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
 const use=(name,x,y,scale=1)=>`<use href="#bw-${name}" transform="translate(${x} ${y}) scale(${scale})"/>`;
 const line=(d,stroke,width,dash='')=>`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" ${dash?'stroke-dasharray="'+dash+'"':''}/>`;
 const road=(d,bridge=false)=>line(d,bridge?'#8d735c':'#b3cbaa',bridge?29:25)+line(d,bridge?'#efc897':'#f9f7e7',23)+line(d,bridge?'#ca9369':'#dcdac7',16)+line(d,'#fffdf3',2,'10 9');
 const river=d=>line(d,'#84c4b1',88)+line(d,'#f9efd2',79)+line(d,'#65b6c1',71)+line(d,'#87d5de',63)+line(d,'#b7e9e8',2,'20 36 6 60');
 const palettes=[
   ['#f39483','#b4535c','#ffe0bd'],['#8baad7','#466c97','#e1f0f6'],
   ['#e9b258','#bb7544','#fff1bc'],['#7bc2b7','#327f7d','#d9f1d6'],
   ['#be9aca','#795d97','#f0e3ed'],['#ece4c9','#c2ab87','#ffffff']
 ];
 function block(id,levels,color,roof,trim){
   const [light,shade,cap]=palettes[color],high=12+levels*10;
   const windows=repeat(levels,j=>repeat(3,i=>{
     const y=-high+4+j*10-i*3.5;
     return `<path fill="#244654" opacity=".55" d="M${4+8*i} ${y}v5l5-2v-5ZM${-4-8*i} ${y}v5l-5-2v-5Z"/>`;
   }));
   const top=roof?`<path d="M-29 -12L-7 -32 22 -21 29 -12 0 1Z" fill="${trim?'#235965':'#b45b43'}"/><path d="M-29 -12L-7 -32 22 -21 0 -1Z" fill="${trim?'#338e9c':'#e38657'}"/>`:
     `<path d="M-26 -12L0 -24 26 -12 0 0Z" fill="${cap}"/><path d="M-15 -12L0 -19 15 -12 0 -5Z" fill="${light}"/><path d="M-7 -12V-17L0 -20 7 -17V-12L0 -9Z" fill="${shade}"/><path d="M-7 -17L0 -20 7 -17 0 -14Z" fill="white"/>`;
   return `<g id="bw-${id}">
     <path d="M-26 -12L0 0 49 -11 23 -23Z" fill="#547b68" opacity=".3"/>
     <path d="M0 0L-26 -12V-${high+12}L0 -${high}Z" fill="${light}"/>
     <path d="M0 0L26 -12V-${high+12}L0 -${high}Z" fill="${shade}"/>
     <g transform="translate(0 -${high})">${top}</g>${windows}
     <path d="M-14 -6V-16L-7 -13V-3Z" fill="#345365"/><path d="M-16 -16L-7 -12 0 -15 -9 -19Z" fill="#fff3df"/>
   </g>`;
 }
 // Small towns trade high-rises for Main Street stores, an elevated tank,
 // a mill and farms. Keep the same six sites, camera and upgrade markers.
 const rural=city=>world.towns?.[city];
 const country=world.towns?.some(Boolean)?`
  <pattern id="bw-wheat" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(-30)">
    <rect width="10" height="10" fill="#edce77"/><path d="M1 0V10" stroke="#cfaa50" stroke-width="3"/>
  </pattern>
  <g id="bw-store">
   <path d="M-30 -3L4 9 52 -5 23 -19Z" fill="#497462" opacity=".25"/>
   <path d="M-29 -14V-45L2 -31V0Z" fill="#ffdfad"/><path d="M2 0V-31L29 -44V-13Z" fill="#c37c52"/>
   <path d="M-30 -45L-3 -58 30 -44 2 -30Z" fill="#fff5db"/><path d="M-24 -45L-3 -55 24 -44 2 -34Z" fill="#a96542"/>
   <path d="M-25 -15V-29L-12 -23V-9ZM-9 -5V-21L-3 -18V-2ZM8 -9V-23L24 -30V-17Z" fill="#226274"/>
   <path d="M-29 -35L2 -21 -4 -17 -35 -31Z" fill="#fff8e4"/>
   <path d="M-25 -33L-31 -29M-16 -29L-22 -25M-7 -25L-13 -21" stroke="#c75745" stroke-width="5"/>
  </g>
  <g id="bw-water">
   <ellipse cx="8" rx="27" ry="6" fill="#2f6957" opacity=".27"/>
   <path d="M-16 -2L-11 -51 15 -2M15 -2L10 -51 -16 -2M0 3V-53" stroke="#426875" stroke-width="3" fill="none"/>
   <path d="M-21 -76V-51Q0 -33 21 -51V-76Z" fill="#5487a8"/>
   <path d="M-21 -76V-52Q-15 -46 -5 -46V-72Z" fill="#92c5db"/>
   <path d="M-21 -62Q0 -51 21 -62" fill="none" stroke="#fff6df" stroke-width="5"/>
   <path d="M-25 -75L-1 -91 25 -75Q0 -61 -25 -75Z" fill="#bd5348"/><path d="M-25 -75L-1 -91 -8 -70Z" fill="#f18d6b"/>
  </g>
  <g id="bw-barn">
   <path d="M-32 -11L2 5 57 -6 20 -24Z" fill="#558565" opacity=".3"/>
   <path d="M-31 -13V-40L-12 -59 5 -34V3Z" fill="#dd5f4a"/><path d="M5 3V-34L35 -48V-11Z" fill="#a24340"/>
   <path d="M-36 -37L-12 -65 16 -79 39 -45 5 -29 -13 -57 -28 -36Z" fill="#346471"/>
   <path d="M-11 -65L16 -79 39 -45 6 -29Z" fill="#457a89"/>
   <path d="M-25 -10V-33L-3 -23V0ZM-25 -33L-3 0M-25 -10L-3 -23" fill="#ae4239" stroke="#ffeec6" stroke-width="2.4"/>
   <circle cx="-13" cy="-42" r="4.5" stroke="#ffeec6" stroke-width="2" fill="#345567"/>
   <path d="M11 -23v7m9 -12v7m9 -12v7" stroke="#fac09d" stroke-width="4"/>
  </g>
  <g id="bw-silo">
   <path d="M-14 -66V-4Q0 4 14 -4V-66Z" fill="#beafb0"/><path d="M-14 -66V-4L-2 0V-66Z" fill="#f6ead4"/>
   <path d="M-15 -64Q0 -93 15 -64Q0 -55 -15 -64Z" fill="#52788d"/>
   <path d="M-14 -41Q0 -34 14 -41M-14 -18Q0 -11 14 -18" stroke="#8d8c91" stroke-width="2" fill="none"/>
  </g>`:'';
 const defs=`<defs>${country}
  <pattern id="bw-streets" width="300" height="156" patternUnits="userSpaceOnUse">
   <path d="M-2 77L150 -1 302 77M-2 79L150 157 302 79" stroke="#e5efd9" stroke-width="11" fill="none"/>
   <path d="M-2 77L150 -1 302 77M-2 79L150 157 302 79" stroke="#d4d9bf" stroke-width="6" fill="none"/>
  </pattern>
  <g id="bw-tree">
    <ellipse cx="6" cy="1" rx="12" ry="4" fill="#2d7c69" opacity=".26"/>
    <path stroke="#997452" stroke-width="3" d="M0 1V-17"/>
    <ellipse cy="-15" rx="10" ry="13" fill="#469c77"/><ellipse cx="-3" cy="-18" rx="8" ry="10" fill="#75bc79"/>
    <ellipse cx="-5" cy="-22" rx="4" ry="5" fill="#a7d88b"/>
  </g>
  <g id="bw-fir"><ellipse cx="5" rx="12" ry="4" fill="#318c72" opacity=".25"/><path d="M0 0V-16" stroke="#92653a" stroke-width="3"/><path d="M0 -34L12 -6 0 -2 -12 -6Z" fill="#338371"/><path d="M0 -34L0 -2 -12 -6Z" fill="#74b588"/></g>
  <g id="bw-boat"><path d="M-23 0H22L14 7H-14Z" fill="#fef7e8"/><path d="M-12 0V-8H10V0Z" fill="#426b7d"/><path d="M-13 -9H10" stroke="#e87c4d" stroke-width="3"/><path d="M-31 10H20M-39 4H-28" stroke="#d3f3e9" stroke-width="2"/></g>
  ${block('tower',6,1)}${block('hotel',5,0)}${block('flats',3,2)}${block('hall',4,5)}
  ${block('factory',2,4)}${block('studio',3,3)}${block('house',1,5,true)}${block('school',2,0,true)}
  ${block('glass',6,3)}${block('lofts',4,4)}${block('brick',3,0)}${block('warehouse',2,2)}
  ${block('villa',1,5,true,true)}${block('college',2,5,true,true)}
  <g id="bw-clock">
   <path d="M0 0L-15 -7V-64L0 -57Z" fill="#f9eac6"/><path d="M0 0L15 -7V-64L0 -57Z" fill="#ba9e82"/>
   <path d="M-19 -63L0 -93 19 -63 0 -54Z" fill="#387982"/><path d="M-19 -63L0 -93V-54Z" fill="#62a6a2"/>
   <circle cy="-94" r="3" fill="#e9b359"/><circle cx="-8" cy="-49" r="6" fill="#fff" stroke="#406773" stroke-width="1.5"/>
   <path d="M-8 -53V-49L-5 -47M-10 -25V-38M8 -25V-38" fill="none" stroke="#406773" stroke-width="2"/>
  </g>
  <g id="bw-court">
   <path d="M-38 -21L-8 -36 38 -16 7 0Z" fill="#b29e82"/>
   <path d="M-35 -23V-51L7 -34V-4Z" fill="#f4e5b6"/><path d="M7 -4V-34L35 -48V-18Z" fill="#b7a081"/>
   <path d="M-31 -22V-41M-21 -18V-37M-11 -14V-33M-1 -10V-29" stroke="#fff" stroke-width="6"/>
   <path d="M12 -13V-33M21 -17V-37M30 -21V-41" stroke="#826c61" stroke-width="4"/>
   <path d="M-40 -47L-17 -59 40 -46 7 -30Z" fill="#528997"/><path d="M-40 -47L-17 -59 7 -30Z" fill="#fff9ed"/>
   <path d="M-17 -59L14 -73 40 -46 7 -30Z" fill="#37636f"/><circle cx="-17" cy="-47" r="4" fill="#bc9453"/>
  </g>
 </defs>`;
 let land=`<rect width="100%" height="100%" fill="#c7e7c3"/>`;
 land+=repeat(Math.round(w*h/3400),()=>`<ellipse cx="${rand(w)}" cy="${rand(h)}" rx="${rand(52)+8}" ry="${rand(16)+5}" fill="${['#aedcb0','#dbeec3','#b3debb','#cfe6ad'][rand(4)]}" opacity=".65"/>`);
 land+=`<rect width="100%" height="100%" fill="url(#bw-streets)"/>`;
 // Small parks and lakes mark the riverbanks and break up the street grid.
 const pond=(x,y,r)=>`<g transform="translate(${x} ${y}) rotate(-21)">
  <ellipse rx="${r+20}" ry="${r*.6}" fill="#b5dba3"/>
  <ellipse rx="${r}" ry="${r*.42}" stroke="#f5edc8" stroke-width="5" fill="#7bcdd1"/>
  <path d="M-31 -3l18 6M4 3l14 5" fill="none" stroke="#ccefe6" stroke-width="3"/>
 </g>`+use('fir',x-r,y+19)+use('tree',x-r+13,y+30,.83)+use('tree',x+r-8,y-3,.82);
 const plots=Object.values(districts);
 for(const p of plots){
   if(rural(p.city)){
     for(const [ox,oy] of [[-124,-114],[121,-167],[5,-162]]){
       land+=`<path transform="translate(${p.x+ox} ${p.y+oy})" d="M-70 0L-4 -38 70 0 4 38Z" fill="${p.kind===4||p.kind===3||ox>0?'url(#bw-wheat)':'#8fc879'}" stroke="#f9edbf" stroke-width="4"/>`;
     }
   }
   if(p.kind===0&&p.city===0)land+=pond(p.x+132,p.y+9,47);
   if(p.kind===4&&p.city===1)land+=pond(p.x-142,p.y+19,61);
   if(p.kind===2&&p.city===2)land+=pond(p.x-122,p.y+6,48);
   if(p.kind===3&&p.city===3)land+=pond(p.x+154,p.y-189,62);
 }
 for(const p of plots){
   const {x,y}=p;
   land+=`<path d="M${x} ${y-158}l137 74-137 74-137-74Z" fill="#a8d3a7" stroke="#f6f3dd" stroke-width="10"/>`;
   land+=road(`M${x-184} ${y-113}l45 29 139 74 139-74 45-29`);
   for(let j=0;j<11;j++){
     const offset=rand(39)+83;
     land+=use(rand(4)?'tree':'fir',x+(j%2?1:-1)*offset,y-137+rand(124),(55+rand(58))/100);
   }
 }
 // The two waterways continue through city boundaries. Crossings are drawn above them.
 const midX=w/2,midY=count===1?305:549;
 if(count!==2){
   land+=river(`M-20 ${midY}q${w/8} -32 ${w/4} 0t${w/4} 0t${w/4} 0t${w/4+20} 0`);
   for(let x=134;x<w-65;x+=300){
     if(Math.abs(x-midX)<95)continue;
     land+=road(`M${x-54} ${midY-69}l84 138`,true);
     land+=use('boat',x+82,midY+(x<midX?-3:6),.85);
   }
 }
 if(count>1){
   land+=river(`M${midX} -20 C${midX-67} ${h*.32} ${midX+61} ${h*.63} ${midX} ${h+20}`);
   for(let y=134;y<h-38;y+=dy){
     if(count===4&&Math.abs(y-midY)<90)continue;
     land+=road(`M${midX-78} ${y+11}l156 -33`,true);
     land+=use('boat',midX+(y<h/2?-16:16),y+78,.65);
   }
 }
 // Use the same district types in each city with a distinct local skyline.
 const styles=[
   ['hotel','tower','house','school','flats','#b94355'],
   ['studio','glass','villa','college','hall','#0b766a'],
   ['flats','lofts','house','school','brick','#bc5a22'],
   ['tower','hotel','villa','college','studio','#43568f']
 ];
 for(const {x,y,kind,city} of plots){
   const [main,high,home,campus,shop,flag]=styles[city];
   const names=rural(city)?[
     ['villa','house','fir','tree','school'],['store','store','tree','house','water'],
     ['house','clock','tree','fir','school'],['warehouse','silo','tree','house','factory'],
     ['silo','tree','villa','fir','barn'],['house','store','tree','villa','court']
   ][kind]:[
     [shop,'hall',home,shop,main],[main,shop,'hall','studio',high],
     [campus,'clock',home,home,campus],['factory',shop,'factory','warehouse',city%2?'brick':'factory'],
     [home,campus,home,home,city%2?home:shop],[main,'hall',shop,home,'court']
   ][kind];
   const items=[[-44,-99,.9],[44,-101,1],[-72,-74,.92],[69,-75,.94],[0,-65,kind===5?1.3:1.1]];
   items.forEach(([x0,y0,scale],i)=>{
     const name=i<2&&city%2?names[1-i]:names[i];
     x0+=rand(11)-5;y0+=rand(10)-5;scale+=(rand(13)-6)/100;
     if(i===4)land+='<g data-skyline="d'+(city*6+kind)+'">';
     if(name==='factory')land+=`<path d="M${x+x0+10} ${y+y0-32}v-37" stroke="#a35549" stroke-width="7" stroke-dasharray="9 3"/>`;
     land+=use(name,x+x0,y+y0,scale);
     if(i===4&&kind===1&&!rural(city)){
       const peak={tower:92,glass:92,hotel:82,lofts:72}[name];
       land+=`<g transform="translate(${x+x0} ${y+y0-peak*scale})">
          <path stroke="#354b59" stroke-width="3" d="M0 0V-31"/>
          <path d="M1 -30L29 -26 22 -21 27 -15 1 -17Z" fill="${flag}"/>
        </g>`;
     }
     if(i===4)land+='</g>';
   });
   land+=use('tree',x-42,y-52,.83)+use('tree',x+44,y-54,.76);
 }
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" class="map-landscape" aria-hidden="true" focusable="false">${defs}${land}</svg>`;
}
root.RegionArt={layout,draw};
})(globalThis);

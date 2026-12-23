// Each group has an affine width as a function of its height. It lets the
// original-aspect layout fit mixed rows and columns without cropping.
function arrange(model,thumb=false){
 const {frames,theme,pad,gap,ratio,splits}=model,t=themes[theme],n=frames.length;
 const ar=thumb ? .96 : ratios[ratio], W=1080;
 const band=!thumb&&model.wm.enabled&&model.wm.band!=='none';
 const barHeight=band?(ar>1?78:108):0;
 const mx=Math.max(t.id==='film'?44:0,pad);
 const top=t.top===0||t.id==='gallery'?pad:t.top;
 const bottom=band?(t.id==='gallery'?Math.max(pad,30):t.id==='scope'?0:t.id==='film'?24:pad)+barHeight:t.bottom+(t.bottom===0?pad:0);
 const available=ar?Math.min(W-2*mx,W/ar-top-bottom):W-2*mx;
 const maxGap=Math.max(0,Math.min(64,Math.floor(available*.42/Math.max(1,n-1))));
 const g=Math.min(gap,maxGap);
 const cells=[],seams=[];
 if(!n)return {W,H:W/(ar||.75),cells,seams,t,mx,bottom,top,g};
 const nodes=frames.map((f,i)=>({i,a:f.w/f.h,b:0}));
 function group(axis,kids,key,weights){
  if(kids.length===1)return kids[0];
  const space=(kids.length-1)*g, sum=fn=>kids.reduce((acc,k)=>acc+fn(k),0);
  const a=axis==='x'?sum(k=>k.a):1/sum(k=>1/k.a);
  const b=axis==='x'?sum(k=>k.b)+space:(sum(k=>k.b/k.a)-space)*a;
  return {a,b,kids,key,axis,weights:splits[key]||weights||kids.map(()=>1)}
 }
 let root;
 if(t.id==='feature'&&n>1){
  const rows=[nodes[0]];for(let i=1;i<n;i+=2)rows.push(group('x',nodes.slice(i,i+2),'pair'+i));
  root=group('y',rows,'main',[n===2?1.65:1.32,...rows.slice(1).map(()=>1)])
 }else if(t.id==='split'&&n>1){
  const count=n===3?3:2,columns=[];
  for(let i=0;i<count;i++)columns.push(group('y',nodes.filter((_,j)=>j%count===i),'col'+i));
  root=group('x',columns,'main')
 }else root=group('y',nodes,'main');
 let innerW=W-2*mx;
 let innerH=ar?W/ar-top-bottom:(innerW-root.b)/root.a;
 const H=innerH+top+bottom;
 function put(k,x,y,w,h){
  if(!k.kids){cells[k.i]={x,y,w,h,i:k.i};return}
  const horiz=k.axis==='x',span=(horiz?w:h)-(k.kids.length-1)*g;
  const total=k.weights.reduce((a,b)=>a+b,0);
  const lengths=k.kids.map((c,i)=>ar||splits[k.key]?span*k.weights[i]/total:horiz?h*c.a+c.b:(w-c.b)/c.a);
  let p=horiz?x:y;
  k.kids.forEach((c,i)=>{
   const l=lengths[i];
   put(c,horiz?p:x,horiz?y:p,horiz?l:w,horiz?h:l);
   p+=l;
   if(i!==k.kids.length-1)seams.push({key:k.key,axis:k.axis,i,x:horiz?p+g/2:x,y:horiz?y:p+g/2,len:horiz?h:w,lengths,span});
   p+=g
  })
 }
 put(root,mx,top,innerW,innerH);
 return {W,H,cells,seams,t,mx,top,bottom,g,band,barHeight,maxGap}
}
function source(f,c,original){
 const scale=Math.max(c.w/f.w,c.h/f.h)*(original?1:f.z);
 const w=Math.min(f.w,c.w/scale),h=Math.min(f.h,c.h/scale);
 return {x:(f.w-w)*f.x,y:f.sy+(f.h-h)*f.y,w,h,rx:f.w*scale-c.w,ry:f.h*scale-c.h}
}
function photo(ctx,f,c,sx,sy,original=false){
 let r=source(f,c,original);
 const x=Math.round(c.x*sx),y=Math.round(c.y*sy);
 ctx.drawImage(f.img,r.x,r.y,r.w,r.h,x,y,Math.max(1,Math.round((c.x+c.w)*sx)-x),Math.max(1,Math.round((c.y+c.h)*sy)-y))
}
function luma(hex){const v=parseInt(hex.slice(1),16);return .24*(v>>16)+.67*(v>>8&255)+.09*(v&255)}
function palette(ctx,layout,sx,sy){
 const {mx,top,W,H,bottom}=layout;
 const c=document.createElement('canvas');c.width=52;c.height=75;
 const cc=c.getContext('2d',{willReadFrequently:true});
 cc.drawImage(ctx.canvas,mx*sx,top*sy,(W-2*mx)*sx,(H-top-bottom)*sy,0,0,52,75);
 const vals=cc.getImageData(0,0,52,75).data, bins=new Map();
 for(let i=0;i<vals.length;i+=4){
  const r=vals[i],g=vals[i+1],b=vals[i+2],key=(r>>5)*64+(g>>5)*8+(b>>5);
  if(!bins.has(key))bins.set(key,[0,0,0,0]);
  const t=bins.get(key);t[0]+=r;t[1]+=g;t[2]+=b;t[3]++
 }
 const lots=[...bins.values()].map(([r,g,b,n])=>[Math.round(r/n),Math.round(g/n),Math.round(b/n),n]);
 const out=[];
 while(out.length<5&&lots.length){
  let best=-1,id=0;
  lots.forEach((p,i)=>{
   const sep=out.length?Math.min(...out.map(v=>Math.hypot(v[0]-p[0],v[1]-p[1],v[2]-p[2]))):1;
   const score=Math.sqrt(p[3])*sep;
   if(score>best){id=i;best=score}
  });out.push(...lots.splice(id,1))
 }
 return out.sort((a,b)=>a[0]+2*a[1]+a[2]-b[0]-2*b[1]-b[2])
}
function renderBase(canvas,model,L,small=false){
 const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true}),{W,H,t,mx,top,bottom,cells}=L;
 const sx=canvas.width/W,sy=canvas.height/H;
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality=small?'medium':'high';ctx.fillStyle=model.bg;ctx.fillRect(0,0,canvas.width,canvas.height);
 cells.forEach((c,i)=>photo(ctx,model.frames[i],c,sx,sy,false));
 ctx.save();ctx.scale(sx,sy);
 if(L.band){
  ctx.fillStyle=model.wm.band==='light'?'#ffffff':'#070707';
  ctx.fillRect(0,H-L.barHeight,W,L.barHeight)
 }
 if(t.id==='film'){
  const dark=luma(model.bg)<148;
  const holes=Math.max(5,Math.round((H-L.barHeight)/50)),step=(H-L.barHeight)/holes;
  ctx.fillStyle=dark?'#727272':'#505050';
  const inset=Math.min(22,mx*.4);
  for(let j=0;j<holes;j++)for(const x of [inset,W-inset]){
   ctx.beginPath();ctx.roundRect(x-8,(j+.5)*step-5.5,16,11,2.4);ctx.fill()
  }
  ctx.fillStyle=dark?'#ababab':'#363636';ctx.font='500 12px Menlo,monospace';
  cells.forEach((c,i)=>{if((i===0?top:L.g)>=16){ctx.fillText(num(i+1)+'   ▸',mx+1,c.y-5);ctx.fillText(num(i+1)+'A',W-mx-24,c.y-5)}})
 }
 if(t.id==='gallery'&&cells.length){
  const sw=palette(ctx,L,sx,sy);
  sw.forEach(([r,g,b],i)=>{ctx.fillStyle='rgb('+r+','+g+','+b+')';ctx.fillRect(mx+i*37,H-(L.barHeight||bottom)/2-12,37.4,24)})
 }
 ctx.restore();return ctx
}
function sample(ctx,x,y,w,h,L){
 const c=document.createElement('canvas'),cols=30,rows=9;c.width=cols;c.height=rows;
 const sc=c.getContext('2d',{willReadFrequently:true}),sx=ctx.canvas.width/L.W,sy=ctx.canvas.height/L.H;
 sc.drawImage(ctx.canvas,x*sx,y*sy,w*sx,h*sy,0,0,cols,rows);
 const data=sc.getImageData(0,0,cols,rows).data;
 let sum=0,sq=0;for(let i=0;i<data.length;i+=4){
  const y=.24*data[i]+.67*data[i+1]+.09*data[i+2];sum+=y;sq+=y*y
 }
 let avg=sum/(cols*rows);return {avg,noise:Math.sqrt(Math.max(0,sq/(cols*rows)-avg*avg))}
}
function markPlan(ctx,L,model,demo=false){
 const m=model.wm,{W,H,t,bottom,mx}=L,text=m.text.trim()||(demo&&model.demo?'tempo':'');
 const logo=m.kind==='logo';
 if(!m.enabled||!(logo?m.logo:text))return null;
 let w,h,type=null;
 if(logo){
  const img=m.logo.img;w=m.lsize*W/100;h=w*img.height/img.width
 }else{
  type=planType(ctx,text,m.font,m.tracking,m.size);
  w=type.width;h=type.height
 }
 const footer=L.band||(m.position==='auto'&&['scope','film','gallery'].includes(t.id));
 const footerH=L.barHeight||bottom;
 const scale=Math.min(1,(footer&&t.id==='gallery'?W*.52:W*.8)/w,(footer?footerH*.72:Math.min(260,H*.3))/h);
 w*=scale;h*=scale;
 const margin=Math.min((W-w)/2,Math.max(38,mx+32)),vert=Math.min(36+(footer?0:Math.min(L.top,L.bottom)),(H-h)*.28);
 let best,options;
 if(L.band){
  const gallery=t.id==='gallery', edge=Math.max(44,mx);
  const left=gallery?mx+244:edge,right=W-edge-w;
  let pos=m.position==='custom'?clamp(m.x*(W-w),gallery?mx+223:0,W-w):m.position==='bl'?left:m.position==='br'||gallery?right:(W-w)/2;
  options=[[pos,H-(footerH+h)/2,0]]
 }else if(m.position==='custom')options=[[m.x*(W-w),m.y*(H-h),0]];
 else if(footer)options=[[t.id==='gallery'?W-mx-w:(W-w)/2,H-(bottom+h)/2,0]];
 else{
  const anchor=(pos,bias)=>[pos==='center'||pos[1]==='c'?(W-w)/2:pos[1]==='l'?margin:W-w-margin,pos==='center'?(H-h)/2:pos[0]==='t'?vert:H-h-vert,bias];
  options=m.position==='auto'?[anchor('br',0),anchor('bl',5),anchor('tr',13),anchor('tl',16)]:[anchor(m.position,0)]
 }
 for(const [x,y,bias] of options){
  const {noise,avg}=sample(ctx,x,y,w,h,L),score=noise+bias+Math.min(avg,255-avg)*.08;
  if(!best||score<best.score)best={x,y,w,h,score,type,scale,text,logo,light:m.ink==='auto'?avg<155:m.ink==='white'}
 }
 return best
}
function stamp(ctx,L,b,m){
 if(!b)return;ctx.save();ctx.scale(ctx.canvas.width/L.W,ctx.canvas.height/L.H);ctx.globalAlpha=m.opacity/100;
 if(b.logo){
  const img=m.logo.img;
  if(m.tint==='origin')ctx.drawImage(img,b.x,b.y,b.w,b.h);
  else{
   const mask=document.createElement('canvas');mask.width=img.width;mask.height=img.height;
   const pen=mask.getContext('2d');pen.drawImage(img,0,0);pen.globalCompositeOperation='source-in';
   pen.fillStyle=m.tint==='white'?'white':'black';pen.fillRect(0,0,img.width,img.height);
   ctx.drawImage(mask,b.x,b.y,b.w,b.h)
  }
 }
 else{
  ctx.fillStyle=b.light?'#ffffff':'#141414';
  if(b.light){ctx.shadowBlur=3*ctx.canvas.width/L.W;ctx.shadowColor='#00000073';ctx.shadowOffsetY=ctx.canvas.width/L.W}
  drawType(ctx,b.type,b.x,b.y,b.scale)
 }
 ctx.restore()
}
function drawSize(L,target){
 const scale=Math.min(target/L.W,8192/L.H,Math.sqrt(9000000/(L.W*L.H)));
 return [Math.max(1,Math.round(L.W*scale)),Math.max(1,Math.round(L.H*scale))]
}
function paintTemplates(){
 all('.template canvas').forEach((c,i)=>{
  const t=themes[i],model={...s,theme:i,pad:t.pad,gap:t.gap,bg:t.bg,splits:{}};
  const L=arrange(model,true);
  if(!s.frames.length){c.getContext('2d').clearRect(0,0,c.width,c.height);return}
  renderBase(c,model,L,true)
 })
}
function place(){
 if(!layoutNow||!s.frames.length)return;
 const full=stage.classList.contains('full');
 const W=viewport.clientWidth-68,H=viewport.clientHeight-(full?36:12);
 const ar=layoutNow.W/layoutNow.H;
 // Keep tall strips legible in the enlarged view and let the viewport scroll.
 const minW=full?Math.round(H*.75):W<410?94:132;
 const w=Math.min(W,Math.max(minW,Math.round(H*ar)));
 paper.style.width=w+'px';paper.style.height=Math.round(w/ar)+'px'
}
function paint(){
 if(frameRAF){cancelAnimationFrame(frameRAF);frameRAF=0}
 const L=layoutNow=arrange(s);$('composition').classList.toggle('edited',!!Object.keys(s.splits).length||s.gap!==L.t.gap||s.bg!==L.t.bg||s.pad!==L.t.pad);const empty=!s.frames.length;
 $('focus').disabled=empty;paper.hidden=empty;$('empty').hidden=!empty;$('foot').hidden=empty;$('dimensions').textContent=empty?'等待导入':outSize(L);
 if(empty)return;
 $('gap').max=Math.max(1,L.maxGap);range('gap',L.g);
 const [w,h]=drawSize(L,1080);
 if(preview.width!==w)preview.width=w;if(preview.height!==h)preview.height=h;place();
 const ctx=renderBase(preview,s,L);
 stampBox=markPlan(ctx,L,s,!$('mark').hidden);stamp(ctx,L,stampBox,s.wm);seamUI(L)
}
function repaint(){if(!frameRAF)frameRAF=requestAnimationFrame(paint)}
function flash(){
 const c=layoutNow.cells[s.selected];if(!c)return;const el=$('outline');
 Object.assign(el.style,{left:c.x/layoutNow.W*100+'%',top:c.y/layoutNow.H*100+'%',width:c.w/layoutNow.W*100+'%',height:c.h/layoutNow.H*100+'%'});
 el.classList.add('show');clearTimeout(outlineTimer);outlineTimer=setTimeout(()=>el.classList.remove('show'),780)
}
function seamUI(L){
 const box=$('handles');
 if(box.children.length!==L.seams.length){
  box.replaceChildren();L.seams.forEach((_,i)=>{
   const el=document.createElement('div');el.className='seam';el.tabIndex=0;el.setAttribute('role','separator');el.title='拖动调整分隔线，双击恢复默认布局';
   el.onpointerdown=e=>startDivider(e,i,el);el.ondblclick=()=>{remember();s.splits={};paint()};
   el.onkeydown=e=>{const d=layoutNow.seams[i];if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();remember();moveDivider(d,['ArrowLeft','ArrowUp'].includes(e.key)?-12:12);paint()}};
   box.append(el)
  })
 }
 L.seams.forEach((d,i)=>{
  const el=box.children[i],v=d.axis==='x';el.classList.toggle('vert',v);
  el.setAttribute('aria-orientation',v?'vertical':'horizontal');el.setAttribute('aria-label','调整分隔线 '+(i+1));el.setAttribute('aria-valuenow',Math.round(100*d.lengths[d.i]/(d.lengths[d.i]+d.lengths[d.i+1])));
  Object.assign(el.style,{left:d.x/L.W*100+'%',top:d.y/L.H*100+'%',width:v?'14px':d.len/L.W*100+'%',height:v?d.len/L.H*100+'%':'14px'});
  const grip=!v&&d.x+d.len>=L.W-L.mx-1;
  if(grip&&!el.firstChild)el.innerHTML='<b>'+icon('handle')+'</b>';
  if(!grip&&el.firstChild)el.replaceChildren()
 })
}

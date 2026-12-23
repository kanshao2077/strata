let from=null,addMode=false,tipTimer;
function choose(index=null,append=false){
 addMode=append;
 replaceAt=index;$('files').multiple=index===null;$('files').click()
}
function selectImage(i,reveal=true){
 if(!s.frames[i])return;
 s.selected=i;cropUI();flash();
 if(reveal){
  const b=layoutNow.cells[i],scale=paper.offsetHeight/layoutNow.H;
  if(paper.offsetHeight>viewport.clientHeight)viewport.scrollTop=(b.y+b.h/2)*scale-viewport.clientHeight/2
 }
}
function reorder(i,j){
 if(i===j||j<0||j>=s.frames.length||!s.frames[i])return;
 remember();s.frames.splice(j,0,s.frames.splice(i,1)[0]);s.selected=j;sync();selectImage(j)
}
function remove(i){
 remember();s.frames.splice(i,1);s.splits={};if(s.selected>i)s.selected--;if(!s.frames.length)s.demo=false;sync()
}
function drawThumb(thumb,f){
 photo(thumb.getContext('2d'),{...f,x:.5,y:.5,z:1},{w:thumb.width,h:thumb.height,x:0,y:0},1,1)
}
function updateList(){
 const list=$('list');list.replaceChildren();
 s.frames.forEach((f,i)=>{
  const row=document.createElement('div');row.className='frame';row.dataset.index=i;row.draggable=true;
  row.innerHTML='<span class="grip">'+icon('grip')+'</span>';
  const tile=button('',f.name+' · 选择第 '+(i+1)+' 张',()=>selectImage(i));tile.className='thumb';tile.dataset.no=num(i+1);
  const thumb=document.createElement('canvas');thumb.width=500;thumb.height=204;
  drawThumb(thumb,f);
  tile.append(thumb);row.append(tile);tile.ondblclick=()=>s.demo?choose():choose(i);const tools=document.createElement('div');tools.className='tools';
  const up=button('up','前移',()=>reorder(i,i-1)),down=button('lower','后移',()=>reorder(i,i+1));
  up.disabled=i===0;down.disabled=i===s.frames.length-1;tools.append(up,down);
  if(!s.demo)tools.append(button('replace','替换这张图',()=>choose(i)));
  tools.append(button('close','移除这张图',()=>remove(i)));row.append(tools);list.append(row);
  row.ondragstart=e=>{from=i;e.dataTransfer.setData('text/plain',String(i));e.dataTransfer.effectAllowed='move'};
  row.ondragover=e=>{if(from===null)return;e.preventDefault();e.dataTransfer.dropEffect='move';if(from!==i){row.classList.add('target');row.classList.toggle('after',from<i)}};
  row.ondragleave=e=>{if(!row.contains(e.relatedTarget))row.classList.remove('target')};
  row.ondrop=e=>{if(from===null)return;e.preventDefault();reorder(from,i);from=null};
  row.ondragend=()=>{from=null;all('.target').forEach(el=>el.classList.remove('target'))}
 })
}
async function importPhotos(files,at=null,append=false){
 if(loading){notify('正在读取上一组图片，请稍候');return}
 if(!files.length)return;loading=true;$('export').disabled=true;
 clearTimeout(tipTimer);
 const next=[],started=performance.now(),tip=$('demoTip');let failed=0;
 for(const file of files){
  if(performance.now()-started>250)tip.textContent='正在读取 '+(next.length+failed+1)+' / '+files.length;
  try{const image=await readPhoto(file);next.push(newFrame(image,file.name))}catch{failed++}
 }
 loading=false;tip.textContent=imageHint();
 if(!next.length){$('export').disabled=!s.frames.length;notify('无法读取图片，请使用 PNG、JPG 或 WebP');return}
 remember();
 const replacing=at!==null&&!s.demo&&s.frames[at];
 if(replacing){s.frames[at]=next[0];s.selected=at}
 else if(append&&!s.demo&&s.frames.length){s.frames.push(...next);s.splits={}}
 else{
  s.demo=false;s.frames=next;s.selected=0;s.splits={};s.ratio='原图';
  if([3,4].includes(s.theme))themeSet(0);
  $('width').value='auto';viewport.scrollTop=0;$('list').scrollTop=0;$('list').scrollLeft=0
 }
 sync();
 tip.textContent=replacing?'已替换第 '+(at+1)+' 张':append?'已追加 '+next.length+' 张图片':'已自动拼接 '+next.length+' 张图片';
 tipTimer=setTimeout(()=>{tip.textContent=imageHint()},2200);
 if(failed)notify('已跳过 '+failed+' 个无法读取的文件');
 if(append){
  const list=$('list');list.scrollTop=list.scrollHeight;list.scrollLeft=list.scrollWidth
 }
}
async function loadLogo(file){
 if(!file)return;
 try{
  const raw=await readPhoto(file),c=document.createElement('canvas'),k=Math.min(1,1080/Math.max(raw.width,raw.height));
  c.width=Math.max(1,Math.round(raw.width*k));c.height=Math.max(1,Math.round(raw.height*k));
  const ctx=c.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(raw,0,0,c.width,c.height);
  const url=c.toDataURL(),img=await decode(url);
  remember();s.wm.logo={img,url};s.wm.kind='logo';s.wm.enabled=true;sync(false);storeMark()
 }catch{notify('无法读取 Logo，试试透明背景的 PNG 图片')}
}
$('files').onchange=e=>{importPhotos(Array.from(e.target.files),replaceAt,addMode);replaceAt=null;e.target.value=''};
$('logoFile').onchange=e=>{loadLogo(e.target.files[0]);e.target.value=''};
for(const id of ['import','empty'])$(id).onclick=()=>choose();
$('more').onclick=()=>choose(null,!s.demo&&!!s.frames.length);
$('logoPick').onclick=()=>$('logoFile').click();
$('logoPick').title='选择或拖入一张 Logo 图片';
$('clear').onclick=()=>{remember();s.frames=[];s.selected=0;s.demo=false;s.splits={};sync();notify('已清空画布，可以撤销')};
$('undo').onclick=()=>travel(true);$('redo').onclick=()=>travel(false);
$('resetLayout').onclick=()=>{remember();themeSet(s.theme);sync(false)};
let levels=0,dropTarget=null;
const isFiles=e=>Array.from(e.dataTransfer.types).includes('Files');
document.addEventListener('dragenter',e=>{if(isFiles(e)&&!document.querySelector('dialog[open]')){levels++;$('drop').hidden=false}});
function targetAt(e){
 if(e.target.closest('#logoSettings'))return 'logo';
 if(s.demo)return null;
 if(e.target.closest('#more'))return 'append';
 const row=e.target.closest('.frame');
 if(row)return Number(row.dataset.index);
 if(!e.target.closest('#paper'))return null;
 const p=point(e);
 return layoutNow.cells.find(c=>p.x>=c.x&&p.x<c.x+c.w&&p.y>=c.y&&p.y<c.y+c.h)?.i??null
}
function resetDrop(){levels=0;$('drop').hidden=true;dropTarget=null;all('.receiving').forEach(el=>el.classList.remove('receiving'));$('outline').classList.remove('show')}
document.addEventListener('dragover',e=>{
 if(!isFiles(e))return;e.preventDefault();if(document.querySelector('dialog[open]'))return;
 const n=Array.from(e.dataTransfer.items).filter(x=>x.kind==='file').length;
 const target=n===1||e.target.closest('#logoSettings')?targetAt(e):e.target.closest('#more')&&!s.demo?'append':null;
 if(dropTarget===target&&!$('drop').hidden&&$('drop').dataset.ready==='yes')return;
 dropTarget=target;$('drop').hidden=false;$('drop').dataset.ready='yes';
 $('drop').classList.toggle('partial',target!==null);
 $('dropText').textContent=target==='logo'?'松开后设为 Logo':target===null?(s.demo?'松开后自动拼成长图':'松开后换整组，自动拼成长图'):target==='append'?'松开后追加图片':'松开后替换第 '+(target+1)+' 张';
 all('.receiving').forEach(el=>el.classList.remove('receiving'));
 if(typeof target==='number'){
  all('.frame')[target]?.classList.add('receiving');
  const prev=s.selected;s.selected=target;flash();clearTimeout(outlineTimer);s.selected=prev
 }else $('outline').classList.remove('show')
});
document.addEventListener('dragleave',e=>{if(isFiles(e)&&--levels<=0){resetDrop();$('drop').dataset.ready=''}});
document.addEventListener('drop',e=>{
 if(!isFiles(e))return;e.preventDefault();const files=Array.from(e.dataTransfer.files),target=targetAt(e);
 resetDrop();$('drop').dataset.ready='';
 if(document.querySelector('dialog[open]'))return;
 if(target==='logo'){
  if(files.length===1)loadLogo(files[0]);else notify('请只拖入一张 Logo 图片');
  return
 }
 importPhotos(files,files.length===1&&typeof target==='number'?target:null,target==='append')
});
document.addEventListener('paste',e=>{
 if(document.querySelector('dialog[open]'))return;
 const items=Array.from(e.clipboardData.files);if(!items.length)return;
 e.preventDefault();importPhotos(items,null,items.length===1&&!s.demo)
});
function changeMark(fn){
 remember();fn(s.wm);syncMark();paint();storeMark()
}
$('enable').onclick=()=>changeMark(w=>w.enabled=!w.enabled);
$('logoRemove').onclick=()=>changeMark(w=>w.logo=null);
$('erase').onclick=()=>{changeMark(w=>w.text='');$('signature').focus()};
all('#kinds button').forEach(el=>el.onclick=()=>{if(el.dataset.value!==s.wm.kind)changeMark(w=>w.kind=el.dataset.value)});
for(const id of ['ink','position','band','tint'])$(id).onchange=e=>changeMark(w=>{w[id]=e.target.value;if(id==='band'){w.position='auto';if(w.kind==='text')w.ink='auto'}});
for(const id of ['gap','pad','size','opacity','bg','signature','tracking']){
 const el=$(id);let started=false;
 el.oninput=()=>{
  if(!started){remember();started=true}
  const v=el.value;
  if(id==='gap'||id==='pad'||id==='bg'){
   s[id]=id==='bg'?v:Number(v);if(id==='bg')sync(false);else range(id,v)
  }else{
   const key=id==='signature'?'text':id==='size'&&s.wm.kind==='logo'?'lsize':id;
   s.wm[key]=key==='text'?v:Number(v);syncMark();storeMark()
  }
  repaint()
 };
 el.onchange=el.onblur=()=>{started=false}
}
function zoomBy(delta,reset=false){
 const f=s.frames[s.selected];if(!f)return;
 const z=reset?1:clamp(Math.round((f.z+delta)*100)/100,1,5);if(z===f.z&&!reset)return;
 remember();f.z=z;if(reset){f.x=.5;f.y=.5}cropUI();paint();flash()
}
$('less').onclick=()=>zoomBy(-.1);$('plus').onclick=()=>zoomBy(.1);$('recenter').onclick=()=>zoomBy(0,true);
function point(e){
 const b=preview.getBoundingClientRect();return {x:(e.clientX-b.left)/b.width*layoutNow.W,y:(e.clientY-b.top)/b.height*layoutNow.H}
}
function onMark(p){
 const b=stampBox;if(!b)return false;
 const padding=Math.max(10,6*layoutNow.W/preview.clientWidth);
 return p.x>b.x-padding&&p.x<b.x+b.w+padding&&p.y>b.y-padding&&p.y<b.y+b.h+padding
}
function start(e,mode,more={}){
 if(drag||!e.isPrimary||e.button!==0)return;
 e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);
 drag={mode,id:e.pointerId,before:snapshot(),start:point(e),...more}
}
function startDivider(e,i,el){
 start(e,'divider',{el,d:layoutNow.seams[i]});el.classList.add('dragging')
}
function moveDivider(d,delta){
 const v=d.lengths.slice(),i=d.i,pair=v[i]+v[i+1];
 const min=Math.min(85,pair*.2,d.span/v.length*.35);
 v[i]=clamp(v[i]+delta,min,pair-min);v[i+1]=pair-v[i];s.splits[d.key]=v
}
preview.onpointerdown=e=>{
 if(stage.classList.contains('full')||drag)return;
 const p=point(e);
 if(onMark(p)){start(e,'mark',{box:stampBox});return}
 const c=layoutNow.cells.find(r=>p.x>=r.x&&p.x<r.x+r.w&&p.y>=r.y&&p.y<r.y+r.h);
 if(!c)return;selectImage(c.i,false);
 const f=s.frames[c.i];start(e,'pan',{crop:source(f,c),i:c.i})
};
preview.onpointermove=e=>{if(!drag&&!stage.classList.contains('full'))preview.style.cursor=onMark(point(e))?'move':'grab'};
preview.ondblclick=e=>{if(!stage.classList.contains('full')&&!onMark(point(e)))zoomBy(0,true)};
document.addEventListener('pointermove',e=>{
 if(!drag||drag.id!==e.pointerId)return;
 const p=point(e),dx=p.x-drag.start.x,dy=p.y-drag.start.y;
 if(!drag.changed&&Math.hypot(dx,dy)<3)return;
 if(drag.mode==='divider')moveDivider(drag.d,drag.d.axis==='x'?dx:dy);
 else if(drag.mode==='mark'){
  const {x,y,w,h}=drag.box;
  s.wm.position='custom';s.wm.x=clamp((x+dx)/(layoutNow.W-w),0,1);s.wm.y=clamp((y+dy)/(layoutNow.H-h),0,1);$('position').value='custom'
 }else{
  const f=s.frames[drag.i],old=drag.before.frames[drag.i],r=drag.crop;
  if(r.rx>.01)f.x=clamp(old.x-dx/r.rx,0,1);
  if(r.ry>.01)f.y=clamp(old.y-dy/r.ry,0,1);
  if(r.rx<=.01&&r.ry<=.01){if(!drag.hint)notify('画面已完整显示，点下方 + 放大后可移动');drag.hint=true;return}
 }
 drag.changed=true;$('outline').classList.remove('show');repaint()
});
function finish(e){
 if(!drag||e.pointerId!==drag.id)return;drag.el?.classList.remove('dragging');
 if(drag.changed){
  remember(drag.before);if(drag.mode==='mark')storeMark();
  cropUI();paint();paintTemplates()
 }
 drag=null
}
document.addEventListener('pointerup',finish);document.addEventListener('pointercancel',finish);
function full(){
 stage.classList.toggle('full');const b=stage.classList.contains('full');
 $('focus').innerHTML=icon(b?'collapse':'expand');$('focus').title=b?'退出预览 (Esc)':'放大预览';$('focus').setAttribute('aria-label',$('focus').title);
 preview.style.cursor=b?'zoom-out':'';place();
 const cell=layoutNow.cells[s.selected];
 if(cell)viewport.scrollTop=Math.max(0,cell.y*paper.offsetHeight/layoutNow.H)
}
$('focus').onclick=full;preview.onclick=()=>{if(stage.classList.contains('full'))full()};
document.addEventListener('keydown',e=>{
 if(document.querySelector('dialog[open]'))return;
 if(e.key==='Escape'&&stage.classList.contains('full'))full();
 if(e.target.matches('input,select,textarea'))return;
 if((e.metaKey||e.ctrlKey)&&['z','y'].includes(e.key.toLowerCase())){e.preventDefault();travel(!e.shiftKey&&e.key.toLowerCase()==='z')}
});
new ResizeObserver(place).observe(viewport);
all('button[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('help').onclick=()=>$('instructions').showModal();
function outputW(){
 const width=$('width').value;
 if(width!=='auto')return Number(width==='custom'?$('custom').value:width);
 const ratio=layoutNow.W/layoutNow.H;
 const native=s.demo?1080:s.frames.reduce((m,f)=>Math.max(f.w,m),240);
 return Math.max(240,Math.floor(Math.min(2160,native,16384*ratio,Math.sqrt(24000000*ratio))))
}
function outputH(L){return Math.max(1,Math.round(outputW()*L.H/L.W))}
function outSize(L){return outputW()+' × '+outputH(L)+' px'}
function actualMark(){return s.wm.enabled&&(s.wm.kind==='logo'?!!s.wm.logo:!!s.wm.text.trim())}
function saveState(){
 $('customRow').hidden=$('width').value!=='custom';$('qualityRow').hidden=$('format').value!=='jpeg';range('quality',$('quality').value,'%');
 const w=outputW(),h=outputH(layoutNow);
 const invalid=!Number.isInteger(w)||w<240||w>8192;
 const large=h>16384||w*h>32000000;
 $('width').options[0].textContent=$('width').value==='auto'?'自动 · '+w+' px':'自动 · 推荐';
 $('summary').textContent=invalid?'请输入宽度':outSize(layoutNow)+'  ·  '+s.frames.length+' 张  ·  '+(actualMark()?'含'+(s.wm.kind==='logo'?' Logo':'文字水印'):'无水印');
 $('warning').textContent=invalid?'宽度应为 240 到 8192 之间的整数。':large?($('width').value==='auto'?'图片过长，请减少张数或选择固定画布比例。':'超出尺寸上限，请改用自动宽度。'):s.wm.enabled&&!actualMark()?'还没设置个人水印。直接保存将导出无水印图片。':s.demo?'当前导出的是示例图片。':'';
 if(s.demo&&demoQuality!=='full'&&!invalid&&!large)$('warning').textContent=demoQuality==='loading'?'正在加载清晰示例图。你也可以直接导入自己的图片。':'网络连接失败，当前示例仅供低清预览。';
 $('download').disabled=invalid||large||(s.demo&&demoQuality==='loading');$('dimensions').textContent=invalid?'自定义尺寸':outSize(layoutNow)
}
for(const id of ['format','width','quality','custom'])$(id).oninput=saveState;
$('export').onclick=()=>{paint();saveState();$('saveDialog').showModal()};
$('download').onclick=async()=>{
 const w=outputW(),h=outputH(layoutNow),format=$('format').value;
 if($('download').disabled||!s.frames.length)return;
 const canvas=document.createElement('canvas');$('download').disabled=true;
 try{
  canvas.width=w;canvas.height=h;
  const ctx=renderBase(canvas,s,layoutNow);if(actualMark())stamp(ctx,layoutNow,stampBox,s.wm);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/'+format,Number($('quality').value)/100));
  if(!blob||!blob.size)throw Error('canvas');
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);
  a.download='STRATA-'+themes[s.theme].name+'-'+w+'x'+h+'-'+Date.now().toString().slice(-6)+'.'+(format==='png'?'png':'jpg');
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);$('saveDialog').close();notify('图片已生成 · '+w+' × '+h+' px')
 }catch{$('warning').textContent='导出失败，请尝试较小的宽度。'}
 finally{canvas.width=canvas.height=1;$('download').disabled=false}
};
function panelTab(mark){
 $('composition').hidden=mark;$('mark').hidden=!mark;
 $('layoutTab').setAttribute('aria-selected',!mark);$('markTab').setAttribute('aria-selected',mark);
 paint()
}
$('layoutTab').onclick=()=>panelTab(false);$('markTab').onclick=()=>panelTab(true);
document.querySelector('.tabs').onkeydown=e=>{
 if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
 const mark=$('mark').hidden;panelTab(mark);$(mark?'markTab':'layoutTab').focus()
};
function applyTheme(i){
 remember();themeSet(i);if([3,4].includes(i)&&!ratios[s.ratio])s.ratio='3:4';
 sync(false)
}
$('compare').onclick=()=>{
 $('looks').replaceChildren();
 themes.forEach((t,i)=>{
  const entry=button('',t.name,()=>{$('lookbook').close();if(i!==s.theme)applyTheme(i)});
  const model=i===s.theme?s:{...s,theme:i,ratio:[3,4].includes(i)&&!ratios[s.ratio]?'3:4':s.ratio,pad:t.pad,gap:t.gap,bg:t.bg,splits:{}};
  const L=arrange(model),c=document.createElement('canvas');[c.width,c.height]=drawSize(L,560);
  const ctx=renderBase(c,model,L);stamp(ctx,L,markPlan(ctx,L,model,!$('mark').hidden),model.wm);
  const wrap=document.createElement('div');wrap.append(c);entry.append(wrap,document.createTextNode(t.name));activate(entry,i===s.theme);
  $('looks').append(entry)
 });
 $('lookbook').showModal()
};
const demoFull='DEMO_FULL';
let demoQuality=demoFull?'loading':'full';
async function refineDemo(canvas){
 // Frames and undo snapshots share this demo canvas. Never replace the current project.
 try{
  const img=await decode(demoFull);
  canvas.getContext('2d').drawImage(img,0,0);
  demoQuality='full'
 }catch{demoQuality='preview'}
 $('demo').textContent=demoQuality==='full'?'示例':'示例 · 低清';
 if(!s.demo)return;
 if(demoQuality==='full'){
  all('.thumb canvas').forEach((c,i)=>drawThumb(c,s.frames[i]));
  paint();paintTemplates()
 }
 if($('saveDialog').open)saveState()
}
async function init(){
 buildControls();
 try{
  const saved=JSON.parse(localStorage.getItem(prefKey));
  if(saved){
   const url=saved.logo;
   s.wm={...wmDefault,...saved,logo:null};
   if(!Object.hasOwn(faces,s.wm.font))s.wm.font=wmDefault.font;
   lastBuiltin=s.wm.font;
   if(typeof url==='string'&&url.startsWith('data:image/png;base64,'))s.wm.logo={url,img:await decode(url)}
  }
 }catch{}
 let img;
 try{img=await decode('DEMO_INITIAL')}
 catch{s.demo=false;sync();return}
 if(!s.demo)return;
 if(demoFull){
  const canvas=document.createElement('canvas');canvas.width=928;canvas.height=1232;
  canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
  img=canvas
 }
 s.frames=[newFrame(img,'远景',0,416),newFrame(img,'中景',416,407),newFrame(img,'人物',823,409)];
 sync();
 if(demoFull){
  if(document.readyState==='complete')refineDemo(img);
  else window.addEventListener('load',()=>refineDemo(img),{once:true})
 }
}
init();

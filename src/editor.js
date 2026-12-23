'use strict';
const $=id=>document.getElementById(id), all=sel=>Array.from(document.querySelectorAll(sel));
const art={
 undo:'M8 4 3 9l5 5 M3 9h12a6 6 0 0 1 0 12h-4',
 redo:'m16 4 5 5-5 5 M21 9H9a6 6 0 0 0 0 12h4',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2c-1 .8-2 1.1-2 2.8M12 17h.01',
 down:'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
 add:'M12 5v14M5 12h14',minus:'M5 12h14',close:'m6 6 12 12M6 18 18 6',
 layout:'M3 3h18v7H3zM3 14h7v7H3zM14 14h7v7h-7z',
 images:'M8 3h12q1 0 1 1v12q0 1-1 1H8q-1 0-1-1V4q0-1 1-1M3 7v12q0 2 2 2h12M7 14l4-4 3 3 3-3 4 4M16 7h.1',
 trash:'M3 6h18M9 6V3h6v3M5 6l1.1 14q.1 1 1.3 1h9.2q1.2 0 1.3-1L19 6M10 10v7m4-7v7',
 shield:'M12 2 3.8 5v6q0 7 8.2 11 8.2-4 8.2-11V5zM8 12l2.5 2.5L16 9',
 size:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5M8 9h8v6H8z',
 expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 collapse:'M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6',
 crop:'M7 2v15h15M2 7h15v15',reset:'M4 5v5h5M4 10a8.4 8.4 0 1 1 1 7',
 sliders:'M3 7h3m6 0h9M9 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6M3 17h9m6 0h3m-6-3a3 3 0 1 1 0 6 3 3 0 0 1 0-6',
 pipette:'m14 6 3-3a2.8 2.8 0 1 1 4 4l-3 3M12 4l8 8M14 7 4 17l-1 4 4-1L17 10',
 stamp:'M5 18v-2a3 3 0 0 1 3-3h1c1-2-1-4-1-7a4 4 0 0 1 8 0c0 3-2 5-1 7h1a3 3 0 0 1 3 3v2zM5 22h14',
 type:'M4 8V4h16v4M12 4v16M8 20h8',
 photo:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M3 17l5-5 4 4 4-5 5 6M14 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0',
 grip:'M9 5h.3M9 12h.3M9 19h.3M15 5h.3M15 12h.3M15 19h.3',
 up:'M12 20V4m-7 7 7-7 7 7',lower:'M12 4v16m-7-7 7 7 7-7',replace:'M3 7h17l-4-4M21 17H4l4 4',handle:'M5 9h14M5 15h14'
};
function icon(key){return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(key==='grip'?2.8:1.55)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+art[key]+'"/></svg>'}
all('[data-i]').forEach(el=>{el.insertAdjacentHTML('afterbegin',icon(el.dataset.i));if(el.title)el.setAttribute('aria-label',el.title)});
const num=n=>String(n).padStart(2,'0'),clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const themes=[
 {name:'连帧',desc:'横图连续铺满，适合三联或四联',id:'stack',bg:'#000000',gap:0,pad:0,top:0,bottom:0},
 {name:'宽银幕',desc:'上下黑场与细分隔，适合电影远景',id:'scope',bg:'#000000',gap:7,pad:0,top:52,bottom:100},
 {name:'底片',desc:'两侧齿孔与细小帧号',id:'film',bg:'#101010',gap:18,pad:50,top:32,bottom:74},
 {name:'封面',desc:'第一张作为主画面，后续图片补充细节',id:'feature',bg:'#101010',gap:11,pad:36,top:0,bottom:0},
 {name:'分屏',desc:'竖构图并排，适合人物和对照场景',id:'split',bg:'#0e0e0e',gap:5,pad:0,top:0,bottom:0},
 {name:'画册',desc:'从图片提取色卡，在留白处签名',id:'gallery',bg:'#f1f1f1',gap:14,pad:64,top:64,bottom:128}
];
const ratios={'原图':0,'3:4':.75,'4:5':.8,'1:1':1,'9:16':.5625,'16:9':16/9};
const colors=['#000000','#303030','#858585','#f1f1f1','#ffffff'];
const wmDefault={enabled:true,kind:'text',band:'none',tint:'origin',text:'',font:'italic',tracking:null,ink:'auto',size:34,lsize:16,opacity:78,position:'auto',x:.7,y:.9,logo:null};
const prefKey='diezhen.stamp.1';
let s={frames:[],selected:0,demo:true,theme:0,ratio:'原图',gap:0,pad:0,bg:colors[0],splits:{},wm:{...wmDefault}};
let undo=[],redo=[],timer,layoutNow,stampBox=null,frameRAF=0,saveTimer,outlineTimer,loading=false,drag=null,replaceAt=null;
const preview=$('preview'),paper=$('paper'), stage=$('stage'), viewport=$('viewport');
function notify(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,3000)}
function snapshot(){return {...s,frames:s.frames.map(f=>({...f})),wm:{...s.wm},splits:Object.fromEntries(Object.entries(s.splits).map(([k,v])=>[k,[...v]]))}}
function remember(before=snapshot()){
 undo.push(before);if(undo.length>24)undo.shift();redo=[];historyUI()
}
function historyUI(){$('undo').disabled=!undo.length;$('redo').disabled=!redo.length}
function travel(back){
 const a=back?undo:redo,b=back?redo:undo;if(!a.length||loading||drag)return;
 b.push(snapshot());s=a.pop();sync();storeMark()
}
function storeMark(){
 clearTimeout(saveTimer);saveTimer=setTimeout(persist,160)
}
function persist(){
 const data={...s.wm,logo:s.wm.logo?.url||null};
 if(faces[s.wm.font]?.custom){data.font=lastBuiltin;data.tracking=null}
 try{localStorage.setItem(prefKey,JSON.stringify(data))}
 catch{try{localStorage.setItem(prefKey,JSON.stringify({...data,logo:null}))}catch{}notify('浏览器未能保存全部水印设置，本次仍可使用')}
}
window.addEventListener('pagehide',()=>{if(saveTimer)persist()});
function newFrame(img,name,sy=0,h=img.naturalHeight||img.height){
 return {img,w:img.naturalWidth||img.width,h,sy,name,x:.5,y:.5,z:1}
}
function decode(url){
 return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error('图片读取失败'));img.src=url})
}
async function readPhoto(file){
 if(!file||file.type==='image/svg+xml'||/\.svgz?$/i.test(file.name))throw Error('请选择静态图片');
 const url=URL.createObjectURL(file);try{return await decode(url)}finally{URL.revokeObjectURL(url)}
}
function button(name,title,fn){
 const b=document.createElement('button');b.type='button';b.title=title;b.setAttribute('aria-label',title);
 if(name){b.className='icon';b.innerHTML=icon(name)}b.onclick=fn;return b
}
function themeSet(i){
 const t=themes[i];Object.assign(s,{theme:i,gap:t.gap,bg:t.bg,pad:t.pad,splits:{}})
}
function range(id,val,suffix=' px'){
 const node=$(id);node.value=val;node.style.setProperty('--pct',(val-node.min)/(node.max-node.min)*100+'%');$(id+'Out').textContent=val+suffix
}
function buildControls(){
 themes.forEach((t,i)=>{
  const el=button('',t.name+' · '+t.desc,()=>{if(s.theme!==i)applyTheme(i)});
  el.className='template';const c=document.createElement('canvas');c.width=208;c.height=216;el.append(c,document.createTextNode(t.name));$('templates').append(el)
 });
 Object.entries(ratios).forEach(([name,ar])=>{
  const b=button('',ar?name:'自动长拼，保留完整画面',()=>{
   if(s.ratio===name&&ar)return;remember();s.ratio=name;s.splits={};
   if(!ar){s.frames.forEach(f=>Object.assign(f,{x:.5,y:.5,z:1}));if([3,4].includes(s.theme))themeSet(0)}
   sync(false)
  });b.dataset.value=name;
  const r=ar||.7;b.innerHTML='<b><i style="width:'+Math.round(18*Math.min(1,r))+'px;height:'+Math.round(18*Math.min(1,1/r))+'px"></i></b>'+(ar?name:'自动长拼');
  $('ratios').append(b)
 });
 colors.forEach((color,i)=>{
  const b=button('',['纯黑','炭灰','中灰','浅灰','纯白'][i],()=>{if(s.bg!==color){remember();s.bg=color;sync(false)}});
  b.style.backgroundColor=color;b.dataset.value=color;$('swatches').append(b)
 });
}
function activate(el,yes){el.classList.toggle('active',yes);el.setAttribute('aria-pressed',String(yes))}
function syncMark(){
 const w=s.wm,logo=w.kind==='logo';
 $('enable').setAttribute('aria-checked',w.enabled);$('waterControls').hidden=!w.enabled;
 all('#kinds button').forEach(b=>activate(b,b.dataset.value===w.kind));
 $('tintLine').hidden=$('logoSettings').hidden=!logo;$('textSettings').hidden=logo;
 if($('signature').value!==w.text)$('signature').value=w.text;
 $('signature').placeholder=s.demo?'tempo  ·  示例署名':'输入你的署名';
 $('erase').hidden=!w.text;$('logoThumb').hidden=$('logoRemove').hidden=!w.logo;
 if(w.logo){
  const c=$('logoThumb'),ctx=c.getContext('2d'),img=w.logo.img,k=Math.min(c.width/img.width,c.height/img.height);
  ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(img,(c.width-img.width*k)/2,(c.height-img.height*k)/2,img.width*k,img.height*k)
 }
 $('logoPick').innerHTML=icon('add')+(w.logo?'更换 Logo':'选择 Logo');
 syncTypePanel(w,logo);
 for(const id of ['position','ink','band','tint'])$(id).value=w[id];
 const band=w.band!=='none';
 for(const opt of $('position').options){
  opt.hidden=band&&['tc','tl','tr','center'].includes(opt.value);
  const names={auto:['自动选位',s.theme===5?'自动靠右':'居中'],bl:['左下角','靠左'],bc:['底部居中','底部居中'],br:['右下角','靠右']};
  if(names[opt.value])opt.textContent=names[opt.value][band?1:0];
  if(opt.value==='bc')opt.hidden=band
 }
 $('sizeLabel').textContent=logo?'宽度':'字号';$('size').min=logo?4:12;$('size').max=logo?44:84;
 range('size',logo?w.lsize:w.size,logo?'%':' px');range('opacity',w.opacity,'%');
 $('wmTip').textContent=logo&&!w.logo?'推荐使用透明背景 PNG。':!logo&&!w.text?(s.demo?'tempo 仅作预览，导出前请填写署名。':'填写署名后，水印会出现在画布上。'):!logo&&faces[w.font]?.custom?'导入的字体仅在本次打开期间有效。':'可拖动水印，设置自动保存在本机。'
}
function imageHint(){
 if(s.demo||!s.frames.length)return '拖入或粘贴图片，自动长拼';
 return matchMedia('(max-width: 850px)').matches?'点缩略图，再用箭头调整顺序':'拖动排序 · 双击缩略图换图'
}
function sync(relist=true){
 historyUI();s.selected=clamp(s.selected,0,Math.max(0,s.frames.length-1));if(relist)updateList();
 $('clear').disabled=!s.frames.length;$('export').disabled=!s.frames.length||loading;
 const fresh=s.demo||!s.frames.length;
 $('demo').hidden=!s.demo;$('demoTip').textContent=imageHint();
 $('images').classList.toggle('fresh',fresh);
 $('import').innerHTML=icon(fresh?'add':'replace')+(fresh?'导入图片':'换一组');
 $('import').title=fresh?'导入图片，自动长拼':'重新导入整组图片，自动长拼，保留个人水印';$('import').setAttribute('aria-label',$('import').title);
 $('compare').disabled=!s.frames.length;
 $('more').innerHTML=icon('add')+(fresh?'导入图片':'追加图片');
 $('count').textContent=s.frames.length;
 all('.template').forEach((el,i)=>activate(el,s.theme===i));
 all('#ratios button').forEach(el=>activate(el,s.ratio===el.dataset.value));
 all('#swatches button').forEach(el=>activate(el,s.bg===el.dataset.value));
 $('bg').value=s.bg;$('bgPicker').classList.toggle('active',!colors.includes(s.bg));$('bgPicker').style.backgroundColor=colors.includes(s.bg)?'':s.bg;
 $('pad').min=s.theme===2?44:0;range('pad',s.pad);range('gap',s.gap);syncMark();cropUI();paint();paintTemplates()
}
function cropUI(){
 const f=s.frames[s.selected],locked=false;
 $('crop').classList.toggle('adjusted',!!f&&(f.z!==1||f.x!==.5||f.y!==.5));$('current').textContent='第 '+(s.selected+1)+' 张';
 $('zoom').textContent=Math.round((f?.z||1)*100)+'%';
 $('less').disabled=locked||!f||f.z<=1;$('plus').disabled=locked||!f||f.z>=5;
 $('recenter').disabled=locked||!f;$('crop').hidden=locked||!f;
 $('guide').textContent=!ratios[s.ratio]&&!Object.keys(s.splits).length&&s.frames.every(f=>f.z===1)?'自动长拼 · 保留原图比例':s.frames.length>1?'拖动画面取景  ·  拖动接缝调整布局':'拖动画面取景  ·  双击还原';
 all('.frame').forEach((el,i)=>el.classList.toggle('active',i===s.selected))
}

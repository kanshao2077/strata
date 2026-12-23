// Pair the CJK and Latin faces explicitly. Only family names are part of the file.
const faces={
 italic:{group:'银幕',name:'片尾',zh:'宋体',cn:'Songti SC',en:'Baskerville',family:'serif',italic:true,space:0},
 title:{group:'银幕',name:'片名',zh:'Noto 黑体',cn:'Noto Sans CJK SC',en:'Futura',weight:500,space:28},
 mono:{group:'银幕',name:'场记',zh:'MiSans',cn:'MiSans',en:'Menlo',family:'monospace',space:4},
 credits:{group:'银幕',name:'字幕',zh:'得意黑',cn:'Smiley Sans',en:'DIN Condensed',weight:700,space:6},
 serif:{group:'纸本',name:'画刊',zh:'Noto 宋体',cn:'Noto Serif CJK SC',en:'Didot',family:'serif',space:4},
 print:{group:'纸本',name:'初印',zh:'汇文明朝',cn:'Huiwen-MinchoGBK',en:'Hoefler Text',family:'serif',space:7},
 page:{group:'纸本',name:'书页',zh:'楷体',cn:'Kaiti SC',en:'Palatino',family:'serif',italic:true,space:2},
 press:{group:'纸本',name:'铅字',zh:'江城解星',cn:'JiangChengJieXingTi',en:'American Typewriter',family:'serif',space:1},
 script:{group:'手写',name:'签名',zh:'竹石体',cn:'YRDZST',en:'Snell Roundhand',family:'cursive',space:0},
 brush:{group:'手写',name:'题字',zh:'江西拙楷',cn:'jiangxizhuokai',en:'Apple Chancery',family:'cursive',space:0},
 pen:{group:'手写',name:'便笺',zh:'沐瑶软笔',cn:'Muyao-Softbrush',en:'Bradley Hand',family:'cursive',space:1},
 sketch:{group:'手写',name:'速写',zh:'小赖手写',cn:'Xiaolai P SC',en:'Shantell Sans',family:'cursive',space:0},
 sans:{group:'现代',name:'留白',zh:'苹方',cn:'PingFang SC',en:'Avenir Next',weight:500,space:5},
 plate:{group:'现代',name:'铭牌',zh:'Noto 宋体',cn:'Noto Serif CJK SC',en:'Copperplate',weight:700,space:18},
 studio:{group:'现代',name:'轮廓',zh:'霞鹜朦胧黑体',cn:'LXGW 975 HazyGo SC',en:'Optima',weight:500,space:11},
 bold:{group:'现代',name:'海报',zh:'MiSans',cn:'MiSans',en:'Montserrat',weight:800,space:-2}
};
let lastBuiltin=wmDefault.font;
const choice=$('typeBook');
let picked='',customIndex=0;
const cjk=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u3000-\u303f\uff01-\uff60]/u;
const fallbacks={
 serif:'"Songti SC","STSong","SimSun",Georgia,serif',
 cursive:'"Kaiti SC","KaiTi","STKaiti","Segoe Script",cursive',
 monospace:'"SFMono-Regular",Consolas,"PingFang SC","Microsoft YaHei",monospace',
 sans:'"PingFang SC","Microsoft YaHei",system-ui,sans-serif'
};
function planType(ctx,text,key,tracking,size){
 const f=faces[key]||faces.italic, space=(tracking??f.space)*size/100;
 // Keep Chinese upright in italic signatures. Avoid splitting Latin ligatures or emoji.
 const runs=[];
 for(const char of text){
  const isHan=cjk.test(char);
  const last=runs[runs.length-1];
  if(last&&(last.isHan===isHan||/[\p{Mark}\u200d]/u.test(char)))last.text+=char;
  else runs.push({text:char,isHan})
 }
 let cursor=0,lo=Infinity,hi=-Infinity,above=0,below=0;
 ctx.save();ctx.textAlign='left';ctx.textBaseline='alphabetic';
 for(const r of runs){
  const style=!r.isHan&&f.italic?'italic ':'', family=r.isHan?f.cn:f.en;
  r.font=style+(f.weight||400)+' '+size+'px "'+family+'",'+fallbacks[f.family||'sans'];
  ctx.font=r.font;ctx.letterSpacing=space+'px';
  const a=ctx.measureText(r.text);
  r.x=cursor;lo=Math.min(lo,cursor-a.actualBoundingBoxLeft);
  hi=Math.max(hi,cursor+a.actualBoundingBoxRight);
  above=Math.max(above,a.actualBoundingBoxAscent);below=Math.max(below,a.actualBoundingBoxDescent);
  cursor+=a.width
 }
 ctx.restore();
 const height=Math.max(size*.80,above+below)+size*.2;
 const width=Math.max(size*.18,hi-lo)+size*.16;
 return {width,height,runs,space,x:(width-lo-hi)/2,y:(height+above-below)/2}
}
function drawType(ctx,type,x,y,scale){
 ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
 ctx.textAlign='left';ctx.textBaseline='alphabetic';
 for(const r of type.runs){
  ctx.font=r.font;ctx.letterSpacing=type.space+'px';
  ctx.fillText(r.text,type.x+r.x,type.y)
 }
 ctx.restore()
}
function specimen(canvas,key,text,track){
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 ctx.clearRect(0,0,w,h);ctx.fillStyle='#ffffff';
 const q=planType(ctx,text,key,track,64);
 const k=Math.min((w-26)/q.width,(h-8)/q.height,1.13);
 drawType(ctx,q,(w-k*q.width)/2,(h-k*q.height)/2,k)
}
function syncTypePanel(m,logo){
 $('trackingRow').hidden=logo;
 if(logo)return;
 const f=faces[m.font];
 if(!f.custom)lastBuiltin=m.font;
 $('faceName').textContent=f.name;
 $('font').setAttribute('aria-label',f.name+'，打开字体库');
 $('faceTotal').textContent=Object.keys(faces).length;
 range('tracking',m.tracking??f.space,'%');
 $('natural').disabled=m.tracking==null;
 specimen($('font').querySelector('canvas'),m.font,m.text.trim()||'tempo',m.tracking)
}
function stepType(step){
 const keys=Object.keys(faces);
 changeMark(w=>{w.font=keys[(keys.indexOf(w.font)+step+keys.length)%keys.length];w.tracking=null})
}
$('faceNext').onclick=()=>stepType(1);$('facePrev').onclick=()=>stepType(-1);
$('natural').onclick=()=>changeMark(w=>w.tracking=null);
function highlightType(){
 const f=faces[picked];
 all('.typeOption').forEach(el=>activate(el,el.dataset.face===picked));
 $('typeDetail').textContent=f.custom?f.name+' · 仅本次使用':f.name+'　'+f.zh+' / '+f.en;
 $('typeDetail').title=$('typeDetail').textContent
}
function previewTypes(){
 const txt=$('typeText').value.trim();
 $('clearType').hidden=!txt;
 all('.typeOption').forEach(el=>{
  const key=el.dataset.face;
  specimen(el.querySelector('canvas'),key,txt||'山海 Tempo',key===s.wm.font?s.wm.tracking:null)
 })
}
function buildTypeBook(){
 const grid=$('specimens');grid.replaceChildren();
 let group='',parent;
 Object.entries(faces).forEach(([key,face])=>{
  if(group!==face.group){
   group=face.group;
   const row=document.createElement('section'),title=document.createElement('h3');
   title.textContent=group;parent=document.createElement('div');row.append(title,parent);grid.append(row)
  }
  const desc=face.custom?face.name:face.name+' · '+face.zh+' / '+face.en;
  const b=button('',desc,()=>{picked=key;highlightType()});
  b.className='typeOption';b.dataset.face=key;
  const c=document.createElement('canvas');c.width=500;c.height=112;
  const label=document.createElement('span');label.textContent=face.name;
  b.append(c,label);parent.append(b)
 });
 previewTypes();highlightType()
}
$('typeText').oninput=previewTypes;
$('clearType').onclick=()=>{$('typeText').value='';previewTypes();$('typeText').focus()};
$('font').onclick=$('typeOpen').onclick=()=>{
 picked=s.wm.font;$('typeText').value=s.wm.text;
 buildTypeBook();choice.showModal();$('specimens').scrollTop=0;
 choice.querySelector('.typeOption.active')?.scrollIntoView({block:'nearest'})
};
$('useFace').onclick=()=>{
 const text=$('typeText').value;
 if(picked!==s.wm.font||text!==s.wm.text){
  changeMark(w=>{if(picked!==w.font)w.tracking=null;w.font=picked;w.text=text})
 }
 choice.close()
};
$('loadFace').onclick=()=>$('typeFile').click();
$('typeFile').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 $('loadFace').disabled=true;$('typeDetail').textContent='正在读取字体…';
 try{
  const key='local'+(++customIndex),name='StrataLocal'+customIndex;
  const local=new FontFace(name,await file.arrayBuffer());
  await local.load();document.fonts.add(local);
  faces[key]={name:file.name.replace(/\.[^.]+$/,''),cn:name,en:name,space:0,group:'本机',custom:true};
  if(!choice.open)return;
  picked=key;buildTypeBook();
  choice.querySelector('.typeOption.active').scrollIntoView({block:'nearest'})
 }catch{$('typeDetail').textContent='无法读取，请选用有效的 TTF、OTF、WOFF 或 WOFF2 字体。'}
 finally{$('loadFace').disabled=false}
};

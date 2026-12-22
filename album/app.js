'use strict';
const $=id=>document.getElementById(id);
const icons={grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',brush:'M9 14C12 9 19 1 22 2c1 2-7 12-10 14M9 14c-6-1-3 5-7 7 9 2 13-5 7-7z',erase:'M2 14 13 3q1-1 2 0l6 6q1 1 0 2L11 21H8zM7 9l9 7M10 21h12',fill:'M4 3l8 8M3 12l8-8 9 9-9 9-8-8q-1-1 0-2M3 13h16M21 16q-4 6 0 6t0-6',pick:'M13 6l5-4q4-1 4 3l-5 5M11 5l8 8M12 7l-9 10-1 5 5-1 10-10',hand:'M7 12V5a1.75 1.75 0 0 1 3.5 0v5-7a1.75 1.75 0 0 1 3.5 0v7-5a1.75 1.75 0 0 1 3.5 0v6-3a1.75 1.75 0 0 1 3.5 0v7a7 7 0 0 1-7 7h-1c-4 0-6-3-10-9q-1-4 4-1z',info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7v.5',save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',undo:'M8 5 3 10l5 5M3 10h11q7 0 7 9',redo:'M16 5l5 5-5 5M21 10H10q-7 0-7 9',minus:'M5 12h14',plus:'M5 12h14M12 5v14',close:'M5 5l14 14M19 5 5 19',palette:'M12 22A10 10 0 1 1 22 12Q22 16 17 16T14 20Q15 22 12 22ZM7 10v.6M11 6v.6M16 8v.6M6 15v.6'};
document.querySelectorAll('[data-icon]').forEach(b=>{b.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[b.dataset.icon]+'"/></svg>');b.title=b.getAttribute('aria-label')||b.textContent});
const {titles,pages,credits} = window.albumData;
const paper=$('paper'),view=$('view'),canvas=$('paint'),lines=$('lines'),ctx=canvas.getContext('2d',{willReadFrequently:true}),ink=lines.getContext('2d',{willReadFrequently:true});
let W,H,id,ready=false,db,mask,tool='brush',color='#e77c94',finger=true,group=0,offX,offY,scale,base,toastTimer,queue=Promise.resolve(),version=0,custom;
const palettes=[['Пастель','e77c94 f6b4c6 ffba90 ffda86 fff0b2 b3d69a 64bfae 7dcfe3 83a5df b095d8 dcb1e2 a47966 584661 ffffff'],['Яркие','cc2541 f94c80 f76a32 f7a319 f9dc00 80bb37 19895b 0babb5 3170d9 392ba2 893dc2 ce3eae 231d2e ffffff'],['Природа','ffebd4 f3c7a2 df9f79 bc795a 8f4d36 573329 372424 d8bb6c 748756 305547 307282 29415b 9293a4 ffffff']];
function toast(t){clearTimeout(toastTimer);$('notice').textContent=t;$('notice').hidden=false;toastTimer=setTimeout(()=>$('notice').hidden=true,3200)}
function dialog(t,html,small=true){$('overlay').hidden=false;$('heading').textContent=t;$('body').innerHTML=html;let s=document.querySelector('section');s.className=small?'small':'';s.scrollTop=0}
function closeBox(){$('overlay').hidden=true;$('body').replaceChildren();if(custom){URL.revokeObjectURL(custom);custom=null}}
$('close').onclick=closeBox;$('overlay').onclick=e=>{if(e.target===$('overlay'))closeBox()};
function sample(){$('dot').style.cssText='background:'+color+';width:'+Math.min(31,4+Number($('width').value)*.26)+'px;aspect-ratio:1;box-shadow:0 0 0 1px #0001'}
function choose(t){tool=t;document.querySelectorAll('#tools button').forEach(b=>b.classList.toggle('on',b.dataset.icon===t));paper.style.cursor=t==='hand'?'grab':'crosshair'}
function shade(c){color=c;$('color').value=c;if(!['brush','fill'].includes(tool))choose('brush');let found=false;for(let el of $('swatches').children){el.classList.toggle('sel',el.dataset.c===color);if(el.dataset.c===color)found=true}$('picker').classList.toggle('sel',!found);$('picker').firstChild.style.background=found?'white':color;sample()}
function swatches(){let [title,colors]=palettes[group];$('groups').querySelector('span').textContent=title;$('swatches').replaceChildren();for(let hex of colors.split(' ')){let b=document.createElement('button');b.className='swatch';b.style.background=b.dataset.c='#'+hex;b.title='Цвет #'+hex;b.onclick=()=>shade('#'+hex);$('swatches').append(b)}shade(color)}
$('groups').onclick=()=>{group=(group+1)%3;swatches();toast(palettes[group][0])};$('width').oninput=sample;$('color').oninput=e=>shade(e.target.value);
document.querySelectorAll('#tools button').forEach(b=>b.onclick=()=>choose(b.dataset.icon));swatches();
function read(k){return new Promise(resolve=>{if(!db)return resolve();let r=db.transaction('pages').objectStore('pages').get(k);r.onsuccess=()=>resolve(r.result);r.onerror=()=>resolve()})}
function write(k,v){return new Promise((ok,no)=>{if(!db)return no();let tx=db.transaction('pages','readwrite');tx.objectStore('pages').put(v,k);tx.oncomplete=ok;tx.onabort=tx.onerror=no})}
function composite(w=W){let c=document.createElement('canvas');c.width=w;c.height=Math.round(H*w/W);let p=c.getContext('2d');p.fillStyle='white';p.fillRect(0,0,c.width,c.height);for(let l of [canvas,lines])p.drawImage(l,0,0,c.width,c.height);return c}
function save(){let key=id,v=++version,thumb=composite(280).toDataURL('image/jpeg',.84);$('status').textContent='Сохраняю…';let blob=new Promise(ok=>canvas.toBlob(ok));queue=queue.then(async()=>{let file=await blob;if(!file)throw Error();await write(key,{file,thumb});if(version===v)$('status').textContent='✓ На устройстве'}).catch(()=>{$('status').textContent='Нет сохранения';toast('Память недоступна. Сохрани рисунок в PNG')})}
function load(src){return new Promise((ok,no)=>{let img=new Image(),url=typeof src==='string'?src:URL.createObjectURL(src);img.onload=()=>{if(url!==src)URL.revokeObjectURL(url);ok(img)};img.onerror=no;img.src=url})}
async function openPage(n){
 ready=false;let seq=++version;try{await queue;let src=n===10?await read('own'):pages[n];if(!src)return openPage(0);
 let [img,old]=await Promise.all([load(src),read(n)]),prev=old&&await load(old.file);if(seq!==version)return;
 id=n;let factor=2048/Math.max(img.width,img.height);W=Math.round(img.width*factor);H=Math.round(img.height*factor);
 for(let c of [canvas,lines]){c.width=W;c.height=H}
 ink.fillStyle='white';ink.fillRect(0,0,W,H);ink.imageSmoothingQuality='high';ink.drawImage(img,0,0,W,H);
 let imgd=ink.getImageData(0,0,W,H),d=imgd.data;mask=new Uint8Array(W*H);
 for(let i=0,k=0;i<d.length;i+=4,k++){let a=Math.max(0,Math.min(255,(249-(d[i]*.299+d[i+1]*.587+d[i+2]*.114))*1.13));d[i]=d[i+1]=d[i+2]=0;d[i+3]=a;mask[k]=a>82}
 ink.putImageData(imgd,0,0);if(prev)ctx.drawImage(prev,0,0,W,H);
 past=[];future=[];buttons();ready=true;fit();$('label').textContent=titles[n]||'Мой рисунок';$('status').textContent=db?(old?'✓ На устройстве':''):'Нет сохранения';
 try{localStorage.setItem('album-current',n)}catch{} 
 }catch(e){ready=!!W;toast('Не получилось открыть рисунок. Выбери другой в альбоме')}}
$('album').onclick=async()=>{dialog('Мой альбом','<div id="grid"></div><p><label style="cursor:pointer;color:#694680">＋ Открыть свой рисунок<input id="file" type="file" accept="image/*" hidden></label></p>',false);
 let grid=$('grid');$('file').onchange=async e=>{let f=e.target.files[0];if(!f)return;try{await load(f);await queue;if(await read('own')&&!confirm('Заменить свой рисунок и его раскраску? Сначала сохрани старую работу в PNG.'))return;await write('own',f);await write(10,null);closeBox();openPage(10)}catch{toast('Не удалось загрузить файл')}};
 await queue;let own=await read('own');for(let i=0;i<(own?11:10);i++){let old=await read(i),b=document.createElement('button');b.className=i===id?'current':'';b.innerHTML='<img alt="">'+(old?'<i>✓</i>':'')+(titles[i]||'Мой рисунок');b.firstChild.src=old?.thumb||(i===10?(custom=URL.createObjectURL(own)):pages[i]);b.onclick=()=>{closeBox();if(i!==id)openPage(i)};grid.append(b)}};
$('export').onclick=()=>{if(!ready)return;let n=id;dialog('Твой рисунок','<p>Готовлю PNG…</p>');composite().toBlob(blob=>{if($('overlay').hidden||$('heading').textContent!=='Твой рисунок')return;custom=URL.createObjectURL(blob);let name=(titles[n]||'Мой рисунок')+'.png';$('body').innerHTML='<img id="result" alt="Рисунок"><div class="row"><a download="'+name+'" href="'+custom+'">Скачать PNG</a><button class="on" id="share">Поделиться</button></div><p>На iPad можно удерживать картинку и выбрать сохранение в «Фото».</p>';$('result').src=custom;let files=[new File([blob],name,{type:'image/png'})];$('share').hidden=!navigator.canShare?.({files});$('share').onclick=()=>navigator.share({files}).catch(()=>{})})};
$('info').onclick=()=>{dialog('Как рисовать','<p>Кисть рисует под линиями. Ластик стирает только краску. Толщину меняет ползунок. Заливка заполняет замкнутую область, пипетка берёт цвет.</p><p>Двумя пальцами приближай и двигай лист. Нажми на процент, чтобы вернуть его в центр. Палитры меняются кнопкой слева от цветов.</p><label class="row"><input type="checkbox" id="finger">Рисовать пальцем</label><p>При первом касании стилусом рисование пальцем отключится. Работы хранятся в этом браузере. Сохраняй любимые рисунки в PNG.</p><button id="clear">Очистить этот лист</button><p><a href="'+credits+'" rel="noopener noreferrer" target="_blank">Источники рисунков</a></p>');$('finger').checked=finger;$('finger').onchange=e=>finger=e.target.checked;$('clear').onclick=()=>{if(ready&&confirm('Убрать краску с этого листа?')){record(0,0,W,H);ctx.clearRect(0,0,W,H);closeBox();save()}}};
let past=[],future=[];
function buttons(){$('undo').disabled=!past.length;$('redo').disabled=!future.length}
function record(x,y,w,h,data){
 past.push({x,y,data:data||ctx.getImageData(x,y,w,h)});future=[];
 let bytes=past.reduce((s,p)=>s+p.data.data.length,0);
 while(past.length>60||bytes>44000000&&past.length>1)bytes-=past.shift().data.data.length;buttons()
}
function swap(from,to){if(!from.length||stroke||!ready)return;let {x,y,data}=from.pop();to.push({x,y,data:ctx.getImageData(x,y,data.width,data.height)});ctx.putImageData(data,x,y);buttons();save()}
$('undo').onclick=()=>swap(past,future);$('redo').onclick=()=>swap(future,past);
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
function position(){
 let w=W*scale,h=H*scale;
 offX=clamp(offX,Math.min(0,view.clientWidth*.55-w),view.clientWidth*.45);offY=clamp(offY,Math.min(0,view.clientHeight*.55-h),view.clientHeight*.45);
 paper.style.width=w+'px';paper.style.height=h+'px';paper.style.transform='translate3d('+offX+'px,'+offY+'px,0)';$('fit').textContent=Math.round(100*scale/base)+'%'
}
function fit(){if(!ready)return;let w=view.clientWidth,h=view.clientHeight;base=scale=Math.min((w-(w<700?28:182))/W,(h-(w<700?118:40))/H);offX=(w-W*base)/2;offY=(h-H*base)/2;position()}
function zoom(f,x=view.clientWidth/2,y=view.clientHeight/2,nx=x,ny=y){if(!ready)return;let s=clamp(scale*f,base,base*10);offX=nx-(x-offX)*s/scale;offY=ny-(y-offY)*s/scale;scale=s;position()}
$('fit').onclick=fit;$('minus').onclick=()=>zoom(.75);$('plus').onclick=()=>zoom(4/3);
new ResizeObserver(fit).observe(view);
view.onwheel=e=>{e.preventDefault();zoom(Math.exp(-.002*e.deltaY),e.offsetX+e.target.getBoundingClientRect().left-view.getBoundingClientRect().left,e.clientY-view.getBoundingClientRect().top)};
function flood(x,y){
 let start=y*W+x;if(mask[start])return toast('Нажми внутри контура');
 let data=ctx.getImageData(0,0,W,H),buf=new Uint32Array(data.data.buffer),old=buf[start],rgb=parseInt(color.slice(1),16),v=(0xff000000|((rgb&255)<<16)|(rgb&65280)|(rgb>>16))>>>0;
 if(v===old)return;
 let todo=new Int32Array(W*H),r=0,w=0,minX=x,maxX=x,minY=y,maxY=y;
 function add(i){if(!mask[i]&&buf[i]===old){todo[w++]=i;buf[i]=v}}
 add(start);
 while(r<w){let i=todo[r++],a=i%W,b=(i/W)|0;minX=Math.min(minX,a);maxX=Math.max(maxX,a);minY=Math.min(minY,b);maxY=Math.max(maxY,b);
 if(a)add(i-1);if(a+1<W)add(i+1);if(b)add(i-W);if(b+1<H)add(i+W)}
 // Slight overlap beneath antialiased contours avoids white fringes.
 for(let j=0;j<w;j++){let i=todo[j];for(let p of [i-1,i+1,i-W,i+W])if(mask[p]&&buf[p]===old)buf[p]=v}
 let l=Math.max(0,minX-1),t=Math.max(0,minY-1);record(l,t,Math.min(W,maxX+2)-l,Math.min(H,maxY+2)-t);ctx.putImageData(data,0,0);save()
}
let stroke=null,gesture=null,pts=new Map(),penSeen=false;
function local(e){let r=view.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
function page(p){return {x:(p.x-offX)/scale,y:(p.y-offY)/scale}}
function pair(){let [a,b]=Array.from(pts.values());return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}}
function draw(p,force){
 let s=stroke,r=s.size*.5*(s.pen?.46+.96*(force||.4):1);
 s.x1=Math.min(s.x1,p.x-r-2);s.y1=Math.min(s.y1,p.y-r-2);s.x2=Math.max(s.x2,p.x+r+2);s.y2=Math.max(s.y2,p.y+r+2);
 ctx.globalCompositeOperation=s.mode==='erase'?'destination-out':'source-over';ctx.strokeStyle=ctx.fillStyle=s.color;ctx.lineWidth=r*2;ctx.lineCap='round';ctx.beginPath();
 if(s.last){ctx.moveTo(s.last.x,s.last.y);ctx.lineTo(p.x,p.y);ctx.stroke()}else{ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fill()}
 ctx.globalCompositeOperation='source-over';s.last=p
}
function finish(cancel=false){
 let s=stroke;stroke=null;if(!s)return;
 if(s.before){
 if(cancel){ctx.putImageData(s.before,0,0);return}
 let x=Math.max(0,Math.floor(s.x1)),y=Math.max(0,Math.floor(s.y1)),w=Math.min(W,Math.ceil(s.x2))-x,h=Math.min(H,Math.ceil(s.y2))-y;
 if(w<1||h<1)return;
 let part=ctx.createImageData(w,h);for(let j=0;j<h;j++){let k=((y+j)*W+x)*4;part.data.set(s.before.data.subarray(k,k+w*4),j*w*4)}
 record(x,y,w,h,part);save()
 }else if(!cancel&&!s.moved){
 let {x,y}=s.start;x=Math.floor(x);y=Math.floor(y);
 if(s.mode==='fill')flood(x,y);if(s.mode==='pick'){let d=ctx.getImageData(x,y,1,1).data;shade(d[3]?'#'+[...d.slice(0,3)].map(n=>n.toString(16).padStart(2,'0')).join(''):'#ffffff');choose('brush')}
 }}
view.addEventListener('pointerdown',e=>{
 if(!ready||e.button!==0)return;e.preventDefault();
 let pen=e.pointerType==='pen',touch=e.pointerType==='touch',p=local(e);
 if(stroke?.pen&&!pen)return;
 if(pen){finish(true);pts.clear();gesture=null;if(!penSeen){finger=false;penSeen=true;toast('Стилус рисует, два пальца двигают лист')}}
 view.setPointerCapture(e.pointerId);pts.set(e.pointerId,p);
 if(pts.size>=2){finish(true);gesture=pair();return}
 let a=page(p);if(tool==='hand'||touch&&!finger||a.x<0||a.x>=W||a.y<0||a.y>=H)return;
 stroke={mode:tool,pen,start:a,x1:W,y1:H,x2:0,y2:0,color,size:Number($('width').value)};
 if(tool==='brush'||tool==='erase'){stroke.before=ctx.getImageData(0,0,W,H);draw(a,e.pressure)}
});
view.addEventListener('pointermove',e=>{
 let last=pts.get(e.pointerId);if(!last)return;let p=local(e);pts.set(e.pointerId,p);
 if(pts.size>=2){let now=pair();zoom(now.d/gesture.d,gesture.x,gesture.y,now.x,now.y);gesture=now;return}
 if(!stroke){if(tool==='hand'){offX+=p.x-last.x;offY+=p.y-last.y;position()}return}
 if(stroke.before){let events=e.getCoalescedEvents?.();if(events?.length)for(let ev of events)draw(page(local(ev)),ev.pressure);else draw(page(p),e.pressure)}
 else if(Math.hypot(page(p).x-stroke.start.x,page(p).y-stroke.start.y)*scale>10)stroke.moved=true
});
function end(e){if(!pts.has(e.pointerId))return;pts.delete(e.pointerId);if(pts.size<2)gesture=null;finish(e.type==='pointercancel')}
for(let event of ['pointerup','pointercancel','lostpointercapture'])view.addEventListener(event,end);
document.addEventListener('visibilitychange',()=>{if(document.hidden){finish();pts.clear()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeBox();if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click()}});
function start(){let n=0;try{n=Number(localStorage.getItem('album-current'))||0}catch{}openPage(n);if(!db)toast('Сохраняй работу в PNG. Автосохранение недоступно')}
try{let req=indexedDB.open('perki-album-v1',1);req.onupgradeneeded=()=>req.result.createObjectStore('pages');req.onsuccess=()=>{db=req.result;start()};req.onerror=start}catch{start()}

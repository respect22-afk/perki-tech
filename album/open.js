(async () => {
  const match = location.hash.match(/^#[a-z-]+-([A-Za-z0-9_-]{43})$/);
  if (!match) return;
  const msg = document.getElementById('msg');
  try {
    msg.textContent = 'Открываю альбом…';
    const raw = Uint8Array.from(atob(match[1].replace(/-/g,'+').replace(/_/g,'/')), c=>c.charCodeAt(0));
    const key = await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);
    const res = await fetch('./pages.bin');
    if (!res.ok) throw Error();
    const file = new Uint8Array(await res.arrayBuffer());
    const plain = await crypto.subtle.decrypt({name:'AES-GCM',iv:file.subarray(0,12)},key,file.subarray(12));
    let offset=0;
    function next(){
      const size=new DataView(plain,offset,4).getUint32(0);
      offset+=4;
      const slice=new Uint8Array(plain,offset,size);
      offset+=size;
      return slice;
    }
    const meta=JSON.parse(new TextDecoder().decode(next()));
    const pages=meta.names.map(()=>URL.createObjectURL(new Blob([next()],{type:'image/png'})));
    const credits=URL.createObjectURL(new Blob([meta.credits],{type:'text/html;charset=utf-8'}));
    window.albumData={pages,titles:meta.names,credits};
    document.getElementById('gate').remove();
    document.getElementById('app').hidden=false;
    const script=document.createElement('script');
    script.src='./app.js';document.body.appendChild(script);
  } catch {
    msg.textContent='Не удалось открыть альбом. Проверь интернет и полную ссылку из сообщения.';
  }
})();

// A single player is shared by the introduction and project cards.
// Mounting a tile fetches a still only. The full film is requested on click.
(() => {
  const dialog = document.getElementById('cinema');
  const player = dialog.querySelector('video');
  const error = document.getElementById('film-issue');
  function show(id,poster) {
    const film = window.FILMS[id];
    window.dispatchEvent(new Event('film:opening'));
    document.getElementById('film-title').textContent=film.title;
    document.getElementById('film-caption').textContent=[film.credit,film.edition,film.time].filter(Boolean).join('  /  ');
    dialog.classList.toggle('portrait',!!film.portrait);
    error.hidden=true;
    player.poster=poster;
    player.src='films/'+id+'.mp4';
    error.querySelector('a').href=player.src;
    dialog.showModal();
    player.play().catch(e=>{
      if(e.name==='NotSupportedError'&&dialog.open)error.hidden=false;
    });
  }
  function stop() {
    player.pause();
    player.removeAttribute('src');
    player.removeAttribute('poster');
    player.load();
  }
  player.addEventListener('error',()=>{if(dialog.open && player.hasAttribute('src'))error.hidden=false});
  dialog.querySelector('button').onclick=()=>dialog.close();
  dialog.onclick=e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  };
  dialog.addEventListener('close',stop);
  for(const k of ['popstate','galaxy:leave','universe:heart-close','pagehide']){
    window.addEventListener(k,()=>{if(dialog.open)dialog.close()});
  }
  window.Cinema={
    mountPortrait(host,ids){
      host.replaceChildren();
      for(const id of new Set(ids)){
        const slot=document.createElement('div');
        if(this.mount(slot,id,null,true))host.append(slot);
      }
      host.hidden=!host.childElementCount;
      host.classList.toggle('pair',host.childElementCount===2);
    },
    mount(host,id,cover,intro=false){
      host.replaceChildren();
      host.hidden=true;
      if(!id||!Object.hasOwn(window.FILMS,id))return false;
      const film=window.FILMS[id];
      const button=document.createElement('button');
      button.type='button';button.className='screening';
      button.setAttribute('aria-label','播放 '+[film.title,film.credit,film.edition,film.time].filter(Boolean).join('，'));
      button.setAttribute('aria-haspopup','dialog');
      const frame=new Image();
      frame.src=cover||'films/'+id+'.jpg';frame.alt='';frame.decoding='async';
      const play=document.createElement('i');
      play.setAttribute('aria-hidden','true');
      const text=document.createElement('span');
      text.textContent=intro?(film.label||film.title):'播放影片';
      const time=document.createElement('small');
      time.textContent=film.time;
      if(intro){
        button.className='portrait-tile';
        const still=document.createElement('span');
        still.className='portrait-still';
        if(film.portrait)still.classList.add('vertical');
        still.append(frame);
        text.prepend(play);
        const credit=document.createElement('small');
        credit.textContent=film.credit||film.edition;
        text.className='portrait-name';
        button.append(still,text,credit);
      }else button.append(frame,play,text,time);
      button.onclick=()=>show(id,frame.src);
      host.append(button);
      host.hidden=false;
      return true;
    }
  };
})();

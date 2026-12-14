// Portfolio navigation. Use the same visible projects, categories and detail panels as the sky.
(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const {regions, stars} = window.GALAXY_CONTENT;
  const wings = get('wing-index'), catalog = get('works-index');
  const emit = (key,detail) => window.dispatchEvent(new CustomEvent(key,{detail}));
  const enter = index => emit('universe:enter',{index});
  const node = (tag,text='') => {
    const e = document.createElement(tag);
    if (tag==='button') e.type='button';
    e.textContent=text;
    return e;
  };
  const colors = ['#7adcff','#ff96cc','#86f2c9','#b8a1ff'];
  const markers = [...document.querySelectorAll('.region-target')];
  const heading = document.querySelector('.overview-intro h1');
  if (heading.textContent==='Welcome To My Universe') {
    heading.replaceChildren(node('span','Welcome To '),node('em','My Universe'));
  }

  function showCatalog(){
    if (catalog.open) return;
    get('settings').hidden=true;
    get('appearance').setAttribute('aria-expanded','false');
    if (!get('project-directory').hidden) get('project-list-toggle').click();
    catalog.showModal();
    catalog.scrollTop=0;
  }
  get('nav-work').onclick=get('about-explore').onclick=showCatalog;
  catalog.querySelector('.works-close').onclick=()=>catalog.close();
  catalog.addEventListener('click',e=>{
    if(e.target!==catalog)return;
    const r=catalog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)catalog.close();
  });
  window.addEventListener('popstate',()=>{if(catalog.open)catalog.close()});

  regions.forEach((r,i)=>{
    const entries = stars.map((star,index)=>({star,index})).filter(({star})=>star.region===i);
    const marker=markers[i];
    const button=node('button'), label=node('span',r.name), count=node('small',String(entries.length).padStart(2,'0'));
    button.style.setProperty('--light',colors[i]);
    button.setAttribute('aria-label','进入'+r.name+'，共'+entries.length+'项');
    button.append(node('i'),label,count);
    wings.append(button);
    button.onclick=()=>enter(i);
    if(marker){
      marker.style.setProperty('--light',colors[i]);
      for(const [a,b] of [[button,marker],[marker,button]]){
        const light=()=>b.classList.toggle('linked',a.matches(':hover,:focus-visible'));
        for(const name of ['pointerenter','pointerleave','focus','blur'])a.addEventListener(name,light);
      }
    }
    const group=node('section'), title=node('h3'), link=node('button');
    group.style.setProperty('--light',colors[i]);
    link.append(node('i'),node('span',r.name), node('small','↗'));
    link.setAttribute('aria-label','进入'+r.name+'星系');
    link.onclick=()=>{
      catalog.close();enter(i);
      if (!markers.length && entries.length) get('project-list-toggle').click();
    };
    title.append(link);
    group.append(title);
    for(const [branch,items] of window.GALAXY_CONTENT.sections(entries.map(e=>e.index))){
     if(branch){
       const label=node('h4',branch);
       label.className='film-branch';group.append(label);
     }
     for(const index of items){
      const star=stars[index];
      const row=node('button');
      row.className='work-row';
      const movie=window.FILMS[star.film];
      if(movie){
        row.classList.add('film-row');
        const shot=node('img');shot.alt='';shot.src=star.cover||'films/'+star.film+'.jpg';
        shot.loading='lazy';row.append(shot);
      }
      row.append(node('span',star.name),node('small',movie?'▷  '+movie.time:'→'));
      row.onclick=()=>{
        catalog.close();
        enter(i);
        emit('galaxy:select',{index});
      };
      group.append(row);
     }
    }
    get('works-groups').append(group);
  });
  window.addEventListener('universe:region',()=>{
    for(const e of document.querySelectorAll('.linked'))e.classList.remove('linked');
  });

  // A static reading route is also available when the browser cannot create a WebGL context.
  if (!get('error').hidden && !get('universe').querySelector('canvas')){
    document.body.classList.add('reading-only');
    get('error').hidden=get('loading').hidden=true;
    function leave(restore=true){
      if(get('star-card').hidden)return;
      get('star-card').hidden=true;
      document.body.classList.remove('focused');
      emit('galaxy:leave',{restoring:restore});
      if(restore)get('project-list-toggle').focus();
    }
    function closeAbout(restore=true){
      if(get('about-universe').hidden)return;
      get('about-universe').hidden=true;
      document.body.classList.remove('reading-intro');
      emit('universe:heart-close',{restore});
      if(restore)get('nav-about').focus();
    }
    function region(index){
      closeAbout(false);leave(false);
      emit('universe:region',{index});
      if(index<0)get('nav-work').focus({preventScroll:true});
    }
    window.addEventListener('universe:enter',e=>region(e.detail.index));
    window.addEventListener('universe:exit',()=>region(-1));
    window.addEventListener('universe:heart',()=>{
      leave(false);get('about-universe').hidden=false;
      document.body.classList.add('reading-intro');
      get('close-about').focus();
      emit('universe:heart-open');
    });
    window.addEventListener('galaxy:select',e=>{
      get('card-title').textContent=stars[e.detail.index].name;
      document.body.classList.add('focused');
      get('star-card').hidden=false;
      emit('galaxy:focus',e.detail);
      get('leave-star').focus();
    });
    window.addEventListener('galaxy:return',()=>leave());
    get('leave-star').onclick=()=>leave();
    get('close-about').onclick=()=>closeAbout();
    window.addEventListener('keydown',e=>{
      if(e.key!=='Escape'||document.querySelector('dialog[open]'))return;
      if(!get('star-card').hidden)leave();
      else if(!get('about-universe').hidden)closeAbout();
      else if(!get('project-directory').hidden)get('project-list-toggle').click();
      else if(document.body.dataset.level==='region')region(-1);
    });
    emit('universe:ready');
  }
})();

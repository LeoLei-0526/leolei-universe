/* Portfolio reading panel. Data comes from the management page. */
(()=>{
 const $=s=>document.querySelector(s);
 const projects=window.PORTFOLIO_DATA.projects.filter(p=>p.visible);
 const actions=document.createElement('div'),secondary=document.createElement('a');actions.className='project-actions';secondary.id='project-secondary-link';secondary.className='project-link';secondary.target='_blank';secondary.rel='noopener noreferrer';secondary.hidden=true;$('#project-link').before(actions);actions.append($('#project-link'),secondary);
 const defaultActions=document.createComment('project actions');actions.before(defaultActions);
 const hobbyNote=document.createElement('div');hobbyNote.id='hobby-note';hobbyNote.hidden=true;$('#project-summary').after(hobbyNote);
 let current=0;
 const gallery=document.createElement('section');gallery.id='project-gallery';gallery.className='photo-gallery';gallery.hidden=true;gallery.setAttribute('aria-label','图片相册');$('.cover-caption').after(gallery);
 const lightbox=document.createElement('dialog');lightbox.className='photo-lightbox';lightbox.setAttribute('aria-label','查看大图');
 const largeImage=new Image(),caption=document.createElement('p'),close=document.createElement('button'),prev=document.createElement('button'),next=document.createElement('button');
 close.type=prev.type=next.type='button';close.textContent='关闭 ×';close.className='photo-close';prev.textContent='← 上一张';next.textContent='下一张 →';const photoNav=document.createElement('div');photoNav.className='photo-nav';photoNav.append(prev,next);lightbox.append(close,largeImage,caption,photoNav);document.body.append(lightbox);let photoIndex=0,photoItems=[];
 function photoLabel(item){return [item.group,item.caption].filter(Boolean).join(' · ');}
 function showPhoto(index){photoIndex=(index+photoItems.length)%photoItems.length;const item=photoItems[photoIndex],description=photoLabel(item);largeImage.src=item.src;largeImage.alt=description||projects[current].name+' · 图片 '+(photoIndex+1);caption.textContent=(photoIndex+1)+' / '+photoItems.length+(description?'　'+description:'');prev.hidden=next.hidden=photoItems.length<2;}
 close.onclick=()=>lightbox.close();prev.onclick=()=>showPhoto(photoIndex-1);next.onclick=()=>showPhoto(photoIndex+1);lightbox.onclick=e=>{if(e.target===lightbox)lightbox.close();};lightbox.onkeydown=e=>{e.stopPropagation();if(e.key==='ArrowLeft'){e.preventDefault();showPhoto(photoIndex-1);}if(e.key==='ArrowRight'){e.preventDefault();showPhoto(photoIndex+1);}};
 function openPhoto(index){showPhoto(index);lightbox.showModal();}
 const pageReader=document.createElement('div');
 pageReader.className='album-reader';
 pageReader.innerHTML='<div class="album-stage"><button class="album-sheet" type="button"><img draggable="false" alt=""></button></div><div class="album-toolbar"><div class="album-pager"><button type="button" data-page="prev">← 上一页</button><span role="status" aria-atomic="true"></span><button type="button" data-page="next">下一页 →</button></div><div class="album-tools"><button type="button" class="album-zoom" aria-pressed="false">放大</button></div></div>';
 const stage=pageReader.querySelector('.album-stage'),sheet=stage.querySelector('button'),pageImage=sheet.querySelector('img');
 const pageStatus=pageReader.querySelector('[role="status"]'),pagePrev=pageReader.querySelector('[data-page="prev"]'),pageNext=pageReader.querySelector('[data-page="next"]');
 const zoomPage=pageReader.querySelector('.album-zoom'),albumTools=pageReader.querySelector('.album-tools');
 let pageIndex=0,pan=null,dragged=false;
 function setPageZoom(enlarged,point){
  const before=pageImage.getBoundingClientRect();
  if(enlarged&&(!pageImage.naturalWidth||!before.width))return;
  const x=point?Math.max(0,Math.min(1,(point.clientX-before.left)/before.width)):.5;
  const y=point?Math.max(0,Math.min(1,(point.clientY-before.top)/before.height)):.5;
  if(enlarged){
   const readingWidth=Math.min(pageImage.naturalWidth,Math.max(1520,Math.round(before.width*1.8)));
   stage.style.setProperty('--page-width',readingWidth+'px');
  }
  stage.classList.toggle('is-zoomed',enlarged);
  zoomPage.textContent=enlarged?'看全页':'放大';
  zoomPage.setAttribute('aria-pressed',String(enlarged));
  sheet.setAttribute('aria-label',enlarged?'恢复整页':'放大本页');
  stage.scrollTo(0,0);
  if(enlarged){
   const frame=stage.getBoundingClientRect(),image=pageImage.getBoundingClientRect();
   stage.scrollTo(image.left-frame.left+x*image.width-stage.clientWidth/2,image.top-frame.top+y*image.height-stage.clientHeight/2);
  }
 }
 function showPage(index){
  pageIndex=Math.max(0,Math.min(index,photoItems.length-1));
  const item=photoItems[pageIndex],title=photoLabel(item),focused=document.activeElement;
  setPageZoom(false);
  zoomPage.disabled=true;
  pageImage.alt='第 '+(pageIndex+1)+' 页'+(title?'，'+title:'');
  pageImage.src=item.src;
  pageStatus.textContent=(pageIndex+1)+' / '+photoItems.length+(title?'　'+title:'');
  pagePrev.disabled=pageIndex===0;
  pageNext.disabled=pageIndex===photoItems.length-1;
  if(focused===pageNext&&pageNext.disabled&&!pagePrev.disabled)pagePrev.focus({preventScroll:true});
  if(focused===pagePrev&&pagePrev.disabled&&!pageNext.disabled)pageNext.focus({preventScroll:true});
 }
 pageImage.onload=()=>{zoomPage.disabled=false;};
 pagePrev.onclick=()=>showPage(pageIndex-1);pageNext.onclick=()=>showPage(pageIndex+1);
 zoomPage.onclick=()=>setPageZoom(!stage.classList.contains('is-zoomed'));
 sheet.onclick=e=>{
  if(dragged){dragged=false;return;}
  if(!zoomPage.disabled)setPageZoom(!stage.classList.contains('is-zoomed'),e.detail?e:null);
 };
 stage.addEventListener('pointerdown',e=>{
  dragged=false;
  if(e.pointerType==='mouse'&&e.button===0&&stage.classList.contains('is-zoomed'))pan={x:e.clientX,y:e.clientY,left:stage.scrollLeft,top:stage.scrollTop};
 });
 stage.addEventListener('pointermove',e=>{
  if(!pan||!e.buttons)return;
  const dx=e.clientX-pan.x,dy=e.clientY-pan.y;
  if(!dragged&&Math.hypot(dx,dy)<5)return;
  if(!dragged)sheet.setPointerCapture(e.pointerId);
  dragged=true;stage.scrollTo(pan.left-dx,pan.top-dy);
 });
 stage.addEventListener('pointerup',()=>{pan=null;});
 stage.addEventListener('pointercancel',()=>{pan=null;dragged=false;});
 $('#star-card').addEventListener('keydown',e=>{
  if(!gallery.contains(pageReader)||e.altKey||e.ctrlKey||e.metaKey)return;
  if(stage.classList.contains('is-zoomed')){
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();setPageZoom(false);}
   return;
  }
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
   e.preventDefault();e.stopPropagation();showPage(pageIndex+(e.key==='ArrowRight'?1:-1));
  }
 });
 function renderGallery(p){
  if(lightbox.open)lightbox.close();photoItems=p.gallery||[];
  const coverIndex=photoItems.findIndex(item=>item.src===p.cover);gallery.replaceChildren();
  const pages=p.galleryLayout==='pages'&&photoItems.length>0;
  $('#star-card').classList.toggle('page-album',pages);
  gallery.className=pages?'page-gallery':'photo-gallery';
  gallery.setAttribute('aria-label',pages?'原版逐页阅读':'图片相册');
  if(pages){
   gallery.hidden=false;gallery.append(pageReader);showPage(0);
   return coverIndex;
  }
  const grouped=photoItems.some(item=>item.group);
  gallery.classList.toggle('photo-series',grouped);
  let previousGroup,grid=gallery;
  photoItems.forEach((item,index)=>{
   if(index===coverIndex)return;
   const name=item.group||'';
   if(grouped&&name!==previousGroup){
    const section=document.createElement('section');
    section.className='photo-set';
    if(name){const heading=document.createElement('h3');heading.textContent=name;section.append(heading);}
    grid=document.createElement('div');grid.className='photo-set-images';
    section.append(grid);gallery.append(section);previousGroup=name;
   }
   const figure=document.createElement('figure'),open=document.createElement('button'),img=new Image();
   const description=photoLabel(item);
   open.type='button';open.setAttribute('aria-label','放大图片 '+(index+1)+(description?'：'+description:''));
   img.alt=description||p.name+' · 图片 '+(index+1);img.loading='lazy';img.decoding='async';img.src=item.src;
   open.append(img);open.onclick=()=>openPhoto(index);figure.append(open);
   if(item.caption){const text=document.createElement('figcaption');text.textContent=item.caption;figure.append(text);}
   grid.append(figure);
   if(grouped)grid.style.setProperty('--photo-columns',Math.min(grid.childElementCount,3));
  });
  gallery.hidden=!gallery.childElementCount;return coverIndex;
 }
 const tertiary=document.createElement('a');tertiary.id='project-tertiary-link';tertiary.className='project-link';tertiary.target='_blank';tertiary.rel='noopener noreferrer';tertiary.hidden=true;actions.append(tertiary);
 const covers={
  focus:'<div class="mock-window"><div class="mock-bar"><span>专注时光</span><span>专注 · 休息</span></div><div class="timer-ring"><div><small>留给眼前这一件事</small><strong>25:00</strong><span>FOCUS ON THE MOMENT</span></div></div><div class="mock-pill">开始专注</div></div>',
  collect:'<div class="mock-window"><div class="mock-bar"><span>拾光盒子</span><span>我的灵感 / 12</span></div><div class="mock-input">＋ 收下一点新灵感</div><div class="note-grid"><div><small>一句话</small><b>让日常<br>多一点留白。</b><span>文字 / 随想</span></div><div><small>视觉线索</small><div class="abstract-art"></div><span>色彩 / 观察</span></div><div><small>一个念头</small><b>把复杂的事<br>做得简单一点。</b><span>产品 / 想法</span></div></div></div>',
  tasks:'<div class="mock-window"><div class="mock-bar"><span>轻舟</span><span>TODAY</span></div><h4>今天，慢慢来。</h4><p class="mock-sub">把重要的事，放在眼前。</p><div class="mock-task done"><i>✓</i><span>整理这周的灵感</span><small>已完成</small></div><div class="mock-task"><i></i><span>画出首页的第一张草图</span><small>进行中</small></div><div class="mock-task"><i></i><span>留十分钟回顾今天</span><small>稍后</small></div></div>'
 };
 function select(index){window.dispatchEvent(new CustomEvent('galaxy:select',{detail:{index}}));}
 document.querySelectorAll('[data-project]').forEach(b=>b.onclick=()=>select(Number(b.dataset.project)));

 function tab(which){for(const name of ['overview','process']){const on=name===which;$('#tab-'+name).setAttribute('aria-selected',String(on));$('#tab-'+name).tabIndex=on?0:-1;$('#'+name+'-panel').hidden=!on;}}
 for(const name of ['overview','process']){
  $('#tab-'+name).onclick=()=>tab(name);
  $('#tab-'+name).onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const other=e.key==='Home'?'overview':e.key==='End'?'process':name==='overview'?'process':'overview';tab(other);$('#tab-'+other).focus();}};
 }
 window.addEventListener('galaxy:focus',e=>{
  current=e.detail.index;const p=projects[current];if(!p)return;
  const coverIndex=renderGallery(p);
  const pages=gallery.contains(pageReader);
  const hasShowcase=!!p.link&&['qingsheng-zhiyin','comment-monitor','before-the-future'].includes(p.id);
  if(pages)albumTools.append(actions);else (hasShowcase?$('#project-summary'):defaultActions).after(actions);
  actions.classList.toggle('case-entry',hasShowcase);
  const hobby=p.category==='hobbies';$('#star-card').classList.toggle('hobby-story',hobby);$('#star-card').style.setProperty('--hobby-color',p.color);
  hobbyNote.hidden=!hobby;hobbyNote.replaceChildren(...[p.problem,p.experience,p.principle].filter(Boolean).map(text=>{const para=document.createElement('p');para.textContent=text;return para;}));
  $('#previous-project').textContent=hobby?'← 上一个爱好':'← 上一个';$('#next-project').textContent=hobby?'下一个爱好 →':'下一个 →';
  const story=!p.demo&&p.steps.length===0;$('#star-card').classList.toggle('personal-story',story);$('.project-footer').hidden=projects.filter(x=>x.category===p.category).length<2;
  for(const [id,value]of Object.entries({'project-kind':p.kind,'project-summary':p.summary,'fact-direction':p.direction,'fact-focus':p.focus,'project-problem':p.problem,'project-experience':p.experience,'project-principle':p.principle}))$('#'+id).textContent=value;
  const siblings=projects.filter(x=>x.category===p.category);$('#project-counter').textContent=`${hobby?'LIFE':'PROJECT'} ${String(siblings.indexOf(p)+1).padStart(2,'0')} / ${String(siblings.length).padStart(2,'0')}`;
  if(pages&&hobby)$('#project-counter').textContent=p.name;
  const cover=$('#project-cover');cover.className='cover '+p.theme;cover.style.aspectRatio=p.category==='stories'?'16 / 9':'';cover.replaceChildren();
  if(!pages&&p.cover){const img=document.createElement('img');img.onload=()=>{if(!cover.contains(img))return;const portrait=img.naturalHeight>img.naturalWidth;cover.classList.toggle('portrait-cover',portrait);if(hobby&&!portrait)cover.style.aspectRatio=img.naturalWidth+' / '+img.naturalHeight;};img.src=p.cover;img.alt=p.name+'项目封面';cover.append(img);}else if(p.demo&&covers[p.theme]){cover.innerHTML=covers[p.theme];}else{const name=document.createElement('h3');name.textContent=p.name;cover.append(name);}
  cover.hidden=pages||(hobby&&!p.cover);$('.cover-caption').hidden=cover.hidden;cover.setAttribute('aria-label',p.name+(hobby?'的照片':'项目封面'));if(hobby&&p.cover&&!pages)cover.querySelector('img').alt=p.name+'的照片';$('.cover-caption').textContent=p.cover?(p.id==='kitten-pomodoro'?'实际使用界面 · 小猫番茄钟':'作品画面'):p.demo?'界面草图 · 用于展示内容结构':'作品展示';
  const film=window.Cinema.mount($('#project-film'),p.film,p.cover);
  if(film){cover.hidden=true;$('.cover-caption').hidden=true}
  const albumCover=hobby&&p.cover&&photoItems.length>0&&coverIndex<0;
  cover.setAttribute('role',coverIndex>=0||albumCover?'group':'img');
  if(!pages&&(coverIndex>=0||albumCover)){
   const zoom=document.createElement('button');zoom.type='button';zoom.className='cover-zoom';
   zoom.setAttribute('aria-label',albumCover?'从第一张翻阅相册':'放大封面：'+p.name);
   zoom.onclick=()=>openPhoto(albumCover?0:coverIndex);cover.append(zoom);
   $('.cover-caption').textContent=albumCover?'点击封面，从第一张翻阅': [photoLabel(photoItems[coverIndex]),'点击放大'].filter(Boolean).join(' · ');
  }
  $('.project-tag span:last-child').textContent=p.branch||(hobby?'日常':p.demo?'示例内容':'作品');$('.content-note').hidden=!p.demo;
  $('#project-link').hidden=!p.link;$('#project-link').href=p.link||'#';$('#project-link').textContent=(p.linkLabel||(p.id==='kitten-pomodoro'?'打开小猫番茄钟':'打开作品'))+' ↗';
  const primary=$('#project-link');
  if(p.link?.startsWith('./works/')&&p.link.endsWith('.pptx')){
   primary.setAttribute('download','');primary.removeAttribute('target');
   primary.textContent=p.linkLabel||'下载原版 PPTX';
  }else{primary.removeAttribute('download');primary.target='_blank';}
  secondary.hidden=!p.secondaryLink;secondary.href=p.secondaryLink||'#';secondary.textContent=(p.secondaryLinkLabel||'查看资料')+' ↗';
  tertiary.hidden=!p.tertiaryLink;tertiary.href=p.tertiaryLink||'#';tertiary.textContent=(p.tertiaryLinkLabel||'观看选段')+' ↗';
  $('.takeaway').hidden=!p.principle;
  $('#next-project').disabled=$('#previous-project').disabled=siblings.length<2;
  $('#process-panel h3').textContent=p.steps.length?'设计思路':'这部分内容正在整理。';
  $('#project-process').replaceChildren(...p.steps.map(([title,body])=>{const li=document.createElement('li'),h=document.createElement('h4'),para=document.createElement('p');h.textContent=title;para.textContent=body;li.append(h,para);return li;}));
  $('.card-scroll').scrollTop=0;tab('overview');
  document.querySelectorAll('[data-project]').forEach(b=>b.setAttribute('aria-current',String(Number(b.dataset.project)===current)));
 });
 window.addEventListener('galaxy:leave',()=>document.querySelectorAll('[data-project]').forEach(b=>b.removeAttribute('aria-current')));
 function cycle(step){const list=projects.map((p,i)=>p.category===projects[current]?.category?i:-1).filter(i=>i>=0);if(list.length)select(list[(list.indexOf(current)+step+list.length)%list.length]);}
 $('#next-project').onclick=()=>cycle(1);
 $('#previous-project').onclick=()=>cycle(-1);
})();

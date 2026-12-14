/* One source of content for category navigation, stars and reading panels. */
(()=>{
 const data=window.PORTFOLIO_DATA,$=s=>document.querySelector(s);
 const regions=[
  {name:'产品 / 工具设计',slug:'products',eyebrow:'PRODUCTS & TOOLS',copy:'把想法，做成日常。',position:[-6.2,.2,2.8],radius:4.8,flatten:.85,angle:-.2,temperature:0},
  {name:'影像创作',slug:'stories',eyebrow:'IMAGES & STORIES',copy:'让片刻，留下一点回声。',position:[5.8,.2,-4.2],radius:4.1,flatten:.65,angle:-.65,temperature:.12},
  {name:'研究 / 实验',slug:'experiments',eyebrow:'RESEARCH & EXPERIMENTS',copy:'让好奇，走得更远一点。',position:[5.2,.2,5.2],radius:3.7,flatten:.9,angle:.6,temperature:.32},
  {name:'爱好 / 日常',slug:'hobbies',eyebrow:'LIFE & LITTLE JOYS',copy:'一些喜欢，不必有用。',position:[-6.5,.2,-8.8],radius:4.8,flatten:.85,angle:.25,temperature:.2}
 ];
 // Keep content anchors inside the portrait viewport, with space around the heart.
 if(innerWidth<650){regions.forEach(r=>r.position[0]*=.55);regions[0].position[2]-=4.3;regions[2].position[2]+=1.8;}
 const visible=data.projects.filter(p=>p.visible),counts=regions.map(()=>0),originalOrigins=[[-4.5,.2,4.6],[6,.2,-5],[7,.2,5],[-6.5,.2,-8.8]];
 const stars=visible.map(p=>{const region=regions.findIndex(r=>r.slug===p.category),r=regions[region],index=counts[region]++;
  const angle=index*2.39996-.7,rad=Math.min(r.radius*.58,1.6+Math.sqrt(index)*.68);
  // Translate authored offsets with the category; the saved content remains unchanged.
  const position=p.position?p.position.map((v,j)=>v-originalOrigins[region][j]+r.position[j]):[r.position[0]+Math.cos(angle)*rad,r.position[1]+Math.sin(index*1.7)*.75,r.position[2]+Math.sin(angle)*rad*.65];
  if(p.category==='hobbies'&&!p.position&&index<5){
   const offsets=[[-1.65,.10,-1.20],[.75,.25,-1.65],[1.70,-.05,.30],[.20,.25,1.70],[-1.65,.10,.80]],o=offsets[index];
   position.splice(0,3,r.position[0]+o[0]*(innerWidth<650?.65:1),r.position[1]+o[1],r.position[2]+o[2]);
  }
  const color=[1,3,5].map(start=>parseInt(p.color.slice(start,start+2),16)/255);
  return {...p,position,color,region};
 });
 // Preserve the original star indices and links when grouping the directory.
 const branchName=p=>p.branch||(p.category==='stories'?'影像叙事':'');
 function sections(indices){
   const groups=new Map();
   for(const i of indices){
     const name=branchName(stars[i]);
     if(!groups.has(name))groups.set(name,[]);
     groups.get(name).push(i);
   }
   return groups;
 }
 window.GALAXY_CONTENT={stars,regions,sections};
 window.Cinema.mountPortrait($('#portrait-film'),[data.site.film,data.site.secondFilm]);
 window.addEventListener('film:opening',()=>setSoundtrack(null));
 document.title=data.site.title+' · 在星河里慢慢探索';$('.wordmark').lastChild.textContent=' '+data.site.title;
 $('.overview-intro h1').textContent=data.site.tagline;$('.overview-intro p').textContent=data.site.subtitle;
 $('#universe-heart strong').textContent=data.site.title;$('#universe-heart').setAttribute('aria-label',data.site.title+'，关于我');
 $('#about-title').textContent=data.site.title;$('.about-lead').textContent=data.site.intro;$('#about-copy').replaceChildren(...data.site.description.split(/\n\s*\n/).filter(Boolean).map(text=>{const p=document.createElement('p');p.textContent=text;return p;}));
 for(const p of $('#about-copy').children){const match=/^我的联系方式：\s*([^\s@]+@[^\s@]+\.[^\s@]+)$/.exec(p.textContent);if(match){p.classList.add('about-contact');const a=document.createElement('a');a.href='mailto:'+match[1];a.textContent=match[1];p.replaceChildren(document.createTextNode('我的联系方式：'),a);}}
 $('.about-note').hidden=true;$('.example-note').textContent=visible.some(p=>p.demo)?'含示例内容 · 探索原型':'LeoLei · 作品与日常';
 const musicPanel = $('#soundtrack-player');
 let activeMusicButton = null;
 function clearSoundtrack() {
  const audio = musicPanel.querySelector('audio');
  if (audio) {
   audio.pause();
   audio.replaceChildren();
   audio.load();
  }
  musicPanel.replaceChildren();
 }
 function startSoundtrackAudio(audio) {
  const recovery = musicPanel.querySelector('.soundtrack-recovery');
  function switchToBackup() {
   if (!musicPanel.contains(audio)) return;
   const player = musicPanel.querySelector('.soundtrack-backup').content.cloneNode(true);
   clearSoundtrack();
   musicPanel.append(player);
   if (!$('#settings').hidden) musicPanel.querySelector('iframe').scrollIntoView({block:'nearest',inline:'nearest'});
  }
  audio.addEventListener('error', switchToBackup);
  // With multiple sources, browsers can signal exhaustion on the last source alone.
  audio.querySelector('source:last-of-type').addEventListener('error', switchToBackup);
  audio.addEventListener('stalled', () => {
   if (!audio.paused && audio.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) recovery.hidden = false;
  });
  audio.addEventListener('playing', () => { recovery.hidden = true; });
  recovery.querySelector('button').addEventListener('click', switchToBackup);
  audio.play().catch(error => {
   if (error.name === 'NotSupportedError') switchToBackup();
   else if (error.name !== 'NotAllowedError' && error.name !== 'AbortError') recovery.hidden = false;
  });
 }
 function renderSoundtrack() {
  clearSoundtrack();
  musicPanel.hidden = !activeMusicButton;
  if (!activeMusicButton) return;
  musicPanel.append(document.getElementById(activeMusicButton.dataset.soundtrack).content.cloneNode(true));
  const audio = musicPanel.querySelector('audio');
  if (audio) startSoundtrackAudio(audio);
 }
 function setSoundtrack(button) {
  if (activeMusicButton === button) return;
  if (activeMusicButton) {
   activeMusicButton.setAttribute('aria-expanded', 'false');
   activeMusicButton.textContent = activeMusicButton.dataset.openLabel;
  }
  activeMusicButton = button;
  if (button) {
   button.setAttribute('aria-expanded', 'true');
   button.textContent = button.dataset.closeLabel;
  }
  renderSoundtrack();
 }
 for (const button of document.querySelectorAll('.soundtrack-choices button')) {
  button.dataset.openLabel = button.textContent;
  button.addEventListener('click', () => setSoundtrack(activeMusicButton === button ? null : button));
 }
 // Deliver the visitor's play request once the SoundCloud widget reports READY.
 const widgetOrigin = 'https://w.soundcloud.com';
 window.addEventListener('message', event => {
  if (event.origin !== widgetOrigin) return;
  const frame = musicPanel.querySelector('iframe[data-start-on-ready]');
  if (!frame || event.source !== frame.contentWindow) return;
  let message = event.data;
  if (typeof message === 'string') {
   try { message = JSON.parse(message); } catch { return; }
  }
  if (message?.method !== 'ready') return;
  frame.removeAttribute('data-start-on-ready');
  frame.contentWindow.postMessage(JSON.stringify({method:'play'}), widgetOrigin);
 });
 // Leave the score behind when a visitor opens a work in its own tab.
 $('#star-card').addEventListener('click', event => {
  if (event.target.closest('a.project-link[target="_blank"]')) setSoundtrack(null);
 });
 musicPanel.addEventListener('click', event => {
  if (event.target.closest('a[target="_blank"]')) setSoundtrack(null);
 });
 let current=-1,syncing=false;
 const emit=(type,detail)=>window.dispatchEvent(new CustomEvent(type,{detail}));
 $('#nav-about').onclick=()=>emit('universe:heart');
 const members=()=>stars.map((s,i)=>s.region===current?i:-1).filter(i=>i>=0);
 function save(project=-1){if(syncing)return;const hash=current<0?'':regions[current].slug+(project>=0?'/'+stars[project].id:'');if(location.hash.slice(1)!==hash)history.pushState(null,'',location.pathname+location.search+(hash?'#'+hash:''));}
 function closeDirectory(){$('#project-directory').hidden=true;$('#project-list-toggle').setAttribute('aria-expanded','false');}
 const navigation = $('#galaxy-navigation');
 if (navigation) {
  const toggle = $('#category-toggle');
  const panel = $('#category-panel');
  function setNavigation(open) {
   panel.hidden = !open;
   toggle.setAttribute('aria-expanded', String(open));
  }
  toggle.addEventListener('click', () => {
   closeDirectory();
   setNavigation(panel.hidden);
  });
  document.addEventListener('click', event => {
   if (!panel.hidden && !navigation.contains(event.target)) setNavigation(false);
  });
  navigation.addEventListener('focusout', event => {
   if (!navigation.contains(event.relatedTarget)) setNavigation(false);
  });
  document.addEventListener('keydown', event => {
   if (event.key !== 'Escape' || panel.hidden) return;
   event.stopPropagation();
   event.preventDefault();
   setNavigation(false);
   toggle.focus();
  });
  for (const type of ['universe:region', 'universe:heart-open', 'galaxy:focus']) {
   window.addEventListener(type, () => setNavigation(false));
  }
 }
 function directory(){const list=members(),host=$('#project-directory');host.replaceChildren();const heading=document.createElement('div');heading.className='index-heading';heading.textContent=(regions[current]?.slug==='hobbies'?'日常星光　':'项目星光　')+String(list.length).padStart(2,'0');host.append(heading);
  for(const [name,items] of sections(list)){
   if(name){const sub=document.createElement('h4');sub.className='film-branch';sub.textContent=name;host.append(sub)}
   items.forEach(index=>{const j=list.indexOf(index),p=stars[index],b=document.createElement('button');b.dataset.project=index;const number=document.createElement('span'),text=document.createElement('span'),name=document.createElement('strong'),kind=document.createElement('small'),arrow=document.createElement('span');number.className='project-number';number.textContent=String(j+1).padStart(2,'0');name.textContent=p.name;kind.textContent=p.kind;arrow.textContent='↗';arrow.className='arrow';text.append(name,kind);b.append(number,text,arrow);b.onclick=()=>emit('galaxy:select',{index});host.append(b);});
  }
 }
 window.addEventListener('universe:region',e=>{current=e.detail.index;const inside=current>=0,r=regions[current],list=members(),has=list.length>0;document.body.dataset.level=inside?'region':'universe';
  $('.overview-intro').hidden=inside;$('.region-intro').hidden=!inside;$('#crumb-region').hidden=!inside;
  $('#project-list-toggle').hidden=!inside||!has;$('#empty-region').hidden=!inside||has;closeDirectory();directory();
  if(inside){$('#region-title').textContent=r.name;$('#region-eyebrow').textContent=r.eyebrow;$('#region-copy').textContent=r.copy;$('#region-count').textContent=has?String(list.length).padStart(2,'0')+(r.slug==='hobbies'?' 种喜欢':' 个项目')+(list.some(i=>stars[i].demo)?' · 含示例内容':''):'待放入作品';$('#crumb-region').textContent='/　'+r.name;$('#start-explore').hidden=!has;$('#restore-region').hidden=!has;$('#start-explore').textContent=r.slug==='hobbies'?'从一份喜欢开始 ↗':'探索第一件作品 ↗';$('#restore-region').textContent=r.slug==='hobbies'?'找回日常星光 ↗':'找回项目星光 ↗';$('#project-list-toggle').textContent=r.slug==='hobbies'?'爱好目录 ↗':'项目目录 ↗';$('#project-directory').setAttribute('aria-label',r.slug==='hobbies'?'爱好目录':'星系项目目录');}
  $('.hint').textContent=inside?'点选作品 · 缩小返回':'缩放靠近 · 点选星光';
  document.querySelectorAll('[data-region]').forEach(b=>b.setAttribute('aria-current',String(Number(b.dataset.region)===current)));
  $('#navigation-status').textContent=inside?'已进入'+r.name+'星系':'已返回宇宙全景';save();
  if(inside&&!e.detail.passive)$('#back-universe').focus({preventScroll:true});
 });
 document.querySelectorAll('[data-region]').forEach(b=>b.onclick=()=>emit('universe:enter',{index:Number(b.dataset.region)}));
 $('#back-universe').onclick=()=>emit('universe:exit');$('#restore-region').onclick=()=>emit('universe:recenter');
 $('#start-explore').onclick=()=>{const index=members()[0];if(index!==undefined)emit('galaxy:select',{index});};
 document.querySelectorAll('a[href="#"]').forEach(a=>{if(a.id!=='project-link')a.onclick=e=>{e.preventDefault();emit('universe:exit');};});
 $('#project-list-toggle').onclick=()=>{const open=$('#project-directory').hidden;$('#project-directory').hidden=!open;$('#project-list-toggle').setAttribute('aria-expanded',String(open));};
 window.addEventListener('galaxy:focus',e=>{closeDirectory();save(e.detail.index);$('#navigation-status').textContent='正在阅读'+stars[e.detail.index].name;});
 window.addEventListener('galaxy:leave',e=>{if(e.detail?.restoring!==false)save();$('#navigation-status').textContent='已返回星系';});
 window.addEventListener('universe:heart-open',()=>{if(!syncing&&location.hash!=='#about')history.pushState(null,'',location.pathname+location.search+'#about');$('#navigation-status').textContent='关于'+data.site.title;});
 window.addEventListener('universe:heart-close',e=>{if(e.detail.restore)save();});
 function restore(){syncing=true;try{const [slug,id]=decodeURIComponent(location.hash.slice(1)).split('/'),i=regions.findIndex(r=>r.slug===slug);if(slug==='about')emit('universe:heart');else if(i<0)emit('universe:exit');else{emit('universe:enter',{index:i});let index=stars.findIndex(s=>s.id===id&&s.region===i);if(index<0&&/^\d+$/.test(id||''))index=stars.map((s,j)=>s.region===i?j:-1).filter(j=>j>=0)[Number(id)-1]??-1;if(index>=0)emit('galaxy:select',{index});}}finally{syncing=false;}}
 window.addEventListener('popstate',restore);window.addEventListener('universe:ready',restore);
})();


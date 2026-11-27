(function(){
const D=window.APP_DATA, $=s=>document.querySelector(s);
const norm=s=>(s||'').replace(/[\u064B-\u0652\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[^\u0621-\u064Aa-z0-9 ]/gi,' ').replace(/\s+/g,' ').toLowerCase().trim();
const AR='٠١٢٣٤٥٦٧٨٩', ar=n=>String(n);
const fmt=s=>{if(!s)return'';s=Math.round(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h?`${ar(h)}س ${ar(m)}د`:`${ar(Math.max(1,m))} د`};
const clock=s=>{if(!isFinite(s))return'0:00';s=Math.floor(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60),c=s%60;const p=n=>String(n).padStart(2,'0');return (h?h+':'+p(m):m)+':'+p(c)};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const all=[];D.sections.forEach((s,si)=>s.tracks.forEach((t,ti)=>all.push({si,ti,t,n:norm(t.t+' '+s.title)})));
const store={get:(k,d)=>{try{return JSON.parse(localStorage.getItem(D.id+':'+k))??d}catch(e){return d}},set:(k,v)=>{try{localStorage.setItem(D.id+':'+k,JSON.stringify(v))}catch(e){}}};
const audio=$('#audio');let cur=null,Q=[],qi=-1,seeking=false,favList=null;
const main=$('#main'),title=$('#title'),back=$('#back'),q=$('#q');
function icon(n){return {play:'<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',pause:'<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',heart:'<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.6-9.2-9A5.2 5.2 0 0 1 12 6.2 5.2 5.2 0 0 1 21.2 11C19 15.4 12 20 12 20z"/></svg>',dl:'<svg viewBox="0 0 24 24"><path d="M12 4v10m0 0l-4-4m4 4l4-4M5 19h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'}[n]}
const favs=()=>store.get('fav',[]);const isFav=t=>favs().includes(t.u);
function toggleFav(t){let f=favs();f=f.includes(t.u)?f.filter(x=>x!==t.u):f.concat(t.u);store.set('fav',f)}
const byUrl={};all.forEach(x=>byUrl[x.t.u]=x);
function extOf(u){const m=u.split('?')[0].match(/\.([a-z0-9]{2,4})$/i);return m?m[1].toLowerCase():'mp3'}
async function download(t,btn){if(btn)btn.classList.add('busy');const name=(t.t.replace(/[\\/:*?"<>|]/g,'-').slice(0,120))+'.'+extOf(t.u);
 try{const r=await fetch(t.u,{mode:'cors'});if(!r.ok)throw 0;const b=await r.blob();const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000)}
 catch(e){window.open(t.u,'_blank','noopener')}
 if(btn)btn.classList.remove('busy')}
function trackRow(si,ti,showSec){const s=D.sections[si],t=s.tracks[ti],id=si+'.'+ti,on=cur===id;
 if(t.k)return `<li class="trk bk"><a class="pl" href="${t.u}" target="_blank" rel="noopener" aria-label="فتح"><svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6zM14 4v4h4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></a><div class="tt"><b><a class="bka" href="${t.u}" target="_blank" rel="noopener">${esc(t.t)}</a></b><small>PDF</small></div></li>`;
 return `<li class="trk${on?' on':''}" data-si="${si}" data-ti="${ti}"><button class="pl" aria-label="تشغيل">${icon(on&&!audio.paused?'pause':'play')}</button><div class="tt"><b>${esc(t.t)}</b><small>${showSec?esc(s.title)+(t.d?' · ':''):''}${t.d?'<span class="du">'+fmt(t.d)+'</span>':''}</small></div><button class="fv${isFav(t)?' on':''}" aria-label="حفظ في المفضلة">${icon('heart')}</button><button class="dl" aria-label="تنزيل">${icon('dl')}</button></li>`}
function home(){document.body.dataset.pg='home';back.hidden=true;title.textContent=D.name;document.title=D.name;
 $('#heroc').innerHTML=`<div class="hero"><div class="av" aria-hidden="true"><img src="face.jpg" alt=""></div><b>${esc(D.name)}</b><small>${ar(all.length)}&nbsp;مادة،&nbsp;${ar(D.sections.length)}&nbsp;${D.sections.length>10?'قسمًا':'أقسام'}</small></div>`;let h='';const last=store.get('last');
 if(last&&D.sections[last.si]&&D.sections[last.si].tracks[last.ti]){const t=D.sections[last.si].tracks[last.ti];h+=`<button class="resume" data-si="${last.si}" data-ti="${last.ti}"><small>أكمل الاستماع</small><b>${esc(t.t)}</b></button>`}
 h+=`<ul class="secs"><li><a href="#/fav"><span class="sn"><svg class="hi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.6-9.2-9A5.2 5.2 0 0 1 12 6.2 5.2 5.2 0 0 1 21.2 11C19 15.4 12 20 12 20z"/></svg>المحفوظات</span><span class="sc">${(n=>n?ar(n):'')(favs().filter(u=>byUrl[u]).length)}</span></a></li>`+D.sections.map((s,i)=>`<li><a href="#/s/${i}"><span class="sn">${esc(s.title)}</span><span class="sc">${ar(s.tracks.length)}</span></a></li>`).join('')+`</ul>`;
 if(D.groups){}
 main.innerHTML=h;window.scrollTo(0,0)}
function section(i){const s=D.sections[i];if(!s)return home();document.body.dataset.pg='sub';back.hidden=false;title.textContent=s.title;
 main.innerHTML=`<ul class="trks">`+s.tracks.map((t,j)=>trackRow(i,j,false)).join('')+`</ul>`;window.scrollTo(0,0)}
function favpage(){document.body.dataset.pg='sub';back.hidden=false;title.textContent='المحفوظات';const l=favs().map(u=>byUrl[u]).filter(Boolean);favList=l.map(x=>[x.si,x.ti]);
 main.innerHTML=l.length?`<ul class="trks">`+l.map(x=>trackRow(x.si,x.ti,true)).join('')+`</ul>`:'<div class="empty"><i><svg viewBox="0 0 24 24"><path d="M12 20s-7-4.6-9.2-9A5.2 5.2 0 0 1 12 6.2 5.2 5.2 0 0 1 21.2 11C19 15.4 12 20 12 20z"/></svg></i><b>لا توجد مواد محفوظة</b><p>اضغط على القلب بجانب أي مادة لتجدها هنا.</p></div>';window.scrollTo(0,0)}
function search(v){const n=norm(v);if(!n){route();return}document.body.dataset.pg='sub';back.hidden=false;title.textContent='نتائج البحث';
 const w=n.split(' ');const r=all.filter(x=>w.every(k=>x.n.includes(k))).slice(0,300);
 main.innerHTML=r.length?`<p class="cnt">${ar(r.length)} نتيجة</p><ul class="trks">`+r.map(x=>trackRow(x.si,x.ti,true)).join('')+`</ul>`:'<div class="empty"><i><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg></i><b>لا توجد نتائج</b><p>جرّب كلمات أخرى أو اكتب جزءًا من العنوان.</p></div>'}
function route(){favList=null;delete document.body.dataset.bk;if(location.hash==='#/books'){window.__books.booksPage();return}const mb=location.hash.match(/^#\/book\/(\d+)/);if(mb&&!q.value.trim()){window.__books.bookPage(+mb[1]);return}const m=location.hash.match(/^#\/s\/(\d+)/);if(q.value.trim()){search(q.value);return}if(location.hash==='#/fav'){favpage();return}m?section(+m[1]):home()}
addEventListener('hashchange',()=>{q.value='';route()});
q.addEventListener('input',()=>search(q.value));
back.addEventListener('click',()=>{if(q.value){q.value='';route()}else if(history.length>1&&location.hash)history.back();else location.hash=''});
function play(si,ti,resume,list){const t=D.sections[si].tracks[ti];openSheet(t);return;cur=si+'.'+ti;Q=list||D.sections[si].tracks.map((_,i)=>[si,i]);qi=Q.findIndex(x=>x[0]===si&&x[1]===ti);if(qi<0){Q=[[si,ti]];qi=0}
 $('#np').hidden=false;$('#npt').textContent=t.t;$('#nps').textContent=D.sections[si].title;
 $('#err').hidden=true;audio.src=t.u;audio.playbackRate=store.get('rate',1);
 const pos=store.get('pos',{})[cur];if(resume&&pos)audio.addEventListener('loadedmetadata',function f(){audio.currentTime=Math.max(0,pos-3);audio.removeEventListener('loadedmetadata',f)});
 const p=audio.play();if(p&&p.catch)p.catch(()=>{});store.set('last',{si,ti});
 if('mediaSession' in navigator){navigator.mediaSession.metadata=new MediaMetadata({title:t.t,artist:D.name,album:D.sections[si].title});
  navigator.mediaSession.setActionHandler('previoustrack',()=>step(-1));navigator.mediaSession.setActionHandler('nexttrack',()=>step(1));
  navigator.mediaSession.setActionHandler('seekbackward',()=>audio.currentTime-=15);navigator.mediaSession.setActionHandler('seekforward',()=>audio.currentTime+=15)}
 mark();npf()}
function npf(){const t=cur&&D.sections[cur.split('.')[0]].tracks[cur.split('.')[1]];if(t)$('#npf').classList.toggle('on',isFav(t))}
function step(d){const n=qi+d;if(n<0||n>=Q.length)return;play(Q[n][0],Q[n][1],false,Q)}
function mark(){document.querySelectorAll('.trk').forEach(e=>{const on=cur===e.dataset.si+'.'+e.dataset.ti;e.classList.toggle('on',on);e.querySelector('.pl').innerHTML=icon(on&&!audio.paused?'pause':'play')});$('#pp').innerHTML=icon(audio.paused?'play':'pause')}
document.addEventListener('click',e=>{const fb=e.target.closest('.fv'),db=e.target.closest('.dl');
 if(fb||db){const row=e.target.closest('.trk');const t=D.sections[+row.dataset.si].tracks[+row.dataset.ti];if(fb){toggleFav(t);fb.classList.toggle('on',isFav(t));if(favList)route();npf()}else download(t,db);return}
 const r=e.target.closest('.trk:not(.bk),.resume');if(!r)return;const si=+r.dataset.si,ti=+r.dataset.ti;
 if(r.classList.contains('trk')&&cur===si+'.'+ti){audio.paused?audio.play():audio.pause();return}play(si,ti,true,favList||null)});
$('#npf').onclick=()=>{if(!cur)return;const t=D.sections[cur.split('.')[0]].tracks[cur.split('.')[1]];toggleFav(t);npf();document.querySelectorAll('.trk').forEach(e=>{const x=D.sections[+e.dataset.si].tracks[+e.dataset.ti];const b=e.querySelector('.fv');if(b)b.classList.toggle('on',isFav(x))});if(favList)route()};
$('#npd').onclick=()=>{if(!cur)return;download(D.sections[cur.split('.')[0]].tracks[cur.split('.')[1]],$('#npd'))};
$('#pp').onclick=()=>{if(!cur)return;audio.paused?audio.play():audio.pause()};
$('#bk').onclick=()=>audio.currentTime=Math.max(0,audio.currentTime-15);
$('#fw').onclick=()=>audio.currentTime=Math.min(audio.duration||1e9,audio.currentTime+15);
$('#nx').onclick=()=>step(1);$('#pv').onclick=()=>step(-1);
const rates=[1,1.25,1.5,1.75,2,0.75];$('#rt').onclick=()=>{const c=store.get('rate',1);const n=rates[(rates.indexOf(c)+1)%rates.length];store.set('rate',n);audio.playbackRate=n;$('#rt').textContent=ar(n)+'×'};
$('#rt').textContent=ar(store.get('rate',1))+'×';
const bar=$('#bar');const fill=()=>{const p=(bar.max>0?bar.value/bar.max*100:0)+'%';bar.style.setProperty('--p',p);document.getElementById('np').style.setProperty('--p',p)};bar.oninput=()=>{fill();seeking=true;$('#tc').textContent=clock(bar.value)};bar.onchange=()=>{audio.currentTime=+bar.value;seeking=false};
audio.addEventListener('play',mark);audio.addEventListener('pause',mark);
audio.addEventListener('loadedmetadata',()=>{bar.max=audio.duration;fill();$('#td').textContent=clock(audio.duration)});
let lastSave=0;audio.addEventListener('timeupdate',()=>{if(!seeking){bar.value=audio.currentTime;fill();$('#tc').textContent=clock(audio.currentTime)}
 if(Date.now()-lastSave>4000&&cur){lastSave=Date.now();const p=store.get('pos',{});p[cur]=audio.currentTime;store.set('pos',p)}});
audio.addEventListener('ended',()=>{const p=store.get('pos',{});delete p[cur];store.set('pos',p);step(1)});
audio.addEventListener('error',()=>{const t=cur&&D.sections[cur.split('.')[0]].tracks[cur.split('.')[1]];$('#err').hidden=false;$('#errl').href=t?t.u:'#'});
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
route();
})();

(function(){const np=document.getElementById('np');np.classList.add('min');const t=()=>np.classList.toggle('min');document.getElementById('grab').onclick=t;document.querySelector('.npi').onclick=t})();

var _src=[],_si=0,_tm=null,_cur=null;
function openSheet(t){try{audio.pause()}catch(e){}const np=document.getElementById('np');if(np)np.hidden=true;
 let w=document.getElementById('scw');
 if(!w){w=document.createElement('div');w.id='scw';w.innerHTML='<div class="scb"><b id="sct"></b><button id="scx" aria-label="إغلاق">×</button></div><iframe id="scf" title="مشغّل الصوت" allow="autoplay; encrypted-media" scrolling="no" frameborder="0"></iframe><div class="scs"><span id="scl"></span><button id="scn">مصدر آخر</button></div>';document.body.appendChild(w);
  document.getElementById('scx').onclick=()=>{clearTimeout(_tm);w.hidden=true;document.getElementById('scf').src='about:blank';document.body.classList.remove('scon')};
  document.getElementById('scn').onclick=()=>nextSrc(true);
  window.addEventListener('message',onYT)}
 _cur=t;_src=[];if(t.u)_src.push('sc');if(t.y)_src.push('yt');if(t.y)_src.push('site');_si=-1;
 document.getElementById('sct').textContent=t.t;w.hidden=false;document.body.classList.add('scon');nextSrc(false)}
function nextSrc(manual){clearTimeout(_tm);_si++;const f=document.getElementById('scf'),l=document.getElementById('scl');
 if(_si>=_src.length){_si=0}
 const s=_src[_si],t=_cur;f.className='';
 if(s==='sc'){l.textContent='المصدر: ساوندكلاود';f.src='https://w.soundcloud.com/player/?url='+encodeURIComponent(t.u)+'&auto_play=true&hide_related=true&show_comments=false&show_user=false&show_reposts=false&color=%2325306b';
  const my=_si+'|'+t.u;f.onload=()=>{try{if(!window.SC||!SC.Widget)return;const wd=SC.Widget(f);wd.bind(SC.Widget.Events.READY,()=>{if(_cur!==t)return;clearTimeout(_tm);try{wd.play()}catch(e){}});wd.bind(SC.Widget.Events.PLAY,()=>{clearTimeout(_tm)});wd.bind(SC.Widget.Events.ERROR,()=>{if(_cur===t&&_src[_si]==='sc'&&_src.length>1)nextSrc(false)})}catch(e){}};_tm=setTimeout(()=>{if(_src.length>1&&_src[_si]==='sc')nextSrc(false)},12000)}
 else if(s==='yt'){l.textContent='المصدر: يوتيوب';f.className='yt';f.src='https://www.youtube-nocookie.com/embed/'+t.y+'?autoplay=1&playsinline=1&rel=0&enablejsapi=1&origin='+encodeURIComponent(location.origin);
  f.onload=()=>{try{f.contentWindow.postMessage(JSON.stringify({event:'listening',id:1}),'*')}catch(e){}};_tm=setTimeout(()=>{if(_src.length>1)nextSrc(false)},14000)}
 else{l.innerHTML='المصدر: موقع الشيخ';f.src='about:blank';window.open('https://ahmadalsayed.net/lectures/'+t.y,'_blank','noopener')}}
function onYT(e){if(!/youtube(-nocookie)?\.com$/.test(new URL(e.origin).hostname))return;let d=e.data;try{if(typeof d==='string')d=JSON.parse(d)}catch(x){return}
 if(d&&d.event==='onError'){nextSrc(false)}else if(d&&(d.event==='onReady'||d.event==='initialDelivery'||d.event==='infoDelivery')){clearTimeout(_tm)}}

(function(){
const D=window.APP_DATA, $=s=>document.querySelector(s);
const norm=s=>(s||'').replace(/[\u064B-\u0652\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[^\u0621-\u064Aa-z0-9 ]/gi,' ').replace(/\s+/g,' ').toLowerCase().trim();
const AR='٠١٢٣٤٥٦٧٨٩', ar=n=>String(n).replace(/\d/g,d=>AR[d]);
const fmt=s=>{if(!s)return'';s=Math.round(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h?`${ar(h)}س ${ar(m)}د`:`${ar(Math.max(1,m))} د`};
const clock=s=>{if(!isFinite(s))return'0:00';s=Math.floor(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60),c=s%60;const p=n=>String(n).padStart(2,'0');return (h?h+':'+p(m):m)+':'+p(c)};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const all=[];D.sections.forEach((s,si)=>s.tracks.forEach((t,ti)=>all.push({si,ti,t,n:norm(t.t+' '+s.title)})));
const store={get:(k,d)=>{try{return JSON.parse(localStorage.getItem(D.id+':'+k))??d}catch(e){return d}},set:(k,v)=>{try{localStorage.setItem(D.id+':'+k,JSON.stringify(v))}catch(e){}}};
const audio=$('#audio');let cur=null,queue=[],qi=-1,seeking=false;
const main=$('#main'),title=$('#title'),back=$('#back'),q=$('#q');
function icon(n){return {play:'<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',pause:'<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>'}[n]}
function trackRow(si,ti,showSec){const s=D.sections[si],t=s.tracks[ti],id=si+'.'+ti,on=cur===id;
 return `<li class="trk${on?' on':''}" data-si="${si}" data-ti="${ti}"><button class="pl" aria-label="تشغيل">${icon(on&&!audio.paused?'pause':'play')}</button><div class="tt"><b>${esc(t.t)}</b><small>${showSec?esc(s.title)+(t.d?' · ':''):''}${t.d?fmt(t.d):''}</small></div></li>`}
function home(){document.body.dataset.pg='home';back.hidden=true;title.textContent=D.name;document.title=D.name;
 let h=`<div class="hero"><img class="face" src="face.jpg" alt=""><b>${esc(D.name)}</b><small>${ar(all.length)} مادة · ${ar(D.sections.length)} أقسام</small></div>`;const last=store.get('last');
 if(last&&D.sections[last.si]&&D.sections[last.si].tracks[last.ti]){const t=D.sections[last.si].tracks[last.ti];h+=`<button class="resume" data-si="${last.si}" data-ti="${last.ti}"><small>أكمل الاستماع</small><b>${esc(t.t)}</b></button>`}
 h+=`<ul class="secs">`+D.sections.map((s,i)=>`<li><a href="#/s/${i}"><span class="sn">${esc(s.title)}</span><span class="sc">${ar(s.tracks.length)}</span></a></li>`).join('')+`</ul>`;
 if(D.groups){}
 main.innerHTML=h;window.scrollTo(0,0)}
function section(i){const s=D.sections[i];if(!s)return home();document.body.dataset.pg='sub';back.hidden=false;title.textContent=s.title;
 main.innerHTML=`<ul class="trks">`+s.tracks.map((t,j)=>trackRow(i,j,false)).join('')+`</ul>`;window.scrollTo(0,0)}
function search(v){const n=norm(v);if(!n){route();return}document.body.dataset.pg='sub';back.hidden=false;title.textContent='نتائج البحث';
 const w=n.split(' ');const r=all.filter(x=>w.every(k=>x.n.includes(k))).slice(0,300);
 main.innerHTML=r.length?`<p class="cnt">${ar(r.length)} نتيجة</p><ul class="trks">`+r.map(x=>trackRow(x.si,x.ti,true)).join('')+`</ul>`:'<p class="empty">لا توجد نتائج</p>'}
function route(){const m=location.hash.match(/^#\/s\/(\d+)/);if(q.value.trim()){search(q.value);return}m?section(+m[1]):home()}
addEventListener('hashchange',()=>{q.value='';route()});
q.addEventListener('input',()=>search(q.value));
back.addEventListener('click',()=>{if(q.value){q.value='';route()}else if(history.length>1&&location.hash)history.back();else location.hash=''});
function setQueue(si){queue=D.sections[si].tracks.map((_,i)=>si+'.'+i)}
function play(si,ti,resume){const t=D.sections[si].tracks[ti];cur=si+'.'+ti;setQueue(si);qi=ti;
 $('#np').hidden=false;$('#npt').textContent=t.t;$('#nps').textContent=D.sections[si].title;
 $('#err').hidden=true;audio.src=t.u;audio.playbackRate=store.get('rate',1);
 const pos=store.get('pos',{})[cur];if(resume&&pos)audio.addEventListener('loadedmetadata',function f(){audio.currentTime=Math.max(0,pos-3);audio.removeEventListener('loadedmetadata',f)});
 const p=audio.play();if(p&&p.catch)p.catch(()=>{});store.set('last',{si,ti});
 if('mediaSession' in navigator){navigator.mediaSession.metadata=new MediaMetadata({title:t.t,artist:D.name,album:D.sections[si].title});
  navigator.mediaSession.setActionHandler('previoustrack',()=>step(-1));navigator.mediaSession.setActionHandler('nexttrack',()=>step(1));
  navigator.mediaSession.setActionHandler('seekbackward',()=>audio.currentTime-=15);navigator.mediaSession.setActionHandler('seekforward',()=>audio.currentTime+=15)}
 mark()}
function step(d){const[si]=cur.split('.').map(Number);const n=qi+d;if(n<0||n>=D.sections[si].tracks.length)return;play(si,n,false)}
function mark(){document.querySelectorAll('.trk').forEach(e=>{const on=cur===e.dataset.si+'.'+e.dataset.ti;e.classList.toggle('on',on);e.querySelector('.pl').innerHTML=icon(on&&!audio.paused?'pause':'play')});$('#pp').innerHTML=icon(audio.paused?'play':'pause')}
document.addEventListener('click',e=>{const r=e.target.closest('.trk,.resume');if(!r)return;const si=+r.dataset.si,ti=+r.dataset.ti;
 if(r.classList.contains('trk')&&cur===si+'.'+ti){audio.paused?audio.play():audio.pause();return}play(si,ti,true)});
$('#pp').onclick=()=>{if(!cur)return;audio.paused?audio.play():audio.pause()};
$('#bk').onclick=()=>audio.currentTime=Math.max(0,audio.currentTime-15);
$('#fw').onclick=()=>audio.currentTime=Math.min(audio.duration||1e9,audio.currentTime+15);
$('#nx').onclick=()=>step(1);$('#pv').onclick=()=>step(-1);
const rates=[1,1.25,1.5,1.75,2,0.75];$('#rt').onclick=()=>{const c=store.get('rate',1);const n=rates[(rates.indexOf(c)+1)%rates.length];store.set('rate',n);audio.playbackRate=n;$('#rt').textContent=ar(n)+'×'};
$('#rt').textContent=ar(store.get('rate',1))+'×';
const bar=$('#bar');bar.oninput=()=>{seeking=true;$('#tc').textContent=clock(bar.value)};bar.onchange=()=>{audio.currentTime=+bar.value;seeking=false};
audio.addEventListener('play',mark);audio.addEventListener('pause',mark);
audio.addEventListener('loadedmetadata',()=>{bar.max=audio.duration;$('#td').textContent=clock(audio.duration)});
let lastSave=0;audio.addEventListener('timeupdate',()=>{if(!seeking){bar.value=audio.currentTime;$('#tc').textContent=clock(audio.currentTime)}
 if(Date.now()-lastSave>4000&&cur){lastSave=Date.now();const p=store.get('pos',{});p[cur]=audio.currentTime;store.set('pos',p)}});
audio.addEventListener('ended',()=>{const p=store.get('pos',{});delete p[cur];store.set('pos',p);step(1)});
audio.addEventListener('error',()=>{const t=cur&&D.sections[cur.split('.')[0]].tracks[qi];$('#err').hidden=false;$('#errl').href=t?t.u:'#'});
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
route();
})();

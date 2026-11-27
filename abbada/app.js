(function(){
const D=window.APP_DATA, $=s=>document.querySelector(s);
const norm=s=>(s||'').replace(/[\u064B-\u0652\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[^\u0621-\u064Aa-z0-9 ]/gi,' ').replace(/\s+/g,' ').toLowerCase().trim();
const AR='٠١٢٣٤٥٦٧٨٩', ar=n=>String(n);
const cnt=(n,one,two,pl,sg)=>n==1?one:n==2?two:(n>=3&&n<=10)?n+' '+pl:n+' '+sg;
const uH=n=>cnt(n,'ساعة واحدة','ساعتان','ساعات','ساعة'),uM=n=>cnt(n,'دقيقة واحدة','دقيقتان','دقائق','دقيقة'),uS=n=>cnt(n,'ثانية واحدة','ثانيتان','ثوانٍ','ثانية');
const fmt=s=>{if(!s)return'';s=Math.round(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60);if(h)return m?`${uH(h)} و${uM(m)}`:uH(h);if(s<60)return uS(s);return uM(m)};
const clock=s=>{if(!isFinite(s))return'0:00';s=Math.floor(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60),c=s%60;const p=n=>String(n).padStart(2,'0');return (h?h+':'+p(m):m)+':'+p(c)};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const all=[];D.sections.forEach((s,si)=>s.tracks.forEach((t,ti)=>all.push({si,ti,t,n:norm(t.t+' '+s.title)})));
const store={get:(k,d)=>{try{return JSON.parse(localStorage.getItem(D.id+':'+k))??d}catch(e){return d}},set:(k,v)=>{try{localStorage.setItem(D.id+':'+k,JSON.stringify(v))}catch(e){}}};
const favs=()=>store.get('fav',[]),isFav=id=>favs().includes(id);
function toggleFav(id){const f=favs(),i=f.indexOf(id);i<0?f.push(id):f.splice(i,1);store.set('fav',f)}
const audio=$('#audio'),audioC=audio;let cur=null,queue=[],qi=-1,seeking=false;
const main=$('#main'),title=$('#title'),back=$('#back'),q=$('#q');
function icon(n){return {play:'<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',pause:'<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>'}[n]}
function trackRow(si,ti,showSec){const s=D.sections[si],t=s.tracks[ti],id=si+'.'+ti,on=cur===id;
 return `<li class="trk${on?' on':''}" data-si="${si}" data-ti="${ti}"><button class="pl" aria-label="تشغيل">${icon(on&&!audio.paused?'pause':'play')}</button><div class="tt"><b>${esc(t.t)}</b><small>${t.d?fmt(t.d):''}${showSec?(t.d?' · ':'')+esc(['مرتل','حدر','تراويح','حديثة'][si]||''):''}</small></div><a class="dl" href="${esc(t.u)}" download target="_blank" rel="noopener" aria-label="تنزيل" title="تنزيل"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M5 20h14v-2H5v2zM12 3v10.2l3.6-3.6L17 11l-5 5-5-5 1.4-1.4L11 13.2V3h1z"/></svg></a><button class="fv${isFav(id)?' on':''}" aria-label="${isFav(id)?'إزالة من المحفوظات':'حفظ'}" aria-pressed="${isFav(id)}">${isFav(id)?'★':'☆'}</button></li>`}
function home(){document.body.dataset.pg='home';back.hidden=true;title.textContent=D.name;document.title=D.name;
 let h=`<div class="hero"><img class="face" src="face.jpg" alt=""><b>${esc(D.name)}</b><small>${ar(all.length)} مادة · ${ar(D.sections.length)} أقسام</small></div>`;const last=store.get('last');
 if(last&&D.sections[last.si]&&D.sections[last.si].tracks[last.ti]){const t=D.sections[last.si].tracks[last.ti];h+=`<button class="resume" data-si="${last.si}" data-ti="${last.ti}"><small>أكمل الاستماع</small><b>${esc(t.t)}</b></button>`}
 const fc=favs().length;const ord=[D.sections.length-1,...D.sections.map((_,i)=>i).slice(0,-1)];const li=i=>`<li><a href="#/s/${i}"><span class="sn">${esc(D.sections[i].title)}</span><span class="sc">${ar(D.sections[i].tracks.length)}</span></a></li>`;
 const favli=`<li><a href="#/fav"><span class="sn">★ المحفوظات</span><span class="sc">${ar(fc)}</span></a></li>`;h+=`<ul class="secs">`+li(ord[0])+favli+ord.slice(1).map(li).join('')+`</ul>`;
 if(D.groups){}
 main.innerHTML=h;window.scrollTo(0,0)}
function section(i){const s=D.sections[i];if(!s)return home();document.body.dataset.pg='sub';back.hidden=false;title.textContent=s.title;
 main.innerHTML=`<ul class="trks">`+s.tracks.map((t,j)=>trackRow(i,j,false)).join('')+`</ul>`;window.scrollTo(0,0)}
function favPage(){document.body.dataset.pg='sub';back.hidden=false;title.textContent='المحفوظات';
 const r=favs().map(id=>id.split('.').map(Number)).filter(([si,ti])=>D.sections[si]&&D.sections[si].tracks[ti]);
 main.innerHTML=r.length?`<ul class="trks">`+r.map(([si,ti])=>trackRow(si,ti,true)).join('')+`</ul>`:'<p class="empty">لا توجد محفوظات بعد. اضغط ☆ بجانب أي تلاوة لحفظها هنا.</p>';window.scrollTo(0,0)}
function search(v){const n=norm(v);if(!n){route();return}document.body.dataset.pg='sub';back.hidden=false;title.textContent='نتائج البحث';
 const w=n.split(' ');const r=all.filter(x=>w.every(k=>x.n.includes(k))).slice(0,300);
 main.innerHTML=r.length?`<p class="cnt">${cnt(r.length,'نتيجة واحدة','نتيجتان','نتائج','نتيجة')}</p><ul class="trks">`+r.map(x=>trackRow(x.si,x.ti,true)).join('')+`</ul>`:'<p class="empty">لا توجد نتائج</p>'}
function route(){const m=location.hash.match(/^#\/s\/(\d+)/);if(q.value.trim()){search(q.value);return}if(location.hash==='#/fav'){favPage();return}m?section(+m[1]):home()}
addEventListener('hashchange',()=>{q.value='';route()});
q.addEventListener('input',()=>search(q.value));
back.addEventListener('click',()=>{if(q.value){q.value='';route()}else if(history.length>1&&location.hash)history.back();else location.hash=''});
function setQueue(si){queue=D.sections[si].tracks.map((_,i)=>si+'.'+i)}
function play(si,ti,resume){const t=D.sections[si].tracks[ti];cur=si+'.'+ti;$('#dlp').href=t.u;setQueue(si);qi=ti;
 $('#np').hidden=false;$('#npt').textContent=t.t;$('#nps').textContent=D.sections[si].title;
 $('#err').hidden=true;$('#td').textContent='\u2026';$('#tc').textContent='0:00';bar.max=100;bar.value=0;audio.src=t.u;audio.playbackRate=store.get('rate',1);
 const pos=store.get('pos',{})[cur];if(resume&&pos)audio.addEventListener('loadedmetadata',function f(){audio.currentTime=Math.max(0,pos-3);audio.removeEventListener('loadedmetadata',f)});
 const p=audio.play();if(p&&p.catch)p.catch(()=>{});store.set('last',{si,ti});
 if('mediaSession' in navigator){navigator.mediaSession.metadata=new MediaMetadata({title:t.t,artist:D.name,album:D.sections[si].title});
  navigator.mediaSession.setActionHandler('previoustrack',()=>step(-1));navigator.mediaSession.setActionHandler('nexttrack',()=>step(1));
  navigator.mediaSession.setActionHandler('seekbackward',()=>audio.currentTime-=15);navigator.mediaSession.setActionHandler('seekforward',()=>audio.currentTime+=15)}
 mark()}
function step(d){const[si]=cur.split('.').map(Number);const n=qi+d;if(n<0||n>=D.sections[si].tracks.length)return;play(si,n,false)}
function mark(){document.querySelectorAll('.trk').forEach(e=>{const on=cur===e.dataset.si+'.'+e.dataset.ti;e.classList.toggle('on',on);e.querySelector('.pl').innerHTML=icon(on&&!audio.paused?'pause':'play')});$('#pp').innerHTML=icon(audio.paused?'play':'pause')}
let tt=null;function toast(m){const e=$('#toast');e.textContent=m;e.hidden=false;clearTimeout(tt);tt=setTimeout(()=>e.hidden=true,1800)}
document.addEventListener('click',e=>{if(e.target.closest('.dl')){e.stopPropagation();return}const fv=e.target.closest('.fv');if(fv){e.stopPropagation();const li=fv.closest('.trk');toggleFav(li.dataset.si+'.'+li.dataset.ti);toast(isFav(li.dataset.si+'.'+li.dataset.ti)?'تم الحفظ في المحفوظات':'أُزيل من المحفوظات');if(location.hash==='#/fav'&&!q.value)favPage();else{const on=isFav(li.dataset.si+'.'+li.dataset.ti);fv.classList.toggle('on',on);fv.textContent=on?'★':'☆';fv.setAttribute('aria-pressed',on)}return}const r=e.target.closest('.trk,.resume');if(!r)return;const si=+r.dataset.si,ti=+r.dataset.ti;
 if(r.classList.contains('trk')&&cur===si+'.'+ti){audio.paused?audio.play():audio.pause();return}play(si,ti,true)});
$('#pp').onclick=()=>{if(!cur)return;audio.paused?audio.play():audio.pause()};
$('#bk').onclick=()=>audio.currentTime=Math.max(0,audio.currentTime-15);
$('#fw').onclick=()=>audio.currentTime=Math.min(audio.duration||1e9,audio.currentTime+15);
$('#nx').onclick=()=>step(1);$('#pv').onclick=()=>step(-1);
const rates=[1,1.25,1.5,1.75,2,0.75];$('#rt').onclick=()=>{const c=store.get('rate',1);const n=rates[(rates.indexOf(c)+1)%rates.length];store.set('rate',n);audio.playbackRate=n;$('#rt').innerHTML='<bdi dir=ltr>'+n+'×</bdi>'};
$('#rt').innerHTML='<bdi dir=ltr>'+store.get('rate',1)+'×</bdi>';
const bar=$('#bar');bar.oninput=()=>{seeking=true;$('#tc').textContent=clock(bar.value)};bar.onchange=()=>{audio.currentTime=+bar.value;seeking=false};
function wire(a){const on=(n,f)=>a.addEventListener(n,ev=>{if(a===audio)f(ev)});
on('play',mark);on('pause',mark);
on('loadedmetadata',()=>{bar.max=audio.duration;$('#td').textContent=clock(audio.duration)});
on('timeupdate',()=>{if(!seeking){bar.value=audio.currentTime;$('#tc').textContent=clock(audio.currentTime)}
 if(Date.now()-lastSave>4000&&cur){lastSave=Date.now();const p=store.get('pos',{});p[cur]=audio.currentTime;store.set('pos',p)}});
on('ended',()=>{const p=store.get('pos',{});delete p[cur];store.set('pos',p);step(1)});
on('error',()=>{const t=cur&&D.sections[cur.split('.')[0]].tracks[qi];$('#err').hidden=false;$('#errl').href=t?t.u:'#'});
on('play',()=>{applyBoost()})}
let lastSave=0;
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
const bsl=t=>$('#bs').innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M3 10v4h4l5 4V6L7 10H3zm13.5 2A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg>'+'<span>'+t+'</span>';
const boosts=[[1,'عادي'],[1.4,'+3'],[2,'+6'],[2.8,'+9']];let bctx=null,bgain=null;
function applyBoost(){const v=store.get('boost',0),g=boosts[v][0];
 if(!v&&!bctx){$('#bs').classList.remove('on');bsl('تعلية');$('#bs').title='تعلية الصوت: عادي';return}
 if(g>1&&!bctx){try{const C=window.AudioContext||window.webkitAudioContext;bctx=new C();const src=bctx.createMediaElementSource(audioC);bgain=bctx.createGain();const lim=bctx.createDynamicsCompressor();lim.threshold.value=-8;lim.knee.value=6;lim.ratio.value=14;lim.attack.value=0.003;lim.release.value=0.2;src.connect(bgain);bgain.connect(lim);lim.connect(bctx.destination)}catch(e){bctx=null;return}}
 if(bgain)bgain.gain.value=g;if(bctx&&bctx.state==='suspended')bctx.resume();
 $('#bs').classList.toggle('on',!!v);bsl(v?'تعلية <bdi dir=ltr>'+boosts[v][1]+' dB</bdi>':'تعلية');$('#bs').title='تعلية الصوت: '+(v?boosts[v][1]+' ديسيبل':'عادي')}
$('#bs').onclick=()=>{store.set('boost',(store.get('boost',0)+1)%boosts.length);applyBoost()};
wire(audio);
bsl(store.get('boost',0)?'تعلية <bdi dir=ltr>'+boosts[store.get('boost',0)][1]+' dB</bdi>':'تعلية');$('#bs').classList.toggle('on',!!store.get('boost',0));
route();
})();

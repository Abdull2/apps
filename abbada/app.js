(function(){
'use strict';
const D=window.APP_DATA,$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const TRM=/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const norm=s=>(s||'').replace(TRM,'').replace(/[ٱأإآ]/g,'ا').replace(/ى/g,'ي').replace(/ئ/g,'ي').replace(/ؤ/g,'و').replace(/ة/g,'ه').replace(/[^\u0621-\u064Aa-z0-9 ]/gi,' ').replace(/\s+/g,' ').toLowerCase().trim();
const cnt=(n,one,two,pl,sg)=>n==1?one:n==2?two:(n>=3&&n<=10)?n+' '+pl:n+' '+sg;
const uH=n=>cnt(n,'ساعة واحدة','ساعتان','ساعات','ساعة'),uM=n=>cnt(n,'دقيقة واحدة','دقيقتان','دقائق','دقيقة'),uS=n=>cnt(n,'ثانية واحدة','ثانيتان','ثوانٍ','ثانية');
const fmtLong=s=>{s=Math.round(s||0);const h=Math.floor(s/3600),m=Math.floor(s%3600/60);if(h&&m)return uH(h)+' و'+uM(m);if(h)return uH(h);if(s<60)return uS(s);return uM(m)};
const clock=s=>{if(!isFinite(s)||s<0)s=0;s=Math.floor(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60),c=s%60,p=n=>String(n).padStart(2,'0');return h?h+':'+p(m)+':'+p(c):m+':'+p(c)};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LRM='\u202A',PDF='\u202C';
/* ---------- icons ---------- */
const P={
search:'<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
home:'<path d="M4 11l8-7 8 7v8.5a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
list:'<path d="M10 6h10M10 12h10M10 18h10"/><circle cx="5" cy="6" r="1" class="f"/><circle cx="5" cy="12" r="1" class="f"/><circle cx="5" cy="18" r="1" class="f"/>',
bm:'<path d="M7 4h10v16.5l-5-4-5 4z"/>',
bmf:'<path d="M7 4h10v16.5l-5-4-5 4z" class="f"/>',
tune:'<path d="M4 7h8M18 7h2M4 17h2M12 17h8"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
chev:'<path d="M15 6l-6 6 6 6"/>',
back:'<path d="M5 12h14M13 6l6 6-6 6"/>',
play:'<path d="M8 5v14l11-7z" class="f"/>',
pause:'<path d="M7 5h4v14H7zM13 5h4v14h-4z" class="f"/>',
star:'<path d="M12 4.2l2.4 5 5.4.7-4 3.8 1 5.4-4.8-2.6-4.8 2.6 1-5.4-4-3.8 5.4-.7z"/>',
starf:'<path d="M12 4.2l2.4 5 5.4.7-4 3.8 1 5.4-4.8-2.6-4.8 2.6 1-5.4-4-3.8 5.4-.7z" class="f"/>',
dl:'<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 20h14"/>',
down:'<path d="M6 9l6 6 6-6"/>',
prev:'<path d="M6 5v14" /><path d="M19 5v14L9 12z" class="f"/>',
next:'<path d="M18 5v14"/><path d="M5 5v14l10-7z" class="f"/>',
rew:'<path d="M5 12a7 7 0 1 0 2.3-5.2M5 4v4.5h4.5"/>',
fwd:'<path d="M19 12a7 7 0 1 1-2.3-5.2M19 4v4.5h-4.5"/>',
speed:'<path d="M4.5 17a8.5 8.5 0 1 1 15 0"/><path d="M12 13l3.5-4"/>',
rep:'<path d="M4 11V9a3 3 0 0 1 3-3h12l-3-3M20 13v2a3 3 0 0 1-3 3H5l3 3"/>',
rep1:'<path d="M4 11V9a3 3 0 0 1 3-3h12l-3-3M20 13v2a3 3 0 0 1-3 3H5l3 3"/><path d="M11 10l1.5-1v6"/>',
moon:'<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
vol:'<path d="M4 10v4h3.5l4.5 3.5v-11L7.5 10z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
queue:'<path d="M4 6h12M4 11h12M4 16h6"/><path d="M15 15v5l4.5-2.5z" class="f"/>',
eq:'<path d="M6 18v-5M12 18V6M18 18v-8"/>',
info:'<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.2"/>',
cont:'<path d="M4 6h12M4 11h12M4 16h6"/><path d="M15 14.5v6l5-3z" class="f"/>',
book:'<path d="M5 5.5C7.5 4.5 10 4.5 12 6c2-1.500 4.500-1.500 7-.5V19c-2.500-1-5-1-7 .5-2-1.500-4.500-1.500-7-.5z"/><path d="M12 6v13.500"/>',
ext:'<path d="M14 4h6v6M20 4l-8 8M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
mushaf:'<path d="M6 4.5h11a1.500 1.500 0 0 1 1.500 1.500v12.500H7.500A1.500 1.500 0 0 0 6 20z"/><path d="M6 18.500V4.500M9.500 9h6M9.500 12.500h6"/>',
mosque:'<path d="M12 3v2.500M6 20v-7a6 6 0 0 1 12 0v7M3.500 20h17M10 20v-3.500a2 2 0 0 1 4 0V20"/><path d="M4 20v-8M20 20v-8"/>',
ok:'<circle cx="12" cy="12" r="8.5"/><path d="M8.500 12.200l2.500 2.500 4.500-5"/>'
};
const I=(n,c)=>`<svg class="i${c?' '+c:''}" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
/* ---------- data ---------- */
const S=D.surahs.map(a=>({n:a[0],name:a[1],ay:a[2],mk:!!a[3],pl:norm(a[1])}));
const M=D.mushafs.map((m,mi)=>{const o={id:m.id,title:m.title,blurb:m.blurb,mi};o.tracks=m.tracks.map((t,ti)=>({k:mi+'.'+ti,mi,ti,mid:m.id,title:t[0],url:t[1],dur:t[2],s:t[3],pl:norm(t[0])}));o.total=o.tracks.reduce((a,t)=>a+t.dur,0);o.khatma=m.id==='murattal';return o});
const BYK={};M.forEach(m=>m.tracks.forEach(t=>BYK[t.k]=t));
const SHORT={murattal:'مرتل',taraweeh:'تراويح',recent:'حديثة'};M.forEach(m=>{if(!SHORT[m.id])SHORT[m.id]=m.title.split(' - ')[0]});
const isSN=t=>t.s>0&&t.pl===norm('سورة '+S[t.s-1].name);
const rowTitle=t=>isSN(t)?S[t.s-1].name:t.title;
const mById=id=>M.find(m=>m.id===id);
const before=(m,i)=>m.tracks.slice(0,i).reduce((a,t)=>a+t.dur,0);
/* ---------- store ---------- */
const store={get:(k,d)=>{try{const v=localStorage.getItem(D.id+':'+k);return v===null?d:JSON.parse(v)}catch(e){return d}},set:(k,v)=>{try{localStorage.setItem(D.id+':'+k,JSON.stringify(v))}catch(e){}}};
(function(){try{if(store.get('mig_nohadr',0))return;store.set('mig_nohadr',1);const fx=k=>{const p=String(k).split('.');const m=+p[0];if(m===1)return null;return (m>1?m-1:m)+'.'+p[1]};['fav','hist'].forEach(n=>{const v=store.get(n,[]);if(Array.isArray(v))store.set(n,v.map(fx).filter(Boolean))});const l=store.get('last',null);if(l&&l.k){const k=fx(l.k);store.set('last',k?{k:k,ms:l.ms||0}:null)}if(store.get('wird_mushaf','murattal')==='hadr'){store.set('wird_mushaf','murattal');store.set('wird_idx',0);store.set('wird_ms',0)}}catch(e){}})();
const favs=()=>store.get('fav',[]).filter(k=>BYK[k]);
const isFav=k=>favs().includes(k);
/* ---------- theme ---------- */
const mq=window.matchMedia?matchMedia('(prefers-color-scheme: dark)'):null;
function applyTheme(){const m=store.get('theme','system');const dark=m==='dark'||(m==='system'&&mq&&mq.matches);document.documentElement.dataset.theme=dark?'dark':'light';document.body.classList.toggle('dark',dark);const t=document.querySelector('meta[name=theme-color]');if(t)t.content=dark?'#0f1722':'#f3f7fb'}
if(mq&&mq.addEventListener)mq.addEventListener('change',applyTheme);
/* ---------- toast / sheet ---------- */
let tt=null;function toast(m){const e=$('#toast');e.textContent=m;e.hidden=false;clearTimeout(tt);tt=setTimeout(()=>e.hidden=true,2000)}
const sheetEl=$('#sheet');
function sheet(html){sheetEl.innerHTML='<div class="sh"><div class="grab"></div>'+html+'</div>';sheetEl.hidden=false}
function closeSheet(){sheetEl.hidden=true;sheetEl.innerHTML=''}
sheetEl.addEventListener('click',e=>{if(e.target===sheetEl)closeSheet()});
function confirmD(title,body,yes){return new Promise(res=>{sheetEl.innerHTML=`<div class="dlg" role="dialog" aria-modal="true"><h3>${esc(title)}</h3><p>${esc(body)}</p><div class="ac"><button data-r="0">إلغاء</button><button class="y" data-r="1">${esc(yes||'نعم، احذف')}</button></div></div>`;sheetEl.hidden=false;sheetEl.onclick=e=>{const b=e.target.closest('button');if(b){sheetEl.onclick=null;closeSheet();res(b.dataset.r==='1')}else if(e.target===sheetEl){sheetEl.onclick=null;closeSheet();res(false)}}})}
/* ---------- audio state ---------- */
let audio=$('#audio');const corsEl=audio;let plainEl=null,noCors='',lastStart=0;
function getPlain(){if(!plainEl){plainEl=document.createElement('audio');plainEl.preload='none';plainEl.setAttribute('playsinline','');bindAudio(plainEl)}return plainEl}
function useElem(el){const old=audio;try{old.pause()}catch(e){}audio=el;old.replaceWith(el);try{old.removeAttribute('src');old.load()}catch(e){}}
let queue=[],qi=-1,cur=null,loop=store.get('loop','off'),sleepAt=0,sleepTimer=null,sleepEnd=false,wirdMode=false,lastT=0,lastSave=0,seeking=false,errMsg='',curList=[];
const rate=()=>store.get('rate',1);
const BOOST=[[0,1],[3,1.4125],[6,1.9953],[9,2.8184]];
const boostIdx=()=>Math.min(3,Math.max(0,store.get('boost',0)));
let bctx=null,bgain=null;
function applyBoost(){if(audio!==corsEl)return;const v=boostIdx();if(v>0&&!bctx){try{const C=window.AudioContext||window.webkitAudioContext;bctx=new C();const src=bctx.createMediaElementSource(audio);bgain=bctx.createGain();const lim=bctx.createDynamicsCompressor();lim.threshold.value=-8;lim.knee.value=6;lim.ratio.value=14;lim.attack.value=.003;lim.release.value=.2;src.connect(bgain);bgain.connect(lim);lim.connect(bctx.destination)}catch(e){bctx=null;return}}
 if(bgain)bgain.gain.value=BOOST[v][1];if(bctx&&bctx.state==='suspended')bctx.resume()}
/* wird */
const today=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
const W={get mid(){return store.get('wird_mushaf','murattal')},get m(){return mById(this.mid)||M[0]},get juz(){return store.get('wird_juz',1)},get kh(){return store.get('khatma_count',0)},
 get idx(){return Math.min(this.m.tracks.length-1,Math.max(0,store.get('wird_idx',0)))},get ms(){return store.get('wird_ms',0)},
 get target(){return Math.round(this.m.total/30*this.juz)},get done(){return before(this.m,this.idx)+Math.round(this.ms/1000)},
 get frac(){return this.m.total?Math.min(1,this.done/this.m.total):0},get todaySec(){return store.get('wird_day','')===today()?store.get('wird_today',0):0},get todayDone(){return this.todaySec>=this.target},get stop(){return store.get('wird_stop',false)}};
function addListened(dt){const d=today();let c=W.todaySec;if(store.get('wird_day','')!==d){store.set('wird_day',d);c=0}store.set('wird_today',c+dt)}
function continueWird(){const m=W.m;playQueue(m.tracks,W.idx,{start:W.ms,wird:true})}
/* queue / playback */
function playQueue(list,i,o){o=o||{};queue=list.slice();qi=i;wirdMode=!!o.wird;load(o.start||0,true)}
function load(startMs,autoplay){cur=queue[qi];if(!cur)return;errMsg='';lastStart=startMs;{const want=noCors===cur.k?getPlain():corsEl;if(audio!==want)useElem(want)}audio.src=cur.url;audio.loop=loop==='one';audio.playbackRate=rate();lastT=0;
 if(startMs>0){const s=startMs/1000;audio.addEventListener('loadedmetadata',function f(){try{audio.currentTime=Math.max(0,s-1)}catch(e){}audio.removeEventListener('loadedmetadata',f)})}
 const p=audio.play();if(p&&p.catch)p.catch(()=>{});
 const h=store.get('hist',[]).filter(k=>k!==cur.k);h.unshift(cur.k);store.set('hist',h.slice(0,40));
 store.set('last',{k:cur.k,ms:startMs});
 if(wirdMode&&W.mid===cur.mid){store.set('wird_idx',cur.ti);if(!startMs)store.set('wird_ms',0)}
 media();applyBoost();refresh()}
function media(){if(!('mediaSession' in navigator)||!cur)return;try{navigator.mediaSession.metadata=new MediaMetadata({title:isSN(cur)?'سورة '+S[cur.s-1].name:cur.title,artist:D.name,album:M[cur.mi].title,artwork:[{src:new URL('face.jpg',location.href).href,sizes:'512x512',type:'image/jpeg'}]});
 const a=(n,f)=>{try{navigator.mediaSession.setActionHandler(n,f)}catch(e){}};a('play',()=>audio.play());a('pause',()=>audio.pause());a('previoustrack',prev);a('nexttrack',next);a('seekbackward',()=>skip(-15));a('seekforward',()=>skip(15));a('seekto',d=>{if(d.seekTime!=null)audio.currentTime=d.seekTime})}catch(e){}}
function toggle(){if(!cur)return;audio.paused?audio.play().catch(()=>{}):audio.pause()}
function skip(d){audio.currentTime=Math.max(0,Math.min(audio.duration||1e9,audio.currentTime+d))}
function next(){if(!queue.length)return;if(qi+1<queue.length)qi++;else if(loop==='all')qi=0;else{audio.pause();return}load(0)}
function prev(){if(!queue.length)return;if(audio.currentTime>3){audio.currentTime=0;return}if(qi>0){qi--;load(0)}else audio.currentTime=0}
function setSleep(min,end){clearTimeout(sleepTimer);sleepTimer=null;sleepAt=0;sleepEnd=!!end;if(min){sleepAt=Date.now()+min*60000;sleepTimer=setTimeout(()=>{audio.pause();sleepAt=0;refresh()},min*60000)}refresh()}
function bindAudio(a){const on=(ev,f)=>a.addEventListener(ev,e=>{if(a===audio)f(e)});
on('play',()=>{applyBoost();mark()});on('pause',mark);
on('loadedmetadata',()=>{const d=$('#ptd');if(d)d.textContent=clock(audio.duration);const b=$('#pbar');if(b){b.max=audio.duration}});
on('timeupdate',()=>{const t=audio.currentTime,d=audio.duration||(cur?cur.dur:0);
 const mp=$('#mini .pg i');if(mp)mp.style.width=(d?Math.min(100,t/d*100):0)+'%';
 if(!seeking){const b=$('#pbar');if(b){b.max=d||1;b.value=t;b.style.setProperty('--p',(d?t/d*100:0)+'%')}const c=$('#ptc');if(c)c.textContent=clock(t)}
 if(wirdMode&&cur){const dt=t-lastT;if(dt>0&&dt<2){addListened(dt)}store.set('wird_ms',Math.round(t*1000));
  if(W.stop&&W.todayDone){wirdMode=false;audio.pause();toast('أتممتَ ورد اليوم، تقبّل الله منك')}}
 lastT=t;
 if(cur&&Date.now()-lastSave>4000){lastSave=Date.now();store.set('last',{k:cur.k,ms:Math.round(t*1000)})}});
on('ended',()=>{if(!cur)return;
 if(wirdMode&&W.mid===cur.mid){if(cur.ti>=W.m.tracks.length-1){store.set('khatma_count',W.kh+1);store.set('wird_idx',0);store.set('wird_ms',0);wirdMode=false}else{store.set('wird_idx',cur.ti+1);store.set('wird_ms',0)}}
 store.set('last',{k:cur.k,ms:0});
 if(sleepEnd){sleepEnd=false;refresh();return}next()});
on('error',()=>{if(!cur||!audio.src)return;if(audio===corsEl&&noCors!==cur.k&&audio.error&&audio.error.code===4){noCors=cur.k;load(lastStart,true);return}errMsg='تعذّر التشغيل، تحقق من الاتصال بالإنترنت';refresh()});
on('playing',()=>{if(errMsg){errMsg='';refresh()}});
}
bindAudio(audio);
function mark(){$$('.trk').forEach(e=>{const on=cur&&e.dataset.k===cur.k;e.classList.toggle('on',!!on);const b=e.querySelector('.badge');if(b)b.classList.toggle('on',!!on);const q=e.querySelector('.eq');if(q)q.hidden=!on});
 const pp=$('#ppb');if(pp)pp.innerHTML=I(audio.paused?'play':'pause');const mt=$('#mini .tg');if(mt){mt.innerHTML=I(audio.paused?'play':'pause');mt.firstChild.style.cssText='width:.5em;height:.5em'}}
function refresh(){renderMini();if(!$('#player').hidden)renderPlayer();mark()}
/* ---------- components ---------- */
const badge=(txt,size,on,col)=>`<span class="badge${on?' on':''}" style="width:${size}px;height:${size}px;font-size:${(size*.36).toFixed(1)}px${col?';color:'+col:''}">${txt}</span>`;
function ornament(cls){return `<svg class="orn ${cls||''}" viewBox="0 0 190 14" preserveAspectRatio="none" aria-hidden="true"><path d="M0 7H83M107 7H190" stroke="var(--hi)" stroke-opacity=".7" stroke-width=".8" fill="none"/><path d="M95 2l5 5-5 5-5-5z" fill="var(--hi)"/></svg>`}
function ring(frac,size,w,label,cls){const r=(size-w)/2,c=2*Math.PI*r;return `<div class="ring ${cls||''}" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}"><circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="var(--rule)" stroke-width="${w}"/><circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="var(--hi)" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${(c*frac).toFixed(1)} ${c.toFixed(1)}"/></svg><b>${label}</b></div>`}
function trackRow(t,i,showM){const on=cur&&cur.k===t.k,f=isFav(t.k);
 return `<li class="trk${on?' on':''}" data-k="${t.k}" data-i="${i}" tabindex="0" role="button">${badge(t.s>0?t.s:t.ti+1,28,on)}<div class="tx"><b class="${isSN(t)?'sn':''}">${esc(rowTitle(t))}</b><small>${fmtLong(t.dur)}${showM?' · '+SHORT[t.mid]:''}</small></div><span class="eq" ${on?'':'hidden'}>${I('eq')}</span><button class="rb fv${f?' on':''}" data-act="fav" aria-label="${f?'إزالة من المحفوظات':'حفظ في المحفوظات'}" aria-pressed="${f}">${I(f?'starf':'star')}</button><a class="rb dl" href="${esc(t.url)}" download target="_blank" rel="noopener" aria-label="تنزيل" title="تنزيل">${I('dl')}</a></li>`}
const CH=60;let listM=false;
function list(ts,showM){curList=ts;listM=!!showM;const n=Math.min(ts.length,CH);return `<ul id="tl" data-n="${n}">${ts.slice(0,n).map((t,i)=>trackRow(t,i,showM)).join('')}</ul>`+(ts.length>n?moreBtn(ts.length-n):'')}
const moreBtn=r=>`<div class="mrw" style="text-align:center"><button class="tb" data-act="more">عرض المزيد (${r})</button></div>`;
const topBar=(title)=>`<div class="bar"><button class="ib" data-act="back" aria-label="رجوع">${I('back')}</button></div>`;
/* ---------- pages ---------- */
const main=$('#main');let pageKey='';
function home(){const l=store.get('last',null);const lt=l&&BYK[l.k];
 const order=[...M.filter(m=>m.id==='recent'),...M.filter(m=>m.id!=='recent')];
 let h=`<div class="bar"><a class="ib" href="#/search" aria-label="بحث">${I('search')}</a><span class="sp"></span><p class="hero bis" style="margin:0">بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ</p><span class="sp"></span><span style="width:44px"></span></div>
 <div class="hero"><img class="hf" src="face.jpg" alt="صورة الشيخ محمد عبادة" width="84" height="84"><div class="tl">تلاوات</div><div class="nm">الشيخ محمد عبادة</div><div class="un">موقع غير رسمي للاستماع</div>${ornament()}</div><div style="height:14px"></div>`;
 if(lt){const nm=isSN(lt)?'سورة '+S[lt.s-1].name:lt.title;h+=`<button class="card resume" data-act="resume"><div class="tx"><small>أكمل من حيث توقفت</small><b>${esc(nm)}</b><div class="m">${esc(M[lt.mi].title)} · عند ${clock((l.ms||0)/1000)} من ${clock(lt.dur)}</div></div><span class="pb">${I('play')}</span></button>`}
 h+=`<div class="sec">أقسام</div><div class="stack">`+order.map(m=>{const nw=m.id==='recent',idx=nw?2:m.id==='murattal'?0:m.id==='taraweeh'?1:m.mi%3,txtc='var(--hi)';const parts=m.title.split(' - ');
  return `<a class="card mc c${idx}" href="#/m/${m.id}"><span class="badge" style="width:36px;height:36px;color:var(--hi)">${I(nw?'mosque':m.id==='murattal'||m.id==='suwar'?'mushaf':m.id==='taraweeh'||/^r\d/.test(m.id)?'moon':'mosque')}</span><div class="tx"><div class="t" style="font-size:${parts.length>1?15:17.6}px">${esc(parts.join('\n'))}</div><div class="b">${esc(m.blurb)}</div><div class="c">${m.tracks.length} تلاوة · ${fmtLong(m.total)}</div></div><span class="chev">${I('chev')}</span></a>`}).join('')+`</div>`;
 const fr=W.frac,tf=W.target?Math.min(1,W.todaySec/W.target):0;
 h+=`<div class="sec">الورد اليومي</div><div class="card"><a href="#/wird" class="wd">${ring(fr,64,5,Math.floor(fr*100)+'%')}<div class="tx"><b>الختمة الحالية · ${esc(W.m.title)}</b><small>${W.todayDone?'أتممت وردك اليوم، تقبّل الله منك':'ورد اليوم: '+fmtLong(W.target)+' تقريبًا'}</small>${W.kh>0?`<small class="k">ختمات مكتملة: ${W.kh}</small>`:''}</div></a><button class="btn w" data-act="wirdgo">${I('play')}<span>${fr>0?'أكمل الورد':'ابدأ الورد'}</span></button></div>`;
 const tile=(ic,t,href)=>`<a class="card tile" href="${href}">${I(ic)}<span>${t}</span></a>`;
 h+=`<div class="sec">اختصارات</div><div class="tiles">${lt?`<button class="card tile" data-act="resume">${I('play')}<span>أكمل الاستماع</span></button>`:''}${tile('cont','تشغيل متصل','#/cont')}${tile('bm','محفوظاتي','#/lib')}${tile('info','عن الموقع','#/about')}</div>`;
 main.innerHTML=h}
function searchPage(){main.innerHTML=`<div class="bar"><button class="ib" data-act="back" aria-label="رجوع">${I('back')}</button><div class="field sp" style="margin:0"><input id="q" type="search" placeholder="ابحث في التلاوات" enterkeyhint="search" autocomplete="off" aria-label="بحث">${I('search')}</div></div><div id="res"></div>`;
 const q=$('#q');const run=()=>{const n=norm(q.value);const r=$('#res');if(!n){r.innerHTML='<p class="empty">اكتب اسم سورة أو كلمة من عنوان التلاوة</p>';curList=[];return}
  const w=n.split(' ');const hits=[];M.forEach(m=>m.tracks.forEach(t=>{const hay=t.pl+' '+norm(m.title);if(w.every(k=>hay.includes(k)))hits.push(t)}));const sh=hits.slice(0,300);
  r.innerHTML=sh.length?`<p class="cnt">${cnt(hits.length,'نتيجة واحدة','نتيجتان','نتائج','نتيجة')}</p>`+list(sh,true):'<p class="empty">لا توجد نتائج</p>'};
 q.addEventListener('input',run);run();setTimeout(()=>q.focus(),50)}
function idxPage(){main.innerHTML=`<h1 class="ttl">فهرس السور</h1><div class="field" style="margin-top:10px"><input id="q" type="search" placeholder="اسم السورة أو رقمها" autocomplete="off" aria-label="بحث في الفهرس">${I('search')}</div><div class="legend">م مرتل · ت تراويح وقيام</div><div id="sl"></div>`;
 const has=s=>['murattal','taraweeh'].map(id=>mById(id).tracks.some(t=>t.s===s));
 const q=$('#q');const run=()=>{const raw=q.value.replace(/[٠-٩]/g,c=>c.charCodeAt(0)-0x660);const n=parseInt(raw,10),nq=norm(q.value);const ls=!nq?S:S.filter(s=>(!isNaN(n)&&String(n)===raw.trim()&&s.n===n)||s.pl.includes(nq));
  $('#sl').innerHTML=ls.length?ls.map(s=>{const h=has(s.n);return `<button class="srow" data-s="${s.n}">${badge(s.n,32)}<div class="tx"><b>${esc(s.name)}</b><small>${s.mk?'مكية':'مدنية'} · ${s.ay} آية</small></div>${['م','ت'].map((l,i)=>`<span class="dot${h[i]?' on':''}">${l}</span>`).join('')}</button>`}).join(''):'<p class="empty">لا توجد نتائج</p>'};
 q.addEventListener('input',run);run()}
function surahSheet(n){const s=S[n-1];let items='';M.forEach(m=>m.tracks.filter(t=>t.s===n).forEach(t=>{items+=`<button class="it" data-act="splay" data-k="${t.k}">${I('play')}<div><b>${esc(m.title)}</b><small>${isSN(t)?fmtLong(t.dur):esc(t.title.length>46?t.title.slice(0,46)+'…':t.title)+' · '+fmtLong(t.dur)}</small></div></button>`}));
 sheet(`<h3>سورة ${esc(s.name)}</h3><p>${s.mk?'مكية':'مدنية'} · ${s.ay} آية</p>${items||'<p>لا توجد تلاوة لهذه السورة بعد.</p>'}`)}
function mushafPage(id){const m=mById(id);if(!m)return home();const parts=m.title.split(' - ');
 main.innerHTML=topBar()+`<div class="hero"><div class="nm" style="font-size:${parts.length>1?19.5:24.7}px;line-height:1.5;white-space:pre-line">${esc(parts.join('\n'))}</div><div class="un" style="font-size:12px;margin-top:2px">${esc(m.blurb)}</div><div class="un" style="color:var(--hi);font-weight:500;margin-top:6px">${m.tracks.length} تلاوة · ${fmtLong(m.total)}</div>${ornament('s')}</div><div style="text-align:center;margin:14px 0 10px"><button class="btn" data-act="mplay" data-m="${m.mi}">${I('play')}<span>تشغيل من البداية</span></button></div>`+list(m.tracks)}
let libTab='fav';
function libPage(){const f=favs().map(k=>BYK[k]),h=store.get('hist',[]).filter(k=>BYK[k]).map(k=>BYK[k]);
 let body;if(libTab==='fav')body=f.length?list(f,true):'<p class="empty">لم تحفظ شيئًا بعد.\nاضغط على النجمة بجانب أي تلاوة لحفظها هنا.</p>';
 else body=h.length?list(h,true)+'<button class="tb" data-act="clearhist">مسح السجل</button>':'<p class="empty">لا يوجد سجل بعد.</p>';
 main.innerHTML=`<h1 class="ttl">مكتبتي</h1><div class="tabs" role="tablist"><button role="tab" data-tab="fav" class="${libTab==='fav'?'on':''}">المحفوظات</button><button role="tab" data-tab="hist" class="${libTab==='hist'?'on':''}">آخر ما استمعت</button></div>${body}`}
function morePage(){const tm=store.get('theme','system');const row=(ic,t,href)=>`<a class="lrow" href="${href}">${I(ic)}<span class="sp">${t}</span><span class="chev">${I('chev')}</span></a>`;
 main.innerHTML=`<h1 class="ttl">المزيد</h1><div class="sec">المظهر</div><div class="card"><div class="lbl">الوضع</div><div class="chips">${[['system','يتبع الجهاز'],['light','نهاري'],['dark','ليلي']].map(e=>`<button class="chip${tm===e[0]?' on':''}" data-th="${e[0]}">${e[1]}</button>`).join('')}</div></div><div class="sec">التلاوة</div>${row('book','الورد اليومي','#/wird')}${row('cont','تشغيل متصل','#/cont')}<div class="sec">الموقع</div>${row('info','عن الموقع','#/about')}`}
function wirdPage(){const m=W.m,t=m.tracks[W.idx],rem=Math.max(0,m.total-W.done),days=W.target?Math.ceil(rem/W.target):0,tf=W.target?Math.min(1,W.todaySec/W.target):0;
 const nm=t.s>0?'سورة '+S[t.s-1].name:t.title;
 main.innerHTML=topBar()+`<h1 class="ttl" style="text-align:center;font-size:25.5px">الورد اليومي</h1>${ornament('s')}<div style="height:18px"></div>
 <div class="card" style="text-align:center"><div style="display:grid;place-items:center">${ring(W.frac,120,8,Math.floor(W.frac*100)+'%<small>من الختمة</small>','l')}</div><div style="margin-top:14px;font-size:15px;font-weight:500">وصلتَ إلى: ${esc(nm)}</div><div class="un" style="color:var(--mute);font-size:11.5px">المتبقي نحو ${fmtLong(rem)}${days>0?' · '+days+' يومًا بهذا الورد':''}</div>${W.kh>0?`<div style="color:var(--hi);font-size:11.5px;margin-top:4px">ختمات مكتملة: ${W.kh}</div>`:''}</div>
 <div class="card" style="margin-top:12px"><b style="font-size:14px">${W.todayDone?'أتممتَ ورد اليوم، تقبّل الله منك':'ورد اليوم'}</b><div class="lin t"><i style="width:${tf*100}%"></i></div><div style="font-size:11.5px;color:var(--mute);margin-bottom:12px">${fmtLong(W.todaySec)} من ${fmtLong(W.target)}</div><button class="btn w" data-act="wirdgo">${I('play')}<span>أكمل الورد</span></button></div>
 <div class="sec">إعداد الورد</div><div class="card"><div class="lbl">المصحف</div><div class="chips">${M.filter(x=>x.khatma).map(x=>`<button class="chip${W.mid===x.id?' on':''}" data-wm="${x.id}">${esc(x.title)}</button>`).join('')}</div><div class="lbl" style="margin-top:16px">الكمية كل يوم</div><div class="chips">${[0.5,1,2,3,5].map(j=>`<button class="chip${W.juz===j?' on':''}" data-wj="${j}">${j===.5?'نصف جزء':j===1?'جزء':j===2?'جزءان':j+' أجزاء'}</button>`).join('')}</div><p class="note">يُقاس الجزء بمدة الاستماع (واحد من ثلاثين من مدة المصحف) لأن التسجيلات مقسّمة بالسور لا بالأجزاء. لذلك المقدار تقريبي.</p><label class="sw"><span>أوقف التشغيل عند إتمام ورد اليوم</span><input type="checkbox" id="wstop" ${W.stop?'checked':''}></label><button class="tb" data-act="newkh">ابدأ ختمة جديدة</button></div>`}
let cs={m:'murattal',from:18,to:114,loop:'off'};
function contPage(){const ls=contList(),secs=ls.reduce((a,t)=>a+t.dur,0);const opt=(v)=>S.map(s=>`<option value="${s.n}"${s.n===v?' selected':''}>${s.n}. ${esc(s.name)}</option>`).join('');
 main.innerHTML=topBar()+`<h1 class="ttl" style="text-align:center;font-size:25.5px">تشغيل متصل</h1><div class="un" style="text-align:center;font-size:12px;color:var(--mute)">اختر سورة البداية والنهاية ويُشغَّل ما بينهما تباعًا</div>${ornament('s')}<div style="height:18px"></div>
 <div class="lbl">المصحف</div><div class="chips">${M.filter(x=>x.id!=='recent').map(x=>`<button class="chip${cs.m===x.id?' on':''}" data-cm="${x.id}">${esc(x.title)}</button>`).join('')}</div>
 <div class="two" style="margin-top:16px"><div><div class="lbl" style="margin-bottom:4px">من سورة</div><select class="sel" id="cf" aria-label="من سورة">${opt(cs.from)}</select></div><div><div class="lbl" style="margin-bottom:4px">إلى سورة</div><select class="sel" id="ct" aria-label="إلى سورة">${opt(cs.to)}</select></div></div>
 <div class="lbl" style="margin-top:16px">التكرار</div><div class="chips">${[['off','بلا تكرار'],['one','تكرار كل سورة'],['all','تكرار المدى كله']].map(e=>`<button class="chip${cs.loop===e[0]?' on':''}" data-cl="${e[0]}">${e[1]}</button>`).join('')}</div>
 <div class="card" style="margin-top:18px;font-weight:500;font-size:13px">${ls.length?ls.length+' تلاوة · '+fmtLong(secs):'لا توجد تلاوات في هذا المدى في المصحف المختار.'}</div><div style="margin-top:14px"><button class="btn w" data-act="cgo" ${ls.length?'':'disabled'}>${I('play')}<span>ابدأ التشغيل</span></button></div>`}
function contList(){const a=Math.min(cs.from,cs.to),b=Math.max(cs.from,cs.to);return mById(cs.m).tracks.filter(t=>t.s>0&&t.s>=a&&t.s<=b)}
function aboutPage(){const src=[['المصحف المرتل','archive.org/details/mohammed-abada'],['تلاوات التراويح والقيام','archive.org/details/20240119_20240119_1523']];
 main.innerHTML=topBar()+`<h1 class="ttl" style="text-align:center;font-size:24px">عن الموقع</h1>${ornament('s')}<div style="height:18px"></div><div class="card g" style="font-size:14.5px;line-height:1.9">موقع غير رسمي، أعدّه أحد محبّي تلاوات الشيخ للاستماع فقط، وليس صادرًا عن الشيخ ولا عن جهة تمثّله. جميع التلاوات ملك أصحابها ومصادرها الأصلية.</div><div class="sec">المصادر الأصلية</div><p class="note" style="margin-top:0;font-size:12px">يُشغَّل الصوت مباشرة من أرشيف الإنترنت (archive.org) ولا يُعاد رفعه هنا.</p>${src.map(s=>`<a class="src" href="https://${s[1]}" target="_blank" rel="noopener"><b>${s[0]}</b><small>${s[1]}</small></a>`).join('')}<div class="sec">الخصوصية</div><p style="font-size:12.5px;line-height:1.8;margin:0">لا حسابات ولا إعلانات ولا أدوات تحليل أو تتبّع. لا يطلب الموقع أي بيانات منك. المحفوظات والتقدّم في الورد وسجل الاستماع تبقى في متصفحك فقط.</p><p class="un" style="text-align:center;color:var(--mute);font-size:11.5px;margin-top:18px">نسخة الويب 19</p>`}
/* ---------- nav / mini / player ---------- */
const TABS=[['#/','home','الرئيسية'],['#/idx','list','الفهرس'],['#/lib','bm','مكتبتي'],['#/more','tune','المزيد']];
function renderNav(tab){$('#nav').innerHTML=TABS.map(t=>`<a href="${t[0]}" class="${t[0]===tab?'on':''}" ${t[0]===tab?'aria-current="page"':''}><span class="pill">${I(t[0]===tab&&t[1]==='bm'?'bmf':t[1])}</span><span>${t[2]}</span></a>`).join('')}
function renderMini(){const m=$('#mini');document.body.classList.toggle('nomini',!cur);if(!cur){m.hidden=true;m.innerHTML='';return}
 m.hidden=false;const d=audio.duration||cur.dur,w=d?Math.min(100,audio.currentTime/d*100):0;
 m.innerHTML=`<div class="pg"><i style="width:${w}%"></i></div><div class="row" data-act="open"><img src="face.jpg" alt="" width="38" height="38"><div class="tx"><b>${esc(isSN(cur)?'سورة '+S[cur.s-1].name:cur.title)}</b><small>${esc(errMsg||M[cur.mi].title)}</small></div><button class="tg" data-act="toggle" aria-label="تشغيل أو إيقاف مؤقت">${I(audio.paused?'play':'pause')}</button></div>`;
 const g=m.querySelector('.tg svg');if(g)g.style.cssText='width:.5em;height:.5em'}
function openPlayer(){if(!cur)return;location.hash='#/player'}
function renderPlayer(){const p=$('#player');if(!cur){p.hidden=true;return}const t=cur,s=t.s>0?S[t.s-1]:null,f=isFav(t.k);
 const bi=boostIdx(),sl=sleepEnd?'نهاية المقطع':sleepAt?'مؤقّت النوم ✓':'مؤقّت النوم',r=rate();
 const d=audio.duration||t.dur;
 p.innerHTML=`<div class="pin"><div class="bar"><button class="ib" data-act="closeP" aria-label="إغلاق المشغل">${I('down')}</button><span class="sp"></span><button class="ib" data-act="pfav" aria-label="${f?'إزالة من المحفوظات':'حفظ'}" aria-pressed="${f}" style="${f?'color:var(--hi)':''}">${I(f?'bmf':'bm')}</button><a class="ib" href="${esc(t.url)}" download target="_blank" rel="noopener" aria-label="تنزيل" title="تنزيل">${I('dl')}</a></div>
 <div class="med"><img src="face.jpg" alt="صورة الشيخ محمد عبادة"></div>
 <div class="pt">${esc(isSN(t)?'سورة '+s.name:t.title)}</div><div class="pm">${esc(M[t.mi].title)}</div>${s?`<div class="ps">${s.mk?'مكية':'مدنية'} · ${s.ay} آية</div>`:''}
 ${errMsg?`<div class="perr">${errMsg}<a href="${esc(t.url)}" target="_blank" rel="noopener">افتح الملف مباشرة</a></div>`:''}
 <div class="seek"><input id="pbar" type="range" min="0" max="${d||1}" step="1" value="${audio.currentTime||0}" style="--p:${d?Math.min(100,(audio.currentTime||0)/d*100):0}%" aria-label="موضع التشغيل"><div class="tm"><span id="ptc">${clock(audio.currentTime)}</span><span id="ptd">${audio.duration?clock(audio.duration):clock(t.dur)}</span></div></div>
 <div class="ctl"><button data-act="prev" aria-label="السابق">${I('prev')}</button><button data-act="rew" aria-label="رجوع 15 ثانية">${I('rew')}</button><button class="big" id="ppb" data-act="toggle" aria-label="تشغيل أو إيقاف مؤقت">${I(audio.paused?'play':'pause')}</button><button data-act="fwd" aria-label="تقديم 15 ثانية">${I('fwd')}</button><button data-act="next" aria-label="التالي">${I('next')}</button></div>
 <div class="pills"><button class="pill2" data-act="speed">${I('speed')}<span>السرعة ${r}×</span></button><button class="pill2${loop!=='off'?' on':''}" data-act="loop">${I(loop==='one'?'rep1':'rep')}<span>${loop==='off'?'بلا تكرار':loop==='one'?'تكرار السورة':'تكرار القائمة'}</span></button><button class="pill2${sleepAt||sleepEnd?' on':''}" data-act="sleep">${I('moon')}<span>${sl}</span></button></div>
 <div class="pills" style="margin-top:10px"><button class="pill2${bi&&noCors!==t.k?' on':''}"${noCors===t.k?' disabled style="opacity:.55"':''} data-act="boost">${I('vol')}<span>${noCors===t.k?'تعلية الصوت غير متاحة لهذه التلاوة':bi?'تعلية الصوت '+LRM+'+'+BOOST[bi][0]+PDF+' ديسيبل':'تعلية الصوت'}</span></button></div>
 <button class="ql" data-act="queue">${I('queue')}<span>القائمة الحالية</span></button></div>`;
 p.hidden=false;const b=$('#pbar');b.oninput=()=>{seeking=true;$('#ptc').textContent=clock(b.value);b.style.setProperty('--p',(b.value/(b.max||1)*100)+'%')};b.onchange=()=>{audio.currentTime=+b.value;seeking=false}}
function closePlayer(){$('#player').hidden=true}
/* ---------- router ---------- */
let navigated=false,lastRender='';
function route(){const h=location.hash||'#/';
 if(h==='#/player'){if(!cur){location.replace('#/');return}if(!main.innerHTML){lastRender='#/';render('#/')}renderPlayer();document.body.style.overflow='hidden';return}
 document.body.style.overflow='';closePlayer();closeSheet();
 if(h===lastRender&&main.innerHTML)return;render(h)}
function render(h){lastRender=h;let m;const tab=['#/','#/idx','#/lib','#/more'].includes(h)?h:null;document.body.classList.toggle('sub',!tab);
 renderNav(tab||'');curList=[];
 if(h==='#/idx')idxPage();else if(h==='#/lib')libPage();else if(h==='#/more')morePage();else if(h==='#/search')searchPage();else if(h==='#/wird')wirdPage();else if(h==='#/cont')contPage();else if(h==='#/about')aboutPage();else if((m=h.match(/^#\/m\/(\w+)/)))mushafPage(m[1]);else{lastRender='#/';home();renderNav('#/');document.body.classList.remove('sub')}
 window.scrollTo(0,0);mark()}
addEventListener('hashchange',()=>{navigated=true;route()});
function rerender(){const h=lastRender;render(h)}
/* ---------- events ---------- */
document.addEventListener('click',e=>{const t=e.target;
 if(t.closest('a.dl')){e.stopPropagation();return}
 const th=t.closest("[data-th]");if(th){store.set("theme",th.dataset.th);applyTheme();rerender();return}
 const tab=t.closest('[data-tab]');if(tab){libTab=tab.dataset.tab;rerender();return}
 const wm=t.closest('[data-wm]');if(wm){const id=wm.dataset.wm;if(id===W.mid)return;(async()=>{const ok=W.done===0||await confirmD('تغيير المصحف','سيبدأ الورد من أول المصحف الجديد، وتبقى المحفوظات والسجل كما هي.','تغيير');if(ok){store.set('wird_mushaf',id);store.set('wird_idx',0);store.set('wird_ms',0);rerender()}})();return}
 const wj=t.closest('[data-wj]');if(wj){store.set('wird_juz',+wj.dataset.wj);rerender();return}
 const cm=t.closest('[data-cm]');if(cm){cs.m=cm.dataset.cm;rerender();return}
 const cl=t.closest('[data-cl]');if(cl){cs.loop=cl.dataset.cl;rerender();return}
 const sr=t.closest('.srow');if(sr){surahSheet(+sr.dataset.s);return}
 const a=t.closest('[data-act]');
 if(a){const act=a.dataset.act;
  if(act==='fav'){e.stopPropagation();const li=a.closest('.trk');const k=li.dataset.k;toggleFav(k);return}
  switch(act){
  case 'back':if(navigated&&history.length>1)history.back();else location.hash='#/';return;
  case 'resume':{const l=store.get('last',null);const x=l&&BYK[l.k];if(x){playQueue(M[x.mi].tracks,x.ti,{start:l.ms||0})}return}
  case 'wirdgo':continueWird();return;
  case 'mplay':{const m=M[+a.dataset.m];playQueue(m.tracks,0);return}
  case 'splay':{const x=BYK[a.dataset.k];closeSheet();playQueue(M[x.mi].tracks,x.ti);return}
  case 'clearhist':confirmD('مسح السجل','يُمسح سجل الاستماع فقط، ولا تتأثر المحفوظات.','امسح السجل').then(ok=>{if(ok){store.set('hist',[]);rerender()}});return;
  case 'newkh':confirmD('ختمة جديدة','سيعود مؤشر الورد إلى بداية المصحف. لا يُحذف أي شيء آخر.','ابدأ من جديد').then(ok=>{if(ok){store.set('wird_idx',0);store.set('wird_ms',0);rerender()}});return;
  case 'cgo':{const ls=contList();if(!ls.length)return;loop=cs.loop;store.set('loop',loop);playQueue(ls,0);history.back();return}
  case 'open':openPlayer();return;
  case 'toggle':e.stopPropagation();toggle();return;
  case 'closeP':if(navigated)history.back();else location.hash='#/';return;
  case 'pfav':toggleFav(cur.k);return;
  case 'prev':prev();return;case 'next':next();return;case 'rew':skip(-15);return;case 'fwd':skip(15);return;
  case 'loop':loop=loop==='off'?'one':loop==='one'?'all':'off';store.set('loop',loop);audio.loop=loop==='one';refresh();return;
  case 'speed':sheet(`<h3>سرعة التشغيل</h3><div class="ch" style="margin-top:10px">${[.75,1,1.25,1.5,1.75,2].map(s=>`<button class="chip${rate()===s?' on':''}" data-act="setrate" data-v="${s}">${s}×</button>`).join('')}</div>`);return;
  case 'setrate':store.set('rate',+a.dataset.v);audio.playbackRate=+a.dataset.v;closeSheet();refresh();return;
  case 'boost':if(cur&&noCors===cur.k){toast('تعلية الصوت غير متاحة لهذه التلاوة');return}sheet(`<h3>تعلية الصوت</h3><p>للتلاوات منخفضة الصوت. القيم بالديسيبل، والحد الأقصى 9.</p><div class="ch eq">${BOOST.map((b,i)=>`<button class="chip${boostIdx()===i?' on':''}" data-act="setboost" data-v="${i}">${i?LRM+'+'+b[0]+PDF:'عادي'}</button>`).join('')}</div>`);return;
  case 'setboost':store.set('boost',+a.dataset.v);applyBoost();closeSheet();refresh();return;
  case 'sleep':sheet(`<h3>مؤقّت النوم</h3>${[15,30,45,60].map(m=>`<button class="opt" data-act="setsleep" data-v="${m}">بعد ${m} دقيقة</button>`).join('')}<button class="opt" data-act="setsleep" data-v="end">عند نهاية المقطع الحالي</button>${sleepAt||sleepEnd?'<button class="opt" data-act="setsleep" data-v="0">إلغاء المؤقّت</button>':''}`);return;
  case 'setsleep':{const v=a.dataset.v;closeSheet();if(v==='end')setSleep(0,true);else setSleep(+v,false);return}
  case 'more':{const ql=$('#ql'),ul=a.closest('#sheet,.sheet')?null:$('#tl');const b=a;
   if(ul){const n=+ul.dataset.n,e2=Math.min(curList.length,n+CH);ul.insertAdjacentHTML('beforeend',curList.slice(n,e2).map((t,i)=>trackRow(t,n+i,listM)).join(''));ul.dataset.n=e2;if(e2>=curList.length)b.parentNode.remove();else b.textContent='عرض المزيد ('+(curList.length-e2)+')'}
   else if(ql){const n=ql.children.length,e2=Math.min(queue.length,n+CH);ql.insertAdjacentHTML('beforeend',queue.slice(n,e2).map((x,j)=>{const i=n+j;return `<button class="it" data-act="qgo" data-i="${i}">${I(i===qi?'eq':'play')}<div><b>${esc(rowTitle(x))}</b><small>${fmtLong(x.dur)}</small></div></button>`}).join(''));if(e2>=queue.length)b.parentNode.remove();else b.textContent='عرض المزيد ('+(queue.length-e2)+')'}
   return}
  case 'queue':sheet(`<h3>القائمة الحالية</h3><div id="ql">${queue.slice(0,Math.max(CH,qi+30)).map((x,i)=>`<button class="it" data-act="qgo" data-i="${i}" ${i===qi?'style="background:color-mix(in srgb,var(--acc) 8%,transparent)"':''}>${I(i===qi?'eq':'play')}<div><b>${esc(rowTitle(x))}</b><small>${fmtLong(x.dur)}</small></div></button>`).join('')}</div>${queue.length>Math.max(CH,qi+30)?moreBtn(queue.length-Math.max(CH,qi+30)):''}`);return;
  case 'qgo':closeSheet();qi=+a.dataset.i;load(0);return;
  }}
 const row=t.closest('.trk');if(row){const k=row.dataset.k,i=+row.dataset.i;if(cur&&cur.k===k&&queue.length){toggle();return}playQueue(curList,i)}
});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.classList&&e.target.classList.contains('trk')){e.preventDefault();e.target.click()}else if(e.key==='Escape'){if(!sheetEl.hidden)closeSheet();else if(location.hash==='#/player')history.back()}});
document.addEventListener('change',e=>{if(e.target.id==='wstop')store.set('wird_stop',e.target.checked);if(e.target.id==='cf'){cs.from=+e.target.value;rerender()}if(e.target.id==='ct'){cs.to=+e.target.value;rerender()}});
function toggleFav(k){const f=favs(),i=f.indexOf(k);i<0?f.push(k):f.splice(i,1);store.set('fav',f);const on=i<0;toast(on?'تم الحفظ في المحفوظات':'أُزيل من المحفوظات');
 if(lastRender==='#/lib'&&location.hash!=='#/player'&&libTab==='fav'){rerender();}else{$$('.trk[data-k="'+k+'"] .fv').forEach(b=>{b.classList.toggle('on',on);b.innerHTML=I(on?'starf':'star');b.setAttribute('aria-pressed',on);b.setAttribute('aria-label',on?'إزالة من المحفوظات':'حفظ في المحفوظات')})}
 if(!$('#player').hidden)renderPlayer()}
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js').catch(()=>{});
window.__abbada={cl:()=>curList.length,play:(k)=>{const t=BYK[k];playQueue(M[t.mi].tracks,t.ti)},state:()=>({cur:cur&&cur.k,qi,loop,paused:audio.paused,gain:bgain?bgain.gain.value:null,ctx:bctx?bctx.state:null})};
applyTheme();
if(location.hash==='#/player')history.replaceState(null,'','#/');
route();renderMini();
})();

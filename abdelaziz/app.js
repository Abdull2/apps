'use strict';
/* تلاوات الشيخ محمد عبد العزيز — نسخة ويب لتجربة التصميم */

var AD = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
function arDigits(s){ return String(s).replace(/[0-9]/g, function(d){ return AD[+d]; }); }
function ar(n){ return arDigits(String(n)); }

// Theme: the app's own light/dark, following the phone until the reader picks.
function applyTheme(){
  var saved = null;
  try { saved = localStorage.getItem('az-theme'); } catch(e){}
  var dark = saved ? saved === 'dark' : (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', !!dark);
}
function setTheme(v){ try { localStorage.setItem('az-theme', v); } catch(e){} applyTheme(); }
applyTheme();
function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]; }); }
function pad2(n){ return String(n).padStart(2,'0'); }
function fmtDur(sec){
  sec = Math.max(0, Math.round(sec || 0));
  var h = Math.floor(sec/3600), m = Math.floor(sec%3600/60), s = sec%60;
  return arDigits(h > 0 ? h + ':' + pad2(m) + ':' + pad2(s) : m + ':' + pad2(s));
}
function fmtHours(sec){ return ar(Math.round((sec || 0)/3600)); }
function plural(n, one, two, few, many){
  if (n === 1) return one;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return ar(n) + ' ' + few;
  return ar(n) + ' ' + many;
}
function groupsLbl(n){ return plural(n,'مجموعة واحدة','مجموعتان','مجموعات','مجموعة'); }
function talksLbl(n){ return plural(n,'تلاوة واحدة','تلاوتان','تلاوات','تلاوة'); }
function surasLbl(n){ return plural(n,'سورة واحدة','سورتان','سور','سورة'); }
function yearsLbl(n){ return plural(n,'سنة واحدة','سنتان','سنوات','سنة'); }
function khatmasLbl(n){ return plural(n,'ختمة واحدة','ختمتان','ختمات','ختمة'); }
function hoursLblSecs(secs){ return plural(Math.round(secs/3600),'ساعة واحدة','ساعتان','ساعات','ساعة'); }

var TASH = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
function norm(s){
  return String(s || '')
    .replace(TASH,'')
    .replace(/[إأآٱا]/g,'ا').replace(/[ىي]/g,'ي').replace(/ؤ/g,'و').replace(/ئ/g,'ي').replace(/ة/g,'ه')
    .replace(/[٠-٩]/g, function(d){ return String(AD.indexOf(d)); })
    .replace(/[^\w\u0621-\u064A0-9 ]+/g,' ')
    .replace(/\s+/g,' ').trim().toLowerCase();
}
function stripAl(t){ return t.replace(/^ال/,''); }

var S = {
  sections: [], tracks: [], bySection: new Map(), secById: new Map(),
  queue: [], qi: 0, shuffle: false, repeat: 'off',
  fav: [], recent: [], route: '', data: null,
  started: false, hist: [], hasPos: false, pendingSeek: 0, seekToast: false, seeking: false, miniClosed: false,
  dl: {}, rate: 1, sleepAtEnd: false, sleepUntil: 0, sleepMin: 0
};

function readJSON(k, d){ try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch(e){ return d; } }
function writeJSON(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} }

/* Structural placement the user asked for, applied to the fetched catalogue without editing it:
   - «إضافات من تسجيلات أخرى» (section 23) is another recording of the 1430 mushaf, so it lives
     inside ختمات سور as its own folder instead of sitting loose among the features.
   - no دعاء lives outside the أدعية list. */
function placeSections(d){
  var duaSec = null;
  d.sections.forEach(function(s){ if (!duaSec && s.kind === 'dua') duaSec = s; });
  d.sections.forEach(function(s){
    if (s.id !== 23) return;
    s.kind = 'khatma';
    s.title = 'مصحف ١٤٣٠ — نسخة أخرى';
    s.mosque = null;
    s.year = 1430;
  });
  if (!duaSec) return;
  d.tracks.forEach(function(t){
    if (t.section === 23 && /دعاء/.test(String(t.title || ''))){
      t.section = duaSec.id; t.surah = null; t.surah_no = null;
    }
  });
  /* المميزات holds مميزات only: the دعاء clips that sat inside features sections are dropped there,
     because the same recordings are already listed in الأدعية and he chose to keep those copies. */
  var byId = {};
  d.sections.forEach(function(s){ byId[s.id] = s; });
  d.tracks = d.tracks.filter(function(t){
    var sec = byId[t.section];
    return !(sec && sec.kind === 'features' && /دعاء/.test(String(t.title || '')));
  });
}

function prep(d){
  placeSections(d);
  S.data = d;
  S.sections = d.sections.slice().sort(function(a,b){ return a.order - b.order; });
  S.tracks = d.tracks;
  S.bySection = new Map(); S.secById = new Map();
  S.sections.forEach(function(s){ S.secById.set(s.id, s); });
  S.tracks.forEach(function(t){
    if (!S.bySection.has(t.section)) S.bySection.set(t.section, []);
    S.bySection.get(t.section).push(t);
  });
}

function loadData(){
  var urls = ['https://abdull2.github.io/apps/abdelaziz/tracks.json', 'data/tracks.json'];
  var i = 0;
  function next(){
    if (i >= urls.length) return Promise.reject(new Error('tracks unavailable'));
    var u = urls[i++];
    return fetch(u, { cache: 'no-store' }).then(function(r){
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    }).catch(next);
  }
  return next();
}

/* ---------- derived labels ---------- */
function tidy(s){ return String(s).replace(/هجرياً/g,'هجري').replace(/هجريا/g,'هجري'); }
function trackTitle(t){
  var secOf = S.secById.get(t.section);
  if (t.surah && !(secOf && secOf.kind === 'dua')) return 'سورة ' + t.surah;
  return arDigits(tidy(String(t.title || '').replace(/\s*-\s*الشيخ.*$/,'').replace(/\s+/g,' ').trim()));
}
function secTitle(s){ return arDigits(tidy(String(s.title || '').replace(/\s*سورة سورة\s*/g,' ').replace(/\s+/g,' ').trim())); }
function secLabel(s){
  var t = secTitle(s);
  if (s.mosque && t.indexOf(s.mosque) > -1){
    t = t.replace(new RegExp('\\s*[-—–]?\\s*' + s.mosque + '\\s*$'), '').trim();
  }
  var parts = [t];
  if (s.mosque && t.indexOf(s.mosque) === -1) parts.push(s.mosque);
  return arDigits(parts.join(' — '));
}
function audioURL(t){ return 'https://archive.org/download/' + encodeURI(t.ia); }
function keyOf(t){ return t.section + ':' + S.bySection.get(t.section).indexOf(t); }

function byYearDesc(a, b){
  var ya = a.year || 0, yb = b.year || 0;
  if (ya !== yb) return yb - ya;
  return (a.order || 0) - (b.order || 0);
}
function buckets(){
  var single = [], sura = [], rest = [];
  S.sections.forEach(function(s){
    var arr = S.bySection.get(s.id) || [];
    if (s.kind === 'khatma'){
      var withSurah = arr.filter(function(t){ return !!t.surah; }).length;
      (withSurah > arr.length / 2 ? sura : single).push(s);
    } else {
      rest.push(s);
    }
  });
  return { single: single, sura: sura, rest: rest };
}
function sumOf(secs){
  var n = 0, sec = 0;
  secs.forEach(function(s){
    (S.bySection.get(s.id) || []).forEach(function(t){ n++; sec += (t.seconds || 0); });
  });
  return { n: n, secs: sec };
}
function bucketStats(){
  var b = buckets(), si = sumOf(b.single), su = sumOf(b.sura), re = sumOf(b.rest);
  return {
    single: { n: si.n, secs: si.secs },
    sura: { n: su.n, secs: su.secs, groups: b.sura.length },
    rest: { n: re.n, secs: re.secs }
  };
}
function distinctYears(){
  var set = new Set();
  S.sections.forEach(function(s){ if (s.year) set.add(s.year); });
  return Array.from(set).sort(function(a,b){ return b - a; });
}
function totals(){
  var secs = S.tracks.reduce(function(a,t){ return a + (t.seconds || 0); }, 0);
  return { groups: S.sections.length, tracks: S.tracks.length, secs: secs };
}

/* ---------- shared dock ---------- */
function dock(active){
  function item(key, href, icon, label){
    if (key === active) {
      return '<a href="' + href + '" aria-current="page" class="flex flex-col items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-primary text-light-on-primary">' +
        '<span class="material-symbols-outlined text-[20px]" style="font-variation-settings:\'FILL\' 1;">' + icon + '</span>' +
        '<span class="font-label text-label-sm">' + label + '</span></a>';
    }
    return '<a href="' + href + '" class="flex flex-col items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full text-light-on-surface-variant hover:text-light-primary">' +
      '<span class="material-symbols-outlined text-[20px]">' + icon + '</span>' +
      '<span class="font-label text-label-sm">' + label + '</span></a>';
  }
  function sheetItem(id, icon, label){
    return '<a href="#" data-sheet="' + id + '" class="flex flex-col items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full text-light-on-surface-variant hover:text-light-primary">' +
      '<span class="material-symbols-outlined text-[20px]">' + icon + '</span>' +
      '<span class="font-label text-label-sm">' + label + '</span></a>';
  }
  return '<nav aria-label="التنقل الرئيسي" class="az-dock fixed bottom-4 inset-x-0 max-w-md mx-auto px-page-margin z-30 flex items-center gap-gutter-sm">' +
    '<div class="flex-1 flex items-center justify-around p-gutter-xs rounded-full bg-light-surface-container-lowest/95 backdrop-blur-md shadow-[0_14px_34px_-6px_rgba(11,28,49,0.12)] ring-1 ring-light-outline-variant/50">' +
      item('home','#/','home','الرئيسية') +
      item('years','#/years','menu_book','السور') +
      item('search','#/search','search','بحث') +
      sheetItem('fav','bookmark','مكتبي') +
      sheetItem('more','more_horiz','المزيد') +
    '</div>' +
    '<a href="#/player" aria-label="المشغّل" class="shrink-0 inline-flex items-center justify-center w-12 h-12 rounded-full bg-light-surface-container-lowest text-light-primary ring-1 ring-light-outline-variant/60 shadow-[0_12px_26px_-6px_rgba(11,28,49,0.16)] hover:scale-105 active:scale-95 transition-transform duration-state-change">' +
      '<span class="material-symbols-outlined text-[22px] text-light-secondary" style="font-variation-settings:\'FILL\' 1;">graphic_eq</span></a>' +
  '</nav>';
}

var PORTRAIT = 'assets/portrait.jpg';

/* ---------- home ---------- */
function homeHTML(){
  var t = totals(), b = bucketStats(), yrs = distinctYears().length;
  var hero = pickSurahTrack(5) || { section: S.sections[0].id, i: 0 };
  var heroSec = S.secById.get(hero.section);
  var heroTrack = S.bySection.get(hero.section)[hero.i];
  var heroLabel = heroTrack.surah ? ('سورة ' + heroTrack.surah) : trackTitle(heroTrack);
  return '<div class="relative min-h-[884px] w-full max-w-md mx-auto overflow-x-hidden bg-light-surface pb-32" data-stitch-vh="min-h-[884px]===min-h-screen">' +
  '<svg aria-hidden="true" viewBox="0 0 390 360" fill="none" class="pointer-events-none absolute top-0 inset-x-0 w-full h-90 opacity-85">' +
    '<circle cx="95" cy="90" r="95" stroke="#D2D2CD" stroke-width="1"></circle>' +
    '<circle cx="95" cy="90" r="145" stroke="#D7D7D2" stroke-width="0.9"></circle>' +
    '<circle cx="295" cy="210" r="110" stroke="#D2D2CD" stroke-width="1"></circle>' +
    '<circle cx="295" cy="210" r="165" stroke="#D7D7D2" stroke-width="0.9" stroke-dasharray="3 4"></circle>' +
  '</svg>' +
  '<header class="relative z-10 px-page-margin pt-gutter-xl flex items-center justify-between">' +
    '<span class="font-headline text-headline-md font-bold text-light-primary">تلاوات المحراب</span>' +
    '<a href="#/years" class="font-label text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors duration-state-change">الأرشيف</a>' +
  '</header>' +
  '<main class="relative z-10 px-page-margin space-y-section">' +
    '<section class="flex flex-col space-y-gutter-lg" aria-label="تعريف الأرشيف">' +
      '<div class="relative w-full h-28 flex items-center justify-center">' +
        '<div class="absolute bottom-2 left-2 w-24 h-24 rounded-full p-1 bg-light-surface-container-lowest border border-light-outline-variant shadow-[0_10px_22px_rgba(20,20,19,0.08)]">' +
          '<img src="' + PORTRAIT + '" alt="الشيخ محمد عبد العزيز" class="w-full h-full rounded-full object-cover grayscale contrast-110">' +
        '</div>' +
        '<div class="absolute top-6 right-1 px-gutter-md py-gutter-sm rounded-full bg-light-surface-container-lowest border border-light-outline-variant shadow-[0_8px_18px_rgba(20,20,19,0.06)] flex items-center gap-gutter-xs">' +
          '<span class="material-symbols-outlined text-[16px] text-light-primary" style="font-variation-settings:\'FILL\' 1;">graphic_eq</span>' +
          '<span class="font-label text-label-sm text-light-primary tabular-nums">' + yearsLbl(yrs) + ' موثّقة</span>' +
        '</div>' +
      '</div>' +
      '<div class="space-y-gutter-xs text-right">' +
        '<h1 class="font-headline text-display-lg-mobile text-light-primary text-balance leading-tight">' +
          '<span class="font-normal text-light-on-surface-variant">تلاوات الشيخ</span>' +
          '<span class="font-bold text-light-primary block">محمد عبد العزيز</span>' +
        '</h1>' +
        '<p class="font-body text-body-md text-light-on-surface-variant tabular-nums">' +
          ar(t.groups) + ' مجموعة • ' + ar(t.tracks) + ' تلاوة • ' + fmtHours(t.secs) + ' ساعة من الخشوع' +
        '</p>' +
      '</div>' +
      '<a href="#/player" data-play="' + hero.section + ':' + hero.i + '" class="w-full inline-flex items-center justify-center gap-gutter-sm py-gutter-md px-gutter-xl rounded-full bg-light-primary text-light-on-primary hover:opacity-90 active:scale-[0.99] transition-transform duration-state-change">' +
        '<span class="material-symbols-outlined text-[20px]" style="font-variation-settings:\'FILL\' 1;">play_arrow</span>' +
        '<span class="font-label text-label-lg">استمع الآن • ' + esc(heroLabel) + '</span>' +
      '</a>' +
    '</section>' +
    '<section aria-label="البحث السريع">' +
      '<form role="search" class="flex items-center w-full rounded-full bg-light-surface-container-lowest px-gutter-lg py-gutter-sm ring-1 ring-light-outline-variant/60 shadow-[0_6px_18px_-6px_rgba(11,28,49,0.06)] focus-within:ring-light-primary" data-searchgo>' +
        '<input id="home-search" type="search" aria-label="ابحث عن سورة أو تلاوة" placeholder="ابحث عن سورة أو تلاوة" class="w-full bg-transparent border-none p-0 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:ring-0">' +
        '<button type="submit" aria-label="بحث" class="flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-low text-light-on-surface hover:text-light-secondary">' +
          '<span class="material-symbols-outlined text-[18px]">search</span></button>' +
      '</form>' +
    '</section>' +
    '<section class="space-y-gutter-md">' +
      '<div class="flex items-baseline justify-between px-gutter-xs">' +
        '<h2 class="font-headline text-headline-md text-light-primary">طرق الاستماع</h2>' +
        '<div class="flex items-center gap-gutter-md">' +
          '<a href="#" data-sheet="fav" class="font-label text-label-sm text-light-secondary hover:underline">المفضلة</a>' +
          '<a href="#" data-sheet="downloads" class="font-label text-label-sm text-light-on-surface-variant hover:text-light-primary">التنزيلات</a>' +
        '</div>' +
      '</div>' +
      '<div class="grid grid-cols-1 gap-gutter-md">' +
        wayCard('menu_book','ختمات سور', ar(b.sura.groups) + ' ختمة • ' + talksLbl(b.sura.n), '#/k/sura') +
        wayCard('headphones','ختمات كاملة متصلة', ar(b.single.n) + ' ختمة • ' + hoursLblSecs(b.single.secs), '#/k/single') +
        wayCard('auto_awesome','المميزات', featMeta(), '#/feat') +
        wayCard('graphic_eq','الأدعية', duaMeta(), duaHref()) +
      '</div>' +
    '</section>' +
  '</main>' + dock('home') + '</div>';
}
function featSecs(){ return buckets().rest.filter(function(s){ return s.kind !== 'dua'; }); }
function featMeta(){ var st = sumOf(featSecs()); return ar(st.n) + ' تلاوة • ' + hoursLblSecs(st.secs); }
function duaSecs(){ return buckets().rest.filter(function(s){ return s.kind === 'dua'; }); }
function duaHref(){ var d = duaSecs(); return d.length ? ('#/s/' + d[0].id) : '#/feat'; }
function duaMeta(){
  var d = duaSecs(), n = 0, sec = 0;
  d.forEach(function(s){ (S.bySection.get(s.id) || []).forEach(function(t){ n++; sec += (t.seconds || 0); }); });
  return ar(n) + ' تلاوة • ' + hoursLblSecs(sec);
}
function wayCard(icon, title, meta, href){
  return '<a href="' + (href || '#/years') + '" class="flex items-center justify-between rounded-lg bg-light-surface-container-lowest p-gutter-lg ring-1 ring-light-outline-variant/50 shadow-[0_8px_22px_-8px_rgba(11,28,49,0.07)] hover:ring-light-primary/40 active:scale-[0.99] transition-transform duration-state-change">' +
    '<div class="flex items-center gap-gutter-md">' +
      '<div class="flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-low text-light-primary ring-1 ring-light-outline-variant/40 shrink-0">' +
        '<span class="material-symbols-outlined text-[20px]">' + icon + '</span></div>' +
      '<div><h3 class="font-title text-title-md text-light-on-surface">' + title + '</h3>' +
      '<p class="font-body text-body-md text-light-on-surface-variant tabular-nums">' + meta + '</p></div>' +
    '</div>' +
    '<span class="material-symbols-outlined text-light-secondary text-[20px] shrink-0">chevron_left</span></a>';
}
function pickSurahTrack(no){
  var sections = S.sections.filter(function(s){ return s.kind === 'khatma' && s.count > 1; }).sort(function(a,b){ return (b.year || 0) - (a.year || 0); });
  for (var si = 0; si < sections.length; si++){
    var arr = S.bySection.get(sections[si].id) || [];
    for (var i = 0; i < arr.length; i++){
      if (arr[i].surah_no === no) return { section: sections[si].id, i: i };
    }
  }
  return null;
}

/* ---------- years ---------- */
function groupLabel(secs){
  var mos = null;
  secs.forEach(function(s){ if (!mos && s.mosque) mos = s.mosque; });
  if (mos) return mos;
  var t = secs[0].title || '';
  if (/تهجد/.test(t)) return 'تهجد';
  if (/قيام/.test(t)) return 'قيام';
  if (/دعاء/.test(t)) return 'أدعية';
  return 'تلاوات';
}
function yearGroups(){
  var map = new Map();
  S.sections.forEach(function(s){
    var k = s.year || 0;
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(s);
  });
  var keys = Array.from(map.keys()).sort(function(a,b){ return b - a; });
  return keys.map(function(k){ return { year: k, secs: map.get(k).slice().sort(byYearDesc) }; });
}
function sectionCard(s){
  var arr = S.bySection.get(s.id) || [];
  var meta = countLabel(s, arr);
  return '<a href="#/s/' + s.id + '" class="flex items-center justify-between rounded-lg bg-light-surface-container-lowest p-gutter-lg ring-1 ring-light-outline-variant/50 shadow-[0_8px_22px_-8px_rgba(11,28,49,0.07)] hover:ring-light-primary/40 active:scale-[0.99] transition-transform duration-state-change">' +
    '<div><h3 class="font-title text-title-md text-light-on-surface">' + esc(secTitle(s)) + '</h3>' +
    '<p class="font-body text-body-md text-light-on-surface-variant tabular-nums">' + meta + '</p></div>' +
    '<span class="material-symbols-outlined text-light-secondary text-[20px]">chevron_left</span></a>';
}
function yearsHTML(){
  var yrs = distinctYears();
  var groups = yearGroups().map(function(g){
    var head = g.year
      ? '<span class="px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest text-light-primary ring-1 ring-light-outline-variant/50 font-label text-label-lg tabular-nums">' + ar(g.year) + '</span>'
      : '<span class="px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest text-light-primary ring-1 ring-light-outline-variant/50 font-label text-label-lg tabular-nums">بدون سنة</span>';
    return '<section class="space-y-gutter-md">' +
      '<div class="flex items-center justify-between px-gutter-xs">' +
        '<div class="flex items-center gap-gutter-sm">' + head +
          '<h2 class="font-title text-title-md text-light-on-surface">' + esc(groupLabel(g.secs)) + '</h2></div>' +
        '<span class="font-label text-label-sm text-light-on-surface-variant tabular-nums">' + groupsLbl(g.secs.length) + '</span>' +
      '</div>' +
      '<div class="grid grid-cols-1 gap-gutter-md">' + g.secs.map(sectionCard).join('') + '</div>' +
    '</section>';
  }).join('');
  return '<div class="relative min-h-[884px] w-full max-w-md mx-auto overflow-x-hidden bg-light-surface pb-32" data-stitch-vh="min-h-[884px]===min-h-screen">' +
  '<svg aria-hidden="true" viewBox="0 0 390 180" fill="none" class="pointer-events-none absolute top-0 inset-x-0 w-full h-44 opacity-80">' +
    '<circle cx="320" cy="40" r="110" stroke="#D2D2CD" stroke-width="1"></circle>' +
    '<circle cx="70" cy="110" r="85" stroke="#D7D7D2" stroke-width="1" stroke-dasharray="4 4"></circle>' +
  '</svg>' +
  '<header class="relative z-10 px-page-margin pt-gutter-xl pb-gutter-md">' +
    '<div class="flex items-center justify-between mb-gutter-lg">' +
      '<a href="#/" class="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-lowest text-light-on-surface shadow-[0_6px_16px_-4px_rgba(11,28,49,0.08)] ring-1 ring-light-outline-variant/40 hover:bg-light-surface-container-low" aria-label="رجوع">' +
        '<span class="material-symbols-outlined text-[20px]">chevron_right</span></a>' +
      '<div class="flex items-center gap-gutter-sm">' +
        '<a href="#" data-sheet="fav" class="px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest text-light-secondary ring-1 ring-light-outline-variant/40 font-label text-label-sm shadow-[0_4px_12px_-4px_rgba(11,28,49,0.06)]">المفضلة</a>' +
        '<a href="#" data-sheet="downloads" class="px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest text-light-on-surface-variant ring-1 ring-light-outline-variant/40 font-label text-label-sm shadow-[0_4px_12px_-4px_rgba(11,28,49,0.06)]">التنزيلات</a>' +
      '</div>' +
    '</div>' +
    '<div class="flex items-baseline justify-between">' +
      '<h1 class="font-headline text-display-lg-mobile text-light-primary">السنوات</h1>' +
      '<span class="font-label text-label-sm text-light-on-surface-variant tabular-nums">السجل • ' + yearsLbl(yrs.length) + ' موثّقة</span>' +
    '</div>' +
  '</header>' +
  '<main class="relative z-10 px-page-margin space-y-section">' + groups + '</main>' +
  dock('years') + '</div>';
}

/* ---------- list screens ---------- */
function backBtn(){
  return '<button type="button" data-back aria-label="رجوع" class="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-lowest text-light-on-surface shadow-[0_6px_16px_-4px_rgba(11,28,49,0.08)] ring-1 ring-light-outline-variant/40 hover:bg-light-surface-container-low"><span class="material-symbols-outlined text-[20px]">chevron_right</span></button>';
}
function listShell(title, meta, inner, active){
  return '<div class="relative min-h-[884px] w-full max-w-md mx-auto overflow-x-hidden bg-light-surface pb-32" data-stitch-vh="min-h-[884px]===min-h-screen">' +
  '<svg aria-hidden="true" viewBox="0 0 390 180" fill="none" class="pointer-events-none absolute top-0 inset-x-0 w-full h-44 opacity-80">' +
    '<circle cx="320" cy="40" r="110" stroke="#D2D2CD" stroke-width="1"></circle>' +
    '<circle cx="70" cy="110" r="85" stroke="#D7D7D2" stroke-width="1" stroke-dasharray="4 4"></circle>' +
  '</svg>' +
  '<header class="relative z-10 px-page-margin pt-gutter-xl pb-gutter-md">' +
    '<div class="flex items-center justify-between mb-gutter-lg">' + backBtn() +
      '<div class="flex items-center gap-gutter-sm">' +
        '<a href="#" data-sheet="fav" class="px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest text-light-secondary ring-1 ring-light-outline-variant/40 font-label text-label-sm">المفضلة</a>' +
        '<a href="#" data-sheet="downloads" class="px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest text-light-on-surface-variant ring-1 ring-light-outline-variant/40 font-label text-label-sm">التنزيلات</a>' +
      '</div>' +
    '</div>' +
    '<h1 class="font-headline text-display-lg-mobile text-light-primary text-balance">' + esc(title) + '</h1>' +
    (meta ? '<p class="font-body text-body-md text-light-on-surface-variant tabular-nums mt-gutter-xs">' + meta + '</p>' : '') +
  '</header>' +
  '<main class="relative z-10 px-page-margin space-y-section">' + inner + '</main>' + dock(active || 'home') + '</div>';
}
function playAllBtn(secId, label){
  return '<a href="#/player" data-play="' + secId + ':0" class="w-full inline-flex items-center justify-center gap-gutter-sm py-gutter-md px-gutter-xl rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 active:scale-[0.99] transition-transform duration-state-change">' +
    '<span class="material-symbols-outlined text-[20px]" style="font-variation-settings:\'FILL\' 1;">play_arrow</span>' + esc(label) + '</a>';
}
function dlBtn(key){
  var st = S.dl[key] || { state: 'idle' };
  var icon = st.state === 'downloaded' ? 'download_done' : (st.state === 'downloading' ? 'progress_activity' : 'download');
  var cls = st.state === 'downloaded' ? 'text-light-primary' : 'text-light-on-surface-variant';
  var lbl = st.state === 'downloaded' ? 'منزّل — اضغط للإزالة' : (st.state === 'downloading' ? 'جارٍ التنزيل ' + (st.pct || 0) + '٪' : 'تنزيل');
  return '<button type="button" data-dl="' + key + '" aria-label="' + lbl + '" title="' + lbl + '" class="shrink-0 inline-flex items-center justify-center w-9 h-9 rounded-full ' + cls + ' hover:text-light-primary active:scale-95 transition-transform">' +
    '<span class="material-symbols-outlined text-[18px]">' + icon + '</span></button>';
}
function trackRow(sec, t, i){
  var key = sec.id + ':' + i;
  return '<div class="flex items-center gap-gutter-xs rounded-lg bg-light-surface-container-lowest p-gutter-lg ring-1 ring-light-outline-variant/50 shadow-[0_8px_22px_-8px_rgba(11,28,49,0.07)]">' +
    '<a href="#/player" data-play="' + key + '" class="flex-1 min-w-0 flex items-center justify-between gap-gutter-md active:scale-[0.99] transition-transform duration-state-change">' +
      '<div class="min-w-0"><h3 class="font-title text-title-md text-light-on-surface">' + esc(trackTitle(t)) + '</h3>' +
      '<p class="font-body text-body-md text-light-on-surface-variant">' + esc(t.surah ? secTitle(sec) : (sec.mosque || '')) + '</p></div>' +
      '<span class="shrink-0 px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-low text-light-on-surface-variant font-label text-label-sm tabular-nums">' + fmtDur(t.seconds) + '</span></a>' +
    dlBtn(key) + '</div>';
}
function trackRows(sec, arr, idxs){
  var use = idxs || arr.map(function(_, i){ return i; });
  return use.map(function(i){ return trackRow(sec, arr[i], i); }).join('');
}
/* 1430 duplicates four surahs in two recordings: show one copy in the interface only. */
function dispIdx(s, arr){
  var seen = {}, out = [];
  for (var i = 0; i < arr.length; i++){
    var t = arr[i];
    if (s.id === 23 && t.surah && t.surah_no != null){
      if (seen[t.surah_no]) continue;
      seen[t.surah_no] = 1;
    }
    out.push(i);
  }
  return out;
}
function dispRows(s, arr){ return dispIdx(s, arr).map(function(i){ return arr[i]; }); }
function surahCount(arr){
  var seen = {}, n = 0;
  arr.forEach(function(t){ if (t.surah && t.surah_no != null && !seen[t.surah_no]){ seen[t.surah_no] = 1; n++; } });
  return n;
}
function hasRangeFile(rows){
  return rows.some(function(t){ return !t.surah && /سور\s*[\d٠-٩]/.test(String(t.title || '')); });
}
function countLabel(s, arr){
  var rows = dispRows(s, arr);
  var ws = rows.filter(function(t){ return !!t.surah; }).length;
  if (s.kind === 'khatma' && hasRangeFile(rows)) return talksLbl(rows.length);
  if (s.kind === 'khatma' && ws > rows.length / 2) return surasLbl(surahCount(rows));
  if (s.kind === 'khatma') return khatmasLbl(rows.length);
  return talksLbl(rows.length);
}
function sectionHTML(id){
  var s = S.secById.get(Number(id));
  if (!s) return listShell('غير موجود', '', '<p class="font-body text-body-md text-light-on-surface-variant">لا توجد هذه المجموعة.</p>', 'years');
  var arr = S.bySection.get(s.id) || [];
  var secs = arr.reduce(function(a, t){ return a + (t.seconds || 0); }, 0);
  var meta = countLabel(s, arr) + ' • ' + hoursLblSecs(secs);
  var inner = '<div class="space-y-gutter-md">' + playAllBtn(s.id, 'استمع من البداية') + '</div>' +
    '<div class="grid grid-cols-1 gap-gutter-md">' + trackRows(s, arr, dispIdx(s, arr)) + '</div>';
  return listShell(secTitle(s), meta, inner, 'years');
}
function kSingleHTML(){
  var b = buckets();
  var rows = [];
  b.single.forEach(function(s){
    (S.bySection.get(s.id) || []).forEach(function(t, i){ rows.push(trackRow(s, t, i)); });
  });
  var st = sumOf(b.single);
  return listShell('ختمات كاملة متصلة', ar(st.n) + ' ختمة • ' + hoursLblSecs(st.secs),
    '<div class="grid grid-cols-1 gap-gutter-md">' + rows.join('') + '</div>', 'home');
}
function kSuraHTML(){
  var b = buckets();
  var st = sumOf(b.sura);
  return listShell('ختمات سور', ar(b.sura.length) + ' ختمة • ' + talksLbl(st.n),
    '<div class="grid grid-cols-1 gap-gutter-md">' + b.sura.slice().sort(byYearDesc).map(sectionCard).join('') + '</div>', 'home');
}
function groupByYear(list){
  var m = new Map();
  list.forEach(function(s){
    var y = s.year || 0;
    if (!m.has(y)) m.set(y, []);
    m.get(y).push(s);
  });
  return Array.from(m.keys()).sort(function(a, b){ return b - a; }).map(function(y){
    return { year: y, secs: m.get(y).slice().sort(byYearDesc) };
  });
}
function featLabel(y){ return y ? ('مميزات سنة ' + ar(y)) : 'مختارات متنوعة'; }
function groupHead(label, meta){
  return '<div class="flex items-center justify-between px-gutter-xs">' +
    '<h2 class="font-title text-title-md text-light-on-surface">' + esc(label) + '</h2>' +
    '<span class="font-label text-label-sm text-light-on-surface-variant tabular-nums">' + meta + '</span></div>';
}
function mergedByYear(){
  var m = new Map(), srcs = {};
  S.sections.forEach(function(s){
    if (s.year) return;
    if (!/مجمعة/.test(s.title || '')) return;
    var arr = S.bySection.get(s.id) || [];
    arr.forEach(function(t, i){
      var mt = String(t.title || '').match(/1[0-9]{3}/);
      if (!mt) return;
      var y = Number(mt[0]);
      if (!m.has(y)) m.set(y, []);
      m.get(y).push({ sec: s, t: t, i: i });
      srcs[s.id] = true;
    });
  });
  return { map: m, srcs: srcs };
}
function featHTML(){
  var rest = buckets().rest;
  var feats = rest.filter(function(s){ return s.kind !== 'dua'; });
  var mb = mergedByYear();
  var st = sumOf(feats);
  var html = '';
  var loose = [];
  groupByYear(feats).forEach(function(g){
    if (!g.year){ loose = loose.concat(g.secs.filter(function(s){ return !mb.srcs[s.id]; })); return; }
    var extra = mb.map.get(g.year) || [];
    var gs = sumOf(g.secs);
    var n = gs.n + extra.length;
    var secs = gs.secs + extra.reduce(function(a, x){ return a + (x.t.seconds || 0); }, 0);
    html += '<section class="space-y-gutter-md">' +
      groupHead(featLabel(g.year), ar(n) + ' تلاوة • ' + hoursLblSecs(secs)) +
      '<div class="grid grid-cols-1 gap-gutter-md">' + g.secs.map(sectionCard).join('') +
        extra.map(function(x){ return trackRow(x.sec, x.t, x.i); }).join('') +
      '</div></section>';
  });
  if (loose.length){
    html += '<div class="grid grid-cols-1 gap-gutter-md">' + loose.map(sectionCard).join('') + '</div>';
  }
  return listShell('المميزات', ar(st.n) + ' تلاوة • ' + hoursLblSecs(st.secs), html, 'home');
}
function featYearHTML(y){
  var groups = featYears();
  var g = groups.filter(function(x){ return String(x.year) === String(y); })[0];
  if (!g) return listShell('غير موجود', '', '<p class="font-body text-body-md text-light-on-surface-variant">لا توجد مجموعة لهذه السنة.</p>', 'home');
  var gs = sumOf(g.secs);
  return listShell(featLabel(g.year), ar(gs.n) + ' تلاوة • ' + hoursLblSecs(gs.secs),
    '<div class="grid grid-cols-1 gap-gutter-md">' + g.secs.slice().sort(byYearDesc).map(sectionCard).join('') + '</div>', 'home');
}

/* ---------- search ---------- */
function searchHTML(){
  var t = totals();
  return '<div class="relative min-h-[884px] w-full max-w-md mx-auto overflow-x-hidden bg-light-surface pb-32" data-stitch-vh="min-h-[884px]===min-h-screen">' +
  '<svg aria-hidden="true" viewBox="0 0 390 160" fill="none" class="pointer-events-none absolute top-0 inset-x-0 w-full h-40 opacity-80">' +
    '<circle cx="80" cy="40" r="95" stroke="#D2D2CD" stroke-width="1"></circle>' +
    '<circle cx="310" cy="90" r="75" stroke="#D7D7D2" stroke-width="1" stroke-dasharray="4 4"></circle>' +
  '</svg>' +
  '<header class="relative z-10 px-page-margin pt-gutter-xl pb-gutter-sm">' +
    '<h1 class="font-headline text-display-lg-mobile text-light-primary mb-gutter-xs">بحث</h1>' +
    '<p class="font-body text-body-md text-light-on-surface-variant tabular-nums">' +
      ar(t.groups) + ' مجموعة • ' + ar(t.tracks) + ' تلاوة • ' + fmtHours(t.secs) + ' ساعة</p>' +
  '</header>' +
  '<main class="relative z-10 px-page-margin pt-gutter-md space-y-section">' +
    '<section class="space-y-gutter-md" aria-label="نموذج البحث">' +
      '<form role="search" class="space-y-gutter-sm" data-searchgo>' +
        '<div class="flex items-center rounded-full bg-light-surface-container-lowest px-gutter-lg py-gutter-sm ring-1 ring-light-outline-variant/60 shadow-[0_6px_18px_-6px_rgba(11,28,49,0.06)] focus-within:ring-light-primary">' +
          '<input id="search-archive" type="search" autocomplete="off" aria-label="اسم السورة أو رقمها أو السنة أو المسجد" placeholder="اسم السورة أو رقمها أو السنة أو المسجد" class="w-full bg-transparent border-none p-0 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:ring-0">' +
          '<button type="submit" aria-label="بحث" class="flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-low text-light-on-surface hover:text-light-secondary">' +
            '<span class="material-symbols-outlined text-[18px]">search</span></button>' +
        '</div>' +
        '<p class="font-body text-body-md text-light-on-surface-variant px-gutter-xs">بالاسم أو الرقم أو المسجد، بالتشكيل أو بدون.</p>' +
      '</form>' +
      '<div class="space-y-gutter-sm">' +
        '<div class="flex items-center justify-between px-gutter-xs">' +
          '<h2 class="font-label text-label-lg text-light-on-surface-variant">آخر عمليات البحث</h2>' +
          '<button type="button" data-clearrecent class="font-label text-label-lg text-light-secondary hover:opacity-80">مسح</button>' +
        '</div>' +
        '<div id="az-recent" class="flex flex-wrap items-center gap-gutter-sm"></div>' +
      '</div>' +
    '</section>' +
    '<div id="az-results" class="space-y-section"></div>' +
  '</main>' + dock('search') + '</div>';
}

function chip(txt, attr){
  return '<button type="button" ' + attr + ' class="px-gutter-lg py-gutter-xs rounded-full bg-light-surface-container-lowest text-light-primary ring-1 ring-light-outline-variant/50 font-label text-label-lg hover:bg-light-primary hover:text-light-on-primary transition-colors duration-state-change">' + esc(txt) + '</button>';
}
function renderRecent(){
  var box = document.getElementById('az-recent');
  if (!box) return;
  box.innerHTML = S.recent.map(function(q){ return chip(q, 'data-query="' + esc(q) + '"'); }).join('');
}
function resultCard(sec){
  var arr = S.bySection.get(sec.id) || [];
  return '<a href="#/s/' + sec.id + '" class="flex items-center justify-between gap-gutter-md rounded-lg bg-light-surface-container-lowest p-gutter-lg ring-1 ring-light-outline-variant/50 shadow-[0_8px_22px_-8px_rgba(11,28,49,0.07)] hover:ring-light-primary/40 active:scale-[0.99] transition-transform duration-state-change">' +
    '<h3 class="font-title text-title-md text-light-on-surface">' + esc(secTitle(sec)) + '</h3>' +
    '<span class="shrink-0 px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-low text-light-on-surface-variant font-label text-label-sm tabular-nums">' +
      (sec.kind === 'khatma' && sec.count > 1 ? surasLbl(arr.length) : talksLbl(arr.length)) + '</span></a>';
}
function trackCard(t, idx){
  return '<a href="#/player" data-play="' + t.section + ':' + idx + '" class="flex items-center justify-between gap-gutter-md rounded-lg bg-light-surface-container-lowest p-gutter-lg ring-1 ring-light-outline-variant/50 shadow-[0_8px_22px_-8px_rgba(11,28,49,0.07)] hover:ring-light-primary/40 active:scale-[0.99] transition-transform duration-state-change">' +
    '<div><h3 class="font-title text-title-md text-light-on-surface">' + esc(trackTitle(t)) + '</h3>' +
    '<p class="font-body text-body-md text-light-on-surface-variant">' + esc(secTitle(S.secById.get(t.section))) + '</p></div>' +
    '<span class="shrink-0 px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-low text-light-on-surface-variant font-label text-label-sm tabular-nums">' + fmtDur(t.seconds) + '</span></a>';
}
function matchQuery(q){
  var nq = norm(q);
  if (!nq) return null;
  var terms = nq.split(' ').filter(Boolean);
  function hit(text){
    var n = norm(text);
    return terms.every(function(term){ return n.indexOf(term) > -1 || n.indexOf(stripAl(term)) > -1; });
  }
  var num = /^\d+$/.test(nq) ? parseInt(nq, 10) : null;
  var secs = S.sections.filter(function(s){
    return hit(s.title) || hit(s.mosque || '') || hit(String(s.year || '')) ||
      (num && (s.year === num || s.id === num));
  });
  var tracks = [];
  for (var i = 0; i < S.tracks.length && tracks.length < 30; i++){
    var t = S.tracks[i];
    if (hit(t.title) || (t.surah && hit(t.surah)) || (num && t.surah_no === num)) tracks.push(t);
  }
  return { sections: secs, tracks: tracks };
}
function renderResults(){
  var box = document.getElementById('az-results');
  if (!box) return;
  var input = document.getElementById('search-archive');
  var q = input ? input.value.trim() : '';
  var res = matchQuery(q);
  var khatma, other, tracks;
  if (!res){
    khatma = S.sections.filter(function(s){ return s.kind === 'khatma'; });
    other = S.sections.filter(function(s){ return s.kind !== 'khatma'; });
    tracks = [];
  } else {
    khatma = res.sections.filter(function(s){ return s.kind === 'khatma'; });
    other = res.sections.filter(function(s){ return s.kind !== 'khatma'; });
    tracks = res.tracks;
  }
  var html = '';
  if (other.length) html += groupBlock('مجمعة', groupsLbl(other.length), other.map(resultCard).join(''));
  if (khatma.length) html += groupBlock('ختمات', groupsLbl(khatma.length), khatma.map(resultCard).join(''));
  if (tracks.length) html += groupBlock('تلاوات', talksLbl(tracks.length), tracks.map(function(t){ return trackCard(t, S.bySection.get(t.section).indexOf(t)); }).join(''));
  if (!html) html = '<p class="font-body text-body-md text-light-on-surface-variant px-gutter-xs">لا نتائج. جرّب اسم سورة، أو رقمها، أو سنة، أو اسم مسجد.</p>';
  box.innerHTML = html;
}
function groupBlock(title, count, cards){
  return '<section class="space-y-gutter-md">' +
    '<div class="flex items-center justify-between px-gutter-xs">' +
      '<h2 class="font-title text-title-md text-light-primary">' + title + '</h2>' +
      '<span class="font-label text-label-sm text-light-on-surface-variant tabular-nums">' + count + '</span>' +
    '</div><div class="grid grid-cols-1 gap-gutter-md">' + cards + '</div></section>';
}
function bindSearch(){
  var input = document.getElementById('search-archive');
  if (!input) return;
  if (S.pendingQuery){
    input.value = S.pendingQuery;
    S.pendingQuery = '';
  }
  var timer = null;
  input.addEventListener('input', function(){
    clearTimeout(timer);
    timer = setTimeout(renderResults, 180);
  });
  renderRecent();
  renderResults();
}
function pushRecent(q){
  q = String(q || '').trim();
  if (!q) return;
  S.recent = [q].concat(S.recent.filter(function(x){ return norm(x) !== norm(q); })).slice(0, 8);
  writeJSON('az.recent', S.recent);
}

/* ---------- player ---------- */
var PORTRAIT_ART = 'assets/portrait-art.jpg';
function playerHTML(){
  var t = S.queue[S.qi];
  var sec = t ? S.secById.get(t.section) : null;
  return '<div class="relative min-h-[100dvh] w-full max-w-md mx-auto overflow-x-hidden bg-light-surface flex flex-col justify-between px-page-margin py-gutter-xl">' +
  '<header class="flex items-center justify-between">' +
    '<a href="#/" aria-label="رجوع" class="inline-flex items-center justify-center w-10 h-10 rounded-full border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change">' +
      '<span class="material-symbols-outlined text-[20px]">chevron_right</span></a>' +
    '<span class="font-label text-label-lg text-light-on-surface">قيد التشغيل</span>' +
    '<button type="button" id="btnFav" aria-label="أضف للمفضلة" class="inline-flex items-center justify-center w-10 h-10 rounded-full border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change">' +
      '<span id="favIcon" class="inline-flex items-center justify-center text-[18px]">' + starSvg(false, 20) + '</span></button>' +
  '</header>' +
  '<main class="flex flex-col items-center space-y-gutter-xl w-full my-gutter-md">' +
    '<div class="w-56 text-center">' +
      '<div class="font-mono text-mono-md text-light-on-surface-variant tabular-nums">' +
        '<span id="pCur" class="text-light-primary font-semibold">٠:٠٠</span>' +
        '<span class="mx-gutter-xs text-light-outline">|</span>' +
        '<span id="pDur">٠:٠٠</span>' +
      '</div>' +
      '<input id="pSeek" type="range" min="0" max="1000" step="1" value="0" aria-label="موضع التشغيل" class="az-seek mt-gutter-sm block w-full">' +
    '</div>' +
    '<div class="relative w-64 h-64 flex items-center justify-center">' +
      '<svg viewBox="0 0 260 260" fill="none" class="w-full h-full">' +
        '<defs><clipPath id="scallopPortraitClip"><path d="M130 30 C143 30, 152 40, 165 44 C178 48, 190 42, 200 52 C210 62, 204 74, 208 87 C212 100, 222 109, 222 122 C222 135, 212 144, 208 157 C204 170, 210 182, 200 192 C190 202, 178 196, 165 200 C152 204, 143 214, 130 214 C117 214, 108 204, 95 200 C82 196, 70 202, 60 192 C50 182, 56 170, 52 157 C48 144, 38 135, 38 122 C38 109, 48 100, 52 87 C56 74, 50 62, 60 52 C70 42, 82 48, 95 44 C108 40, 117 30, 130 30 Z"></path></clipPath></defs>' +
        '<image href="' + PORTRAIT_ART + '" xlink:href="' + PORTRAIT_ART + '" x="32" y="24" width="196" height="196" preserveAspectRatio="xMidYMid slice" clip-path="url(#scallopPortraitClip)" style="filter: grayscale(100%) contrast(1.06);"></image>' +
        '<path d="M130 14 C146 14, 156 26, 172 30 C188 34, 202 28, 214 40 C226 52, 220 66, 224 82 C228 98, 240 108, 240 124 C240 140, 228 150, 224 166 C220 182, 226 196, 214 208 C202 220, 188 214, 172 218 C156 222, 146 234, 130 234 C114 234, 104 222, 88 218 C72 214, 58 220, 46 208 C34 196, 40 182, 36 166 C32 150, 20 140, 20 124 C20 108, 32 98, 36 82 C40 66, 34 52, 46 40 C58 28, 72 34, 88 30 C104 26, 114 14, 130 14 Z" stroke="#D2D2CD" stroke-width="1.25"></path>' +
        '<path id="pArc" d="M130 14 C146 14, 156 26, 172 30 C188 34, 202 28, 214 40 C226 52, 220 66, 224 82 C228 98, 240 108, 240 124 C240 140, 228 150, 224 166 C220 182, 226 196, 214 208 C202 220, 188 214, 172 218" stroke="#111111" stroke-width="2" stroke-linecap="round"></path>' +
        '<circle id="pDot" cx="172" cy="218" r="4.5" fill="#111111"></circle>' +
      '</svg>' +
    '</div>' +
    '<div class="text-center space-y-gutter-xs">' +
      '<h1 id="pTitle" class="font-headline text-display-lg-mobile text-light-primary">—</h1>' +
      '<p id="pSub" class="font-body text-body-md text-light-on-surface-variant">—</p>' +
    '</div>' +
    '<div id="pills" class="flex flex-wrap items-center justify-center gap-gutter-xs w-full"></div>' +
    '<section class="w-full flex items-center justify-center gap-gutter-lg" aria-label="أزرار التحكم">' +
      '<button type="button" id="btnDl" aria-label="تنزيل التلاوة" class="inline-flex items-center justify-center w-10 h-10 rounded-full text-light-on-surface-variant hover:text-light-primary">' +
        '<span id="dlIcon" class="material-symbols-outlined text-[20px]">download</span></button>' +
      '<button type="button" id="btnRepeat" aria-label="التكرار" aria-pressed="false" class="inline-flex items-center justify-center w-10 h-10 rounded-full text-light-on-surface-variant hover:text-light-primary">' +
        '<span class="material-symbols-outlined text-[20px]">repeat</span></button>' +
      '<button type="button" id="btnPrev" aria-label="التلاوة السابقة" class="inline-flex items-center justify-center w-10 h-10 rounded-full text-light-primary hover:opacity-75">' +
        '<span class="material-symbols-outlined text-[24px]" style="font-variation-settings:\'FILL\' 1;">skip_next</span></button>' +
      '<button type="button" id="btnPlay" aria-label="تشغيل" class="inline-flex items-center justify-center w-16 h-16 rounded-full bg-light-primary text-light-on-primary hover:opacity-90 active:scale-95 transition-transform duration-state-change">' +
        '<span id="playIcon" class="material-symbols-outlined text-[28px]" style="font-variation-settings:\'FILL\' 1;">play_arrow</span></button>' +
      '<button type="button" id="btnNext" aria-label="التلاوة التالية" class="inline-flex items-center justify-center w-10 h-10 rounded-full text-light-primary hover:opacity-75">' +
        '<span class="material-symbols-outlined text-[24px]" style="font-variation-settings:\'FILL\' 1;">skip_previous</span></button>' +
      '<button type="button" id="btnShuffle" aria-label="تشغيل عشوائي" aria-pressed="false" class="inline-flex items-center justify-center w-10 h-10 rounded-full text-light-on-surface-variant hover:text-light-primary">' +
        '<span class="material-symbols-outlined text-[20px]">shuffle</span></button>' +
    '</section>' +
  '</main>' +
  '<footer class="pt-gutter-md space-y-gutter-xs">' +
    '<div class="flex items-center justify-between">' +
      '<span class="font-label text-label-lg text-light-primary">التالي</span>' +
      '<button type="button" id="btnQueue" aria-label="توسيع القائمة" class="text-light-on-surface-variant hover:text-light-primary">' +
        '<span class="material-symbols-outlined text-[18px]">open_in_full</span></button>' +
    '</div>' +
    '<p id="nextLine" class="font-body text-body-md text-light-on-surface-variant leading-relaxed">—</p>' +
  '</footer>' +
  '</div>';
}

/* ---------- star icon (inline svg: the local icon font has no star glyph) ---------- */
function starSvg(filled, size){
  var px = size || 20;
  var d = 'M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z';
  return '<svg viewBox="0 0 24 24" width="' + px + '" height="' + px + '" aria-hidden="true" focusable="false" style="display:block">' +
    '<path d="' + d + '" fill="' + (filled ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="' + (filled ? '0' : '1.6') + '" stroke-linejoin="round"/></svg>';
}

/* ---------- player pills ---------- */
var RATES = [1, 1.25, 1.5, 2, 0.75];
function rateLbl(r){
  if (r === 1) return '١×';
  if (r === 1.25) return '١٫٢٥×';
  if (r === 1.5) return '١٫٥×';
  if (r === 2) return '٢×';
  if (r === 0.75) return '٠٫٧٥×';
  return ar(r) + '×';
}
function pillBtn(id, label, active){
  return '<button type="button" data-pill="' + id + '" aria-pressed="' + (active ? 'true' : 'false') + '" class="inline-flex items-center px-gutter-md py-gutter-xs rounded-full ring-1 font-label text-label-sm tabular-nums transition-colors duration-state-change ' +
    (active ? 'bg-light-primary text-light-on-primary ring-light-primary' : 'bg-light-surface-container-lowest text-light-on-surface-variant ring-light-outline-variant/40 hover:text-light-primary') + '">' + label + '</button>';
}
function paintPills(){
  var box = document.getElementById('pills');
  if (!box) return;
  var sleepLbl = 'مؤقت النوم';
  if (S.sleepUntil){
    var left = Math.max(1, Math.ceil((S.sleepUntil - Date.now()) / 60000));
    sleepLbl = 'نوم ' + ar(left) + ' د';
  }
  box.innerHTML =
    pillBtn('back15', '−١٥ ث', false) +
    pillBtn('fwd15', '+١٥ ث', false) +
    pillBtn('rate', 'سرعة ' + rateLbl(S.rate), S.rate !== 1) +
    pillBtn('sleepe', 'نهاية السورة', S.sleepAtEnd) +
    pillBtn('sleept', sleepLbl, !!S.sleepUntil);
}
function skipBy(sec){
  if (!S.queue.length) return;
  var dur = (audio.duration && isFinite(audio.duration) && audio.duration > 0) ? audio.duration : 0;
  var next = (audio.currentTime || 0) + sec;
  if (next < 0) next = 0;
  if (dur && next > dur - 1) next = dur - 1;
  try { audio.currentTime = next; } catch(e){}
  paintProgress();
}
function cycleRate(){
  var i = RATES.indexOf(S.rate);
  S.rate = RATES[(i + 1) % RATES.length];
  try { audio.playbackRate = S.rate; } catch(e){}
  paintPills();
  toast('السرعة ' + rateLbl(S.rate));
}
function cycleSleep(){
  var opts = [0, 15, 30, 60];
  var cur = S.sleepUntil ? S.sleepMin : 0;
  var i = opts.indexOf(cur);
  var nxt = opts[(i + 1) % opts.length];
  S.sleepAtEnd = false;
  if (!nxt){ S.sleepMin = 0; S.sleepUntil = 0; }
  else { S.sleepMin = nxt; S.sleepUntil = Date.now() + nxt * 60000; }
  paintPills();
  if (nxt) toast('سيتوقف التشغيل بعد ' + ar(nxt) + ' دقيقة');
  else toast('أُلغي مؤقت النوم');
}
function pillTap(id){
  if (id === 'back15') return skipBy(-15);
  if (id === 'fwd15') return skipBy(15);
  if (id === 'rate') return cycleRate();
  if (id === 'sleepe'){
    S.sleepAtEnd = !S.sleepAtEnd;
    if (S.sleepAtEnd){ S.sleepUntil = 0; S.sleepMin = 0; }
    paintPills();
    toast(S.sleepAtEnd ? 'سيتوقف عند نهاية السورة' : 'أُلغي التوقف عند نهاية السورة');
    return;
  }
  if (id === 'sleept') return cycleSleep();
}

/* ---------- audio engine ---------- */
var audio = new Audio();
audio.preload = 'metadata';
audio.setAttribute('playsinline','');
audio.style.display = 'none';
document.addEventListener('DOMContentLoaded', function(){ document.body.appendChild(audio); });
var lastPaint = 0;

function startSection(sid, idx){
  var arr = S.bySection.get(sid);
  if (!arr || !arr.length) return;
  S.queue = arr.slice();
  S.qi = Math.min(Math.max(0, idx || 0), arr.length - 1);
  writeJSON('az.last', { sec: sid, i: S.qi });
  playAt(S.qi, true);
  if (location.hash !== '#/player') location.hash = '#/player';
  else renderRoute();
}
function playAt(i, autoplay){
  if (!S.queue.length) return;
  var n = S.queue.length;
  S.qi = ((i % n) + n) % n;
  var t = S.queue[S.qi];
  var saved = readJSON('az.pos', null);
  var resume = (saved && saved.sec === t.section && saved.i === S.qi && saved.t > 2) ? saved.t : 0;
  audio.src = audioURL(t);
  curSrc = audio.src;
  try { audio.playbackRate = S.rate; } catch(e){}
  try { audio.currentTime = 0; } catch(e){}
  S.miniClosed = false;
  S.pendingSeek = resume;
  S.seekToast = resume > 0;
  if (autoplay !== false) audio.play().catch(function(){ toast('تعذّر تشغيل هذا الملف'); });
  watchStall();
  S.started = true;
  pushHist();
  writeJSON('az.last', { sec: t.section, i: S.qi });
  paintNow();
}
var stallTimer = null;
var curSrc = '';
function watchStall(){
  clearTimeout(stallTimer);
  var src = audio.src;
  stallTimer = setTimeout(function(){
    if (audio.src === src && audio.readyState < 1 && !audio.paused){
      toast('تعذّر تحميل هذا الملف. جرّب التالي.');
    }
  }, 12000);
}
function togglePlay(){
  if (!S.queue.length) return;
  if (audio.paused) audio.play().catch(function(){ toast('تعذّر تشغيل هذا الملف'); });
  else audio.pause();
}
function nextTrack(auto){
  if (!S.queue.length) return;
  if (S.shuffle) { playAt(randomOther(), true); return; }
  if (S.qi + 1 < S.queue.length) { playAt(S.qi + 1, true); return; }
  if (auto && S.repeat !== 'all') { paintPlay(); return; }
  playAt(0, true);
}
function prevTrack(){
  if (!S.queue.length) return;
  if (audio.currentTime > 4) { audio.currentTime = 0; return; }
  playAt(S.qi - 1, true);
}
function randomOther(){
  if (S.queue.length < 2) return S.qi;
  var i = S.qi;
  while (i === S.qi) i = Math.floor(Math.random() * S.queue.length);
  return i;
}
function cycleRepeat(){
  S.repeat = S.repeat === 'off' ? 'all' : (S.repeat === 'all' ? 'one' : 'off');
  paintNow();
}
function toggleShuffle(){ S.shuffle = !S.shuffle; paintNow(); }
function toggleFav(){
  var t = S.queue[S.qi]; if (!t) return;
  var k = keyOf(t);
  var i = S.fav.indexOf(k);
  if (i > -1) S.fav.splice(i,1); else S.fav.push(k);
  writeJSON('az.fav', S.fav);
  paintFav();
}

/* ---------- painting ---------- */
function paintPlay(){
  var icon = document.getElementById('playIcon');
  var btn = document.getElementById('btnPlay');
  if (!icon || !btn) return;
  var playing = !audio.paused && !audio.ended;
  icon.textContent = playing ? 'pause' : 'play_arrow';
  btn.setAttribute('aria-label', playing ? 'إيقاف مؤقت' : 'تشغيل');
  var rep = document.getElementById('btnRepeat');
  if (rep){
    rep.setAttribute('aria-pressed', S.repeat !== 'off' ? 'true' : 'false');
    rep.classList.toggle('text-light-primary', S.repeat !== 'off');
    rep.classList.toggle('text-light-on-surface-variant', S.repeat === 'off');
  }
  var sh = document.getElementById('btnShuffle');
  if (sh){
    sh.setAttribute('aria-pressed', S.shuffle ? 'true' : 'false');
    sh.classList.toggle('text-light-primary', S.shuffle);
    sh.classList.toggle('text-light-on-surface-variant', !S.shuffle);
  }
  paintMini();
}
function paintFav(){
  var t = S.queue[S.qi], icon = document.getElementById('favIcon');
  if (!t || !icon) return;
  var on = S.fav.indexOf(keyOf(t)) > -1;
  icon.innerHTML = starSvg(on, 20);
}
function paintProgress(){
  var t = S.queue[S.qi];
  if (!t) return;
  var live = audio.src && audio.src === curSrc && audio.duration && isFinite(audio.duration) && audio.duration > 0;
  var dur = live ? audio.duration : (t.seconds || 0);
  var cur = live ? (audio.currentTime || 0) : 0;
  var c = document.getElementById('pCur'), d = document.getElementById('pDur');
  if (c) c.textContent = fmtDur(cur);
  if (d) d.textContent = fmtDur(dur);
  var sk = document.getElementById('pSeek');
  if (sk && !S.seeking) sk.value = dur > 0 ? Math.round(Math.min(1, Math.max(0, cur / dur)) * 1000) : 0;
  paintMini();
  var arc = document.getElementById('pArc'), dot = document.getElementById('pDot');
  if (arc && dur > 0){
    try {
      var L = arc.getTotalLength();
      var p = Math.min(1, Math.max(0, cur / dur));
      arc.style.strokeDasharray = (L * p) + ' ' + L;
      if (dot){
        var pt = arc.getPointAtLength(L * p);
        dot.setAttribute('cx', pt.x.toFixed(2));
        dot.setAttribute('cy', pt.y.toFixed(2));
      }
    } catch(e){}
  }
}
function paintNow(){
  var t = S.queue[S.qi];
  var title = document.getElementById('pTitle');
  if (!t || !title) return;
  var sec = S.secById.get(t.section);
  title.textContent = trackTitle(t);
  document.getElementById('pSub').textContent = sec ? secLabel(sec) : '';
  var next = S.queue[S.qi + 1] || (S.repeat === 'all' ? S.queue[0] : null);
  var line = document.getElementById('nextLine');
  if (line){
    if (next){
      var ns = S.secById.get(next.section);
      var bits = [trackTitle(next)];
      if (ns && ns.mosque) bits.push(ns.mosque);
      else if (ns && ns.year) bits.push(ar(ns.year));
      bits.push(fmtDur(next.seconds));
      line.textContent = bits.join(' • ');
    } else {
      line.textContent = 'آخر تلاوة في هذه المجموعة';
    }
  }
  paintFav(); paintPlay(); paintProgress(); paintPills(); mediaSession();
  paintDl('');
}
function mediaSession(){
  if (!('mediaSession' in navigator) || !S.queue[S.qi]) return;
  var t = S.queue[S.qi], sec = S.secById.get(t.section);
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: trackTitle(t),
      artist: 'الشيخ محمد عبد العزيز',
      album: sec ? secTitle(sec) : ''
    });
    navigator.mediaSession.setActionHandler('play', function(){ audio.play(); });
    navigator.mediaSession.setActionHandler('pause', function(){ audio.pause(); });
    navigator.mediaSession.setActionHandler('previoustrack', prevTrack);
    navigator.mediaSession.setActionHandler('nexttrack', function(){ nextTrack(false); });
  } catch(e){}
}

/* ---------- sheets & toast ---------- */
function rowFor(t){
  return '<a href="#" data-play="' + t.section + ':' + S.bySection.get(t.section).indexOf(t) + '" data-close class="flex items-center justify-between gap-gutter-md rounded-lg bg-light-surface-container-low p-gutter-md ring-1 ring-light-outline-variant/40">' +
    '<div><p class="font-title text-title-md text-light-on-surface">' + esc(trackTitle(t)) + '</p>' +
    '<p class="font-body text-label-sm text-light-on-surface-variant">' + esc(secTitle(S.secById.get(t.section))) + '</p></div>' +
    '<span class="shrink-0 font-label text-label-sm text-light-on-surface-variant tabular-nums">' + fmtDur(t.seconds) + '</span></a>';
}
function iaId(t){ return String((t && t.ia) || '').split('/')[0]; }
function licGroups(){
  var m = new Map();
  S.tracks.forEach(function(t){
    var id = iaId(t); if (!id) return;
    if (!m.has(id)) m.set(id, { id: id, n: 0, secs: [] });
    var g = m.get(id); g.n++;
    if (g.secs.indexOf(t.section) < 0) g.secs.push(t.section);
  });
  return Array.from(m.values());
}
function sheetRow(t){
  var key = t.section + ':' + S.bySection.get(t.section).indexOf(t);
  return '<div class="flex items-center gap-gutter-xs rounded-lg bg-light-surface-container-low p-gutter-md ring-1 ring-light-outline-variant/40">' +
    '<a href="#" data-play="' + key + '" data-close class="flex-1 min-w-0 flex items-center justify-between gap-gutter-md">' +
    '<div class="min-w-0"><p class="font-title text-title-md text-light-on-surface">' + esc(trackTitle(t)) + '</p>' +
    '<p class="font-body text-label-sm text-light-on-surface-variant">' + esc(secTitle(S.secById.get(t.section))) + '</p></div>' +
    '<span class="shrink-0 font-label text-label-sm text-light-on-surface-variant tabular-nums">' + fmtDur(t.seconds) + '</span></a>' +
    dlBtn(key) + '</div>';
}
function themeRow(){
  var saved = null; try { saved = localStorage.getItem('az-theme'); } catch(e){}
  function b(v,label){ var on = (saved || 'system') === v;
    return '<button type="button" data-theme="' + v + '" class="rounded-full px-3 py-1 font-label text-label-sm ' +
      (on ? 'bg-light-primary text-light-on-primary' : 'bg-light-surface-container-low text-light-on-surface-variant') + '">' + label + '</button>'; }
  return '<div class="flex items-center justify-between gap-gutter-sm"><span class="font-body text-body-md text-light-on-surface">المظهر</span>' +
    '<span class="flex gap-2">' + b('light','فاتح') + b('dark','داكن') + b('system','النظام') + '</span></div>';
}
function sheetLink(label, attrs){
  return '<a href="#" ' + attrs + ' class="flex items-center justify-between gap-gutter-md rounded-lg bg-light-surface-container-low p-gutter-md ring-1 ring-light-outline-variant/40">' +
    '<span class="font-title text-title-md text-light-on-surface">' + esc(label) + '</span>' +
    '<span class="material-symbols-outlined text-light-secondary text-[20px] shrink-0">chevron_left</span></a>';
}
function openSheet(name){
  var root = document.getElementById('sheet-root');
  var parts = String(name).split(':');
  var kind = parts[0];
  var title = '', body = '';
  if (kind === 'fav'){
    title = 'مكتبي';
    var pos = readJSON('az.pos', null);
    var resume = '';
    if (pos && S.secById.has(pos.sec)){
      var arr0 = S.bySection.get(pos.sec) || [];
      var t0 = arr0[pos.i];
      if (t0 && pos.t > 5){
        resume = '<a href="#/player" data-play="' + pos.sec + ':' + pos.i + '" data-close class="flex items-center justify-between gap-gutter-md rounded-lg bg-light-primary text-light-on-primary p-gutter-md">' +
          '<div><p class="font-label text-label-sm opacity-80">أكمل من حيث توقفت</p>' +
          '<p class="font-title text-title-md">' + esc(trackTitle(t0)) + '</p></div>' +
          '<span class="shrink-0 font-label text-label-sm tabular-nums">' + fmtDur(pos.t) + '</span></a>';
      }
    }
    var hist = (S.hist || []).map(trackFromKey).filter(Boolean);
    var favs = S.fav.map(trackFromKey).filter(Boolean);
    body = resume +
      '<h3 class="font-label text-label-lg text-light-on-surface-variant pt-gutter-sm">آخر ما سمعته</h3>' +
      (hist.length ? hist.map(sheetRow).join('') : '<p class="font-body text-body-md text-light-on-surface-variant">لم تستمع إلى شيء بعد.</p>') +
      '<h3 class="font-label text-label-lg text-light-on-surface-variant pt-gutter-sm">المفضلة</h3>' +
      (favs.length ? favs.map(sheetRow).join('') : '<p class="font-body text-body-md text-light-on-surface-variant">لا شيء محفوظ بعد. اضغط النجمة في المشغّل لتضيف تلاوة.</p>');
  } else if (kind === 'queue'){
    title = 'القائمة';
    body = S.queue.map(sheetRow).join('') || '<p class="font-body text-body-md text-light-on-surface-variant">لا توجد قائمة.</p>';
  } else if (kind === 'downloads'){
    title = 'التنزيلات';
    var tc = S.queue[S.qi];
    if (tc){
      body = sheetRow(tc) +
        '<div class="grid grid-cols-2 gap-gutter-sm">' +
        '<button type="button" data-savefile class="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-md rounded-full bg-light-primary text-light-on-primary font-label text-label-lg">' +
          '<span class="material-symbols-outlined text-[18px]">download</span>حفظ الملف</button>' +
        '<button type="button" data-share class="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-md rounded-full bg-light-surface-container-low text-light-on-surface ring-1 ring-light-outline-variant/50 font-label text-label-lg">' +
          '<span class="material-symbols-outlined text-[18px]">ios_share</span>مشاركة</button>' +
        '</div>' +
        '<p class="font-body text-label-sm text-light-on-surface-variant leading-relaxed">على الآيفون: «حفظ الملف» يفتح الملف في سفاري، ثم اضغط زر المشاركة ← «حفظ في الملفات».</p>';
    } else {
      body = '<p class="font-body text-body-md text-light-on-surface-variant leading-relaxed">لا توجد تلاوة مفتوحة الآن. اختر تلاوة من الأرشيف أولاً.</p>';
    }
  } else if (kind === 'lic'){
    if (parts[1]){
      var g = licGroups().filter(function(x){ return x.id === parts[1]; })[0];
      title = 'التراخيص';
      var rows = '';
      if (g){
        rows = '<p class="font-body text-body-md text-light-on-surface-variant leading-relaxed">' + esc(g.id) + '</p>' +
          '<p class="font-body text-body-md text-light-on-surface-variant leading-relaxed tabular-nums">' + ar(g.n) + ' ملف • ' + groupsLbl(g.secs.length) + '</p>' +
          '<a href="https://archive.org/details/' + encodeURI(g.id) + '" target="_blank" rel="noopener" class="flex items-center justify-between gap-gutter-md rounded-lg bg-light-surface-container-low p-gutter-md ring-1 ring-light-outline-variant/40">' +
          '<span class="font-title text-title-md text-light-on-surface">صفحة المصدر على أرشيف الإنترنت</span>' +
          '<span class="material-symbols-outlined text-light-secondary text-[20px] shrink-0">open_in_new</span></a>';
      }
      body = rows +
        '<p class="font-body text-label-sm text-light-on-surface-variant leading-relaxed">التسجيلات ملك أصحابها ومرفوعة على أرشيف الإنترنت.</p>' +
        '<a href="privacy.html" class="font-body text-label-sm text-light-primary underline">سياسة الخصوصية</a>';
    } else {
      title = 'التراخيص';
      body = licGroups().map(function(g){
        return sheetLink(g.id + ' — ' + ar(g.n) + ' ملف', 'data-sheet="lic:' + esc(g.id) + '"');
      }).join('') +
        '<p class="font-body text-label-sm text-light-on-surface-variant leading-relaxed">كل التسجيلات مصدرها أرشيف الإنترنت.</p>';
    }
  } else {
    title = 'المزيد';
    var t = totals();
    body = '<p class="font-body text-body-md text-light-on-surface-variant leading-relaxed">تلاوات الشيخ محمد عبد العزيز — ' +
      ar(t.groups) + ' مجموعة • ' + ar(t.tracks) + ' تلاوة • ' + fmtHours(t.secs) + ' ساعة.</p>' +
      themeRow() +
      sheetLink('عن التطبيق', 'data-sheet="about"') +
      sheetLink('التراخيص', 'data-sheet="lic"');
  }
  if (kind === 'about'){
    title = 'عن التطبيق';
    body = '<p class="font-body text-body-md text-light-on-surface-variant leading-relaxed">تطبيق للاستماع إلى تلاوات الشيخ محمد عبد العزيز، مبني على مكتبة الأرشيف نفسها: ' +
      ar(totals().tracks) + ' تلاوة في ' + ar(totals().groups) + ' مجموعة.</p>' +
      '<p class="font-body text-label-sm text-light-on-surface-variant leading-relaxed">الصوت يُبَث من أرشيف الإنترنت، والتسجيلات ملك أصحابها.</p>' +
      '<a href="privacy.html" class="font-body text-label-sm text-light-primary underline">سياسة الخصوصية</a>';
  }
  root.innerHTML = '<div class="fixed inset-0 z-50"><div class="absolute inset-0 bg-light-scrim/40" data-close></div>' +
    '<div class="absolute bottom-0 inset-x-0 max-w-md mx-auto rounded-t-xl bg-light-surface-container-lowest shadow-[0_-18px_40px_rgba(11,28,49,0.18)] ring-1 ring-light-outline-variant/50 max-h-[80vh] overflow-y-auto pb-8">' +
      '<div class="flex items-center justify-between px-page-margin pt-gutter-lg pb-gutter-sm">' +
        '<h2 class="font-headline text-headline-md text-light-primary">' + title + '</h2>' +
        '<button type="button" data-close aria-label="إغلاق" class="inline-flex items-center justify-center w-9 h-9 rounded-full text-light-on-surface-variant hover:text-light-primary">' +
          '<span class="material-symbols-outlined text-[20px]">close</span></button></div>' +
      '<div class="px-page-margin space-y-gutter-sm">' + body + '</div>' +
    '</div></div>';
}
function closeSheet(){ document.getElementById('sheet-root').innerHTML = ''; }
function toast(msg){
  var root = document.getElementById('toast-root');
  if (!root) return;
  while (root.firstChild) root.removeChild(root.firstChild);
  var el = document.createElement('div');
  el.className = 'px-gutter-lg py-gutter-sm rounded-full bg-light-inverse-surface text-light-inverse-on-surface font-label text-label-lg shadow-lg';
  el.textContent = msg;
  root.appendChild(el);
  setTimeout(function(){ el.remove(); }, 3500);
}

/* ---------- routing ---------- */
function renderRoute(){
  var path = (location.hash.replace(/^#/,'').split('?')[0]) || '/';
  var app = document.getElementById('app');
  S.route = path;
  var seg = path.split('/').filter(Boolean);
  if (path === '/years') app.innerHTML = yearsHTML();
  else if (path === '/search') { app.innerHTML = searchHTML(); bindSearch(); }
  else if (path === '/player') { app.innerHTML = playerHTML(); bindPlayer(); paintNow(); }
  else if (seg[0] === 's' && seg[1]) app.innerHTML = sectionHTML(seg[1]);
  else if (path === '/k/single') app.innerHTML = kSingleHTML();
  else if (path === '/k/sura') app.innerHTML = kSuraHTML();
  else if (path === '/feat') app.innerHTML = featHTML();
  else if (seg[0] === 'feat') app.innerHTML = featHTML();
  else app.innerHTML = homeHTML();
  window.scrollTo(0,0);
  paintMini(true);
}
function bindPlayer(){
  function on(id, ev, fn){ var e = document.getElementById(id); if (e) e.addEventListener(ev, fn); }
  on('btnPlay','click', togglePlay);
  on('btnNext','click', function(){ nextTrack(false); });
  on('btnPrev','click', prevTrack);
  on('btnRepeat','click', cycleRepeat);
  on('btnShuffle','click', toggleShuffle);
  on('btnFav','click', toggleFav);
  on('btnQueue','click', function(){ openSheet('queue'); });
  on('btnDl','click', function(){ var t = S.queue[S.qi]; if (t) dlTap(t); });
  var pills = document.getElementById('pills');
  if (pills) pills.addEventListener('click', function(e){
    var b = e.target.closest('[data-pill]');
    if (b) pillTap(b.getAttribute('data-pill'));
  });
  var seek = document.getElementById('pSeek');
  if (seek){
    var durOf = function(){ return (audio.duration && isFinite(audio.duration) && audio.duration > 0) ? audio.duration : 0; };
    var preview = function(){
      var dur = durOf(); if (!dur) return;
      var t2 = dur * (Number(seek.value) / 1000);
      var c = document.getElementById('pCur');
      if (c) c.textContent = fmtDur(t2);
    };
    seek.addEventListener('pointerdown', function(){ S.seeking = true; });
    seek.addEventListener('input', function(){ S.seeking = true; preview(); });
    seek.addEventListener('change', function(){
      var dur = durOf();
      if (dur) { try { audio.currentTime = dur * (Number(seek.value) / 1000); } catch(e){} }
      S.seeking = false; paintProgress();
    });
    seek.addEventListener('blur', function(){ S.seeking = false; paintProgress(); });
  }
}

/* ---------- events ---------- */
window.addEventListener('hashchange', renderRoute);

document.addEventListener('click', function(e){
  var th = e.target.closest('[data-theme]');
  if (th){ var v = th.getAttribute('data-theme');
    if (v === 'system') { try { localStorage.removeItem('az-theme'); } catch(err){} applyTheme(); }
    else setTheme(v);
    openSheet('more');
    return; }
});
document.addEventListener('click', function(e){
  var sheet = e.target.closest('[data-sheet]');
  if (sheet){ e.preventDefault(); openSheet(sheet.getAttribute('data-sheet')); return; }
  var play = e.target.closest('[data-play]');
  if (play){
    e.preventDefault();
    closeSheet();
    var parts = play.getAttribute('data-play').split(':');
    startSection(Number(parts[0]), Number(parts[1]));
    return;
  }
  var close = e.target.closest('[data-close]');
  if (close){ e.preventDefault(); closeSheet(); return; }
  var q = e.target.closest('[data-query]');
  if (q){
    var val = q.getAttribute('data-query');
    pushRecent(val);
    S.pendingQuery = val;
    if (S.route === '/search'){ bindSearch(); } else { location.hash = '#/search'; }
    return;
  }
  var clr = e.target.closest('[data-clearrecent]');
  if (clr){ S.recent = []; writeJSON('az.recent', []); renderRecent(); return; }
});

document.addEventListener('submit', function(e){
  var form = e.target.closest('[data-searchgo]');
  if (!form) return;
  e.preventDefault();
  var input = form.querySelector('input');
  var val = input ? input.value.trim() : '';
  pushRecent(val);
  S.pendingQuery = val;
  if (location.hash === '#/search') { bindSearch(); }
  else { location.hash = '#/search'; }
});

var posTick = 0;
var lastPills = 0;
audio.addEventListener('timeupdate', function(){
  paintProgress();
  if (S.sleepUntil){
    if (Date.now() >= S.sleepUntil){ S.sleepUntil = 0; S.sleepMin = 0; audio.pause(); paintPills(); toast('توقف مؤقت النوم'); return; }
    if (Date.now() - lastPills > 5000){ lastPills = Date.now(); paintPills(); }
  }
  if (S.miniClosed) return;
  var t = S.queue[S.qi];
  if (!t) return;
  if (Date.now() - posTick < 4000) return;
  posTick = Date.now();
  writeJSON('az.pos', { sec: t.section, i: S.qi, t: audio.currentTime || 0 });
  S.hasPos = true;
});
audio.addEventListener('durationchange', paintProgress);
audio.addEventListener('loadedmetadata', function(){
  clearTimeout(stallTimer);
  var dur = audio.duration || 0;
  if (S.pendingSeek > 2 && (!dur || dur > S.pendingSeek + 5)){
    try { audio.currentTime = S.pendingSeek; } catch(e){}
    if (S.seekToast) toast('أكمل من حيث توقفت');
  }
  S.pendingSeek = 0; S.seekToast = false;
  paintProgress(); paintMini();
});
audio.addEventListener('play', function(){ S.miniClosed = false; try { audio.playbackRate = S.rate; } catch(e){} paintPlay(); });
audio.addEventListener('pause', paintPlay);
audio.addEventListener('ended', function(){
  if (S.sleepAtEnd){ S.sleepAtEnd = false; paintPills(); toast('توقف عند نهاية السورة'); return; }
  if (S.repeat === 'one'){ audio.currentTime = 0; audio.play(); return; }
  nextTrack(true);
});
audio.addEventListener('error', function(){
  if (audio.src) toast('تعذّر تشغيل هذا الملف');
});


/* ---------- mini player, history, resume, share ---------- */
function trackFromKey(k){
  if (!k) return null;
  var p = String(k).split(':');
  var arr = S.bySection.get(Number(p[0])) || [];
  return arr[Number(p[1])] || null;
}
function pushHist(){
  var t = S.queue[S.qi]; if (!t) return;
  var k = keyOf(t);
  S.hist = [k].concat((S.hist || []).filter(function(x){ return x !== k; })).slice(0, 12);
  writeJSON('az.hist', S.hist);
}
function miniHTML(){
  var t = S.queue[S.qi]; if (!t) return '';
  var sec = S.secById.get(t.section);
  var playing = !audio.paused && !audio.ended;
  return '<div class="fixed bottom-0 inset-x-0 z-20 max-w-md mx-auto bg-light-surface border-t border-light-outline-variant/60 shadow-[0_-10px_24px_-16px_rgba(11,28,49,0.18)]">' +
    '<div class="relative">' +
      '<div class="absolute top-0 inset-x-0 h-[3px] bg-light-surface-container-high"><div id="miniBar" class="h-full bg-light-primary" style="width:0%"></div></div>' +
      '<div class="flex items-center gap-gutter-sm px-page-margin pt-gutter-md pb-[92px]">' +
        '<button type="button" data-miniplay aria-label="' + (playing ? 'إيقاف مؤقت' : 'تشغيل') + '" class="shrink-0 inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-primary text-light-on-primary active:scale-95 transition-transform duration-state-change">' +
          '<span id="miniIcon" class="material-symbols-outlined text-[22px]" style="font-variation-settings:\'FILL\' 1;">' + (playing ? 'pause' : 'play_arrow') + '</span></button>' +
        '<a href="#/player" class="flex-1 min-w-0 text-right">' +
          '<p class="truncate font-title text-title-md text-light-on-surface">' + esc(trackTitle(t)) + '</p>' +
          '<p class="truncate font-body text-label-sm text-light-on-surface-variant tabular-nums">' + esc(sec ? secLabel(sec) : '') + ' • <span id="miniTime">' + fmtDur(audio.currentTime || 0) + '</span></p>' +
        '</a>' +
        '<a href="#/player" aria-label="فتح المشغّل" class="shrink-0 inline-flex items-center justify-center w-9 h-9 rounded-full text-light-on-surface-variant hover:text-light-primary">' +
          '<span class="material-symbols-outlined text-[18px]">open_in_full</span></a>' +
        '<button type="button" data-miniclose aria-label="إغلاق المشغّل الصغير" class="shrink-0 inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-low text-light-on-surface ring-1 ring-light-outline-variant/70 active:scale-95 transition-transform duration-state-change">' +
          '<span class="material-symbols-outlined text-[22px]">close</span></button>' +
      '</div>' +
    '</div></div>';
}
/* the × on the mini player: stop, forget the position, and leave no bar on any screen */
function closeMini(){
  S.miniClosed = true;
  try { audio.pause(); } catch(e){}
  try { audio.currentTime = 0; } catch(e){}
  S.started = false;
  S.hasPos = false;
  S.pendingSeek = 0;
  S.seekToast = false;
  try { localStorage.removeItem('az.pos'); } catch(e){}
  try { localStorage.removeItem('az.last'); } catch(e){}
  miniKey = '';
  var root = document.getElementById('mini-root');
  if (root) root.innerHTML = '';
  document.body.classList.remove('mini-on');
  paintPlay();
}
var miniKey = '';
function paintMini(force){
  var root = document.getElementById('mini-root');
  if (!root) return;
  var t = S.queue[S.qi];
  var show = !!(t && S.route !== '/player' && (S.started || (audio.currentTime || 0) > 0 || S.hasPos));
  if (!show){
    if (root.innerHTML) root.innerHTML = '';
    miniKey = '';
    document.body.classList.remove('mini-on');
    return;
  }
  document.body.classList.add('mini-on');
  var k = keyOf(t);
  if (force || k !== miniKey){ root.innerHTML = miniHTML(); miniKey = k; }
  var dur = (audio.duration && isFinite(audio.duration) && audio.duration > 0) ? audio.duration : (t.seconds || 0);
  var cur = audio.currentTime || 0;
  var bar = document.getElementById('miniBar');
  if (bar) bar.style.width = (dur ? Math.min(100, (cur / dur) * 100) : 0).toFixed(2) + '%';
  var tm = document.getElementById('miniTime');
  if (tm) tm.textContent = fmtDur(cur);
  var ic = document.getElementById('miniIcon');
  var playing = !audio.paused && !audio.ended;
  if (ic) ic.textContent = playing ? 'pause' : 'play_arrow';
  var mb = root.querySelector('[data-miniplay]');
  if (mb) mb.setAttribute('aria-label', playing ? 'إيقاف مؤقت' : 'تشغيل');
}
function copyText(txt){
  if (navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(txt).then(function(){ toast('تم نسخ الرابط'); }, function(){ window.prompt('انسخ الرابط', txt); });
  } else {
    window.prompt('انسخ الرابط', txt);
  }
}
function shareCurrent(){
  var t = S.queue[S.qi]; if (!t) return;
  var sec = S.secById.get(t.section);
  var data = { title: trackTitle(t), text: (sec ? secTitle(sec) + ' — ' : '') + 'الشيخ محمد عبد العزيز', url: audioURL(t) };
  if (navigator.share){
    navigator.share(data).catch(function(){});
  } else {
    copyText(data.url);
  }
}
function saveCurrent(){
  var t = S.queue[S.qi]; if (!t) return;
  window.open(audioURL(t), '_blank', 'noopener');
  toast('افتح قائمة المشاركة واختر «حفظ في الملفات»');
}

document.addEventListener('click', function(e){
  var bk = e.target.closest('[data-back]');
  if (bk){
    e.preventDefault();
    if (window.history.length > 1) window.history.back();
    else location.hash = '#/';
    return;
  }
  var mc = e.target.closest('[data-miniclose]');
  if (mc){ e.preventDefault(); closeMini(); return; }
  var mp = e.target.closest('[data-miniplay]');
  if (mp){ e.preventDefault(); togglePlay(); return; }
  var sh = e.target.closest('[data-share]');
  if (sh){ e.preventDefault(); shareCurrent(); return; }
  var sf = e.target.closest('[data-savefile]');
  if (sf){ e.preventDefault(); saveCurrent(); return; }
});


/* ---------- downloads ---------- */
var DLCACHE = 'az-audio';
function dlDb(){
  return new Promise(function(res, rej){
    if (DLDB) return res(DLDB);
    var r = indexedDB.open('az-files', 1);
    r.onupgradeneeded = function(){ r.result.createObjectStore('files'); };
    r.onsuccess = function(){ DLDB = r.result; res(DLDB); };
    r.onerror = function(){ rej(r.error); };
  });
}
function dlPut(k, v){
  return dlDb().then(function(db){
    return new Promise(function(res, rej){
      var tx = db.transaction('files', 'readwrite');
      tx.objectStore('files').put(v, k);
      tx.oncomplete = function(){ res(true); };
      tx.onerror = function(){ rej(tx.error); };
    });
  });
}
function dlGet(k){
  return dlDb().then(function(db){
    return new Promise(function(res, rej){
      var tx = db.transaction('files', 'readonly');
      var rq = tx.objectStore('files').get(k);
      rq.onsuccess = function(){ res(rq.result || null); };
      rq.onerror = function(){ rej(rq.error); };
    });
  });
}
function dlDel(k){
  return dlDb().then(function(db){
    return new Promise(function(res, rej){
      var tx = db.transaction('files', 'readwrite');
      tx.objectStore('files').delete(k);
      tx.oncomplete = function(){ res(true); };
      tx.onerror = function(){ rej(tx.error); };
    });
  });
}
function dlKeys(){
  return dlDb().then(function(db){
    return new Promise(function(res, rej){
      var tx = db.transaction('files', 'readonly');
      var rq = tx.objectStore('files').getAllKeys();
      rq.onsuccess = function(){ res(rq.result || []); };
      rq.onerror = function(){ rej(rq.error); };
    });
  });
}
function paintDl(key){
  var nodes = document.querySelectorAll('[data-dl="' + key + '"]');
  for (var i = 0; i < nodes.length; i++){
    var b = nodes[i], st = S.dl[key] || { state: 'idle' };
    var ic = b.querySelector('.material-symbols-outlined');
    if (ic) ic.textContent = st.state === 'downloaded' ? 'download_done' : (st.state === 'downloading' ? 'progress_activity' : 'download');
    var lbl = st.state === 'downloaded' ? 'منزّل — اضغط للإزالة' : (st.state === 'downloading' ? 'جارٍ التنزيل ' + (st.pct || 0) + '٪' : 'تنزيل');
    b.setAttribute('aria-label', lbl); b.setAttribute('title', lbl);
    b.classList.toggle('text-light-primary', st.state === 'downloaded');
    b.classList.toggle('text-light-on-surface-variant', st.state !== 'downloaded');
  }
  var di = document.getElementById('dlIcon');
  if (di){
    var t = S.queue[S.qi];
    var st2 = t ? (S.dl[keyOf(t)] || { state: 'idle' }) : { state: 'idle' };
    di.textContent = st2.state === 'downloaded' ? 'download_done' : (st2.state === 'downloading' ? 'progress_activity' : 'download');
    var bd = document.getElementById('btnDl');
    if (bd){
      var l2 = st2.state === 'downloaded' ? 'منزّل — اضغط للإزالة' : (st2.state === 'downloading' ? 'جارٍ التنزيل ' + (st2.pct || 0) + '٪' : 'تنزيل التلاوة');
      bd.setAttribute('aria-label', l2); bd.setAttribute('title', l2);
    }
  }
}
function dlName(t){
  var p = String(t.ia || '').split('/');
  return p[p.length - 1] || 'track.mp3';
}
function dlSave(t, blob){
  var name = dlName(t);
  try {
    var file = new File([blob], name, { type: blob.type || 'audio/mpeg' });
    if (navigator.canShare && navigator.canShare({ files: [file] })){
      navigator.share({ files: [file], title: trackTitle(t) }).catch(function(){});
      return;
    }
  } catch(e){}
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url; a.download = name; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function(){ URL.revokeObjectURL(url); }, 120000);
}
function dlStart(t){
  var k = keyOf(t);
  var cur = S.dl[k];
  if (cur && cur.state === 'downloading') return;
  if (cur && cur.state === 'downloaded'){ dlRemove(t); return; }
  S.dl[k] = { state: 'downloading' };
  paintDl(k);
  var url = audioURL(t);
  if ((t.seconds || 0) > 2700){
    S.dl[k] = { state: 'idle' }; paintDl(k);
    window.open(url, '_blank', 'noopener');
    toast('ملف طويل (' + fmtDur(t.seconds) + ') — احفظه من قائمة المشاركة');
    return;
  }
  if (!window.caches){
    window.open(url, '_blank', 'noopener');
    S.dl[k] = { state: 'idle' }; paintDl(k);
    toast('احفظ الملف من قائمة المشاركة');
    return;
  }
  fetch(url, { mode: 'no-cors', credentials: 'omit' }).then(function(res){
    return caches.open(DLCACHE).then(function(c){ return c.put(url, res); });
  }).then(function(){
    S.dl[k] = { state: 'downloaded' };
    writeJSON('az.dl', Object.keys(S.dl).filter(function(x){ return S.dl[x] && S.dl[x].state === 'downloaded'; }));
    paintDl(k);
    toast('تم تنزيل التلاوة داخل التطبيق');
  }).catch(function(){
    S.dl[k] = { state: 'idle' }; paintDl(k);
    window.open(url, '_blank', 'noopener');
    toast('تعذّر التنزيل داخل التطبيق — احفظ الملف من قائمة المشاركة');
  });
}
function dlRemove(t){
  var k = keyOf(t);
  var url = audioURL(t);
  (window.caches ? caches.open(DLCACHE).then(function(c){ return c.delete(url); }) : Promise.resolve()).then(function(){
    delete S.dl[k];
    writeJSON('az.dl', Object.keys(S.dl).filter(function(x){ return S.dl[x] && S.dl[x].state === 'downloaded'; }));
    paintDl(k);
    toast('تم حذف التنزيل');
  }).catch(function(){
    delete S.dl[k]; paintDl(k);
  });
}
function dlTap(t){
  var k = keyOf(t);
  var st = S.dl[k] || { state: 'idle' };
  if (st.state === 'downloaded') { dlRemove(t); return; }
  dlStart(t);
}
function dlLoad(){
  try {
    (readJSON('az.dl', []) || []).forEach(function(k){ S.dl[k] = { state: 'downloaded' }; });
  } catch(e){}
  document.querySelectorAll('[data-dl]').forEach(function(b){ paintDl(b.getAttribute('data-dl')); });
  paintDl('');
}

document.addEventListener('click', function(e){
  var d = e.target.closest('[data-dl]');
  if (d){
    e.preventDefault(); e.stopPropagation();
    var k = d.getAttribute('data-dl'), p = k.split(':');
    var arr = S.bySection.get(Number(p[0])) || [];
    var t = arr[Number(p[1])];
    if (t) dlTap(t);
  }
}, true);

/* ---------- boot ---------- */
function boot(){
  loadData().then(function(d){
    prep(d);
    S.fav = readJSON('az.fav', []) || [];
    S.recent = readJSON('az.recent', ['المائدة', 'آل عمران', 'تهجد']) || [];
    S.hist = readJSON('az.hist', []) || [];
    var last = readJSON('az.last', null);
    if (last && S.secById.has(last.sec)){
      S.queue = (S.bySection.get(last.sec) || []).slice();
      S.qi = Math.min(Math.max(0, last.i || 0), Math.max(0, S.queue.length - 1));
    }
    if (!S.queue.length){
      var first = S.sections.filter(function(s){ return s.kind === 'khatma' && s.count > 1; })[0] || S.sections[0];
      S.queue = (S.bySection.get(first.id) || []).slice();
      S.qi = 0;
    }
    var savedPos = readJSON('az.pos', null);
    var ct = S.queue[S.qi];
    if (ct) audio.src = audioURL(ct);
    if (last) S.hasPos = true;
    if (savedPos && ct && savedPos.sec === ct.section && savedPos.i === S.qi && savedPos.t > 2){
      S.pendingSeek = savedPos.t;
      S.seekToast = false;
    }
    if (!location.hash) location.hash = '#/';
    renderRoute();
    dlLoad();
  }).catch(function(){
    document.getElementById('app').innerHTML =
      '<div class="min-h-[884px] flex flex-col items-center justify-center gap-gutter-md px-page-margin text-center">' +
      '<p class="font-headline text-headline-md text-light-primary">تعذّر تحميل المكتبة</p>' +
      '<p class="font-body text-body-md text-light-on-surface-variant">تحقّق من الاتصال ثم أعد المحاولة.</p>' +
      '<button type="button" onclick="location.reload()" class="px-gutter-xl py-gutter-md rounded-full bg-light-primary text-light-on-primary font-label text-label-lg">إعادة المحاولة</button></div>';
  });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();

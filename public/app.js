var cats={ps5:'PS5',ps4:'PS4',ps3:'PS3',android:'Android',ios:'iOS'};
var icons={ps5:'fa-brands fa-playstation',ps4:'fa-brands fa-playstation',ps3:'fa-brands fa-playstation',android:'fa-brands fa-android',ios:'fa-brands fa-apple'};
function lab(k){return '<i class="'+icons[k]+'"></i> '+cats[k]}
var tok=localStorage.getItem('t')||'', me={email:null,admin:false}, cat='ps5', games=[], mode='login', img='', timers=[], q='';

async function api(p,o){
  o=o||{};o.headers={'Content-Type':'application/json'};
  if(tok)o.headers.Authorization='Bearer '+tok;
  if(o.body&&typeof o.body!=='string')o.body=JSON.stringify(o.body);
  var r=await fetch('/api/'+p,o), j=await r.json().catch(function(){return{}});
  if(!r.ok)throw new Error(j.error||'Xəta baş verdi');
  return j;
}
function $(i){return document.getElementById(i)}
async function apiR(p){for(var i=0;i<4;i++){try{return await api(p)}catch(e){if(i===3)throw e;await new Promise(function(r){setTimeout(r,1500)})}}}
function norm(s){return String(s||'').toLowerCase().replace(/ı/g,'i').replace(/ə/g,'e').replace(/ö/g,'o').replace(/ü/g,'u').replace(/ş/g,'s').replace(/ç/g,'c').replace(/ğ/g,'g')}

function onSearch(){q=norm($('q').value.trim());$('qx').style.display=q?'block':'none';$('nav').className=q?'dim':'';drawGrid()}
function clearSearch(){$('q').value='';onSearch();$('q').focus()}

function drawNav(){
  var n=$('nav');n.innerHTML='';
  Object.keys(cats).forEach(function(k){
    var b=document.createElement('button');b.className='cat'+(k===cat?' on':'');b.innerHTML=lab(k);
    b.onclick=function(){cat=k;if(q)clearSearch();else{drawNav();drawGrid()}drawNav()};n.appendChild(b);
  });
}
function drawUser(){
  $('loginBtn').style.display=me.email?'none':'inline-block';
  $('user').style.display=me.email?'flex':'none';
  $('uname').textContent=me.email||'';
  $('plus').style.display=me.admin?'block':'none';
  if(typeof drawAds==='function')drawAds();
}
function drawGrid(){
  timers.forEach(clearInterval);timers=[];
  var g=$('grid');g.innerHTML='';
  var list=q?games.filter(function(x){return norm(x.title+' '+(x.descr||'')).indexOf(q)>-1})
            :games.filter(function(x){return x.cat===cat});
  $('title').innerHTML=q?('<i class="fa-solid fa-magnifying-glass"></i> Axtarış nəticəsi: '+list.length):lab(cat);
  if(!list.length){g.innerHTML='<div class="empty">'+(q?'Heç nə tapılmadı. Başqa söz yoxla.':'Bu kateqoriyada hələ oyun yoxdur.')+'</div>';return}
  list.forEach(function(x,i){
    var c=document.createElement('div');c.className='card';c.style.animationDelay=(i*0.05)+'s';
    if(x.img)c.style.backgroundImage='url("'+x.img+'")';
    var ov=document.createElement('div');ov.className='ov';
    var ch=document.createElement('span');ch.className='chip';ch.innerHTML=lab(x.cat);ov.appendChild(ch);
    var t=document.createElement('div');t.className='t';t.textContent=x.title;
    var d=document.createElement('div');d.className='d';d.textContent=x.descr||'';
    ov.appendChild(t);ov.appendChild(d);
    if((x.descr||'').length>110){d.className='d clamp';var mb=document.createElement('button');mb.className='more';mb.textContent='Daha çox';
      mb.onclick=function(){var o=d.classList.toggle('clamp');mb.textContent=o?'Daha çox':'Daha az'};ov.appendChild(mb)}
    var end=x.unlock_at?new Date(x.unlock_at).getTime():0, cd=null;
    if(end>Date.now()){cd=document.createElement('div');cd.className='cd';ov.appendChild(cd)}
    var a=document.createElement('a');a.target='_blank';a.rel='noopener';
    if(x.url){a.className='lk';a.textContent='Aç';a.href=x.url}
    else if(!me.email){a.className='lk lock';a.textContent='🔒 Giriş et';a.onclick=function(){openAuth('login')}}
    else{a.className='lk lock';a.textContent='⏳ Tezliklə'}
    ov.appendChild(a);
    if(me.admin){var del=document.createElement('button');del.className='nb red';del.textContent='Sil';
      del.onclick=async function(){if(!confirm('Silinsin?'))return;await api('games/'+x.id,{method:'DELETE'});load()};ov.appendChild(del)}
    c.appendChild(ov);g.appendChild(c);
    if(cd){
      var tick=function(){
        var s=Math.floor((end-Date.now())/1000);
        if(s<=0){load();return true}
        var h='';[['gün',86400],['saat',3600],['dəq',60],['san',1]].forEach(function(p){
          var v=Math.floor(s/p[1]);s-=v*p[1];h+='<div><b>'+(v<10?'0'+v:v)+'</b>'+p[0]+'</div>'});
        cd.innerHTML=h;return false;
      };
      tick();var id=setInterval(function(){if(tick())clearInterval(id)},1000);timers.push(id);
    }
  });
}
async function load(){
  try{games=await apiR('games');}catch(e){games=[]}
  drawGrid();
}

function openAuth(m){setMode(m);$('aerr').textContent='';$('auth').style.display='flex'}
function setMode(m){mode=m;$('tL').className=m==='login'?'on':'';$('tS').className=m==='signup'?'on':'';$('go').textContent=m==='login'?'Giriş et':'Qeydiyyatdan keç'}
async function submitAuth(){
  try{
    var r=await api(mode,{method:'POST',body:{email:$('em').value,password:$('pw').value}});
    tok=r.token;localStorage.setItem('t',tok);me={email:r.email,admin:r.admin};
    $('auth').style.display='none';drawUser();load();
  }catch(e){$('aerr').textContent=e.message}
}
function logout(){tok='';localStorage.removeItem('t');me={email:null,admin:false};drawUser();load()}

function openAdd(){
  var s=$('fc');s.innerHTML='';
  Object.keys(cats).forEach(function(k){var o=document.createElement('option');o.value=k;o.textContent=cats[k];if(k===cat)o.selected=true;s.appendChild(o)});
  ['ft','fd','fu','fa','ff'].forEach(function(i){$(i).value=''});
  img='';$('pv').style.display='none';$('ferr').textContent='';$('add').style.display='flex';
}
function pick(inp){
  var f=inp.files[0];if(!f)return;
  var im=new Image(),u=URL.createObjectURL(f);
  im.onload=function(){
    var w=Math.min(640,im.width),h=Math.round(im.height*w/im.width),cv=document.createElement('canvas');
    cv.width=w;cv.height=h;cv.getContext('2d').drawImage(im,0,0,w,h);
    var d=cv.toDataURL('image/webp',0.8);img=d.indexOf('data:image/webp')===0?d:cv.toDataURL('image/png');$('pv').src=img;$('pv').style.display='block';URL.revokeObjectURL(u);
  };
  im.src=u;
}
async function saveGame(){
  try{
    var a=$('fa').value;
    await api('games',{method:'POST',body:{cat:$('fc').value,title:$('ft').value.trim(),descr:$('fd').value.trim(),
      img:img,url:$('fu').value.trim(),unlock_at:a?new Date(a).toISOString():null}});
    $('add').style.display='none';cat=$('fc').value;if(q)clearSearch();drawNav();load();
  }catch(e){$('ferr').textContent=e.message}
}




var banners=[], adIdx=0, adTimer=null, bimg='';
async function loadBanners(){try{banners=await apiR('banners')}catch(e){banners=[]}drawAds()}
function fmtLeft(s){var d=Math.floor(s/86400);s-=d*86400;var h=Math.floor(s/3600);s-=h*3600;var m=Math.floor(s/60);s-=m*60;
  function p(n){return n<10?'0'+n:n}return (d>0?d+' gün ':'')+p(h)+':'+p(m)+':'+p(s)}
function drawAds(){
  clearInterval(adTimer);var box=$('ads');box.innerHTML='';adIdx=0;
  var list=banners.filter(function(b){return !b.end_at||new Date(b.end_at).getTime()>Date.now()});
  if(!list.length)return;
  var wrap=document.createElement('div');wrap.className='adwrap';
  var stage=document.createElement('div');stage.className='adstage';
  var dots=document.createElement('div');dots.className='addots';
  var n=0;
  function show(k){
    var as=stage.querySelectorAll('.ad'),ds=dots.children;
    as[adIdx].classList.remove('on');ds[adIdx].classList.remove('on');
    adIdx=(k+list.length)%list.length;
    as[adIdx].classList.add('on');ds[adIdx].classList.add('on');n=0;
  }
  list.forEach(function(b,i){
    var a=document.createElement('a');a.className='ad'+(i===0?' on':'');a.href=b.url;a.target='_blank';a.rel='noopener sponsored';
    var im=document.createElement('img');im.src=b.img;im.alt='Reklam';a.appendChild(im);
    var sh=document.createElement('span');sh.className='adsh';a.appendChild(sh);
    var tg=document.createElement('span');tg.className='adtag';tg.textContent='REKLAM';a.appendChild(tg);
    var go=document.createElement('span');go.className='adgo';go.textContent='Keç ›';a.appendChild(go);
    if(b.end_at){
      var c=document.createElement('div');c.className='adcd';c.dataset.end=new Date(b.end_at).getTime();
      c.innerHTML='<i class="adl">Bitməsinə</i><div class="adbx"></div>';a.appendChild(c);
    }
    if(me.admin){var x=document.createElement('button');x.className='adx';x.textContent='Sil';
      x.onclick=async function(e){e.preventDefault();e.stopPropagation();if(!confirm('Reklam silinsin?'))return;await api('banners/'+b.id,{method:'DELETE'});loadBanners()};a.appendChild(x)}
    stage.appendChild(a);
    var d=document.createElement('button');d.className='addot'+(i===0?' on':'');d.setAttribute('aria-label','Reklam '+(i+1));
    d.onclick=function(){show(i)};dots.appendChild(d);
  });
  if(list.length>1)stage.appendChild(dots);
  wrap.appendChild(stage);box.appendChild(wrap);
  var sx=0;
  stage.addEventListener('touchstart',function(e){sx=e.touches[0].clientX},{passive:true});
  stage.addEventListener('touchend',function(e){var dx=e.changedTouches[0].clientX-sx;if(list.length>1&&Math.abs(dx)>45)show(adIdx+(dx<0?1:-1))},{passive:true});
  function tick(){
    n++;
    if(list.length>1&&n>=6)show(adIdx+1);
    var expired=false;
    stage.querySelectorAll('.adcd').forEach(function(c){
      var s=Math.floor((Number(c.dataset.end)-Date.now())/1000);
      if(s<=0){expired=true;return}
      var h='';[['gün',86400],['saat',3600],['dəq',60],['san',1]].forEach(function(p){
        var v=Math.floor(s/p[1]);s-=v*p[1];h+='<div><b>'+(v<10?'0'+v:v)+'</b>'+p[0]+'</div>'});
      c.querySelector('.adbx').innerHTML=h;
    });
    if(expired){clearInterval(adTimer);drawAds()}
  }
  tick();n=0;adTimer=setInterval(tick,1000);
}
function openChoose(){$('choose').style.display='flex'}
function openBanner(){['bu','be','bf'].forEach(function(i){$(i).value=''});bimg='';$('bpv').style.display='none';$('berr').textContent='';$('adForm').style.display='flex'}
function pickBanner(inp){
  var f=inp.files[0];if(!f)return;
  var im=new Image(),u=URL.createObjectURL(f);
  im.onload=function(){
    var w=Math.min(1000,im.width),h=Math.round(im.height*w/im.width),cv=document.createElement('canvas');
    cv.width=w;cv.height=h;cv.getContext('2d').drawImage(im,0,0,w,h);
    var d=cv.toDataURL('image/webp',0.8);bimg=d.indexOf('data:image/webp')===0?d:cv.toDataURL('image/png');
    $('bpv').src=bimg;$('bpv').style.display='block';URL.revokeObjectURL(u);
  };
  im.src=u;
}
async function saveBanner(){
  try{
    var e=$('be').value;
    await api('banners',{method:'POST',body:{img:bimg,url:$('bu').value.trim(),end_at:e?new Date(e).toISOString():null}});
    $('adForm').style.display='none';loadBanners();
  }catch(er){$('berr').textContent=er.message}
}
(async function(){
  try{
  drawNav();
  if(tok){try{me=await api('me')}catch(e){tok='';localStorage.removeItem('t')}}
  drawUser();load();loadBanners();
  }catch(e){var g=document.getElementById('grid');if(g)g.innerHTML='<div class="empty">Xəta: '+String(e&&e.message||e)+'</div>'}
})();

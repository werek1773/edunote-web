// Reszta strony: kos zjada reklamę, ściąga, rozmowa z podcastu, paragon, fiszki i zadanie na nowych liczbach.
(async()=>{
const $=s=>document.querySelector(s),$$=(s,e=document)=>[...e.querySelectorAll(s)],{mix,cz,ogr,wy,we,wewy,szum,ust}=F;
for(const s of $$('svg[data-r]')){const d=(window.RYSUNKI||{})[s.dataset.r];s.setAttribute('viewBox','0 0 600 440');s.setAttribute('aria-hidden','true');if(d)s.innerHTML=d.map(([k,p])=>`<path fill="${k}" fill-rule="evenodd" d="${p}"/>`).join('')}
await Promise.all([document.fonts.load('800 50px Archivo'),document.fonts.load('330 50px Archivo','ł'),F.kosGotowy()]);

// ---------- kos zjada reklamową gadkę, zostaje jedno zdanie ----------
// Słowa z gwiazdką zostają. Przecinek po „i” jest osobnym okruszkiem do zjedzenia, a kropka pojawia się dopiero na końcu.
const TXT='W dobie cyfryzacji *1EduNote* to innowacyjna, kompleksowa platforma, która holistycznie *2słucha* *3zajęć* *4i*, wykorzystując potencjał sztucznej inteligencji, *5od_razu* *6robi* *7z_nich* *8notatki* skrojone na miarę potrzeb współczesnego studenta.';
const sek=$('#o-edunote'),mur=$('#rekm'),sr=$('.rek-sr');
const SL=TXT.split(' ').flatMap((s,i)=>{const m=s.match(/^\*(\d)(.+?)\*(,?)$/);if(!m)return[{i,t:s}];
 const o=[{i,k:m[1],t:m[2].replace('_','\u00a0')}];if(m[3])o.push({i:i+.5,t:',',przy:1});if(m[1]==='8')o.push({i:i+.5,t:'.',k:'kr',przy:1});return o});
mur.innerHTML=SL.map((o,n)=>`${n&&!o.przy?' ':''}<span data-i="${o.i}">${o.k==='kr'?'':o.t}</span>`).join('');
for(const o of SL){o.el=document.createElement('i');o.el.className='t';o.el.textContent=o.t;sr.append(o.el)}
const waga=(o,w)=>{w=Math.round(w/10)*10;if(o.fw!==w){o.fw=w;o.el.style.fontWeight=w}};
const kos=new F.Kos($('#kos4'),300,'schowany');kos.y.v=1000;let B,kw,kx,ky,SR,SR0={x:0,y:0};
function zmierz(){B=sek.clientWidth;SR=sr.getBoundingClientRect();const po=e=>{const r=e.getBoundingClientRect(),f=parseFloat(getComputedStyle(e).fontSize);return{x:r.left-SR.left,y:r.top-SR.top+(r.height-f*1.02)/2,s:f/100}};
 const mi=new Map($$('span',mur).map(e=>[e.dataset.i,e]));
 for(const o of SL)waga(o,330);for(const o of SL)o.w=o.el.offsetWidth;
 // pogrubione słowo ma zająć tyle miejsca co cienkie: dostaje trochę mniejszą skalę
 for(const o of SL)if(o.k)waga(o,700);for(const o of SL)if(o.k)o.gr=Math.min(1,o.w*1.015/Math.max(1,o.el.offsetWidth));
 const nk=po(mi.get(String(SL.find(o=>o.k==='8').i)));
 for(const o of SL){o.a=o.k==='kr'?{...nk}:po(mi.get(String(o.i)));if(o.k)o.b=po($(`#rekp [data-k="${o.k}"]`))}
 kw=B<760?250:Math.min(440,sek.clientHeight*.52);kos.rozmiar(kw);kx=B/2-kw/2;ky=sek.clientHeight-34-F.Kos.brzeg(kw);Object.assign($('#kos4box').style,{left:kx+'px',top:ky+'px',bottom:'auto'});
 const a=sek.getBoundingClientRect();SR0={x:SR.left-a.left,y:SR.top-a.top};ost=-1}
let t=0,graj=false,ost=-1;const KON=4.4;
function reklama(t){const px=kx+(740/1410)*kw-SR0.x,py=ky+(842/1410)*kw-SR0.y,max=Math.hypot(B,sek.clientHeight)*.6;
 for(const o of SL){let x=o.a.x,y=o.a.y,s=o.a.s,r=0,op=1,fw=330;
  if(!o.k){const w=o.w*s,cx=x+w/2,cy=y+50*s,d=Math.hypot(cx-px,cy-py),a=1.35+1.25*ogr(d/max)+szum(o.i*3.1)*.2,u=cz(t,a,a+.5);if(u>0){const e=Math.pow(u,2.1),k=Math.atan2(py-cy,px-cx),b=Math.sin(Math.PI*e)*(szum(o.i*7.7)-.5)*Math.min(190,d*.5),z=mix(1,.14,Math.pow(e,1.3));s*=z;r=(szum(o.i*5.3)-.5)*70*e;x=mix(cx,px,e)-Math.sin(k)*b-w/2*z;y=mix(cy,py,e)+Math.cos(k)*b-50*s;op=u>=1?0:1}}
  else{const nr=o.k==='kr'?8:+o.k,g=cz(t,1.4,1.9),v=wewy(cz(t,2.75+.05*nr,3.5+.05*nr));q=mix(1,o.gr,g);fw=mix(mix(330,700,g),800,v);x=mix(o.a.x,o.b.x,v);y=mix(o.a.y+84*o.a.s*(1-q),o.b.y,v)-Math.sin(Math.PI*v)*14;s=mix(o.a.s*q,o.b.s,v);if(o.k==='kr'){op=cz(t,3.75,3.95);x=o.b.x;y=o.b.y;s=o.b.s}}
  waga(o,fw);ust(o.el,`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${s.toFixed(4)}) rotate(${r.toFixed(1)}deg)`,op)}
 $('#rekn').style.opacity=t>3.9?1:0}
zmierz();
let szB=innerWidth,wyB=innerHeight;addEventListener('resize',()=>{if(innerWidth===szB&&Math.abs(innerHeight-wyB)<140)return;szB=innerWidth;wyB=innerHeight;zmierz()});
function krokReklamy(dt){const r=sek.getBoundingClientRect(),H=innerHeight;if(!graj&&r.top<H*.45&&r.bottom>H*.3)graj=true;if(r.top>H*1.1){graj=false;t=0}
 if(F.spokoj)t=KON;else if(graj)t=Math.min(KON,t+dt/1000);if(t!==ost){reklama(t);ost=t}
 const m=t<1||t>4.1?'schowany':t<1.35?'ciekawy':t<2.9?'je':'cieszy';if(kos.mina!==m)kos.zmien(m);if(m==='je'){const n=Math.floor(t/.19);if(n!==krokReklamy.n){krokReklamy.n=n;kos.y.s+=260;kos.tilt.s+=(n%2?1:-1)*46;kos.str.s-=1.6}}
 if(r.bottom>-50&&r.top<H+50&&(m!=='schowany'||kos.y.v<950))kos.krok(dt)}

// ---------- rozmowa: zdanie na wysokości oczu świeci, pasek odcinka idzie razem z nim ----------
const Z=$$('#rozm p'),PAS=$$('#podo i');let swieci=-1;const CALY=217,OD=64;
const zegar=s=>Math.floor(s/60)+':'+String(Math.round(s)%60).padStart(2,'0');
function rozmowa(){const r=$('#rozm').getBoundingClientRect();if(r.top>innerHeight||r.bottom<0)return;
 // środek ekranu wybiera zdanie: to, którego środek jest najbliżej
 const oko=innerHeight*.46;let n=0,m=1e9;Z.forEach((z,i)=>{const q=z.getBoundingClientRect(),d=Math.abs((q.top+q.bottom)/2-oko);if(d<m){m=d;n=i}});
 if(n!==swieci){swieci=n;Z.forEach((z,i)=>z.classList.toggle('te',i===n));const s=OD+n*6;$('#podl').textContent=zegar(s);$('#podp').textContent='−'+zegar(CALY-s);PAS.forEach((e,i)=>e.style.setProperty('--p',ogr((s/CALY-i/PAS.length)*PAS.length)))}}

// ---------- paragon wychodzi z drukarki ----------
const par=$('#par'),park=$('#park');let pd=-1;
function paragon(){const r=par.getBoundingClientRect();if(r.top>innerHeight*1.2||r.bottom<-200)return;const c=F.spokoj?1:F.tusz(cz(innerHeight-r.top,innerHeight*.14,innerHeight*.74),26);if(c!==pd){pd=c;park.style.setProperty('--d',c)}}
const wid=new IntersectionObserver(e=>e.forEach(x=>{if(x.isIntersecting){x.target.classList.add('wid');wid.unobserve(x.target)}}),{threshold:.35});wid.observe($('.sc-wz'));

// ---------- nowe liczby ----------
const L=[7,2,9,5,8],POS=[2,0,4,1,3],kl=$('#konl'),sk=$('#koniec'),konk=$('#konk'),SZ=17.6;
kl.innerHTML='<canvas aria-hidden="true"></canvas>'+L.map(v=>`<button aria-label="${v}">${v}</button>`).join('');const PR=$$('button',kl),kos5=new F.Kos(kl.firstElementChild,150,'schowany');kos5.y.v=1000;
// klamra pod dwiema liczbami: liczona w pikselach, żeby kreska miała wszędzie tę samą grubość
const klamra=(a,b,h)=>{const m=(a+b)/2,r=h*.46;return`M${a} 3Q${a} ${r} ${a+r} ${r}L${m-r} ${r}Q${m} ${r} ${m} ${h-3}Q${m} ${r} ${m+r} ${r}L${b-r} ${r}Q${b} ${r} ${b} 3`};
const ulozK=()=>{const w=kl.clientWidth,b=w*SZ/100,q=Math.min(190,b*1.5);kos5.rozmiar(q);Object.assign(kl.firstElementChild.style,{left:w/2-q/2+'px',top:-F.Kos.brzeg(q)+8+'px'});
 const h=konk.clientHeight||30,d=(100-SZ)/400,k2=w*(d+SZ/100);konk.setAttribute('viewBox',`0 0 ${w} ${h}`);konk.innerHTML=[klamra(3,k2-3,h),klamra(w-k2+3,w-3,h)].map(p=>`<path pathLength="1" d="${p}"/>`).join('')};ulozK();addEventListener('resize',ulozK);
let uloz=false;const stoi=()=>PR.forEach((b,i)=>{const j=uloz?POS[i]:i;b.style.transform=`translateX(${(j*(100-SZ)/4/SZ*100).toFixed(2)}%)${uloz&&b.classList.contains('ok')?' scale(1.13)':''}`});stoi();
PR.forEach((b,i)=>b.onclick=()=>{if(L[i]===7){uloz=true;b.classList.add('ok');sk.classList.add('dobrze');PR.forEach(x=>x.disabled=true);$('#kono').textContent='Po dwie liczby z każdej strony.';stoi();setTimeout(()=>kos5.zmien('cieszy'),F.reczny?0:520);if(!F.reczny)setTimeout(()=>kos5.zmien('schowany'),2600)}
 else{uloz=true;stoi();b.classList.add('nie');setTimeout(()=>b.classList.remove('nie'),900);$('#kono').textContent='Już stoją po kolei. Która jest w środku?'}});

// ---------- góra strony: po filmie na białym, znika przy przewijaniu w dół ----------
let yp=scrollY;const gora=$('#gora');
function belka(){const f=$('#film').getBoundingClientRect(),po=f.bottom<70,d=scrollY-yp;if(Math.abs(d)>4){gora.classList.toggle('ukryj',po&&d>0);yp=scrollY}gora.classList.toggle('pap',po)}
F.petla((n,dt)=>{krokReklamy(dt);rozmowa();paragon();belka();if(kos5.mina!=='schowany'||kos5.y.v<950)kos5.krok(dt)});

// ---------- gotowa prośba i kopiowanie ----------
const PROSBA='Dzień dobry,\n\nczy możemy nagrywać Pani/Pana wykłady z [przedmiot], żeby się z nich uczyć? Nagrywa jedna osoba z roku na swoim '+(document.documentElement.dataset.iphone?'telefonie, ':'')+'tablecie albo komputerze, a dźwięk znika, gdy tylko aplikacja EduNote zamieni go na tekst. Z tego tekstu AI robi notatkę i fiszki (do modelu AI w chmurze trafia tekst oraz zdjęcia i pliki, które do niego dodamy, a dźwięk nigdy). Notatki udostępniamy tylko naszemu rokowi przez link, nigdzie ich nie publikujemy, a link przestaje działać po sesji poprawkowej. Nagrania ani pełnego zapisu wykładu nikomu nie przekazujemy. Jeśli jakiejś części zajęć nie chce Pani/Pan nagrywać, oczywiście jej nie nagramy.\n\nZ wyrazami szacunku\n[imię i nazwisko], [kierunek, rok]';
const dl=document.createElement('dialog');dl.id='prosba';dl.innerHTML='<h3 class="d">Prośba do prowadzącego</h3><p>Uzupełnij przedmiot i&nbsp;podpis, a&nbsp;potem wyślij z&nbsp;poczty uczelnianej albo zapytaj po zajęciach.</p><textarea aria-label="Treść prośby"></textarea><div><button class="klawisz maly2" id="prk" autofocus>Kopiuj prośbę</button><button class="lnk" id="prz">Zamknij</button></div>';document.body.append(dl);dl.querySelector('textarea').value=PROSBA;
const kopia=(b,t)=>{const s=b.dataset.tx||(b.dataset.tx=b.textContent);navigator.clipboard?.writeText(t).catch(()=>{});b.textContent='Skopiowano';clearTimeout(b.zeg);b.zeg=setTimeout(()=>b.textContent=s,1600)};
$('#prk').onclick=e=>kopia(e.target,dl.querySelector('textarea').value);$('#prz').onclick=()=>dl.close();dl.onclick=e=>{if(e.target===dl)dl.close()};$$('[data-ask=lecturer]').forEach(b=>b.onclick=()=>{dl.showModal();dl.querySelector('textarea').scrollTop=0});
$('#kopiuj').onclick=e=>kopia(e.target,'Ściąga z EduNote\nwykład − „proszę państwa” = notatka\n1 osoba notuje = cały rok czyta\nnotatka : dni do kolokwium = ile na dziś\nhttps://edunote.pl');
addEventListener('hashchange',()=>{if(location.hash==='#zasady')$('#zasady').open=true});
window.reklamaOd=()=>{t=0;graj=true;kos.mina='schowany';kos.y.v=1000};window.reszta=true;
})();

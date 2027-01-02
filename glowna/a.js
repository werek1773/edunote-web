// Propozycja A. Czas wstępu (t, sekundy) gra sam, dalej prowadzi palec (P). Każde słowo jest jednym elementem od pierwszej do ostatniej sceny.
(async()=>{
const $=s=>document.querySelector(s),$$=(s,e=document)=>[...e.querySelectorAll(s)],{mix,cz,ogr,gl,wy,we,wewy,spr,szum}=F,Q=new URLSearchParams(location.search);
const MOWA=[['m','Mediana'],['',',',1],['','proszę'],['','państwa,'],['','to'],['','taka'],['','wartość,'],['','która'],['d','dzieli'],['',',',1],['','uwaga,'],['u','uporządkowane'],['n','dane'],['','dokładnie'],['p','na'],['l','pół'],['','.',1],['','I'],['','to'],['','będzie'],['k1','na'],['k2','kolokwium'],['','.',1]];
const PRZED='Dobrze, proszę państwa, zaczynamy, proszę jeszcze zamknąć drzwi. Na czym myśmy skończyli? Na średniej, tak. No więc średnia, jak państwo wiedzą, bywa zdradliwa. Proszę sobie wyobrazić: do baru wchodzi milioner i nagle, średnio, wszyscy w barze są bogaci. A nikomu, że tak powiem, nic nie przybyło. I teraz uwaga.'.split(' ');
const PO='Tak, słucham? Nie, slajdów nie wyślę. To znaczy zobaczymy. No dobrze, idziemy dalej, bo czas nam ucieka, a przed nami jeszcze wariancja, odchylenie i, jak zdążymy, kwartyle. Ktoś z tyłu nie widzi? To proszę się przesiąść.'.split(' ');
const DOD=[['co','Co'],['py','?'],['q1','Co było'],['q2','na wykładzie?']],TUSZ='#4A3103';
// mur: cały wykład jednym akapitem, z niego biorą się miejsca słów
$('#murp').innerHTML=PRZED.map((w,i)=>`<span data-w="a${i}">${w}</span>`).join(' ')+' '+MOWA.map(([id,t,z],i)=>`${z||!i?'':' '}<span data-w="${id||'x'+i}">${t}</span>`).join('')+' '+PO.map((w,i)=>`<span data-w="b${i}">${w}</span>`).join(' ');
$$('[data-ink]').forEach((e,i)=>e.dataset.i=i);
for(const[i,v]of[3,5,8,12,40].entries())$('#kropki').insertAdjacentHTML('beforeend',`<g data-ink><circle cx="${18+v*10}" cy="131" r="11"/><text x="${18+v*10}" y="168" text-anchor="middle" stroke="none" ${v===8?'dy="22"':''}>${v}</text></g>`);
const AR=$('#ark'),PR=$('#ark2');
$('#bary').innerHTML=Array.from({length:44},(_,i)=>`<rect x="${13+i*10.2}" y="72" width="5" height="118" rx="2.5" fill="#4A3103" style="transform-box:fill-box;transform-origin:50% 50%;opacity:0"/>`).join('');
await Promise.all([document.fonts.load('800 50px Archivo'),document.fonts.load('900 50px Archivo','ł'),document.fonts.load('400 20px Serif4'),F.kosGotowy()]);

const T={},W=$('#slowa'),SC=$('#sciana');
for(const[i,[id,t,z]]of MOWA.entries()){const k=id||'x'+i;T[k]={k,i,t,z,zost:!!id}}for(const[k,t]of DOD)T[k]={k,i:-1,t};
for(const o of Object.values(T)){o.el=document.createElement('i');o.el.className='t';o.el.textContent=o.t;W.append(o.el)}
const SL=MOWA.map(([id],i)=>T[id||'x'+i]),ZO=SL.filter(o=>o.zost);
const WW=[...PRZED.map((t,i)=>['a'+i,t]),...PO.map((t,i)=>['b'+i,t])].map(([k,t])=>{const el=document.createElement('i');el.className='w';el.textContent=t;SC.append(el);return{k,t,el}});

let H,B,ZAP=0,tel,nis,pion,U={},R={},EP=.86,S,zap=0,kw=300,kx=0,ky=0,kw2=500,E0=.72,EN=.365,EK=.5,ED=.28,mw=1440,ms=1,AT=112,AU;
const kos=new F.Kos($('#kos'),300,'schowany');kos.y.v=1000;
const kos3=new F.Kos($('#kos3'),300,'spi'),czapka3=new Czapka($('#czapka3'),kos3);for(let i=0;i<240;i++)kos3.jeden();
const kos2=new F.Kos($('#kos2'),300,'schowany');kos2.y.v=1000;const czapka=new Czapka($('#czapka'),kos2);
F.miny.je={...F.miny.ciekawy,tilt:-5,y:-34,lx:-10,ly:-26,beak:1};

// ---------- pomiar: gdzie słowo stoi w każdej scenie ----------
function zmierz(){const sc=$('#kadr'),mini=()=>tel&&H<600;B=sc.clientWidth;H=$('#mh').offsetHeight;ZAP=sc.clientHeight-H;tel=B<760;nis=tel&&H<740;sc.classList.toggle('nis',nis);sc.classList.toggle('mini',mini());
 E0=mini()?.56:nis?.61:tel?.65:.72;EN=mini()?.285:nis?.29:tel?.33:.365;EK=mini()?.42:nis?.455:tel?.52:.5;sc.classList.add('mierz');
 const sb=sc.getBoundingClientRect(),m=(box,n)=>{const o=U[n]={};for(const e of $$('[data-w]',$(box))){const r=e.getBoundingClientRect(),f=parseFloat(getComputedStyle(e).fontSize);o[e.dataset.w]={x:r.left-sb.left,y:r.top-sb.top+(r.height-f*1.02)/2,s:f/100,w:800,st:125,o:1,r:0}}};
 m('#otw','otw');m('#maly','maly');m('#kar','kar');m('#nota','nota');m('#pyt','pyt');m('#odp3','klu');
 // mur wypełnia niebo nad kartką: wielkość pisma dobrana do okna
 {const p=$('#murp'),gora=$('#mur').offsetTop,max=H*E0-gora-(tel?6:14);let a=9,b=90;for(let i=0;i<12;i++){const f=(a+b)/2;p.style.fontSize=f+'px';p.offsetHeight>max?b=f:a=f}p.style.fontSize=a+'px';m('#mur','mur');
  for(const k in U.mur)Object.assign(U.mur[k],{w:330,st:72});for(const o of ZO)U.mur[o.k].w=800
  for(const o of WW){const u=U.mur[o.k];o.x=u.x;o.y=u.y;o.el.style.cssText=`font-size:${a}px;left:${u.x}px;top:${u.y}px`;o.sw=o.el.offsetWidth;o.sh=a*1.02}}
 const r0=e=>{const r=$(e).getBoundingClientRect();return{x:r.left-sb.left,y:r.top-sb.top,w:r.width,h:r.height}};U.zlA=r0('#zlA');U.zlB=r0('#zlB');
 {const z=$('#zloto');z.style.transform='none';const b=z.getBoundingClientRect();m('#zloto','zl');for(const k of['k1','k2']){U.zl[k].x-=b.left-sb.left;U.zl[k].y-=b.top-sb.top}U.zlw=b.width}
 for(const a of $$('.ak2')){const p=a.firstElementChild,r=document.createRange();r.selectNodeContents(p);const L=[],b=a.getBoundingClientRect();for(const q of r.getClientRects()){const l=L.find(x=>Math.abs(x.t-q.top)<6);l?l.w=Math.max(l.w,q.right-b.left):L.push({t:q.top,w:q.right-b.left,h:q.height})}
  $$('.kr',a).forEach(x=>x.remove());for(const l of L)a.insertAdjacentHTML('beforeend',`<i class="kr" style="top:${l.t-b.top+l.h*.24}px;width:${l.w}px"></i>`)}
 // arkusze: najpierw próbne na całą scenę, potem oba razem (szeroko obok siebie, w pionie jeden pod drugim)
 pion=tel||H/B>.85;{AT=tel?(nis?70:108):H*(H<740?.11:.125);const f=nis?15.5:tel?16:pion?19:Math.min(1000,B-32)/58.2,w=pion?B-(tel?20:36):f*58.2,ht=pion?Math.max(w*1.414,H-AT+20+ZAP):f*82.3;
  for(const a of[AR,PR])Object.assign(a.style,{fontSize:f+'px',width:w+'px',marginLeft:-w/2+'px',height:ht+'px'});
  if(pion){const t=$('#ark h2'),y=AT+t.offsetTop+t.offsetHeight+(tel?9:22);AU={m0:{x:0,y:AT,s:1},m1:{x:0,y:AT,s:1},m2:{x:0,y:AT,s:1},r0:{x:0,y:H+ZAP+30,s:1},r1:{x:0,y,s:1},r2:{x:0,y:AT,s:1}}}
  else{const g=Math.max(24,B*.026),w1=Math.min((B-g*3)/2,w*.86),s=w1/w,x=(w1+g)/2,y=Math.max(84,AT*.86);AU={m0:{x:0,y:AT,s:1},m1:{x:-x,y,s},m2:{x:-B/2-w1,y,s},r0:{x:B/2+w1*.62,y,s},r1:{x,y,s},r2:{x:0,y:AT,s:1}}}}
 // ostatnie ujęcie: gdzie staną urządzenia
 $('#telf').classList.toggle('krotki',pion);m('#telf','pak');semZmierz(B,H,pion,R.cel={x:0,y:0,w:B});m('#sem .kk:first-child .kt','sem');
 {const pk=r0('#pak'),g=pk.y+pk.h+(tel?20:H*.035),d=H-(tel?30:Math.max(50,H*.07)),wys=d-g,ust2=(n,x,y,w,h,pr,z,r)=>{R[n]={x,y,w,h};const u=$(n==='tel'?'#telf':'#pad'),ek=u.querySelector('.ek'),s=w/pr;Object.assign(u.style,{width:w+'px',height:h+'px'});u.style.setProperty('--r',r+'px');u.style.setProperty('--wy',h+'px');u.style.setProperty('--sz',w+'px');u.style.setProperty('--z',z*s+r+'px');Object.assign(ek.style,{transform:`scale(${s})`,height:h/s+'px',borderRadius:z+'px'});return s};
  let sT,kw3,ky3;$('#pad').classList.toggle('lap',pion);$('#telf').classList.toggle('krotki',pion);$('#semw').classList.toggle('tl',pion);
  if(!pion){// Mac pośrodku, iPad z lewej, iPhone z prawej
   const w=Math.min(B*.57,(wys-18)*B/H),h=w*H/B,hT=h*.9,wT=hT*393/852,hP=h*.82,wP=hP*.72,x=(B-(wP*.86+w+wT*.68))/2+wP*.86;R.cel={x,y:d-h-18,w};
   sT=ust2('tel',x+w-wT*.32,d-hT+14,wT,hT,393,54,9);ust2('pad',x-wP*.86,d-hP+6,wP,hP,620,34,9);kw3=430;ky3=hP/(wP/620)*.6}
  else{// telefon: Mac z tyłu, przed nim iPhone z zeszytami i iPad z notatką
   const m=Math.min(wys*.5,B*.9/1.6),cz1=Math.max(tel?56:0,Math.min(B*.36,B*1.96-H)),w=Math.min(wys*.82*B/(H+cz1),B*.46),h=w*H/B,wT=B*(tel?.49:.42),hT=Math.min(wT*1.38,wys*.6);R.cel={x:B*.065,y:d-h,w};$('#semw').style.setProperty('--cz',cz1+'px');{const c=$('#czolo'),k=B/393;c.querySelector('.stan').style.cssText=`transform:scale(${k});transform-origin:0 0;width:393px;right:auto`;c.querySelector('.wyspa').style.cssText=`transform:scale(${k});transform-origin:50% 0;top:${11*k}px`}
   sT=ust2('tel',B*.945-wT,d-hT,wT,hT,393,26,tel?6:11);ust2('pad',(B-m*1.6)/2,g,m*1.6,m,960,18,tel?5:9);kw3=520;ky3=600*.66}
  $('#semw').style.setProperty('--r',(pion?(tel?4.6:10):11)/(R.cel.w/B)+'px');
  for(const k in U.pak){const q=U.pak[k];q.x=R.tel.x+q.x*sT;q.y=R.tel.y+q.y*sT;q.s*=sT}
  kos3.rozmiar(kw3);czapka3.rozmiar(kw3);for(const c of['#kos3','#czapka3']){const e=$(c);e.style.marginLeft=((pion?960:620)-kw3)/2+'px';e.style.marginTop=ky3-F.Kos.brzeg(kw3)+'px'}kos3.rysuj();czapka3.rysuj();
  semZmierz(B,H,pion,R.cel);EP=(d-(tel?H*.05:H*.062))/H}
 sc.classList.remove('mierz');
 S=tel?B*.2:Math.min(H*.25,B*.15);for(const o of SL){o.sz=[0,.5,1].map(q=>{waga(o,260+540*q,62+63*q);return o.el.offsetWidth*S/100});o.max=1;const lim=B*(tel?.9:.94);if(!tel&&o.sz[2]>lim)o.max=ogr((lim-o.sz[0])/(o.sz[2]-o.sz[0]),.2,1);waga(o,330,72);o.mw=o.el.offsetWidth;if(o.zost){waga(o,700);U.mur[o.k].gr=Math.min(1,o.mw*1.015/o.el.offsetWidth)}waga(o,800)}
 const k=Math.min(2,devicePixelRatio||1),c=$('#fala');c.width=B*k;c.height=c.clientHeight*k;c.k=k;
 kw=tel?206:Math.min(330,H*.35);kos.rozmiar(kw);kx=(tel?B*.56:B*.5)-kw/2;const hk=kos.cv.height/kos.k;ky=H*E0-F.Kos.brzeg(kw);Object.assign($('#kosbox').style,{left:kx+'px',top:ky+'px'});
 kw2=mini()?Math.min(B*.6,H*.37):nis?Math.min(B*.8,H*.4):tel?Math.min(B*.9,H*.44):Math.min(620,H*.66);kos2.rozmiar(kw2);czapka.rozmiar(kw2);Object.assign($('#kos2box').style,{left:(B-kw2)/2+'px',top:H*EK-F.Kos.brzeg(kw2)+'px'});
 mw=tel?B*1.4:B*1.02;$('#miasto').style.width=mw+'px';
 // w niskim oknie miasto wchodzi głębiej za kartkę (najwyżej o 20% swojej wysokości), żeby palmy nie sięgały logo
 {const w=mw*.4124;zap=tel?0:w*ogr((.96*w-E0*H+68)/w,0,.2)}
 {const p=$('#przel'),w=p.offsetWidth;Object.assign(p.style,tel?{left:(B-w)/2+'px',top:H-62+'px'}:{left:B-Math.max(20,(B-Math.min(1180,B-2*Math.max(20,B*.05)))/2)-w+'px',top:H*E0+ogr(H*.034,20,34)+1+'px'});przelacz()}
}
// krój ma tylko oś grubości; pogrubione słowo w murze mieści się na swoim miejscu dzięki skali (gr), a linia pisma zostaje
function waga(o,w){w=Math.round(w/10)*10;if(o.fw!==w){o.fw=w;o.el.style.fontWeight=w}}
const szer=(o,q)=>q<.5?mix(o.sz[0],o.sz[1],q*2):mix(o.sz[1],o.sz[2],q*2-1);
// ---------- mowa: głowica stoi, słowa jadą; słowo właśnie mówione puchnie ----------
function mowa(h){const o={},n=SL.length,q=SL.map((s,i)=>s.z?0:Math.min(s.max,Math.exp(-Math.pow((h-i-.5)/(tel?.75:.8),2)))),st=(s,i)=>({w:260+540*q[i],st:62+63*q[i],r:0});
 const przed=SL.map((s,i)=>s.z||!i?0:S*.24);
 if(!tel){let x=0,g=0;const X=[];SL.forEach((s,i)=>{x+=przed[i];X[i]=x;const w=szer(s,q[i]);if(h>=i)g=x+w*ogr(h-i);x+=w});if(h<0)g=h*S*3;if(h>n)g=x+(h-n)*S*3;
  SL.forEach((s,i)=>o[s.k]={x:X[i]-g+B*.5,y:H*.5-S*.62,s:S/100,o:1,...st(s,i)})}
 else{let y=0,g=0;const R=[];SL.forEach((s,i)=>{const w=szer(s,q[i]),k=s.z?1:Math.min(B*.9/w,1+.7*q[i]);if(s.z){const p=R[i-1];R[i]={x:p.x+p.w*p.k+1,y:p.y+(p.k-1)*S*.82,k:1,w};return}const hh=S*k;R[i]={x:20,y,k,w};if(h>=i)g=y+hh*ogr(h-i);y+=hh});if(h<0)g=h*S*1.6;if(h>n)g=y+(h-n)*S*1.6;
  SL.forEach((s,i)=>{const r=R[i],yy=r.y-g+H*.5;o[s.k]={x:r.x,y:yy,s:S/100*r.k,o:ogr((yy-168)/46)*ogr((H-120-yy)/60),...st(s,i)}})}
 return o}
const poloz=(o,p,c=TUSZ)=>{const z=p.o<=.01;if(z!==o.ukryty){o.ukryty=z;o.el.style.visibility=z?'hidden':''}if(z)return;waga(o,p.w??800,p.st??125);const s=o.el.style,t=`translate(${p.x.toFixed(2)}px,${p.y.toFixed(2)}px) scale(${p.s.toFixed(4)})${p.r?` rotate(${p.r.toFixed(2)}deg)`:''}`;if(o.tr!==t)s.transform=o.tr=t;if(o.op!==p.o)s.opacity=o.op=p.o;if(o.kol!==c)s.color=o.kol=c};
const miedzy=(a,b,t,luk=0)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)-Math.sin(Math.PI*t)*luk,s:mix(a.s,b.s,t),o:mix(a.o,b.o,t),r:mix(a.r||0,b.r||0,t),w:mix(a.w??800,b.w??800,t),st:mix(a.st??125,b.st??125,t)});
const ust=F.ust,pisz=(e,t)=>{t=F.tusz(t,8);if(e._p===t)return;e._p=t;if(e.tagName==='path'){const d=e._d||(e._d=e.getTotalLength());if(e.getAttribute('stroke-dasharray')==='2 10'){e.style.opacity=t>0?1:0;return}e.style.strokeDasharray=d+1;e.style.strokeDashoffset=(1-t)*(d+1);e.style.opacity=t>0?1:0}else e.style.opacity=t>.5?1:0};

// ---------- wstęp: wykład pędzi, kos zjada zbędne słowa, zostaje zdanie ----------
const TT={mA:2.05,mB:2.95,papA:2.5,papB:3.1,prz:3.12,kosA:3.2,jeA:3.45,jeB:4.65,zoA:4.35,zoB:5.2,miA:4.15,miB:5.05,pyA:4.25,pyB:4.95,ctA:4.75,zlA:5.05,kosZ:5.45,KON:6.1};
const mowaH=t=>.38+19.5*Math.pow(Math.max(0,t)/2.3,1.75);
const pysk=()=>{const s=kw/1410;return{x:kx+(740+kos.tilt.v*3)*s,y:ky+(842+kos.y.v)*s}};
function zjedz(x,y,w,h,i,t){// tor do dzioba: z miejsca rusza powoli, potem wciąga
 const p=pysk(),cx=x+w/2,cy=y+h/2,d=Math.hypot(cx-p.x,cy-p.y),roz=Math.hypot(B,H*E0)*.62,na=Math.abs(cx-p.x)<kw*.62+w/2&&y>H*E0-kw*.8,s=na?TT.kosA+.02+szum(i*3.1)*.13:TT.jeA+(TT.jeB-TT.jeA-.46)*ogr(d/roz)*.86+szum(i*3.1)*.2,u=cz(t,s,s+(na?.3:.5));if(u<=0)return null;
 const e=Math.pow(u,2.1),a=Math.atan2(p.y-cy,p.x-cx),bok=Math.sin(Math.PI*e)*(szum(i*7.7)-.5)*Math.min(190,d*.5);
 return{x:mix(cx,p.x,e)-Math.sin(a)*bok,y:mix(cy,p.y,e)+Math.cos(a)*bok,s:mix(1,.14,Math.pow(e,1.3)),r:(szum(i*5.3)-.5)*70*e,o:u>=1?0:1}}
let wstepT=0,kier=1,nap='',tryb=1;
function wstep(t){
 const h=mowaH(t),M=t<TT.mB+.2?mowa(h):null,mo=1-cz(t,TT.mA-.1,TT.mA+.25);
 ust($('#not'),`translateY(${(-26*cz(t,TT.mA,TT.mA+.4)).toFixed(1)}px)`,1-cz(t,TT.mA+.15,TT.mA+.5));
 {const min=t<TT.mA-.1?4+Math.min(15,h*.75):mix(19,90,wy(cz(t,TT.mA-.1,TT.mA+.45))),g=12+Math.floor(min/60),s=g+':'+String(Math.floor(min%60)).padStart(2,'0'),e=$('#ile');if(e._s!==s){e._s=s;e.textContent=s}}
 if(t<TT.mA+.6)$$('#pasy b').forEach((b,i)=>b.style.transform=`scaleY(${1+2*szum(i+Math.floor(h*3)*7)})`);
 fala(h,mo);
 // zwykłe słowa wykładu
 for(const[i,o]of WW.entries()){const d=Math.hypot(o.x+o.sw/2-B/2,o.y-H*.36)/B,a=TT.mA+.28+d*.5,op=cz(t,a,a+.26)*.94;let tr='',oo=op;if(t>TT.kosA){const z=zjedz(o.x,o.y,o.sw,o.sh,i,t);if(z){tr=`translate(${(z.x-o.x-o.sw/2).toFixed(1)}px,${(z.y-o.y-o.sh/2).toFixed(1)}px) scale(${z.s.toFixed(3)}) rotate(${z.r.toFixed(1)}deg)`;oo=z.o*.94}}
  if(!tr){const k=1.5-.5*wy(cz(t,a-.1,a+.5));tr=k>1.001?`translate(${((o.x+o.sw/2-B/2)*(k-1)).toFixed(1)}px,${((o.y-H*.36)*(k-1)).toFixed(1)}px) scale(${k.toFixed(3)})`:'translate(0px,0px)'}
  ust(o.el,tr,oo)}
 // słowa z naszego zdania
 for(const o of SL){const n=o.i,m=U.mur[o.k];let p;
  const u=wewy(cz(t,TT.mA+n*.006,TT.mB-.1+n*.006)),cien={...m,w:330,st:72};
  const leci=n>=(tel?11:13);// słowa spoza okna nie lecą w kupie: pojawiają się na swoim miejscu
  if(t<TT.mA+.9){if(leci)p=u>=1?cien:miedzy(M[o.k],cien,u);else{const a=TT.mA+.3+Math.abs(m.x-B/2)/B*.4;p=t<TT.mA+.28?{...M[o.k],o:M[o.k].o*(1-cz(t,TT.mA,TT.mA+.25))}:{...cien,o:cz(t,a,a+.26)}}}else p=cien;
  if(!o.zost){if(t>TT.kosA){const w=o.mw*m.s,z=zjedz(m.x,m.y,w,102*m.s,n+200,t);if(z)p={x:z.x-w/2*z.s,y:z.y-51*m.s*z.s,s:m.s*z.s,o:z.o,r:0,w:330,st:72}}poloz(o,p);continue}
  {const g=cz(t,TT.jeA+.1,TT.jeA+.55);if(g){const q=mix(1,m.gr,g);p={...p,w:mix(p.w,700,g),y:p.y+84*p.s*(1-q),s:p.s*q}}}
  if(o.k[0]==='k'){const a=TT.zoA+.25,v=wewy(cz(t,a,a+.55));if(v)p=miedzy(p,{...U.zl[o.k],x:U.zl[o.k].x+U.zlA.x,y:U.zl[o.k].y+U.zlA.y,o:1},v,-20);poloz(o,p,v>.9?'#4A2C04':TUSZ);continue}
  const j='mdunpl'.indexOf(o.k),a=TT.zoA+j*.055,v=wewy(cz(t,a,a+.56));if(v)p=miedzy(p,U.kar[o.k],v,H*.03);poloz(o,p)}
}
function rama(t){// kartka, miasto, pytanie, przycisk: to, co zostaje po wstępie
 const py=wewy(cz(t,TT.pyA,TT.pyB));for(const q of['q1','q2'])poloz(T[q],{...miedzy(U.maly[q],U.otw[q],wewy(cz(t,TT.pyA+(q==='q1'?.13:0),TT.pyB+(q==='q1'?.13:0)))),w:800-260*Math.sin(Math.PI*py)*.6,o:cz(t,.05,.3)});
 return{e:mix(1.05,E0,wewy(cz(t,TT.papA,TT.papB))),mi:wewy(cz(t,TT.miA,TT.miB))}}

// ---------- film pod palcem ----------
// postoje: sam arkusz, potem próbne i prawdziwe razem, na końcu prawdziwe
const X=.26,H1=.3,H2=.34,H3=.2,DL=11.5+H1+H2+H3,bezPostoju=k=>{for(const[a,d]of[[7.44,H1],[8.12,H2],[8.84,H3]])k=k<a?k:k<a+d?a:k-d;return k},klik={bud:0,odp:0};let wybor=null,gK=0,gO=0;
const NAP=[[0,''],[1.05,'Dźwięk znika, zostaje notatka.'],[2.25,''],[2.75,'Wieczorem kos zapyta o jedną rzecz.'],[3.45,''],[5.2,'Tak samo z każdych zajęć.'],[6.1,'Nie było Cię? Masz notatkę od Oli.'],[6.98+X,''],[7.08+X,'Przed kolokwium robisz próbne.'],[7.52+X,'Zadania są z Twoich zajęć.'],[7.9+X+H1,'Wygląda dokładnie jak prawdziwe.'],[8.5+X+H1+H2,'A potem jest prawdziwe. I już to umiesz.'],[9.2+X+H1+H2+H3,'']];
function rysuj(t,P){
 const r=rama(t),we0=P<.02&&t<TT.KON;
 if(we0)wstep(t);else if(!rysuj.czysto||P<.3){for(const o of WW)ust(o.el,'translate(0px,0px)',0);ust($('#not'),'',0);fala(0,0)}rysuj.czysto=!we0;
 // kartka: cały film rozgrywa się nad nią i na niej
 const wn=wewy(cz(P,.25,1)),wk=wewy(cz(P,2.3,2.95)),wp=wewy(cz(P,4.75,5.35)),K=bezPostoju(P-X),wq=wewy(cz(K,9.5,10.15));
 let e=r.e;e=mix(e,EN,wn);e=mix(e,EK,wk);e=mix(e,1.06,wp);e=mix(e,EP,wq);
 ust($('#biel'),`translateY(${(e*H).toFixed(1)}px)`,e<1.02?1:0);
 if(P>2.2&&P<5.6)$('#kos2box').style.transform=`translateY(${((e-EK)*H).toFixed(1)}px)`;// kos siedzi za krawędzią kartki, więc jedzie razem z nią
 const nc=cz(P,2.3,2.85)*(1-cz(P,4.8,5.3));ust($('#noc'),'',nc);ust($('#ksiezyc'),`translateY(${((1-wy(cz(P,2.5,3.1)))*H*.3).toFixed(1)}px)`,nc);
 // miasto stoi na krawędzi kartki; przy notatce małe, po prawej; na noc chowa się za kartkę
 {const sk=mix(1,tel?.36:.385,wn),kr=B-mw*sk,mi=$('#miasto'),mh=mw*.4124*sk+8,scho=Math.max(1-r.mi,wk)*mh,x=Math.max(kr,mix(tel?-B*.05:-(mw-B)*.5,kr,wn)),m=wn>.02;
  if(mi._m!==m){mi._m=m;mi.style.webkitMaskImage=mi.style.maskImage=m?'linear-gradient(90deg,transparent 0,#000 30%)':'none'}
  ust(mi,`translate(${x.toFixed(1)}px,${(e*H-H+scho+1+zap*(1-wn)).toFixed(1)}px) scale(${sk.toFixed(4)})`,scho>=mh-1?0:nis?1-cz(wn,.35,.9):1)}
 // pierwszy ekran odchodzi, pytanie wraca do góry
 const od=cz(P,.12,.34),cta=cz(t,TT.ctA,TT.ctA+.3)*(1-od),pod=$('#podh');ust(pod,`translateY(${((1-wy(cz(t,TT.ctA,TT.ctA+.35)))*14-od*30).toFixed(1)}px)`,cta);pod.style.pointerEvents=cta>.5?'auto':'none';
 ust($('#przel'),'',cz(t,TT.papB-.2,TT.papB)*(1-cz(P,.08,.22)));{const w=t<TT.prz||!tryb?0:1;if(w!==przelacz.w)przelacz(w)}
 for(const q of['q1','q2']){if(P<=.02)break;const d=q==='q2'?.12:0;poloz(T[q],miedzy(U.otw[q],U.maly[q],wewy(cz(P,.2+d,.78+d))),nc>.5?'#2A1F4A':TUSZ)}
 // złota sztabka „Będzie na kolokwium”
 const zg=1-cz(P,2.2,2.4);{const poj=t<TT.zlA?0:spr(cz(t,TT.zlA,TT.zlA+.5)),x=mix(U.zlA.x,U.zlB.x,wn),y=mix(U.zlA.y,U.zlB.y,wn);ust($('#zloto'),`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${(.6+.4*poj).toFixed(3)})`,t>=TT.zlA?zg:0);
  const zk=P>1.2&&P<1.75?1:0,kk=$('#zlk'),v=spr(cz(P,1.2,1.36))*(1-we(cz(P,1.6,1.74)));ust(kk,`translateY(${((1-v)*36).toFixed(1)}px)`,zk)}
 // ---------- słowa w filmie ----------
 const sB=Math.max(gK,cz(P,3.45,3.75));
 if(P>.02||t>=TT.KON)for(const o of SL){let p,c=TUSZ;if(!o.zost){poloz(o,{o:0});continue}
  if(o.k[0]==='k'){const x=mix(U.zlA.x,U.zlB.x,wn),y=mix(U.zlA.y,U.zlB.y,wn);poloz(o,{...U.zl[o.k],x:U.zl[o.k].x+x,y:U.zl[o.k].y+y,o:zg},'#4A2C04');continue}
  const j='mdunpl'.indexOf(o.k);
  if(P<2.2)p=miedzy(U.kar[o.k],U.nota[o.k],wewy(cz(P,.25+j*.012,.95+j*.012)));
  else if(P<4.6){// notatka → pytanie kosa; „Mediana” chowa się, bo jest odpowiedzią
   const z=cz(P,2.2,2.42),v=wewy(sB);if(o.k==='m')p={...U.nota.m,o:1-z};else{const A={...U.nota[o.k],y:U.nota[o.k].y+z*30,o:1-z},C={...U.pyt[o.k],o:v,y:U.pyt[o.k].y+(1-v)*40};p=z<1?A:C;c=z<1?TUSZ:'#2A2A22'}}
  else if(K<6.95){// odpowiedź z przycisku dołącza do pytania i razem wracają na październik
   const a=4.6+(o.k==='m'?0:.04+j*.018),v=wewy(cz(P,a,a+.62));p=miedzy(o.k==='m'?{...U.klu.m,st:118}:U.pyt[o.k],U.sem[o.k],v,H*.05);c=F.kolor('#2A2A22',TUSZ,v)}
  // na kolokwium notatek nie ma: zdanie zostaje pod kartką, a na kartce pisze je długopis
  else{p=miedzy(U.sem[o.k],U.pak[o.k],wewy(cz(K,9.46,10.2)),H*.05);p={...p,o:p.o*Math.max(1-cz(K,7.02,7.26),cz(K,9.3,9.5))}}
  poloz(o,p,c)}
 for(const k of['co','py'])poloz(T[k],{...U.pyt[k],o:P>2.5&&P<4.75?wewy(sB)*(1-cz(P,4.6,4.72)):0,y:U.pyt[k].y+(1-wewy(sB))*40},'#2A2A22');
 // notatka
 const nv=1-cz(P,2.15,2.35);ust($('#tyt'),`translateY(${((1-wy(cz(P,.72,1.05)))*24).toFixed(1)}px)`,cz(P,.72,.92)*nv);ust($('#nota'),'',P>.3&&P<2.36?nv:0);
 $$('.ak2').forEach((x,i)=>{const s=1.0+i*.26,K=$$('.kr',x),g=P>s+.36;K.forEach((b,j)=>{b.style.transform=`scaleX(${wy(cz(P,s+j*.05,s+.14+j*.05)).toFixed(3)})`;b.style.opacity=g?0:1});x.firstElementChild.style.opacity=g?1:0});
 $$('#os [data-ink]').forEach((x,i)=>{const gr=x.parentNode.id==='kropki',s=gr?1.62+[...x.parentNode.children].indexOf(x)*.03:x.tagName==='text'?1.92:i===0?1.46:1.8;pisz(x,cz(P,s,s+.12))});
 // dźwięk z zajęć kładzie się i zostaje z niego oś notatki
 {const s=cz(P,1.12,1.5);$$('#bary rect').forEach((b,i)=>{const k=Math.abs(i-21.5)/21.5,h=Math.max(.05,(.2+.8*szum(i*3.3))*(1-k*k*.75)*(1-wewy(cz(s,k*.35,k*.35+.65))));b.style.transform=`scaleY(${h.toFixed(3)})`;b.style.opacity=cz(P,.88,1)*(1-cz(P,1.5,1.58))});ust($('#barn'),'',cz(P,.9,1.02)*(1-cz(P,1.3,1.42)))}
 // kos wieczorem
 const sp=$('#spi'),pt=$('#pyt'),sO=cz(P,2.75,2.95)*(1-ogr(sB*3))*(1-cz(P,4.6,4.8));ust(sp,`translateY(${((1-wy(cz(P,2.7,3.05)))*30).toFixed(1)}px)`,P>2.6?sO:0);sp.style.pointerEvents=sO>.5?'auto':'none';
 const qO=P>2.5&&P<4.8?cz(sB,.55,1)*(1-cz(P,4.6,4.74)):0;ust(pt,'',qO);pt.style.pointerEvents=qO>.5?'auto':'none';
 const jest=P>2.6&&P<4.74,oO=Math.max(gO,cz(P,4.15,4.2)),mina=!jest?'schowany':sB<.15?'spi':oO<.5?'ciekawy':wybor===0?'czyta':'duma';
 if(kos2.mina!==mina)kos2.zmien(mina);if(jest&&sB>.1)czapka.zrzuc();if(!jest&&kos2.y.v>900)czapka.zaloz();
 odpowiedzi(oO>.5);
 semestr(P,K);
 // próbne, a po nim prawdziwe: dwa takie same arkusze, na których nic się nie rusza
 {const jest=K>6.97&&K<9.71,na=wewy(cz(K,6.98,7.42)),ra=wewy(cz(K,7.52,8.1)),po=wewy(cz(K,8.18,8.78)),wy2=we(cz(K,9.25,9.7)),poz=(a,b,t)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),s:mix(a.s,b.s,t)}),
   tr=q=>`translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) scale(${q.s.toFixed(4)})`;
  const m=poz(poz(AU.m0,AU.m1,ra),AU.m2,po),r=poz(poz(AU.r0,AU.r1,ra),AU.r2,po);m.y+=(1-na)*H*1.02;r.y+=wy2*(H+ZAP)*1.1;
  ust(AR,tr(m),jest&&po<1?1:0);ust(PR,tr(r),jest&&ra>0?1:0);
  if(jest)for(const[e,q]of[[AR,m],[PR,r]]){const d=Math.max(0,(H-(tel?150:166)-q.y)/q.s).toFixed(0)+'px';if(e._d!==d){e._d=d;e.style.setProperty('--d',d)}}}
 // ostatnie ujęcie
 {const a=wewy(cz(K,9.6,10.3)),b=wewy(cz(K,9.7,10.4)),v=cz(K,10,10.28),pk=$('#pak');ust(pk,`translateY(${((1-wy(cz(K,9.95,10.4)))*26).toFixed(1)}px)`,v);pk.style.pointerEvents=v>.5?'auto':'none';
  ust($('#telf'),`translate(${(R.tel.x+(1-a)*B*.55).toFixed(1)}px,${(R.tel.y+(1-a)*H*.1).toFixed(1)}px)`,a>0?1:0);ust($('#pad'),`translate(${(R.pad.x-(1-b)*B*.55).toFixed(1)}px,${(R.pad.y+(1-b)*H*.1).toFixed(1)}px)`,b>0?1:0)}
 // napis
 let n='';if(we0)n=t<.25?'':t<TT.mA+.35?'EduNote słucha zajęć razem z Tobą.':t<TT.kosA+.1?'Półtorej godziny słów…':t<TT.zoB-.2?'…a zostaje to, co trzeba umieć.':'';else if(P>.02){let i=0;while(i<NAP.length-1&&P>=NAP[i+1][0])i++;n=NAP[i][1];if(sB>.3&&P<4.9)n=''}
 if(n!==nap){nap=n;const e=$('#napis');if(n){e.style.width='';e.textContent=n;const r=document.createRange();r.selectNodeContents(e);e.style.width=Math.ceil(Math.max(...[...r.getClientRects()].map(q=>q.width)))+45+'px'}e.classList.toggle('wyzej',we0);e.style.visibility=n?'visible':'hidden'}
}
const txt=(s,v)=>{const e=$(s);if(e._s!==v){e._s=v;e.textContent=v}};
function odpowiedzi(po){const k=po?(wybor??'x')+'':'';const e=$('#odp3');if(e._k===k)return;e._k=k;[...e.children].forEach((b,i)=>{b.className=!po?'':b.dataset.o==='1'?'tak':wybor===0&&e._w===i?'nie':'';b.disabled=po});txt('#kosmowi',!po?'':wybor===0?'Mediana. To ona dzieli dane na pół. Jutro zapytam jeszcze raz.':'Tak. Na dziś tyle.')}
let falOst='';
function fala(h,o){const c=$('#fala');if(!c.width||tel)return;const kl=o<.01?'':h.toFixed(3)+o.toFixed(2);if(kl===falOst)return;falOst=kl;const g=c.getContext('2d'),k=c.k,w=B,hh=c.height/k;g.setTransform(k,0,0,k,0,0);g.clearRect(0,0,w,hh);if(!kl)return;g.fillStyle=TUSZ;
 const kr=17,j=h*9.5;for(let x=-1;x<w/kr+1;x++){const n=Math.floor(j)+x-Math.floor(w/kr/2),px=(x-(j%1))*kr+(w/2)%kr,d=Math.abs(px-w/2)/w,q=px<=w/2?1:.28,hb=Math.max(7,(szum(n*1.7)*.62+.38*Math.abs(Math.sin(n*.5)))*hh*.92*Math.exp(-d*d*7)*(n<-6||n>260?0:1));g.globalAlpha=o*q;g.beginPath();g.roundRect(px,(hh-hb)/2,8,hb,4);g.fill()}g.globalAlpha=1}
// kos w czasie wstępu
function kosWstep(t,P){const m=P>.05||t<TT.kosA||t>TT.kosZ?'schowany':t<TT.jeA-.02?'ciekawy':t<TT.jeB+.05?'je':'cieszy';if(kos.mina!==m)kos.zmien(m);if(m==='je'){const n=Math.floor((t-TT.jeA)/.19);if(n!==kosWstep.n){kosWstep.n=n;kos.y.s+=260;kos.tilt.s+=(n%2?1:-1)*46;kos.str.s-=1.6}kos.patrzy={x:Math.sin(t*9)*22,y:-22}}else kos.patrzy=null}

// ---------- przewijanie i przełącznik ----------
let P=0,cel=0,stare=-1,stareT=-1,film=false;const poWstepie=Q.has('bez')||F.spokoj||scrollY>40;if(poWstepie)wstepT=TT.KON;if(Q.has('pasek')){const r=document.documentElement.style;r.setProperty('--v',innerHeight/100+'px');r.setProperty('--l',(innerHeight+ +Q.get('pasek'))/100+'px')}// próba: pasek Safari

const droga=()=>$('#film').offsetHeight-$('#scena').offsetHeight,czytaj=()=>{cel=ogr(-$('#film').getBoundingClientRect().top/droga())*DL};
function przelacz(w=przelacz.w??0){przelacz.w=w;const a=$(w?'#pN':'#pT'),i=$('#przel i');$('#pT').setAttribute('aria-pressed',!w);$('#pN').setAttribute('aria-pressed',!!w);i.style.width=a.offsetWidth+'px';i.style.transform=`translateX(${a.offsetLeft}px)`}
zmierz();let szB=innerWidth,szH=innerHeight;addEventListener('resize',()=>{if(innerWidth===szB&&Math.abs(innerHeight-szH)<130)return;szB=innerWidth;szH=innerHeight;zmierz();stare=-1});
$('#pT').onclick=()=>{if(tryb){tryb=0;kier=-1;if(wstepT>5.4)wstepT=5.4;stare=-1}};$('#pN').onclick=()=>{if(!tryb){tryb=1;kier=1;stare=-1}};
const naDol=()=>{film=true};$('#pusc').onclick=naDol;for(const z of['wheel','touchstart','keydown','pointerdown'])addEventListener(z,e=>{if(e.target.id!=='pusc')film=false},{passive:true});
$('#budz').onclick=()=>{klik.bud=1};$$('#odp3 button').forEach((b,i)=>b.onclick=()=>{$('#odp3')._w=i;wybor=+b.dataset.o;klik.odp=1});
// oczy kosa idą za kursorem
addEventListener('pointermove',e=>{const b=$('#kos2box').getBoundingClientRect();kos2.patrzy={x:ogr((e.clientX-b.left-kw2/2)/B*90,-28,28),y:ogr((e.clientY-b.top-kw2*.45)/H*70,-24,26)}},{passive:true});
const T_TXT=3.1;
function krok(dt){
 if(film){const d=droga();let y=scrollY+d/DL*dt/1000*.42;if(y>=d){y=d;film=false}scrollTo(0,y)}
 czytaj();P+=(cel-P)*(1-Math.exp(-dt/85));if(Math.abs(cel-P)<.0006)P=cel;
 // wstęp: gra sam; przewinięcie go domyka, przełącznik puszcza wstecz
 if(kier>0){if(wstepT<TT.KON)wstepT=Math.min(TT.KON,wstepT+dt/1000*(P>.01||cel>.01?7:1))}else if(wstepT>T_TXT){wstepT=Math.max(T_TXT,wstepT-dt/1000*1.5)}if(kier<0&&cel>.05){kier=1;tryb=1}
 // dotknięcia: to samo, co pokazałby palec, tylko od razu
 if(P<2.5){klik.bud=klik.odp=0;wybor=null;gK=gO=0}
 gK=klik.bud?Math.min(1,gK+dt/620):0;gO=klik.odp?1:0;
 const zm=P!==stare||wstepT!==stareT||gK!==krok.k||gO!==krok.o;if(zm){rysuj(wstepT,P);stare=P;stareT=wstepT;krok.k=gK;krok.o=gO}
 kosWstep(wstepT,P);if(kos.mina!=='schowany'||kos.y.v<950)kos.krok(dt);if(kos2.mina!=='schowany'||kos2.y.v<950){kos2.krok(dt);czapka.krok(dt)}
}
krok(0);F.petla((t,dt)=>krok(dt));
window.stan=()=>({t:wstepT,P,cel});window.czas=t=>{wstepT=t;stare=-1};
window.ustaw=p=>{scrollTo(0,p/DL*droga());czytaj();P=cel;wstepT=TT.KON;stare=-1;krok(0)};
window.gotowe=true;
})();

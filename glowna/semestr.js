// Semestr: pięć zajęć, pięć miast, z każdych jedno zdanie. Na końcu te same pasy stają się ekranem „Dziś” na Macu albo „Zeszytami” na iPhonie.
(()=>{
const {mix,cz,ogr,wy,we,wewy,spr,szum,ust}=F,$$=(s,e)=>[...e.querySelectorAll(s)];
const biel=(a,t)=>F.kolor(a,'#FFFFFF',t),niebo=(p,d,h=.6)=>`linear-gradient(180deg,${biel(p,.14)} 0%,${biel(p,h)} 66%,${d} 96%)`;
const KOL=window.KOL=[
 {id:'giza',p:'Statystyka',d:'8 października',g:'12:00',s:'s. 12',n:'1 notatka',t:'#4A3103',b:niebo('#F2C12E','#FFD3C2')},
 {id:'athens',p:'Filozofia',d:'28 października',g:'13:45',s:'s. 4',n:'6 notatek',t:'#2B380E',b:niebo('#AFC75A','#CDEDF1'),z:'*Platon*, i to państwo wiedzą, *był* *uczniem*, oczywiście, *Sokratesa*.'},
 {id:'rome',p:'Prawo',d:'18 listopada',g:'15:30',s:'aula',n:'9 notatek',t:'#6B2208',b:niebo('#F2A06F','#F9CFDB'),z:'*Nieznajomość* *prawa*, i to proszę zapamiętać, *szkodzi*.'},
 {id:'london',p:'Psychologia',d:'9 grudnia',g:'17:15',s:'s. 30',n:'4 notatki',t:'#2A1F4A',b:niebo('#B3A4E3','#D5E9F4'),z:'*Najszybciej* *zapominamy*, no niestety, *zaraz* *po* *nauce*.'},
 {id:'gdansk',p:'Fizyka',d:'13 stycznia',g:'19:00',s:'s. 7',n:'od Oli',t:'#0B3A4B',b:niebo('#62B9D1','#FFE8D6',.78),z:'*Woda* *jest* *najgęstsza* *w* *4°C*.',ola:1}];
const OLA=t=>`<svg class="osoba" viewBox="0 0 64 64" aria-hidden="true"><g transform="rotate(-3 32 32)" fill="none" stroke-linecap="round" stroke="#FF9F86" stroke-width="19"><path d="M13 17.5c12-1.6 26-1.8 39-.6"/><path d="M11 32.5c13-1.4 28-1.6 42-.4"/><path d="M14 47.5c12-1.3 25-1.5 37-.5"/></g><text x="32" y="44.5" text-anchor="middle" fill="#632113" style="font-family:Archivo,sans-serif;font-weight:700;font-size:35px;font-stretch:125%">${t}</text></svg>`;
window.OSOBA=OLA;
const MIK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><rect x="8.5" y="2.5" width="7" height="12" rx="3.5" fill="currentColor" stroke="none"/><path d="M5 11.5a7 7 0 0 0 14 0M12 18.5V22"/></svg>';
window.MIK=MIK;
const rozbij=z=>z.split(' ').flatMap(s=>{const q=s.startsWith('*');if(!q)return[{t:s}];const[,t,k]=s.match(/^\*(.+?)\*([,.]?)$/);return k?[{t,z:1},{t:k,k:1}]:[{t,z:1}]});
const sem=document.querySelector('#sem'),semw=document.querySelector('#semw');
sem.innerHTML='<div class="kols"></div><i class="not"></i><aside class="bok"><img src="/glowna/edunote-maly.svg" alt=""><span class="nz d">'+MIK+'Notuj zajęcia</span><span class="sz">Szukaj lub przejdź</span>'+['Dziś','Plan zajęć','Luźne notatki','Tablice','Duo','Podcasty','Nauka'].map((x,i)=>`<span class="po${i?'':' te'}">${x}</span>`).join('')+'<b class="d">Przedmioty</b>'+KOL.map(k=>`<span class="po"><img src="/glowna/ikona-${k.id}.svg" alt="">${k.p}</span>`).join('')+'</aside><div class="dolk"><div><b class="d">Slajdy z wykładu</b><small>Trafią do tej samej notatki</small></div><span>PDF</span><span>YouTube</span><span>Zdjęcie</span></div><div class="zeg d">Zeszyty</div><div class="tab"><span>Dziś</span><span class="te">Zeszyty</span><span>Nauka</span><span>Duo</span><b class="d">'+MIK+'Notuj</b></div>';
const kols=sem.firstElementChild;
KOL.forEach((k,i)=>{const w=k.z?rozbij(k.z):[];
 kols.insertAdjacentHTML('beforeend',`<div class="kk${k.ola?' ola':''}" style="--t:${k.t}"><div class="pole" style="background:${k.b}"></div><img class="km" src="/glowna/duze-${k.id}.webp" width="2600" height="1072" alt=""><div class="kt"><small><b>${k.p}</b><span>${k.d}</span></small>${k.ola?OLA('O'):''}${i?`<p class="sur">${w.map((x,j)=>(x.k||!j?'':' ')+`<span data-a="${j}">${x.t}</span>`).join('')}</p>`:''}<p class="czy d">${i?w.map((x,j)=>x.z?`<span data-b="${j}">${x.t}</span> `:'').join(''):'<span data-w="m">Mediana</span> <span data-w="d">dzieli</span> <span data-w="u">uporządkowane</span> <span data-w="n">dane</span> <span data-w="p">na</span> <span data-w="l">pół</span>'}</p>${k.ola?'<p class="brak d">Nie było Cię.</p>':''}</div><div class="ap am">${i?`<b class="d">${k.g}</b><b>${k.p}</b><small>${k.s}</small>`:`<small>Czwartek, 8 października</small><p><b class="d">${k.g}</b><small>${k.s}</small></p><h5 class="d">${k.p}</h5><span class="kl d">${MIK}Notuj zajęcia</span>`}</div><div class="ap ai"><b class="d">${k.p}</b><small>${k.n}</small></div></div>`);
 k.el=kols.lastElementChild;k.im=k.el.querySelector('.km');k.kt=k.el.querySelector('.kt');k.po=k.el.querySelector('.pole');k.br=k.el.querySelector('.brak');k.os=k.el.querySelector('.osoba');k.am=k.el.querySelector('.am');k.ai=k.el.querySelector('.ai');
 k.w=w.map((x,j)=>{const el=document.createElement('i');el.className='t';el.textContent=x.t;k.kt.append(el);return{...x,j,el}})});
const waga=(o,w)=>{w=Math.round(w/10)*10;if(o.fw!==w){o.fw=w;o.el.style.fontWeight=w}};
let B,H,pion,cel;
window.semZmierz=(b,h,p,c)=>{B=b;H=h;pion=p;cel=c;sem.classList.toggle('pion',p);sem.style.setProperty('--pt',(p?b/393:b/1280)+'px');const g=b<760?100:112,malo=p&&b<760&&h<740,dol=malo?62:0,hh=(h-g-dol)/5,tab=p&&(b>=760||malo),im=malo?b*.58:tab?b*.56:p?b*1.03:Math.max(b*.2*1.05,h*.43*2600/1072);sem.classList.toggle('tabl',tab);sem.classList.toggle('malo',malo);
 KOL.forEach((k,i)=>{k.a=p?{x:0,y:i?g+i*hh:0,w:b,h:hh+(i?0:g)+(i===4?dol:0)+1}:{x:i*b/5,y:0,w:b/5+1,h:h};
  k.b=p?{x:b*.033,y:h*(.136+.217*i),w:b*.934,h:h*.203}:i?{x:b*(.63+.0925*(i-1)),y:0,w:b*.0925+1,h:h*.77}:{x:b*.19,y:0,w:b*.44,h:h*.77};
  k.imA=im;k.imB=tab?b*1.03:im;k.im.style.width=im+'px';k.kt.style.top=p?(i?0:g)+Math.min(14,hh*.07)+'px':Math.max(112,h*.16)+'px';k.kt.style.width=p?'100%':b/5+'px';k.m=-1;k.c=-1});
 uklad(0);
 for(const k of KOL){const q=k.kt.getBoundingClientRect(),po=e=>{const r=e.getBoundingClientRect(),f=parseFloat(getComputedStyle(e).fontSize);return{x:r.left-q.left,y:r.top-q.top+(r.height-f*1.02)/2,s:f/100}};
  for(const o of k.w){o.a=po(k.kt.querySelector(`[data-a="${o.j}"]`));if(o.z)o.b=po(k.kt.querySelector(`[data-b="${o.j}"]`))}}};
function uklad(m){KOL.forEach(k=>{if(k.m===m)return;k.m=m;const a=k.a,b=k.b,s=k.el.style;s.transform=`translate(${mix(a.x,b.x,m).toFixed(1)}px,${mix(a.y,b.y,m).toFixed(1)}px)`;s.width=mix(a.w,b.w,m).toFixed(1)+'px';s.height=mix(a.h,b.h,m).toFixed(1)+'px';s.borderRadius=pion?m*22*B/393+'px':'';if(k.imA!==k.imB)k.im.style.width=mix(k.imA,k.imB,m).toFixed(1)+'px'})}
const klasa=(e,o)=>{if(e._o!==o){e._o=o;e.style.opacity=o;e.style.visibility=o>.005?'visible':'hidden'}};
// zdanie z wykładu: zbędne słowa spadają, ważne grubieją i schodzą się
function zdanie(k,c,o){const kl=c.toFixed(4)+'|'+o.toFixed(3);if(k.c===kl)return;k.c=kl;for(const w of k.w){let x,y,s,r=0,op=o,fw=330,st=72;
  if(!w.z){const a=szum(w.j*3.7)*.22,q=cz(c,a,a+.5);x=w.a.x;y=w.a.y+we(q)*H*(pion?.07:.17);s=w.a.s;r=(szum(w.j*5.1)-.5)*70*we(q);op*=1-cz(q,.45,1)}
  else{const q=wewy(cz(c,.34,1));x=mix(w.a.x,w.b.x,q);y=mix(w.a.y,w.b.y,q);s=mix(w.a.s,w.b.s,q);fw=mix(330,800,q);st=mix(72,125,q)}
  waga(w,fw,st);ust(w.el,`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${s.toFixed(4)}) rotate(${r.toFixed(1)}deg)`,op)}}
window.semestr=(P,K)=>{const jest=P>4.72;if(semw._j!==jest){semw._j=jest;semw.style.display=jest?'block':'none'}if(!jest)return;
 // odjazd kamery: cały semestr był ekranem aplikacji
 const q=wewy(cz(K,9.35,10.25)),m=wewy(cz(K,9.5,10.3)),s=mix(1,cel.w/B,q),tr=`translate(${(cel.x*q).toFixed(1)}px,${(cel.y*q).toFixed(1)}px) scale(${s.toFixed(4)})`;if(semw._t!==tr)semw.style.transform=semw._t=tr;
 const z=q>.01?4:0;if(semw._z!==z)semw.style.zIndex=semw._z=z;const br=(q*(pion?46*B/393:14*B/1280)).toFixed(1);if(sem._r!==br){sem._r=br;sem.style.borderRadius=br+'px'}
 uklad(m);const zn=1-cz(K,7.02,7.26),ap=cz(K,9.95,10.2);
 KOL.forEach((k,i)=>{const d=i*.06,w=k.ola?wy(cz(P,6.22,6.78)):wy(cz(P,4.86+d,5.42+d));ust(k.im,`translateY(${((1-w)*102).toFixed(2)}%)`,w>0?1:0);klasa(k.kt,cz(P,5+d,5.22+d)*zn);klasa(k.am,pion?0:ap);klasa(k.ai,pion?ap:0);
  if(!i)return;
  if(k.ola){const u=wewy(cz(P,6.14,6.66)),cl=`inset(${((1-u)*100).toFixed(1)}% 0 0 0)`;if(k.po._c!==cl)k.po.style.clipPath=k.po._c=cl;klasa(k.br,cz(P,5.3,5.5)*(1-cz(P,6.16,6.3))*zn);ust(k.os,`scale(${spr(cz(P,6.24,6.6)).toFixed(3)}) rotate(${((1-cz(P,6.24,6.5))*-30).toFixed(1)}deg)`,P>6.24?zn:0);
   k.w.forEach((w,j)=>{if(!w.z){ust(w.el,'',0);return}waga(w,800,125);const v=cz(P,6.42+j*.05,6.54+j*.05);ust(w.el,`translate(${w.b.x.toFixed(1)}px,${(w.b.y+(1-wy(v))*26).toFixed(1)}px) scale(${w.b.s.toFixed(4)})`,v*zn)})}
  else zdanie(k,cz(P,5.42+i*.11,5.98+i*.11),cz(P,5.02+d,5.24+d)*zn)});
 if(sem._m!==m){sem._m=m;sem.style.setProperty('--m',m.toFixed(4))}if(semw._m2!==q){semw._m2=q;semw.style.setProperty('--m2',q.toFixed(3))}};
})();

// Wspólny silnik szkiców: zegar (z ręcznym krokiem do nagrania filmu), krzywe i żywy kos z aplikacji.
(function(){
const F=window.F={};
const Q=new URLSearchParams(location.search);
F.reczny=Q.has('klatki');                                   // nagranie: czas podaje window.krok(ms)
F.spokoj=matchMedia('(prefers-reduced-motion: reduce)').matches||Q.has('spokoj');
let t0=0,lista=[];
F.teraz=()=>F.reczny?t0:performance.now();
F.petla=f=>{lista.push(f)};
const obrot=dt=>{const t=F.teraz();for(const f of lista)f(t,dt)};
if(F.reczny)window.krok=ms=>{t0+=ms;obrot(ms);return t0};
else{let p=performance.now();const g=()=>{const t=performance.now(),d=Math.min(100,t-p);p=t;if(!document.hidden)obrot(d);requestAnimationFrame(g)};requestAnimationFrame(g)}
// krzywe
F.ogr=(x,a=0,b=1)=>x<a?a:x>b?b:x;
F.cz=(p,a,b)=>F.ogr((p-a)/(b-a));                           // część odcinka a…b
F.mix=(a,b,t)=>a+(b-a)*t;
F.gl=t=>t*t*(3-2*t);
F.wy=t=>1-Math.pow(1-t,3);                                  // wyhamowanie
F.we=t=>t*t*t;
F.wewy=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
F.spr=t=>t>=1?1:1-Math.exp(-6.2*t)*Math.cos(9*t);           // papier: lekkie przebicie
F.tusz=(t,n=8)=>Math.round(t*n)/n;                          // tusz idzie skokami
F.szum=i=>{const x=Math.sin(i*12.9898)*43758.5453;return x-Math.floor(x)};
F.kolor=(a,b,t)=>{const h=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)),x=h(a),y=h(b);return`rgb(${x.map((v,i)=>Math.round(F.mix(v,y[i],t))).join()})`};

// ---------- kos z aplikacji (KosView.swift, KosPose.swift): te same obrazki, miny i sprężyny, 12 klatek na sekundę ----------
const BAZA=document.currentScript.src.replace(/film\.js.*/,'');
const obr={};for(const n of['tyl','glowa','czub','dziob']){const i=new Image();i.src=BAZA+'kos-'+n+'.webp';obr[n]=i}
F.kosGotowy=()=>Promise.all(Object.values(obr).map(i=>i.decode().catch(()=>{})));
const oko=(o={})=>({open:1,arc:0,pupil:1,upper:0,lower:0,slant:0,...o}),usm=oko({open:0,arc:1});
const poza=(tilt=0,y=0,lx=0,ly=0,beak=0,l=oko(),r=l)=>({tilt,y,lx,ly,beak,l,r});
F.miny={ciekawy:poza(-8,0,8,14,0,oko({pupil:1.08})),czeka:poza(-2,0,6,8,0,oko({pupil:1.04})),cieszy:poza(5,-18,0,0,.6,usm),czyta:poza(4,14,-10,34,0,oko({pupil:1.02,upper:.2})),
 mysli:poza(-11,0,24,-26,0,oko({pupil:.92}),oko({pupil:.92,lower:.2})),mruga:poza(-6,-8,6,4,0,oko(),usm),duma:poza(-3,-46,0,0,1,usm),spi:poza(9,56,0,0,0,oko({open:0,arc:-1})),
 prawo:poza(5,0,28,10),lewo:poza(-7,0,-28,10),gora:poza(-6,0,-14,-28),schowany:poza(0,1000,0,0,0)};
class Spr{constructor(v=0){this.v=v;this.s=0}krok(c,r,d){const w=6.2832*r;this.s+=(w*w*(c-this.v)-2*d*w*this.s)/240;this.v+=this.s/240}}
class Oko{constructor(e){for(const k in e)this[k]=new Spr(e[k])}krok(e,b){this.open.krok(b?0:e.open,b?13:7,1);this.arc.krok(b&&!e.arc?-.5:e.arc,b?13:7,b?1:.8);this.pupil.krok(e.pupil,4,.6);this.upper.krok(e.upper,5,.9);this.lower.krok(e.lower,5,.9);this.slant.krok(e.slant,4,.8)}
 get w(){return{open:F.ogr(this.open.v,0,1.06),arc:this.arc.v,pupil:this.pupil.v,upper:Math.max(0,this.upper.v),lower:Math.max(0,this.lower.v),slant:this.slant.v}}}
const C=1410,BRZEG=868,NAD=130,POD=190;
F.Kos=class{
 constructor(cv,szer,mina='czeka',schowany=false){this.cv=cv;this.mina=mina;this.patrzy=null;const p=F.miny[mina];this.t=0;this.tilt=new Spr(p.tilt);this.y=new Spr(schowany?1000:p.y);this.lx=new Spr(p.lx);this.ly=new Spr(p.ly);this.beak=new Spr(p.beak);this.tuft=new Spr;this.back=new Spr(p.tilt);this.str=new Spr;this.fx=new Spr;this.fy=new Spr;this.L=new Oko(p.l);this.R=new Oko(p.r);this.reszta=0;this.rozmiar(szer);this.rysuj()}
 rozmiar(w){this.w=w;const k=Math.min(2,devicePixelRatio||1);this.k=k;this.cv.width=w*k;this.cv.height=(BRZEG+NAD+POD)*w/C*k;this.cv.style.width=w+'px';this.cv.style.height=(BRZEG+NAD+POD)*w/C+'px'}
 static brzeg(w){return(BRZEG+NAD)*w/C}
 zmien(m){if(m!==this.mina){this.mina=m;this.str.s-=5.5}}
 pstryk(x){const b=F.ogr((574-x)/450,-1,1);this.tilt.s+=(Math.abs(b)<.4?(b<0?-.4:.4):b)*380;this.y.s+=700;this.str.s-=3.6}
 // zwraca true, gdy narysował nową klatkę
 krok(dt){this.reszta+=dt;if(this.reszta<1000/12-1)return false;let n=Math.round(Math.min(250,this.reszta)/1000*240);this.reszta=0;while(n--)this.jeden();this.rysuj();return true}
 jeden(){const g=F.miny[this.mina],t=this.t+=1/240,spi=g.l.arc<0,rad=Math.max(0,Math.min(g.l.arc,g.r.arc)),od=Math.sin(t*6.2832/(spi?4.2:3)),c=Math.floor(t/1.9+.37),sp=spi?.25:1,N=F.szum;
  const it=(N(c+3)-.5)*5*sp,il=N(c*7+1)>.55?(N(c*5)-.5)*26*sp:0,sw=rad*Math.sin(t*6.2832*.95);
  this.tilt.krok(g.tilt+it+sw*3.4,2.3,.55);this.y.krok(g.y-Math.abs(sw)*20+od*(spi?17:11),2.5,g.y>500?1:.5);
  const P=!spi&&this.patrzy;this.lx.krok(P?P.x:g.lx+il,6,.85);this.ly.krok(P?P.y:g.ly,6,.85);this.beak.krok(g.beak,4.2,.55);
  const cz=Math.floor(t/3.6),st=cz*3.6+.9+N(cz+11)*2.2,b=t>=st&&t<st+.15;this.L.krok(g.l,b);this.R.krok(g.r,b);
  this.fx.krok(this.lx.v*.62+this.tilt.v*.9,3,.7);this.fy.krok(this.ly.v*.42,3,.7);this.tuft.krok(-(this.tilt.s*.42+this.lx.s*.05)+this.y.s*.035,3.4,.28);this.back.krok(this.tilt.v,1.7,.6);this.str.krok(0,3.1,.36);this.od=od*(spi?.018:.011)}
 rysuj(){const g=this.cv.getContext('2d'),s=this.w*this.k/C,y=this.y.v,st=F.ogr(this.str.v,-.12,.12)-(this.od||0),fx=F.ogr(this.fx.v,-24,20),fy=F.ogr(this.fy.v,-16,18),ti=this.tilt.v;
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,this.cv.width,this.cv.height);if(y>960)return;
  const baza=()=>g.setTransform(s,0,0,s,(C/2-565)*s,NAD*s),obr_=(r,q)=>{g.translate(574,1100+y);g.rotate(r*Math.PI/180);g.scale(1-q,1+q);g.translate(-574,-1100)},sk=(a,b)=>{g.translate(574,560);g.rotate(-6*Math.PI/180);g.translate(-574+a,-560+b)},war=n=>{if(obr[n].complete&&obr[n].naturalWidth)g.drawImage(obr[n],-220,-40,1590,1160)};
  g.save();baza();g.beginPath();g.rect(-600,-700,2600,700+BRZEG);g.clip();
  g.save();obr_(ti+(this.back.v-ti)*.45,st*.8);war('tyl');g.restore();
  g.save();obr_(ti,st);g.save();g.translate(636,215);g.rotate(F.ogr(this.tuft.v,-26,26)*Math.PI/180);g.translate(-636,-215);war('czub');g.restore();war('glowa');sk(fx,fy);const b=fx/900;
  this.oko(g,this.L.w,308,452,136,1-Math.max(0,-b)*1.4);this.oko(g,this.R.w,838,452,133,.88+Math.min(.1,b*1.2));g.restore();g.restore();
  g.save();baza();if(y>110){g.beginPath();g.rect(-600,-700,2600,700+BRZEG);g.clip()}obr_(ti,st);sk(fx*1.35,fy*1.35);this.dziob(g,Math.max(0,this.beak.v));g.restore()}
 oko(g,e,x,y,r,w){g.save();g.translate(x,y);g.scale(r/100*w,r/100);const zl=g.createLinearGradient(0,-100,0,100);zl.addColorStop(0,'#FFE066');zl.addColorStop(1,'#F9A90F');
  if(e.open<.56){const h=e.arc*80.5,d=e.arc*20+6;g.lineWidth=34;g.lineCap='round';for(const[c,q]of[['rgba(3,4,1,.4)',8],[zl,0]]){g.strokeStyle=c;g.beginPath();g.moveTo(-82,d+q);g.bezierCurveTo(-60,d-h+q,60,d-h+q,82,d+q);g.stroke()}g.restore();return}
  g.scale(1+(1-e.open)*.07,1);g.beginPath();g.ellipse(0,0,100,98.2*e.open,0,0,7);g.clip();g.fillStyle=zl;g.fillRect(-110,-110,220,220);
  const d=Math.hypot(this.lx.v,this.ly.v),k=d>28?28/d:1,z=.73*e.pupil;g.save();g.translate(this.lx.v*k,this.ly.v*k);const c=g.createRadialGradient(-18*z,50*z,0,-18*z,50*z,75*z);c.addColorStop(0,'#5A4A12');c.addColorStop(.6,'#1E240B');c.addColorStop(1,'#070903');
  g.fillStyle=c;g.beginPath();g.ellipse(0,0,100*z,98.2*z,0,0,7);g.fill();g.fillStyle='#fff';g.beginPath();g.arc(30*z,-32*z,25*e.pupil,0,7);g.fill();g.fillStyle='rgba(255,255,255,.75)';g.beginPath();g.arc(-34*z,42*z,8.5,0,7);g.fill();g.restore();
  const pow=(f)=>{g.beginPath();f();g.closePath();g.fillStyle='#1B2C0B';g.fill();g.strokeStyle='rgba(143,192,60,.55)';g.lineWidth=5;g.stroke()};
  if(e.upper>.01){const h=-100+200*e.upper,q=e.slant;pow(()=>{g.moveTo(-130,h-q);g.bezierCurveTo(-60,h-q*.5-16,60,h+q*.5-16,130,h+q);g.lineTo(130,-140);g.lineTo(-130,-140)})}
  if(e.lower>.01){const h=100-200*e.lower;pow(()=>{g.moveTo(-130,h+34);g.bezierCurveTo(-60,h-12,60,h-12,130,h+34);g.lineTo(130,140);g.lineTo(-130,140)})}g.restore()}
 dziob(g,o){const a=(x,y)=>x+(y-x)*Math.min(1,o/.22),us=(s,b,c,h,t)=>{g.beginPath();g.moveTo(-s,t);g.bezierCurveTo(-b,h*.62,-c,h,0,h);g.bezierCurveTo(c,h,b,h*.62,s,t);g.closePath()};
  if(o>.02){g.save();g.translate(590,a(600,636));g.rotate(-15*Math.PI/180);g.scale(a(.7,1),a(.45,1));const h=120+130*o,s=92+26*o,l=g.createLinearGradient(0,0,0,h);l.addColorStop(0,'#F39A15');l.addColorStop(1,'#D96A05');g.fillStyle=l;us(s*.8,s*1.06,s*.52,h,-60);g.fill();g.fillStyle='#3A0D05';us(s*.8-24,s-24,s*.46,h-30,-40);g.fill();g.clip();g.fillStyle='#E8604C';g.beginPath();g.ellipse(0,h-14,s*.62,h*.34,0,0,7);g.fill();g.restore()}
  if(obr.dziob.complete&&obr.dziob.naturalWidth){g.save();g.translate(a(594,596),a(604,610-18*o));g.rotate(a(71,72)*Math.PI/180);g.scale(a(.86,.66-.08*o),a(.88,1.08));g.drawImage(obr.dziob,-170,-180,580,360);g.restore()}}
};
// ustawia element tylko wtedy, gdy coś się zmieniło
F.ust=(e,tr,o=1)=>{const v=o>.005;if(e._v!==v){e._v=v;e.style.visibility=v?'visible':'hidden'}if(!v)return;if(e._t!==tr)e.style.transform=e._t=tr;if(e._o!==o)e.style.opacity=e._o=o};
// kreska tuszem: 8 skoków od początku do końca; napisy i kropki pojawiają się od razu
F.pisz=(e,t)=>{t=F.tusz(F.ogr(t),8);if(e._p===t)return;e._p=t;if(e.tagName==='path'&&!e.hasAttribute('data-cale')){const d=e._d||(e._d=e.getTotalLength());e.style.strokeDasharray=d+1;e.style.strokeDashoffset=(1-t)*(d+1);e.style.opacity=t>0?1:0}else e.style.opacity=t>.5?1:0};
// pomiar klatek: F.pomiar(ms) → {klatek, srednia, p95, najgorsza, ponad20}
F.pomiar=ms=>new Promise(k=>{const d=[];let p=performance.now(),s=p;const g=t=>{d.push(t-p);p=t;if(t-s<ms)requestAnimationFrame(g);else{d.shift();const q=[...d].sort((a,b)=>a-b);k({klatek:d.length,fps:+(1000*d.length/d.reduce((a,b)=>a+b,0)).toFixed(1),p95:+q[Math.floor(q.length*.95)].toFixed(1),najgorsza:+q.at(-1).toFixed(1),ponad25:d.filter(x=>x>25).length})}};requestAnimationFrame(g)});
})();
// obrót karty: stronę wybiera też kąt, bo silnik Safari potrafi pokazać lustrzany tył
F.obroc=(e,t,z='')=>{e.style.transform=`rotateY(${(t*180).toFixed(1)}deg)${z}`;e.children[0].style.opacity=t<.5?1:0;e.children[1].style.opacity=t<.5?0:1};

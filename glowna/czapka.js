// Szlafmyca śpiącego kosa, przepisana z aplikacji (EduNote/Features/Moving/KosNightcap.swift): te same kształty, kolory i sprężyny.
(function(){
const LEWO=-200,GORA=-560,SZ=2300,WY=2100;                       // płótno w jednostkach rysunku kosa
const root=[1075,300],along=Math.atan2(422,137),dl=444;
function gnij([x,y],c){const dx=x-root[0],dy=y-root[1],far=dx*Math.cos(along)+dy*Math.sin(along),side=dy*Math.cos(along)-dx*Math.sin(along);if(far<=0)return[x,y];
 const n=24,h=far/n;let ax=root[0],ay=root[1],k=along;for(let i=0;i<n;i++){const q=(i+.5)*h/dl,w=Math.min(1,q/.62);k=along+(c.tail*w*w*(3-2*w)+c.tip*q*q)*Math.PI/180;ax+=Math.cos(k)*h;ay+=Math.sin(k)*h}
 return[ax-Math.sin(k)*side,ay+Math.cos(k)*side]}
function punkty(s,kr,rogi){const a=[s];let p=s;for(const[ax,ay,bx,by,x,y]of kr){for(let n=1;n<=28;n++){const u=n/28,v=1-u,A=v*v*v,Bb=3*v*v*u,C=3*v*u*u,D=u*u*u;a.push([A*p[0]+Bb*ax+C*bx+D*x,A*p[1]+Bb*ay+C*by+D*y])}p=[x,y]}
 for(const r of rogi){for(let n=1;n<=16;n++){const u=n/16;a.push([p[0]+(r[0]-p[0])*u,p[1]+(r[1]-p[1])*u])}p=r}return a}
const OBRYS=punkty([92,350],[[90,170,250,10,560,-30],[880,-66,1100,80,1172,330],[1208,455,1222,560,1238,668],[1244,706,1184,716,1174,680],[1146,580,1100,470,1000,370]],[[930,290],[570,250],[200,300]]);
const FALD=punkty([250,330],[[430,110,800,60,985,236],[1096,345,1156,520,1202,720]],[[1000,760],[700,420]]);
const sciezka=(p,c,d=[0,0])=>{const s=new Path2D;p.forEach((q,i)=>{const[x,y]=gnij(q,c);i?s.lineTo(x+d[0],y+d[1]):s.moveTo(x+d[0],y+d[1])});s.closePath();return s};
const rant=(d=[0,0])=>{const s=new Path2D,[a,b]=d;s.moveTo(108+a,312+b);s.bezierCurveTo(361+a,181.7+b,759+a,162.3+b,1012+a,268+b);s.arc(1012+a,318+b,50,-Math.PI/2,Math.PI/2);s.bezierCurveTo(759+a,262.3+b,361+a,281.7+b,108+a,412+b);s.arc(108+a,362+b,50,Math.PI/2,Math.PI*1.5);s.closePath();return s};
const rantC=()=>{const s=new Path2D;s.moveTo(48,377);s.bezierCurveTo(361,246.7,759,227.3,1072,323);s.lineTo(1072,718);s.lineTo(48,718);s.closePath();return s};
window.Czapka=class{
 constructor(cv,kos){this.cv=cv;this.kos=kos;this.etap='ma';this.t=60;this.tail=0;this.vt=0;this.tip=0;this.vp=0;this.lt=kos.tilt.v;this.ly=kos.y.v;this.st=0;this.sy=0;this.reszta=0}
 rozmiar(w){const s=w/1410,k=Math.min(2,devicePixelRatio||1);this.s=s;this.k=k;this.cv.width=SZ*s*k;this.cv.height=WY*s*k;this.cv.style.width=SZ*s+'px';this.cv.style.height=WY*s+'px';this.cv.style.left=(LEWO+140)*s+'px';this.cv.style.top=(GORA+130)*s+'px';this.rysuj()}
 zrzuc(){if(this.etap==='ma'){this.etap='spada';this.t=0;this.vt-=950}}
 zaloz(){this.etap='ma';this.t=60;this.tail=0;this.vt=0;this.tip=0;this.vp=0}
 krok(dt){this.reszta+=dt;if(this.reszta<1000/12-1)return;const n=Math.round(Math.min(250,this.reszta)/1000*240),d=1/240;this.reszta=0;const k=this.kos,a=(k.tilt.v-this.lt)/(n*d),b=(k.y.v-this.ly)/(n*d);
  for(let i=1;i<=n;i++){const now=this.lt+(k.tilt.v-this.lt)*i/n;this.t+=d;if(this.etap==='spada'&&this.t>1.5)this.etap='brak';this.st+=(a-this.st)*.06;this.sy+=(b-this.sy)*.06;
   let cel=F.ogr(-(now-9)*.75-this.st*.05+this.sy*.4,-90,40),r=1.15,tl=.34;if(this.etap==='spada'&&this.t>.06){cel=-66;r=2.2;tl=.55}
   const w=6.2832*r;this.vt+=(w*w*(cel-this.tail)-2*tl*w*this.vt)*d;this.tail+=this.vt*d;if(this.tail>13){this.tail=13;this.vt*=-.25}if(this.tail<-100){this.tail=-100;this.vt*=-.2}
   const v=6.2832*2.1;this.vp+=(v*v*(-this.vt*.1-this.tip)-.7*v*this.vp)*d;this.tip=F.ogr(this.tip+this.vp*d,-55,55)}
  this.lt=k.tilt.v;this.ly=k.y.v;this.rysuj()}
 rysuj(){const g=this.cv.getContext('2d'),s=(this.s||1)*(this.k||1);g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,this.cv.width,this.cv.height);if(this.etap==='brak'||this.kos.y.v>940)return;
  let sx=0,sy=0,turn=0;if(this.etap==='spada'){const t=Math.max(0,this.t-.06);sx=520*Math.pow(t/.7,1.15);sy=-1350*t+3300*t*t;turn=62*t}
  const k=this.kos,y=k.y.v,q=F.ogr(k.str.v,-.12,.12)-(k.od||0);g.setTransform(s,0,0,s,-LEWO*s,-GORA*s);
  if(this.etap==='ma'){g.beginPath();g.rect(LEWO,GORA,SZ,868-GORA+110);g.clip()}
  g.translate(574,1100+y);g.rotate(k.tilt.v*Math.PI/180);g.scale(1-q,1+q);g.translate(-574,-1100);
  g.translate(sx,sy);g.translate(560,320);g.rotate(turn*Math.PI/180);g.translate(-560,-320);
  const c={tail:this.tail,tip:this.tip};
  this.czesc(g,d=>sciezka(OBRYS,c,d),()=>sciezka(FALD,c),[250,-20,1100,640],['#FFF8E6','#F3E0B8'],['#EBD2A0','#D3AC70'],'rgba(255,255,248,.9)');
  const[px,py]=gnij([1212,722],c),r=74;
  this.czesc(g,(d=[0,0])=>{const s=new Path2D;s.arc(px+d[0],py+d[1],r,0,7);return s},()=>{const s=new Path2D;s.moveTo(px-r*1.1,py+r*.25);s.bezierCurveTo(px-r*.4,py+r*.62,px+r*.45,py+r*.45,px+r*1.05,py-r*.35);s.lineTo(px+r*1.05,py+r*1.2);s.lineTo(px-r*1.1,py+r*1.2);s.closePath();return s},[px-r,py-r,px+r*.6,py+r],['#F0705A','#D2452F'],['#C93F2B','#A52A1B'],'rgba(255,190,170,.75)');
  this.czesc(g,rant,rantC,[108,172,708,412],['#FFFDF4','#EFD9AC'],['#E3C691','#CDA468'],'rgba(255,255,248,.9)')}
 czesc(g,ks,cien,[x0,y0,x1,y1],jasne,ciemne,brzeg){const gr=k=>{const l=g.createLinearGradient(x0,y0,x1,y1);l.addColorStop(0,k[0]);l.addColorStop(1,k[1]);return l};g.lineJoin='round';
  const nizej=ks([0,13]);g.strokeStyle='rgba(3,4,1,.055)';for(let w=44;w>=8;w-=9){g.lineWidth=w;g.stroke(nizej)}
  const p=ks([0,0]);g.fillStyle=gr(jasne);g.fill(p);g.save();g.clip(p);const sh=cien();g.strokeStyle='rgba(90,50,10,.05)';for(let w=20;w>=5;w-=5){g.lineWidth=w;g.stroke(sh)}g.fillStyle=gr(ciemne);g.fill(sh);
  const rim=new Path2D;rim.rect(-3000,-3000,8000,8000);rim.addPath(ks([5,8]));g.fillStyle=brzeg;g.fill(rim,'evenodd');g.restore()}
};
})();

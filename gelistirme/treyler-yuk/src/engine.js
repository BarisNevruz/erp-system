/* ===== HESAP MOTORU ===== uzunluk m, kuvvet N, gerilme MPa (N/mm2), kütle kg ===== */
var ENG=(function(){
const g=9.81;
/* t: [en çok kalınlık, akma, çekme] ; al: alüminyum, fyh/fuh = kaynak ısısından etkilenen bölge (HAZ) */
const G1='Yapı çeliği (EN 10025-2)',G2='İnce taneli yapı çeliği (EN 10025-3/-4)',G3='Soğuk şekillendirme çeliği MC (EN 10149-2)',G4='Su verilmiş çelik (EN 10025-6)',G5='Hava ve pas dayanımlı',G6='Alüminyum sac (EN 485-2)',G7='Alüminyum profil (EN 755-2)',G8='Elle gir';
const st=(n,g,std,bw,t,o)=>Object.assign({n,g,std,bw,t,fy:t[0][1],fu:t[0][2],E:210,ro:7850},o||{});
const alu=(n,g,std,bc,fw,t,fyh,fuh,o)=>Object.assign({n,g,std,al:1,bc,fw,t,fy:t[0][1],fu:t[0][2],fyh,fuh,E:70,ro:2700,bw:1},o||{});
const MAT={
 S235:st('S235JR (St37)',G1,'EN 10025-2',.8,[[16,235,360],[40,225,360]]),
 S275:st('S275JR (St44)',G1,'EN 10025-2',.85,[[16,275,410],[40,265,410]]),
 S355:st('S355J2 (St52)',G1,'EN 10025-2',.9,[[16,355,470],[40,345,470]]),
 S450:st('S450J0',G1,'EN 10025-2',1,[[16,450,550],[40,430,550]]),
 S355M:st('S355M / S355N',G2,'EN 10025-3/-4',.9,[[16,355,470],[40,345,470]]),
 S420M:st('S420M',G2,'EN 10025-4',1,[[16,420,520],[40,400,500]]),
 S460M:st('S460M',G2,'EN 10025-4',1,[[16,460,540],[40,440,530]]),
 S315:st('S315MC',G3,'EN 10149-2',.9,[[20,315,390]]),
 S355C:st('S355MC',G3,'EN 10149-2',.9,[[20,355,430]]),
 S420:st('S420MC',G3,'EN 10149-2',1,[[20,420,480]]),
 S460C:st('S460MC',G3,'EN 10149-2',1,[[20,460,520]]),
 S500:st('S500MC',G3,'EN 10149-2',1,[[16,500,550]]),
 S550:st('S550MC',G3,'EN 10149-2',1,[[16,550,600]]),
 S600:st('S600MC',G3,'EN 10149-2',1,[[16,600,650]]),
 S650:st('S650MC',G3,'EN 10149-2',1,[[8,650,700],[16,630,680]]),
 S700:st('S700MC',G3,'EN 10149-2',1,[[8,700,750],[16,680,730]]),
 S900:st('S900MC',G3,'EN 10149-2',1,[[10,900,930]]),
 S960:st('S960MC',G3,'EN 10149-2',1,[[10,960,980]]),
 S460Q:st('S460QL',G4,'EN 10025-6',1,[[50,460,550]]),
 S690:st('S690QL',G4,'EN 10025-6',1,[[50,690,770]]),
 S890:st('S890QL',G4,'EN 10025-6',1,[[50,890,940]]),
 S960Q:st('S960QL',G4,'EN 10025-6',1,[[50,960,980]]),
 S355W:st('S355J2W (Corten tipi)',G5,'EN 10025-5',.9,[[16,355,470],[40,345,470]]),
 P4003:st('1.4003 paslanmaz (ferritik)',G5,'EN 10088-2',1,[[12,280,450]],{E:200,ro:7700,ss:1}),
 P4301:st('1.4301 paslanmaz (304)',G5,'EN 10088-2',1,[[13.5,210,520]],{E:200,ro:7900,ss:1}),
 A5754O:alu('EN AW-5754 H111',G6,'EN 1999-1-1 Tablo 3.2a','B',170,[[100,80,190]],80,190),
 A5754:alu('EN AW-5754 H24/H34',G6,'EN 1999-1-1 Tablo 3.2a','B',170,[[25,160,240]],100,190),
 A5454:alu('EN AW-5454 H24/H34',G6,'EN 1999-1-1 Tablo 3.2a','B',220,[[25,200,270]],105,215),
 A5083O:alu('EN AW-5083 H111',G6,'EN 1999-1-1 Tablo 3.2a','B',240,[[50,125,275]],125,275),
 A5083:alu('EN AW-5083 H22/H32',G6,'EN 1999-1-1 Tablo 3.2a','B',240,[[40,215,305]],155,275),
 A6061:alu('EN AW-6061 T6 sac',G6,'EN 1999-1-1 Tablo 3.2a','A',190,[[12.5,240,290]],115,175),
 A6082S:alu('EN AW-6082 T6 sac',G6,'EN 1999-1-1 Tablo 3.2a','A',210,[[6,260,310],[12.5,255,300]],125,185),
 A7020S:alu('EN AW-7020 T6 sac',G6,'EN 1999-1-1 Tablo 3.2a','A',260,[[12.5,280,350]],205,280),
 A6060:alu('EN AW-6060 T66 profil',G7,'EN 1999-1-1 Tablo 3.2b','A',160,[[3,160,215],[25,150,195]],65,110),
 A6063:alu('EN AW-6063 T6 profil',G7,'EN 1999-1-1 Tablo 3.2b','A',160,[[25,160,195]],65,110),
 A6005:alu('EN AW-6005A T6 profil',G7,'EN 1999-1-1 Tablo 3.2b','A',160,[[5,225,270],[10,215,260],[25,200,250]],115,165),
 A6106:alu('EN AW-6106 T6 profil',G7,'EN 1999-1-1 Tablo 3.2b','A',160,[[10,200,250]],95,160),
 A6082:alu('EN AW-6082 T6 profil',G7,'EN 1999-1-1 Tablo 3.2b','A',210,[[5,250,290],[15,260,310]],125,185),
 A7020:alu('EN AW-7020 T6 profil',G7,'EN 1999-1-1 Tablo 3.2b','A',260,[[15,290,350],[40,275,350]],205,280),
 OZEL:st('Özel çelik (değerleri elle gir)',G8,'Malzeme sertifikası',1,[[999,355,470]],{oz:1}),
 OZELA:alu('Özel alüminyum (değerleri elle gir)',G8,'Malzeme sertifikası','B',160,[[999,200,250]],100,160,{oz:1})
};
/* parçanın kalınlığına göre malzeme değeri. fd: hesapta izin verilen gerilme */
function matOf(k,P,t){let m=Object.assign({k},MAT[k]||MAT.S355);if(k=='OZEL'){m.fy=P.fyo;m.fu=P.fuo;}else if(k=='OZELA'){m.fy=P.foa;m.fu=P.fua;m.fyh=P.foh;m.fuh=P.fuh;m.fw=Math.min(240,P.fwa);}else{const q=m.t.find(z=>t<=z[0]+1e-9)||m.t[m.t.length-1];m.fy=q[1];m.fu=q[2];}
 m.tmax=m.t[m.t.length-1][0];m.fk=m.al?Math.min(m.fy,m.fyh):m.fy;m.fd=m.al?m.fk/1.1:m.fy;m.eps=m.al?Math.sqrt(250/m.fy):Math.sqrt(235/m.fy*m.E/210);return m;}
const FILLER={
 G42:{n:'G42 / G3Si1 (SG2)',fu:500,std:'EN ISO 14341-A'},
 G46:{n:'G46 / G4Si1 (SG3)',fu:530,std:'EN ISO 14341-A'},
 G50:{n:'G50',fu:560,std:'EN ISO 14341-A'},
 G55:{n:'G55',fu:640,std:'EN ISO 16834-A'},
 G62:{n:'G62',fu:700,std:'EN ISO 16834-A'},
 G69:{n:'G69',fu:770,std:'EN ISO 16834-A'},
 G79:{n:'G79',fu:880,std:'EN ISO 16834-A'},
 G89:{n:'G89',fu:940,std:'EN ISO 16834-A'},
 G308:{n:'G 19 9 L (308L paslanmaz)',fu:510,std:'EN ISO 14343-A'},
 AL5356:{n:'5356 (AlMg5)',fu:240,std:'EN ISO 18273',al:1},
 AL4043:{n:'4043A (AlSi5)',fu:165,std:'EN ISO 18273',al:1}
};
/* 4043A: Eurocode 9 Tablo 8.8; 5xxx alaşımlarla kullanılmaz (0) */
const FW4043={A6060:150,A6063:150,A6005:150,A6106:150,A6061:170,A6082:190,A6082S:190,A7020:210,A7020S:210,OZELA:150};
/* ---- KİRİŞ TİPLERİ ---- multi: parçaları ayrı sacdan, weld: gövde–flanş kaynağı var, bent: tek sacdan bükme, prof: hazır profil */
const SECT={
 I:{n:'Kaynaklı I kiriş',multi:1,weld:1,st:2},
 IL:{n:'Lama takviyeli kaynaklı I kiriş',multi:1,weld:1,st:2},
 BOX:{n:'Kaynaklı kutu kiriş (iki gövde)',multi:1,weld:1,box:1,nw:2,st:1},
 UK:{n:'Kaynaklı U (C) kiriş',multi:1,weld:1,c:1,st:1},
 UU:{n:'Sırt sırta çift U  ][',c2:1,nw:2,sym:1,st:2},
 KU:{n:'Yüz yüze çift U  [ ]  (kapalı)',box:1,nw:2,sym:1,st:1},
 U:{n:'Bükme U kiriş',bent:1,c:1,sym:1,st:1},
 CL:{n:'Bükme dudaklı C kiriş',bent:1,c:1,sym:1,lip:1,st:1},
 OM:{n:'Bükme omega (şapka) kiriş',bent:1,box:1,nw:2,om:1,st:1},
 IPE:{n:'Hadde IPE profil',prof:1,sym:1,st:2},
 HE:{n:'Hadde HEA / HEB profil',prof:1,sym:1,st:2},
 UPN:{n:'Hadde UPN profil',prof:1,c:1,sym:1,st:1},
 RHS:{n:'Kutu profil (dikdörtgen)',prof:1,box:1,nw:2,sym:1,st:1}
};
/* h, b, gövde t, flanş t (EN 10365, EN 10210-2) */
const PROF={IPE:{200:[200,100,5.6,8.5],220:[220,110,5.9,9.2],240:[240,120,6.2,9.8],270:[270,135,6.6,10.2],300:[300,150,7.1,10.7],330:[330,160,7.5,11.5],360:[360,170,8,12.7],400:[400,180,8.6,13.5],450:[450,190,9.4,14.6],500:[500,200,10.2,16],550:[550,210,11.1,17.2],600:[600,220,12,19]},
 HE:{'HEA 200':[190,200,6.5,10],'HEA 220':[210,220,7,11],'HEA 240':[230,240,7.5,12],'HEB 200':[200,200,9,15],'HEA 260':[250,260,7.5,12.5],'HEA 280':[270,280,8,13],'HEB 240':[240,240,10,17],'HEA 300':[290,300,8.5,14],'HEB 260':[260,260,10,17.5],'HEA 320':[310,300,9,15.5],'HEB 280':[280,280,10.5,18],'HEA 340':[330,300,9.5,16.5],'HEB 300':[300,300,11,19],'HEA 360':[350,300,10,17.5],'HEA 400':[390,300,11,19]},
 UPN:{160:[160,65,7.5,10.5],180:[180,70,8,11],200:[200,75,8.5,11.5],220:[220,80,9,12.5],240:[240,85,9.5,13],260:[260,90,10,14],280:[280,95,10,15],300:[300,100,10,16],350:[350,100,14,16],400:[400,110,14,18]},
 RHS:{'200×100×6':[200,100,6,6],'200×100×8':[200,100,8,8],'250×150×8':[250,150,8,8],'300×100×8':[300,100,8,8],'250×150×10':[250,150,10,10],'300×200×8':[300,200,8,8],'300×200×10':[300,200,10,10],'350×250×10':[350,250,10,10],'400×200×10':[400,200,10,10],'400×200×12,5':[400,200,12.5,12.5]}};
/* ölçüleri tipe göre tutarlı hâle getir */
function norm(P){const c=SECT[P.sec]||(P.sec=P.sec=='HI'?'IPE':'I',SECT[P.sec]);
 if(c.prof){const L=PROF[P.sec];if(P.prof!='ozel'&&!L[P.prof])P.prof=P.sec=='IPE'?'400':P.sec=='UPN'?'300':P.sec=='HE'?'HEA 300':'300×200×8';if(P.prof!='ozel'){const q=L[P.prof];P.bf=P.bfb=q[1];P.tw=q[2];P.tft=P.tfb=q[3];P.hn=P.hb=P.hr=Math.round((q[0]-2*q[3])*10)/10;P.rl=0;}}
 if(c.prof&&P.prof!='ozel'&&![G1,G2].includes(MAT[P.mat].g))P.mat='S355';
 if(c.bent)P.tft=P.tfb=P.tw;if(P.sec=='RHS')P.tft=P.tw;if(c.sym){P.bfb=P.bf;P.tfb=P.tft;}
 if(!c.multi||P.ayri!=1){P.matt=P.mat;P.matb=P.mat;}
 const a=!!MAT[P.mat].al;if(a!=!!MAT[P.matt].al)P.matt=P.mat;if(a!=!!MAT[P.matb].al)P.matb=P.mat;if(a!=!!FILLER[P.fil].al)P.fil=a?'AL5356':'G69';return P;}
/* gövde sacı ve flanş yerleri (kiriş ekseninden mm) */
function webPos(P){const c=SECT[P.sec],h=P.bf/2;return P.sec=='BOX'?[-h+10+P.tw/2,h-10-P.tw/2]:P.sec=='UU'?[-P.tw/2,P.tw/2]:c.box?[-h+P.tw/2,h-P.tw/2]:c.c?[-h+P.tw/2]:[0];}
function flPos(P,bot){if(SECT[P.sec].om&&bot){const l=P.bfb/2,h=P.bf/2;return[[-h-l/2+P.tw/2,l],[h+l/2-P.tw/2,l]];}return[[0,bot?P.bfb:P.bf]];}
const WELD={
 cift:{n:'Çift taraflı köşe kaynağı',sides:2,cat:100,full:0},
 tek:{n:'Tek taraflı köşe kaynağı',sides:1,cat:100,full:0},
 kismi:{n:'Kısmi nüfuziyetli (kaynak ağzı açılmış, çift taraf)',sides:2,cat:100,full:0},
 tam:{n:'Tam nüfuziyetli (K ağız)',sides:2,cat:100,full:1},
 aralikli:{n:'Aralıklı (dikiş–boşluk) köşe kaynağı',sides:2,cat:80,full:0}
};
const TYRE={
 t1:{n:'385/65 R22.5 tek (LI 160)',load:4500,per:2,r:0.52,w:0.385,dual:0},
 t2:{n:'385/55 R22.5 tek (LI 160)',load:4500,per:2,r:0.49,w:0.385,dual:0},
 t3:{n:'435/50 R19.5 tek (LI 160)',load:4500,per:2,r:0.46,w:0.435,dual:0},
 t4:{n:'245/70 R17.5 çift (LI 143/141)',load:2575,per:4,r:0.39,w:0.248,dual:1},
 t5:{n:'235/75 R17.5 çift (LI 143/141)',load:2575,per:4,r:0.40,w:0.233,dual:1},
 t6:{n:'12 R22.5 çift (LI 152/148)',load:3150,per:4,r:0.54,w:0.30,dual:1}
};
/* ---- KTY md.128 / 96/53/AT dingil grubu sınırı (kg) ---- */
function groupLimit(n,d,perAxle){
 if(n==1)return{v:10000,row:'tek'};
 if(n==2){ if(d<1)return{v:11000,row:'2a'}; if(d<1.3)return{v:16000,row:'2b'}; if(d<1.8)return{v:18000,row:'2c'}; return{v:20000,row:'2d'};}
 if(n==3){ if(d<=1.3)return{v:21000,row:'3a'}; return{v:24000,row:d<=1.4?'3b':'3c'};}
 return{v:n*perAxle,row:'ozel'};
}
function trainLimit(nt,nr,d,cont40){ const n=nt+nr;
 if(n<=3)return{v:28000,row:'t3'};
 if(n==4)return (nr==2&&d>=1.8)?{v:38000,row:'t4b'}:{v:36000,row:'t4'};
 if(cont40&&nt==3&&nr>=2)return{v:44000,row:'t5k'};
 return{v:40000,row:'t5'};
}
/* ---- iki destekli yük paylaşımı ---- */
function split(W,x,xk,xa){const a=W*(x-xk)/(xa-xk);return{a:a,k:W-a};}
/* fren: Rk=(W(b+z.h))/(L+z.hk) */
function brakeK(W,b,h,L,z,hk){return W*(b+z*h)/(L+z*hk);}
/* ---- kesit ---- (mm) hw: gövde yüksekliği */
function section(p,hw){
 const nw=SECT[p.sec].nw||1, tw=p.tw*nw, At=p.bf*p.tft+(SECT[p.sec].lip?p.lip*p.tw:0), Ab=p.bfb*p.tfb+(SECT[p.sec].lip?p.lip*p.tw:0), Aw=hw*tw, A=At+Ab+Aw, H=hw+p.tft+p.tfb;
 const yb=(Ab*p.tfb/2+Aw*(p.tfb+hw/2)+At*(p.tfb+hw+p.tft/2))/A;
 const I=p.bfb*p.tfb**3/12+Ab*(yb-p.tfb/2)**2+tw*hw**3/12+Aw*(p.tfb+hw/2-yb)**2+p.bf*p.tft**3/12+At*(H-p.tft/2-yb)**2;
 return{A,I,H,yb,yt:H-yb,Wt:I/(H-yb),Wb:I/yb,Qt:At*(H-p.tft/2-yb),Qb:Ab*(yb-p.tfb/2),tw,nw,hw,At,Ab};
}
/* ---- 2B sonlu eleman: QM6 levha + flanş çubukları ---- */
const GP=1/Math.sqrt(3);
function qm6(xy,t,E,nu){
 const c=E/(1-nu*nu),D=[c,c*nu,c*(1-nu)/2];
 const K=new Float64Array(64),G=new Float64Array(32),Hh=new Float64Array(16);
 const sg=[-1,1,1,-1],tg=[-1,-1,1,1];
 function J(r,s){let a=0,b=0,c2=0,d=0;for(let i=0;i<4;i++){const nr=.25*sg[i]*(1+tg[i]*s),ns=.25*tg[i]*(1+sg[i]*r);a+=nr*xy[2*i];b+=nr*xy[2*i+1];c2+=ns*xy[2*i];d+=ns*xy[2*i+1];}return[a,b,c2,d];}
 const J0=J(0,0),d0=J0[0]*J0[3]-J0[1]*J0[2];
 function B(r,s){const j=J(r,s),dt=j[0]*j[3]-j[1]*j[2];const bx=[],by=[];
  for(let i=0;i<4;i++){const nr=.25*sg[i]*(1+tg[i]*s),ns=.25*tg[i]*(1+sg[i]*r);bx.push((j[3]*nr-j[1]*ns)/dt);by.push((-j[2]*nr+j[0]*ns)/dt);}
  const f=d0/dt,p=-2*r,q=-2*s; bx.push(f*J0[3]*p/d0,-f*J0[1]*q/d0);by.push(-f*J0[2]*p/d0,f*J0[0]*q/d0);return{bx,by,dt};}
 const F=new Float64Array(144);
 for(const r of[-GP,GP])for(const s of[-GP,GP]){const b=B(r,s),w=b.dt*t;
  for(let i=0;i<6;i++)for(let j=0;j<6;j++){const xi=b.bx[i],yi=b.by[i],xj=b.bx[j],yj=b.by[j];
   F[(2*i)*12+2*j]+=w*(D[0]*xi*xj+D[2]*yi*yj);F[(2*i)*12+2*j+1]+=w*(D[1]*xi*yj+D[2]*yi*xj);
   F[(2*i+1)*12+2*j]+=w*(D[1]*yi*xj+D[2]*xi*yj);F[(2*i+1)*12+2*j+1]+=w*(D[0]*yi*yj+D[2]*xi*xj);}}
 /* 4 iç serbestliği yoğunlaştır */
 const R=[];
 for(let k=11;k>=8;k--){const pv=F[k*12+k];R.push({k,row:Array.from(F.slice(k*12,k*12+k)),pv});
  for(let i=0;i<k;i++){const m=F[i*12+k]/pv;for(let j=0;j<k;j++)F[i*12+j]-=m*F[k*12+j];}}
 for(let i=0;i<8;i++)for(let j=0;j<8;j++)K[i*8+j]=F[i*12+j];
 function stress(u8,r,s){const u=Array.from(u8);for(let q=R.length-1;q>=0;q--){let v=0;const rr=R[q];for(let j=0;j<rr.k;j++)v+=rr.row[j]*(u[j]||0);u[rr.k]=-v/rr.pv;}
  const b=B(r,s);let ex=0,ey=0,gx=0;for(let i=0;i<6;i++){ex+=b.bx[i]*u[2*i];ey+=b.by[i]*u[2*i+1];gx+=b.by[i]*u[2*i]+b.bx[i]*u[2*i+1];}
  return[D[0]*ex+D[1]*ey,D[1]*ex+D[0]*ey,D[2]*gx];}
 return{K,stress};
}
/* geometri: xs[], top[], bot[] (m, zeminden) ; tw, Af (m2) dizileri */
function femModel(xs,top,bot,tw,Aft,Afb,ny,E,nu,fix){
 const nx=xs.length-1,nn=(nx+1)*(ny+1),N=nn*2,bw=2*(ny+1)+4;
 const X=new Float64Array(nn),Y=new Float64Array(nn);
 for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++){const n=i*(ny+1)+j;X[n]=xs[i];Y[n]=bot[i]+(top[i]-bot[i])*j/ny;}
 const A=new Float64Array(N*(bw)); /* A[i*bw + (i-j)] alt üçgen */
 const add=(i,j,v)=>{if(j<=i)A[i*bw+(i-j)]+=v;};
 const els=[];
 for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){const n=[i*(ny+1)+j,(i+1)*(ny+1)+j,(i+1)*(ny+1)+j+1,i*(ny+1)+j+1];
  const e=qm6([X[n[0]],Y[n[0]],X[n[1]],Y[n[1]],X[n[2]],Y[n[2]],X[n[3]],Y[n[3]]],tw,E,nu);e.n=n;els.push(e);
  const d=[];n.forEach(q=>d.push(2*q,2*q+1));for(let a=0;a<8;a++)for(let b=0;b<8;b++)add(d[a],d[b],e.K[a*8+b]);}
 const bars=[];
 for(let i=0;i<nx;i++)for(const j of[0,ny]){const a=i*(ny+1)+j,b=a+ny+1,dx=X[b]-X[a],dy=Y[b]-Y[a],L=Math.hypot(dx,dy),c=dx/L,s=dy/L,ar=(j?Aft[i]:Afb[i]),k=E*ar/L;
  const v=[-c,-s,c,s],d=[2*a,2*a+1,2*b,2*b+1];for(let p=0;p<4;p++)for(let q=0;q<4;q++)add(d[p],d[q],k*v[p]*v[q]);bars.push({a,b,c,s,L,j});}
 const pen=E*tw*1e4;fix.forEach(d=>{A[d*bw]+=pen;});
 /* Cholesky */
 for(let i=0;i<N;i++){const lo=Math.max(0,i-bw+1);for(let j=lo;j<=i;j++){let s=A[i*bw+i-j];const l2=Math.max(lo,j-bw+1);for(let k=l2;k<j;k++)s-=A[i*bw+i-k]*A[j*bw+j-k];
   if(i==j)A[i*bw]=Math.sqrt(s);else A[i*bw+i-j]=s/A[j*bw];}}
 function solve(F){const u=Float64Array.from(F);
  for(let i=0;i<N;i++){let s=u[i];for(let k=Math.max(0,i-bw+1);k<i;k++)s-=A[i*bw+i-k]*u[k];u[i]=s/A[i*bw];}
  for(let i=N-1;i>=0;i--){u[i]/=A[i*bw];const v=u[i];for(let k=Math.max(0,i-bw+1);k<i;k++)u[k]-=A[i*bw+i-k]*v;}
  const sx=new Float64Array(nn),sy=new Float64Array(nn),txy=new Float64Array(nn),ct=new Float64Array(nn),u8=new Float64Array(8);
  const rs=[[-1,-1],[1,-1],[1,1],[-1,1]];
  for(const e of els){for(let a=0;a<4;a++){u8[2*a]=u[2*e.n[a]];u8[2*a+1]=u[2*e.n[a]+1];}
   for(let a=0;a<4;a++){const s=e.stress(u8,rs[a][0]*GP*1.0,rs[a][1]*GP*1.0),q=e.n[a];sx[q]+=s[0];sy[q]+=s[1];txy[q]+=s[2];ct[q]++;}}
  const vm=new Float64Array(nn);for(let q=0;q<nn;q++){sx[q]/=ct[q]*1e6;sy[q]/=ct[q]*1e6;txy[q]/=ct[q]*1e6;vm[q]=Math.sqrt(sx[q]**2+sy[q]**2-sx[q]*sy[q]+3*txy[q]**2);}
  const ft=new Float64Array(nx+1),fb=new Float64Array(nx+1),c1=new Float64Array(nx+1),c2=new Float64Array(nx+1);
  for(const b of bars){const s=E*((u[2*b.b]-u[2*b.a])*b.c+(u[2*b.b+1]-u[2*b.a+1])*b.s)/b.L/1e6;const i=Math.floor(b.a/(ny+1));const T=b.j?ft:fb,C=b.j?c1:c2;T[i]+=s;C[i]++;T[i+1]+=s;C[i+1]++;}
  for(let i=0;i<=nx;i++){ft[i]/=c1[i];fb[i]/=c2[i];}
  let rr=0;fix.forEach(d=>rr=Math.max(rr,Math.abs(pen*u[d])));
  return{u,sx,sy,txy,vm,ft,fb,res:rr};}
 return{nx,ny,nn,X,Y,N,solve};
}
/* ---- yardımcı: yamalı yükü sütunlara dağıt ---- */
function patch(xs,arr,xa,xb,F,M,mom){ /* arr: sütun kuvveti */
 const n=80,l=xb-xa,xm=(xa+xb)/2,k=1/(1-1/(n*n)),nx=xs.length-1,x0=xs[0],h=(xs[nx]-x0)/nx;
 for(let i=0;i<n;i++){const x=xa+(i+.5)*l/n,q=(F/l+(M||0)*12*(x-xm)/(l**3)*k)*l/n;let t=(x-x0)/h;t=Math.max(0,Math.min(nx-1e-9,t));const c=Math.floor(t),f=t-c;arr[c]+=q*(1-f);arr[c+1]+=q*f;}
}
/* ================= ANA HESAP ================= */
function run(P){
 norm(P);const mm=1e-3,R={P};R.sc=SECT[P.sec];R.mw=matOf(P.mat,P,P.tw);R.mt=matOf(P.matt,P,P.tft);R.mb=matOf(P.matb,P,P.tfb);R.al=!!R.mw.al;R.mat=R.mw;
 const lip=R.sc.lip?P.lip*P.tw*1e-6:0,cov=x=>P.sec=='IL'&&x*1000>=P.cx1&&x*1000<=P.cx2?P.ct*P.cb*1e-6:0,cx=x=>cov(x)?P.ct:0;R.cx=cx;
 const secAt=x=>{const a=cov(x)*1e6;return section(a?Object.assign({},P,{tft:P.tft+a/P.bf,tfb:P.tfb+a/P.bfb}):P,hwAt(x));};
 const L=P.L*mm,W=P.W*mm,xk=P.kp*mm,xa0=xk+P.kpax*mm,n=P.nax,d=P.dax*mm,semi=P.sup=='king';
 let ax=[];for(let i=0;i<n;i++)ax.push(xa0+(i-(n-1)/2)*d);
 const lift=Math.min(P.lift||0,n-1),act=ax.slice(lift),na=act.length,xa=act.reduce((a,b)=>a+b,0)/na;
 R.ax=ax;R.act=act;R.xa=xa;R.xk=xk;R.L=L;R.lift=lift;R.na=na;
 const tyre=TYRE[P.tyre];
 /* yerleşim yükseklikleri */
 const drop=P.drop*mm,nk=P.nl*mm,tl=Math.max(.05,P.tl*mm),xK0=Math.min(0,xk-.25);
 const deck=P.deck*mm,plate=.03;
 const zTop=x=>{const b=deck-plate;return b+drop*(x<=nk?1:x>=nk+tl?0:1-(x-nk)/tl);};
 const hwAt=x=>{let h=x<=nk?P.hn:x>=nk+tl?P.hb:P.hn+(P.hb-P.hn)*(x-nk)/tl;const xr=(L-P.rl*mm);if(P.rl>0&&x>xr){h=P.hb+(P.hr-P.hb)*(x-xr)/(L-xr);}return h;};
 R.zTop=zTop;R.hwAt=hwAt;
 /* yükler */
 const items=P.items.map(it=>{const Li=it.L*mm*it.n+(it.n-1)*(it.gap||0)*mm,x0=it.x*mm,xc=x0+Li/2,m=it.kg*it.n,cz=(it.cz||50)/100,H=it.H*mm;
  const base=zTop(xc)+plate+(it.b||0)*mm;return{...it,Lt:Li,x0,xc,m,H,Wm:it.W*mm,ym:(it.y||0)*mm,base,hc:base+H*cz-zTop(xc),hg:base+H*cz};});
 R.items=items;const mp=items.reduce((a,b)=>a+b.m,0);R.mp=mp;
 const maks=P.maks*n,spr=Math.max(0,P.tare-maks),xs0=L*(P.tcg/100);R.spr=spr;R.xs0=xs0;
 const axc=ax.reduce((a,b)=>a+b,0)/n;
 /* statik zemin dengesi */
 const st=(list,k)=>{let K=0,A=0,s;list.forEach(o=>{s=split(o.m,o.xc,xk,xa);K+=s.k;A+=s.a;});s=split(spr,xs0,xk,xa);K+=s.k;A+=s.a;s=split(maks,axc,xk,xa);K+=s.k;A+=s.a;return{K,A,per:A/na,tot:K+A};};
 R.bos=st([]);R.dolu=st(items);R.stat=st;
 /* çekici */
 const T=P.tr=='4x2'?{nr:1,lim:11500}:{nr:2,lim:19000};
 const wb=P.wb*mm,of=P.of*mm;
 const trac=K=>{const f=of/wb;return{S:P.ts+K*f,D:P.td+K*(1-f)};};
 R.trac=semi?trac(R.dolu.K):null;R.tracB=semi?trac(R.bos.K):null;
 R.gl=groupLimit(na,d,P.cap);R.nt=1+T.nr;R.Dlim=T.lim;
 R.tl=semi?trainLimit(1+T.nr,na,d,items.some(i=>i.t=='kont40'||i.t=='kont40hc')):{v:na==1?18000:99999,row:'-'};
 R.gvw=P.tare+mp;R.gtw=semi?R.gvw+P.ts+P.td:R.gvw;
 R.tyreCap=tyre.load*tyre.per;
 R.grpCap=Math.min(R.gl.v,na*Math.min(P.cap,R.tyreCap));
 /* D değeri (R55) */
 if(semi){const TT=(P.ts+P.td+R.dolu.K)/1000,RR=R.gvw/1000,U=R.dolu.K/1000;R.Dv=g*0.6*TT*RR/(TT+RR-U);}
 /* ağırlık merkezleri */
 let mz=spr*(deck+.3)+maks*tyre.r,mx=spr*xs0+maks*axc,my=0;items.forEach(o=>{mz+=o.m*o.hg;mx+=o.m*o.xc;my+=o.m*o.ym;});
 R.hcg=mz/R.gvw;R.xcg=mx/R.gvw;R.ycg=my/R.gvw;R.xcp=mp?items.reduce((a,o)=>a+o.m*o.xc,0)/mp:0;
 R.srt=(P.track*mm/2-Math.abs(R.ycg))/R.hcg;
 R.sideR=.5+R.ycg/(P.track*mm);
 /* ---- yük durumları ---- */
 const cases=[{id:'bos',n:'Boş treyler',kv:1,ax:0,ay:0,e:1},{id:'dolu',n:'Yüklü, duruyor',kv:1,ax:0,ay:0},{id:'kasis',n:'Çukur / kasis',kv:P.kv,ax:0,ay:0},{id:'fren',n:'Ani fren',kv:1,ax:P.zb,ay:0},{id:'viraj',n:'Viraj',kv:1,ax:0,ay:P.ay}];
 if(P.damper)cases.push({id:'damper',n:'Damper kalkış anı',kv:1.1,ax:0,ay:0,dm:1});
 /* ---- FEM ağı ---- */
 const xR=L,nx=P.nx||170,ny=8,xs=[],top=[],bot=[],Aft=[],Afb=[];
 const tw=P.tw*(SECT[P.sec].nw||1)*mm;
 for(let i=0;i<=nx;i++){const x=xK0+(xR-xK0)*i/nx;xs.push(x);const hw=hwAt(x)*mm,zt=zTop(x);top.push(zt-P.tft*mm/2);bot.push(zt-P.tft*mm-hw-P.tfb*mm/2);
  const D=top[i]-bot[i],ex=tw*(D**3-hw**3)/12/(D*D/2);Aft.push(Math.max(1e-6,P.bf*P.tft*1e-6+(lip+cov(x))-ex));Afb.push(Math.max(1e-6,P.bfb*P.tfb*1e-6+(lip+cov(x))-ex));}
 const near=x=>Math.max(0,Math.min(nx,Math.round((x-xK0)/(xR-xK0)*nx)));
 const ck=near(xk),ca=near(xa),E=R.mw.E*1e9,nu=.3;
 const fem=femModel(xs,top,bot,tw,Aft,Afb,ny,E,nu,[2*(ck*(ny+1)),2*(ck*(ny+1))+1,2*(ca*(ny+1))+1]);
 R.fem=fem;R.xs=xs;R.top=top;R.bot=bot;
 const sec=xs.map(secAt);R.sec=sec;
 const nb=P.nb,sp=P.sp*mm,sides=nb==1?[0]:[1,-1];
 const ha=.5,hc=.38; /* makas ayağı / körük mesafesi (dingilden) */
 R.ha=ha;R.hc=hc;
 R.cases=cases.map(c=>{const beams=sides.map(sd=>{
  const Ft=new Float64Array(nx+1),Fb=new Float64Array(nx+1),Ht=new Float64Array(nx+1),Hb=new Float64Array(nx+1);
  let loads=[];const clampx=(a)=>Math.max(xK0+.01,Math.min(xR-.01,a));
  const list=c.e?[]:items;
  if(c.dm){let K=0,A=0;const x1=P.xcyl*mm,x2=P.xhin*mm;list.forEach(o=>{const s=split(o.m*g*c.kv,o.xc,x1,x2);K+=s.k*(nb==1?1:.5+sd*o.ym/sp);A+=s.a*(nb==1?1:.5+sd*o.ym/sp);});
   loads.push({F:K,xa:x1-.2,xb:x1+.2,h:0,xc:x1,z:zTop(x1)},{F:A,xa:x2-.15,xb:x2+.15,h:0,xc:x2,z:zTop(x2)});}
  else list.forEach(o=>{const f=nb==1?1:.5+sd*(o.ym+c.ay*o.hc)/sp,F=o.m*g*c.kv*f,cl=Math.min(o.Lt,Math.max(.1,(o.cl||o.L)*mm*(o.cm=='yay'?1:1)));
   if(o.cm=='uc'){const e=Math.min(.25,o.Lt/4);loads.push({F,two:1,xa:clampx(o.x0+.02),xb:clampx(o.x0+o.Lt-.02),e,h:o.hc,xc:o.xc,z:zTop(o.xc)});}
   else{const c2=o.n>1||cl>=o.Lt?o.Lt:cl;loads.push({F,xa:clampx(o.xc-c2/2),xb:clampx(o.xc+c2/2),h:o.hc,xc:o.xc,z:zTop(o.xc)});}});
  {const f=nb==1?1:.5+sd*c.ay*.3/sp;loads.push({F:spr*g*c.kv*f,xa:clampx(0),xb:xR-.001,h:0,xc:xs0,z:zTop(L/2),tare:1});}
  let W0=0,Mb=0;
  const seg=(a,b,F,M,z,H)=>{const t=new Float64Array(nx+1);patch(xs,t,a,b,F,M);for(let i=0;i<=nx;i++)Ft[i]-=t[i];if(H){const q=new Float64Array(nx+1);patch(xs,q,a,b,H,0);for(let i=0;i<=nx;i++)Ht[i]-=q[i];}};
  loads.forEach(o=>{const H=o.F*c.ax;/* öne devirme momenti: ön taraf daha çok basar (M<0 gradyan) */
   if(o.tare){const l=o.xb-o.xa,e=(xs0-(o.xa+o.xb)/2);seg(o.xa,o.xb,o.F,o.F*e,0,H);}
   else if(o.two){const l=o.xb-o.xa-o.e,dF=H*o.h/l;seg(o.xa,o.xa+o.e,o.F/2+dF,0,0,H/2);seg(o.xb-o.e,o.xb,o.F/2-dF,0,0,H/2);}
   else seg(o.xa,o.xb,o.F,-H*o.h,0,H);});
  /* denge: sütun kuvvetlerinden */
  let MA=0;for(let i=0;i<=nx;i++){W0-=Ft[i];MA+=-Ft[i]*(xa-xs[i])+(-Ht[i])*top[i];}
  const hk=bot[ck],Rk=MA/((xa-xk)+c.ax*hk),Ra=W0-Rk; /* zemin temas noktasına göre moment */
  /* king tablası */
  {const t=new Float64Array(nx+1),pl=semi?.35:.12;patch(xs,t,Math.max(xK0,xk-pl),xk+pl,Rk,0);const cx=t.reduce((a,v,i)=>a+v*xs[i],0);/* asimetri düzeltmesi */
   const mfix=Rk*xk-cx;t[ck+1]+=mfix/(xs[1]-xs[0]);t[ck]-=mfix/(xs[1]-xs[0]);
   for(let i=0;i<=nx;i++){Fb[i]+=t[i];Hb[i]+=(Rk?t[i]/Rk:0)*Rk*c.ax;}}
  act.forEach(x=>{const r=Ra/na,B=r*c.ax,arm=bot[near(x)],l=ha+hc,x1=x-ha,x2=x+hc;const t=new Float64Array(nx+1),q=new Float64Array(nx+1);
   patch(xs,t,x1-.12,x1+.12,r*hc/l-B*arm/l,0);patch(xs,t,x2-.1,x2+.1,r*ha/l+B*arm/l,0);patch(xs,q,x1-.12,x1+.12,B,0);for(let i=0;i<=nx;i++){Fb[i]+=t[i];Hb[i]+=q[i];}});
  const F=new Float64Array(fem.N);for(let i=0;i<=nx;i++){const b=2*(i*(ny+1)),t=b+2*ny;F[b]+=Hb[i];F[b+1]+=Fb[i];F[t]+=Ht[i];F[t+1]+=Ft[i];}
  const s=fem.solve(F);
  /* kiriş teorisi */
  const V=new Float64Array(nx+1),M=new Float64Array(nx+1),Nn=new Float64Array(nx+1),st=new Float64Array(nx+1),sb=new Float64Array(nx+1);
  let sv=0,sm=0,sn=0,sxy=0;
  for(let i=0;i<=nx;i++){if(i){sm+=sv*(xs[i]-xs[i-1]);}
   const yc=bot[i]-P.tfb*mm/2+sec[i].yb*mm;
   M[i]=sm+sxy-(-sn)*yc*1; Nn[i]=sn;V[i]=sv;
   /* bu sütundaki kuvvetler sonraki kesitlere */
   sv+=Ft[i]+Fb[i];sn-=Ht[i]+Hb[i];sxy+=Ht[i]*top[i]+Hb[i]*bot[i];
   V[i]=Math.abs(sv)>Math.abs(V[i])?sv:V[i];
   st[i]=Nn[i]/sec[i].A-M[i]*1e3/sec[i].Wt;sb[i]=Nn[i]/sec[i].A+M[i]*1e3/sec[i].Wb;}
  /* sehim teorisi */
  const th=new Float64Array(nx+1),v=new Float64Array(nx+1);for(let i=1;i<=nx;i++){const h=xs[i]-xs[i-1],k0=M[i-1]/(E*sec[i-1].I*1e-12),k1=M[i]/(E*sec[i].I*1e-12);th[i]=th[i-1]+h*(k0+k1)/2;v[i]=v[i-1]+h*th[i-1]+h*h*(2*k0+k1)/6;}
  const vk=v[ck],va=v[ca];for(let i=0;i<=nx;i++)v[i]-=vk+(va-vk)*(xs[i]-xs[ck])/(xs[ca]-xs[ck]);
  const uy=new Float64Array(nx+1);for(let i=0;i<=nx;i++)uy[i]=s.u[2*(i*(ny+1)+4)+1];
  let mxv=0,im=0,where='',jm=0;const gov={u:0,s:0};const gv=(v,m,i,j,w)=>{const u=v*P.gf/m.fd;if(u>gov.u)Object.assign(gov,{u,s:v,fd:m.fd,m,im:i,jm:j,w});};for(let i=0;i<=nx;i++){const D=top[i]-bot[i];const ct=(D+(P.tft+2*cx(xs[i]))*mm)/D,cb=(D+(P.tfb+2*cx(xs[i]))*mm)/D;s.ft[i]*=ct;s.fb[i]*=cb;gv(Math.abs(s.ft[i]),R.mt,i,ny,'üst flanş');gv(Math.abs(s.fb[i]),R.mb,i,0,'alt flanş');
   if(Math.abs(s.ft[i])>mxv){mxv=Math.abs(s.ft[i]);im=i;jm=ny;where='üst flanş';}if(Math.abs(s.fb[i])>mxv){mxv=Math.abs(s.fb[i]);im=i;jm=0;where='alt flanş';}
   for(let j=0;j<=ny;j++){const q=i*(ny+1)+j;gv(s.vm[q],R.mw,i,j,'gövde sacı');if(s.vm[q]>mxv){mxv=s.vm[q];im=i;jm=j;where='gövde sacı';}}}
  let bt=0,ib=0;for(let i=0;i<=nx;i++){const a=Math.max(Math.abs(st[i]),Math.abs(sb[i]));if(a>bt){bt=a;ib=i;}}
  let dm=0,id=0;for(let i=0;i<=nx;i++)if(Math.abs(uy[i])>Math.abs(dm)){dm=uy[i];id=i;}
  let vmx=0,iv=0;for(let i=0;i<=nx;i++)if(Math.abs(V[i])>Math.abs(vmx)){vmx=V[i];iv=i;}
  return{sd,Rk,Ra,s,V,M,N:Nn,st,sb,v,uy,max:mxv,im,jm,where,gov,bt,ib,dm,id,vmx,iv,res:s.res/Math.max(1,W0),W0};});
  let w=0;beams.forEach((b,i)=>{if(b.gov.u>beams[w].gov.u)w=i;});
  const K=beams.reduce((a,b)=>a+b.Rk,0)/g,A=beams.reduce((a,b)=>a+b.Ra,0)/g+maks*(c.kv>1?1:1);
  return{...c,beams,w,K,A,per:A/na,max:Math.max(...beams.map(b=>b.max)),gov:beams[w].gov};});
 /* zeminde yön payı (viraj) */
 R.cv={dl:c=>0};
 R.lat=(ay)=>{const s=(R.ycg+ay*R.hcg)/(P.track*mm);return{R:.5+s,L:.5-s};};
 checks(R);return R;
}
/* ---- kaynak ---- */
function fvwd(fu,bw,gm){return fu/(Math.sqrt(3)*bw*gm);}
function weldDir(sn,tn,tp){return Math.sqrt(sn*sn+3*(tn*tn+tp*tp));}
function throat(P){const w=WELD[P.wt];if(w.full)return Math.min(P.tw,99);if(P.wt=='kismi')return Math.min(P.tw/2,P.pen+P.a*0);return P.a;}
/* ---- yorulma ---- */
function fatN(ds,cat,gmf,m){m=m||3;const c=cat/gmf,D=c*Math.pow(.4,1/m),Lc=D*Math.pow(.05,1/(m+2));if(ds<=Lc)return Infinity;if(ds>=D)return 2e6*Math.pow(c/ds,m);return 5e6*Math.pow(D/ds,m+2);}
/* Eurocode 9-1-3 Ek J karşılıkları: [sınıf, eğim] */
const FATAL={160:[71,7],112:[45,4.3],100:[45,4.3],80:[36,3.4],71:[28,3.4],56:[23,3.4],40:[18,3.4]};
/* ---- yük bağlama EN 12195-1 ---- */
function lashSlide(m,c,mu,al,FT,fs){return Math.max(0,(c-mu)*m*g*fs/(2*mu*Math.sin(al)*FT));}
function lashMass(n,c,mu,al,FT,fs){return 2*n*mu*Math.sin(al)*FT/((c-mu)*g*fs);}
function springMass(LC,al,be,mu,fm,c){return 2*LC*(fm*mu*Math.sin(al)+Math.cos(al)*Math.cos(be))/(g*(c-fm*mu));}
function tipMass(n,cy,d,b,w,al,FT,fs){return n*FT*w*Math.sin(al)/(g*(cy*d-b)*fs);}
function lashing(R,o){const P=R.P,W=P.W*1e-3,w=o.Wm,h=o.H+(o.b||0)*1e-3;
 if(o.sec=='yok')return null;
 const m=o.kg,rows=o.n,mu=o.mu;
 if(o.sec=='zincir'){const a=35*Math.PI/180,b=35*Math.PI/180,f=.75*mu,F=c=>Math.max(0,m*g*(c-f));
  const lf=F(.8)/(2*(f*Math.sin(a)+Math.cos(a)*Math.cos(b))),lb=F(.5)/(2*(f*Math.sin(a)+Math.cos(a)*Math.cos(b))),ls=F(.5)/(2*(f*Math.sin(a)+Math.cos(a)*Math.sin(b)));
  const need=Math.max(lf,lb,ls)/10,CH=[[8,4000],[10,6300],[13,10000],[16,16000]],c=CH.find(q=>q[1]>=need);let pairs=1,cc=c;if(!c){pairs=2;cc=CH.find(q=>q[1]>=need/2)||CH[3];}
  return{zincir:1,need,chain:cc[0],LC:cc[1],n:4*pairs,tot:4*pairs*rows,al:35,mu,m,fit:need/pairs<=cc[1],gov:need*10==ls?'yana kayma':'öne kayma'};}
 let al=Math.atan2(h,Math.max(.02,(W-w)/2));al=Math.min(al,Math.PI/2*.97);
 const FT=P.stf*10,r={al:al*180/Math.PI,mu,m};
 const cap=o.blk?(P.kod=='XL'?.5*m*g:P.kod=='L'?Math.min(.4*m*g,50000*m*rows/Math.max(1,R.mp)/rows):0):0;r.cap=cap;
 r.fwd=mu>=.8?0:Math.max(0,((.8-mu)*m*g-cap))*1.25/(2*mu*Math.sin(al)*FT);r.side=lashSlide(m,.5,mu,al,FT,1.1);r.back=lashSlide(m,.5,mu,al,FT,1.1);
 const d=o.H*(o.cz||50)/100,b=w/2;const t1=.5*d-b;r.tip=t1>0?Math.max(m*g*t1*1.1/(FT*w*Math.sin(al)),(.6*d-b)*m*g*1.1/(.5*P.lc*10*w*Math.sin(al))):0;
 const tl=.8*d-o.L*1e-3/2;r.tipf=(!(o.blk&&P.kod!='yok')&&tl>0)?2*tl*m*g*1.25/(FT*Math.sin(al)*o.L*1e-3):0;
 const mx=Math.max(r.fwd,r.side,r.back,r.tip,r.tipf),mn=o.L>=6000?Math.ceil(o.L/3000)+1:o.L>=2000?2:1;r.n=Math.max(mn,Math.ceil(mx-1e-6));r.min=mn;r.tot=r.n*rows;
 r.gov=mx<=mn?'en az kayış kuralı':mx==r.fwd?'öne kayma':mx==r.tip?'yana devrilme':mx==r.tipf?'öne devrilme':'yana kayma';
 r.fit=r.n<=Math.max(2,Math.floor(o.L/400));
 return r;}
/* ---- KONTROLLER ---- */
function checks(R){
 const P=R.P,m=R.mw,mt0=R.mt,mb=R.mb,al=R.al,X=(a,b)=>al?b:a,SC=R.sc,fil=FILLER[P.fil],g2=1.25,ch=[],eps=m.eps;
 R.eps=eps;
 const semi=P.sup=='king',N1=v=>Math.round(v);
 const add=(id,grp,n,val,lim,u,std,plain,fix,det,opt)=>{const r=val/lim;ch.push(Object.assign({id,grp,n,val,lim,u,r,ok:r<=1.0005,std,plain,fix,det},opt||{}));};
 const S=R.dolu;
 /* yasal */
 add('grup','yol','Dingil grubu yükü (yola basan)',S.A,R.gl.v,'kg','KTY md.128 · 96/53/AT Ek I-3',`Arkadaki ${R.na} dingilin toplam yükü. Yolu bozmamak için yasa bir üst sınır koyar.`,'Yükü öne kaydırın veya azaltın.',
  [['Moment dengesi','R<sub>dingil</sub> = Σ m·(x − x<sub>king</sub>) / (x<sub>dingil</sub> − x<sub>king</sub>)'],['Yükten gelen',`${N1(R.mp)} kg × (${(R.xcp).toFixed(3)} − ${R.xk.toFixed(3)}) / ${(R.xa-R.xk).toFixed(3)} = ${N1(R.mp*(R.xcp-R.xk)/(R.xa-R.xk))} kg`],['Boş treylerden gelen',`${N1(R.bos.A)} kg`],['Sınır',`${R.na} dingil, ara ${(P.dax/1000).toFixed(2)} m → ${R.gl.v} kg`]],{row:R.gl.row});
 add('aks','yol','Bir dingile düşen yük',S.per,P.cap,'kg','Dingil etiketi (üretici)','Süspansiyon yükü dingillere eşit paylaştırır. Her dingilin kendi taşıma sınırı vardır.','Dingil sayısını artırın veya yükü öne alın.',[['Hesap',`${N1(S.A)} / ${R.na} = ${N1(S.per)} kg`],['Sınır',`Dingil etiketi: ${P.cap} kg`]]);
 add('lastik','yol','Lastik yükü',S.per/TYRE[P.tyre].per*(1+2*Math.abs(R.ycg)/(P.track*1e-3)),TYRE[P.tyre].load,'kg','ETRTO yük indeksi (LI)','En çok yüklenen lastiğe düşen ağırlık. Yük yana kaçıksa o taraf artar.','Yükü ortalayın veya daha yüksek indeksli lastik seçin.',[['Hesap',`${N1(S.per)} kg ÷ ${TYRE[P.tyre].per} lastik × ${(1+2*Math.abs(R.ycg)/(P.track*1e-3)).toFixed(3)} (yana kaçıklık) `],['Sınır',`${TYRE[P.tyre].n} → ${TYRE[P.tyre].load} kg`]]);
 if(semi){
  add('king','yol','King pimine (5. teker) binen yük',S.K,P.ucap,'kg','UN R55 (U değeri) · ISO 337 / ISO 4086','Treylerin ön tarafından çekicinin tablasına binen ağırlık.','Yükü arkaya kaydırın.',[['Hesap',`Toplam ${N1(R.gvw)} − dingil ${N1(S.A)} = ${N1(S.K)} kg`],['Sınır',`5. teker etiketindeki U değeri: ${P.ucap} kg`]]);
  add('dval','yol','Çekme kuvveti dayanımı (D değeri)',R.Dv,P.dcap,'kN','UN R55 (D değeri)','Kalkış ve frende king piminin yatay zorlanması.','D değeri daha yüksek king pimi / 5. teker kullanın.',[['Formül','D = g · 0,6·T·R / (T + R − U)'],['T (çekici + king yükü)',((P.ts+P.td+S.K)/1000).toFixed(2)+' t'],['R (dolu treyler)',(R.gvw/1000).toFixed(2)+' t'],['U (king yükü)',(S.K/1000).toFixed(2)+' t'],['Sonuç',R.Dv.toFixed(1)+' kN']]);
  add('surus','yol','Çekici ön dingili',R.trac.S,P.scap,'kg','KTY md.128 · dingil etiketi','King yükünün bir kısmı ön dingile gider.','Yükü arkaya kaydırın.',[['Hesap',`${P.ts} + ${N1(S.K)} × ${P.of}/${P.wb} = ${N1(R.trac.S)} kg`]]);
  add('tahrik','yol','Çekici arka (tahrik) dingili',R.trac.D,R.Dlim,'kg','KTY md.128 · 96/53/AT Ek I-3.4','King yükünün büyük kısmı çekicinin arka dingiline gider.','Yükü arkaya kaydırın.',[['Hesap',`${P.td} + ${N1(S.K)} × (1 − ${P.of}/${P.wb}) = ${N1(R.trac.D)} kg`],['Sınır',P.tr=='4x2'?'Tahrikli tek dingil: 11 500 kg':'İki dingilli arka grup: 19 000 kg (çift lastik + havalı süspansiyon)']],{row:P.tr=='4x2'?'tah':'m2'});
  const dr=.25*R.gtw;if(R.mp>0)add('min25','yol','Tahrik dingilinde en az yük (yol tutuş)',dr,R.trac.D,'kg','96/53/AT Ek I-4.1','Çekici tekerleri patinaj yapmasın diye toplam ağırlığın en az %25’i tahrik dingilinde olmalı.','Yükü öne kaydırın.',[['Gerekli',`0,25 × ${N1(R.gtw)} = ${N1(dr)} kg`],['Olan',`${N1(R.trac.D)} kg`]],{min:1});
  add('katar','yol','Çekici + treyler toplam ağırlığı',R.gtw,R.tl.v,'kg','KTY md.128 · 96/53/AT Ek I-2','Yoldaki tüm aracın ağırlığı.','Yük miktarını azaltın.',[['Hesap',`Çekici ${P.ts+P.td} + treyler ${P.tare} + yük ${N1(R.mp)} = ${N1(R.gtw)} kg`]],{row:R.tl.row});
 }else if(P.sup=='on') add('king','yol','Ön dingil yükü',S.K,Math.min(10000,P.ucap),'kg','KTY md.128','Tam römorkta ön taraf çekiciye değil, kendi ön dingiline basar.','Yükü arkaya kaydırın.',[['Hesap',`${N1(R.gvw)} − ${N1(S.A)} = ${N1(S.K)} kg`]],{row:'tek'});
 else {add('king','yol','Çeki halkasına binen yük (S değeri)',Math.abs(S.K),P.ucap,'kg','UN R55 (S değeri)','Merkezi dingilli römorkta çeki okuna binen dikey ağırlık. Eksi çıkarsa çeki oku yukarı kalkıyor demektir.','Yükü dingile göre ortalayın.',[['Hesap',`${N1(S.K)} kg`]]);
  }
 if(S.K<0)add('kalk','yol','Ön taraf yukarı kalkıyor',1,.001,'','Statik denge','Yük çok arkada: treylerin önü havaya kalkar.','Yükü mutlaka öne alın.',[['Ön destek yükü',N1(S.K)+' kg']]);
 const wmax=Math.max(P.W,...R.items.map(o=>o.W+2*Math.abs(o.y||0))),gen=P.body=='frigo'?2600:2550;
 add('en','yol','Genişlik',wmax,gen,'mm','KTY md.128 · 96/53/AT Ek I-1.2','Yük dahil en geniş yer.','Aşarsa Karayolları’ndan özel yük izni gerekir.',[['En geniş yer',wmax+' mm'],['Sınır',gen+' mm']],{permit:1});
 const hmax=Math.max(P.deck,...R.items.map(o=>(o.base+o.H)*1000));add('boy','yol','Yükseklik',hmax,4000,'mm','KTY md.128 · 96/53/AT Ek I-1.3','Yerden en yüksek noktaya.','Aşarsa özel yük izni gerekir; köprü altına dikkat.',[['Hesap',`platform ${P.deck} + yük = ${N1(hmax)} mm`]],{permit:1});
 if(semi)add('arka','yol','King piminden treyler arkasına mesafe',P.L-P.kp,12000,'mm','96/53/AT Ek I-1.6','Dönüşte arkanın savrulmaması için sınır.','Treyler boyunu veya king yerini değiştirin.',[['Hesap',`${P.L} − ${P.kp} = ${P.L-P.kp} mm`]],{permit:1});
 if(R.na>3)add('dorddingil','yol','Üçten fazla dingil',R.na,3,'dingil','KTY md.128 · Özel Yük Taşıma Yönetmeliği','Yönetmelik tablosu en çok 3’lü dingil grubunu tanımlar.','Karayolları Genel Müdürlüğü’nden özel yük izni alın; dingil sınırı izinde yazar.',[['Program','Dingil etiketi × dingil sayısı alındı']],{permit:1});
 add('dev','yol','Virajda devrilme (rijit gövde)',P.ay,R.srt*.75,'g','Statik devrilme eşiği · UN R111 yaklaşımı','Ağırlık merkezi ne kadar yüksekse devrilme o kadar kolay olur.','Yükü alçaltın, ortalayın.',[['Ağırlık merkezi yüksekliği',(R.hcg*1000).toFixed(0)+' mm'],['Eşik = yarım iz / yükseklik',R.srt.toFixed(3)+' g'],['Lastik ve süspansiyon esnemesi payı','×0,75 (güvenli taraf kabulü)'],['Virajda kabul edilen yanal ivme',P.ay+' g']]);
 /* dayanım */
 const cs=R.cases.filter(c=>c.id!='bos');let w=cs[0];cs.forEach(c=>{if(c.gov.u>w.gov.u)w=c;});R.worst=w;const bw=w.beams[w.w];
 const G=bw.gov;
 add('von','sasi','Ana kiriş gerilmesi (von Mises)',G.s*P.gf,G.fd,'MPa',X('EN 1993-1-1 md. 6.2.1(5)','EN 1999-1-1 md. 6.2.1, 6.1.6'),(al?'Alüminyumun':'Çeliğin')+' içindeki en büyük zorlanma. İzin verilen değeri geçerse şasi kalıcı eğilir.','Flanş veya gövde sacını kalınlaştırın, gövdeyi yükseltin ya da daha dayanıklı malzeme seçin.',
  [['Koşul',X('√(σ<sub>x</sub>² + σ<sub>z</sub>² − σ<sub>x</sub>σ<sub>z</sub> + 3τ²) ≤ f<sub>y</sub> / γ<sub>M0</sub>','√(σ<sub>x</sub>² + σ<sub>z</sub>² − σ<sub>x</sub>σ<sub>z</sub> + 3τ²) ≤ f<sub>o,haz</sub> / γ<sub>M1</sub>')],['En kötü durum',w.n],['Yeri',`önden ${(R.xs[G.im]*1000).toFixed(0)} mm, ${G.w}`],['Bu parçanın malzemesi',G.m.n],['Sonlu eleman sonucu',G.s.toFixed(1)+' MPa'],['× yük katsayısı γF',P.gf],['Klasik kiriş formülü (en büyük σ)',bw.bt.toFixed(1)+' MPa'],...(al?[['Kaynaksız akma f<sub>o</sub>',G.m.fy+' MPa'],['Kaynak ısısından sonra f<sub>o,haz</sub>',G.m.fyh+' MPa'],['İzin verilen','/ 1,10 = '+G.fd.toFixed(0)+' MPa']]:[['f<sub>y</sub> (bu kalınlıkta)',G.fd+' MPa']])]);
 R.sf=P.gf/G.u;
 {const A=[['gövde sacı',P.tw,m],['üst flanş',P.tft,mt0],['alt flanş',P.tfb,mb]].map(q=>[...q,q[1]/q[2].tmax]).reduce((a,b)=>b[3]>a[3]?b:a);if(A[3]>1)add('kalin','sasi','Bu malzeme bu kalınlıkta üretilmiyor',A[1],A[2].tmax,'mm',A[2].std,`${A[2].n}, standartta en çok ${A[2].tmax} mm kalınlığa kadar tanımlıdır.`,'Kalın sac için S690QL gibi kalın üretilen bir malzeme seçin veya sacı inceltin.',[['Parça',A[0]],['Malzeme',A[2].n]]);}
 if(!al){const h=Math.max(m.fy,mt0.fy,mb.fy);if(h>700)add('yuksek','sasi','S700’den dayanıklı çelik',h,700,'MPa','EN 1993-1-12 kapsamı','Eurocode 3’ün kaynaklı bağlantı kuralları S700’e kadar yazılmıştır.','Üretici kılavuzuna uyun; kaynaklı deneme parçasını test ettirin.',[['En yüksek akma',h+' MPa']],{info:1});}
 /* yerel burkulma */
 {const c=SC.box?0:SC.c2?P.bf/2-P.tw:SC.c?P.bf-P.tw:(P.bf-P.tw)/2,inn=SC.box||SC.lip,A=[];const ls=(q,i)=>al?(i?(q.bc=='A'?18:15):(q.bc=='A'?5:4))*q.eps:(i?42:14)*q.eps;
  A.push(['Üst flanş',inn?P.bf-2*P.tw:c,P.tft,mt0,inn]);if(SC.om)A.push(['Alt dudak',P.bfb/2-P.tw,P.tfb,mb,0]);else A.push(['Alt flanş',inn?P.bfb-2*P.tw:SC.c2?P.bfb/2-P.tw:SC.c?P.bfb-P.tw:(P.bfb-P.tw)/2,P.tfb,mb,inn]);
  const q=A.map(z=>[...z,z[1]/z[2],ls(z[3],z[4])]).reduce((a,b)=>b[5]/b[6]>a[5]/a[6]?b:a);
  add('fl','sasi','Flanş kenarı buruşma sınırı',q[5],q[6],'c/t',X('EN 1993-1-1 Tablo 5.2','EN 1999-1-1 Tablo 6.2'),'Flanş çok geniş ve inceyse kenarı dalgalanır.','Flanşı kalınlaştırın veya daraltın.',[['Parça',q[0]],['Serbest genişlik c',q[1].toFixed(1)+' mm'],['c/t',q[5].toFixed(1)],['Sınır',(al?`β3 (${q[4]?'iki kenarı tutulu':'serbest kenar'}, kaynaklı, sınıf ${q[3].bc}) × ε, ε = √(250/${q[3].fy})`:`${q[4]?42:14} × ε, ε = √(235/${q[3].fy})`)+` = ${q[6].toFixed(1)}`]]);}
 const hwm=Math.max(P.hn,P.hb),wr=hwm/P.tw,ks=23.9;let lp,rho;if(al){const b=.4*wr/eps,A=m.bc=='A';lp=b;rho=b<=(A?18:15)?1:Math.min(1,(A?29:25)/b-(A?198:150)/(b*b));}else{lp=wr/(28.4*eps*Math.sqrt(ks));rho=lp<=.5+Math.sqrt(.085+.055)?1:Math.min(1,(lp-.11)/(lp*lp));}
 let webS=0;cs.forEach(c=>c.beams.forEach(b=>{for(let i=0;i<R.xs.length;i++){const s=R.sec[i];webS=Math.max(webS,Math.abs(b.M[i])*1e9/1e6*(Math.max(s.yt-P.tft,s.yb-P.tfb))/s.I);}}));
 add('gb','sasi','Gövde sacı eğilmede buruşma',webS*P.gf,rho*m.fd,'MPa',X('EN 1993-1-5 md. 4.4 ve 10','EN 1999-1-1 md. 6.1.5'),'İnce ve yüksek gövde sacı, akmadan önce dalgalanabilir.','Gövde sacını kalınlaştırın.',[['h/t',wr.toFixed(1)],[al?'Narinlik β/ε (β = 0,4·h/t)':'Narinlik λ<sub>p</sub>',lp.toFixed(3)],['Azaltma katsayısı ρ',rho.toFixed(3)],['Gövde kenarındaki gerilme × γF',(webS*P.gf).toFixed(1)+' MPa']]);
 let sh={r:0};const eta=al||m.fy>460||m.ss?1:1.2;
 cs.forEach(c=>c.beams.forEach(b=>{for(let i=0;i<R.xs.length;i++){const s=R.sec[i],hw=s.hw,a=P.stf2>0?P.stf2:1e5,ar=a/hw,kt=ar>=1?5.34+4/(ar*ar):4+5.34/(ar*ar),lw=.81*hw/P.tw*Math.sqrt(m.fy/(m.E*1000*kt)),chi=lw<.83/eta?eta:.83/lw;const Rd=chi*m.fd*hw*s.tw/Math.sqrt(3)/1000,Ed=Math.abs(b.V[i])/1000*P.gf;if(Ed/Rd>sh.r)sh={r:Ed/Rd,Ed,Rd,lw,chi,kt,x:R.xs[i],c:c.n,hw};}}));
 add('ks','sasi','Gövde sacı kesme ve buruşma',sh.Ed,sh.Rd,'kN',X('EN 1993-1-5 md. 5.2–5.3','EN 1999-1-1 md. 6.7.4'),'King pimi ve dingil üstünde gövde sacı makas gibi zorlanır.','O bölgeye berkitme sacı (perde) koyun veya gövdeyi kalınlaştırın.',[['Yer',`önden ${(sh.x*1000).toFixed(0)} mm (${sh.c})`],['k<sub>τ</sub>',sh.kt.toFixed(2)],['λ<sub>w</sub>',sh.lw.toFixed(3)],['χ<sub>w</sub>',sh.chi.toFixed(3)],['V<sub>b,Rd</sub> = χ·f<sub>y</sub>·h·t/√3',sh.Rd.toFixed(1)+' kN']]);
 /* yanal burulma */
 {const s=R.sec[bw.ib],Ifz=P.tft*(SC.c?.33:1)*P.bf**3/12,Afw=P.bf*P.tft+s.hw*s.tw/6,ifz=Math.sqrt(Ifz/Afw),l1=Math.PI*Math.sqrt(mt0.E*1000/mt0.fy),lam=.94*P.ts2/(ifz*l1),lim=.5*(mt0.fd/(Math.max(1,bw.bt)*P.gf));
 if(!SC.box)add('ltb','sasi','Kiriş yana devrilme (yanal burulma)',lam,Math.max(.5,lim),'λ','EN 1993-1-1 md. 6.3.2.4','Traversler seyrekse kirişin basınç flanşı yana kaçar.','Travers aralığını azaltın.',[['Travers aralığı L<sub>c</sub>',P.ts2+' mm'],['i<sub>f,z</sub>',ifz.toFixed(1)+' mm'],['λ<sub>f</sub>',lam.toFixed(3)],['Sınır λ<sub>c0</sub>·M<sub>c,Rd</sub>/M<sub>Ed</sub>',Math.max(.5,lim).toFixed(3)]]);}
 /* travers */
 if(P.trav){let q=0,wi=0,nm='',mx=0,tM=0;R.items.forEach(o=>{if(o.cm=='uc')return;const lc=o.n>1?o.Lt:Math.min(o.Lt,(o.cl||o.L)*1e-3),qq=o.m*g*P.kv/lc*(P.ts2*1e-3)/o.Wm,wd=o.Wm,s=P.nb==1?.2:P.sp*1e-3;const can=wd>s?qq*((wd-s)/2+Math.abs(o.ym))**2/2:0,mid=Math.abs(qq*wd*wd/8-qq*wd*s/4);const M=Math.max(can,mid);if(M>tM){tM=M;q=qq;wi=wd;nm=o.ad;}});
  const T=P,Iu=(T.tb*T.th**3-(T.tb-T.tt)*(T.th-2*T.tt)**3)/12,Wu=Iu/(T.th/2),mt=matOf(P.tmat,P,P.tt);R.mtr=mt;R.trW=Wu;R.trM=tM;R.trs=tM*1e3/Wu;
  add('trav','sasi','Travers (enine kiriş) gerilmesi',R.trs*P.gf,mt.fd,'MPa',mt.al?'EN 1999-1-1 md. 6.2.5':'EN 1993-1-1 md. 6.2.5','Yükü önce traversler taşır, sonra ana kirişe verir.','Travers aralığını azaltın veya daha yüksek profil kullanın.',[['Malzeme',mt.n],['En çok zorlayan yük',nm||'-'],['Travers başına yük (çukurda)',(q*wi/g).toFixed(0)+' kg'],['Eğilme momenti',(tM/1000).toFixed(2)+' kNm'],['W (U '+T.th+'×'+T.tb+'×'+T.tt+')',(Wu/1000).toFixed(1)+' cm³'],['σ = M/W',R.trs.toFixed(1)+' MPa']]);
 }
 /* sehim: yalnız bilgi */
 const cd=R.cases[1],b0=cd.beams[cd.w],Lsp=(R.xa-R.xk);R.sehim=b0;
 let dsp=0,ids=0;for(let i=0;i<R.xs.length;i++){if(R.xs[i]>=R.xk&&R.xs[i]<=R.xa&&Math.abs(b0.uy[i])>Math.abs(dsp)){dsp=b0.uy[i];ids=i;}}R.dsp=dsp;R.ids=ids;
 add('seh','sasi','Esneme (sehim), yüklü dururken',Math.abs(dsp)*1000,Lsp*1000/300,'mm','Kılavuz değer L/300 (standart şartı değil)','Yük binince şasi ne kadar çöker. Çok esnerse kapılar ve branda sıkışır.','Gövdeyi yükseltin; ters sehim (ön kamburluk) verin.',[['King–dingil arası',(Lsp*1000).toFixed(0)+' mm'],['Çökme yeri',`önden ${(R.xs[ids]*1000).toFixed(0)} mm`],['Kiriş teorisi',(Math.abs(b0.v[ids])*1000).toFixed(2)+' mm (kayma payı hariç)']],{info:1});
 /* kaynak */
 const wd=WELD[P.wt],welded=!!SC.weld,parts=SC.multi?[m,mt0,mb]:[m];let fuw,bet=1,lim,wk;
 if(al){const q=parts.map(z=>{const fw=P.fil=='AL4043'?(FW4043[z.k]||0):z.fw;return{z,v:Math.min(fw,z.fuh*Math.SQRT2),fw};}).reduce((a,b)=>b.v<a.v?b:a);fuw=q.v;wk=q.z;lim=Math.max(.1,fuw)/g2;if(!q.fw)add('tel','kaynak','Kaynak teli bu alaşıma uygun değil',2,1,'','EN 1999-1-1 Tablo 8.8',`4043A tel, ${wk.n} ile kullanılmaz.`,'5356 teli seçin.',[['Alaşım',wk.n]]);}
 else{const q=parts.map(z=>({z,f:Math.min(z.fu,fil.fu)})).map(z=>({...z,v:z.f/z.z.bw})).reduce((a,b)=>b.v<a.v?b:a);fuw=q.f;bet=q.z.bw;wk=q.z;lim=fuw/(bet*g2);}
 R.fuw=fuw;R.bet=bet;R.welded=welded;R.wlim=lim;
 const limT=al?`f<sub>w</sub>/γ<sub>Mw</sub> = ${fuw.toFixed(0)} / 1,25 = ${lim.toFixed(0)} MPa (${wk.n}, tel ${fil.n})`:`${fuw} / (${bet} × 1,25) = ${lim.toFixed(0)} MPa (zayıf olan: ${wk.fu<=fil.fu?wk.n:'tel '+fil.n})`,wS=X('EN 1993-1-8 md. 4.5.3.2 (denk. 4.1)','EN 1999-1-1 md. 8.6.3.3');
 if(welded){let q={v:0};cs.forEach(c=>c.beams.forEach(b=>{for(let i=0;i<R.xs.length;i++){const s=R.sec[i],Q=Math.max(s.Qt,s.Qb),v=Math.abs(b.V[i])*Q/s.I;if(v>q.v)q={v,x:R.xs[i],c:c.n,V:Math.abs(b.V[i]),Q,I:s.I};}}));
  const duty=P.wt=='aralikli'?P.wl/(P.wl+P.wg):1,a=throat(P),nl=SC.box?2:wd.sides;R.q=q;R.aeff=a;R.duty=duty;R.nl=nl;
  const tau=q.v*P.gf/(nl*a*duty);R.tauw=tau;
  if(wd.full)add('kay','kaynak','Gövde–flanş kaynağı (tam nüfuziyet)',q.v*P.gf/(P.tw*(SC.nw||1)),m.fd/Math.sqrt(3),'MPa',X('EN 1993-1-8 md. 4.7.1','EN 1999-1-1 md. 8.6.3.2'),'Tam nüfuziyetli kaynak ana malzeme kadar dayanır; bu yüzden sac kontrol edilir.','Gövdeyi kalınlaştırın.',[['Kesme akışı q = V·S/I',q.v.toFixed(1)+' N/mm']]);
  else add('kay','kaynak','Gövde–flanş kaynağı',weldDir(0,0,tau),lim,'MPa',wS,'Flanşı gövdeye bağlayan dikiş. Kaynak inceyse boydan yırtılır.','Kaynak kalınlığını (a) artırın veya çift taraf yapın.',
   [['Kesme akışı q = V·S/I',`${(q.V/1000).toFixed(1)} kN × ${(q.Q/1000).toFixed(0)} cm³ / ${(q.I/1e4).toFixed(0)} cm⁴ = ${q.v.toFixed(1)} N/mm`],['Yer',`önden ${(q.x*1000).toFixed(0)} mm (${q.c})`],['Etkin kaynak kalınlığı a',a.toFixed(1)+' mm × '+nl+' dikiş'+(duty<1?' × doluluk '+duty.toFixed(2):'')],['τ<sub>∥</sub> = q·γF/(n·a)',tau.toFixed(1)+' MPa'],['Koşul','√(σ<sub>⊥</sub>² + 3(τ<sub>⊥</sub>² + τ<sub>∥</sub>²)) ≤ '+X('f<sub>u</sub>/(β<sub>w</sub>·γ<sub>M2</sub>)','f<sub>w</sub>/γ<sub>Mw</sub>')],['Sınır',limT]]);
  if(!wd.full){const tm=Math.max(P.tft,P.tfb,P.tw),amin=Math.max(3,Math.sqrt(tm)-.5),amax=.7*Math.min(P.tw,P.tft,P.tfb);R.amin=amin;R.amax=amax;
   add('amin','kaynak','Kaynak kalınlığı en az',amin,a,'mm',X('EN 1993-1-8 md. 4.5.2 · DIN EN 1993-1-8/NA','EN 1999-1-1 md. 8.6.3 · uygulama kuralı'),'Kaynak çok inceyse kalın sacın yanında hızla soğur ve çatlar.','a değerini artırın.',[['En az',`büyük olan: 3 mm ve √${tm} − 0,5 = ${(Math.sqrt(tm)-.5).toFixed(1)} mm`]],{min:1});
   if(P.wt!='kismi')add('amax','kaynak','Kaynak kalınlığı en çok',a,Math.max(amax,3),'mm','Uygulama kuralı: a ≤ 0,7·t','Fazla kaynak ince sacı yakar ve şasiyi çektirir.','a değerini azaltın.',[['0,7 × en ince sac',amax.toFixed(1)+' mm']],{info:1});}
 }
 /* makas ayağı kaynağı: fren */
 {const f=R.cases.find(c=>c.id=='fren'),b=f.beams[f.w],r=b.Ra/R.na,B=r*P.zb*P.gf,hh=P.hbk,l=P.lbk-2*P.abk,a=P.abk,Ww=2*a*l*l/6,Aw=2*a*l,vh=(b.Ra/R.na)*P.gf*R.hc/(R.ha+R.hc);
 const s=B*hh/Ww,tp=B/Aw,sn=s/Math.SQRT2;const vme=weldDir(sn,sn,tp);R.brF=B;
 add('ayak','kaynak','Dingil askı ayağı kaynağı (frende)',vme,lim,'MPa',wS,'Fren yapınca dingil arkada kalmak ister; bütün kuvvet askı ayağının kaynağından geçer.','Kaynak boyunu veya kalınlığını artırın; ayağa yan destek (diyagonal) koyun.',[['Bir ayağa gelen fren kuvveti × γF',(B/1000).toFixed(1)+' kN'],['Kol (askı yüksekliği)',hh+' mm'],['Etkin boy l = L − 2a',l+' mm × 2 dikiş'],['Eğilme σ',s.toFixed(1)+' MPa → σ<sub>⊥</sub> = τ<sub>⊥</sub> = '+sn.toFixed(1)],['τ<sub>∥</sub>',tp.toFixed(1)+' MPa'],['Eşdeğer',vme.toFixed(1)+' MPa']]);}
 if(semi){const H=R.Dv*1000*P.gf,A=P.akp*P.lkp,t=H/A;add('kpk','kaynak','King tablası kaynağı',Math.sqrt(3)*t,lim,'MPa',wS+' · UN R55 (D)','King tablasını şasiye bağlayan kaynaklar, treyleri çeken bütün kuvveti taşır.','Toplam kaynak boyunu artırın.',[['Yatay kuvvet D × γF',(H/1000).toFixed(1)+' kN'],['Kaynak alanı',`${P.akp} × ${P.lkp} = ${A} mm²`],['τ',t.toFixed(1)+' MPa']]);}
 /* yorulma */
 {const b1=R.cases[1],b2=R.cases[0];let sL=0,sE=0,ix=0;const bb=b1.beams[b1.w],be=b2.beams[0];for(let i=0;i<R.xs.length;i++){const a=Math.max(Math.abs(bb.st[i]),Math.abs(bb.sb[i]));if(a>sL){sL=a;ix=i;const t=Math.abs(bb.st[i])>=Math.abs(bb.sb[i]);sE=t?Math.sign(bb.st[i])*be.st[i]:Math.sign(bb.sb[i])*be.sb[i];}}
 const cs0=Math.min(welded?(P.rob&&P.wt=='cift'?112:wd.cat):160,+P.fat,P.sec=='IL'?56:999),fk=al?FATAL[[160,112,100,80,71,56,40].find(z=>z<=cs0)||40]:[cs0,3],cat=fk[0],gm=1.35,fN=z=>fatN(Math.max(0,z),cat,gm,fk[1]),d1=sL-sE,d2=2*P.phi*sL,n1=P.trips,n2=P.km*P.cpk,N_1=fN(d1),N_2=fN(d2),D=n1/N_1+n2/N_2;R.fatg={cs0,m1:fk[1],N:fN,cat,d1,d2,n1,n2,N_1,N_2,D,sL,sE,x:R.xs[ix],life:D>0?P.km/D:Infinity};
 add('yor','kaynak','Yorulma ömrü (çatlama)',D,1,'hasar',X('EN 1993-1-9 md. 7–8, Ek A','EN 1999-1-3 md. 6, Ek J'),'Şasi bir seferde kırılmaz; binlerce titreşimle kaynak dibinden çatlar.','Kritik yerdeki kaynağı taşlayın, kesiti büyütün veya kaynağı en zorlanan yerden uzaklaştırın.',[['Detay sınıfı Δσ<sub>C</sub>',cat+' MPa, eğim m = '+fk[1]],['Yükle–boşalt gerilme farkı',`${d1.toFixed(1)} MPa × ${n1} sefer → dayanım ${N_1==Infinity?'sınırsız':N_1.toExponential(2)}`],['Yol titreşimi gerilme farkı',`${d2.toFixed(1)} MPa × ${n2.toExponential(2)} → dayanım ${N_2==Infinity?'sınırsız':N_2.toExponential(2)}`],['Miner toplamı D = Σ n/N',D.toFixed(3)],['γ<sub>Mf</sub>','1,35']]);}
 R.lash=R.items.map(o=>lashing(R,o));{const L=R.lash.map((l,i)=>({l,o:R.items[i]})).filter(q=>q.l);if(L.length){const u=q=>q.l.zincir?q.l.need/(q.l.n/4*q.l.LC):q.l.n/Math.max(2,Math.floor(q.o.L/400));const w=L.reduce((a,b)=>u(b)>u(a)?b:a);add('bag','yol','Yük bağlama yeterli mi?',u(w)*100,100,'%','EN 12195-1 · EN 12642','Hesaplanan kayış veya zincir, yükün üstüne gerçekten sığıyor ve yetiyor mu?','Altına kaymaz kauçuk serin, önüne dayama koyun veya çapraz zincirle bağlayın.',[['En zor bağlanan yük',w.o.ad],['Gereken',w.l.zincir?w.l.n+' zincir':w.l.n+' kayış'],['Belirleyen',w.l.gov],w.l.zincir?['Bir zincirde gereken LC',Math.round(w.l.need/(w.l.n/4))+' daN']:['Yükün boyuna sığan kayış (program kabulü: 400 mm’de bir)',Math.max(2,Math.floor(w.o.L/400))+' adet']]);}}R.ch=ch;R.bad=ch.filter(c=>!c.ok&&!c.info&&!c.permit);R.permit=ch.filter(c=>!c.ok&&c.permit);R.ok=!R.bad.length;
}
/* izin verilen yük eğrisi: ağırlık merkezi x (m) → en çok yük (kg) */
function maxPay(R,x){const P=R.P,xk=R.xk,xa=R.xa,fa=(x-xk)/(xa-xk),fk=1-fa,o=[];const semi=P.sup=='king';
 const up=(base,c,lim,n)=>{if(c>1e-6)o.push({v:Math.max(0,(lim-base)/c),n});};
 up(R.bos.A,fa,R.grpCap,'Dingil grubu');up(R.bos.K,fk,P.sup=='on'?10000:P.ucap,semi?'King pimi':'Ön destek');
 if(semi){const f=P.of/P.wb;up(P.td+R.bos.K*(1-f),fk*(1-f),R.Dlim,'Tahrik dingili');up(P.ts+R.bos.K*f,fk*f,P.scap,'Ön dingil');up(P.tare+P.ts+P.td,1,R.tl.v,'Toplam ağırlık');
  const T0=P.ts+P.td+P.tare,c=.25-fk*(1-f),b=P.td+R.bos.K*(1-f)-.25*T0;if(c>1e-6)o.push({v:Math.max(0,b/c),n:'Tahrik en az %25'});}
 if(fk<0)o.push({v:Math.max(0,-R.bos.K/fk),n:'Ön taraf kalkar'});
 return o.reduce((a,b)=>b.v<a.v?b:a);}

/* yükü kaydırarak en iyi yer */
function loadUtil(R,dx){const P=R.P,mp=R.mp,x=R.xcp+dx,s=split(mp,x,R.xk,R.xa),K=R.bos.K+s.k,A=R.bos.A+s.a,o=[A/R.grpCap,K/(P.sup=='on'?Math.min(10000,P.ucap):P.ucap)];
 if(P.sup=='king'){const f=P.of/P.wb,D=P.td+K*(1-f);o.push(D/R.Dlim,(P.ts+K*f)/P.scap,.25*R.gtw/D);}if(K<0)o.push(9);if(P.sup=='oku')o.push(Math.abs(K-P.ucap*.5)/P.ucap*2);return Math.max(...o);}
function bestShift(R){if(!R.mp)return 0;const a=Math.min(...R.items.map(o=>o.x0)),b=Math.max(...R.items.map(o=>o.x0+o.Lt));let bd=0,bu=loadUtil(R,0);for(let d=-a;d<=R.L-b+1e-9;d+=.01){const u=loadUtil(R,d);if(u<bu-1e-4){bu=u;bd=d;}}return bd;}
const TH=[4,5,6,8,10,12,15,18,20,25,30,35,40],next=(v)=>TH.find(t=>t>v+.01)||v;
function strengthen(P0){const P=norm(Object.assign({},P0,{items:P0.items})),log=[],SC=SECT[P.sec];const rec=(k,v,n)=>{log.push([n,P[k],v]);P[k]=v;norm(P);};[['tft','matt','Üst flanş kalınlığı'],['tfb','matb','Alt flanş kalınlığı'],['tw','mat','Gövde sacı kalınlığı']].forEach(([k,m,n])=>{const x=matOf(P[m],P,1).tmax;if(P[k]>x&&!(SC.prof&&P.prof!='ozel'))rec(k,[...TH].reverse().find(t=>t<=x),n);});const NM={von:1,yor:1,fl:1,seh:1,gb:1,ks:1,ltb:1};let last;
 const KL=['von','fl','gb','ks','ltb','trav','kay','amin','ayak','kpk','yor','seh'];for(let q=0;q<60;q++){let R=run(Object.assign({},P,{nx:70}));if(!R.ch.some(c=>!c.ok&&KL.includes(c.id)))R=run(Object.assign({},P,{nx:170}));const f=R.ch.filter(c=>!c.ok&&['von','fl','gb','ks','ltb','trav','kay','amin','ayak','kpk','yor','seh'].includes(c.id));last=f;if(!f.length)return{P,log,ok:!R.ch.some(c=>c.id=='kalin'||c.id=='tel')};
  const id=f[0].id,tm=Math.min(30,R.mt.tmax,R.mb.tmax);
  if(NM[id]&&SC.prof&&P.prof!='ozel'){const K=Object.keys(PROF[P.sec]).sort((a,b)=>{const g=z=>{const p=PROF[P.sec][z];return p[0]*p[1]*p[3];};return g(a)-g(b);}),i=K.indexOf(String(P.prof));if(i<0||i==K.length-1)break;rec('prof',K[i+1],'Profil');}
  else if(id=='ltb'){if(P.ts2>400)rec('ts2',P.ts2-100,'Travers aralığı');else rec('bf',P.bf+20,'Flanş genişliği');P.bfb=Math.max(P.bfb,P.bf);}
  else if(NM[id]&&(SC.bent||P.sec=='RHS')){if(id=='fl'&&P.tw>=10&&P.bf>90)rec('bf',P.bf-10,'Flanş genişliği');else if(next(P.tw)<=Math.min(20,R.mw.tmax))rec('tw',next(P.tw),'Sac kalınlığı');else{rec('hb',P.hb+20,'Gövde yüksekliği');rec('hn',P.hn+20,'Boyun yüksekliği');}}
  else if(id=='gb'||id=='ks'){const v=next(P.tw);if(v>R.mw.tmax)break;rec('tw',v,'Gövde sacı kalınlığı');}
  else if(NM[id]){const w=R.worst.gov.w;if(id=='von'&&w=='gövde sacı'&&next(P.tw)<=P.tft&&P.tw<12)rec('tw',next(P.tw),'Gövde sacı kalınlığı');else if(next(P.tft)<=tm&&P.tft<tm){const v=next(P.tft);rec('tfb',v,'Alt flanş kalınlığı');rec('tft',v,'Üst flanş kalınlığı');}else if(id=='fl'){rec('bf',P.bf-10,'Flanş genişliği');P.bfb=P.bf;}else if(P.tft>=30&&P.bf<300&&q%2){rec('bf',P.bf+30,'Flanş genişliği');P.bfb=P.bf;}else if(P.hb<P.deck-450&&P.hn<P.deck+P.drop-650){rec('hb',P.hb+40,'Gövde yüksekliği');rec('hn',P.hn+30,'Boyun yüksekliği');}else break;}
  else if(id=='trav'){if(P.tt<8)rec('tt',Math.floor(P.tt)+1,'Travers sac kalınlığı');else rec('th',P.th+20,'Travers yüksekliği');}
  else if(id=='kay'||id=='amin')rec('a',Math.ceil((P.a+.5)*2)/2,'Gövde–flanş kaynak kalınlığı a');else if(id=='ayak'){if(P.abk<8)rec('abk',P.abk+1,'Askı ayağı kaynak kalınlığı');else rec('lbk',P.lbk+40,'Askı ayağı kaynak boyu');}else rec('lkp',P.lkp+400,'King tablası toplam kaynak boyu');}
 return{P,log,ok:0};}
/* ---- SAĞLAMA: yayımlanmış sonuçlarla ---- */
function verify(mk){const o=[],r=(s,w,ref,c,u,t)=>o.push({s,w,ref,c,u,t:t||.02,d:ref?(c-ref)/ref:c,ok:Math.abs(ref?(c-ref)/ref:c)<=(t||.02)});const rad=Math.PI/180;
 r('SASRI','3 dingilli yarı treyler, 29 t yük → dingile gelen',16.88,split(29,6.2,0,10.65).a,'t');
 r('SASRI','Çift treyler, 11,8 t yük → dingile gelen',9.9,split(11.8,4.8,0,5.7).a,'t');
 r('SASRI','Interlink arka treyler, 18 t yük → dingile gelen',11.17,split(18,4.5,0,7.25).a,'t');
 r('SASRI','Aynı araç: treyler dingil grubu toplamı (boş 7 t + yük)',23.883,7+split(29,6.2,0,10.65).a,'t');
 r('CM79','9000 kg yük, 2,5 m / 4 m → arka dingil',5625,split(9000,2.5,0,4).a,'kg');
 r('CM69','Fren: 15 t araç, ağırlık merkezi 5 ft, %50 → ön dingil',7.5,brakeK(15,5,5,15,.5,0),'t');
 r('CM69','Fren: ağırlık merkezi 10 ft, %100 → ön dingil',15,brakeK(15,5,10,15,1,0),'t');
 r('CM69','Fren: dingil arası 20 ft → ön dingil',6.875,brakeK(15,20/3,5,20,.5,0),'t');
 const P=mk('tenteli');P.tare=7300;P.ts=5200;P.td=2300;P.maks=750;P.items=[];const T=(lim,trn,d)=>{const q=Object.assign({},P,trn),R=run(Object.assign(q,{nx:40}));let a=null,b=null;for(let x=4;x<10;x+=.01){if(maxPay(R,x).v>=lim){if(a===null)a=x;b=x;}}return(a+b)/2;};
 r('TATA','25 t yük, 5 dingilli katar → yük merkezinin yeri (ön duvardan)',6.8,T(25000,{}),'m',.05);
 r('EU14','Örnek 1: 2 kayış, 55° → yana kaymada tutulan kütle',13.7,lashMass(2,.5,.45,55*rad,5,1.1),'t');
 r('EU14','Örnek 1: öne kaymada tutulan kütle',1.7,lashMass(2,.8,.45,55*rad,5,1.25),'t');
 r('EU14','Örnek 1: yaylı (ön) bağlama → öne tutulan kütle',7.5,springMass(20,39*rad,35*rad,.45,.75,.8),'t');
 r('EU14','Örnek 2: 2 kayış, 74° → yana kayma',16.0,lashMass(2,.5,.45,74*rad,5,1.1),'t');
 r('EU14','Örnek 2: yaylı bağlama → öne',8.2,springMass(20,43*rad,16*rad,.45,.75,.8),'t');
 r('EU14','Örnek 2: yana devrilme (0,5 g, STF)',8.9,tipMass(2,.5,1.2,.5,1,74*rad,5,1.1),'t');
 r('EU14','Örnek 2: yana devrilme (0,6 g, 0,5·LC)',8.1,tipMass(2,.6,1.2,.5,1,74*rad,10,1.1),'t');
 r('UPT','S235 köşe kaynağı kesme dayanımı f_vw,d',196.3,fvwd(340,.8,1.25),'MPa');
 r('UPT','720 kN için gereken kaynak boyu (a = 5 mm, 2 dikiş)',367,720000/(fvwd(340,.8,1.25)*5*2),'mm');
 r('UPT','f_u = 370 için kaynak dayanımı',213.6,fvwd(370,.8,1.25),'MPa');
 r('UPT','Eğilme + kesme eşdeğer gerilme (yönlü yöntem)',227.1,weldDir(226.1,0,12),'MPa');
 r('SDC','Alüminyum 6061-T6 kaynağı: eşdeğer gerilme (3. nokta)',139.5,weldDir(67.36,65.95,25),'MPa');
 r('SDC','Aynı kaynak: kullanım oranı (5356 tel, 190/1,25)',.918,weldDir(67.36,65.95,25)/(MAT.A6061.fw/1.25),'');
 r('SDC','Kaynak yanı ısı bölgesi (HAZ) eşdeğer gerilme',125.36,weldDir(120.7,0,19.54),'MPa');
 [['IPE','300',8356,'IPE 300'],['HE','HEA 300',18260,'HEA 300'],['UPN','200',1910,'UPN 200']].forEach(([a,b,v,n])=>{const q=norm(Object.assign(mk('tenteli'),{sec:a,prof:b}));r('PROF',n+' atalet momenti (köşe yuvarlakları sayılmaz, güvenli)',v,section(q,q.hb).I/1e4,'cm⁴',.06);});
 /* FEM × kesin çözüm */
 const E=210e9,L=10,n=100,q=20000,S={sec:'I',bf:150,bfb:150,tft:12,tfb:12,tw:8},hw=400,s=section(S,hw),I=s.I*1e-12;
 const mk2=(xs)=>{const h=.4+.012,ex=.008*(h**3-.4**3)/12/(h*h/2),af=.15*.012-ex,a=xs.map(()=>af);return[xs,xs.map(()=>h/2),xs.map(()=>-h/2),.008,a,a,8,E,.3];};
 {const xs=[];for(let i=0;i<=n;i++)xs.push(L*i/n);const f=femModel(...mk2(xs),[1*(2*4)+0,2*4+1,2*(n*9+4)+1]);const F=new Float64Array(f.N),t=new Float64Array(n+1);patch(xs,t,0,L,q*L,0);t.forEach((v,i)=>{F[2*(i*9+8)+1]-=v;});const u=f.solve(F);
  const G=E/2.6,ref=5*q*L**4/(384*E*I)+q*L*L/(8*G*.008*.412);r('FORMUL','İki ucu mesnetli kiriş, yayılı yük: orta sehim 5qL⁴/384EI + kayma',ref*1000,-u.u[2*((n/2)*9+4)+1]*1000,'mm',.03);
  r('FORMUL','Aynı kiriş: orta gerilme qL²/8W',q*L*L/8/(s.Wb*1e-9)/1e6,u.fb[n/2]*(.412+.012)/.412,'MPa',.03);}
 {const xs=[];for(let i=0;i<=n;i++)xs.push(L*i/n);const c=75,l=7.5,a=2.5,f=femModel(...mk2(xs),[8,9,2*(c*9+4)+1]);const F=new Float64Array(f.N),t=new Float64Array(n+1);patch(xs,t,0,L,q*L,0);t.forEach((v,i)=>{F[2*(i*9+8)+1]-=v;});const u=f.solve(F);
  r('FORMUL','Çıkmalı kiriş (treyler gibi): dingil üstü tepe gerilme qa²/2W (ağ ortalaması tepeyi biraz törpüler)',q*a*a/2/(s.Wt*1e-9)/1e6,u.ft[c]*(.412+.012)/.412,'MPa',.05);
  const M1=q*(l+a)**2*(l-a)**2/(8*l*l);let mm=0;for(let i=0;i<=c;i++)mm=Math.max(mm,u.fb[i]);r('FORMUL','Çıkmalı kiriş: açıklık gerilmesi q(l+a)²(l−a)²/8l²W',M1/(s.Wb*1e-9)/1e6,mm*(.412+.012)/.412,'MPa',.04);}
 return o;}
return{g,SECT,PROF,norm,matOf,webPos,flPos,MAT,FILLER,WELD,TYRE,run,split,brakeK,section,femModel,fvwd,weldDir,fatN,lashSlide,lashMass,springMass,tipMass,maxPay,groupLimit,trainLimit,throat,patch,bestShift,strengthen,verify,loadUtil};
})();
if(typeof module!='undefined')module.exports=ENG;

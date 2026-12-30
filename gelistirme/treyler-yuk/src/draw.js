/* ===== ÇİZİMLER (SVG) ===== */
const f0=(v,d=0)=>Number(v).toLocaleString('tr-TR',{minimumFractionDigits:d,maximumFractionDigits:d});
const C={ink:'#17202a',mut:'#5b6875',steel:'#5f7387',steelL:'#b9c6d2',acc:'#1f5fa8',ok:'#1b8a4b',warn:'#c77700',bad:'#c62828',dim:'#33475b',hl:'#d81b60'};
const SHC={palet:'#d8a35d',kasa:'#c58f55',bigbag:'#ece6d4',varil:'#2f6fb0',rulo:'#8fa3b5',levha:'#8497a8',demet:'#8ea2b3',profil:'#8ea2b3',kont20:'#b5533c',kont40:'#2d6a8e',kont40hc:'#3b7d4f',kont45:'#7a4b9a',tankkont:'#dfe5ea',paletli:'#e6a817',lastikli:'#e6a817',traktor:'#3f8f3a',arac:'#c0392b',kamyonet:'#4a7ab5',makine:'#5b8f76',beton:'#b7b7b0',mermer:'#eceae4',tomruk:'#a87444',kagit:'#efe9dc',cam:'#a9d5df',kum:'#d9b86c',cakil:'#9a9a94',toprak:'#8a6242',bugday:'#e0b93f',komur:'#3a3a3a',hurdal:'#8c5a3c',cimento:'#b4b4ae',su:'#5fa8dc',sut:'#f7f5ec',mazot:'#d9a441',ozel:'#c9b8d8'};
const itCol=o=>SHC[o.t]||'#c58f55';
function D2(o){/* ölçü çizgileri */const fs=o.fs||11,hl=o.hl;
 const t=(x,y,s,k,a,rot)=>`<text x="${x}" y="${y}" font-size="${fs}" text-anchor="${a||'middle'}" fill="${k&&k==hl?C.hl:C.dim}" font-weight="${k&&k==hl?700:600}" ${rot?`transform="rotate(-90 ${x} ${y})"`:''} class="hal">${s}</text>`;
 const ln=(a,b,c,d,k,w)=>`<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="${k&&k==hl?C.hl:C.dim}" stroke-width="${w||(k&&k==hl?2:.9)}"/>`;
 const ar=(x,y,dx,dy,k)=>{const s=fs*.55,q=s*.32,c=k&&k==hl?C.hl:C.dim;return`<path d="M${x},${y} l${dx*s-dy*q},${dy*s+dx*q} l${2*dy*q},${-2*dx*q} z" fill="${c}"/>`;};
 return{t,ln,
 h(x1,x2,y,s,k,e1,e2){const w=Math.abs(x2-x1),out=w<fs*.6*String(s).length+6;return(e1!=null?ln(x1,e1,x1,y+3,null,.5):'')+(e2!=null?ln(x2,e2,x2,y+3,null,.5):'')+ln(x1,y,x2,y,k)+ar(x1,y,1,0,k)+ar(x2,y,-1,0,k)+(out?t(x2+4,y-3,s,k,'start'):t((x1+x2)/2,y-3.5,s,k));},
 v(x,y1,y2,s,k,e1,e2){const w=Math.abs(y2-y1),out=w<fs*.6*String(s).length+4;return(e1!=null?ln(e1,y1,x+(e1<x?3:-3),y1,null,.5):'')+(e2!=null?ln(e2,y2,x+(e2<x?3:-3),y2,null,.5):'')+ln(x,y1,x,y2,k)+ar(x,Math.min(y1,y2),0,1,k)+ar(x,Math.max(y1,y2),0,-1,k)+(out?t(x+4,(y1+y2)/2+fs*.35,s,k,'start'):t(x-3.5,(y1+y2)/2,s,k,'middle',1));}};}
const svg=(w,h,b,c)=>`<svg viewBox="0 0 ${w} ${h}" class="${c||''}" role="img">${b}</svg>`;
const rc=(x,y,w,h,f,s,e)=>`<rect x="${x}" y="${y}" width="${Math.max(0,w)}" height="${Math.max(0,h)}" fill="${f||'none'}" stroke="${s||'none'}" ${e||''}/>`;
/* bir yükün yandan görünüşü: adı neyse resmi o. x,y sol üst; l,h piksel */
function shp(t,x,y,l,h){const c=SHC[t]||'#c58f55',B=y+h,k='#0006',R=(a,b,w,q,f,s,e)=>rc(x+a*l,y+b*h,w*l,q*h,f,s,e),P=(d,f,s,w)=>`<path d="${d.replace(/([ML])([\d.-]+),([\d.-]+)/g,(_,m,a,b)=>m+(x+a*l).toFixed(1)+','+(y+b*h).toFixed(1))}" fill="${f||'none'}" stroke="${s||'none'}" stroke-width="${w||1}" stroke-linejoin="round"/>`,O=(a,b,r,f,s)=>`<circle cx="${x+a*l}" cy="${y+b*h}" r="${r}" fill="${f}" stroke="${s||'none'}"/>`,wh=(a,r)=>O(a,1-r,r*h,'#23292f')+O(a,1-r,r*h*.45,'#c9d2da');let b='';
 const rep=(n,f)=>{for(let i=0;i<n;i++)b+=f(i,n);};const txt=(s,a,q,f,z)=>{const fs=Math.min(z||13,h*.3,l*.9/s.length*1.7);return fs<4?'':`<text x="${x+a*l}" y="${y+q*h+fs*.35}" font-size="${fs.toFixed(1)}" text-anchor="middle" font-weight="700" fill="${f||'#fff'}">${s}</text>`;};
 switch(t){
 case'palet':{const p=Math.min(.14,7/h);b+=R(0,0,1,1-p,c,'#8a6430');rep(4,i=>R(0,(1-p)*(i+1)/5,1,.004,'#8a643088'));b+=R(0,1-p,1,p*.3,'#8a6430')+R(0,1-p*.3,1,p*.3,'#8a6430');rep(3,i=>R(i*.42,1-p,.16,p,'#8a6430'));break;}
 case'kasa':b+=R(0,0,1,1,c,'#6d4a22');rep(4,i=>R(0,(i+1)/5,1,.006,'#6d4a22'));b+=R(0,0,.07,1,'#a8743d','#6d4a22')+R(.93,0,.07,1,'#a8743d','#6d4a22')+P('M.07,1 L.93,0','none','#8a5c2e',Math.max(2,h*.05));break;
 case'bigbag':b+=P('M.08,.18 L.25,0 M.92,.18 L.75,0','none','#2b6a99',2)+`<rect x="${x+l*.02}" y="${y+h*.14}" width="${l*.96}" height="${h*.84}" rx="${l*.16}" fill="${c}" stroke="#9a927d"/>`+R(.3,.45,.4,.22,'#fff','#9a927d');break;
 case'varil':b+=`<rect x="${x+l*.03}" y="${y}" width="${l*.94}" height="${h}" rx="${l*.06}" fill="${c}" stroke="#173a5e"/>`+R(.02,.32,.96,.04,'#173a5e')+R(.02,.64,.96,.04,'#173a5e');break;
 case'kagit':b+=`<rect x="${x}" y="${y}" width="${l}" height="${h}" rx="3" fill="${c}" stroke="#9a927d"/>`+R(0,.25,1,.03,'#c9a06a')+R(0,.72,1,.03,'#c9a06a');break;
 case'cam':b+=P('M0,1 L1,1 M.05,1 L.05,0 M.95,1 L.95,0','none','#555',3)+R(.08,.05,.84,.9,c,'#4b8b99','fill-opacity=".75"')+P('M.2,.6 L.45,.15 M.3,.7 L.6,.15','none','#fff',2);break;
 case'rulo':{const r=Math.min(l,h)/2,X=x+l/2,Y=B-r;b+=`<circle cx="${X}" cy="${Y}" r="${r}" fill="${c}" stroke="#44525f"/>`;[.85,.7,.55,.42].forEach(q=>b+=`<circle cx="${X}" cy="${Y}" r="${r*q}" fill="none" stroke="#5f7387" stroke-width=".8"/>`);b+=`<circle cx="${X}" cy="${Y}" r="${r*.3}" fill="#fff" stroke="#44525f"/>`+`<path d="M${X-r},${B} l${r*.45},${-r*.35} l${r*.2},${r*.35} z M${X+r},${B} l${-r*.45},${-r*.35} l${-r*.2},${r*.35} z" fill="#8a6430"/>`;break;}
 case'levha':b+=R(0,.0,1,.82,c,'#44525f');rep(Math.max(3,Math.min(9,Math.round(h/3))),(i,n)=>R(0,.82*(i+1)/(n+1),1,.012,'#44525f'));rep(4,i=>R(.08+i*.26,.82,.05,.18,'#8a6430'));[.2,.8].forEach(a=>b+=R(a,0,.012,.82,'#222'));break;
 case'demet':case'profil':case'tomruk':{const n=Math.max(2,Math.min(t=='tomruk'?5:8,Math.round(h/7)));rep(n,i=>`<rect x="${x}" y="${y+i*h/n}" width="${l}" height="${h/n-.8}" rx="${t=='profil'?0:h/n*.45}" fill="${t=='tomruk'&&i%2?'#96633a':c}" stroke="#0005" stroke-width=".7"/>`);if(t=='tomruk')rep(n,i=>`<ellipse cx="${x+3}" cy="${y+(i+.5)*h/n}" rx="${Math.min(4,h/n*.3)}" ry="${h/n*.4}" fill="#e2c08f" stroke="#7a5230" stroke-width=".7"/>`);else[.15,.5,.85].forEach(a=>b+=R(a,0,.01,1,'#222'));break;}
 case'beton':b+=R(0,0,1,1,c,'#77776f');[.2,.8].forEach(a=>b+=P(`M${a-.03},0 L${a-.03},-.12 L${a+.03},-.12 L${a+.03},0`,'none','#444',2));rep(14,i=>O((i*.37+.05)%1,(i*.53+.1)%.9+.05,1.1,'#8c8c84'));break;
 case'mermer':b+=R(0,0,1,1,c,'#8f8b80')+P('M.1,0 L.3,.4 L.2,.75 L.4,1 M.55,0 L.7,.5 L.62,1 M.7,.5 L1,.62','none','#a7a397',1.4);break;
 case'kont20':case'kont40':case'kont40hc':case'kont45':b+=R(0,0,1,1,c,'#0008');for(let q=5;q<l-4;q+=5.5)b+=`<line x1="${x+q}" y1="${y+h*.05}" x2="${x+q}" y2="${y+h*.95}" stroke="#0003"/>`;[[0,0],[0,1],[1,0],[1,1]].forEach(([a,q])=>b+=rc(x+a*(l-6),y+q*(h-5),6,5,'#222'));b+=rc(x+l/2-Math.min(40,l*.3),y+h*.14,Math.min(80,l*.6),h*.26,'#fff')+txt(LT[t].ft,.5,.27,'#17202a',15);break;
 case'tankkont':b+=R(0,0,1,1,'none','#4a5a69','stroke-width="2.5"')+P('M0,0 L.12,.5 L0,1 M1,0 L.88,.5 L1,1','none','#4a5a69',2)+`<rect x="${x+l*.06}" y="${y+h*.1}" width="${l*.88}" height="${h*.8}" rx="${h*.3}" fill="${c}" stroke="#4a5a69"/>`+txt('TANK',.5,.5,'#17202a',14);break;
 case'paletli':b+=`<rect x="${x+l*.02}" y="${y+h*.76}" width="${l*.96}" height="${h*.24}" rx="${h*.12}" fill="#2c2c2c"/>`;rep(5,i=>O(.13+i*.185,.88,h*.07,'#777'));b+=R(.3,.7,.4,.07,'#555')+P('M.28,.72 L.28,.46 L.58,.44 L.95,.46 L.95,.72 Z',c,'#7a5b0a')+P('M.3,.46 L.33,.14 L.55,.14 L.57,.46 Z','#bfe0ee','#444')+P('M.36,.5 L.2,.04 L.03,.5','none',c,Math.max(2.5,h*.075))+P('M-.02,.48 L.1,.5 L.12,.68 L.02,.74 Z','#555','#222');break;
 case'lastikli':b+=P('M.34,.62 L.36,.4 L.42,.4 L.44,.06 L.66,.06 L.7,.4 L.97,.42 L.99,.66 Z',c,'#7a5b0a')+P('M.45,.12 L.64,.12 L.66,.38 L.45,.38 Z','#bfe0ee','#444')+P('M.4,.5 L.2,.62 L.13,.8','none',c,Math.max(2.5,h*.07))+P('M.0,.62 L.14,.6 L.17,.97 L.0,.97 L.05,.8 Z','#666','#222')+wh(.33,.2)+wh(.8,.2);break;
 case'traktor':b+=P('M.06,.42 L.5,.4 L.5,.72 L.1,.72 Z',c,'#1f5a1c')+P('M.46,.72 L.46,.06 L.86,.06 L.92,.5 L.8,.72 Z','#bfe0ee','#1f5a1c',2)+R(.44,0,.46,.07,c)+R(.25,.14,.025,.27,'#333')+wh(.17,.17)+wh(.74,.28);break;
 case'arac':b+=P('M.0,.78 L.0,.56 L.06,.47 L.26,.4 L.38,.06 L.68,.04 L.84,.38 L.97,.44 L1,.6 L1,.78 Z',c,'#5e1a13')+P('M.31,.4 L.4,.12 L.52,.11 L.52,.4 Z M.55,.4 L.55,.11 L.67,.1 L.77,.38 Z','#bfe0ee','#444',.8)+wh(.19,.2)+wh(.8,.2);break;
 case'kamyonet':b+=P('M.0,.78 L.0,.5 L.18,.42 L.27,.05 L.55,.05 L.57,.42 L1,.42 L1,.78 Z',c,'#22426b')+P('M.22,.42 L.3,.12 L.4,.12 L.4,.42 Z M.42,.42 L.42,.12 L.53,.12 L.54,.42 Z','#bfe0ee','#444',.8)+P('M.57,.5 L1,.5','none','#22426b',1.4)+wh(.17,.19)+wh(.8,.19);break;
 case'makine':b+=R(.03,.8,.94,.2,'#3e4a53')+R(0,.95,.12,.05,'#222')+R(.88,.95,.12,.05,'#222')+R(.03,.05,.27,.76,c,'#2f5a45')+R(.3,.62,.67,.18,'#8a97a3','#444')+R(.3,.3,.06,.24,'#c9d2da','#444')+R(.36,.36,.42,.12,'#b8c4cf','#444')+R(.78,.3,.17,.33,c,'#2f5a45')+R(.52,.48,.13,.15,'#666')+O(.11,.25,h*.05,'#fff','#222')+R(.18,.18,.08,.14,'#cfe3ee','#222');break;
 case'cimento':case'su':case'sut':case'mazot':b+=R(0,0,1,1,c,'#4a5a69','fill-opacity=".85"')+P('M0,.0 L.1,.05 L.2,0 L.3,.05 L.4,0 L.5,.05 L.6,0 L.7,.05 L.8,0 L.9,.05 L1,0','none',t=='cimento'?'#777':'#fff',1.6)+txt(LT[t].n.toLocaleUpperCase('tr'),.5,.55,t=='su'?'#fff':'#17202a',14);break;
 case'ozel':b+=R(0,0,1,1,c,'#6b5a7d','stroke-dasharray="5 3"')+txt('?',.5,.5,'#4b3a5d',26);break;
 default:{/* dökme yığın */b+=P('M0,1 L0,.45 L.12,.28 L.3,.1 L.5,.0 L.7,.08 L.88,.26 L1,.45 L1,1 Z',c,'#0005');const n=t=='kum'||t=='toprak'?34:26;let sd=7;const rn=()=>(sd=(sd*16807)%2147483647)/2147483647;for(let i=0;i<n;i++){const a=.03+rn()*.94,top=.45-1.7*(.25-(a-.5)**2),q=Math.max(.06,top+.06)+rn()*(.94-Math.max(.06,top+.06));
   if(t=='cakil')b+=`<ellipse cx="${x+a*l}" cy="${y+q*h}" rx="${2.6}" ry="1.9" fill="${i%2?'#7f7f79':'#c0c0ba'}"/>`;else if(t=='komur')b+=`<path d="M${x+a*l},${y+q*h} l5,-2 l3,4 l-5,3 z" fill="${i%2?'#111':'#666'}"/>`;else if(t=='bugday')b+=`<ellipse cx="${x+a*l}" cy="${y+q*h}" rx="2.4" ry="1.1" fill="#9c7412" transform="rotate(${i*47} ${x+a*l} ${y+q*h})"/>`;
   else if(t=='hurdal')b+=`<path d="M${x+a*l},${y+q*h} l${4+rn()*9},${-4+rn()*8} l${2+rn()*4},${3+rn()*3} l${-7-rn()*5},2 z" fill="${['#6b7a87','#a5532d','#9aa7b3','#54616c'][i%4]}"/>`;else b+=`<circle cx="${x+a*l}" cy="${y+q*h}" r="${t=='toprak'?1.9:.9}" fill="${t=='toprak'?(i%3?'#6b4a2f':'#a98058'):'#a5833a'}"/>`;}}
 }return b;}
function item2(o,i,X,Y,s,ed){const y0=Y(o.base+o.H),h=o.H*s,l=o.L*1e-3*s,gp=(o.gap||0)*1e-3*s;let b='';for(let k=0;k<o.n;k++)b+=shp(o.t,X(o.x0)+k*(l+gp),y0,l,h);
 if(!ed)return b;const xr=X(o.x0+o.Lt),yb=y0+h/2;return`<g data-it="${i}" style="cursor:grab">${rc(X(o.x0),y0,o.Lt*s,h,'#0000')}${b}</g>`+(ed==1?`<g data-del="${i}" role="button" tabindex="0" aria-label="${esc(o.ad)} yükünü sil" style="cursor:pointer"><title>Bu yükü sil</title><circle cx="${xr-11}" cy="${y0+11}" r="10" fill="#fff" stroke="${C.bad}" stroke-width="1.6"/><path d="M${xr-15},${y0+7} l8,8 m0,-8 l-8,8" stroke="${C.bad}" stroke-width="2.2"/></g>`:'');}
/* YANDAN GÖRÜNÜŞ */
function drawSide(o){o=Object.assign({w:760,fs:11},o);const P=S.P,R=S.R,king=P.sup=='king',mm=1e-3;
 const x0=o.truck&&king?R.xk+P.of*mm-P.wb*mm-1.55:Math.min(0,R.xk)-.5,x1=R.L+.55,s=(o.w-(o.pl||20)-(o.pr||44))/(x1-x0),top=Math.max(4,...R.items.map(q=>q.base+q.H))+.15+(o.arrow?1.35:0);
 const dimB=o.dims===false||o.arrow?8:o.fs*7.2,gy=top*s+(o.pt||8)+(o.dimTop?o.fs*3.2:0),h=gy+dimB+(o.arrow?o.fs*5.2:0);const X=x=>(o.pl||20)+(x-x0)*s,Y=z=>gy-z*s,d=D2(o);let b='';
 const wh=(x,r)=>`<circle cx="${X(x)}" cy="${Y(r)}" r="${r*s}" fill="#2a3138"/><circle cx="${X(x)}" cy="${Y(r)}" r="${r*s*.52}" fill="#c9d2da"/>`;
 b+=`<line x1="0" x2="${o.w}" y1="${gy}" y2="${gy}" stroke="#8a949e" stroke-width="1.4"/>`;
 /* çekici */
 if(o.truck&&king){const dr=R.xk+P.of*mm,st=dr-P.wb*mm,t=P.tr=='4x2'?[dr]:[dr-.68,dr+.68];
  b+=rc(X(st-1.35),Y(3.5),2.2*s,2.75*s,'#dfe6ec','#7d8b98','rx="5"')+rc(X(st-1.25),Y(3.1),.95*s,.85*s,'#b8d3e4','#7d8b98','rx="3"')+rc(X(st-1.2),Y(.98),(dr-st+2.1)*s,.25*s,'#66747f')+wh(st,.52)+t.map(x=>wh(x,.52)).join('');
  b+=rc(X(R.xk-.45),Y(R.zTop(R.xk)-P.hn*mm-.02),.9*s,.1*s,'#2b3640');}
 /* şasi */
 const n=60,tp=[],bt=[];for(let i=0;i<=n;i++){const x=R.xs[0]+(R.L-R.xs[0])*i/n;tp.push(X(x)+','+Y(R.zTop(x)));bt.unshift(X(x)+','+Y(R.zTop(x)-(R.hwAt(x)+P.tft+P.tfb)*mm));}
 b+=`<polygon points="${tp.concat(bt).join(' ')}" fill="${C.steelL}" stroke="${C.steel}" stroke-width="1.3"/>`;
 for(let i=0;i<n;i++){const x=R.L*i/n,x2=R.L*(i+1)/n;b+=`<line x1="${X(x)}" y1="${Y(R.zTop(x)+.015)}" x2="${X(x2)}" y2="${Y(R.zTop(x2)+.015)}" stroke="#7a5a36" stroke-width="${Math.max(1.5,.03*s)}"/>`;}
 b+=rc(X(R.xk)-.045*s,Y(R.zTop(R.xk)-(P.hn+P.tft+P.tfb)*mm),.09*s,.12*s,C.hl);
 /* üst yapı */
 const zt=R.zTop(R.L),bh={tente:4,frigo:4,kapak:P.deck*mm+.7,damper:P.deck*mm+1.5}[P.body];
 if(bh&&P.sup!='oku'||bh)b+=rc(X(0),Y(bh),R.L*s,(bh-zt)*s,P.body=='frigo'?'#eef6fa':'#f4f7f2','#8594a2','fill-opacity=".45" stroke-dasharray="'+(P.body=='tente'?'5 3':'0')+'"');
 if(P.body=='silo'||P.body=='tank'){const a=zt+.05,t=zt+2.25;b+=P.body=='tank'?rc(X(.2),Y(t),(R.L-.4)*s,(t-a)*s,'#e6edf2','#7d8b98',`fill-opacity=".6" rx="${.6*s}"`):`<path d="M${X(.2)},${Y(t-.2)} Q${X(.2)},${Y(t)} ${X(.7)},${Y(t)} H${X(R.L-.7)} Q${X(R.L-.2)},${Y(t)} ${X(R.L-.2)},${Y(t-.2)} L${X(R.L*.83)},${Y(a)} L${X(R.L*.67)},${Y(t-1.2)} L${X(R.L*.5)},${Y(a)} L${X(R.L*.33)},${Y(t-1.2)} L${X(R.L*.17)},${Y(a)} Z" fill="#e6edf2" fill-opacity=".6" stroke="#7d8b98"/>`;}
 if(['duz','lowbed'].includes(P.body))b+=rc(X(0),Y(R.zTop(0)+.9),.06*s,.9*s,'#8594a2');
 if(P.body=='dikme')for(let i=0;i<6;i++)b+=rc(X(.6+i*(R.L-1.2)/5)-.03*s,Y(zt+2),.07*s,2*s,'#8594a2');
 if(o.items!==false)R.items.forEach((q,i)=>b+=item2(q,i,X,Y,s,o.edit));
 const r=TYRE_R(P);R.ax.forEach((x,i)=>{b+=i<R.lift?`<g transform="translate(0,${-.12*s})">${wh(x,r)}</g>`:wh(x,r);});if(P.sup=='on')b+=wh(R.xk,r);
 if(P.sup=='oku')b+=`<line x1="${X(R.xk)}" y1="${Y(.75)}" x2="${X(.3)}" y2="${Y(R.zTop(.3)-.25)}" stroke="${C.steel}" stroke-width="4"/><circle cx="${X(R.xk)}" cy="${Y(.75)}" r="4" fill="${C.hl}"/>`;
 /* kuvvet okları */
 if(o.arrow){const up=(x,v,c,n,lv)=>{const y=gy+4;return`<path d="M${X(x)},${y} l6,10 h-4 v${10+lv*o.fs*2.4} h-4 v${-10-lv*o.fs*2.4} h-4 z" fill="${c}"/>`+`<text x="${X(x)}" y="${y+22+lv*o.fs*2.4+o.fs}" font-size="${o.fs+2}" font-weight="700" text-anchor="middle" fill="${c}" class="hal">${f0(v)} kg</text><text x="${X(x)}" y="${y+24+lv*o.fs*2.4+o.fs*2}" font-size="${o.fs-1}" text-anchor="middle" fill="${C.mut}" class="hal">${n}</text>`;};
  const cl=(id)=>{const c=R.ch.find(q=>q.id==id);return c&&!c.ok?C.bad:C.ok;};
  if(king){const dr=R.xk+P.of*mm;b+=up(dr-P.wb*mm,R.trac.S,cl('surus'),'çekici ön dingil',0)+up(dr,R.trac.D,cl('tahrik'),'tahrik dingili',0);
   b+=`<path d="M${X(R.xk)},${Y(R.zTop(R.xk)-.55)} l6,10 h-4 v14 h-4 v-14 h-4 z" fill="${cl('king')}"/>`;
   const yy=Y(top-.45);b+=`<line x1="${X(R.xk)}" x2="${X(R.xk)}" y1="${yy+5}" y2="${Y(R.zTop(R.xk))}" stroke="${cl('king')}" stroke-dasharray="4 3"/>`+`<text x="${X(R.xk)}" y="${yy}" font-size="${o.fs+2}" font-weight="700" text-anchor="middle" fill="${cl('king')}" class="hal">King pimi ${f0(R.dolu.K)} kg</text>`;}
  else b+=up(R.xk,R.dolu.K,cl('king'),SUPN(),0);
  R.act.forEach(x=>b+=`<path d="M${X(x)},${gy+4} l5,8 h-3.3 v8 h-3.4 v-8 h-3.3 z" fill="${cl('grup')}"/>`);b+=`<text x="${X(R.xa)}" y="${gy+26+o.fs}" font-size="${o.fs+2}" font-weight="700" text-anchor="middle" fill="${cl('grup')}" class="hal">${f0(R.dolu.A)} kg</text><text x="${X(R.xa)}" y="${gy+28+o.fs*2}" font-size="${o.fs-1}" text-anchor="middle" fill="${C.mut}" class="hal">${R.na} dingil · her biri ${f0(R.dolu.per)} kg</text>`;
  R.items.forEach((q,i)=>{const y=Y(q.base+q.H)-4,lv=R.items.length>1&&i%2?o.fs*1.3:0;b+=`<path d="M${X(q.xc)},${y} l6,-10 h-4 v${-8-lv} h-4 v${8+lv} h-4 z" fill="${C.acc}"/><text x="${X(q.xc)}" y="${y-22-lv}" font-size="${o.fs}" font-weight="700" text-anchor="middle" fill="${C.acc}" class="hal">${q.n>1?q.n+' × ':''}${esc(q.ad)} · ${f0(q.m)} kg</text>`;});
  if(R.mp)b+=`<g transform="translate(${X(R.xcg)},${Y(R.hcg)})"><circle r="8" fill="#fff" stroke="#111" stroke-width="1.5"/><path d="M0,0V-8A8,8 0 0 1 8,0ZM0,0V8A8,8 0 0 1 -8,0Z" fill="#111"/></g>`;}
 if(o.dims!==false&&!o.arrow){const y=gy+o.fs*1.9,g=o.fs*1.9;
  b+=d.h(X(Math.min(0,R.xk)),X(Math.max(0,R.xk)),y,f0(Math.abs(P.kp)),'kp',Y(R.zTop(0)),gy)+d.h(X(R.xk),X(R.xk+P.kpax*mm),y,f0(P.kpax),'kpax',gy,gy);
  if(P.nax>1)b+=d.h(X(R.ax[0]),X(R.ax[1]),y+g,f0(P.dax),'dax',gy,gy);
  b+=d.h(X(0),X(R.L),y+2*g,f0(P.L),'L',gy,Y(R.zTop(R.L)));
  b+=d.v(X(R.L)+.42*s,Y(R.zTop(R.L)+.03),gy,f0(P.deck),'deck',X(R.L),null);
  if(P.drop)b+=d.v(X(P.nl*mm+P.tl*mm+.35),Y(R.zTop(0)),Y(R.zTop(R.L)),f0(P.drop),'drop',null,null);
  if(o.hl=='tcg')b+=`<circle cx="${X(R.xs0)}" cy="${Y(R.zTop(R.xs0)-.15)}" r="6" fill="${C.hl}"/>`+d.h(X(0),X(R.xs0),Y(R.zTop(R.xs0)+.4),f0(R.xs0*1000),'tcg');
  if(o.hl=='nax'||o.hl=='lift'||o.hl=='cap'||o.hl=='maks'||o.hl=='tyre')R.ax.forEach(x=>b+=`<circle cx="${X(x)}" cy="${Y(r)}" r="${r*s+3}" fill="none" stroke="${C.hl}" stroke-width="2.5"/>`);
  if(o.items2)R.items.forEach((q,i)=>{const yy=Y(q.base+q.H)-10;if(q.x0>0.005)b+=d.h(X(0),X(q.x0),Y(R.zTop(q.x0)+.45),f0(q.x0*1000),'ix');b+=d.h(X(q.x0),X(q.x0+q.Lt),yy,f0(q.Lt*1000),'iL');});}
 S.k={X,s,x0,pl:o.pl||20};return svg(o.w,h,b,o.cls||'');}
const TYRE_R=P=>ENG.TYRE[P.tyre].r;
const SUPN=()=>({king:'King pimi',on:'Ön dingil',oku:'Çeki halkası'})[S.P.sup];
/* ÜSTTEN GÖRÜNÜŞ */
function drawTop(o){o=Object.assign({w:760,fs:11},o);const P=S.P,R=S.R,mm=1e-3,x0=o.truck&&P.sup=='king'?R.xk+P.of*mm-P.wb*mm-1.55:Math.min(0,R.xk)-.5,s=(o.w-(o.pl||20)-(o.pr||44))/(R.L+.55-x0),W=P.W*mm,X=x=>(o.pl||20)+(x-x0)*s,tY=(o.dims?o.fs*2.6:8),cy=tY+W*s/2+.35*s,Z=z=>cy+z*s,h=cy+W*s/2+.35*s+(o.dims?o.fs*2.8:6),d=D2(o);let b='';
 const r=TYRE_R(P),ty=ENG.TYRE[P.tyre],tk=P.track*mm;
 const wh=x=>[-1,1].map(q=>{let g=rc(X(x-r),Z(q*tk/2)-ty.w*s/2,2*r*s,ty.w*s,'#2a3138',null,'rx="2"');if(ty.dual)g+=rc(X(x-r),Z(q*(tk/2-ty.w-.03))-ty.w*s/2,2*r*s,ty.w*s,'#2a3138',null,'rx="2"');return g;}).join('');
 if(o.truck&&P.sup=='king'){const dr=R.xk+P.of*mm,st=dr-P.wb*mm;b+=rc(X(st-1.35),Z(-1.25),2.2*s,2.5*s,'#dfe6ec','#7d8b98','rx="5"')+rc(X(st),Z(-.45),(dr-st+.9)*s,.9*s,'#aab6c0');}
 b+=R.ax.map(wh).join('');b+=rc(X(0),Z(-W/2),R.L*s,W*s,'#fbfaf5','#6d7b88','fill-opacity=".8"');
 const zs=P.nb==1?[0]:[-P.sp*mm/2,P.sp*mm/2];
 if(P.trav||o.beams)for(let x=.05;x<R.L;x+=P.ts2*mm)b+=`<line x1="${X(x)}" x2="${X(x)}" y1="${Z(-W/2+.03)}" y2="${Z(W/2-.03)}" stroke="#b7a27f" stroke-width="${o.beams?1.6:.7}"/>`;
 zs.forEach(z=>b+=rc(X(R.xs[0]),Z(z)-P.bf*mm*s/2,(R.L-R.xs[0])*s,P.bf*mm*s,C.steelL,C.steel,o.beams?'':'opacity=".55"'));
 b+=`<circle cx="${X(R.xk)}" cy="${cy}" r="${Math.max(3.5,.07*s)}" fill="${C.hl}"/>`;
 if(!o.beams){b+=`<line x1="${X(0)}" x2="${X(R.L)}" y1="${cy}" y2="${cy}" stroke="#666" stroke-width=".8" stroke-dasharray="10 4 2 4"/>`;
 R.items.forEach((q,i)=>{const sh=q.t;let g='';for(let k=0;k<q.n;k++){const x=q.x0+k*(q.L+(q.gap||0))*mm;g+=rc(X(x),Z(q.ym-q.Wm/2),q.L*mm*s,q.Wm*s,itCol(q),'#0007','rx="1.5" fill-opacity=".88"');if(sh=='palet')g+=`<line x1="${X(x)}" x2="${X(x+q.L*mm)}" y1="${Z(q.ym)}" y2="${Z(q.ym)}" stroke="#0005"/>`;
   const l=R.lash[i];if(o.lash&&l){if(l.zincir){const e=q.L*mm;[[0,-1,-1],[0,1,1],[1,-1,-1],[1,1,1]].forEach(([a,c])=>{const xx=x+(a?e*.88:e*.12);g+=`<line x1="${X(xx)}" y1="${Z(q.ym+c*q.Wm*.42)}" x2="${X(Math.max(.05,Math.min(R.L-.05,xx+(a?.9:-.9))))}" y2="${Z(c*W/2)}" stroke="${C.bad}" stroke-width="2.4" stroke-dasharray="5 2"/>`;});}
     else for(let c=0;c<l.n;c++){const xx=x+q.L*mm*(c+.5)/l.n;g+=`<line x1="${X(xx)}" x2="${X(xx)}" y1="${Z(-W/2)-3}" y2="${Z(W/2)+3}" stroke="${C.bad}" stroke-width="2"/>`;}}}
  g+=`<text x="${X(q.xc)}" y="${Z(q.ym)+4}" font-size="${o.fs}" text-anchor="middle" font-weight="700" fill="#111" class="hal">${q.n>1?q.n+' × ':''}${esc(q.ad)}</text>`;b+=o.edit?`<g data-it="${i}" style="cursor:grab">${g}</g>`:g;});}
 if(o.dims){if(o.beams){b+=d.v(X(R.L)+.42*s,Z(-W/2),Z(W/2),f0(P.W),'W',X(R.L),X(R.L));if(P.nb>1)b+=d.v(X(R.L)-.55*s,Z(zs[0]),Z(zs[1]),f0(P.sp),'sp');b+=d.h(X(.05),X(.05+P.ts2*mm),tY-2,f0(P.ts2),'ts2',cy-W*s/2,cy-W*s/2)+d.h(X(0),X(R.xk),Z(W/2)+.3*s+o.fs*1.4,f0(P.kp),'kp',cy,cy);}
  else{b+=d.v(X(R.L)+.42*s,Z(-W/2),Z(W/2),f0(P.W),'W',X(R.L),X(R.L));R.items.forEach((q,i)=>{const y=i%2?Z(W/2)+.25*s+o.fs*1.6:tY-1;b+=d.h(X(0),X(q.x0),y,f0(q.x0*1000),'ix',cy-W*s/2*(i%2?-1:1),cy);if(q.ym)b+=d.v(X(q.x0)-6,Z(-W/2),Z(q.ym-q.Wm/2),f0((W/2+q.ym-q.Wm/2)*1000),'iy');});}}
 S.kt={X,s};return svg(o.w,h,b,o.cls||'');}
/* KESİT */
function secShape(P,hw,x,y,s,f,stk){const c=ENG.SECT[P.sec],H=hw+P.tft+P.tfb,tw=P.tw*s;let b='';ENG.flPos(P,0).forEach(([z,w])=>b+=rc(x(z-w/2),y(0),w*s,P.tft*s,f[1],stk));ENG.flPos(P,1).forEach(([z,w])=>b+=rc(x(z-w/2),y(H-P.tfb),w*s,P.tfb*s,f[2],stk));
 const W=ENG.webPos(P);W.forEach(v=>b+=rc(x(v)-tw/2,y(P.tft),tw,hw*s,f[0],stk));if(c.lip){const v=P.bf/2-P.tw/2;b+=rc(x(v)-tw/2,y(P.tft),tw,P.lip*s,f[0],stk)+rc(x(v)-tw/2,y(H-P.tfb-P.lip),tw,P.lip*s,f[0],stk);}
 if(P.sec=='IL')b+=rc(x(-P.cb/2),y(-P.ct),P.cb*s,P.ct*s,'#f3c98b',stk)+rc(x(-P.cb/2),y(H),P.cb*s,P.ct*s,'#f3c98b',stk);
 if(P.sec=='KU'){b+=`<path d="M${x(0)-4},${y(0)-3} h8 l-4,7 z M${x(0)-4},${y(H)+3} h8 l-4,-7 z" fill="${C.hl}"/>`;}
 return{b,W,H};}
const PCOL=['#dde6ee','#bcd7c4','#f0d6b0'];
function drawSec(o){const P=S.P,R=S.R,c=ENG.SECT[P.sec],neck=o.neck,hw=neck?P.hn:P.hb,H=hw+P.tft+P.tfb,w=o.w||360,fs=o.fs||11,h=o.h||230,wd=Math.max(P.bf,P.bfb*(c.om?1:1)+(c.om?P.bf:0)),ex=P.sec=='IL'?P.ct:0,s=Math.min((h-64)/(H+2*ex),(w-(o.w>400?230:185))/wd),cx=w/2-(o.w>400?30:22),y0=26+ex*s,d=D2({fs,hl:o.hl}),x=v=>cx+v*s,y=v=>y0+v*s,st='#3a4a59';
 const dif=c.multi&&P.ayri==1,g=secShape(P,hw,x,y,s,dif?PCOL:[PCOL[0],PCOL[0],PCOL[0]],st);let b=g.b;const W=g.W,tw=P.tw*s;
 if(c.weld){const z=Math.max(5,P.a*1.414*s);W.forEach((v,i)=>{const sd=c.box?[i?1:-1]:P.wt=='tek'?[1]:c.c?[1]:[-1,1];sd.forEach(q=>{const xx=x(v)+q*tw/2;b+=`<path d="M${xx},${y(P.tft)} h${q*z} L${xx},${y(P.tft)+z} z M${xx},${y(H-P.tfb)} h${q*z} L${xx},${y(H-P.tfb)-z} z" fill="${C.hl}"/>`;});});}
 const lf=x(-wd/2)-26,Rr=x(wd/2)+16,mn=m=>o.w>400||dif?' '+m.n.replace(/ \(.*/,'').replace('EN AW-',''):'';
 b+=d.h(x(-P.bf/2),x(P.bf/2),12,f0(P.bf),'bf');if(c.om)b+=d.h(x(-wd/2),x(wd/2),y(H)+18,f0(wd),'bfb');else b+=d.h(x(-P.bfb/2),x(P.bfb/2),y(H+ex)+18,f0(P.bfb),'bfb');
 b+=d.v(lf,y(P.tft),y(H-P.tfb),f0(hw),neck?'hn':'hb',null,null)+d.v(lf-22,y(0),y(H),f0(H),'H',x(-P.bf/2),x(-P.bf/2));
 b+=d.t(Rr,y(P.tft/2)+4,'t='+f0(P.tft,P.tft%1?1:0)+mn(R.mt),['tft','matt'].includes(o.hl)?o.hl:null,'start')+d.t(Rr,y(H-P.tfb/2)+4,'t='+f0(P.tfb,P.tfb%1?1:0)+mn(R.mb),['tfb','matb'].includes(o.hl)?o.hl:null,'start')+d.t(Rr,y(H/2),'gövde',['tw','mat'].includes(o.hl)?o.hl:null,'start')+d.t(Rr,y(H/2)+fs*1.25,'t='+f0(P.tw,P.tw%1?1:0)+mn(R.mw),['tw','mat'].includes(o.hl)?o.hl:null,'start');
 if(P.sec=='IL')b+=d.t(lf-22,y(0)-8,`lama ${f0(P.cb)}×${f0(P.ct)}`,['ct','cb','cx1','cx2'].includes(o.hl)?o.hl:null,'start');if(c.lip)b+=d.t(x(P.bf/2)+6,y(P.tft+P.lip)+12,'dudak '+f0(P.lip),'lip','start');
 return svg(w,y(H+ex)+28,b);}
/* kiriş tipi seçimi için küçük resim */
function secIcon(k){const P=Object.assign({},S.P,{sec:k,bf:k=='IPE'?56:k=='HE'?84:k=='OM'?46:['U','CL','UK','UPN'].includes(k)?44:64,bfb:k=='OM'?44:k=='IPE'?56:k=='HE'?84:['U','CL','UK','UPN'].includes(k)?44:64,tft:9,tfb:9,tw:['U','CL','OM','RHS','KU'].includes(k)?7:6,lip:16,ct:7,cb:44,a:3});if(['U','CL','OM','RHS'].includes(k))P.tft=P.tfb=7;const w=110,g=secShape(P,72,v=>w/2+v*.62,v=>9+v*.62,.62,[PCOL[0],PCOL[0],PCOL[0]],'#3a4a59');let b=g.b;if(ENG.SECT[k].weld)g.W.forEach((v,i)=>{(ENG.SECT[k].box?[i?1:-1]:ENG.SECT[k].c?[1]:[-1,1]).forEach(q=>{const x=w/2+v*.62+q*P.tw*.31;b+=`<path d="M${x},${9+9*.62} h${q*5} l${-q*5},5 z M${x},${9+81*.62} h${q*5} l${-q*5},-5 z" fill="${C.hl}"/>`;});});return svg(w,74,b);}
/* ANA KİRİŞ RESMİ */
function stations(){const P=S.P,R=S.R,a=[],L=P.L,x0=Math.round(R.xs[0]*1000);const add=(x,n,k)=>{x=Math.round(x);if(x>=x0&&x<=L&&!a.some(q=>Math.abs(q.x-x)<60))a.push({x,n,k});};
 add(x0+10,'baş','p');add(P.kp,SUPN(),'p');add(P.kp-300,'king tablası önü','p');add(P.kp+300,'king tablası arkası','p');add(P.nl,'boyun sonu','p');add(P.nl+P.tl,'geçiş sonu','p');R.ax.forEach((x,i)=>{add(x*1000-R.ha*1000,`${i+1}. dingil askı ayağı`,'p');add(x*1000+R.hc*1000,`${i+1}. dingil körük üstü`,'p');});add(L-10,'arka uç','p');if(P.stf2>0)for(let x=P.stf2;x<L;x+=P.stf2)if(!a.some(q=>Math.abs(q.x-x)<P.stf2*.4))add(x,'ara perde','a');return a.sort((p,q)=>p.x-q.x);}
function drawBeam(o){o=Object.assign({w:1000,fs:11},o);const P=S.P,R=S.R,mm=1e-3,xa=R.xs[0],s=(o.w-70)/(R.L-xa),vs=s*(o.vs||2.2),X=x=>26+(x-xa)*s,zt=R.zTop(0),d=D2(o),y0=o.fs*4.2,Y=z=>y0+(zt-z)*vs;let b='',tp=[],bt=[];const pts=[xa,P.nl*mm,(P.nl+P.tl)*mm,...(P.rl?[R.L-P.rl*mm]:[]),R.L];
 pts.forEach(x=>{tp.push([x,R.zTop(x)]);bt.push([x,R.zTop(x)-(R.hwAt(x)+P.tft+P.tfb)*mm]);});
 const poly=tp.map(p=>X(p[0])+','+Y(p[1])).concat(bt.slice().reverse().map(p=>X(p[0])+','+Y(p[1]))).join(' ');b+=`<polygon points="${poly}" fill="#eef3f7" stroke="${C.ink}" stroke-width="1.6"/>`;
 const ofs=(a,k)=>a.map(p=>X(p[0])+','+(Y(p[1])+k)).join(' ');b+=`<polyline points="${ofs(tp,P.tft*mm*vs+1)}" fill="none" stroke="${C.ink}" stroke-width=".8"/><polyline points="${ofs(bt,-P.tfb*mm*vs-1)}" fill="none" stroke="${C.ink}" stroke-width=".8"/>`;
 const mnz=Math.min(...bt.map(p=>p[1])),yb=Y(mnz);
 if(P.sec=='IL'){const p=[];for(let i=0;i<=20;i++)p.push(P.cx1*mm+(P.cx2-P.cx1)*mm*i/20);const pl=f=>`<polyline points="${p.map(x=>X(x)+','+f(x)).join(' ')}" fill="none" stroke="#e08a1e" stroke-width="5"/>`;b+=pl(x=>Y(R.zTop(x))-2)+pl(x=>Y(R.zTop(x)-(R.hwAt(x)+P.tft+P.tfb)*mm)+2)+`<text x="${X((P.cx1+P.cx2)/2*mm)}" y="${Y(zt)-6}" font-size="${o.fs}" fill="#a65f07" text-anchor="middle" font-weight="700" class="hal">takviye laması: önden ${f0(P.cx1)} – ${f0(P.cx2)}</text>`;}
 stations().forEach(q=>{const x=q.x*mm;b+=`<line x1="${X(x)}" x2="${X(x)}" y1="${Y(R.zTop(x))+2}" y2="${Y(R.zTop(x)-(R.hwAt(x)+P.tft+P.tfb)*mm)-2}" stroke="${q.k=='p'?C.acc:'#8fa9c4'}" stroke-width="${q.k=='p'?1.8:1.1}" ${q.k=='a'?'stroke-dasharray="4 2"':''}/>`;});
 R.ax.forEach(x=>{const z=R.zTop(x)-(R.hwAt(x)+P.tft+P.tfb)*mm;b+=rc(X(x-R.ha)-.08*s,Y(z),.16*s*1.4,.2*vs,'#8fa3b5',C.ink)+rc(X(x+R.hc)-.1*s,Y(z),.2*s,.12*vs,'#444')+`<line x1="${X(x)}" x2="${X(x)}" y1="${Y(z)}" y2="${yb+.3*vs}" stroke="${C.hl}" stroke-dasharray="8 3 2 3"/>`;});
 {const z=R.zTop(R.xk)-(R.hwAt(R.xk)+P.tft+P.tfb)*mm;b+=rc(X(R.xk-.35),Y(z),.7*s,3,'#33475b')+rc(X(R.xk)-3,Y(z)+3,6,.1*vs,C.hl);}
 const g=o.fs*1.9,yd=yb+.3*vs+g*.7;b+=d.h(X(0),X(R.xk),yd,f0(P.kp),'kp',Y(R.zTop(0)),yb);R.ax.forEach((x,i)=>{});
 b+=d.h(X(R.xk),X(R.ax[0]),yd,f0((R.ax[0]-R.xk)*1000),'kpax',null,yb);for(let i=1;i<R.ax.length;i++)b+=d.h(X(R.ax[i-1]),X(R.ax[i]),yd,f0(P.dax),'dax',null,yb);b+=d.h(X(R.ax[R.ax.length-1]),X(R.L),yd,f0((R.L-R.ax[R.ax.length-1])*1000),null,null,yb);
 b+=d.h(X(xa),X(R.L),yd+g,f0((R.L-xa)*1000),'L',null,yb);const yt=Y(zt)-o.fs*1.2;b+=d.h(X(xa),X(P.nl*mm),yt,f0(P.nl-xa*1000),'nl',Y(zt),Y(zt))+d.h(X(P.nl*mm),X((P.nl+P.tl)*mm),yt-(P.tl*mm*s<40?g*.7:0),f0(P.tl),'tl',Y(zt),Y(zt));
 const vx=(x,h,k)=>d.v(X(x),Y(R.zTop(x)),Y(R.zTop(x)-(h+P.tft+P.tfb)*mm),f0(h+P.tft+P.tfb),k);b+=vx(Math.max(xa+.35,.35),P.hn,'hn')+vx((R.xk+R.xa)/2,P.hb,'hb');if(P.rl)b+=vx(R.L-.15,P.hr,'hr')+d.h(X(R.L-P.rl*mm),X(R.L),yt,f0(P.rl),'rl');
 if(o.hl=='stf2')b+=`<text x="${o.w/2}" y="${yt}" font-size="${o.fs}" fill="${C.hl}" text-anchor="middle" font-weight="700">perde aralığı ${f0(P.stf2)}</text>`;
 return svg(o.w,yd+g+8,b);}
/* KAYNAK */
function drawWeld(o){const P=S.P,w=o.w||360,h=o.h||200,fs=o.fs||12,d=D2({fs,hl:o.hl}),cx=w/2-20,t=Math.min(34,P.tw*4.2),k=t/P.tw,fl=Math.max(16,Math.min(44,P.tfb*k)),yf=h-34-fl;let b='';
 b+=rc(cx-110,yf,220,fl,'#dde6ee','#3a4a59');const full=P.wt=='tam',pr=P.wt=='kismi';
 const pen=full?t/2:pr?Math.min(t/2,P.pen*k):0;b+=pen?`<path d="M${cx-t/2},14 H${cx+t/2} V${yf-pen} L${cx+t/2-pen},${yf} H${cx-t/2+pen} L${cx-t/2},${yf-pen} Z" fill="#dde6ee" stroke="#3a4a59"/><path d="M${cx-t/2},${yf-pen} L${cx-t/2+pen},${yf} H${cx-t/2} Z M${cx+t/2},${yf-pen} L${cx+t/2-pen},${yf} H${cx+t/2} Z" fill="${C.hl}"/>`:rc(cx-t/2,14,t,yf-14,'#dde6ee','#3a4a59');
 const a=pr||full?Math.max(3,P.a):P.a,z=a*1.414*k;const sd=P.wt=='tek'?[1]:[-1,1];sd.forEach(q=>b+=`<path d="M${cx+q*t/2},${yf} h${q*z} L${cx+q*t/2},${yf-z} z" fill="${C.hl}" stroke="#7a1038"/>`);
 const x=cx+t/2;b+=`<line x1="${x}" y1="${yf}" x2="${x+z/2}" y2="${yf-z/2}" stroke="#fff" stroke-width="2"/><line x1="${x+z/2}" y1="${yf-z/2}" x2="${x+z/2+34}" y2="${yf-z/2-34}" stroke="${o.hl=='a'?C.hl:C.dim}"/>`+d.t(x+z/2+38,yf-z/2-36,`a = ${f0(a,1)} mm`,'a','start');
 b+=d.h(x,x+z,yf+fl+16,'z='+f0(a*1.414,1),null,yf,yf)+d.t(cx,10,'gövde '+f0(P.tw),'tw')+d.t(cx-105,yf+fl-6,'flanş '+f0(P.tfb),'tfb','start');
 if(pr)b+=d.t(cx-t/2-8,yf-pen/2,'derinlik '+f0(P.pen,1),'pen','end');if(P.wt=='aralikli')b+=d.t(cx-112,40,`${f0(P.wl)} dikiş`,'wl','start')+d.t(cx-112,40+fs*1.4,`${f0(P.wg)} boşluk`,'wg','start');
 return svg(w,h,b);}
/* ASKI AYAĞI + KING TABLASI */
function drawHang(o){const P=S.P,w=o.w||360,h=190,d=D2({fs:o.fs||11,hl:o.hl});let b=rc(20,20,320,12,'#dde6ee','#3a4a59');const l=Math.min(200,P.lbk*.42),x=70,hh=Math.min(110,P.hbk*.35);b+=`<path d="M${x},32 H${x+l} L${x+l*.65},${32+hh} H${x+l*.35} Z" fill="#c9d5e0" stroke="#3a4a59"/><circle cx="${x+l/2}" cy="${32+hh-12}" r="8" fill="#fff" stroke="#3a4a59"/>`+`<line x1="${x}" x2="${x+l}" y1="33" y2="33" stroke="${C.hl}" stroke-width="5"/>`;
 b+=`<path d="M${x+l/2+70},${32+hh-12} l-14,6 v-4 h-38 v-4 h38 v-4 z" fill="${C.bad}" transform="rotate(180 ${x+l/2+44} ${32+hh-12})"/>`+d.t(x+l/2+84,32+hh-8,'fren kuvveti',null,'start')+d.h(x,x+l,14,f0(P.lbk),'lbk')+d.v(x-14,32,32+hh-12,f0(P.hbk),'hbk')+d.t(x+l+10,48,'a = '+f0(P.abk,1),'abk','start');return svg(w,h,b);}
function drawKpl(o){const P=S.P,d=D2({fs:11,hl:o.hl});let b=rc(80,30,200,120,'#dde6ee','#3a4a59');b+=rc(80,30,200,120,'none',C.hl,'stroke-width="5" stroke-dasharray="'+(o.hl=='lkp'?'none':'0')+'"')+`<circle cx="180" cy="90" r="13" fill="${C.hl}"/>`+d.t(180,66,'king pimi')+d.t(180,20,'pembe çizgi = kaynak, toplam '+f0(P.lkp)+' mm','lkp')+d.t(290,95,'a='+f0(P.akp,1),'akp','start');return svg(360,168,b);}
/* ÇEKİCİ */
function drawTruck(o){const P=S.P,R=S.R,w=360,s=w/(P.wb/1000+3.6),X=x=>18+(x+1.4)*s,gy=138,Y=z=>gy-z*s,d=D2(o),wb=P.wb/1000,of=P.of/1000;let b=`<line x1="0" x2="${w}" y1="${gy}" y2="${gy}" stroke="#8a949e"/>`;const wh=x=>`<circle cx="${X(x)}" cy="${Y(.52)}" r="${.52*s}" fill="#2a3138"/><circle cx="${X(x)}" cy="${Y(.52)}" r="${.27*s}" fill="#c9d2da"/>`;
 b+=rc(X(-1.35),Y(2.9),2.2*s,2.1*s,'#dfe6ec','#7d8b98','rx="6"')+rc(X(-1.2),Y(2.6),.9*s,.75*s,'#b8d3e4','#7d8b98')+rc(X(-1.2),Y(.98),(wb+2.1)*s,.25*s,'#66747f')+wh(0)+(P.tr=='4x2'?[wb]:[wb-.68,wb+.68]).map(wh).join('')+rc(X(wb-of-.45),Y(1.2),.9*s,.12*s,C.hl);
 b+=d.h(X(0),X(wb),gy+18,f0(P.wb),'wb',gy,gy)+d.h(X(wb-of),X(wb),Y(1.55),f0(P.of),'of',Y(1.2),Y(1))+d.t(X(0),gy+34,f0(P.ts)+' kg boş','ts')+d.t(X(wb),gy+34,f0(P.td)+' kg boş','td')+d.t(X(wb-of),Y(1.95),'5. teker'+(o.hl=='ucap'?' U='+f0(P.ucap):o.hl=='dcap'?' D='+f0(P.dcap)+' kN':''),['ucap','dcap','ktip'].includes(o.hl)?o.hl:null);return svg(w,gy+42,b);}
/* YÜK ÖLÇÜLERİ: gerçek şekliyle */
function drawItem(o,it){const w=360,d=D2({fs:11,hl:o.hl}),s=Math.min(250/it.L,112/it.H),l=it.L*s,h=it.H*s,x=58+(250-l)/2,y=146;let b=shp(it.t,x,y-h,l,h);
 b+=d.h(x,x+l,y+18,'boy '+f0(it.L),'iL')+d.v(x-10,y-h,y,f0(it.H),'iH')+`<text x="180" y="14" font-size="12" font-weight="700" text-anchor="middle" fill="${C.ink}">${esc(it.ad)}</text>`+d.t(354,28,'en '+f0(it.W),'iW','end')+d.t(354,43,f0(it.kg)+' kg','ikg','end');
 if(it.cm=='uc')b+=rc(x,y,l*.14,5,C.hl)+rc(x+l*.86,y,l*.14,5,C.hl);else{const cl=Math.min(1,it.cl/it.L);b+=rc(x+l*(1-cl)/2,y,l*cl,5,C.hl);}
 b+=`<circle cx="${x+l/2}" cy="${y-h*it.cz/100}" r="4.5" fill="${o.hl=='icz'?C.hl:'#fff'}" stroke="#111" stroke-width="1.6"/>`;return svg(w,172,b);}
const thumb=t=>{const l=LT[t],s=Math.min(84/l.L,38/l.H);return svg(92,44,shp(t,46-l.L*s/2,42-l.H*s,l.L*s,l.H*s));};
/* ARKADAN: bağlama */
function drawLash(o,it,l){const P=S.P,w=o.w||360,h=o.h||230,W=P.W/1000,s=Math.min((w-90)/W,(h-60)/(it.H/1000+.9)),cx=w/2,gy=h-24,yd=gy-.55*s,d=D2({fs:o.fs||11,hl:o.hl});let b='';const iw=it.W/1000*s,ih=it.H/1000*s;
 b+=rc(cx-W*s/2,yd,W*s,7,'#7a5a36')+rc(cx-.5*s-5,yd+7,10,.25*s,C.steelL,C.steel)+rc(cx+.5*s-5,yd+7,10,.25*s,C.steelL,C.steel)+rc(cx-W*s/2,yd+.25*s,.38*s,.32*s+6,'#2a3138')+rc(cx+W*s/2-.38*s,yd+.25*s,.38*s,.32*s+6,'#2a3138')+rc(cx-iw/2,yd-ih,iw,ih,itCol(it),'#333');
 if(it.mu>=.55&&it.sec=='kayis')b+=rc(cx-iw/2,yd-3,iw,4,'#111')+d.t(cx,yd+20,'siyah: kaymaz kauçuk');
 if(l){if(l.zincir)b+=`<path d="M${cx-iw/2+6},${yd-ih*.5} L${cx-W*s/2},${yd} M${cx+iw/2-6},${yd-ih*.5} L${cx+W*s/2},${yd}" stroke="${C.bad}" stroke-width="3.5" stroke-dasharray="6 3"/>`+d.t(cx+W*s/2+2,yd-ih*.35,'≈35°',null,'start');
  else b+=`<path d="M${cx-W*s/2},${yd+4} L${cx-iw/2},${yd-ih} H${cx+iw/2} L${cx+W*s/2},${yd+4}" fill="none" stroke="${C.bad}" stroke-width="3.5"/>`+rc(cx+iw/2-4,yd-ih-4,9,9,'#f2b705','#333')+rc(cx-iw/2-5,yd-ih-4,9,9,'#f2b705','#333')+d.t(cx+W*s/2+4,yd-14,'α='+f0(l.al)+'°',null,'start');}
 return svg(w,h,b);}
/* TRAVERS */
function drawTrav(o){const P=S.P,w=360,d=D2({fs:11,hl:o.hl}),s=250/P.W,cx=w/2,y=40;let b=rc(cx-P.W*s/2,y,P.W*s,Math.max(10,P.th*s*1.4),'#e2d5bd','#7a5a36');const q=P.nb==1?[0]:[-P.sp/2,P.sp/2];q.forEach(z=>b+=rc(cx+z*s-7,y+18,14,46,C.steelL,C.steel));b+=d.h(cx-P.W*s/2,cx+P.W*s/2,24,f0(P.W),'W')+(P.nb>1?d.h(cx+q[0]*s,cx+q[1]*s,y+84,f0(P.sp),'sp'):'');
 b+=`<path d="M300,150 h${P.tb*.35} v${P.tt*.8+1} h${-P.tb*.35+4} v${P.th*.35-6} h${P.tb*.35-4} v${P.tt*.8+1} h${-P.tb*.35} z" fill="#dde6ee" stroke="#333" transform="translate(-10,-18)"/>`+d.t(280,150,'U '+P.th+'×'+P.tb+'×'+P.tt,['th','tb','tt'].includes(o.hl)?o.hl:null,'end')+d.t(120,150,'aralık '+f0(P.ts2),'ts2');return svg(w,190,b);}
/* SÜRÜŞ */
function drawScn(o){const P=S.P,k=o.hl;let b='',d=D2({fs:12,hl:k});const tr=(r,ty)=>`<g transform="translate(180,${92+(ty||0)}) rotate(${r})"><rect x="-120" y="-62" width="215" height="52" fill="#e8eef3" stroke="#7d8b98"/><rect x="-120" y="-10" width="215" height="8" fill="${C.steelL}" stroke="${C.steel}"/><circle cx="30" cy="8" r="11" fill="#2a3138"/><circle cx="55" cy="8" r="11" fill="#2a3138"/><circle cx="80" cy="8" r="11" fill="#2a3138"/><rect x="-158" y="-50" width="32" height="48" rx="4" fill="#dfe6ec" stroke="#7d8b98"/><circle cx="-142" cy="8" r="11" fill="#2a3138"/><circle cx="-96" cy="8" r="11" fill="#2a3138"/></g>`;
 if(k=='zb')b=tr(-2)+`<line x1="0" x2="360" y1="112" y2="112" stroke="#777"/><path d="M60,140 l14,-7 v4 h70 v6 h-70 v4 z" fill="${C.bad}"/>`+d.t(200,144,`yük öne itilir: ağırlığın %${f0(P.zb*100)}’i`,'zb');
 else if(k=='ay')b=`<g transform="translate(180,120) rotate(6)"><rect x="-45" y="-95" width="90" height="72" fill="#e8eef3" stroke="#7d8b98"/><rect x="-50" y="-23" width="100" height="8" fill="${C.steel}"/><rect x="-46" y="-14" width="18" height="28" fill="#2a3138"/><rect x="28" y="-14" width="18" height="28" fill="#2a3138"/></g><line x1="60" x2="300" y1="140" y2="140" stroke="#777"/><path d="M290,60 l-14,-7 v4 h-34 v6 h34 v4 z" fill="${C.bad}"/>`+d.t(180,160,`viraj savurması: ağırlığın %${f0(P.ay*100)}’i`,'ay');
 else if(k=='kv')b=tr(-1,0)+`<path d="M0,112 H190 q15,26 40,0 H360" fill="none" stroke="#555" stroke-width="2.5"/><path d="M130,24 l7,-11 h-4 v-10 h-6 v10 h-4 z" fill="${C.bad}"/>`+d.t(180,150,`çukurda yük ${f0(P.kv,1)} katı gibi vurur`,'kv');
 else if(k=='xcyl'||k=='xhin')b=`<rect x="40" y="100" width="280" height="10" fill="${C.steelL}" stroke="${C.steel}"/><g transform="rotate(-14 310 98)"><rect x="50" y="50" width="262" height="46" fill="#e2d5bd" stroke="#7a5a36"/></g><line x1="66" y1="100" x2="72" y2="38" stroke="#444" stroke-width="7"/><circle cx="310" cy="98" r="6" fill="${C.hl}"/>`+d.h(40,66,132,f0(P.xcyl),'xcyl',110,110)+d.h(40,310,152,f0(P.xhin),'xhin',110,110);
 else b=`<path d="M10,90 ${[...Array(17)].map((_,i)=>`q10,${i%2?22:-22} 20,0`).join(' ')}" fill="none" stroke="${C.acc}" stroke-width="2"/>`+d.t(180,40,`${f0(P.km)} km yol · ${f0(P.trips)} sefer`,k)+d.t(180,150,`titreşim payı ±%${f0(P.phi*100)}`,k=='phi'?'phi':null);
 return svg(360,172,b);}
/* TERS SEHİM */
function camber(){const R=S.R,b=R.cases[1].beams[R.cases[1].w],o=[];const n=8;for(let i=0;i<=n;i++){const x=R.xk+(R.xa-R.xk)*i/n,k=Math.round((x-R.xs[0])/(R.L-R.xs[0])*(R.xs.length-1));o.push({x:x*1000,v:Math.max(0,-b.uy[k]*1000)});}return o;}
function drawCamber(o){const c=camber(),w=o.w||900,h=170,d=D2({fs:11}),mx=Math.max(1,...c.map(q=>q.v)),X=i=>50+i*(w-100)/(c.length-1),Y=v=>112-v/mx*66;let b=`<line x1="30" x2="${w-30}" y1="112" y2="112" stroke="#d81b60" stroke-width="1.5"/>`+d.t(w/2,132,'gergin ip',null)+`<polyline points="${c.map((q,i)=>X(i)+','+Y(q.v)).join(' ')}" fill="none" stroke="${C.acc}" stroke-width="7" stroke-opacity=".45"/>`;
 c.forEach((q,i)=>b+=`<line x1="${X(i)}" x2="${X(i)}" y1="${Y(q.v)}" y2="112" stroke="#555" stroke-width=".8"/>`+d.t(X(i),Y(q.v)-8,f0(q.v)+' mm')+d.t(X(i),152,f0(q.x)));return svg(w,h,b);}

/* ===== HAZIR TİPLER ===== mm, kg ===== */
const TT={
 tenteli:{n:'Tenteli (perdeli) yarı römork',L:13600,W:2550,kp:1600,kpax:7700,nax:3,dax:1310,tare:6500,deck:1200,body:'tente',hn:180,hb:440,nl:2800,tl:700,bf:140,tft:10,tfb:10,tw:6,trav:1,ts2:500},
 mega:{n:'Mega (alçak tabanlı) tenteli',L:13600,W:2550,kp:1600,kpax:7700,nax:3,dax:1310,tare:6700,deck:980,body:'tente',hn:120,hb:360,nl:2700,tl:700,bf:150,tft:14,tfb:14,tw:7,trav:1,ts2:450,tyre:'t4'},
 kapakli:{n:'Kapaklı (açık kasa) yarı römork',L:13600,W:2550,kp:1600,kpax:7700,nax:3,dax:1310,tare:6900,deck:1250,body:'kapak',hn:200,hb:460,nl:2800,tl:700,bf:140,tft:12,tfb:12,tw:6,trav:1,ts2:500},
 platform:{n:'Platform / sal treyler',L:13600,W:2550,kp:1600,kpax:7700,nax:3,dax:1310,tare:6300,deck:1250,body:'duz',hn:200,hb:460,nl:2800,tl:700,bf:150,tft:12,tfb:12,tw:6,trav:1,ts2:500},
 konteyner:{n:'Konteyner taşıyıcı (iskelet şasi)',L:12400,W:2500,kp:900,kpax:7750,nax:3,dax:1310,tare:5000,deck:1150,body:'iskelet',hn:220,hb:480,nl:2400,tl:800,bf:170,tft:15,tfb:15,tw:8,trav:0,ts2:1200},
 kont45:{n:'Konteyner taşıyıcı 45 ft (iskelet şasi)',L:13720,W:2550,kp:1720,kpax:7700,nax:3,dax:1310,tare:5500,deck:1100,body:'iskelet',hn:220,hb:500,nl:2700,tl:900,bf:200,tft:20,tfb:20,tw:10,trav:0,ts2:1200,a:5,ayri:1,matt:'S690',matb:'S690'},
 frigo:{n:'Frigorifik yarı römork',L:13600,W:2600,kp:1600,kpax:7700,nax:3,dax:1310,tare:8200,deck:1200,body:'frigo',hn:180,hb:420,nl:2800,tl:700,bf:140,tft:10,tfb:10,tw:6,trav:1,ts2:450},
 damper:{n:'Damper yarı römork (hafriyat)',L:9400,W:2550,kp:900,kpax:6000,nax:3,dax:1310,tare:6800,deck:1350,body:'damper',hn:220,hb:360,nl:2200,tl:600,bf:150,tft:14,tfb:14,tw:8,trav:0,ts2:800,damper:1,xcyl:500,xhin:9100,sp:1000},
 aldamper:{n:'Alüminyum damper yarı römork',L:9600,W:2550,kp:950,kpax:6150,nax:3,dax:1310,tare:5300,deck:1450,body:'damper',hn:300,hb:480,nl:2200,tl:700,bf:200,tft:25,tfb:25,tw:12,trav:0,ts2:600,damper:1,xcyl:500,xhin:9300,sp:1000,mat:'A7020S',ayri:1,matt:'A7020',matb:'A7020',tmat:'A6082',fil:'AL5356',a:7,abk:10,lbk:420,akp:10,lkp:4800},
 hurda:{n:'Hurda damperi yarı römork',L:11500,W:2550,kp:1000,kpax:7000,nax:3,dax:1310,tare:9200,deck:1350,body:'damper',hn:220,hb:400,nl:2400,tl:600,bf:160,tft:15,tfb:15,tw:8,trav:0,ts2:800,damper:1,xcyl:500,xhin:11200,sp:1000},
 silobas:{n:'Silobas (toz / çimento)',L:10400,W:2550,kp:1000,kpax:6300,nax:3,dax:1310,tare:5800,deck:1200,body:'silo',hn:180,hb:300,nl:2300,tl:600,bf:140,tft:12,tfb:12,tw:6,trav:0,ts2:1000},
 tanker:{n:'Tanker (sıvı)',L:12200,W:2550,kp:1100,kpax:7200,nax:3,dax:1310,tare:6200,deck:1200,body:'tank',hn:180,hb:320,nl:2400,tl:600,bf:140,tft:12,tfb:12,tw:6,trav:0,ts2:1000},
 lowbed:{n:'Lowbed (alçak yükleyici)',L:12750,W:2550,kp:800,kpax:8600,nax:4,dax:1360,tare:11500,deck:900,body:'lowbed',drop:450,hn:300,hb:340,nl:3300,tl:700,bf:250,tft:25,tfb:25,tw:12,trav:1,ts2:600,th:140,tb:60,tt:7,tyre:'t4',tr:'6x4',cap:10000,sp:1100,a:5,ayri:1,matt:'S690',matb:'S690'},
 lowbed3:{n:'Lowbed 3 dingil',L:12500,W:2550,kp:800,kpax:8300,nax:3,dax:1360,tare:10000,deck:900,body:'lowbed',drop:450,hn:300,hb:320,nl:3300,tl:700,bf:220,tft:20,tfb:20,tw:10,trav:1,ts2:600,th:140,tb:60,tt:7,tyre:'t4',tr:'6x4',cap:10000,sp:1100,a:5,ayri:1,matt:'S690',matb:'S690'},
 uzar:{n:'Uzayabilir platform (açık hâl)',L:21000,W:2550,kp:1600,kpax:14600,nax:3,dax:1310,tare:9800,deck:1300,body:'duz',hn:260,hb:520,nl:2900,tl:800,bf:200,tft:20,tfb:20,tw:10,trav:1,ts2:700,th:120,tb:55,tt:6,a:5,ayri:1,matt:'S690',matb:'S690'},
 tomruk:{n:'Tomruk / uzun mal treyleri',L:13000,W:2550,kp:1500,kpax:7500,nax:3,dax:1310,tare:5800,deck:1250,body:'dikme',hn:200,hb:460,nl:2800,tl:700,bf:150,tft:12,tfb:12,tw:6,trav:1,ts2:600,th:120,tb:55,tt:6},
 merkezi:{n:'Merkezi dingilli römork',L:7800,W:2550,kp:-1500,kpax:5600,nax:2,dax:1310,tare:3400,deck:1050,body:'tente',hn:260,hb:260,nl:300,tl:300,bf:120,tft:10,tfb:10,tw:6,trav:1,ts2:500,sup:'oku',ucap:1000},
 tamr:{n:'Tam römork (ön dingilli)',L:8200,W:2550,kp:1300,kpax:5000,nax:2,dax:1310,tare:4600,deck:1250,body:'kapak',hn:260,hb:260,nl:1300,tl:300,bf:120,tft:10,tfb:10,tw:6,trav:1,ts2:500,sup:'on',ucap:10000}
};
const BASE={rl:0,hr:200,drop:0,sp:1000,nb:2,sec:'I',maks:750,tcg:50,lift:0,tyre:'t1',cap:9000,track:2040,sup:'king',tr:'4x2',wb:3700,of:600,ts:5200,td:2300,scap:8000,ucap:20000,dcap:150,ktip:'50',
 mat:'S700',matt:'S700',matb:'S700',ayri:0,prof:'ozel',lip:25,ct:10,cb:110,cx1:3800,cx2:6800,foa:200,fua:250,foh:100,fuh:160,fwa:160,fyo:355,fuo:470,E:210,tmat:'S355',th:120,tb:50,tt:5,stf2:1000,
 wt:'cift',a:4,pen:3,wl:100,wg:100,fil:'G69',rob:0,abk:6,lbk:320,hbk:280,akp:6,lkp:3600,
 kv:2,zb:.8,ay:.3,gf:1.35,fat:80,trips:5000,km:1000000,cpk:2,phi:.2,damper:0,xcyl:500,xhin:9000,
 stf:500,lc:2500,kod:'XL',proje:'',hazir:'BARIŞ NEVRUZ',musteri:''};
/* Yük tipleri: boyut mm, kg; ro=t/m3; cm: yay=düz basar, uc=iki uçtan; sec: kayis|yok */
const LT={
 palet:{g:'Paketli',n:'Euro palet sırası',L:800,W:2400,H:1500,kg:2250,mu:.45,cm:'yay',not:'Yan yana 2 palet (her biri 1200 mm) = 1 sıra'},
 kasa:{g:'Paketli',n:'Ahşap sandık',L:2500,W:2000,H:1800,kg:5000,mu:.45,cm:'yay'},
 bigbag:{g:'Paketli',n:'Big-bag sırası',L:950,W:1900,H:1200,kg:2000,mu:.3,cm:'yay'},
 varil:{g:'Paketli',n:'Varil sırası (200 L)',L:600,W:2400,H:900,kg:880,mu:.3,cm:'yay',not:'Yan yana 4 varil = 1 sıra'},
 kagit:{g:'Paketli',n:'Kâğıt bobini sırası',L:1200,W:2400,H:2400,kg:4200,mu:.3,cm:'yay'},
 cam:{g:'Paketli',n:'Cam sehpası',L:3200,W:1600,H:2200,kg:8000,mu:.45,cm:'yay'},
 rulo:{g:'Metal ve yapı',n:'Rulo sac (bobin)',L:1800,W:1500,H:1800,kg:20000,mu:.3,cm:'yay',cl:3000,not:'Bobin yatağında (beşikte) taşınır; “yere basma boyu” beşiğin boyudur'},
 levha:{g:'Metal ve yapı',n:'Sac levha paketi',L:6000,W:2000,H:300,kg:12000,mu:.45,cm:'yay'},
 demet:{g:'Metal ve yapı',n:'Boru demeti',L:12000,W:2200,H:800,kg:24000,mu:.3,cm:'yay'},
 profil:{g:'Metal ve yapı',n:'Kutu profil demeti',L:6000,W:2200,H:700,kg:12000,mu:.3,cm:'yay'},
 beton:{g:'Metal ve yapı',n:'Beton blok',L:6000,W:1200,H:1000,kg:17000,mu:.55,cm:'yay',ro:2.4},
 mermer:{g:'Metal ve yapı',n:'Mermer blok',L:2800,W:1700,H:1700,kg:21000,mu:.55,cm:'yay',ro:2.7},
 tomruk:{g:'Metal ve yapı',n:'Tomruk istifi',L:6000,W:2300,H:1600,kg:12000,mu:.5,cm:'yay',ro:.75},
 kont20:{g:'Konteyner',n:'20 ft konteyner',L:6058,W:2438,H:2591,kg:24000,mu:.4,cm:'uc',sec:'yok',ft:'20 ft'},
 kont40:{g:'Konteyner',n:'40 ft konteyner',L:12192,W:2438,H:2591,kg:26000,mu:.4,cm:'uc',sec:'yok',ft:'40 ft'},
 kont40hc:{g:'Konteyner',n:'40 ft yüksek (HC) konteyner',L:12192,W:2438,H:2896,kg:26000,mu:.4,cm:'uc',sec:'yok',ft:'40 ft HC'},
 kont45:{g:'Konteyner',n:'45 ft yüksek (HC) konteyner',L:13716,W:2438,H:2896,kg:26000,mu:.4,cm:'uc',sec:'yok',ft:'45 ft HC',not:'Dış boyu 13 716 mm. 13 600 mm’lik treylere sığmaz; “Konteyner taşıyıcı 45 ft” tipini seçin. 44 tonluk konteyner istisnası yalnız 40 ft için yazılmıştır.'},
 tankkont:{g:'Konteyner',n:'20 ft tank konteyner',L:6058,W:2438,H:2591,kg:26000,mu:.4,cm:'uc',sec:'yok',ft:'TANK'},
 paletli:{g:'Makine ve araç',n:'Paletli ekskavatör',L:4300,W:2500,H:3000,kg:22000,mu:.4,cm:'yay',cz:40,sec:'zincir'},
 lastikli:{g:'Makine ve araç',n:'Lastikli yükleyici',L:6000,W:2450,H:3100,kg:16000,mu:.5,cm:'uc',cz:45,sec:'zincir'},
 traktor:{g:'Makine ve araç',n:'Traktör',L:4200,W:2100,H:2700,kg:5000,mu:.5,cm:'uc',cz:42,sec:'zincir'},
 arac:{g:'Makine ve araç',n:'Otomobil',L:4500,W:1820,H:1470,kg:1500,mu:.5,cm:'uc',cz:38,sec:'zincir'},
 kamyonet:{g:'Makine ve araç',n:'Kamyonet (pikap)',L:5300,W:1950,H:1850,kg:2300,mu:.5,cm:'uc',cz:40,sec:'zincir'},
 makine:{g:'Makine ve araç',n:'Torna / takım tezgâhı',L:4000,W:2000,H:1900,kg:12000,mu:.3,cm:'uc',cz:45,sec:'zincir'},
 kum:{g:'Dökme ve sıvı',n:'Kum',L:8600,W:2300,H:900,kg:28000,mu:1,cm:'yay',ro:1.6,sec:'yok',bulk:1},
 cakil:{g:'Dökme ve sıvı',n:'Çakıl / mıcır',L:8600,W:2300,H:850,kg:28000,mu:1,cm:'yay',ro:1.7,sec:'yok',bulk:1},
 toprak:{g:'Dökme ve sıvı',n:'Hafriyat toprağı',L:8600,W:2300,H:850,kg:28000,mu:1,cm:'yay',ro:1.7,sec:'yok',bulk:1},
 bugday:{g:'Dökme ve sıvı',n:'Buğday / tahıl',L:9000,W:2300,H:1700,kg:27000,mu:1,cm:'yay',ro:.77,sec:'yok',bulk:1},
 komur:{g:'Dökme ve sıvı',n:'Kömür',L:9000,W:2300,H:1500,kg:26000,mu:1,cm:'yay',ro:.85,sec:'yok',bulk:1},
 hurdal:{g:'Dökme ve sıvı',n:'Hurda metal',L:10500,W:2300,H:1700,kg:24000,mu:1,cm:'yay',ro:.6,sec:'yok',bulk:1},
 cimento:{g:'Dökme ve sıvı',n:'Çimento',L:9200,W:2300,H:2000,kg:27000,mu:1,cm:'yay',ro:1.2,sec:'yok',b:150,liq:1},
 su:{g:'Dökme ve sıvı',n:'Su',L:11200,W:2300,H:1500,kg:27000,mu:1,cm:'yay',ro:1.0,sec:'yok',b:150,liq:1},
 sut:{g:'Dökme ve sıvı',n:'Süt',L:11200,W:2300,H:1450,kg:26000,mu:1,cm:'yay',ro:1.03,sec:'yok',b:150,liq:1},
 mazot:{g:'Dökme ve sıvı',n:'Motorin',L:11200,W:2300,H:1700,kg:26000,mu:1,cm:'yay',ro:.84,sec:'yok',b:150,liq:1},
 ozel:{g:'Özel',n:'Özel yük (elle gir)',L:3000,W:2000,H:1500,kg:5000,mu:.3,cm:'yay'}
};
const DEFLOAD={tenteli:[['palet',{n:16,x:200,gap:20,kg:1550,blk:1}]],mega:[['palet',{n:16,x:200,gap:20,kg:1550,blk:1}]],kapakli:[['levha',{x:500,mu:.6}],['levha',{x:7000,mu:.6}]],platform:[['demet',{x:500,kg:23000,mu:.6,blk:1}]],konteyner:[['kont40',{x:0}]],kont45:[['kont45',{x:0}]],aldamper:[['kum',{x:500,kg:26000}]],frigo:[['palet',{n:16,x:200,gap:20,kg:1450,H:1800,blk:1}]],damper:[['kum',{x:500,kg:25000}]],hurda:[['hurdal',{x:500,kg:23000}]],silobas:[['cimento',{x:500,kg:26500}]],tanker:[['su',{x:400,kg:26000}]],lowbed:[['paletli',{x:4300,kg:21000}]],lowbed3:[['paletli',{x:4300,kg:18000}]],uzar:[['demet',{x:3000,L:16000,kg:20000,mu:.6,blk:1}]],tomruk:[['tomruk',{x:200,blk:1,mu:.5}],['tomruk',{x:6300,blk:1}]],merkezi:[['palet',{n:8,x:450,gap:20,kg:900}]],tamr:[['kasa',{x:900,blk:1}],['kasa',{x:4500}]]};
function mkItem(t,o){const l=LT[t];return Object.assign({t,ad:l.n,L:l.L,W:l.W,H:l.H,kg:l.kg,x:500,y:0,b:l.b||0,n:1,gap:0,mu:l.mu,cm:l.cm,cl:l.cl||l.L,cz:l.cz||50,sec:l.sec||'kayis',blk:0},o||{});}
function mkProject(k){const t=TT[k],p=Object.assign({},BASE,t,{tip:k});delete p.n;p.bfb=p.bfb||p.bf;p.items=DEFLOAD[k].map(([a,b])=>mkItem(a,b));return ENG.norm(p);}
if(typeof module!='undefined'&&typeof ENG=='undefined')globalThis.ENG=require('./engine.js');
if(typeof module!='undefined')module.exports={TT,BASE,LT,mkItem,mkProject,DEFLOAD};

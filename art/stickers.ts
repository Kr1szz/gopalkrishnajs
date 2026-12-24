/* Source art for the lid. After changing anything here run `npm run art`, which writes
   the images in src/img. Nothing in this folder ships to the browser.
   Every sticker is drawn here with Canvas 2D, then die-cut: the silhouette is
   dilated to make the white vinyl border, so any shape gets a true contour cut. */
const INK='#17163b',PAPER='#fbfbfd',MARI='#ffb81f',RED='#ee3f2c',MINT='#a5e3c8',PINK='#ff9fc4',GREEN='#1f7a4d';
const TAU=Math.PI*2;
type C=CanvasRenderingContext2D;
function rng(s:number){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
// Lettering is Helvetica-style bold (TeX Gyre Heros). There is no wider or heavier cut, so wide
// settings are set larger, and weight 900 gets a thin outline of its own colour (see buildSticker).
type Wide='normal'|'semi-expanded'|'expanded';
let fat=0;
function font(c:C,w:number,wide:Wide,px:number){const k=px*{normal:1.04,'semi-expanded':1.1,expanded:1.17}[wide];c.font=`700 ${k}px Heros`;c.letterSpacing=`${-k*.02}px`;fat=w>=900?k*.03:0}
function circ(c:C,x:number,y:number,r:number,f?:string){c.beginPath();c.arc(x,y,r,0,TAU);if(f){c.fillStyle=f;c.fill()}}
function rr(c:C,x:number,y:number,w:number,h:number,r:number|number[],f?:string|CanvasGradient){c.beginPath();c.roundRect(x,y,w,h,r);if(f){c.fillStyle=f;c.fill()}}
function arcText(c:C,str:string,cx:number,cy:number,r:number,mid:number,sp=0,inward=false){
  const ws=[...str].map(ch=>c.measureText(ch).width+sp),tot=ws.reduce((a,b)=>a+b,0);
  let a=inward?mid+tot/2/r:mid-tot/2/r;
  c.textAlign='center';
  [...str].forEach((ch,i)=>{const h=ws[i]/2/r;a+=inward?-h:h;c.save();c.translate(cx+Math.cos(a)*r,cy+Math.sin(a)*r);
    c.rotate(a+(inward?-Math.PI/2:Math.PI/2));c.fillText(ch,0,0);c.restore();a+=inward?-h:h});
}
/** Pictures some stickers are cut from; bake.ts loads them first. */
export const SOURCE:Record<string,ImageBitmap>={};
/** Persistent decline, % of mapped arecanut, monthly from December 2020 to November 2026 (yld-analysis, monthly_raster_summary.csv). null: no clear image. */
const DECLINE:Record<string,(number|null)[]>={"Sringeri":[1.66,1.75,1.72,1.83,1.84,1.84,1.83,1.83,1.83,1.79,1.82,1.75,1.71,1.72,1.71,1.73,1.78,1.83,1.79,1.79,1.79,1.82,1.74,1.68,1.63,1.61,1.7,1.78,2.0,2.2,2.26,2.26,2.26,2.4,2.43,2.48,2.58,2.63,2.77,2.77,2.91,2.95,3.1,3.1,3.1,3.23,3.18,3.29,3.45,3.42,3.64,3.63,3.5,3.46,3.58,3.58,3.58,3.55,3.55,3.53,3.63,3.77,3.9,4.04,4.09,4.22,4.04,4.04,4.04,3.8,3.84,3.78],"Sulya":[1.48,1.55,1.62,1.71,1.79,1.73,1.78,1.78,1.78,1.74,1.67,1.61,1.56,1.57,1.59,1.6,1.65,1.61,1.63,1.63,1.63,1.65,1.67,1.57,1.54,1.54,1.65,1.77,1.98,2.21,2.18,2.18,2.18,2.31,2.43,2.56,2.78,2.76,2.89,3.0,3.19,3.46,3.53,3.53,3.53,3.66,3.5,3.68,3.77,3.74,3.81,3.69,3.69,3.65,3.85,3.85,3.85,3.78,3.72,3.67,3.62,3.59,3.61,3.65,3.65,3.74,3.6,3.6,3.6,3.5,3.69,3.57],"Koppa":[2.17,2.31,2.32,2.42,2.46,2.44,2.44,2.44,2.44,2.42,2.36,2.35,2.33,2.31,2.23,2.23,2.2,2.18,2.11,2.11,2.11,2.25,2.25,2.25,2.15,2.09,2.07,2.09,2.22,2.43,2.45,2.45,2.45,2.57,2.59,2.61,2.67,2.78,3.0,3.06,3.18,3.43,3.65,3.65,3.65,3.64,3.62,3.74,3.92,3.9,4.03,4.0,3.91,3.9,4.04,4.04,4.04,4.05,4.04,4.03,4.09,4.06,4.12,4.16,4.21,4.33,4.18,4.18,4.18,4.1,4.11,4.09],"Tirthahalli":[2.28,2.55,2.71,2.94,3.05,3.07,3.02,3.02,3.02,3.03,2.91,2.82,2.87,2.93,2.93,2.94,2.9,2.87,2.85,2.85,2.85,2.95,2.95,2.93,2.9,2.85,2.88,2.92,2.99,3.19,3.31,3.31,3.31,3.41,3.46,3.57,3.64,3.67,3.77,3.82,3.97,4.12,4.35,4.35,4.35,4.33,4.28,4.31,4.4,4.38,4.45,4.47,4.36,4.32,4.45,4.45,4.45,4.5,4.43,4.34,4.35,4.24,4.21,4.23,4.22,4.35,4.12,4.12,4.12,4.11,4.12,4.09]};
export const ART:Record<string,{w:number;h:number;border:number;draw(c:C):void}>={
/* ---- name ---- */
name:{w:2060,h:1080,border:32,draw(c){
  const L:[string,number,number][]=[['Gopal',-880,-50],['krishna',-880,330]];
  c.save();c.translate(1000,560);c.rotate(-.07);c.textAlign='left';c.textBaseline='alphabetic';c.lineJoin='round';
  c.font='700 470px Heros';c.letterSpacing='-14px';
  // one flat navy backing, then plain white letters
  c.fillStyle=c.strokeStyle=INK;c.lineWidth=104;L.forEach(([t,x,y])=>{c.strokeText(t,x,y);c.fillText(t,x,y)});
  rr(c,462,-398,330,290,52,INK);
  c.fillStyle=PAPER;L.forEach(([t,x,y])=>c.fillText(t,x,y));
  rr(c,500,-360,254,214,26,MINT);c.fillStyle=INK;c.textAlign='center';c.letterSpacing='-5px';c.font='700 168px Heros';c.fillText('JS',625,-193);
  c.restore();
}},
/* ---- uring-policy: a panel of 65 switches, 61 shut ---- */
uring:{w:1400,h:1400,border:34,draw(c){
  const x0=110,y0=150,W=1180,H=1100;
  rr(c,x0,y0,W,H,64,INK);
  c.textAlign='left';c.textBaseline='alphabetic';c.fillStyle=PAPER;font(c,900,'normal',172);c.fillText('uring-policy',x0+64,y0+196);
  c.fillStyle='#b9bbe0';font(c,700,'normal',58);c.fillText('least privilege for io_uring',x0+68,y0+282);
  const open=new Set([14,19,46,51]),px=(W-136)/13;
  for(let i=0;i<65;i++){
    const x=x0+68+(i%13)*px+8,y=y0+344+Math.floor(i/13)*112,w=px-16,on=open.has(i);
    rr(c,x,y,w,92,16,on?MINT:'#34336a');
    // the lever: up is open, down is shut
    rr(c,x+11,on?y+11:y+49,w-22,32,8,on?INK:'#6f70ab');
  }
  c.fillStyle='#b9bbe0';font(c,700,'normal',76);c.fillText('61 shut',x0+68,y0+1024);
  c.fillStyle=MINT;c.textAlign='right';c.fillText('4 open',x0+W-68,y0+1024);
}},
/* ---- yld-analysis: false-colour tile with a yellowing areca frond ---- */
yld:{w:1400,h:1400,border:34,draw(c){
  const R=rng(41),x0=170,y0=110,S=1080,N=72,q=S/N;
  rr(c,x0-26,y0-26,S+52,S+150,26,INK);
  // parcels
  const seeds:number[][]=[];for(let i=0;i<150;i++)seeds.push([R()*N,R()*N,.6+R()*.9,R()*TAU,R(),R()]);
  const river=(y:number)=>N*.63+Math.sin(y*.085+.5)*9+Math.sin(y*.21)*2.4;
  const gard=['#b3123f','#c91f4c','#d8375d','#a50f3a','#c42a55'],forest=['#5d0f2c','#6d1433','#520c28'],paddy=['#58b5b0','#7accc2','#3f9aa0'],bare=['#b9c4c9','#9fb2bd','#d6d3c8'];
  const blobs=[[20,24,13],[34,52,10],[57,17,7],[12,60,6]];
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    let b=1e9,b2=1e9,s=seeds[0];for(const e of seeds){const dx=i-e[0],dy=j-e[1],ca=Math.cos(e[3]),sa=Math.sin(e[3]);const d=Math.hypot((dx*ca+dy*sa)*e[2],(dy*ca-dx*sa)/e[2]);if(d<b){b2=b;b=d;s=e}else if(d<b2)b2=d}
    const k=s[4],p=k<.56?gard:k<.74?forest:k<.9?paddy:bare;let col=p[Math.floor(s[5]*p.length)];
    const rd=Math.abs(i-river(j));
    let sick=0;if(k<.56)for(const[bx,by,br]of blobs){sick=Math.max(sick,1-Math.hypot(i-bx,j-by)/br)}
    if(k<.56&&sick>0&&R()<sick*1.7)col=R()<.55?'#ffc928':R()<.5?'#ff9d2e':'#f7e06a';
    if(b2-b<.42&&k<.9)col=k<.56?'#8f0d33':col;
    if(rd<2.1)col=rd<1.2?'#0f2350':'#1c3a72';else if(rd<3.1)col='#4d8fa6';
    c.fillStyle=col;c.fillRect(x0+i*q,y0+j*q,q+.6,q+.6);
    const v=R();c.fillStyle=v<.5?`rgba(20,0,30,${(.5-v)*.42})`:`rgba(255,240,230,${(v-.5)*.3})`;c.fillRect(x0+i*q,y0+j*q,q+.6,q+.6);
  }
  // road
  c.strokeStyle='#e9e3da';c.lineWidth=q*.55;c.beginPath();c.moveTo(x0,y0+S*.33);c.bezierCurveTo(x0+300,y0+S*.45,x0+520,y0+S*.18,x0+S,y0+S*.42);c.stroke();
  // registration ticks
  c.fillStyle=PAPER;for(const[a,b]of[[0,0],[1,0],[1,1]]){const px=x0+a*S,py=y0+b*S;c.fillRect(px+(a?-74:18),py+(b?-26:18),56,8);c.fillRect(px+(a?-26:18),py+(b?-74:18),8,56)}
  // strip
  c.textBaseline='alphabetic';c.textAlign='right';c.fillStyle=PAPER;font(c,900,'expanded',82);c.fillText('yld-analysis',x0+S-8,y0+S+88);
  // scale: 10 px = 100 m
  // frond, breaking the frame at lower left
  const P=[[40,1330],[210,960],[470,560],[900,470]];
  const B=(t:number)=>{const u=1-t;return[0,1].map(k=>u*u*u*P[0][k]+3*u*u*t*P[1][k]+3*u*t*t*P[2][k]+t*t*t*P[3][k])};
  const mix=(a:number[],b:number[],t:number)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t));
  const leaves:number[][]=[];
  for(let i=0;i<=33;i++){const t=.2+i/33*.8,[x,y]=B(t),[x2,y2]=B(Math.min(1,t+.01)),[x1,y1]=B(t-.01);const a=Math.atan2(y2-y1,x2-x1);
    const len=(Math.sin(Math.min(1,(t-.12)*1.25)*Math.PI*.82)*.8+.2)*330;
    for(const s of[-1,1]){const spread=(.98-.5*t)+R()*.1;leaves.push([x,y,a+s*spread,len*(.9+R()*.2)*(s<0?.92:1),s,t])}}
  const leaf=([x,y,a,l,s]:number[])=>{c.save();c.translate(x,y);c.rotate(a);c.beginPath();c.moveTo(0,-6);c.bezierCurveTo(l*.3,-22+s*8,l*.75,-15+s*26,l,s*44);c.bezierCurveTo(l*.7,16+s*24,l*.3,18+s*6,0,6);c.closePath()};
  c.strokeStyle=INK;c.lineWidth=20;c.lineJoin='round';leaves.forEach(L=>{leaf(L);c.stroke();c.restore()});
  c.lineWidth=44;c.lineCap='round';c.beginPath();c.moveTo(P[0][0],P[0][1]);c.bezierCurveTo(P[1][0],P[1][1],P[2][0],P[2][1],P[3][0],P[3][1]);c.stroke();
  leaves.forEach(L=>{const t=L[5],g=mix([46,150,82],[255,206,52],Math.min(1,Math.max(0,(t-.22)*1.9)));leaf(L);
    const gr=c.createLinearGradient(0,0,L[3],0);gr.addColorStop(0,`rgb(${g})`);gr.addColorStop(.62,`rgb(${mix(g,[255,214,66],.65)})`);gr.addColorStop(.86,'#f0a32a');gr.addColorStop(1,'#a4561d');
    c.fillStyle=gr;c.fill();c.strokeStyle='rgba(23,22,59,.75)';c.lineWidth=4;c.stroke();
    c.strokeStyle='rgba(255,255,255,.5)';c.lineWidth=3;c.beginPath();c.moveTo(14,0);c.quadraticCurveTo(L[3]*.5,L[4]*5,L[3]*.86,L[4]*30);c.stroke();c.restore()});
  c.strokeStyle='#e8b52f';c.lineWidth=24;c.beginPath();c.moveTo(P[0][0],P[0][1]);c.bezierCurveTo(P[1][0],P[1][1],P[2][0],P[2][1],P[3][0],P[3][1]);c.stroke();
  c.strokeStyle='#5fa845';c.lineWidth=24;c.beginPath();c.moveTo(P[0][0],P[0][1]);for(let t=0;t<.42;t+=.02)c.lineTo(B(t)[0],B(t)[1]);c.stroke();
  c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=5;c.beginPath();for(let t=0;t<1;t+=.02){const[x,y]=B(t);c.lineTo(x-5,y-5)}c.stroke();
}},
/* ---- SkyPulse: radar scope ---- */
sky:{w:900,h:900,border:26,draw(c){
  const R=rng(9),X=450,Y=410;
  circ(c,X,Y,372,INK);circ(c,X,Y,350,'#0f5a58');
  c.save();circ(c,X,Y,350);c.clip();
  for(let i=0;i<70;i++){c.fillStyle=`rgba(165,227,200,${.62*(1-i/70)**1.6})`;c.beginPath();c.moveTo(X,Y);c.arc(X,Y,352,-.7-(i+1)*.02,-.7-i*.02+.004);c.fill()}
  c.strokeStyle='rgba(165,227,200,.55)';c.lineWidth=4;[90,178,266].forEach(r=>{circ(c,X,Y,r);c.stroke()});
  c.beginPath();c.moveTo(X-350,Y);c.lineTo(X+350,Y);c.moveTo(X,Y-350);c.lineTo(X,Y+350);c.stroke();
  const cl=[[-120,-100,120],[130,60,100],[-60,170,80],[170,-170,70]];
  for(let i=0;i<150;i++){const k=cl[Math.floor(R()*4)],a=R()*TAU,r=k[2]*Math.sqrt(-Math.log(1-R()*.98))*.6;const x=X+k[0]+Math.cos(a)*r,y=Y+k[1]+Math.sin(a)*r,h=R()*TAU,z=9+R()*8;
    c.save();c.translate(x,y);c.rotate(h);c.strokeStyle='rgba(255,184,31,.45)';c.lineWidth=3;c.beginPath();c.moveTo(-z*2.6,0);c.lineTo(-z*.6,0);c.stroke();
    c.fillStyle=R()<.2?PAPER:MARI;c.beginPath();c.moveTo(z,0);c.lineTo(-z*.7,z*.62);c.lineTo(-z*.3,0);c.lineTo(-z*.7,-z*.62);c.fill();c.restore()}
  c.restore();
  c.strokeStyle=INK;c.lineWidth=6;for(let i=0;i<72;i++){const a=i/72*TAU,r=i%6?338:324;c.beginPath();c.moveTo(X+Math.cos(a)*r,Y+Math.sin(a)*r);c.lineTo(X+Math.cos(a)*352,Y+Math.sin(a)*352);c.stroke()}
  c.save();c.translate(450,722);c.rotate(-.05);rr(c,-390,-76,780,152,20,INK);rr(c,-374,-60,748,120,10,MINT);
  c.fillStyle=INK;c.textAlign='center';c.textBaseline='middle';font(c,900,'expanded',104);c.fillText('SkyPulse',0,6);c.restore();
}},
/* ---- Avengers Command: globe rosette, first prize ---- */
cmd:{w:900,h:960,border:26,draw(c){
  const X=450,Y=390;
  c.fillStyle=INK;for(const s of[-1,1]){c.beginPath();c.moveTo(X+s*20,620);c.lineTo(X+s*290,560);c.lineTo(X+s*330,930);c.lineTo(X+s*190,850);c.lineTo(X+s*80,930);c.fill()}
  c.fillStyle=RED;for(const s of[-1,1]){c.beginPath();c.moveTo(X+s*36,620);c.lineTo(X+s*270,560);c.lineTo(X+s*304,888);c.lineTo(X+s*188,824);c.lineTo(X+s*88,892);c.fill()}
  const ros=(r1:number,r2:number,f:string)=>{c.fillStyle=f;c.beginPath();for(let i=0;i<=360;i++){const a=i/360*TAU,r=r1+Math.sin(a*22)*r2;c.lineTo(X+Math.cos(a)*r,Y+Math.sin(a)*r)}c.fill()};
  ros(356,16,INK);ros(336,16,'#c9d6f7');circ(c,X,Y,268,INK);circ(c,X,Y,252,'#2f7fd1');
  c.save();circ(c,X,Y,252);c.clip();
  c.translate(X,Y);c.rotate(-.35);
  c.strokeStyle='#bfe2ff';c.lineWidth=5;for(let i=1;i<6;i++){c.beginPath();c.ellipse(0,0,252*Math.sin(i/6*Math.PI/2),252,0,0,TAU);c.stroke()}c.beginPath();c.moveTo(0,-252);c.lineTo(0,252);c.stroke();
  for(let i=-4;i<=4;i++){const y=Math.sin(i/5*Math.PI/2)*252,w=Math.sqrt(252*252-y*y);c.beginPath();c.ellipse(0,y,w,w*.13,0,0,Math.PI);c.stroke()}
  c.fillStyle='rgba(10,20,70,.35)';c.beginPath();c.arc(0,0,260,-1.2,1.9);c.arc(-90,-40,270,1.7,-1.0,true);c.fill();
  c.restore();
  const pin=(x:number,y:number,r:number)=>{c.strokeStyle=PAPER;c.lineWidth=7;[r*2.4,r*3.8].forEach(q=>{circ(c,x,y,q);c.stroke()});circ(c,x,y,r*1.4,PAPER);circ(c,x,y,r,RED)};pin(X-80,Y-70,17);pin(X+110,Y+60,12);
  c.save();c.translate(X,Y+286);rr(c,-428,-74,856,148,14,INK);rr(c,-412,-58,824,116,6,PAPER);c.fillStyle=INK;c.textAlign='center';c.textBaseline='middle';font(c,900,'normal',71);c.fillText('Avengers Command',0,4);c.restore();
  c.fillStyle=PAPER;font(c,900,'expanded',50);c.textAlign='center';c.fillText('1st',X-190,Y+436);c.fillText('prize',X+186,Y+436);
}},
/* ---- Toralizer: an onion cut open, one cable routed in through the layers and out ---- */
onion:{w:1300,h:1400,border:32,draw(c){
  const X=640,Y=690,R=rng(12);c.lineJoin=c.lineCap='round';
  const bulb=(k:number)=>{c.beginPath();c.moveTo(X,Y-500*k);c.bezierCurveTo(X+34*k,Y-372*k,X+500*k,Y-330*k,X+500*k,Y+30*k);c.bezierCurveTo(X+500*k,Y+300*k,X+230*k,Y+400*k,X,Y+400*k);c.bezierCurveTo(X-230*k,Y+400*k,X-500*k,Y+300*k,X-500*k,Y+30*k);c.bezierCurveTo(X-500*k,Y-330*k,X-34*k,Y-372*k,X,Y-500*k);c.closePath()};
  // shoots
  const shoot=(a:number,l:number,w:number,f:string)=>{c.save();c.translate(X,Y-420);c.rotate(a);c.beginPath();c.moveTo(-w,40);c.bezierCurveTo(-w*1.1,-l*.5,-w*.2,-l*.8,w*.9,-l);c.bezierCurveTo(w*1.1,-l*.6,w*1.2,-l*.3,w,40);c.closePath();
    c.strokeStyle=INK;c.lineWidth=36;c.stroke();c.fillStyle=f;c.fill();c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=7;c.beginPath();c.moveTo(-w*.35,0);c.bezierCurveTo(-w*.4,-l*.45,0,-l*.7,w*.5,-l*.86);c.stroke();c.restore()};
  shoot(-.62,215,34,GREEN);shoot(.5,200,32,'#2f9a63');shoot(-.06,262,38,'#46b67c');
  // cross-section
  c.fillStyle=INK;bulb(1.04);c.fill();
  const rings:[number,string][]=[[1,'#5f1d55'],[.955,'#f7e4f3'],[.85,'#b14f9f'],[.815,'#fbeef8'],[.69,'#c468b3'],[.655,'#fdf3fb'],[.52,'#d083c2'],[.485,'#fff6fd'],[.34,'#dd9fd2'],[.305,'#fffafe'],[.15,'#e9bfe1']];
  rings.forEach(([k,f])=>{c.fillStyle=f;bulb(k);c.fill()});
  // fibres in the flesh
  c.save();bulb(.955);c.clip();for(let i=0;i<120;i++){const a=R()*TAU,r=60+R()*410,l=20+R()*46;c.strokeStyle='rgba(150,60,135,.2)';c.lineWidth=3;c.beginPath();c.moveTo(X+Math.cos(a)*r,Y+Math.sin(a)*r*.86);c.lineTo(X+Math.cos(a)*(r+l),Y+Math.sin(a)*(r+l)*.86);c.stroke()}
  c.restore();
  // skin still on the left side, torn where it stops
  const tear=()=>{c.beginPath();c.moveTo(X-8,Y-540);const p=[[-60,-400],[-118,-330],[-96,-262],[-168,-190],[-140,-110],[-206,-30],[-172,60],[-220,140],[-176,220],[-196,300],[-120,360],[-90,430]];p.forEach(([x,y],i)=>{const q=i?p[i-1]:[-8,-540];c.quadraticCurveTo(X+(q[0]+x)/2+(i%2?22:-22),Y+(q[1]+y)/2,X+x,Y+y)})};
  c.save();bulb(1);c.clip();
  tear();c.lineTo(X-700,Y+460);c.lineTo(X-700,Y-600);c.closePath();c.fillStyle='rgba(40,8,48,.32)';c.save();c.translate(26,8);c.fill();c.restore();
  c.save();c.clip();
  const g=c.createLinearGradient(X-500,0,X-120,0);g.addColorStop(0,'#5f1d55');g.addColorStop(.38,'#a13d90');g.addColorStop(1,'#7b2a6b');c.fillStyle=g;c.fillRect(X-600,Y-600,700,1100);
  for(let i=0;i<9;i++){const k=.98-i*.105;c.strokeStyle=i%2?'rgba(255,190,240,.38)':'rgba(50,8,50,.5)';c.lineWidth=i%2?8:11;c.beginPath();c.moveTo(X,Y-490);c.bezierCurveTo(X-34*k,Y-372,X-500*k,Y-330,X-500*k,Y+30);c.bezierCurveTo(X-500*k,Y+300,X-230*k,Y+395,X,Y+396);c.stroke()}
  c.strokeStyle='rgba(255,235,250,.8)';c.lineWidth=20;c.beginPath();c.moveTo(X-392,Y-150);c.bezierCurveTo(X-440,Y-70,X-440,Y+30,X-424,Y+90);c.stroke();
  c.restore();tear();c.strokeStyle='#ffd9f3';c.lineWidth=20;c.stroke();tear();c.strokeStyle=INK;c.lineWidth=8;c.stroke();
  c.restore();
  // cable: in from the left, one hop per layer, out on the right
  const cable=()=>{c.beginPath();c.moveTo(X-190,Y-20);c.bezierCurveTo(X-150,Y-250,X+40,Y-330,X+190,Y-250);c.bezierCurveTo(X+390,Y-150,X+350,Y+200,X+120,Y+215);c.bezierCurveTo(X-90,Y+225,X-140,Y+20,X-10,Y-50);c.bezierCurveTo(X+100,Y-105,X+190,Y+10,X+300,Y+20);c.lineTo(X+520,Y+20)};
  const lead=()=>{c.beginPath();c.moveTo(X-560,Y-20);c.lineTo(X-400,Y-20)};
  for(const[w,f]of[[58,INK],[34,MARI]] as [number,string][]){c.strokeStyle=f;c.lineWidth=w;cable();c.stroke();lead();c.stroke()}
  c.strokeStyle='rgba(255,255,255,.7)';c.lineWidth=7;c.save();c.translate(-3,-7);cable();c.stroke();c.restore();
  // socket in the skin, plug in the socket
  circ(c,X-388,Y-20,62,INK);circ(c,X-388,Y-20,44,'#cfd8e6');circ(c,X-388,Y-20,22,INK);
  rr(c,X-640,Y-84,196,128,26,INK);rr(c,X-622,Y-66,160,92,14,RED);c.fillStyle='rgba(255,255,255,.55)';c.fillRect(X-604,Y-54,124,12);c.fillStyle=INK;for(const q of[0,30,60])c.fillRect(X-578+q,Y-30,12,42);
  for(const[x,y]of[[190,-250],[214,196],[-10,-50]]){circ(c,X+x,Y+y,46,INK);circ(c,X+x,Y+y,31,PAPER);circ(c,X+x,Y+y,15,RED)}
  c.fillStyle=INK;c.beginPath();c.moveTo(X+494,Y-86);c.lineTo(X+650,Y+20);c.lineTo(X+494,Y+126);c.closePath();c.fill();c.strokeStyle=INK;c.lineWidth=20;c.stroke();
  c.fillStyle=MARI;c.beginPath();c.moveTo(X+512,Y-54);c.lineTo(X+620,Y+20);c.lineTo(X+512,Y+94);c.closePath();c.fill();
  // roots
  c.strokeStyle=INK;c.lineWidth=13;for(let i=-5;i<=5;i++){c.beginPath();c.moveTo(X+i*13,Y+392);c.quadraticCurveTo(X+i*24,Y+440,X+i*34+(i%2?14:-10),Y+476-Math.abs(i)*9);c.stroke()}
  // plate
  c.save();c.translate(X,Y+430);c.rotate(-.045);rr(c,-560,-118,1120,236,26,INK);rr(c,-538,-96,1076,192,12,PAPER);
  c.fillStyle=INK;c.textAlign='center';c.textBaseline='middle';font(c,900,'expanded',158);c.fillText('Toralizer',0,10);c.restore();
  c.save();c.translate(X+16,Y+590);c.rotate(-.045);rr(c,-366,-56,732,112,16,INK);c.fillStyle=PAPER;c.textAlign='center';c.textBaseline='middle';font(c,800,'semi-expanded',52);c.fillText('SOCKS5 or nothing',0,4);c.restore();
}},
/* ---- Crossbook: an order book that is a book. Bids left, asks right, the spread is the spine ---- */
book:{w:1560,h:1180,border:32,draw(c){
  const R=rng(23),X=780,T=170,B=800,PW=650;c.lineJoin=c.lineCap='round';
  const bow=(u:number)=>-70*Math.sin(Math.PI*Math.pow(Math.max(0,u),.58))+u*34;
  const pt=(s:number,u:number,y:number):[number,number]=>[X+s*u*PW,y+bow(u)];
  const patch=(s:number,u0:number,u1:number,y0:number,y1:number)=>{c.beginPath();for(let i=0;i<=24;i++)c.lineTo(...pt(s,u0+(u1-u0)*i/24,y0));for(let i=24;i>=0;i--)c.lineTo(...pt(s,u0+(u1-u0)*i/24,y1));c.closePath()};
  // cover board
  c.fillStyle=c.strokeStyle=INK;c.lineWidth=60;for(const s of[-1,1]){patch(s,0,1.045,T,B+52);c.fill();c.stroke()}
  c.strokeStyle=RED;c.lineWidth=24;for(const s of[-1,1]){c.beginPath();for(let i=0;i<=24;i++)c.lineTo(...pt(s,i/24*1.05,B+58));c.stroke()}
  // page block
  for(let k=5;k>=0;k--)for(const s of[-1,1]){patch(s,0,1.0+k*.006,T,B+k*8);c.fillStyle=k%2?'#c9cfe0':'#eef0f7';c.fill()}
  for(const s of[-1,1]){
    patch(s,0,1,T,B);c.save();c.clip();c.fillStyle=PAPER;c.fillRect(0,0,1560,1180);
    // ruled rows
    const n=8,top=T+112,rh=62;
    for(let i=0;i<=n;i++){c.strokeStyle='rgba(23,22,59,.16)';c.lineWidth=3;c.beginPath();for(let q=0;q<=24;q++)c.lineTo(...pt(s,q/24,top+i*rh-7));c.stroke()}
    // each row is a price level, each block an order waiting in line
    for(let i=0;i<n;i++){let u=.075;const end=.27+i*.075+R()*.12;let j=0;while(u<end&&u<.93){const w=Math.min(.035+R()*.105,.95-u);patch(s,u,u+w-.011,top+i*rh+2,top+i*rh+rh-16);
      c.fillStyle=s<0?(i==0?GREEN:j%2?'#5fc592':'#83d6ac'):(i==0?RED:j%2?'#ff8a7a':'#ffab9e');c.fill();c.strokeStyle=INK;c.lineWidth=i==0?7:4;c.stroke();u+=w;j++}}
    // gutter shade and sheen
    const g=c.createLinearGradient(X,0,X+s*PW,0);g.addColorStop(0,'rgba(23,22,59,.5)');g.addColorStop(.09,'rgba(23,22,59,.14)');g.addColorStop(.26,'rgba(255,255,255,.22)');g.addColorStop(.6,'rgba(23,22,59,0)');g.addColorStop(1,'rgba(23,22,59,.13)');c.fillStyle=g;c.fillRect(0,0,1560,1180);
    c.restore();patch(s,0,1,T,B);c.strokeStyle=INK;c.lineWidth=12;c.stroke();
    const[x,y]=pt(s,.55,T+76);c.save();c.translate(x,y);c.rotate(s*.10);c.fillStyle=s<0?GREEN:'#c22a1a';c.textAlign='center';c.textBaseline='alphabetic';font(c,900,'expanded',74);c.fillText(s<0?'bids':'asks',0,0);c.restore();
  }
  // ribbon down the spine
  c.beginPath();c.moveTo(X-26,T-8);c.lineTo(X+26,T-8);c.lineTo(X+30,B+110);c.lineTo(X-30,B+110);c.closePath();c.strokeStyle=INK;c.lineWidth=20;c.stroke();c.fillStyle=MARI;c.fill();
  c.fillStyle='rgba(255,255,255,.5)';c.fillRect(X-17,T,8,B-T);
  c.save();c.translate(X+3,T+330);c.rotate(Math.PI/2);c.fillStyle=INK;c.textAlign='center';c.textBaseline='middle';font(c,900,'expanded',39);c.fillText('the spread',0,2);c.restore();
  // plate
  c.save();c.translate(X,B+142);c.rotate(-.03);rr(c,-640,-116,1280,232,26,INK);rr(c,-618,-94,1236,188,12,RED);c.fillStyle=PAPER;c.textAlign='center';c.textBaseline='middle';font(c,900,'expanded',168);c.fillText('Crossbook',0,10);c.restore();
  c.save();c.translate(X+6,B+288);c.rotate(-.03);rr(c,-400,-52,800,104,16,INK);c.fillStyle=PAPER;c.textAlign='center';c.textBaseline='middle';font(c,800,'semi-expanded',47);c.fillText('price-time priority',0,3);c.restore();
}},
/* ---- nerd-sniped: a reticle that found its target ---- */
nerd:{w:980,h:900,border:28,draw(c){
  const X=490,Y=440;c.lineCap='round';
  circ(c,X,Y,392,INK);circ(c,X,Y,370,PINK);
  c.save();circ(c,X,Y,370);c.clip();c.fillStyle='#ffc3da';for(let i=0;i<24;i+=2){c.beginPath();c.moveTo(X,Y);c.arc(X,Y,380,i/24*TAU,(i+1)/24*TAU);c.fill()}c.restore();
  c.strokeStyle=INK;for(const[r,w]of[[290,14],[180,10]]){c.lineWidth=w;circ(c,X,Y,r);c.stroke()}
  c.lineWidth=14;for(let i=0;i<4;i++){const a=i*TAU/4,p=(r:number):[number,number]=>[X+Math.cos(a)*r,Y+Math.sin(a)*r];c.beginPath();c.moveTo(...p(438));c.lineTo(...p(130));c.stroke()}
  c.lineWidth=7;for(let i=0;i<60;i++){const a=i/60*TAU,r=i%5?272:252;c.beginPath();c.moveTo(X+Math.cos(a)*r,Y+Math.sin(a)*r);c.lineTo(X+Math.cos(a)*290,Y+Math.sin(a)*290);c.stroke()}
  c.save();c.translate(X,Y+4);c.rotate(-.09);rr(c,-470,-122,940,244,30,INK);rr(c,-450,-102,900,204,14,PAPER);
  c.fillStyle=RED;c.textAlign='center';c.textBaseline='alphabetic';c.letterSpacing='0px';c.font='400 126px Shrikhand';c.fillText('nerd-sniped',-6,52);c.restore();
  c.save();c.translate(X-190,Y-134);c.rotate(-.09);rr(c,-150,-48,300,96,18,INK);c.fillStyle=MARI;c.textAlign='center';c.textBaseline='middle';font(c,900,'expanded',58);c.fillText('easily',0,3);c.restore();
}},
/* ---- a record, with drumsticks behind it. The label is the only part that turns (SPIN in catalog.ts) ---- */
record:{w:1000,h:1000,border:28,draw(c){
  const X=500,Y=500;c.lineCap='round';
  for(const s of[-1,1]){c.save();c.translate(X,Y);c.rotate(s*.76);
    for(const[w,f]of[[66,INK],[38,'#f1cf98']] as [number,string][]){c.strokeStyle=f;c.lineWidth=w;c.beginPath();c.moveTo(0,480);c.lineTo(0,-450);c.stroke()}
    c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=8;c.beginPath();c.moveTo(-9,470);c.lineTo(-9,-420);c.stroke();
    c.beginPath();c.ellipse(0,-486,35,54,0,0,TAU);c.fillStyle='#f1cf98';c.strokeStyle=INK;c.lineWidth=14;c.fill();c.stroke();c.restore()}
  circ(c,X,Y,408,INK);circ(c,X,Y,392,'#24234c');
  const g=c.createConicGradient(-.5,X,Y);[[0,0],[.06,.34],[.13,0],[.26,0],[.3,.14],[.35,0],[.5,0],[.56,.34],[.63,0],[.76,0],[.8,.14],[.85,0],[1,0]].forEach(([p,o])=>g.addColorStop(p,`rgba(190,215,255,${o})`));
  circ(c,X,Y,392);c.fillStyle=g;c.fill();
  for(let r=176;r<388;r+=7){c.strokeStyle=r%35==1?'rgba(8,8,32,.95)':'rgba(8,8,32,.5)';c.lineWidth=r%35==1?6:2.5;circ(c,X,Y,r);c.stroke()}
  circ(c,X,Y,166,INK);circ(c,X,Y,150,MARI);
  c.save();circ(c,X,Y,150);c.clip();c.fillStyle=RED;c.fillRect(X-160,Y+16,320,160);c.fillStyle=INK;c.fillRect(X-160,Y+12,320,8);c.restore();
  c.fillStyle=INK;c.textAlign='center';c.textBaseline='alphabetic';c.letterSpacing='0px';c.font='400 70px Shrikhand';c.fillText('side a',X-2,Y-38);
  c.fillStyle=PAPER;for(let i=0;i<4;i++)c.fillRect(X-56+i*8,Y+52+i*20,112-i*16,9);
  circ(c,X,Y,19,INK);circ(c,X,Y,10,PAPER);
}},
/* Fan stickers. Original art only: no crest, bull, can design, livery or sponsor marks. */
/* ---- a red and white scarf, held up ---- */
scarf:{w:1240,h:700,border:28,draw(c){
  const X=620,Y=1420,r1=1010,r0=1230,a0=-Math.PI/2-.44,a1=-Math.PI/2+.44,R=rng(8);c.lineCap='round';
  const band=(p:number,q:number,i:number,o:number)=>{c.beginPath();c.arc(X,Y,o,p,q);c.arc(X,Y,i,q,p,true);c.closePath()};
  const at=(a:number,r:number):[number,number]=>[X+Math.cos(a)*r,Y+Math.sin(a)*r];
  // fringe
  for(const[w,f]of[[30,INK],[12,PAPER]] as [number,string][])for(const s of[-1,1])for(let i=0;i<9;i++){const r=r1+16+i*(r0-r1-32)/8,a=s<0?a0:a1,l=.052+((i*7)%4)*.006;c.strokeStyle=f==PAPER&&i%2?RED:f;c.lineWidth=w;c.beginPath();c.moveTo(...at(a,r));c.lineTo(...at(a+s*l,r+((i*5)%3-1)*7));c.stroke()}
  band(a0-.012,a1+.012,r1-14,r0+14);c.fillStyle=INK;c.fill();
  band(a0,a1,r1,r0);c.fillStyle=RED;c.fill();
  c.fillStyle=PAPER;for(const s of[-1,1])for(let i=0;i<2;i++){const m=s<0?a0:a1,p=m-s*(.03+i*.05),q=p-s*.023;band(Math.min(p,q),Math.max(p,q),r1,r0);c.fill()}
  band(a0+.15,a1-.15,r0-26,r0-14);c.fill();band(a0+.15,a1-.15,r1+14,r1+26);c.fill();
  // knit
  c.save();band(a0,a1,r1,r0);c.clip();c.lineWidth=3;for(let j=0;j<15;j++)for(let i=0;i<78;i++){const a=a0+(i+.5)/78*(a1-a0),r=r1+7+j*15,d=.0036;c.strokeStyle=`rgba(23,22,59,${.12+R()*.1})`;c.beginPath();c.moveTo(...at(a-d,r+8));c.lineTo(...at(a,r));c.lineTo(...at(a+d,r+8));c.stroke()}
  c.restore();
  c.fillStyle=PAPER;c.strokeStyle=INK;c.textBaseline='alphabetic';c.letterSpacing='0px';c.font='400 132px Shrikhand';arcText(c,'matchday',X,Y,r1+76,-Math.PI/2,0);
}},
/* ---- a dented can with a label of its own ---- */
can:{w:560,h:1120,border:26,draw(c){
  const L=80,Rr=480,T=130,B=1010;c.lineJoin=c.lineCap='round';
  // right side is dented
  const body=()=>{c.beginPath();c.moveTo(L+44,T-40);c.lineTo(Rr-44,T-40);c.quadraticCurveTo(Rr,T+10,Rr,T+50);c.lineTo(Rr,430);c.quadraticCurveTo(Rr-8,480,Rr-62,520);c.quadraticCurveTo(Rr-6,570,Rr,630);c.lineTo(Rr,B-60);c.quadraticCurveTo(Rr,B-16,Rr-40,B+22);c.lineTo(L+40,B+22);c.quadraticCurveTo(L,B-16,L,B-60);c.lineTo(L,T+50);c.quadraticCurveTo(L,T+10,L+44,T-40);c.closePath()};
  body();c.strokeStyle=c.fillStyle=INK;c.lineWidth=40;c.stroke();c.fill();
  c.save();body();c.clip();
  c.fillStyle='#2452c4';c.fillRect(0,0,560,1120);
  // silver sash
  c.fillStyle='#d5dce8';c.beginPath();c.moveTo(0,880);c.lineTo(560,640);c.lineTo(560,1120);c.lineTo(0,1120);c.fill();
  c.fillStyle=PINK;c.beginPath();c.moveTo(0,840);c.lineTo(560,600);c.lineTo(560,640);c.lineTo(0,880);c.fill();
  for(let i=0;i<5;i++){c.fillStyle=INK;c.fillRect(150+i*26,930,12,56-(i%2)*18)}
  c.fillStyle='#b4bece';c.fillRect(0,0,560,T+22);c.fillRect(0,B-14,560,80);c.fillStyle=INK;c.fillRect(0,T+22,560,9);c.fillRect(0,B-22,560,9);
  c.save();c.translate(262,520);c.rotate(-Math.PI/2);c.fillStyle=PAPER;c.textAlign='center';c.textBaseline='alphabetic';c.letterSpacing='0px';c.font='400 136px Shrikhand';c.fillText('wide',46,-22);c.fillText('awake',46,104);c.restore();
  const g=c.createLinearGradient(L,0,Rr,0);g.addColorStop(0,'rgba(10,10,50,.5)');g.addColorStop(.14,'rgba(255,255,255,.5)');g.addColorStop(.25,'rgba(255,255,255,.04)');g.addColorStop(.72,'rgba(10,10,50,0)');g.addColorStop(1,'rgba(10,10,50,.5)');c.fillStyle=g;c.fillRect(0,0,560,1120);
  // creases of the dent
  c.fillStyle='rgba(10,10,50,.34)';c.beginPath();c.moveTo(Rr+8,430);c.lineTo(Rr-150,500);c.lineTo(Rr-60,522);c.closePath();c.fill();c.fillStyle='rgba(255,255,255,.42)';c.beginPath();c.moveTo(Rr+8,632);c.lineTo(Rr-150,506);c.lineTo(Rr-60,524);c.closePath();c.fill();
  c.restore();
  c.beginPath();c.ellipse(280,T-46,164,34,0,0,TAU);c.fillStyle='#e9edf4';c.strokeStyle=INK;c.lineWidth=14;c.fill();c.stroke();
  c.beginPath();c.ellipse(262,T-50,50,13,0,0,TAU);c.fillStyle=INK;c.fill();c.beginPath();c.ellipse(306,T-56,42,14,0,0,TAU);c.fillStyle='#aab5c6';c.lineWidth=8;c.fill();c.stroke();
}},
/* ---- an open-wheel car from above ---- */
car:{w:1240,h:640,border:28,draw(c){
  const Y=270;c.lineJoin=c.lineCap='round';
  const shape=(pts:number[][],f:string,l=14)=>{for(const s of[-1,1]){c.beginPath();pts.forEach(([x,y])=>c.lineTo(x,Y+s*y));c.lineTo(pts[pts.length-1][0],Y-1*s);c.lineTo(pts[0][0],Y-1*s);c.closePath();c.strokeStyle=INK;c.lineWidth=l*2;c.stroke()}
    for(const s of[-1,1]){c.beginPath();pts.forEach(([x,y])=>c.lineTo(x,Y+s*y));c.lineTo(pts[pts.length-1][0],Y-1*s);c.lineTo(pts[0][0],Y-1*s);c.closePath();c.fillStyle=f;c.fill()}};
  // suspension, then tyres
  c.strokeStyle=INK;c.lineWidth=12;for(const s of[-1,1])for(const[a,b,d]of[[300,250,60],[300,350,60],[880,850,40],[880,930,34]]){c.beginPath();c.moveTo(a,Y+s*190);c.lineTo(b,Y+s*d);c.stroke()}
  for(const s of[-1,1])for(const[x,w,h]of[[214,176,100],[806,150,84]]){const y=Y+s*196-h/2;rr(c,x-12,y-12,w+24,h+24,34,INK);rr(c,x,y,w,h,24,'#34335c');c.strokeStyle='rgba(255,255,255,.22)';c.lineWidth=6;for(let i=1;i<4;i++){c.beginPath();c.moveTo(x+18,y+i*h/4);c.lineTo(x+w-18,y+i*h/4);c.stroke()}c.strokeStyle=RED;c.lineWidth=8;c.beginPath();c.moveTo(x+24,y+(s<0?12:h-12));c.lineTo(x+w-24,y+(s<0?12:h-12));c.stroke()}
  shape([[62,150],[150,150],[150,0.01]],INK);shape([[76,138],[104,138],[104,.01]],RED,2);shape([[116,138],[142,138],[142,.01]],PAPER,2);
  // floor, body, nose
  shape([[180,98],[330,128],[600,132],[690,70],[690,.01]],'#2c8f7b');
  shape([[150,36],[250,66],[380,104],[570,108],[650,62],[860,40],[1090,24],[1110,.01]],MINT);
  shape([[1040,168],[1120,168],[1160,120],[1160,.01]],INK,4);shape([[1052,158],[1080,158],[1112,112],[1112,.01]],RED,2);shape([[1092,158],[1116,158],[1148,116],[1148,.01]],PAPER,2);
  shape([[900,36],[1096,22],[1108,.01]],MINT,8);
  // stripe, cockpit, halo, helmet
  c.fillStyle=PAPER;c.fillRect(170,Y-14,330,28);c.fillRect(730,Y-9,350,18);
  for(const s of[-1,1]){c.fillStyle=INK;c.beginPath();c.moveTo(560,Y+s*92);c.lineTo(500,Y+s*92);c.lineTo(520,Y+s*62);c.lineTo(572,Y+s*62);c.fill()}
  c.beginPath();c.ellipse(610,Y,104,48,0,0,TAU);c.fillStyle=INK;c.fill();circ(c,592,Y,37,MARI);c.fillStyle=INK;c.fillRect(606,Y-22,14,44);
  c.strokeStyle=INK;c.lineWidth=30;const halo=()=>{c.beginPath();c.moveTo(528,Y-46);c.bezierCurveTo(610,Y-66,670,Y-40,690,Y);c.bezierCurveTo(670,Y+40,610,Y+66,528,Y+46);c.moveTo(690,Y);c.lineTo(736,Y);c.stroke()};halo();c.strokeStyle='#cfd8e6';c.lineWidth=14;halo();
  // pit board
  c.save();c.translate(640,540);c.rotate(-.035);rr(c,-360,-84,720,168,22,INK);rr(c,-340,-64,680,128,10,MARI);c.fillStyle=INK;c.textAlign='center';c.textBaseline='middle';font(c,900,'expanded',112);c.fillText('box, box',0,4);c.restore();
}},
/* ---- DriftSafe: three copies of one form drifting apart, the sensitive field locked on each ---- */
drift:{w:1400,h:1330,border:32,draw(c){
  c.lineJoin=c.lineCap='round';
  const sheet=(x:number,y:number,rot:number,paper:string,front:boolean)=>{
    c.save();c.translate(x,y);c.rotate(rot);
    rr(c,-352,-452,704,904,30,INK);rr(c,-330,-430,660,860,14,paper);
    c.save();rr(c,-330,-430,660,860,14);c.clip();c.fillStyle='#1f7f73';c.fillRect(-330,-430,660,96);c.restore();
    for(let i=0;i<9;i++)circ(c,-272+i*68,-382,13,INK);
    c.strokeStyle='rgba(23,22,59,.35)';c.lineWidth=9;for(const q of[-262,-178]){c.beginPath();c.moveTo(-270,q+34);c.lineTo(270,q+34);c.stroke()}
    if(front){
      // the edit, in pen
      c.strokeStyle='#3355c8';c.lineWidth=17;
      for(const[q,n]of[[-262,8],[-178,5]]){c.beginPath();for(let i=0;i<=n*12;i++){const t=i/12;c.lineTo(-250+t*60+Math.sin(t*TAU)*13,q+Math.cos(t*TAU)*(17+7*Math.sin(t*2.3)))}c.stroke()}
      // the restricted half: scrambled, then locked
      rr(c,-282,-78,564,330,18,INK);c.save();rr(c,-266,-62,532,298,8);c.clip();c.fillStyle=MINT;c.fillRect(-266,-62,532,298);
      const R=rng(11);c.fillStyle='#1f7f73';for(let j=0;j<7;j++)for(let i=0;i<13;i++)if(R()>.42)c.fillRect(-266+i*42,-62+j*43,34,35);c.restore();
      c.strokeStyle=INK;c.lineWidth=66;c.beginPath();c.arc(0,46,70,Math.PI,0);c.stroke();c.strokeStyle='#e9edf4';c.lineWidth=34;c.stroke();
      rr(c,-134,40,268,206,36,INK);rr(c,-114,60,228,166,20,RED);
      circ(c,0,126,29,INK);c.fillStyle=INK;c.beginPath();c.moveTo(-13,130);c.lineTo(13,130);c.lineTo(21,192);c.lineTo(-21,192);c.fill();
    }
    c.restore();
  };
  sheet(1010,560,.24,PINK,false);sheet(752,508,.05,PAPER,false);sheet(470,560,-.15,'#ffe27a',true);
  // plate
  c.save();c.translate(700,1070);c.rotate(-.04);rr(c,-590,-120,1180,240,26,INK);rr(c,-568,-98,1136,196,12,MINT);
  c.fillStyle=INK;c.textAlign='center';c.textBaseline='middle';font(c,900,'expanded',172);c.fillText('DriftSafe',0,10);c.restore();
  c.save();c.translate(712,1224);c.rotate(-.04);rr(c,-420,-56,840,112,16,INK);c.fillStyle=PAPER;c.textAlign='center';c.textBaseline='middle';font(c,800,'semi-expanded',54);c.fillText('edit now, sync later',0,4);c.restore();
}},
/* ---- results: real outputs of the two big projects ----
   The maps are cut from the project's own figures (art/sources); the numbers are its recorded results. */
slots:{w:1760,h:1010,border:34,draw(c){
  rr(c,0,0,1760,850,46,INK);rr(c,22,22,1716,806,28,PAPER);
  const rows:[string,number[],string][]=[['fio',[22,23],'96.9%'],['PostgreSQL',[1,22],'96.9%'],['plocate',[1],'98.5%'],['tokio-echo',[13,22,23],'95.4%'],['echo_server',[13,26,27],'95.4%'],['ucp',[3,18,22,23],'93.8%']];
  c.textBaseline='middle';
  rows.forEach(([n,on,pc],j)=>{const y=100+j*112;c.textAlign='left';c.fillStyle=INK;font(c,800,'normal',56);c.fillText(n,66,y+4);
    for(let i=0;i<65;i++){const a=on.includes(i),x=424+i*16.4;if(a){rr(c,x-4,y-46,20,92,5,INK);rr(c,x,y-42,12,84,3,GREEN)}else rr(c,x,y-32,12,64,3,'#f3a79d')}
    c.textAlign='right';c.fillStyle=INK;font(c,900,'normal',58);c.fillText(pc,1702,y+4)});
  c.save();c.translate(880,860);c.rotate(-.018);rr(c,-690,-116,1380,232,26,INK);rr(c,-668,-94,1336,188,12,MINT);
  c.textAlign='center';c.fillStyle=INK;font(c,900,'expanded',100);c.fillText('of 65 ways in, refused',0,8);c.restore();
}},
ops:{w:1240,h:1060,border:34,draw(c){
  rr(c,0,0,1240,900,50,INK);rr(c,0,0,1240,120,[50,50,0,0],'#2c2a55');[RED,MARI,GREEN].forEach((f,i)=>circ(c,74+i*62,60,20,f));
  c.textBaseline='middle';c.textAlign='left';c.fillStyle='#c9cbe4';font(c,700,'normal',46);c.fillText('uring-policy profile ucp',276,64);
  ([['READ',160],['WRITE',160],['OPENAT',2],['FSYNC',1]] as [string,number][]).forEach(([n,v],j)=>{const y=218+j*140;c.fillStyle=PAPER;font(c,800,'normal',72);c.textAlign='left';c.fillText(n,64,y);
    const w=Math.max(9,v/160*560);rr(c,410,y-42,w,84,Math.min(12,w/2),j<2?MINT:MARI);c.fillStyle=PAPER;c.textAlign='left';c.fillText(String(v),410+w+26,y+2)});
  c.save();c.translate(620,900);c.rotate(-.03);rr(c,-560,-122,1120,244,26,INK);rr(c,-538,-100,1076,200,12,MINT);c.textAlign='center';c.fillStyle=INK;font(c,900,'expanded',112);c.fillText('needs only four',0,8);c.restore();
}},
denied:{w:1240,h:900,border:34,draw(c){
  rr(c,20,90,1200,720,50,INK);rr(c,20,90,1200,120,[50,50,0,0],'#2c2a55');[RED,MARI,GREEN].forEach((f,i)=>circ(c,94+i*62,150,20,f));
  c.textBaseline='middle';c.textAlign='left';c.fillStyle='#c9cbe4';font(c,700,'normal',46);c.fillText('echo_server, under ucp’s policy',296,154);
  c.fillStyle=PAPER;font(c,700,'normal',60);c.fillText('listening on 127.0.0.1:7777',80,290);c.fillStyle='#ff9c8f';c.fillText('accept: Permission denied',80,746);
  c.save();c.translate(620,508);c.rotate(-.11);rr(c,-600,-150,1200,300,34,INK);rr(c,-574,-124,1148,248,20,RED);c.strokeStyle=PAPER;c.lineWidth=9;rr(c,-548,-98,1096,196,12);c.stroke();
  c.textAlign='center';c.fillStyle=PAPER;font(c,900,'expanded',150);c.fillText('DENIED',0,10);c.restore();
}},
space:{w:1200,h:1440,border:34,draw(c){
  c.drawImage(SOURCE['sringeri-satellite'],60,20,1080,1080*1093/1000);
  c.save();c.translate(560,1300);c.rotate(-.035);rr(c,-560,-116,1120,232,26,INK);rr(c,-538,-94,1076,188,12,MINT);c.textAlign='center';c.textBaseline='middle';c.fillStyle=INK;font(c,900,'expanded',98);c.fillText('Sringeri from orbit',0,8);c.restore();
}},
visit:{w:1200,h:1440,border:34,draw(c){
  c.drawImage(SOURCE['sringeri-monitor'],60,20,1080,1080*1311/1200);
  c.save();c.translate(560,1296);c.rotate(.03);rr(c,-560,-116,1120,232,26,INK);rr(c,-538,-94,1076,188,12,RED);c.textAlign='center';c.textBaseline='middle';c.fillStyle=PAPER;font(c,900,'expanded',98);c.fillText('visit these 20 first',0,8);c.restore();
}},
rise:{w:1600,h:1190,border:34,draw(c){
  rr(c,0,0,1600,1010,50,INK);const X=(i:number)=>130+i*(1040/71),Y=(v:number)=>850-v*158;
  c.textBaseline='middle';c.lineJoin=c.lineCap='round';
  for(let v=0;v<=5;v++){c.strokeStyle='rgba(255,255,255,.16)';c.lineWidth=v?4:7;c.beginPath();c.moveTo(130,Y(v));c.lineTo(1190,Y(v));c.stroke();c.fillStyle='#c9cbe4';c.textAlign='right';font(c,700,'normal',46);c.fillText(`${v}%`,112,Y(v)+2)}
  c.textAlign='center';for(let y=2021;y<=2026;y++)c.fillText(String(y),X(1+(y-2021)*12+5),902);
  const end:Record<string,number>={Koppa:3.0,Tirthahalli:0,Sringeri:0,Sulya:0},at=[4.62,4.18,3.74,3.3];
  Object.entries(DECLINE).forEach(([n,d])=>{c.strokeStyle={Sringeri:RED,Sulya:PINK,Koppa:MINT,Tirthahalli:MARI}[n]!;c.lineWidth=17;c.beginPath();let pen=false;
    d.forEach((v,i)=>{if(v===null){return}if(pen)c.lineTo(X(i),Y(v));else c.moveTo(X(i),Y(v));pen=true});c.stroke();end[n]=d.filter(v=>v!==null).at(-1)!});
  Object.entries(end).sort((a,b)=>b[1]-a[1]).forEach(([n,v],i)=>{c.textAlign='left';c.fillStyle={Sringeri:'#ff7a6b',Sulya:PINK,Koppa:MINT,Tirthahalli:MARI}[n]!;font(c,900,'normal',52);c.fillText(`${n} ${v.toFixed(1)}%`,1206,Y(at[i]))});
  c.save();c.translate(700,1056);c.rotate(-.022);rr(c,-620,-112,1240,224,26,INK);rr(c,-598,-90,1196,180,12,PAPER);c.textAlign='center';c.fillStyle=INK;font(c,900,'expanded',82);c.fillText('lasting decline, by taluk',0,8);c.restore();
}},
/* ---- bumper strip ---- */
roles:{w:1330,h:360,border:0,draw(c){
  rr(c,20,20,1290,320,26,PAPER);c.save();rr(c,20,20,1290,320,26);c.clip();
  for(let j=0;j<5;j++)for(let i=0;i<5;i++){c.fillStyle=(i+j)%2?INK:PAPER;c.fillRect(20+i*64,20+j*64,64,64)}
  c.fillStyle=RED;c.fillRect(340,20,990,320);c.restore();
  c.fillStyle=PAPER;c.textAlign='left';c.textBaseline='alphabetic';font(c,900,'expanded',150);c.fillText('open to',392,168);c.fillText('new roles',392,304);
}},
/* ---- asset tag ---- */
tag:{w:1000,h:520,border:0,draw(c){
  const R=rng(3);const g=c.createLinearGradient(0,0,1000,520);g.addColorStop(0,'#e9edf3');g.addColorStop(.45,'#bcc6d3');g.addColorStop(.6,'#f3f6fa');g.addColorStop(1,'#aeb9c8');
  rr(c,20,20,960,480,34,g);c.strokeStyle=INK;c.lineWidth=7;rr(c,44,44,912,432,20);c.stroke();
  c.fillStyle=INK;c.textAlign='left';c.textBaseline='alphabetic';font(c,900,'expanded',74);c.fillText('Bangalore',84,146);font(c,700,'normal',43);c.fillText('Property of Gopalkrishna JS. India, IST.',84,214);
  let x=84;while(x<900){const w=4+R()*13;c.fillRect(x,254,w,128);x+=w+5+R()*13}
  font(c,700,'semi-expanded',42);c.fillText('gopalkrishnajs@proton.me',84,440);
}},
};
export function buildSticker(id:string,scale:number){
  const A=ART[id],pad=70,W=Math.round((A.w+pad*2)*scale),H=Math.round((A.h+pad*2)*scale);
  const mk=()=>{const k=document.createElement('canvas');k.width=W;k.height=H;return k};
  const a=mk(),c=a.getContext('2d')!,fill=c.fillText.bind(c);
  c.fillText=(t:string,x:number,y:number)=>{if(fat&&c.font.includes('Heros')){c.save();c.strokeStyle=c.fillStyle;c.lineWidth=fat;c.lineJoin='round';c.strokeText(t,x,y);c.restore()}fill(t,x,y)};
  c.scale(scale,scale);c.translate(pad,pad);A.draw(c);
  const o=mk(),d=o.getContext('2d')!;
  if(A.border){const b=A.border*scale;for(let i=0;i<56;i++){const t=i/56*TAU;d.drawImage(a,Math.cos(t)*b,Math.sin(t)*b)}for(let i=0;i<20;i++){const t=i/20*TAU;d.drawImage(a,Math.cos(t)*b*.5,Math.sin(t)*b*.5)}
    d.globalCompositeOperation='source-in';d.fillStyle='#fdfdfe';d.fillRect(0,0,W,H);d.globalCompositeOperation='source-over'}
  d.drawImage(a,0,0);
  return{canvas:o,aspect:H/W,uw:A.w+pad*2};
}

/* The lid and the stickers, as GLSL. A sticker is a flat mesh folded over a cylinder along
   its peel line; the lid is worked out per pixel, so it stays sharp at any zoom. */
const COMMON=`#version 300 es
precision highp float;precision highp sampler2D;
uniform vec2 uC,uShift,uRes;uniform float uD,uTilt,uRoll,uF;uniform vec3 uL;
uniform sampler2D uHair,uScr,uNoi;
// wear: r hairlines, g deep scratches, b grain, a clouds. Three small textures instead of one big RGBA.
#define WEAR(uv,b) vec4(texture(uHair,uv,b).r,texture(uScr,uv,b).r,texture(uNoi,(uv)*8.,b).r,texture(uNoi,uv,b).g)
`;
export const VS=COMMON+`layout(location=0) in vec2 a;
uniform vec2 uPos,uHalf,uPd;uniform float uRot,uFold,uR,uLift,uZ,uGrow;uniform bool uSh;
out vec2 uv;out vec3 wp;out vec3 nn;out float dep;out float hgt;
void main(){
  vec2 p=a*uHalf*uGrow;uv=a*.5*uGrow+.5;float z=0.;vec3 n=vec3(0,0,1);
  float t=dot(p,uPd)-uFold;
  if(t>0.){float an=min(t/uR,2.45);float ex=t-an*uR;
    float along=uR*sin(an)+ex*cos(an);z=uR*(1.-cos(an))+ex*sin(an);
    p+=uPd*(along-t);n=vec3(-uPd*sin(an),cos(an));}
  z+=uLift;hgt=z;
  float c=cos(uRot),s=sin(uRot);mat2 M=mat2(c,s,-s,c);
  vec3 w=vec3(M*p+uPos,z+uZ);nn=vec3(M*n.xy,n.z);
  if(uSh){w.xy-=uL.xy/uL.z*(z+.035);w.z=uZ;}
  wp=w;
  vec2 q=w.xy-uC;float cr=cos(uRoll),sr=sin(uRoll);q=mat2(cr,sr,-sr,cr)*q;
  float y=q.y*cos(uTilt)+w.z*sin(uTilt),d=uD+q.y*sin(uTilt)-w.z*cos(uTilt);dep=d;
  gl_Position=vec4(q.x*uF*uRes.y/uRes.x+uShift.x*d,y*uF+uShift.y*d,(d-uD*.4)/(uD*4.)*2.*d-d,d);
}`;
export const FS=COMMON+`in vec2 uv;in vec3 wp;in vec3 nn;in float dep;in float hgt;out vec4 o;
uniform sampler2D uT;uniform bool uSh;uniform float uSeed;uniform vec3 uEye;uniform vec2 uTs;
// a round part that turns on its own: angle, radius as a share of the width (0 = none)
uniform vec2 uSpin;
// smear while flying in, in texture space
uniform vec2 uVel;
void main(){
  float df=abs(dep-uD)/uD,b=log2(1.+max(0.,df-.04)*46.);
  if(uSh){float l=clamp(log2(uTs.x/1024.)+3.+hgt*2.6,0.,7.);float a=textureLod(uT,uv,l).a;a=a*.62/(1.+hgt*1.1);vec2 m=abs(uv-.5);a*=1.-smoothstep(.46,.72,max(m.x,m.y));if(a<.01)discard;o=vec4(vec3(.10,.015,.045)*a,a);return;}
  // gradients are taken before branching: inside a branch they are undefined and drew hairlines at its border
  vec2 gx=dFdx(uv)*exp2(b),gy=dFdy(uv)*exp2(b);vec4 t;if(dot(uVel,uVel)>0.){t=vec4(0);float l0=max(b,1.5);for(int i=0;i<12;i++)t+=textureLod(uT,uv+uVel*((float(i)+.5)/12.-.5),l0);t/=12.;}else if(b>.6){float l0=b-.7;vec2 k=exp2(b)*.75/uTs;t=.25*(textureLod(uT,uv+k*vec2(.9,.4),l0+.6)+textureLod(uT,uv+k*vec2(-.4,.9),l0+.6)+textureLod(uT,uv+k*vec2(-.9,-.4),l0+.6)+textureLod(uT,uv+k*vec2(.4,-.9),l0+.6));}else{vec2 tv=uv,sd=(uv-.5)*vec2(1.,uTs.y/uTs.x);if(length(sd)<uSpin.y){float sc=cos(uSpin.x),ss=sin(uSpin.x);tv=.5+mat2(sc,ss,-ss,sc)*sd*vec2(1.,uTs.x/uTs.y);}t=textureGrad(uT,tv,gx,gy);}if(t.a<.04)discard;
  vec3 c=t.rgb/max(t.a,.001);
  vec3 n=normalize(nn),V=normalize(uEye-wp);
  bool front=gl_FrontFacing;
  vec4 w=WEAR(uv*.62+uSeed,b),w2=WEAR(uv.yx*1.4+uSeed*2.3,b);
  // die-cut edge: read the contour from a blurred alpha
  vec2 e=vec2(7.)/uTs;float l=2.4+b;
  vec2 g=vec2(textureLod(uT,uv+vec2(e.x,0),l).a-textureLod(uT,uv-vec2(e.x,0),l).a,textureLod(uT,uv+vec2(0,e.y),l).a-textureLod(uT,uv-vec2(0,e.y),l).a);
  float inner=textureLod(uT,uv,4.6).a;
  if(front){
    // print rubbed off along scratches and near the cut
    float rub=smoothstep(.45,.95,w.g*1.1+w2.r*.22)*.75+smoothstep(.93,.55,inner)*smoothstep(.5,.72,w.a)*.55;
    c=mix(c,vec3(.95,.95,.96),clamp(rub,0.,.85));
    c*=.955+.09*w.a;c*=1.-.05*(w2.b-.5);
    n=normalize(n+vec3(-g*.9,0)+vec3((w.b-.5)*.05,(w2.b-.5)*.05,0));
  }else{c=vec3(.86,.87,.9)*(.95+.08*w.b);n=-n;}
  vec3 L=normalize(uL),H=normalize(L+V);
  float dif=clamp(dot(n,L),0.,1.);
  float sp=pow(max(dot(n,H),0.),70.)*.34*(1.-w.g)+pow(max(dot(n,H),0.),9.)*.07;
  if(!front)sp*=.12;
  c=front?c*(.36+.74*dif)+sp:c*(.74+.34*dif);
  if(!front)c*=.92;
  o=vec4(c*t.a,t.a);
}`;
export const LV=`#version 300 es
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,1.,1.);}`;
export const LF=COMMON+`out vec4 o;uniform vec3 uEye,uLid;uniform vec2 uMat,uSize;uniform sampler2D uPrn;
// screen boxes that hold text: the lid is kept smooth and even there. xy centre, zw half size, device px
uniform vec4 uCalm[4];uniform float uSoft;
float box(vec2 p,vec2 b,float r){p=abs(p)-b+r;return length(max(p,0.))+min(max(p.x,p.y),0.)-r;}
// lines every s units, w wide, faded instead of shimmering when they get thinner than a pixel
float line(vec2 p,float s,float w,float px){vec2 k=abs(fract(p/s-.5)-.5)*s;vec2 h=clamp((w*.5+px*.5-k)/px,0.,1.)*min(1.,w/px+.25);return max(h.x,h.y);}
void main(){
  vec2 n=gl_FragCoord.xy/uRes*2.-1.-uShift;n.x*=uRes.x/uRes.y;n/=uF;
  float y=n.y*uD/(cos(uTilt)-n.y*sin(uTilt)),d=uD+y*sin(uTilt);vec2 q=vec2(n.x*d,y);
  float cr=cos(uRoll),sr=sin(uRoll);q=mat2(cr,-sr,sr,cr)*q+uC;
  float fwd=length(vec2(dFdx(q.x),dFdy(q.x)));
  float df=abs(d-uD)/uD,b=log2(1.+(df*df/(df+.05))*42.);
  mat2 m=mat2(.8,.6,-.6,.8);
  vec4 a=WEAR(q/15.,b),a2=WEAR(m*q/8.3+.37,b),a3=vec4(texture(uNoi,m*m*q/47.+.1).g);
  float grain=texture(uNoi,q/3.1*8.).r-.5;
  float calm=0.;for(int i=0;i<4;i++){if(uCalm[i].z<=0.)continue;vec2 k=abs(gl_FragCoord.xy-uCalm[i].xy)-uCalm[i].zw;calm=max(calm,1.-smoothstep(0.,uSoft,length(max(k,0.))));}
  float raw=1.-calm;a.rg*=raw;a2.rg*=raw;a.a=mix(a.a,.42,calm*.8);a2.a=mix(a2.a,.42,calm*.8);a3.a=mix(a3.a,.42,calm*.8);
  vec3 N=normalize(vec3((a.b-.5)*.10+(a.g-.0)*.16,(a2.b-.5)*.10-(a2.g)*.12,1.));
  vec3 P=vec3(q,0),V=normalize(uEye-P),L=normalize(uL),H=normalize(L+V);
  float nh=max(dot(N,H),0.);
  vec3 lid=uLid;
  float cloud=a3.a*.65+a2.a*.35;
  vec3 c=lid*(.62+.55*cloud);
  c+=grain*.055*(.6+lid);
  // anodising worn thin, then through to aluminium
  float wear=smoothstep(.62,.80,cloud+a.b*.05);
  c=mix(c,mix(lid,vec3(.80,.74,.76),.40),wear*.42);
  float glint=.25+1.1*pow(nh,14.);
  c=mix(c,vec3(.90,.84,.85),clamp(a.r*.34*glint+a2.r*.20*glint,0.,.6));
  c=mix(c,vec3(.95,.92,.92),clamp((a.g*.85+a2.g*.4)*glint,0.,.8));
  c*=1.-.30*smoothstep(.2,.9,texture(uScr,q/15.+vec2(.0016,-.0016),b).r*raw)*(1.-a.g);
  // softbox off the anodised surface
  vec3 tint=mix(lid,vec3(1),.42);
  c+=tint*pow(nh,5.)*.07;
  vec3 R=reflect(-V,normalize(N*vec3(.35,.35,1.)));vec2 wq=q-uC+R.xy/R.z*uD*.55-vec2(-.30,.62)*uD;wq=mat2(.94,.34,-.34,.94)*wq/uD;
  float pane=1.-smoothstep(-.055,.05,box(wq,vec2(.40,.23),.03));pane*=1.-.55*(1.-smoothstep(.004,.03,abs(wq.x)));
  c+=tint*pane*(.20+.10*grain)*(1.-calm*.75);
  // the A3 cutting mat on the burgundy table, true to size: one unit is a centimetre. k: from its top left corner
  vec2 k=vec2(q.x-uMat.x,uMat.y-q.y),g=k-1.;float px=max(fwd,.0001),out_=box(k-uSize,uSize,.4);
  c*=mix(.22,1.,smoothstep(-.05,.85,out_+.16*(k.y-k.x)/max(1.,length(k))));     // its shadow
  if(out_<px){
    vec3 pale=vec3(.80,.88,1.),desk=vec3(.095,.225,.66)*(.86+.3*a3.a+.10*grain);
    // the printed square: half centimetres, centimetres, every fifth heavier, diagonals, and a frame round it
    vec2 far=uSize*2.-2.;float in_=min(min(g.x,g.y),min(far.x-g.x,far.y-g.y)),on=smoothstep(-px,px,in_);
    float ink=max(max(line(g,.5,.010,px)*.16,line(g,1.,.014,px)*.36),max(line(g,5.,.035,px)*.8,line(vec2(g.x-g.y,99.5)*.7071,7.0711,.02,px)*.5))*on;
    ink=max(ink,smoothstep(.022+px*.5,.022-px*.5,abs(in_))*.9);
    // ruler: a tick each millimetre, longer at 5 and 10, then the number
    bool top=g.y<g.x;float al=top?g.x:g.y,off=top?-g.y:-g.x;
    if(off>0.&&al>-.3&&al<(top?far.x:far.y)+.3){
      float mm=floor(al*10.+.5),len=mod(mm,10.)<.5?.24:mod(mm,5.)<.5?.17:.10;
      ink=max(ink,smoothstep(.008+px*.5,.008-px*.5,abs(al-mm*.1))*min(1.,.016/px+.2)*step(off,len)*step(-.05,al)*step(al,(top?far.x:far.y)+.05)*.75);
      float no=floor(al+.5);vec2 t=vec2(al-no,off-.50);if(!top)t=vec2(.50-off,al-no);else t.y=-t.y;t=t/.52+.5;
      if(no<40.5&&t.x>0.&&t.x<1.&&t.y>0.&&t.y<1.)ink=max(ink,textureLod(uPrn,(vec2(mod(no,8.),floor(no/8.))+t)/8.,clamp(log2(px*123.),0.,3.)).r*.85);
    }
    // the size, in the corner and along the top
    vec2 t=(g-vec2(.16,.14))/vec2(1.16,.58);if(t.x>0.&&t.x<1.&&t.y>0.&&t.y<1.)ink=max(ink,textureLod(uPrn,vec2(t.x*.25,.75+t.y*.125),clamp(log2(px*110.),0.,3.)).r);
    t=(g-vec2(5.15,.13))/vec2(4.6,.46);if(t.x>0.&&t.x<1.&&t.y>0.&&t.y<1.)ink=max(ink,textureLod(uPrn,vec2(t.x,.875+t.y*.1),clamp(log2(px*111.),0.,3.)).r*.9);
    desk=mix(desk,pale,ink*(.78+.22*a3.a)*(1.-calm*.86));
    desk*=1.-.30*a.g-.12*a2.r;desk+=.05*pow(nh,8.)+vec3(.05,.07,.06)*pane*(1.-calm*.75);
    desk+=vec3(.18,.26,.34)*smoothstep(-.13,-.04,out_);                     // its cut edge catches the light
    c=mix(desk,c,smoothstep(-px,px,out_));
  }
  vec2 v=gl_FragCoord.xy/uRes-.5;c*=1.-dot(v,v)*.42;
  o=vec4(c,1);
}`;

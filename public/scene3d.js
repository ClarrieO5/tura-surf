// The 3D surf scene, drawn with plain WebGL2. You are sitting in the channel beside the break, looking along the beach.
// It runs at (almost) real speed and to scale: gravity, how fast waves travel and how long the lip takes to fall all come from
// the forecast height. Each wave stands up, throws, lands, and rolls in as white water that leaves foam behind it.
// Wind decides whether it breaks clean and hollow or crumbles, and which way the spray goes.
const GL_NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
uniform highp sampler2D uNz;
float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return texture(uNz,(i+f+.5)*.00390625).r;}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
float fb2(vec2 p){float a=.55,s=0.;for(int i=0;i<2;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.6;}return s+.05;}
`;
const GL_SKY = `
uniform vec3 uTop,uMid,uHor,uSun,uSunC;uniform float uGlow;
vec3 sky(vec3 d){float y=max(d.y,0.);vec3 c=mix(uHor,uMid,smoothstep(0.,.17,y));c=mix(c,uTop,smoothstep(.1,.36,y));
float s=max(dot(d,uSun),0.);return c+uSunC*uGlow*pow(s,60.)*.42+mix(uSunC,uHor,.75)*uGlow*pow(s,9.)*.20;}
`;
const HEAD = '#version 300 es\nprecision highp float;\n';
const SKY_V = HEAD + `in vec2 p;out vec2 v;void main(){v=p;gl_Position=vec4(p,.9999,1.);}`;
const SKY_F = HEAD + GL_NOISE + GL_SKY + `in vec2 v;out vec4 o;uniform vec3 uR,uU,uF;uniform vec2 uTan;uniform float uCloud,uT,uDrift,uFog;
// big soft cumulus along the horizon: rounded lumps, lit from the side the sun is on
float puff(vec2 p){float a=.5,s=.03;for(int i=0;i<3;i++){float n=vn(p)*2.-1.;s+=a*(1.-n*n);p=mat2(1.6,1.2,-1.2,1.6)*p+3.7;a*=.46;}return s;}
float bank(vec2 a){if(uCloud<.09)return -1.;float e=mix(.030,.15,uCloud)+mix(.10,.17,uCloud)*(vn(vec2(a.x*1.25+4.6,2.))*1.5-.42);return e-a.y+(puff(a*vec2(4.2,5.6))-.62)*.135;}
void main(){vec3 d=normalize(uF+uR*v.x*uTan.x+uU*v.y*uTan.y);vec3 c=sky(d);float s=max(dot(d,uSun),0.);
vec2 an=normalize(vec2(dot(d,normalize(cross(uSun,vec3(0,1,0)))),d.y-uSun.y)+1e-5);c+=uSunC*uGlow*pow(s,14.)*.035*smoothstep(.35,.8,vn(an*4.+uT*.05+9.)*.6+vn(an*9.-uT*.04+30.)*.5);
c+=uSunC*uGlow*(smoothstep(.99962,.99985,s)*1.3+pow(s,700.)*.55);
if(d.y>.002){if(uCloud>.03){vec2 q=d.xz/(d.y+.16);float n=fbm(q*vec2(.55,1.5)+vec2(uDrift*.010,0.));float k=smoothstep(.50-uCloud*.22,.92-uCloud*.18,n)*smoothstep(.03,.16,d.y);
c=mix(c,mix(uHor,uMid*1.25,smoothstep(.02,.45,d.y))+uSunC*uGlow*pow(s,8.)*.30,k*(.28+.42*uCloud)*smoothstep(.02,.14,uCloud));}}
vec2 a=vec2(atan(d.x,-d.z)-uDrift*.0016,max(d.y,0.));float b=bank(a);if(b>-.02){vec2 L=normalize(vec2(atan(uSun.x,-uSun.z)-a.x,uSun.y-a.y+.10));float sh=clamp((b-bank(a+L*.030))*15.+.42,0.,1.);
vec3 dk=mix(uMid*.95,uHor,.38),lt=mix(uHor,vec3(1.),.10+.36*min(uGlow,.85))+uSunC*uGlow*.12;vec3 cc=mix(dk,lt,sh*sh*(3.-2.*sh));cc=mix(cc,uHor,smoothstep(.085,.0,a.y)*.65);float rim=smoothstep(.05,.0,b)*uGlow*pow(s,5.);cc+=uSunC*rim*.55;c=mix(c,cc,smoothstep(-.004,.014,b)*mix(.86,.97,uCloud));}
c=mix(c,uHor,uFog*smoothstep(.45,.0,d.y)*.92);o=vec4(c,1.);}`;
const GL_WAVE = `// The wave. One long sheet of water: each slice across the beach runs through the same break, a little later the closer it is to you.
uniform float uH,uT,uTau,uTT,uTb,uN,uHol,uChop,uBlow,uW,uC;
uniform highp sampler2D uCv;
float shore(float z){return -3.7-.15*sin(z*1.1)-.22*sin(z*.31+1.);}
float big(float n){return 1.-.18*fract(n*.618034+.3);}   // sets: the forecast height is the bigger waves
float away(){return 1.25*max(uH-.5,0.);}   // big waves break further from you
float brk(float z){return smoothstep(1.05,-.55,z+away());}      // it breaks across there; where you sit the channel is too deep
float hz(float z){return mix(.34,1.,smoothstep(1.9,-.5,z+away()))*mix(1.,.62,smoothstep(-8.,-30.,z));}
float lag(float z,float n){return (z<0.?2.4*(1.-exp(z/(4.6*uC))):-z*.10)+(.10*sin(z*1.3+n*2.1)+.05*sin(z*3.1+n))*smoothstep(1.,-1.5,z);}   // far end goes first, then it peels towards you
float xb(float z){return 1.05+.85*uH+.32*(z<0.?-14.*(1.-exp(z/14.)):z)+uC*(z<0.?2.4*(1.-exp(z/(4.6*uC))):-z*.10);}   // where each slice starts to throw
float slow(float s){float w=max(s-1.2*uTb,0.);return .34*w*w/(w+.5);}
float xc(float s,float z){return xb(z)-uC*(s-slow(s));}
float die(){return 1.-smoothstep(uTT-6.9,uTT-4.9,uTau);}   // the old wave has run out of puff before the next one takes over
float amp(float s,float z,float n){return (n==uN?die():1.)*uH*hz(z)*big(n)*mix(.42,1.,smoothstep(-6.5,-1.,s))*smoothstep(-.6,1.2,xc(s,z)-shore(z));}
float lx(float s){return uH*mix(2.4,1.,smoothstep(-6.5,-1.2,s))+.02;}
float hump(float q){float w=q<0.?1.:1.5;return .62*exp(-q*q/(w*w));}
float sandh(float x,float z){float r=max(0.,shore(z)-x);return -.045+.115*r-.004*r*r+.010*sin(x*5.+z*3.)*clamp(r-.5,0.,1.);}
// when the white water got to a place, in that slice's own time
float since(float x,float z,float s){float D=(xb(z)-1.30*uH-x)/uC,q=D;for(int i=0;i<3;i++)q=D+slow(q);return s-q;}
float rush(float z){float y=0.;for(int k=0;k<2;k++){float s=uTau+float(k)*uTT+lag(z,uN-float(k)),e=since(shore(z)+.2,z,s);if(e>0.)y=max(y,(1.-exp(-e*1.9))*exp(-max(e-.8,0.)/2.2)*big(uN-float(k)));}return y*(.10+.75*uH);}
`;
const SEA_V = HEAD + GL_NOISE + GL_WAVE + `in vec2 aB;uniform mat4 uVP;out vec3 vP,vN,vA,vZ;out vec4 vM;out vec2 vS;
float rest(float x,float z){float y=0.;for(int k=1;k<=2;k++){float n=uN+float(k),s=uTau-float(k)*uTT+lag(z,n);y+=amp(s,z,n)*hump((x-xc(s,z))/lx(s));}
float f=smoothstep(1.,4.,x),q=smoothstep(-.1,.9,x-shore(z));return y+f*(.030*sin(x*1.1+z*.35+uT*.7)+.020*sin(x*.5-z*.8+uT*.5))+q*(.004+.040*uChop)*(sin(x*2.7+z*.9-uW*1.7)+.7*sin(x*3.9-z*1.5-uW*2.3+1.)+.6*sin(x*1.6+z*2.1-uW*1.4));}
vec4 cur(float a,float u){float c=(a*127.+.5)/128.,r=(clamp(u,-3.,6.)+3.)/9.*71.+.5;return mix(textureLod(uCv,vec2(c,(r+72.)/144.),0.),textureLod(uCv,vec2(c,r/144.),0.),uHol);}
float bill(vec2 p){return vn(p)*.68+vn(p*2.1+7.)*.32;}
float boil(vec2 p,float t){float i=floor(t),f=t-i;return mix(bill(p+i*vec2(3.7,1.9)),bill(p+(i+1.)*vec2(3.7,1.9)),smoothstep(0.,1.,f));}   // churns instead of sliding
float gF,gM,gU,gS;
vec3 pos(float b,float z){float s=uTau+lag(z,uN),u=s/uTb,A=amp(s,z,uN),S=lx(s),X=xc(s,z),k=brk(z),a=clamp(b,0.,1.);vec4 c0=cur(a,min(u,-1.)),c=mix(c0,cur(a,u),k);
float x=X+c.x*S,y=c.y*A;gF=c.z*k*die();gM=c.w*S;gU=u;gS=s;
if(b<0.){float t=-b;x=mix(x,min(shore(z)-3.2,x-.4),pow(t,1.5));gF=0.;}else if(b>1.){float t=b-1.;x+=7.*pow(t,1.35)+64.*pow(t,5.);gF=0.;}
if(b<0.||b>1.)gM=x-X;float L=gF*A;if(L>.004){vec2 q=vec2(gM,z)/(uH*.62+.05);float h=boil(q*vec2(1.7,2.0)+vec2(uT*1.1,0.),uT*2.6),h2=boil(q*4.6+vec2(uT*1.6,3.),uT*4.1);x-=L*(.22*h+.08*h2)*smoothstep(1.,1.6,u);y+=L*(.34*(h-.45)+.15*(h2-.5))*smoothstep(.9,1.5,u);}
y+=rest(x,z);float q=x-shore(z);y=max(y,q<0.?sandh(x,z)+.012+.0012*max(-z,0.):-.032-.45*smoothstep(.10,1.1,q));return vec3(x,y,z);}
void main(){float z=aB.y,b=aB.x,e=b<0.||b>=1.?.012:.0039,ez=.012+.004*max(-z,0.);vec3 pa=pos(b+e,z),pz=pos(b,z-ez),p=pos(b,z);vec3 A=normalize(pa-p+vec3(1e-6,0.,0.)),B=normalize(pz-p);vP=p;vA=A;vZ=B;vN=normalize(cross(B,A));
vM=vec4(gM,gF,max(p.y,0.)/max(uH*hz(z),.02),b);vS=vec2(gS,gU);gl_Position=uVP*vec4(p,1.);}`;
const SEA_F = HEAD + GL_NOISE + GL_SKY + GL_WAVE + `in vec3 vP,vN,vA,vZ;in vec4 vM;in vec2 vS;out vec4 o;uniform vec3 uE,uDeep,uAqua,uSand;uniform float uLight,uFog;
float lace(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),q=i+g;ivec2 t=ivec2(q)&255;a=min(a,length(g+.15+.7*vec2(texelFetch(uNz,t,0).r,texelFetch(uNz,(t+ivec2(31,57))&255,0).r)-f));}return a;}   // distance to the nearest bubble, for rounded holes in the foam
float bil(vec2 p){float a=.55,s=0.;for(int i=0;i<3;i++){float n=vn(p)*2.-1.;s+=a*abs(n);p=mat2(1.6,1.2,-1.2,1.6)*p*1.12+5.3;a*=.55;}return 1.-s*1.35;}   // lumps with creases between them, like piled-up foam
void main(){vec3 V=normalize(uE-vP);float dist=length(uE-vP);vec3 N=normalize(vN);if(dot(N,V)<0.)N=-N;
float s=vS.x,u=vS.y,sx=shore(vP.z),body=step(0.,vM.w)*step(vM.w,1.),px=length(fwidth(vP.xz));
vec2 w=vec2(vM.x+uC*.55*clamp(s+2.*uTb,0.,3.*uTb)*body*smoothstep(1.6,.4,u)*smoothstep(.02,.25,vM.w)*smoothstep(.9,.6,vM.w),vP.z);   // water is drawn up the face, so the marks on it move up too
w.x+=xc(s,vP.z);
float fn=fbm(vec2(vP.x*2.4,vP.z*3.)-uT*.05),fn2=fb2(vec2(vP.x*9.,vP.z*8.)),edge=sx-.30-rush(vP.z)-.10*(fn-.45);if(vP.x<edge)discard;
// ripples that calm down with distance and get rough in the wind
float fade=1./(1.+dist*dist*.035),e=.04;vec2 f1=w*3.2+vec2(uT*.30,uT*.12),f2=w*8.5-vec2(uT*.45,uT*.35);
float n0=fb2(f1)+.22*vn(f2),nx=fb2(f1+vec2(e*3.2,0.))+.22*vn(f2+vec2(e*8.5,0.)),nz=fb2(f1+vec2(0.,e*3.2))+.22*vn(f2+vec2(0.,e*8.5));
float hgt=clamp(vM.z,0.,1.2)*smoothstep(-.3,.4,vP.x-sx),steep=1.-abs(N.y);
float rib=.55*body*smoothstep(.15,.6,steep)*(1.-smoothstep(1.,1.6,u))*smoothstep(.7,.2,px*17.);if(rib>.01){vec2 r=vec2(w.x*1.6,w.y*17.);n0+=rib*vn(r);nx+=rib*vn(r+vec2(e*1.6,0.));nz+=rib*vn(r+vec2(0.,e*17.));}
N=normalize(N-(vA*(nx-n0)+vZ*(nz-n0))/e*(.050+.13*uChop)*(.10+.90*fade)*(1.+.35*steep));
float nv=max(dot(N,V),0.),fr=.03+.97*pow(1.-nv,5.);vec3 R=reflect(-V,N);R.y=sqrt(R.y*R.y+.030*fade);
// light comes through the thin top of the wave
float back=pow(max(dot(-V,uSun)*.5+.5,0.),2.),thin=smoothstep(.25,1.05,hgt)*smoothstep(.02,.2,uH)*mix(.45,1.,smoothstep(-1.2,.2,u))*(1.-smoothstep(1.1,1.8,u)*.7)*body;
vec3 bodyc=mix(uDeep,uAqua,thin*(.62+.6*back))+uAqua*(.09+.12*n0)*(.6+.4*max(N.y,0.));bodyc+=mix(uAqua,vec3(.75,1.,.85),.45)*pow(thin,2.5)*(.05+.24*back*uGlow);
bodyc*=1.-.22*steep*body*(1.-hgt)*smoothstep(-1.,.2,u);
float sh=smoothstep(sx+1.1,sx-.32,vP.x);bodyc=mix(bodyc,uSand*vec3(.70,.90,.84)*uLight,sh*.72);
vec3 c=mix(bodyc,sky(R),fr*.82);vec3 Hh=normalize(uSun+V);float nh=max(dot(N,Hh),0.);c+=uSunC*uGlow*((smoothstep(.9950,.9995,nh)*.75*(.35+.65*fade)*smoothstep(1.6,4.5,dist)+pow(nh,420.)*.30)*smoothstep(.42,.80,uGlow)+pow(nh,40.)*.20);
// 1. white water: thick and lumpy where the wave has broken, streaky where the lip throws
float F=vM.y,foam=0.,thick=0.;vec2 q=vec2(vM.x,vP.z)/(uH*.62+.05);float tb=uT*1.1;
if(F>.002){float broke=smoothstep(.95,1.35,u);
float str=.5+(vn(vec2(vM.x/uH*1.4+uT*.4,vP.z/uH*11.))-.5)*.8*smoothstep(.5,.12,px/uH*11.)+(vn(vec2(vM.x/uH*2.6,vP.z/uH*29.))-.5)*.6*smoothstep(.5,.12,px/uH*29.);
float lip=smoothstep(.34,1.05,F*1.05+(str-.5)*.95)*.92;float b=bil(q*vec2(1.7,2.1)+vec2(tb,uT*.2));
float wht=smoothstep(.30,.62,F*1.35+(b-.5)*.75+(fn2-.5)*.25);foam=mix(lip,wht,broke);thick=broke*smoothstep(.25,.8,F);}
// 2. what it leaves behind: a sheet of bubbles that opens into lace and fades
float m=0.;for(int k=0;k<2;k++){float n=uN-float(k),sk=uTau+float(k)*uTT+lag(vP.z,n),ag=since(vP.x,vP.z,sk),bs=sk-ag;if(ag>0.)m=max(m,(1.25*exp(-ag/1.0)+.85*exp(-ag/4.5))*smoothstep(0.,.22,ag)*smoothstep(.75*uTb,1.3*uTb,bs)*brk(vP.z)*smoothstep(6.5,4.,bs));}
m*=smoothstep(.02,.16,uH);if(m>.04&&thick<.98){vec2 g=vec2(vP.x*2.7+fn*1.1,vP.z*2.3+fn2*.6);float lc=lace(g)+.45*(lace(g*2.7+3.1)-.45)*smoothstep(.55,.15,px*6.)+.20*(fn-.5);foam=max(foam,smoothstep(-.06,.13,lc-1.05+.95*min(m,1.15))*smoothstep(.04,.35,m)*.94);}
// 3. the edge of the wash, and whitecaps in a strong wind
float run=vP.x-edge;foam=max(foam,smoothstep(.085,.02,run+.03*(fn2-.5))*(.55+.42*smoothstep(.01,.12,rush(vP.z))));
if(uChop>.35)foam=max(foam,smoothstep(.35,1.,uChop)*smoothstep(1.,4.,vP.x)*smoothstep(.64,.74,fbm(vP.xz*vec2(1.2,2.)-vec2(uW*.25,0.)))*.85);
if(foam>.01){vec3 Nf=normalize(N+vec3(fn2-.5,.35,fn-.5)*.8);float cr=0.,ao=1.,gr=0.;
if(thick>.02){vec2 p=q*vec2(4.6,5.4)+vec2(tb*2.4,uT*.5);float b0=bil(p),bx=bil(p+vec2(.13,0.)),bz=bil(p+vec2(0.,.13));gr=(vn(q*vec2(27.,31.)+vec2(tb*9.,0.))-.5)*smoothstep(.6,.15,px/uH*31.)+(vn(q*vec2(58.,63.)+vec2(tb*19.,3.))-.5)*smoothstep(.6,.15,px/uH*63.);Nf=normalize(mix(Nf,normalize(normalize(vN)*sign(dot(vN,V))-(vA*(bx-b0)+vZ*(bz-b0))*1.7),thick));cr=smoothstep(.52,.12,b0);ao=mix(1.,mix(.74,1.,smoothstep(-.05,.75,hgt+.25*(b0-.5))),thick);}
float fl=max(dot(Nf,uSun)*.5+.5,0.),up=.5+.5*Nf.y;vec3 shade=mix(mix(uMid,uHor,.66),uAqua,.13),lit=mix(uHor,vec3(1.),.86);
vec3 fc=mix(shade*.92,lit,clamp(fl*fl*.75+up*.42,0.,1.))*uLight*ao*(1.-.16*cr*thick)*(.93+.12*fn2+.26*gr*thick)+uSunC*uGlow*.12*fl*fl;c=mix(c,fc,foam*mix(.86,1.,thick));}
c=mix(c,uHor,1.-exp(-max(dist-5.+3.*uFog,0.)*(.024+.16*uFog)));o=vec4(c,1.);}`;
const MIST_V = HEAD + GL_WAVE + `// Spray. Every drop is thrown and falls under gravity: a curtain where the lip lands, a boil along the front of the
// white water, mist that hangs, and feathers off the crest when the wind blows into the wave.
in vec4 aR,aQ;uniform mat4 uVP;uniform float uPx;uniform vec3 uE;out vec4 vA;out vec3 vD;
void main(){float z=aR.x,s=uTau+lag(z,uN),u=s/uTb,H=uH*hz(z)*big(uN),X=xc(s,z),g=4.,Z=H/(.62+.80*H),k=0.,sz=0.,a=0.,til=0.,spin=(aQ.x-.5)*2.4;vec3 p=vec3(0.),v=vec3(0.,1.,0.);float f=aQ.y,bk=brk(z);
if(aR.y<.36){float s0=uTb*(.97+.30*aQ.z*aQ.z),e=s-s0,h=H*mix(.12,1.25,pow(f,2.4))*mix(.45,1.,uHol)*mix(1.,.55,aQ.z),v0=sqrt(2.*g*h),L=1.9*v0/g+.05;k=e/L;if(k>0.&&k<1.){float vx=-uC*mix(.55,1.35,aQ.w)*(1.-.25*k);p=vec3(xc(s0,z)-H*(1.38-.30*aQ.x)+vx*e+uBlow*.5*e*e,.02+v0*e-.5*g*e*e,z+(aR.z-.5)*1.1*e*sqrt(H));v=vec3(vx*.6,v0-g*e,0.);sz=Z*mix(.10,.30,aR.w*aR.w)*(.55+1.1*k);a=smoothstep(0.,.08,k)*(1.-k*k)*mix(1.,.65,f);til=aR.w<.45?0.:1.;}}
else if(aR.y<.86){float r=mix(1.3,2.6,aQ.z)/sqrt(H*2.+.15);k=fract(uT*r+aQ.w);float on=smoothstep(1.02,1.5,u)*smoothstep(6.8,3.5,s),fr=pow(aQ.x,1.4),w=exp(-max(u-2.,0.)*.09),h=H*mix(.04,.36,f*f*f)*w;p=vec3(X-H*(1.66-1.45*fr)-uC*.12*k,H*mix(.06,.70,smoothstep(0.,.62,fr))*w+h*4.*k*(1.-k)-.02,z+(aR.z-.5)*.08*k);v=vec3(-.5,1.-2.*k,0.);sz=Z*mix(.05,.17,aR.w*aR.w)*(.7+.6*k);a=.95*on*smoothstep(0.,.12,k)*(1.-k*k);til=aR.w<.70?0.:1.;a*=mix(1.,mix(1.,.55,smoothstep(.5,1.1,H)),til);}
else if(aR.y<.92){float s0=uTb*(1.05+.8*aQ.z),e=s-s0,L=1.7+.8*aQ.w;k=e/L;if(k>0.&&k<1.){p=vec3(xc(s0,z)-H*(1.3-.6*aQ.x)-uC*.55*e+uBlow*1.1*e,H*(.35+.55*f+.25*k),z);sz=Z*mix(.55,1.1,f)*(.7+.9*k);a=.20*smoothstep(0.,.15,k)*(1.-k)*(1.-k);til=2.;}}
else{k=fract(uT*mix(.6,1.1,aQ.z)+aQ.w);float on=smoothstep(-.7,.1,u)*(1.-smoothstep(1.,1.6,u))*smoothstep(.08,.45,abs(uBlow));p=vec3(X+H*(.05-.35*step(uBlow,0.))+uBlow*H*(.05+1.5*k*(.4+f)),H*(1.02+.26*k*f-.30*k*k),z);v=vec3(uBlow,.25,0.);sz=Z*mix(.16,.34,f)*(.6+1.6*k);a=mix(.22,.30,step(0.,uBlow))*on*smoothstep(0.,.1,k)*(1.-k);til=aR.w<.30?0.:2.;}
a*=smoothstep(-.03,.10*H,p.y);if(a<=.003){gl_Position=vec4(0.,0.,2.,1.);gl_PointSize=1.;return;}
gl_Position=uVP*vec4(p,1.);{vec4 q=uVP*vec4(p+normalize(uE-p)*min(.22*H,.5*length(uE-p)),1.);gl_Position.z=q.z/q.w*gl_Position.w;}a*=die();float ps=sz*uPx/gl_Position.w;a*=bk*smoothstep(.05,.20,uH)*exp(-max(gl_Position.w-6.,0.)*.03);a*=smoothstep(.35,1.4,gl_Position.w)*(1.-.75*smoothstep(90.,230.,ps));gl_PointSize=clamp(ps,1.,220.);if(ps<1.)a*=ps;
vec2 d=(uVP*vec4(v,0.)).xy;vA=vec4(a,til,clamp((p.y/H),0.,1.4),aQ.w);vD=vec3(til>1.5?vec2(cos(spin*3.),sin(spin*3.)):normalize(d+vec2(spin*.12,1e-3)),til>1.5?1.:mix(1.,1.7,smoothstep(.3,1.,abs(v.y))));}`;
const MIST_F = HEAD + `in vec4 vA;in vec3 vD;out vec4 o;uniform sampler2D uSp;uniform vec3 uHor,uMid,uSunC;uniform float uLight,uGlow;
void main(){vec2 q=gl_PointCoord*2.-1.;q.y=-q.y;q=vec2(q.x*vD.y-q.y*vD.x,dot(q,vD.xy));q.x*=vD.z;if(max(abs(q.x),abs(q.y))>1.)discard;float t=vA.y<.5?floor(vA.w*1.99):vA.y<1.5?2.+floor(vA.w*1.99):4.+floor(vA.w*1.99);
vec4 k=texture(uSp,vec2((t+(q.x*.5+.5)*.98+.01)/6.,q.y*.5+.5));float a=k.r*vA.x;if(a<.004)discard;vec3 c=mix(mix(uMid,uHor,.80),mix(uHor,vec3(1.),.88),clamp(k.g*.80+.35*vA.z,0.,1.))*uLight+uSunC*uGlow*.10;o=vec4(c*a,a);}`;
const OBJ_V = HEAD + `in vec3 aPos,aNor,aCol;uniform mat4 uVP;uniform vec4 uAt;uniform float uMat,uT,uBlow;out vec3 vP,vN,vC;void main(){vec3 q=aPos;if(uMat>3.5){float t=length(aNor)-1.,g=abs(uBlow);q.x+=t*(uBlow*.16+(.012+.05*g)*sin(uT*(1.6+3.*g)+aPos.x*2.1+aPos.z*1.3));q.y-=t*g*.05;}else if(uMat>2.5)q.y+=q.x*q.x*(.35+.55*sin(uT*5.+uAt.x*7.));vP=q*uAt.w+uAt.xyz;vN=aNor;vC=aCol;gl_Position=uVP*vec4(vP,1.);}`;
const OBJ_F = HEAD + GL_NOISE + GL_SKY + `in vec3 vP,vN,vC;out vec4 o;uniform vec3 uE;uniform float uLight,uMat,uGloss,uFog;uniform vec4 uCast;
void main(){vec3 N=normalize(vN),V=normalize(uE-vP);if(dot(N,V)<0.&&(uMat<.5||uMat>2.5))N=-N;vec3 col=vC;float gloss=uGloss,wrap=.55;
if(uMat>1.5&&uMat<2.5){float up=smoothstep(.50,.80,N.y+.20*(vn(vP.xz*.9)-.5));float b=vP.y*1.35+.35*vn(vP.xz*.5)+.08*vP.x,str=smoothstep(.25,.75,vn(vec2(b*2.1,7.)));vec3 rock=mix(vec3(.55,.27,.19),vec3(.93,.60,.40),str);rock=mix(rock,vec3(.98,.78,.58),smoothstep(.62,.80,vn(vec2(b*.9,2.)))*.7);rock*=.80+.30*vn(vec2(vP.x*1.6,vP.y*.35));
col=vC.b>.9?mix(rock,mix(vec3(.11,.22,.15),vec3(.30,.40,.24),vn(vP.xz*1.3)),up):vC;col*=mix(.62,1.,smoothstep(-.2,1.6,vP.y));gloss=0.;}
else if(uMat>.5&&uMat<1.5){float n=fbm(vP.xz*5.),n2=vn(vP.xz*60.);float wet=smoothstep(.15,.02,vP.y+.05*(n-.5));col=vC*(.90+.14*n+.05*n2);col=mix(col,col*vec3(.56,.55,.58),wet);gloss=wet*.95;N=normalize(N+vec3(n-.5,0.,vn(vP.zx*6.)-.5)*.13);
vec2 s=vP.xz-uCast.xy;vec2 dir=normalize(-uSun.xz);float al=dot(s,dir),ac=dot(s,vec2(-dir.y,dir.x));col*=1.-.50*smoothstep(1.,.2,length(vec2((al-uCast.z*.5)/(uCast.z*.62),ac/(uCast.w))));}
float nd=dot(N,uSun),d=smoothstep(-wrap,1.,nd),nv=max(dot(N,V),0.);vec3 amb=mix(mix(uMid,uAqBounce(),.35),mix(uMid,uHor,.7),.5+.5*N.y)*.52+.20;vec3 c=col*(amb+uSunC*uGlow*d*d*.95+.16+.22*nv*(1.-step(.5,uMat)))*uLight;
float fr=pow(1.-nv,4.);c+=sky(reflect(-V,N))*fr*(.10+gloss*.75);vec3 H=normalize(uSun+V);c+=uSunC*uGlow*gloss*(pow(max(dot(N,H),0.),70.)*.8+pow(max(dot(N,H),0.),12.)*.10);
// a soft edge light, so shapes read against the sea
c+=mix(uSunC,uHor,.4)*(.10+.75*uGlow*pow(max(dot(-V,uSun)*.5+.5,0.),3.))*pow(1.-nv,2.6)*smoothstep(-.6,.5,nd+.35*N.y)*.62*(1.-step(.5,uMat));
float dist=length(uE-vP);c=mix(c,uHor,(1.-exp(-max(dist-5.+3.*uFog,0.)*((uMat>1.5&&uMat<2.5?.0105:.014)+.14*uFog))));o=vec4(c,1.);}`.replace('uAqBounce()', 'vec3(.12,.48,.50)');
const RAIN_F = HEAD + GL_NOISE + `in vec2 v;out vec4 o;uniform float uT,uAsp,uAmt,uBlow;void main(){float a=0.;for(int i=0;i<4;i++){float k=float(i);if(k>1.+uAmt*2.5)break;vec2 p=vec2((v.x*uAsp+v.y*(uBlow*.55+.03))*(9.+k*6.),v.y*(1.2+k*.5)+uT*(2.6+k*.7));vec2 c=floor(p);float r=h21(c+k*17.);vec2 f=fract(p);a+=step(mix(.84,.50,uAmt),r)*smoothstep(.07,.0,abs(f.x-.5))*smoothstep(0.,.3,f.y)*smoothstep(.62,.3,f.y)*(.32-.06*k);}a*=mix(.55,.95,uAmt);o=vec4(vec3(.82,.93,.96)*a,a);}`;

/* ---------- shapes ---------- */
const lerp = (a, b, t) => a + (b - a) * t;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/* The break, drawn as a few moments the water passes through. Each is the outline of the wave from the trough in front, up the
   face, under the lip to its tip, back over the top and down behind; heights and lengths are in wave heights, time is in falls
   of the lip (0 = it starts to throw, 1 = it lands). The tip follows a falling stone. */
const KEYS = (() => {
  const h = x => .62 * Math.exp(-x * x / (x < 0 ? 1 : 2.25)), far = [-3.2, -2.2, -1.5, -1.1, -.8, -.55, -.38, -.25, -.15, -.08, -.03, .05, .7, 1.7, 4].map(x => [x, h(x)]);
  const A = [-3.2, 0], G = [4, 0];
  const throwing = [
    [-3, far],
    [-1.2, [A, [-2.1, -.03], [-1.2, 0], [-.82, .12], [-.56, .30], [-.38, .50], [-.26, .64], [-.17, .74], [-.10, .80], [-.05, .83], [0, .845], [.07, .85], [.6, .64], [1.6, .22], G]],
    [-.3, [A, [-2, -.08], [-1.05, -.10], [-.55, -.02], [-.27, .22], [-.16, .48], [-.13, .68], [-.12, .82], [-.11, .91], [-.08, .96], [-.02, .985], [.10, 1], [.55, .80], [1.5, .30], G]],
    [.12, [A, [-2, -.09], [-1.1, -.12], [-.55, -.08], [-.16, .16], [-.05, .42], [-.10, .66], [-.24, .82], [-.34, .88], [-.28, .945], [-.10, .995], [.12, 1.02], [.55, .84], [1.45, .34], G]],
    [.45, [A, [-2, -.09], [-1.15, -.13], [-.60, -.12], [-.10, .10], [.02, .36], [-.10, .66], [-.42, .80], [-.68, .73], [-.63, .84], [-.32, 1], [.05, 1.04], [.5, .88], [1.4, .38], G]],
    [.75, [A, [-2, -.08], [-1.3, -.13], [-.72, -.14], [-.10, .06], [.04, .32], [-.12, .64], [-.64, .70], [-1.04, .41], [-1.02, .54], [-.62, .90], [-.05, 1.02], [.45, .90], [1.35, .40], G]],
    [1, [A, [-2.1, -.06], [-1.42, -.10], [-.85, -.13], [-.16, .02], [0, .26], [-.16, .56], [-.80, .58], [-1.32, -.04], [-1.38, .12], [-.98, .66], [-.20, .95], [.4, .88], [1.3, .42], G]],
    [1.4, [A, [-2.3, -.03], [-1.9, -.02], [-1.2, -.02], [-.5, .05], [-.3, .20], [-.45, .36], [-1, .30], [-1.62, .05], [-1.78, .30], [-1.30, .64], [-.35, .82], [.35, .78], [1.3, .40], G]]];
  const spilling = [
    [-3, far], throwing[1], throwing[2],
    [.12, [A, [-2, -.08], [-1.1, -.10], [-.62, -.03], [-.36, .2], [-.24, .44], [-.22, .64], [-.24, .78], [-.24, .875], [-.18, .935], [-.07, .97], [.10, .99], [.55, .82], [1.5, .32], G]],
    [.5, [A, [-2, -.07], [-1.2, -.08], [-.76, 0], [-.52, .2], [-.42, .41], [-.41, .59], [-.42, .73], [-.39, .84], [-.30, .91], [-.14, .95], [.08, .96], [.52, .82], [1.45, .34], G]],
    [1, [A, [-2.1, -.05], [-1.4, -.05], [-1.02, .04], [-.84, .2], [-.76, .36], [-.72, .5], [-.68, .62], [-.6, .72], [-.48, .79], [-.28, .85], [0, .88], [.48, .77], [1.4, .36], G]],
    [1.4, [A, [-2.3, -.02], [-1.8, -.02], [-1.42, .02], [-1.25, .13], [-1.16, .26], [-1.1, .38], [-1.04, .49], [-.95, .6], [-.82, .69], [-.6, .77], [-.2, .81], [.42, .70], [1.35, .36], G]]];
  const after = [
    [2, [A, [-2.5, 0], [-2.1, -.01], [-1.9, 0], [-1.75, .05], [-1.65, .13], [-1.58, .22], [-1.5, .32], [-1.42, .42], [-1.28, .54], [-1, .65], [-.45, .72], [.3, .62], [1.3, .32], G]],
    [3.5, [A, [-2.7, 0], [-2.2, 0], [-1.95, .03], [-1.78, .09], [-1.65, .17], [-1.52, .26], [-1.38, .35], [-1.22, .43], [-1.02, .5], [-.72, .55], [-.25, .56], [.4, .47], [1.4, .22], G]],
    [6, [A, [-2.8, 0], [-2.3, 0], [-2, .02], [-1.82, .06], [-1.68, .12], [-1.54, .19], [-1.39, .26], [-1.22, .32], [-1.02, .37], [-.72, .41], [-.25, .42], [.4, .35], [1.4, .17], G]]];
  return [throwing.concat(after), spilling.concat(after)];
})();
const CN = 128, CT = 72;
const cat = (a, b, c, d, t, da, db, dc) => { const m1 = da > 1e-6 ? ((b - a) / da - (c - a) / (da + db) + (c - b) / db) * db : c - b, m2 = dc > 1e-6 ? ((c - b) / db - (d - b) / (db + dc) + (d - c) / dc) * db : c - b, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * b + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * c + (t3 - t2) * m2; };   // a smooth line through points that are not evenly spaced, without doubling back
function curves() {   // outline, how much is white water, and distance along it, for every point and moment
  const share = [8, 8, 8, 9, 11, 10, 10, 10, 7, 9, 12, 11, 8, 6], at = []; share.forEach((n, q) => { for (let i = 0; i < n; i++) at.push(q + i / n); }); at.push(14);   // more points where it curls
  const outline = P => { const o = []; for (let i = 0; i < CN; i++) { const f = i / (CN - 1) * (at.length - 1), j = Math.min(at.length - 2, Math.floor(f)), s = lerp(at[j], at[j + 1], f - j), q = Math.min(13, Math.floor(s)), t = s - q, g = k => P[Math.min(14, Math.max(0, k))], w = k => Math.sqrt(Math.hypot(g(k + 1)[0] - g(k)[0], g(k + 1)[1] - g(k)[1])); o.push([0, 1].map(k => cat(g(q - 1)[k], g(q)[k], g(q + 1)[k], g(q + 2)[k], t, w(q - 1), w(q), w(q + 1))).concat(s)); } return o; };
  const out = new Float32Array(CN * CT * 2 * 4), S = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  KEYS.forEach((K, v) => {
    const C = K.map(([u, P]) => [u, outline(P)]);
    for (let r = 0; r < CT; r++) {
      const u = r / (CT - 1) * 9 - 3; let q = 0; while (q < C.length - 2 && u > C[q + 1][0]) q++; const a = C[Math.max(0, q - 1)], b = C[q], c = C[q + 1], d = C[Math.min(C.length - 1, q + 2)], w = c[0] - b[0], t = Math.min(1, Math.max(0, (u - b[0]) / w));
      const pt = (i, k) => { const p1 = b[1][i][k], p2 = c[1][i][k], m1 = q > 0 ? (p2 - a[1][i][k]) / (c[0] - a[0]) * w : p2 - p1, m2 = q < C.length - 2 ? (d[1][i][k] - p1) / (d[0] - b[0]) * w : p2 - p1, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * p1 + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * p2 + (t3 - t2) * m2; };
      let P = []; for (let i = 0; i < CN; i++) P.push([pt(i, 0), pt(i, 1), b[1][i][2]]);
      const len = [0]; for (let i = 1; i < CN; i++) len.push(len[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const top = P.findIndex(p => p[2] >= 11);
      for (let i = 0; i < CN; i++) {
        const s = P[i][2], keep = S(0, .22, i / CN) * S(1, .78, i / CN), e = S(0, .06, i / CN) * S(1, .93, i / CN); let f;
        if (v === 0) f = Math.max(.72 * Math.exp(-Math.pow((s - 8.6) / 1.5, 2)) * S(.1, .8, u), S(1, 1.5, u) * S(lerp(1.6, 2.9, S(1, 2, u)), 4.2, s) * S(13.2, 11.6, s) * lerp(1, .62, S(2, 6, u)));
        else f = S(-.25, .5, u) * S(lerp(9.5, 2.9, S(0, 1.5, u)), lerp(11, 4.2, S(0, 1.5, u)), s) * S(13.2, 11.6, s) * lerp(1, .62, S(2, 6, u));
        out.set([P[i][0], P[i][1] * S(0, .07, i / (CN - 1)) * S(1, .84, i / (CN - 1)), f * e, P[i][0] + (len[i] - len[top] - P[i][0] + P[top][0]) * keep], ((r + v * CT) * CN + i) * 4);
      }
    }
  });
  return out;
}
/* where the sheet has points: b under 0 runs in to the beach, 0 to 1 is the wave itself, over 1 runs out to sea */
function seaMesh() {
  const col = [], v = [], idx = []; for (let i = 44; i >= 1; i--) col.push(-i / 44); for (let i = 0; i < CN; i++) col.push(i / (CN - 1)); for (let i = 1; i <= 56; i++) col.push(1 + i / 56);
  const rows = []; for (let z = 3.2; z > -5; z -= .046) rows.push(z); for (let z = -5, d = .05; z > -84; z -= d, d *= 1.058) rows.push(z);
  const n = col.length; for (const z of rows) for (const b of col) v.push(b, z);
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + n; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  return { v, idx };
}
/* spray sprites: two of flung drops, two of torn foam, two of soft mist */
function sprites(N = 96) {
  const px = new Uint8Array(N * 6 * N * 4), rnd = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233 + 4.1) * 43758.5453; return x - Math.floor(x); };
  const vn = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), h = (p, q) => rnd(p + 57 * s, q + 131 * s); return lerp(lerp(h(i, j), h(i + 1, j), a), lerp(h(i, j + 1), h(i + 1, j + 1), a), b); };
  for (let t = 0; t < 6; t++) {
    const drops = []; if (t < 2) for (let i = 0; i < 150; i++) { const a = rnd(i, t) * 6.283, r = Math.pow(rnd(i, t + 9), .75) * .9; drops.push([Math.cos(a) * r, Math.sin(a) * r, lerp(.012, .062, Math.pow(rnd(i, t + 20), 3)), lerp(.5, 1, rnd(i, t + 30))]); }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = (x + .5) / N * 2 - 1, w = (y + .5) / N * 2 - 1, r = Math.hypot(u, w), rim = Math.max(0, 1 - r); let a = 0, g = .8;
      if (t < 2) { for (const d of drops) { const e = Math.hypot(u - d[0], w - d[1]) / d[2]; if (e < 1.3) a = Math.max(a, d[3] * Math.min(1, (1.3 - e) * 2)); } a = Math.max(a, .42 * S01(rim * 1.5 - .15) * S01(vn(u * 4 + 9, w * 4 + 9, t + 1) * 2 - .5)); g = .9; }
      else if (t < 4) { let n = 0, k = .55, f = 2.6; for (let o = 0; o < 4; o++) { n += k * Math.abs(vn(u * f + 20, w * f + 20, t + o) * 2 - 1); k *= .55; f *= 2.05; } const body = rim * 1.9 - n * 1.05; a = S01(body * 1.7); g = Math.min(1, Math.max(0, .30 + .55 * (1 - n * 1.5) + .38 * w)); }
      else { let n = 0, k = .5, f = 1.8; for (let o = 0; o < 4; o++) { n += k * vn(u * f + 40, w * f + 40, t + o); k *= .5; f *= 2.1; } a = S01(rim * 1.25) * S01(n * 1.9 - .45); g = .75; }
      const o = (y * N * 6 + t * N + x) * 4; px[o] = a * 255; px[o + 1] = g * 255; px[o + 3] = 255;
    }
  }
  return { px, w: N * 6, h: N };
}
/* spray: far ones first, so near ones land on top */
function drops(n) {
  const R = []; for (let i = 0; i < n; i++) R.push([.75 - 12.5 * Math.pow(RND(i, 1), 1.9), RND(i, 2), RND(i, 3), RND(i, 4), RND(i, 5), RND(i, 6), RND(i, 7), RND(i, 8)]);
  return R.sort((a, b) => a[0] - b[0]).flat();
}
class Mesh {
  constructor() { this.v = []; this.idx = []; }
  grid(nu, nv, f, col) {   // f(u, v) gives a point; normals come from neighbours
    const o = this.v.length / 9, e = 1e-3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, w = j / nv, p = f(u, w), a = f(Math.min(1, u + e), w), b = f(Math.max(0, u - e), w), c = f(u, Math.min(1, w + e)), d = f(u, Math.max(0, w - e)); let N = cross(a.map((x, k) => x - b[k]), c.map((x, k) => x - d[k])); if (Math.hypot(...N) < 1e-12) N = [0, 1, 0]; this.v.push(...p, ...norm(N), ...(typeof col === 'function' ? col(u, w, p) : col)); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i, b = a + nu + 1; this.idx.push(a, b, a + 1, a + 1, b, b + 1); } return this;
  }
  limb(a, b, ra, rb, col) {   // rounded, tapered limb
    const d = norm(b.map((x, k) => x - a[k])), s = norm(cross(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), t = cross(d, s), L = Math.hypot(...b.map((x, k) => x - a[k]));
    return this.grid(18, 20, (u, w) => { const th = u * Math.PI * 2; let y, r; if (w < .25) { const q = w / .25 * Math.PI / 2; y = -ra * Math.cos(q); r = ra * Math.sin(q); } else if (w > .75) { const q = (w - .75) / .25 * Math.PI / 2; y = L + rb * Math.sin(q); r = rb * Math.cos(q); } else { const q = (w - .25) / .5; y = L * q; r = lerp(ra, rb, q); } r = Math.max(r, 1e-5); return a.map((x, k) => x + d[k] * y + (s[k] * Math.cos(th) + t[k] * Math.sin(th)) * r); }, col);
  }
  foil(n, m, f, col) { this.grid(n, m, (u, w) => f(u, w, 1), col); return this.grid(n, m, (u, w) => f(u, w, -1), col); }
}
const S01 = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const RND = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
const duneY = (x, z) => S01((-1.75 - x + .35 * Math.sin(z * .55)) / 2.2) * (.46 + .16 * Math.sin(z * .43 + 1) + .10 * Math.sin(x * 1.3 + z * .8)) * S01((.4 - z) / 4);
const sandY = (x, z) => { const q = -.78 - .15 * Math.sin(z * 1.1) + .42 * S01((z - .7) / 1.9) - x, r = Math.max(0, q); return -.045 - .32 * S01((-q - .12) / .5) + .115 * r - .004 * r * r + .010 * Math.sin(x * 5 + z * 3) * Math.min(1, Math.max(0, r - .5)) + duneY(x, z); };
function sand() { return new Mesh().grid(110, 110, (u, w) => { const x = lerp(-15, 0, Math.pow(u, .55)), z = 3.2 - 62 * Math.pow(w, 2); return [x - 2.9, sandY(x, z), z]; }, hex('#C6A98A')); }
function ball(m, c, r, col, nu = 9, nv = 6) { const dk = col.map(x => x * .55); return m.grid(nu, nv, (u, w) => { const a = u * 6.2832, b = w * 3.1416; return [c[0] + Math.sin(b) * Math.cos(a) * r[0], c[1] - Math.cos(b) * r[1], c[2] + Math.sin(b) * Math.sin(a) * r[2]]; }, (u, w) => dk.map((d, i) => lerp(d, col[i], S01(w * 1.25)))); }
function headland() {   // layered cliffs with a green top and a line of trees
  const m = new Mesh(), top = u => (5.9 + 1.1 * Math.sin(u * 9 + 1) + .5 * Math.sin(u * 23) + .22 * Math.sin(u * 61)) * Math.pow(Math.sin(Math.PI * Math.min(1, u * .98 + .02)), .45) * S01((1 - u) * 5.5 + .06) * (.75 + .35 * u);
  const f = (u, w) => { const x = lerp(-50, 17, u), H = top(u), k = S01(w / .62), nook = Math.pow(Math.abs(Math.sin(u * 37 + Math.sin(u * 11) * 2)), .7), ledge = .10 * Math.sin(k * 15 + u * 6) * (1 - k), back = Math.max(0, w - .5) * 22; return [x + .5 * Math.sin(w * 11 + u * 31) * (1 - k), -.35 + H * k + Math.max(0, w - .62) * (1.6 + 1.2 * Math.sin(u * 13)) , -61 - 2.4 * nook * (1 - .4 * k) - 1.6 * k - ledge * 4 - back]; };
  m.grid(230, 34, f, [1, 1, 1]);
  for (let i = 0; i < 420; i++) { const u = .04 + .90 * RND(i, 1), w = .60 + .34 * RND(i, 2), p = f(u, w), k = .10 + .20 * RND(i, 3); if (top(u) < 2) continue; ball(m, [p[0], p[1] + k * .3, p[2]], [k * 1.9, k * (.6 + .6 * RND(i, 4)), k], [.13 + .07 * RND(i, 5), .25 + .09 * RND(i, 6), .17], 6, 4); }
  return m;
}

/* ---------- looks ---------- */
const LOOK = {
  clear: { top: '#0F3C5A', mid: '#3F86A8', hor: '#CFE3E2', sunC: '#FFF1D2', glow: .72, deep: '#06303F', aqua: '#2AA39F', cloud: .1, light: 1.0 },
  dawn: { top: '#0C1828', mid: '#46506D', hor: '#EFA57D', sunC: '#FFC08E', glow: 1.0, deep: '#08202D', aqua: '#3F8F92', cloud: .3, light: .92 },
  dusk: { top: '#10152A', mid: '#5A4468', hor: '#F08A66', sunC: '#FFAE7C', glow: 1.0, deep: '#0A1C2C', aqua: '#3D7F8C', cloud: .3, light: .86 },
  cloud: { top: '#1C2A34', mid: '#4C616C', hor: '#AEBCBD', sunC: '#DFE6E2', glow: .25, deep: '#08262F', aqua: '#3F8B8D', cloud: .9, light: .88 },
  rain: { top: '#111B23', mid: '#2F404A', hor: '#7B8C91', sunC: '#C6D0CF', glow: .1, deep: '#071C24', aqua: '#33686C', cloud: 1, light: .7 }
};

// Turns an hour of forecast into how the sea behaves.
// face m, period s, wind km/h, off 1 = off the land to -1 = off the sea, rain mm, code = weather code
export function seaState({ face, period = 9, wind = 8, off = .6, rain: mm = 0, code = 0, hol }) {
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), H = Math.max(.08, Math.min(1.9, face * .41)), tb = Math.max(.3, Math.sqrt(2 * H / 4)), wet = code >= 51 || mm >= .2;
  return {
    tb, c: Math.max(.95, Math.sqrt(4 * 1.25 * H)),                         // how long the lip takes to fall, and how fast the wave travels
    T: cl(period, 9.5, 12),                                              // seconds between waves
    hol: hol !== undefined ? cl(hol) : cl(.42 + .36 * (cl((period - 6) / 6) * 2 - 1) + .55 * off * cl((wind - 3) / 18)),   // 1 = hollow and clean, 0 = crumbles
    blow: cl(off * wind / 40, -1), chop: cl((wind - 7) / 33) * (.75 - .25 * off),
    cloud: wet ? 1 : code >= 45 ? .6 : [0, .16, .42, .9][code] ?? .3, fog: code === 45 || code === 48 ? 1 : wet ? .06 + .10 * cl(mm / 6) : 0,
    rain: mm >= .2 ? cl(.12 + Math.sqrt(mm / 8)) : 0, storm: code >= 95 ? 1 : 0
  };
}

export function createScene(canvas, { maxDpr = 1.75, keep = false, scale = 1, learnt = () => { } } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power', preserveDrawingBuffer: keep }); if (!gl) return null;
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const S = prog(SKY_V, SKY_F), W = prog(SEA_V, SEA_F), O = prog(OBJ_V, OBJ_F), Rn = prog(SKY_V, RAIN_F), Mi = prog(MIST_V, MIST_F);
  const tex = (unit, w, h, inner, fmt, type, data, filt, wrap) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, fmt, type, data); if (filt === gl.LINEAR_MIPMAP_LINEAR) gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filt], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v); };
  const buf = (P, data, idx, layout) => { const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); const st = layout.reduce((s, l) => s + l[1], 0) * 4; let o = 0; for (const [n, k] of layout) { const l = gl.getAttribLocation(P.p, n); if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, st, o); } o += k * 4; } if (idx) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW); } return { a, n: idx ? idx.length : 3 }; };
  { const d = new Float32Array(65536); for (let i = 0; i < 65536; i++) { const x = Math.sin((i % 256) * 12.9898 + (i >> 8) * 78.233) * 43758.5453; d[i] = x - Math.floor(x); } tex(0, 256, 256, gl.R16F, gl.RED, gl.FLOAT, d, gl.LINEAR, gl.REPEAT); }
  tex(1, CN, CT * 2, gl.RGBA16F, gl.RGBA, gl.FLOAT, curves(), gl.LINEAR, gl.CLAMP_TO_EDGE); { const p = sprites(); tex(2, p.w, p.h, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p.px, gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE); }
  for (const [P, k, v] of [[W, 'uCv', 1], [Mi, 'uSp', 2]]) { gl.useProgram(P.p); gl.uniform1i(P.u[k], v); }
  const L9 = [['aPos', 3], ['aNor', 3], ['aCol', 3]], ob = m => buf(O, m.v, m.idx, L9), sm = seaMesh();
  const quad = buf(S, [-1, -1, 3, -1, -1, 3], null, [['p', 2]]), quad2 = buf(Rn, [-1, -1, 3, -1, -1, 3], null, [['p', 2]]), sea = buf(W, sm.v, sm.idx, [['aB', 2]]);
  const things = { sand: ob(sand()), head: ob(headland()) }, ND = 6500, mist = buf(Mi, drops(ND), null, [['aR', 4], ['aQ', 4]]);
  const look = m => { const l = LOOK[m]; return { top: hex(l.top), mid: hex(l.mid), hor: hex(l.hor), sunC: hex(l.sunC), deep: hex(l.deep), aqua: hex(l.aqua), glow: l.glow, cloud: l.cloud, light: l.light }; };
  /* how high the water is at the camera, the same sums as the shader */
  const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const start = (c, H, z) => 1.05 + .85 * H + .32 * (z < 0 ? -14 * (1 - Math.exp(z / 14)) : z) + c.c * (z < 0 ? 2.4 * (1 - Math.exp(z / (4.6 * c.c))) : -z * .10);
  const water = (c, H, x, z, ta, n) => { let y = 0; for (let k = -1; k < 2; k++) { const s = ta - k * c.T - z * .10, w = Math.max(s - 1.2 * c.tb, 0), X = start(c, H, z) - c.c * (s - .34 * w * w / (w + .5)), f = (n + k) * .618034 + .3, q = (x - X) / (H * lerp(2.4, 1, ss(-6.5, -1.2, s)) + .02), v = q < 0 ? 1 : 1.5;
    y += H * lerp(.34, 1, ss(1.9, -.5, z + 1.25 * Math.max(H - .5, 0))) * (1 - .18 * (f - Math.floor(f))) * lerp(.42, 1, ss(-6.5, -1, s)) * .78 * Math.exp(-q * q / (v * v)); } return y; };
  const START = -1.5, FOLLOW = 4.8;   // seconds: where the first wave picks up, and how long before it breaks the next wave takes over
  let horizon = .53, tall = .55, shown = 1;
  /* you, sitting on a board in the channel: the swell lifts you as it goes under, and you turn your head a little to follow the wave */
  const seat = (c, H, v) => { if (v && v.eye) return v; const ta = clock(c, v), z = 2.3, x = -1.25, y = .31 + .95 * water(c, H, x, z, ta, v && v.n !== undefined ? v.n : count1), turn = v && v.turn !== undefined ? v.turn : lerp(.40, -.22, ss(-1.4, 3.0, ta)) + .62 * ss(c.T - 8, c.T - 5, ta); return { eye: [x, y, z], at: [x + 4.6 * turn, y + (2 * horizon - 1) * 4.6 * tall, z - 4.6] }; };
  const clock = (c, v) => v && v.sec !== undefined ? v.sec : v && v.tau !== undefined ? v.tau * c.tb : tau === null ? START : tau;
  /* the sun: over the sea side first thing, round the north, down behind the land, and out of the way of the numbers in between */
  const place = c => { const d = Math.min(1, Math.max(0, c.day)), up = Math.sin(Math.PI * d), el = .035 + .62 * Math.pow(up, 1.15), side = d < .5 ? 1 : -1, x = side * (.05 + 1.15 * ss(.02, .30, up)); return [c.west ? -x : x, el, -.92]; };
  const ease = (a, b, k) => Array.isArray(a) ? a.map((x, i) => lerp(x, b[i], k)) : typeof a === 'number' ? lerp(a, b, k) : b;
  let now = null, goal = null, scaleK = Math.min(1, Math.max(.45, +scale || 1)), tau = null, count1 = 0, blowT = 0, drift = 0, bolt = 0;
  const pack = o => {
    const l = look(o.mood), q = seaState(o); if ((o.mood === 'dawn' || o.mood === 'dusk') && q.cloud > .6) { const g = look('cloud'); for (const k in l) l[k] = ease(l[k], g[k], .6); }   // a cloudy sunrise is mostly grey
    return { ...l, ...q, face: o.face, day: o.day, west: o.west ? 1 : 0 };
  };
  function draw(t, view) {
    const c = now, dpr = Math.min(maxDpr, globalThis.devicePixelRatio || 1) * scaleK, w = Math.max(2, Math.round(canvas.clientWidth * dpr)), h = Math.max(2, Math.round(canvas.clientHeight * dpr)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h); if (shown < 1) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, Math.floor(h * (1 - shown)), w, Math.ceil(h * shown) + 1); } else gl.disable(gl.SCISSOR_TEST); const asp = w / h, H = Math.min(1.9, c.face * .41); tall = asp < .9 ? Math.min(.80, .345 / asp) : .40; const v = seat(c, H, view);
    const F = norm(v.at.map((x, i) => x - v.eye[i])), R = norm(cross(F, [0, 1, 0])), U = cross(R, F), ty = v.fov ? Math.tan(v.fov / 2) * (asp < 1.05 ? 1.05 / asp : 1) : tall, tx = ty * asp, n = .05, f = 200, d = a => a[0] * v.eye[0] + a[1] * v.eye[1] + a[2] * v.eye[2];
    const vw = [R[0], U[0], -F[0], 0, R[1], U[1], -F[1], 0, R[2], U[2], -F[2], 0, -d(R), -d(U), d(F), 1], pr = [1 / tx, 0, 0, 0, 0, 1 / ty, 0, 0, 0, 0, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0], vp = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += pr[k * 4 + j] * vw[i * 4 + k]; vp[i * 4 + j] = s; }
    const sx = view && view.sun ? view.sun : place(c), sun = norm(sx);
    const ta = clock(c, view);
    const common = P => { gl.useProgram(P.p); const s3 = (k, x) => P.u[k] && gl.uniform3fv(P.u[k], x), s1 = (k, x) => P.u[k] && gl.uniform1f(P.u[k], x); s3('uTop', c.top); s3('uMid', c.mid); s3('uHor', c.hor); s3('uSun', sun); s3('uSunC', c.sunC); s1('uGlow', c.glow); s3('uE', v.eye); s1('uT', t); s1('uLight', c.light * (1 + .30 * bolt)); s1('uFog', c.fog); s1('uBlow', c.blow); s1('uChop', c.chop); s1('uDrift', drift); s1('uW', blowT); s1('uH', H); s1('uTau', ta); s1('uTT', c.T); s1('uTb', c.tb); s1('uC', c.c); s1('uN', view && view.n || count1); s1('uHol', c.hol); if (P.u.uVP) gl.uniformMatrix4fv(P.u.uVP, false, vp); return { s3, s1 }; };
    const go = m => { gl.bindVertexArray(m.a); gl.drawElements(gl.TRIANGLES, m.n, m.short ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT, 0); };
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); let q = common(S); q.s3('uR', R); q.s3('uU', U); q.s3('uF', F); gl.uniform2f(S.u.uTan, tx, ty); q.s1('uCloud', c.cloud); gl.bindVertexArray(quad.a); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
    q = common(O); const at = (x, y, z, s) => gl.uniform4f(O.u.uAt, x, y, z, s);
    gl.uniform4f(O.u.uCast, 0, 40, .01, .01);
    q.s1('uGloss', 0); q.s1('uMat', 2); at(-26, -.2, -42, 1.55); go(things.head); at(0, 0, 0, 1); go(things.head);
    q.s1('uMat', 1); go(things.sand);
    q = common(W); q.s3('uDeep', c.deep); q.s3('uAqua', c.aqua); q.s3('uSand', hex('#C9AF8B')); go(sea);
    if (H > .05) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); q = common(Mi); q.s1('uPx', h / ty); gl.bindVertexArray(mist.a); gl.drawArrays(gl.POINTS, 0, ND); gl.depthMask(true); gl.disable(gl.BLEND); }
    if (c.rain > .05) { gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); q = common(Rn); q.s1('uAsp', asp); q.s1('uAmt', c.rain); gl.bindVertexArray(quad2.a); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  }
  let raf = 0, last = 0, t0 = 0, slow = 0, count = 0;
  const loop = ms => {
    raf = requestAnimationFrame(loop); if (ms - last < 30) return; const dt = Math.min(.1, (ms - last) / 1000); last = ms;
    const k = 1 - Math.exp(-dt * 5); for (const x in goal) now[x] = ease(now[x], goal[x], k); t0 += dt; if (tau === null) tau = START;
    tau += dt * .88; if (tau > now.T - FOLLOW) { tau -= now.T; count1++; }   // near enough to real speed
    blowT += dt * (now.blow < 0 ? -1 : 1) * (.35 + .9 * Math.abs(now.blow)); drift += dt * (now.blow * 14 + .8); bolt = now.storm > .5 ? Math.pow(Math.max(0, Math.sin(t0 * .37)), 220) : 0; draw(t0);
    if (++count > 12) { slow = slow * .92 + (dt > .042 ? .08 : 0); if (slow > .5 && scaleK > .45) { scaleK = Math.max(.45, scaleK * .82); slow = 0; count = 0; learnt(scaleK); } }   // a slower phone gets a softer picture, not a jerky one
  };
  return {
    set(o, calm) { goal = pack(o); if (!now || !raf) { now = { ...goal }; tau = null; draw(t0 || 2, calm ? { sec: 1 } : undefined); } },   // calm: no movement wanted, so show it mid-crash
    start() { if (!raf && now) { last = performance.now(); raf = requestAnimationFrame(loop); } }, stop() { cancelAnimationFrame(raf); raf = 0; }, cut() { if (goal) { now = { ...goal }; tau = START + .5; } },   // cut: a new day, with a wave on its way in
    still(o, t, view) { now = pack(o); draw(t, view); }, frame(f, part = 1) { horizon = f; shown = part; }, get running() { return !!raf; }
  };
}

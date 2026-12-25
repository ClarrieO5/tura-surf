// The 3D surf scene, drawn with plain WebGL2. You are sitting out the back, looking along the beach at the next wave.
// Everything is to scale: your eyes are about 75 cm above the water and the wave is the forecast height, so big days tower over you.
// Waves arrive one after another. Each one stands up, throws over, peels past and lifts you as it rolls through, with the
// barrel slowed down like a surf film. Wind decides whether it breaks clean and hollow or crumbles, and which way the spray goes.
const GL_NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
uniform highp sampler2D uNz;
float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return texture(uNz,(i+f+.5)*.00390625).r;}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
float fb2(vec2 p){float a=.55,s=0.;for(int i=0;i<2;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.6;}return s+.05;}
`;
const GL_SHORE = `float shore(float z){return -.78-.15*sin(z*1.1)+.42*smoothstep(.7,2.6,z);}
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
const GL_WAVE = GL_SHORE + `uniform float uH,uT,uTau,uTT,uTb,uN,uHol,uChop,uBlow,uW;
// uTau = seconds since the main wave began to break, uTT = seconds between waves, uTb = seconds a break takes
float big(float n){return 1.-.18*fract(n*.618034+.3);}   // sets: the forecast height is the bigger waves
float hz(float z){return mix(.45,1.,smoothstep(2.9,1.3,z))*mix(1.,.62,smoothstep(-6.,-26.,z));}
float lag(float z,float n){return 2.6*(1.-exp(min(z-2.2,0.)/4.6))+.13*sin(z*1.3+n*2.1)*smoothstep(.6,-1.,z);}   // it breaks far off first, then peels towards you
float toe(float s){return .95-.6*s;}
float crest(float s){return toe(s)+mix(1.45,.55,smoothstep(.7,1.5,s/uTb))*uH*1.12;}
float amp(float s,float z,float n){return uH*hz(z)*big(n)*mix(.44,1.,smoothstep(-7.,-.3,s))*mix(1.,.40*mix(.5,1.,smoothstep(2.4,-.4,z)),smoothstep(.9,1.8,s/uTb))*smoothstep(-.32,.6,crest(s)-shore(z));}
float hump(float x,float s){float d=(x-crest(s))/(uH*1.12+.02),g=smoothstep(-6.,-.4,s),b=smoothstep(.75,1.45,s/uTb);float w=d<0.?mix(mix(1.5,.58,g),.30,b):mix(mix(1.5,.95,g),1.3,b);float t=(d+1.75)/.75;return exp(-d*d/(w*w))-.13*g*(1.-b)*exp(-t*t);}
float sandh(float x,float z){float r=max(0.,shore(z)-x);return -.045+.115*r-.004*r*r+.010*sin(x*5.+z*3.)*clamp(r-.5,0.,1.);}
// how far the wash has run up the sand
float rush(float z){float y=0.;for(int k=0;k<2;k++){float n=uN-float(k),e=uTau+float(k)*uTT+lag(z,n)-(.95+.55*uH*1.12-shore(z)+.25)/.6;if(e>0.)y=max(y,(1.-exp(-e*1.7))*exp(-max(e-.7,0.)/2.4)*big(n));}return y*(.10+.62*uH);}
`;
// spray: some thrown up where the lip lands, some blown off the back of the crest
const MIST_V = HEAD + GL_WAVE + `in vec4 aR;uniform mat4 uVP;uniform float uPx;out float vA;
void main(){float z=mix(.6,-7.5,aR.x*aR.x),s=uTau+lag(z,uN),u=s/uTb,S=uH*1.12,A=uH*hz(z)*big(uN),f=fract(aR.w*7.31),k,sz;vec3 p;
if(aR.z<.48){float se=uTb*mix(.90,1.45,aR.y),e=s-se,li=.55+.65*f;k=e/li;float up=4.*k*(1.-k);p=vec3(toe(se)+.32*S-e*(.10+.45*aR.w)+(f-.5)*.30*S+uBlow*.35*k*k,A*(.05+up*(.12+.95*f*f)*mix(.45,1.,uHol)),z+(aR.w-.5)*.3*k);sz=mix(.005,.013,aR.w*aR.w)*(.7+.7*k);vA=k>0.&&k<1.?.95*(1.-k*k):0.;}
else if(aR.z<.78){k=fract(uT*mix(.5,.9,aR.y)+aR.w);float g=smoothstep(-.6,.15,u)*(1.-smoothstep(1.,1.5,u));p=vec3(toe(s)+(1.32-.30*smoothstep(.3,1.,u)*step(uBlow,0.))*S+uBlow*(.06+1.25*k*f),A*(1.+.16*k*aR.y+.05*f),z);sz=mix(.0035,.0085,f)*(.7+.7*k);vA=.85*g*smoothstep(.06,.45,abs(uBlow))*(1.-k)*smoothstep(0.,.1,k);}
else{k=fract(uT*mix(.9,1.6,aR.y)+aR.w);float a=amp(s,z,uN),up=4.*k*(1.-k);p=vec3(crest(s)-S*(.02+.36*aR.y)-.10*k,a*(.45+.95*up*f)+.012,z);sz=mix(.005,.014,f)*(.7+.6*k);vA=.45*smoothstep(1.05,1.5,u)*smoothstep(.02,.07,a)*(1.-k);}
gl_Position=uVP*vec4(p,1.);gl_PointSize=clamp(sz*uPx/gl_Position.w,1.,56.);vA*=smoothstep(.05,.22,uH);}`;
const MIST_F = HEAD + `in float vA;out vec4 o;uniform vec3 uHor;uniform float uLight;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);float a=vA*smoothstep(1.,.10,r);o=vec4(mix(uHor,vec3(1.),.72)*uLight*a,a);}`;
const SEA_V = HEAD + GL_WAVE + `in vec4 aB,aD,a1,a2,a3;uniform mat4 uVP;out vec3 vP,vN,vA,vZ;out vec4 vM;out vec2 vS;
float rest(float x,float z){float y=0.;for(int k=-1;k<=3;k++){if(k==0)continue;float n=uN+float(k),s=uTau-float(k)*uTT+lag(z,n);y+=amp(s,z,n)*hump(x,s);}
float f=smoothstep(.6,3.,x),q=smoothstep(-.1,.7,x-shore(z));return y+f*(.035*sin(x*1.1+z*.35+uT*.7)+.022*sin(x*.5-z*.8+uT*.5))+q*(.003+.036*uChop)*(sin(x*2.7+z*.9-uW*1.7)+.7*sin(x*3.9-z*1.5-uW*2.3+1.)+.6*sin(x*1.6+z*2.1-uW*1.4));}
// three stages of the break: pitching, throwing, landing. Crumbly waves skip the last two.
vec3 stage0(float s,float z){float u=s/uTb,a=smoothstep(-.25,.20,u),b=smoothstep(.12,.60,u),c=smoothstep(.50,1.,u),d=smoothstep(1.02,1.6,u);vec3 w=a*(1.-d)*vec3(1.-b,b*(1.-c)*uHol,b*c*uHol);w.x+=(1.-uHol)*a*b*.85*(1.-smoothstep(.45,1.15,u));return w*smoothstep(2.25,1.35,z);}
vec3 stage(float s,float z){return stage0(s,z)*(1.-aD.w);}
vec3 P(float z){float s=uTau+lag(z,uN),S=uH*1.12,X=toe(s),hx=X+aB.x+aB.z*S,A=amp(s,z,uN);vec3 w=stage(s,z);float W=w.x+w.y+w.z;vec2 k=w.x*a1.xy+w.y*a2.xy+w.z*a3.xy;
float bo=smoothstep(.95,1.5,s/uTb),lump=bo*A*hump(hx,s)*(.07*sin(hx*11.+z*3.+uT*2.6)*sin(z*5.3-hx*5.+uT*1.7)+.04*sin(z*8.+hx*9.-uT*3.1));float fl=aD.w>.5&&aB.z<2.?1.-smoothstep(-1.7,0.,aB.x)*dot(stage0(s,z),vec3(1.)):1.;float x=(1.-W)*hx+W*X+k.x*S,y=(1.-W)*A*hump(hx,s)*fl+lump+k.y*A+rest(x,z);float q=x-shore(z);y=max(y,q<0.?sandh(x,z)+.012+.0012*max(-z,0.):-.032-.30*smoothstep(.10,.75,q));return vec3(x,y,z);}
void main(){float z=aB.y,e=.02;vec3 p=P(z),dz=P(z-e)-p;float s=uTau+lag(z,uN),S=uH*1.12,hx=toe(s)+aB.x+aB.z*S,A=amp(s,z,uN);vec3 w=stage(s,z);float W=w.x+w.y+w.z,dh=aD.x+aD.y*S;
vec2 t=(1.-W)*dh*vec2(1.,A*(hump(hx+e,s)-hump(hx-e,s))/(2.*e))+(w.x*a1.zw+w.y*a2.zw+w.z*a3.zw)*vec2(S,A);t.y+=t.x*(rest(p.x+e,z)-rest(p.x-e,z))/(2.*e);
vec3 a=normalize(vec3(t+vec2(1e-6,0.),0.)),b=normalize(dz);vP=p;vA=a;vZ=b;vN=normalize(cross(b,a));vM=vec4(hx+aD.z*W*S,aB.w*W,max(p.y,0.)/max(uH*hz(z),.02),W);vS=vec2(s,aD.w);gl_Position=uVP*vec4(p,1.);}`;
const SEA_F = HEAD + GL_NOISE + GL_SKY + GL_WAVE + `in vec3 vP,vN,vA,vZ;in vec4 vM;in vec2 vS;out vec4 o;uniform vec3 uE,uDeep,uAqua,uSand;uniform float uLight,uFog;
float bil(vec2 p){float a=.55,s=0.;for(int i=0;i<3;i++){float n=vn(p)*2.-1.;s+=a*n*n;p=mat2(1.6,1.2,-1.2,1.6)*p*1.15+5.3;a*=.55;}return s;}
float lace(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),q=i+g;ivec2 t=ivec2(q)&255;a=min(a,length(g+.15+.7*vec2(texelFetch(uNz,t,0).r,texelFetch(uNz,(t+ivec2(31,57))&255,0).r)-f));}return a;}   // distance to the nearest bubble, for rounded holes in the foam
void main(){vec3 V=normalize(uE-vP);float dist=length(uE-vP);vec3 N=normalize(vN);if(dot(N,V)<0.)N=-N;
float sx=shore(vP.z),S=uH*1.12,u=vS.x/uTb,bk=smoothstep(-.10*S,.55*S,vP.x-crest(vS.x))*(1.-vM.w);float arc=(vM.x-toe(vS.x))/S;vec2 w=vec2(vM.x-uT*.02-.42*clamp(vS.x+.6,0.,4.)*vM.w*smoothstep(0.,1.2,arc)*smoothstep(4.,2.4,arc),vP.z*1.15);
float fn=fbm(vec2(w.x*3.4,vP.z*5.)-uT*.05),edge=sx-.36-rush(vP.z)-.09*(fn-.45);if(vP.x<edge)discard;
// smooth ripples that calm down with distance
float fade=1./(1.+dist*dist*.045);float e=.04;vec2 f1=w*3.6+vec2(uT*.30,uT*.12),f2=w*9.-vec2(uT*.45,uT*.35);
float n0=fb2(f1)+.22*vn(f2),nx=fb2(f1+vec2(e*3.6,0.))+.22*vn(f2+vec2(e*9.,0.)),nz=fb2(f1+vec2(0.,e*3.6))+.22*vn(f2+vec2(0.,e*9.));
float amp=(.050+.13*uChop)*(.10+.90*fade)*(1.+1.1*bk);N=normalize(N-(vA*(nx-n0)+vZ*(nz-n0))/e*amp);
float nv=max(dot(N,V),0.),fr=.03+.97*pow(1.-nv,5.);vec3 R=reflect(-V,N);R.y=abs(R.y);
float hgt=clamp(vM.z,0.,1.)*smoothstep(-.3,.4,vP.x-sx);float back=pow(max(dot(-V,uSun)*.5+.5,0.),2.);
// light glows through the thin top of the wave
float thin=smoothstep(.12,1.,hgt)*(.42+.42*vM.w)*smoothstep(.03,.2,uH)*(1.-.72*bk)*mix(.40,1.,smoothstep(.05,.7,vM.w));
vec3 body=mix(uDeep,uAqua,thin*(.60+.6*back))+uAqua*(.09+.12*n0)*(.6+.4*max(N.y,0.));body*=1.-.16*(1.-vM.w)*fb2(vec2(w.x*1.3,vP.z*7.));body+=mix(uAqua,vec3(.75,1.,.85),.45)*pow(thin,2.5)*(.05+.22*back*uGlow);
float sh=smoothstep(sx+.85,sx-.32,vP.x);body=mix(body,uSand*vec3(.70,.90,.84)*uLight,sh*.78);
vec3 c=mix(body,sky(R),fr*.82);vec3 Hh=normalize(uSun+V);float nh=max(dot(N,Hh),0.);c+=uSunC*uGlow*((smoothstep(.9955,.9990,nh)*1.3*(.35+.65*fade)*smoothstep(1.6,4.5,dist)+pow(nh,420.)*.30)*smoothstep(.42,.80,uGlow)+pow(nh,40.)*.20);
// foam: a thick white lip, streaks drawn up the face, the splash at the foot, lace over the wash
float fn2=fb2(vec2(w.x*9.,vP.z*10.)),st=vM.w>.01?fbm(vec2(w.x*1.5-uT*.12,vP.z*9.)):.5;
// the lip goes white as it throws
float pz=length(vec2(dFdx(vP.z),dFdy(vP.z)));st=mix(.5,st,smoothstep(.50,.12,pz*18.));float str1=vM.w>.01?.5+(vn(vec2(w.x*1.5,vP.z*21.))-.5)*.80*smoothstep(.50,.12,pz*21.)+(vn(vec2(w.x*3.2,vP.z*52.))-.5)*.45*smoothstep(.50,.12,pz*52.):.5;float foam=smoothstep(mix(.62,.50,vM.w),mix(.92,1.,vM.w),vM.y*(.92*smoothstep(.30,.85,vM.w))*smoothstep(.0,.55,u)+st*.46+fn2*.18+(str1-.5)*.62*vM.w-.12);
// a crumbling wave spills down from the top instead
float sp=(1.-uHol)*smoothstep(-.15,1.1,u)*(1.-smoothstep(1.3,1.8,u))*(1.-vS.y);foam=max(foam,smoothstep(1.02-sp*.95,1.14-sp*.95,hgt+.42*(fn-.45))*smoothstep(.02,.2,sp)*smoothstep(crest(vS.x)+.55*S,crest(vS.x)+.05*S,vP.x)*(.30+.70*smoothstep(.10,.52,lace(vec2(w.x*5.5+fn,vP.z*4.6+fn2*.6))+.34*(fn-.3)+.5*smoothstep(.5,1.3,uH))));
foam=max(foam,smoothstep(.56,.70,st)*smoothstep(.15,.6,hgt)*.34*vM.w);
// white water, then the lace it leaves behind, fading until the next wave
float m=0.;for(int k=0;k<2;k++){float n=uN-float(k),sk=uTau+float(k)*uTT+lag(vP.z,n),at=(.95+mix(.42,.02,smoothstep(1.,1.5,sk/uTb))*S-vP.x)/.6,e=sk-at+.35*(fn-.45);if(e>0.)m=max(m,(1.30*exp(-e/.8)+.66*exp(-e/3.6))*smoothstep(.55,.95,at/uTb)*smoothstep(.88,1.10,sk/uTb));}
m*=smoothstep(.02,.16,uH);if(m>.05){float lc=m>1.2?.9:lace(vec2(w.x*3.6+fn*.9,vP.z*3.0+fn2*.7))+.16*(fn2-.5);foam=max(foam,smoothstep(-.05,.11,lc-1.02+.92*m)*smoothstep(.05,.35,m)*.96);}
// the edge of the wash
float run=vP.x-edge;foam=max(foam,smoothstep(.085,.02,run+.03*(fn2-.5))*(.55+.42*smoothstep(.01,.12,rush(vP.z))));
if(uChop>.35)foam=max(foam,smoothstep(.35,1.,uChop)*smoothstep(1.,4.,vP.x)*smoothstep(.64,.74,fbm(vP.xz*vec2(1.2,2.)-vec2(uW*.25,0.)))*.85);
float cl=smoothstep(6.5,2.6,dist)*(1.-vM.w*smoothstep(.45,.8,hgt))*step(.02,foam);if(cl>.01){vec2 q=vec2(vP.x*1.05+.35*(fn-.5),vP.z+.35*(fn2-.5));float b1=lace(q*4.6),b2=lace(q*11.+3.7),n1=smoothstep(.34,.80,b1),n2=smoothstep(.30,.74,b2);foam*=mix(1.,clamp(n1*.80+n2*n1*.5+.16*n2,0.,1.)*.86,cl);}float white=foam*(1.-vM.w)*smoothstep(.6,1.1,m);vec3 Nf=normalize(N+vec3(fn2-.5,.30,fn-.5)*1.1);float crease=0.;
if(foam>.05){vec2 q=vec2(w.x+vP.y*.55+.10*fn,vP.z*1.12+.12*fn2)*mix(3.6,5.6,white);float b0=bil(q),bx=bil(q+vec2(.14,0.)),bz=bil(q+vec2(0.,.14));Nf=normalize(N+vec3(0.,.12,0.)+(vA*(b0-bx)+vZ*(b0-bz))*mix(1.2,4.4,white)*-1.);crease=smoothstep(.16,.0,b0)*white;}
float fl=max(dot(Nf,uSun)*.55+.45,0.);vec3 fc=mix(mix(uMid,uHor,.60),vec3(1.),.30+.72*fl)*uLight*(.88+.20*fn2)*(1.-.42*crease)*mix(1.,.70+.42*str1,vM.w)+uSunC*uGlow*.12*fl;c=mix(c,fc,foam);
c=mix(c,uHor,1.-exp(-max(dist-5.+3.*uFog,0.)*(.026+.16*uFog)));o=vec4(c,1.);}`;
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
function seaMesh() {   // a sheet with one fold in it that can stand up, throw and land
  const seg = [22, 14, 16, 24], key = K => { const o = [[0, 0]]; K.forEach(([a, b, c, d], q) => { for (let i = 1; i <= seg[q]; i++) { const t = i / seg[q], u = 1 - t; o.push([0, 1].map(k => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k])); } }); return o; };
  const K = [
    [[[0, 0], [.66, 0], [1.12, .30], [1.10, .80]], [[1.10, .80], [1.09, .92], [1.0, .96], [.88, .92]], [[.88, .92], [1.0, 1.05], [1.16, 1.06], [1.36, 1]], [[1.36, 1], [1.95, .92], [2.5, .12], [4, 0]]],
    [[[0, 0], [.62, -.02], [1.12, .26], [1.05, .68]], [[1.05, .68], [1.01, .85], [.84, .92], [.64, .69]], [[.64, .69], [.72, .99], [1.02, 1.05], [1.32, 1]], [[1.32, 1], [1.95, .92], [2.5, .12], [4, 0]]],
    [[[0, 0], [.55, -.03], [1.12, .14], [1.06, .52]], [[1.06, .52], [1.02, .88], [.52, .82], [.30, .05]], [[.30, .05], [.36, .88], [.86, 1.04], [1.34, .94]], [[1.34, .94], [1.95, .86], [2.5, .10], [4, 0]]]].map(key);
  const m = K[0].length, stops = [0, 1.22, 1.32, 1.45, 4], K0 = [0]; seg.forEach((n, q) => { for (let i = 1; i <= n; i++) K0.push(lerp(stops[q], stops[q + 1], q === 3 ? Math.pow(i / n, 1.25) : i / n)); });
  const tip = 36, top = 52; let arc = 0; const X = K[1].map((c, i) => { if (i) arc += Math.hypot(c[0] - K[1][i - 1][0], c[1] - K[1][i - 1][1]); return arc - K0[i]; }), ex = X.map((e, i) => i <= top ? e : X[top] * (m - 1 - i) / (m - 1 - top));
  const na = 46, near = 74, nb = 104, rows = [];   // offset, place along the wave, lip, three stages, stretch, flat
  for (let i = 0; i < na; i++) rows.push([-7 * Math.pow(1 - i / na, 1.2), 0, 0, [0, 0], [0, 0], [0, 0], 0, 1]);
  for (let i = 0; i < m; i++) rows.push([0, K0[i], Math.min(1, Math.exp(-Math.pow((i - tip) / 5, 2)) + .55 * Math.exp(-Math.pow((i - tip - 13) / 8, 2))), K[0][i], K[1][i], K[2][i], ex[i], i === 0 || i === m - 1 ? 1 : 0]);
  for (let i = 1; i <= nb; i++) rows.push([i <= near ? 8 * Math.pow(i / near, 1.15) : 8 + 62 * Math.pow((i - near) / (nb - near), 1.9), 4, 0, [4, 0], [4, 0], [4, 0], 0, 1]);
  const n = rows.length, d = (i, f) => { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); return (f(rows[b]) - f(rows[a])) / (b - a); }, v = [], idx = [], nz = 130;
  for (let j = 0; j <= nz; j++) { const z = 3 - .9 * (Math.exp(j / nz * 4.5) - 1); for (let i = 0; i < n; i++) { const r = rows[i]; v.push(r[0], z, r[1], r[2], d(i, q => q[0]), d(i, q => q[1]), r[6], r[7]); for (const k of [3, 4, 5]) v.push(r[k][0], r[k][1], d(i, q => q[k][0]), d(i, q => q[k][1])); } }
  for (let j = 0; j < nz; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + n; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  return { v, idx };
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
function sand() { return new Mesh().grid(110, 110, (u, w) => { const x = lerp(-15, 0, Math.pow(u, .55)), z = 3.2 - 62 * Math.pow(w, 2); return [x, sandY(x, z), z]; }, hex('#C6A98A')); }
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
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), tb = .45 + 1.1 * Math.sqrt(Math.max(face, .25)), wet = code >= 51 || mm >= .2;
  return {
    tb,                                                                    // seconds to break: big waves fall slower
    T: Math.max(period, 1.6 * tb + 3.3),                                   // seconds between waves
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
  const buf = (P, data, idx, layout) => { const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); const st = layout.reduce((s, l) => s + l[1], 0) * 4; let o = 0; for (const [n, k] of layout) { const l = gl.getAttribLocation(P.p, n); if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, st, o); } o += k * 4; } if (idx) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW); } return { a, n: idx ? idx.length : 3 }; };
  const nz = gl.createTexture(); { const d = new Float32Array(65536); for (let i = 0; i < 65536; i++) { const x = Math.sin((i % 256) * 12.9898 + (i >> 8) * 78.233) * 43758.5453; d[i] = x - Math.floor(x); } gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, nz); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, 256, 256, 0, gl.RED, gl.FLOAT, d); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }
  const L9 = [['aPos', 3], ['aNor', 3], ['aCol', 3]], ob = m => buf(O, m.v, m.idx, L9), sm = seaMesh();
  const quad = buf(S, [-1, -1, 3, -1, -1, 3], null, [['p', 2]]), quad2 = buf(Rn, [-1, -1, 3, -1, -1, 3], null, [['p', 2]]), sea = buf(W, sm.v, sm.idx, [['aB', 4], ['aD', 4], ['a1', 4], ['a2', 4], ['a3', 4]]);
  const things = { sand: ob(sand()), head: ob(headland()) }, mist = buf(Mi, Array.from({ length: 5600 }, (_, i) => RND(i, 9)), null, [['aR', 4]]);
  const look = m => { const l = LOOK[m]; return { top: hex(l.top), mid: hex(l.mid), hor: hex(l.hor), sunC: hex(l.sunC), deep: hex(l.deep), aqua: hex(l.aqua), glow: l.glow, cloud: l.cloud, light: l.light }; };
  /* how high the water is at the camera, the same sums as the shader */
  const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const water = (c, H, x, z, ta, n) => { let y = 0; for (let k = 0; k < 2; k++) { const s = ta - k * c.T, u = s / c.tb, S = H * 1.12, toe = .95 - .6 * s, cr = toe + lerp(1.45, .55, ss(.7, 1.5, u)) * S, g = ss(-6, -.4, s), b = ss(.75, 1.45, u), f = (n + k) * .618034 + .3;
    const A = H * lerp(.45, 1, ss(2.9, 1.3, z)) * (1 - .18 * (f - Math.floor(f))) * lerp(.44, 1, ss(-7, -.3, s)) * lerp(1, .40 * lerp(.5, 1, ss(2.4, -.4, z)), ss(.9, 1.8, u)), d = (x - cr) / (S + .02), w = d < 0 ? lerp(lerp(1.5, .58, g), .30, b) : lerp(lerp(1.5, .95, g), 1.3, b); y += A * Math.exp(-d * d / (w * w)); } return y; };
  let nowTau = 0, horizon = .53, tall = .55, shown = 1;
  /* you, sitting on a board: the swell lifts you as it goes under */
  const seat = (c, H, v) => { if (v && v.eye) return v; const ta = v && v.tau !== undefined ? v.tau * c.tb : tau === null ? c.tb * -.1 : tau, x = .98 + .14 * H, z = 2.55, y = .31 + .92 * water(c, H, x, z, ta, v && v.n !== undefined ? v.n : count1); nowTau = ta; return { eye: [x, y, z], at: [x - .50, y + (2 * horizon - 1) * 4.6 * tall, z - 4.6], fov: .74 }; };
  /* the sun: over the sea side first thing, round the north, down behind the land, and out of the way of the numbers in between */
  const place = c => { const d = Math.min(1, Math.max(0, c.day)), up = Math.sin(Math.PI * d), el = .035 + .62 * Math.pow(up, 1.15), side = d < .5 ? 1 : -1, x = side * (.05 + .55 * ss(.02, .30, up)); return [c.west ? -x : x, el, -.92]; };
  const ease = (a, b, k) => Array.isArray(a) ? a.map((x, i) => lerp(x, b[i], k)) : typeof a === 'number' ? lerp(a, b, k) : b;
  let now = null, goal = null, scaleK = Math.min(1, Math.max(.45, +scale || 1)), tau = null, count1 = 0, blowT = 0, drift = 0, bolt = 0;
  const pack = o => {
    const l = look(o.mood), q = seaState(o); if ((o.mood === 'dawn' || o.mood === 'dusk') && q.cloud > .6) { const g = look('cloud'); for (const k in l) l[k] = ease(l[k], g[k], .6); }   // a cloudy sunrise is mostly grey
    return { ...l, ...q, face: o.face, day: o.day, west: o.west ? 1 : 0 };
  };
  function draw(t, view) {
    const c = now, dpr = Math.min(maxDpr, globalThis.devicePixelRatio || 1) * scaleK, w = Math.max(2, Math.round(canvas.clientWidth * dpr)), h = Math.max(2, Math.round(canvas.clientHeight * dpr)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h); if (shown < 1) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, Math.floor(h * (1 - shown)), w, Math.ceil(h * shown) + 1); } else gl.disable(gl.SCISSOR_TEST); const asp = w / h, H = Math.min(1.75, c.face * .41); tall = Math.tan(.37) * (asp < 1.05 ? 1.05 / asp : 1); const v = seat(c, H, view);
    const F = norm(v.at.map((x, i) => x - v.eye[i])), R = norm(cross(F, [0, 1, 0])), U = cross(R, F), ty = Math.tan(v.fov / 2) * (asp < 1.05 ? 1.05 / asp : 1), tx = ty * asp, n = .05, f = 200, d = a => a[0] * v.eye[0] + a[1] * v.eye[1] + a[2] * v.eye[2];
    const vw = [R[0], U[0], -F[0], 0, R[1], U[1], -F[1], 0, R[2], U[2], -F[2], 0, -d(R), -d(U), d(F), 1], pr = [1 / tx, 0, 0, 0, 0, 1 / ty, 0, 0, 0, 0, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0], vp = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += pr[k * 4 + j] * vw[i * 4 + k]; vp[i * 4 + j] = s; }
    const sx = view && view.sun ? view.sun : place(c), sun = norm(sx);
    const ta = view && view.tau !== undefined ? view.tau * c.tb : tau === null ? c.tb * -.1 : tau;
    const common = P => { gl.useProgram(P.p); const s3 = (k, x) => P.u[k] && gl.uniform3fv(P.u[k], x), s1 = (k, x) => P.u[k] && gl.uniform1f(P.u[k], x); s3('uTop', c.top); s3('uMid', c.mid); s3('uHor', c.hor); s3('uSun', sun); s3('uSunC', c.sunC); s1('uGlow', c.glow); s3('uE', v.eye); s1('uT', t); s1('uLight', c.light * (1 + .30 * bolt)); s1('uFog', c.fog); s1('uBlow', c.blow); s1('uChop', c.chop); s1('uDrift', drift); s1('uW', blowT); s1('uH', H); s1('uTau', ta); s1('uTT', c.T); s1('uTb', c.tb); s1('uN', view && view.n || count1); s1('uHol', c.hol); if (P.u.uVP) gl.uniformMatrix4fv(P.u.uVP, false, vp); return { s3, s1 }; };
    const go = m => { gl.bindVertexArray(m.a); gl.drawElements(gl.TRIANGLES, m.n, m.short ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT, 0); };
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); let q = common(S); q.s3('uR', R); q.s3('uU', U); q.s3('uF', F); gl.uniform2f(S.u.uTan, tx, ty); q.s1('uCloud', c.cloud); gl.bindVertexArray(quad.a); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
    q = common(O); const at = (x, y, z, s) => gl.uniform4f(O.u.uAt, x, y, z, s);
    gl.uniform4f(O.u.uCast, 0, 40, .01, .01);
    q.s1('uGloss', 0); q.s1('uMat', 2); at(-26, -.2, -42, 1.55); go(things.head); at(0, 0, 0, 1); go(things.head);
    q.s1('uMat', 1); go(things.sand);
    q = common(W); q.s3('uDeep', c.deep); q.s3('uAqua', c.aqua); q.s3('uSand', hex('#C9AF8B')); go(sea);
    if (H > .05) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); q = common(Mi); q.s1('uPx', h / ty); gl.bindVertexArray(mist.a); gl.drawArrays(gl.POINTS, 0, 4200); gl.depthMask(true); gl.disable(gl.BLEND); }
    if (c.rain > .05) { gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); q = common(Rn); q.s1('uAsp', asp); q.s1('uAmt', c.rain); gl.bindVertexArray(quad2.a); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  }
  let raf = 0, last = 0, t0 = 0, slow = 0, count = 0;
  const loop = ms => {
    raf = requestAnimationFrame(loop); if (ms - last < 30) return; const dt = Math.min(.1, (ms - last) / 1000); last = ms;
    const k = 1 - Math.exp(-dt * 5); for (const x in goal) now[x] = ease(now[x], goal[x], k); t0 += dt; if (tau === null) tau = now.tb * -.1;
    { const u = tau / now.tb; tau += dt * (1 - .62 * Math.min(ss(-.75, -.30, u), 1 - ss(.42, .80, u)) + .60 * ss(.95, 1.6, u)); } if (tau > now.T - 3.1) { tau -= now.T; count1++; }   // the next wave takes over while neither is folding
    blowT += dt * (now.blow < 0 ? -1 : 1) * (.35 + .9 * Math.abs(now.blow)); drift += dt * (now.blow * 14 + .8); bolt = now.storm > .5 ? Math.pow(Math.max(0, Math.sin(t0 * .37)), 220) : 0; draw(t0);
    if (++count > 12) { slow = slow * .92 + (dt > .042 ? .08 : 0); if (slow > .5 && scaleK > .45) { scaleK = Math.max(.45, scaleK * .82); slow = 0; count = 0; learnt(scaleK); } }   // a slower phone gets a softer picture, not a jerky one
  };
  return {
    set(o) { goal = pack(o); if (!now || !raf) { now = { ...goal }; tau = null; draw(t0 || 2); } },
    start() { if (!raf && now) { last = performance.now(); raf = requestAnimationFrame(loop); } }, stop() { cancelAnimationFrame(raf); raf = 0; },
    still(o, t, view) { now = pack(o); draw(t, view); }, frame(f, part = 1) { horizon = f; shown = part; }, get running() { return !!raf; }
  };
}

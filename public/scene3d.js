// The 3D surf scene, drawn with plain WebGL2. Everything is to scale: the person is 1.7 m tall and the
// wave is the forecast height. The camera steps back as the waves get bigger.
// Waves arrive one after another, spaced by the forecast wave gap. Each one rises, breaks, turns to white water
// and washes up the sand. Wind decides whether it breaks clean and hollow or crumbles, and which way the spray goes.
const GL_NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
uniform mediump sampler2D uNz;
float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);vec4 h=texelFetch(uNz,ivec2(i)&255,0);vec2 m=mix(h.xz,h.yw,f.x);return mix(m.x,m.y,f.y);}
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
const SKY_F = HEAD + GL_NOISE + GL_SKY + `in vec2 v;out vec4 o;uniform vec3 uR,uU,uF;uniform vec2 uTan;uniform float uCloud,uT,uDrift,uFog,uCell,uLight;
float top(float x,float k){return mix(-.020,.12,uCloud)*k+mix(.13,.19,uCloud)*(vn(vec2(x*1.5+4.6*k,2.))*1.6-.50);}
// a bank of cloud: x says how far inside we are, y which side of its puff (1 lit, 0 shaded)
vec3 bank(vec2 a,float k,vec2 L){vec3 o=vec3(-1.,1.,1.);float front=9.;for(int row=0;row<4;row++){float w=(.088+.020*float(row))*k,id=floor(a.x/w);for(int i=-1;i<=1;i++){float n=id+float(i),h=h21(vec2(n,float(row)*7.+k*13.)),cx=(n+.5+.55*(h-.5))*w,rr=w*(.62+.50*h),e=top(cx,k)-float(row)*.046*k+.010*(h-.5),cy=e-rr*.62;
if(e<.004)continue;vec2 q=a-vec2(cx,cy);float d=rr-length(q);if(d>o.x&&front>8.)o.x=d;if(d>0.&&cy<front){front=cy;o.y=rr*.86-length(q-L*rr*.34);o.z=clamp(float(row)*.30+(h-.5)*.55+.12,0.,1.);}else if(d<=0.&&abs(q.x)<rr*.8&&q.y<0.&&front>8.){o=vec3(max(o.x,.02),1.,1.);}}}return o;}
float dots(){vec2 q=mat2(.7071,-.7071,.7071,.7071)*gl_FragCoord.xy/uCell;return length(fract(q)-.5)*1.42;}
float on(float t,float h){float w=.9/uCell*1.42;return smoothstep(h-w,h+w,t*1.12-.06);}
float cutout(float b){float w=fwidth(b)*.8+1e-5;return smoothstep(-w,w,b);}
void main(){vec3 d=normalize(uF+uR*v.x*uTan.x+uU*v.y*uTan.y);float y=max(d.y,0.),s=max(dot(d,uSun),0.),h=dots();
float g=clamp(pow(y/.46,.72),0.,.999)*5.;vec3 C[6];C[0]=uHor;C[1]=mix(uHor,uMid,.42);C[2]=mix(uHor,uMid,.80);C[3]=mix(uMid,uTop,.22);C[4]=mix(uMid,uTop,.62);C[5]=uTop;
int i=int(floor(g));vec3 c=mix(C[i],C[i+1],on(smoothstep(.45,1.,fract(g)),h));
// beams, then the sun as flat rings of paint
vec3 sx=normalize(cross(uSun,vec3(0,1,0))),sy=cross(sx,uSun);vec2 an=vec2(dot(d,sx),dot(d,sy));float r=length(an),th=atan(an.y,an.x);
float beam=smoothstep(.0,.05,abs(fract(th*2.5465+uDrift*.004)-.5)-.25);vec3 hot=mix(uSunC,vec3(1.,.97,.86),.55);
c=mix(c,mix(c,uSunC,.55),on(beam*uGlow*smoothstep(1.0,.10,r)*step(0.,dot(d,uSun))*.62,h));
float w=fwidth(r)*.8+1e-5,sunny=smoothstep(.25,.7,uGlow);if(dot(d,uSun)>0.){c=mix(c,mix(mix(uHor,uSunC,.5),vec3(.89,.44,.23),.80*sunny),smoothstep(.118+w,.118-w,r)*mix(.0,1.,sunny));c=mix(c,mix(mix(uHor,uSunC,.6),vec3(.97,.72,.26),.80*sunny),smoothstep(.094+w,.094-w,r)*mix(.0,1.,sunny));c=mix(c,hot,smoothstep(.068+w,.068-w,r)*smoothstep(.12,.42,uGlow));}
// thin high cloud, brushed on
if(d.y>.02){vec2 q=d.xz/(d.y+.16);float n=fbm(q*vec2(.45,2.1)+vec2(uDrift*.010,0.));c=mix(c,mix(c,mix(uHor,vec3(1.),.25),.34),cutout(n-mix(.66,.50,uCloud))*smoothstep(.03,.14,d.y));}
// two layers of cumulus, lit from the sun's side
for(int k=0;k<2;k++){float q=k==0?1.15:.72;vec2 a=vec2(atan(d.x,-d.z)-uDrift*(k==0?.0010:.0020)+float(k)*2.3,y);vec2 L=normalize(vec2(atan(uSun.x,-uSun.z)-atan(d.x,-d.z),max(uSun.y-a.y,0.)+.16));vec3 b=bank(a,q,L);if(b.x>-.02){
vec3 lt=mix(uHor,vec3(1.,.985,.93),mix(.34,.80,min(uGlow,1.))),dk=mix(uHor,uMid,.44);if(k==0){lt=mix(lt,mix(uHor,uMid,.30),.62);dk=mix(uHor,uMid,.48);}
float aw=fwidth(a.x)*.9+1e-5;vec3 cc=mix(dk,mix(mix(lt,dk,.40),lt,smoothstep(.0,.75,b.z)),smoothstep(-aw,aw,b.y));cc=mix(cc,uHor,on(smoothstep(.080,.0,a.y),h));c=mix(c,cc,smoothstep(-.0012,.0012,b.x));}}
c=mix(c,uHor,uFog*smoothstep(.45,.0,d.y)*.92);o=vec4(c*mix(1.,uLight,.35),1.);}`;
const GL_WAVE = GL_SHORE + `uniform float uH,uT,uTau,uTT,uTb,uN,uHol,uChop,uBlow,uW;
// uTau = seconds since the main wave began to break, uTT = seconds between waves, uTb = seconds a break takes
float hn(float n){return fract(sin(n*12.9898+4.1)*43758.5453);}
float big(float n){return 1.-.22*hn(n);}   // sets: the forecast height is the bigger waves
float hz(float z){return mix(.45,1.,smoothstep(2.9,1.3,z))*mix(1.,.62,smoothstep(-6.,-26.,z));}
float lag(float z,float n){return 2.6*(1.-exp(min(z-.9,0.)/4.6))+.13*sin(z*1.3+n*2.1)*smoothstep(.6,-1.,z);}   // it breaks far off first, then peels towards you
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
if(aR.z<.48){float se=uTb*mix(.90,1.45,aR.y),e=s-se,li=.55+.65*f;k=e/li;float up=4.*k*(1.-k);p=vec3(toe(se)+.32*S-e*(.10+.45*aR.w)+(f-.5)*.30*S+uBlow*.35*k*k,A*(.05+up*(.12+.95*f*f)*mix(.45,1.,uHol)),z+(aR.w-.5)*.3*k);sz=mix(.006,.020,aR.w*aR.w)*(.7+.9*k);vA=k>0.&&k<1.?.95*(1.-k*k):0.;}
else if(aR.z<.78){k=fract(uT*mix(.5,.9,aR.y)+aR.w);float g=smoothstep(-.6,.15,u)*(1.-smoothstep(1.,1.5,u));p=vec3(toe(s)+(1.32-.30*smoothstep(.3,1.,u)*step(uBlow,0.))*S+uBlow*(.06+1.25*k*f),A*(1.+.16*k*aR.y+.05*f),z);sz=mix(.025,.085,f)*(.4+1.5*k);vA=.30*g*smoothstep(.08,.55,abs(uBlow))*(1.-k)*smoothstep(0.,.1,k);}
else{k=fract(uT*mix(.9,1.6,aR.y)+aR.w);float a=amp(s,z,uN),up=4.*k*(1.-k);p=vec3(crest(s)-S*(.02+.36*aR.y)-.10*k,a*(.45+.95*up*f)+.012,z);sz=mix(.005,.014,f)*(.7+.6*k);vA=.45*smoothstep(1.05,1.5,u)*smoothstep(.02,.07,a)*(1.-k);}
gl_Position=uVP*vec4(p,1.);gl_PointSize=clamp(sz*uPx/gl_Position.w,1.,56.);vA*=smoothstep(.05,.22,uH);}`;
const MIST_F = HEAD + `in float vA;out vec4 o;uniform vec3 uHor;uniform float uLight;void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q),w=fwidth(r)*.8;float a=step(.12,vA)*smoothstep(clamp(vA*1.6,.25,.92)+w,clamp(vA*1.6,.25,.92)-w,r);o=vec4(mix(uHor,vec3(1.,.985,.94),.82)*uLight*a,a);}`;
const SEA_V = HEAD + GL_WAVE + `in vec4 aB,aD,a1,a2,a3;uniform mat4 uVP;out vec3 vP,vN,vA,vZ;out vec4 vM;out vec2 vS;
float rest(float x,float z){float y=0.;for(int k=-1;k<=3;k++){if(k==0)continue;float n=uN+float(k),s=uTau-float(k)*uTT+lag(z,n);y+=amp(s,z,n)*hump(x,s);}
float f=smoothstep(.6,3.,x),q=smoothstep(-.1,.7,x-shore(z));return y+f*(.035*sin(x*1.1+z*.35+uT*.7)+.022*sin(x*.5-z*.8+uT*.5))+q*(.003+.036*uChop)*(sin(x*2.7+z*.9-uW*1.7)+.7*sin(x*3.9-z*1.5-uW*2.3+1.)+.6*sin(x*1.6+z*2.1-uW*1.4));}
// three stages of the break: pitching, throwing, landing. Crumbly waves skip the last two.
vec3 stage(float s,float z){float u=s/uTb,a=smoothstep(-.25,.20,u),b=smoothstep(.12,.60,u),c=smoothstep(.50,1.,u),d=smoothstep(1.02,1.6,u);vec3 w=a*(1.-d)*vec3(1.-b,b*(1.-c)*uHol,b*c*uHol);w.x+=(1.-uHol)*a*b*.85*(1.-smoothstep(.45,1.15,u));return w*smoothstep(3.,2.2,z)*(1.-aD.w);}
vec3 P(float z){float s=uTau+lag(z,uN),S=uH*1.12,X=toe(s),hx=X+aB.x+aB.z*S,A=amp(s,z,uN);vec3 w=stage(s,z);float W=w.x+w.y+w.z;vec2 k=w.x*a1.xy+w.y*a2.xy+w.z*a3.xy;
float bo=smoothstep(.95,1.5,s/uTb),lump=bo*A*hump(hx,s)*(.07*sin(hx*11.+z*3.+uT*2.6)*sin(z*5.3-hx*5.+uT*1.7)+.04*sin(z*8.+hx*9.-uT*3.1));float x=(1.-W)*hx+W*X+k.x*S,y=(1.-W)*A*hump(hx,s)+lump+k.y*A+rest(x,z);float q=x-shore(z);y=max(y,q<0.?sandh(x,z)+.012+.0012*max(-z,0.):-.032-.30*smoothstep(.10,.75,q));return vec3(x,y,z);}
void main(){float z=aB.y,e=.02;vec3 p=P(z),dz=P(z-e)-p;float s=uTau+lag(z,uN),S=uH*1.12,hx=toe(s)+aB.x+aB.z*S,A=amp(s,z,uN);vec3 w=stage(s,z);float W=w.x+w.y+w.z,dh=aD.x+aD.y*S;
vec2 t=(1.-W)*dh*vec2(1.,A*(hump(hx+e,s)-hump(hx-e,s))/(2.*e))+(w.x*a1.zw+w.y*a2.zw+w.z*a3.zw)*vec2(S,A);t.y+=t.x*(rest(p.x+e,z)-rest(p.x-e,z))/(2.*e);
vec3 a=normalize(vec3(t+vec2(1e-6,0.),0.)),b=normalize(dz);vP=p;vA=a;vZ=b;vN=normalize(cross(b,a));vM=vec4(hx+aD.z*W*S,aB.w*W,max(p.y,0.)/max(uH*hz(z),.02),W);vS=vec2(s,aD.w);gl_Position=uVP*vec4(p,1.);}`;
const SEA_F = HEAD + GL_NOISE + GL_SKY + GL_WAVE + `in vec3 vP,vN,vA,vZ;in vec4 vM;in vec2 vS;out vec4 o;uniform vec3 uE,uDeep,uAqua,uSand;uniform float uLight,uFog;
float bil(vec2 p){float a=.55,s=0.;for(int i=0;i<3;i++){float n=vn(p)*2.-1.;s+=a*n*n;p=mat2(1.6,1.2,-1.2,1.6)*p*1.15+5.3;a*=.55;}return s;}
float lace(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);a=min(a,length(g+.15+.7*texelFetch(uNz,ivec2(i+g)&255,0).xw-f));}return a;}   // distance to the nearest bubble, for rounded holes in the foam
void main(){vec3 V=normalize(uE-vP);float dist=length(uE-vP);vec3 N=normalize(vN);if(dot(N,V)<0.)N=-N;
vec2 w=vec2(vM.x-uT*.02,vP.z*1.15);float sx=shore(vP.z),S=uH*1.12,u=vS.x/uTb;
float fn=fbm(vec2(w.x*3.4,vP.z*5.)-uT*.05),edge=sx-.36-rush(vP.z)-.09*(fn-.45);if(vP.x<edge)discard;
// smooth ripples that calm down with distance
float fade=1./(1.+dist*dist*.045);float e=.04;vec2 f1=w*3.6+vec2(uT*.30,uT*.12),f2=w*9.-vec2(uT*.45,uT*.35);
float n0=fb2(f1)+.22*vn(f2),nx=fb2(f1+vec2(e*3.6,0.))+.22*vn(f2+vec2(e*9.,0.)),nz=fb2(f1+vec2(0.,e*3.6))+.22*vn(f2+vec2(0.,e*9.));
float amp=(.046+.12*uChop)*(.10+.90*fade);N=normalize(N-(vA*(nx-n0)+vZ*(nz-n0))/e*amp);
float nv=max(dot(N,V),0.),fr=.03+.97*pow(1.-nv,5.);vec3 R=reflect(-V,N);R.y=abs(R.y);
float hgt=clamp(vM.z,0.,1.)*smoothstep(-.3,.4,vP.x-sx);float back=pow(max(dot(-V,uSun)*.5+.5,0.),2.);
// light glows through the thin top of the wave
float thin=smoothstep(.12,1.,hgt)*(.42+.42*vM.w)*smoothstep(.03,.2,uH);
vec3 body=mix(uDeep,uAqua,thin*(.60+.6*back))+uAqua*(.09+.12*n0)*(.6+.4*max(N.y,0.));body+=mix(uAqua,vec3(.75,1.,.85),.45)*pow(thin,2.5)*(.05+.22*back*uGlow);
float sh=smoothstep(sx+.85,sx-.32,vP.x);body=mix(body,uSand*vec3(.70,.90,.84)*uLight,sh*.78);
vec3 c=mix(body,sky(R),fr*.82);vec3 Hh=normalize(uSun+V);float nh=max(dot(N,Hh),0.);c+=uSunC*uGlow*(smoothstep(.9955,.9990,nh)*1.3*(.35+.65*fade)+pow(nh,40.)*.20);
// foam: a thick white lip, streaks drawn up the face, the splash at the foot, lace over the wash
float fn2=fb2(vec2(w.x*9.,vP.z*10.)),st=vM.w>.01?fbm(vec2(w.x*1.5-uT*.12,vP.z*9.)):.5;
// the lip goes white as it throws
float foam=smoothstep(.66,.86,vM.y*(.92*smoothstep(.30,.85,vM.w))*smoothstep(.0,.55,u)+st*.50+fn2*.22-.13);
// a crumbling wave spills down from the top instead
float sp=(1.-uHol)*smoothstep(-.15,1.1,u)*(1.-smoothstep(1.3,1.8,u))*(1.-vS.y);foam=max(foam,smoothstep(1.02-sp*.95,1.14-sp*.95,hgt+.42*(fn-.45))*smoothstep(.02,.2,sp)*smoothstep(crest(vS.x)+.55*S,crest(vS.x)+.05*S,vP.x));
foam=max(foam,smoothstep(.56,.70,st)*smoothstep(.15,.6,hgt)*.34*vM.w);
// white water, then the lace it leaves behind, fading until the next wave
float m=0.;for(int k=0;k<2;k++){float n=uN-float(k),sk=uTau+float(k)*uTT+lag(vP.z,n),at=(.95+mix(.42,.02,smoothstep(1.,1.5,sk/uTb))*S-vP.x)/.6,e=sk-at+.35*(fn-.45);if(e>0.)m=max(m,(1.30*exp(-e/.8)+.66*exp(-e/3.6))*smoothstep(.55,.95,at/uTb)*smoothstep(.88,1.10,sk/uTb));}
m*=smoothstep(.02,.16,uH);if(m>.05){float lc=m>1.2?.9:lace(vec2(w.x*3.6+fn*.9,vP.z*3.0+fn2*.7))+.16*(fn2-.5);foam=max(foam,smoothstep(-.05,.11,lc-1.02+.92*m)*smoothstep(.05,.35,m)*.96);}
// the edge of the wash
float run=vP.x-edge;foam=max(foam,smoothstep(.085,.02,run+.03*(fn2-.5))*(.55+.42*smoothstep(.01,.12,rush(vP.z))));
if(uChop>.35)foam=max(foam,smoothstep(.35,1.,uChop)*smoothstep(1.,4.,vP.x)*smoothstep(.64,.74,fbm(vP.xz*vec2(1.2,2.)-vec2(uW*.25,0.)))*.85);
float white=foam*(1.-vM.w)*smoothstep(.6,1.1,m);vec3 Nf=normalize(N+vec3(fn2-.5,.30,fn-.5)*1.1);float crease=0.;
if(foam>.05){vec2 q=vec2(w.x+vP.y*.55+.10*fn,vP.z*1.12+.12*fn2)*mix(3.6,5.6,white);float b0=bil(q),bx=bil(q+vec2(.14,0.)),bz=bil(q+vec2(0.,.14));Nf=normalize(N+vec3(0.,.12,0.)+(vA*(b0-bx)+vZ*(b0-bz))*mix(1.2,4.4,white)*-1.);crease=smoothstep(.16,.0,b0)*white;}
float fl=max(dot(Nf,uSun)*.55+.45,0.);const vec3 LU=vec3(.30,.59,.11);
vec3 t0=uDeep*uLight,t1=mix(uDeep,uAqua,.40)*uLight,t2=mix(uDeep,uAqua,.80)*uLight,t3=mix(uAqua,vec3(.80,1.,.88),.36)*uLight,t4=mix(uSunC,vec3(1.),.62);
float l0=dot(t0,LU),l=(dot(c,LU)-l0)/(dot(t3,LU)-l0);l+=.34*(st-.5)*smoothstep(.08,.35,hgt)*(1.-sh)+.10*(n0-.5)*fade;
float lw=clamp(fwidth(l),.004,.25)*.7;vec3 k=mix(t0,t1,smoothstep(.20-lw,.20+lw,l));k=mix(k,t2,smoothstep(.50-lw,.50+lw,l));k=mix(k,t3,smoothstep(.86-lw,.86+lw,l));k=mix(k,t4,smoothstep(1.75-lw,1.75+lw,l)*step(.3,uGlow));
float q=sh+.10*(n0-.5)+.06*(fn-.5),qf=clamp(fwidth(q),.003,.2)*.7;vec3 w1=mix(uAqua,vec3(.86,1.,.90),.26)*uLight,w2=mix(mix(uAqua,vec3(.92,1.,.90),.50),uSand,.40)*uLight;
k=mix(k,mix(k,w1,.80),smoothstep(.20-qf,.20+qf,q));k=mix(k,mix(w1,w2,.60),smoothstep(.52-qf,.52+qf,q));k=mix(k,mix(w2,w2*1.07,smoothstep(.50,.53,n0)),smoothstep(.84-qf,.84+qf,q));
float fw=clamp(fwidth(foam),.01,.3)*.7,fr2=foam+(.34*(st-.5)+.16*(fn2-.5))*smoothstep(.95,.4,foam)-.85*(1.-smoothstep(.02,.62,u+.55*(st-.5)))*smoothstep(.05,.4,vM.w)*(1.-vS.y),fo=smoothstep(.46-fw,.46+fw,fr2),lit=fl+.30*(fn2-.5)-.34*crease;float qw=clamp(fwidth(lit),.01,.3)*.7;
vec3 hi=mix(uHor,vec3(1.,.985,.94),mix(.62,.90,min(uGlow,1.)))*uLight,lo=mix(mix(uAqua,uHor,.40),vec3(.90,.92,.86),.46)*uLight;vec3 fc=mix(lo,hi,smoothstep(.40-qw,.40+qw,lit));fc=mix(fc,mix(lo,uDeep,.30),smoothstep(.30+qw,.30-qw,lit)*.8);
k=mix(k,fc,fo);float far=1.-exp(-max(dist-5.+3.*uFog,0.)*(.026+.16*uFog));k=mix(k,uHor,floor(far*6.+.5)/6.);
float solid=step(.5,fo)*step(.62,max(m,vM.w*20.))*step(dist,16.);o=vec4(k,solid>.5?.36:.50);}`;
const OBJ_V = HEAD + `in vec3 aPos,aNor,aCol;uniform mat4 uVP;uniform vec4 uAt;uniform float uMat,uT,uBlow;out vec3 vP,vN,vC;void main(){vec3 q=aPos;if(uMat>3.5){float t=length(aNor)-1.,g=abs(uBlow);q.x+=t*(uBlow*.16+(.012+.05*g)*sin(uT*(1.6+3.*g)+aPos.x*2.1+aPos.z*1.3));q.y-=t*g*.05;}else if(uMat>2.5)q.y+=q.x*q.x*(.35+.55*sin(uT*5.+uAt.x*7.));vP=q*uAt.w+uAt.xyz;vN=aNor;vC=aCol;gl_Position=uVP*vec4(vP,1.);}`;
const OBJ_F = HEAD + GL_NOISE + GL_SKY + `in vec3 vP,vN,vC;out vec4 o;float ct(float a,float x){float w=clamp(fwidth(x),.002,.3)*.7;return smoothstep(a-w,a+w,x);}
uniform vec3 uE;uniform float uLight,uMat,uGloss,uFog;uniform vec4 uCast;
void main(){vec3 N=normalize(vN),V=normalize(uE-vP);if(dot(N,V)<0.&&(uMat<.5||uMat>2.5))N=-N;vec3 col=vC;float gloss=uGloss,wrap=.55;
float key=.70,sha=0.;
if(uMat>1.5&&uMat<2.5){float up=smoothstep(.50,.80,N.y+.20*(vn(vP.xz*.9)-.5));float b=vP.y*1.35+.35*vn(vP.xz*.5)+.08*vP.x,str=vn(vec2(b*2.1,7.));vec3 rock=mix(vec3(.62,.29,.18),vec3(.84,.45,.26),ct(.40,str));rock=mix(rock,vec3(.96,.68,.42),ct(.66,str));rock=mix(rock,rock*.68,ct(.62,vn(vec2(vP.x*2.3+vP.z*.6,vP.y*.45+3.))));
bool green=vC.b>.9?up>.5:true;float gn=vC.b>.9?vn(vP.xz*1.3):vC.g*1.5;col=green?mix(vec3(.13,.31,.20),vec3(.42,.58,.28),ct(.52,gn)):rock;key=green?.80:.88;}
else if(uMat>.5&&uMat<1.5){float n=fbm(vP.xz*5.),n2=vn(vP.xz*46.);float wet=ct(.5,smoothstep(.17,.03,vP.y+.05*(n-.5)));col=vC*mix(.90,1.03,ct(.47,fbm(vP.xz*vec2(1.6,3.2))));col=mix(col,col*.62,ct(.86,n2)*.55);col=mix(col,vC*vec3(.80,.73,.66),wet);
vec2 s=vP.xz-uCast.xy;vec2 dir=normalize(-uSun.xz);float al=dot(s,dir),ac=dot(s,vec2(-dir.y,dir.x));sha=ct(.45,1.-length(vec2((al-uCast.z*.5)/(uCast.z*.62),ac/(uCast.w))));}
else if(uMat<.5){vec3 q=floor(vC*7.+.5);key=.03+.24*fract(dot(q,vec3(.377,.619,.834)));}
else if(uMat>2.5&&uMat<3.5){o=vec4(vec3(.043,.137,.125),1.);return;}
float nd=dot(N,uSun),lit=nd*.8+.35*N.y+.10*dot(N,V);if(uMat<.5){lit=dot(N,vec3(-.46,.66,.59));float blue=step(col.r+.08,col.b)*step(col.g,.45);col=mix(pow(col,vec3(.88))*vec3(.98,.95,.92),col*vec3(1.2,1.55,1.45)+vec3(.02,.07,.09),blue);}else if(uMat>1.5&&uMat<2.5)lit=max(lit,dot(N,vec3(.62,.50,.60))*.55);vec3 cool=mix(uMid,vec3(.30,.42,.46),.5),warm=mix(vec3(1.),uSunC,.35*min(uGlow,1.));
float a=uMat<.5?ct(.22,lit):uMat>3.5?1.:uMat>1.5?ct(.16,lit):ct(.30,lit);vec3 c=mix(col*mix(vec3(.60),cool*1.25,.35),col*warm,a);if(uMat<.5){float rim=ct(.62,1.-abs(dot(N,V)))*step(-.05,nd+.25*N.y)*min(uGlow,1.);c=mix(c,mix(col,uSunC,.62),rim*.85);}c*=1.-.42*sha;c=c*mix(.82,1.04,min(uGlow,1.))*uLight;
float dist=length(uE-vP);float far=(1.-exp(-max(dist-5.+3.*uFog,0.)*((uMat>1.5&&uMat<2.5?.0105:.014)+.14*uFog)));c=mix(c,uHor,far);o=vec4(c,key);}`;
const RAIN_F = HEAD + GL_NOISE + `in vec2 v;out vec4 o;uniform float uT,uAsp,uAmt,uBlow;void main(){float a=0.;for(int i=0;i<4;i++){float k=float(i);if(k>1.+uAmt*2.5)break;vec2 p=vec2((v.x*uAsp+v.y*(uBlow*.55+.03))*(9.+k*6.),v.y*(1.2+k*.5)+uT*(2.6+k*.7));vec2 c=floor(p);float r=h21(c+k*17.);vec2 f=fract(p);a+=step(mix(.84,.50,uAmt),r)*smoothstep(.07,.0,abs(f.x-.5))*smoothstep(0.,.3,f.y)*smoothstep(.62,.3,f.y)*(.32-.06*k);}a=step(.10,a)*mix(.5,.75,uAmt);o=vec4(vec3(.90,.94,.86)*a,a);}`;
// the ink: a line wherever one thing meets another. Alpha says what each pixel is, and depth finds the folds.
const INK_F = HEAD + `uniform sampler2D uC,uD;uniform float uDpr;out vec4 o;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){ivec2 P=ivec2(gl_FragCoord.xy),S=textureSize(uC,0)-1;vec4 c=texelFetch(uC,P,0);float z=1.-texelFetch(uD,P,0).r,near=z;float R=uDpr*mix(.95,1.65,smoothstep(.0008,.012,z));if(c.a<.29)R*=.55;float e=0.,f=0.,ks[8],zs[8];
for(int i=0;i<8;i++){float a=float(i)*.7854+.39;ivec2 q=clamp(P+ivec2(round(vec2(cos(a),sin(a))*R)),ivec2(0),S);ks[i]=texelFetch(uC,q,0).a;zs[i]=1.-texelFetch(uD,q,0).r;e+=step(.011,abs(ks[i]-c.a));near=max(near,zs[i]);}
bool land=abs(c.a-.70)<.01;for(int i=0;i<4;i++){float d=abs(zs[i]+zs[i+4]-2.*z);if(!land&&d>.055*near+.00004)f+=2.;}
float k=max(smoothstep(.3,2.5,e),smoothstep(.6,3.1,f)*.95)*mix(.62,1.,smoothstep(.0008,.004,near));
c.rgb=mix(c.rgb,vec3(.043,.137,.125),k);c.rgb*=1.+.045*(h(floor(gl_FragCoord.xy/uDpr*1.4))-.5);o=vec4(c.rgb,1.);}`;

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
function sand() { return new Mesh().grid(110, 110, (u, w) => { const x = lerp(-15, 0, Math.pow(u, .55)), z = 3.2 - 62 * Math.pow(w, 2); return [x, sandY(x, z), z]; }, hex('#E9BE90')); }
function ball(m, c, r, col, nu = 9, nv = 6) { const dk = col.map(x => x * .55); return m.grid(nu, nv, (u, w) => { const a = u * 6.2832, b = w * 3.1416; return [c[0] + Math.sin(b) * Math.cos(a) * r[0], c[1] - Math.cos(b) * r[1], c[2] + Math.sin(b) * Math.sin(a) * r[2]]; }, (u, w) => dk.map((d, i) => lerp(d, col[i], S01(w * 1.25)))); }
function grass() {   // clumps of dune grass
  const m = new Mesh(), lo = hex('#5E6B35'), hi = hex('#D9D08A');
  for (let i = 0; i < 300; i++) { const z = -.6 - 14 * Math.pow(RND(i, 2), 1.4), x = -2.1 - (1.6 - z * .30) * RND(i, 1); if (duneY(x, z) < .09) continue; const y = sandY(x, z) - .02;
    for (let b = 0; b < 11; b++) { const a = RND(i * 11 + b, 3) * 6.2832, l = (.13 + .17 * RND(i * 11 + b, 4)), o = l * (.25 + .5 * RND(i * 11 + b, 5)), wd = .0075, cx = Math.cos(a), cz = Math.sin(a), n = norm([cx * .5, .8, cz * .5]), k = m.v.length / 9, t = .85 + .3 * RND(i, 6);
      for (const [q, w2] of [[0, 1], [.55, .8], [1, .1]]) for (const s of [-1, 1]) m.v.push(x + cx * (.02 + o * q * q) - cz * wd * w2 * s, y + l * q * (1 - .22 * q), z + cz * (.02 + o * q * q) + cx * wd * w2 * s, ...n.map(c => c * (1 + q * q)), ...lo.map((c, j) => lerp(c, hi[j], q) * t)); m.idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4, k + 4, k + 3, k + 5); } }
  return m;
}
function headland() {   // layered cliffs with a green top and a line of trees
  const m = new Mesh(), top = u => (5.9 + 1.1 * Math.sin(u * 9 + 1) + .5 * Math.sin(u * 23) + .22 * Math.sin(u * 61)) * Math.pow(Math.sin(Math.PI * Math.min(1, u * .98 + .02)), .45) * S01((1 - u) * 5.5 + .06) * (.75 + .35 * u);
  const f = (u, w) => { const x = lerp(-50, 17, u), H = top(u), k = S01(w / .62), nook = Math.pow(Math.abs(Math.sin(u * 37 + Math.sin(u * 11) * 2)), .7), ledge = .10 * Math.sin(k * 15 + u * 6) * (1 - k), back = Math.max(0, w - .5) * 22; return [x + .5 * Math.sin(w * 11 + u * 31) * (1 - k), -.35 + H * k + Math.max(0, w - .62) * (1.6 + 1.2 * Math.sin(u * 13)) , -61 - 2.4 * nook * (1 - .4 * k) - 1.6 * k - ledge * 4 - back]; };
  m.grid(230, 34, f, [1, 1, 1]);
  for (let i = 0; i < 120; i++) { const u = .05 + .86 * RND(i, 1), w = .62 + .30 * RND(i, 2), p = f(u, w), s = .30 + .42 * RND(i, 3); if (top(u) < 3) continue; ball(m, [p[0], p[1] + s * .45, p[2]], [s * 1.15, s * (.75 + .4 * RND(i, 4)), s], [.16 + .10 * RND(i, 5), .36 + .12 * RND(i, 6), .24], 8, 5); }
  return m;
}
function gull() { const m = new Mesh(), w = hex('#F7FBFA'), g = hex('#B9CBD1'), k = hex('#2B3A42'); ball(m, [0, 0, 0], [.09, .075, .30], w, 10, 8); for (const s of [-1, 1]) m.grid(12, 3, (u, q) => { const x = u, ch = .15 * (1 - .72 * u * u); const zz = -.06 + .16 * u * u + (q - .5) * ch * 1.9; return [s * x, .10 * Math.sin(u * 2.6) - .14 * u * u - zz * .55, zz]; }, (u) => u > .84 ? k : g.map((c, i) => lerp(w[i], c, .35 + .5 * u))); return m; }

/* ---------- looks ---------- */
const LOOK = {
  clear: { top: '#12504F', mid: '#3C9088', hor: '#F2E0B2', sunC: '#FFE6B0', glow: .85, deep: '#073F40', aqua: '#2DB8A4', cloud: .12, light: 1.02 },
  low: { top: '#4A2228', mid: '#C2583A', hor: '#F9C173', sunC: '#FFBE74', glow: 1.1, deep: '#143633', aqua: '#3E9C8B', cloud: .38, light: .94 },
  cloud: { top: '#1E4744', mid: '#5C857B', hor: '#D9DABB', sunC: '#F2EBD0', glow: .42, deep: '#0B3F3D', aqua: '#3FA595', cloud: .8, light: .95 },
  rain: { top: '#15302E', mid: '#3A5650', hor: '#93A291', sunC: '#D9DDC8', glow: .16, deep: '#0A2F2D', aqua: '#357F74', cloud: 1, light: .76 }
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
    cloud: wet ? 1 : code >= 45 ? .6 : [.04, .16, .42, .85][code] ?? .3, fog: code === 45 || code === 48 ? 1 : wet ? .06 + .10 * cl(mm / 6) : 0,
    rain: mm >= .2 ? cl(.12 + Math.sqrt(mm / 8)) : 0, storm: code >= 95 ? 1 : 0
  };
}

export function createScene(canvas, { maxDpr = 2, keep = false, scale = 1, learnt = () => { } } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power', preserveDrawingBuffer: keep }); if (!gl) return null;
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } if (u.uNz) { gl.useProgram(p); gl.uniform1i(u.uNz, 3); } return { p, u }; };
  { const N = 256, r = new Uint8Array(N * N), d = new Uint8Array(N * N * 4); let q = 7; for (let i = 0; i < r.length; i++) { q = Math.imul(q ^ q >>> 15, 2246822507) + 0x6D2B79F5 | 0; r[i] = (q ^ q >>> 13) >>> 8; }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let k = 0; k < 4; k++) d[(y * N + x) * 4 + k] = r[(y + (k >> 1)) % N * N + (x + (k & 1)) % N];
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, gl.NEAREST); gl.activeTexture(gl.TEXTURE0); }
  const S = prog(SKY_V, SKY_F), W = prog(SEA_V, SEA_F), O = prog(OBJ_V, OBJ_F), Rn = prog(SKY_V, RAIN_F), Mi = prog(MIST_V, MIST_F), Ik = prog(SKY_V, INK_F);
  const buf = (P, data, idx, layout) => { const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); const st = layout.reduce((s, l) => s + l[1], 0) * 4; let o = 0; for (const [n, k] of layout) { const l = gl.getAttribLocation(P.p, n); if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, st, o); } o += k * 4; } if (idx) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW); } return { a, n: idx ? idx.length : 3 }; };
  const L9 = [['aPos', 3], ['aNor', 3], ['aCol', 3]], ob = m => buf(O, m.v, m.idx, L9), sm = seaMesh();
  const quad = buf(S, [-1, -1, 3, -1, -1, 3], null, [['p', 2]]), quad2 = buf(Rn, [-1, -1, 3, -1, -1, 3], null, [['p', 2]]), sea = buf(W, sm.v, sm.idx, [['aB', 4], ['aD', 4], ['a1', 4], ['a2', 4], ['a3', 4]]);
  const things = { sand: ob(sand()), head: ob(headland()), grass: ob(grass()), gull: ob(gull()) }, quad3 = buf(Ik, [-1, -1, 3, -1, -1, 3], null, [['p', 2]]), mist = buf(Mi, Array.from({ length: 5600 }, (_, i) => RND(i, 9)), null, [['aR', 4]]);
  const model = b => {   // the surfer: small whole numbers, 12 bytes a point
    const [nv, ni] = new Uint32Array(b, 0, 2), a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(b, 8, nv * 12), gl.STATIC_DRAW);
    for (const [n, t, o] of [['aPos', gl.SHORT, 0], ['aNor', gl.BYTE, 6], ['aCol', gl.UNSIGNED_BYTE, 9]]) { const l = gl.getAttribLocation(O.p, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, t, true, 12, o); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(b, 8 + nv * 12, ni * 2), gl.STATIC_DRAW); things.person = { a, n: ni, short: true }; if (now && !raf) draw(t0 || 2);
  };
  const look = m => { const l = LOOK[m]; return { top: hex(l.top), mid: hex(l.mid), hor: hex(l.hor), sunC: hex(l.sunC), deep: hex(l.deep), aqua: hex(l.aqua), glow: l.glow, cloud: l.cloud, light: l.light }; };
  const ease = (a, b, k) => Array.isArray(a) ? a.map((x, i) => lerp(x, b[i], k)) : typeof a === 'number' ? lerp(a, b, k) : b;
  let now = null, goal = null, scaleK = Math.min(1, Math.max(.5, +scale || 1)), tau = null, count1 = 0, blowT = 0, drift = 0, bolt = 0;
  const pack = o => {
    const l = look(o.mood), q = seaState(o); if (o.mood === 'low' && q.cloud > .6) { const g = look('cloud'); for (const k in l) l[k] = ease(l[k], g[k], .6); }   // a cloudy sunrise is mostly grey
    return { ...l, ...q, face: o.face, day: o.day, people: o.people === false ? 0 : 1 };
  };
  const fb = gl.createFramebuffer(), tex = [gl.createTexture(), gl.createTexture(), gl.createTexture()], fbSky = gl.createFramebuffer(); let fw = 0, fh = 0, skyOf = '';
  const paper = (w, h) => {   // the scene is painted here first, then inked onto the screen
    if (w === fw && h === fh) return; fw = w; fh = h; skyOf = ''; for (const [i, f] of [[2, [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE]], [0, [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE]], [1, [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT]]]) { gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.texImage2D(gl.TEXTURE_2D, 0, f[0], w, h, 0, f[1], f[2], null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex[0], 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex[1], 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbSky); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex[2], 0);
  };
  function draw(t, view) {
    const c = now, dpr = Math.min(maxDpr, globalThis.devicePixelRatio || 1) * scaleK, w = Math.max(2, Math.round(canvas.clientWidth * dpr)), h = Math.max(2, Math.round(canvas.clientHeight * dpr)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    paper(w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.colorMask(true, true, true, true); gl.viewport(0, 0, w, h); const asp = w / h, M = Math.max(c.face * 1.12, 1.95), H = c.face / M, v = view && view.eye ? view : { eye: [-.74, .58, 3.55], at: [.08, .86, -1], fov: .70 };
    const F = norm(v.at.map((x, i) => x - v.eye[i])), R = norm(cross(F, [0, 1, 0])), U = cross(R, F), ty = Math.tan(v.fov / 2) * (asp < 1.05 ? 1.05 / asp : 1), tx = ty * asp, n = .05, f = 200, d = a => a[0] * v.eye[0] + a[1] * v.eye[1] + a[2] * v.eye[2];
    const vw = [R[0], U[0], -F[0], 0, R[1], U[1], -F[1], 0, R[2], U[2], -F[2], 0, -d(R), -d(U), d(F), 1], pr = [1 / tx, 0, 0, 0, 0, 1 / ty, 0, 0, 0, 0, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0], vp = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += pr[k * 4 + j] * vw[i * 4 + k]; vp[i * 4 + j] = s; }
    const el = .07 + .55 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, c.day))), 1.1), sx = view && view.sun ? view.sun : [lerp(.42, -.40, c.day), el, -.85], sun = norm(sx);
    const ta = view && view.tau !== undefined ? view.tau * c.tb : tau === null ? c.tb * .22 : tau;
    const common = P => { gl.useProgram(P.p); const s3 = (k, x) => P.u[k] && gl.uniform3fv(P.u[k], x), s1 = (k, x) => P.u[k] && gl.uniform1f(P.u[k], x); s3('uTop', c.top); s3('uMid', c.mid); s3('uHor', c.hor); s3('uSun', sun); s3('uSunC', c.sunC); s1('uGlow', c.glow); s3('uE', v.eye); s1('uT', t); s1('uLight', c.light * (1 + .30 * bolt)); s1('uFog', c.fog); s1('uBlow', c.blow); s1('uChop', c.chop); s1('uDrift', drift); s1('uW', blowT); s1('uH', H); s1('uTau', ta); s1('uTT', c.T); s1('uTb', c.tb); s1('uN', view && view.n || count1); s1('uHol', c.hol); if (P.u.uVP) gl.uniformMatrix4fv(P.u.uVP, false, vp); return { s3, s1 }; };
    const go = m => { gl.bindVertexArray(m.a); gl.drawElements(gl.TRIANGLES, m.n, m.short ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT, 0); };
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); let q; const r2 = x => Math.round(x * 250), skyNow = [w, h, v.eye, v.at, v.fov, c.top.map(r2), c.mid.map(r2), c.hor.map(r2), c.sunC.map(r2), r2(c.glow), r2(c.cloud), r2(c.fog), r2(c.light * (1 + .30 * bolt)), sun.map(r2), Math.round(drift / .7)].join();
    if (skyNow !== skyOf) {
      skyOf = skyNow; gl.bindFramebuffer(gl.FRAMEBUFFER, fbSky); gl.clearColor(...c.hor, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      const edge = Math.max(0, Math.min(1, .5 + .5 * -F[1] / Math.hypot(F[0], F[2]) / ty)), y0 = Math.max(0, Math.floor(h * edge) - Math.ceil(6 * dpr)); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, y0, w, h - y0);   // nothing below the horizon shows
      q = common(S); q.s3('uR', R); q.s3('uU', U); q.s3('uF', F); gl.uniform2f(S.u.uTan, tx, ty); q.s1('uCloud', c.cloud); q.s1('uCell', 3.9 * dpr); gl.bindVertexArray(quad.a); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST);
    }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fbSky); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
    q = common(O); const at = (x, y, z, s) => gl.uniform4f(O.u.uAt, x, y, z, s), px = -.86, pz = .35;
    gl.uniform4f(O.u.uCast, px, pz, Math.min(1.6, 1.7 / M * .9), .10 * 1.95 / M + .03);
    q.s1('uGloss', 0); q.s1('uMat', 2); at(-26, -.2, -42, 1.55); go(things.head); at(0, 0, 0, 1); go(things.head);
    q.s1('uMat', 1); go(things.sand); q.s1('uMat', 4); go(things.grass);
    if (c.rain < .3) { q.s1('uMat', 3); for (let i = 0; i < 3; i++) { const g = t * .05 + i * .19; at(-2.2 + 4.6 * (g % 1), 1.34 + .08 * Math.sin(t * .4 + i * 2) + i * .15, -4 - i * 1.3, .21); go(things.gull); } }
    if (c.people > .5 && things.person) { q.s1('uMat', 0); q.s1('uGloss', .30); at(px, -.01, pz, 2.0479 / M); go(things.person); }
    q = common(W); q.s3('uDeep', c.deep); q.s3('uAqua', c.aqua); q.s3('uSand', hex('#EBC48C')); go(sea);
    gl.colorMask(true, true, true, false);
    if (H > .05) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); q = common(Mi); q.s1('uPx', h / ty); gl.bindVertexArray(mist.a); gl.drawArrays(gl.POINTS, 0, 1400); gl.depthMask(true); gl.disable(gl.BLEND); }
    if (c.rain > .05) { gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); q = common(Rn); q.s1('uAsp', asp); q.s1('uAmt', c.rain); gl.bindVertexArray(quad2.a); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.colorMask(true, true, true, true); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.useProgram(Ik.p); for (const i of [0, 1]) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]); } gl.uniform1i(Ik.u.uC, 0); gl.uniform1i(Ik.u.uD, 1); gl.uniform1f(Ik.u.uDpr, dpr); gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(quad3.a); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  let raf = 0, last = 0, t0 = 0, slow = 0, count = 0;
  const loop = ms => {
    raf = requestAnimationFrame(loop); if (ms - last < 30) return; const dt = Math.min(.1, (ms - last) / 1000); last = ms;
    const k = 1 - Math.exp(-dt * 5); for (const x in goal) now[x] = ease(now[x], goal[x], k); t0 += dt; if (tau === null) tau = now.tb * .22;
    tau += dt; if (tau > now.T - 3.1) { tau -= now.T; count1++; }   // the next wave takes over while neither is folding
    blowT += dt * (now.blow < 0 ? -1 : 1) * (.35 + .9 * Math.abs(now.blow)); drift += dt * (now.blow * 8 + .8); bolt = now.storm > .5 ? Math.pow(Math.max(0, Math.sin(t0 * .37)), 220) : 0; draw(t0);
    if (++count > 12) { slow = slow * .92 + (dt > .042 ? .08 : 0); if (slow > .5 && scaleK > .5) { scaleK = Math.max(.5, scaleK * .82); slow = 0; count = 0; learnt(scaleK); } }   // a slower phone gets a softer picture, not a jerky one
  };
  return {
    model, set(o) { goal = pack(o); if (!now || !raf) { now = { ...goal }; tau = null; draw(t0 || 2); } },
    start() { if (!raf && now) { last = performance.now(); raf = requestAnimationFrame(loop); } }, stop() { cancelAnimationFrame(raf); raf = 0; },
    still(o, t, view) { now = pack(o); draw(t, view); }, get running() { return !!raf; }
  };
}

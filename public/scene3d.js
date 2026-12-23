// The 3D surf scene, drawn with plain WebGL2. Everything is to scale: the person is 1.7 m tall and the
// wave is the forecast height. The camera steps back as the waves get bigger.
const GL_NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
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
const SKY_F = HEAD + GL_NOISE + GL_SKY + `in vec2 v;out vec4 o;uniform vec3 uR,uU,uF;uniform vec2 uTan;uniform float uCloud,uT;
// big soft cumulus along the horizon: rounded lumps, lit from the side the sun is on
float puff(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){float n=vn(p)*2.-1.;s+=a*(1.-n*n);p=mat2(1.6,1.2,-1.2,1.6)*p+3.7;a*=.46;}return s;}
float bank(vec2 a){float e=mix(.030,.15,uCloud)+mix(.10,.17,uCloud)*(vn(vec2(a.x*1.25+4.6,2.))*1.5-.42);return e-a.y+(puff(a*vec2(4.2,5.6))-.62)*.135;}
void main(){vec3 d=normalize(uF+uR*v.x*uTan.x+uU*v.y*uTan.y);vec3 c=sky(d);float s=max(dot(d,uSun),0.);
vec2 an=normalize(vec2(dot(d,normalize(cross(uSun,vec3(0,1,0)))),d.y-uSun.y)+1e-5);c+=uSunC*uGlow*pow(s,14.)*.13*smoothstep(.35,.8,vn(an*4.+uT*.05+9.)*.6+vn(an*9.-uT*.04+30.)*.5);
c+=uSunC*uGlow*(smoothstep(.9993,.9997,s)*1.2+pow(s,900.)*.6);
if(d.y>.002){vec2 q=d.xz/(d.y+.16);float n=fbm(q*vec2(.55,1.5)+vec2(uT*.010,0.));float k=smoothstep(.50-uCloud*.22,.92-uCloud*.18,n)*smoothstep(.03,.16,d.y);
c=mix(c,mix(uHor,uMid*1.25,smoothstep(.02,.45,d.y))+uSunC*uGlow*pow(s,8.)*.30,k*(.28+.42*uCloud));}
vec2 a=vec2(atan(d.x,-d.z)+uT*.0012,max(d.y,0.));float b=bank(a);if(b>-.02){vec2 L=normalize(vec2(atan(uSun.x,-uSun.z)-a.x,uSun.y-a.y+.10));float sh=clamp((b-bank(a+L*.030))*15.+.42,0.,1.);
vec3 dk=mix(uMid*.95,uHor,.38),lt=mix(uHor,vec3(1.),.10+.36*min(uGlow,.85))+uSunC*uGlow*.12;vec3 cc=mix(dk,lt,sh*sh*(3.-2.*sh));cc=mix(cc,uHor,smoothstep(.085,.0,a.y)*.65);float rim=smoothstep(.05,.0,b)*uGlow*pow(s,5.);cc+=uSunC*rim*.55;c=mix(c,cc,smoothstep(-.004,.014,b)*mix(.86,.97,uCloud));}
o=vec4(c,1.);}`;
const GL_WAVE = `uniform float uH,uT,uPeel;
float hz(float z){return mix(.30,1.,smoothstep(1.9,.35,z))*mix(1.,.62,smoothstep(-6.,-26.,z))*(1.+.05*sin(z*1.7+1.));}
float cz(float z){return smoothstep(1.35,.1,z)*mix(1.,.0,smoothstep(-1.1-uPeel,-6.5-uPeel,z))*(.95+.05*sin(uT*.9+z*1.3));}
`;
// spray: some thrown up where the lip lands, some blown off the back of the crest
const MIST_V = HEAD + GL_WAVE + `in vec4 aR;uniform mat4 uVP;uniform float uPx;out float vA;
void main(){float z=mix(.55,-6.,aR.x*aR.x),c=cz(z),h=hz(z)*uH,k=fract(uT*mix(.35,.6,aR.y)+aR.w),up=4.*k*(1.-k);vec3 p;float sz;
if(aR.z<.55){p=vec3((.50+(aR.y-.5)*.34)*uH*1.12-.22*k*uH*(aR.w-.2),h*(.05+up*(.10+.34*aR.w)*c),z+(aR.y-.5)*.2*k);sz=mix(.010,.028,aR.y*aR.y)*(.6+k);vA=.85*c*(1.-k);}
else{p=vec3((1.18+.75*k*aR.w)*uH*1.12,h*(1.+.16*up*aR.y+.05),z);sz=mix(.03,.09,aR.w)*(.4+1.4*k);vA=.16*c*(1.-k)*smoothstep(0.,.1,k);}
p.x+=.16*sin(z*.55+.6)+.05*sin(z*1.9-uT*.25);gl_Position=uVP*vec4(p,1.);gl_PointSize=clamp(sz*uPx/gl_Position.w,1.,60.);vA*=smoothstep(.10,.3,uH);}`;
const MIST_F = HEAD + `in float vA;out vec4 o;uniform vec3 uHor;uniform float uLight;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);float a=vA*smoothstep(1.,.25,r);o=vec4(mix(uHor,vec3(1.),.72)*uLight*a,a);}`;
const SEA_V = HEAD + GL_WAVE + `in vec2 aB,aC,aP,aTC,aTP;in vec3 aM;uniform mat4 uVP;uniform float uChop;
out vec3 vP,vN,vA,vZ;out vec4 vM;out float vF;
vec3 P(float z){float h=hz(z),c=cz(z);vec2 q=mix(aP,aC,c);float w=smoothstep(-2.5,.4,aB.x+q.x);
float x=aB.x+q.x*uH*1.12+w*(.16*sin(z*.55+.6)+.05*sin(z*1.9-uT*.25));
float y=q.y*uH*h;float far=smoothstep(.6,3.,aB.x);
y+=far*(.05*sin(x*1.1+z*.35+uT*.7)+.03*sin(x*.5-z*.8+uT*.5))+uChop*.018*sin(x*7.+z*5.+uT*2.);return vec3(x,y,z);}
void main(){float z=aB.y,e=.02;vec3 p=P(z),dz=(P(z-e)-P(z+e));float c=cz(z);vec2 t=mix(aTP,aTC,c);
vec3 a=normalize(vec3(t.x*uH*1.12+step(uH,1e-4)+aM.z,t.y*uH*hz(z),0.));vec3 b=normalize(dz);vP=p;vA=a;vZ=b;vN=normalize(cross(b,a));vM=vec4(aB.x+aM.x*uH,aM.y*c,mix(aP,aC,c).y*hz(z),c);vF=1.-aM.z;gl_Position=uVP*vec4(p,1.);}`;
const SEA_F = HEAD + GL_NOISE + GL_SKY + GL_SHORE + `in vec3 vP,vN,vA,vZ;in vec4 vM;in float vF;out vec4 o;uniform vec3 uE,uDeep,uAqua,uSand;uniform float uT,uChop,uH,uLight;
float lace(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);a=min(a,length(g+.15+.7*vec2(h21(i+g),h21(i+g+31.7))-f));}return a;}   // distance to the nearest bubble, for rounded holes in the foam
void main(){vec3 V=normalize(uE-vP);float dist=length(uE-vP);vec3 N=normalize(vN);if(dot(N,V)<0.)N=-N;
vec2 w=vec2(vM.x-uT*.10,vP.z*1.15);float sx=shore(vP.z);
// smooth ripples that calm down with distance
float fade=1./(1.+dist*dist*.045);float e=.04;vec2 f1=w*3.6+vec2(uT*.30,uT*.12),f2=w*9.-vec2(uT*.45,uT*.35);
float n0=fbm(f1)+.22*vn(f2),nx=fbm(f1+vec2(e*3.6,0.))+.22*vn(f2+vec2(e*9.,0.)),nz=fbm(f1+vec2(0.,e*3.6))+.22*vn(f2+vec2(0.,e*9.));
float amp=(.046+.12*uChop)*(.10+.90*fade);N=normalize(N-(vA*(nx-n0)+vZ*(nz-n0))/e*amp);
float nv=max(dot(N,V),0.),fr=.03+.97*pow(1.-nv,5.);vec3 R=reflect(-V,N);R.y=abs(R.y);
float hgt=clamp(vM.z,0.,1.);float back=pow(max(dot(-V,uSun)*.5+.5,0.),2.);
// light glows through the thin top of the wave
float thin=smoothstep(.10,.92,hgt)*(.45+.55*vM.w)*smoothstep(.03,.2,uH);
vec3 body=mix(uDeep,uAqua,thin*(.60+.6*back))+uAqua*(.09+.12*n0)*(.6+.4*max(N.y,0.));body+=mix(uAqua,vec3(.75,1.,.85),.45)*pow(thin,2.5)*(.05+.22*back*uGlow);
float sh=smoothstep(sx+.85,sx-.32,vP.x);body=mix(body,uSand*vec3(.70,.90,.84)*uLight,sh*.78);
vec3 c=mix(body,sky(R),fr*.82);vec3 Hh=normalize(uSun+V);float nh=max(dot(N,Hh),0.);c+=uSunC*uGlow*(smoothstep(.9955,.9990,nh)*1.3*(.35+.65*fade)+pow(nh,40.)*.20);
// foam: a thick white lip, streaks drawn up the face, the splash at the foot, lace over the wash
float fn=fbm(vec2(w.x*3.4-uT*.25,vP.z*5.)),fn2=fbm(vec2(w.x*9.,vP.z*10.)),st=fbm(vec2(w.x*1.5-uT*.35,vP.z*9.));
float foam=smoothstep(.66,.86,vM.y*(.98*smoothstep(.30,.85,vM.w))+fn*.36+fn2*.18-.05);
foam=max(foam,smoothstep(.56,.70,st)*smoothstep(.15,.6,hgt)*.34*vM.w*vF);
float lc=lace(vec2(w.x*3.6+fn*.9,vP.z*3.0+fn2*.7))+.16*(fn2-.5);
float toe=smoothstep(.0,.35,vM.x)*smoothstep(1.05*uH+.05,.10,abs(vP.x-.42*uH))*smoothstep(.36,.03,hgt)*vM.w*step(.05,uH);toe*=.55+.8*fn;foam=max(foam,smoothstep(-.06,.10,lc-.98+1.15*toe)*smoothstep(.10,.38,toe)*.96);
float run=vP.x-(sx+.05*sin(uT*.6)+.14*(fn-.5));float band=smoothstep(-.42,-.27,run)*smoothstep(.62,-.22,run);foam=max(foam,smoothstep(-.05,.08,lc-1.02+.70*band)*smoothstep(.06,.4,band)*.90);
foam=max(foam,smoothstep(.075,.02,abs(run+.30))*.97);
foam=max(foam,uChop*smoothstep(1.,4.,vP.x)*smoothstep(.62,.72,fbm(vP.xz*vec2(1.2,2.)+uT*.1))*.85);
vec3 Nf=normalize(N+vec3(fn2-.5,.30,fn-.5)*1.1);float fl=max(dot(Nf,uSun)*.55+.45,0.);vec3 fc=mix(mix(uMid,uHor,.60),vec3(1.),.30+.72*fl)*uLight*(.86+.22*fn2)+uSunC*uGlow*.14*fl;c=mix(c,fc,foam);
c=mix(c,uHor,1.-exp(-max(dist-5.,0.)*.026));o=vec4(c,1.);}`;
const OBJ_V = HEAD + `in vec3 aPos,aNor,aCol;uniform mat4 uVP;uniform vec4 uAt;uniform float uMat,uT;out vec3 vP,vN,vC;void main(){vec3 q=aPos;if(uMat>2.5)q.y+=q.x*q.x*(.35+.55*sin(uT*5.+uAt.x*7.));vP=q*uAt.w+uAt.xyz;vN=aNor;vC=aCol;gl_Position=uVP*vec4(vP,1.);}`;
const OBJ_F = HEAD + GL_NOISE + GL_SKY + `in vec3 vP,vN,vC;out vec4 o;uniform vec3 uE;uniform float uLight,uMat,uGloss;uniform vec4 uCast;
void main(){vec3 N=normalize(vN),V=normalize(uE-vP);if(dot(N,V)<0.&&(uMat<.5||uMat>2.5))N=-N;vec3 col=vC;float gloss=uGloss,wrap=.55;
if(uMat>1.5&&uMat<2.5){float up=smoothstep(.50,.80,N.y+.20*(vn(vP.xz*.9)-.5));float b=vP.y*1.35+.35*vn(vP.xz*.5)+.08*vP.x,str=smoothstep(.25,.75,vn(vec2(b*2.1,7.)));vec3 rock=mix(vec3(.55,.27,.19),vec3(.93,.60,.40),str);rock=mix(rock,vec3(.98,.78,.58),smoothstep(.62,.80,vn(vec2(b*.9,2.)))*.7);rock*=.80+.30*vn(vec2(vP.x*1.6,vP.y*.35));
col=vC.b>.9?mix(rock,mix(vec3(.13,.31,.20),vec3(.38,.55,.28),vn(vP.xz*1.3)),up):vC;col*=mix(.62,1.,smoothstep(-.2,1.6,vP.y));gloss=0.;}
else if(uMat>.5&&uMat<1.5){float n=fbm(vP.xz*5.),n2=vn(vP.xz*60.);float wet=smoothstep(.15,.02,vP.y+.05*(n-.5));col=vC*(.90+.14*n+.05*n2);col=mix(col,col*vec3(.56,.55,.58),wet);gloss=wet*.95;N=normalize(N+vec3(n-.5,0.,vn(vP.zx*6.)-.5)*.13);
vec2 s=vP.xz-uCast.xy;vec2 dir=normalize(-uSun.xz);float al=dot(s,dir),ac=dot(s,vec2(-dir.y,dir.x));col*=1.-.50*smoothstep(1.,.2,length(vec2((al-uCast.z*.5)/(uCast.z*.62),ac/(uCast.w))));}
float nd=dot(N,uSun),d=smoothstep(-wrap,1.,nd),nv=max(dot(N,V),0.);vec3 amb=mix(mix(uMid,uAqBounce(),.35),mix(uMid,uHor,.7),.5+.5*N.y)*.52+.20;vec3 c=col*(amb+uSunC*uGlow*d*d*.95+.16+.22*nv*(1.-step(.5,uMat)))*uLight;
float fr=pow(1.-nv,4.);c+=sky(reflect(-V,N))*fr*(.10+gloss*.75);vec3 H=normalize(uSun+V);c+=uSunC*uGlow*gloss*(pow(max(dot(N,H),0.),70.)*.8+pow(max(dot(N,H),0.),12.)*.10);
// a soft edge light, so shapes read against the sea
c+=mix(uSunC,uHor,.4)*(.10+.75*uGlow*pow(max(dot(-V,uSun)*.5+.5,0.),3.))*pow(1.-nv,2.6)*smoothstep(-.6,.5,nd+.35*N.y)*.62*(1.-step(.5,uMat));
float dist=length(uE-vP);c=mix(c,uHor,(1.-exp(-max(dist-5.,0.)*(uMat>1.5&&uMat<2.5?.0105:.014))));o=vec4(c,1.);}`.replace('uAqBounce()', 'vec3(.12,.48,.50)');
const RAIN_F = HEAD + GL_NOISE + `in vec2 v;out vec4 o;uniform float uT,uAsp;void main(){float a=0.;for(int i=0;i<3;i++){float k=float(i);vec2 p=vec2((v.x*uAsp+v.y*.13)*(9.+k*6.),v.y*(1.2+k*.5)+uT*(2.6+k*.7));vec2 c=floor(p);float r=h21(c+k*17.);vec2 f=fract(p);a+=step(.72,r)*smoothstep(.07,.0,abs(f.x-.5))*smoothstep(0.,.3,f.y)*smoothstep(.62,.3,f.y)*(.32-.07*k);}o=vec4(vec3(.82,.93,.96)*a*.7,a*.7);}`;

/* ---------- shapes ---------- */
const lerp = (a, b, t) => a + (b - a) * t;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function seaMesh() {
  const C = [], B = [], bez = (a, b, c, d, n) => { for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; C.push([0, 1].map(k => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k])); B.push(0); } };
  for (let i = 0; i <= 34; i++) { C.push([0, 0]); B.push(-7 * Math.pow(1 - i / 34, 1.5)); }
  const s = C.length - 1;
  bez([0, 0], [.62, -.02], [1.12, .26], [1.05, .68], 22); bez([1.05, .68], [1.01, .85], [.84, .92], [.64, .69], 14); const tip = C.length - 1;
  bez([.64, .69], [.72, .99], [1.02, 1.05], [1.32, 1], 16); bez([1.32, 1], [1.95, .92], [2.5, .12], [4, 0], 24); const e = C.length - 1;
  for (let i = 1; i <= 40; i++) { C.push([4, 0]); B.push(70 * Math.pow(i / 40, 2.6)); }
  const n = C.length, P = C.map((c, i) => { if (i <= s || i >= e) return c; const t = (i - s) / (e - s), x = 4 * Math.pow(t, 1.15); return [x, .92 * Math.exp(-Math.pow((x - 1.45) / (x < 1.45 ? .62 : .95), 2)) * Math.min(1, x * 3) * Math.min(1, (4 - x) * 2)]; });
  const tan = A => A.map((_, i) => { const a = A[Math.max(0, i - 1)], b = A[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }), tc = tan(C), tp = tan(P);
  let arc = 0; const A = C.map((c, i) => { if (i) arc += Math.hypot(c[0] - C[i - 1][0], c[1] - C[i - 1][1]) ; return arc; }), a0 = A[s];
  const Z = [], nz = 120; for (let j = 0; j <= nz; j++) Z.push(3 - .9 * (Math.exp(j / nz * 4.5) - 1));
  const v = [], idx = [];
  for (const z of Z) for (let i = 0; i < n; i++) { const flat = i <= s || i >= e ? 1 : 0, lip = Math.exp(-Math.pow((i - tip) / 5, 2)) + .55 * Math.exp(-Math.pow((i - tip - 13) / 8, 2)); v.push(B[i], z, ...C[i], ...P[i], ...(flat ? [0, 0] : tc[i]), ...(flat ? [0, 0] : tp[i]), A[i] - a0, Math.min(1, lip), flat); }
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
const sandY = (x, z) => { const r = Math.max(0, -.78 - .15 * Math.sin(z * 1.1) + .42 * S01((z - .7) / 1.9) - x); return -.045 + .115 * r - .004 * r * r + .010 * Math.sin(x * 5 + z * 3) * Math.min(1, Math.max(0, r - .5)) + duneY(x, z); };
function sand() { return new Mesh().grid(110, 110, (u, w) => { const x = lerp(-15, 0, Math.pow(u, .55)), z = 3.2 - 62 * Math.pow(w, 2); return [x, sandY(x, z), z]; }, hex('#E9BE90')); }
function ball(m, c, r, col, nu = 9, nv = 6) { const dk = col.map(x => x * .55); return m.grid(nu, nv, (u, w) => { const a = u * 6.2832, b = w * 3.1416; return [c[0] + Math.sin(b) * Math.cos(a) * r[0], c[1] - Math.cos(b) * r[1], c[2] + Math.sin(b) * Math.sin(a) * r[2]]; }, (u, w) => dk.map((d, i) => lerp(d, col[i], S01(w * 1.25)))); }
function grass() {   // clumps of dune grass
  const m = new Mesh(), lo = hex('#5E6B35'), hi = hex('#D9D08A');
  for (let i = 0; i < 300; i++) { const z = -.6 - 14 * Math.pow(RND(i, 2), 1.4), x = -2.1 - (1.6 - z * .30) * RND(i, 1); if (duneY(x, z) < .09) continue; const y = sandY(x, z) - .02;
    for (let b = 0; b < 11; b++) { const a = RND(i * 11 + b, 3) * 6.2832, l = (.13 + .17 * RND(i * 11 + b, 4)), o = l * (.25 + .5 * RND(i * 11 + b, 5)), wd = .0075, cx = Math.cos(a), cz = Math.sin(a), n = norm([cx * .5, .8, cz * .5]), k = m.v.length / 9, t = .85 + .3 * RND(i, 6);
      for (const [q, w2] of [[0, 1], [.55, .8], [1, .1]]) for (const s of [-1, 1]) m.v.push(x + cx * (.02 + o * q * q) - cz * wd * w2 * s + .05 * l * q, y + l * q * (1 - .22 * q), z + cz * (.02 + o * q * q) + cx * wd * w2 * s, ...n, ...lo.map((c, j) => lerp(c, hi[j], q) * t)); m.idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4, k + 4, k + 3, k + 5); } }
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
  clear: { top: '#05202B', mid: '#0C6480', hor: '#9BE8E2', sunC: '#FFF0C8', glow: .85, deep: '#02303F', aqua: '#1FC7BE', cloud: .12, light: 1.02 },
  low: { top: '#0C1428', mid: '#7C3A63', hor: '#FFA06E', sunC: '#FFB070', glow: 1.15, deep: '#0A2136', aqua: '#2FA9AE', cloud: .42, light: .92 },
  cloud: { top: '#07202A', mid: '#3A6B78', hor: '#BBD8D6', sunC: '#EAF4EE', glow: .42, deep: '#06323F', aqua: '#34AFA9', cloud: .8, light: .95 },
  rain: { top: '#08181E', mid: '#29434D', hor: '#7F9A9F', sunC: '#CFE0E2', glow: .16, deep: '#07252F', aqua: '#2C7F82', cloud: 1, light: .74 }
};
export const skyTop = m => LOOK[m].top;

export function createScene(canvas, { maxDpr = 1.6, keep = false } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power', preserveDrawingBuffer: keep }); if (!gl) return null;
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const S = prog(SKY_V, SKY_F), W = prog(SEA_V, SEA_F), O = prog(OBJ_V, OBJ_F), Rn = prog(SKY_V, RAIN_F), Mi = prog(MIST_V, MIST_F);
  const buf = (P, data, idx, layout) => { const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); const st = layout.reduce((s, l) => s + l[1], 0) * 4; let o = 0; for (const [n, k] of layout) { const l = gl.getAttribLocation(P.p, n); if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, st, o); } o += k * 4; } if (idx) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW); } return { a, n: idx ? idx.length : 3 }; };
  const L9 = [['aPos', 3], ['aNor', 3], ['aCol', 3]], ob = m => buf(O, m.v, m.idx, L9), sm = seaMesh();
  const quad = buf(S, [-1, -1, 3, -1, -1, 3], null, [['p', 2]]), quad2 = buf(Rn, [-1, -1, 3, -1, -1, 3], null, [['p', 2]]), sea = buf(W, sm.v, sm.idx, [['aB', 2], ['aC', 2], ['aP', 2], ['aTC', 2], ['aTP', 2], ['aM', 3]]);
  const things = { sand: ob(sand()), head: ob(headland()), grass: ob(grass()), gull: ob(gull()) }, mist = buf(Mi, Array.from({ length: 2000 }, (_, i) => RND(i, 9)), null, [['aR', 4]]);
  const model = b => {   // the surfer: small whole numbers, 12 bytes a point
    const [nv, ni] = new Uint32Array(b, 0, 2), a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(b, 8, nv * 12), gl.STATIC_DRAW);
    for (const [n, t, o] of [['aPos', gl.SHORT, 0], ['aNor', gl.BYTE, 6], ['aCol', gl.UNSIGNED_BYTE, 9]]) { const l = gl.getAttribLocation(O.p, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, t, true, 12, o); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(b, 8 + nv * 12, ni * 2), gl.STATIC_DRAW); things.person = { a, n: ni, short: true }; if (now && !raf) draw(t0 || 2);
  };
  const look = m => { const l = LOOK[m]; return { top: hex(l.top), mid: hex(l.mid), hor: hex(l.hor), sunC: hex(l.sunC), deep: hex(l.deep), aqua: hex(l.aqua), glow: l.glow, cloud: l.cloud, light: l.light }; };
  let now = null, goal = null, scaleK = 1;
  const pack = o => ({ ...look(o.mood), face: o.face, chop: o.chop, day: o.day, rain: o.rain ? 1 : 0, people: o.people === false ? 0 : 1 });
  const ease = (a, b, k) => Array.isArray(a) ? a.map((x, i) => lerp(x, b[i], k)) : typeof a === 'number' ? lerp(a, b, k) : b;
  function draw(t, view) {
    const c = now, dpr = Math.min(maxDpr, globalThis.devicePixelRatio || 1) * scaleK, w = Math.max(2, Math.round(canvas.clientWidth * dpr)), h = Math.max(2, Math.round(canvas.clientHeight * dpr)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h); const asp = w / h, M = Math.max(c.face * 1.12, 1.95), H = c.face / M, v = view || { eye: [-.74, .58, 3.55], at: [.08, .86, -1], fov: .70 };
    const F = norm(v.at.map((x, i) => x - v.eye[i])), R = norm(cross(F, [0, 1, 0])), U = cross(R, F), ty = Math.tan(v.fov / 2) * (asp < 1.05 ? 1.05 / asp : 1), tx = ty * asp, n = .05, f = 200, d = a => a[0] * v.eye[0] + a[1] * v.eye[1] + a[2] * v.eye[2];
    const vw = [R[0], U[0], -F[0], 0, R[1], U[1], -F[1], 0, R[2], U[2], -F[2], 0, -d(R), -d(U), d(F), 1], pr = [1 / tx, 0, 0, 0, 0, 1 / ty, 0, 0, 0, 0, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0], vp = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += pr[k * 4 + j] * vw[i * 4 + k]; vp[i * 4 + j] = s; }
    const el = .07 + .55 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, c.day))), 1.1), sx = view && view.sun ? view.sun : [lerp(.42, -.40, c.day), el, -.85], sun = norm(sx);
    const common = P => { gl.useProgram(P.p); const s3 = (k, x) => P.u[k] && gl.uniform3fv(P.u[k], x), s1 = (k, x) => P.u[k] && gl.uniform1f(P.u[k], x); s3('uTop', c.top); s3('uMid', c.mid); s3('uHor', c.hor); s3('uSun', sun); s3('uSunC', c.sunC); s1('uGlow', c.glow); s3('uE', v.eye); s1('uT', t); s1('uLight', c.light); if (P.u.uVP) gl.uniformMatrix4fv(P.u.uVP, false, vp); return { s3, s1 }; };
    const go = m => { gl.bindVertexArray(m.a); gl.drawElements(gl.TRIANGLES, m.n, m.short ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT, 0); };
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); let q = common(S); q.s3('uR', R); q.s3('uU', U); q.s3('uF', F); gl.uniform2f(S.u.uTan, tx, ty); q.s1('uCloud', c.cloud); gl.bindVertexArray(quad.a); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
    q = common(O); const at = (x, y, z, s) => gl.uniform4f(O.u.uAt, x, y, z, s), px = -.86, pz = .35;
    gl.uniform4f(O.u.uCast, px, pz, Math.min(1.6, 1.7 / M * .9), .10 * 1.95 / M + .03);
    q.s1('uGloss', 0); q.s1('uMat', 2); at(-26, -.2, -42, 1.55); go(things.head); at(0, 0, 0, 1); go(things.head);
    q.s1('uMat', 1); go(things.sand); q.s1('uMat', 0); go(things.grass);
    if (c.rain < .5) { q.s1('uMat', 3); for (let i = 0; i < 3; i++) { const g = t * .05 + i * .19; at(-2.2 + 4.6 * (g % 1), 1.34 + .08 * Math.sin(t * .4 + i * 2) + i * .15, -4 - i * 1.3, .21); go(things.gull); } }
    if (c.people > .5 && things.person) { q.s1('uMat', 0); q.s1('uGloss', .30); at(px, -.01, pz, 2.0479 / M); go(things.person); }
    q = common(W); q.s3('uDeep', c.deep); q.s3('uAqua', c.aqua); q.s3('uSand', hex('#EBC48C')); q.s1('uChop', c.chop); q.s1('uH', H); q.s1('uPeel', .5 + .5 * Math.sin(t * .22)); go(sea);
    if (H > .1) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); q = common(Mi); q.s1('uH', H); q.s1('uPeel', .5 + .5 * Math.sin(t * .22)); q.s1('uPx', h / ty); gl.bindVertexArray(mist.a); gl.drawArrays(gl.POINTS, 0, 500); gl.depthMask(true); gl.disable(gl.BLEND); }
    if (c.rain > .3) { gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); q = common(Rn); q.s1('uAsp', asp); gl.bindVertexArray(quad2.a); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  }
  let raf = 0, last = 0, t0 = 0, slow = 0, count = 0;
  const loop = ms => {
    raf = requestAnimationFrame(loop); if (ms - last < 30) return; const dt = Math.min(.1, (ms - last) / 1000); last = ms;
    const k = 1 - Math.exp(-dt * 5); for (const x in goal) now[x] = ease(now[x], goal[x], k); t0 += dt; draw(t0);
    if (++count > 20) { slow = slow * .9 + (dt > .055 ? .1 : 0); if (slow > .6 && scaleK > .55) { scaleK *= .8; slow = 0; count = 0; } }   // a slower phone gets a softer picture, not a jerky one
  };
  return {
    model, set(o) { goal = pack(o); if (!now || !raf) { now = { ...goal }; draw(t0 || 2); } },
    start() { if (!raf && now) { last = performance.now(); raf = requestAnimationFrame(loop); } }, stop() { cancelAnimationFrame(raf); raf = 0; },
    still(o, t, view) { now = pack(o); draw(t, view); }, get running() { return !!raf; }
  };
}

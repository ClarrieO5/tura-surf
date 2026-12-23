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
float s=max(dot(d,uSun),0.);return c+uSunC*uGlow*(pow(s,40.)*.45+pow(s,7.)*.16);}
`;
const HEAD = '#version 300 es\nprecision highp float;\n';
const SKY_V = HEAD + `in vec2 p;out vec2 v;void main(){v=p;gl_Position=vec4(p,.9999,1.);}`;
const SKY_F = HEAD + GL_NOISE + GL_SKY + `in vec2 v;out vec4 o;uniform vec3 uR,uU,uF;uniform vec2 uTan;uniform float uCloud,uT;
void main(){vec3 d=normalize(uF+uR*v.x*uTan.x+uU*v.y*uTan.y);vec3 c=sky(d);float s=max(dot(d,uSun),0.);
c+=uSunC*uGlow*smoothstep(.9995,.9999,s)*1.1;
if(d.y>.002){vec2 q=d.xz/(d.y+.12);float n=fbm(q*1.1+vec2(uT*.012,0.)),m=fbm(q*2.3+7.);float k=smoothstep(.62-uCloud*.3,.95-uCloud*.22,n*.72+m*.4)*smoothstep(.0,.07,d.y);
vec3 lit=mix(uHor*1.05,uMid*1.25,smoothstep(.02,.3,d.y))+uSunC*uGlow*pow(s,6.)*.35;c=mix(c,lit,k*(.35+.45*uCloud));}
o=vec4(c,1.);}`;
const SEA_V = HEAD + `in vec2 aB,aC,aP,aTC,aTP;in vec3 aM;uniform mat4 uVP;uniform float uH,uT,uChop,uPeel;
out vec3 vP,vN,vA,vZ;out vec4 vM;out float vF;
float hz(float z){return mix(.30,1.,smoothstep(1.9,.35,z))*mix(1.,.62,smoothstep(-6.,-26.,z))*(1.+.05*sin(z*1.7+1.));}
float cz(float z){return smoothstep(1.35,.1,z)*mix(1.,.0,smoothstep(-1.1-uPeel,-6.5-uPeel,z))*(.95+.05*sin(uT*.9+z*1.3));}
vec3 P(float z){float h=hz(z),c=cz(z);vec2 q=mix(aP,aC,c);float w=smoothstep(-2.5,.4,aB.x+q.x);
float x=aB.x+q.x*uH*1.12+w*(.16*sin(z*.55+.6)+.05*sin(z*1.9-uT*.25));
float y=q.y*uH*h;float far=smoothstep(.6,3.,aB.x);
y+=far*(.05*sin(x*1.1+z*.35+uT*.7)+.03*sin(x*.5-z*.8+uT*.5))+uChop*.018*sin(x*7.+z*5.+uT*2.);return vec3(x,y,z);}
void main(){float z=aB.y,e=.02;vec3 p=P(z),dz=(P(z-e)-P(z+e));float c=cz(z);vec2 t=mix(aTP,aTC,c);
vec3 a=normalize(vec3(t.x*uH*1.12+step(uH,1e-4)+aM.z,t.y*uH*hz(z),0.));vec3 b=normalize(dz);vP=p;vA=a;vZ=b;vN=normalize(cross(b,a));vM=vec4(aB.x+aM.x*uH,aM.y*c,mix(aP,aC,c).y*hz(z),c);vF=1.-aM.z;gl_Position=uVP*vec4(p,1.);}`;
const SEA_F = HEAD + GL_NOISE + GL_SKY + GL_SHORE + `in vec3 vP,vN,vA,vZ;in vec4 vM;in float vF;out vec4 o;uniform vec3 uE,uDeep,uAqua,uSand,uShadow;uniform float uT,uChop,uH,uLight,uCalm;uniform vec4 uBody;
void main(){vec3 V=normalize(uE-vP);float dist=length(uE-vP);vec3 N=normalize(vN);if(dot(N,V)<0.)N=-N;
vec2 w=vec2(vM.x-uT*.10,vP.z*1.15);float sx=shore(vP.z);
float fade=1./(1.+dist*dist*.018);float e=.03;vec2 f1=w*5.5+vec2(uT*.35,uT*.12),f2=w*15.-vec2(uT*.5,uT*.4);
float n0=fbm(f1)+.35*vn(f2),nx=fbm(f1+vec2(e*5.5,0.))+.35*vn(f2+vec2(e*15.,0.)),nz=fbm(f1+vec2(0.,e*5.5))+.35*vn(f2+vec2(0.,e*15.));
float amp=(.030+.085*uChop)*(.22+.78*fade);N=normalize(N-(vA*(nx-n0)+vZ*(nz-n0))/e*amp);
float fr=.03+.97*pow(1.-max(dot(N,V),0.),5.);vec3 R=reflect(-V,N);R.y=abs(R.y);
float hgt=clamp(vM.z,0.,1.);float back=pow(max(dot(-V,uSun)*.5+.5,0.),2.);
float thin=smoothstep(.12,.95,hgt)*(.45+.55*vM.w)*smoothstep(.03,.2,uH);
vec3 body=mix(uDeep,uAqua,thin*(.55+.6*back))+uAqua*(.10+.10*n0)*(.6+.4*max(N.y,0.));
float sh=smoothstep(sx+.75,sx-.32,vP.x)*(1.-uCalm);body=mix(body,uSand*vec3(.72,.84,.80)*uLight,sh*.80);
if(uBody.w>0.){vec2 b=(vP.xz-uBody.xy)/uBody.zw;b.y+=.06*n0;body*=1.-.72*smoothstep(1.,.35,length(b));}
vec3 c=mix(body,sky(R),fr*.85);vec3 Hh=normalize(uSun+V);float sp=pow(max(dot(N,Hh),0.),240.);c+=uSunC*uGlow*(sp*2.4+pow(max(dot(N,Hh),0.),36.)*.18);
// foam: lip, streaks up the face, the splash at the toe, and the edge of the wash on the sand
float fn=fbm(vec2(w.x*7.-uT*.25,vP.z*8.)),st=fbm(vec2(w.x*2.2-uT*.35,vP.z*13.));
float fn2=fbm(vec2(w.x*19.,vP.z*17.));float foam=smoothstep(.62,.92,vM.y*.92+fn*.46+fn2*.26-.12);
foam=max(foam,smoothstep(.60,.76,st)*hgt*.42*vM.w*vF);
float toe=smoothstep(.0,.35,vM.x)*smoothstep(1.0*uH+.05,.12,abs(vP.x-.42*uH))*smoothstep(.34,.04,hgt)*vM.w*step(.05,uH);foam=max(foam,toe*smoothstep(.38,.62,fn+.12)*.95);
float edge=vP.x-(sx-.31+.05*sin(uT*.6)+.10*(fn-.5));foam=max(foam,(1.-uCalm)*smoothstep(.065,.0,abs(edge)-.05*fn2)*smoothstep(.25,.5,fn2+.18)*.95);
float e2=abs(vP.x-(sx+.05+.10*sin(vP.z*1.9-uT*.2)+.26*(fn-.5)));foam=max(foam,(1.-uCalm)*smoothstep(.05,.0,e2)*smoothstep(.45,.65,fn2+.1)*.75);
foam=max(foam,uChop*smoothstep(1.,4.,vP.x)*smoothstep(.66,.76,fbm(vP.xz*vec2(1.4,2.2)+uT*.1))*.8);
if(uBody.w>0.){vec2 b=vP.zx-uBody.yx;float side=abs(b.x)-.10-.34*max(b.y,0.);foam=max(foam,smoothstep(.055,.0,abs(side))*smoothstep(-.05,.1,b.y)*smoothstep(2.4,.2,b.y)*smoothstep(.35,.6,fn)*.95);foam=max(foam,smoothstep(.17,.05,length(b*vec2(1.,.55)))*smoothstep(.35,.55,fn));}
vec3 Nf=normalize(N+vec3(fn2-.5,.25,vn(w.yx*21.)-.5)*.9);float fl=max(dot(Nf,uSun)*.55+.45,0.);vec3 fc=mix(mix(uMid,uHor,.55),vec3(1.),.25+.75*fl)*uLight*(.78+.3*fn2)+uSunC*uGlow*.14*fl;c=mix(c,fc,foam);
c=mix(c,uHor,1.-exp(-max(dist-4.,0.)*.028));o=vec4(c,1.);}`;
const OBJ_V = HEAD + `in vec3 aPos,aNor,aCol;uniform mat4 uVP;uniform vec4 uAt;out vec3 vP,vN,vC,vL;void main(){vL=aPos;vP=aPos*uAt.w+uAt.xyz;vN=aNor;vC=aCol;gl_Position=uVP*vec4(vP,1.);}`;
const OBJ_F = HEAD + GL_NOISE + GL_SKY + `in vec3 vP,vN,vC,vL;out vec4 o;uniform vec3 uE;uniform float uLight,uMat;uniform vec4 uCast;
void main(){vec3 N=normalize(vN),V=normalize(uE-vP);if(dot(N,V)<0.&&uMat<.5)N=-N;vec3 col=vC;float gloss=.25;
if(uMat>1.5){float g=smoothstep(.45,.75,N.y+.25*(fbm(vP.xz*1.4)-.5));float str=fbm(vec2(vP.x*.8,vP.y*7.));col=mix(mix(vec3(.45,.20,.13),vec3(.86,.47,.30),str),mix(vec3(.05,.19,.15),vec3(.16,.40,.27),fbm(vP.xz*3.)),g);gloss=0.;}
else if(uMat>.5){float n=fbm(vP.xz*9.),n2=vn(vP.xz*70.);float wet=smoothstep(.16,.02,vP.y+.05*(n-.5));col=vC*(.82+.22*n+.10*n2);col=mix(col,col*.55,wet);gloss=wet*.9;N=normalize(N+vec3(n-.5,0.,vn(vP.zx*9.)-.5)*.16);
vec2 s=vP.xz-uCast.xy;vec2 dir=normalize(-uSun.xz);float al=dot(s,dir),ac=dot(s,vec2(-dir.y,dir.x));col*=1.-.55*smoothstep(1.,.2,length(vec2((al-uCast.z*.5)/(uCast.z*.62),ac/(uCast.w))));}
float d=max(dot(N,uSun)*.6+.4,0.);vec3 amb=mix(uMid,uHor,.5+.5*N.y)*.55+.16;vec3 c=col*(amb+uSunC*uGlow*d*d*1.05+.14+.30*max(dot(N,V),0.)*(1.-step(.5,uMat)))*uLight;
float fr=pow(1.-max(dot(N,V),0.),4.);c+=sky(reflect(-V,N))*fr*(.18+gloss*.7);c+=uSunC*uGlow*pow(max(dot(N,normalize(uSun+V)),0.),60.)*gloss*.9;c+=uSunC*uGlow*pow(1.-max(dot(N,V),0.),3.)*max(dot(-V,uSun),0.)*.55*step(uMat,.5);
float dist=length(uE-vP);c=mix(c,uHor,(1.-exp(-max(dist-4.,0.)*.0135)));o=vec4(c,1.);}`;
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
function person() {
  const m = new Mesh(), skin = hex('#D0936C'), suit = hex('#0F3B49'), trim = hex('#FF7E4D'), hair = hex('#2A1810'), brd = hex('#FF6F47'), wht = hex('#FFF0DC'), aq = hex('#1FB8B4');
  const seg = (pts, col) => { for (let i = 1; i < pts.length; i++) m.limb(pts[i - 1][0], pts[i][0], pts[i - 1][1], pts[i][1], col); };
  seg([[[-.12, .04, .03], .036], [[-.122, .30, .035], .056], [[-.115, .47, .005], .052]], skin); seg([[[.13, .04, -.03], .036], [[.132, .30, -.02], .056], [[.12, .47, 0], .052]], skin);
  m.limb([-.13, .034, -.10], [-.12, .036, .04], .030, .038, skin).limb([.14, .034, -.16], [.13, .036, -.02], .030, .038, skin);
  seg([[[-.115, .47, .005], .060], [[-.10, .70, .01], .080], [[-.075, .88, .01], .092]], suit); seg([[[.12, .47, 0], .060], [[.10, .70, .01], .080], [[.075, .88, .01], .092]], suit);
  m.grid(40, 34, (u, w) => {   // torso: an oval that narrows at the waist and widens to the shoulders
    const a = u * Math.PI * 2, y = lerp(.80, 1.43, w), k = (q, pts) => { for (let i = 1; i < pts.length; i++) if (q <= pts[i][0]) { let t = (q - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]); t = t * t * (3 - 2 * t); return lerp(pts[i - 1][1], pts[i][1], t); } return pts[pts.length - 1][1]; };
    const rx = k(w, [[0, .02], [.08, .150], [.20, .168], [.42, .140], [.72, .182], [.86, .176], [.95, .11], [1, .045]]), rz = k(w, [[0, .02], [.08, .105], [.20, .118], [.42, .096], [.72, .115], [.86, .098], [.95, .066], [1, .045]]);
    return [Math.cos(a) * rx, y, Math.sin(a) * rz * (1 - .10 * Math.exp(-Math.pow(Math.cos(a) * 5, 2)) * (Math.sin(a) > 0 ? 1 : 0))];
  }, (u, w) => (w > .60 && w < .66) ? trim : suit);
  seg([[[-.165, 1.345, 0], .066], [[-.225, 1.20, .02], .052], [[-.262, 1.06, .03], .043]], suit); seg([[[-.262, 1.06, .03], .040], [[-.262, .92, -.02], .036], [[-.250, .80, -.07], .026]], skin); m.limb([-.250, .79, -.075], [-.243, .72, -.095], .032, .026, skin);
  seg([[[.165, 1.345, 0], .066], [[.245, 1.21, .01], .052], [[.292, 1.07, .03], .043]], suit); seg([[[.292, 1.07, .03], .040], [[.315, .93, .06], .036], [[.33, .82, .085], .026]], skin); m.limb([.33, .81, .09], [.325, .75, .10], .032, .028, skin);
  m.limb([0, 1.38, 0], [0, 1.50, -.005], .052, .050, skin).limb([0, 1.56, -.015], [0, 1.605, -.012], .082, .092, skin).limb([0, 1.60, .012], [0, 1.628, .004], .098, .096, hair).limb([-.03, 1.535, .045], [-.02, 1.60, .04], .055, .070, hair).limb([.03, 1.535, .045], [.02, 1.60, .04], .055, .070, hair);
  const half = q => .262 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(q * 2 - 1.03), 6)), .40) * (1 - .14 * q * q), cs = Math.cos(.13), sn = Math.sin(.13);
  const B = (u, w, k) => { const y = lerp(-.53, .53, w), x = (u * 2 - 1) * half(w), t = .034 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u * 2 - 1), 8)), .5) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(w * 2 - 1), 14)), .5) * k; return [.52 + (x * cs - y * sn) * .92, .90 + x * sn + y * cs, .03 + t + x * .28]; };
  m.foil(30, 44, B, (u, w) => { const x = Math.abs(u - .5); return w > .62 && w < .67 ? wht : w > .69 && w < .72 ? wht : w < .24 && x < .30 && x > .22 ? wht : w >= .72 ? aq : brd; });
  return m;
}
function sand() { return new Mesh().grid(90, 90, (u, w) => { const x = lerp(-13, 0, Math.pow(u, .55)), z = 3.2 - 62 * Math.pow(w, 2), q = Math.min(1, Math.max(0, (z - .7) / 1.9)), r = Math.max(0, -.78 - .15 * Math.sin(z * 1.1) + .42 * q * q * (3 - 2 * q) - x); return [x, -.045 + .115 * r - .004 * r * r + .012 * Math.sin(x * 5 + z * 3) * Math.min(1, Math.max(0, r - .5)), z]; }, hex('#F2C391')); }
function headland() { return new Mesh().grid(90, 26, (u, w) => { const x = lerp(-46, 17, u), k = Math.sin(Math.PI * Math.min(1, u * 1.02)), n = .5 + .28 * Math.sin(u * 17) + .2 * Math.sin(u * 41 + 2) + .1 * Math.sin(u * 83), edge = Math.min(1, (1 - u) * 7); return [x + 1.2 * Math.sin(w * 9 + u * 20) * (1 - w), -.3 + (5.4 + 1.5 * n) * Math.pow(k, .6) * edge * Math.min(1, w * 3.4) * (1 - .12 * w), -62 - w * 13 - 2.5 * Math.sin(u * 23)]; }, hex('#D9704E')); }
function fin() {
  const m = new Mesh(), g = hex('#587482'), d = hex('#2F434D');
  // side outline: a curved leading edge, a rounded tip that hooks back, and a hollow trailing edge
  const F = (x0, z0, h, base, sweep, th) => (u, q, k) => { const y = h * q, le = sweep * (q * .72 + .28 * q * q), te = base + (sweep + .06 - base) * Math.pow(q, .80) - base * .20 * Math.sin(Math.PI * q) * (1 - q * .3) + .05 * Math.exp(-Math.pow(q * 7, 2)), end = Math.sqrt(Math.max(0, 1 - Math.pow(q, 7))), mid = (le + te) / 2, half = Math.max(.002, (te - le) / 2 * end); return [z0 + mid + (u * 2 - 1) * half, y - .05, x0 + k * th * Math.pow(Math.max(0, u * (1 - u) * 4), .55) * Math.pow(Math.max(0, 1 - q), .6)]; };
  const shade = (u, w) => { const t = Math.min(1, Math.max(0, w * 1.5 - .5)); return g.map((c, i) => lerp(c, d[i], t)); };
  m.foil(40, 60, F(0, -.42, .66, .86, .60, .07), shade).foil(24, 34, F(-.05, 1.55, .32, .24, .30, .024), shade); return m;
}
function fluke() {
  const m = new Mesh(), g = hex('#3A5162'), d = hex('#22333F'), W = hex('#DCE8EA'), rnd = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  const lean = y => .20 * Math.pow(Math.max(0, 1 - y), 2) - .10 * y * y;
  m.grid(40, 40, (u, w) => { const a = u * Math.PI * 2, y = lerp(-.3, .80, w), r = lerp(.42, .070, Math.pow(w, .55)) + .03 * Math.pow(w, 9); return [Math.cos(a) * r * lerp(.72, 1.35, w * w), y, Math.sin(a) * r * lerp(1.15, .62, w) + lean(y)]; }, g);
  const F = (u, q, k) => { const s = u * 2 - 1, a = Math.abs(s), x = s * 1.18 * (1 - .05 * a * a), le = .70 + .40 * Math.pow(a, .72) - .30 * Math.pow(a, 3.2), te = .93 + .30 * Math.pow(a, .55) - .52 * Math.pow(a, 3) + .018 * Math.sin(a * 34) * Math.min(1, a * 4) * (1 - a), y = lerp(le, Math.max(te, le + .004), q), t = (.060 * (1 - .86 * a) + .004) * Math.pow(Math.max(0, q), .5) * Math.pow(Math.max(0, 1 - q), .8) * 2.2; return [x, y, k * t + lean(y) - .20 * a * a + .16 * Math.sin(a * 2.4) * q]; };
  m.foil(170, 34, F, (u, w) => { const a = Math.abs(u * 2 - 1), n = Math.sin(u * 41 + Math.sin(w * 7) * 1.4) + .7 * Math.sin(u * 77 - w * 11 + 1) + .4 * Math.sin(u * 23 + w * 19), e = Math.min(1, Math.max(0, (w - .08) * 6)) * Math.min(1, Math.max(0, (.86 - w) * 5)) * Math.min(1, Math.max(0, (a - .14) * 8)) * Math.min(1, Math.max(0, (.9 - a) * 7)), t = Math.min(1, Math.max(0, (n - .35) * 1.6)) * e; return g.map((c, i) => lerp(lerp(c, d[i], a * a * .8), W[i], t * .85)); });
  for (let i = 0; i < 260; i++) { const s = (rnd(i, 1) * 2 - 1), a = Math.abs(s), x = s * 1.12, top = .70 + .40 * Math.pow(a, .72) - .30 * Math.pow(a, 3.2), f = Math.pow(rnd(i, 2), 2.2), y = top - .015 - f * .62, r = (.0022 + rnd(i, 3) * .0042) * (1 - f * .3); if (y > .02) m.limb([x, y, -.12 * a * a + rnd(i, 5) * .06], [x, y + r * (2.4 - 2 * f), -.12 * a * a + rnd(i, 5) * .06], r, r * .3, hex('#F2FFFF')); }
  return m;
}

/* ---------- looks ---------- */
const LOOK = {
  clear: { top: '#05202B', mid: '#0C6480', hor: '#9BE8E2', sunC: '#FFF0C8', glow: .85, deep: '#02303F', aqua: '#1FC7BE', cloud: .12, light: 1.02 },
  low: { top: '#0C1428', mid: '#7C3A63', hor: '#FFA06E', sunC: '#FFB070', glow: 1.15, deep: '#0A2136', aqua: '#2FA9AE', cloud: .42, light: .92 },
  cloud: { top: '#07202A', mid: '#3A6B78', hor: '#BBD8D6', sunC: '#EAF4EE', glow: .42, deep: '#06323F', aqua: '#34AFA9', cloud: .8, light: .95 },
  rain: { top: '#08181E', mid: '#29434D', hor: '#7F9A9F', sunC: '#CFE0E2', glow: .16, deep: '#07252F', aqua: '#2C7F82', cloud: 1, light: .74 }
};
export const skyTop = m => LOOK[m].top;

export function createScene(canvas, { kind = 'wave', maxDpr = 1.6, keep = false } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power', preserveDrawingBuffer: keep }); if (!gl) return null;
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const S = prog(SKY_V, SKY_F), W = prog(SEA_V, SEA_F), O = prog(OBJ_V, OBJ_F), Rn = prog(SKY_V, RAIN_F);
  const buf = (P, data, idx, layout) => { const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); const st = layout.reduce((s, l) => s + l[1], 0) * 4; let o = 0; for (const [n, k] of layout) { const l = gl.getAttribLocation(P.p, n); if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, st, o); } o += k * 4; } if (idx) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW); } return { a, n: idx ? idx.length : 3 }; };
  const L9 = [['aPos', 3], ['aNor', 3], ['aCol', 3]], ob = m => buf(O, m.v, m.idx, L9), sm = seaMesh();
  const quad = buf(S, [-1, -1, 3, -1, -1, 3], null, [['p', 2]]), quad2 = buf(Rn, [-1, -1, 3, -1, -1, 3], null, [['p', 2]]), sea = buf(W, sm.v, sm.idx, [['aB', 2], ['aC', 2], ['aP', 2], ['aTC', 2], ['aTP', 2], ['aM', 3]]);
  const things = kind === 'wave' ? { sand: ob(sand()), person: ob(person()), head: ob(headland()) } : { it: ob(kind === 'shark' ? fin() : fluke()), head: ob(headland()) };
  const look = m => { const l = LOOK[m]; return { top: hex(l.top), mid: hex(l.mid), hor: hex(l.hor), sunC: hex(l.sunC), deep: hex(l.deep), aqua: hex(l.aqua), glow: l.glow, cloud: l.cloud, light: l.light }; };
  let now = null, goal = null, scaleK = 1;
  const pack = o => ({ ...look(o.mood), face: o.face, chop: o.chop, day: o.day, rain: o.rain ? 1 : 0, people: o.people === false ? 0 : 1 });
  const ease = (a, b, k) => Array.isArray(a) ? a.map((x, i) => lerp(x, b[i], k)) : typeof a === 'number' ? lerp(a, b, k) : b;
  function draw(t, view) {
    const c = now, dpr = Math.min(maxDpr, globalThis.devicePixelRatio || 1) * scaleK, w = Math.max(2, Math.round(canvas.clientWidth * dpr)), h = Math.max(2, Math.round(canvas.clientHeight * dpr)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h); const asp = w / h, M = Math.max(c.face * 1.12, 1.95), H = c.face / M, v = view || (kind === 'wave' ? { eye: [-.74, .58, 3.55], at: [.08, .86, -1], fov: .70 } : kind === 'shark' ? { eye: [.95, .30, 2.55], at: [.30, .27, 0], fov: .58 } : { eye: [-.55, .34, 3.3], at: [.02, .56, 0], fov: .60 });
    const F = norm(v.at.map((x, i) => x - v.eye[i])), R = norm(cross(F, [0, 1, 0])), U = cross(R, F), ty = Math.tan(v.fov / 2) * (asp < 1.05 ? 1.05 / asp : 1), tx = ty * asp, n = .05, f = 200, d = a => a[0] * v.eye[0] + a[1] * v.eye[1] + a[2] * v.eye[2];
    const vw = [R[0], U[0], -F[0], 0, R[1], U[1], -F[1], 0, R[2], U[2], -F[2], 0, -d(R), -d(U), d(F), 1], pr = [1 / tx, 0, 0, 0, 0, 1 / ty, 0, 0, 0, 0, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0], vp = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += pr[k * 4 + j] * vw[i * 4 + k]; vp[i * 4 + j] = s; }
    const el = .07 + .55 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, c.day))), 1.1), sx = view && view.sun ? view.sun : kind === 'wave' ? [lerp(.42, -.40, c.day), el, -.85] : kind === 'shark' ? [.62, .17, -.8] : [-.35, .14, -.9], sun = norm(sx);
    const common = P => { gl.useProgram(P.p); const s3 = (k, x) => P.u[k] && gl.uniform3fv(P.u[k], x), s1 = (k, x) => P.u[k] && gl.uniform1f(P.u[k], x); s3('uTop', c.top); s3('uMid', c.mid); s3('uHor', c.hor); s3('uSun', sun); s3('uSunC', c.sunC); s1('uGlow', c.glow); s3('uE', v.eye); s1('uT', t); s1('uLight', c.light); if (P.u.uVP) gl.uniformMatrix4fv(P.u.uVP, false, vp); return { s3, s1 }; };
    const go = m => { gl.bindVertexArray(m.a); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); };
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); let q = common(S); q.s3('uR', R); q.s3('uU', U); q.s3('uF', F); gl.uniform2f(S.u.uTan, tx, ty); q.s1('uCloud', c.cloud); gl.bindVertexArray(quad.a); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
    q = common(O); const at = (x, y, z, s) => gl.uniform4f(O.u.uAt, x, y, z, s), px = -.86, pz = .35;
    gl.uniform4f(O.u.uCast, px, pz, Math.min(1.6, 1.7 / M * .9), .10 * 1.95 / M + .03);
    q.s1('uMat', 2); at(0, 0, 0, 1); go(things.head);
    if (kind === 'wave') { q.s1('uMat', 1); at(0, 0, 0, 1); go(things.sand); if (c.people > .5) { q.s1('uMat', 0); at(px, -.01, pz, 1 / M); go(things.person); } }
    else { q.s1('uMat', 0); at(0, kind === 'shark' ? 0 : -.02 + .02 * Math.sin(t * .7), 0, 1); go(things.it); }
    q = common(W); q.s3('uDeep', c.deep); q.s3('uAqua', c.aqua); q.s3('uSand', hex('#EBC48C')); q.s1('uChop', c.chop); q.s1('uH', kind === 'wave' ? H : 0); q.s1('uPeel', .5 + .5 * Math.sin(t * .22)); q.s1('uCalm', kind === 'wave' ? 0 : 1); gl.uniform4f(W.u.uBody, kind === 'shark' ? .55 : 0, 0, kind === 'shark' ? 1.75 : .6, kind === 'shark' ? .30 : kind === 'whale' ? .45 : 0); go(sea);
    if (c.rain > .3) { gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); q = common(Rn); q.s1('uAsp', asp); gl.bindVertexArray(quad2.a); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  }
  let raf = 0, last = 0, t0 = 0, slow = 0, count = 0;
  const loop = ms => {
    raf = requestAnimationFrame(loop); if (ms - last < 30) return; const dt = Math.min(.1, (ms - last) / 1000); last = ms;
    const k = 1 - Math.exp(-dt * 5); for (const x in goal) now[x] = ease(now[x], goal[x], k); t0 += dt; draw(t0);
    if (++count > 20) { slow = slow * .9 + (dt > .055 ? .1 : 0); if (slow > .6 && scaleK > .55) { scaleK *= .8; slow = 0; count = 0; } }   // a slower phone gets a softer picture, not a jerky one
  };
  return {
    set(o) { goal = pack(o); if (!now || !raf) { now = { ...goal }; draw(t0 || 2); } },
    start() { if (!raf && now) { last = performance.now(); raf = requestAnimationFrame(loop); } }, stop() { cancelAnimationFrame(raf); raf = 0; },
    still(o, t, view) { now = pack(o); draw(t, view); }, get running() { return !!raf; }
  };
}

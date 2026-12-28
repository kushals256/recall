/* The sea of messages behind the page. Plain WebGL2, no libraries, nothing loaded from elsewhere.

   One camera, sinking as you scroll. Above the water: a sky, and a swell made of chat bubbles.
   Below it: older messages hanging in the dark, down to a seabed of the very first ones.
   They keep out of the way: never behind words, never in a pile. While you search, what doesn't match sinks.

   Screen maths (CSS pixels): a point at height y and distance d lands at  horizon - F * (y - cam) / d.
   The waterline belongs to the page: it sits at the hero's bottom edge and scrolls with it. */
window.Sea = (() => {
  const canvas = document.getElementById("sea");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "low-power", depth: false, stencil: false });
  if (!gl) { document.documentElement.classList.add("no-sea"); return null; }

  const NEAR = 7;                    // distance where 1 page pixel = 1 scene pixel
  const DX = 2.7, DZ = 1.9, FAR = 104, ZONES = 12;
  const PPU = 187.5;                   // atlas pixels per scene unit
  const chats = window.CHATS;

  /* ---------- shaders ---------- */
  const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec2 uRes; uniform float uT, uF, uHz, uH, uW, uCx, uAmp, uTotal, uDepth, uFloor;
uniform vec4 uRip[8]; uniform vec3 uPtr; uniform vec4 uTorch; uniform vec2 uSun;
uniform sampler2D uNoise;

// height, slope across, slope away, of the swell at p = (x, distance)
vec3 swell(vec2 p){
  vec3 s = vec3(0.); float A;
  #define W(AX,AZ,K,AM,SP,PH) A = (AX*p.x + AZ*p.y)*K + uT*SP + PH; s += AM*vec3(sin(A), cos(A)*K*AX, cos(A)*K*AZ);
  W( .34, .94,  .27, .36, .50, 0.0)
  W(-.60, .80,  .46, .19, .68, 1.7)
  W( .86, .51,  .81, .085, .98, 4.1)
  W(-.18, .98, 1.50, .035, 1.4, 2.2)
  s *= uAmp;
  for (int i = 0; i < 8; i++) {
    vec4 r = uRip[i]; float age = uT - r.z;
    if (r.w <= 0. || age <= 0. || age > 6.) continue;
    vec2 q = p - r.xy; float l = length(q) + .001, front = age*7.5, w = 1.3 + age*.5;
    float wave = (l-front)/w; float env = exp(-wave*wave) * exp(-age*.62) * r.w, ph = (l-front)*2.3;
    s.x += env*cos(ph); s.yz -= (q/l)*sin(ph)*2.3*env;
  }
  vec2 q = p - uPtr.xy; float R = 1.1 + uPtr.y*.09, e = exp(-dot(q,q)/(R*R))*uPtr.z;
  s.x += e; s.yz -= 2.*q/(R*R)*e;
  return s;
}
// where the water meets the glass, in page pixels
float waterline(float x){
  return uW + (sin(x*.0042 + uT*.8)*6. + sin(x*.0117 - uT*1.15)*3.2 + sin(x*.0230 + uT*1.9)*1.3)*min(1., uRes.x/900.);
}
// the colour of the water, k = 0 at the surface, 1 at the seabed
vec3 deep(float k){
  vec3 c = mix(vec3(.196,.420,.500), vec3(.068,.279,.346), smoothstep(0., .07, k));
  c = mix(c, vec3(.037,.181,.244), smoothstep(.06, .24, k));
  c = mix(c, vec3(.035,.115,.145), smoothstep(.22, .50, k));
  return mix(c, vec3(.066,.080,.062), smoothstep(.48, .92, k));
}
vec3 water(float down){ return deep(clamp(down/uTotal, 0., 1.)) + vec3(.155,.225,.215)*exp(-max(down, 0.)/230.); }
`;

  const BACK_VS = `#version 300 es
void main(){ vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1)*4. - 1.; gl_Position = vec4(p, 0., 1.); }`;

  const BACK_FS = COMMON + `
out vec4 o; uniform float uPx;
vec3 sky(vec2 a){
  float e = max(a.y, 0.);
  vec3 c = mix(vec3(.995,.890,.735), vec3(.819,.902,.945), smoothstep(0., .17, e));
  c = mix(c, vec3(.440,.730,.925), smoothstep(.11, .60, e));
  vec2 q = vec2(a.x*.34, e*.86);
  float n = texture(uNoise, q*.8 + vec2(uT*.0011, .10)).r;
  float m = texture(uNoise, q*1.9 + vec2(n*.16 - uT*.0016, .37)).g;
  float cl = smoothstep(.47, .72, n*.60 + m*.44) * smoothstep(.015, .13, e);
  vec3 lit = mix(vec3(1.,.900,.790), vec3(1.,.990,.960), smoothstep(.06, .34, e));
  c = mix(c, lit, cl*.61);
  c -= (1. - smoothstep(.0, .10, abs(n*.60 + m*.44 - .485)))*.030*smoothstep(.05,.2,e);   // pigment gathers at a wash's edge
  float r = length((a - uSun)*vec2(1., 1.02));
  float radius = min(.0465, min(uRes.x*.058, uRes.x <= 620. ? 23. : 56.)/uF);
  c = mix(c, vec3(1.,.796,.458), exp(-r*4.7)*.78); c += vec3(1.,.80,.42)*exp(-r*13.)*.30;
  return mix(c, vec3(1.,.985,.900), (1. - smoothstep(radius-.002, radius, r)));
}
vec3 seaTop(vec2 px){
  float d = uF*uH/max(px.y - uHz, .01); vec2 p = vec2((px.x - uRes.x*.5)*d/uF + uCx, d);
  vec3 s = swell(p); float near = exp(-d*.028);
  vec2 w = texture(uNoise, p*vec2(.050,.032) + vec2(uT*.010, uT*.018)).rg + texture(uNoise, p*vec2(.13,.07) - vec2(uT*.015, -uT*.022)).gr - 1.;
  vec3 n = normalize(vec3(-s.y - w.x*.55*near, 1., s.z + w.y*.55*near));
  vec3 v = normalize(vec3((px.x - uRes.x*.5)/uF, -(px.y - uHz)/uF, -1.));
  vec3 r = reflect(v, n); r.y = abs(r.y);
  vec3 up = sky(vec2(r.x, r.y)/max(-r.z, .25));
  float fr = .04 + .96*pow(1. - max(dot(-v, n), 0.), 4.);
  vec3 c = mix(vec3(.028,.348,.500), up, clamp(fr*.91, 0., .90));
  vec3 sd = normalize(vec3(uSun, -1.)); float g = max(dot(r, sd), 0.);
  c += vec3(1.,.86,.58)*(pow(g, 260.)*1.15 + pow(g, 22.)*.13);
  return mix(c, vec3(.965,.915,.815), 1. - exp(-d*.0115));
}
vec3 under(vec2 px){
  float down = px.y - uW; vec3 c = water(down);
  if (uH < 0. && px.y < uHz) {                                   // the surface, seen from below
    float d = uF*(-uH)/(uHz - px.y); vec2 p = vec2((px.x - uRes.x*.5)*d/uF + uCx, d);
    vec3 s = swell(p);
    float web = 1. - abs(texture(uNoise, p*.055 + vec2(uT*.012, uT*.017)).r + texture(uNoise, p*.075 - vec2(uT*.016, uT*.010)).g - 1.)*3.4;
    float lit = clamp(.30 - s.z*.9 + s.y*.35, 0., 1.) + max(web, 0.)*.40;
    c = mix(c, mix(vec3(.24,.49,.56), vec3(.86,.96,.93), lit), exp(-d*.060)*.92);
  }
  vec2 q = px - vec2(uRes.x*(.5 + uSun.x), uW - 520.); float a = q.x/max(q.y, 1.);   // light through the swell
  float ray = texture(uNoise, vec2(a*.55 + uT*.006, .13 + uT*.003)).r * texture(uNoise, vec2(a*1.35 - uT*.008, .71)).g;
  c += vec3(.62,.86,.80)*smoothstep(.17, .46, ray)*exp(-max(down, 0.)/900.)*smoothstep(0., 260., down + 60.)*.30;
  float hf = uH - uFloor;                                        // the seabed
  if (px.y > uHz && hf < 26.) {
    float d = uF*hf/(px.y - uHz); vec2 p = vec2((px.x - uRes.x*.5)*d/uF, d);
    float sand = texture(uNoise, p*.030).r*.7 + texture(uNoise, p*vec2(.05,.26)).g*.5;
    c = mix(c, vec3(.150,.142,.066)*(.55 + sand*.8), exp(-d*.075));
  }
  vec2 t = px - uTorch.xy; c += vec3(.34,.30,.19)*exp(-dot(t,t)/(uTorch.z*uTorch.z*2.2))*uTorch.w*.42;
  return c;
}
void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y*uPx - gl_FragCoord.y)/uPx;
  float m = px.y - waterline(px.x); vec3 c;
  if (m < 0.) {
    c = px.y < uHz || uH <= 0. ? sky(vec2(px.x - uRes.x*.5, uHz - px.y)/uF) : seaTop(px);
    if (px.y < uHz) c = mix(c, vec3(.985,.925,.805), exp(-(uHz - px.y)/uF*26.)*.75);
    c *= 1. - .20*exp(m/7.);
  } else {
    c = under(px) + vec3(.30,.35,.32)*exp(-m/13.);
  }
  c = mix(c, vec3(.95,.99,.97), exp(-abs(m)/1.15)*.85);
  float g = texture(uNoise, gl_FragCoord.xy/512.).a - .5;          // paper grain, and no banding
  o = vec4(c + g*(m < 0. ? .030 : .020), 1.);
}`;

  const TILE_VS = COMMON + `
uniform int uMode, uM, uLanes; uniform ivec2 uGrid; uniform float uFlow, uRing, uRise, uColumn, uEdge, uBand, uSift; uniform vec2 uFrom;
uniform vec4 uClear; uniform vec2 uHang; uniform vec3 uZone[${ZONES}];
uniform sampler2D uMsg, uLit;
out vec2 vL, vUV; flat out vec2 vHalf; flat out vec4 vA; flat out vec3 vB;
uint pcg(uint v){ uint s = v*747796405u + 2891336453u, w = ((s >> ((s >> 28u) + 4u)) ^ s)*277803737u; return (w >> 22u) ^ w; }
vec4 rnd(uint s){ uvec4 r; r.x = pcg(s); r.y = pcg(r.x); r.z = pcg(r.y); r.w = pcg(r.z); return vec4(r)/4294967295.; }
const vec4 GONE = vec4(2., 2., 2., 1.);
const float DX = ${DX.toFixed(2)}, DZ = ${DZ.toFixed(2)}, FAR = ${FAR.toFixed(1)};   // spacing of the bubbles
void main(){
  vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1)*2. - 1.;
  float ratio = uRes.x*.5/uF;
  vec3 P; vec3 R, U; int m; float d, lit = 0., light = 1., spec = 0., show = 1., say = 1.; vec4 a, b;
  if (uMode == 2) {                                              // hanging in the water: a lane down each side, the rest across the middle
    int lane = gl_InstanceID % uLanes; float V = uHang.y, n = floor((uH + uHz*uHang.x/uF)/V) + 1. - float(gl_InstanceID/uLanes);
    uint seed = uint(int(n) + 70000)*131u + uint(lane)*7919u + 800u; vec4 r = rnd(seed), q = rnd(seed ^ 977u);
    d = uHang.x*(1. + (r.z - .5)*.14);
    float y = (n + float(lane & 1)*.5 + (r.y - .5)*.30)*V, x, px = d/uF;
    m = 20 + int(clamp(-n*V/uDepth, 0., 1.)*float(uM - 60)) + int(mod(float(lane)*13. - n*7., 40.));   // older as you sink, and no two alike near each other
    a = texelFetch(uMsg, ivec2(m, 0), 0); b = texelFetch(uMsg, ivec2(m, 1), 0);
    float edge = (uRes.x*.5 - uEdge)*px, col = min(uColumn*px, edge), room = edge - col - b.x;
    if (lane < 2) {                                              // down the sides: whole bubbles only, and only where there is a side
      if (edge - col < 40.*px) { gl_Position = GONE; return; }
      x = (lane == 0 ? -1. : 1.)*(room > 0. ? col + b.x*.5 + r.x*room : edge - b.x*.5);
    }
    else { float w = 2.*col/float(uLanes - 2); x = -col + (float(lane - 2) + .5)*w + (r.x - .5)*max(w - b.x - 12.*px, 0.); }
    y += sin(uT*.27 + r.z*6.28)*.10; x += sin(uT*.19 + r.w*6.28)*.08;
    if (y > -.9 || y < uFloor + 1.2) { gl_Position = GONE; return; }
    // the sea makes room for words: page pixels from the middle, and below the waterline
    float sx = abs(x)/px - b.x*.5/px, sy = uHz - (y - uH)/px - uW, hy = b.y*.5/px, mist = min(100., uRes.x*.12);
    for (int i = 0; i < ${ZONES}; i++) {
      vec3 z = uZone[i];
      if (sx < z.z) show *= 1. - smoothstep(z.x - 30. - mist, z.x - 30., sy + hy)*(1. - smoothstep(z.y + 30., z.y + 30. + mist, sy - hy));
    }
    if (show < .01) { gl_Position = GONE; return; }
    float ro = (r.w - .5)*.20 + sin(uT*.21 + r.x*6.28)*.02, ya = (q.y - .5)*.60, pi = (q.z - .5)*.35;
    R = vec3(cos(ro)*cos(ya), sin(ro), sin(ya)); U = vec3(-sin(ro), cos(ro)*cos(pi), sin(pi));
    P = vec3(x, y, d);
  } else {                                                       // afloat on the swell, or lying on the seabed
    int row = gl_InstanceID/uGrid.x, col = gl_InstanceID - row*uGrid.x;
    float st = uFlow/DZ, whole = floor(st); int id = int(whole) - row;
    vec4 r = rnd(uint(id + 200000)*2099u + uint(col)*37u + uint(uMode)*977u);
    d = FAR - (float(row) + st - whole + (r.z - .5)*.7)*DZ;
    float x = (float(col) - float(uGrid.x - 1)*.5 + (r.x - .5)*.30 + ((id & 1) == 0 ? .25 : -.25))*DX;
    if (d < 1.2 || abs(x - uCx) > d*ratio + 2.2 || d > uBand) { gl_Position = GONE; return; }
    m = uMode == 0 ? ((col*47 + id*31 + int(r.w*5.)) % uM + uM) % uM : uM - 1 - int(r.y*r.y*float(uM)*.6);
    a = texelFetch(uMsg, ivec2(m, 0), 0); b = texelFetch(uMsg, ivec2(m, 1), 0);
    if (uMode == 0) {
      vec3 s = swell(vec2(x, d));
      float up = smoothstep(0., 1., (uRise - d)/9.);
      float tilt = .74 + s.z*1.15 + (r.y - .5)*.16, roll = s.y*.9 + (r.w - .5)*.07;
      lit = texelFetch(uLit, ivec2(m, 0), 0).r * smoothstep(0., 5., uRing - distance(vec2(x, d), uFrom));
      tilt = mix(tilt, 1.25, lit*.7);
      R = normalize(vec3(cos(roll), sin(roll), 0.)); U = vec3(-sin(roll)*sin(tilt), sin(tilt), cos(tilt));
      P = vec3(x, s.x + b.y*.36*sin(tilt) - (1. - up)*1.4 + lit*(.34 + .10*sin(uT*1.6 + r.x*9.)), d);
      light = clamp(.72 - s.z*1.7 + s.y*.5 + (r.x - .5)*.16, 0., 1.);
      vec3 nn = normalize(vec3(-s.y*1.5 + (r.x - .5)*.22, 1., s.z*1.5 + (r.w - .5)*.22));
      vec3 v = normalize(vec3((x - uCx)/d, -uH/d, -1.));
      spec = pow(max(dot(reflect(v, nn), normalize(vec3(uSun, -1.))), 0.), 46.);
      b.xy *= 1. + lit*(.10 + smoothstep(16., 70., d)*.9);
      if (uH > 0.) {                                             // what didn't match sinks, and the water clears around what did
        vec2 at = vec2(uRes.x*.5 + uF*(P.x - uCx)/d, uHz - uF*(P.y - uH)/d);
        float rest = uSift*(1. - lit), gone = uSift*(1. - smoothstep(.80, 1.12, length((at - uClear.xy)/uClear.zw)));
        P.y -= rest*.22 + gone*.7; show = (1. - rest*.42)*(1. - gone); say = 1. - rest*.72;
      }
    } else {
      float dune = sin(x*.21 + 1.)*.25 + sin(d*.33 + x*.08)*.20;
      float ya = (r.x - .5)*1.7, ti = .16 + r.y*.42;
      R = vec3(cos(ya), .05*(r.z - .5), sin(ya)); U = vec3(-sin(ya)*cos(ti), sin(ti), cos(ya)*cos(ti));
      P = vec3(x, uFloor + dune + .05 + sin(ti)*b.y*.5, d);
    }
  }
  vec2 halfSize = b.xy*.5; float pad = 1.5*d/uF + lit*.34;
  vec2 l = k*(halfSize + pad);
  P += R*l.x + U*l.y;
  gl_Position = vec4(2.*uF*(P.x - uCx)/uRes.x, P.z*(1. - 2.*uHz/uRes.y) + 2.*uF*(P.y - uH)/uRes.y, 0., P.z);
  if (P.z < .3) gl_Position = GONE;
  vL = l; vHalf = halfSize; vUV = mix(a.xy, a.zw, vec2(l.x, -l.y)/halfSize*.5 + .5);
  vA = vec4(b.z, lit, light, spec); vB = vec3(d, say, show);
}`;

  const TILE_FS = COMMON + `
uniform int uMode; uniform sampler2D uAtlas; uniform float uPx;
in vec2 vL, vUV; flat in vec2 vHalf; flat in vec4 vA; flat in vec3 vB; out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y*uPx - gl_FragCoord.y)/uPx;
  float side = px.y - waterline(px.x), d = vB.x, sent = vA.x, lit = vA.y;
  float show = (uMode == 0 && uH > 0.) ? (1. - smoothstep(-1., 1., side)) : smoothstep(-1., 1., side);
  if (show <= 0.) discard;
  // a bubble: round corners, one of them the tail
  vec2 q = vL; float rad = min(.155, vHalf.y);
  if (q.y < 0. && (sent > .5 ? q.x > 0. : q.x < 0.)) rad *= .28;
  vec2 e = abs(q) - vHalf + rad; float sd = min(max(e.x, e.y), 0.) + length(max(e, 0.)) - rad;
  float aa = max(fwidth(sd), 1e-4), body = 1. - smoothstep(-aa*.75, aa*.75, sd);
  float ink = texture(uAtlas, vUV).r * step(sd, 0.);
  const vec3 CREAM = vec3(.988,.982,.945), SKY = vec3(.720,.872,.962), INK = vec3(.150,.155,.055), GOLD = vec3(1.,.868,.510);
  vec3 c; float al = body;
  if (uMode == 0 && uH > 0.) {
    vec3 paper = mix(CREAM, SKY, sent);
    paper = mix(paper*vec3(.37,.62,.76), paper, vA.z);
    paper = mix(paper*vec3(.37,.69,.82), paper, smoothstep(-vHalf.y, -vHalf.y + .17, vL.y));      // its foot is in the water
    c = mix(paper, INK, ink*.80*vB.y);
    c = mix(c, mix(vec3(.08,.408,.567), vec3(.84,.93,.95), vA.z), (1. - exp(-d*.026))*.72);         // far off it is just sea
    c += vec3(1.,.84,.52)*vA.w*(.22 + .80*smoothstep(8., 50., d))*(1. - ink*.8);
    c = mix(c, vec3(.968,.915,.812), 1. - exp(-pow(d*.0125, 1.6)));
    c = mix(c, mix(GOLD, INK, ink*.92) + vec3(.04,.05,.03)*(1. - ink), lit*.95);
    al = max(body, lit*.80*exp(-max(sd, 0.)*7.5));
    if (body < .5) c = mix(c, vec3(1.,.80,.36), lit*(1. - body));
    al *= (1. - smoothstep(88., 103., d))*vB.z;
  } else if (uMode == 0) {                                       // the same bubbles from underneath
    vec3 w = water(side);
    c = mix(mix(vec3(.13,.34,.40), vec3(.30,.57,.62), vA.z), w, 1. - exp(-d*.050));
    al = body*.86*exp(-d*.045);
  } else {
    float day = uMode == 1 ? 0. : 1. - smoothstep(60., 620., side), fade = uMode == 1 ? exp(-(d - 8.)*.085) : vB.z;
    vec3 w = deep(1.), paper = mix(vec3(.93,.92,.85), vec3(.67,.82,.93), sent);
    vec2 t = px - uTorch.xy; float beam = exp(-dot(t,t)/(uTorch.z*uTorch.z))*uTorch.w;
    vec3 say = mix(paper, vec3(1.,.96,.84), beam);
    if (uMode == 1) {                                            // on the seabed they cover each other
      c = mix(w, paper, (.13 + beam*.30)*fade) + vec3(.13,.10,.03)*beam*fade;
      c = mix(c, say, ink*min(.42 + beam*.62, .95)*fade);
      al = body*exp(-max(d - 9., 0.)*.055);
    } else {                                                     // hanging, they're thin: pale paper in the shallows, then mostly the writing
      float sheet = (mix(.085, .42, day) + beam*.24)*fade, words = min(mix(.50, .72, day) + beam*.45, .95)*fade;
      c = mix(paper + vec3(.10,.07,0.)*beam, mix(say, vec3(.05,.21,.27), day), ink);
      al = body*mix(sheet, words, ink);
    }
  }
  o = vec4(c, 1.)*al*show;
}`;

  const DUST_VS = COMMON + `
uniform float uPx; out float vS;
uint pcg(uint v){ uint s = v*747796405u + 2891336453u, w = ((s >> ((s >> 28u) + 4u)) ^ s)*277803737u; return (w >> 22u) ^ w; }
void main(){
  uint a = pcg(uint(gl_VertexID) + 5u), b = pcg(a), c = pcg(b), e = pcg(c); vec4 r = vec4(a, b, c, e)/4294967295.;
  float d = 5. + r.z*20., V = d*1.3 + 2., y0 = r.y*V - uT*.05*(.4 + r.w), y = y0 + V*floor((uH - y0)/V + .5);
  float x = (r.x*2. - 1.)*(d*uRes.x*.5/uF + 1.) + sin(uT*.13 + r.w*6.28)*.3;
  gl_Position = y > -.3 ? vec4(2., 2., 2., 1.) : vec4(2.*uF*x/uRes.x, d*(1. - 2.*uHz/uRes.y) + 2.*uF*(y - uH)/uRes.y, 0., d);
  gl_PointSize = clamp((1. + r.w*1.8)*11./d, 1., 5.)*uPx; vS = (.18 + .5*r.w)*exp(-d*.05);
}`;
  const DUST_FS = COMMON + `
uniform float uPx; in float vS; out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y*uPx - gl_FragCoord.y)/uPx, t = px - uTorch.xy;
  if (px.y < waterline(px.x)) discard;
  float a = smoothstep(.5, .1, length(gl_PointCoord - .5))*vS*(.55 + 1.6*exp(-dot(t,t)/(uTorch.z*uTorch.z))*uTorch.w);
  o = vec4(vec3(.86,.93,.86)*a, a*.4);
}`;

  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const at = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(p, i), name = u.name.replace("[0]", ""); at[name] = gl.getUniformLocation(p, u.name); }
    return { p, at };
  }

  /* ---------- textures ---------- */
  function noise() {                                             // tileable cloud noise; alpha is plain grain
    const N = 256, out = new Uint8Array(N * N * 4);
    let seed = 7; const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let ch = 0; ch < 2; ch++) {
      const sum = new Float32Array(N * N); let amp = 0.5;
      for (let cells = 5; cells <= 80; cells *= 2, amp *= 0.52) {
        const g = Float32Array.from({ length: cells * cells }, rand);
        for (let y = 0; y < N; y++) {
          const fy = (y / N) * cells, y0 = fy | 0, y1 = (y0 + 1) % cells; let ty = fy - y0; ty = ty * ty * ty * (ty * (ty * 6 - 15) + 10);
          for (let x = 0; x < N; x++) {
            const fx = (x / N) * cells, x0 = fx | 0, x1 = (x0 + 1) % cells; let tx = fx - x0; tx = tx * tx * tx * (tx * (tx * 6 - 15) + 10);
            const a = g[y0 * cells + x0], b = g[y0 * cells + x1], c = g[y1 * cells + x0], d = g[y1 * cells + x1];
            sum[y * N + x] += amp * (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty);
          }
        }
      }
      for (let i = 0; i < sum.length; i++) out[i * 4 + ch] = Math.max(0, Math.min(255, sum[i] * 255));
    }
    for (let i = 3; i < out.length; i += 4) out[i] = rand() * 255;
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, out);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return t;
  }

  function atlas() {                                             // every message, set in type once
    const FS = 33, LH = 40.5, PX = 24, PY = 17, WRAP = 315, SIZE = 2048;
    const c = document.createElement("canvas"); c.width = c.height = 8;
    let x = c.getContext("2d"); const font = `500 ${FS}px "Instrument Sans", system-ui, sans-serif`; x.font = font;
    const cells = chats.map((m, i) => {
      const lines = [""]; for (const word of m.text.split(" ")) {
        const next = lines.at(-1) ? lines.at(-1) + " " + word : word;
        if (x.measureText(next).width > WRAP && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = next;
      }
      return { i, lines, w: Math.ceil(Math.max(...lines.map((l) => x.measureText(l).width))) + PX * 2, h: lines.length * LH + PY * 2 };
    });
    let cx = 0, cy = 0, shelf = 0;
    for (const k of [...cells].sort((a, b) => b.h - a.h)) {
      if (cx + k.w > SIZE) { cx = 0; cy += shelf; shelf = 0; }
      k.x = cx; k.y = cy; cx += k.w; shelf = Math.max(shelf, k.h);
    }
    c.width = SIZE; c.height = cy + shelf; x = c.getContext("2d");
    x.fillStyle = "#000"; x.fillRect(0, 0, c.width, c.height); x.fillStyle = "#fff"; x.font = font; x.textBaseline = "middle";
    const info = new Float32Array(chats.length * 8);
    for (const k of cells) {
      k.lines.forEach((l, n) => x.fillText(l, k.x + PX, k.y + PY + LH * (n + 0.52)));
      info.set([k.x / c.width, k.y / c.height, (k.x + k.w) / c.width, (k.y + k.h) / c.height], k.i * 4);
      info.set([k.w / PPU, k.h / PPU, chats[k.i].who ? 0 : 1, 0], (chats.length + k.i) * 4);
    }
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const an = gl.getExtension("EXT_texture_filter_anisotropic");
    if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    c.width = c.height = 1;
    return { t, info: table(chats.length, 2, info) };
  }
  function table(w, h, data) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, data);
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST);
    return t;
  }

  /* ---------- state ---------- */
  const s = {
    w: 1, h: 1, px: 1, hz: 400, line: 800, total: 5000, column: 580, edge: 12, sun: 0,
    t: 0, last: 0, flow: 0, rise: 999, ring: 999, from: [0, 9], start: 0,
    rip: new Float32Array(32), nextRip: 0,
    ptr: { x: 0, d: 9, z: 0, want: 0, px: -1, py: -1, seen: 0 }, torch: { x: 0, y: 0 }, cx: 0,
    sift: 0, wantSift: 0, clear: [0, 0, 1, 1], zones: new Float32Array(ZONES * 3),
    lit: new Float32Array(chats.length), wantLit: new Float32Array(chats.length), litData: new Float32Array(chats.length * 4),
  };
  let back, tiles, dust, tex, vao, ready = false;

  const F = () => Math.max(s.h, 620) * 1.05;
  const cam = (y = scrollY) => ((s.line - y - s.hz) * NEAR) / F();

  function build() {
    back = program(BACK_VS, BACK_FS); tiles = program(TILE_VS, TILE_FS); dust = program(DUST_VS, DUST_FS);
    const a = atlas(); tex = { noise: noise(), atlas: a.t, msg: a.info, lit: table(chats.length, 1, s.litData) };
    vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    ready = true;
  }

  function size() {
    s.w = canvas.clientWidth; s.h = canvas.clientHeight;
    s.px = Math.min(devicePixelRatio || 1, 1.6, Math.sqrt(2100000 / (s.w * s.h)));
    const w = Math.round(s.w * s.px), h = Math.round(s.h * s.px);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }   // resizing clears it
  }

  function use(g, cy) {
    gl.useProgram(g.p); const u = g.at, f = F(), set = (n, ...v) => u[n] && gl["uniform" + v.length + "f"](u[n], ...v);
    const depth = (s.total * NEAR) / f, end = cam(s.line + s.total - s.h);
    set("uRes", s.w, s.h); set("uPx", s.px); set("uT", s.t); set("uF", f); set("uHz", s.hz); set("uH", cy); set("uW", s.line - scrollY);
    set("uCx", s.cx); set("uAmp", 1); set("uTotal", s.total); set("uDepth", depth);
    set("uFloor", end - ((s.h * 0.94 - s.hz) * NEAR) / f);
    set("uSun", s.sun / f, s.w <= 620 ? 58 / f : .081); set("uPtr", s.ptr.x, s.ptr.d, s.ptr.z);
    const below = scrollY + s.h * 0.5 - s.line, dark = Math.max(0, Math.min(1, below / (s.total * 0.34) - 0.25));
    set("uTorch", s.torch.x, s.torch.y, Math.min(300, s.w * 0.42), dark);
    if (u.uRip) gl.uniform4fv(u.uRip, s.rip);
    [["uNoise", tex.noise], ["uAtlas", tex.atlas], ["uMsg", tex.msg], ["uLit", tex.lit]].forEach(([n, t], i) => {
      if (!u[n]) return; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[n], i);
    });
    return set;
  }

  function draw() {
    const cy = cam(), line = s.line - scrollY, f = F();
    gl.viewport(0, 0, canvas.width, canvas.height);
    use(back, cy); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const set = use(tiles, cy), u = tiles.at;
    const half = (s.w * 0.5) / f, cols = Math.ceil((2 * (FAR * half + 3)) / DX), rows = Math.floor((FAR - 1.5) / DZ);
    gl.uniform1i(u.uM, chats.length); gl.uniform2i(u.uGrid, cols, rows);
    set("uFlow", s.flow); set("uRing", s.ring); set("uRise", s.rise); set("uFrom", ...s.from); set("uColumn", s.column + 28); set("uEdge", s.edge);
    set("uSift", s.sift); set("uClear", s.clear[0], s.clear[1] - scrollY, s.clear[2], s.clear[3]); gl.uniform3fv(u.uZone, s.zones);
    const pass = (mode, count, band) => { gl.uniform1i(u.uMode, mode); set("uBand", band); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); };
    if (line > -40 || cy > -9) pass(0, cols * rows, cy > 0 ? FAR : 46);
    if (line < s.h + 40) {
      const end = cam(s.line + s.total - s.h);
      if (cy - end < 9) { set("uFlow", 0); pass(1, cols * rows, 44); }
      const away = 12.5, gap = 176, lanes = 2 + Math.max(2, Math.round((s.column * 2) / 330));
      set("uHang", away, (gap * away) / f); gl.uniform1i(u.uLanes, lanes); pass(2, (Math.ceil(s.h / gap) + 4) * lanes, 99);
      use(dust, cy); gl.drawArrays(gl.POINTS, 0, 200);
    }
  }

  /* ---------- time ---------- */
  // Never intercept wheel or touch. A scroll or a search invalidates one frame.
  // The surface swells while visible. At depth the sea sleeps between inputs.
  let raf = 0;
  function refresh() {
    if (!raf && ready && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function frame(now) {
    raf = 0;
    if (!ready || document.hidden) return;
    const dt = Math.max(0, Math.min(now - s.last, 50)) / 1000;
    s.last = now;
    const still = calm.matches || document.documentElement.classList.contains("paused");
    if (!still) { s.t += dt; s.flow += dt * 0.22; }
    s.ring = still ? 999 : Math.min(400, s.ring + dt * (22 + s.ring * 0.7));
    const ease = 1 - Math.exp(-dt * 7);
    const p = s.ptr, cy = cam();
    if (p.py > s.hz + 4 && cy > 0 && p.py < s.line - scrollY) {
      const d = Math.min(60, (F() * cy) / (p.py - s.hz)); p.x += (((p.px - s.w / 2) * d) / F() + s.cx - p.x) * ease; p.d += (d - p.d) * ease;
    } else p.want = 0;
    p.z += ((still ? 0 : p.want) - p.z) * (1 - Math.exp(-dt * 4)); p.want *= Math.exp(-dt * 1.4);
    const tx = p.px < 0 ? s.w * (0.5 + 0.28 * Math.sin(s.t * 0.23)) : p.px, ty = p.px < 0 ? s.h * (0.5 + 0.22 * Math.sin(s.t * 0.31)) : p.py;
    s.torch.x += (tx - s.torch.x) * ease; s.torch.y += (ty - s.torch.y) * ease;
    if (!still) s.cx += ((p.px < 0 ? 0 : (p.px / s.w - 0.5) * 0.9) - s.cx) * (1 - Math.exp(-dt * 2));
    s.sift += (s.wantSift - s.sift) * (still ? 1 : 1 - Math.exp(-dt * 3.2));
    let moved = Math.abs(s.wantSift - s.sift) > 0.002;
    for (let i = 0; i < s.lit.length; i++) {
      const d = s.wantLit[i] - s.lit[i]; if (Math.abs(d) < 0.002) continue;
      s.lit[i] += d * (still ? 1 : 1 - Math.exp(-dt * (d > 0 ? 9 : 5))); s.litData[i * 4] = s.lit[i]; moved = true;
    }
    if (moved) { gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tex.lit); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, chats.length, 1, gl.RGBA, gl.FLOAT, s.litData); }
    draw();
    document.documentElement.classList.remove("no-sea", "still");
    if (!still && (scrollY < s.line - s.barH - 2 || moved || Math.abs(s.sift - s.wantSift) > .002)) refresh();
  }

  document.addEventListener("visibilitychange", refresh);
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); ready = false; document.documentElement.classList.add("no-sea", "still"); });
  canvas.addEventListener("webglcontextrestored", () => { build(); size(); refresh(); });
  addEventListener("pointermove", (e) => {
    if (calm.matches || document.documentElement.classList.contains("paused")) return;
    if (scrollY >= s.line - s.barH - 2 && scrollY + s.h * .5 - s.line < s.total * .085) return;
    refresh();
    const p = s.ptr, fast = Math.min(1, Math.hypot(e.clientX - p.px, e.clientY - p.py) / 40);
    p.px = e.clientX; p.py = e.clientY; p.want = Math.min(0.55, p.want + fast * 0.22);
  }, { passive: true });

  /* ---------- for the page ---------- */
  const api = {
    refresh,
    /** Where things are on the page, in CSS pixels. */
    layout(o) { Object.assign(s, o); size(); if (!s.torch.x) { s.torch.x = s.w / 2; s.torch.y = s.h / 2; } },
    /** A drop in the water: x across, d away, both in scene units. */
    drop(x, d, amp) { if (calm.matches) return; s.rip.set([x, d, s.t, amp], (s.nextRip++ % 8) * 4); },
    /** The same, at a point on the screen. Says whether it hit the sea. */
    dropAt(px, py, amp) {
      const cy = cam(); if (cy <= 0 || py <= s.hz + 6 || py > s.line - scrollY) return false;
      const d = Math.min(50, (F() * cy) / (py - s.hz)); api.drop(((px - s.w / 2) * d) / F() + s.cx, d, amp); return true;
    },
    /** Light every bubble whose message matched, sweeping out from the search field. */
    light(ids) { refresh(); s.wantLit.fill(0); for (const i of ids) s.wantLit[i] = 1; s.wantSift = ids.length ? 1 : 0; if (ids.length) s.ring = 0; },
    /** Where words are, as [top, bottom, half width] in page pixels. The sea keeps clear of them. */
    keepClear(list) { s.zones.fill(0); list.slice(0, ZONES).forEach(([a, b, w], i) => s.zones.set([a - s.line, b - s.line, w], i * 3)); },
    /** Where a point on the water shows on screen. */
    project(x, d) { const f = F(), cy = cam(); return { x: s.w / 2 + (f * (x - s.cx)) / d, y: s.hz + (f * cy) / d, scale: f / d }; },
    start() { build(); size(); s.last = performance.now(); refresh(); },
  };
  return api;
})();

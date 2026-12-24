/* The sea of messages behind the page. Plain WebGL2, no libraries, nothing loaded from elsewhere.

   One camera, sinking as you scroll: a sunrise, a swell with chat bubbles afloat on it, and below the
   waterline a shoal of the same bubbles. The shoal is a whale at first, then a magnifying glass, a question
   mark, a padlock and the year. Then every bubble turns over, and its back is a piece of the app's window.
   After that a Mac, and at the very bottom, over the oldest messages on the seabed, the whale again.

   Screen maths (CSS pixels): a point at height y and distance d lands at  horizon - F * (y - cam) / d.
   The waterline belongs to the page: it sits at the hero's bottom edge and scrolls with it. */
window.Sea = (() => {
  // Everyday talk, all made up. ">" = sent by you. Newest to oldest.
  const TALK = `Reached?|>On my way|Five minutes|Did you eat?|>Running late, start without me|Which gate are you at?|Traffic is mad today|Landing at 6:40|>Send me the address again?|Sent you the photos from Sunday|Can you pick up milk?|>Done|Meeting moved to 3|Look at the sky right now|The train is on time for once|>Call me when you're free|Don't tell her, it's a surprise|Happy birthday!!|>Thank you!!|Is the shop still open?|This song reminded me of you|We got the flat!!|>No way|Boxes everywhere|How's the new place?|Come over, I made too much food|>Save me a seat|Where did we park?|Keys are under the blue pot|Lunch on Thursday?|>Perfect|The new burger place?|Don't forget the tickets|Bring a sweater, it's cold up here|She said yes|>I'm crying|Congratulations you two|Tell Dad I called|Grandma wants a video call|>Give me ten minutes|The cake is in the fridge|Found your blue jacket|Can we talk later?|>Of course|Proud of you|How did the interview go?|>They offered me the job|I knew it|Thanks for yesterday|Sleep well|Get well soon|The dog ate the charger|>Not again|Hahaha stop|What was the name of that cafe?|>The one by the bookshop|Same time next week?|Final version, I promise|final_v7_really_final.pdf|The client loved it|Need it by 5|>Signed, sent, done|Can you send the invoice again?|Rent's paid|Lift isn't working, take the stairs|Power cut here, you?|>Same|Water comes at 7 today|Home at last|Left my umbrella at yours|He took his first steps today|>Send the video|First day of school|Look at that little bag|When are you coming home?|>Booked. See you on the 24th|I'm at the airport|Row 14, window|Second exit, then call me|Are you up?|>Can't sleep|Look at the moon|First rain of the year|Mango season, finally|Saved you the last piece|Who's bringing the speaker?|>I'm in|Me too|Best day ever|Let's do this every year|Doctor says all clear|>Told you it would be fine|Love you|>Love you too|Miss you already|Say hi to everyone|Look what I found in the attic|Old photos, you have to see these|>That was the best trip|Happy new year!!|Where did the year go?|It's a girl|>Tell me everything|We miss you here|Our first office, look|Is it muted?|>You're on mute|Baked bread. Again|Stay home, stay safe|>Movie night on call?|Got the visa!!|Last day at work today|One more for the road?|Sunrise from the top|>Worth every step|Who has the tent?|My legs are gone|Train leaves at 5, platform 3|Wait for me|New number, please save it|>Who is this?|Is this Priya?|Joined using the group link|Welcome to the group!|>Hello everyone|Nice meeting you today`.split("|");

  // The sort of thing the Vault keeps. Only the padlock is made of these.
  const KEPT = "••••••••|482 913|₹2,400|maps.link/home|••••••|₹18,500|>98450 12•••|731 046|photos.link/trip|••••••••••|₹350|tickets.link/2|605 118|₹1,250".split("|");
  const FOUND = "Keys are under the blue pot", WORD = "Keys";     // what the magnifying glass finds, and the word it marks

  const canvas = document.getElementById("sea");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl) return null;

  const NEAR = 7;                    // distance where 1 page pixel = 1 scene pixel
  const DX = 3.1, DZ = 2.3, FAR = 104;   // how far apart they float, and how far out
  const PPU = 250;                   // atlas pixels per scene unit

  /* ---------- shaders ---------- */
  const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec2 uRes; uniform float uT, uF, uHz, uH, uW, uCx, uTotal, uDepth, uFloor;
uniform vec4 uRip[8]; uniform vec3 uPtr; uniform vec2 uSun;
uniform sampler2D uNoise;

// height, slope across, slope away, of the swell at p = (x, distance)
vec3 swell(vec2 p){
  vec3 s = vec3(0.); float A;
  #define W(AX,AZ,K,AM,SP,PH) A = (AX*p.x + AZ*p.y)*K + uT*SP + PH; s += AM*vec3(sin(A), cos(A)*K*AX, cos(A)*K*AZ);
  W( .34, .94,  .27, .36, .50, 0.0)
  W(-.60, .80,  .46, .19, .68, 1.7)
  W( .86, .51,  .81, .085, .98, 4.1)
  W(-.18, .98, 1.50, .035, 1.4, 2.2)
  for (int i = 0; i < 8; i++) {                                  // drops
    vec4 r = uRip[i]; float age = uT - r.z;
    if (r.w <= 0. || age <= 0. || age > 6.) continue;
    vec2 q = p - r.xy; float l = length(q) + .001, front = age*7.5, w = 1.3 + age*.5;
    float env = exp(-pow((l-front)/w, 2.)) * exp(-age*.62) * r.w, ph = (l-front)*2.3;
    s.x += env*cos(ph); s.yz -= (q/l)*sin(ph)*2.3*env;
  }
  vec2 q = p - uPtr.xy; float R = 1.1 + uPtr.y*.09, e = exp(-dot(q,q)/(R*R))*uPtr.z;      // and the pointer
  s.x += e; s.yz -= 2.*q/(R*R)*e;
  return s;
}
// where the water meets the glass, in page pixels
float waterline(float x){
  return uW + (sin(x*.0042 + uT*.8)*6. + sin(x*.0117 - uT*1.15)*3.2 + sin(x*.0230 + uT*1.9)*1.3)*min(1., uRes.x/900.);
}
// the colour of the water, k = 0 at the surface, 1 at the seabed
vec3 deep(float k){
  vec3 c = mix(vec3(.112,.345,.440), vec3(.088,.270,.330), smoothstep(0., .07, k));
  c = mix(c, vec3(.090,.200,.180), smoothstep(.08, .30, k));
  c = mix(c, vec3(.082,.118,.070), smoothstep(.28, .56, k));
  return mix(c, vec3(.066,.066,.020), smoothstep(.54, .94, k));
}
vec3 water(float down){ return deep(clamp(down/uTotal, 0., 1.)) + vec3(.120,.215,.215)*exp(-max(down, 0.)/150.); }
`;

  const BACK_VS = `#version 300 es
layout(location = 0) in int aCorner;
void main(){ vec2 p = vec2(aCorner & 1, aCorner >> 1)*4. - 1.; gl_Position = vec4(p, 0., 1.); }`;

  const BACK_FS = COMMON + `
out vec4 o; uniform float uPx; uniform vec4 uGlow;
vec3 sky(vec2 a){
  float e = max(a.y, 0.);
  vec3 c = mix(vec3(.995,.890,.735), vec3(.835,.900,.920), smoothstep(0., .17, e));
  c = mix(c, vec3(.500,.735,.900), smoothstep(.11, .60, e));
  vec2 q = vec2(a.x*.34, e*.86);
  float n = texture(uNoise, q*.8 + vec2(uT*.0011, .10)).r;
  float m = texture(uNoise, q*1.9 + vec2(n*.16 - uT*.0016, .37)).g;
  float cl = smoothstep(.47, .72, n*.60 + m*.44) * smoothstep(.015, .13, e);
  vec3 lit = mix(vec3(1.,.900,.790), vec3(1.,.990,.960), smoothstep(.06, .34, e));
  c = mix(c, lit, cl*.86);
  c -= (1. - smoothstep(.0, .10, abs(n*.60 + m*.44 - .485)))*.030*smoothstep(.05,.2,e);   // pigment gathers at a wash's edge
  float r = length((a - uSun)*vec2(1., 1.02));
  c = mix(c, vec3(1.,.835,.560), exp(-r*3.4)*.62); c += vec3(1.,.80,.42)*exp(-r*13.)*.30;
  return mix(c, vec3(1.,.985,.900), smoothstep(.0475, .0450, r));
}
// the slope of the small waves. Each size fades out before it gets finer than a pixel, so the distance stays calm.
vec2 chop(vec2 p, float d){
  vec2 g = vec2(0.); float k = 2.1, a = .105, th = .25, fine = d*d/(uF*max(uH, .3));
  p += (texture(uNoise, p*.045).rg - .5)*2.6;                                              // a little disorder, so they never line up
  for (int i = 0; i < 7; i++) {
    vec2 dir = vec2(sin(th), cos(th)); float ph = dot(p, dir)*k + uT*sqrt(k)*1.15 + float(i)*2.1, e = exp(sin(ph) - 1.);
    vec2 sl = dir*(cos(ph)*e)*a*exp(-pow(fine*k*.42, 2.));
    g += sl; p += sl*.9/k; k *= 1.67; a *= .93; th = -th*1.22 + (float(i & 1) - .5)*.5;
  }
  return g;
}
vec3 seaTop(vec2 px){
  float d = uF*uH/max(px.y - uHz, .01); vec2 p = vec2((px.x - uRes.x*.5)*d/uF + uCx, d);
  vec3 s = swell(p); float wind = .55 + .95*texture(uNoise, p*vec2(.013,.019) + vec2(uT*.0016, 0.)).r;     // ruffled here, smooth there
  vec2 w = chop(p, d)*wind;
  vec3 n = normalize(vec3(-s.y - w.x, 1., s.z + w.y));
  vec3 v = normalize(vec3((px.x - uRes.x*.5)/uF, -(px.y - uHz)/uF, -1.));
  vec3 r = reflect(v, n); r.y = abs(r.y);
  vec3 up = sky(vec2(r.x, r.y)/max(-r.z, .25));
  float fr = .03 + .97*pow(1. - max(dot(-v, n), 0.), 4.);
  vec3 body = mix(vec3(.105,.345,.470), vec3(.170,.520,.590), clamp(.45 + s.x*.75, 0., 1.));               // light comes through the crests
  vec3 c = mix(body, up, clamp(fr*1.08, 0., .92));
  vec3 sd = normalize(vec3(uSun, -1.)); float g = max(dot(r, sd), 0.);
  c += vec3(1.,.86,.58)*(pow(g, 420.)*1.5 + pow(g, 34.)*.13);
  return mix(c, vec3(.965,.915,.815), 1. - exp(-d*.0125));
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
  c += vec3(.62,.86,.80)*smoothstep(.17, .46, ray)*exp(-max(down, 0.)/760.)*smoothstep(0., 260., down + 60.)*.27;
  vec2 g = (px - uGlow.xy)/uGlow.z; c += vec3(.11,.24,.25)*exp(-dot(g, g))*uGlow.w*smoothstep(150., 1500., down);          // some light behind the shoal
  float hf = uH - uFloor;                                        // the seabed
  if (px.y > uHz && hf < 26.) {
    float d = uF*hf/(px.y - uHz); vec2 p = vec2((px.x - uRes.x*.5)*d/uF, d);
    float sand = texture(uNoise, p*.030).r*.7 + texture(uNoise, p*vec2(.05,.26)).g*.5;
    c = mix(c, vec3(.150,.142,.066)*(.55 + sand*.8), exp(-d*.075));
  }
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
  o = vec4(c + g*(m < 0. ? .026 : .018), 1.);
}`;

  // One bubble per instance. uMode: 0 afloat on the swell, 1 lying on the seabed.
  const TILE_VS = COMMON + `layout(location = 0) in int aCorner;
uniform int uMode, uM, uStep, uStride; uniform ivec2 uGrid; uniform float uFlow, uRise, uBand; uniform vec4 uClear;
uniform sampler2D uMsg;
out vec2 vL, vUV; flat out vec2 vHalf; flat out vec4 vA; flat out float vD;
uint pcg(uint v){ uint s = v*747796405u + 2891336453u, w = ((s >> ((s >> 28u) + 4u)) ^ s)*277803737u; return (w >> 22u) ^ w; }
vec4 rnd(uint s){ uvec4 r; r.x = pcg(s); r.y = pcg(r.x); r.z = pcg(r.y); r.w = pcg(r.z); return vec4(r)/4294967295.; }
const vec4 GONE = vec4(2., 2., 2., 1.);
const float DX = ${DX.toFixed(2)}, DZ = ${DZ.toFixed(2)}, FAR = ${FAR.toFixed(1)};
void main(){
  vec2 k = vec2(aCorner & 1, aCorner >> 1)*2. - 1.;
  float ratio = uRes.x*.5/uF;
  vec3 P, R, U; int m; float d, light = 1., spec = 0., show = 1.; vec4 a, b;
    int row = gl_InstanceID/uGrid.x, col = gl_InstanceID - row*uGrid.x;
    float st = uFlow/DZ, whole = floor(st); int id = int(whole) - row;
    vec4 r = rnd(uint(id + 200000)*2099u + uint(col)*37u + uint(uMode)*977u);
    d = FAR - (float(row) + st - whole + (r.z - .5)*.55)*DZ;
    float x = (float(col) - float(uGrid.x - 1)*.5 + (r.x - .5)*.22 + ((id & 1) == 0 ? .25 : -.25))*DX;
    if (d < 1.2 || abs(x - uCx) > d*ratio + 2.2 || d > uBand) { gl_Position = GONE; return; }
    m = (((col + id*uStep) % uM + uM) % uM)*uStride % uM;
    a = texelFetch(uMsg, ivec2(m, 0), 0); b = texelFetch(uMsg, ivec2(m, 1), 0);
    if (uMode == 0) {
      vec3 s = swell(vec2(x, d));
      float up = smoothstep(0., 1., (uRise - d)/9.);
      float tilt = .78 + s.z*1.15 + (r.y - .5)*.14, roll = s.y*.9 + (r.w - .5)*.07;
      R = normalize(vec3(cos(roll), sin(roll), 0.)); U = vec3(-sin(roll)*sin(tilt), sin(tilt), cos(tilt));
      P = vec3(x, s.x + b.y*.36*sin(tilt) - (1. - up)*1.4, d);
      light = clamp(.74 - s.z*1.6 + s.y*.5 + (r.x - .5)*.14, 0., 1.);
      vec3 nn = normalize(vec3(-s.y*1.5 + (r.x - .5)*.22, 1., s.z*1.5 + (r.w - .5)*.22));
      vec3 v = normalize(vec3((x - uCx)/d, -uH/d, -1.));
      spec = pow(max(dot(reflect(v, nn), normalize(vec3(uSun, -1.))), 0.), 46.);
      show = 1. - smoothstep(88., 103., d);
    } else {
      float dune = sin(x*.21 + 1.)*.25 + sin(d*.33 + x*.08)*.20;
      float ya = (r.x - .5)*1.7, ti = .16 + r.y*.42;
      R = vec3(cos(ya), .05*(r.z - .5), sin(ya)); U = vec3(-sin(ya)*cos(ti), sin(ti), cos(ya)*cos(ti));
      P = vec3(x, uFloor + dune + .05 + sin(ti)*b.y*.5, d);
      vec2 at = vec2(uRes.x*.5 + uF*(x - uCx)/d, uHz + uF*(uH - P.y)/d), big = vec2(length(b.xy)*.5, .5*b.y + .3*b.x*abs(sin(ya)))*uF/d;
      vec2 off = max(uClear.xy - at - big, at - big - uClear.zw); show = smoothstep(0., 30., max(off.x, off.y));       // the page's own words lie here
    }
  vec2 halfSize = b.xy*.5; vec2 l = k*(halfSize + 1.5*d/uF);
  P += R*l.x + U*l.y;
  gl_Position = vec4(2.*uF*(P.x - uCx)/uRes.x, P.z*(1. - 2.*uHz/uRes.y) + 2.*uF*(P.y - uH)/uRes.y, 0., P.z);
  if (P.z < .3) gl_Position = GONE;
  vL = l; vHalf = halfSize; vUV = mix(a.xy, a.zw, vec2(l.x, -l.y)/halfSize*.5 + .5);
  vA = vec4(b.z, light, spec, show); vD = d;
}`;

  const TILE_FS = COMMON + `
uniform int uMode; uniform sampler2D uAtlas; uniform float uPx;
in vec2 vL, vUV; flat in vec2 vHalf; flat in vec4 vA; flat in float vD; out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y*uPx - gl_FragCoord.y)/uPx;
  float side = px.y - waterline(px.x), d = vD, sent = vA.x;
  float show = (uMode == 0 && uH > 0.) ? smoothstep(1., -1., side) : smoothstep(-1., 1., side);
  if (show <= 0.) discard;
  // a bubble: round corners, one of them the tail
  vec2 q = vL; float rad = min(.155, vHalf.y);
  if (q.y < 0. && (sent > .5 ? q.x > 0. : q.x < 0.)) rad *= .28;
  vec2 e = abs(q) - vHalf + rad; float sd = min(max(e.x, e.y), 0.) + length(max(e, 0.)) - rad;
  float aa = max(fwidth(sd), 1e-4), body = 1. - smoothstep(-aa*.75, aa*.75, sd);
  float ink = texture(uAtlas, vUV).r * step(sd, 0.);
  const vec3 CREAM = vec3(.992,.986,.952), SKY = vec3(.715,.868,.960), INK = vec3(.150,.155,.055);
  vec3 c; float al = body;
  if (uMode == 0 && uH > 0.) {
    vec3 paper = mix(CREAM, SKY, sent);
    paper = mix(paper*vec3(.46,.70,.81), paper, vA.y);
    paper = mix(paper*vec3(.46,.73,.84), paper, smoothstep(-vHalf.y, -vHalf.y + .15, vL.y));      // its foot is in the water
    c = mix(paper, INK, ink*.84);
    c = mix(c, mix(vec3(.180,.485,.640), vec3(.84,.93,.95), vA.y), (1. - exp(-d*.024))*.70);         // far off it is just sea
    c += vec3(1.,.84,.52)*vA.z*(.22 + .80*smoothstep(8., 50., d))*(1. - ink*.8);
    c = mix(c, vec3(.968,.915,.812), 1. - exp(-pow(d*.0125, 1.6)));
  } else if (uMode == 0) {                                       // the same bubbles from underneath
    c = mix(mix(vec3(.13,.34,.40), vec3(.30,.57,.62), vA.y), water(side), 1. - exp(-d*.050));
    al = body*.86*exp(-d*.045);
  } else {
    vec3 paper = mix(vec3(.93,.92,.85), vec3(.67,.82,.93), sent);
    float fade = exp(-(d - 8.)*.085);                            // on the seabed they cover each other
    c = mix(mix(deep(1.), paper, .16*fade), paper, ink*.46*fade); al = body*exp(-max(d - 9., 0.)*.055);
  }
  o = vec4(c, 1.)*al*show*vA.w;
}`;

  /* ---------- the shoal ----------
     Every bubble has a place in every shape, worked out once below ("the shapes") and kept in a texture:
     three texels for each. The shader finds its place in the shape before and the shape after, and flies it across. */
  const SHOAL_VS = COMMON + `layout(location = 0) in int aCorner;
uniform sampler2D uMsg, uRec, uPath; uniform int uA, uB, uLast, uFound; uniform float uE, uMark, uSkin; uniform vec4 uBoxA, uBoxB, uWin, uPush, uKeep[3]; uniform vec2 uSlice, uTurn; uniform float uWords, uFlip, uCrop, uNight;
out vec2 vL, vUV; out vec3 vPic; flat out vec2 vHalf; flat out vec4 vA; flat out vec3 vD;
const vec4 GONE = vec4(2., 2., 2., 1.); const float PI = 3.14159265;
struct Fish { vec3 p, r, u, n, cell; float h, tint, dim, solid; int m; };
vec3 spin(vec3 v, float yaw, float pitch){
  float c = cos(yaw), s = sin(yaw); v = vec3(v.x*c - v.z*s, v.y, v.x*s + v.z*c); c = cos(pitch); s = sin(pitch); return vec3(v.x, v.y*c - v.z*s, v.y*s + v.z*c);
}
Fish place(int f, vec4 box){
  vec4 a = texelFetch(uRec, ivec2(gl_InstanceID, f*3), 0), b = texelFetch(uRec, ivec2(gl_InstanceID, f*3 + 1), 0), c = texelFetch(uRec, ivec2(gl_InstanceID, f*3 + 2), 0);
  Fish o; o.m = int(c.x); o.tint = c.y; o.dim = 1.; o.cell = vec3(0.); int kind = int(a.w); o.solid = kind == 0 || kind == 5 ? 0. : 1.; float D = box.w, unit = box.z*D/uF; vec2 turn = uTurn; vec3 p;
  if (kind == 1) {                                               // along a stroke, round its tube
    float s = fract(a.x + uT*c.z), x = s*(a.z - 1.); int i = int(x), q = int(a.y);
    vec4 g = mix(texelFetch(uPath, ivec2(q + i, f), 0), texelFetch(uPath, ivec2(q + min(i + 1, int(a.z) - 1), f), 0), fract(x));
    vec2 along = normalize(g.zw), out2 = vec2(-along.y, along.x);
    p = vec3(g.xy + out2*b.x, b.y); o.h = b.w*(c.w > .5 ? 1. : smoothstep(0., .03, s)*smoothstep(1., .97, s));
    float cs = cos(b.z), sn = sin(b.z), way = along.x < -.001 ? -1. : 1.;                    // never upside down
    o.r = vec3(along, 0.)*way; o.u = vec3(out2*cs, sn)*way; o.n = vec3(out2*sn, -cs);
  } else if (kind >= 2 && kind <= 4) {                           // the whale's skin: 2 its body, 3 a flipper, 4 the tail and the fin on its back
    p = a.xyz; o.h = b.w; o.n = b.xyz; o.r = vec3(1., c.z, c.w);
    float x = p.x, A = .010 + .058*x*x, ph = uT*.95 - 3.3*x, lift = A*sin(ph), slope = .116*x*sin(ph) - 3.3*A*cos(ph);
    if (kind == 3) { float reach = clamp((abs(p.z) - .06)/.2, 0., 1.); lift += .055*reach*reach*sin(uT*.7 + 1.2); }
    p.y += lift; o.r.y += slope; o.n.x -= slope*o.n.y; o.r = normalize(o.r); o.n = normalize(o.n); o.u = vec3(0.);
    p.x -= .52; float roll = mix(.16, -.12, uNight) + .05*sin(uT*.31);                                          // by night its lit side leans towards you
    mat2 R = mat2(cos(roll), sin(roll), -sin(roll), cos(roll));
    p.yz = R*p.yz; o.r.yz = R*o.r.yz; o.n.yz = R*o.n.yz; turn += vec2(.46, .03);
  } else if (kind == 6) {                                        // the skin of something that keeps still
    p = a.xyz; o.h = b.w; o.n = b.xyz; o.r = normalize(vec3(1., c.z, c.w)); o.u = cross(o.r, o.n);
  } else if (kind == 5) {                                        // a brick in the window
    p = vec3(0.); o.h = b.w*uWin.w; o.r = vec3(1., 0., 0.); o.u = vec3(0., 1., 0.); o.n = vec3(0., .2, -1.); o.dim = b.x; o.cell = vec3(b.y, a.y, a.z);
    o.p = vec3((uWin.x + a.x*uWin.z - uRes.x*.5)*D/uF + uCx, uH - (uWin.y + a.y*uWin.w - uHz)*D/uF, D); o.h *= D/uF; return o;
  } else if (c.w > .5) {                                         // a stray, far behind the shape
    float d = D + a.z*unit, ro = b.x + sin(uT*.2 + a.x*7.)*.05; vec2 on = box.xy + (a.xy + vec2(sin(uT*.13 + a.x*9.), cos(uT*.11 + a.y*9.))*.012)*box.z;
    o.r = vec3(cos(ro), sin(ro), .12); o.u = vec3(-sin(ro), cos(ro), .12); o.n = vec3(0., .55, -.83); o.h = b.w*box.z*d/uF; o.dim = b.y;
    o.p = vec3((on.x - uRes.x*.5)*d/uF + uCx, uH - (on.y - uHz)*d/uF, d); return o;
  } else {                                                       // a stray, going round and round
    float th = a.x + uT*c.z; p = vec3(cos(th)*a.y, a.z + sin(uT*.4 + a.x*3.)*.012, sin(th)*a.y*b.x); o.h = b.w; o.dim = b.y;
    vec3 go = normalize(vec3(-sin(th), .12*cos(uT*.4 + a.x*3.), cos(th)*b.x))*sign(c.z); if (go.x < 0.) go = -go;
    o.r = go; o.u = normalize(vec3(-go.y*go.x, 1., .25)); o.n = normalize(cross(o.r, o.u)); if (o.n.z > 0.) o.n = -o.n;
  }
  p = spin(p, turn.x, turn.y); o.r = spin(o.r, turn.x, turn.y); o.u = spin(o.u, turn.x, turn.y); o.n = spin(o.n, turn.x, turn.y);
  if (kind >= 2 && kind <= 4) {
    if (kind == 2) o.h *= smoothstep(.34, .10, o.n.z); else if (o.n.z > 0.) o.n = -o.n;
    o.u = cross(o.r, o.n); p.y -= p.z*(box.y - uHz)/uF*.90;       // seen from above it would point steeply down, so it's levelled a little
  }
  if (f == 6) p.y -= p.z*(box.y - uHz)/uF;                         // the Mac is seen from the same height wherever it is on the screen
  o.h *= unit; o.p = vec3((box.x - uRes.x*.5)*D/uF + uCx, uH - (box.y - uHz)*D/uF, D) + p*unit; return o;
}
float hash(int i){ return fract(sin(float(i)*12.9898)*43758.5453); }
void main(){
  vec2 k = vec2(aCorner & 1, aCorner >> 1)*2. - 1.; int id = gl_InstanceID; float mark = 0., turned = 0.; vec3 cell = vec3(0.); Fish o;
  if (id == uLast) {                                             // the one that was found, in the glass
    o.m = uFound; o.tint = 0.; o.dim = 1.; o.solid = 0.; mark = 1.; float D = uBoxB.w, unit = uBoxB.z*D/uF, e = uMark;
    vec3 p = spin(vec3(-.10, .11, -.05), uTurn.x, uTurn.y); o.h = .175*unit*smoothstep(0., .35, e);
    o.r = spin(vec3(1., 0., 0.), uTurn.x, uTurn.y); o.u = spin(vec3(0., 1., 0.), uTurn.x, uTurn.y); o.n = vec3(0., .35, -.94);
    o.p = vec3((uBoxB.x - uRes.x*.5)*D/uF + uCx, uH - (uBoxB.y - uHz)*D/uF, D) + p*unit; vec3 eyeAt = vec3(uCx, uH, 0.); o.p = eyeAt + (o.p - eyeAt)*mix(2.6, 1., e);          // out of the distance, straight at you
    if (e <= 0.) { gl_Position = GONE; return; }
  } else {
    o = place(uA, uBoxA);
    if (uE > 0.) {
      Fish w = place(uB, uBoxB); float r = hash(id), late = float(id)/float(uLast)*.42 + r*.12, span = .46; cell = w.cell;
      if (uFlip > 0. && cell.z > 0.) { late = cell.y*.18 + r*.08; span = .34; turned = smoothstep(0., 1., clamp((uE - .46 - .36*cell.y - .03*cell.x - .02*r)/.09, 0., 1.)); }
      float e = smoothstep(0., 1., clamp((uE - late)/span, 0., 1.)), arc = sin(e*PI);
      vec3 gap = w.p - o.p; float far = length(gap.xy);
      o.p = mix(o.p, w.p, e) + (vec3(-gap.y, gap.x, 0.)*.22 + vec3((r - .5)*2.2, (hash(id + 999) - .5)*2.2, -min(3.6, .9 + far*.30)*(.35 + r)))*arc;
      o.r = normalize(mix(o.r, w.r, e) + vec3(0., 0., .001)); o.u = normalize(mix(o.u, w.u, e) + vec3(0., .001, 0.)); o.n = normalize(mix(o.n, w.n, e) + vec3(0., .001, 0.));
      o.h = mix(o.h, w.h, e); o.dim = mix(o.dim, w.dim, e);
      if (max(o.tint, w.tint) < 1.5) o.tint = mix(o.tint, w.tint, e);
      else {                                                       // the eye, and the dark under the skin, are only that in the whale itself
        bool there = w.tint > 1.5; float in2 = there ? e : 1. - e, odd = there ? w.tint : o.tint, plain = there ? o.tint : w.tint; o.tint = in2 > .94 ? odd : plain; if (odd > 2.5 && in2 <= .94) o.dim *= 1. - smoothstep(.45, .9, in2);
      }
      o.solid = e < .04 ? o.solid : e > .96 ? w.solid : 0.; if (e > .5) o.m = w.m;
    }
  }
  vec4 a = texelFetch(uMsg, ivec2(o.m, 0), 0), b = texelFetch(uMsg, ivec2(o.m, 1), 0); vec3 P = o.p;
  vec2 at = vec2(uRes.x*.5 + uF*(P.x - uCx)/P.z, uHz + uF*(uH - P.y)/P.z), off = at - uPush.xy;           // a hand in the water: they get out of its way
  float l2 = dot(off, off), near = exp(-l2/(uPush.w*uPush.w))*uPush.z; off /= sqrt(l2) + 1.;
  P += vec3(off.x, -off.y, 0.)*near*uPush.w*.55*P.z/uF; P.z -= near*1.6*hash(id + 77);
  vec2 room = vec2(o.h*b.x/b.y, o.h)*.5*uF/P.z; for (int i = 0; i < 3; i++) { vec2 g = max(uKeep[i].xy - at - room, at - room - uKeep[i].zw); o.dim *= mix(1., smoothstep(-8., 34., max(g.x, g.y)), i == 0 ? uWords : 1.); }
  float order = P.z + (o.tint > 2.5 && o.solid > .5 ? .9 : 0.); if (o.dim < .01 || o.h < .002 || P.z < .8 || order < uSlice.x || order >= uSlice.y) { gl_Position = GONE; return; }
  float size = o.h/b.y; vec2 halfSize = b.xy*.5 + uSkin*b.y*vec2(.26, .20), l = k*(halfSize + 1.3*P.z/uF/size); if (uSkin > 0.) { if (o.solid < .5) { gl_Position = GONE; return; } P -= o.n*o.h*.10; }
  float open = abs(cos(turned*PI)); vPic = vec3(0.);
  if (turned > .5) {                                             // its back: exactly the piece of the window it lies on
    float wide = P.z/uF; vec2 piece = vec2(cell.z*uWin.z, o.h/wide/1.68) + .6; l = k*piece*wide; P.x = (uWin.x + cell.x*uWin.z - uRes.x*.5)*wide + uCx;
    vPic = vec3((cell.x + k.x*piece.x/uWin.z)*uCrop, cell.y - k.y*piece.y/uWin.w, .5 + .5*open); size = 1.;
  }
  P += (o.r*l.x + o.u*l.y*open)*size;
  gl_Position = vec4(2.*uF*(P.x - uCx)/uRes.x, P.z*(1. - 2.*uHz/uRes.y) + 2.*uF*(P.y - uH)/uRes.y, 0., P.z);
  float light = smoothstep(-.62, .92, dot(o.n, vec3(.24, .83, -.50)));
  light *= .80 + .55*texture(uNoise, vec2(o.p.x*.035 + uT*.013, o.p.z*.05 + o.p.y*.02 - uT*.017)).r;                             // the light dances on them
  vL = l; vHalf = halfSize; vUV = mix(a.xy, a.zw, vec2(l.x, -l.y)/halfSize*.5 + .5); vA = vec4(o.tint, light, o.dim, mark); vD = vec3(o.p.z, uBoxA.w, smoothstep(-.35, 1., dot(o.n, vec3(.05, -.86, -.50))));
}`;

  const SHOAL_FS = COMMON + `
uniform sampler2D uAtlas, uPic; uniform float uPx, uShow, uSkin, uNight; in vec2 vL, vUV; in vec3 vPic; flat in vec2 vHalf; flat in vec4 vA; flat in vec3 vD; out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y*uPx - gl_FragCoord.y)/uPx; float side = px.y - waterline(px.x), show = smoothstep(-1., 1., side)*uShow; if (show <= 0.) discard;
  if (vPic.z > 0.) { vec4 pic = texture(uPic, vPic.xy); o = vec4(pic.rgb*vPic.z, pic.a)*show; return; }
  bool eye = vA.x > 1.5 && vA.x < 2.5; if (vA.x > 2.5 && uSkin < .5) discard; float tint = min(vA.x, 1.);
  vec2 q = vL; float rad = min(.155, vHalf.y); if (q.y < 0. && (tint > .5 ? q.x > 0. : q.x < 0.)) rad *= .28; if (eye) rad = vHalf.y;
  vec2 e = abs(q) - (eye ? vHalf.yy : vHalf) + rad; float sd = min(max(e.x, e.y), 0.) + length(max(e, 0.)) - rad, aa = max(fwidth(sd), 1e-4), body = 1. - smoothstep(-aa*.75, aa*.75, sd);
  vec2 ink = texture(uAtlas, vUV).rg*step(sd, 0.); float mark = max(ink.g - ink.r, 0.)*vA.w;
  float deepness = smoothstep(200., 2600., side);
  vec3 paper = mix(vec3(1.,.992,.955), vec3(.640,.835,.965), tint), shade = mix(vec3(.17,.37,.46), vec3(.20,.29,.27), deepness);
  vec3 c = paper*mix(shade, vec3(1.03), vA.y); c = mix(c, vec3(1.,.815,.385), mark); c = mix(c, vec3(.10,.13,.07)*mix(.7, 1., vA.y), ink.r*.86);
  c = mix(c, c*vec3(.27,.35,.36) + paper*vec3(.90,.65,.30)*vD.z*vD.z*(1. - ink.r*.8), uNight);                                  // by night, the light comes from below
  if (uSkin > 0.) c = mix(vec3(.055,.16,.21), vec3(.045,.09,.085), deepness)*(.45 + vA.y)*(1. - uNight*.72);
  if (eye) c = mix(vec3(.03,.07,.09), vec3(.85,.93,.95), smoothstep(.075, .045, length(vL - vec2(-.055, .065))));
  c = mix(c, water(side) + vec3(.02,.04,.04), 1. - exp(-max(vD.x - vD.y + 2.5, 0.)*.052));      // what is further away is more water
  o = vec4(c, 1.)*body*show*vA.z;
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
    const N = 512, out = new Uint8Array(N * N * 4);
    let seed = 7; const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let ch = 0; ch < 3; ch++) {
      const sum = new Float32Array(N * N); let amp = 0.5;
      for (let cells = 5; cells <= 160; cells *= 2, amp *= 0.52) {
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

  // Neighbours along a row take the next message, and each row starts a few further on. How many further puts the
  // nearest repeat of any message as far away as it can be; the stride only mixes the order up.
  function spread(n) {
    let step = 1, best = 0, stride = 47;
    for (let s = 2; s < n; s++) {
      let near = n * DX;
      for (let r = 1; r < 24; r++) { const c = (s * r) % n; near = Math.min(near, Math.hypot(Math.min(c, n - c) * DX, r * DZ)); }
      if (near > best) { best = near; step = s; }
    }
    const common = (a, b) => (b ? common(b, a % b) : a); while (common(stride, n) > 1) stride++;
    return { step, stride };
  }

  function atlas() {                                             // every message, set in type once
    const FS = 44, LH = 53, PX = 33, PY = 22, WRAP = 470, SIZE = 4096;
    const c = document.createElement("canvas"); c.width = c.height = 8;
    let x = c.getContext("2d"); const font = `500 ${FS}px "Instrument Sans", system-ui, sans-serif`; x.font = font;
    const cells = [...TALK, ...KEPT].map((t) => {
      const text = t.replace(">", ""), words = text.split(" "), wide = (l) => x.measureText(l).width; let lines = [text], least = 1e9;
      if (wide(text) > WRAP) for (let i = 1; i < words.length; i++) {                        // two even lines, not one and a leftover word
        const two = [words.slice(0, i).join(" "), words.slice(i).join(" ")], w = Math.max(...two.map(wide));
        if (w < least) { least = w; lines = two; }
      }
      return { sent: t[0] === ">" ? 1 : 0, lines, w: Math.ceil(Math.max(...lines.map(wide))) + PX * 2, h: lines.length * LH + PY * 2 };
    });
    let cx = 0, cy = 0, shelf = 0;
    for (const k of [...cells].sort((a, b) => b.h - a.h)) {
      if (cx + k.w > SIZE) { cx = 0; cy += shelf; shelf = 0; }
      k.x = cx; k.y = cy; cx += k.w; shelf = Math.max(shelf, k.h);
    }
    c.width = SIZE; c.height = cy + shelf; x = c.getContext("2d");
    x.fillStyle = "#000"; x.fillRect(0, 0, c.width, c.height); x.fillStyle = "#fff"; x.font = font; x.textBaseline = "middle";
    const info = new Float32Array(cells.length * 8);
    cells.forEach((k, i) => {
      if (TALK[i] === FOUND) { x.fillStyle = "#0f0"; x.fillRect(k.x + PX - 6, k.y + PY + 2, x.measureText(WORD).width + 12, LH - 3); x.fillStyle = "#fff"; }     // green is the marker, white the writing
      k.lines.forEach((l, n) => x.fillText(l, k.x + PX, k.y + PY + LH * (n + 0.52)));
      info.set([k.x / c.width, k.y / c.height, (k.x + k.w) / c.width, (k.y + k.h) / c.height], i * 4);
      info.set([k.w / PPU, k.h / PPU, k.sent, 0], (cells.length + i) * 4);
    });
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const an = gl.getExtension("EXT_texture_filter_anisotropic");
    if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    c.width = c.height = 1;
    const msg = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, msg);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, cells.length, 2, 0, gl.RGBA, gl.FLOAT, info);
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST);
    return { t, msg, count: TALK.length, ...spread(TALK.length), long: cells.map((k) => k.w / k.h) };
  }

  /* ---------- the shapes ----------
     All of them are rows of bubbles laid end to end like bricks, with the leftover space shared out between them.
     A shape is about 1 high, y up. The last one is the drift they come out of. */
  const WHALE = 0, LENS = 1, ASK = 2, VAULT = 3, YEAR = 4, WINDOW = 5, MAC = 6, DRIFT = 7, SHAPES = 8, ROAD = 2048;
  const arc = (x, y, r, from, to, ry = r) => (t) => { const a = ((from + (to - from) * t) * Math.PI) / 180; return [x + r * Math.cos(a), y + ry * Math.sin(a)]; };
  const run = (...p) => (t) => { const n = p.length - 1, i = Math.min(n - 1, Math.floor(t * n)), k = t * n - i; return [p[i][0] + (p[i + 1][0] - p[i][0]) * k, p[i][1] + (p[i + 1][1] - p[i][1]) * k]; };
  const bend = (a, b, c, d) => (t) => [0, 1].map((i) => a[i] * (1 - t) ** 3 + 3 * b[i] * t * (1 - t) ** 2 + 3 * c[i] * t * t * (1 - t) + d[i] * t ** 3);
  const then = (...f) => (t) => { const i = Math.min(f.length - 1, Math.floor(t * f.length)); return f[i](t * f.length - i); };
  const DIGIT = [                                                // one line each, or two
    [[arc(0, 0, 0.165, 90, -270, 0.30), 1]],
    [[run([-0.11, 0.19], [0.02, 0.30])], [run([0.035, 0.30], [0.035, -0.30])]],
    [[then(arc(0, 0.135, 0.165, 172, -28), bend([0.1457, 0.0575], [0.09, -0.045], [-0.09, -0.15], [-0.168, -0.262]))], [run([-0.18, -0.30], [0.185, -0.30])]],
    [[arc(-0.005, 0.15, 0.15, 150, -78)], [arc(0, -0.135, 0.165, 78, -152)]],
    [[run([0.05, 0.30], [-0.175, -0.095])], [run([-0.185, -0.10], [0.19, -0.10])], [run([0.085, 0.09], [0.085, -0.31])]],
    [[run([0.15, 0.30], [-0.12, 0.30])], [run([-0.125, 0.29], [-0.145, 0.015])], [arc(0, -0.125, 0.175, 128, -146)]],
    [[bend([0.115, 0.305], [-0.055, 0.225], [-0.168, 0.05], [-0.168, -0.13])], [arc(0, -0.13, 0.168, 180, -180), 1]],
    [[run([-0.175, 0.30], [0.165, 0.30])], [run([0.165, 0.295], [-0.055, -0.31])]],
    [[arc(0, 0.155, 0.14, 90, -270), 1], [arc(0, -0.14, 0.165, 90, -270), 1]],
    [[bend([-0.115, -0.305], [0.055, -0.225], [0.168, -0.05], [0.168, 0.13])], [arc(0, 0.13, 0.168, 0, -360), 1]],
  ];

  function shapes(long, count, small, ratio) {
    const lists = Array.from({ length: SHAPES }, () => []), roads = new Float32Array(ROAD * SHAPES * 4), used = Array(SHAPES).fill(0);
    let seed = 3; const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const talk = [...Array(count).keys()].filter((m) => long[m] < 4.4), kept = [...Array(long.length - count).keys()].map((i) => i + count); let turn = 0;
    const next = (from = talk) => from[(turn = (turn + 1) % 9973) % from.length];
    /** One row of bubbles: centres as a share of its length, and which message each is. Of many tries, the one with the least left over. */
    function row(length, high, gap, closed, from = talk) {
      let best = [], least = 1e9; const end = closed ? gap : 0;
      for (let tries = length / high < 40 ? 80 : 8; tries--; ) {
        const out = []; let at = 0, miss = 0;
        while (miss < 9) {
          const m = from[(rand() * from.length) | 0], w = long[m] * high;
          if (at + w + end > length || out.slice(-5).some((o) => o[1] === m)) { miss++; continue; }
          out.push([at + w / 2, m]); at += w + gap; miss = 0;
        }
        const left = length - at + gap - end; if (out.length && left < least) { least = left; best = out; }
      }
      const share = closed ? least / best.length : best.length > 1 ? least / (best.length - 1) : 0, shift = !closed && best.length === 1 ? least / 2 : 0;
      return best.map(([at, m], i) => [Math.min(1, (at + share * i + shift) / length), m]);
    }
    /** A tube along a line: rows all round the side you can see. */
    function tube(f, line, { closed = 0, r = 0.05, rows = small ? 7 : 9, tint = 0, speed = 0.018, x = 0, y = 0, from } = {}) {
      const fine = Array.from({ length: 401 }, (_, i) => line(i / 400)); let length = 0; const sum = fine.map((p, i) => (i ? (length += Math.hypot(p[0] - fine[i - 1][0], p[1] - fine[i - 1][1])) : 0));
      const n = Math.max(16, Math.min(420, Math.round(length * 180))), q = used[f]; used[f] += n; let j = 1;
      const pts = Array.from({ length: n }, (_, i) => { const want = (length * i) / (n - 1); while (j < 400 && sum[j] < want) j++; const k = (want - sum[j - 1]) / (sum[j] - sum[j - 1] || 1); return [0, 1].map((c) => fine[j - 1][c] + (fine[j][c] - fine[j - 1][c]) * k); });
      pts.forEach((p, i) => { const a = pts[i ? i - 1 : closed ? n - 2 : 0], b = pts[i < n - 1 ? i + 1 : closed ? 1 : n - 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; roads.set([p[0] + x, p[1] + y, (b[0] - a[0]) / d, (b[1] - a[1]) / d], (f * ROAD + q + i) * 4); });
      const wide = (200 * Math.PI) / 180, high = ((r * wide) / rows) * 0.86;
      for (let l = 0; l < rows; l++) {
        const a = ((l + 0.5) / rows - 0.5) * wide;
        for (const [s, m] of row(length, high, high * 0.16, closed, from)) lists[f].push([s, q, n, 1, r * Math.sin(a), -r * Math.cos(a), a, high, m, tint, ((0.85 + (l % 3) * 0.15) * speed) / length, closed]);
      }
    }

    /* the magnifying glass, the question mark and the year */
    tube(LENS, arc(-0.1, 0.11, 0.335, 90, -270), { closed: 1, tint: 1, r: 0.052, speed: 0.03 }); tube(LENS, run([0.160, -0.150], [0.470, -0.460]), { r: 0.056, tint: 0 });
    tube(ASK, then(arc(0, 0.235, 0.235, 190, -38), bend([0.1852, 0.0903], [0.111, -0.005], [0, -0.01], [0, -0.1]), run([0, -0.1], [0, -0.2])), { r: 0.064, rows: small ? 8 : 11, tint: 1, speed: 0.035 });
    for (let l = 0, n = small ? 6 : 9, R = 0.082; l < n; l++) {
      const up = ((l + 0.5) / n - 0.5) * 2.75, high = (2.75 / n) * R * 0.86, reach = 1.25, ring = R * Math.cos(up);
      for (const [s, m] of row(2 * reach * ring, high, high * 0.16, 0)) { const a = (s - 0.5) * 2 * reach; lists[ASK].push([ring * Math.sin(a), -0.40 + R * Math.sin(up), -ring * Math.cos(a), 6, Math.sin(a) * Math.cos(up), Math.sin(up), -Math.cos(a) * Math.cos(up), high, m, 0, 0, Math.tan(a)]); }
    }
    const year = String(new Date(Date.now() - 6e9).getFullYear());                             // in January and February, still the year just gone
    [...year].forEach((c, i) => DIGIT[c].forEach(([line, closed]) => tube(YEAR, line, { closed, x: (i - 1.5) * 0.47, r: 0.05, rows: small ? 6 : 8, tint: i % 2 ? 1 : 0, speed: 0.02 })));

    /* the padlock: a hoop, and a list that keeps clear of the keyhole */
    tube(VAULT, then(run([-0.2, 0.05], [-0.2, 0.22]), arc(0, 0.22, 0.2, 180, 90), arc(0, 0.22, 0.2, 90, 0), run([0.2, 0.22], [0.2, 0.05])), { r: 0.05, tint: 1, speed: 0.0 });
    const LINES = small ? 10 : 13, tall = 0.55 / LINES;
    for (let l = 0; l < LINES; l++) {
      const y = 0.055 - tall * (l + 0.5), up = (y + 0.225) / 0.28, edge = Math.max(0, Math.abs(y + 0.225) - 0.21) / 0.07, half = 0.335 - 0.07 * (1 - Math.sqrt(Math.max(0, 1 - edge * edge)));
      const hole = Math.abs(y + 0.17) < 0.086 ? Math.max(0.030, Math.sqrt(0.086 ** 2 - (y + 0.17) ** 2)) : y < -0.17 && y > -0.385 ? 0.034 + Math.max(0, -0.25 - y) * 0.22 : 0;
      for (const [from, to] of hole ? [[-half, -hole], [hole, half]] : [[-half, half]]) {
        const q = used[VAULT]; used[VAULT] += 2; roads.set([from, y, 1, 0, to, y, 1, 0], (VAULT * ROAD + q) * 4);
        for (const [s, m] of row(to - from, tall * 0.84, tall * 0.16, 0, kept)) lists[VAULT].push([s, q, 2, 1, 0, -0.05, 0.10 * up + 0.42 * up ** 5, tall * 0.84, m, 0, 0, 1]);
      }
    }

    /* the whale, 1 long, its head at x = 0. How far up, down and out its side goes, from snout to tail */
    const at = [0, 0.02, 0.05, 0.1, 0.16, 0.23, 0.31, 0.4, 0.5, 0.6, 0.7, 0.8, 0.88, 0.95, 1.0];
    const TOP = [0.002, 0.014, 0.025, 0.038, 0.050, 0.063, 0.073, 0.078, 0.076, 0.069, 0.058, 0.044, 0.032, 0.023, 0.018], BOT = [0.010, 0.032, 0.054, 0.080, 0.100, 0.113, 0.117, 0.110, 0.093, 0.070, 0.047, 0.029, 0.019, 0.014, 0.012], OUT = [0.004, 0.030, 0.048, 0.068, 0.084, 0.095, 0.101, 0.099, 0.089, 0.072, 0.052, 0.033, 0.021, 0.014, 0.011];
    const read = (v, x) => { let i = 0; while (i < at.length - 2 && x > at[i + 1]) i++; const k = Math.max(0, Math.min(1, (x - at[i]) / (at[i + 1] - at[i]))), p = v[Math.max(0, i - 1)], a = v[i], b = v[i + 1], c = v[Math.min(at.length - 1, i + 2)]; return a + 0.5 * k * (b - p + k * (2 * p - 5 * a + 4 * b - c + k * (3 * (a - b) + c - p))); };
    const spine = (x) => 0.055 * Math.sin((x - 0.12) * 3.3) - 0.02, twist = (x) => 1.12 * Math.max(0, (x - 0.38) / 0.62) ** 1.7;        // it banks a little, so the tail opens towards you
    const skin = (x, a) => { const u = read(TOP, x), d = read(BOT, x), w = read(OUT, x), y = Math.cos(a) * (Math.cos(a) > 0 ? u : d), z = -w * Math.sin(a), k = twist(x); return [x, spine(x) + y * Math.cos(k) - z * Math.sin(k), y * Math.sin(k) + z * Math.cos(k)]; };
    const minus = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
    const brief = talk.filter((m) => long[m] < 2.3);                // the short ones, for tight corners
    /** A row of bubbles over a surface p(u) from u0 to u1, in steps as long as the bubbles themselves. */
    function lay(p, side, high, u0, u1, kind, tint, skip, fill = 0.86) {
      let u = u0; for (let guard = 0; u < u1 && guard < 160; guard++) {
        const du = 0.004, here = p(u), speed = Math.hypot(...minus(p(u + du), here)) / du || 1, h = high(u), m = tint === 3 ? next(brief) : next(); let w = (long[m] * h) / speed; if (u + w > u1 + 0.35 * w) break;
        const c = u + w / 2, q = p(c), r = unit(minus(p(c + du), p(c - du))), v = unit(minus(side(c, 0.02), side(c, -0.02))), n = unit(cross(v, r)), hc = high(c);
        if (hc > 0.0012) lists[WHALE].push([...q, kind, ...n, hc * fill, m, skip && skip(c) ? 3 : typeof tint === "function" ? tint(c) : tint, r[1] / r[0], r[2] / r[0]]);     // 3: only the dark behind it, for the mouth
        u += w + (h * 0.16) / speed;
      }
    }
    const R = small ? 20 : 30, A0 = -0.42, A1 = Math.PI + 0.5, dA = (A1 - A0) / R;
    for (let l = 0; l < R; l++) {
      const a = A0 + dA * (l + 0.5), high = (x) => { const p = skin(x, a - dA / 2), q = skin(x, a + dA / 2); return Math.hypot(...minus(p, q)); };
      const belly = (x) => (a > 1.75 + 0.95 * Math.max(0, (x - 0.30) / 0.5) + 0.10 * Math.sin(x * 40 + l * 1.7) ? 0 : 1);
      lay((x) => skin(x, a), (x, e) => skin(x, a - e), high, 0.006, 1.0, 2, belly, (x) => x < 0.185 && Math.abs(a - 1.72 - x * 0.9) < dA * 0.5);
    }
    const eye = skin(0.178, 1.6); lists[WHALE].push([eye[0], eye[1], eye[2] - 0.004, 2, 0, 0.1, -1, 0.0135, talk[2], 2, 0, 0]);
    // the tail: two lobes, swept back, with a notch between them. The rows run out along each lobe, so its edges stay clean
    const T = small ? 5 : 8, front = (u) => 0.955 + 0.02 * u + 0.125 * u ** 2.2, back = (u) => 1.030 + 0.062 * Math.sin(Math.min(1, u * 1.5) * 1.5708) + 0.012 * u;
    for (const lobe of [-1, 1]) for (const [rows, bare] of [[3, 1], [T, 0]]) for (let l = 0; l < rows; l++) {
      const k = twist(1), p = (u, e = 0) => { const z = lobe * (0.004 + u * 0.205), y = 0.022 * u * u, x = front(u) + (back(u) - front(u)) * (bare ? 0.10 + (0.80 * (l + 0.5)) / rows + e * 0.8 : (l + 0.5) / rows + e); return [x, spine(1) + y * Math.cos(k) - z * Math.sin(k), y * Math.sin(k) + z * Math.cos(k)]; };
      lay((u) => p(u), p, (u) => ((back(u) - front(u)) / rows) * (bare ? 0.8 : 1), 0, bare ? 0.90 : 0.985, 4, bare ? 3 : 1, null, bare ? 1.12 : 0.86);
    }
    // the flippers, long and pale, and the small fin on its back
    for (const near of [-1, 1]) {
      const root = skin(0.27, near < 0 ? 2.05 : -2.05), go = unit(near < 0 ? [0.60, -0.50, -0.62] : [0.50, -0.78, 0.30]), wide = unit(minus([1, 0, 0], go.map((v) => v * go[0]))), L = 0.31;
      for (const [F, bare] of [[3, 1], [small ? 5 : 8, 0]]) for (let l = 0; l < F; l++) {        // first something solid, then the bubbles on it
        const b = ((l + 0.5) / F) * 2 - 1, chord = (u) => (bare ? 0.030 : 0.036) * Math.sqrt(Math.max(0, Math.min(1, 1.25 - Math.max(0, (u / L - 0.62) / 0.38) ** 2 * 1.25))) * (0.72 + 0.6 * (u / L) * (1 - u / L));
        const p = (u, e = 0) => root.map((v, i) => v + go[i] * u + wide[i] * (b + e) * chord(u) + (i === 1 ? 0.03 * (u / L) ** 2 : 0));
        lay((u) => p(u), (u, e) => p(u, e * near), (u) => (2 * chord(u)) / F, near < 0 ? 0 : 0.072, L * (bare ? 0.93 : 1), 3, bare ? 3 : l === (near < 0 ? 0 : F - 1) ? 1 : 0, null, bare ? 1.12 : 0.86);
      }
    }
    for (let l = 0; l < 3; l++) { const y = 0.010 * (l + 0.5), x0 = 0.625 + 0.022 * l, p = (x, e = 0) => { const h = read(TOP, x) - 0.004 + y + e, k = twist(x); return [x, spine(x) + h * Math.cos(k), h * Math.sin(k) - 0.002]; }; lay((x) => p(x), (x, e) => p(x, e * 0.3), () => 0.010, x0, 0.70 + 0.004 * l, 4, 1); }

    /* the window: plain rows, edge to edge. Each brick also knows which piece of the window is its own, so together they leave no gaps */
    const W = small ? 22 : 36, tallest = 0.84 / W;
    for (let l = 0; l < W; l++) {
      const line = row(ratio - 0.03, tallest, 0.16 / W, 0).map(([s, m]) => ({ x: s * (ratio - 0.03) + 0.015, half: (long[m] * tallest) / 2, m }));
      line.forEach(({ x, m }, i) => {
        const a = line[i - 1], b = line[i + 1], me = line[i], from = a ? (a.x + a.half + x - me.half) / 2 : 0, to = b ? (x + me.half + b.x - b.half) / 2 : ratio;
        lists[WINDOW].push([x / ratio, (l + 0.5) / W, (to - from) / 2 / ratio, 5, 1, (from + to) / 2 / ratio, 0, tallest, m, (l * 7 + m) % 3 ? 0 : 1, 0, 0]);
      });
    }

    /* the Mac: a frame, a screen full of messages, and the keys in front of it */
    const side = 0.5, high = 0.40, low = -0.24, bent = 0.075;
    tube(MAC, then(run([-side + bent, high], [side - bent, high]), arc(side - bent, high - bent, bent, 90, 0), run([side, high - bent], [side, low + bent]), arc(side - bent, low + bent, bent, 0, -90),
      run([side - bent, low], [-side + bent, low]), arc(-side + bent, low + bent, bent, -90, -180), run([-side, low + bent], [-side, high - bent]), arc(-side + bent, high - bent, bent, 180, 90)), { closed: 1, r: 0.030, rows: 4, tint: 1, speed: 0.012, from: brief });
    const flat = (length, x, y, z, n, h, tint) => { for (const [s, m] of row(length, h * 0.84, h * 0.16, 0)) lists[MAC].push([x + (s - 0.5) * length, y, z, 6, ...n, h * 0.84, m, typeof tint === "function" ? tint(m) : tint, 0, 0]); };
    const lines = 11, tall2 = (high - low - 0.075) / lines; for (let l = 0; l < lines; l++) flat(2 * side - 0.085, 0, high - 0.0375 - tall2 * (l + 0.5), 0.006, [0, 0, -1], tall2, (m) => ((l * 7 + m) % 3 ? 0 : 1));
    const slope = 0.44, keys = 6, deck = 0.40; for (let l = 0; l < keys; l++) { const far = (deck / keys) * (l + 0.5); flat(1.06, 0, low - 0.045 - far * Math.sin(slope), -far * Math.cos(slope), [0, Math.cos(slope), -Math.sin(slope)], deck / keys, l < 4 ? 0 : 1); }
    flat(1.06, 0, low - 0.045 - deck * Math.sin(slope) - 0.012, -deck * Math.cos(slope) - 0.002, [0, -0.25, -0.97], 0.028, 1);

    /* everyone gets a place in every shape. Whoever isn't needed swims round it, and most of those far off or out of sight */
    const all = Math.max(...lists.slice(0, WINDOW).map((l) => l.length)), records = new Float32Array(all * SHAPES * 3 * 4);
    const around = (wide, high) => [rand() * 6.283, 0.3 + rand() * wide, (rand() - 0.5) * high, 0, 0.75, 0.5 + 0.5 * rand(), 0, 0.009 + rand() * 0.006, next(), rand() < 0.35 ? 1 : 0, 0.03 + rand() * 0.05, 0];
    const behind = (i, n) => {                                     // a few, on a loose grid round the shape
      const wide = small ? 7 : 10, high = 8, spots = wide * high, at = Math.floor((i / n) * spots), first = at !== Math.floor(((i - 1) / n) * spots);
      return [((at % wide) + 0.15 + rand() * 0.7) / wide * 1.75 - 0.90, ((Math.floor(at / wide) + 0.15 + rand() * 0.7) / high - 0.5) * 1.55, 0.5 + rand() * 1.1, 0, (rand() - 0.5) * 0.7, first ? 0.28 + 0.34 * rand() : 0, 0, 0.0135 + rand() * 0.008, next(), rand() < 0.35 ? 1 : 0, 0, 1];
    };
    const stray = (f, i, n) => (f === DRIFT ? around(0.7, 0.55) : f === WHALE ? around(0.6, 0.5) : behind(i, n));
    lists.forEach((list, f) => { if (f === WINDOW && list.length > all) list.length = all; for (let i = 0; i < all; i++) put(f, i, list[i] || stray(f, i - list.length, all - list.length)); });
    function put(f, i, r) { for (let k = 0; k < 3; k++) records.set(r.slice(k * 4, k * 4 + 4), ((f * 3 + k) * all + i) * 4); }
    const float = (w, h, data) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, data); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST); return t; };
    return { rec: float(all, SHAPES * 3, records), path: float(ROAD, SHAPES, roads), all, small, ratio, sizes: lists.map((l) => l.length), roads: used };
  }

  /* ---------- state ---------- */
  const s = {
    w: 1, h: 1, px: 1, q: 1, hz: 400, line: 700, total: 4000, sun: 0, up: 80,
    clear: [0, 0, 0, 0], pose: null, k: 0, born: 0, veil: 1, hand: { x: -999, y: -999, z: 0 }, stir: 0, turn: [0, 0], t: 0, last: 0, flow: 0, rise: 0, cx: 0, rip: new Float32Array(32), nextRip: 0,
    ptr: { x: 0, d: 9, z: 0, want: 0, px: -1, py: -1 },
  };
  let back, tiles, fish, tex, crowd, picture = null, ready = false;

  const F = () => Math.max(s.h, 620) * 1.05;
  const cam = (y = scrollY) => ((s.line - y - s.hz) * NEAR) / F();

  function build() {
    back = program(BACK_VS, BACK_FS); tiles = program(TILE_VS, TILE_FS); fish = program(SHOAL_VS, SHOAL_FS);
    const a = atlas(); tex = { ...a, noise: noise(), atlas: a.t, pic: null }; settle(); if (picture) hang();
    gl.bindVertexArray(gl.createVertexArray());                  // the four corners of a rectangle, the only thing the shaders are handed: they work out the rest from which bubble it is
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Int32Array([0, 1, 2, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribIPointer(0, 1, gl.INT, 0, 0);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    ready = true;
  }

  /** Everyone's places, worked out for this size of screen. */
  function settle() {
    const small = s.w < 700, win = s.pose && s.pose(0).win, ratio = win ? win[2] / win[3] : 1.543; if (crowd && ready && crowd.small === small && Math.abs(crowd.ratio / ratio - 1) < 0.08) return;
    if (crowd && ready) { gl.deleteTexture(crowd.rec); gl.deleteTexture(crowd.path); }
    crowd = shapes(tex.long, tex.count, small, ratio); tex.rec = crowd.rec; tex.path = crowd.path;
  }
  /** The app's own picture, for the backs of the bubbles. */
  function hang() {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
    tex.pic = t;
  }

  function size() {
    s.w = canvas.clientWidth; s.h = canvas.clientHeight;
    s.px = Math.min(devicePixelRatio || 1, 2) * s.q;
    const w = Math.round(s.w * s.px), h = Math.round(s.h * s.px);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }   // resizing clears it
  }

  function use(g, cy) {
    gl.useProgram(g.p); const u = g.at, f = F(), set = (n, ...v) => u[n] && gl["uniform" + v.length + "f"](u[n], ...v);
    set("uRes", s.w, s.h); set("uPx", s.px); set("uT", s.t); set("uF", f); set("uHz", s.hz); set("uH", cy); set("uW", s.line - scrollY);
    set("uCx", s.cx); set("uTotal", s.total); set("uDepth", (s.total * NEAR) / f);
    set("uFloor", cam(s.line + s.total - s.h) - ((s.h * 0.94 - s.hz) * NEAR) / f);
    set("uSun", s.sun / f, s.up / f); set("uPtr", s.ptr.x, s.ptr.d, s.ptr.z); gl.uniform4fv(u.uRip, s.rip);
    [["uNoise", tex.noise], ["uAtlas", tex.atlas], ["uMsg", tex.msg], ["uRec", tex.rec], ["uPath", tex.path], ["uPic", tex.pic]].forEach(([n, t], i) => {
      if (!u[n] || !t) return; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[n], i);
    });
    return set;
  }

  function draw() {
    const cy = cam(), line = s.line - scrollY, f = F(), half = (s.w * 0.5) / f;
    gl.viewport(0, 0, canvas.width, canvas.height);
    const pose = s.pose && s.pose(scrollY), stage = pose && line < s.h + 20 ? between(pose) : null, lit = use(back, cy);
    if (stage) lit("uGlow", stage.x, stage.y, stage.size * 0.62, stage.glow); else lit("uGlow", 0, 0, 1, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const set = use(tiles, cy), u = tiles.at, cols = Math.ceil((2 * (FAR * half + 3)) / DX), rows = Math.floor((FAR - 1.5) / DZ);
    gl.uniform1i(u.uM, tex.count); gl.uniform1i(u.uStep, tex.step); gl.uniform1i(u.uStride, tex.stride); set("uFlow", s.flow); set("uRise", s.rise); set("uClear", s.clear[0], s.clear[1] - scrollY, s.clear[2], s.clear[3] - scrollY);
    const pass = (mode, across, down, band = 999) => { gl.uniform1i(u.uMode, mode); gl.uniform2i(u.uGrid, across, down); set("uBand", band); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, across * down); };
    if (line > -40 || cy > -9) pass(0, cols, rows, cy > 0 ? FAR : 46);
    if (line < s.h + 40) {
      if (cy - cam(s.line + s.total - s.h) < 9) { set("uFlow", 0); pass(1, cols, rows, 44); }
      if (stage && stage.show > 0 && !stage.gone) shoal(stage, cy);
    }
  }

  const AWAY = 15;                                               // how far off the shoal is
  /** Which two shapes it is between, and how far across. Numbers 0 to 6 are the shapes in order; past 6 it gathers into the whale again. */
  function between({ box, win, keep, words, night }) {
    const start = s.born < 1 && s.k < 0.02, i = start ? 0 : s.k > 6 ? 6 : Math.min(5, Math.floor(s.k)), e = start ? s.born : s.k - i, gather = start || i === 6;
    const B = box[start ? 0 : i + 1] || box[i], A = gather ? B : box[i] || B, mid = (n) => A[n] + (B[n] - A[n]) * e, flips = i === 4 && !!tex.pic;
    return { a: gather ? DRIFT : i, b: gather ? WHALE : i + 1, e, A, B, win, keep, words, flips, night: i === 6 ? night : 0, show: s.veil * (i === 4 && !flips ? 1 - Math.max(0, Math.min(1, (s.k - 4.84) / 0.16)) : i === 6 ? Math.min(1, e / 0.2) : 1),
      x: mid(0), y: mid(1), size: mid(2), glow: i === 4 ? 1 - e : i === 5 ? e : i === 6 ? 0.4 : 1, gone: (gather || e === 1) && (B[1] - B[2] > s.h || B[1] + B[2] < 0) };
  }
  function shoal(p, cy) {
    const set = use(fish, cy), u = fish.at, h = s.hand, n = crowd.all;
    gl.uniform1i(u.uA, p.a); gl.uniform1i(u.uB, p.b); gl.uniform1i(u.uLast, n); gl.uniform1i(u.uFound, TALK.indexOf(FOUND)); set("uE", p.e); set("uShow", p.show);
    set("uBoxA", ...p.A, AWAY); set("uBoxB", ...p.B, AWAY);
    set("uWin", ...p.win); set("uPush", h.x, h.y, h.z, Math.min(130, s.w * 0.16)); set("uTurn", ...s.turn); gl.uniform4fv(u.uKeep, p.keep); set("uWords", p.words); set("uFlip", p.flips ? 1 : 0); set("uCrop", Math.min(1, p.win[2] / p.win[3] / 1.5426)); set("uNight", p.night);
    const cuts = s.w < 700 ? 9 : 14, from = AWAY + 8, step = 15 / cuts;                    // nearest last, a slice at a time
    set("uMark", 0);
    for (let i = 0; i < cuts; i++) { set("uSlice", i === cuts - 1 ? 0 : from - step * (i + 1), i ? from - step * i : 1e4); for (const skin of [1, 0]) { set("uSkin", skin); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); } }
    const found = p.b === LENS ? (p.e - 0.55) / 0.45 : p.a === LENS ? 1 - p.e / 0.22 : 0;
    if (found > 0) { const e = found * found * (3 - 2 * found); set("uMark", e); if (p.a === LENS) set("uBoxB", ...p.A, AWAY); set("uSlice", 0, 1e4); lone(n); }
  }
  // the found one is the last bubble: the same four corners, drawn with everyone else skipped
  function lone(n) { gl.uniform1i(fish.at.uLast, 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1); gl.uniform1i(fish.at.uLast, n); }

  /* ---------- time ---------- */
  let pace = 16, frames = 0, before = 0, seen = "";
  // A slower machine gets fewer pixels, not fewer frames. If that made no difference it wasn't the pixels
  // (a battery saver holding the page to 30 frames, say), so they come back for good.
  function adapt(raw) {
    if (window.SEA_LOCK || before < 0 || ++frames <= 40) return;
    pace = pace * 0.94 + raw * 0.06;
    if (frames < 110) return;
    if (pace <= 24) { before = 0; return; }
    if (before && pace > before * 0.88) { s.q = 1; before = -1; return size(); }
    if (s.q <= 0.5) return;
    before = pace; s.q = Math.max(0.5, s.q * 0.6); frames = 0; pace = 16; size();
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (!ready || document.hidden) { s.last = now; return; }
    const raw = Math.max(0, now - s.last), dt = Math.min(raw, 50) / 1000, still = calm.matches; s.last = now;
    const view = still ? [scrollY, s.line, s.total, canvas.width, canvas.height].join() : "";
    if (still) { s.rise = 999; s.born = s.veil = 1; s.k = s.pose ? Math.round(s.pose(scrollY).k) : 0; if (s.seen) s.seen(s.k, !!tex.pic); if (view !== seen) draw(); seen = view; return; }     // with motion turned off, only when something changed
    s.t += dt; s.flow += dt * 0.22; s.rise += dt * (18 + s.rise * 1.1);
    const p = s.ptr, cy = cam();
    if (p.py > s.hz + 4 && cy > 0 && p.py < s.line - scrollY) {
      const d = Math.min(60, (F() * cy) / (p.py - s.hz)), ease = 1 - Math.exp(-dt * 7);
      p.x += (((p.px - s.w / 2) * d) / F() + s.cx - p.x) * ease; p.d += (d - p.d) * ease;
    } else p.want = 0;
    p.z += (p.want - p.z) * (1 - Math.exp(-dt * 4)); p.want *= Math.exp(-dt * 1.4);
    s.cx += ((p.px < 0 ? 0 : (p.px / s.w - 0.5) * 0.9) - s.cx) * (1 - Math.exp(-dt * 2));
    if (s.pose && s.line - scrollY < s.h) {
      const want = s.pose(scrollY).k; if (want > 6 !== s.k > 6 && s.k > 5) { s.k = want > 6 ? 6.0001 : 6; s.veil = 0; }                  // the Mac and the last whale never meet: one goes, the other comes
      s.born = Math.min(1, s.born + dt / 2.6); if (want > 0.3) s.born = 1;
      if (Math.abs(want - s.k) > 1.4) { s.k = want > s.k ? Math.ceil(want) - 1 : Math.floor(want) + 1; s.veil = 0; }           // a jump far down the page: don't run through every shape on the way
      s.k += (want - s.k) * (1 - Math.exp(-dt * 7)); if (Math.abs(want - s.k) < 0.0005) s.k = want;
      s.veil = Math.min(1, s.veil + dt / 0.35);
      if (s.seen) s.seen(s.k, !!tex.pic);
    }
    const h = s.hand, on = p.px >= 0 && p.py > s.line - scrollY, ease = 1 - Math.exp(-dt * 9), quick = on ? Math.min(1, Math.hypot(p.px - h.x, p.py - h.y) / 60) : 0;
    if (on && h.x < 0) { h.x = p.px; h.y = p.py; } h.x += (p.px - h.x) * ease; h.y += (p.py - h.y) * ease; h.z += ((on ? 0.35 + quick * 0.9 : 0) * s.stir - h.z) * (1 - Math.exp(-dt * 5)); s.stir *= Math.exp(-dt * 0.55);
    const lean = on ? [(p.px / s.w - 0.5) * 0.30, (p.py / s.h - 0.5) * 0.16] : [0, 0]; s.turn = s.turn.map((v, i) => v + (lean[i] + (i ? 0 : 0.07 * Math.sin(s.t * 0.35)) - v) * (1 - Math.exp(-dt * 2.2)));
    seen = ""; draw(); adapt(raw);
  }

  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); ready = false; });
  canvas.addEventListener("webglcontextrestored", () => { build(); size(); });
  addEventListener("pointermove", (e) => {
    const p = s.ptr, fast = Math.min(1, Math.hypot(e.clientX - p.px, e.clientY - p.py) / 40);
    p.px = e.clientX; p.py = e.clientY; p.want = Math.min(0.55, p.want + fast * 0.22); s.stir = Math.min(1, s.stir + fast * 0.5);
  }, { passive: true });

  /* ---------- for the page ---------- */
  return {
    /** Where things are on the page, in CSS pixels: horizon, waterline, depth, the sun (right of the middle, above the horizon), the box the seabed keeps clear, and
        pose(scroll): which shape the shoal is in (0 whale, 5 window, 6 Mac, 7 whale), where each goes on the screen, and the window's own place. */
    layout(o) { Object.assign(s, o); size(); if (ready) settle(); },
    /** What the bubbles show when they turn over. Returns nothing; until it's here they simply fade into the window. */
    picture(p) { picture = p; if (ready) hang(); },
    /** A drop in the water, at a point on the screen. */
    drop(px, py, amp) {
      const cy = cam(); if (calm.matches || cy <= 0 || py <= s.hz + 6 || py > s.line - scrollY) return;
      const d = Math.min(50, (F() * cy) / (py - s.hz)); s.rip.set([((px - s.w / 2) * d) / F() + s.cx, d, s.t, amp], (s.nextRip++ % 8) * 4);
    },
    start() { size(); build(); s.last = performance.now(); requestAnimationFrame(frame); },
  };
})();

/* The sea of messages behind the page. Plain WebGL2, no libraries, nothing loaded from elsewhere.

   One camera, sinking as you scroll: a sunrise, a swell with chat bubbles afloat on it, and below the
   waterline a shoal of the same bubbles. The shoal is a whale at first, then a magnifying glass, a question
   mark, a padlock and the year. Then every bubble turns over, and its back is a piece of the app's window.
   After that a Mac, and at the very bottom, over the oldest messages on the seabed, the whale again.
   Scrolling only decides which of these it should be. Getting there takes its own time ("the swim").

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
     Where every bubble is gets worked out once a frame, below ("the swim"), and handed over here nearest last. */
  const SHOAL_VS = COMMON + `layout(location = 0) in int aCorner;
layout(location = 1) in vec4 aAt;                                // its middle, seen from the camera, and its height
layout(location = 2) in vec4 aRun;                               // the way its writing runs, and its tint
layout(location = 3) in vec4 aRise;                              // the way up on it, and how strongly it shows
layout(location = 4) in vec4 aFace;                              // the way it faces, and how far it has turned over
layout(location = 5) in vec4 aSays;                              // its message, its width and height as type, and how much of the writing shows
layout(location = 6) in vec4 aPiece;                             // its piece of the window: the middle, half the width; and 1 for the dark layer under a bubble
layout(location = 7) in vec2 aMark;                              // how strongly it's marked as found; how far its piece of the window is from its middle
uniform sampler2D uMsg; uniform vec4 uWin, uView; uniform float uAway;
out vec2 vL, vUV; out vec3 vPic; flat out vec2 vHalf, vInk; flat out vec4 vA, vType; flat out vec3 vD;
void main(){
  vec2 k = vec2(aCorner & 1, aCorner >> 1)*2. - 1.; vec3 P = aAt.xyz; float size = aAt.w/aSays.z, skin = aPiece.w, wide = P.z/uF, open = abs(cos(aFace.w*3.14159265));
  int m = int(aSays.x + .5); vec4 a = texelFetch(uMsg, ivec2(m, 0), 0), b = texelFetch(uMsg, ivec2(m, 1), 0);
  vec2 halfSize = aSays.yz*.5 + skin*aSays.z*vec2(.26, .20), l = k*(halfSize + 1.3*wide/size); if (skin > 0.) P -= aFace.xyz*aAt.w*.10; vPic = vec3(0.);
  if (aFace.w > .5) {                                            // its back: exactly the piece of the window it lies on
    vec2 piece = vec2(aPiece.z*uWin.z, aAt.w/wide/1.68) + .6; l = k*piece*wide; P.x += aMark.y*wide;
    vPic = vec3(uView.xy + vec2(aPiece.x + k.x*piece.x/uWin.z, aPiece.y - k.y*piece.y/uWin.w)*uView.zw, .5 + .5*open); size = 1.;
  }
  P += (aRun.xyz*l.x + aRise.xyz*l.y*open)*size;
  gl_Position = vec4(2.*uF*P.x/uRes.x, P.z*(1. - 2.*uHz/uRes.y) + 2.*uF*P.y/uRes.y, 0., P.z);
  float light = smoothstep(-.62, .92, dot(aFace.xyz, vec3(.24, .83, -.50)));
  light *= .80 + .55*texture(uNoise, vec2((aAt.x + uCx)*.035 + uT*.013, aAt.z*.05 + (aAt.y + uH)*.02 - uT*.017)).r;             // the light dances on them
  vL = l; vHalf = halfSize; vUV = vec2(l.x, -l.y)/b.xy + .5; vType = a; vInk = vec2(aSays.w, skin);
  vA = vec4(aRun.w, light, aRise.w, aMark.x); vD = vec3(aAt.z, uAway, smoothstep(-.35, 1., dot(aFace.xyz, vec3(.05, -.86, -.50))));
}`;

  const SHOAL_FS = COMMON + `
uniform sampler2D uAtlas, uPic; uniform float uPx, uNight; in vec2 vL, vUV; in vec3 vPic; flat in vec2 vHalf, vInk; flat in vec4 vA, vType; flat in vec3 vD; out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y*uPx - gl_FragCoord.y)/uPx; float side = px.y - waterline(px.x), show = smoothstep(-1., 1., side); if (show <= 0.) discard;
  if (vPic.z > 0.) { vec4 pic = texture(uPic, vPic.xy); o = vec4(pic.rgb*vPic.z, pic.a)*show; return; }
  bool eye = vA.x > 1.5 && vA.x < 2.5; float tint = min(vA.x, 1.);
  vec2 q = vL; float rad = min(.155, vHalf.y); if (q.y < 0. && (tint > .5 ? q.x > 0. : q.x < 0.)) rad *= .28; if (eye) rad = vHalf.y;
  vec2 e = abs(q) - (eye ? vHalf.yy : vHalf) + rad; float sd = min(max(e.x, e.y), 0.) + length(max(e, 0.)) - rad, aa = max(fwidth(sd), 1e-4), body = 1. - smoothstep(-aa*.75, aa*.75, sd);
  vec2 in2 = step(0., vUV)*step(vUV, vec2(1.)), ink = texture(uAtlas, mix(vType.xy, vType.zw, vUV)).rg*in2.x*in2.y*step(sd, 0.)*vInk.x; float mark = max(ink.g - ink.r, 0.)*vA.w;
  float deepness = smoothstep(200., 2600., side);
  vec3 paper = mix(vec3(1.,.992,.955), vec3(.640,.835,.965), tint), shade = mix(vec3(.17,.37,.46), vec3(.20,.29,.27), deepness);
  vec3 c = paper*mix(shade, vec3(1.03), vA.y); c = mix(c, vec3(1.,.815,.385), mark); c = mix(c, vec3(.10,.13,.07)*mix(.7, 1., vA.y), ink.r*.86);
  c = mix(c, c*vec3(.27,.35,.36) + paper*vec3(.90,.65,.30)*vD.z*vD.z*(1. - ink.r*.8), uNight);                                  // by night, the light comes from below
  if (vInk.y > 0.) c = mix(vec3(.055,.16,.21), vec3(.045,.09,.085), deepness)*(.45 + vA.y)*(1. - uNight*.72);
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
    return { t, msg, count: TALK.length, ...spread(TALK.length), long: cells.map((k) => k.w / k.h), wide: Float32Array.from(cells, (k) => k.w / PPU), tall: Float32Array.from(cells, (k) => k.h / PPU) };
  }

  /* ---------- the shapes ----------
     All of them are rows of bubbles laid end to end like bricks, with the leftover space shared out between them.
     A shape is about 1 high, y up. The last one is the drift they come out of. */
  const WHALE = 0, LENS = 1, ASK = 2, VAULT = 3, YEAR = 4, WINDOW = 5, MAC = 6, DRIFT = 7, SHAPES = 8, HOME = 8, ROAD = 2048;   // HOME: the whale again, at the bottom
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
    return { rec: records, roads, all, small, ratio };
  }

  /* ---------- state ---------- */
  const s = {
    w: 1, h: 1, px: 1, q: 1, f: 900, hz: 400, line: 700, total: 4000, sun: 0, up: 80,
    clear: [0, 0, 0, 0], pose: null, tick: null, seen: null, hand: { x: -999, y: -999, z: 0 }, stir: 0, turn: [0, 0], t: 0, sea: 0, last: 0, flow: 0, rise: 0, cx: 0, rip: new Float32Array(32), nextRip: 0,
    goal: DRIFT, since: 0, box: [], win: [0, 0, 1, 1], view: [0, 0, 1, 1], keep: [], words: 0, veil: 0, night: 0, found: 0, shown: 0, left: 1, hurry: false, glow: [0, 0, 0, 0], lag: [0, 0, 0],
    ptr: { x: 0, d: 9, z: 0, want: 0, px: -1, py: -1 },
  };
  let back, tiles, fish, flat, school, tex, crowd, picture = null, ready = false;

  const F = () => Math.max(s.h, 620) * 1.05;
  const cam = (y = scrollY) => ((s.line - y - s.hz) * NEAR) / F();

  function build() {
    back = program(BACK_VS, BACK_FS); tiles = program(TILE_VS, TILE_FS); fish = program(SHOAL_VS, SHOAL_FS);
    const a = atlas(); tex = { ...a, noise: noise(), atlas: a.t, pic: null }; settle(); if (picture) hang();
    const four = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, four); gl.bufferData(gl.ARRAY_BUFFER, new Int32Array([0, 1, 2, 3]), gl.STATIC_DRAW);     // the four corners of a rectangle
    const corners = () => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, four); gl.enableVertexAttribArray(0); gl.vertexAttribIPointer(0, 1, gl.INT, 0, 0); return v; };
    school = { shape: corners(), list: gl.createBuffer() }; gl.bindBuffer(gl.ARRAY_BUFFER, school.list);                                                      // and for the shoal, one line of numbers per bubble
    for (let i = 0; i < 7; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, i < 6 ? 4 : 2, gl.FLOAT, false, EACH * 4, i * 16); gl.vertexAttribDivisor(i + 1, 1); }
    flat = corners();
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    ready = true;
  }

  /** Everyone's places, worked out for this size of screen. */
  function settle() {
    const small = s.w < 700, win = s.pose && s.pose().win, ratio = win ? win[2] / win[3] : 1.543; if (crowd && ready && crowd.small === small && Math.abs(crowd.ratio / ratio - 1) < 0.08) return;
    crowd = shapes(tex.long, tex.count, small, ratio); muster();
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
    set("uRes", s.w, s.h); set("uPx", s.px); set("uT", s.sea); set("uF", f); set("uHz", s.hz); set("uH", cy); set("uW", s.line - scrollY);
    set("uCx", s.cx); set("uTotal", s.total); set("uDepth", (s.total * NEAR) / f);
    set("uFloor", cam(s.line + s.total - s.h) - ((s.h * 0.94 - s.hz) * NEAR) / f);
    set("uSun", s.sun / f, s.up / f); set("uPtr", s.ptr.x, s.ptr.d, s.ptr.z); gl.uniform4fv(u.uRip, s.rip);
    [["uNoise", tex.noise], ["uAtlas", tex.atlas], ["uMsg", tex.msg], ["uPic", tex.pic]].forEach(([n, t], i) => {
      if (!u[n] || !t) return; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[n], i);
    });
    return set;
  }

  function draw() {
    const cy = cam(), line = s.line - scrollY, f = F(), half = (s.w * 0.5) / f;
    gl.viewport(0, 0, canvas.width, canvas.height);
    const lit = use(back, cy); lit("uGlow", s.glow[0], s.glow[1], Math.max(1, s.glow[2] * 0.62), s.glow[3]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const set = use(tiles, cy), u = tiles.at, cols = Math.ceil((2 * (FAR * half + 3)) / DX), rows = Math.floor((FAR - 1.5) / DZ);
    gl.uniform1i(u.uM, tex.count); gl.uniform1i(u.uStep, tex.step); gl.uniform1i(u.uStride, tex.stride); set("uFlow", s.flow); set("uRise", s.rise); set("uClear", s.clear[0], s.clear[1] - scrollY, s.clear[2], s.clear[3] - scrollY);
    const pass = (mode, across, down, band = 999) => { gl.uniform1i(u.uMode, mode); gl.uniform2i(u.uGrid, across, down); set("uBand", band); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, across * down); };
    if (line > -40 || cy > -9) pass(0, cols, rows, cy > 0 ? FAR : 46);
    if (line < s.h + 40) {
      if (cy - cam(s.line + s.total - s.h) < 9) { set("uFlow", 0); pass(1, cols, rows, 44); }
      if (lot) shoal(cy);
    }
  }

  /* ---------- the swim ----------
     Every bubble makes its own way from where it is to its place in the next shape. It sets off when its turn comes, gathers speed,
     follows a slight curve and slows down again before it arrives. If the shape changes on the way, it bends towards the new one
     from wherever it is, at the speed it has: nothing ever jumps, however fast the page is scrolled. */
  const AWAY = 15, CUTS = 14, EACH = 26, WAS = 17;                // how far off the shoal is; how finely near and far are sorted; numbers per bubble for the shaders, and to remember
  //            how long the last one waits before it sets off, and how long the quickest takes: whale, glass, question mark, padlock, year, window, Mac, -, whale
  const WAIT = [0.8, 0.55, 0.5, 0.5, 0.5, 0.45, 0.5, 0, 1.0], TAKES = [1.5, 1.3, 1.15, 1.15, 1.15, 1.0, 1.15, 1, 1.75], TURNS = 1.25, FLIP = 0.46;       // when the first turns over, and how long that takes
  const ramp = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); }, towards = (dt, speed) => 1 - Math.exp(-dt * speed);
  // the one being looked at: its middle, height, three directions, looks, what it says, and its piece of the window
  let X = 0, Y = 0, Z = 0, high = 0, rx = 0, ry = 0, rz = 0, ux = 0, uy = 0, uz = 0, nx = 0, ny = 0, nz = 0, tint = 0, dim = 0, solid = 0, says = 0, wide = 0, tall = 0, ink = 0, cellX = 0, cellY = 0, cellW = 0, shift = 0;
  let crew = null, raw = null, out = null, lot = 0; const lean = new Float64Array(8), first = new Int32Array(CUTS * 2 + 1);

  function muster() {
    const n = crowd.all, f = (k) => new Float32Array(n * k);
    crew = { n, goal: new Uint8Array(n).fill(s.goal), when: new Float64Array(n), t0: new Float64Array(n).fill(-99), T: f(1).fill(1), gap: f(3), go: f(3), bow: f(3), was: f(WAS), over: f(1), push: f(3), cut: new Uint8Array(n),
      luck: Float32Array.from({ length: n }, (_, i) => { const v = Math.sin(i * 12.9898) * 43758.5453; return v - Math.floor(v); }) };
    raw = f(EACH); out = f(EACH * 2 + 1); if (out.length < (2 * n + 1) * EACH) out = new Float32Array((2 * n + 1) * EACH);
  }
  /** Turns a direction the way the whole shape is turned. Two turns are kept ready: the whale's own, and everyone else's. */
  let tx = 0, ty = 0, tz = 0;
  function spin(x, y, z, o) { const a = x * lean[o + 1] + z * lean[o]; tx = x * lean[o] - z * lean[o + 1]; ty = y * lean[o + 2] - a * lean[o + 3]; tz = y * lean[o + 3] + a * lean[o + 2]; }

  /** The place of bubble i in shape f, as it is just now. `t` is the time for those that travel along a line. */
  function place(f, i, t) {
    const n = crowd.all, rec = crowd.rec, box = s.box[f], a = ((f === HOME ? WHALE : f) * 3 * n + i) * 4, b = a + n * 4, c = b + n * 4, kind = rec[a + 3], unit = box ? (box[2] * AWAY) / s.f : 1; let x = 0, y = 0, z = 0, o = 0;
    says = rec[c]; tint = rec[c + 1]; dim = 1; high = rec[b + 3]; solid = kind === 0 || kind === 5 ? 0 : 1; cellW = shift = 0;
    if (kind === 5) {                                              // a brick in the window
      const w = s.win; cellX = rec[b + 1]; cellY = rec[a + 1]; cellW = rec[a + 2]; shift = (cellX - rec[a]) * w[2]; dim = rec[b]; high *= (w[3] * AWAY) / s.f;
      X = ((w[0] + rec[a] * w[2] - s.w / 2) * AWAY) / s.f; Y = ((s.hz - w[1] - cellY * w[3]) * AWAY) / s.f; Z = AWAY; rx = 1; ry = rz = ux = uz = nx = 0; uy = 1; ny = 0.196; nz = -0.981; return;
    }
    if (kind === 1) {                                              // along a line, round its tube
      const r = crowd.roads, len = rec[a + 2], road = (f * ROAD + rec[a + 1]) * 4, d = rec[b], cs = Math.cos(rec[b + 2]), sn = Math.sin(rec[b + 2]); let q = rec[a] + t * rec[c + 2]; q -= Math.floor(q);
      const at = q * (len - 1), k = at - Math.floor(at), g = road + Math.floor(at) * 4, h = Math.min(g + 4, road + (len - 1) * 4); let ax = r[g + 2] + (r[h + 2] - r[g + 2]) * k, ay = r[g + 3] + (r[h + 3] - r[g + 3]) * k; const l = Math.hypot(ax, ay) || 1; ax /= l; ay /= l;
      x = r[g] + (r[h] - r[g]) * k - ay * d; y = r[g + 1] + (r[h + 1] - r[g + 1]) * k + ax * d; z = rec[b + 1]; if (rec[c + 3] < 0.5) high *= ramp(0, 0.03, q) * ramp(1, 0.97, q);
      const way = ax < -0.001 ? -1 : 1; rx = ax * way; ry = ay * way; rz = 0; ux = -ay * cs * way; uy = ax * cs * way; uz = sn * way; nx = -ay * sn; ny = ax * sn; nz = -cs;                  // never upside down
    } else if (kind >= 2 && kind <= 4) {                           // the whale's skin: 2 its body, 3 a flipper, 4 the tail and the fin on its back
      x = rec[a]; y = rec[a + 1]; z = rec[a + 2]; nx = rec[b]; ny = rec[b + 1]; nz = rec[b + 2]; rx = 1; ry = rec[c + 2]; rz = rec[c + 3]; o = 4;
      const A = 0.010 + 0.058 * x * x, ph = s.t * 0.78 - 3.3 * x, sp = Math.sin(ph), slope = 0.116 * x * sp - 3.3 * A * Math.cos(ph); y += A * sp; ry += slope; nx -= slope * ny;
      if (kind === 3) { const reach = Math.max(0, Math.min(1, (Math.abs(z) - 0.06) / 0.2)); y += 0.055 * reach * reach * Math.sin(s.t * 0.58 + 1.2); }
      let l = Math.hypot(rx, ry, rz); rx /= l; ry /= l; rz /= l; l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l; x -= 0.52;
      const roll = (f === HOME ? -0.12 : 0.16) + 0.05 * Math.sin(s.t * 0.31), cr = Math.cos(roll), sr = Math.sin(roll); let v = y;                        // by night its lit side leans towards you
      y = cr * v - sr * z; z = sr * v + cr * z; v = ry; ry = cr * v - sr * rz; rz = sr * v + cr * rz; v = ny; ny = cr * v - sr * nz; nz = sr * v + cr * nz;
    } else if (kind === 6) {                                       // the skin of something that keeps still
      x = rec[a]; y = rec[a + 1]; z = rec[a + 2]; nx = rec[b]; ny = rec[b + 1]; nz = rec[b + 2]; const l = Math.hypot(1, rec[c + 2], rec[c + 3]); rx = 1 / l; ry = rec[c + 2] / l; rz = rec[c + 3] / l;
      ux = ry * nz - rz * ny; uy = rz * nx - rx * nz; uz = rx * ny - ry * nx;
    } else if (rec[c + 3] > 0.5) {                                 // a stray, far behind the shape
      const d = AWAY + rec[a + 2] * unit, ro = rec[b] + Math.sin(s.t * 0.2 + rec[a] * 7) * 0.05, w = box[2], px = box[0] + (rec[a] + Math.sin(s.t * 0.13 + rec[a] * 9) * 0.012) * w, py = box[1] + (rec[a + 1] + Math.cos(s.t * 0.11 + rec[a + 1] * 9) * 0.012) * w;
      rx = uy = Math.cos(ro); ry = Math.sin(ro); ux = -ry; rz = uz = 0.12; nx = 0; ny = 0.55; nz = -0.83; high *= (w * d) / s.f; dim = rec[b + 1]; X = ((px - s.w / 2) * d) / s.f; Y = ((s.hz - py) * d) / s.f; Z = d; return;
    } else {                                                       // a stray, going round and round
      const th = rec[a] + s.t * rec[c + 2], co = Math.cos(th), si = Math.sin(th), e = rec[b]; x = co * rec[a + 1]; y = rec[a + 2] + Math.sin(s.t * 0.4 + rec[a] * 3) * 0.012; z = si * rec[a + 1] * e; dim = rec[b + 1];
      rx = -si; ry = 0.12 * Math.cos(s.t * 0.4 + rec[a] * 3); rz = co * e; let l = Math.hypot(rx, ry, rz) * (rx < 0 ? -1 : 1); rx /= l; ry /= l; rz /= l;
      l = Math.hypot(ry * rx, 1, 0.25); ux = (-ry * rx) / l; uy = 1 / l; uz = 0.25 / l; nx = ry * uz - rz * uy; ny = rz * ux - rx * uz; nz = rx * uy - ry * ux; l = Math.hypot(nx, ny, nz) * (nz > 0 ? -1 : 1); nx /= l; ny /= l; nz /= l;
    }
    spin(x, y, z, o); x = tx; y = ty; z = tz; spin(rx, ry, rz, o); rx = tx; ry = ty; rz = tz; spin(nx, ny, nz, o); nx = tx; ny = ty; nz = tz;
    if (o) {
      if (kind === 2) high *= ramp(0.34, 0.10, nz); else if (nz > 0) { nx = -nx; ny = -ny; nz = -nz; }
      ux = ry * nz - rz * ny; uy = rz * nx - rx * nz; uz = rx * ny - ry * nx; y -= ((z * (box[1] - s.hz)) / s.f) * 0.90;          // seen from above it would point steeply down, so it's levelled a little
    } else { spin(ux, uy, uz, 0); ux = tx; uy = ty; uz = tz; if (f === MAC) y -= (z * (box[1] - s.hz)) / s.f; }                       // the Mac is seen from the same height wherever it is on the screen
    high *= unit; X = ((box[0] - s.w / 2) * AWAY) / s.f + x * unit; Y = ((s.hz - box[1]) * AWAY) / s.f + y * unit; Z = AWAY + z * unit;
  }

  /** Bubble i at this moment: its place in the shape it belongs to, plus whatever is left of the way there. */
  function look(i) {
    const c = crew, T = c.T[i], k = (s.t - c.t0[i]) / T; place(c.goal[i], i, k < 1 ? c.t0[i] + T : s.t); wide = tex.wide[says]; tall = tex.tall[says]; ink = 1; if (k >= 1) return;
    const j = i * 3, w = i * WAS, o = c.was, a = 1 - k * k * k * (10 + k * (6 * k - 15)), v = T * k * (1 - k * k * (6 + k * (3 * k - 8))), b = 16 * k * k * (1 - k) * (1 - k), e = k * k * (3 - 2 * k), p = 1 - e;
    X += c.gap[j] * a + c.go[j] * v + c.bow[j] * b; Y += c.gap[j + 1] * a + c.go[j + 1] * v + c.bow[j + 1] * b; Z += c.gap[j + 2] * a + c.go[j + 2] * v + c.bow[j + 2] * b;
    const swing = Math.max(0, -(o[w] * rx + o[w + 1] * ry + o[w + 2] * rz)) * 4 * e * p;                                            // the other way round: it wheels about instead of folding up
    rx = o[w] * p + rx * e + o[w + 3] * swing; ry = o[w + 1] * p + ry * e + o[w + 4] * swing; rz = o[w + 2] * p + rz * e + o[w + 5] * swing + 1e-4; let l = Math.hypot(rx, ry, rz); rx /= l; ry /= l; rz /= l;
    ux = o[w + 3] * p + ux * e - o[w] * swing; uy = o[w + 4] * p + uy * e - o[w + 1] * swing + 1e-4; uz = o[w + 5] * p + uz * e - o[w + 2] * swing; l = Math.hypot(ux, uy, uz); ux /= l; uy /= l; uz /= l;
    nx = o[w + 6] * p + nx * e; ny = o[w + 7] * p + ny * e + 1e-4; nz = o[w + 8] * p + nz * e; l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    high = o[w + 9] * p + high * e; dim = o[w + 11] * p + dim * e; wide = o[w + 14] * p + wide * e; tall = o[w + 15] * p + tall * e; solid = Math.max(o[w + 12] * (1 - ramp(0, 0.12, e)), solid * ramp(0.85, 1, e));
    const had = o[w + 10]; if (had < 1.5 && tint < 1.5) tint = had * p + tint * e;
    else {                                                         // the eye, and the dark under the skin, are only that in the whale itself
      const there = tint > 1.5, in2 = there ? e : p, odd = there ? tint : had; tint = in2 > 0.94 ? odd : Math.min(1, there ? had : tint); if (odd > 2.5 && in2 <= 0.94) dim *= 1 - ramp(0.45, 0.9, in2);
    }
    if (o[w + 13] !== says) { if (e < 0.5) { says = o[w + 13]; ink = o[w + 16] * (1 - 2 * e); } else ink = 2 * e - 1; }                 // new words for its new place, changed while they can't be read
  }

  /** Bubble i leaves for shape f. */
  function setOff(i, f) {
    const c = crew, j = i * 3, w = i * WAS, o = c.was, k = (s.t - c.t0[i]) / c.T[i], luck = c.luck[i]; look(i); const x = X, y = Y, z = Z; let vx = 0, vy = 0, vz = 0;
    if (k < 1) {                                                   // it was still on its way: it keeps its speed
      const T = c.T[i], a = (-30 * k * k * (1 - k) * (1 - k)) / T, v = 1 - k * k * (18 + k * (15 * k - 32)), b = (32 * k * (1 - k) * (1 - 2 * k)) / T;
      vx = c.gap[j] * a + c.go[j] * v + c.bow[j] * b; vy = c.gap[j + 1] * a + c.go[j + 1] * v + c.bow[j + 1] * b; vz = c.gap[j + 2] * a + c.go[j + 2] * v + c.bow[j + 2] * b;
    }
    o[w] = rx; o[w + 1] = ry; o[w + 2] = rz; o[w + 3] = ux; o[w + 4] = uy; o[w + 5] = uz; o[w + 6] = nx; o[w + 7] = ny; o[w + 8] = nz; o[w + 9] = high; o[w + 10] = tint; o[w + 11] = dim; o[w + 12] = solid; o[w + 13] = says; o[w + 14] = wide; o[w + 15] = tall; o[w + 16] = ink;
    place(f, i, s.t); const unit = AWAY / s.f, far = Math.hypot(x - X, y - Y) / unit, most = 0.95 * Math.max(s.w, s.h), T = TAKES[f] + (c.goal[i] === DRIFT ? 0.6 : 0) + 0.35 * luck + 0.4 * Math.min(1, far / s.w);
    place(f, i, s.t + T); let dx = x - X, dy = y - Y, dz = z - Z;
    if (far > most) {                                              // it was nowhere near the screen: it comes in from just outside, one of a loose crowd
      const px = s.w / 2 + X / unit, py = s.hz - Y / unit, edge = 90, out = (d, p, size) => (Math.abs(d) < 1e-6 ? 9 : ((d > 0 ? size + edge : -edge) - p) / d), q = Math.max(0.02, Math.min(most / far, out(dx / unit, px, s.w), out(-dy / unit, py, s.h)));
      dx = dx * q + (((luck * 7.31) % 1) - 0.5) * s.w * 0.4 * unit; dy = dy * q + ((luck * 13.7) % 1) * Math.sign(dy) * s.h * 0.25 * unit; dz *= q; vx = vy = vz = 0; o[w + 9] = high; o[w + 11] = o[w + 12] = 0;
    }
    const l = Math.hypot(dx, dy), some = Math.min(1, l / 8), rush = Math.min(1, (900 * unit) / (Math.hypot(vx, vy) || 1));
    c.goal[i] = f; c.t0[i] = s.t; c.T[i] = T; c.gap[j] = dx; c.gap[j + 1] = dy; c.gap[j + 2] = dz; c.go[j] = vx * rush; c.go[j + 1] = vy * rush; c.go[j + 2] = vz * rush;
    c.bow[j] = dy * 0.16 + (((luck * 3.77) % 1) - 0.5) * 1.3 * some; c.bow[j + 1] = -dx * 0.16 + (((luck * 9.13) % 1) - 0.5) * 1.3 * some; c.bow[j + 2] = -(0.3 + Math.min(2.4, l * 0.15)) * (0.35 + luck) * some;
  }

  /** From now on the shoal should be shape f. Whoever is first in line sets off first. */
  function head(f, still) {
    const c = crew, n = c.n, from = s.goal; s.lag = s.box[from] && s.box[f] ? s.box[f].slice(0, 3).map((v, i) => Math.max(-s.h, Math.min(s.h, s.glow[i] - v))) : [0, 0, 0]; s.goal = f; s.since = s.t; s.hurry = f === WINDOW && from > WINDOW && from !== DRIFT;      // coming back up, the window is still there
    if (from === WINDOW && f < WINDOW && s.shown >= 1) s.shown = 0;                       // the bubbles' backs look exactly like it
    if (from === WINDOW && f > WINDOW && s.shown >= 1) c.over.fill(0);                    // they leave from behind it
    if (still) { c.goal.fill(f); c.t0.fill(-99); c.over.fill(f === WINDOW ? 1 : 0); s.found = f === LENS ? 1 : 0; s.night = f === HOME ? 1 : 0; s.shown = f >= WINDOW ? 1 : 0; s.lag.fill(0); return; }
    const wait = from === DRIFT ? 1.4 : WAIT[f], row = WINDOW * 3 * n * 4 + 1;
    for (let i = 0; i < n; i++) {
      if (c.goal[i] === f) continue; let o;
      if (f === WINDOW || from === WINDOW && f < WINDOW) o = crowd.rec[row + i * 4];                                                 // the top row first
      else if (f === MAC) { place(f, i, s.t); o = 0.52 - (s.hz - (s.f * Y) / Z - s.box[f][1]) / s.box[f][2]; }                        // from the keys up
      else if (f === WHALE || f === HOME) { place(f, i, s.t); o = 0.5 + ((s.f * X) / Z + s.w / 2 - s.box[f][0]) / s.box[f][2]; }        // from the head back
      else { look(i); o = ((s.f * X) / Z) / s.w + 0.5; }                                                                             // like a current, from left to right
      c.when[i] = s.t + wait * (0.75 * Math.max(0, Math.min(1, o)) + 0.25 * c.luck[i]);
    }
  }

  /** One frame of it. Whoever can be seen ends up in `out`, the furthest first. */
  function swim(dt) {
    const c = crew, n = c.n, line = s.line - scrollY, h = s.hand, reach = Math.min(130, s.w * 0.16), soft = towards(dt, 4.5), cuts = s.w < 700 ? 9 : CUTS, depth = 15 / cuts, keep = s.keep; let m = 0, left = 0;
    for (let o = 0; o < 8; o += 4) { const yaw = s.turn[0] + (o ? 0.46 : 0), pitch = s.turn[1] + (o ? 0.03 : 0); lean[o] = Math.cos(yaw); lean[o + 1] = Math.sin(yaw); lean[o + 2] = Math.cos(pitch); lean[o + 3] = Math.sin(pitch); }
    first.fill(0);
    for (let i = 0; i < n; i++) {
      if (c.goal[i] !== s.goal && s.t >= c.when[i]) setOff(i, s.goal);
      const j = i * 3, brick = c.goal[i] === WINDOW, there = s.t >= c.t0[i] + c.T[i]; if (brick && there && s.shown >= 1) { c.over[i] = 1; continue; }                                                          // right behind the window itself
      look(i);
      if (brick) {
        if (cellW > 0 && s.goal === WINDOW && tex.pic) { c.over[i] = Math.max(c.over[i], ramp(0, FLIP, s.t - Math.max(s.since + TURNS + 0.45 * cellY + 0.05 * cellX + 0.05 * c.luck[i], c.t0[i] + c.T[i]))); if (c.over[i] < 1) left++; }
      } else if (c.over[i] > 0) c.over[i] = Math.max(0, c.over[i] - dt / 0.4);
      let sx = s.w / 2 + (s.f * X) / Z, sy = s.hz - (s.f * Y) / Z, gx = 0, gy = 0, gz = 0; const p = c.push;
      if (h.z > 0.003 && !brick) { const ox = sx - h.x, oy = sy - h.y, l = Math.hypot(ox, oy), near = Math.exp(-(l * l) / (reach * reach)) * h.z; if (near > 0.002) { gx = (ox / (l + 1)) * near * reach * 0.6; gy = (oy / (l + 1)) * near * reach * 0.6; gz = near * 1.6 * c.luck[i]; } }
      if (gx || gy || p[j] || p[j + 1]) {                          // a hand in the water: they drift out of its way, and back
        p[j] += (gx - p[j]) * soft; p[j + 1] += (gy - p[j + 1]) * soft; p[j + 2] += (gz - p[j + 2]) * soft; if (!gx && Math.abs(p[j]) + Math.abs(p[j + 1]) < 0.03) p[j] = p[j + 1] = p[j + 2] = 0;
        sx += p[j]; sy += p[j + 1]; X += (p[j] * Z) / s.f; Y -= (p[j + 1] * Z) / s.f; Z -= p[j + 2];
      }
      const hh = (high * 0.5 * s.f) / Z, ww = (hh * wide) / tall; if (dim < 0.01 || high < 0.002 || Z < 0.8 || sx + ww < -20 || sx - ww > s.w + 20 || sy + hh < Math.max(-20, line - 14) || sy - hh > s.h + 20) continue;
      if (c.over[i] < 0.5) for (let r = 0; r < keep.length; r += 4) { const g = Math.max(keep[r] - sx - ww, keep[r + 1] - sy - hh, sx - ww - keep[r + 2], sy - hh - keep[r + 3]); if (g < 34) dim *= 1 - (r ? 1 : s.words) * (1 - ramp(-8, 34, g)); }
      dim *= s.veil; if (dim < 0.01) continue;
      const q = m * EACH, face = tint < 2.5, skin = solid > 0.02 && c.over[i] < 0.5, cut = Math.max(0, Math.min(cuts - 1, Math.floor((AWAY + 8 - Z - (!face && skin ? 0.9 : 0)) / depth)));
      raw[q] = X; raw[q + 1] = Y; raw[q + 2] = Z; raw[q + 3] = high; raw[q + 4] = rx; raw[q + 5] = ry; raw[q + 6] = rz; raw[q + 7] = tint; raw[q + 8] = ux; raw[q + 9] = uy; raw[q + 10] = uz; raw[q + 11] = dim; raw[q + 12] = nx; raw[q + 13] = ny; raw[q + 14] = nz; raw[q + 15] = c.over[i];
      raw[q + 16] = says; raw[q + 17] = wide; raw[q + 18] = tall; raw[q + 19] = ink; raw[q + 20] = cellX; raw[q + 21] = cellY; raw[q + 22] = cellW; raw[q + 23] = skin ? solid : 0; raw[q + 24] = 0; raw[q + 25] = shift;
      c.cut[m++] = cut * 2 + (face ? 1 : 0); if (skin) first[cut * 2 + 1]++; if (face) first[cut * 2 + 2]++;
    }
    // nearest last, a slice at a time, and in each slice the dark layers under the bubbles first
    for (let i = 1; i <= CUTS * 2; i++) first[i] += first[i - 1]; lot = first[CUTS * 2];
    for (let i = 0; i < m; i++) {
      const q = i * EACH, cut = c.cut[i] & ~1; if (raw[q + 23] > 0) { const d = first[cut]++ * EACH; for (let k = 0; k < EACH; k++) out[d + k] = raw[q + k]; out[d + 11] *= raw[q + 23]; out[d + 23] = 1; }
      if (c.cut[i] & 1) { const d = first[cut + 1]++ * EACH; for (let k = 0; k < EACH; k++) out[d + k] = raw[q + k]; out[d + 23] = 0; }
    }
    s.left = left; if (s.found > 0 && s.box[LENS]) found(ramp(0, 1, s.found));
  }
  /** The one that was found, in the glass: out of the distance, straight at you. */
  function found(e) {
    const box = s.box[LENS], unit = (box[2] * AWAY) / s.f, near = 2.6 - 1.6 * e, d = lot++ * EACH; spin(-0.10, 0.11, -0.05, 0);
    out[d] = (((box[0] - s.w / 2) * AWAY) / s.f + tx * unit) * near; out[d + 1] = (((s.hz - box[1]) * AWAY) / s.f + ty * unit) * near; out[d + 2] = (AWAY + tz * unit) * near; out[d + 3] = 0.175 * unit * ramp(0, 0.35, e);
    spin(1, 0, 0, 0); out[d + 4] = tx; out[d + 5] = ty; out[d + 6] = tz; out[d + 7] = 0; spin(0, 1, 0, 0); out[d + 8] = tx; out[d + 9] = ty; out[d + 10] = tz; out[d + 11] = 1; out[d + 12] = 0; out[d + 13] = 0.35; out[d + 14] = -0.94; out[d + 15] = 0;
    const m = TALK.indexOf(FOUND); out[d + 16] = m; out[d + 17] = tex.wide[m]; out[d + 18] = tex.tall[m]; out[d + 19] = 1; out[d + 20] = out[d + 21] = out[d + 22] = out[d + 23] = out[d + 25] = 0; out[d + 24] = e;
  }
  function shoal(cy) {
    const set = use(fish, cy), w = s.win; set("uWin", w[0], w[1], w[2], w[3]); set("uView", ...s.view); set("uAway", AWAY); set("uNight", s.night);
    gl.bindVertexArray(school.shape); gl.bindBuffer(gl.ARRAY_BUFFER, school.list); gl.bufferData(gl.ARRAY_BUFFER, out, gl.DYNAMIC_DRAW, 0, lot * EACH); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, lot); gl.bindVertexArray(flat);
  }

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
  const GLOW = [1, 1, 1, 1, 1, 0.7, 1, 0, 0.4];                    // how much light there is behind each shape
  function frame(now) {
    requestAnimationFrame(frame);
    if (!ready || document.hidden) { s.last = now; return; }
    const raw = Math.max(0, now - s.last), dt = Math.min(raw, 50) / 1000, still = calm.matches; s.last = now;
    if (s.tick) s.tick(dt);                                        // the page moves first and the sea follows in the same frame, so the two never drift apart
    const at = s.pose(); s.f = F(); s.box = at.box; s.win = at.win; s.view = at.view; s.keep = at.keep; s.words = at.words;
    if (still) {                                                   // with motion turned off, only when something changed
      s.rise = 999; s.veil = 1; if (at.goal !== s.goal) head(at.goal, true); if (s.seen) s.seen(s.shown);
      const view = [scrollY, s.line, s.total, canvas.width, canvas.height, s.goal, !!tex.pic].join(); if (view !== seen) { light(1); swim(0); draw(); } seen = view; return;
    }
    s.t += dt; s.sea += dt * 0.8; s.flow += dt * 0.17; s.rise += dt * (13 + s.rise * 0.9);
    const p = s.ptr, cy = cam();
    if (p.py > s.hz + 4 && cy > 0 && p.py < s.line - scrollY) {
      const d = Math.min(60, (F() * cy) / (p.py - s.hz)), ease = towards(dt, 5);
      p.x += (((p.px - s.w / 2) * d) / F() + s.cx - p.x) * ease; p.d += (d - p.d) * ease;
    } else p.want = 0;
    p.z += (p.want - p.z) * towards(dt, 3); p.want *= Math.exp(-dt * 1.4);
    s.cx += ((p.px < 0 ? 0 : (p.px / s.w - 0.5) * 0.9) - s.cx) * towards(dt, 1.6);
    const h = s.hand, on = p.px >= 0 && p.py > s.line - scrollY, ease = towards(dt, 7), quick = on ? Math.min(1, Math.hypot(p.px - h.x, p.py - h.y) / 60) : 0;
    if (on && h.x < 0) { h.x = p.px; h.y = p.py; } h.x += (p.px - h.x) * ease; h.y += (p.py - h.y) * ease; h.z += ((on ? 0.35 + quick * 0.9 : 0) * s.stir - h.z) * towards(dt, 3); s.stir *= Math.exp(-dt * 0.55);
    const to = on ? [(p.px / s.w - 0.5) * 0.30, (p.py / s.h - 0.5) * 0.16] : [0, 0]; s.turn = s.turn.map((v, i) => v + (to[i] + (i ? 0 : 0.07 * Math.sin(s.t * 0.35)) - v) * towards(dt, 1.8));
    if (s.line - scrollY < s.h) {
      if (at.goal !== s.goal) head(at.goal, s.goal === DRIFT && at.goal !== WHALE);                                           // opened further down the page: everyone is there already
      s.veil = Math.min(1, s.veil + dt / 0.9); s.night += ((s.goal === HOME ? 1 : 0) - s.night) * towards(dt, 2);
      s.found = Math.max(0, Math.min(1, s.found + (s.goal === LENS && s.t > s.since + 1.45 ? dt / 1.2 : -dt / 0.35)));
      // the window itself takes over once every bubble has turned; until the picture is here, it simply fades in
      const exact = !!tex.pic && !s.hurry && s.goal === WINDOW, done = s.goal === MAC || s.goal === HOME || s.goal === WINDOW && (s.hurry || (exact ? !s.left && s.t > s.since + TURNS : s.t > s.since + 2.2));
      s.shown = Math.max(0, Math.min(1, s.shown + (done ? dt / (exact ? 0.12 : 0.45) : -dt / 0.4))); if (s.seen) s.seen(s.shown);
      light(towards(dt, 2)); swim(dt);
    } else lot = 0;
    seen = ""; draw(); adapt(raw);
  }
  function light(ease) {
    const b = s.box[s.goal], g = s.glow; if (!b) return; for (let i = 0; i < 3; i++) { s.lag[i] *= 1 - ease; g[i] = b[i] + s.lag[i]; } g[3] += (GLOW[s.goal] - g[3]) * ease;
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
        three functions of the page's own: tick(seconds) moves the page along, pose() says which shape the shoal should be and where each one goes on the
        screen just now, and seen(share) hears how much of the window itself should show. */
    layout(o) { Object.assign(s, o); size(); if (ready) settle(); },
    /** What the bubbles show when they turn over. Returns nothing; until it's here they simply fade into the window. */
    picture(p) { picture = p; if (ready) hang(); },
    /** Someone wants to use the window now, so don't make them wait for the bubbles. */
    hurry() { s.hurry = true; },
    /** A drop in the water, at a point on the screen. */
    drop(px, py, amp) {
      const cy = cam(); if (calm.matches || cy <= 0 || py <= s.hz + 6 || py > s.line - scrollY) return;
      const d = Math.min(50, (F() * cy) / (py - s.hz)); s.rip.set([((px - s.w / 2) * d) / F() + s.cx, d, s.sea, amp], (s.nextRip++ % 8) * 4);
    },
    start() { size(); build(); s.last = performance.now(); requestAnimationFrame(frame); },
  };
})();

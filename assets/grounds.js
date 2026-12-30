/* The grounds: what each part of the site rests on. One sea, and every section prints it in its own ink with its own screen. */
const GROUND_COMMON = `precision highp float;
varying vec2 u;uniform vec2 R,M,vs;uniform float T,S;uniform vec2 lv;uniform sampler2D v,t;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h2(vec2 p){return vec2(h1(p),h1(p+17.7));}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.;a*=.5;}return s;}
vec2 at(vec2 p){float s=max(R.x/vs.x,R.y/vs.y);return (p-R*.5)/(vs*s)+.5;}
float L(vec3 c){return dot(c,vec3(.3,.6,.1));}
// the picture of the page under the hand (menu). it has no edges: it fills the ground from the words to the far side
uniform sampler2D pA,pB;uniform vec4 pk;uniform vec2 hu;uniform float lx;
vec2 lay(vec2 p,float a){vec2 b=vec2(R.x*.80,R.y);vec2 c=vec2((p.x-R.x*.20)/b.x,p.y/b.y);float r=b.x/b.y;vec2 s=a>r?vec2(r/a,1.):vec2(1.,a/r);return (c-vec2(.5,s.y<.75?.42:.5))*s+vec2(.5,s.y<.75?.42:.5);}
vec4 pic(vec2 p){float s=pk.x+pk.y;if(s<.004||R.x<821.)return vec4(0.);vec3 c=(texture2D(pA,lay(p,pk.z)).rgb*pk.x+texture2D(pB,lay(p,pk.w)).rgb*pk.y)/s;return vec4(c,min(1.,s)*smoothstep(lx-R.x*.05,lx+R.x*.2,p.x));}
// that picture, printed: one fine screen for every page. light=0. ink in the darks, light=1. paper in the lights. the dots grow until they touch, so white is white and black is black
float pdot(vec2 p,float light){const float z=6.;mat2 m=mat2(.927,.375,-.375,.927);vec2 g=m*p/z,id=floor(g)+.5,o=mat2(.927,-.375,.375,.927)*(id*z);vec4 k=pic(o);if(k.a<.004)return 0.;
 float l=L(k.rgb),w=smoothstep(lv.x,lv.y,L(texture2D(v,at(o)).rgb))-.5,t=light>.5?l:1.-l-w*.42,r=.74*sqrt(clamp(t,0.,1.))*k.a;return smoothstep(.8/z,-.8/z,length(g-id)-r)*smoothstep(.03,.12,r);}
// some sections are printed in colour (hu says which): a finer screen, where colour and outline follow the picture inside every dot, so edges stay sharp.
// a little of the picture itself lies under the dots and holds the detail together. rgb the colour, a how much of it covers this point
vec4 fine(vec2 p,float light){vec4 k=pic(p);if(k.a<.004)return vec4(0.);const float z=4.2;vec2 g=mat2(.927,.375,-.375,.927)*p/z,d=g-floor(g)-.5;
 float l=L(k.rgb),w=smoothstep(lv.x,lv.y,L(texture2D(v,at(p)).rgb))-.5;vec3 c=max(vec3(0.),mix(vec3(l),k.rgb,1.3));float sat=max(max(c.r,c.g),c.b)-min(min(c.r,c.g),c.b);
 float t=light>.5?max(l,sat*.8):max(1.-l,sat*.9)-w*.3,r=.76*sqrt(clamp(t,0.,1.))*k.a,dot=smoothstep(.5/z,-.5/z,length(d)-r)*smoothstep(.03,.12,r);
 c=light>.5?c*mix(1.28,1.08,l):c*.86;return vec4(c,mix(.34*k.a,1.,dot));}
float hued(){return (pk.x*hu.x+pk.y*hu.y)/max(.001,pk.x+pk.y);}
vec3 lay3(vec3 c,vec2 p,float light,vec3 ink,float dot,float clear){float h=hued();if(h<.999)c=mix(c,ink,pdot(p,light)*dot*(1.-h));if(h>.001){vec4 k=fine(p,light);c=mix(c,k.rgb,k.a*h*clear);}return c;}
`;
/* p is the place in page pixels from the top left, q the same measured in page heights from the middle */
const GROUND_MAIN = `void main(){vec2 p=vec2(u.x,1.-u.y)*R;vec2 q=(p-R*.5)/R.y;gl_FragColor=vec4(ground(p,q),1.);}`;
/* one ink on paper. mark() says how the sea is cut into marks: 0 is bare paper, 1 is ink */
const PRINT = `
float sea(vec2 o){return smoothstep(lv.x,lv.y,L(texture2D(v,at(o)).rgb));}
float quiet(float x){return R.x>820.?mix(.30,1.,smoothstep(110.,430.,x)):.62;}
float still(float x){return R.x>820.?mix(.24,1.,smoothstep(190.,860.,x)):.55;}
float dots(vec2 p,float z,vec2 a,float big,float w){vec2 g=mat2(a.x,a.y,-a.y,a.x)*p/z,id=floor(g)+.5,o=mat2(a.x,-a.y,a.y,a.x)*(id*z);
 return smoothstep(.75/z,-.75/z,length(g-id)-mix(big,.04,sea(o))*w);}
`;
const INKED = `vec3 ground(vec2 p,vec2 q){vec3 paper=PAPER+(n(p*.7)-.5)*.016;float a=pic(p).a;vec3 c=mix(paper,INK,mark(p,q)*.5*S*(1.-smoothstep(0.,.7,a)));return a<.004?c:lay3(c,p,0.,INK*vec3(.82),.78,.8);}`;
const print = (paper, ink, mark) => ({ scale: 1, light: 1, shadow: .22, paper: paper.split(',').map(Number), ink: ink.split(',').map(Number), code: 'uniform vec3 PAPER,INK;' + PRINT + mark + INKED });
/* other ways to print, for all pages at once (chosen in the studio, under Design). the colours still come from the page */
const screen = mark => ({ scale: 1, light: 1, shadow: .22, code: 'uniform vec3 PAPER,INK;' + PRINT + mark + INKED });
const GROUNDS = {
large: screen(`
float mark(vec2 p,vec2 q){return dots(p,24.,vec2(.927,.375),.45,still(p.x));}`),
squares: screen(`
float mark(vec2 p,vec2 q){float z=30.;vec2 id=floor(p/z)+.5,g=abs(p/z-id);return (1.-sea(id*z))*still(id.x*z)*.8*step(max(g.x,g.y),.5-1./z);}`),
water: screen(`
float mark(vec2 p,vec2 q){return (1.-sea(p))*still(p.x)*.8;}`),
plain: screen(`
float mark(vec2 p,vec2 q){return 0.;}`),
/* the sea itself, answering the hand */
sea: { scale: 1, light: 0, code: `uniform vec3 dr[6];uniform float calm,deep,own;
vec3 ground(vec2 p,vec2 q){vec2 o=vec2(0.);for(int i=0;i<6;i++){float a=T-dr[i].z;if(a>0.&&a<3.5){vec2 d=p-dr[i].xy;float l=length(d)+.001,k=(l-a*170.)/(26.+a*14.);o+=d/l*sin(k*2.4)*exp(-k*k*.45)*exp(-a*1.25)*9.;}}
 // drawn a little larger, so the picture can sit further to the left
 float z=max(R.x/vs.x,R.y/vs.y)*mix(1.14,1.,own),dx=min((vs.x*z-R.x)*.5,R.x*.09)*(1.-own);vec3 c=texture2D(v,(p+o-R*.5+vec2(dx,0.))/(vs*z)+.5).rgb;c=mix(c,c*c*(3.-2.*c),.35);float g=max(calm*smoothstep(760.,330.,p.x),.8*smoothstep(300.,170.,p.x)*smoothstep(440.,320.,p.y));float hi=max(L(c)-.40,0.);c=mix(c,c*(1.-hi*.8/max(L(c),.01)),g);vec2 e=p/vec2(420.,330.);c*=1.-.16*dot(q,q)-.12*exp(-dot(e,e));
 c*=mix(1.,.5,deep);float a=pic(p).a; // the menu's picture is printed on the water in thin light dots, and the water goes on moving through them
 if(a>.004){c=mix(c,c*.74,smoothstep(0.,.8,a));c=lay3(c,p,1.,vec3(.93,.94,.93),.5,.66);}
 return c;}` },
/* portraits: nothing but the colour of the studio wall. while the menu is open and the portrait is away, the sea comes in from the far right (on a phone from below) */
flat: { scale: 1, light: 1, shadow: 0, code: PRINT + `uniform vec3 tone;uniform float calm;
vec3 ground(vec2 p,vec2 q){if(calm<.004&&pk.x<.004)return tone;float f=R.x>820.?smoothstep(.40,.98,p.x/R.x):.8*smoothstep(.62,1.05,p.y/R.y);float a=pic(p).a;return lay3(mix(tone,vec3(.52,.20,.36),dots(p,8.,vec2(.927,.375),.42,f)*.5*calm*(1.-smoothstep(0.,.7,a))),p,0.,vec3(.44,.16,.30),.78,.8);}` },
/* the videos of Mr. Silla: plum on the colour of the wall */
silla: print('.957,.925,.894', '.52,.20,.36', `
float mark(vec2 p,vec2 q){return dots(p,8.,vec2(.927,.375),.41,still(p.x));}`),
/* design: round dots, blue */
print: print('.945,.94,.915', '.20,.27,.93', `
float mark(vec2 p,vec2 q){float c=.927,s=.375,z=8.5;vec2 g=mat2(c,s,-s,c)*p/z,id=floor(g)+.5,o=mat2(c,-s,s,c)*(id*z);
 float r=mix(.40,.05,sea(o))*quiet(o.x),d=length(g-id);return smoothstep(.09,-.09,d-r);}`),
/* art: green, a finer screen */
art: print('.95,.945,.925', '.12,.55,.46', `
float mark(vec2 p,vec2 q){return dots(p,7.,vec2(.966,.259),.40,still(p.x));}`),
/* INEXHAHALELE: dots that breathe, in for four seconds and out for five */
breath: print('.955,.94,.905', '.93,.62,.12', `
float mark(vec2 p,vec2 q){float z=11.,c=.866,s=.5;vec2 g=mat2(c,s,-s,c)*p/z,id=floor(g)+.5,o=mat2(c,-s,s,c)*(id*z);float x=fract(T/9.-length(o-R*.5)/R.y*.12);float b=x<.44?smoothstep(0.,.44,x):1.-smoothstep(.44,1.,x);
 float r=mix(.47,.06,sea(o))*quiet(o.x)*(.72+.42*b);return smoothstep(.07,-.07,length(g-id)-r);}`),
/* SPETSON: the olive of the yarn */
wool: print('.95,.94,.905', '.52,.53,.10', `
float mark(vec2 p,vec2 q){return dots(p,9.5,vec2(.891,.454),.41,quiet(p.x));}`),
/* SUB ARC: terracotta, coarse */
wood: print('.955,.935,.895', '.88,.40,.24', `
float mark(vec2 p,vec2 q){return dots(p,10.5,vec2(.966,-.259),.41,quiet(p.x));}`),
/* films: near black, the finest screen */
lines: print('.94,.94,.935', '.17,.15,.27', `
float mark(vec2 p,vec2 q){return dots(p,6.,vec2(.707,.707),.40,still(p.x));}`),
/* commercial music: rose */
groove: print('.95,.935,.925', '.88,.30,.44', `
float mark(vec2 p,vec2 q){return dots(p,8.5,vec2(.866,.5),.40,still(p.x));}`)
};

// Everything you see in the circle is drawn here, one pixel at a time, from one picture of a map.
export const FRAGMENT = `precision highp float;
uniform vec2 R;          // size of the canvas in pixels
uniform float T;         // how far the glass is turned
uniform float W;         // slow clock for the colors and the falling map
uniform float G;         // 0 = plain map, 1 = through the glass
uniform float E;         // 0 = no eye, 1 = eye
uniform float B;         // how open the lids are
uniform float D;         // pupil size
uniform vec2 L;          // where the eye is looking, -1 to 1
uniform sampler2D A;     // the map
const vec2 C=vec2(.4596,.5);const float PI=3.14159265;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
vec3 pal(float k){return k<.17?vec3(.95,.25,.45):k<.34?vec3(1.,.66,.2):k<.5?vec3(.2,.55,.95):k<.67?vec3(.55,.4,.95):k<.84?vec3(.2,.8,.62):vec3(1.,.42,.2);}
// Fold the circle into eight mirrored wedges.
vec2 fa(vec2 p){float r=length(p),a=atan(p.y,p.x);a=abs(mod(a,PI/2.)-PI/4.);return vec2(r,a);}
// The colored glass: triangles that fade in and out, with the roads running through them.
vec4 glass(vec2 p){
 vec2 f=fa(p);float a=f.y,r=f.x,s=a-PI/4.+T;
 vec2 q=vec2(cos(s),sin(s))*r;
 vec3 m=texture2D(A,C+q*.40).rgb;m=pow(m,vec3(1.15))*1.12;
 vec2 w=vec2(cos(a+T*1.4),sin(a+T*1.4))*r*3.1+vec2(T*.5,-T*.3);
 vec2 g=vec2(w.x-w.y*.57735,w.y*1.1547);vec2 id=floor(g),u=fract(g);float up=step(1.,u.x+u.y);
 vec2 k=id*2.+up*vec2(1.,3.);
 vec3 bc=up>.5?vec3(1.-u.x,1.-u.y,u.x+u.y-1.):vec3(u,1.-u.x-u.y);
 float e=min(bc.x,min(bc.y,bc.z));
 float road=smoothstep(.36,.22,dot(m,vec3(.33)));
 vec3 c=pal(h(k+3.));
 m=mix(m,m*c*1.8,.7*(1.-road));
 float al=.5+.5*sin(W*.35+h(k+9.)*6.283);al=mix(.08,.88,smoothstep(.15,.85,al));
 al=max(al,road*.75*step(.3,al));
 float ln=smoothstep(.05,.012,e);m=mix(m,c*1.15,ln*.55);al=max(al,ln*.6);
 return vec4(m,al);}
vec3 fold(vec2 p){return glass(p).rgb;}
// The map falling into itself, over and over, with no start and no end.
vec3 inward(vec2 p){
 float f=fract(W*.045);vec3 col=vec3(0.);
 for(int i=0;i<4;i++){
  float n=float(i)-f,sc=pow(3.4,n),an=n*.55;
  vec2 q=mat2(cos(an),sin(an),-sin(an),cos(an))*p*sc;
  q+=.018*vec2(sin(q.y*7.+W*.5),cos(q.x*7.-W*.43));
  float d=length(q);
  vec3 m=texture2D(A,vec2(.5)+q*.47).rgb;
  m*=1.-.45*smoothstep(.8,.98,d);
  float on=i==0?1.:smoothstep(1.,.93,d);
   col=mix(col,m,on);}
 return col;}
void main(){
 vec2 p=(gl_FragCoord.xy/R*2.-1.)*vec2(1.,-1.);float r=length(p);
 float px=2./R.x;
 if(r>1.){gl_FragColor=vec4(0.);return;}
 vec3 real=texture2D(A,clamp(vec2(.5)+p*.5/.94,0.,1.)).rgb;
 float g=smoothstep(r*.7,r*.7+.3,G);
 vec3 back=inward(p/.94);
 vec4 gl4=glass(p/.94);
 // The map is there and it isn't: a ghost that drifts through the glass, tinted by it.
 float lm=dot(back,vec3(.33));
 vec3 deep=gl4.rgb*.62+vec3(.10,.03,.13);
 vec3 trip=mix(deep,gl4.rgb,smoothstep(.0,.8,gl4.a));
 float dr=.5+.5*sin(p.x*3.1+W*.21+1.7*sin(p.y*2.3-W*.17));dr*=.5+.5*sin(p.y*2.7-W*.19+1.3*sin(p.x*2.9+W*.13));
 float gh=.08+.58*smoothstep(.22,.9,dr);
 trip*=mix(1.,.35+1.35*lm,gh);
 trip=mix(trip,trip*.5+back*.5,gh*.35);
 vec3 col=mix(real,trip,g);
 // The eye. Its color comes from the same map underneath, with the color taken out.
 float hh=.42*B,x=p.x/.68;
 float lid=hh*(1.-x*x);
 float in_=smoothstep(-px*2.,px*2.,lid-abs(p.y))*step(abs(x),1.)*E;
 vec2 ic=L*vec2(.17,.075);vec2 z=p-ic;float ir=length(z),ia=atan(z.y,z.x);
 float under=dot(fold(p/.94*(1.+.25*r)),vec3(.33));
 vec3 eye=vec3(.13+.16*under)*(1.-.55*smoothstep(.2,.68,length(p*vec2(1.,1.4))));
 float lum=dot(fold(z/.33),vec3(.33));
 float iris=.05+.20*lum*smoothstep(.10,.30,ir)+.05*sin(ia*60.+sin(ir*40.))*smoothstep(.12,.28,ir);
 eye=mix(eye,vec3(iris),smoothstep(.318,.300,ir));
 eye+=.16*smoothstep(.012,.0,abs(ir-.309));
 float pu=dot(texture2D(A,vec2(.4596,.5)+z*2.7).rgb,vec3(.33))*.10*smoothstep(.13,.05,ir);
 eye=mix(eye,vec3(pu),smoothstep(.022,.0,ir-.118*D));
 eye+=.38*smoothstep(.034,.010,length(z-vec2(-.1,-.12)));
 eye*=.45+.55*smoothstep(.0,.14,lid-abs(p.y));
 float ed=smoothstep(.05,.0,abs(lid-abs(p.y)))*step(abs(x),1.03)*E;
 // As the lids close, the line between them thins out to a point at both ends.
 ed*=mix(1.,smoothstep(1.03,.45,abs(x)),smoothstep(.75,.2,B));
 col*=1.-.45*E*smoothstep(1.2,.2,length(p*vec2(1.,1.5)));
 col=mix(col,vec3(.03),ed*.9);
 col=mix(col,eye,in_*(1.-ed*.5));
 float rim=smoothstep(.94,.945,r);
 vec3 br=mix(vec3(.32,.13,.08),vec3(.86,.55,.25),smoothstep(.03,.0,abs(r-.965)));
 col=mix(col,br,rim);
 col*=1.-.3*g*smoothstep(.8,.94,r)*(1.-rim);
 gl_FragColor=vec4(col,1.)*smoothstep(1.,1.-px*2.,r);
}`;

export const VERTEX = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';

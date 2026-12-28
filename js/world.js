// ═══════════════════════════════════════════════════════════
// WORLD — le décor, calculé image par image par la carte graphique.
//
// Un seul canvas couvre tout l'écran de jeu, derrière l'interface : ciel, soleil, lune, étoiles, nuages,
// arc-en-ciel, aurore, paysage qui bouge avec le vent, ombres des nuages, flaques, neige, brume, maison
// aux fenêtres allumées. Le temps qu'il fait et la lumière viennent de js/weather.js.
// Quand l'enclos est ouvert, le même canvas s'y installe avec son paysage.
// Sur Mars (js/mars.js), autre paysage et autre ciel ; World.voyage() joue le trajet de la fusée, de la prairie à Mars.
//
// Sans WebGL, World.start() répond false et le jeu garde ses anciens calques HTML.
// Images préparées par tools/decor.py.
// ═══════════════════════════════════════════════════════════
var World=(function(){
    var VS='attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
    var FS=[
    '#ifdef GL_FRAGMENT_PRECISION_HIGH','precision highp float;','#else','precision mediump float;','#endif',
    // R taille ; B haut de la scène, hauteur, taille d'un pixel du paysage, horizon ; T temps
    'uniform vec2 R;uniform vec4 B;uniform float T,F;',
    'uniform vec3 Z,M,H,G,SC,RC;',           // ciel haut, milieu, horizon ; teinte du paysage ; soleil ; contre-jour
    'uniform vec4 S,O;',                      // soleil et lune : x, y, rayon, visibilité
    'uniform vec4 W,X,Y;',                    // couverture, défilement, rafale, brume | mouillé, neige au sol, éclair, arc-en-ciel | nuit, aurore, pluie, phase de lune
    'uniform vec4 V,Q;uniform vec3 D;',       // neige qui tombe, éclair x, jour, gris | maison x, y, l, h | ombre portée
    'uniform vec4 P;uniform vec2 C,J;',         // bords gauche et droit, pied du bâtiment dans son image, inclinaison | d'où vient la lumière | fusée : feu, altitude
    'uniform vec3 A;uniform vec4 I;',          // Mars : oui ou non, défilement des étoiles, embrasement de l'entrée | planète vue de l'espace : x, y, rayon, 1 la Terre, 2 Mars
    'uniform sampler2D N,L,K,E;',
    'float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}',
    'float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'float ss(float a,float b,float x){return smoothstep(a,b,x);}',

    // ── Nuages : une nappe vue en perspective, plus serrée vers l'horizon ──
    'float puff(vec2 u){return texture2D(N,u*.36).r*.5+texture2D(N,u*.62+vec2(.3,T*.0012)).g*.34+texture2D(N,u*1.25+vec2(-T*.002,.1)).b*.16;}',
    'vec4 clouds(vec2 p,float e){',
      'float z=1./(e+.3);vec2 u=vec2((p.x/R.x-.5)*z*.74+W.y,log(z)*.98+W.y*.12);',
      'float f=puff(u),lo=texture2D(N,u*.36,1.5).r*.6+texture2D(N,u*.62+vec2(.3,T*.0012),1.5).g*.4,th=mix(.66,.31,W.x),d=ss(th,th+.13-.03*W.x,f);if(d<=.003)return vec4(0.);',
      // un second relevé vers l'astre donne le côté éclairé
      'vec2 to=normalize(C-p+vec2(.001))*vec2(1.,-1.);vec2 v=u+vec2(to.x*.8,-abs(to.y)-.35)*.085;float g=texture2D(N,v*.36,1.5).r*.6+texture2D(N,v*.62+vec2(.3,T*.0012),1.5).g*.4;',
      'float lit=clamp(.7+(lo-g)*3.4+(f-lo)*.9-ss(.1,.5,f-th)*(.06+.62*V.w),0.,1.);',
      'float n=1.-Y.x;vec3 top=mix(vec3(1.),SC*1.15+.12,.62)*(.42+.62*n)+M*.12,low=mix(mix(M,H,.55)*.94,M*.66,.25+.75*V.w);',
      'top=mix(top,vec3(lum(top))*vec3(.8,.84,.9)*.78,V.w*.8);low=mix(low,vec3(lum(low))*vec3(.82,.9,1.02)*.7,V.w*.75);top=mix(top,low*2.1+vec3(.03,.04,.07),Y.x*.75);',
      'vec3 c=mix(low,top,lit);',
      // liseré quand le soleil passe derrière
      'float s=length(p-S.xy)/R.x;c+=SC*S.w*(1.-V.w)*(1.-d)*exp(-s*4.5)*1.1;',
      'c+=vec3(.55,.62,.92)*X.z*(.14+.8*exp(-abs(p.x/R.x-V.y)*4.))*(.3+.7*lit);',
      'return vec4(c,d*(.94-.2*(1.-W.x))*ss(-.02,.14,e));}',

    // lune : une vraie sphère, éclairée selon sa phase. Celles de Mars sont petites et cabossées
    'vec3 moon(vec3 c,vec2 p,vec3 o,float a){vec2 m=(p-o.xy)/o.z;m*=1.+A.x*(.13*sin(atan(m.y,m.x)*3.+o.z)+.1*sin(atan(m.y,m.x)*2.));float q=dot(m,m),v=a*(1.-.8*V.w);c+=mix(vec3(.5,.6,.86),vec3(.5,.44,.6),A.x)*(exp(-max(0.,sqrt(q)-1.)*.8)*.2+exp(-sqrt(q)*.24)*.13)*v*(1.-.55*A.x);',
      'if(q<1.1){float z=sqrt(max(0.,1.-q));float k=texture2D(N,m*.16+.31).r,j=texture2D(N,m*.42+.1).g;vec3 b=mix(vec3(.95,.95,.9),vec3(.84,.74,.7),A.x)*(.74+.4*ss(.35,.62,k)-(.16+.2*A.x)*ss(.55,.8,j));',
        'float l=ss(-.08,.22,m.x*sin(Y.w)+z*cos(Y.w));c=mix(c,mix(c*.55+vec3(.05,.07,.12),b,l),ss(1.03,.93,sqrt(q))*v);}return c;}',
    // la Terre qui s'éloigne, puis Mars qui grandit
    'vec3 globe(vec3 c,vec2 p){vec2 m=(p-I.xy)/I.z;float q=dot(m,m),s=sqrt(q),e=step(I.w,1.5);vec3 air=mix(vec3(1.,.5,.26),vec3(.32,.62,1.),e);c+=air*exp(-max(0.,s-1.)*mix(7.,9.,e))*.55*step(1.,s);',
      'if(q<1.){float z=sqrt(1.-q);vec2 u=vec2(atan(m.x,z)*.2+T*.0035,asin(clamp(m.y,-1.,1.))*.22);float n=texture2D(N,u*1.1+.17).r*.62+texture2D(N,u*2.7).g*.38,w=texture2D(N,u*1.9+vec2(T*.002,.4)).r*.6+texture2D(N,u*4.3).b*.4;',
        'vec3 b=e>.5?mix(mix(vec3(.05,.2,.5),vec3(.1,.42,.72),ss(.3,.5,n)),mix(vec3(.24,.52,.2),vec3(.72,.62,.36),ss(.56,.7,w)),ss(.49,.52,n)):mix(vec3(.93,.5,.28),vec3(.5,.2,.15),ss(.42,.62,n)*.85)*(.86+.3*w);',
        'b=mix(b,vec3(1.),(e>.5?ss(.5,.68,w)*.85:0.)+(1.-e)*ss(.86,.93,-m.y+.06*(w-.5))*.9);float l=ss(-.25,.75,dot(vec3(m,z),vec3(-.5,-.55,.67)));b*=.05+1.1*l;b+=air*pow(1.-z,2.5)*(.2+l)*.8;c=mix(c,b,ss(1.,1.-2.5/I.z,s));}return c;}',

    'vec3 sky(vec2 p){',
      'float e=(B.w-p.y)/R.x,t=clamp(p.y/B.w,0.,1.);',
      'vec3 c=mix(mix(Z,M,ss(0.,.66,t)),H,ss(.46,1.02,t));',
      // étoiles et voie lactée
      'if(Y.x>.02){float a=Y.x*(1.-V.w*.9)*ss(.02,.4,e);vec2 q=p/R.x-vec2(A.y*.35,-A.y);',
        'float m=q.x*.72+q.y*.7-.62,w=exp(-m*m*22.)*texture2D(N,q*1.4).r*texture2D(N,q*3.1+.4).g;c+=vec3(.3,.34,.52)*w*a*.62;',
        'for(int i=0;i<2;i++){float k=i==0?17.:31.;vec2 g=q*k,j=floor(g);float h=hash(j+float(i)*7.);vec2 o=vec2(hash(j+3.1),hash(j+9.7))*.7+.15;',
          'float r=length(g-j-o),b=pow(h,5.);c+=mix(vec3(.72,.82,1.),vec3(1.,.9,.74),hash(j+1.7))*b*a*(ss(.075,.0,r)*1.7+.22*ss(.3,.0,r)*b)*(.72+.28*sin(T*(1.2+h*3.)+h*40.));}}',
      // aurore
      'if(Y.y>.01){float x=p.x/R.x,n=texture2D(N,vec2(x*.32+T*.006,T*.0035)).r;for(int i=0;i<2;i++){float b=.5+.42*float(i)+.55*(n-.5)+.06*sin(x*5.+T*.2+float(i)*2.),u=e-b;',
        'float s=texture2D(N,vec2(x*2.6+n*1.5,T*.012+float(i)*.4)).g;c+=mix(vec3(.1,.95,.55),vec3(.55,.3,.95),ss(.0,.42,u))*ss(-.03,.03,u)*exp(-max(0.,u)*5.2)*(.35+1.1*s)*Y.y*.62*(1.-V.w*.8);}}',
      // soleil
      'vec2 s=p-S.xy;float r=length(s)/R.x;',
      'if(S.w>.001){float v=S.w*(1.-.86*V.w);c+=SC*(exp(-r*9.)*.6+exp(-r*2.6)*.26)*v;',
        'float rr=length(s)/S.z;c=mix(c,mix(SC*1.25+.12,vec3(1.,.99,.94),.72),ss(1.04,.93,rr)*v);c+=vec3(1.,.93,.78)*exp(-max(0.,rr-1.)*3.2)*.34*v;}',
      'if(O.w>.001){c=moon(c,p,O.xyz,O.w);if(A.x>.5)c=moon(c,p,vec3(R.x*1.02-O.x*.8,O.y*1.3+R.x*.07,O.z*.42),O.w);}',
      'if(I.w>.5)c=globe(c,p);',
      // arc-en-ciel, à l'opposé du soleil
      'if(X.w>.005){vec2 a=(p-vec2(R.x*(S.x>R.x*.5?.1:.9),B.w+R.x*.16))/R.x;float q=length(a),h=(q-.66)/.085;',
        'float b=ss(0.,.22,h)*ss(1.,.8,h),o=1.-h;vec3 k=clamp(abs(fract(o*.8+vec3(1.,.667,.333))*6.-3.)-1.,0.,1.);k=mix(vec3(lum(k)),k,.9)*1.05;c=mix(c,k*(.62+.5*lum(c)),b*X.w*.62*ss(-.03,.3,e));c+=.045*X.w*ss(.66,.5,q);}',
      // voiles d'altitude, puis nuages
      'float z=1./(e+.32);float ci=texture2D(N,vec2((p.x/R.x-.5)*z*.16+W.y*.12,z*.62)).r*texture2D(N,vec2((p.x/R.x-.5)*z*.5+W.y*.36,z*1.6)).g;c=mix(c,mix(c,vec3(1.),.5)+SC*.05*V.z,ss(.26,.52,ci)*.5*(1.-Y.x*.8)*ss(0.,.3,e));',
      'vec4 k=clouds(p,e);c=mix(c,k.rgb,k.a);',
      'c+=vec3(.36,.42,.68)*X.z*(.12+.5*exp(-abs(p.x/R.x-V.y)*4.));',
      'return c;}',

    // ── Vent : les feuillages se déforment d'autant plus qu'ils sont hauts ──
    'float leaf(vec2 i,vec4 e,float foot){vec2 q=(i-e.xy)/e.zw;return ss(1.25,.55,length(q))*clamp((foot-i.y)/e.w*.7,0.,1.3);}',
    'vec2 sway(vec2 i){if(A.x>.5&&F<.5)return vec2(0.);if(F>.5){float m=ss(640.,600.,i.y)*ss(470.,540.,i.y);return vec2(sin(T*1.9+i.x*.03)*1.8,0.)*m*W.z;}',
      'float m=leaf(i,vec4(128.,758.,140.,125.),900.)+.8*leaf(i,vec4(334.,892.,42.,62.),945.)+.8*leaf(i,vec4(842.,845.,70.,80.),905.)+.6*leaf(i,vec4(618.,925.,40.,40.),950.);',
      'm+=1.1*ss(500.,560.,i.x)*clamp((985.-i.y)/90.,0.,1.)*ss(860.,930.,i.y);',
      'float a=T*1.35+i.y*.012;return m*W.z*vec2((sin(a)+.55*sin(a*2.3+i.x*.03)+.4)*3.4+sin(T*5.3+i.x*.09+i.y*.07)*.9,sin(T*4.1+i.x*.08)*.7);}',

    // ── Averse ou flocons au loin (ceux du premier plan sont dans js/ambiance.js) ──
    'float rain(vec2 p,float k,float v){vec2 q=p/R.x;q.x+=q.y*(.07+.16*W.z);q*=vec2(k,k*.085);float c=floor(q.x),h=hash(vec2(c,k));q.y-=T*v*(.8+.5*h)+h*17.;float y=fract(q.y),x=abs(fract(q.x)-.5);',
      'return ss(.12,.0,x)*ss(.0,.35,y)*ss(.42,.36,y)*step(.35,hash(vec2(c,floor(q.y))));}',
    'float flakes(vec2 p,float k,float v){vec2 q=p/R.x*k;q.x+=sin(T*.5+q.y*.35)*.5-W.y*12.;q.y-=T*v;vec2 j=floor(q),f=fract(q)-.5;float h=hash(j+k);f+=vec2(sin(T*1.3+h*30.),cos(T+h*50.))*.16+(vec2(hash(j+4.),hash(j+8.))-.5)*.5;return ss(.13,.03,length(f))*step(.4,h);}',

    'void main(){',
      'vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y);float foot=B.x+B.y;',
      'vec2 i=vec2((p.x-R.x*.5)/(R.x>R.y*1.3?B.z*1.9:B.z)+466.5,1400.-(foot-p.y)/B.z);if(i.y>1399.)i.y=1099.+abs(mod(i.y-1399.,600.)-300.);i.x=mod(i.x,1866.);i.x=min(i.x,1866.-i.x);', // en largeur, le paysage se prolonge en miroir
      'vec2 w=sway(i);vec4 l=texture2D(L,(i+w)/vec2(933.,1400.));vec3 c=vec3(0.);',
      'if(l.a<.995)c=sky(p);',
      'if(l.a>.004){',
        'vec3 q=l.rgb/l.a;float mars=A.x*(1.-F),far=F>.5?560.:775.-70.*mars,z=ss(far,far+230.,i.y);',
        // l'enclos martien est sous un dôme : l'herbe y reste verte, mais les collines du dehors sont rouges
        'if(A.x>.5&&F>.5)q=mix(q,vec3(1.32,.66,.42)*(lum(q)*.85+.12),ss(846.,836.,i.y));vec3 raw=q;float y=lum(q);',      // z : 0 au loin, 1 au premier plan
        'float grass=ss(.02,.16,q.g-q.b)*ss(.3,.46,y)*(1.-.75*mars),dep=1./max(.05,(i.y-far+70.)/420.);vec2 g=vec2((i.x-466.)/420.*dep,dep*1.7);',
        // le vent court dans l'herbe, dans le même sens que les nuages (W.y : chemin déjà parcouru par le vent)
        'float open=ss(far+18.,far+110.,i.y)*(1.-ss(.05,.3,leaf(i,vec4(128.,770.,150.,140.),940.)*(1.-F)*(1.-mars)));',
        'float ww=texture2D(N,g*vec2(1.5,2.2)+vec2(W.y*2.4,0.)).g-.45;q*=1.+(.08+.3*W.z)*ww*grass*open;',
        // l'ombre de chaque nuage : la nappe du ciel, posée au sol de l'autre côté de l'horizon, donc à la même vitesse
        'float sz=1./(max(0.,(p.y-B.w)/R.x)+.3),st=mix(.66,.31,W.x);vec2 su=vec2((p.x/R.x-.5)*sz*.74+W.y,log(sz)*2.1+W.y*.12);',
        'float sh=ss(st-.05,st+.13,texture2D(N,su*.36,1.).r*.6+texture2D(N,su*.62+vec2(.3,T*.0012),1.).g*.4);q*=1.-.3*sh*V.z*(1.-V.w)*open;',
        // terre mouillée, puis neige : elle garde le relief du dessin et coiffe les feuillages
        'q=mix(q,q*q*1.05+q*.18,.5*X.x);',
        'if(X.y>.01){float up=1.-texture2D(L,(i+w-vec2(0.,7.))/vec2(933.,1400.)).a,uy=lum(texture2D(L,(i+w-vec2(0.,6.))/vec2(933.,1400.)).rgb),n1=texture2D(N,i*.006).g,n2=texture2D(N,i*.021).b;',
          'float field=max(ss(.36,.6,y),ss(925.,965.,i.y)*ss(.12,.36,y))*.93,crown=max(up,ss(.05,.2,uy-y))*.95,dust=ss(.5,.8,n1*.8+n2*.2)*.5,sn=clamp(max(max(field,crown),dust)*ss(.0,.45,X.y*1.5-n1*.55),0.,1.);',
          'q=mix(q,vec3(.93,.97,1.05)*(.74+.4*y)+.03*(n2-.5),sn*ss(0.,.75,X.y)*(1.-.03*F));}',
        'q*=G*(1.+.16*V.z*S.w);',
        // serres et cristaux de Mars (tout ce qui est turquoise) luisent dans le noir
        'if(mars>.5){float em=ss(.03,.16,raw.g-raw.r)*Y.x;q=mix(q,raw*(1.02+.12*sin(T*1.1+i.x*.05)),em*.9);}',
        // flaques : un morceau de ciel posé dans l'herbe, que la pluie fait frémir
        'if(X.x>.35&&F<.5&&X.y<.99){float pq=texture2D(N,g*vec2(.55,1.05)+.13,2.6).r,pu=ss(.64-.05*X.x,.67-.05*X.x,pq)*ss(.35,.8,X.x)*ss(.5,.85,z)*(1.-X.y),rip=(texture2D(N,g*vec2(1.3,5.)+vec2(T*.05,-T*.11)).g-.45)*(.35+Y.z);',
          'q=mix(q,mix(H,M,.7)*(.74+.3*rip)+.12*ss(.03,.0,abs(pq-.675+.05*X.x))*H,pu*.7);}',
        // perspective aérienne, lumière rasante autour du soleil
        'float air=pow(1.-z,2.)*(.24+.3*W.w);q=mix(q,mix(H,M,.35)*(.92-.25*Y.x),air);',
        'float d=length(p-S.xy)/R.x;q+=SC*exp(-d*3.4)*S.w*(1.-V.w)*.34*(.3+q);',
        'q+=q*vec3(1.,1.12,1.5)*X.z*.7;c=mix(c,q,l.a);',
        'c=mix(c,c*vec3(.45,.5,.62),ss(foot,foot+B.y*.03,p.y)*.35);}',

      // ── Maison : ombre portée, façade, neige sur le toit, lumière aux fenêtres ──
      'if(Q.z>1.&&F<.5){vec2 o=Q.xy+Q.zw*vec2(.576,.5),r=p-o;r=vec2(r.x*cos(P.w)+r.y*sin(P.w),r.y*cos(P.w)-r.x*sin(P.w))+o;vec2 u=(r-Q.xy)/Q.zw;float base=Q.y+Q.w*(P.z-.03),h=p.y-base;',
        'if(h>0.&&D.z>.01){float k=h/max(.05,D.y);if(k<Q.w){float s=0.;for(int j=0;j<4;j++){float o=(float(j)-1.5)*(.006+.02*k/Q.w);vec2 v=vec2((p.x-D.x*k-Q.x)/Q.z+o,(base-k-Q.y)/Q.w+o*.7);if(v.x>0.&&v.x<1.&&v.y>0.)s+=texture2D(K,v).a;}c*=1.-s*.25*D.z*1.25*(1.-.7*k/Q.w);}}',
        'vec2 a=vec2((u.x-(P.x+P.y)*.5)/(P.y-P.x)*2.05,(u.y-P.z+.012)/.045);c*=1.-.45*(1.-J.y)*exp(-dot(a,a)*1.1);',
        // flamme sous les moteurs, et sa lueur alentour
        'if(J.x>0.){vec2 f=vec2(abs(u.x-.576)/.052,(u.y-.885)/(.3+.03*sin(T*31.)+.025*sin(T*47.)));c+=vec3(1.,.5,.18)*J.x*.6*exp(-length((u-vec2(.576,1.))*vec2(1.5,1.))*4.5);',
          'if(f.y>0.&&f.y<1.){float k=ss(1.,.15,f.x/(.35+.75*f.y*(1.-f.y)*2.))*(1.-f.y)*J.x;c=mix(c,mix(vec3(1.,.97,.82),vec3(1.,.45,.1),ss(.1,.8,f.y)),min(1.,k*1.5));}}',
        'if(u.x>-.5&&u.x<1.5&&u.y>-.5&&u.y<1.5){vec4 e=texture2D(E,u*.5+.25);float on=ss(.3,.85,Y.x+V.w*.32),fl=.93+.05*sin(T*2.3)+.04*sin(T*7.1+1.3);',
          'if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){vec4 k=texture2D(K,u);k*=1.-step(.001,J.y)*ss(.915,.922,u.y);if(k.a>.004){vec3 b=k.rgb/k.a;float side=mix(1.-u.x,u.x,ss(-.3,.3,(C.x-Q.x-Q.z*.5)/R.x));',
            'b=mix(b,b*b*1.05+b*.12,.35*X.x);float n=texture2D(N,u*1.3).g,t=.012+.03*n;float cap=(1.-texture2D(K,u-vec2(0.,t)).a)*ss(P.z-.02,P.z-.09,u.y);',
            'b=mix(b,vec3(.95,.985,1.05)*(.97+.16*lum(b)),clamp(max(cap,e.b*ss(.1,.6,X.y*1.4-n*.5)*.93),0.,1.)*X.y);',
            'b*=mix(G,vec3(lum(G)),.25)*(.86+.3*side*(1.-V.w*.7));b+=b*vec3(1.,1.12,1.5)*X.z*.7;',
            'b=mix(b,vec3(1.,.72,.32)*(1.05-.35*u.y+.1*n)*fl,e.r*on);c=mix(c,b,k.a);}}',
          'c+=vec3(1.,.56,.2)*e.g*on*fl*.55*(.35+c);}}',

      // dôme de verre au-dessus de l'enclos martien
      'if(A.x>.5&&F>.5){vec2 d=vec2((p.x/R.x-.5)*1.7,(B.w-p.y)/(B.w*1.05));if(d.y>0.){float w=sqrt(max(.03,1.-d.y*d.y)),m=d.x/w*2.5,g=abs(fract(m)-.5)/2.5*w,h=min(abs(d.y-.36),abs(d.y-.72))*1.6;',
        'float k=ss(.012,.004,g)+ss(.012,.004,h),e=ss(1.04,.98,abs(d.x)/w);c=mix(c,vec3(.93,.97,1.)*(.5+.5*D.z*2.+.2*V.z),min(1.,k)*.55*e);c+=vec3(.7,.86,1.)*.1*exp(-abs(d.x+.42+d.y*.3)*9.)*e*(.3+V.z);}}',
      // entrée dans l'atmosphère de Mars
      'if(A.z>.001){vec2 e=(p-Q.xy-Q.zw*vec2(.576,.62))/(R.x*vec2(.34,.6));float f=texture2D(N,vec2(p.x/R.x*.8,p.y/R.x*.3+T*1.3)).g,h=exp(-dot(e,e)*2.2);c=mix(c,mix(vec3(1.,.36,.1),vec3(1.,.93,.72),ss(.25,.85,h+.3*f)),A.z*clamp(.34+h*1.1+.3*f,0.,1.));}',

      // ── Air : rayons, averse lointaine, brume ──
      'vec2 s=p-S.xy;float r=length(s)/R.x;',
      'if(S.w>.01&&V.w<.9){float a=atan(s.x,s.y);float ray=texture2D(N,vec2(a*.42,T*.006)).r*texture2D(N,vec2(a*1.15+.3,-T*.009)).g;c+=SC*ss(.16,.5,ray)*exp(-r*1.5)*ss(.03,.2,r)*S.w*(1.-V.w)*(.36-.24*ss(.3,1.1,(B.w-S.y)/R.x));}',
      'if(Y.z>.01){float k=rain(p,46.,2.3)*.5+rain(p+R.x*.3,74.,1.9)*.35;c=mix(c,mix(M,vec3(.8,.87,1.),.6)*(1.-.5*Y.x),k*min(1.2,Y.z)*.5);}',
      'if(V.x>.01){float k=flakes(p,26.,1.7)+flakes(p+7.,40.,1.5)*.8+flakes(p+19.,58.,1.3)*.6;c=mix(c,vec3(.95,.97,1.)*(1.-.45*Y.x),min(1.,k)*min(1.,V.x*1.3)*.85);}',
      'if(W.w>.03){vec2 u=vec2(p.x/R.x*.5+W.y*.6,p.y/R.x*.9);float n=texture2D(N,u).r*.6+texture2D(N,u*2.+vec2(W.y*.2,.3)).g*.4,e=(p.y-B.w)/R.x;',
        'float b=ss(-.36,.02,e)*(1.-(.75-.6*A.x)*ss(.05,.75,e));c=mix(c,mix(H,mix(vec3(lum(H)),H*vec3(1.04,.8,.6),A.x),.45)*(.96-.2*Y.x),clamp(b*W.w*(.32+1.15*n),0.,.9));}',
      'vec2 q=p/R-.5;c*=1.-dot(q,q)*(.2+.26*Y.x);c+=(hash(p+fract(T))-.5)/160.;',
      'gl_FragColor=vec4(c,1.);}'].join('\n');

    var NAMES=['R','B','T','F','Z','M','H','G','SC','RC','S','O','W','X','Y','V','Q','D','P','C','J','A','I','N','L','K','E'];
    var cv=null,gl=null,U={},tex={},box=null,house=null,houseKey='',running=false,last=0,acc=0,time=0,lastBox=0,farm=false;
    var scale=1,top=1,win=[],before=0,vain=0,good=0,raised=false,capped=false,again=1e9,pace=1/31,size='',home='game',aim=null,fly=null,trip=null,asked=false;
    // Fenêtres et portes [x, y, largeur, hauteur, arrondi en haut], toits en polygones (ou ['o', centre, rayons] pour un dôme),
    // en fraction de l'image ; seules les parties plus sombres que dark s'allument
    var HOUSES={
        poulailler:{lit:[[.17,.46,.19,.38]],roofs:[[.27,.01,.68,.07,.885,.41,.545,.45,.3,.045],[.555,.53,.85,.515,.99,.61,.705,.675]]},
        bois:{lit:[[.232,.495,.195,.46],[.485,.56,.08,.175],[.735,.575,.13,.18]],roofs:[[.32,.01,.74,.075,.99,.455,.645,.49,.35,.055]]},
        brique:{lit:[[.387,.488,.092,.24]],roofs:[[.438,.255,.6,.28,.713,.462,.567,.467,.447,.27]]},
        chateau:{dark:96,lit:[[.409,.62,.124,.17,1],[.428,.325,.026,.056,1],[.479,.325,.028,.056,1],[.531,.325,.028,.056,1],[.155,.438,.026,.054,1],[.228,.438,.026,.054,1],[.312,.46,.022,.03],[.666,.438,.027,.054,1],[.739,.438,.027,.054,1]],
            roofs:[[.495,.11,.62,.3,.495,.328,.37,.3],[.207,.25,.3,.415,.207,.437,.11,.415],[.325,.345,.38,.43,.325,.443,.283,.43],[.717,.25,.814,.42,.717,.437,.62,.415]]},
        palace:{dark:132,lit:[[.434,.56,.129,.195,1],[.394,.35,.031,.082,1],[.439,.35,.031,.082,1],[.485,.35,.031,.082,1],[.531,.35,.031,.082,1],[.576,.35,.031,.082,1],
            [.16,.41,.024,.057,1],[.202,.41,.022,.057,1],[.241,.41,.024,.057,1],[.734,.41,.024,.057,1],[.775,.41,.022,.057,1],[.816,.41,.024,.057,1],
            [.163,.525,.036,.074,1],[.226,.525,.037,.074,1],[.735,.525,.037,.074,1],[.799,.525,.037,.074,1],[.163,.64,.036,.068,1],[.226,.64,.037,.068,1],[.735,.64,.037,.068,1],[.799,.64,.037,.068,1]],
            roofs:[['o',.5,.315,.146,.14],['o',.213,.378,.079,.076],['o',.787,.378,.079,.076]]},
        spacex:{lit:[],roofs:[]}
    };

    function program(){
        function sh(t,s){var h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)&&!gl.isContextLost())console.warn('World : '+gl.getShaderInfoLog(h));return h;}
        var p=gl.createProgram(),b=gl.createBuffer();
        gl.attachShader(p,sh(gl.VERTEX_SHADER,VS));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,FS));gl.bindAttribLocation(p,0,'a');gl.linkProgram(p);
        if(!gl.getProgramParameter(p,gl.LINK_STATUS))return false;
        gl.useProgram(p);NAMES.forEach(function(n){U[n]=gl.getUniformLocation(p,n);});
        gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
        ['N','L','K','E'].forEach(function(n,i){gl.uniform1i(U[n],i);});
        tex={};houseKey='';size='';asked=false;return true;
    }
    function upload(key,src,tile){
        var t=tex[key]||(tex[key]=gl.createTexture());gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!tile);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);
        var w=tile?gl.REPEAT:gl.CLAMP_TO_EDGE;gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,w);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,w);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,tile?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
        if(tile)gl.generateMipmap(gl.TEXTURE_2D);
    }
    var imgs={};
    // Image qui n'arrive pas : on réessaie toutes les 5 secondes
    function image(src,done,fail){
        var i=imgs[src];if(!i){i=imgs[src]=new Image();i.src=src;}
        if(i.complete&&i.naturalWidth){done(i);return;}
        i.addEventListener('load',function(){done(i);});
        i.addEventListener('error',function(){if(imgs[src]===i)delete imgs[src];if(fail)fail();setTimeout(function(){image(src,done,fail);},5000);});
    }
    function load(){
        // en attendant, le ciel simple prend le relais
        function wait(){if(api.on)lost();}
        function put(key,tile){return function(i){if(gl.isContextLost())return;upload(key,i,tile);if(!api.on&&tex.N&&tex.L){api.on=true;if(house)api.building(house.img,house.key);}};}
        image('assets/weather/nuages.jpg',put('N',true),wait);image('assets/backgrounds/paysage.png',put('L'),wait);
    }
    // Le paysage de Mars n'est chargé que pour ceux qui y vont
    function red(){if(asked||!gl)return;asked=true;image('assets/backgrounds/mars.png',function(i){if(!gl.isContextLost()&&!tex.R)upload('R',i);});}
    function on(){return api.on&&gl&&!gl.isContextLost();}

    // Flou d'un calque n × n : trois passages de moyenne glissante (les canvas de Safari n'ont pas de filtre « blur »)
    function blur(a,n,s){
        var r=Math.max(1,Math.round(s*.94)),b=new Float32Array(a.length),k,q,i,j,v,at,pass;
        for(pass=0;pass<6;pass++){
            k=pass%2?n:1;q=pass%2?1:n;
            for(j=0;j<n;j++){
                for(v=0,i=0;i<=r;i++)v+=a[j*q+i*k];
                for(i=0;i<n;i++){at=j*q+i*k;b[at]=v/(2*r+1);if(i+r+1<n)v+=a[at+(r+1)*k];if(i-r>=0)v-=a[at-r*k];}
            }
            var c=a;a=b;b=pass?c:new Float32Array(a.length);
        }
        return a;
    }
    // Lumière des fenêtres (rouge), son halo (vert) et neige des toits (bleu) : dessinés une fois par maison
    function mask(img,key){
        var h=HOUSES[key]||{lit:[],roofs:[]},n=256,k=n/2,o=n/4,c,x,i,m=n*n;
        function pad(){c=document.createElement('canvas');c.width=c.height=n;x=c.getContext('2d');x.fillStyle='#fff';}
        function alpha(){var d=x.getImageData(0,0,n,n).data,a=new Float32Array(m);for(i=0;i<m;i++)a[i]=d[i*4+3]/255;return a;}
        pad();
        h.lit.forEach(function(r){var X=o+r[0]*k,Y=o+r[1]*k,w=r[2]*k,H=r[3]*k;x.beginPath();if(r[4]){x.moveTo(X,Y+H);x.lineTo(X,Y+w/2);x.arc(X+w/2,Y+w/2,w/2,Math.PI,0);x.lineTo(X+w,Y+H);}else x.rect(X,Y,w,H);x.fill();});
        var lit=alpha(),halo=new Float32Array(m);
        pad();x.drawImage(img,o,o,k,k);var d=x.getImageData(0,0,n,n).data,X0=n,X1=0,Y1=0;
        for(i=0;i<m;i++)if(d[i*4+3]>120){var qx=i%n,qy=i/n|0;X0=Math.min(X0,qx);X1=Math.max(X1,qx);Y1=Math.max(Y1,qy);}
        house.at=[(X0-o)/k,(X1+1-o)/k,(Y1+1-o)/k]; // bords et pied du bâtiment dans l'image
        // seules les parties sombres de l'ouverture s'allument : montants et croisillons restent dessinés
        for(i=0;i<m;i++)lit[i]*=1-Math.max(0,Math.min(1,(d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11-(h.dark||84))/30));
        function add(a,f){for(i=0;i<m;i++)halo[i]=1-(1-halo[i])*(1-f*a[i]);}
        if(h.lit[0]){
            add(blur(lit,n,4),.8);add(blur(lit,n,12),.55);add(blur(lit,n,26),.45);
            // la porte éclaire aussi le sol devant elle
            var r=h.lit[0];pad();x.beginPath();x.moveTo(o+r[0]*k,o+(r[1]+r[3])*k);x.lineTo(o+(r[0]+r[2])*k,o+(r[1]+r[3])*k);x.lineTo(o+(r[0]+r[2]*1.35)*k,o+(r[1]+r[3]+.22)*k);x.lineTo(o+(r[0]-r[2]*.35)*k,o+(r[1]+r[3]+.22)*k);x.fill();
            add(blur(alpha(),n,7),.6);
        }
        pad();
        h.roofs.forEach(function(q){x.beginPath();if(q[0]==='o')x.ellipse(o+q[1]*k,o+q[2]*k,q[3]*k,q[4]*k,0,Math.PI,0);else for(var j=0;j<q.length;j+=2)x[j?'lineTo':'moveTo'](o+q[j]*k,o+q[j+1]*k);x.fill();});
        var roof=alpha();pad();var out=x.createImageData(n,n);
        for(i=0;i<m;i++){out.data[i*4]=lit[i]*255;out.data[i*4+1]=halo[i]*255;out.data[i*4+2]=roof[i]*255;out.data[i*4+3]=255;}
        x.putImageData(out,0,0);return c;
    }

    // Où sont la scène et la maison, en pixels du canvas
    function measure(){
        var host=cv.parentNode;if(!host)return;
        var sc=farm||home==='splash'?host:document.getElementById('scene'),h=host.getBoundingClientRect(),s=sc.getBoundingClientRect();
        if(h.width<2||s.height<2){box=null;return;}
        var im=!farm&&home==='game'&&document.querySelector('#layer-building img'),b=im&&im.naturalWidth?im.getBoundingClientRect():null;
        var desk=document.body.classList.contains('is-desktop-frame'),k=desk?s.width/933:Math.max(s.width/933,s.height/1400);
        if(!farm&&!desk&&s.width>s.height*1.3)k=Math.min(k,s.height*.72/608); // téléphone couché : on recule pour garder le ciel
        box={w:h.width,h:h.height,top:s.top-h.top,sh:s.height,k:k,b:b&&b.width>4?[b.left-h.left,b.top-h.top,b.width,b.height]:null};
        box.hz=box.top+box.sh-(1400-(farm?600:792))*k;
        var d=Math.min(1.5,window.devicePixelRatio||1)*scale,W=Math.max(2,Math.round(box.w*d)),H=Math.max(2,Math.round(box.h*d));
        if(size!==W+'x'+H){size=W+'x'+H;cv.width=W;cv.height=H;gl.viewport(0,0,W,H);}
        box.d=W/box.w;
    }
    function draw(){
        var n=Weather.now,l=Weather.light,b=box,d=b.d,W=cv.width,i,q,mars=Weather.mars(),v=trip||{},sp=v.space||0,dn=v.shift||0,g=v.globe;
        function dim(c,k){return sp?c.map(function(x,i){return x+(k[i]-x)*sp;}):c;}
        ['N','L','K','E'].forEach(function(k,i){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,(k==='L'&&farm?tex.P:(k==='L'&&mars&&tex.R?tex.R:tex[k]))||tex.L);});
        gl.uniform2f(U.R,W,cv.height);gl.uniform4f(U.B,(b.top+dn)*d,b.sh*d,b.k*d,(b.hz+dn)*d);gl.uniform3f(U.A,mars?1:0,v.stars||0,v.burn||0);gl.uniform4f(U.I,g?g[0]*d:0,g?g[1]*d:0,g?g[2]*d:1,g?g[3]:0);gl.uniform1f(U.T,time%3600);gl.uniform1f(U.F,farm?1:0);
        gl.uniform3fv(U.Z,dim(l.zenith,[.008,.01,.035]));gl.uniform3fv(U.M,dim(l.middle,[.014,.016,.06]));gl.uniform3fv(U.H,dim(l.horizon,[.03,.03,.1]));gl.uniform3fv(U.G,dim(l.land,[.96,.97,1.02]));gl.uniform3fv(U.SC,l.sunC);gl.uniform3fv(U.RC,l.rimC);
        var x=(.5+.4*l.x)*W,top=Math.max(b.top+b.sh*.1,30)*d,y=b.hz*d+W*.05-l.up*(b.hz*d+W*.05-top),r=W*(.062+.02*(1-l.up))*(mars?.72:1);
        b.star=[x/d,y/d];
        gl.uniform4f(U.S,l.day?x:-W,l.day?y:0,r,l.day?l.seen*(1-sp):0);gl.uniform4f(U.O,x,y,W*(mars?.042:.07),l.day?0:l.seen*(1-sp));
        gl.uniform4f(U.W,n.cover*(1-sp),n.blow%2500,Math.min(1.5,n.gust),n.fog*(1-sp));gl.uniform4f(U.X,n.wet,n.snowed,n.flash,n.rainbow*(1-sp));
        gl.uniform4f(U.Y,Math.max(l.night,sp),n.aurora*(1-sp),n.rain*(1-sp),l.phase);gl.uniform4f(U.V,n.snow*(1-sp),n.boltX||.5,1-l.night,l.gray*(1-sp));
        // la lumière passe en douceur du soleil à la lune
        if(!aim||Weather.jumped)aim=[x/W,y/W];else{aim[0]+=(x/W-aim[0])*.02;aim[1]+=(y/W-aim[1])*.02;}Weather.jumped=false;
        gl.uniform2f(U.C,aim[0]*W,aim[1]*W);
        var f=trip||fly||{dx:0,alt:0,tilt:0,fire:0},up=0,z=f.zoom||1;q=!farm&&tex.K&&tex.E&&b.b;if(q)up=Math.min(1,(f.high||f.alt)/(q[3]*.3));
        gl.uniform4f(U.Q,q?(q[0]+f.dx+(1-z)*q[2]*.576)*d:0,q?(q[1]-f.alt+(1-z)*q[3]*.5)*d:0,q?q[2]*z*d:0,q?q[3]*z*d:0);
        q=house&&house.at||[0,1,1];gl.uniform4f(U.P,q[0],q[1],q[2],f.tilt);gl.uniform2f(U.J,f.fire,up);
        gl.uniform3f(U.D,l.shade[0],l.shade[1],l.shade[2]*(1-up));
        gl.drawArrays(gl.TRIANGLES,0,3);
    }
    function busy(){ // un panneau couvre le jeu : inutile de dessiner à plein régime
        return !farm&&!!document.querySelector('.overlay:not(.hidden)');
    }
    // Vol de la fusée : allumage, montée, un tour dans l'espace, puis elle revient se poser
    function pilot(dt){
        var b=box&&box.b;if(!fly||!b||farm)return;
        var f=fly,top=b[1]-box.top+b[3]*1.25,a;f.t+=dt;a=f.t-1;
        if(f.back===undefined){
            f.fire=Math.min(1,f.t/.7);a=Math.max(0,a);f.alt=3*a+30*a*a;f.dx=6*a*a;f.tilt=Math.min(.3,a*.045);
            if(f.alt>top)f.back=f.t+3;
        }else{
            a=(f.t-f.back)/5;f.dx=f.tilt=0;f.fire=a>0?1:0;f.alt=a<0?top*3:top*(1-a)*(1-a);
            if(a>=1){fly=null;return;}
            if(a>0)f.tilt=.05*Math.sin(f.t*2.1)*(1-a);
        }
        f.x=b[0]+f.dx+b[2]*.576;f.y=b[1]-box.top+b[3]*.9-f.alt;f.ground=b[1]-box.top+b[3]*.91;
    }
    // Le grand voyage. Chiffres en secondes : allumage, montée (le sol s'éloigne, le ciel noircit), la Terre rapetisse,
    // Mars grandit, l'atmosphère s'embrase, puis la fusée se pose. say(nom) prévient js/mars.js à chaque étape
    function ease(a,b,x){x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x);}
    function voyage(dt){
        var r=trip,b=box&&box.b;if(!b||farm)return;
        var t=r.t+=dt,W=box.w,H=box.h,hold=Math.max(20,b[1]+b[3]*.5-H*.42),was=r.shift,q,c;
        function step(n,at){if(t>=at&&!r.said[n]){r.said[n]=1;r.say(n);}}
        if(t<17.4){
            q=Math.max(0,t-1.7);c=(5*q+34*q*q)*H/850;r.fire=t<1.7?ease(0,1.4,t):1-ease(9.4,10.2,t)+ease(14.6,15.2,t);
            r.tilt=.42*ease(6,9,t)*(1-ease(15.4,16.8,t));r.zoom=1+.45*ease(5.5,9,t)*(1-ease(15.8,17.2,t));r.space=ease(4.2,7.2,t);
            r.stars=(r.stars||0)+dt*.055*ease(5,8,t);r.burn=ease(16.2,17.3,t);
            if(t<11.9){q=W*(.012+2.3*Math.exp(-Math.max(0,t-6.2)*.86));r.globe=[W*(.5-.3*ease(6.2,10.5,t)),H*(.9-.12*ease(6.2,11,t))+q*.96+H*.5*(1-ease(5,6.6,t)),q,1];}
            else{q=W*.017*Math.exp((t-11.9)*.93);r.globe=[W*(.78-.28*ease(12,17,t)),H*.17+q*.86,q,2];}
            if(t<5)r.globe=null;
        }else{
            r.back=1;q=Math.min(1,(t-17.4)/6.8);c=3.2*H*Math.pow(1-q,2.1);r.globe=null;r.zoom=1;
            r.space=1-ease(17.4,18.6,t);r.burn=1-ease(17.7,19.2,t);r.fire=ease(18.8,19.6,t)*(1-ease(24.2,24.7,t));r.tilt=.05*Math.sin(t*2.1)*(1-q);
        }
        r.alt=hold*(1-Math.exp(-c/hold));r.shift=c-r.alt;r.high=c;r.drop=was===undefined?0:r.shift-was;
        r.dx=t<1.7||t>16?Math.sin(t*57)*1.1*Math.max(r.fire,r.burn)*(t<24?1:0):0;
        r.x=b[0]+b[2]*.576;r.y=b[1]-box.top+b[3]*.9-r.alt;r.ground=b[1]-box.top+b[3]*.91+r.shift;
        step('up',1.7);step('space',7.4);step('mars',12.4);step('entry',16.2);step('arrive',17.4);step('land',19.6);step('down',24.2);
        if(t>=25.4){trip=null;r.say('end');}
    }
    // Téléphone à la peine : le décor perd en finesse pour que Francis reste fluide, et la retrouve quand ça va mieux.
    // Écran bridé à 30 images par seconde (économie d'énergie) : réduire n'y change rien, on vise alors 30.
    function tune(dt){
        win.push(dt);if(win.length<50)return;
        win.sort(function(a,b){return a-b;});var avg=0,i;for(i=0;i<45;i++)avg+=win[i]/45;win=[]; // sans les à-coups isolés
        if(!tex.L)return;
        if(time>again){again=1e9;top=1;}
        if(avg<(capped?.04:.0225)){
            before=vain=0;if(avg<(capped?.036:.0185)&&(scale<top||pace>1/31)&&++good>=20){good=0;raised=true;if(pace>1/31)pace=1/31;else scale=Math.min(top,scale/.8);lastBox=0;}
            return;
        }
        good=0;if(raised){raised=false;top=Math.max(.42,scale*.8);again=time+180;} // la finesse au-dessus est trop lourde : pas d'autre essai avant 3 minutes
        if(!capped&&before&&avg>.03&&avg<.037&&avg>before*.93){if(++vain>=2){capped=true;scale=top;before=vain=0;lastBox=0;return;}}else vain=0;
        before=avg;
        if(scale>.42)scale=Math.max(.42,scale*.8);else pace=1/16; // en dernier recours, le décor bouge moins souvent
        lastBox=0;
    }
    function frame(now){
        if(!running)return;requestAnimationFrame(frame);
        if(document.hidden||!on()){last=0;return;}
        var dt=last?(now-last)/1000:.016;last=now;if(dt>.5)dt=.05;
        if((typeof App!=='undefined'&&App.paused)||(!farm&&Puppet.focused()))return; // mini-jeu en cours : le décor se fige et lui laisse la machine
        if(!api.idle&&!api.fixed&&!trip&&dt<.4)tune(dt);
        acc+=dt;var every=api.idle?.13:pace;if(acc<every)return;
        dt=Math.min(acc,.1);acc=0;time+=dt;
        Weather.tick(dt);
        if(!box||now-lastBox>400){lastBox=now;api.idle=busy();measure();}
        if(!box||!tex.N||!tex.L||(farm&&!tex.P))return;
        if(Weather.mars()){red();if(!farm&&!tex.R)return;}
        if(trip)voyage(dt);else pilot(dt);draw();Ambiance.draw(dt,box,farm,trip||fly);
        if(!api.shown){api.shown=true;document.body.classList.add('monde');}
    }
    function lost(){api.on=false;api.shown=false;fly=trip=null;document.body.classList.remove('monde');if(typeof Weather!=='undefined'){Weather.lastBuildingState='';Weather.plain();}}

    var api={
        on:false,shown:false,idle:false,
        fixed:false, // vrai : garde la finesse maximale (captures d'écran)
        // where : 'splash' pour l'écran d'accueil, sinon l'écran de jeu
        start:function(where){
            home=where||'game';
            var game=document.getElementById(home+'-screen');if(!game)return false;
            if(!cv){
                cv=document.createElement('canvas');cv.id='world';
                var o={alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'};
                try{gl=cv.getContext('webgl',o)||cv.getContext('experimental-webgl',o);if(!gl||!program())throw 0;}catch(e){gl=null;return false;}
                cv.addEventListener('webglcontextlost',function(e){e.preventDefault();lost();});
                cv.addEventListener('webglcontextrestored',function(){if(program()){api.on=true;load();if(house)api.building(house.img,house.key);if(farm)api.farm(true);}});
            }
            if(!gl)return false;
            if(cv.parentNode!==game){game.insertBefore(cv,game.firstChild);farm=false;box=null;lastBox=0;Ambiance.move(home);}
            if(gl.isContextLost())return false; // reprendra ici dès que la carte graphique revient
            this.on=true;load();
            if(!running){running=true;last=0;requestAnimationFrame(frame);}
            return true;
        },
        // Nouvelle maison : son image et ses fenêtres
        building:function(img,key){
            if(!img)return;house={img:img,key:key};lastBox=0;fly=null;
            function go(){if(!on()||!house||house.img!==img||houseKey===key)return;houseKey=key;try{upload('K',img);upload('E',mask(img,key));}catch(e){}lastBox=0;}
            if(img.complete&&img.naturalWidth)go();else img.addEventListener('load',go);
        },
        // L'enclos emprunte le canvas du jeu tant qu'il est ouvert
        farm:function(open){
            if(!cv||!gl)return;fly=null;
            var host=document.getElementById(open?'farm-scene':'game-screen');if(!host)return;
            // derrière le panneau de l'enclos, l'écran de jeu garde les couleurs du moment
            var l=Weather.light,css=function(c){return 'rgb('+c.map(function(v){return Math.round(Math.min(1,v)*255);})+')';};
            document.getElementById('game-screen').style.background=open&&this.on&&l.zenith?'linear-gradient('+css(l.zenith)+','+css(l.middle)+' 35%,'+css(l.horizon)+' 60%,'+css([l.land[0]*.35,l.land[1]*.5,l.land[2]*.16])+' 62%)':'';
            farm=open;box=null;host.insertBefore(cv,host.firstChild);Ambiance.move(open?'farm':home);
            if(open)image('assets/backgrounds/enclos.png',function(i){if(on()&&!tex.P)upload('P',i);});
        },
        // Décollage de la fusée ; faux si elle est déjà partie ou hors de vue
        launch:function(){if(!this.shown||farm||home!=='game'||fly||trip||!box||!box.b)return false;fly={t:0,alt:0,dx:0,tilt:0,fire:0};return true;},
        // Voyage vers Mars ; say(étape) est appelée à chaque moment. stop() l'interrompt. Faux si le décor n'est pas affiché
        voyage:function(say){if(!this.shown||farm||home!=='game'||!box||!box.b)return false;fly=null;trip={t:0,alt:0,dx:0,tilt:0,fire:0,said:{},say:say};return true;},
        stop:function(){trip=null;},
        travelling:function(){return !!trip;},
        shift:function(){return trip&&trip.shift||0;}, // de combien le sol est descendu pendant le voyage, en pixels
        mars:function(){red();},
        // Position du soleil ou de la lune, en pixels de l'écran de jeu
        star:function(){return box&&box.star;},
        resize:function(){lastBox=0;}
    };
    window.addEventListener('resize',api.resize);
    return api;
})();

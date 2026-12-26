// ═══════════════════════════════════════════════════════════
// PUPPET — Anime les personnages à partir de leur image unique.
//
// Chaque dessin est posé sur un maillage relié à des "os" (corps, tête, queue,
// aile, panier, pattes articulées) décrits dans puppet_rigs.js, puis déformé par
// la carte graphique (WebGL). Un seul contexte WebGL sert pour tout le jeu.
// Sans WebGL, la même animation est rejouée en simplifié sur l'image d'origine.
//
//   var a=Puppet.attach(img)            anime une <img> déjà dans la page
//   var d=Puppet.create('…/chantal.png') <div> prêt à insérer, d.actor = l'acteur
//   a.setState('sad'); a.play('peck'); a.walk(px); a.look(-1)
//   a.setMood(true)                     le visage devient triste, quelle que soit l'attitude :
//                                       paupières, sourcils et bec déformés en direct, larmes qui coulent
//
// Un nouveau dessin sans gréement dans puppet_rigs.js s'affiche normalement, juste immobile.
// ═══════════════════════════════════════════════════════════
var Puppet=(function(){
    var TAU=Math.PI*2;
    // Emplacements des os envoyés à la carte graphique
    var BODY=0,HEAD=1,TAIL=2,WING=3,PROP=4,LEG=5,NB=17;

    function clamp(v,a,b){return v<a?a:(v>b?b:v);}
    function ss(a,b,x){var t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);}
    function rnd(a,b){return a+Math.random()*(b-a);}
    function fract(x){return x-Math.floor(x);}
    // Monte de 0 à 1, tient, puis redescend
    function hold(u,a,b){return ss(0,a,u)*(1-ss(b,1,u));}
    function wob(t,s){return Math.sin(t+s)*.6+Math.sin(t*1.73+s*2.1)*.4;}

    // ═══ RESSORT — donne du poids : retard, dépassement, retour ═══
    function Spring(freq,damp){this.x=0;this.v=0;this.w=freq*TAU;this.d=damp;}
    Spring.prototype.step=function(target,dt){
        var n=Math.max(1,Math.ceil(dt/.012)),h=dt/n;
        for(var i=0;i<n;i++){this.v+=(this.w*this.w*(target-this.x)-2*this.d*this.w*this.v)*h;this.x+=this.v*h;}
        return this.x;
    };

    // ═══════════════════════════════════════════════════════
    //  GRÉEMENT — transforme les données en maillage pondéré
    // ═══════════════════════════════════════════════════════
    function hemAt(hem,x){
        if(x<=hem[0][0])return hem[0][1];
        for(var i=1;i<hem.length;i++)if(x<=hem[i][0]){
            var a=hem[i-1],b=hem[i];return a[1]+(b[1]-a[1])*((x-a[0])/((b[0]-a[0])||1));
        }
        return hem[hem.length-1][1];
    }

    function weights(r,x,y){
        var lim=1;
        if(r.split){var bx=r.split[0]+(r.split[2]-r.split[0])*ss(r.split[1]-12,r.split[1]+12,y);lim=ss(bx-11,bx+6,x);if(r.split[3])lim=Math.max(lim,ss(r.split[3]+10,r.split[3]-10,y));}
        var head=r.neck?ss(r.neck[2],r.neck[3],y)*lim:0,tail=0,wing=0,prop=0,d;
        if(r.tail){
            tail=ss(0,r.tail[4],(x-r.tail[0])*r.tail[2]+(y-r.tail[1])*r.tail[3]);
            if(r.split)tail*=1-lim;
            if(r.tailY)tail*=ss(r.tailY[0]-10,r.tailY[0]+5,y)*ss(r.tailY[1]+10,r.tailY[1]-5,y);
        }
        if(r.wing){
            d=Math.sqrt(Math.pow((x-r.wing[0])/r.wing[2],2)+Math.pow((y-r.wing[1])/r.wing[3],2));
            wing=(1-ss(.6,1.2,d))*ss(.1,.85,Math.sqrt(Math.pow(x-r.wing[4],2)+Math.pow(y-r.wing[5],2))/(r.wing[2]+r.wing[3]));
        }
        if(r.basket){var bb=y<430?150+(y-400)*.5:165-(y-430)*.2;prop=ss(352,392,y)*ss(bb+8,bb-12,r.left?r.w-x:x);}
        if(r.gun)tail=ss(r.gun[1],r.gun[0],x);
        var f=0;
        if(r.face){d=Math.sqrt(Math.pow(x-r.face[0],2)+Math.pow(y-r.face[1],2))/r.face[2];f=(1-ss(0,1,d))*head;}
        var wave=tail*tail;
        if(r.kind==='ghost')wave=ss(260,570,y)*ss(4,80,x-(75+(y-115)*.417))+ss(290,430,y)*ss(150,90,x);
        if(r.gun)wave=0;
        head*=1-prop;tail*=(1-head)*(1-prop);wing*=(1-head)*(1-tail*.6)*(1-prop);
        return {w:[[BODY,Math.max(0,1-head-tail-wing-prop)],[HEAD,head],[TAIL,tail],[WING,wing],[PROP,prop]],face:f,wave:wave};
    }

    function buildMesh(r){
        var V=[],I=[],n=0;
        function vert(x,y,w,f,wv){
            w=w.slice().sort(function(a,b){return b[1]-a[1];});
            while(w.length<4)w.push([0,0]);
            var s=w[0][1]+w[1][1]+w[2][1]+w[3][1];
            V.push(x,y,w[0][0],w[1][0],w[2][0],w[3][0],w[0][1]/s,w[1][1]/s,w[2][1]/s,w[3][1]/s,f,wv);
            return n++;
        }
        function grid(cols,rows,first){
            for(var i=0;i<cols-1;i++)for(var j=0;j<rows-1;j++){
                var a=first+i*rows+j,b=a+rows;I.push(a,b,a+1,a+1,b,b+1);
            }
        }
        // Quadrupède : le dessin de la patte se prolonge dans le corps, la cuisse suit donc le mouvement
        function thighs(w,x,y){
            for(var l=0;l<r.legs.length;l++){
                var g=r.legs[l],t=g.r[2],f=ss(t[1]-22,t[1]+2,x)*ss(t[2]+22,t[2]-2,x)*ss(g.h-85,g.h-6,y);
                if(f<=0)continue;
                for(var m=0;m<w.length;m++)w[m][1]*=1-f;
                w.push([LEG+l*3,f]);
            }
        }
        // Pattes d'abord (la plus lointaine en premier) : le corps passe devant et cache la jointure
        for(var l=r.legs.length-1;l>=0;l--){
            var g=r.legs[l],ky=g.k[1],ay=g.a[1],sp=Math.max(12,ay-ky),R=[],q;
            for(q=0;q<g.r.length;q++){
                R.push(g.r[q]);
                if(g.r[q+1])R.push([(g.r[q][0]+g.r[q+1][0])/2,(g.r[q][1]+g.r[q+1][1])/2,(g.r[q][2]+g.r[q+1][2])/2]);
            }
            var first=n,C=4;
            for(var c=0;c<C;c++)for(q=0;q<R.length;q++){
                var y=R[q][0],up=1-ss(ky-.2*sp,ky+.35*sp,y),ft=ss(ay-.5*sp,ay+.15*sp,y),b=LEG+l*3;
                vert(R[q][1]+(R[q][2]-R[q][1])*c/(C-1),y,[[b,up],[b+1,Math.max(0,1-up-ft)],[b+2,ft]],0,0);
            }
            grid(C,R.length,first);
        }
        // Corps : colonnes calées sur chaque point du bord bas
        var xs=[],x0=r.box[0]-3,x1=r.box[2]+3,i;
        for(i=0;i<=20;i++)xs.push(x0+(x1-x0)*i/20);
        for(i=0;i<r.hem.length;i++)if(r.hem[i][0]>x0&&r.hem[i][0]<x1)xs.push(r.hem[i][0]);
        xs.sort(function(a,b){return a-b;});
        var cols=[xs[0]];for(i=1;i<xs.length;i++)if(xs[i]-cols[cols.length-1]>.4)cols.push(xs[i]);
        var ROWS=24,start=n,top=r.box[1]-3;
        for(i=0;i<cols.length;i++){
            var hy=hemAt(r.hem,cols[i]);
            for(var j=0;j<ROWS;j++){
                var yy=top+(hy-top)*j/(ROWS-1),k=weights(r,cols[i],yy);
                if(r.kind==='quad')thighs(k.w,cols[i],yy);
                vert(cols[i],yy,k.w,k.face,k.wave);
            }
        }
        grid(cols.length,ROWS,start);
        return {v:new Float32Array(V),i:new Uint16Array(I)};
    }

    // Personnage dessiné tourné vers la gauche : on retourne tout, le moteur ne connaît que la droite
    function mirror(d){
        var r={},k,W=d.w;for(k in d)r[k]=d[k];
        function px(a){return a&&[W-a[0]].concat(a.slice(1));}
        r.box=[W-d.box[2],d.box[1],W-d.box[0],d.box[3]];
        r.hem=d.hem.map(px).reverse();
        r.legs=d.legs.map(function(g){return {h:g.h,a:px(g.a),r:g.r.map(function(q){return [q[0],W-q[2],W-q[1]];})};});
        r.neck=px(d.neck);r.face=px(d.face);r.basket=px(d.basket);r.eyes=d.eyes.map(px);
        if(d.tail){r.tail=px(d.tail);r.tail[2]*=-1;}
        return r;
    }

    var rigs={};
    function getRig(name){
        if(rigs[name])return rigs[name];
        var d=(typeof PUPPET_RIGS!=='undefined')?PUPPET_RIGS[name]:null;if(!d)return null;
        if(d.left)d=mirror(d);
        var r={name:name,ready:false,mesh:null,tex:null},k;for(k in d)r[k]=d[k];
        r.u=(r.box[3]-r.box[1])/530; // taille relative : les amplitudes sont pensées pour 530 px de haut
        var human=r.kind==='biped',hx=0,hy=0,g,i;
        r.gy=r.box[3]-4;
        for(i=0;i<r.legs.length;i++){
            g=r.legs[i];r.legs[i]=g={h:g.h,a:g.a,r:g.r};
            var top=g.r[2],mx=(top[1]+top[2])/2,long=human&&g.a[1]-g.h>60;
            g.k=long?[(mx+g.a[0])/2,(g.h+g.a[1])/2]:[mx,g.h+3];
            g.hip=[mx,g.h-(human?40:55)*r.u];
            hx+=mx/r.legs.length;hy+=g.h/r.legs.length;
        }
        if(!r.legs.length){hx=(r.box[0]+r.box[2])/2;hy=r.box[3]*.6;}
        r.px=hx;r.py=hy; // pivot du bassin
        r.stride=(r.stride||(r.kind==='quad'?66:(human?66:98)))*(r.stride?1:r.u);
        r.view=[r.w/2-(r.w/2+165*r.u),r.box[1]-150*r.u,r.w/2+(r.w/2+165*r.u),r.box[3]+22*r.u];
        r.img=new Image();
        r.img.onload=function(){r.ready=true;};
        r.img.src=r.src;
        return rigs[name]=r;
    }
    function rigName(src){return (src||'').split('/').pop().replace(/\.png.*$/,'');}

    // ═══════════════════════════════════════════════════════
    //  POSE → OS
    // ═══════════════════════════════════════════════════════
    var B=new Float32Array(NB*6);
    function put(i,px,py,tx,ty,rot,sx,sy){
        var c=Math.cos(rot),s=Math.sin(rot),a=c*sx,b=-s*sy,d=s*sx,e=c*sy,o=i*6;
        B[o]=a;B[o+1]=b;B[o+2]=tx-a*px-b*py;B[o+3]=d;B[o+4]=e;B[o+5]=ty-d*px-e*py;
    }
    // Os de patte : tourne et s'étire uniquement dans sa longueur
    function putSeg(i,ax,ay,bx,by,cx,cy,dx,dy){
        var l=Math.sqrt((bx-ax)*(bx-ax)+(by-ay)*(by-ay))||1,m=Math.sqrt((dx-cx)*(dx-cx)+(dy-cy)*(dy-cy))||1;
        var c=(bx-ax)/l,s=(by-ay)/l,C=(dx-cx)/m,S=(dy-cy)/m,q=m/l,o=i*6;
        var a=C*q*c+S*s,b=C*q*s-S*c,d=S*q*c-C*s,e=S*q*s+C*c;
        B[o]=a;B[o+1]=b;B[o+2]=cx-a*ax-b*ay;B[o+3]=d;B[o+4]=e;B[o+5]=cy-d*ax-e*ay;
    }
    function apX(i,x,y){return B[i*6]*x+B[i*6+1]*y+B[i*6+2];}
    function apY(i,x,y){return B[i*6+3]*x+B[i*6+4]*y+B[i*6+5];}

    function solve(r,p){
        var u=r.u,i;
        put(BODY,r.px,r.py,r.px+p.bx*u,r.py+p.by*u,p.br,p.bsx,p.bsy);
        for(i=1;i<NB;i++){for(var j=0;j<6;j++)B[i*6+j]=B[j];}
        if(r.neck)put(HEAD,r.neck[0],r.neck[1],apX(BODY,r.neck[0],r.neck[1])+p.hx*u,apY(BODY,r.neck[0],r.neck[1])+p.hy*u,p.br*.55+p.hr,1,1);
        if(r.gun)put(TAIL,115,330,115+(p.gx||0)*u,330+(p.gy||0)*u,p.gr||0,1,1);
        else if(r.tail)put(TAIL,r.tail[0],r.tail[1],apX(BODY,r.tail[0],r.tail[1]),apY(BODY,r.tail[0],r.tail[1]),p.br+p.tr,1,1);
        if(r.wing)put(WING,r.wing[4],r.wing[5],apX(BODY,r.wing[4],r.wing[5]),apY(BODY,r.wing[4],r.wing[5]),p.br+p.wr,1+p.ws,1+p.ws);
        if(r.basket)put(PROP,r.basket[0],r.basket[1],apX(BODY,r.basket[0],r.basket[1]),apY(BODY,r.basket[0],r.basket[1]),p.br*.3+p.cr,1,1);
        for(i=0;i<r.legs.length;i++){
            var g=r.legs[i],f=p.feet[i],b=LEG+i*3;
            var hx=apX(BODY,g.hip[0],g.hip[1]),hy=apY(BODY,g.hip[0],g.hip[1]),ax=g.a[0]+f.x*u,ay=g.a[1]+f.y*u;
            var L1=Math.sqrt(Math.pow(g.k[0]-g.hip[0],2)+Math.pow(g.k[1]-g.hip[1],2)),L2=Math.sqrt(Math.pow(g.a[0]-g.k[0],2)+Math.pow(g.a[1]-g.k[1],2));
            var dx=ax-hx,dy=ay-hy,d=Math.sqrt(dx*dx+dy*dy)||1,kx,ky;dx/=d;dy/=d;
            if(d>=(L1+L2)*.998){kx=hx+dx*d*L1/(L1+L2);ky=hy+dy*d*L1/(L1+L2);}
            else{
                var m=clamp((L1*L1-L2*L2+d*d)/(2*d),-L1,L1),h=Math.sqrt(Math.max(0,L1*L1-m*m))*(r.kind==='biped'?-.6:.62);
                m=m*.6+d*L1/(L1+L2)*.4;
                kx=hx+dx*m-dy*h;ky=hy+dy*m+dx*h;
            }
            putSeg(b,g.hip[0],g.hip[1],g.k[0],g.k[1],hx,hy,kx,ky);
            putSeg(b+1,g.k[0],g.k[1],g.a[0],g.a[1],kx,ky,ax,ay);
            put(b+2,g.a[0],g.a[1],ax,ay,f.r,1,1);
        }
    }

    // ═══════════════════════════════════════════════════════
    //  MOUVEMENTS
    //  Angles en radians, positif = vers l'avant. Distances pour un corps de 530 px.
    //  b=corps, h=tête, f=visage (rotation 3/4), t=queue, w=aile, c=pièce
    //  lid : -1 œil ouvert … .8 fermé
    // ═══════════════════════════════════════════════════════
    // Largeur pendant un demi-tour : on passe par une silhouette « de face », jamais par une tranche
    function turnW(f){return (f<0?-1:1)*Math.max(.44,Math.abs(f));}
    function newPose(){return {bx:0,by:0,br:0,bsx:1,bsy:1,hx:0,hy:0,hr:0,fx:0,fy:0,tr:0,wr:0,ws:0,cr:0,lid:-1,jump:0,gx:0,gy:0,gr:0,feet:[{x:0,y:0,r:0},{x:0,y:0,r:0},{x:0,y:0,r:0},{x:0,y:0,r:0}]};}
    function resetPose(p){
        p.bx=p.by=p.br=p.hx=p.hy=p.hr=p.fx=p.fy=p.tr=p.wr=p.ws=p.cr=p.jump=p.gx=p.gy=p.gr=0;p.bsx=p.bsy=1;p.lid=-1;
        for(var i=0;i<4;i++)p.feet[i].x=p.feet[i].y=p.feet[i].r=0;
    }
    function lidTo(p,v,w){p.lid=Math.max(p.lid,-1+(v+1)*w);}

    // États : durent tant qu'on ne change pas ; w = fondu 0→1
    var STATES={
        idle:function(){},
        sad:function(p,t,w){
            var s=ss(.55,1,Math.sin(t*.9)); // gros soupir de temps en temps
            p.hr+=w*(.11+.03*s);p.hy+=w*(11+7*s);p.hx+=w*4;p.br+=w*.03;p.by+=w*(5+4*s);p.bsy-=w*.012*s;p.tr-=w*.17;
        },
        sick:function(p,t,w){
            var sh=ss(.3,.8,Math.sin(t*1.1))*Math.sin(t*52);
            p.br+=w*(.03*Math.sin(t*1.6)+.007*sh);p.bx+=w*(5*Math.sin(t*1.6)+1.3*sh);p.hr+=w*(.1+.04*Math.sin(t*1.6-.7));p.hy+=w*9;p.by+=w*7;p.tr-=w*.15;lidTo(p,-.1,w);
        },
        sleeping:function(p,t,w){
            var b=Math.sin(t*1.25);
            p.by+=w*(36-2.5*b);p.bsy+=w*.02*b;p.bsx+=w*(.03+.012*b);p.hr+=w*(.17-.02*b);p.hy+=w*(12-3*b);p.hx+=w*5;p.tr-=w*.12;lidTo(p,.82,w);
        },
        eating:function(p,t,w){p.hr-=w*.12;p.hy-=w*4;p.tr+=w*.05*Math.sin(t*6);p.by+=w*2;},
        reading:function(p,t,w){
            var l=fract(t*.32);                      // lit la ligne puis revient au début
            var x=l<.86?-1+2*l/.86:1-2*ss(.86,1,l);
            p.hr-=w*(.13-.02*x);p.fx+=w*6*x;p.fy-=w*2;p.hy-=w*3;p.hx+=w*5;lidTo(p,-.62,w);
        },
        shower:function(p,t,w){p.hr-=w*(.07+.03*Math.sin(t*2.1));p.wr+=w*(.1+.1*Math.sin(t*4.3));p.ws+=w*.02;p.br+=w*.018*Math.sin(t*2.1);lidTo(p,.8,w);},
        brushing:function(p,t,w){var g=ss(-.2,.3,Math.sin(t*1.8));p.hr+=w*(.045*Math.sin(t*17)*g-.04);p.fx+=w*4*Math.sin(t*17)*g;lidTo(p,-.25,w);},
        cuddle:function(p,t,w){
            var s=Math.sin(t*1.7);
            p.br+=w*(.055+.035*s);p.hr+=w*(.08+.05*Math.sin(t*1.7-.6));p.hx+=w*(8+4*s);p.bx+=w*5*s;p.wr+=w*.06*s;p.tr+=w*.06*Math.sin(t*5);lidTo(p,ss(-.75,-.35,Math.sin(t*.83))*1.7-.9,w);
        },
        // Renard à l'affût : ventre bas, tête en avant, bout de la queue nerveux
        stalk:function(p,t,w){p.by+=w*15;p.bsy-=w*.03;p.br+=w*.03;p.hy+=w*22;p.hx+=w*13;p.hr+=w*.04;p.tr-=w*(.2+.07*Math.sin(t*4.2));lidTo(p,-.5,w);},
        scared:function(p,t,w){p.bx+=w*1.6*Math.sin(t*61);p.br-=w*(.035-.005*Math.sin(t*47));p.by+=w*13;p.hy+=w*8;p.wr+=w*(.05+.04*Math.sin(t*40));p.tr+=w*(.12+.03*Math.sin(t*50));}
    };

    // Gestes : jouent une fois ; u va de 0 à 1, s = secondes écoulées
    var GESTURES={
        peck:{d:2,f:function(p,u){
            var e=hold(u,.2,.8),q=fract(clamp((u-.2)/.6,0,.999)*3),tap=(u>.2&&u<.8)?(q<.3?ss(0,.3,q):1-ss(.3,.8,q)):0;
            p.br+=e*(.3+.12*tap);p.by+=e*(14+9*tap);p.bx-=e*10;p.hr+=e*(.2+.15*tap);p.hx+=e*(5+6*tap);p.hy+=e*(17+19*tap);p.tr+=e*.1;lidTo(p,-.2,e*tap);
        }},
        bite:{d:.95,f:function(p,u){
            var a=ss(0,.12,u)*(1-ss(.14,.34,u)),c=u>.3?Math.pow(Math.sin((u-.3)/.7*Math.PI*3),2)*(1-ss(.85,1,u)):0;
            p.hr+=-.16*a+.055*c;p.hx+=16*a;p.hy+=-10*a+5*c;p.by-=4*a;p.fy+=3*c;lidTo(p,.2,a);
        }},
        shake:{d:1.05,f:function(p,u,s){
            var e=hold(u,.12,.7),o=Math.sin(s*TAU*8.5);
            p.br+=.055*o*e;p.hr-=.11*Math.sin(s*TAU*8.5-1)*e;p.bsx+=.045*e;p.wr+=.16*e*(1+o)*.5;p.ws+=.05*e;p.tr+=.17*Math.sin(s*TAU*8.5-1.6)*e;lidTo(p,.75,e);
        }},
        stretch:{d:2.3,f:function(p,u){
            var e=hold(u,.35,.7);p.by-=13*e;p.bsy+=.045*e;p.bsx-=.015*e;p.hy-=17*e;p.hr-=.17*e;p.wr+=.5*e;p.ws+=.06*e;p.tr+=.22*e;p.br-=.03*e;lidTo(p,.8,e);
        }},
        flap:{d:1.1,f:function(p,u,s){
            var e=hold(u,.15,.8),o=.5-.5*Math.cos(s*TAU*7);p.wr+=1.05*o*e;p.ws+=.12*o*e;p.by-=(9+5*o)*e;p.hy-=6*e;p.hr-=.05*e;p.tr+=.12*e;
        }},
        crow:{d:2.7,f:function(p,u,s){
            var a=ss(0,.13,u)*(1-ss(.14,.26,u)),e=ss(.15,.3,u)*(1-ss(.78,1,u)),v=Math.sin(s*TAU*6)*ss(.3,.4,u)*(1-ss(.7,.78,u));
            p.by+=12*a-12*e;p.hr+=.13*a-.25*e+.016*v;p.hy+=10*a-24*e;p.br+=.04*a-.09*e;p.bsx+=.04*e+.006*v;p.wr+=.1*a+.16*e;p.tr+=.2*e;lidTo(p,.8,Math.max(a,e));
        }},
        scratch:{d:2.4,f:function(p,u,s,a){
            var e=hold(u,.12,.7),n=clamp((u-.1)/.5,0,.999)*3,q=fract(n),on=(u>.1&&u<.6)?1:0,f=p.feet[1];
            // la patte part devant, gratte le sol vers l'arrière, puis revient en l'air
            f.x+=on*(q<.45?34-78*ss(0,.45,q):-44+78*ss(.45,1,q));f.y-=on*(q<.45?2:26*Math.sin((q-.45)/.55*Math.PI));f.r+=on*(q<.45?.12:.35*Math.sin((q-.45)/.55*Math.PI));
            if(on&&u<.16)f.x*=ss(.1,.16,u);
            p.bx-=9*e;p.br+=.05*e-.03*on*Math.cos(q*TAU);p.by+=5*e;
            var l=ss(.6,.72,u)*(1-ss(.9,1,u));p.hr+=.3*l;p.hy+=24*l;p.hx+=10*l;p.br+=.12*l;
        }},
        tilt:{d:1.7,f:function(p,u,s,a){var e=ss(0,.09,u)*(1-ss(.86,.95,u));p.hr+=.17*a.gSide*e;p.hx+=5*a.gSide*e;p.fx+=5*a.gSide*e;p.hy-=4*e;}},
        joy:{d:1.7,f:function(p,u,s){
            // trois petits sauts : on se tasse, on saute, on amortit
            var n=u*3,q=fract(n),h=1-.22*Math.floor(n),j=q>.24&&q<.8?Math.sin((q-.24)/.56*Math.PI):0;
            var c=(q<.24?Math.sin(q/.24*Math.PI):(q>.8?Math.sin((q-.8)/.2*Math.PI):0));
            p.jump+=58*j*h;p.by+=15*c;p.bsy-=.055*c-.03*j;p.bsx+=.045*c-.015*j;p.wr+=(.5+.45*Math.sin(s*TAU*7))*j;p.ws+=.08*j;p.hr+=.06*c-.08*j;p.tr+=.14*j-.08*c;
            for(var i=0;i<4;i++){p.feet[i].r+=.4*j;p.feet[i].y-=8*j;}
            lidTo(p,.7,ss(0,.1,u)*(1-ss(.85,1,u))*j);
        }},
        wince:{d:.8,f:function(p,u,s){var e=ss(0,.08,u)*(1-ss(.25,1,u));p.hr-=.1*e;p.by+=9*e;p.bx-=9*e;p.br-=.05*e;p.bx+=1.6*Math.sin(s*70)*e;p.wr+=.2*e;lidTo(p,.8,e);}},
        // Renard : se tapit, se dandine de l'arrière-train, bondit, se reçoit (le bond va de u=.42 à u=.84)
        pounce:{d:1.25,f:function(p,u,s){
            var c=ss(0,.12,u)*(1-ss(.38,.44,u)),q=clamp((u-.42)/.42,0,1),j=Math.sin(q*Math.PI),l=ss(.82,.88,u)*(1-ss(.9,1,u));
            p.by+=20*c+16*l;p.bsy-=.05*c+.05*l-.03*j;p.bx+=c*(-9+3.5*Math.sin(s*34));p.hy+=16*c;p.hx+=8*c+10*j;p.hr+=.05*c;p.tr+=c*.16*Math.sin(s*17)-.2*j;
            p.jump+=92*j;p.br+=j?(-.3+.62*q)*ss(0,.12,q)*(1-ss(.9,1,q)):0;p.bsx+=.06*j;
            for(var i=0;i<4;i++){var fr=i%2;p.feet[i].x+=j*(fr?24:-24);p.feet[i].y-=j*(fr?12:2);p.feet[i].r+=j*(fr?-.3:.6);}
        }},
        startle:{d:.5,f:function(p,u){var j=Math.sin(clamp((u-.12)/.7,0,1)*Math.PI),c=ss(0,.1,u)*(1-ss(.12,.3,u));p.jump+=44*j;p.by+=9*c;p.hr-=.16*j;p.hy-=8*j;p.br-=.07*j;p.tr+=.35*j;}},
        wave:{d:2.2,f:function(p,u,s){var e=hold(u,.15,.8);p.hr+=.06*Math.sin(s*5.5)*e;p.br+=.025*Math.sin(s*5.5-.5)*e;p.by-=5*Math.abs(Math.sin(s*5.5))*e;lidTo(p,.55,e*ss(.3,.4,u)*(1-ss(.6,.7,u)));}}
    };

    // Un pied sur un pas complet : appui (recule avec le sol) puis lancer (décolle, avance, se repose)
    function stepFoot(f,ph,S,lift,duty,w,cx,heel){
        ph=fract(ph);var x,y,r;
        if(ph<duty){var s=ph/duty;x=S*(.5-s);r=heel*ss(.7,1,s);y=-r*34;}
        else{
            var q=(ph-duty)/(1-duty);x=S*(ss(0,1,q)-.5);
            var k=heel*(1-ss(0,.3,q));
            r=k+heel*1.5*Math.sin(Math.PI*clamp(q/.75,0,1))-.16*ss(.6,.85,q)*(1-ss(.88,1,q));
            y=-k*34-lift*Math.sin(Math.PI*Math.pow(q,.85));
        }
        f.x+=w*(x+cx);f.y+=w*y;f.r+=w*r;
    }

    function walkPose(p,a,r,w){
        var ph=a.phase,c=ph*TAU,S=a.stepLen/r.u,i,L=r.legs.length;
        if(r.kind==='quad'){
            // Trot : pattes en diagonale. Galop : les arrière poussent ensemble, vol étendu, les avant reçoivent.
            var g=ss(4,7.5,a.speed/(r.stride*1.9)),e=1-g,trot=[0,.5,.5,0],gal=[0,.52,.1,.6];
            for(i=0;i<L;i++)stepFoot(p.feet[i],ph+trot[i]*e+gal[i]*g+(i%2?.06*e:0),S*(1+.2*g),20+8*g,.45-.1*g,w,0,.3);
            var fly=Math.cos(c-.42*TAU),nose=-Math.sin(c-.05*TAU); // fly : 1 en pleine extension ; nose : <0 museau levé
            p.by+=w*(5-10*e*Math.abs(Math.sin(c)));p.jump+=w*g*30*Math.pow(.5+.5*fly,1.5);
            p.br+=w*(e*.05*Math.sin(2*c+.6)+g*.13*nose);p.bsx+=w*g*.05*fly;p.bsy-=w*g*.03*fly;
            p.hr-=w*(e*.045*Math.sin(2*c+.2)+g*.07*nose);p.hy+=w*(e*4*Math.sin(2*c)+g*7);p.hx+=w*g*5*fly;
            p.tr+=w*(-.25-.12*g+e*.12*Math.sin(2*c-.8)+g*.2*Math.sin(c-.3*TAU));
            return;
        }
        var mid=0;for(i=0;i<L;i++)mid+=r.legs[i].a[0]/L;
        var human=r.kind==='biped';
        for(i=0;i<L;i++)stepFoot(p.feet[i],ph+i*.5,S,human?14:26,.6,w,(mid-r.legs[i].a[0])/r.u*(human?.12:.3),human?.2:.3);
        var small=r.stride<80?1.7:1; // le poussin se dandine davantage
        p.by+=w*(6+4.5*Math.cos(2*c));
        p.br+=w*((human?.015:.04)+.02*small*Math.sin(c));
        p.bx+=w*4*small*Math.sin(c);
        p.tr+=w*.05*Math.sin(2*c+1);p.wr+=w*.04*Math.sin(2*c);
        if(human){p.hr-=w*.012*Math.sin(c);p.gx=w*3*Math.sin(c);p.gy=w*(-16+4*Math.cos(2*c));p.gr=w*.03*Math.sin(c);return;}
        // Démarche d'oiseau : la tête reste sur place pendant que le corps avance, puis se projette
        var q=fract(2*ph+.12),b=q<.66?1-2*q/.66:-1+2*ss(.66,1,q);
        p.hx+=w*12*b;p.hy-=w*2.5*b;p.hr+=w*.03*(b-.3);
    }

    // ═══════════════════════════════════════════════════════
    //  ACTEUR — un personnage vivant
    // ═══════════════════════════════════════════════════════
    function Actor(name){
        this.rig=getRig(name);this.next=null;
        this.t=rnd(0,50);this.seed=rnd(0,TAU);this.pose=newPose();
        this.state='idle';this.mix={idle:1};this.gest=null;
        this.facing=1;this.face=1;
        this.dist=0;this.speed=0;this.walkW=0;this.phase=Math.random();this.stepLen=60;
        this.auto=false;this.nextGest=rnd(2,6);this.tempo=1;
        this.sac={hr:0,fx:0,fy:0,hx:0,hy:0};this.nextSac=0;
        this.blink=1;this.nextBlink=rnd(.5,4);
        this.talkT=0;this.mover=null;
        this.sad=0;this.mood=0;this.quiv=0;this.tears=[];this.nextTear=rnd(.3,.9);this.eye=0; // chagrin voulu, chagrin affiché, sanglot, larmes
        var human=this.rig&&(this.rig.kind==='biped'||this.rig.kind==='ghost');
        // Oiseau : la tête bouge par à-coups vifs. Humain : mouvements amples et doux.
        this.sp={hr:new Spring(human?.9:3.8,.85),fx:new Spring(human?1:4.2,.9),fy:new Spring(human?1:4.2,.9),hx:new Spring(human?.9:3.8,.85),hy:new Spring(human?.9:3.8,.85),
            tail:new Spring(2.1,.32),tailY:new Spring(2.4,.3),prop:new Spring(1.5,.16),squash:new Spring(3.6,.26),wave:new Spring(1,1)};
        this.wave=0;this.slow=human;
    }
    Actor.prototype={
        setSrc:function(src){
            var n=rigName(src);this.next=null;if(this.rig&&this.rig.name===n)return;
            var r=getRig(n);if(r)this.next=r; // l'ancien dessin reste affiché tant que le nouveau charge
            else this.rig=null;               // dessin sans gréement : l'image d'origine s'affiche telle quelle
        },
        setState:function(s){if(STATES[s])this.state=s;},
        setMood:function(sad){this.sad=sad?1:0;}, // le visage devient triste (ou se console) en douceur
        play:function(g){
            var G=GESTURES[g];if(!G)return;
            this.gest={g:G,t:0,name:g,d:G.d/(this.tempo||1)};this.gSide=Math.random()<.5?-1:1;
        },
        busy:function(){return !!this.gest;},
        look:function(dir){this.facing=dir<0?-1:1;},
        walk:function(px){this.dist+=Math.abs(px);}, // distance parcourue, en pixels de l'image
        talk:function(sec){this.talkT=sec||1.4;},
        // Position du bec par rapport au centre de l'image, en pixels CSS
        mouth:function(){
            var r=this.rig,c=r&&r.beak,k=this.k||0;if(!c)return {x:0,y:0};
            return {x:(c[0]-r.w/2)*k*this.facing,y:(c[1]-r.h/2)*k};
        },
        poke:function(){this.sp.squash.v+=2.1;this.blink=0;this.nextSac=0;},
        // Fait marcher l'élément du DOM el de x0 à x1 (px écran), puis appelle done
        stroll:function(el,x0,x1,speed,done){
            this.mover={el:el,x:x0,to:x1,v:0,max:speed,done:done};
            el.style.transform='translateX('+x0+'px)';
            if(x1!==x0)this.look(x1-x0);
        },
        _stepMover:function(dt){
            var m=this.mover,left=Math.abs(m.to-m.x),dir=m.to<m.x?-1:1;
            // accélère au départ, ralentit à l'approche
            var want=Math.min(m.max,Math.sqrt(2*m.max*1.6*left)+4);
            m.v+=clamp(want-m.v,-m.max*4*dt,m.max*2.6*dt);
            var d=Math.min(left,m.v*dt);m.x+=dir*d;
            m.el.style.transform='translateX('+m.x.toFixed(2)+'px)';
            this.walk(d/(this.k||.3));
            if(left-d<.3){this.mover=null;if(m.done)m.done();}
        },

        // Une larme gonfle au bord de l'œil (0), glisse sur la joue (1), tombe (2), éclate au sol (3)
        _cry:function(dt){
            var r=this.rig,u=r.u,L=this.tears,i,d;
            this.nextTear-=dt;
            if(this.nextTear<=0){
                this.nextTear=rnd(.55,1.5);this.eye=1-this.eye;
                if(this.mood>.6&&this.state!=='sleeping'&&L.length<6)L.push({e:this.eye,step:0,t:0,q:0,X:0,Y:0,v:0,s:rnd(.8,1.1)});
            }
            for(i=L.length-1;i>=0;i--){
                d=L[i];d.t+=dt;
                if(d.step===0){if(d.t>.5){d.step=1;d.t=0;}}
                else if(d.step===1){d.q=Math.pow(d.t/.95,1.7);if(d.q>=1){d.q=1;d.step=2;d.v=120*u;}}
                else if(d.step===2){
                    d.v+=2300*u*dt;d.Y+=d.v*dt;d.X-=this.speed*dt*.6;
                    if(d.Y>=r.gy+4*u){d.Y=r.gy+4*u;d.step=3;d.t=0;}
                }else if(d.t>.36||!d.free)L.splice(i,1); // jamais affichée : on l'oublie
            }
        },

        update:function(dt){
            var r=this.rig,p=this.pose,sp=this.sp,i,k;
            if(this.next&&this.next.ready){r=this.rig=this.next;this.next=null;}
            if(!r)return;
            this.t+=dt;var t=this.t;
            if(this.mover)this._stepMover(dt);

            // Vitesse mesurée sur la distance réellement parcourue : les pattes ne patinent pas
            var v=this.dist/Math.max(dt,.001);this.speed+=(v-this.speed)*(1-Math.exp(-dt*14));
            var nominal=r.stride*1.9;
            this.stepLen=r.stride*clamp(Math.sqrt(this.speed/nominal),.55,1.35);
            // Au galop, la foulée s'allonge au lieu de s'accélérer sans fin
            this.phase=fract(this.phase+(r.kind==='quad'?Math.min(this.dist*.45/this.stepLen,dt*3.3*this.tempo):this.dist*.6/this.stepLen));
            this.dist=0;
            this.walkW+=((this.speed>nominal*.05?1:0)-this.walkW)*(1-Math.exp(-dt*9));

            resetPose(p);
            // Respiration + léger balancement
            var br=Math.sin(t*(this.slow?1.5:2)*(.8+.2*this.tempo)+this.seed);
            p.bsy+=.011*br;p.bsx+=.006*br;p.hy-=2.4*br;p.wr-=.02*br;
            var calm=1-this.walkW;
            p.bx+=calm*3.5*wob(t*.55,this.seed);p.br+=calm*.013*wob(t*.55,this.seed+.5);p.tr+=.035*wob(t*1.3,this.seed);

            for(k in STATES){
                var m=this.mix[k]||0,to=this.state===k?1:0;
                if(!m&&!to)continue;
                m+=(to-m)*(1-Math.exp(-dt*5));if(!to&&m<.004)m=0;this.mix[k]=m;
                if(m)STATES[k](p,t,m);
            }

            // Chagrin : paupières lourdes, sanglots par petites salves. Un câlin le console à moitié.
            var grief=r.jaw?this.sad*(this.state==='cuddle'?.4:1):0;
            this.mood+=(grief-this.mood)*(1-Math.exp(-dt*2.4));if(!grief&&this.mood<.01)this.mood=0;
            this.quiv=0;
            if(this.mood){
                lidTo(p,-.45,this.mood);
                var sob=fract(t/5.4+this.seed),hic=sob<.24&&this.state!=='sleeping'&&this.state!=='eating'?Math.pow(Math.sin(sob/.24*Math.PI*3),2)*this.mood:0;
                p.by-=4*hic;p.bsy+=.016*hic;p.hr-=.035*hic;p.hy-=4*hic;p.wr+=.05*hic;this.quiv=hic*Math.sin(t*44)+.25*this.mood*Math.sin(t*9);
            }
            if(this.mood||this.tears.length)this._cry(dt);

            // Regard : change de cible par saccades
            this.nextSac-=dt;
            var asleep=this.state==='sleeping',low=this.state==='sad'||this.state==='sick';
            if(this.nextSac<=0){
                var amp=asleep?0:(low?.45:(this.walkW>.5?.45:1)),nerv=this.state==='scared';
                this.nextSac=nerv?rnd(.15,.5):(this.slow?rnd(1.2,3.6):(low?rnd(1.4,4):rnd(.35,2.4)));
                if(this.state==='reading'||this.state==='cuddle')amp*=.25;
                this.sac={hr:rnd(-.085,.085)*amp,fx:rnd(-9,9)*amp,fy:rnd(-4,5)*amp,hx:rnd(-6,6)*amp,hy:rnd(-5,4)*amp};
                if(Math.random()<.35)this.nextBlink=Math.min(this.nextBlink,.05); // on cligne souvent en tournant la tête
            }
            p.hr+=sp.hr.step(this.sac.hr,dt);p.fx+=sp.fx.step(this.sac.fx,dt);p.fy+=sp.fy.step(this.sac.fy,dt);p.hx+=sp.hx.step(this.sac.hx,dt);p.hy+=sp.hy.step(this.sac.hy,dt);

            if(this.walkW>.002)walkPose(p,this,r,this.walkW);

            // Petits gestes spontanés
            if(this.auto&&!this.gest&&this.state==='idle'&&this.walkW<.1){
                this.nextGest-=dt;
                if(this.nextGest<=0){this.nextGest=rnd(2.5,7);var L=this.auto;this.play(L[Math.floor(Math.random()*L.length)]);}
            }
            if(this.gest){
                this.gest.t+=dt;var u=this.gest.t/this.gest.d;
                if(u>=1)this.gest=null;else this.gest.g.f(p,u,this.gest.t,this);
            }
            if(this.talkT>0){this.talkT-=dt;var te=ss(0,.25,this.talkT);p.hr+=.05*te*Math.sin(t*15);p.hy-=3*te*Math.abs(Math.sin(t*15));}

            // Demi-tour : pivote rapidement avec un petit pas
            if(this.face!==this.facing){this.face+=clamp(this.facing-this.face,-dt*9,dt*9);var tn=1-this.face*this.face;p.by-=7*tn;p.br+=.03*tn;}

            // Rebond au toucher
            var q=sp.squash.step(0,dt);p.bsy-=q*.9;p.bsx+=q*.7;p.by+=q*50;

            // Queue et pièce suivent avec un temps de retard
            var tl=p.br*1.6;p.tr+=clamp(sp.tail.step(tl,dt)-tl,-.4,.4);
            tl=p.by-p.jump;p.tr+=clamp((tl-sp.tailY.step(tl,dt))*.007,-.35,.35);
            var hx=p.bx+p.hx+(p.br+p.hr)*110;p.cr+=clamp((hx-sp.prop.step(hx,dt))*.011,-.3,.3);
            if(r.basket)p.cr*=.6;

            // Clignement
            this.nextBlink-=dt;
            if(this.nextBlink<=0){this.blink=0;this.nextBlink=Math.random()<.18?.22:rnd(1.4,5.5);}
            if(this.blink<1){this.blink=Math.min(1,this.blink+dt/(this.slow?.24:.19));var bl=this.blink<.4?ss(0,.4,this.blink):1-ss(.5,1,this.blink);lidTo(p,.82,bl);}
            this.wave+=dt*(2.2+this.speed/nominal*3);

            if(r.kind==='ghost'){p.jump+=16+12*Math.sin(t*1.5);p.br+=.022*Math.sin(t*1.1);p.hr+=.03*Math.sin(t*.9+1);}
        }
    };

    // ═══════════════════════════════════════════════════════
    //  RENDU WEBGL (un seul contexte, partagé)
    // ═══════════════════════════════════════════════════════
    var VS='attribute vec2 a_p;attribute vec4 a_i;attribute vec4 a_w;attribute vec2 a_x;'+
        'uniform vec3 u_b['+(NB*2)+'];uniform vec4 u_r;uniform vec2 u_f;uniform vec3 u_v;varying vec2 v_p;'+
        'vec2 sk(float i,vec3 p){int k=int(i+.5)*2;return vec2(dot(u_b[k],p),dot(u_b[k+1],p));}'+
        'void main(){v_p=a_p;float s=u_v.y-a_p.y*u_v.z+a_p.x*.012;'+
        'vec3 p=vec3(a_p+u_f*a_x.x+vec2(sin(s),cos(s*.8)*.45)*u_v.x*a_x.y,1.);'+
        'vec2 q=sk(a_i.x,p)*a_w.x+sk(a_i.y,p)*a_w.y+sk(a_i.z,p)*a_w.z+sk(a_i.w,p)*a_w.w;'+
        'gl_Position=vec4(q*u_r.xy+u_r.zw,0.,1.);}';
    // Le visage se joue ici, sur l'unique dessin du personnage. u_m = tristesse, de 0 à 1.
    //  jaw  : replie le bec en moue. Six courbes données en 4 points : haut, lèvre, mandibule, menton, puis lèvre et menton tristes
    //  brow : remonte le bout intérieur des sourcils      lid : paupière couleur peau bordée d'un trait, larmes au bord de l'œil
    var FS='#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n'+
        'varying vec2 v_p;uniform sampler2D u_t;uniform vec2 u_s;uniform vec4 u_e0;uniform vec4 u_e1;uniform float u_l;uniform vec3 u_c;'+
        'uniform float u_m;uniform vec4 u_j[6];uniform vec2 u_x;uniform vec4 u_w0;uniform vec4 u_w1;uniform float u_n;'+
        'float ink=0.;vec2 jaw(vec2 p){float t=(p.x-u_x.x)/u_x.y,w=smoothstep(-.34,0.,t)*(1.-smoothstep(1.,1.16,t))*u_m;if(w<=0.)return p;'+
        'float s=clamp(t,0.,1.),a=s-1./3.,b=s-2./3.,c=s-1.;vec4 k=vec4(-4.5*a*b*c,13.5*s*b*c,-13.5*s*a*c,4.5*s*a*b);'+
        'float T=dot(k,u_j[0]),U=dot(k,u_j[1]),L=dot(k,u_j[2]),D=dot(k,u_j[3]),m=dot(k,u_j[4]),n=dot(k,u_j[5]),B=max(D,n)+u_x.y*.3,'+
        'M=mix(U,m,w),K=mix(L,m+u_x.y*.025,w),N=mix(D,n,w),y=p.y,e=u_x.y*.022;if(y<=T||y>=B)return p;'+
        'ink=u_m*smoothstep(e*1.5,e*.5,abs(y-(M+K)*.5))*smoothstep(.0,.1,t)*(1.-smoothstep(.93,1.,t));'+
        // la commissure, étirée, emprunte la couleur du bec un peu plus loin
        'float x=p.x+w*u_x.y*.17*pow(1.-s,4.)*smoothstep(T,T+3.,y)*(1.-smoothstep(N,B,y));'+
        'if(y<M)return vec2(x,T+(y-T)*(U-T)/(M-T));if(y<K)return vec2(x,U+(y-M)*(L-U)/(K-M));if(y<N)return vec2(x,L+(y-K)*(D-L)/(N-K));return vec2(x,D+(y-N)*(B-D)/(B-N));}'+
        'float brow(vec2 p,vec4 e,float s){vec2 q=(p-e.xy)/e.zw;return s*u_m*e.w*.5*clamp(q.x*1.5,-1.,1.)*(1.-smoothstep(.4,1.,length(vec2(q.x,q.y*(q.y>0.?1.7:1.)))));}'+
        'float gaze(vec2 p,vec4 e){vec2 q=(p-e.xy)/e.zw;return u_m*e.w*.2*max(0.,1.-dot(q,q));}'+
        'vec3 lid(vec3 c,float a,vec4 e,float s){vec2 d=(v_p-e.xy)/e.zw;float r=dot(d,d);if(r>1.35)return c;'+
        'float y=(u_l<0.?u_l:u_l*.5)*sqrt(max(0.,1.-min(1.,d.x*d.x)))-s*d.x*.42*u_m*(1.-smoothstep(-.1,.7,u_l)),m=1.-smoothstep(.88,1.1,r);'+
        // eau : un croissant au bas de l'œil, avec un reflet qui tremble
        'vec2 g=d+vec2(0.,.3+.03*sin(u_n*2.3+s));float o=dot(g,g),h=smoothstep(.97,1.03,o)*(1.-smoothstep(.98,1.1,r))*(1.-smoothstep(.36,.5,c.g-c.b))*u_m,'+
        'f=1.-smoothstep(.05,.13,length((d-vec2(-.34*s+.07*sin(u_n*1.7),.82))*vec2(.55,1.)));'+
        'c=mix(c,mix(c*.35+vec3(.3,.5,.68)*a,vec3(.92,.97,1.)*a,max(f,.75*(1.-smoothstep(1.03,1.13,o)))),h*.9);'+
        'c=mix(c,u_c*(.9+.14*d.y)*a,m*max(1.-smoothstep(y-.08,y+.04,d.y),smoothstep(.35,.7,u_l)));'+
        'return mix(c,vec3(.1,.055,.04)*a,m*(1.-smoothstep(.09,.24,abs(d.y-y)))*(1.-smoothstep(.55,.95,d.x*d.x)*step(0.,u_l)));}'+
        'void main(){vec2 p=v_p;bool F=u_m>.003&&abs(p.x-u_x.x-u_x.y*.5)<u_x.y*1.5&&abs(p.y-u_e0.y)<u_x.y*1.25;if(F){p=jaw(p);p.y+=brow(p,u_w0,1.)+brow(p,u_w1,-1.)-gaze(p,u_e0)-gaze(p,u_e1);}'+
        'vec4 c=texture2D(u_t,p/u_s,-.7);if(F||(u_m<=.003&&u_l>-.97)){c.rgb=lid(c.rgb,c.a,u_e0,1.);c.rgb=lid(c.rgb,c.a,u_e1,-1.);}'+
        'c.rgb=mix(c.rgb,vec3(.2,.07,.02)*c.a,ink*.85);c.rgb=mix(c.rgb,(c.rgb*.86+dot(c.rgb,vec3(.3,.55,.15))*vec3(.05,.06,.09)),u_m);gl_FragColor=c;}';

    var cv=null,gl=null,U={},A={},dead=false,DPR=1;
    function initGL(){
        if(gl||dead)return !!gl;
        try{
            cv=document.createElement('canvas');cv.width=cv.height=512;
            var o={alpha:true,premultipliedAlpha:true,antialias:DPR<1.5,depth:false,stencil:false,preserveDrawingBuffer:false};
            gl=cv.getContext('webgl',o)||cv.getContext('experimental-webgl',o);
            if(!gl||!setupGL())throw 0;
            cv.addEventListener('webglcontextlost',function(e){e.preventDefault();dropGL();});
            cv.addEventListener('webglcontextrestored',function(){dead=!setupGL();});
        }catch(e){dead=true;gl=null;}
        return !!gl;
    }
    // Contexte perdu (fréquent au retour d'arrière-plan sur mobile) : on repasse sur l'image simple
    function dropGL(){dead=true;for(var k in rigs)rigs[k].tex=rigs[k].mesh=null;}
    function setupGL(){
        function sh(t,s){var h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);return h;}
        var p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,VS));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(p);
        if(!gl.getProgramParameter(p,gl.LINK_STATUS))return false;
        gl.useProgram(p);
        ['u_b','u_r','u_f','u_v','u_s','u_e0','u_e1','u_l','u_c','u_m','u_j','u_x','u_w0','u_w1','u_n'].forEach(function(n){U[n]=gl.getUniformLocation(p,n);});
        ['a_p','a_i','a_w','a_x'].forEach(function(n){A[n]=gl.getAttribLocation(p,n);gl.enableVertexAttribArray(A[n]);});
        gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);
        return true;
    }
    function upload(r){
        if(r.tex)return true;
        try{
            // Copie en puissance de 2 : nécessaire aux mipmaps, donc à un dessin net en petite taille
            var c=document.createElement('canvas');c.width=512;c.height=r.w/r.h>.85?512:1024;
            var x=c.getContext('2d');x.imageSmoothingQuality='high';if(r.left){x.translate(c.width,0);x.scale(-1,1);}x.drawImage(r.img,0,0,c.width,c.height);
            var t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
            gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);
            gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
            gl.generateMipmap(gl.TEXTURE_2D);
            var m=buildMesh(r),vb=gl.createBuffer(),ib=gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,m.v,gl.STATIC_DRAW);
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.i,gl.STATIC_DRAW);
            r.mesh={vb:vb,ib:ib,n:m.i.length};r.tex=t;return true;
        }catch(e){dead=true;return false;} // ex. page ouverte en file:// : l'image ne peut pas être lue
    }
    var jaw=new Float32Array(24);
    function drawGL(a){
        var r=a.rig,p=a.pose,m=r.mesh,V=a.cell,u=r.u,up=V===r.view?p.jump*u:0;
        gl.bindTexture(gl.TEXTURE_2D,r.tex);
        gl.bindBuffer(gl.ARRAY_BUFFER,m.vb);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);
        gl.vertexAttribPointer(A.a_p,2,gl.FLOAT,false,48,0);gl.vertexAttribPointer(A.a_i,4,gl.FLOAT,false,48,8);
        gl.vertexAttribPointer(A.a_w,4,gl.FLOAT,false,48,24);gl.vertexAttribPointer(A.a_x,2,gl.FLOAT,false,48,40);
        solve(r,p);trackTears(a);gl.uniform3fv(U.u_b,B);
        var f=turnW(a.face),hw=(V[2]-V[0])/2,hh=(V[3]-V[1])/2;
        gl.uniform4f(U.u_r,f/hw,-1/hh,(r.w/2-V[0]-hw-f*r.w/2)/hw,(V[1]+hh+up)/hh);
        gl.uniform2f(U.u_f,p.fx*u,p.fy*u);
        gl.uniform3f(U.u_v,r.kind==='ghost'?15:2.6*u,a.wave,r.kind==='ghost'?.02:.03);
        gl.uniform2f(U.u_s,r.w,r.h);
        var e=r.eyes,z=[-999,-999,1,1],e0=e[0]||z,e1=e[1]||z;
        gl.uniform4f(U.u_e0,e0[0],e0[1],e0[2],e0[3]);gl.uniform4f(U.u_e1,e1[0],e1[1],e1[2],e1[3]);
        gl.uniform1f(U.u_l,p.lid);gl.uniform3f(U.u_c,r.lid[0]/255,r.lid[1]/255,r.lid[2]/255);
        var J=r.jaw,W=r.brow,mood=J?a.mood||0:0;gl.uniform1f(U.u_m,mood);
        if(mood){
            for(var i=0;i<24;i++)jaw[i]=J[2+(i>>2)][i&3]+(i>15?a.quiv*(J[1]-J[0])*.012:0);
            gl.uniform4fv(U.u_j,jaw);gl.uniform2f(U.u_x,J[0],J[1]-J[0]);gl.uniform1f(U.u_n,a.t%600);
            e0=W?W[0]:z;e1=W&&W[1]||z;gl.uniform4f(U.u_w0,e0[0],e0[1],e0[2],e0[3]);gl.uniform4f(U.u_w1,e1[0],e1[1],e1[2],e1[3]);
        }
        gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_SHORT,0);
    }

    // Où se trouve un point du dessin une fois le personnage en mouvement (mêmes os que le maillage)
    function place(r,p,x,y){
        var k=weights(r,x,y),q=0,X=0,Y=0,i,w;x+=p.fx*r.u*k.face;y+=p.fy*r.u*k.face;
        for(i=0;i<k.w.length;i++){w=k.w[i];if(w[1]>0){X+=w[1]*apX(w[0],x,y);Y+=w[1]*apY(w[0],x,y);q+=w[1];}}
        return [X/q,Y/q];
    }
    // Trajet d'une larme sur la joue, q de 0 (œil) à 1 (menton)
    function cheek(r,p,e,q){
        var E=r.eyes[e],x=E[0]+E[2]*(e?.3:-.3),y=E[1]+E[3]*.92,end=r.face[1]+r.face[2]*(e?.5:.95);
        return place(r,p,x+Math.sin(q*5+e*2)*1.6*r.u,y+(end-y)*q);
    }
    // À appeler juste après solve() : les os doivent être ceux de cet acteur
    function trackTears(a){
        var r=a.rig,p=a.pose,i,e,d,c;a.wet=null;if(!r.jaw||(!a.mood&&!a.tears.length))return;
        if(a.mood>.3){a.wet=[[],[]];for(e=0;e<2;e++)for(i=0;i<6;i++)a.wet[e].push(cheek(r,p,e,i/5));}
        for(i=0;i<a.tears.length;i++){d=a.tears[i];if(d.step<2||(d.step===2&&!d.free)){c=cheek(r,p,d.e,d.q);d.X=c[0];d.Y=c[1];d.free=d.step===2;}}
    }
    function drawTears(it){
        var a=it.a,r=a.rig,c=it.ctx,k=it.k,f=turnW(a.face),jump=a.pose.jump*r.u,i,e,d;
        if(!r.jaw||(!a.wet&&!a.tears.length))return;
        // assez grosses pour se voir même sur le petit poussin
        var R=Math.max(8*r.u,1.9/(a.k||k))*(r.w>600?1.2:1)*k;
        function X(v){return it.x+(v-r.w/2)*k*f;}
        function Y(v,up){return it.y+(v-r.gy-(up?jump:0))*k;}
        c.save();c.lineCap=c.lineJoin='round';
        if(a.wet)for(e=0;e<2;e++){ // joue mouillée
            c.beginPath();for(i=0;i<6;i++)c[i?'lineTo':'moveTo'](X(a.wet[e][i][0]),Y(a.wet[e][i][1],1));
            var q=a.wet[e],h=c.createLinearGradient(0,Y(q[0][1],1),0,Y(q[5][1],1));h.addColorStop(0,'rgba(214,240,255,.75)');h.addColorStop(.6,'rgba(200,232,255,.4)');h.addColorStop(1,'rgba(200,232,255,0)');
            c.globalAlpha=(a.mood-.3)*1.1;c.lineWidth=R*.55;c.strokeStyle=h;c.stroke();
        }
        for(i=0;i<a.tears.length;i++){
            d=a.tears[i];var x=X(d.X),y=Y(d.Y,d.step<2),s=R*d.s,z;
            if(d.step===3){ // éclaboussure
                z=d.t/.36;c.globalAlpha=1-z;c.strokeStyle='#d8efff';c.lineWidth=R*.3;
                c.beginPath();c.ellipse(x,y,R*(.6+2.2*z),R*(.2+.7*z),0,0,TAU);c.stroke();
                c.fillStyle='#bfe3ff';
                for(e=-1;e<2;e++){c.beginPath();c.arc(x+e*R*2.4*z,y-R*(4+Math.abs(e)*-1.4)*z*(1-z)*1.6,R*.32,0,TAU);c.fill();}
                continue;
            }
            z=d.step===0?ss(0,.5,d.t):1;s*=z;if(s<.3)continue;
            var tail=d.step===0?1.3:(d.step===1?1.9+.6*d.q:2.5); // s'étire en prenant de la vitesse
            c.globalAlpha=1;c.beginPath();c.moveTo(x,y-s*tail);
            c.bezierCurveTo(x+s*.25,y-s*tail*.55,x+s,y-s*.55,x+s,y+s*.05);
            c.arc(x,y+s*.05,s,0,Math.PI);
            c.bezierCurveTo(x-s,y-s*.55,x-s*.25,y-s*tail*.55,x,y-s*tail);
            var g=c.createLinearGradient(0,y-s*tail,0,y+s);g.addColorStop(0,'#e4f5ff');g.addColorStop(.55,'#9fd3fb');g.addColorStop(1,'#4f9fe6');
            c.fillStyle=g;c.fill();c.lineWidth=Math.max(.5,s*.16);c.strokeStyle='rgba(20,62,120,.6)';c.stroke();
            c.fillStyle='rgba(255,255,255,.95)';c.beginPath();c.ellipse(x-s*.34,y-s*.1,s*.2,s*.36,.3,0,TAU);c.fill();
        }
        c.restore();
    }

    // Relire un canvas WebGL coûte cher sur mobile : à plusieurs, on le recopie une fois puis on découpe la copie
    // et la surface suit au plus juste ce qu'il y a à dessiner (elle rétrécit quand la foule est partie).
    var buf=null,bx=null,roomy=0;
    function fit(W,H){
        W=Math.ceil(W/64)*64;H=Math.ceil(H/64)*64;
        if(cv.width<W||cv.height<H){cv.width=Math.max(cv.width,W);cv.height=Math.max(cv.height,H);roomy=0;}
        else if(cv.width*cv.height>W*H*1.5){if(++roomy>40){cv.width=W;cv.height=H;roomy=0;}}
        else roomy=0;
    }
    function snapshot(n){
        if(n<3)return cv;
        if(!buf){buf=document.createElement('canvas');bx=buf.getContext('2d');}
        if(buf.width!==cv.width||buf.height!==cv.height){buf.width=cv.width;buf.height=cv.height;}
        else bx.clearRect(0,0,buf.width,buf.height);
        bx.drawImage(cv,0,0);return buf;
    }

    // Sans WebGL : la même moue et les mêmes paupières, dessinées une fois sur une copie de l'image, colonne par colonne
    function sadFace(r){
        if(r.sadImg)return r.sadImg;
        var c=r.sadImg=document.createElement('canvas'),x=c.getContext('2d'),J=r.jaw,W=J[1]-J[0],i,j;c.width=r.w;c.height=r.h;x.drawImage(r.img,0,0,r.w,r.h);
        for(i=Math.ceil(J[0]-W*.34);i<J[1]+W*.16;i++){
            var t=(i-J[0])/W,w=ss(-.34,0,t)*(1-ss(1,1.16,t)),s=clamp(t,0,1),a=s-1/3,b=s-2/3,e=s-1,k=[-4.5*a*b*e,13.5*s*b*e,-13.5*s*a*e,4.5*s*a*b],v=[];
            for(j=2;j<8;j++)v.push(k[0]*J[j][0]+k[1]*J[j][1]+k[2]*J[j][2]+k[3]*J[j][3]);
            var end=Math.max(v[3],v[5])+W*.3,from=[v[0],v[1],v[2],v[3],end],to=[v[0],v[1]+(v[4]-v[1])*w,v[2]+(v[4]+W*.025-v[2])*w,v[3]+(v[5]-v[3])*w,end];
            if(w<=0)continue;
            for(j=0;j<4;j++)if(from[j+1]>from[j]&&to[j+1]>to[j])x.drawImage(r.img,i,from[j],1,from[j+1]-from[j],i,to[j],1,to[j+1]-to[j]+.6);
            if(t>.06&&t<.96){x.fillStyle='rgba(51,18,5,.8)';x.fillRect(i,to[1]-W*.008,1,W*.035);}
        }
        for(i=0;i<r.eyes.length;i++){
            var E=r.eyes[i],q=i?-1:1;x.save();x.beginPath();x.ellipse(E[0],E[1],E[2],E[3],0,0,TAU);x.clip();
            x.beginPath();x.ellipse(E[0],E[1],E[2]*1.1,E[3]*1.1,0,0,TAU);x.ellipse(E[0],E[1]-E[3]*.3,E[2],E[3],0,0,TAU);x.fillStyle='rgba(150,205,245,.85)';x.fill('evenodd');
            x.beginPath();x.moveTo(E[0]-E[2]*1.2,E[1]+E[3]*(-.4+.45*q));x.quadraticCurveTo(E[0],E[1]-E[3]*.62,E[0]+E[2]*1.2,E[1]-E[3]*(.4+.45*q));x.lineTo(E[0]+E[2]*1.2,E[1]-E[3]*1.2);x.lineTo(E[0]-E[2]*1.2,E[1]-E[3]*1.2);x.closePath();
            x.fillStyle='rgb('+r.lid+')';x.fill();x.lineWidth=E[3]*.22;x.strokeStyle='#1a0e0a';x.stroke();x.restore();
        }
        return c;
    }

    var blob=null;
    function shadow(ctx,a,x,y,k){
        var r=a.rig;if(!r.legs.length)return;
        var s=1-clamp(a.pose.jump/170,0,.6),w=(r.box[2]-r.box[0])*.33*k*s,f=turnW(a.face);
        var mid=0;for(var i=0;i<r.legs.length;i++)mid+=(r.legs[i].a[0]+14)/r.legs.length;
        if(!blob){ // tache floue dessinée une seule fois
            blob=document.createElement('canvas');blob.width=128;blob.height=32;
            var c=blob.getContext('2d');c.scale(1,.25);
            var g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(8,20,6,.5)');g.addColorStop(.55,'rgba(8,20,6,.34)');g.addColorStop(1,'rgba(8,20,6,0)');
            c.fillStyle=g;c.fillRect(0,0,128,128);
        }
        ctx.save();ctx.globalAlpha=s;
        ctx.drawImage(blob,x+(mid-r.w/2)*k*f-w*1.35,y-16*r.u*k-w*.33,w*2.7,w*.66);
        ctx.restore();
    }
    // Dessine une liste d'acteurs : {a, ctx, x, y, k} — x,y = milieu de l'image au sol, k = échelle
    // Zone que le GPU doit calculer : au plus près du dessin dans sa pose du moment, sinon une foule coûte cher.
    // Le saut est ajouté à la recopie. Faucheuse, chasseur et Chantal (voiles, fusil, panier) gardent toute la vue.
    function cell(a){
        var r=a.rig,p=a.pose,V=r.view,b=r.box,u=r.u;
        if(r.kind!=='bird'&&r.kind!=='quad')return V;
        var h=(b[3]-b[1])*.95,lean=clamp(Math.max(0,p.br)+Math.max(0,p.hr),0,1.3),back=clamp(Math.max(0,-p.br)+Math.max(0,-p.hr),0,1.3),slim=Math.abs(p.bx)+Math.abs(p.hx);
        var x0=b[0]-(r.kind==='quad'?125:45)*u-h*.6*Math.sin(back)-Math.abs(p.bx)*u,x1=b[2]+(55+slim)*u+h*Math.sin(Math.min(1.57,lean)),y0=b[1]-(r.kind==='quad'?65:75)*u,y1=b[3]+22*u;
        x0=Math.max(V[0],x0);x1=Math.min(V[2],x1);
        return a.face<0?[r.w-x1,y0,r.w-x0,y1]:[x0,y0,x1,y1];
    }
    // Appareil lent : à plusieurs, on dessine moins fin plutôt que de saccader
    var fine=1,pace=.016,alone=0;
    function adapt(dt){
        pace+=(dt-pace)*.04;
        if(++alone>60){fine=1;return;} // plus de foule depuis une seconde
        if(pace>.024&&fine>.55){fine*=.85;pace=.018;}
    }
    // Range les dessins par étagères, du plus haut au plus bas, dans une surface à peu près carrée
    function pack(batch,area){
        var W=0,H=0,x=0,y=0,row=0,i,it,o=batch.slice().sort(function(a,b){return b.gh-a.gh;});
        for(i=0;i<o.length;i++)W=Math.max(W,o[i].gw);
        W=Math.max(W,Math.ceil(Math.sqrt(area)*1.1/64)*64);
        for(i=0;i<o.length;i++){
            it=o[i];if(x+it.gw>W){x=0;y+=row;row=0;}
            it.gx=x;it.gy=y;x+=it.gw;row=Math.max(row,it.gh);H=Math.max(H,y+it.gh);
        }
        fit(W,H);
    }
    function paint(list){
        var use=initGL()&&!dead,i,it,r,V,batch=[],area=0;
        if(list.length>3)alone=0;
        function flush(){
            if(!batch.length)return;
            pack(batch,area);
            gl.viewport(0,0,cv.width,cv.height);gl.clear(gl.COLOR_BUFFER_BIT);
            for(i=0;i<batch.length;i++){it=batch[i];gl.viewport(it.gx,cv.height-it.gy-it.gh,it.gw,it.gh);drawGL(it.a);}
            var from=snapshot(batch.length);
            for(i=0;i<batch.length;i++){ // dans l'ordre reçu : les plus proches par-dessus
                it=batch[i];r=it.a.rig;V=it.a.cell;
                shadow(it.ctx,it.a,it.x,it.y,it.k);
                it.ctx.drawImage(from,it.gx,it.gy,it.gw,it.gh,it.x+(V[0]-r.w/2)*it.k,it.y+(V[1]-r.gy-(V===r.view?0:it.a.pose.jump*r.u))*it.k,(V[2]-V[0])*it.k,(V[3]-V[1])*it.k);
                drawTears(it);
            }
            batch=[];area=0;
        }
        for(var n=0;n<list.length;n++){
            it=list[n];r=it.a.rig;if(!r||!r.ready)continue;
            if(use&&upload(r)){
                V=it.a.cell=cell(it.a);var s=(it.res||it.k)*(list.length>3?fine:1);it.gw=Math.ceil((V[2]-V[0])*s);it.gh=Math.ceil((V[3]-V[1])*s);
                if(area&&area+it.gw*it.gh>2e6)flush();
                area+=it.gw*it.gh;batch.push(it);
            }else{ // sans WebGL : l'image entière, mais avec le même balancement
                var p=it.a.pose,c=it.ctx;shadow(c,it.a,it.x,it.y,it.k);
                c.save();c.translate(it.x+(r.px-r.w/2)*it.k*it.a.face,it.y+(r.py-r.gy+p.by-p.jump)*it.k);c.scale(turnW(it.a.face)*it.k*p.bsx,it.k*p.bsy);c.rotate(p.br+p.hr*.25);if(r.left)c.scale(-1,1);c.drawImage(r.img,r.left?r.px-r.w:-r.px,-r.py);
                if(it.a.mood&&r.jaw){c.globalAlpha=it.a.mood;c.drawImage(sadFace(r),-r.px,-r.py);}
                c.restore();solve(r,p);trackTears(it.a);drawTears(it);
            }
        }
        flush();
    }

    // ═══════════════════════════════════════════════════════
    //  LIAISON AVEC LA PAGE
    // ═══════════════════════════════════════════════════════
    var live=[],guests=[],focus=null,running=false,last=0,frame=0;
    function measure(a){
        var im=a.img,r=a.rig,W=im.offsetWidth,H=im.offsetHeight;
        a.dirty=false;a.shown=W>0&&H>0;if(!a.shown||!r)return;
        var k=a.k=Math.min(W/r.w,H/r.h),V=r.view,d=DPR,c=a.canvas; // même cadrage que object-fit:contain
        a.res=k*d;a.lay=r;
        var cw=Math.ceil((V[2]-V[0])*k),ch=Math.ceil((V[3]-V[1])*k);
        if(c.width!==Math.ceil(cw*d)||c.height!==Math.ceil(ch*d)){c.width=Math.ceil(cw*d);c.height=Math.ceil(ch*d);}
        c.style.width=cw+'px';c.style.height=ch+'px';
        c.style.left=(im.offsetLeft+W/2+(V[0]-r.w/2)*k)+'px';c.style.top=(im.offsetTop+(H-r.h*k)/2+V[1]*k)+'px';
    }
    var ro=(typeof ResizeObserver!=='undefined')?new ResizeObserver(function(es){for(var i=0;i<es.length;i++)if(es[i].target._puppet)es[i].target._puppet.dirty=true;}):null;

    function tick(now){
        if(!live.length&&!guests.length){running=false;return;}
        requestAnimationFrame(tick);
        var dt=Math.min(.05,Math.max(.001,(now-last)/1000));last=now;frame++;
        var list=[],i,a;
        if(focus&&focus.classList.contains('hidden'))focus=null;
        for(i=live.length-1;i>=0;i--){
            a=live[i];
            if(a.temp&&!document.documentElement.contains(a.img)){live.splice(i,1);if(ro)ro.unobserve(a.img);continue;}
            if(a.next&&a.next.ready)a.dirty=true;
            // La mise en page peut bouger sans que l'image change de taille : on revérifie deux fois par seconde
            if(a.dirty||a.lay!==a.rig||(frame+i)%30===0)measure(a);
            if(!a.shown||a.hidden||(focus&&!focus.contains(a.img)))continue;
            a.update(dt);
            if(!a.rig){show(a,false);continue;}
            if(a.rig!==a.lay)measure(a);
            if(a.rig.ready)list.push(a);
        }
        var todo=[];
        for(i=0;i<list.length;i++){
            a=list[i];var c=a.canvas,r=a.rig,V=r.view;
            a.cx.clearRect(0,0,c.width,c.height);
            todo.push({a:a,ctx:a.cx,k:a.res,x:(r.w/2-V[0])*a.res,y:(r.gy-V[1])*a.res});
        }
        // Les invités (la meute de renards) passent dans le même rendu : une seule relecture par image
        for(i=guests.length-1;i>=0;i--){var more=guests[i](dt);if(more)todo=todo.concat(more);else guests.splice(i,1);}
        adapt(dt);
        if(todo.length)paint(todo);
        for(i=0;i<list.length;i++)show(list[i],true);
    }
    // Bascule entre le dessin animé (canvas) et l'image d'origine
    function show(a,anim){
        if(a.gl===anim)return;a.gl=anim;
        a.img.style.visibility=anim?'hidden':'';a.canvas.style.display=anim?'':'none';
    }
    function start(){
        if(running)return;running=true;last=performance.now();
        DPR=Math.min(2,window.devicePixelRatio||1);requestAnimationFrame(tick);
    }

    return {
        Actor:Actor,
        paint:paint,
        // N'animer que ce qui est dans el (un écran qui recouvre la scène), jusqu'à ce qu'il soit masqué
        focus:function(el){focus=el;},
        // fn(dt) est appelée à chaque image et renvoie la liste à dessiner, ou null pour s'arrêter
        join:function(fn){guests.push(fn);start();},
        // Anime une <img> existante. Le conteneur doit être positionné (relative / absolute).
        // temp : l'acteur s'arrête tout seul quand l'image quitte la page.
        attach:function(img,temp){
            if(!img)return null;
            var a=new Actor(rigName(img.getAttribute('src')));
            a.img=img;img._puppet=a;a.dirty=true;a.gl=null;a.temp=!!temp;
            img.style.transition='none';
            var c=a.canvas=document.createElement('canvas');c.className='puppet-canvas';c.style.display='none';
            a.cx=c.getContext('2d');img.parentNode.insertBefore(c,img.nextSibling);
            if(ro)ro.observe(img);
            live.push(a);start();
            return a;
        },
        create:function(src,imgCss){
            var d=document.createElement('div'),im=document.createElement('img');
            im.src=src;im.draggable=false;im.style.cssText='display:block;'+(imgCss||'width:100%');
            d.appendChild(im);d.actor=this.attach(im,true);
            return d;
        },
        preload:function(src){getRig(rigName(src));}
    };
})();

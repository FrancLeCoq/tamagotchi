// ═══════════════════════════════════════════════════════════
// AMBIANCE — ce qui bouge devant et autour de Francis.
//
// Pluie qui éclabousse le sol et son béret, flocons, feuilles d'automne, pétales de printemps, papillons,
// vols d'oiseaux, lucioles, étoiles filantes, éclairs, fumée de la fusée, vapeur du souffle, et l'herbe du premier plan
// qui plie au vent et s'écarte sur son passage. Dessiné sur un canvas 2D par-dessus les personnages ;
// js/world.js appelle draw() à chaque image, avec le temps et la lumière de js/weather.js.
// Sur Mars : sable qui file, soucoupes au loin, spores turquoise et petites pousses à bulbe qui luisent la nuit.
// ═══════════════════════════════════════════════════════════
var Ambiance=(function(){
    var cv=null,x=null,W=0,H=0,D=1,TAU=Math.PI*2,t=0;
    var grit=[],steps=0,drops=[],hits=[],flakes=[],bits=[],flies=[],motes=[],glow=[],puffs=[],flock=null,star=null,bolt=null,blades=null,sprites={},nextFlock=6,nextStar=5,who=null,host='scene',breeze=0,mars=false;
    function rnd(a,b){return a+Math.random()*(b-a);}
    function clamp(v,a,b){return v<a?a:(v>b?b:v);}
    function trim(a,n,make){while(a.length<n)a.push(make());if(a.length>n)a.length=Math.max(0,n);}
    function rgb(c,k,a){return 'rgba('+Math.min(255,c[0]*k)+','+Math.min(255,c[1]*k)+','+Math.min(255,c[2]*k)+','+(a===undefined?1:a)+')';}
    // Petites images dessinées une fois : rond doux, halo, flocon
    function dot(name,stops){
        if(sprites[name])return sprites[name];
        var c=document.createElement('canvas');c.width=c.height=64;var g=c.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);
        for(var i=0;i<stops.length;i++)r.addColorStop(stops[i][0],stops[i][1]);g.fillStyle=r;g.fillRect(0,0,64,64);return sprites[name]=c;
    }

    // Où se trouve Francis, pour que la pluie rebondisse sur lui et que l'herbe s'écarte
    function pet(farm){
        if(farm||host!=='scene'||typeof Renderer==='undefined'||!Renderer.actor||Renderer._asleep)return null;
        var a=Renderer.actor,r=a.rig;if(!a.k||!r)return null;
        var s=Renderer._petScale?Renderer._petScale():1,k=a.k*s;
        var pad=((a.boxH||0)-r.h*a.k)/2+(r.h-r.gy)*a.k; // les pattes ne touchent pas tout à fait le bas de l'image
        return {x:Renderer.currentPetX/100*W,y:H*.97-Math.max(0,pad)*s,k:k,w:(r.box[2]-r.box[0])*k,h:(r.box[3]-r.box[1])*k,face:a.face<0?-1:1,a:a};
    }

    // ── Pluie ──
    function rain(n,dt,farm){
        trim(drops,Math.round(Math.min(1.4,n.rain)*W*.2),function(){return {x:rnd(-.1,1.25)*W,y:rnd(-1,.9)*H,z:rnd(.45,1)};});
        if(!drops.length&&!hits.length)return;
        var lean=.1+.28*n.gust,i,d,ground,back=farm?.5:.7;
        x.lineCap='round';x.lineWidth=1.1;x.strokeStyle='rgba(206,226,246,'+(.5-.16*Weather.light.night)+')';x.beginPath();
        for(i=0;i<drops.length;i++){
            d=drops[i];var v=H*(1.5+.9*d.z),l=H*.055*d.z;d.y+=v*dt;d.x-=v*lean*dt;
            if(d.g===undefined)d.g=H*(back+(1-back)*Math.random());
            ground=d.g;
            if(who&&Math.abs(d.x-who.x)<who.w*.3&&d.y<who.y-who.h*.5&&d.y+v*dt>who.y-who.h*rnd(.9,.98)){hits.push({x:d.x,y:who.y-who.h*rnd(.88,.96),t:0,s:.7,up:1});d.y=H*2;}
            if(d.y>ground){if(d.y<H*1.6&&hits.length<70)hits.push({x:d.x,y:ground,t:0,s:Math.max(.4,.5+.9*(ground/H-back)/(1-back))});d.y=rnd(-.25,0)*H;d.x=rnd(0,1.15+lean)*W;d.g=undefined;continue;}
            x.moveTo(d.x,d.y);x.lineTo(d.x+l*lean,d.y-l);
        }
        x.stroke();
        x.lineWidth=.9;
        for(i=hits.length-1;i>=0;i--){
            d=hits[i];d.t+=dt*3.6;if(d.t>=1){hits.splice(i,1);continue;}
            var q=d.t,s=d.s;x.globalAlpha=(1-q)*.75;x.strokeStyle='#e4f0fb';
            if(!d.up){x.beginPath();x.ellipse(d.x,d.y,(1+7*q)*s,(.4+2.2*q)*s,0,0,TAU);x.stroke();}
            x.fillStyle='#eaf4ff';for(var j=-1;j<2;j+=2){x.beginPath();x.arc(d.x+j*6*q*s,d.y-9*s*q*(1-q)*2.4,.9*s,0,TAU);x.fill();}
        }
        x.globalAlpha=1;
    }
    // ── Neige : flocons proches, les gros un peu flous ──
    function snow(n,dt){
        trim(flakes,Math.round(Math.min(1,n.snow)*W*.16),function(){return {x:rnd(0,1)*W,y:rnd(-1,1)*H,z:Math.pow(Math.random(),2.2),p:rnd(0,TAU)};});
        if(!flakes.length)return;
        var s=dot('flake',[[0,'rgba(255,255,255,1)'],[.35,'rgba(255,255,255,.92)'],[1,'rgba(255,255,255,0)']]),k=1-.32*Weather.light.night;
        for(var i=0;i<flakes.length;i++){
            var f=flakes[i],v=26+70*f.z;f.y+=v*dt;f.x+=(Math.sin(t*1.1+f.p)*13-n.gust*(40+90*f.z))*dt;
            if(f.y>H+12){f.y=-12;f.x=rnd(0,1.3)*W;}if(f.x<-14)f.x+=W+28;
            var r=1.6+6.5*f.z;x.globalAlpha=(.92-.45*f.z)*k;x.drawImage(s,f.x-r,f.y-r,r*2,r*2);
        }
        x.globalAlpha=1;
    }
    // ── Feuilles et pétales : tournoient en montrant leurs deux faces ──
    var LEAF={automne:['#d9822b','#c2512a','#e2b23c','#a8432b','#c98f2e'],printemps:['#ffd3e2','#ffc0d6','#fff0f5','#ffdce8']};
    function drift(n,dt){
        var set=LEAF[n.season],many=set&&n.rain<.3?Math.round((n.season==='automne'?7:6)+12*n.wind):0;
        trim(bits,many,function(){return {x:rnd(0,1.2)*W,y:rnd(-.6,.9)*H,p:rnd(0,TAU),w:rnd(.7,1.4),s:rnd(.7,1.25),c:set[Math.floor(Math.random()*set.length)]};});
        if(!set)return;
        var l=Weather.light,dark=.42+.58*Math.min(1,(l.land[0]+l.land[1])/1.8);
        for(var i=0;i<bits.length;i++){
            var b=bits[i];b.y+=(24+15*Math.sin(t*1.6*b.w+b.p))*b.s*dt;b.x-=(16+120*n.gust+26*Math.cos(t*1.3*b.w+b.p))*dt;
            if(b.y>H*.985||b.x<-20){b.y=rnd(-.3,.4)*H;b.x=W+rnd(5,60);b.c=set[Math.floor(Math.random()*set.length)];}
            var flip=Math.cos(t*2.3*b.w+b.p),r=(n.season==='automne'?6.2:4.2)*b.s;
            x.save();x.translate(b.x,b.y);x.rotate(t*b.w*.9+b.p+Math.sin(t*2+b.p)*.5);x.scale(1,Math.max(.14,Math.abs(flip)));
            x.fillStyle=b.c;x.beginPath();x.moveTo(-r,0);x.quadraticCurveTo(-r*.1,-r*.85,r,0);x.quadraticCurveTo(-r*.1,r*.85,-r,0);x.fill();
            x.fillStyle='rgba(12,10,40,'+((1-dark)*.9+(flip<0?.16:0))+')';x.fill();
            if(n.season==='automne'){x.strokeStyle='rgba(80,30,8,.45)';x.lineWidth=.7;x.beginPath();x.moveTo(-r*1.25,0);x.lineTo(r*.7,0);x.stroke();}
            x.restore();
        }
    }
    // ── Papillons : voltigent, et Francis les suit des yeux ──
    var WING=[['#ffb03a','#7a3b10'],['#6db7ff','#1d3f86'],['#fff3b8','#b98a2a'],['#ff8fb4','#8a2b55']];
    function flutter(n,dt,farm){
        var l=Weather.light,ok=(n.season==='ete'||n.season==='printemps')&&n.rain<.1&&l.night<.2&&n.wind<.75;
        trim(flies,ok?(W>500?4:3):0,function(){var c=WING[Math.floor(Math.random()*WING.length)];return {x:Math.random()<.5?-20:W+20,y:rnd(.55,.8)*H,vx:0,vy:0,p:rnd(0,99),c:c,to:null,rest:0};});
        for(var i=0;i<flies.length;i++){
            var f=flies[i],go=f.to;
            if(!go||f.left<0){f.to=go={x:rnd(.05,.95)*W,y:rnd(farm?.5:.56,.93)*H};f.left=rnd(1.5,4.5);if(who&&Math.random()<.3){go.x=who.x+who.face*who.w*.75;go.y=who.y-who.h*rnd(.7,1.05);f.left=5;}}
            f.left-=dt;var dx=go.x-f.x,dy=go.y-f.y,q=Math.sqrt(dx*dx+dy*dy)||1;
            f.vx+=(dx/q*46-f.vx)*dt*1.6+Math.sin(t*5+f.p)*70*dt-n.gust*22*dt;f.vy+=(dy/q*36-f.vy)*dt*1.6+Math.cos(t*7.3+f.p*2)*150*dt;
            f.x+=f.vx*dt;f.y+=f.vy*dt;
            var fl=Math.abs(Math.sin(t*13+f.p)),s=clamp(f.y/H,.55,1)*(W>500?1:1.05)*7,dir=f.vx<0?-1:1;
            x.save();x.translate(f.x,f.y);x.rotate(dir*.35+f.vy*.004);
            for(var j=-1;j<2;j+=2){x.save();x.scale(j*(.18+.82*fl),1);
                x.fillStyle=f.c[1];x.beginPath();x.ellipse(s*.62,-s*.42,s*.72,s*.56,-.6,0,TAU);x.ellipse(s*.48,s*.42,s*.52,s*.44,.5,0,TAU);x.fill();
                x.fillStyle=f.c[0];x.beginPath();x.ellipse(s*.6,-s*.4,s*.55,s*.4,-.6,0,TAU);x.ellipse(s*.46,s*.4,s*.38,s*.3,.5,0,TAU);x.fill();x.restore();}
            x.fillStyle='#2b1c14';x.beginPath();x.ellipse(0,0,s*.12,s*.62,0,0,TAU);x.fill();x.restore();
            // il le regarde passer
            if(who&&!who.a.busy()&&!who.a.gazeT){var ex=(f.x-who.x)/(who.w*1.6),ey=(f.y-(who.y-who.h*.78))/(who.h*.8);if(Math.abs(ex)<1&&Math.abs(ey)<1&&ex*who.face>-.25)who.a.lookAt(ex*1.3,ey,.5);}
        }
    }
    // ── Oiseaux au loin ──
    function birds(n,dt,box){
        var l=Weather.light;
        if(!flock){nextFlock-=dt;if(nextFlock<=0&&l.night<.5&&n.rain<.2&&n.snow<.5){var d=Math.random()<.5?1:-1,m=3+Math.floor(Math.random()*5);flock={d:d,x:d>0?-40:W+40,y:rnd(.12,.36)*H,v:rnd(26,40),s:rnd(.7,1.1),b:[]};for(var i=0;i<m;i++)flock.b.push({x:-Math.ceil(i/2)*17,y:(i%2?1:-1)*Math.ceil(i/2)*8+rnd(-3,3),p:rnd(0,9)});}
            return;}
        flock.x+=flock.d*flock.v*dt;flock.y-=Math.sin(t*.5)*2.4*dt;
        x.strokeStyle=rgb(l.middle,110,.85);x.lineCap='round';x.lineWidth=1.5*flock.s;
        for(var j=0;j<flock.b.length;j++){var b=flock.b[j],X=flock.x+flock.d*b.x*flock.s,Y=flock.y+b.y*flock.s,w=Math.sin(t*7+b.p)*(Math.sin(t*.9+b.p)>-.3?1:.15),s=5.4*flock.s;
            x.beginPath();x.moveTo(X-s,Y-w*3.2*flock.s);x.quadraticCurveTo(X-s*.4,Y-2.2*flock.s,X,Y);x.quadraticCurveTo(X+s*.4,Y-2.2*flock.s,X+s,Y-w*3.2*flock.s);x.stroke();}
        if(flock.x<-140||flock.x>W+140){flock=null;nextFlock=rnd(12,34);}
    }
    // ── Nuit : lucioles et étoiles filantes. Jour : poussières dorées ──
    function sparks(n,dt,farm){
        var l=Weather.light,warm=mars||n.season!=='hiver'&&!n.snowed,i,f,s;
        trim(glow,l.night>.5&&warm&&n.rain<.2?Math.round(W/28):0,function(){return {x:rnd(0,1)*W,y:rnd(farm?.5:.6,.97)*H,p:rnd(0,99),a:rnd(0,TAU)};});
        if(glow.length){s=mars?dot('spore',[[0,'rgba(190,255,240,1)'],[.25,'rgba(90,240,214,.6)'],[1,'rgba(60,220,200,0)']]):dot('glow',[[0,'rgba(250,255,190,1)'],[.12,'rgba(225,255,120,.95)'],[.3,'rgba(190,240,80,.35)'],[1,'rgba(170,230,60,0)']]);x.globalCompositeOperation='lighter';
            for(i=0;i<glow.length;i++){f=glow[i];f.a+=rnd(-2.4,2.4)*dt;f.x+=(Math.cos(f.a)*11-n.gust*8)*dt;f.y+=Math.sin(f.a)*7*dt;if(f.x<-9)f.x=W+8;if(f.x>W+9)f.x=-8;f.y=clamp(f.y,H*(farm?.5:.58),H*.98);
                var b=Math.max(0,Math.sin(t*1.5+f.p))*Math.max(0,Math.sin(t*.37+f.p*2)+.55);x.globalAlpha=Math.min(1,b);var r=7+9*(f.y/H-.5);if(b>.02)x.drawImage(s,f.x-r,f.y-r,r*2,r*2);}
            x.globalCompositeOperation='source-over';x.globalAlpha=1;}
        trim(motes,l.night<.3&&n.rain<.1&&n.snow<.1&&l.gray<.6?Math.round(W/26):0,function(){return {x:rnd(0,1)*W,y:rnd(.35,1)*H,p:rnd(0,99),s:rnd(.8,2)};});
        if(motes.length){s=dot('mote',[[0,'rgba(255,250,214,1)'],[.4,'rgba(255,240,180,.55)'],[1,'rgba(255,230,150,0)']]);
            for(i=0;i<motes.length;i++){f=motes[i];f.x-=(5+46*n.gust)*dt*f.s*.6;f.y+=Math.sin(t*.7+f.p)*5*dt-2.2*dt;if(f.x<-6)f.x=W+6;if(f.y<H*.3)f.y=H*.98;
                x.globalAlpha=(.25+.5*Math.max(0,Math.sin(t*1.1+f.p)))*(1-l.gray);x.drawImage(s,f.x-f.s*2,f.y-f.s*2,f.s*4,f.s*4);}
            x.globalAlpha=1;}
        if(!star){nextStar-=dt;if(nextStar<=0&&l.night>.9&&l.gray<.4)star={x:rnd(.15,.9)*W,y:rnd(.02,.2)*H,t:0,d:Math.random()<.5?-1:1};}
        else{star.t+=dt*1.5;var q=star.t,X=star.x+star.d*q*W*.36,Y=star.y+q*H*.13;
            var g=x.createLinearGradient(X,Y,X-star.d*W*.16,Y-H*.058);g.addColorStop(0,'rgba(255,255,255,'+Math.sin(Math.min(1,q)*Math.PI)+')');g.addColorStop(1,'rgba(190,215,255,0)');
            x.strokeStyle=g;x.lineWidth=1.8;x.lineCap='round';x.beginPath();x.moveTo(X,Y);x.lineTo(X-star.d*W*.16,Y-H*.058);x.stroke();if(q>=1){star=null;nextStar=rnd(7,24);}}
    }
    // ── Éclair ramifié ──
    function thunder(dt,box){
        if(!bolt)return;bolt.t+=dt;if(bolt.t>.42){bolt=null;return;}
        if(!bolt.p){var end=box.hz-box.top,b=box.b;bolt.p=[];if(b&&bolt.x*W>b[0]+b[2]*.2&&bolt.x*W<b[0]+b[2]*.8)end=Math.min(end,b[1]-box.top+b[3]*.06);
            (function grow(X,Y,to,w,lean){var l=[[X,Y]];while(Y<to){Y+=rnd(.02,.05)*H;X+=rnd(-1,1)*W*.045+lean*W*.012;l.push([X,Math.min(Y,to)]);if(w>1.2&&Math.random()<.3)grow(X,Y,Math.min(to,Y+rnd(.08,.22)*H),w*.42,rnd(-3,3));}bolt.p.push({l:l,w:w});})(bolt.x*W+rnd(-.1,.1)*W,-8,end,2.6,0);}
        var a=bolt.t<.09?1:(bolt.t<.14?.25:(bolt.t<.22?.95:Math.max(0,1-(bolt.t-.22)/.2)));x.lineJoin='round';x.lineCap='round';
        for(var k=0;k<4;k++)for(var i=0;i<bolt.p.length;i++){var s=bolt.p[i];x.globalAlpha=a*[.1,.14,.3,1][k];x.strokeStyle=k>2?'#fdfeff':'#a9c0ff';x.lineWidth=s.w*[9,5,2.6,1][k];x.beginPath();for(var j=0;j<s.l.length;j++)x[j?'lineTo':'moveTo'](s.l[j][0],s.l[j][1]);x.stroke();}
        x.globalAlpha=1;
    }
    // ── Petites bouffées : souffle, gouttes secouées, poussière ──
    function clouds(dt){
        for(var i=puffs.length-1;i>=0;i--){var p=puffs[i];p.t+=dt/p.d;if(p.t>=1){puffs.splice(i,1);continue;}
            p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=(p.g||0)*dt;p.vx*=1-1.6*dt*(p.g?.2:1);
            if(p.g){x.globalAlpha=1-p.t;x.fillStyle=p.c;x.beginPath();x.arc(p.x,p.y,p.r,0,TAU);x.fill();}
            else{var r=p.r*(.4+1.5*p.t);x.globalAlpha=p.a*Math.sin(Math.min(1,p.t*1.6+.12)*Math.PI*.62)*(1-p.t);x.drawImage(p.k==='dust'?(mars?dot('dustm',[[0,'rgba(226,134,82,.9)'],[.5,'rgba(206,112,70,.4)'],[1,'rgba(190,96,62,0)']]):dot('dust',[[0,'rgba(150,136,112,.9)'],[.5,'rgba(140,128,108,.4)'],[1,'rgba(130,120,100,0)']])):dot('steam',[[0,'rgba(255,255,255,.95)'],[.5,'rgba(255,255,255,.45)'],[1,'rgba(255,255,255,0)']]),p.x-r,p.y-r,r*2,r*2);}}
        x.globalAlpha=1;
    }
    // ── Trombes : un entonnoir d'anneaux qui tournent, de la poussière au pied, des débris en orbite ──
    var twisters=[];
    function twist(dt){
        for(var i=twisters.length-1;i>=0;i--){
            var w=twisters[i];w.t+=dt;if(!Weather._forcedRain)w.d=Math.min(w.d,w.t+.7);if(w.t>=w.d){twisters.splice(i,1);continue;}
            var a=Math.min(1,w.t/.8)*Math.min(1,(w.d-w.t)/.7);if(a<=0)continue;
            var cx=W*(.5+.42*Math.sin(w.t*w.v+w.p)+.07*Math.sin(w.t*1.7+w.p*3)),gy=H*(w.y+.025*Math.sin(w.t*.9+w.p)),h=H*w.h*Math.min(1,.35+a*.65),R=W*w.r,n=40,j,q,r,X,Y,g,k;
            var dir=Math.cos(w.t*w.v+w.p)>0?1:-1;
            for(j=n;j>=0;j--){
                q=j/n;r=R*(.07+.2*q+.73*Math.pow(q,2.3))*(1+.07*Math.sin(w.t*8+j*.9));X=cx+Math.sin(q*3.4+w.t*2.6)*R*.3*q-dir*q*q*R*.5;Y=gy-h*q;
                k=Math.round(168-40*q);x.globalAlpha=a*(.26+.12*(1-q));
                g=x.createLinearGradient(X-r,0,X+r,0);g.addColorStop(0,mars?'rgba('+(k-6)+','+(k-82)+','+(k-104)+',.9)':'rgba('+(k-46)+','+(k-44)+','+(k-34)+',.9)');g.addColorStop(.36,mars?'rgba('+(k+76)+','+(k+8)+','+(k-44)+',.75)':'rgba('+(k+42)+','+(k+38)+','+(k+38)+',.75)');g.addColorStop(1,mars?'rgba('+(k-40)+','+(k-100)+','+(k-108)+',.95)':'rgba('+(k-62)+','+(k-58)+','+(k-44)+',.95)');
                x.fillStyle=g;x.beginPath();x.ellipse(X,Y,r,r*.3+h/n*.75,0,0,TAU);x.fill();
                if(j%2){var s=w.t*(11-5*q)+j*1.9;x.globalAlpha=a*.34;x.strokeStyle=j%4===1?(mars?'#ffd9ae':'#e9e6e0'):(mars?'#6b2a26':'#3c3d48');x.lineWidth=1+1.5*q;x.beginPath();x.ellipse(X,Y,r*.97,r*.3,0,s%TAU,s%TAU+1.5);x.stroke();}
            }
            for(j=0;j<16;j++){
                q=.06+.62*((j*.37+w.t*.11)%1);var o=w.t*(7-3*q)+j*2.4;r=R*(.25+.62*q)*(1.15+.25*Math.sin(j*5));X=cx+Math.sin(q*3.4+w.t*2.6)*R*.3*q-dir*q*q*R*.5+Math.cos(o)*r;Y=gy-h*q+Math.sin(o)*r*.3;
                x.globalAlpha=a*(Math.sin(o)>-.2?.95:.3);x.save();x.translate(X,Y);x.rotate(o*1.7);x.fillStyle=(mars?['#7a2f24','#a8522f','#53202a','#c7743f']:['#5d7a2c','#7a5a34','#8d8474','#3f5522'])[j%4];x.fillRect(-3.2,-1.3,6.4,2.6);x.restore();
            }
            if(puffs.length<90&&Math.random()<dt*34)puffs.push({x:cx+rnd(-.5,.5)*R*.5,y:gy+rnd(-3,4),vx:rnd(-60,60),vy:rnd(-20,-4),r:rnd(9,18),d:rnd(.6,1.2),t:0,a:.5*a,k:'dust'});
        }
        x.globalAlpha=1;
    }
    // ── Fusée : js/world.js la fait voler ; ici la fumée, au ras du sol puis en traînée. Francis la suit des yeux ──
    function smoke(dt,f){
        if(!f||!f.fire||f.y<-40||f.space>.6)return;
        var low=f.ground-f.y<H*.12;
        if((low||f.back===undefined)&&puffs.length<150&&Math.random()<dt*70)for(var i=0;i<2;i++)puffs.push({x:f.x+rnd(-5,5),y:low?f.ground+rnd(-4,6):f.y+H*rnd(.05,.09),vx:rnd(-1,1)*(low?95:12),vy:rnd(-7,low?6:16),r:low?rnd(10,20):rnd(6,11),d:rnd(1,2.1),t:0,a:.7*f.fire,k:low&&mars?'dust':''});
        if(who&&!who.a.busy())who.a.lookAt((f.x-who.x)/(who.w*1.6),(f.y-H*.2-(who.y-who.h*.78))/(who.h*.8),.5);
    }

    // ── Mars : grains de sable emportés par la tempête, et un peu de poussière sous les pas ──
    function sand(n,dt){
        trim(grit,n.dust>.03?Math.round(Math.min(1.3,n.dust)*W*.3):0,function(){return {x:rnd(0,1.2)*W,y:rnd(0,1)*H,z:rnd(.4,1),p:rnd(0,9)};});
        if(grit.length){
            var l=Weather.light.land;x.lineCap='round';x.strokeStyle='rgb('+Math.round(255*Math.min(1,l[0]))+','+Math.round(184*l[1])+','+Math.round(124*l[2])+')';x.globalAlpha=.5*Math.min(1,n.dust);
            for(var k=0;k<2;k++){x.lineWidth=k?2.1:1.1;x.beginPath();for(var i=k;i<grit.length;i+=2){var g=grit[i],v=W*(.9+1.5*g.z)*(.5+n.gust);g.x-=v*dt;g.y+=Math.sin(t*3+g.p)*26*dt;if(g.x<-30){g.x=W+rnd(0,60);g.y=rnd(0,1)*H;}x.moveTo(g.x,g.y);x.lineTo(g.x+v*.022,g.y-2);}x.stroke();}
            x.globalAlpha=1;
        }
        if(who&&who.a.walkW>.5&&(steps-=dt)<0){steps=rnd(.1,.2);puffs.push({x:who.x-who.face*who.w*rnd(.05,.25),y:who.y-2,vx:-who.face*rnd(6,20),vy:rnd(-13,-4),r:rnd(4,8),d:rnd(.5,.9),t:0,a:.55,k:'dust'});}
    }
    // Une soucoupe passe au loin : elle file, s'arrête pour regarder, repart
    function saucer(dt){
        if(!flock){nextFlock-=dt;if(nextFlock<=0&&Weather.now.dust<.2)flock={d:Math.random()<.5?1:-1,x:0,q:0,y:rnd(.13,.27)*H,stop:rnd(.3,.7),s:rnd(.75,1.1)};return;}
        var f=flock;f.q+=dt/9;var q=f.q,u=q<.35?1-Math.pow(1-q/.35,3):(q<.65?1:1+Math.pow((q-.65)/.35,3)*1.6),px=(f.d>0?f.stop*u:1-f.stop*u)*(W+120)-60+(q>.35&&q<.65?Math.sin(t*2)*5:0),py=f.y+Math.sin(t*2.6)*3-(q>.65?Math.pow((q-.65)/.35,2)*H*.12:0),s=9*f.s,l=Weather.light,k=.62+.38*(1-l.night);
        x.save();x.translate(px,py);x.rotate(f.d*(q<.3||q>.68?.18:.05*Math.sin(t*2)));
        x.fillStyle='rgba(150,250,230,'+(.55+.3*l.night)+')';x.beginPath();x.arc(0,-s*.25,s*.62,Math.PI,TAU);x.fill();
        x.fillStyle=rgb([196,186,214],k);x.beginPath();x.ellipse(0,0,s*1.7,s*.5,0,0,TAU);x.fill();x.fillStyle=rgb([112,92,150],k);x.beginPath();x.ellipse(0,s*.14,s*1.5,s*.34,0,0,Math.PI);x.fill();
        for(var i=-1;i<2;i++){x.fillStyle=['#ffe27a','#7dffcf','#ff9ad2'][(i+1+Math.floor(t*5))%3];x.beginPath();x.arc(i*s*.95,s*.08*(1-Math.abs(i)),s*.15,0,TAU);x.fill();}
        x.restore();if(q>=1){flock=null;nextFlock=rnd(26,60);}
    }
    // Premier plan martien : cailloux, et pousses souples dont le bulbe s'allume le soir
    function sprouts(n,dt){
        var i,b;
        if(!blades){
            blades=[];
            for(i=0;i<Math.round(W/13);i++){var u=Math.random(),e=Math.pow(Math.abs(u*2-1),1.4);blades.push({k:1,x:u*W,w:rnd(3,9)*(.6+e),h:rnd(2,6)*(.6+e),c:Math.random(),y:rnd(-2,3)});}
            for(i=0;i<Math.round(W/20);i++){var v=(i+rnd(.1,.9))/Math.round(W/20),d=Math.pow(Math.abs(v*2-1),1.5);if(d>.1)blades.push({x:v*W,h:H*(.02+.055*d)*rnd(.6,1.15),p:rnd(0,TAU),lean:rnd(-.3,.3),c:Math.random(),push:0});}
        }
        breeze+=dt*(1.2+n.wind*1.4);var L=Weather.light.land,night=Weather.light.night,s=dot('spore',[[0,'rgba(190,255,240,1)'],[.25,'rgba(90,240,214,.6)'],[1,'rgba(60,220,200,0)']]);
        function lit(c,k){return 'rgb('+Math.round(c[0]*L[0]*(k||1))+','+Math.round(c[1]*L[1]*(k||1))+','+Math.round(c[2]*L[2]*(k||1))+')';}
        for(i=0;i<blades.length;i++){
            b=blades[i];
            if(b.k){x.fillStyle=lit([126,52,46],.75+.5*b.c);x.beginPath();x.ellipse(b.x,H+b.y,b.w,b.h,0,Math.PI,TAU);x.fill();x.fillStyle=lit([232,140,92],.9);x.globalAlpha=.7;x.beginPath();x.ellipse(b.x-b.w*.25,H+b.y-b.h*.45,b.w*.5,b.h*.3,-.2,Math.PI,TAU);x.fill();x.globalAlpha=1;continue;}
            var far=who?b.x-who.x:999,near=who&&Math.abs(far)<who.w*.42?(1-Math.abs(far)/(who.w*.42))*(far<0?-1:1):0;b.push+=(near-b.push)*Math.min(1,dt*5);
            var q=(b.lean+Math.sin(breeze+b.p)*(.12+.25*n.gust)-n.gust*.35+b.push)*b.h,X=b.x+q,Y=H+2-b.h*(1-.25*Math.abs(b.push)),R=1.8+b.h*.07;
            x.strokeStyle=lit(b.c<.5?[126,70,132]:[92,74,150],.95);x.lineCap='round';x.lineWidth=1.5+b.h*.035;x.beginPath();x.moveTo(b.x,H+3);x.quadraticCurveTo(b.x-q*.2,H-b.h*.6,X,Y);x.stroke();
            x.fillStyle=lit([70,206,190],.95+.35*night);x.beginPath();x.arc(X,Y,R,0,TAU);x.fill();x.fillStyle='rgba(230,255,250,.75)';x.beginPath();x.arc(X-R*.3,Y-R*.35,R*.34,0,TAU);x.fill();
            if(night>.2){var z=R*(4.2+Math.sin(t*1.7+b.p));x.globalCompositeOperation='lighter';x.globalAlpha=night*(.55+.3*Math.sin(t*1.7+b.p));x.drawImage(s,X-z,Y-z,z*2,z*2);x.globalCompositeOperation='source-over';x.globalAlpha=1;}
        }
    }

    // ── Herbe et fleurs du premier plan ──
    function meadow(){
        blades=[];var n=Math.round(W/3.6),i;
        for(i=0;i<n;i++){var u=i/(n-1)+rnd(-.01,.01),side=Math.pow(Math.abs(u*2-1),1.7);blades.push({x:u*W,h:H*(.016+.062*side)*rnd(.6,1.15),w:rnd(1.8,3.5)*(1+.4*side),p:rnd(0,TAU),lean:rnd(-.35,.35),c:Math.random(),fl:Math.random()<.085&&side>.12?1+Math.floor(Math.random()*3):0,push:0});}
        blades.sort(function(a,b){return b.h-a.h;});
    }
    function grass(n,dt){
        if(!blades)meadow();breeze+=dt*(1.5+n.wind*1.6);
        var l=Weather.light,L=l.land,white=n.snowed,summer=n.season==='printemps'||n.season==='ete',i,b;
        var pal=[];for(i=0;i<4;i++){var k=.72+.16*i,c=n.season==='automne'?[66+18*i,82+12*i,28]:[24+14*i,74+20*i,34+4*i];pal.push('rgb('+Math.round(c[0]*k*L[0]*(1-white*.2)+white*88*L[0])+','+Math.round(c[1]*k*L[1]*(1-white*.2)+white*88*L[1])+','+Math.round(c[2]*k*L[2]+white*112*L[2])+')');}
        for(i=0;i<blades.length;i++){
            b=blades[i];var far=who?b.x-who.x:999,near=who&&Math.abs(far)<who.w*.42?(1-Math.abs(far)/(who.w*.42))*(far<0?-1:1):0;b.push+=(near-b.push)*Math.min(1,dt*7);
            var s=(b.lean+Math.sin(breeze+b.p+b.x*.02)*(.1+.3*n.gust)-n.gust*.5+b.push*1.1)*b.h,h=b.h*(1-.35*Math.abs(b.push))*(1-.14*white),X=b.x+s,Y=H+2-h,w=b.w;
            x.fillStyle=pal[Math.floor(b.c*3.99)];x.beginPath();x.moveTo(b.x-w,H+3);x.quadraticCurveTo(b.x-w*.5+s*.2,H-h*.5,X,Y);x.quadraticCurveTo(b.x+w*.6+s*.25,H-h*.5,b.x+w,H+3);x.fill();
            if(white>.15&&b.c>.55&&h>9){x.strokeStyle=rgb([246,250,255],Math.min(1,.2+.85*(L[0]+L[2])/2),white*.8);x.lineWidth=w*.42;x.lineCap='round';x.beginPath();x.moveTo(b.x+s*.62,H-h*.74);x.lineTo(X,Y+1);x.stroke();}
            if(b.fl&&summer&&white<.1){ // pâquerette, bouton d'or, coquelicot
                var r=2.6+b.h*.055,j,shut=l.night*.55;x.save();x.translate(X,Y);x.rotate(s*.02);x.scale(1,.82);
                var tint=function(c){return 'rgb('+Math.round(c[0]*L[0])+','+Math.round(c[1]*L[1])+','+Math.round(c[2]*L[2])+')';};
                x.fillStyle=tint([[255,255,250],[255,214,60],[236,72,56]][b.fl-1]);
                if(b.fl===1)for(j=0;j<9;j++){x.save();x.rotate(j/9*TAU);x.beginPath();x.ellipse(r*.75*(1-shut),0,r*.62*(1-shut*.4),r*.25,0,0,TAU);x.fill();x.restore();}
                else for(j=0;j<5;j++){x.beginPath();x.arc(Math.cos(j/5*TAU)*r*.5*(1-shut),Math.sin(j/5*TAU)*r*.5*(1-shut),r*.52,0,TAU);x.fill();}
                x.fillStyle=tint(b.fl===3?[40,22,28]:[250,186,40]);x.beginPath();x.arc(0,0,r*.34,0,TAU);x.fill();x.restore();
            }
        }
    }

    return {
        // where : 'game', 'splash' (accueil) ou 'farm' (devant les poules de l'enclos)
        move:function(where){
            host=where==='farm'?'farm-scene':(where==='splash'?'splash-screen':'scene');
            var h=document.getElementById(host);if(!h)return;
            if(cv){cv.parentNode.removeChild(cv);h.appendChild(cv);}drops=[];hits=[];flakes=[];flies=[];puffs=[];twisters=[];bolt=flock=null;blades=null;W=0;
        },
        draw:function(dt,box,farm,flight){
            var h=document.getElementById(host);if(!h)return;
            if(!cv){cv=document.createElement('canvas');cv.id='ambiance';x=cv.getContext('2d');h.appendChild(cv);}
            var d=Math.min(1.75,window.devicePixelRatio||1),w=Math.round(box.w*d),e=Math.round(box.sh*d);
            if(cv.width!==w||cv.height!==e){cv.width=w;cv.height=e;W=box.w;H=box.sh;D=d;blades=null;}
            if(!W){W=box.w;H=box.sh;D=d;}
            t+=dt;x.setTransform(D,0,0,D,0,0);x.clearRect(0,0,W,H);
            var n=Weather.now,m=Weather.mars();who=pet(farm);if(m!==mars){mars=m;blades=flock=null;bits=[];flies=[];glow=[];nextFlock=14;}
            if(flight&&flight.shift!==undefined){ // en route vers Mars : le sol s'éloigne et emporte la fumée avec lui
                for(var i=0;i<puffs.length;i++)puffs[i].y+=flight.drop;
                smoke(dt,flight);clouds(dt);if(flight.shift<H*.4){x.translate(0,flight.shift);if(mars)sprouts(n,dt);else grass(n,dt);}return;
            }
            if(mars&&!farm)saucer(dt);else if(!mars)birds(n,dt,box);
            thunder(dt,box);twist(dt);smoke(dt,flight);sparks(n,dt,farm);
            if(!mars||farm)flutter(n,dt,farm);
            clouds(dt);if(!mars)drift(n,dt);else if(!farm)sand(n,dt);
            snow(n,dt);rain(n,dt,farm);
            if(!farm){if(mars)sprouts(n,dt);else grass(n,dt);}
        },
        bolt:function(X){bolt={x:X,t:0};},
        tornado:function(n,secs){twisters=[];for(var i=0;i<n;i++)twisters.push({t:-.35*i,d:secs-.3*i,p:i*2.1+rnd(0,1),v:rnd(.5,.85)*(i%2?1:-1),y:[.8,.9,.73][i%3],h:[.66,.8,.55][i%3],r:[.17,.23,.13][i%3]});twisters.sort(function(a,b){return a.y-b.y;});},
        // Souffle visible par temps froid ; x,y dans la scène, d : direction
        breath:function(X,Y,d){for(var i=0;i<4;i++)puffs.push({x:X,y:Y,vx:d*rnd(12,30),vy:rnd(-9,-2),r:rnd(5,9),d:rnd(.9,1.5),t:-.06*i,a:.5});},
        // Gouttes ou neige qui giclent quand il s'ébroue
        splash:function(X,Y,r,c){for(var i=0;i<26;i++){var a=rnd(0,TAU),v=rnd(40,150);puffs.push({x:X+Math.cos(a)*r*.6,y:Y+Math.sin(a)*r*.6,vx:Math.cos(a)*v,vy:Math.sin(a)*v-60,g:380,r:rnd(1,2.3),d:rnd(.5,.9),t:0,c:c||'#d9ecff'});}},
        pet:function(){return who;}
    };
})();

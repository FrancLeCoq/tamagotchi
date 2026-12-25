// ═══════════════════════════════════════════════════════════
// FOXES — La meute de l'événement « renard ».
//
// Les renards arrivent par vagues, encerclent Francis, rampent, s'arrêtent pour
// l'observer, traversent au galop et bondissent vers lui. Le cercle se resserre
// avec le temps. Quand le chasseur arrive : sursaut, puis débandade.
//
// Le sol est vu en perspective : plus un renard est haut dans la scène, plus il
// est loin, donc petit et lent. Trois calques le font passer derrière le
// bâtiment, derrière Francis ou devant lui.
//
//   Foxes.start(scene)   Foxes.flee()   Foxes.stop()
// ═══════════════════════════════════════════════════════════
var Foxes=(function(){
    var COUNT=9,NEAR=.15; // échelle du dessin tout au premier plan
    var SPEED={run:300,trot:100,stalk:27},ACCEL={run:640,trot:260,stalk:90};
    var scene=null,layers=[],pack=[],puffs=[],run=0,time=0,cool=0,fleeing=false;
    var W=0,H=0,D=1,top=0,yFar=0,yNear=0,yBase=0,size=1,prey={x:0,y:0},frame=0;

    function rnd(a,b){return a+Math.random()*(b-a);}
    function clamp(v,a,b){return v<a?a:(v>b?b:v);}
    // Distance au sol : la profondeur est écrasée de moitié à l'écran
    function far(ax,ay,bx,by){var dx=ax-bx,dy=(ay-by)*2;return Math.sqrt(dx*dx+dy*dy);}
    function depth(y){return clamp((y-yFar)/(yNear-yFar),0,1);}
    function scaleAt(y){return (.4+.6*depth(y))*size;} // 1 = premier plan

    function measure(){
        var s=scene.getBoundingClientRect(),b=document.querySelector('#layer-building img');
        W=scene.clientWidth;H=scene.clientHeight;D=Math.min(2,window.devicePixelRatio||1);
        size=clamp(Math.min(W/393,H/600),.5,1.2)*(typeof App!=='undefined'&&App._isDesktop?.75:1);
        top=Math.round(H*.48);yFar=H*.665;yNear=H*.985;
        yBase=b?clamp(b.getBoundingClientRect().bottom-s.top-4,yFar,H*.8):yFar;
        for(var i=0;i<layers.length;i++){
            var c=layers[i],w=Math.round(W*D),h=Math.round((H-top)*D);
            if(c.width!==w||c.height!==h){c.width=w;c.height=h;c.style.cssText='position:absolute;left:0;top:'+top+'px;width:'+W+'px;height:'+(H-top)+'px;pointer-events:none;z-index:'+c._z;}
        }
    }

    // Où est Francis (point du sol entre ses pattes)
    function track(){
        var s=scene.getBoundingClientRect(),p=document.getElementById('pet-wrapper').getBoundingClientRect(),r=Renderer.actor&&Renderer.actor.rig;
        prey.x=p.left-s.left+p.width/2;
        prey.y=p.bottom-s.top-(r?(r.h-r.gy)/r.h*p.height:0);
    }

    // ═══ DÉCISIONS ═══
    // Une place libre autour de Francis : loin des autres renards, à bonne distance de lui
    function spot(f,want){
        var best=null,top=-1e9;
        for(var n=0;n<12;n++){
            var x=rnd(.05,.95)*W,y=yFar+(yNear-yFar)*Math.pow(Math.random(),.8),gap=1e9,i;
            for(i=0;i<pack.length;i++)if(pack[i]!==f)gap=Math.min(gap,far(x,y,pack[i].tx,pack[i].ty));
            var d=far(x,y,prey.x,prey.y),score=Math.min(gap,150*scaleAt(y))-Math.abs(d-want)*.4;
            if(y>prey.y-12&&Math.abs(x-prey.x)<85*size)score-=140; // ne pas masquer Francis
            if(score>top){top=score;best=[x,y];}
        }
        return best;
    }
    function go(f,gait,x,y){f.mode='move';f.gait=gait;f.tx=x;f.ty=y;f.bend=rnd(-.7,.7);f.t=6;f.a.setState(gait==='stalk'?'stalk':'idle');}
    function watch(f,sec){
        f.mode='watch';f.t=sec;f.a.setState(Math.random()<.35?'stalk':'idle');
        var r=Math.random();if(r<.3)f.a.play('tilt');else if(r<.5)f.a.play('peck'); // penche la tête, ou renifle le sol
    }
    function next(f){
        var s=scaleAt(f.y),d=far(f.x,f.y,prey.x,prey.y),want=230-110*Math.min(1,time/9),r=Math.random(),p;
        if(cool<=0&&time>3&&d>80*s&&d<210*s&&Math.abs(f.y-prey.y)<55&&f.y>yBase){
            cool=rnd(1.3,2.8);f.mode='pounce';f.t=0;f.x0=f.x;f.y0=f.y;f.hit=false;
            var side=f.x<prey.x?-1:1,reach=Math.min(130*s,Math.abs(f.x-prey.x)-60*s);
            f.x1=f.x-side*Math.max(20*s,reach);f.y1=f.y+(prey.y-f.y)*.4;f.tx=f.x1;f.ty=f.y1;
            f.vx=f.vy=0;f.a.setState('idle');f.a.look(-side);f.a.play('pounce');return;
        }
        if(f.was!=='watch'&&r<.5){f.was='watch';watch(f,rnd(.5,1.5));return;}
        f.was='move';
        if(r<.68){ // rampe vers lui, un peu de biais
            var k=Math.min(.5,Math.max(0,(d-95*s)/d)),q=rnd(-26,26);
            go(f,'stalk',f.x+(prey.x-f.x)*k+q*.5,clamp(f.y+(prey.y-f.y)*k+q*.5,yFar,yNear));f.t=rnd(1.2,2.6);
        }else{p=spot(f,want*rnd(.8,1.3));go(f,far(f.x,f.y,p[0],p[1])>150*s?'run':'trot',p[0],p[1]);}
    }

    // ═══ MOUVEMENT ═══
    function face(f,dx,dt){
        f.turn-=dt;var dir=dx<0?-1:1;
        if(f.a.facing!==dir&&f.turn<=0){f.a.look(dir);f.turn=.35;}
    }
    function steer(f,dt,s){
        var dx=f.tx-f.x,dy=(f.ty-f.y)*2,left=Math.sqrt(dx*dx+dy*dy),A=ACCEL[f.gait]*s;
        if(left<5*s)return true;
        // Trajectoire courbe, qui se redresse à l'approche ; freinage avant l'arrivée
        var b=f.bend*Math.min(1,left/(140*s)),c=Math.cos(b),q=Math.sin(b),v=SPEED[f.gait]*s*f.zeal;
        if(!f.gone)v=Math.min(v,Math.sqrt(1.5*A*left));
        var ax=(dx*c-dy*q)/left*v-f.vx,ay=(dx*q+dy*c)/left*v-f.vy,m=Math.sqrt(ax*ax+ay*ay);
        if(m>A*dt){ax*=A*dt/m;ay*=A*dt/m;}
        f.vx+=ax;f.vy+=ay;
        if(Math.abs(f.vx)>12*s)face(f,f.vx,dt);
        return false;
    }
    function brake(f,dt,s){var k=Math.exp(-dt*7);f.vx*=k;f.vy*=k;}

    function step(f,dt){
        var s=scaleAt(f.y),a=f.a;
        f.t-=dt;
        if(f.mode==='wait'){if(f.t<=0)go(f,'run',f.tx,f.ty);else return;}
        else if(f.mode==='move'){if(steer(f,dt,s)||(f.t<=0&&!f.gone))next(f);}
        else if(f.mode==='watch'){brake(f,dt,s);face(f,prey.x-f.x,dt);if(f.t<=0)next(f);}
        else if(f.mode==='pounce'){
            var u=-f.t/1.25,k=clamp((u-.42)/.42,0,1);
            f.x=f.x0+(f.x1-f.x0)*k;f.y=f.y0+(f.y1-f.y0)*k;f.lx=f.x;f.ly=f.y; // en l'air : les pattes ne marchent pas
            if(u>.5&&!f.hit){f.hit=true;Renderer.startled(f.x-prey.x);}
            if(u>1){var side=f.x<prey.x?-1:1;go(f,'run',clamp(prey.x+side*rnd(150,250)*size,.05*W,.95*W),clamp(f.y+rnd(-60,20),yFar,yNear));} // et se replie
        }
        else if(f.mode==='startle'){brake(f,dt,s);if(f.t<=0){a.setState('idle');go(f,'run',f.edge,f.ty);f.gone=true;f.bend=rnd(-.2,.2);}else if(f.t<.42&&!f.hop){f.hop=true;a.play('startle');}}
        f.x+=f.vx*dt;f.y+=f.vy*dt/2;
        if(!f.gone)f.y=clamp(f.y,yFar,yNear);
        a.walk(far(f.lx,f.ly,f.x,f.y)/(NEAR*s));f.lx=f.x;f.ly=f.y;
        var ph=a.phase;a.update(dt);
        // Poussière à chaque foulée de galop
        if(a.phase<ph&&Math.abs(f.vx)>170*s)puffs.push({x:f.x-a.facing*34*s,y:f.y,s:s,t:0});
    }
    // Les renards gardent leurs distances entre eux, et n'entrent pas dans Francis
    function spread(dt){
        var ease=Math.min(1,dt*5),i,j;
        for(i=0;i<pack.length;i++){
            var A=pack[i];if(A.mode==='pounce'||A.mode==='wait'||A.gone)continue;
            for(j=0;j<pack.length;j++){
                var B=pack[j];if(i===j||B.mode==='wait')continue;
                var d=far(A.x,A.y,B.x,B.y),min=92*scaleAt(A.y);
                if(d<min&&d>.1){A.x+=(A.x-B.x)/d*(min-d)*ease*.5;A.y+=(A.y-B.y)/d*(min-d)*ease*.5;}
            }
            var e=far(A.x,A.y,prey.x,prey.y),near=78*scaleAt(A.y);
            if(e<near&&e>.1){A.x+=(A.x-prey.x)/e*(near-e)*ease;A.y+=(A.y-prey.y)/e*(near-e)*ease;}
        }
    }

    // ═══ DESSIN ═══
    function layerOf(y){return y<yBase?0:(y<=prey.y?1:2);}
    function draw(dt){
        var i,p,g,list=[],cx=layers.map(function(c){return c.getContext('2d');});
        // Un calque resté vide n'est pas effacé : le navigateur n'a alors rien à recomposer
        for(i=0;i<cx.length;i++)if(layers[i]._on){cx[i].clearRect(0,0,layers[i].width,layers[i].height);layers[i]._on=false;}
        for(i=puffs.length-1;i>=0;i--){
            p=puffs[i];p.t+=dt/.55;if(p.t>=1){puffs.splice(i,1);continue;}
            var l=layerOf(p.y);g=cx[l];layers[l]._on=true;g.fillStyle='rgba(232,226,176,'+(.42*(1-p.t)).toFixed(3)+')';
            for(var n=0;n<3;n++){g.beginPath();g.arc((p.x+(n-1)*9*p.s)*D,(p.y-top-(3+11*p.t*(1+n%2))*p.s)*D,(4+7*p.t)*p.s*D,0,7);g.fill();}
        }
        var up=pack.slice().sort(function(a,b){return a.y-b.y;}); // les plus proches par-dessus
        for(i=0;i<up.length;i++){
            if(up[i].mode==='wait')continue;
            var o=layerOf(up[i].y);layers[o]._on=true;
            list.push({a:up[i].a,ctx:cx[o],x:up[i].x*D,y:(up[i].y-top)*D,k:NEAR*scaleAt(up[i].y)*D});
        }
        return list;
    }

    // Une image : appelée par le moteur, renvoie les renards à dessiner
    function tick(dt){
        if(!layers.length||!layers[0].parentNode){stop();return null;} // décor nettoyé ailleurs (fin d'événement, nouvelle partie)
        time+=dt;cool-=dt;
        if(frame++%15===0||!W)measure();
        track();
        for(var i=0;i<pack.length;i++)step(pack[i],dt);
        spread(dt);
        pack=pack.filter(function(f){return !(f.gone&&(f.x<-90*size||f.x>W+90*size));});
        var list=draw(dt);
        if(fleeing&&!pack.length&&!puffs.length){stop();return null;}
        return list;
    }

    function start(el){
        stop();scene=el;time=0;cool=0;fleeing=false;
        // Calques : derrière le bâtiment, derrière Francis, devant Francis
        [2,4,6].forEach(function(z){var c=document.createElement('canvas');c.className='evt-fox evt-tmp';c._z=z;c._on=true;scene.appendChild(c);layers.push(c);});
        measure();track();
        for(var i=0;i<COUNT;i++){
            var f={a:new Puppet.Actor('renards'),mode:'wait',gait:'run',vx:0,vy:0,turn:0,bend:0,zeal:rnd(.85,1.2),was:'',tx:0,ty:0};
            f.a.tempo=1.2;
            // Trois éclaireurs, puis une vague de chaque côté
            f.t=i<3?.1+i*.35:(i<6?1.3+rnd(0,.7):2.6+rnd(0,.9));
            var p=spot(f,190);f.tx=p[0];f.ty=p[1];
            var left=i<3?i%2===0:i<6;
            f.x=left?-70*size:W+70*size;f.y=clamp(p[1]+rnd(-40,40),yFar,yNear);f.lx=f.x;f.ly=f.y;
            f.a.look(left?1:-1);f.a.face=f.a.facing;
            pack.push(f);
        }
        var id=++run;Puppet.join(function(dt){return id===run?tick(dt):null;});
    }
    function flee(){
        if(!layers.length)return;
        fleeing=true;
        layers.forEach(function(c){c.className='evt-fuite';}); // ne pas être effacés avec le reste du décor
        pack=pack.filter(function(f){return f.mode!=='wait';});
        pack.forEach(function(f){
            f.mode='startle';f.t=.42+rnd(0,.5);f.hop=false;f.zeal=rnd(1.3,1.6);
            f.edge=(f.x<W/2)===(Math.random()<.85)?-130*size:W+130*size;f.ty=clamp(f.y+rnd(-25,25),yFar,yNear);
        });
    }
    function stop(){
        run++;
        layers.forEach(function(c){if(c.parentNode)c.parentNode.removeChild(c);});
        layers=[];pack=[];puffs=[];
    }
    return {start:start,flee:flee,stop:stop,_pack:function(){return pack;}};
})();

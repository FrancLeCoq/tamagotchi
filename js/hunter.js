// ═══════════════════════════════════════════════════════════
// HUNTER — Le chasseur de l'événement « renard ».
//
// Il accourt, freine, lève son fusil et tire en l'air ; les renards détalent. Il court
// après les retardataires, tire un second coup de semonce, surveille le terrain, puis
// salue Francis. Il repart d'un pas tranquille quand le compte à rebours est écoulé.
// Aucun renard n'est touché : il ne vise que le ciel.
//
//   Hunter.start(scene)   Hunter.leave()   Hunter.stop()   Hunter.where()  sa position, en px dans la scène
// ═══════════════════════════════════════════════════════════
var Hunter=(function(){
    var RUN=560,WALK=250,BARREL=[76,152]; // vitesses en pixels du dessin par seconde ; bout du canon dans le dessin
    var scene=null,el=null,a=null,run=0,plan=[],now=null,t=0,x=0,v=0,skid=false,W=0,H=0,w=0,going=false;

    function clamp(v,a,b){return v<a?a:(v>b?b:v);}
    function scared(on){if(typeof Renderer!=='undefined')Renderer.setEventMood(on?'scared':null);}

    // ── Déplacement : il se tourne, prend son élan, freine à l'approche. Vrai une fois arrivé. ──
    function go(to,speed,dt){
        var left=Math.abs(to-x),dir=to<x?-1:1,max=speed*(a.k||.4);
        if(left<.5){v=0;return true;}
        if(a.facing!==dir){v=0;a.look(dir);}
        var want=Math.min(max,Math.sqrt(3.4*max*left)+5);
        if(a.face!==a.facing)want*=Math.max(.08,a.face*dir);
        v+=clamp(want-v,-max*5*dt,max*2.8*dt);
        var d=Math.min(left,v*dt);x+=dir*d;a.walk(d/(a.k||.4));
        // il plante les talons un peu avant de s'arrêter
        if(speed===RUN&&!skid&&left<v*.26){skid=true;a.play('skid');dust(dir);}
        return false;
    }
    function place(){el.style.transform='translateX('+(x-w/2).toFixed(2)+'px)';}

    // ── Effets ──
    function bit(X,Y,size,css,frames,ms,delay){
        var b=document.createElement('div');b.className='evt-tmp';
        b.style.cssText='position:absolute;pointer-events:none;z-index:4;border-radius:50%;opacity:0;width:'+size+'px;height:'+size+'px;left:'+(X-size/2)+'px;top:'+(Y-size/2)+'px;'+css;
        scene.appendChild(b);
        if(!b.animate){b.remove();return;}
        b.animate(frames,{duration:ms,delay:delay||0,easing:'ease-out',fill:'both'}).onfinish=function(){if(b.parentNode)b.remove();};
    }
    function dust(dir){
        var y=el.offsetTop+el.offsetHeight*.88;
        for(var i=0;i<6;i++)bit(x+dir*(w*.12+i*4),y-i%2*4,w*.13,'background:rgba(232,226,176,.5);',[{opacity:.7,transform:'scale(.4)'},{opacity:0,transform:'translate('+dir*(12+i*9)+'px,'+(-6-i*3)+'px) scale(1.7)'}],560,i*45);
    }
    // Coup de semonce : flamme, fumée qui monte, détonation
    function shoot(all){
        a.play('shot');
        var q=a.at(BARREL[0],BARREL[1]),up=a.at(BARREL[0]-4,BARREL[1]-60),X=x-w/2+q[0]*w,Y=el.offsetTop+q[1]*el.offsetHeight;
        var dx=(up[0]-q[0])*w,dy=(up[1]-q[1])*el.offsetHeight,m=Math.sqrt(dx*dx+dy*dy)||1,s=w*.42,i;dx/=m;dy/=m;
        bit(X+dx*s*.1,Y+dy*s*.1,s*2.1,'background:radial-gradient(circle,rgba(255,240,190,.85),rgba(255,190,90,.35) 35%,rgba(255,170,60,0) 70%);mix-blend-mode:screen;',[{opacity:1,transform:'scale(.5)'},{opacity:.9,transform:'scale(1)',offset:.3},{opacity:0,transform:'scale(1.2)'}],190);
        bit(X+dx*s*.16,Y+dy*s*.16,s*.62,'background:radial-gradient(circle,#fff 0 18%,#ffe680 38%,#ff9a1f 60%,rgba(255,110,0,0) 74%);clip-path:polygon(50% 0,60% 30%,88% 12%,72% 42%,100% 55%,70% 62%,78% 95%,50% 74%,22% 95%,30% 62%,0 55%,28% 42%,12% 12%,40% 30%);border-radius:0;',
            [{opacity:1,transform:'scale(.4) rotate(0deg)'},{opacity:1,transform:'scale(1.15) rotate(12deg)',offset:.45},{opacity:0,transform:'scale(.9) rotate(20deg)'}],150);
        for(i=0;i<9;i++){
            var far=s*(.25+.17*i),side=(i%3-1)*s*.12;
            bit(X+dx*6,Y+dy*6,s*(.34+.06*(i%4)),'background:radial-gradient(circle,rgba(252,252,252,.95),rgba(206,210,218,.75) 50%,rgba(196,201,212,0) 72%);',
                [{opacity:0,transform:'scale(.3)'},{opacity:1,transform:'translate('+(dx*far*.6+side*.5)+'px,'+(dy*far*.6)+'px) scale(1)',offset:.18},{opacity:0,transform:'translate('+(dx*far+side*2+s*.2)+'px,'+(dy*far-s*.35)+'px) scale(2.1)'}],1300+i*90,i*16);
        }
        noise();Foxes.bang(all);
        if(typeof Renderer!=='undefined'&&Renderer.startled)Renderer.startled(x-(Foxes.ground()||{x:W/2}).x);
    }
    // Détonation fabriquée sur place, sans fichier : un claquement, puis un grondement qui s'éteint
    var ac=null;
    function noise(){
        if(typeof App==='undefined'||!App.soundOn||document.hidden)return;
        try{
            ac=ac||new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume().catch(function(){});
            var n=ac.sampleRate*.9|0,b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0),q=0,i,T;
            for(i=0;i<n;i++){T=i/ac.sampleRate;var r=Math.random()*2-1;q+=(r-q)*.09;d[i]=(r*Math.exp(-T*70)*.8+q*3.2*Math.exp(-T*9)+Math.sin(TAU*(95-60*T)*T)*.5*Math.exp(-T*16))*Math.min(1,i/40);}
            var s=ac.createBufferSource(),g=ac.createGain();s.buffer=b;g.gain.value=.2;s.connect(g);g.connect(ac.destination);s.start();
        }catch(e){}
    }
    var TAU=Math.PI*2;

    // ── Le scénario : chaque étape renvoie vrai quand elle est finie ──
    function wait(sec,first){return function(dt,q){if(q===0&&first)first();return q>=sec;};}
    function toward(at,speed){return function(dt,q){if(q===0){skid=false;if(speed===RUN)a.setState('idle');}return go(at*W,speed,dt);};}
    function facing(X){if(Math.abs(X-x)>w*.12)a.look(X-x);}
    function script(){
        return [
            toward(.62,RUN),
            wait(.42,function(){a.setState('guard');}),
            wait(.5,function(){a.setState('aim');}),
            wait(.8,function(){shoot(false);}),
            // il court après ceux qui restent, dans l'autre sens
            toward(.36,RUN),
            wait(.36,function(){a.setState('guard');}),
            wait(.5,function(){a.setState('aim');}),
            wait(.75,function(){shoot(true);}),
            // plus personne ? il suit le dernier des yeux et guette
            wait(1.9,function(){a.setState('guard');a.play('scan');var f=Foxes.near(x);if(f)facing(f[0]);}),
            wait(.5,function(){a.setState('idle');scared(false);var g=Foxes.ground()||{x:W/2};facing(g.x);if(typeof Renderer!=='undefined'&&Renderer.relieved)Renderer.relieved(x-g.x);}),
            wait(2.2,function(){a.play('cheer');}),
            wait(1e9,function(){a.auto=['nod','wave','scan'];a.nextGest=.6;})
        ];
    }
    function tick(dt){
        if(!el||!el.parentNode){stop();return null;} // décor nettoyé ailleurs
        if(scene.clientWidth!==W||scene.clientHeight!==H)fit();
        if(now===null)now=plan.shift()||wait(1e9);
        var f=Foxes.near(x);
        if(f&&a.state!=='aim'&&!a.busy())a.lookAt((f[0]-x)/(W*.6),.15,.4); // il suit les fuyards des yeux
        if(now(dt,t)){now=null;t=0;}else t+=dt;
        if(el)place();
        return [];
    }

    // Taille et place dans la scène ; refait si l'écran tourne
    function fit(){
        var k=W?1/W:0,p=document.getElementById('pet-wrapper'),g=Foxes.ground();W=scene.clientWidth||360;H=scene.clientHeight||500;x*=k*W;
        // nettement plus grand que Francis, même quand la scène est basse
        var h=Math.max(H*.68,Math.min(H*.88,(p?p.getBoundingClientRect().height:0)*1.9)),foot=clamp(g?g.y-H*.012:H*.93,H*.86,H*.95);
        w=h*467/700; // 467×700 : taille de l'image
        // les pieds un rien derrière ceux de Francis ; devant le bâtiment
        el.style.cssText='position:absolute;left:0;top:'+(foot-h*612/700).toFixed(1)+'px;height:'+h.toFixed(1)+'px;width:'+w.toFixed(1)+'px;z-index:4;pointer-events:none';
    }
    function start(s){
        stop();scene=s;going=false;
        el=Puppet.create('assets/events/chasseur.png','width:100%;height:100%');a=el.actor;
        el.className='evt-hunter evt-tmp';fit();
        x=-w*.6;v=0;t=0;now=null;plan=script();place();
        scene.appendChild(el);
        var id=++run,first=true;
        Puppet.join(function(dt){if(id!==run)return null;if(first){first=false;scared(true);}return tick(dt);});
    }
    // Il s'en va : le fusil redescend, il se tourne et repart tranquillement
    function leave(){
        if(!el||going)return;going=true;a.auto=false;Foxes.flee();scared(false);
        plan=[function(dt,q){if(q===0)a.setState('idle');return !a.busy()||q>1.2;},function(dt){return go(W+w*.7,WALK*1.25,dt);},function(){stop();return true;}];now=null;t=0;
    }
    function stop(){run++;if(el&&el.parentNode)el.remove();el=a=null;plan=[];now=null;}
    return {start:start,leave:leave,stop:stop,where:function(){return el?x:-60;}};
})();

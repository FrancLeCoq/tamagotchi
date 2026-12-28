// ═══════════════════════════════════════════════════════════
// GUIDE — la visite de départ : Francis explique lui-même, en quelques bulles, comment gagner des pièces et
// comment les dépenser. On apprend en faisant : le toucher, puis l'envoyer chercher une première trouvaille.
//
// Une seule fois par appareil (clé francis_guide), puis à la demande dans « Plus ». Le reste de l'écran s'assombrit,
// sauf Francis et ce dont il parle. Tant que la visite est ouverte : pas d'événement ni d'autre trouvaille.
// ═══════════════════════════════════════════════════════════
var Guide=(function(){
    var KEY='francis_guide',GIFT=50,TAPS=3;
    var STEPS=[
        {k:'gd_hi',go:'gd_go',gest:'flap'},
        {k:'gd_tap',act:'pet'},
        {k:'gd_find',act:'find'},
        {k:'gd_album',at:['btn-album']},
        {k:'gd_care',at:['row','btn-envelope']},
        {k:'gd_roost',at:['btn-jouer']},
        {k:'gd_hens',at:['btn-enclos-badge']},
        {k:'gd_house',at:['btn-housing']},
        {k:'gd_end',go:'gd_bye',gest:'joy'}
    ];
    var el=null,ui={},i=-1,raf=0,last=0,holes=[],text='',typed=0,taps=0,moved=false,wait=0,look=0,timer=0,hush=false,pos=null,fresh=true;
    function flag(v){try{if(v)localStorage.setItem(KEY,v);return localStorage.getItem(KEY);}catch(e){return '2';}} // stockage refusé : on n'insiste pas
    function step(){return STEPS[i];}
    function build(){
        el=document.createElement('div');el.id='guide';el.className='hidden';
        el.innerHTML='<svg class="guide-dim"><mask id="guide-m"><rect width="100%" height="100%" fill="#fff"/><rect fill="#000"/><rect fill="#000"/><rect fill="#000"/></mask><rect width="100%" height="100%" mask="url(#guide-m)"/></svg><div class="guide-hand">👆</div>'+
            '<div class="guide-bubble"><i class="guide-tail"></i><b class="guide-name">Francis</b><p><span></span><span class="guide-rest"></span></p><div class="guide-foot"><button class="guide-skip"></button><span class="guide-dots"></span><button class="guide-next"></button><span class="guide-count"></span></div></div>';
        document.body.appendChild(el);
        function q(s){return el.querySelector(s);}
        ui={cuts:[].slice.call(el.querySelectorAll('mask rect')).slice(1),hand:q('.guide-hand'),bub:q('.guide-bubble'),tail:q('.guide-tail'),said:q('p span'),rest:q('.guide-rest'),skip:q('.guide-skip'),dots:q('.guide-dots'),next:q('.guide-next'),count:q('.guide-count')};
        ui.next.addEventListener('click',function(e){e.stopPropagation();if(typed<text.length){typed=text.length;return;}go(i+1);});
        ui.skip.addEventListener('click',function(e){e.stopPropagation();stop();});
        el.addEventListener('click',function(e){tap(e.clientX,e.clientY);});
    }
    // Un appui pendant la visite : seuls Francis et la trouvaille répondent, à leur tour
    function tap(cx,cy){
        var s=step();if(typed<text.length)typed=text.length;
        if(!s||hush)return;
        if(s.act==='pet'&&App._nearPet(cx,cy)){
            App.tapPet(cx,cy);taps++;ui.count.textContent=taps+' / '+TAPS;
            if(taps>=TAPS){hush=true;later(750);}
        }else if(s.act==='find'&&Garden.tap(cx,cy)){hush=true;later(9000);} // la suite vient quand il l'a ramassée
    }
    function later(ms){var n=i+1;clearTimeout(timer);timer=setTimeout(function(){go(n);},ms);}
    function go(n){
        clearTimeout(timer);if(n>=STEPS.length){finish();return;}
        i=n;var s=step(),a=Renderer.actor,gift=flag()!=='2';
        fresh=hush||n===0;hush=false;taps=0;typed=0;wait=.12;look=0;moved=false;
        text=I18n.t(s.k==='gd_end'&&gift?'gd_gift':s.k,{n:GIFT});
        ui.next.textContent=I18n.t(s.go||'gd_next');ui.next.classList.toggle('hidden',!!s.act);
        ui.count.classList.toggle('hidden',s.act!=='pet');ui.count.textContent='0 / '+TAPS;
        ui.skip.textContent=I18n.t('gd_skip');ui.skip.classList.toggle('hidden',n===STEPS.length-1);
        ui.dots.innerHTML=STEPS.map(function(q,k){return '<i'+(k===n?' class="on"':'')+'></i>';}).join('');
        if(s.gest&&a&&!a.busy())a.play(s.gest);
        if(s.act==='find'){Finds.show(null,Renderer.currentPetX>55?20:80);Finds.current().life=1e6;}
    }
    function start(){
        if(api.on||!App.pet)return;if(!el)build();
        clearInterval(api._auto);api.on=true;Finds.quiet=true;Finds.clear();holes=[];
        ['speech-bubble','scene-notif'].forEach(function(id){document.getElementById(id).classList.add('hidden');});
        el.classList.remove('hidden');Renderer._walkTo(50);go(0);last=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(frame);
    }
    function stop(){
        if(flag()!=='2')flag('1');clearTimeout(timer);cancelAnimationFrame(raf);api.on=false;Finds.quiet=false;i=-1;
        if(Finds.current()&&!Finds.current().called)Finds.clear();
        if(el)el.classList.add('hidden');
    }
    function finish(){
        var p=App.pet,gift=flag()!=='2',r=document.getElementById('pet-wrapper').getBoundingClientRect();
        flag('2');stop();
        if(gift&&p&&!p.estMort){p.coins+=GIFT;Storage.save(p);Renderer.update(p);Renderer.showCoinAt(r.left+r.width/2-10,r.top,GIFT);var s=Garden.size();Garden.spark(Renderer.currentPetX/100*s.W,s.H*.72,30,170);}
        if(Garden.free())Renderer.petHappyAnimation();
    }
    // Francis lui-même, sans les marges vides de son image
    function body(o){
        var r=document.getElementById('pet-wrapper').getBoundingClientRect(),a=Renderer.actor,b=a&&a.rig&&a.k?a.rig.box:null,k=b?a.k*Renderer._petScale():0,h=b?Math.min(r.height,(b[3]-b[1])*k):r.height,w=b?Math.min(r.width,(b[2]-b[0])*k):r.width,s=Math.max(w,h)+22;
        return {x:r.left+r.width/2-s/2-o.left,y:r.top+r.height*(b?(b[1]+b[3])/2/a.rig.h:.5)-s/2-o.top,w:s,h:s};
    }
    function rect(id){
        var e=id==='row'?document.querySelector('.action-row'):document.getElementById(id);if(!e)return null;
        var r=e.getBoundingClientRect();return r.width?{x:r.left,y:r.top,w:r.width,h:r.height}:null;
    }
    function frame(now){
        raf=requestAnimationFrame(frame);
        var dt=Math.min(.1,(now-last)/1000),s=step(),o=el.getBoundingClientRect(),W=o.width,H=o.height;last=now;
        if(!s||!App.pet||App.pet.estMort||!document.getElementById('game-screen').classList.contains('active')){stop();return;}
        var hid=!!document.querySelector('.overlay:not(.hidden),.event-overlay:not(.hidden)');el.style.visibility=hid?'hidden':'';if(hid)return;
        if(!Renderer._goal){Renderer._rest=Math.max(Renderer._rest||0,1.2);Renderer._walking=false;} // il reste près de la bulle
        // Ce qui reste éclairé : Francis, et ce dont il parle
        var pet=body(o),
            aim=[pet].concat((s.at||[]).map(rect).filter(Boolean).map(function(r){return {x:r.x-o.left-7,y:r.y-o.top-7,w:r.w+14,h:r.h+14};}));
        if(s.act==='find'){var f=Finds.where();if(f){f.x-=o.left;f.y-=o.top;aim.push(f);}if(Finds.taken){Finds.taken=false;later(3300);}}
        ui.cuts.forEach(function(c,k){
            var t=aim[k],h=holes[k];if(!h)h=holes[k]={x:t?t.x+t.w/2:W/2,y:t?t.y+t.h/2:H/2,w:0,h:0};
            if(!t)t={x:h.x+h.w/2,y:h.y+h.h/2,w:0,h:0};
            var e=Math.min(1,dt*(k?9:14));['x','y','w','h'].forEach(function(q){h[q]+=(t[q]-h[q])*e;});
            c.setAttribute('x',h.x.toFixed(1));c.setAttribute('y',h.y.toFixed(1));c.setAttribute('width',Math.max(0,h.w).toFixed(1));c.setAttribute('height',Math.max(0,h.h).toFixed(1));c.setAttribute('rx',Math.max(0,k&&s.act!=='find'?22:Math.min(h.w,h.h)/2).toFixed(1));
        });
        // Le texte s'écrit pendant que son bec bouge
        wait-=dt;
        if(wait<0&&typed<text.length){if(!moved){moved=true;Renderer.actor.talk(Math.min(3.4,text.length/42));}typed=Math.min(text.length,typed+dt*42);}
        var n=Math.floor(typed);ui.said.textContent=text.slice(0,n);ui.rest.textContent=text.slice(n);
        // La bulle : au-dessus de lui, sinon à côté, sans cacher ce qu'il montre
        var b=ui.bub,bw=b.offsetWidth,bh=b.offsetHeight,px=pet.x+pet.w/2,top=pet.y-bh-12,best=null;
        [[px-bw/2,top],[W-bw-8,top],[8,top],[pet.x+pet.w+16,pet.y+pet.h/2-bh/2],[pet.x-bw-16,pet.y+pet.h/2-bh/2],[px-bw/2,aim[1]?aim[1].y-bh-16:8],[W-bw-8,8],[8,8],[W-bw-8,H],[8,H]].forEach(function(c,k){
            var x=Math.max(8,Math.min(W-bw-8,c[0])),y=Math.max(8,Math.min(H-bh-8,c[1])),bad=k*.01;
            aim.forEach(function(a,j){var ix=Math.min(x+bw,a.x+a.w)-Math.max(x,a.x),iy=Math.min(y+bh,a.y+a.h)-Math.max(y,a.y);if(ix>0&&iy>0)bad+=ix*iy/(a.w*a.h)*(j?3:1);});
            if(!best||bad<best.bad)best={x:x,y:y,bad:bad};
        });
        if(!pos||fresh)pos={x:best.x,y:best.y};fresh=false;pos.x+=(best.x-pos.x)*Math.min(1,dt*8);pos.y+=(best.y-pos.y)*Math.min(1,dt*8);
        b.style.transform='translate('+pos.x.toFixed(1)+'px,'+pos.y.toFixed(1)+'px)';el.classList.toggle('hush',hush);
        var over=pos.y+bh<=pet.y+pet.h*.35;ui.tail.style.left=Math.max(26,Math.min(bw-26,px-pos.x))+'px';ui.tail.classList.toggle('hidden',!over);
        // Le doigt qui montre
        var m=s.act==='pet'?pet:aim[1],hd=ui.hand;hd.classList.toggle('hidden',!m||hush||wait>0);
        if(m&&!hush){var up=m.y+m.h+44>H;hd.textContent=up?'👇':'👆';hd.classList.toggle('up',up);hd.style.left=Math.max(20,Math.min(W-20,m.x+m.w/2))+'px';hd.style.top=(up?m.y-40:(s.act==='pet'?m.y+m.h*.62:m.y+m.h-2))+'px';}
        look-=dt;if(look<=0&&aim[1]&&!hush){look=1;Renderer.lookAtPoint(o.left+aim[1].x+aim[1].w/2,o.top+aim[1].y+aim[1].h/2,false);}
    }
    var api={
        on:false,start:start,stop:stop,
        // À l'arrivée dans le jeu : la visite démarre dès que Francis est disponible, si elle n'a jamais été vue
        auto:function(){
            clearInterval(api._auto);if(flag()||api.on)return;Finds.quiet=true;var ok=0;
            api._auto=setInterval(function(){
                if(!document.getElementById('game-screen').classList.contains('active')){clearInterval(api._auto);Finds.quiet=false;return;}
                ok=document.visibilityState==='visible'&&Garden.free()&&Garden.size().W&&!document.querySelector('.overlay:not(.hidden),.event-overlay:not(.hidden),.birth-video-overlay:not(.hidden)')?ok+1:0;
                if(ok>=5)start();
            },500);
        },
        forget:function(){try{localStorage.removeItem(KEY);}catch(e){}}
    };
    return api;
})();

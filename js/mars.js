// ═══════════════════════════════════════════════════════════
// MARS — le grand voyage de Francis.
//
// Dès qu'il possède la fusée, à tout âge, il peut monter dedans et vivre sur Mars : un aller simple, la fusée
// reste posée à côté de lui, son jardin et ses poules le suivent, et il continue de grandir là-bas. Ici : l'invitation, le voyage étape par étape
// (js/world.js dessine le trajet), la vie là-bas (casque, pesanteur légère, petites phrases, vent) et les visiteurs.
// Le ciel et la météo de Mars sont dans js/weather.js, ses trouvailles dans js/finds.js.
//   Mars.here()  vit-il sur Mars ?     Mars.ready()  peut-il partir ?     Mars.ask()  l'invitation
// ═══════════════════════════════════════════════════════════
var Mars=(function(){
    var GIFT=500,HOUR=17.1; // arrivée en fin d'après-midi : le premier coucher de soleil bleu n'est pas loin
    var view=null,shown=null,job=null,cool=1,wait=0,chat=14,last=-1,timers=[],box=null;
    function pet(){return typeof App!=='undefined'&&App.pet;}
    function el(id){return document.getElementById(id);}
    function here(){var p=pet();return view===null?!!(p&&p.mars):view;}
    function ready(){var p=pet();return !!p&&!p.mars&&!p.estMort&&p.housingLevel===5;}
    function face(){return Engine.STAGES[pet().stade].sprite;} // Francis à son âge du moment
    function later(f,ms){timers.push(setTimeout(f,ms));}
    function t(k,v){return I18n.t(k,v);}

    // Le décor, le son et l'interface suivent la planète
    function look(){
        var h=here();if(h===shown)return;shown=h;
        document.body.classList.toggle('mars',h);App._skyLabel='';
        if(App._ambientAudio)App._ambientAudio.volume=h?.1:.35;
        if(Weather.startTime){Weather._settle=true;Weather._applySky();}
        if(h&&typeof World!=='undefined')World.mars();
    }

    // ── Bruit de fond fabriqué sur place : grondement des moteurs, puis vent de Mars ──
    var ac=null,gain=null,filter=null;
    function sound(v,hz){
        if(!App.soundOn||document.hidden||App.paused)v=0;
        if(!ac){
            if(!v)return;
            try{
                ac=new (window.AudioContext||window.webkitAudioContext)();var n=ac.sampleRate*3,b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0),s=ac.createBufferSource(),q=0,i;
                for(i=0;i<n;i++){q=(q+.02*(Math.random()*2-1))/1.02;d[i]=q*3.5*Math.min(1,i/4000,(n-i)/4000);}
                s.buffer=b;s.loop=true;filter=ac.createBiquadFilter();filter.type='lowpass';gain=ac.createGain();gain.gain.value=0;s.connect(filter);filter.connect(gain);gain.connect(ac.destination);s.start();
            }catch(e){ac={state:'closed'};return;}
        }
        if(!gain)return;
        if(v&&ac.state==='suspended')ac.resume().catch(function(){});
        gain.gain.setTargetAtTime(v,ac.currentTime,.3);filter.frequency.setTargetAtTime(hz||400,ac.currentTime,.3);
    }

    // ── L'invitation ──
    function ask(){
        var p=pet(),o=el('mars-screen');if(!ready()||!o||job)return;
        if(typeof World!=='undefined')World.mars();
        p.marsAsked=1;Storage.save(p);
        var i=el('mars-francis');if(i){if(i._puppet)i._puppet.setSrc(face());i.src=face();if(!i._puppet){var a=Puppet.attach(i,true);if(a){a.helmet=true;a.auto=['joy','lookup','flap','tilt'];a.nextGest=.8;}}}
        o.classList.remove('hidden');
    }

    // ── Le voyage ──
    // Porte de la fusée : milieu et pied, en pixels de la scène
    function door(){
        var s=el('scene').getBoundingClientRect(),i=document.querySelector('#layer-building img'),b=i&&i.getBoundingClientRect(),k=el('scene').clientWidth/s.width;
        if(!b||b.width<4)return {x:s.width*k*.5,y:s.height*k*.8,h:30};
        return {x:(b.left-s.left+b.width*.576)*k,y:(b.top-s.top+b.height*.885)*k,h:b.height*k*.15};
    }
    function stage(){
        box=document.createElement('div');box.id='mission';
        box.innerHTML='<i class="mission-bar"></i><i class="mission-bar low"></i><p class="mission-text"></p><b class="mission-count"></b><button class="mission-skip">'+t('gd_skip')+' ›</button>';
        el('game-screen').appendChild(box);box.querySelector('.mission-skip').addEventListener('click',function(){land(true);});
        void box.offsetWidth;box.classList.add('on');document.body.classList.add('mission');
    }
    function caption(k){var c=box&&box.querySelector('.mission-text');if(!c)return;c.classList.remove('in');void c.offsetWidth;c.textContent=t(k);c.classList.add('in');}
    function count(x){var c=box&&box.querySelector('.mission-count');if(!c)return;c.classList.remove('in');void c.offsetWidth;c.textContent=x;c.classList.add('in');}
    // Il s'éloigne vers la fusée (ou en revient) : il rapetisse et monte jusqu'à la porte
    function climb(out,done){
        var w=el('pet-wrapper'),s=el('scene').clientHeight,d=door(),up=Math.max(0,s*.97-d.y),k=Math.min(.5,d.h/(Engine.STAGES[pet().stade].size*(App._isDesktop?.6:1)*.86)),near={translate:'0 0',scale:'1',opacity:1},side=(k-1)*50+'% ',far={translate:side+-up+'px',scale:String(k),opacity:1},gone={translate:side+-up+'px',scale:String(k*.96),opacity:0};
        var sas=document.createElement('i');sas.className='mission-door';sas.style.cssText='left:'+d.x+'px;top:'+d.y+'px;height:'+d.h*1.15+'px;width:'+d.h*.72+'px';el('scene').appendChild(sas);
        w.style.visibility='visible';w.style.transformOrigin='50% 100%';job.step=out?'out':'board';
        if(w.animate){far.offset=out?.12:.88;job.anim=w.animate(out?[gone,far,near]:[near,far,gone],{duration:2100,easing:'linear',fill:'both'});}
        later(function(){sas.classList.add('shut');},out?1500:1750);
        later(function(){sas.remove();if(!out)w.style.visibility='hidden';if(job&&job.anim){job.anim.cancel();job.anim=null;}done();},2150);
    }
    function go(){
        var p=pet();el('mars-screen').classList.add('hidden');
        if(!ready()||job)return;if(!Garden.free(true)||Guide.on){Renderer.toast(t('gd_busy'));return;}
        job={step:'walk'};Renderer._actionLock=true;Finds.clear();Finds.quiet=true;Renderer.actor.gest=null;Renderer._walking=false;Renderer.els.speechBubble.classList.add('hidden');
        stage();caption('ma_s_walk');Weather.force={cover:.25,rain:0,snow:0,fog:0,storm:0,wind:.2,rainbow:0,dust:0};
        Renderer._walkTo(Math.max(12,Math.min(85,door().x/el('scene').clientWidth*100)),function(){
            if(!job)return;caption('ma_s_board');
            climb(false,function(){
                job.step='count';p.mars=Date.now();view=false;Storage.save(p); // même si on ferme le jeu en vol, il arrivera
                count('3');caption('ma_s_ignite');sound(.5,130);
                later(function(){count('2');job.step='fly';if(typeof World==='undefined'||!World.voyage(along))plain();},850);
                later(function(){count('1');},1700);
            });
        });
    }
    // Les étapes annoncées par js/world.js
    function along(n){
        if(!job)return;
        if(n==='up'){caption('ma_s_up');sound(.95,240);box.classList.add('shake');}
        else if(n==='space'){caption('ma_s_space');sound(.1,90);box.classList.remove('shake');porthole();}
        else if(n==='mars')caption('ma_s_mars');
        else if(n==='entry'){caption('ma_s_entry');sound(.8,420);box.classList.add('shake');var h=box.querySelector('.hublot');if(h)h.classList.add('out');}
        else if(n==='arrive')arrive();
        else if(n==='land'){caption('ma_s_land');sound(.6,220);box.classList.remove('shake');}
        else if(n==='down'){caption('ma_s_down');sound(.05,300);}
        else if(n==='end')land();
    }
    // Francis flotte derrière le hublot
    function porthole(){
        var h=document.createElement('div'),f=Puppet.create(face());h.className='hublot';f.className='hublot-coq';f.actor.helmet=true;f.actor.floaty=true;f.actor.auto=['joy','flap','tilt','lookup'];f.actor.nextGest=1.2;
        var g=document.createElement('div');g.className='hublot-vue';g.appendChild(f);h.appendChild(g);box.appendChild(h);
    }
    // On change de planète ; l'horloge aussi, pour de bon
    function arrive(){
        var p=pet(),h=Weather.getHour();view=null;
        p.startRealHour=(p.startRealHour||0)+((HOUR-h+24)%24);Weather.force={cover:.12,rain:0,snow:0,fog:.12,storm:0,wind:.25,dust:0};Weather.setHour(HOUR);look();
    }
    // Sans carte graphique : un fondu étoilé
    function plain(){
        box.classList.add('plain');later(function(){along('up');},1700);later(function(){along('space');},4200);later(function(){along('entry');},8200);
        later(function(){arrive();box.classList.remove('plain');},9400);later(function(){along('down');},9900);later(function(){land();},11000);
    }
    function land(skipped){
        var p=pet(),w=el('pet-wrapper');if(!job||job.over)return;
        if(!skipped&&p&&!p.estMort){job.step='out';Renderer.currentPetX=door().x/el('scene').clientWidth*100;w.style.left=Renderer.currentPetX+'%';climb(true,function(){finish();});return;}
        finish();
    }
    function finish(){
        var p=pet(),w=el('pet-wrapper');if(!job||job.over)return;job.over=true;
        timers.forEach(clearTimeout);timers=[];if(job.anim)job.anim.cancel();if(typeof World!=='undefined')World.stop();
        document.querySelectorAll('.mission-door').forEach(function(d){d.remove();});
        if(p&&!p.mars)p.mars=Date.now();if(shown!==true)arrive();
        view=null;Weather.force=null;Finds.quiet=false;Renderer._goal=null;Renderer._actionLock=false;w.style.visibility='visible';w.style.transformOrigin='';sound(.05,300);
        document.body.classList.remove('mission');var old=box;box=null;if(old){old.classList.remove('on');setTimeout(function(){old.remove();},700);}
        job=null;if(p)welcome(p);
    }
    // Le premier pas, la prime d'arrivée, et ce que ça fait d'être si léger
    function welcome(p){
        var first=!p.marsGift;chat=26;
        if(first){p.marsGift=1;p.coins+=GIFT;p.experience+=100;p.bonheur=Engine.cl(p.bonheur+25);Features.addJournal(p,t('ma_journal'));}
        Storage.save(p);Renderer.update(p);App.updateAudio();
        Renderer.petHappyAnimation();Renderer.showSpeech(t('ma_first'),5200);
        later(function(){if(first&&pet()===p)Renderer.sceneNotif(t('ma_welcome',{n:GIFT}));},5400);
        later(function(){if(pet()===p&&!p.estMort&&Garden.free())Renderer.showSpeech(t('ma_light'),4500);},10500);
    }

    // ── Des visiteurs ──
    function visit(){
        var s=el('scene'),o=document.createElement('div');gone();o.id='evt-ufo';o.className='evt-ufo evt-tmp';
        o.innerHTML='<img class="ufo-ship" src="'+Art.url('soucoupe')+'" alt=""><i class="ufo-beam"></i><span class="ufo-guy"><img src="'+Art.url('martien')+'" alt=""></span>';
        s.appendChild(o);Renderer._chantalActive=true;
        setTimeout(function(){if(o.parentNode)Renderer._turn(1);},2600);
    }
    function gone(){var o=el('evt-ufo');if(o)o.remove();}
    function leave(){
        var o=el('evt-ufo');Renderer._chantalActive=false;if(!o)return;
        o.classList.remove('dance');o.classList.add('leave');setTimeout(function(){o.remove();},2900);
    }
    // Où est le Martien, en pixels de la scène
    function guest(){var g=document.querySelector('#evt-ufo .ufo-guy'),s=el('scene').getBoundingClientRect(),r=g&&g.getBoundingClientRect(),k=el('scene').clientWidth/s.width;return r?{x:(r.left-s.left+r.width/2)*k,y:(r.top-s.top)*k}:{x:s.width*k*.75,y:s.height*k*.7};}
    // Une baguette contre un cadeau
    function gift(p){
        var n=150*(Garden.has('epouvantail')?2:1),g=guest(),b=document.createElement('span'),x=Renderer.currentPetX/100*el('scene').clientWidth;
        p.coins+=n;p.experience+=10;Storage.save(p);
        b.className='evt-tmp ufo-bread';b.textContent='🥖';b.style.left=x+'px';b.style.top=g.y+'px';el('scene').appendChild(b);
        if(b.animate)b.animate([{transform:'translate(0,20px) rotate(0)'},{transform:'translate('+(g.x-x)/2+'px,-90px) rotate(260deg)'},{transform:'translate('+(g.x-x)+'px,10px) rotate(540deg)'}],{duration:1100,fill:'forwards'});
        setTimeout(function(){b.remove();if(!el('evt-ufo')||pet()!==p)return;var o=el('evt-ufo');o.classList.add('dance');Garden.spark(g.x,g.y+20,24,140,'150,255,220');Garden.gain(g.x,g.y,n);Renderer.sceneNotif(t('ev_mar_thanks',{n:n}));Renderer.update(p);Renderer.petHappyAnimation();},1150);
        setTimeout(leave,4600);
        return n;
    }
    function dance(p){
        var o=el('evt-ufo'),n=0,s=el('scene');p.jeu=Engine.cl((p.jeu||0)+40);p.amour=Engine.cl((p.amour||0)+20);p.bonheur=Engine.cl(p.bonheur+15);Storage.save(p);
        if(o)o.classList.add('dance');Renderer._actionLock=true;Renderer._walking=false;
        var iv=setInterval(function(){
            if(++n>13||pet()!==p||p.estMort){clearInterval(iv);Renderer._actionLock=false;leave();Renderer.update(p);if(pet()===p)Renderer.sceneNotif(t('ev_mar_friends'));return;}
            if(n%4===1)Renderer.actor.play(n%8===1?'joy':'flap');
            var m=document.createElement('span');m.className='evt-tmp ufo-note';m.textContent='🎵🎶✨🎵'.match(/./gu)[n%4];m.style.left=(18+Math.random()*64)+'%';m.style.top=(48+Math.random()*24)+'%';s.appendChild(m);setTimeout(function(){m.remove();},1500);
        },420);
    }

    return {
        here:here,ready:ready,ask:ask,go:go,visit:visit,gift:gift,dance:dance,gone:gone,
        busy:function(){return !!job;},
        // Appui sur la fusée : l'invitation, tant qu'il n'est pas parti
        tap:function(cx,cy){
            if(!ready()||job)return false;var i=document.querySelector('#layer-building img'),b=i&&i.getBoundingClientRect();
            if(!b||Math.abs(cx-b.left-b.width*.576)>b.width*.1||cy<b.top||cy>b.top+b.height*.9)return false;
            ask();return true;
        },
        // Appelé à chaque image par js/app.js
        tick:function(dt){
            look();var a=Renderer.actor,h=shown,p=pet();if(a){a.helmet=h;a.floaty=h;}
            if(job){
                if(a&&(job.step==='board'||job.step==='out'))a.walk(150*dt);
                if(job.step==='fly'&&!World.travelling()&&!box.classList.contains('plain')&&!job.wait){job.wait=1;later(function(){land();},300);} // l'affichage s'est interrompu en vol : on arrive
                return;
            }
            cool-=dt;if(cool>0)return;cool=.5;
            var ok=ready(),b=el('btn-mars');if(b)b.classList.toggle('hidden',!ok);
            if(h){var n=Weather.now;sound(.035+.09*(n.gust||0)+.3*(n.dust||0),260+500*(n.dust||0));}
            var free=Garden.free()&&!Guide.on;
            if(h&&p.mars&&!p.marsGift&&free&&(wait+=.5)>1.5){wait=0;welcome(p);return;} // jeu fermé en plein vol : il vient de se poser
            if(ok&&!p.marsAsked&&free){if((wait+=.5)>3){wait=0;ask();}}
            // Petites phrases : ce qu'il pense de Mars, ou son rêve d'y aller
            if((h||ok&&p.marsAsked)&&free&&!Finds.visible()&&(chat-=.5)<=0){
                var m=h?9:3,i;do i=1+Math.floor(Math.random()*m);while(i===last);last=i;chat=45+Math.random()*50;Renderer.showSpeech(t((h?'ma_say':'ma_dream')+i),4200);
            }
        },
        // Nouvelle partie, retour à zéro
        reset:function(){timers.forEach(clearTimeout);timers=[];if(job&&job.anim)job.anim.cancel();job=null;view=null;wait=0;if(box){box.remove();box=null;}document.body.classList.remove('mission');Weather.force=null;Finds.quiet=false;World.stop();gone();var w=el('pet-wrapper');if(w)w.style.visibility='visible';sound(0);}
    };
})();

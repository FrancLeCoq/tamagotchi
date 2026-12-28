var Renderer={
    els:{},walkDir:1,walkTarget:50,currentPetX:50,
    _lastMood:null,_lastSprite:'',_lastStade:-1,
    _actionLock:false,
    // Personnages animés (voir puppet.js) et état de la promenade
    actor:null,henActor:null,farmActor:null,
    _moodState:'idle',_eventMood:null,_tempState:null,_asleep:false,
    _walking:false,_walkV:0,_rest:2,_goal:null,

    init:function(){
        var g=function(id){return document.getElementById(id)};
        this.els={pet:g('pet'),petSprite:g('pet-sprite'),petWrapper:g('pet-wrapper'),scene:g('scene'),sceneItems:g('scene-items'),poopContainer:g('poop-container'),emotionBubble:g('emotion-bubble'),emotionIcon:g('emotion-icon'),speechBubble:g('speech-bubble'),speechText:g('speech-text'),moodEmoji:g('mood-emoji')};
        this.actor=Puppet.attach(this.els.petSprite);
        this.henActor=Puppet.attach(g('hen-sprite'));
        this.farmActor=Puppet.attach(g('farm-francis-img'));
        this.farmActor.auto=['peck','peck','scratch','tilt','shake','flap'];
        var splash=Puppet.attach(document.querySelector('.splash-francis'));
        splash.auto=['tilt','tilt','peck','shake','flap','crow'];
        Puppet.attach(document.querySelector('.wg-reaper'));
        Puppet.attach(document.querySelector('.death-faucheuse'));
    },

    // ═══ ATTITUDE — sans nom : celle de l'événement en cours, sinon celle de l'humeur ═══
    _setState:function(name){this.actor.setState(name||this._tempState||this._eventMood||this._moodState);},
    setEventMood:function(m){this._eventMood=m||null;if(m!=='scared'&&this._fear){this._fear=this._walking=false;this._rest=.6;}if(!this._actionLock&&!this._calinLock)this._setState();},
    _petScale:function(){return (typeof App!=='undefined'&&App._isDesktop)?.6:1;}, // même valeur que .is-desktop-frame .pet-wrapper
    _turn:function(dir){this.walkDir=dir<0?-1:1;this.actor.look(this.walkDir);},
    _faceTo:function(x){if(Math.abs(x-this.currentPetX)>2)this._turn(x-this.currentPetX);},
    // Début d'une action : Francis s'arrête, se tourne vers faceX (en % de la scène) et prend l'attitude voulue
    _beginAction:function(state,faceX){
        this._resetLocks();this._actionLock=true;
        this._goal=null;this._walking=false;this._walkV=0;
        if(faceX!==undefined)this._faceTo(faceX);
        this._setState(state);
    },
    _endAction:function(){this._actionLock=false;this._goal=null;this._walking=false;this._rest=1.2;this._setState();},


    update:function(pet){if(!pet)return;this.updateHUD(pet);this.updateStats(pet);this.updatePetSprite(pet);this.updatePoops(pet);this.updateSleepState(pet);this.updateMoodEmoji(pet);this.updateSleepButton(pet);},

    updateHUD:function(pet){
        var stage=Engine.STAGES[pet.stade];
        // Statut texte retiré : on garde l'avatar + la jauge circulaire + uniquement le % d'avancement
        var lv=document.getElementById('hud-level');
        if(lv){var pct=stage.heures?Math.min(100,Math.round((Date.now()-pet.derniereEvolution)/3600000/stage.heures*100)):100;lv.textContent=pct+'%';}
        var coins=document.getElementById('hud-coins');if(coins)coins.textContent='🪙 '+pet.coins;
        var dot=document.getElementById('alert-dot');if(dot)dot.classList.toggle('hidden',!Engine.hasAlerts(pet));
        var sprite=Engine.getSpriteForPet(pet);
        var avi=document.getElementById('tb-avatar-img');if(avi&&this._lastSprite!==sprite)avi.src=sprite;
        this.updateXPRing(pet);
        var ce=document.getElementById('hud-coins');if(ce){var nh=Engine.HOUSING[pet.housingLevel+1];ce.classList.toggle('coins-pulse',pet.coins>=50||(nh&&pet.coins>=nh.cost));}
    },
    updateXPRing:function(pet){var ring=document.getElementById('xp-ring');if(!ring)return;var s=Engine.STAGES[pet.stade];var pct=s.heures?Math.min(1,(Date.now()-pet.derniereEvolution)/3600000/s.heures):1;ring.style.strokeDashoffset=(132*(1-pct)).toFixed(1);},

    updateStats:function(pet){
        // Bonheur = moyenne des 6 jauges AFFICHÉES (faim, énergie, santé, hygiène, amour, jeu).
        // (travail/intellect sont internes et ne comptent pas dans cette moyenne visible.)
        var gauges=[pet.faim,pet.energie,pet.sante,pet.hygiene||50,pet.amour||30,(pet.jeu||0)];
        var avg=gauges.reduce(function(a,b){return a+b;},0)/gauges.length;
        pet.bonheur=Math.max(0,Math.min(100,avg));

        var bonBar=document.getElementById('stat-bonheur-main');
        if(bonBar){bonBar.style.width=pet.bonheur+'%';bonBar.style.background=this._gc(pet.bonheur);
            bonBar.classList.toggle('blink-danger',pet.bonheur<20);}
        var bonPct=document.getElementById('pct-bonheur-main');
        if(bonPct)bonPct.textContent=Math.round(pet.bonheur)+'%';

        // Individual stats (jeu replaces bonheur slot)
        var stats=[['faim',pet.faim],['jeu',pet.jeu||0],['energie',pet.energie],['sante',pet.sante],['hygiene',pet.hygiene||50],['amour',pet.amour||30]];
        for(var i=0;i<stats.length;i++){
            var n=stats[i][0],v=Math.max(0,Math.min(100,stats[i][1]));
            var bar=document.getElementById('stat-'+n);
            if(bar){bar.style.width=v+'%';bar.style.background=this._gc(v);
                bar.classList.toggle('blink-danger',v<20);}
            var txt=document.getElementById('pct-'+n);if(txt)txt.textContent=Math.round(v)+'%';
        }
        this._showHints(pet);
    },
    _gc:function(v){if(v>=70)return'#44cc66';if(v>=50)return'#a0cc44';if(v>=40)return'#ddcc00';if(v>=30)return'#e8a020';if(v>=20)return'#e06820';if(v>=15)return'#d83030';return'#cc1515';},

    _showHints:function(pet){
        var hint=document.getElementById('hint-bar');if(!hint)return;
        var msg='';
        if(pet.faim<20)msg=I18n.t('hint_hunger');
        else if(pet.energie<20)msg=I18n.t('hint_energy');
        else if(pet.sante<20)msg=I18n.t('hint_health');
        else if((pet.hygiene||50)<20)msg=I18n.t('hint_hygiene');
        else if((pet.amour||30)<20)msg=I18n.t('hint_love');
        else if((pet.jeu||0)<20)msg=I18n.t('hint_play');
        hint.textContent=msg;hint.style.display=msg?'block':'none';
    },

    updatePetSprite:function(pet){
        var sprite=Engine.getSpriteForPet(pet);
        if(this._lastSprite!==sprite){this._lastSprite=sprite;this.els.petSprite.src=sprite;this.actor.setSrc(sprite);}
        var stage=Engine.STAGES[pet.stade];
        if(this._lastStade!==pet.stade){this._lastStade=pet.stade;this.els.pet.style.width=stage.size+'px';this.els.pet.style.height=stage.size+'px';}
        this.actor.tempo=[1.25,1.12,1,1,.78][pet.stade]||1; // le poussin est vif, le vieux coq prend son temps
        this._moodState={sleeping:'sleeping',malade:'sick',sad:'sad'}[Engine.getSpriteMood(pet)]||(Engine.isSad(pet)?'sad':'idle');
        this.actor.setMood(Engine.isSad(pet));this.farmActor.setMood(Engine.isSad(pet));
        if(!this._actionLock&&!this._calinLock)this._setState();
    },

    updateSleepState:function(pet){
        var asleep=!!pet.isSleeping,self=this;
        this.els.petWrapper.classList.toggle('in-building',asleep);
        var zzz=document.getElementById('sleep-zzz');if(zzz)zzz.classList.toggle('hidden',!asleep);
        if(asleep===this._asleep)return;
        this._asleep=asleep;clearTimeout(this._sleepT);
        if(asleep){this._sleepT=setTimeout(function(){self.actor.hidden=true;},900);return;} // rentré dans son bâtiment : inutile de le dessiner
        this.actor.hidden=false;this._walking=false;this._rest=3;
        this._sleepT=setTimeout(function(){self.actor.play('stretch');},450); // il s'étire au réveil
    },
    updateSleepButton:function(pet){
        var btn=document.getElementById('btn-dormir');if(!btn)return;
        var ic=btn.querySelector('.act-icon'),lb=btn.querySelector('.act-label');
        if(pet.isSleeping){btn.classList.add('sleep-active');btn.classList.remove('on-cooldown');if(ic)ic.textContent='⏹️';if(lb)lb.textContent=I18n.t('act_wake');}
        else{btn.classList.remove('sleep-active');if(ic)ic.textContent='💤';if(lb)lb.textContent=I18n.t('act_sleep');}
    },
    petPulse:function(){this.actor.poke();},
    // Caresse : il s'arrête et se blottit un instant, les yeux mi-clos
    petCaress:function(){
        var self=this;this._tempState='cuddle';this._walking=false;this._rest=1.8;
        if(!this._actionLock&&!this._calinLock)this._setState();
        clearTimeout(this._caressT);
        this._caressT=setTimeout(function(){self._tempState=null;if(!self._actionLock&&!self._calinLock)self._setState();},1500);
    },
    _positionMoodEmoji:function(){
        var el=this.els.moodEmoji;if(!el||el.classList.contains('hidden'))return;
        var pw=this.els.petWrapper;if(!pw||!this.els.scene)return;
        var sRect=this.els.scene.getBoundingClientRect();
        var pRect=pw.getBoundingClientRect();
        var leftPct=((pRect.left-sRect.left)+pRect.width/2)/sRect.width*100;
        var bottomPct=((sRect.bottom-pRect.top)/sRect.height*100)+5;
        el.style.left=leftPct+'%';
        el.style.bottom=bottomPct+'%';
        el.style.transform='translateX(-50%)';
    },
    updateMoodEmoji:function(pet){
        var el=this.els.moodEmoji;if(!el)return;
        var key='',emoji='';
        if(pet.isSleeping){key='sleep';emoji='';}
        else if((pet.poops||0)>=2){key='poop';emoji='🤢';}
        else if((pet.hygiene||50)<30){key='dirty';emoji='🪥';}
        else if((pet.amour||30)<30){key='lonely';emoji='💔';}
        else if((pet.faim||50)<30){key='hungry';emoji='😫';}
        else if((pet.energie||50)<30){key='tired';emoji='😴';}
        else if((pet.sante||50)<30){key='sick';emoji='🤒';}
        else{key='ok';}
        if(key===this._lastMood)return;this._lastMood=key;
        if(!emoji){el.classList.add('hidden');return;}
        el.textContent=emoji;el.classList.remove('hidden');this._positionMoodEmoji();
    },
    updatePoops:function(pet){
        var c=this.els.poopContainer;if(!c)return;
        var tp=pet.poops||0,cp=c.querySelectorAll('.poop').length;
        while(cp<tp){var p=document.createElement('div');p.className='poop';p.textContent='💩';p.style.left=(8+Math.random()*70)+'%';p.style.fontSize='42px';c.appendChild(p);cp++;}
        while(cp>tp){var pp=c.querySelector('.poop');if(pp)pp.remove();cp--;}
    },

    // ═══ DÉPLACEMENTS — appelé à chaque image affichée, dt en secondes ═══
    tickMovement:function(pet,dt){
        var g=this._goal;
        if(!pet||pet.isSleeping||pet.estMort){this._walkV=0;this._goal=null;this._walking=false;}
        else if(g){if(this._advance(g.x,pet,dt)){this._goal=null;if(g.done)g.done();}}
        else if(!this._actionLock&&!this._calinLock&&!this._showerLock&&!this._studyLock)this._wander(pet,dt);
        else this._walkV=0;
        this._positionMoodEmoji();
        if(pet&&!pet.isSleeping)this._weatherLife(dt);
        this._followBubble();
    },
    // ═══ FRANCIS ET LE TEMPS QU'IL FAIT — plumes trempées, neige sur le béret, souffle dans le froid ═══
    _soaked:0,_frost:0,_breath:2,
    _weatherLife:function(dt){
        if(typeof World==='undefined'||!World.on)return;
        var n=Weather.now,a=this.actor,cl=function(v){return Math.max(0,Math.min(1,v));};
        this._soaked=cl(this._soaked+(n.rain>.2?n.rain*.16:-.022)*dt);
        this._frost=cl(this._frost+(n.snow>.2?n.snow*.07:-.05)*dt);
        a.wet3d=this._soaked;a.frost=this._frost;
        // Il s'ébroue : l'eau et la neige giclent
        var g=a.gest?a.gest.name:'',w;
        if(g==='shake'&&this._lastG!=='shake'&&(this._soaked>.25||this._frost>.25)){
            this._sprayT=.16;this._sprays=3;
        }
        this._lastG=g;
        if(this._sprays>0&&(this._sprayT-=dt)<=0){
            w=Ambiance.pet();this._sprays--;this._sprayT=.2;
            if(w)Ambiance.splash(w.x,w.y-w.h*.55,w.w*.42,this._frost>this._soaked?'#ffffff':'#d3e8fb');
            this._soaked*=.55;this._frost*=.3;
        }
        // Souffle visible
        if(n.snowed>.4||n.snow>.3){
            this._breath-=dt;
            if(g==='sneeze'&&a.gest.t/a.gest.d>.48&&!this._sneezed){this._sneezed=true;this._breath=0;}
            if(g!=='sneeze')this._sneezed=false;
            if(this._breath<=0&&!a.helmet){
                this._breath=2.4+Math.random()*1.6;w=Ambiance.pet();var r=a.rig,f=r&&r.face;
                if(w&&f)Ambiance.breath(w.x+w.face*(f[0]+f[2]*.75-r.w/2)*w.k,w.y-(r.gy-f[1]-f[2]*.35)*w.k,w.face);
            }
        }
    },
    // Coup de tonnerre : il sursaute
    thunder:function(){if(!this._actionLock&&!this._calinLock&&!this._asleep&&this.actor&&!this.actor.busy()&&Math.random()<.6)this.actor.play('wince');},
    // Il suit le doigt ou la souris des yeux
    lookAtPoint:function(cx,cy,tap){
        var a=this.actor,s=this.els.scene;if(!a||!s||this._asleep||!a.k)return;
        var r=s.getBoundingClientRect(),k=a.k*this._petScale(),h=a.rig?(a.rig.box[3]-a.rig.box[1])*k:90;
        var dx=(cx-r.left-this.currentPetX/100*r.width)/(h*1.1),dy=(cy-(r.bottom-r.height*.03-h*.76))/(h*.9);
        if(tap&&dx*this.walkDir<-.35&&!this._actionLock&&!this._calinLock&&!a.busy())this._turn(dx);
        a.lookAt(dx,dy,tap?2:1.1);
    },
    // Toucher la prairie : il y va, curieux
    goTo:function(cx){
        var s=this.els.scene;if(!s||this._actionLock||this._calinLock||this._asleep||this._eventMood||this._goal)return;
        var r=s.getBoundingClientRect();this.walkTarget=Math.max(14,Math.min(this._chantalActive?48:85,(cx-r.left)/r.width*100));this._walking=true;this.actor.gest=null;
    },
    _walkTo:function(x,done){this._goal={x:x,done:done};},
    // Une trouvaille à aller chercher : il y court. Renvoie sa destination, ou null s'il est occupé
    fetch:function(x,done){
        if(this._actionLock||this._calinLock||this._asleep||this._eventMood||this._goal)return null;
        this.actor.gest=null;this._walking=false;
        return this._goal={x:x,done:done,run:2.1};
    },
    // Avance vers x (en % de la scène) : accélère, puis ralentit à l'approche. Renvoie vrai une fois arrivé.
    _advance:function(x,pet,dt){
        var a=this.actor,W=this.els.scene.clientWidth||360,sc=this._petScale();
        var dx=(x-this.currentPetX)/100*W,left=Math.abs(dx),dir=dx<0?-1:1;
        if(left<.5){this._walkV=0;return true;}
        if(dir!==this.walkDir||a.facing!==dir){this._walkV=0;this._turn(dir);}
        var max=Engine.STAGES[pet.stade].size*.33*sc*({sad:.65,sick:.5}[a.state]||1)*(pet.stade===4?.75:1)*(this._goal&&this._goal.run||(this._fear?2.5:1));
        var want=Math.min(max,Math.sqrt(3.2*max*left)+4);
        if(a.face!==a.facing)want*=Math.max(.12,a.face*dir); // il finit de se tourner avant de prendre son élan
        this._walkV+=Math.max(-4*max*dt,Math.min(2.6*max*dt,want-this._walkV));
        var d=Math.min(left,this._walkV*dt);
        this.currentPetX+=dir*d/W*100;
        this.els.petWrapper.style.left=this.currentPetX.toFixed(3)+'%';
        a.walk(d/((a.k||.25)*sc)); // les pattes suivent la distance réellement parcourue
        return false;
    },
    // Un renard lui saute dessus : il fait face et sursaute
    startled:function(dx){
        if(this._actionLock||this._asleep)return;
        this._turn(dx);this._rest=.7;this._walking=false;this.actor.play(Math.random()<.6?'flap':'wince');
    },
    // Les renards sont là : il court d'un côté puis de l'autre en battant des ailes, toujours à l'opposé du plus proche
    _panic:function(pet,dt){
        var W=this.els.scene.clientWidth||360,x=this.currentPetX;
        if(this._walking&&this._fear){
            if(this._advance(this.walkTarget,pet,dt)){this._walking=false;this._rest=Math.random()<.5?.08:.25+Math.random()*.5;}
            else if(!this.actor.busy()&&Math.random()<dt*.9)this.actor.play('flap');
            return;
        }
        this._walkV=0;this._walking=false;this._rest-=dt;
        if(this._rest>0)return;
        var f=Foxes.near(x/100*W),bad=f?f[0]/W*100:50,best=x,top=-1e9,h=Hunter.where()/W*100; // il laisse la place au chasseur
        for(var i=0;i<6;i++){
            var q=16+Math.random()*68,d=Math.abs(q-x),score=Math.min(d,42)+((q-x)*(bad-x)<0?26:0)-(d<16?60:0)-(h>0&&Math.abs(q-h)<27?120:0)+(h>0&&Math.abs(x-h)>27&&d<16?80:0);
            if(score>top){top=score;best=q;}
        }
        this.walkTarget=best;this._walking=this._fear=true;
    },
    // Le danger est passé : il se tourne vers son sauveur et saute de joie
    relieved:function(dx){
        this._walking=this._fear=false;this._rest=2.4;
        if(this._actionLock||this._calinLock||this._asleep||!this.actor)return;
        this._turn(dx);this.actor.play('joy');
    },
    // Promenade libre : marcher un peu, s'arrêter, picorer, gratter, regarder autour…
    _wander:function(pet,dt){
        var maxX=this._chantalActive?48:85;
        if(this._eventMood==='scared'&&typeof Foxes!=='undefined'&&Foxes.on()){this._panic(pet,dt);return;}
        if(this._eventMood==='scared'){ // il a peur : il reste sur place et guette de tous côtés
            this._walkV=0;this._walking=false;this._rest-=dt;
            if(this._rest<=0){this._rest=.5+Math.random()*1.6;this._turn(-this.walkDir);}
            return;
        }
        if(this.currentPetX>maxX+1&&this.walkTarget>maxX){this.walkTarget=22+Math.random()*(maxX-22);this._walking=true;}
        if(this._walking){
            if(this._advance(this.walkTarget,pet,dt)){
                this._walking=false;this._rest=.6+Math.random()*1.8;
                if(this._chantalActive)this._turn(1);
            }
            return;
        }
        if(this.actor.busy())return;
        this._rest-=dt;if(this._rest>0)return;
        var g=Math.random()<(this._chantalActive?.8:.5)?this._pickGesture(pet):null;
        if(g){this.actor.play(g);this._rest=.5+Math.random()*1.8;return;}
        // Nouvelle destination, assez loin pour faire plusieurs pas
        var x;do{x=15+Math.random()*(maxX-15);}while(Math.abs(x-this.currentPetX)<10);
        this.walkTarget=x;this._walking=true;
    },
    // Geste inspiré par le temps qu'il fait, ou null
    _skyGesture:function(){
        if(typeof World==='undefined'||!World.on)return null;
        var n=Weather.now,l=Weather.light,q=Math.random(),pick=function(a){return a[Math.floor(Math.random()*a.length)];};
        if((this._soaked>.55||this._frost>.6)&&q<.55)return 'shake';
        if(n.rain>.3)return q<.7?pick(['lookup','shake','shiver','wince']):null;
        if(n.snow>.25)return q<.7?pick(['lookup','lookup','shiver','sneeze','joy']):null;
        if(n.rainbow>.4||n.aurora>.3)return q<.5?'lookup':null;
        if(n.snowed>.5)return q<.35?pick(['shiver','sneeze','lookup']):null;
        if(l.night>.8)return q<.3?'lookup':null;
        if(n.fog>.5)return q<.2?'sneeze':null;
        return null;
    },
    _pickGesture:function(pet){
        if(this._moodState==='sick')return null;
        var sky=this._skyGesture();if(sky)return sky;
        if(this._moodState==='sad')return Math.random()<.4?'tilt':null;
        if(this._chantalActive){this._turn(1);return ['tilt','tilt','flap','joy'][Math.floor(Math.random()*4)];}
        var bag=['peck','peck','peck','scratch','scratch','tilt','tilt','shake','stretch','flap'];
        if(pet.bonheur>70)bag.push('joy','flap');
        if(pet.stade>=2){ // un coq chante, surtout au lever du jour
            var h=(typeof Weather!=='undefined'&&Weather.getHour)?Weather.getHour():12;
            bag.push('crow');if(h>=6&&h<9)bag.push('crow','crow','crow','crow');
        }
        return bag[Math.floor(Math.random()*bag.length)];
    },

    // ═══ COUNTDOWN — styled with label + timer ═══
    _countdown:function(label,seconds,color,onEnd){
        if(typeof color==='function'){onEnd=color;color='#44cc66';}
        var cd=document.createElement('div');cd.className='countdown-display';
        cd.innerHTML='<div class="cd-label" style="color:'+color+'">'+label+'</div><div class="cd-ring"><svg viewBox="0 0 40 40"><circle class="cd-track" cx="20" cy="20" r="16"/><circle class="cd-fill" cx="20" cy="20" r="16" id="cd-arc-'+Date.now()+'"/></svg><span class="cd-num">'+seconds+'</span></div>';
        this.els.scene.appendChild(cd);
        var remaining=seconds;var total=seconds;
        var arc=cd.querySelector('.cd-fill');var circ=100.5;
        if(arc){arc.style.stroke=color;arc.style.strokeDasharray=circ;arc.style.strokeDashoffset=0;}
        var iv=setInterval(function(){remaining--;
            var numEl=cd.querySelector('.cd-num');if(numEl)numEl.textContent=remaining;
            if(arc)arc.style.strokeDashoffset=(circ*(1-remaining/total));
            if(remaining<=0){clearInterval(iv);cd.remove();if(onEnd)onEnd();}
        },1000);
        return{el:cd,interval:iv};
    },

    // ═══ GAUGE ANIMATION — animated bar rising +20% ═══
    _statLabelKey:{faim:'stat_hunger',jeu:'stat_play',energie:'stat_energy',sante:'stat_health',hygiene:'stat_hygiene',amour:'stat_love',bonheur:'stat_happiness'},
    animateGauge:function(statName,label,fromPct,toPct,color){
        var bar=document.getElementById('stat-'+statName);
        var txt=document.getElementById('pct-'+statName);
        // Label localisé d'après la clé de stat (ignore le label passé)
        var lk=this._statLabelKey[statName];
        if(lk&&typeof I18n!=='undefined')label=I18n.t(lk);
        // Color based on final value (correct gauge color) unless explicitly given
        var gColor=color||this._gc(toPct);
        var delta=Math.round(toPct-fromPct);
        var deltaStr=(delta>=0?'+':'')+delta+'%';
        var popup=document.createElement('div');popup.className='gauge-popup';
        popup.innerHTML='<span class="gp-label">'+label+'</span><div class="gp-bar-wrap"><div class="gp-bar-bg"><div class="gp-bar-fill" style="width:'+fromPct+'%;background:'+gColor+'"></div></div><span class="gp-delta">'+deltaStr+'</span></div>';
        if(this.els.scene)this.els.scene.appendChild(popup);
        setTimeout(function(){var fill=popup.querySelector('.gp-bar-fill');if(fill)fill.style.width=toPct+'%';},100);
        if(bar){bar.style.transition='width 1.5s ease';bar.style.width=toPct+'%';bar.style.background=gColor;}
        if(txt)txt.textContent=Math.round(toPct)+'%';
        setTimeout(function(){popup.remove();},3500);
    },

    // ═══ GAUGE RESULT ═══
    showGaugeResult:function(label,pct){
        var d=document.createElement('div');d.className='gauge-result';
        d.innerHTML='<div class="gr-label">'+label+'</div><div class="gr-bar"><div class="gr-fill" style="width:0;background:'+this._gc(pct)+'"></div></div><div class="gr-pct">+20%</div>';
        this.els.scene.appendChild(d);
        requestAnimationFrame(function(){var f=d.querySelector('.gr-fill');if(f)f.style.width=pct+'%';});
        setTimeout(function(){d.remove();},3000);
    },

    // ═══ NOURRIR — big food pulsing + flies to beak ═══
    // ═══ Fly a small item from origin to pet, fade to 0 on arrival ═══
    // toBeak : vise le bec plutôt que le milieu du corps ; reaction : geste joué quand l'objet arrive
    _flyItemToPet:function(emoji,rotate,startBottomPct,toBeak,reaction){
        var scene=this.els.scene;if(!scene)return;var self=this;
        var pw=this.els.petWrapper;if(!pw)return;
        var sRect=scene.getBoundingClientRect();
        var pRect=pw.getBoundingClientRect();
        var sb=(startBottomPct!==undefined)?startBottomPct:55;
        var startX=sRect.width*0.5;
        var startY=sRect.height*(1-sb/100);
        // Target: center of pet
        var targetX=(pRect.left-sRect.left)+pRect.width/2;
        var targetY=(pRect.top-sRect.top)+pRect.height*0.4;
        if(toBeak){
            var m=this.actor.mouth(),sc=this._petScale();
            targetX+=m.x*sc;targetY=(pRect.top-sRect.top)+pRect.height/2+m.y*sc;
        }
        if(reaction)setTimeout(function(){if(self._actionLock)self.actor.play(reaction);},1050);
        var dx=targetX-startX, dy=targetY-startY;
        var item=document.createElement('div');
        item.style.cssText='position:absolute;font-size:30px;z-index:8;pointer-events:none;left:'+startX+'px;top:'+startY+'px';
        item.textContent=emoji;
        scene.appendChild(item);
        var rot=rotate?' rotate(180deg)':'';
        if(item.animate){
            item.animate([
                {transform:'translate(0,0) scale(1)'+rot,opacity:1},
                {transform:'translate('+(dx*0.85)+'px,'+(dy*0.85)+'px) scale(.6)'+rot,opacity:.85,offset:.75},
                {transform:'translate('+dx+'px,'+dy+'px) scale(.15)'+rot,opacity:0}
            ],{duration:1300,easing:'ease-in',fill:'forwards'}).onfinish=function(){if(item.parentNode)item.remove();};
        }else{setTimeout(function(){if(item.parentNode)item.remove();},1300);}
    },

    petEatAnimation:function(foodEmoji,onEnd,seconds){
        var self=this;this._beginAction('eating',50);
        seconds=seconds||10;
        var emoji=foodEmoji||'🌾';
        var big=document.createElement('div');big.className='big-food-anim';big.textContent=emoji;
        big.style.bottom='55%';big.style.top='auto';big.style.transform='translateX(-50%)';
        this.els.scene.appendChild(big);
        var feedLoop=setInterval(function(){self._flyItemToPet(emoji,false,55,true,'bite');},1500);
        var timer=this._countdown(I18n.t('lbl_eating'),seconds,'#44cc66',function(){
            clearInterval(feedLoop);big.remove();self._endAction();if(onEnd&&App.pet)onEnd();
        });
    },

    // ═══ LECTURE — book at pet HEIGHT, pet looks right at it ───
    _resetLocks:function(){
        this._actionLock=false;this._studyLock=false;this._showerLock=false;this._calinLock=false;
    },
    showStudyAnimation:function(onEnd){
        var self=this,bookX=55;
        this._beginAction('reading',bookX);this._studyLock=true;
        var book=document.createElement('div');book.className='big-food-anim';book.textContent='📖';
        book.style.top='auto';book.style.bottom='55%';book.style.left=bookX+'%';
        // Pages ouvertes vers lui
        book.style.transform='translateX(-50%)'+((bookX<this.currentPetX)?'':' scaleX(-1)');
        this.els.scene.appendChild(book);
        var loop=setInterval(function(){self._flyItemToPet('🧠',false);},1400);
        var timer=this._countdown(I18n.t('lbl_reading'),40,'#4a90d9',function(){
            clearInterval(loop);book.remove();self._studyLock=false;self._endAction();if(onEnd&&App.pet)onEnd();
        });
    },

    // ═══ DOUCHE — 30s, showerhead above pet ═══
    showHeavyShower:function(onEnd){
        var self=this,drops=0;
        this._beginAction();this._showerLock=true;
        this._walkTo(50,function(){if(self._showerLock)self._setState('shower');}); // il va se placer sous le jet
        var big=document.createElement('div');big.className='big-food-anim';big.textContent='🚿';
        big.style.bottom='52%';big.style.top='auto';big.style.transform='translateX(-50%)';
        this.els.scene.appendChild(big);
        var loop=setInterval(function(){self._flyItemToPet('💧',false);if(++drops%13===0&&!self._goal)self.actor.play('shake');},450);
        var timer=this._countdown(I18n.t('lbl_washing'),30,'#3498db',function(){
            clearInterval(loop);big.remove();self._showerLock=false;self._endAction();self.actor.play('shake');if(onEnd&&App.pet)onEnd();
        });
    },

    // ═══ BALAI — broom sweeps poops, they fade ═══
    showBigBroom:function(onEnd,poopCount){
        var self=this;
        // One broom per poop, placed ON each poop, fading progressively over the countdown
        var poops=this.els.poopContainer?Array.prototype.slice.call(this.els.poopContainer.querySelectorAll('.poop')):[];
        this._beginAction(undefined,poops.length?parseFloat(poops[0].style.left)||50:50);
        var n=poopCount||poops.length||1;
        var dur=Math.max(3,n*2); // ~2s per poop
        var brooms=[];
        for(var i=0;i<poops.length;i++){
            var poop=poops[i];
            var left=parseFloat(poop.style.left)||(20+i*20);
            var bottom=parseFloat(poop.style.bottom)||6;
            var broom=document.createElement('div');
            broom.textContent='🧹';
            broom.style.cssText='position:absolute;font-size:44px;z-index:8;pointer-events:none;left:'+left+'%;bottom:'+(bottom+2)+'%;transform:translateX(-50%);animation:broomSwing .5s ease-in-out infinite';
            this.els.scene.appendChild(broom);
            brooms.push(broom);
            // Fade the poop progressively over the countdown
            (function(p,delay){p.style.transition='opacity '+dur+'s linear';setTimeout(function(){p.style.opacity='0';},80);})(poop);
        }
        var timer=this._countdown(I18n.t('lbl_cleaning'),dur,'#e8a020',function(){
            for(var b=0;b<brooms.length;b++)brooms[b].remove();
            for(var pp=0;pp<poops.length;pp++){if(poops[pp].parentNode)poops[pp].remove();}
            self._endAction();if(onEnd&&App.pet)onEnd();
        });
    },

    // ═══ SERINGUE — 180°, flies to pet ═══
    showBigSyringe:function(onEnd,opts){
        opts=opts||{};
        var self=this;this._beginAction('sick',50);
        var big=document.createElement('div');big.className='big-food-anim';big.textContent='💉';
        big.style.bottom='45%';big.style.top='auto';big.style.transform='translateX(-50%) rotate(180deg)';
        this.els.scene.appendChild(big);
        var loop=setInterval(function(){self._flyItemToPet('💉',true,45,false,'wince');},1500);
        var dur=opts.duration||20;
        var finish=function(){clearInterval(loop);if(big.parentNode)big.remove();self._endAction();if(onEnd&&App.pet)onEnd();};
        if(opts.noTimer){
            // Pas de compte à rebours propre (géré par l'appelant) — on s'arrête après dur secondes
            setTimeout(finish,dur*1000);
        }else{
            this._countdown(I18n.t('lbl_healing'),dur,'#e74c3c',finish);
        }
    },

    // ═══ BROSSAGE — big toothbrush, small ones fly to pet, 20s +20% ═══
    showToothbrush:function(onEnd){
        var self=this;this._beginAction('brushing',50);
        var big=document.createElement('div');big.className='big-food-anim';big.textContent='🪥';
        big.style.bottom='55%';big.style.top='auto';big.style.transform='translateX(-50%)';
        this.els.scene.appendChild(big);
        var loop=setInterval(function(){self._flyItemToPet('🪥',false,55,true);},1500);
        var timer=this._countdown(I18n.t('lbl_brushing'),20,'#3498db',function(){
            clearInterval(loop);big.remove();self._endAction();if(onEnd&&App.pet)onEnd();
        });
    },

    // ═══ CALINER — la poule arrive par la gauche, ils se blottissent, puis elle repart ═══
    showHenVisit:function(henSprite,petSize,onAmourEnd,henBottom){
        var w=document.getElementById('hen-wrapper'),img=document.getElementById('hen-sprite'),self=this,hen=this.henActor;
        var W=this.els.scene.clientWidth||360,sz=Math.round((petSize||120)*this._petScale()),away=-Math.round(sz*1.2+20);
        img.src=henSprite;hen.setSrc(henSprite);img.style.width=sz+'px';img.style.height=sz+'px';
        w.style.left='3%';w.style.bottom=(henBottom!==undefined?henBottom:10)+'%';w.style.position='absolute';
        w.style.transition='none';
        w.classList.remove('hidden');
        hen.setState('idle');
        hen.stroll(w,away,0,sz*.45,function(){hen.look(1);hen.setState('cuddle');});
        // Francis vient se placer juste à côté d'elle, tourné vers elle
        this._calinLock=true;this._walking=false;
        this._walkTo((.03*W+sz*1.12)/W*100,function(){if(self._calinLock){self._turn(-1);self._setState('cuddle');}});
        var heartLoop=setInterval(function(){
            var hrt=document.createElement('div');hrt.className='float-item';
            hrt.textContent=['💕','❤️','💗','💖'][Math.floor(Math.random()*4)];
            hrt.style.left=(5+Math.random()*22)+'%';
            hrt.style.top=(28+Math.random()*28)+'%';
            hrt.style.fontSize='48px';
            self.els.sceneItems.appendChild(hrt);setTimeout(function(){hrt.remove();},1500);
        },800);
        var timer=this._countdown(I18n.t('lbl_intimate'),60,'#e84393',function(){
            clearInterval(heartLoop);self._calinLock=false;
            hen.setState('idle');hen.stroll(w,0,away,sz*.45,function(){w.classList.add('hidden');});
            if(!self._actionLock){self._endAction();self._rest=2.5;self.actor.play('joy');}
            if(onAmourEnd)onAmourEnd();
        });
    },

    // ═══ DORMIR — 10s with Zzz, gauge at end ═══
    showSleepAnimation:function(onEnd,seconds){
        var self=this;this._beginAction('sleeping');
        seconds=seconds||10;
        this._sleepZLoop=setInterval(function(){
            var z=document.createElement('div');z.className='zzz';z.textContent='Z';
            z.style.left=(self.currentPetX+5+Math.random()*5)+'%';z.style.top=(35+Math.random()*10)+'%';
            z.style.fontSize=(20+Math.random()*16)+'px';
            self.els.sceneItems.appendChild(z);setTimeout(function(){z.remove();},2000);
        },800);
        this._sleepTimer=this._countdown(I18n.t('lbl_sleeping'),seconds,'#9b59b6',function(){
            clearInterval(self._sleepZLoop);self._sleepZLoop=null;self._endAction();if(onEnd&&App.pet)onEnd();
        });
    },
    stopSleepAnimation:function(){
        if(this._sleepZLoop){clearInterval(this._sleepZLoop);this._sleepZLoop=null;}
        if(this._sleepTimer){if(this._sleepTimer.interval)clearInterval(this._sleepTimer.interval);if(this._sleepTimer.el)this._sleepTimer.el.remove();this._sleepTimer=null;}
        // Remove lingering zzz
        if(this.els.sceneItems){var zs=this.els.sceneItems.querySelectorAll('.zzz');for(var i=0;i<zs.length;i++)zs[i].remove();}
        this._endAction();this._rest=3;
    },

    petHappyAnimation:function(){this._walking=false;this._rest=2;this.actor.play('joy');},
    showEmotion:function(e,d){this.els.emotionIcon.textContent=e;this.els.emotionBubble.classList.remove('hidden');var s=this;setTimeout(function(){s.els.emotionBubble.classList.add('hidden');},d||1500);},
    showSpeech:function(t,ms){
        if(Guide.on)return;
        var b=this.els.speechBubble,tx=this.els.speechText;
        tx.textContent=t;
        b.setAttribute('dir','ltr');
        // Position above current pet (bubble is now OUTSIDE pet-wrapper, no mirror)
        var petBottom=8; // pet wrapper bottom %
        b.style.bottom='42%';
        b.classList.remove('hidden');
        this._bubble=[b.offsetWidth/2,this.els.scene.clientWidth];this._followBubble();
        this.actor.talk(2);
        var s=this;clearTimeout(this._speechT);
        this._speechT=setTimeout(function(){b.classList.add('hidden');},ms||3000);
    },
    // La bulle suit Francis sans jamais sortir de l'écran ; sa pointe reste au-dessus de lui
    _followBubble:function(){
        var b=this.els.speechBubble,m=this._bubble;if(!b||!m||b.classList.contains('hidden'))return;
        var x=this.currentPetX/100*m[1],c=Math.max(m[0]+6,Math.min(m[1]-m[0]-6,x)),t=Math.max(12-m[0],Math.min(m[0]-12,x-c));
        b.style.left=c+'px';b.style.setProperty('--pointe',t+'px');
    },
    showSleepZ:function(){var z=document.createElement('div');z.className='zzz';z.textContent='Z';z.style.left=(this.currentPetX+5)+'%';z.style.top='35%';this.els.sceneItems.appendChild(z);setTimeout(function(){z.remove();},2000);},
    showHeartAt:function(x,y){
        // Flood screen with hearts on caress
        for(var i=0;i<8;i++){
            (function(idx){
                setTimeout(function(){
                    var h=document.createElement('div');h.className='caress-heart';
                    h.textContent=['💕','❤️','💗','💖','💝'][Math.floor(Math.random()*5)];
                    h.style.left=(10+Math.random()*80)+'%';
                    h.style.top=(20+Math.random()*60)+'%';
                    h.style.setProperty('--rot',(Math.random()*40-20)+'deg');
                    h.style.fontSize=(28+Math.random()*30)+'px';
                    document.body.appendChild(h);setTimeout(function(){h.remove();},1500);
                },idx*80);
            })(i);
        }
        // "+1% amour" label
        var lbl=document.createElement('div');lbl.className='amour-label';lbl.textContent='+1% 💕';
        lbl.style.left='50%';lbl.style.top='35%';
        document.body.appendChild(lbl);setTimeout(function(){lbl.remove();},1800);
    },
    showCoinAt:function(x,y,n){
        var o=document.body.getBoundingClientRect();x-=o.left;y-=o.top; // sur ordinateur, le jeu est dans un cadre centré
        // Une seule pièce qui s'envole (plus fluide)
        var c=document.createElement('div');c.className='coin-burst';
        c.textContent='🪙';
        c.style.left=x+'px';c.style.top=y+'px';
        c.style.setProperty('--dx',(Math.random()*30-15)+'px');
        document.body.appendChild(c);setTimeout(function(){c.remove();},1000);
        var lbl=document.createElement('div');lbl.className='coin-label';lbl.textContent='+'+(n||1);
        lbl.style.left=x+'px';lbl.style.top=(y-20)+'px';
        document.body.appendChild(lbl);setTimeout(function(){lbl.remove();},1200);
    },
    showFloatingItem:function(e,x,y){var d=document.createElement('div');d.className='float-item';d.textContent=e;d.style.left=(x||50)+'%';d.style.top=(y||60)+'%';this.els.sceneItems.appendChild(d);setTimeout(function(){d.remove();},1500);},
    showEvolution:function(o,n){
        var oldEl=document.getElementById('evo-old'),newEl=document.getElementById('evo-new');
        // Vrais visuels des personnages (sprites) au lieu des emojis
        if(oldEl)oldEl.innerHTML=o.sprite?'<img src="'+o.sprite+'" alt="">':o.emoji;
        if(newEl)newEl.innerHTML=n.sprite?'<img src="'+n.sprite+'" alt="">':n.emoji;
        document.getElementById('evo-desc').textContent=Engine.tName(n);
        document.getElementById('evolution-screen').classList.remove('hidden');
        var oldImg=oldEl&&oldEl.querySelector('img'),newImg=newEl&&newEl.querySelector('img');
        if(oldImg)Puppet.attach(oldImg,true);
        if(newImg){var star=Puppet.attach(newImg,true);star.auto=['joy','flap','joy','crow'];star.nextGest=.6;}
        this.launchFireworks();
    },
    launchFireworks:function(){
        var host=document.getElementById('evolution-screen')||document.body;
        var colors=['#ff5252','#ffd740','#69f0ae','#40c4ff','#e040fb','#ffab40'];
        var bursts=8;
        for(var b=0;b<bursts;b++){
            (function(bi){setTimeout(function(){
                var cx=15+Math.random()*70, cy=15+Math.random()*45;
                var col=colors[Math.floor(Math.random()*colors.length)];
                for(var p=0;p<18;p++){
                    var ang=(p/18)*Math.PI*2, dist=60+Math.random()*70;
                    var dot=document.createElement('div');
                    dot.style.cssText='position:fixed;left:'+cx+'vw;top:'+cy+'vh;width:8px;height:8px;border-radius:50%;background:'+col+';z-index:400;pointer-events:none;box-shadow:0 0 8px '+col+';';
                    host.appendChild(dot);
                    dot.animate([{transform:'translate(-50%,-50%) scale(1)',opacity:1},{transform:'translate(calc(-50% + '+Math.cos(ang)*dist+'px),calc(-50% + '+Math.sin(ang)*dist+'px)) scale(.3)',opacity:0}],{duration:1100+Math.random()*400,easing:'cubic-bezier(.2,.6,.3,1)',fill:'forwards'}).onfinish=function(){dot.remove();};
                }
            },bi*350);})(b);
        }
    },
    hideEvolution:function(){document.getElementById('evolution-screen').classList.add('hidden');},
    showDeath:function(pet){var age=Engine.getAge(pet);document.getElementById('death-desc').textContent=I18n.t('death_lived',{nom:pet.nom,d:age.days,cause:(pet.causeMortKey?I18n.t(pet.causeMortKey):(pet.causeMort||I18n.t('cause_unknown')))});document.getElementById('death-stats').innerHTML='<p style="color:#8899bb">XP:'+pet.experience+' 🪙'+pet.coins+'</p>';document.getElementById('death-screen').classList.remove('hidden');var sc=document.getElementById('scene');if(sc)sc.classList.add('dead-scene');},
    hideDeath:function(){document.getElementById('death-screen').classList.add('hidden');var sc=document.getElementById('scene');if(sc)sc.classList.remove('dead-scene');},
    toast:function(m){var el=document.getElementById('toast'),tx=document.getElementById('toast-text');tx.textContent=m;el.classList.remove('hidden');clearTimeout(this._tt);this._tt=setTimeout(function(){el.classList.add('hidden');},2500);},

    // Grande notification en haut du décor de jeu (visible dans la scène)
    sceneNotif:function(m){
        var el=document.getElementById('scene-notif'),tx=document.getElementById('scene-notif-text');
        if(!el||!tx){this.toast(m);return;}
        tx.textContent=m;
        el.classList.remove('hidden');
        el.classList.remove('scene-notif-in');void el.offsetWidth;el.classList.add('scene-notif-in');
        clearTimeout(this._snt);
        this._snt=setTimeout(function(){el.classList.add('hidden');},5000);
    },

    // Nettoie tous les artefacts d'événement (tornades, renards, virus, sirène, overlays, compte à rebours)
    clearEventArtifacts:function(){
        var scene=document.getElementById('scene');
        if(scene){
            var sel=['.evt-tmp','.evt-fox','.evt-fuite','.evt-siren','.evt-storm-dark','.evt-rain-overlay','.evt-hunter','.evt-chantal','#evt-countdown','#evt-storm-band','.evt-covid-alarm'];
            for(var i=0;i<sel.length;i++){var els=scene.querySelectorAll(sel[i]);for(var j=0;j<els.length;j++)els[j].remove();}
        }
        var pw=document.getElementById('pet-wrapper');if(pw)pw.style.visibility='visible';
        this._chantalActive=false;this.setEventMood(null);
        try{if(typeof Weather!=='undefined'&&Weather._forceRain)Weather._forceRain(false);}catch(e){}
        try{if(typeof App!=='undefined'&&App._rainAudio)App._rainAudio.pause();}catch(e){}
        try{if(typeof App!=='undefined'&&App._alarmAudio){App._alarmAudio.pause();App._alarmAudio.currentTime=0;}}catch(e){}
    },
    haptic:function(){},
    renderFoodGrid:function(){return Engine.FOODS.map(function(f){return'<div class="food-item" data-food="'+f.id+'"><span class="food-icon">'+f.emoji+'</span><span class="food-name">'+Engine.tName(f)+'</span><span class="food-stats">'+I18n.t('food_plus',{n:f.faim})+'</span></div>';}).join('');},
    _circGauge:function(pct,color,centerText,sub){
        var circ=100.5;var off=circ*(1-pct);
        return '<div class="prog-circ"><svg viewBox="0 0 40 40"><circle class="prog-track" cx="20" cy="20" r="16"/><circle class="prog-fill" cx="20" cy="20" r="16" style="stroke:'+color+';stroke-dasharray:'+circ+';stroke-dashoffset:'+off+'"/></svg><div class="prog-center">'+centerText+'</div></div><div class="prog-sub">'+sub+'</div>';
    },
    renderStatsDetail:function(pet){
        var sc=function(v){return v>=70?'#44cc66':v>=40?'#f0c040':'#e74c3c';};
        var stage=Engine.STAGES[pet.stade],age=Engine.getAge(pet);
        var xp=Engine.getXPProgress(pet);
        var evo=Engine.getEvolutionProgress(pet);
        // ── Bloc progression EN HAUT ──
        var html='<div class="stats-progress-row">';
        // XP
        html+='<div class="prog-card"><div class="prog-title">⭐ Expérience</div>'+
            this._circGauge(xp.done,'#b388ff',Math.round(xp.done*100)+'%',xp.xp+' / '+xp.target+' XP')+'</div>';
        // Évolution
        if(evo.total>0){
            html+='<div class="prog-card"><div class="prog-title">🥚 Évolution</div>'+
                this._circGauge(evo.done,'#4a90d9',Math.round(evo.done*100)+'%',Math.floor(evo.elapsed)+'h / '+evo.total+'h')+'</div>';
        }else{
            html+='<div class="prog-card"><div class="prog-title">🏆 Stade final</div>'+
                this._circGauge(1,'#f0c040','MAX','Coq Vieux')+'</div>';
        }
        html+='</div>';
        // Cartes infos
        html+='<div class="stats-info-grid"><div class="stats-info-card"><div class="label">'+I18n.t('info_stage')+'</div><div class="value">'+stage.emoji+' '+Engine.tName(stage)+'</div></div><div class="stats-info-card"><div class="label">'+I18n.t('info_age')+'</div><div class="value">'+age.days+'j '+age.hours+'h '+age.minutes+'min</div></div></div>';
        // Bonheur
        html+='<div class="stats-section-title">Jauges</div>';
        html+='<div class="bonheur-main-row"><span class="stat-emoji">😊</span><div class="stat-info"><div class="stat-name">Bonheur général</div><div class="stat-value" style="color:'+sc(pet.bonheur)+'">'+Math.round(pet.bonheur)+'%</div><div class="stat-bar-big"><div class="stat-bar-fill" style="width:'+pet.bonheur+'%;background:'+sc(pet.bonheur)+'"></div></div></div></div>';
        var rows=[{e:'🌾',n:'Faim',v:pet.faim},{e:'🎮',n:'Jeu',v:pet.jeu||0},{e:'⚡',n:'Énergie',v:pet.energie},{e:'❤️',n:'Santé',v:pet.sante},{e:'🧼',n:'Hygiène',v:pet.hygiene||50},{e:'🧠',n:'Intellect',v:pet.intellect||30},{e:'💕',n:'Amour',v:pet.amour||30},{e:'👷',n:'Travail',v:pet.travail||0}];
        html+=rows.map(function(s){return'<div class="stat-row"><span class="stat-emoji">'+s.e+'</span><div class="stat-info"><div class="stat-name">'+s.n+'</div><div class="stat-value" style="color:'+sc(s.v)+'">'+Math.round(s.v)+'%</div><div class="stat-bar-big"><div class="stat-bar-fill" style="width:'+s.v+'%;background:'+sc(s.v)+'"></div></div></div></div>';}).join('');
        return html;
    }
};

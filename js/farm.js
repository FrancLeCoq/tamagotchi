var Farm = {
    HEN_COST:50, MAX_HENS:20, DEPLETION_RATE:3,
    canvas:null, ctx:null, hens:[], animFrame:null, isOpen:false,
    W:0, H:0, DPR:1, // taille de la scène en pixels CSS ; le canvas, lui, suit la densité de l'écran
    bgDayImg:null, bgNightImg:null,

    ensureData:function(pet){
        if(!pet.farm) pet.farm={hens:0,feedLevel:100,cleanLevel:100,lastUpdate:Date.now(),deadRecent:0,totalEggs:0,farmPoops:0,pendingEggs:0,eggAccum:0};
        var f=pet.farm;
        // Sanitation : évite tout NaN/undefined hérité d'anciennes sauvegardes
        if(typeof f.hens!=='number'||isNaN(f.hens))f.hens=0;
        f.hens=Math.max(0,Math.min(this.MAX_HENS,Math.floor(f.hens)));
        if(typeof f.feedLevel!=='number'||isNaN(f.feedLevel))f.feedLevel=100;
        if(typeof f.cleanLevel!=='number'||isNaN(f.cleanLevel))f.cleanLevel=100;
        if(typeof f.eggAccum!=='number'||isNaN(f.eggAccum))f.eggAccum=0;
        if(typeof f.pendingEggs!=='number'||isNaN(f.pendingEggs))f.pendingEggs=0;
        if(typeof f.lastUpdate!=='number'||isNaN(f.lastUpdate))f.lastUpdate=Date.now();
        if(typeof f.lastReaperDay!=='number'||isNaN(f.lastReaperDay))f.lastReaperDay=0;
        return f;
    },

    showHenDeathAnimation:function(deaths){
        var scene=document.getElementById('farm-scene');if(!scene)return;
        var self=this;
        // La faucheuse traverse l'écran
        var reaper=document.createElement('div');
        reaper.textContent='💀';
        reaper.style.cssText='position:absolute;left:-60px;top:35%;font-size:54px;z-index:30;pointer-events:none;filter:drop-shadow(0 0 10px rgba(120,0,0,.8))';
        scene.appendChild(reaper);
        if(reaper.animate){
            reaper.animate([
                {left:'-60px',opacity:0},
                {left:'40%',opacity:1,offset:.5},
                {left:'110%',opacity:0}
            ],{duration:2200,easing:'ease-in-out'}).onfinish=function(){reaper.remove();};
        }else{setTimeout(function(){reaper.remove();},2200);}
        // Petite tête de mort sur chaque poule disparue
        (deaths||[]).forEach(function(d){
            if(d.x===undefined)return;
            var rect=self.canvas?self.canvas.getBoundingClientRect():null;
            var sk=document.createElement('div');
            sk.textContent='☠️';
            var leftPct=self.canvas?(d.x/self.W*100):50;
            var topPct=self.canvas?(d.y/self.H*100):50;
            sk.style.cssText='position:absolute;left:'+leftPct+'%;top:'+topPct+'%;font-size:32px;z-index:31;pointer-events:none;transform:translate(-50%,-50%)';
            scene.appendChild(sk);
            if(sk.animate){
                sk.animate([
                    {opacity:0,transform:'translate(-50%,-50%) scale(.3)'},
                    {opacity:1,transform:'translate(-50%,-80%) scale(1.2)',offset:.4},
                    {opacity:0,transform:'translate(-50%,-160%) scale(.8)'}
                ],{duration:2500,easing:'ease-out'}).onfinish=function(){sk.remove();};
            }else{setTimeout(function(){sk.remove();},2500);}
        });
    },

    // Décès de poules selon le bonheur de Francis
    checkBonheurDeaths:function(pet){
        var farm=this.ensureData(pet);
        if(farm.hens<=0)return 0;
        var b=pet.bonheur||100;
        var target=0;
        if(b<=0)target=farm.hens;
        else if(b<5)target=4;
        else if(b<10)target=3;
        else if(b<15)target=2;
        else if(b<20)target=1;
        // Combien on a déjà tué pour ce palier
        if(farm._bonheurDeaths===undefined)farm._bonheurDeaths=0;
        // Reset si le bonheur remonte au dessus de 20
        if(b>=20){farm._bonheurDeaths=0;return 0;}
        var toKill=target-farm._bonheurDeaths;
        if(toKill>0){
            toKill=Math.min(toKill,farm.hens);
            // Positions des poules qui meurent (pour l'animation)
            var deaths=[];
            for(var i=0;i<toKill;i++){
                if(this.hens&&this.hens.length>0){
                    var idx=Math.floor(Math.random()*this.hens.length);
                    deaths.push({x:this.hens[idx].x,y:this.hens[idx].y});
                    this.hens.splice(idx,1);
                }
            }
            farm.hens-=toKill;
            farm._bonheurDeaths+=toKill;
            if(this.isOpen)this.showHenDeathAnimation(deaths);
            if(typeof Renderer!=='undefined')Renderer.toast(I18n.t('f_hens_died',{n:toKill}));
            return toKill;
        }
        return 0;
    },

    update:function(pet){
        var farm=this.ensureData(pet);
        if(farm.hens<=0) return farm;
        var now=Date.now(), elapsed=(now-farm.lastUpdate)/3600000;
        if(elapsed<0.01) return farm;
        var rate=this.DEPLETION_RATE*farm.hens*0.15;
        farm.feedLevel=Math.max(0,farm.feedLevel-elapsed*rate);
        farm.cleanLevel=Math.max(0,farm.cleanLevel-elapsed*rate*0.7);
        farm.deadRecent=0;
        if(farm.feedLevel<=0&&farm.hens>0){
            var d=Math.min(farm.hens,Math.ceil(elapsed*0.5));
            farm.hens-=d;farm.deadRecent=d;farm.feedLevel=5;
        }
        if(farm.cleanLevel<=0&&farm.hens>0){
            var d2=Math.min(farm.hens,Math.ceil(elapsed*0.3));
            farm.hens-=d2;farm.deadRecent+=d2;farm.cleanLevel=5;
        }
        // Production d'œufs basée sur le TEMPS DE JEU, calibrée pour 100 œufs / poule / jour réel
        // (donc 20 poules → 2000 œufs/jour réel). Taux = 100 / (24h réelles × 30 h-jeu) ≈ 0.13889 /h-jeu/poule.
        // Gating : ne pond que pendant la durée où mangeoire ET propreté sont restées > 20%.
        if(farm.hens>0){
            var hourMs=(typeof Weather!=='undefined'&&Weather.HOUR_MS)?Weather.HOUR_MS:3600000;
            var EGG_RATE=0.138889; // œufs par heure de jeu par poule
            var feedStart=farm.feedLevel+elapsed*rate; // niveau au début de la période
            var cleanStart=farm.cleanLevel+elapsed*rate*0.7;
            var hFeedOK=rate>0?Math.max(0,(feedStart-20)/rate):elapsed;
            var hCleanOK=(rate*0.7)>0?Math.max(0,(cleanStart-20)/(rate*0.7)):elapsed;
            var hoursProductive=Math.max(0,Math.min(elapsed,hFeedOK,hCleanOK)); // heures réelles "OK"
            if(hoursProductive>0){
                var gameHoursProd=(hoursProductive*3600000)/hourMs; // converties en heures de jeu
                farm.eggAccum=(farm.eggAccum||0)+gameHoursProd*farm.hens*EGG_RATE;
                var newEggs=Math.floor(farm.eggAccum);
                if(newEggs>0){farm.eggAccum-=newEggs;farm.pendingEggs=(farm.pendingEggs||0)+newEggs;farm.totalEggs+=newEggs;}
            }
        }
        // À 20/20 : la faucheuse retire 1 poule environ tous les 5 jours de jeu (surpopulation)
        if(farm.hens>=this.MAX_HENS&&typeof Weather!=='undefined'&&Weather.gameDay){
            var gd=Weather.gameDay();
            if(!farm.lastReaperDay)farm.lastReaperDay=gd;
            if(gd-farm.lastReaperDay>=5){
                farm.lastReaperDay=gd;
                farm.hens=Math.max(0,farm.hens-1);
                farm.deadRecent=(farm.deadRecent||0)+1;
                if(this.isOpen&&this.hens&&this.hens.length>0){var ri=Math.floor(Math.random()*this.hens.length);var dpos=[{x:this.hens[ri].x,y:this.hens[ri].y}];this.hens.splice(ri,1);this.showHenDeathAnimation(dpos);}
            }
        }
        farm.lastUpdate=now;
        return farm;
    },

    buyHen:function(pet){
        var farm=this.ensureData(pet);
        if(farm.hens>=this.MAX_HENS) return {ok:false,msg:I18n.t('f_pen_full',{n:this.MAX_HENS})};
        if(pet.coins<this.HEN_COST) return {ok:false,msg:I18n.t('f_need',{c:this.HEN_COST,h:pet.coins})};
        pet.coins-=this.HEN_COST;farm.hens++;
        return {ok:true,msg:I18n.t('f_new_hen',{h:farm.hens,m:this.MAX_HENS})};
    },

    feedEnclosure:function(pet){
        var farm=this.ensureData(pet);
        if(farm.hens<=0) return {ok:false,msg:I18n.t('f_no_hens')};
        farm.feedLevel=Math.min(100,farm.feedLevel+20);pet.coins+=1;
        return {ok:true,msg:I18n.t('f_fed')};
    },

    cleanEnclosure:function(pet){
        var farm=this.ensureData(pet);
        // Nettoyage complet de l'enclos
        farm.cleanLevel=100;pet.coins+=1;
        // Les cacas suivent la propreté (1 caca = 10%) → enclos propre = 0 caca
        farm.farmPoops=0;
        return {ok:true,msg:I18n.t('f_cleaned')};
    },

    open:function(pet){
        this.isOpen=true;
        // Dynamic sky matching time of day
        this._updateFarmSky();
        this._initFarmCelestial();
        this._initEggCorner();
        if(this._farmSkyIv)clearInterval(this._farmSkyIv);if(this._farmCelIv)clearInterval(this._farmCelIv);if(this._farmRainIv)cancelAnimationFrame(this._farmRainIv);if(this._eggIv)clearInterval(this._eggIv);
        var selfF=this;this._farmSkyIv=setInterval(function(){selfF._updateFarmSky();},3000);
        var farm=this.ensureData(pet);
        this.update(pet);
        document.getElementById('farm-screen').classList.remove('hidden');
        Puppet.focus(document.getElementById('farm-screen'));
        if(typeof World!=='undefined')World.farm(true);

        // Preload images
        Puppet.preload('assets/sprites/poule_enclos.png');
        

        // Setup canvas after a frame so DOM is ready
        var self=this;
        requestAnimationFrame(function(){
            self.canvas=document.getElementById('farm-canvas');
            if(!self.canvas) return;
            self.ctx=self.canvas.getContext('2d');
            var container=document.getElementById('farm-scene');
            self.W=container.offsetWidth;self.H=container.offsetHeight;
            self.DPR=Math.min(2,window.devicePixelRatio||1);
            self.canvas.width=Math.round(self.W*self.DPR);
            self.canvas.height=Math.round(self.H*self.DPR);
            self.initHens(farm.hens);
            self.renderUI(pet);
            if(farm.deadRecent>0) self.showDeathNotice(farm.deadRecent);
            self._lastFrame=0;self.animate();
        });
    },

    close:function(){
        this.isOpen=false;
        if(this.animFrame) cancelAnimationFrame(this.animFrame);
        document.getElementById('farm-screen').classList.add('hidden');
        if(typeof World!=='undefined')World.farm(false);
    },

    // Une poule : x,y = coin haut-gauche de sa case ; ses pattes touchent le bas de la case
    _newHen:function(x,y,flip){
        var a=new Puppet.Actor('poule_enclos');
        a.tempo=.85+Math.random()*.4;a.look(flip?-1:1);a.face=a.facing;
        return {a:a,x:x,y:y,targetX:x,targetY:y,v:0,speed:15+Math.random()*16,state:'idle',stateTimer:Math.random()*3};
    },
    _henSize:function(){return (typeof App!=='undefined'&&App._isDesktop)?52.5*1.15:52.5;}, // +15% sur PC uniquement
    _henTarget:function(h){
        h.targetX=this.W*0.28+Math.random()*(this.W*0.65);
        h.targetY=this.H*0.52+Math.random()*(this.H*0.40);
        h.state='walking';h.stateTimer=12;
    },
    initHens:function(count){
        this.hens=[];
        if(!this.canvas) return;
        for(var i=0;i<count;i++)this.hens.push(this._newHen(30+Math.random()*(this.W-80),this.H*0.54+Math.random()*(this.H*0.34),Math.random()>.5));
    },

    updateHens:function(dt){
        if(!this.canvas)return;
        var sz=this._henSize(),i,h,n=this.hens.length;
        // Bornes pour garder les poules ENTIÈREMENT visibles dans l'enclos (sur l'herbe)
        var minX=4,maxX=this.W-sz-4;
        var minY=this.H*0.50,maxY=this.H-sz-4;
        for(i=0;i<n;i++){h=this.hens[i];h.px=h.x;h.py=h.y;}
        // Les poules s'écartent en douceur. En profondeur (y) elles peuvent être plus proches : l'une passe devant l'autre.
        var minDist=n>12?38:(n>8?46:56),ease=Math.min(1,dt*3);
        for(var a=0;a<n;a++){
            for(var b=a+1;b<n;b++){
                var A=this.hens[a],C=this.hens[b],dx=A.x-C.x,dy=(A.y-C.y)*1.8;
                var dist=Math.sqrt(dx*dx+dy*dy);
                if(dist<minDist&&dist>0){
                    var push=(minDist-dist)/2*ease;
                    A.x+=dx/dist*push;A.y+=dy/dist*push/1.8;
                    C.x-=dx/dist*push;C.y-=dy/dist*push/1.8;
                }
            }
        }
        for(i=0;i<n;i++){
            h=this.hens[i];
            h.stateTimer-=dt;
            if(h.stateTimer<=0&&!h.a.busy()){
                var r=Math.random();
                if(r<.42)this._henTarget(h);
                else{
                    h.state='idle';h.stateTimer=.4+Math.random()*2;
                    if(r<.85)h.a.play(['peck','peck','peck','peck','scratch','scratch','tilt','tilt','shake','stretch','flap'][Math.floor(Math.random()*11)]);
                }
            }
            if(h.state==='walking'){
                var dx2=h.targetX-h.x,dy2=h.targetY-h.y,left=Math.sqrt(dx2*dx2+dy2*dy2);
                if(left<1.5){h.state='idle';h.v=0;h.stateTimer=.2+Math.random()*1.5;}
                else{
                    if(Math.abs(dx2)>3&&h.a.facing!==(dx2<0?-1:1)){h.a.look(dx2);h.v=0;}
                    // accélère au départ, ralentit à l'arrivée
                    var want=Math.min(h.speed,Math.sqrt(3.2*h.speed*left)+3);
                    if(h.a.face!==h.a.facing)want*=Math.max(.12,h.a.face*h.a.facing);
                    h.v+=Math.max(-4*h.speed*dt,Math.min(2.6*h.speed*dt,want-h.v));
                    var d=Math.min(left,h.v*dt);h.x+=dx2/left*d;h.y+=dy2/left*d;
                }
            }else h.v=0;
            // Clamp : aucune poule ne sort de l'enclos (sinon elles deviennent invisibles).
            // On autorise une entrée par la gauche (x négatif) tant que la poule "marche" vers sa cible.
            var leftLimit=(h.state==='walking'&&h.x<minX&&h.targetX>h.x)?-60:minX;
            if(h.x<leftLimit)h.x=leftLimit;if(h.x>maxX)h.x=maxX;
            if(h.y<minY)h.y=minY;if(h.y>maxY)h.y=maxY;
            // Les pattes suivent le chemin réellement parcouru, même quand une voisine la pousse
            var mx=h.x-h.px,my=h.y-h.py;
            h.a.walk(Math.sqrt(mx*mx+my*my)/this._henScale(h));
            h.a.update(dt);
        }
    },
    // Échelle du dessin : un peu plus petite au fond de l'enclos qu'au premier plan
    _henScale:function(h){
        var depth=Math.max(0,Math.min(1,(h.y/this.H-.5)/.4));
        return this._henSize()/52.5*(.092+.02*depth);
    },

    drawHens:function(){
        var sz=this._henSize(),list=[],D=this.DPR;
        var hens=this.hens.slice().sort(function(a,b){return a.y-b.y;}); // les plus proches par-dessus
        for(var i=0;i<hens.length;i++){
            var h=hens[i];
            list.push({a:h.a,ctx:this.ctx,x:(h.x+sz/2)*D,y:(h.y+sz)*D,k:this._henScale(h)*D});
        }
        Puppet.paint(list);
    },

    animate:function(){
        if(!this.isOpen||!this.canvas||!this.ctx) return;
        // Travail gauge ticks while in enclos
        if(typeof App!=='undefined'&&App.pet){App.pet.travail=Math.min(100,(App.pet.travail||0)+0.005);}
        // 1 caca = 10% de saleté : nombre de cacas = (100 - cleanLevel) / 10, en correspondance directe
        var farm=(typeof App!=='undefined'&&App.pet)?App.pet.farm:null;
        if(farm){
            var poopTarget=Math.max(0,Math.floor((100-(farm.cleanLevel||0))/10));
            farm.farmPoops=poopTarget;
        }
        var now=performance.now(),dt=this._lastFrame?Math.min(.05,(now-this._lastFrame)/1000):.016;this._lastFrame=now;
        var isDay=Weather.getBri()>0.5;
        this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height);
        if(!isDay&&!(typeof World!=='undefined'&&World.on)){this.ctx.fillStyle='rgba(10,10,40,0.35)';this.ctx.fillRect(0,0,this.canvas.width,this.canvas.height);}
        this.updateHens(dt);
        this.drawHens();
        this.drawFarmPoops();
        var self=this;
        this.animFrame=requestAnimationFrame(function(){self.animate();});
    },

    renderUI:function(pet){
        var farm=this.ensureData(pet);
        var fb=document.getElementById('farm-feed-bar');
        var cb=document.getElementById('farm-clean-bar');
        var farmBon=Math.round(((farm.feedLevel||0)+(farm.cleanLevel||0))/2);
        var fbonBar=document.getElementById('farm-bonheur-bar');
        var fbonPct=document.getElementById('farm-bonheur-pct');
        if(fbonBar){fbonBar.style.width=farmBon+'%';fbonBar.style.background=farmBon>60?'#44cc66':farmBon>30?'#e8a020':'#e74c3c';}
        if(fbonPct)fbonPct.textContent=farmBon+'%';
        if(fb){fb.style.width=farm.feedLevel+'%';fb.style.background=farm.feedLevel>40?'#2ecc71':farm.feedLevel>15?'#f39c12':'#e74c3c';}
        if(cb){cb.style.width=farm.cleanLevel+'%';cb.style.background=farm.cleanLevel>40?'#2ecc71':farm.cleanLevel>15?'#f39c12':'#e74c3c';}
        var info=document.getElementById('farm-info');
        if(info) info.innerHTML='<span>🐔 '+farm.hens+'/'+this.MAX_HENS+'</span><span>🪙 '+pet.coins+'</span>';
        // Gray out controls when no hens
        var noHens=farm.hens<=0;
        var rows=['farm-feed-row','farm-clean-row','farm-bonheur-row'];
        for(var ri=0;ri<rows.length;ri++){var row=document.getElementById(rows[ri]);if(row)row.style.opacity=noHens?'.35':'1';}
        var feedBtn=document.getElementById('btn-farm-feed');if(feedBtn)feedBtn.disabled=noHens;
        var cleanBtn=document.getElementById('btn-farm-clean');if(cleanBtn)cleanBtn.disabled=noHens;
    },

    showDeathNotice:function(count){
        var n=document.getElementById('farm-death-notice');
        if(n){n.textContent='💀 -'+count+' poule'+(count>1?'s':'');n.classList.remove('hidden');
        setTimeout(function(){n.classList.add('hidden');},4000);}
    },

    addHenToScene:function(){
        if(!this.canvas) return;
        var h=this._newHen(-40,this.H*0.56+Math.random()*(this.H*0.36),false);
        this._henTarget(h);h.speed=30; // elle entre d'un bon pas
        this.hens.push(h);
    },

        showFeedAnimation:function(foodEmoji){
        var scene=document.getElementById('farm-scene');if(!scene)return;
        var self=this;
        // Big corn at center (40% from bottom), pulsing
        var big=document.createElement('div');
        big.style.cssText='position:absolute;bottom:75%;left:50%;transform:translateX(-50%);font-size:72px;z-index:12;pointer-events:none;animation:farmFoodPulse 1s ease-in-out infinite';
        big.textContent='🌽';
        scene.appendChild(big);
        var count=0,maxCount=18;
        var loop=setInterval(function(){
            if(!self.isOpen||count>=maxCount){clearInterval(loop);setTimeout(function(){if(big.parentNode)big.remove();},600);return;}
            count++;
            // Target an actual hen position (or random if none)
            var tx,ty;
            if(self.hens&&self.hens.length&&self.canvas){
                var h=self.hens[Math.floor(Math.random()*self.hens.length)],sz=self._henSize();
                tx=h.x+sz/2+(h.a.facing*sz*.35)-14;ty=h.y+sz*.75-14; // au sol, juste devant elle
                h.state='idle';h.stateTimer=3.2; // elle s'arrête, regarde le grain arriver puis le picore
                setTimeout(function(){if(self.isOpen)h.a.play('peck');},1150);
            }else{tx=self.canvas?self.W*(0.3+Math.random()*0.6):200;ty=self.canvas?self.H*(0.5+Math.random()*0.3):200;}
            var item=document.createElement('div');
            var startX=self.canvas?self.W/2:200,startY=self.canvas?self.H*0.25:150;
            var dx=tx-startX,dy=ty-startY;
            item.style.cssText='position:absolute;font-size:28px;z-index:11;pointer-events:none;left:'+startX+'px;top:'+startY+'px';
            item.textContent='🌽';
            scene.appendChild(item);
            // Fly to hen + fade to 0 on arrival (same as main scene)
            if(item.animate){
                item.animate([
                    {transform:'translate(0,0) scale(1)',opacity:1},
                    {transform:'translate('+dx*0.85+'px,'+dy*0.85+'px) scale(.6)',opacity:.85,offset:.7},
                    {transform:'translate('+dx+'px,'+dy+'px) scale(.2)',opacity:0}
                ],{duration:1400,easing:'ease-in',fill:'forwards'}).onfinish=function(){if(item.parentNode)item.remove();};
            }else{setTimeout(function(){if(item.parentNode)item.remove();},1400);}
        },600);
    },

    // ═══ FARM CLEAN ANIMATION — broom goes to each poop ═══
    showCleanAnimation:function(){
        var scene=document.getElementById('farm-scene');if(!scene)return;
        var self=this;
        this._cleaning=true; // fige l'affichage : on balaie les cacas déjà présents à l'écran
        var poops=Array.prototype.slice.call(scene.querySelectorAll('.farm-poop'));
        if(poops.length===0){this._cleaning=false;return;}
        var n=poops.length;
        var dur=Math.max(3,n*2); // ~2s par caca, comme la scène principale
        var brooms=[];
        for(var i=0;i<poops.length;i++){
            var poop=poops[i];
            var left=parseFloat(poop.style.left)||(20+i*20);
            var bottom=parseFloat(poop.style.bottom)||6;
            var broom=document.createElement('div');
            broom.textContent='🧹';
            broom.style.cssText='position:absolute;font-size:42px;z-index:12;pointer-events:none;left:'+left+'%;bottom:'+(bottom+2)+'%;transform:translateX(-50%);animation:broomSwing .5s ease-in-out infinite';
            scene.appendChild(broom);
            brooms.push(broom);
            // Le caca s'estompe progressivement pendant le compte à rebours
            (function(p){p.style.transition='opacity '+dur+'s linear';setTimeout(function(){p.style.opacity='0';},80);})(poop);
        }
        setTimeout(function(){
            for(var b=0;b<brooms.length;b++){if(brooms[b].parentNode)brooms[b].remove();}
            for(var pp=0;pp<poops.length;pp++){if(poops[pp].parentNode)poops[pp].remove();}
            self._cleaning=false;
            self.syncFarmPoops(); // reflète le nouvel état (0 caca après nettoyage)
        },dur*1000);
    },

    // Poops rendus en éléments DOM (comme la scène principale) pour permettre
    // l'animation de balai + estompage identique.
    syncFarmPoops:function(){
        var scene=document.getElementById('farm-scene');if(!scene)return;
        if(this._cleaning)return; // pendant le nettoyage, on ne re-synchronise pas
        var farm=(typeof App!=='undefined'&&App.pet)?App.pet.farm:null;
        var count=farm?(farm.farmPoops||0):0;
        var existing=scene.querySelectorAll('.farm-poop');
        if(existing.length===count)return; // rien à changer
        // On reconstruit proprement
        for(var e=0;e<existing.length;e++)existing[e].remove();
        for(var i=0;i<count;i++){
            var leftPct=((i*0.17+0.1)%0.9)*100;
            var bottomPct=100-(78+((i%3)*5)); // 22% / 17% / 12% du bas
            var p=document.createElement('div');
            p.className='farm-poop';
            p.textContent='💩';
            p.style.cssText='position:absolute;font-size:'+(scene.clientWidth*0.06)+'px;z-index:6;pointer-events:none;left:'+leftPct+'%;bottom:'+bottomPct+'%;transform:translateX(-50%)';
            scene.appendChild(p);
        }
    },

    drawFarmPoops:function(){
        // Conservé pour compat : la synchro DOM gère désormais l'affichage des cacas
        this.syncFarmPoops();
    }
,

    _updateFarmSky:function(){
        if(typeof World!=='undefined'&&World.on)return; // js/world.js s'en charge
        var scene=document.getElementById('farm-scene');if(!scene)return;
        var h=(typeof Weather!=='undefined')?Weather.getHour():12;
        // Rain darkening
        var raining=(typeof Weather!=='undefined'&&Weather._isRaining)?Weather._isRaining():false;
        scene.classList.toggle('raining',raining);
        // Couleur du ciel IDENTIQUE à la scène principale, AVEC LA MÊME PENTE de dégradé.
        // La bande de ciel de l'enclos occupe 0%→48% ; on prend donc la couleur du dégradé
        // principal à 0 (haut) et à 0.48 (horizon de l'enclos) pour matcher exactement.
        var top,mid;
        if(typeof Weather!=='undefined'&&Weather.skyColorAt){
            top=Weather.skyColorAt(0);mid=Weather.skyColorAt(0.48);
        }else if(typeof Weather!=='undefined'&&Weather.getSkyColors){
            var c=Weather.getSkyColors();top=c.top;mid=c.bottom;
        }else{
            if(h>=8&&h<17){top='rgb(74,144,208)';mid='rgb(135,206,235)';}
            else{top='#0a1228';mid='#1a2848';}
        }
        scene.style.backgroundImage="url('../assets/backgrounds/enclos.png'),linear-gradient(180deg,"+top+" 0%,"+mid+" 48%,#3a6a28 48%,#3a6a28 100%)";
        scene.style.backgroundSize='cover,100% 100%';
        scene.style.backgroundPosition='center bottom,center';
        // Assombrissement nuit identique à la scène principale
        var ov=document.getElementById('farm-night-overlay');
        if(!ov){ov=document.createElement('div');ov.id='farm-night-overlay';ov.style.cssText='position:absolute;inset:0;z-index:2;pointer-events:none;transition:background .8s';scene.appendChild(ov);}
        var bri=(typeof Weather!=='undefined'&&Weather.getBri)?Weather.getBri():1;
        ov.style.background='rgba(5,5,30,'+((1-bri)*0.45)+')';
    }
,

    _initFarmCelestial:function(){
        if(typeof World!=='undefined'&&World.on)return;
        var scene=document.getElementById('farm-scene');if(!scene)return;
        // Remove old
        var old=scene.querySelector('.farm-celestial');if(old)old.remove();
        var wrap=document.createElement('div');
        wrap.className='farm-celestial';
        wrap.style.cssText='position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:2;overflow:hidden';
        wrap.innerHTML='<div class="farm-sun"></div><div class="farm-moon"></div>'+
            '<div class="farm-cloud farm-cloud1"></div>'+
            '<div class="farm-cloud farm-cloud2"></div>'+
            '<div class="farm-cloud farm-cloud3"></div>';
        // Set cloud backgrounds via JS (avoids quote-collision in inline HTML)
        var cloudBg=(typeof Weather!=='undefined'&&Weather._cloudSVG)?Weather._cloudSVG(false):'';
        if(cloudBg){
            var fc=wrap.querySelectorAll('.farm-cloud');
            for(var ci=0;ci<fc.length;ci++){fc[ci].style.backgroundImage='url("'+cloudBg+'")';fc[ci].style.backgroundSize='contain';fc[ci].style.backgroundRepeat='no-repeat';}
        }
        scene.insertBefore(wrap,scene.firstChild);
        this._farmCelWrap=wrap;
        // Rain canvas for enclos
        var rainC=scene.querySelector('.farm-rain-canvas');
        if(!rainC){rainC=document.createElement('canvas');rainC.className='farm-rain-canvas';rainC.style.cssText='position:absolute;inset:0;z-index:6;pointer-events:none';scene.appendChild(rainC);}
        rainC.width=scene.offsetWidth;rainC.height=scene.offsetHeight;
        this._farmRainCanvas=rainC;this._farmRainCtx=rainC.getContext('2d');
        this._farmRainDrops=[];this._farmRainInit=true;
        var selfR=this;
        if(this._farmRainIv)cancelAnimationFrame(this._farmRainIv);if(this._eggIv)clearInterval(this._eggIv);
        var rainLoop=function(){
            selfR._drawFarmRain();selfR._farmRainIv=requestAnimationFrame(rainLoop);
        };rainLoop();
        this._updateFarmCelestial();
        var self=this;
        if(this._farmCelIv)clearInterval(this._farmCelIv);if(this._farmRainIv)cancelAnimationFrame(this._farmRainIv);if(this._eggIv)clearInterval(this._eggIv);
        this._farmCelIv=setInterval(function(){self._updateFarmCelestial();},2000);
    },

    _updateFarmCelestial:function(){
        if(!this._farmCelWrap)return;
        var h=(typeof Weather!=='undefined')?Weather.getHour():12;
        var sun=this._farmCelWrap.querySelector('.farm-sun');
        var moon=this._farmCelWrap.querySelector('.farm-moon');
        var w=this._farmCelWrap.offsetWidth||400;
        if(sun){
            if(h>=6&&h<20){var p=(h-6)/14;sun.style.opacity=Math.min(1,Math.min((h-6)/1.5,(20-h)/1.5));sun.style.left=(p*(w-50)+10)+'px';sun.style.top='8px';}
            else sun.style.opacity='0';
        }
        if(moon){
            if(h>=20||h<6){var nh=h>=20?h-20:h+4,p2=nh/10;moon.style.opacity=Math.min(1,Math.min(nh,10-nh));moon.style.left=(p2*(w-40)+10)+'px';moon.style.top='8px';}
            else moon.style.opacity='0';
        }
    }
,

    _drawFarmRain:function(){
        if(!this._farmRainCtx||!this._farmRainCanvas)return;
        var ctx=this._farmRainCtx,cw=this._farmRainCanvas.width,ch=this._farmRainCanvas.height;
        ctx.clearRect(0,0,cw,ch);
        var raining=(typeof Weather!=='undefined'&&Weather._isRaining)?Weather._isRaining():false;
        var tgt=raining?150:0;
        while(this._farmRainDrops.length<tgt)this._farmRainDrops.push({x:Math.random()*cw,y:Math.random()*-ch,s:5+Math.random()*8,l:10+Math.random()*16});
        while(this._farmRainDrops.length>tgt)this._farmRainDrops.pop();
        if(this._farmRainDrops.length){
            ctx.strokeStyle='rgba(160,196,232,.6)';ctx.lineWidth=1.5;
            for(var k=0;k<this._farmRainDrops.length;k++){
                var d=this._farmRainDrops[k];d.y+=d.s;d.x-=1.5;
                if(d.y>ch){d.y=-20;d.x=Math.random()*cw;}
                ctx.beginPath();ctx.moveTo(d.x,d.y);ctx.lineTo(d.x-2,d.y+d.l);ctx.stroke();
            }
        }
    }
,

    _initEggCorner:function(){
        var scene=document.getElementById('farm-scene');if(!scene)return;
        var old=scene.querySelector('.egg-corner');if(old)old.remove();
        var corner=document.createElement('div');
        corner.className='egg-corner';
        corner.innerHTML='<div class="egg-pile" id="egg-pile"></div><div class="egg-count" id="egg-count">🥚 0</div>';
        scene.appendChild(corner);
        var self=this;
        corner.addEventListener('click',function(){self.collectEggs();});
        this._eggCorner=corner;
        this.updateEggCorner();
        if(this._eggIv)clearInterval(this._eggIv);
        this._eggIv=setInterval(function(){self.updateEggCorner();},2000);
    },

    updateEggCorner:function(){
        if(!this._eggCorner||typeof App==='undefined'||!App.pet||!App.pet.farm)return;
        var n=App.pet.farm.pendingEggs||0;
        var pile=this._eggCorner.querySelector('#egg-pile');
        var cnt=this._eggCorner.querySelector('#egg-count');
        if(cnt)cnt.textContent='🥚 '+n;
        if(pile){
            var show=Math.min(n,12);var html='';
            for(var i=0;i<show;i++){
                var x=(i%4)*16, y=Math.floor(i/4)*12;
                html+='<span class="egg-one" style="left:'+x+'px;bottom:'+y+'px">🥚</span>';
            }
            pile.innerHTML=html;
        }
        this._eggCorner.style.opacity=n>0?'1':'0.5';
    },

    collectEggs:function(){
        if(typeof App==='undefined'||!App.pet||!App.pet.farm)return;
        var n=App.pet.farm.pendingEggs||0;
        if(n<=0){if(typeof Renderer!=='undefined')Renderer.toast(I18n.t('f_no_eggs'));return;}
        App.pet.coins+=n; // 1 œuf = 1 pièce
        App.pet.farm.pendingEggs=0;
        if(typeof Features!=='undefined')Features.trackQuest(App.pet,'eggs',n);
        if(typeof Renderer!=='undefined')Renderer.toast(I18n.t('f_eggs_coins',{n:n}));
        // Coin burst animation
        var corner=this._eggCorner;
        if(corner){
            for(var i=0;i<Math.min(n,8);i++){
                (function(idx){setTimeout(function(){
                    var co=document.createElement('div');co.textContent='🪙';
                    co.style.cssText='position:absolute;right:'+(10+Math.random()*30)+'px;bottom:40px;font-size:20px;z-index:20;pointer-events:none;transition:all 1s ease';
                    corner.appendChild(co);
                    requestAnimationFrame(function(){co.style.bottom='160px';co.style.opacity='0';});
                    setTimeout(function(){co.remove();},1000);
                },idx*80);})(i);
            }
        }
        this.updateEggCorner();
        if(typeof App!=='undefined')App.renderFarmUI&&App.renderFarmUI();
        if(typeof Storage!=='undefined')Storage.save(App.pet);
    }
};
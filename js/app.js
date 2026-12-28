var App={
    pet:null,gameLoop:null,moveLoop:null,saveInterval:null,speechInterval:null,sleepZInterval:null,
    farmWalkLoop:null,soundOn:true,paused:false,notifEnabled:false,
    touchStartX:0,touchStartY:0,isSwiping:false,
    _visitTimer:null,

    init:function(){
        if(typeof I18n!=='undefined')I18n.init();
        try{this.notifEnabled=(localStorage.getItem('francis_notif')==='on');}catch(e){}
        Storage.init();Renderer.init();this.showSplash();this.bindEvents();
        var self=this;
        // Impose le format smartphone sur grand écran (PC) en JS — fiable, recalculé au resize
        this.applyDesktopFrame();
        window.addEventListener('resize',function(){self.applyDesktopFrame();});
        // Appelle ready() tôt pour que initData soit disponible
        try{var tg=window.Telegram&&window.Telegram.WebApp;if(tg){tg.ready();tg.expand();}}catch(e){}
        // Vérifie l'état $FRANC au démarrage, avec quelques retries (initData peut arriver avec un léger délai)
        this.detectFranc();
        [500,1500,3500,8000].forEach(function(ms){setTimeout(function(){if(!Engine._franc.ok)self.detectFranc(true);},ms);});
        // Re-vérifie au retour sur l'appli (visibilitychange + focus + pageshow)
        document.addEventListener('visibilitychange',function(){
            if(document.visibilityState==='visible')self.detectFranc(true);
        });
        window.addEventListener('pageshow',function(){self.detectFranc(true);});
        // Revérification périodique : seulement tant que le $FRANC n'est pas détecté.
        // Rapide (15 s) si on attend le wallet, sinon toutes les 2 min.
        setInterval(function(){
            if(document.visibilityState!=='visible'||Engine.hasFranc())return;
            var gate=document.getElementById('wallet-gate');
            var waiting=(gate&&!gate.classList.contains('hidden'))||Date.now()-(self._walletOpenedAt||0)<300000;
            if(waiting||Date.now()-(self._lastDetect||0)>120000)self.detectFranc(true);
        },15000);
        // ── Mise en veille / arrière-plan : on stoppe le jeu, on reprend au retour ──
        document.addEventListener('visibilitychange',function(){
            if(document.visibilityState==='hidden')self.suspendGame();
            else self.resumeGame();
        });
        // Clic en dehors du jeu. Sur PC la fenêtre reste visible : on coupe juste le son.
        // Sur téléphone on met en veille (Telegram n'envoie pas toujours visibilitychange).
        window.addEventListener('blur',function(){
            if(self._isDesktop){
                self._blurred=true;
                try{if(self.pet)Storage.save(self.pet);}catch(e){}
                self.syncPetState();
                try{self.updateAudio();}catch(e){}
            }else self.suspendGame();
        });
        // Retour dans le jeu : focus OU premier appui, sinon Francis restait figé
        var back=function(){
            if(!self._blurred&&!self._suspended)return;
            if(document.visibilityState==='hidden')return;
            self._blurred=false;
            self.resumeGame();
        };
        window.addEventListener('focus',back);
        document.addEventListener('pointerdown',back,true);
        window.addEventListener('pagehide',function(){self.suspendGame();});
    },

    _suspended:false,_blurred:false,
    // ── Synchronisation de l'état vers Supabase (save-pet-state) ──
    // Envoie un instantané léger des jauges + la LANGUE du joueur + le consentement notifs.
    // C'est ce qui permet au cron serveur (notify-pets) de recalculer les jauges et
    // d'envoyer les messages du bot dans la bonne langue (FR/EN).
    // Met à jour l'icône cloche : 🔔 si notifs activées, 🔕 (barrée) si désactivées.
    _updateNotifIcon:function(){
        var ic=document.getElementById('notif-icon');
        if(ic)ic.textContent=this.notifEnabled?'🔔':'🔕';
    },
    syncPetState:function(force){
        try{
            var tg=window.Telegram&&window.Telegram.WebApp;
            if(!tg||!tg.initData||!this.pet)return;
            // Rien à envoyer si les alertes sont coupées (et que le serveur le sait déjà)
            if(!this.notifEnabled&&!force)return;
            var p=this.pet;
            fetch(Engine.SUPABASE+'/save-pet-state',{
                method:'POST',headers:{'Content-Type':'application/json'},
                body:JSON.stringify({
                    initData:tg.initData,
                    notifs_on:!!this.notifEnabled,
                    lang:(typeof I18n!=='undefined'&&I18n.lang)?I18n.lang:'en',
                    state:{
                        faim:p.faim,sante:p.sante,bonheur:p.bonheur,energie:p.energie,
                        hygiene:p.hygiene,amour:p.amour,jeu:(p.jeu||0),stade:p.stade,
                        estMort:!!p.estMort,isSleeping:!!p.isSleeping,derniereUpdate:p.derniereUpdate
                    }
                })
            }).catch(function(){});
        }catch(e){}
    },
    // Arrière-plan : stoppe les boucles + coupe tout son (corrige le bruit de pluie qui continuait)
    suspendGame:function(){
        if(this._suspended)return;this._suspended=true;
        try{this.stopLoops();}catch(e){}
        // Si le jeu était en pause manuelle, on solde la pause MAINTENANT (avant fermeture),
        // pour ne pas "banker" tout le temps hors-ligne comme du temps de pause au retour.
        // Ainsi, fermer l'app pendant la nuit fait bien baisser les jauges au prochain calcul.
        try{
            if(this.pet&&this.pet._pauseStart){
                var pms=Date.now()-this.pet._pauseStart;
                this.pet.derniereUpdate=(this.pet.derniereUpdate||Date.now())+pms;
                if(this.pet.farm)this.pet.farm.lastUpdate=(this.pet.farm.lastUpdate||Date.now())+pms;
                this.pet._pauseStart=null;
            }
        }catch(e){}
        // Sauvegarde l'état pour reprise propre selon l'horloge réelle du téléphone
        try{if(this.pet)Storage.save(this.pet);}catch(e){}
        // Synchronise l'état vers Supabase pour les notifications du bot
        try{this.syncPetState();}catch(e){}
        // Coupe tous les sons
        try{if(this._ambientAudio)this._ambientAudio.pause();}catch(e){}
        try{if(this._rainAudio)this._rainAudio.pause();}catch(e){}
        try{if(this._alarmAudio){this._alarmAudio.pause();this._alarmAudio.currentTime=0;}}catch(e){}
        // Stoppe l'animation météo
        try{if(typeof Weather!=='undefined'&&Weather._suspend)Weather._suspend();}catch(e){}
    },
    // Retour au premier plan : recalcule l'heure/les jauges et relance le jeu
    resumeGame:function(){
        var hadSuspend=this._suspended;
        this._suspended=false;
        // Recalcule l'horloge de jeu et les jauges depuis l'heure réelle du téléphone.
        // IMPORTANT : on recalcule TOUJOURS, même si suspendGame n'a pas été déclenché à la
        // fermeture (Telegram ne lance pas toujours visibilitychange/blur de façon fiable).
        // Sinon, après une nuit l'app gelée rouvrait sans faire baisser les jauges.
        try{if(typeof Weather!=='undefined'&&Weather._resume)Weather._resume();}catch(e){}
        if(this.pet&&!this.pet.estMort){
            try{Engine.updateStats(this.pet);}catch(e){}
            try{if(typeof Renderer!=='undefined')Renderer.update(this.pet);}catch(e){}
            try{Storage.save(this.pet);}catch(e){}
        }
        this.detectFranc(true);
        // Ne relance les boucles que si on est bien en jeu
        var gameVisible=document.getElementById('game-screen')&&document.getElementById('game-screen').classList.contains('active');
        if(gameVisible&&this.pet&&!this.pet.estMort){
            this.startLoops();
            this.requestWakeLock();
        }
        // Resynchronise le son selon l'état courant
        try{this.updateAudio();}catch(e){}
    },

    _detecting:false,
    detectFranc:function(force){
        if(this._detecting&&!force)return;
        // $FRANC déjà confirmé : une vérification toutes les 10 min suffit ; sinon 1 appel par 4 s au plus
        var gap=Engine.hasFranc()?600000:4000;
        if(Engine._franc.ok&&Date.now()-(this._lastDetect||0)<gap){this.updateHolderBadge();return;}
        this._lastDetect=Date.now();
        this._detecting=true;
        var self=this;
        // Sécurité : on relâche le verrou après 8s même si le fetch traîne (comme FrancRun)
        clearTimeout(this._detectTimeout);
        this._detectTimeout=setTimeout(function(){self._detecting=false;},8000);
        Engine.checkFranc(function(){
            self._detecting=false;
            clearTimeout(self._detectTimeout);
            self.updateHolderBadge();
            // Si on était bloqué par la gate et que le $FRANC vient d'être détecté, on relance
            if(Engine.hasFranc()){
                var gate=document.getElementById('wallet-gate');
                if(gate&&!gate.classList.contains('hidden')){gate.classList.add('hidden');if(self.pet)self.showGame();}
            }
        });
    },

    // Badge holder : ORANGE si non connecté / VERT + cadenas ouvert si $FRANC détecté
    // Impose un cadre au format smartphone sur grand écran (PC / fenêtre large),
    // aux dimensions PHYSIQUES d'un Galaxy S25 (~6,6 × 14,3 cm), avec bandes noires autour.
    // Détection PC : pas d'écran tactile fin OU fenêtre large/paysage.
    applyDesktopFrame:function(){
        var b=document.body,h=document.documentElement;
        var vw=window.innerWidth,vh=window.innerHeight;
        // Détection "PC" FIABLE via la plateforme Telegram (doc officielle Mini Apps) :
        // 'tdesktop' (Telegram Desktop), 'macos', 'weba', 'web' = ordinateur ;
        // 'android', 'ios' = téléphone. Repli sur la largeur si la plateforme est inconnue.
        var plat='';
        try{var tgp=window.Telegram&&window.Telegram.WebApp;if(tgp&&tgp.platform)plat=(''+tgp.platform).toLowerCase();}catch(e){}
        var desktopPlats={tdesktop:1,macos:1,weba:1,web:1,linux:1,windows:1};
        var mobilePlats={android:1,ios:1};
        var isDesktop;
        if(desktopPlats[plat])isDesktop=true;
        else if(mobilePlats[plat])isDesktop=false;
        else isDesktop=(vw>=480)||(vw>vh); // repli si plateforme inconnue
        this._isDesktop=!!isDesktop;
        b.classList.toggle('is-desktop-frame',!!isDesktop);
        if(isDesktop){
            // Cadre au ratio EXACT du Galaxy S25 (9:19.5), occupant toute la hauteur dispo.
            var RATIO=9/19.5;
            var frameH=vh;
            var frameW=Math.round(frameH*RATIO);
            if(frameW>vw){frameW=vw;frameH=Math.round(frameW/RATIO);}
            // Fenêtre très basse (ou téléphone couché) : le cadre reste assez large pour tous les boutons
            if(frameW<300)frameW=Math.min(vw,300);
            vw=frameW;
            h.style.background='#000';
            h.style.display='flex';
            h.style.alignItems='center';
            h.style.justifyContent='center';
            b.style.width=frameW+'px';
            b.style.height=frameH+'px';
            b.style.maxWidth='none';
            b.style.margin='0 auto';
            b.style.position='relative';
            b.style.overflow='hidden';
            b.style.borderRadius='0';
            b.style.boxShadow='0 0 0 9999px #000'; // bandes noires tout autour
            b.style.transform='translateZ(0)'; // piège les position:fixed dans le cadre
        }else{
            h.style.background='';h.style.display='';h.style.alignItems='';h.style.justifyContent='';
            b.style.width='';b.style.height='';b.style.margin='';b.style.boxShadow='';b.style.transform='';b.style.borderRadius='';b.style.maxWidth='';
        }
        b.classList.toggle('etroit',vw<386);b.classList.toggle('mini',vw<336); // tailles réduites, voir css/style.css
    },
    // SVG cadenas — rendu identique sur tous les appareils (l'emoji 🔓 est ambigu sur Android)
    _lockSVG:function(open){
        var color=open?'#bdf36a':'#ffd27a';
        if(open){
            // Cadenas OUVERT : anse relevée sur le côté
            return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" xmlns="http://www.w3.org/2000/svg">'+
                '<path d="M7 10V7a5 5 0 0 1 9.5-2.2" stroke="'+color+'" stroke-width="2" stroke-linecap="round"/>'+
                '<rect x="4" y="10" width="14" height="10" rx="2.5" fill="'+color+'"/>'+
                '<circle cx="11" cy="14.5" r="1.6" fill="#1a2e10"/><rect x="10.2" y="15" width="1.6" height="3" rx=".8" fill="#1a2e10"/></svg>';
        }
        // Cadenas FERMÉ : anse centrée
        return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" xmlns="http://www.w3.org/2000/svg">'+
            '<path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="'+color+'" stroke-width="2" stroke-linecap="round"/>'+
            '<rect x="5" y="10" width="14" height="10" rx="2.5" fill="'+color+'"/>'+
            '<circle cx="12" cy="14.5" r="1.6" fill="#3a2a05"/><rect x="11.2" y="15" width="1.6" height="3" rx=".8" fill="#3a2a05"/></svg>';
    },
    updateHolderBadge:function(){
        var connected=Engine.hasFranc();
        var linked=Engine.walletLinked();
        // Splash badge
        var badge=document.getElementById('btn-connect-wallet');
        var lock=document.getElementById('holder-lock');
        var mid=document.getElementById('holder-mid');
        var right=document.getElementById('holder-amount');
        if(badge){
            badge.classList.toggle('holder-connected',connected);
            badge.classList.toggle('holder-disconnected',!connected);
        }
        if(lock)lock.innerHTML=this._lockSVG(connected);
        if(mid)mid.innerHTML='<span class="eg-coin">①</span> <b>'+I18n.t('holder_connected')+'</b>';
        if(right){
            if(connected){
                var reason=Engine.getUnlockReason();
                if(reason==='stars'){
                    right.textContent='Unlocked via ⭐';
                } else {
                    var sym=(reason==='ton')?'💎':'◎'; // 💎 TON · ◎ Solana
                    var bal=Engine.getFrancBalance()?Number(Engine.getFrancBalance()).toLocaleString():'?';
                    right.textContent=I18n.t('wConnected')+' '+sym+' · '+bal+' $FRANC';
                }
            }
            else if(linked)right.textContent=I18n.t('holder_nofranc');
            else right.textContent=I18n.t('holder_connect');
        }
        // In-game lock button
        var gl=document.getElementById('game-wallet-lock');
        if(gl){
            gl.classList.toggle('holder-connected',connected);
            gl.classList.toggle('holder-disconnected',!connected);
            var gli=document.getElementById('game-wallet-lock-icon');if(gli)gli.innerHTML=this._lockSVG(connected);
            var glt=document.getElementById('game-wallet-lock-txt');if(glt)glt.textContent=connected?I18n.t('wallet_btn_unlocked'):I18n.t('wallet_btn_locked');
        }
    },

    showSplash:function(){
        Weather.welcome();
        var data=Storage.loadSync();
        var rb=document.getElementById('btn-resume');
        rb.classList.toggle('hidden',!(data&&!data.estMort));
        var lbEl=document.getElementById('lb-record');
        if(lbEl){var rec=this.getRecord();var unit=(typeof I18n!=='undefined')?I18n.t('days_suffix'):'days';lbEl.textContent=rec>0?(rec<1?Math.round(rec*24)+'h':rec.toFixed(1)+' '+unit):(I18n.lang==='fr'?'Aucun record':'No record');}
        this.updateHolderBadge();
    },

    bindEvents:function(){
        var self=this;
        // Déverrouille l'audio dès la 1ère interaction (corrige l'alarme muette sur événement naturel)
        var prime=function(){self._primeAudio();document.removeEventListener('touchstart',prime);document.removeEventListener('click',prime);};
        document.addEventListener('touchstart',prime,{passive:true});
        document.addEventListener('click',prime);
        // Sélecteur de langue : deux drapeaux cliquables
        var flagFr=document.getElementById('flag-fr'),flagEn=document.getElementById('flag-en');
        function setLang(l){
            if(typeof I18n!=='undefined')I18n.set(l);
            if(flagFr)flagFr.classList.toggle('flag-active',l==='fr');
            if(flagEn)flagEn.classList.toggle('flag-active',l==='en');
            self.showSplash();
            if(self.pet&&typeof Renderer!=='undefined')Renderer.update(self.pet);
        }
        if(flagFr)flagFr.addEventListener('click',function(){setLang('fr');});
        if(flagEn)flagEn.addEventListener('click',function(){setLang('en');});
        // État initial des drapeaux
        if(flagFr)flagFr.classList.toggle('flag-active',I18n.lang==='fr');
        if(flagEn)flagEn.classList.toggle('flag-active',I18n.lang==='en');

        document.getElementById('btn-resume').addEventListener('click',function(){
            var d=Storage.loadSync();if(d){self.pet=d;Engine.migrate(self.pet);self.pet._pauseStart=null;self.pet.isPaused=false;self._deathShown=false;Engine.updateStats(self.pet);self.showGame();Renderer.toast(I18n.t('t_resume'));self.syncPetState();}
        });
        document.getElementById('btn-new-game').addEventListener('click',function(){self.newGame();});
        var cw=document.getElementById('btn-connect-wallet');if(cw)cw.addEventListener('click',function(){self.openWallet();});
        var ho=document.getElementById('splash-holder');if(ho)ho.addEventListener('click',function(){self.openWallet();});
        var gl=document.getElementById('game-wallet-lock');if(gl)gl.addEventListener('click',function(){self.openWallet();});
        document.getElementById('btn-wallet-game').addEventListener('click',function(){self.openWallet();document.getElementById('more-screen').classList.add('hidden');});
        document.getElementById('btn-wallet-gate').addEventListener('click',function(){self.openWallet();});
        document.getElementById('btn-wallet-skip').addEventListener('click',function(){document.getElementById('wallet-gate').classList.add('hidden');self.newGame();});

        // Game
        document.getElementById('btn-nourrir').addEventListener('click',function(){self.openFood();});
        document.getElementById('btn-jouer').addEventListener('click',function(){self.openPlay();});
        document.getElementById('btn-dormir').addEventListener('click',function(){self.doSleep();});
        document.getElementById('btn-visite').addEventListener('click',function(){self.doVisit();});
        document.getElementById('btn-soigner').addEventListener('click',function(){document.getElementById('care-screen').classList.remove('hidden');});
        document.getElementById('btn-stats').addEventListener('click',function(){self.openStats();});
        document.getElementById('btn-housing').addEventListener('click',function(){self.openHousing();});
        document.getElementById('btn-sound').addEventListener('click',function(){
            self.soundOn=!self.soundOn;
            document.getElementById('sound-icon').textContent=self.soundOn?'🔊':'🔇';
            self.updateAudio();
        });
        var be=document.getElementById('btn-envelope');if(be)be.addEventListener('click',function(){Features.renderQuests(self.pet);document.getElementById('quests-screen').classList.remove('hidden');self.markQuestsSeen();});
        var bj=document.getElementById('btn-journal');if(bj)bj.addEventListener('click',function(){Features.renderJournal(self.pet);document.getElementById('more-screen').classList.add('hidden');document.getElementById('journal-screen').classList.remove('hidden');});
        document.getElementById('btn-album').addEventListener('click',function(){Finds.render(document.getElementById('album-list'));document.getElementById('album-screen').classList.remove('hidden');});
        document.getElementById('btn-mars').addEventListener('click',function(){Mars.ask();});
        document.getElementById('btn-mars-go').addEventListener('click',function(){Mars.go();});
        document.getElementById('btn-mars-later').addEventListener('click',function(){document.getElementById('mars-screen').classList.add('hidden');});
        document.getElementById('btn-guide').addEventListener('click',function(){document.getElementById('more-screen').classList.add('hidden');if(Garden.free(true))Guide.start();else Renderer.toast(I18n.t('gd_busy'));});
        document.querySelectorAll('[data-tab]').forEach(function(b){b.addEventListener('click',function(){self._shopTab=b.dataset.tab;self.openHousing();});});
        document.getElementById('btn-nav-more').addEventListener('click',function(){document.getElementById('more-screen').classList.remove('hidden');});
        document.getElementById('btn-heal-direct').addEventListener('click',function(){self.doHeal();});
        document.getElementById('btn-toilette').addEventListener('click',function(){self.doToilet();});
        document.getElementById('btn-douche').addEventListener('click',function(){self.doShower();});
        document.getElementById('btn-brossage').addEventListener('click',function(){self.doBrossage();});
        document.getElementById('btn-enclos-badge').addEventListener('click',function(e){e.stopPropagation();self.openFarm();});
        // ── Notifications via le BOT TELEGRAM (barre du bas) ──
        // Simple bascule ON/OFF (OFF par défaut). L'état est synchronisé vers Supabase
        // (save-pet-state) ; c'est le cron serveur qui envoie les messages via le bot.
        var bnn=document.getElementById('btn-notif-nav');if(bnn)bnn.addEventListener('click',function(){
            self.notifEnabled=!self.notifEnabled;
            try{localStorage.setItem('francis_notif',self.notifEnabled?'on':'off');}catch(e){}
            self._updateNotifIcon();
            Renderer.toast(I18n.t(self.notifEnabled?'t_notif_on':'t_notif_off'));
            self.syncPetState(true); // informe le serveur (notifs_on + état + langue)
        });
        document.getElementById('btn-evo-ok').addEventListener('click',function(){Renderer.hideEvolution();if(self.pet)Renderer.update(self.pet);});
        document.getElementById('btn-restart').addEventListener('click',function(){Renderer.hideDeath();self.newGame();});
        document.getElementById('btn-play-game').addEventListener('click',function(){self.doPlay();});
        document.getElementById('btn-play-study').addEventListener('click',function(){self.doStudy();});
        document.getElementById('btn-play-sudoku').addEventListener('click',function(){self.doStudySudoku();});
        document.getElementById('btn-play-morpion').addEventListener('click',function(){self.doMorpion();});
        document.getElementById('btn-play-catch').addEventListener('click',function(){self.doCatch();});
        document.getElementById('btn-play-roost').addEventListener('click',function(){self.doRoost();});
        document.getElementById('food-grid').addEventListener('click',function(e){var item=e.target.closest('[data-food]');if(item)self.doFeed(item.dataset.food);});
        document.getElementById('btn-reset').addEventListener('click',function(){document.getElementById('more-screen').classList.add('hidden');if(confirm(I18n.t('t_reset_confirm'))){Storage.clear();Mars.reset();Finds.reset();Guide.forget();self.pet=null;document.getElementById('game-screen').classList.remove('active');document.getElementById('splash-screen').classList.add('active');self.showSplash();}});

        // Touch
        var touch=document.getElementById('scene-touch');
        ['pointerdown','pointermove'].forEach(function(ev){touch.addEventListener(ev,function(e){if(self.pet&&!self.pet.estMort&&!self.paused)Renderer.lookAtPoint(e.clientX,e.clientY,ev==='pointerdown');},{passive:true});});
        touch.addEventListener('click',function(e){
            if(!self.pet||self.pet.estMort||self.paused||self.isSwiping||Date.now()-self._gardenT<700)return;
            if(Garden.tap(e.clientX,e.clientY)||!self._nearPet(e.clientX,e.clientY)&&Mars.tap(e.clientX,e.clientY))self._gardenT=Date.now();
            else if(!self._nearPet(e.clientX,e.clientY))Renderer.goTo(e.clientX);
        });
        touch.addEventListener('touchstart',function(e){self.touchStartX=e.touches[0].clientX;self.touchStartY=e.touches[0].clientY;self.isSwiping=false;},{passive:true});
        touch.addEventListener('touchmove',function(e){if(Math.abs(e.touches[0].clientX-self.touchStartX)>12||Math.abs(e.touches[0].clientY-self.touchStartY)>12)self.isSwiping=true;},{passive:true});
        touch.addEventListener('touchend',function(e){
            if(!self.pet||self.pet.estMort||self.paused)return;
            var cx=e.changedTouches[0].clientX,cy=e.changedTouches[0].clientY;
            if(self.isSwiping&&self._nearPet(self.touchStartX,self.touchStartY)){Engine.caress(self.pet);Renderer.petCaress();Features.trackQuest(self.pet,'caress',1);Renderer.showHeartAt(cx,cy-20);Renderer.toast('💕');Renderer.update(self.pet);Storage.save(self.pet);}
            else if(!self.isSwiping&&(Garden.tap(cx,cy)||!self._nearPet(cx,cy)&&Mars.tap(cx,cy)))self._gardenT=Date.now(); // le « click » qui suit ne compte pas deux fois
            else if(!self.isSwiping&&self._nearPet(cx,cy))self.tapPet(cx,cy);
        });
        touch.addEventListener('click',function(e){if(!self.pet||self.pet.estMort||self.paused||'ontouchstart' in window||Date.now()-self._gardenT<700)return;if(self._nearPet(e.clientX,e.clientY))self.tapPet(e.clientX,e.clientY);});

        document.querySelectorAll('[data-close]').forEach(function(btn){btn.addEventListener('click',function(){var id=btn.getAttribute('data-close');if(id==='farm-screen'){Farm.close();clearInterval(self.farmWalkLoop);}document.getElementById(id).classList.add('hidden');});});
    },

    _gardenT:0, // dernier appui pris par le jardin ou une trouvaille
    // Toucher Francis : une pièce
    tapPet:function(cx,cy){Engine.petClick(this.pet);Renderer.petPulse();Renderer.showCoinAt(cx-10,cy-20);Renderer.update(this.pet);Storage.save(this.pet);},
    _nearPet:function(cx,cy){var pw=document.getElementById('pet-wrapper');if(!pw)return false;var r=pw.getBoundingClientRect(),m=40;return cx>r.left-m&&cx<r.right+m&&cy>r.top-m&&cy<r.bottom+m;},
    openWallet:function(){
        this._walletOpenedAt=Date.now();
        Engine.openWallet();
        Renderer.toast(I18n.t('t_wallet_checking'));
        var self=this;
        setTimeout(function(){self.detectFranc();},1500);
    },

    playBirthVideo:function(onDone){
        var overlay=document.getElementById('birth-video-overlay');
        var video=document.getElementById('birth-video');
        var skip=document.getElementById('birth-skip');
        if(!overlay||!video){if(onDone)onDone();return;}
        var finished=false;
        function done(){if(finished)return;finished=true;overlay.classList.add('hidden');try{video.pause();}catch(e){}if(onDone)onDone();}
        overlay.classList.remove('hidden');
        video.currentTime=0;
        var p=video.play();if(p&&p.catch)p.catch(function(){done();});
        video.onended=done;
        skip.onclick=done;
        // Safety timeout in case video fails
        setTimeout(function(){if(!finished&&(video.ended||video.error||video.readyState===0))done();},12000);
    },
    newGame:function(){
        var self=this;
        if(typeof Features!=='undefined'&&Features._clearTmp)Features._clearTmp();
        if(typeof Renderer!=='undefined'&&Renderer.clearEventArtifacts)Renderer.clearEventArtifacts();
        Finds.clear();Mars.reset();
        Renderer.stopSleepAnimation(); // sinon le nouveau poussin hérite de la sieste de l'ancien
        this.pet=Engine.createPet('Francis');this._deathShown=false;Storage.save(this.pet);
        this.playBirthVideo(function(){
            self.showGame();Renderer.sceneNotif(I18n.t('born_notif'));
        });
    },
    initAudio:function(){
        if(this._audioReady)return;
        this._ambientAudio=new Audio('assets/sounds/ferme.mp3');
        this._ambientAudio.loop=true;this._ambientAudio.volume=0.35;
        this._rainAudio=new Audio('assets/sounds/rain.mp3');
        this._rainAudio.loop=true;this._rainAudio.volume=0.5;
        this._alarmAudio=new Audio('assets/sounds/alarme.mp3');
        this._alarmAudio.loop=false;this._alarmAudio.volume=0.6;
        this._audioReady=true;
    },
    // Déverrouille l'audio au 1er geste utilisateur (sinon les sons déclenchés par un timer,
    // comme l'alarme d'un événement NATUREL, sont bloqués par la politique autoplay du navigateur).
    _primeAudio:function(){
        if(this._audioPrimed)return;
        this.initAudio();
        var els=[this._ambientAudio,this._rainAudio,this._alarmAudio];
        for(var i=0;i<els.length;i++){
            (function(a){if(!a)return;var v=a.volume;a.muted=true;var p=a.play();if(p&&p.then){p.then(function(){a.pause();a.currentTime=0;a.muted=false;a.volume=v;}).catch(function(){a.muted=false;});}else{try{a.pause();a.currentTime=0;}catch(e){}a.muted=false;}})(els[i]);
        }
        this._audioPrimed=true;
    },
    updateAudio:function(){
        this.initAudio();
        var self=this;
        // En arrière-plan : aucun son
        if(this._suspended||this._blurred||document.visibilityState==='hidden'){
            this._ambientAudio.pause();this._rainAudio.pause();if(this._alarmAudio)this._alarmAudio.pause();
            return;
        }
        if(this.soundOn){
            // Ambient farm music always plays
            this._ambientAudio.play().catch(function(){});
            // Rain sound only when raining
            var raining=(typeof Weather!=='undefined'&&Weather._isRaining)?Weather._isRaining():false;
            if(raining)this._rainAudio.play().catch(function(){});
            else this._rainAudio.pause();
        }else{
            this._ambientAudio.pause();
            this._rainAudio.pause();
            if(this._alarmAudio)this._alarmAudio.pause();
        }
    },
    requestWakeLock:function(){
        var self=this;
        if('wakeLock' in navigator){
            navigator.wakeLock.request('screen').then(function(wl){
                self._wakeLock=wl;
                wl.addEventListener('release',function(){});
            }).catch(function(e){});
        }
        // Re-acquire on visibility change
        if(!this._wakeLockListener){
            this._wakeLockListener=true;
            document.addEventListener('visibilitychange',function(){
                if(document.visibilityState==='visible'&&self.pet)self.requestWakeLock();
            });
        }
    },
    showGame:function(){
        this.requestWakeLock();
        var self=this;
        this._updateNotifIcon();
        if(!this._audioSyncIv)this._audioSyncIv=setInterval(function(){if(self.soundOn)self.updateAudio();},5000);
        document.getElementById('splash-screen').classList.remove('active');
        document.getElementById('game-screen').classList.add('active');
        // Son actif par défaut : icône + démarrage audio (au 1er geste utilisateur si besoin)
        var si=document.getElementById('sound-icon');if(si)si.textContent=self.soundOn?'🔊':'🔇';
        this.initAudio();this.updateAudio();
        Storage.save(this.pet);
        requestAnimationFrame(function(){requestAnimationFrame(function(){Renderer.update(self.pet);Weather.init();self.startLoops();self.updateQuestDot();self.updateHolderBadge();self.detectFranc(true);
            Finds.badge();Guide.auto();
            // Si le coq dort encore en rouvrant l'app, on relance l'animation/compte à rebours
            // du temps restant ; s'il a fini de dormir, updateStats l'a déjà réveillé.
            if(self.pet&&self.pet.isSleeping&&!self.pet.estMort){
                var oldEnergie=self.pet.energie||50;
                var gameHoursNeeded=(100-oldEnergie)/10;
                var seconds=Math.max(3,Math.round(gameHoursNeeded*120));
                Renderer.showSleepAnimation(function(){
                    self.pet.energie=100;self.pet.isSleeping=false;
                    Renderer.update(self.pet);Storage.save(self.pet);
                },seconds);
            }
        });});
    },
    startLoops:function(){this.stopLoops();var self=this;
        this.gameLoop=setInterval(function(){self.gameTick();},5000);
        // Déplacements calés sur l'affichage de l'écran (et non sur un minuteur) : pas d'à-coups
        var prev=performance.now();
        (function move(){
            self.moveLoop=requestAnimationFrame(move);
            var now=performance.now(),dt=Math.min(.1,(now-prev)/1000);prev=now;
            if(self.pet&&!self.pet.estMort&&!self.paused){Renderer.tickMovement(self.pet,dt);Garden.tick(dt);Mars.tick(dt);}
        })();
        this.saveInterval=setInterval(function(){Storage.save(self.pet);},60000);
        this.speechInterval=setInterval(function(){if(self.pet&&!self.pet.estMort&&!self.pet.isSleeping&&!self.paused&&Math.random()<.4){var m=Engine.getMood(self.pet);if(m!=='ok')Renderer.showSpeech(Engine.getDialogue(self.pet));}},12000);
        this.sleepZInterval=setInterval(function(){if(self.pet&&self.pet.isSleeping&&!self.paused)Renderer.showSleepZ();},1500);
    },
    stopLoops:function(){clearInterval(this.gameLoop);cancelAnimationFrame(this.moveLoop);clearInterval(this.saveInterval);clearInterval(this.speechInterval);clearInterval(this.sleepZInterval);},

    togglePause:function(){
        this.setPause(!this.paused);
    },
    setPause:function(state){
        this.paused=state;
        var icon=document.getElementById('pause-icon');if(icon)icon.textContent=this.paused?'▶️':'⏸️';
        var lbl=document.getElementById('pause-label');if(lbl)lbl.textContent=this.paused?(I18n.lang==='fr'?'Reprendre':'Resume'):'Pause';
        var ov=document.getElementById('pause-overlay');if(ov)ov.classList.toggle('hidden',!this.paused);
        if(this.pet){
            this.pet.isPaused=this.paused;
            if(this.paused){
                this.pet._pauseStart=Date.now();
            }else if(this.pet._pauseStart){
                var pausedMs=Date.now()-this.pet._pauseStart;
                this.pet.derniereUpdate=(this.pet.derniereUpdate||Date.now())+pausedMs;
                if(this.pet.farm)this.pet.farm.lastUpdate=(this.pet.farm.lastUpdate||Date.now())+pausedMs;
                this.pet._pauseStart=null;
            }
            Storage.save(this.pet);
        }
        if(typeof Weather!=='undefined'){
            if(this.paused)Weather._pausedAt=Date.now();
            else if(Weather._pausedAt){Weather.startTime+=(Date.now()-Weather._pausedAt);Weather._pausedAt=null;}
        }
    },
    saveRecord:function(){
        if(!this.pet)return;
        var age=Engine.getAge(this.pet);
        var days=age.days+age.hours/24;
        var rec=0;
        try{rec=parseFloat(localStorage.getItem('francis_record')||'0');}catch(e){}
        if(days>rec){try{localStorage.setItem('francis_record',days.toFixed(2));}catch(e){}}
    },
    getRecord:function(){
        try{return parseFloat(localStorage.getItem('francis_record')||'0');}catch(e){return 0;}
    },
    gameTick:function(){
        if(!this.pet||this.paused||Mars.busy())return; // en route vers Mars, le temps suspend son vol
        // Si la mort a été détectée (y compris au CHARGEMENT après une longue absence),
        // on affiche l'écran de mort + faucheuse UNE fois, au lieu de sortir silencieusement.
        if(this.pet.estMort){
            if(!this._deathShown){this._deathShown=true;this.saveRecord();Renderer.showDeath(this.pet);Storage.save(this.pet);}
            return;
        }
        Engine.updateStats(this.pet);Renderer.update(this.pet);this.updateCooldowns();
        this.checkAlerts();
        if(Engine.needsWalletGate(this.pet)){document.getElementById('wallet-gate').classList.remove('hidden');return;}
        if(this.pet.farm&&this.pet.farm.hens>0){Farm.update(this.pet);Farm.checkBonheurDeaths(this.pet);}
        if(Engine.checkEvolution(this.pet)){var old=Engine.STAGES[this.pet.stade];Engine.evolve(this.pet);Renderer.showEvolution(old,Engine.STAGES[this.pet.stade]);Storage.save(this.pet);}
        if(this.pet.estMort){this._deathShown=true;this.saveRecord();Renderer.showDeath(this.pet);Storage.save(this.pet);return;}
        // ── FEATURES ──
        Features.applyWeatherImpact(this.pet);
        Features.autoJournal(this.pet);
        Features.maybeTriggerEvent(this.pet);
        Features.trackQuest(this.pet,'happy',0);
        this.updateWeatherBanner();
        this.updateQuestDot();
    },
    updateWeatherBanner:function(){
        var el=document.getElementById('weather-banner');if(!el)return;
        var label=Features.getWeatherLabel();
        // Le temps s'annonce quand il change, puis s'efface
        if(label!==this._skyLabel){
            this._skyLabel=label;el.textContent=label;el.style.display=label?'block':'none';
            el.classList.remove('faded');clearTimeout(this._skyT);this._skyT=setTimeout(function(){el.classList.add('faded');},9000);
        }
    },
    // Une annonce au même endroit que la météo
    announce:function(text,ms){
        var el=document.getElementById('weather-banner');el.textContent=text;el.style.display='block';el.classList.remove('faded');
        clearTimeout(this._skyT);this._skyT=setTimeout(function(){el.classList.add('faded');},ms);
    },
    updateQuestDot:function(){
        if(!this.pet)return;
        var f=Features.ensure(this.pet);var env=document.getElementById('btn-envelope');
        if(!env)return;
        env.classList.remove('hidden'); // toujours visible (emplacement réservé dans la barre du haut)
        var quests=f.quests||[];
        var hasClaim=quests.some(function(q){return q.done&&!q.claimed;});
        // "Nouvelle quête" = une quête non terminée et pas encore vue par le joueur
        var hasNew=quests.some(function(q){return !q.done&&!q.seen;});
        var active=hasClaim||hasNew;
        // Enveloppe fermée + clignotement si action possible ; ouverte si tout est lu/rien à faire
        env.textContent=active?'📩':'📭';
        env.classList.toggle('envelope-blink',active);
    },
    // Marque les quêtes comme vues (appelé à l'ouverture du panneau quêtes)
    markQuestsSeen:function(){
        if(!this.pet)return;
        var f=Features.ensure(this.pet);
        if(f.quests){f.quests.forEach(function(q){q.seen=true;});Storage.save(this.pet);}
        this.updateQuestDot();
    },

    _lastAlertLevel:100,
    checkAlerts:function(){
        if(!this.pet)return;
        var p=this.pet,b=Math.round(p.bonheur);
        var dot=document.getElementById('alert-dot');
        if(dot)dot.classList.toggle('hidden',b>=50);
        // Threshold notifications
        var thresholds=[
            {v:50,msg:I18n.t('al_50',{b:b})},
            {v:25,msg:I18n.t('al_25',{b:b})},
            {v:10,msg:I18n.t('al_10',{b:b})},
            {v:5,msg:I18n.t('al_5',{b:b})},
            {v:0,msg:I18n.t('al_0')}
        ];
        // Find cause
        var cause='';
        if(p.faim<20)cause=I18n.t('cause_hungry');
        else if(p.energie<20)cause=I18n.t('cause_tired');
        else if(p.sante<20)cause=I18n.t('cause_sick');
        else if((p.hygiene||50)<20)cause=I18n.t('cause_dirty');
        else if((p.amour||30)<20)cause=I18n.t('cause_lonely');
        else if((p.jeu||0)<15)cause=I18n.t('cause_bored');
        for(var i=0;i<thresholds.length;i++){
            var t=thresholds[i];
            if(b<=t.v&&this._lastAlertLevel>t.v){
                this._lastAlertLevel=t.v;
                var fullMsg=t.msg+(cause?' '+cause:'');
                Renderer.sceneNotif(fullMsg);
                // Notification navigateur uniquement si activée dans l'app (pas de popup natif bloquant)
                break;
            }
        }
        if(b>50)this._lastAlertLevel=100;
    },

    updateCooldowns:function(){
        var now=Date.now(),acts=['nourrir','jouer','dormir','soigner','visite'];
        for(var i=0;i<acts.length;i++){var a=acts[i],btn=document.getElementById('btn-'+a);if(!btn)continue;
        if(a==='dormir'&&this.pet&&this.pet.isSleeping)continue;
        var cd=(this.pet.cooldowns&&this.pet.cooldowns[a])||0;
        if(now<cd){btn.classList.add('on-cooldown');var s=Math.ceil((cd-now)/1000);var t=btn.querySelector('.cooldown-timer');if(!t){t=document.createElement('span');t.className='cooldown-timer';btn.appendChild(t);}t.textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
        else{btn.classList.remove('on-cooldown');var t2=btn.querySelector('.cooldown-timer');if(t2)t2.remove();}}
    },

    // ═══ NOURRIR — 10s animation with food emoji ═══
    openFood:function(){if(!this.pet||this.pet.estMort||this.pet.isSleeping)return;var c=Engine.canDo(this.pet,'nourrir');if(!c.ok){Renderer.toast(c.msg);return;}document.getElementById('food-grid').innerHTML=Renderer.renderFoodGrid();document.getElementById('food-screen').classList.remove('hidden');},
    doFeed:function(id){
        var f=Engine.FOODS.find(function(x){return x.id===id;});
        if(!f){return;}
        document.getElementById('food-screen').classList.add('hidden');
        var cd=Engine.canDo(this.pet,'nourrir');if(!cd.ok){Renderer.toast(cd.msg);return;}
        var self=this;var oldFaim=this.pet.faim||0;
        var gain=f.faim; // 1% = 1 second
        Engine.setCooldown(this.pet,'nourrir');
        Renderer.petEatAnimation(f.emoji,function(){
            var before=self.pet.faim||0;
            self.pet.faim=Engine.cl(self.pet.faim+f.faim);
            self.pet.bonheur=Engine.cl(self.pet.bonheur+(f.bonheur||0));
            self.pet.energie=Engine.cl(self.pet.energie+(f.energie||0));
            self.pet.sante=Engine.cl(self.pet.sante+(f.sante||0));
            self.pet.coins+=2;
            Renderer.animateGauge('faim','Faim',before,self.pet.faim);
            Features.trackQuest(self.pet,'feed',1);
            Renderer.update(self.pet);Storage.save(self.pet);
        },gain);
        Storage.save(this.pet);
    },

    // ═══ JOUER — panel with mini-jeu + lecture + sudoku ═══
    openPlay:function(){if(!this.pet||this.pet.estMort||this.pet.isSleeping)return;var c=Engine.canDo(this.pet,'jouer');if(!c.ok){Renderer.toast(c.msg);return;}document.getElementById('play-screen').classList.remove('hidden');},
    doPlay:function(){
        document.getElementById('play-screen').classList.add('hidden');
        var self=this;
        Minigames.startPlay(function(reward){
            reward=reward||{};
            var beforeJeu=self.pet.jeu||0, beforeFaim=self.pet.faim||0;
            self.pet.jeu=Engine.cl((self.pet.jeu||0)+(reward.jeu||0));
            if(!reward.jeuOnly){
                self.pet.faim=Engine.cl((self.pet.faim||0)+(reward.faim||0));
                self.pet.bonheur=Engine.cl(self.pet.bonheur+(reward.bonheur||10));
                self.pet.energie=Engine.cl(self.pet.energie-5);
                self.pet.coins+=(reward.coins||3);
            }
            if(Renderer.petHappyAnimation)Renderer.petHappyAnimation();
            Storage.save(self.pet);
            setTimeout(function(){
                Renderer.animateGauge('jeu','Jeu',beforeJeu,self.pet.jeu);
                if(reward.faim)setTimeout(function(){Renderer.animateGauge('faim','Faim',beforeFaim,self.pet.faim);},700);
                Features.trackQuest(self.pet,'play',1);Renderer.update(self.pet);
            },800);
        });
    },
    doStudy:function(){
        document.getElementById('play-screen').classList.add('hidden');
        var c=Engine.canDo(this.pet,'intellect');if(!c.ok){Renderer.toast(c.msg);return;}
        var self=this;
        Engine.setCooldown(this.pet,'intellect');
        Renderer.showStudyAnimation(function(){
            var before=self.pet.jeu||0;
            self.pet.intellect=Engine.cl(self.pet.intellect+15);
            self.pet.jeu=Engine.cl((self.pet.jeu||0)+15);
            self.pet.experience+=10;self.pet.coins+=2;
            Renderer.animateGauge('jeu','Jeu',before,self.pet.jeu);
            Features.trackQuest(self.pet,'study',1);Features.trackQuest(self.pet,'play',1);
            Renderer.update(self.pet);Storage.save(self.pet);
        });
        Storage.save(this.pet);
    },
    doStudySudoku:function(){
        document.getElementById('play-screen').classList.add('hidden');
        var self=this;
        Minigames.startSudoku(function(win){
            var before=self.pet.jeu||0;
            self.pet.jeu=Engine.cl((self.pet.jeu||0)+30);
            self.pet.intellect=Engine.cl(self.pet.intellect+30);
            self.pet.coins+=5;
            Storage.save(self.pet);
            setTimeout(function(){Renderer.animateGauge('jeu','Jeu',before,self.pet.jeu);Renderer.update(self.pet);},800);
        });
    },
    doCatch:function(){
        document.getElementById('play-screen').classList.add('hidden');
        var self=this;
        Minigames.startCatch(function(reward){
            reward=reward||{};
            var bJeu=self.pet.jeu||0,bFaim=self.pet.faim||0;
            self.pet.jeu=Engine.cl((self.pet.jeu||0)+(reward.jeu||0));
            self.pet.faim=Engine.cl((self.pet.faim||0)+(reward.faim||0));
            Storage.save(self.pet);
            setTimeout(function(){Renderer.animateGauge('jeu','Jeu',bJeu,self.pet.jeu);if(reward.faim)setTimeout(function(){Renderer.animateGauge('faim','Faim',bFaim,self.pet.faim);},700);Features.trackQuest(self.pet,'play',1);Renderer.update(self.pet);},800);
        });
    },
    doRoost:function(){
        document.getElementById('play-screen').classList.add('hidden');
        var self=this;
        Minigames.startRoostClicker(function(reward){
            reward=reward||{};
            var bJeu=self.pet.jeu||0;
            self.pet.jeu=Engine.cl((self.pet.jeu||0)+(reward.jeu||20));
            self.pet.coins+=(reward.coins||0);
            Storage.save(self.pet);
            setTimeout(function(){Renderer.animateGauge('jeu','Jeu',bJeu,self.pet.jeu);Features.trackQuest(self.pet,'play',1);Renderer.update(self.pet);},800);
        });
    },
    doMorpion:function(){
        document.getElementById('play-screen').classList.add('hidden');
        var self=this;
        Minigames.startMorpion(function(win){
            var before=self.pet.jeu||0;
            self.pet.jeu=Engine.cl((self.pet.jeu||0)+30);
            self.pet.intellect=Engine.cl(self.pet.intellect+20);
            self.pet.bonheur=Engine.cl(self.pet.bonheur+(win?15:5));
            self.pet.coins+=(win?8:3);
            Storage.save(self.pet);
            setTimeout(function(){Renderer.animateGauge('jeu','Jeu',before,self.pet.jeu);Renderer.update(self.pet);},800);
        });
    },

    // ═══ DORMIR ═══
    doSleep:function(){
        if(!this.pet||this.pet.estMort)return;
        var wasSleeping=this.pet.isSleeping;
        var r=Engine.sleep(this.pet);Renderer.toast(r.msg);
        Storage.save(this.pet);Renderer.update(this.pet);
        // If interrupting sleep, stop the animation/countdown/zzz
        if(wasSleeping&&!this.pet.isSleeping){Renderer.stopSleepAnimation();return;}
        // Countdown = time for energy to reach 100% (10%/game-hour, 1 game-h=120s)
        if(!wasSleeping&&this.pet.isSleeping){
            var oldEnergie=this.pet.energie||50;var self=this;
            var gameHoursNeeded=(100-oldEnergie)/10; // 10% per game hour
            var seconds=Math.max(3,Math.round(gameHoursNeeded*120)); // 1 game-h = 120s real
            Renderer.showSleepAnimation(function(){
                self.pet.energie=100;
                self.pet.isSleeping=false;
                Renderer.animateGauge('energie','Énergie',oldEnergie,100);
                Renderer.update(self.pet);Storage.save(self.pet);
            },seconds);
        }
    },

    // ═══ SOIGNER — 10s animation, +20%, gauge result ═══
    doHeal:function(){
        if(!this.pet||this.pet.estMort||this.pet.isSleeping)return;
        document.getElementById('care-screen').classList.add('hidden');
        var c=Engine.canDo(this.pet,'soigner');if(!c.ok){Renderer.toast(c.msg);return;}
        var self=this;
        Engine.setCooldown(this.pet,'soigner');
        Renderer.showBigSyringe(function(){
            var before=self.pet.sante||50;
            self.pet.sante=Engine.cl(self.pet.sante+20);
            self.pet.experience+=10;self.pet.coins+=3;
            Renderer.animateGauge('sante','Santé',before,self.pet.sante);
            Features.trackQuest(self.pet,'heal',1);
            Renderer.update(self.pet);Storage.save(self.pet);
        });
        Storage.save(this.pet);
    },

    // ═══ TOILETTE — +20%, gauge result ═══
    doToilet:function(){
        if(!this.pet)return;document.getElementById('care-screen').classList.add('hidden');
        var poopCount=this.pet.poops||0;
        if(poopCount<=0){Renderer.toast(I18n.t('t_nothing_clean'));return;}
        var self=this;var oldHyg2=this.pet.hygiene||50;
        var gain=poopCount*10; // +10% per poop
        Renderer.showBigBroom(function(){
            self.pet.poops=0;self.pet.pipis=0;
            self.pet.hygiene=Engine.cl(oldHyg2+gain);
            Renderer.animateGauge('hygiene','Hygiène',oldHyg2,self.pet.hygiene);
            Renderer.update(self.pet);Storage.save(self.pet);
        },poopCount);
        Storage.save(this.pet);
    },

    doBrossage:function(){
        if(!this.pet||this.pet.estMort||this.pet.isSleeping)return;
        document.getElementById('care-screen').classList.add('hidden');
        var self=this;var oldHyg=this.pet.hygiene||50;
        Renderer.showToothbrush(function(){
            self.pet.hygiene=Engine.cl(oldHyg+20);
            self.pet.bonheur=Engine.cl(self.pet.bonheur+3);
            self.pet.coins+=2;
            Renderer.animateGauge('hygiene','Hygiène',oldHyg,self.pet.hygiene);
            Renderer.update(self.pet);Storage.save(self.pet);
        });
        Storage.save(this.pet);
    },

    // ═══ DOUCHE — 10s, +20%, gauge result ═══
    doShower:function(){
        if(!this.pet||this.pet.estMort||this.pet.isSleeping)return;
        document.getElementById('care-screen').classList.add('hidden');
        var c=Engine.canDo(this.pet,'douche');if(!c.ok){Renderer.toast(c.msg);return;}
        var self=this;var oldHyg=this.pet.hygiene||50;
        Engine.setCooldown(this.pet,'douche');
        Renderer.showHeavyShower(function(){
            var before=self.pet.hygiene||50;
            self.pet.hygiene=Engine.cl(self.pet.hygiene+20);
            self.pet.bonheur=Engine.cl(self.pet.bonheur+5);
            self.pet.experience+=10;self.pet.coins+=3;
            Renderer.animateGauge('hygiene','Hygiène',before,self.pet.hygiene);
            Features.trackQuest(self.pet,'wash',1);
            Renderer.update(self.pet);Storage.save(self.pet);
        });
        Storage.save(this.pet);
    },

    // ═══ CALINER — 1 min, amour ticks +5 every 10s ═══
    doVisit:function(){
        if(!this.pet||this.pet.estMort||this.pet.isSleeping)return;
        var r=Engine.visit(this.pet);Renderer.toast(r.msg);
        if(r.ok){
            var oldAmour=this.pet.amour||30;
            var self=this;
            // Amour ticks during visit (+5 every 10s over 60s = +30 max)
            clearInterval(this._visitTimer);
            this._visitTimer=setInterval(function(){
                if(self.pet)self.pet.amour=Math.min(100,(self.pet.amour||30)+5);
                Renderer.update(self.pet);Storage.save(self.pet);
            },10000);
            var henSz=Engine.STAGES[this.pet.stade].size;if(this.pet.stade===0)henSz=94;if(this.pet.stade===1)henSz=Math.round(henSz*0.7);var henBot=(this.pet.stade===2)?2:10;Renderer.showHenVisit(r.henSprite,henSz,function(){
                clearInterval(self._visitTimer);
                Renderer.animateGauge('amour','Amour',oldAmour,self.pet.amour||30);
                Renderer.update(self.pet);Storage.save(self.pet);
            },henBot);
            Storage.save(this.pet);
        }
    },

    openStats:function(){if(!this.pet)return;document.getElementById('stats-detail').innerHTML=Renderer.renderStatsDetail(this.pet);document.getElementById('stats-screen').classList.remove('hidden');},
    openHousing:function(){
        if(!this.pet)return;var list=document.getElementById('housing-list');list.innerHTML='';var self=this;
        var garden=this._shopTab==='garden',plot=document.getElementById('garden-list');
        document.querySelectorAll('[data-tab]').forEach(function(b){b.classList.toggle('on',(b.dataset.tab==='garden')===garden);});
        list.classList.toggle('hidden',garden);plot.classList.toggle('hidden',!garden);
        // Acheté : on referme, pour voir l'objet sortir de terre
        if(garden)Garden.render(plot,function(id,msg){document.getElementById('housing-screen').classList.add('hidden');Renderer.sceneNotif(msg);Garden.welcome(id);});
        for(var i=0;i<Engine.HOUSING.length;i++){var h=Engine.HOUSING[i],isCur=i===this.pet.housingLevel,isNext=i===this.pet.housingLevel+1;
        var cls='housing-item'+(isCur?' current':'')+(i>this.pet.housingLevel+1?' locked':'')+(isNext&&this.pet.coins>=h.cost?' can-buy':'');
        list.innerHTML+='<div class="'+cls+'" data-housing="'+i+'"><span class="housing-emoji">'+h.emoji+'</span><div class="housing-info"><div class="housing-name">'+Engine.tName(h)+'</div><div class="housing-cost">'+(h.cost||I18n.t('m_free'))+' 🪙</div>'+(h.id===5&&!this.pet.mars?'<div class="shop-effect">'+I18n.t('ma_tease')+'</div>':'')+'</div></div>';}
        list.querySelectorAll('[data-housing]').forEach(function(el){el.addEventListener('click',function(){var idx=+el.dataset.housing;if(idx===self.pet.housingLevel+1){var r=Engine.upgradeHousing(self.pet);Renderer.toast(r.msg);if(r.ok){Weather.lastBuildingState=null;Storage.save(self.pet);Renderer.update(self.pet);if(Mars.ready())document.getElementById('housing-screen').classList.add('hidden');else self.openHousing();}}});}); // la fusée achetée, on referme : elle est là, et Mars l'attend
        document.getElementById('housing-screen').classList.remove('hidden');
    },
    openFarm:function(){if(!this.pet)return;Farm.open(this.pet);this.bindFarmButtons();clearInterval(this.farmWalkLoop);var el=document.getElementById('farm-francis'),img=document.getElementById('farm-francis-img');if(el&&img&&this.pet){var sp=Engine.STAGES[this.pet.stade].sprite;img.src=sp;Renderer.farmActor.setSrc(sp);/* Francis FIXED: 5% from left, 50% from bottom — never overlaps hens */el.style.left='5%';el.style.bottom='50%';el.style.top='auto';}},
    bindFarmButtons:function(){var self=this;['btn-farm-buy','btn-farm-feed','btn-farm-clean'].forEach(function(id){var o=document.getElementById(id);if(!o)return;var n=o.cloneNode(true);o.parentNode.replaceChild(n,o);});
    document.getElementById('btn-farm-buy').addEventListener('click',function(){var r=Farm.buyHen(self.pet);Renderer.toast(r.msg);if(r.ok){Farm.addHenToScene();Farm.renderUI(self.pet);Storage.save(self.pet);Renderer.update(self.pet);}});
    document.getElementById('btn-farm-feed').addEventListener('click',function(){var r=Farm.feedEnclosure(self.pet);Renderer.toast(r.msg);if(r.ok){Farm.showFeedAnimation('🌾');Farm.renderUI(self.pet);}Storage.save(self.pet);});
    document.getElementById('btn-farm-clean').addEventListener('click',function(){var r=Farm.cleanEnclosure(self.pet);Renderer.toast(r.msg);if(r.ok){Farm.showCleanAnimation();Farm.renderUI(self.pet);}Storage.save(self.pet);});}
};
document.addEventListener('DOMContentLoaded',function(){App.init();});

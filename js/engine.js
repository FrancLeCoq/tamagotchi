const Engine = {
    STAGES: [
        { id:0, nom:'Poussin',    nk:'stage_chick',  hnk:'stage_chick_f',  emoji:'🐣', heures:24,  depletion:1.6, size:104,  sprite:'assets/sprites/poussin.png', hen:'assets/sprites/poule_poussin.png', henName:'Poussinette' },
        { id:1, nom:'Petit Coq',  nk:'stage_little', hnk:'stage_little_f', emoji:'🐤', heures:48,  depletion:1.512, size:150, sprite:'assets/sprites/petit_coq.png', hen:'assets/sprites/poule_petite.png',  henName:'Cocotte' },
        { id:2, nom:'Coq Ado',    nk:'stage_teen',   hnk:'stage_teen_f',   emoji:'🐔', heures:72,  depletion:1.296, size:156, sprite:'assets/sprites/coq_ado.png', hen:'assets/sprites/poule_ado.png',     henName:'Poulette' },
        { id:3, nom:'Coq Adulte', nk:'stage_adult',  hnk:'stage_adult_f',  emoji:'🐓', heures:168, depletion:1.08, size:155, sprite:'assets/sprites/coq_adulte.png', hen:'assets/sprites/poule_adulte.png',  henName:'Françoise' },
        { id:4, nom:'Coq Vieux',  nk:'stage_old',    hnk:'stage_old_f',    emoji:'👴', heures:null,depletion:1.6, size:169, sprite:'assets/sprites/coq_vieux.png', hen:'assets/sprites/poule_vieille.png', henName:'Mamie Plume' },
    ],
    FOODS: [
        { id:'grain',   nom:'Grain',    nk:'food_grain',    emoji:'🌾', faim:20, bonheur:5,  energie:0,  sante:0 },
        { id:'mais',    nom:'Maïs',     nk:'food_mais',     emoji:'🌽', faim:30, bonheur:10, energie:0,  sante:5 },
        { id:'baguette',nom:'Baguette', nk:'food_baguette', emoji:'🥖', faim:40, bonheur:15, energie:0, sante:-5 },
        { id:'graines', nom:'Graines',  nk:'food_graines',  emoji:'🫘', faim:18, bonheur:8,  energie:0,  sante:10 },
        { id:'gateau',  nom:'Gâteau',   nk:'food_gateau',   emoji:'🧁', faim:25, bonheur:30, energie:0, sante:-10 },
        { id:'fromage', nom:'Fromage',  nk:'food_fromage',  emoji:'🧀', faim:35, bonheur:20, energie:0, sante:5 },
    ],
    HOUSING: [
        { id:0, nom:'Poulailler',       nk:'house_poulailler', emoji:'🏚️', cost:0,     bg:'poulailler' },
        { id:1, nom:'Maison en bois',   nk:'house_bois',       emoji:'🏡', cost:1000,  bg:'bois' },
        { id:2, nom:'Maison en brique', nk:'house_brique',     emoji:'🏠', cost:10000, bg:'brique' },
        { id:3, nom:'Château',          nk:'house_chateau',    emoji:'🏰', cost:15000, bg:'chateau' },
        { id:4, nom:'Palace',           nk:'house_palace',     emoji:'🏛️', cost:30000, bg:'palace' },
        { id:5, nom:'SpaceX',           nk:'house_spacex',     emoji:'🚀', cost:50000, bg:'spacex' },
    ],
    // Helpers de noms localisés
    tName:function(obj){return (obj&&obj.nk&&typeof I18n!=='undefined')?I18n.t(obj.nk):(obj?obj.nom:'');},
    tHenName:function(stage){return (stage&&stage.hnk&&typeof I18n!=='undefined')?I18n.t(stage.hnk):(stage?stage.henName:'');},
    stageName:function(idx){return this.tName(this.STAGES[idx]);},
    DIALOGUES: {
        faim:['J\'ai la dalle ! 🌾','Du grain, stp...','Mon ventre gargouille...','Nourris-moi ! Je dépéris !','Je mangerais bien un croissant... 🥐','Mon estomac crie famine !','Un grain... juste un grain...','Par Toutatis, du maïs !','Même une miette ferait l\'affaire...','Le frigo est vide ou quoi ?'],
        fatigue:['Zzz... même les coqs dorment...','Je pique du bec...','Trop fatigué pour chanter... 😴','Une bonne sieste, vite !','Mes paupières sont lourdes...','Je tiens plus debout...','Un lit, par pitié !','Je bâille sans arrêt...','Mon énergie est à zéro !','Même les poules dorment mieux...'],
        sale:['Ça pue ici... C\'est moi ? 🤢','Une douche, et vite !','Mon plumage est dans un état !','Je suis sale comme un cochon...','Beurk, je sens le poulailler...','Mes plumes collent... 🧼','Faut que je me lave, là !','L\'hygiène, c\'est important !','Mon béret est tout crado...','Même les mouches me fuient !'],
        triste:['Personne ne me voit... 😢','Un coq sans ami est perdu.','Je me sens bien seul...','Un câlin, ça fait du bien...','Où sont mes amis ?','Mon cœur est lourd...','La solitude, c\'est dur...','Quelqu\'un veut bien jouer ?','Je m\'ennuie tout seul...','Un peu d\'amour svp... 💔'],
        malade:['Côt côt... *tousse*...','Au secours ! 🏥','J\'ai besoin d\'un médecin... 💉','Je me sens tout flagada...','Ma crête est toute pâle...','J\'ai mal partout...','Docteur ! Docteur !','Un cachet, vite !','Je ne me sens pas bien du tout...','Mes plumes tombent...'],
        jeu:['Je m\'ennuie ! 🎮','On joue à quoi ?','Un sudoku peut-être ?','Rien à faire ici...','Où est ma manette ?','C\'est long sans jeu...','Même un livre ferait l\'affaire 📖','Stimulez mon intellect !','Je vais rouiller sans activité !','On fait un mini-jeu ?'],
        enclos:['Les poules ont faim !','L\'enclos est sale...','Mes poules ont besoin d\'attention !','Vérifie l\'enclos stp...','Les œufs n\'attendent pas !','L\'hygiène de l\'enclos... 😬','Nourris les poules !'],
    },
    COOLDOWNS: { nourrir:3,jouer:3,dormir:3,soigner:3,toilette:3,douche:3,intellect:3,visite:3 },
    MAX_STAT:100, CRIT:15, POOP_INTERVAL:5400, PIPI_INTERVAL:3600,

    // Wallet
    // ─── $FRANC wallet (backend Supabase, identique à FrancRun) ───
    SUPABASE:'https://mubqtnqulpyehkgubhnh.supabase.co/functions/v1',
    WALLET_MINIAPP:'https://t.me/FrancisLeCoqBot/wallet',
    GAME_ID:'tamagotchi',
    _franc:{hasFranc:false,walletLinked:false,balance:0,address:'',checked:false,ok:false,reason:null},

    isWalletConnected() {
        // "Connecté & illimité" = détient du $FRANC (vérifié serveur)
        if(this._franc.hasFranc)return true;
        // Fallback hors-Telegram / dev : ancien flag local
        try { return localStorage.getItem('francis_wallet') === 'connected'; } catch(e) { return false; }
    },
    hasFranc(){ return !!this._franc.hasFranc; },
    walletLinked(){ return !!this._franc.walletLinked; },
    getFrancBalance(){ return this._franc.balance||0; },
    getUnlockReason(){ return this._franc.reason||null; }, // "solana" | "ton" | "stars" | null

    // Vérifie l'état $FRANC auprès du backend (POST check-franc).
    // Le jeu doit être lancé comme une Mini App Telegram (t.me/FrancisLeCoqBot/Tamagotchi)
    // pour que initData soit fourni. Sauvegarde 100% locale ; backend = détection $FRANC.
    checkFranc:function(cb){
        var self=this;
        var tg=(typeof window!=='undefined')?(window.Telegram&&window.Telegram.WebApp):null;
        try{if(tg){tg.ready();tg.expand();}}catch(e){}
        var initData=(tg&&tg.initData)?tg.initData:'';
        if(!initData){
            // Pas d'initData : le jeu n'est pas lancé via la Mini App Telegram → pas de détection possible,
            // sauf sur le site web, où le wallet connecté est déjà vérifié et noté dans flc_holder.
            try{
                if(localStorage.getItem('flc_holder')==='true'){
                    this._franc.hasFranc=true;this._franc.walletLinked=true;
                    this._franc.reason=localStorage.getItem('flc_reason')||'solana';
                    this._franc.balance=Number(localStorage.getItem('flc_balance'))||0;
                }
            }catch(e){}
            this._franc.checked=true;
            if(cb)cb(this._franc);
            return;
        }
        fetch(this.SUPABASE+'/check-franc',{
            method:'POST',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({initData:initData,game_id:this.GAME_ID})
        }).then(function(r){return r.ok?r.json():null;}).then(function(d){
            if(d){
                self._franc.ok=true; // réponse valide reçue du serveur
                self._franc.walletLinked=!!d.walletLinked;
                // Verdict de déblocage : nouveau backend → d.unlocked,
                // ancien backend → fallback (walletLinked && hasFranc). Les deux marchent.
                self._franc.hasFranc=!!((d.unlocked!=null)?d.unlocked:(d.walletLinked&&d.hasFranc));
                // Raison du déblocage : "solana" | "ton" | "stars" | null
                self._franc.reason=d.reason||(self._franc.hasFranc?'solana':null);
                // Solde réel (0 pour un déblocage via Stars)
                self._franc.balance=self._franc.hasFranc?Number(d.balance||0):0;
                self._franc.address=d.walletAddress||'';
            }
            self._franc.checked=true;
            if(cb)cb(self._franc);
        }).catch(function(e){try{console.error('check-franc error:',e);}catch(_){}self._franc.checked=true;if(cb)cb(self._franc);});
    },

    // Ouvre la Mini App wallet Telegram (repo dédié FrancLeCoq/Wallet).
    // Le bouton retour natif de Telegram revient directement au jeu.
    openWallet:function(){
        var tg=(typeof window!=='undefined')?(window.Telegram&&window.Telegram.WebApp):null;
        var url=this.WALLET_MINIAPP;
        if(tg&&tg.openTelegramLink){tg.openTelegramLink(url);}
        else if(tg&&tg.openLink){tg.openLink(url);}
        else{try{window.open(url,'_blank');}catch(e){}}
    },
    connectWallet() {
        // Conservé pour compat (mode dev hors Telegram)
        try { localStorage.setItem('francis_wallet', 'connected'); } catch(e) {}
    },
    needsWalletGate(pet) {
        if(this.isWalletConnected()) return false;
        if(!pet || pet.stade > 0) return false;
        // Check if poussin stage time is up
        var s = this.STAGES[0];
        var elapsed = (Date.now() - pet.derniereEvolution) / 3600000;
        return elapsed >= s.heures;
    },

    // Francis a-t-il du chagrin ?
    isSad(pet) {
        if(!pet) return false;
        // Bonheur sous 50 %, ou une jauge critique
        return pet.bonheur < 50 || pet.faim < 10 || pet.energie < 10 || pet.sante < 10 || (pet.hygiene||50) < 10;
    },

    // Une seule image par stade : la tristesse se joue sur le visage (Puppet, setMood)
    getSpriteForPet(pet) {
        return this.STAGES[pet.stade].sprite;
    },

    createPet(name) {
        var now = Date.now();
        return { nom:name||'Francis', stade:0,
            // Départ assez confortable pour tenir une nuit (~10 h) sans soins.
            // Avant : jeu 0 + amour 15 = « dépression » au bout d'environ 1 h.
            faim:80,bonheur:60,energie:80,sante:85,hygiene:70,intellect:20,amour:55,
            experience:0,actions:0,soinTotal:0,coins:0,housingLevel:0,jeu:55,travail:0,
            neLe:now,derniereUpdate:now,derniereEvolution:now,dernierePoop:now,dernierePipi:now,startRealHour:new Date().getHours(),
            cooldowns:{},poops:0,pipis:0,healthActionCount:0,
            estMort:false,causeMort:null,isSleeping:false,sleepStart:null,farm:null
        };
    },

    migrate(pet) {
        if(pet.hygiene===undefined) pet.hygiene=50;
        if(pet.intellect===undefined) pet.intellect=30;
        if(pet.amour===undefined) pet.amour=30;
        if(pet.coins===undefined) pet.coins=0;
        if(pet.jeu===undefined) pet.jeu=0;
        if(pet.travail===undefined) pet.travail=0;
        if(pet.farm){if(pet.farm.farmPoops===undefined)pet.farm.farmPoops=0;if((pet.farm.hens||0)===0){pet.farm.feedLevel=100;pet.farm.cleanLevel=100;pet.farm.farmPoops=0;pet.farm.pendingEggs=0;pet.farm.eggAccum=0;}}
        if(pet.housingLevel===undefined) pet.housingLevel=0;
        if(pet.pipis===undefined) pet.pipis=0;
        if(pet.dernierePipi===undefined) pet.dernierePipi=Date.now();
        if(pet.healthActionCount===undefined) pet.healthActionCount=0;
    },

    updateStats(pet) {
        if(pet.estMort) return pet;
        this.migrate(pet);
        var now=Date.now(), elapsed=(now-pet.derniereUpdate)/3600000;
        if(elapsed<0.005) return pet;
        // Cap offline decay at 30h max (after that the pet may die)
        if(elapsed>30) elapsed=30;
        var m=this.STAGES[pet.stade].depletion*(pet.mars?.8:1); // pesanteur légère : sur Mars, il se fatigue moins
        if(pet.isSleeping){
            pet.energie=this.cl(pet.energie+elapsed*15);
            pet.faim=this.cl(pet.faim-elapsed*2*m);
            pet.sante=this.cl(pet.sante+elapsed*2);
            pet.hygiene=this.cl(pet.hygiene-elapsed*0.5);
            pet.amour=this.cl(pet.amour-elapsed*0.3);
            // Réveil automatique dès que l'énergie est pleine (corrige le coq qui restait
            // endormi dans l'abri si on rouvrait l'app bien après la fin du sommeil)
            if(pet.energie>=100){pet.energie=100;pet.isSleeping=false;pet.sleepStart=null;}
        } else {
            // Taux de déplétion par jauge (par heure réelle, ×m selon le stade).
            // Réductions de temps 100%→0% demandées : énergie -25%, hygiène -35%, jeu -25%,
            // santé -35%, amour -30% ; faim inchangée. (bonheur est recalculé en moyenne ailleurs)
            pet.faim=this.cl(pet.faim-elapsed*5*m);
            pet.energie=this.cl(pet.energie-elapsed*4.1667*m);
            pet.sante=this.cl(pet.sante-elapsed*2.8846*m);
            pet.hygiene=this.cl(pet.hygiene-elapsed*3.8462*m);
            pet.intellect=this.cl(pet.intellect-elapsed*1.25*m);pet.jeu=this.cl((pet.jeu||0)-elapsed*3.3333*m);pet.travail=this.cl((pet.travail||0)-elapsed*1.875*m);
            pet.amour=this.cl(pet.amour-elapsed*2.6786*m);
        }
        var dirt=pet.poops+pet.pipis;
        if(dirt>=2){pet.bonheur=this.cl(pet.bonheur-elapsed*dirt*0.8);pet.hygiene=this.cl(pet.hygiene-elapsed*dirt*0.5);}
        if(dirt>=4) pet.sante=this.cl(pet.sante-elapsed*1.5);
        // Poop/pipi
        if(now-pet.dernierePoop>this.POOP_INTERVAL*1000){pet.poops=Math.min(12,pet.poops+3);pet.dernierePoop=now;pet.hygiene=this.cl(pet.hygiene-8);}
        if(now-pet.dernierePipi>this.PIPI_INTERVAL*1000){pet.pipis=Math.min(5,pet.pipis+1);pet.dernierePipi=now;}
        // ── Conditions de décès (V73) ──
        // Morts directes : une jauge vitale atteint 0%.
        if(pet.faim<=0){pet.estMort=true;pet.causeMortKey='cause_famine';pet.causeMort=I18n.t('cause_famine');}
        else if(pet.sante<=0){pet.estMort=true;pet.causeMortKey='cause_illness';pet.causeMort=I18n.t('cause_illness');}
        else if(pet.energie<=0){pet.estMort=true;pet.causeMortKey='cause_exhaustion';pet.causeMort=I18n.t('cause_exhaustion');}
        // Morts combinées : deux jauges sous 10%.
        else if((pet.jeu||0)<10&&(pet.amour||0)<10){pet.estMort=true;pet.causeMortKey='cause_depression';pet.causeMort=I18n.t('cause_depression');}
        else if(pet.sante<10&&(pet.hygiene||0)<10){pet.estMort=true;pet.causeMortKey='cause_septicemia';pet.causeMort=I18n.t('cause_septicemia');}
        pet.derniereUpdate=now;
        return pet;
    },

    cl(v){return Math.max(0,Math.min(100,v));},
    getMood(pet){
        if(pet.isSleeping) return 'sleeping';
        if(pet.sante<50) return 'malade';
        if(pet.faim<50) return 'faim';
        if(pet.energie<50) return 'fatigue';
        if((pet.hygiene||50)<50) return 'sale';
        if((pet.jeu||0)<50) return 'jeu';
        if((pet.amour||30)<50) return 'triste';
        if(pet.bonheur<50) return 'triste';
        return 'ok';
    },
    // Attitude du corps (seulement quand une jauge est vraiment basse)
    getSpriteMood(pet){
        if(pet.isSleeping) return 'sleeping';
        if(pet.sante<15) return 'malade';
        if(pet.faim<15||pet.energie<15||(pet.hygiene||50)<15) return 'sad';
        return 'ok';
    },
    getDialogue(pet){var m=this.getMood(pet);
        var src=(typeof I18n!=='undefined'&&I18n.DIALOGUES)?I18n.DIALOGUES:this.DIALOGUES;
        var get=function(cat){var d=src[cat];if(!d)return null;return (d[I18n.lang]||d.en||d);};
        var pool=get(m)||get('faim');
        if((pet.jeu||0)<20&&Math.random()<.3)pool=get('jeu');
        return pool[Math.floor(Math.random()*pool.length)];},
    hasAlerts(pet){return pet.faim<25||pet.sante<25||pet.energie<25||(pet.jeu||0)<20||(pet.amour||0)<20||(pet.hygiene||0)<20;},
    getAge(pet){var ms=Date.now()-pet.neLe,totalMin=ms/60000;return{days:Math.floor(totalMin/1440),hours:Math.floor((totalMin%1440)/60),minutes:Math.floor(totalMin%60)};},

    checkEvolution(pet){
        if(pet.estMort||pet.stade>=4) return false;
        var s=this.STAGES[pet.stade]; if(!s.heures) return false;
        var elapsed=(Date.now()-pet.derniereEvolution)/3600000;
        var avg=(pet.faim+pet.bonheur+pet.energie+pet.sante+pet.hygiene)/5;
        return elapsed>=s.heures&&avg>=25;
    },
    evolve(pet){
        if(pet.stade>=4) return pet;
        pet.stade++;pet.derniereEvolution=Date.now();
        pet.faim=this.cl(pet.faim+20);pet.bonheur=this.cl(pet.bonheur+30);
        pet.energie=this.cl(pet.energie+20);pet.sante=this.cl(pet.sante+20);
        pet.hygiene=this.cl(pet.hygiene+15);pet.coins+=50;
        return pet;
    },

    canDo(pet,action){
        if(pet.estMort) return {ok:false,msg:I18n.t('m_gone')};
        var now=Date.now(),cd=pet.cooldowns[action]||0;
        if(now<cd){var s=Math.ceil((cd-now)/1000),mn=Math.floor(s/60);return {ok:false,msg:'⏳ '+mn+':'+String(s%60).padStart(2,'0')};}
        return {ok:true};
    },
    setCooldown(pet,action){pet.cooldowns[action]=Date.now()+(this.COOLDOWNS[action]||120)*1000;},

    petClick(pet){pet.coins+=1;pet.experience+=2;pet.actions++;},
    caress(pet){pet.amour=this.cl(pet.amour+1);pet.experience+=3;pet.actions++;},

    feed(pet,foodId){
        var c=this.canDo(pet,'nourrir');if(!c.ok)return c;
        var f=this.FOODS.find(function(x){return x.id===foodId;});if(!f)return{ok:false,msg:'?'};
        pet.faim=this.cl(pet.faim+f.faim);pet.bonheur=this.cl(pet.bonheur+f.bonheur);
        pet.energie=this.cl(pet.energie+f.energie);pet.sante=this.cl(pet.sante+f.sante);
        pet.experience+=10;pet.actions++;pet.coins+=1;
        this.setCooldown(pet,'nourrir');
        return{ok:true,msg:I18n.t('m_feed',{f:this.tName(f)}),food:f};
    },
    play(pet,bonus){
        var c=this.canDo(pet,'jouer');if(!c.ok)return c;
        pet.bonheur=this.cl(pet.bonheur+Math.min(20,15+bonus));pet.energie=this.cl(pet.energie-10);pet.jeu=this.cl(pet.jeu+20);
        pet.experience+=15+bonus;pet.actions++;pet.coins+=2+Math.floor(bonus/3);
        this.setCooldown(pet,'jouer');return{ok:true,msg:I18n.t('m_fun')};
    },
    sleep(pet){
        if(pet.isSleeping){
            // Interrompre la sieste
            pet.isSleeping=false;pet.sleepStart=null;
            return{ok:true,msg:I18n.t('m_nap_stop'),interrupted:true};
        }
        var c=this.canDo(pet,'dormir');if(!c.ok)return c;
        pet.isSleeping=true;pet.sleepStart=Date.now();
        pet.experience+=10;pet.actions++;pet.coins+=2;
        this.setCooldown(pet,'dormir');return{ok:true,msg:I18n.t('m_sleep'),interrupted:false};
    },
    heal(pet){
        var c=this.canDo(pet,'soigner');if(!c.ok)return c;
        var isInj=pet.healthActionCount%2===0;
        pet.sante=this.cl(pet.sante+20);pet.bonheur=this.cl(pet.bonheur-5);
        pet.experience+=5;pet.actions++;pet.coins+=1;pet.healthActionCount++;pet.soinTotal++;
        this.setCooldown(pet,'soigner');return{ok:true,msg:isInj?I18n.t('m_injection'):I18n.t('m_pill'),isInjection:isInj};
    },
    toilet(pet){
        if(pet.poops<=0&&pet.pipis<=0)return{ok:false,msg:I18n.t('m_nothing_clean')};
        pet.poops=0;pet.pipis=0;pet.hygiene=this.cl(pet.hygiene+20);
        pet.experience+=10;pet.actions++;pet.coins+=2;
        return{ok:true,msg:I18n.t('m_clean')};
    },
    shower(pet){
        var c=this.canDo(pet,'douche');if(!c.ok)return c;
        pet.hygiene=this.cl(pet.hygiene+20);pet.bonheur=this.cl(pet.bonheur+5);
        pet.experience+=10;pet.actions++;pet.coins+=3;
        this.setCooldown(pet,'douche');return{ok:true,msg:I18n.t('m_shower')};
    },
    visit(pet){
        var c=this.canDo(pet,'visite');if(!c.ok)return c;
        var stage=this.STAGES[pet.stade];
        pet.amour=this.cl(pet.amour+20);pet.bonheur=this.cl(pet.bonheur+20);
        pet.experience+=15;pet.actions++;pet.coins+=3;
        this.setCooldown(pet,'visite');return{ok:true,msg:I18n.t('m_visit',{h:this.tHenName(stage)}),henSprite:stage.hen};
    },
    studyAuto(pet){
        var c=this.canDo(pet,'intellect');if(!c.ok)return c;
        pet.intellect=this.cl(pet.intellect+20);pet.energie=this.cl(pet.energie-5);pet.jeu=this.cl(pet.jeu+20);
        pet.experience+=10;pet.actions++;pet.coins+=2;
        this.setCooldown(pet,'intellect');return{ok:true,msg:I18n.t('m_read')};
    },
    studyGame(pet,bonus){
        pet.intellect=this.cl(pet.intellect+15+bonus*2);pet.bonheur=this.cl(pet.bonheur+10);
        pet.experience+=10+bonus;pet.actions++;pet.coins+=2+Math.floor(bonus/2);
        return{ok:true,msg:I18n.t('m_intellect',{n:(15+bonus*2)})};
    },
    upgradeHousing(pet){
        var next=pet.housingLevel+1;if(next>=this.HOUSING.length)return{ok:false,msg:I18n.t('m_max_reached')};
        var h=this.HOUSING[next];if(pet.coins<h.cost)return{ok:false,msg:I18n.t('m_not_enough',{c:h.cost})};
        pet.coins-=h.cost;pet.housingLevel=next;return{ok:true,msg:I18n.t('m_house',{h:this.tName(h)})};
    },
    getTimeToEvolve(pet){var s=this.STAGES[pet.stade];if(!s.heures)return null;return Math.max(0,s.heures-(Date.now()-pet.derniereEvolution)/3600000);},
    getEvolutionProgress(pet){var s=this.STAGES[pet.stade];if(!s.heures)return{done:1,elapsed:0,total:0};var el=(Date.now()-pet.derniereEvolution)/3600000;return{done:Math.min(1,el/s.heures),elapsed:el,total:s.heures};},
    XP_TARGETS:[100,300,700,1500,3000],
    getXPProgress(pet){var t=this.XP_TARGETS[pet.stade]||3000;return{done:Math.min(1,(pet.experience||0)/t),xp:pet.experience||0,target:t};},
};

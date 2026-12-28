// ═══════════════════════════════════════════════════════════
// WEATHER — l'heure du jeu, le climat et la lumière.
//
// Chaque jour de jeu a son temps (ciel, vent, brume, orage, neige), tiré au sort mais identique
// tant que dure la journée ; les saisons suivent le vrai calendrier. Weather.now contient les valeurs
// du moment, qui glissent en douceur vers celles du plan. js/world.js les dessine, js/ambiance.js
// y ajoute ce qui tombe et ce qui vole, js/puppet.js éclaire les personnages avec la même lumière.
// Les averses de 3 h et 15 h restent celles du jeu : elles comptent pour les jauges.
// Sur Mars (js/mars.js), tout change : ciel ocre, couchers de soleil bleus, tempêtes de sable à la place des averses.
// Pour essayer un temps donné : Weather.force={snow:1,wind:.6}
// ═══════════════════════════════════════════════════════════
var Weather={
    HOUR_MS:120000, startTime:null, startHour:6,
    canvas:null, ctx:null, clouds:[], raindrops:[],
    lastBuildingState:null, _running:false,
    _sunEl:null, _moonEl:null, _cloudEls:[],
    SCHEDULE:{rain:[[3,4],[15,16]]},

    init:function(){
        var self=this;
        this.startTime=Date.now();
        // Parti de l'heure de sa naissance, le temps continue de passer entre deux visites : chacune a son moment de la journée
        var p=typeof App!=='undefined'&&App.pet;
        var born=p&&p.neLe||this.startTime,h=p&&p.startRealHour!==undefined?p.startRealHour+Math.max(0,this.startTime-born)/this.HOUR_MS:new Date().getHours();
        this.startHour=h%24;this._day0=Math.floor(born/864e5)+Math.floor(h/24);this._settle=true;
        this.updateBuilding();this.updateClock();
        if(!this._clockIv)this._clockIv=setInterval(function(){self.updateBuilding();self.updateClock();self._checkRocketLaunch();},2000);
        if(typeof World==='undefined'||!World.start())this.plain();
        else this._applySky(); // ciel simple, le temps que le décor se charge
    },

    // Décor vivant derrière l'écran d'accueil, à l'heure qu'il est chez le joueur
    welcome:function(){
        var d=new Date();this.startTime=Date.now();this.startHour=d.getHours()+d.getMinutes()/60;
        this._day0=Math.floor(Date.now()/864e5);this._settle=true;
        if(typeof World!=='undefined')World.start('splash');
    },

    // ═══ Sans WebGL (ou s'il s'arrête en route) : ciel, soleil et nuages en HTML, pluie sur un canvas ═══
    plain:function(){
        if(this._plain)return;this._plain=true;
        var self=this;
        // Get HTML celestial elements
        this._sunEl=document.getElementById('cel-sun');
        this._moonEl=document.getElementById('cel-moon');
        this._initClouds();

        // Apply sky immediately
        this._applySky();

        // Canvas for rain only
        var tries=0;
        function tryCanvas(){
            tries++;
            var c=document.getElementById('weather-canvas');
            if(!c){if(tries<20)setTimeout(tryCanvas,300);return;}
            var scene=document.querySelector('.scene');
            var sw=scene?scene.clientWidth:window.innerWidth;
            var sh=scene?scene.clientHeight:600;
            if(sw<10||sh<10){if(tries<20)setTimeout(tryCanvas,300);return;}
            self.canvas=c; c.width=sw; c.height=sh;
            self.ctx=c.getContext('2d');
            if(!self._running){self._running=true;self._loop();}
        }
        setTimeout(tryCanvas,400);

        // Update celestial positions every 2s + sky refresh
        setInterval(function(){
            if(typeof World!=='undefined'&&World.shown)return;
            self._applySky();self._moveCelestial();
            self.now.flash=0;self._settle=true;self.tick(0); // la lumière des personnages suit quand même l'heure
        },2000);
        setTimeout(function(){self._moveCelestial();},200);
    },

    getHour:function(){return(this.startHour+(Date.now()-this.startTime)/this.HOUR_MS)%24;},
    // Jour de jeu cumulé (1 jour = 24 heures de jeu). Sert au cycle de l'enclos.
    gameDay:function(){if(!this.startTime)return 0;return Math.floor((this.startHour+(Date.now()-this.startTime)/this.HOUR_MS)/24);},
    jumpHours:function(h){
        this.startHour=(this.startHour+h)%24;this._settle=true;
        this._applySky();this._moveCelestial();this.updateBuilding();this.updateClock();
    },
    setHour:function(targetHour){
        // Set clock to exact game hour (accounts for elapsed time)
        var elapsedHours=(Date.now()-this.startTime)/this.HOUR_MS;
        this.startHour=((targetHour-elapsedHours)%24+24)%24;this._settle=true;
        this._applySky();this._moveCelestial();this.updateBuilding();this.updateClock();
    },
    // ═══ CLIMAT ═══
    now:{cover:.3,rain:0,snow:0,wind:.2,fog:0,storm:0,rainbow:0,aurora:0,dust:0,wet:0,snowed:0,flash:0,gust:.2,blow:0,season:'ete'},
    force:null,
    _rnd:function(a,b){var x=Math.sin(a*127.1+b*311.7+41.3)*43758.5453;return x-Math.floor(x);},
    // Va-et-vient lent entre 0 et 1, propre à la journée
    _drift:function(h,k,day){var i=Math.floor(h),f=h-i,a=this._rnd(day*24+i,k),b=this._rnd(day*24+i+1,k);f=f*f*(3-2*f);return a+(b-a)*f;},
    season:function(){var m=new Date().getMonth();return m===11||m<2?'hiver':(m<5?'printemps':(m<8?'ete':'automne'));},
    // Caractère de la journée
    dayKind:function(){
        var d=this._day0+this.gameDay(),r=this._rnd(d,3),s=this.season(),w=this._rnd(d,5);
        return {d:d,season:s,snow:r<(s==='hiver'?.5:0),storm:r>(s==='ete'?.6:.78),windy:w<(s==='automne'?.45:.25),misty:this._rnd(d,7)<.55};
    },
    mars:function(){return typeof Mars!=='undefined'&&Mars.here();},
    _bump:function(h,a,b,soft){var x=Math.min((h-a)/soft,(b-h)/soft);x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);},
    // Le temps qu'il doit faire à cette heure
    plan:function(){
        var h=this.getHour(),k=this.dayKind(),t={},B=this._bump,wet=Math.max(B(h,2.4,4.7,.7),B(h,14.4,16.7,.7)),fall=Math.max(B(h,3,4,.35),B(h,15,16,.35));
        t.cover=Math.max(.16+.42*this._drift(h,11,k.d),wet);
        t.wind=.12+.4*this._drift(h*1.7,13,k.d)+(k.windy?.32:0)+.25*wet;
        t.rain=k.snow?0:fall;t.storm=k.storm&&!k.snow?B(h,3,4,.2)+B(h,15,16,.2):0;
        t.snow=k.snow?Math.max(B(h,1.5,5.5,1),B(h,13.5,18,1),.75*B(this._drift(h*1.3,17,k.d),.6,1.4,.15)):0;
        if(t.snow)t.cover=Math.max(t.cover,.35+.55*t.snow);
        t.fog=(k.misty?.85:.2)*B(h,4.6,9,1.2)+.25*wet+.2*t.snow;
        t.rainbow=k.snow?0:B(h,16,18.2,.4);
        t.aurora=k.snow&&(h>21||h<3)?B((h+3)%24,0,6,1):0;
        t.ground=k.snow?1:0;t.dust=t.frost=0;
        if(this.mars()){ // ni pluie ni neige : du sable aux heures des averses, du givre à l'aube
            t.rain=t.snow=t.storm=t.rainbow=t.ground=0;t.dust=fall;t.cover=.06+.3*this._drift(h,11,k.d);
            t.wind=.14+.34*this._drift(h*1.7,13,k.d)+(k.windy?.25:0)+.6*fall;t.fog=.1+.75*fall;t.frost=.4*B(h,4.2,8.8,1.4);
            t.aurora=this._rnd(k.d,9)<.45&&(h>21||h<3)?.85*B((h+3)%24,0,6,1):0;
            if(this._forcedRain){t.dust=1.3;t.wind=1.3;t.fog=.8;t.cover=.5;}
        }else
        if(this._forcedRain){t.rain=1.4;t.snow=0;t.cover=1;t.wind=1.25;t.storm=1;t.fog=.3;t.rainbow=0;}
        if(this.force)for(var q in this.force)t[q]=this.force[q];
        return t;
    },
    // Fait avancer le climat ; dt en secondes
    tick:function(dt){
        var n=this.now,t=this.plan(),q=['cover','rain','snow','wind','fog','storm','rainbow','aurora','dust'],i,e=this._settle?1:1-Math.exp(-dt*(this._forcedRain?1.6:.55));
        for(i=0;i<q.length;i++)n[q[i]]+=(t[q[i]]-n[q[i]])*e;
        n.season=this.season();
        // le sol se mouille vite et sèche lentement ; la neige s'accumule puis fond
        var wet=Math.min(1,n.rain*1.6);n.wet+=(wet-n.wet)*(this._settle?1:1-Math.exp(-dt*(wet>n.wet?.35:.035)));
        var white=Math.min(1,t.frost||(t.ground?.62+.38*n.snow:n.snow));n.snowed+=(white-n.snowed)*(this._settle?1:1-Math.exp(-dt*(white>n.snowed?.09:.05)));
        // rafales
        this._t=(this._t||0)+dt;var T=this._t,g=.55+.3*Math.sin(T*.61)+.25*Math.sin(T*1.37+1)+.12*Math.sin(T*3.1);
        n.gust=n.wind*Math.max(.15,g);n.blow+=dt*(.012+.075*n.gust);
        // éclairs : deux battements espacés, sans jamais blanchir tout l'écran
        n.flash*=Math.exp(-dt*9);
        if(n.storm>.4){
            this._bolt=(this._bolt===undefined?2:this._bolt)-dt;
            if(this._bolt<=0){this._bolt=(this._forcedRain?1.6:3.5)+Math.random()*(this._forcedRain?3:7);this._beats=2;this._beat=0;n.boltX=.12+.76*Math.random();if(typeof Ambiance!=='undefined')Ambiance.bolt(n.boltX);if(typeof Renderer!=='undefined'&&Renderer.thunder)Renderer.thunder();}
            if(this._beats>0){this._beat-=dt;if(this._beat<=0){n.flash=this._beats>1?.42:.8;this._beats--;this._beat=.16+Math.random()*.1;}}
        }
        this._shine(this._settle?1:1-Math.exp(-dt*.8));
        if(this._settle)this.jumped=true; // l'heure a sauté : js/world.js n'adoucit pas le passage
        this._settle=false;
    },

    // ═══ LUMIÈRE — couleurs par heure : ciel (haut, milieu, horizon), teinte du paysage, soleil, ambiance, sol, contre-jour ═══
    HUES:[
        [0,[7,11,34],[17,29,70],[42,62,112],[.30,.38,.66],[.30,.38,.60],[.27,.33,.52],[.16,.20,.30],[.42,.56,.95]],
        [4.4,[8,13,38],[20,32,76],[46,66,118],[.31,.39,.66],[.30,.38,.60],[.28,.34,.53],[.17,.21,.31],[.42,.56,.95]],
        [5.5,[26,36,90],[92,82,138],[232,146,126],[.62,.56,.72],[.42,.36,.42],[.44,.42,.56],[.30,.28,.34],[.95,.62,.60]],
        [6.6,[58,98,180],[158,168,206],[255,200,146],[.98,.84,.76],[.80,.56,.38],[.56,.56,.64],[.44,.40,.34],[1.1,.76,.5]],
        [8.2,[44,124,216],[118,188,242],[214,236,246],[1,.98,.93],[.70,.64,.54],[.64,.67,.72],[.50,.51,.42],[.6,.6,.5]],
        [12,[28,112,216],[92,178,244],[196,232,250],[1,1,1],[.66,.64,.58],[.68,.71,.76],[.53,.55,.44],[.52,.56,.52]],
        [16.2,[38,114,210],[116,180,234],[226,232,226],[1.02,.99,.92],[.72,.64,.50],[.64,.66,.70],[.52,.51,.40],[.7,.62,.44]],
        [18.2,[60,98,184],[190,164,178],[255,204,122],[1.06,.9,.7],[.94,.62,.34],[.56,.52,.56],[.48,.40,.30],[1.2,.76,.38]],
        [19.4,[46,46,116],[176,86,118],[255,136,72],[.94,.66,.58],[.96,.50,.24],[.46,.40,.50],[.38,.29,.27],[1.3,.62,.3]],
        [20.4,[20,24,74],[72,56,116],[196,98,102],[.54,.47,.66],[.44,.34,.42],[.36,.34,.50],[.25,.22,.30],[.8,.5,.6]],
        [21.4,[8,13,40],[20,32,78],[48,64,118],[.32,.39,.66],[.31,.38,.60],[.28,.34,.53],[.17,.21,.31],[.42,.56,.95]],
        [24,[7,11,34],[17,29,70],[42,62,112],[.30,.38,.66],[.30,.38,.60],[.27,.33,.52],[.16,.20,.30],[.42,.56,.95]]
    ],
    HUES_MARS:[
        [0,[8,6,22],[24,16,44],[64,38,66],[.44,.33,.55],[.34,.36,.56],[.31,.28,.46],[.26,.17,.24],[.5,.5,.9]],
        [4.4,[9,7,26],[28,20,52],[72,46,74],[.45,.34,.55],[.34,.36,.56],[.32,.29,.47],[.27,.18,.24],[.5,.5,.9]],
        [5.6,[34,28,62],[84,74,116],[136,156,196],[.68,.52,.62],[.36,.44,.6],[.42,.40,.54],[.38,.26,.28],[.6,.8,1.1]],
        [6.8,[84,66,94],[150,122,134],[186,192,206],[.94,.80,.78],[.62,.66,.72],[.56,.52,.56],[.52,.36,.30],[.7,.86,1.1]],
        [8.6,[122,88,104],[206,146,118],[252,212,170],[1.02,.96,.92],[.74,.62,.50],[.68,.60,.58],[.62,.42,.30],[.9,.62,.42]],
        [12,[132,92,104],[218,154,118],[255,220,176],[1.04,1,.98],[.72,.62,.52],[.72,.64,.62],[.66,.44,.32],[.8,.56,.40]],
        [16.4,[124,84,100],[212,142,112],[254,206,156],[1.06,.96,.88],[.78,.62,.46],[.66,.58,.58],[.62,.42,.30],[1,.66,.42]],
        [18.2,[84,62,92],[158,122,130],[196,186,190],[1,.82,.76],[.66,.64,.66],[.56,.52,.58],[.52,.36,.30],[.7,.84,1.1]],
        [19.4,[36,30,68],[82,84,132],[134,176,222],[.76,.60,.70],[.38,.50,.72],[.44,.43,.58],[.38,.27,.30],[.55,.85,1.3]],
        [20.4,[16,13,40],[44,38,78],[88,86,130],[.54,.42,.62],[.34,.38,.56],[.35,.32,.50],[.30,.20,.27],[.5,.6,1]],
        [21.6,[8,6,24],[26,18,48],[66,42,72],[.45,.34,.56],[.34,.36,.56],[.32,.29,.47],[.26,.17,.24],[.5,.5,.9]],
        [24,[8,6,22],[24,16,44],[64,38,66],[.44,.33,.55],[.34,.36,.56],[.31,.28,.46],[.26,.17,.24],[.5,.5,.9]]
    ],
    light:{},
    _hues:function(h){
        var H=this.mars()?this.HUES_MARS:this.HUES,i=1;while(i<H.length-1&&H[i][0]<h)i++;
        var a=H[i-1],b=H[i],f=Math.max(0,Math.min(1,(h-a[0])/(b[0]-a[0]))),out=[],j,c;f=f*f*(3-2*f);
        for(j=1;j<9;j++){out[j]=[];for(c=0;c<3;c++)out[j][c]=(a[j][c]+(b[j][c]-a[j][c])*f)/(j<4?255:1);}
        return out;
    },
    // Lumière complète du moment, soleil et lune compris (x : -1 à gauche, 1 à droite ; up : 0 à l'horizon, 1 au plus haut)
    _shine:function(soft){
        var h=this.getHour(),n=this.now,c=this._hues(h),L=this.light,gray=Math.min(1,Math.max(0,(n.cover-.45)/.55)),dim=1-.3*gray-.16*Math.min(1,n.rain),i;
        function mix(a,b,f){return [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f];}
        function sc(a,f){return [a[0]*f,a[1]*f,a[2]*f];}
        function lum(a){return a[0]*.3+a[1]*.59+a[2]*.11;}
        // sous les nuages, tout se rapproche d'un gris bleuté
        function dull(a,f,t){var l=lum(a);return mix(a,[l*t[0],l*t[1],l*t[2]],f);}
        L.zenith=sc(dull(c[1],gray*.85,[.92,1,1.14]),1-.18*gray);L.middle=sc(dull(c[2],gray*.85,[.94,1,1.09]),1-.2*gray);L.horizon=sc(dull(c[3],gray*.7,[.97,1,1.05]),1-.16*gray);
        L.land=sc(dull(c[4],gray*.45,[.93,1,1.08]),dim);
        var day=h>=6&&h<20,p=day?(h-6)/14:((h-20+24)%24)/10,up=Math.sin(p*Math.PI),x=p*2-1;
        L.day=day;L.p=p;L.x=x;L.up=up;L.seen=Math.min(1,up*7);
        L.night=h>=20.2||h<5.2?1:(h>=19?(h-19)/1.2:(h<6.4?1-(h-5.2)/1.2:0));
        var direct=(1-.72*gray)*(.35+.65*Math.min(1,up*4)),d=[x*.8,-(.3+.5*up),.6],q=Math.sqrt(d[0]*d[0]+d[1]*d[1]+d[2]*d[2]);
        d=[d[0]/q,d[1]/q,d[2]/q];L.dir=L.dir?mix(L.dir,d,soft):d; // passe en douceur du soleil à la lune
        var lift=1.1+.26*L.night; // les personnages ressortent un peu du décor, surtout la nuit
        L.sun=sc(mix(c[5],sc([.95,1,1.08],lum(c[5])),gray*.6),direct*lift);
        L.sky=sc(dull(c[6],gray*.6,[.95,1,1.08]),(1+.08*gray)*lift);L.ground=mix(sc(c[7],1-.1*gray),sc(L.sky,.92),n.snowed*.8);L.rim=sc(c[8],1-.45*gray);
        // au crépuscule, le ciel éclaire encore un peu quand ni le soleil ni la lune ne sont là
        L.wet=Math.min(1,n.rain*1.8);L.snow=Math.min(1,Math.max(0,n.snow*1.15));L.flash=n.flash;L.wind=n.gust;
        L.shade=[-x*(.35+.95*(1-up)),.2+.12*up,(day?.36:.2)*(1-.88*gray)*Math.min(1,up*5)];
        L.sunC=c[5];L.rimC=c[8];L.gray=gray;
        L.phase=Math.PI*.8*(((this._day0+this.gameDay()+(h>=12?1:0))%9)/4-1); // la lune croît puis décroît en neuf nuits, sans changer à minuit
        if(typeof Puppet!=='undefined'&&Puppet.setLight)Puppet.setLight(L);
    },

    getBri:function(){var h=this.getHour();if(h>=8&&h<18)return 1;if(h>=22||h<4)return 0;if(h>=4&&h<8)return(h-4)/4;if(h>=18&&h<22)return 1-(h-18)/4;return .5;},
    getSkyBrightness:function(){return this.getBri();},

    _applySky:function(){
        if(typeof World!=='undefined'&&World.shown)return;
        var sky=document.getElementById('layer-sky');if(!sky)return;
        var c=this.getSkyColors();
        sky.style.background='linear-gradient(180deg,'+c.top+' 0%,'+c.bottom+' 100%)';
        var ov=document.getElementById('scene-overlay');
        if(ov)ov.style.background='rgba(5,5,30,'+((1-this.getBri())*.3)+')';
    },

    // Renvoie les couleurs RGB du ciel pour l'heure courante (réutilisé par l'enclos)
    getSkyColors:function(){
        var h=this.getHour(),t,r1,g1,b1,r2,g2,b2;
        if(this.mars()){t=this._hues(h);t=[t[1],t[3]].map(function(c){return c.map(function(v){return Math.round(v*255);});});return {top:'rgb('+t[0]+')',bottom:'rgb('+t[1]+')',topRGB:t[0],bottomRGB:t[1]};}
        if(h>=8&&h<17){r1=74;g1=144;b1=208;r2=135;g2=206;b2=235;}
        else if(h>=17&&h<19){t=(h-17)/2;r1=74-48*t|0;g1=144-112*t|0;b1=208-144*t|0;r2=135+97*t|0;g2=206-74*t|0;b2=235-143*t|0;}
        else if(h>=19&&h<21){t=(h-19)/2;r1=26-16*t|0;g1=32-16*t|0;b1=64-32*t|0;r2=232-206*t|0;g2=132-100*t|0;b2=92-28*t|0;}
        else if(h>=21||h<4){r1=6;g1=8;b1=16;r2=10;g2=22;b2=40;}
        else if(h>=4&&h<6){t=(h-4)/2;r1=6+20*t|0;g1=8+24*t|0;b1=16+64*t|0;r2=10+202*t|0;g2=22+106*t|0;b2=40+56*t|0;}
        else{t=(h-6)/2;r1=26+48*t|0;g1=32+112*t|0;b1=80+128*t|0;r2=212-77*t|0;g2=128+78*t|0;b2=96+139*t|0;}
        return {top:'rgb('+r1+','+g1+','+b1+')',bottom:'rgb('+r2+','+g2+','+b2+')',topRGB:[r1,g1,b1],bottomRGB:[r2,g2,b2]};
    },
    // Couleur du dégradé du ciel principal à une fraction verticale (0 = haut, 1 = bas)
    // Permet à l'enclos d'utiliser EXACTEMENT la même pente de dégradé.
    skyColorAt:function(frac){
        var c=this.getSkyColors();
        frac=Math.max(0,Math.min(1,frac));
        var r=Math.round(c.topRGB[0]+(c.bottomRGB[0]-c.topRGB[0])*frac);
        var g=Math.round(c.topRGB[1]+(c.bottomRGB[1]-c.topRGB[1])*frac);
        var b=Math.round(c.topRGB[2]+(c.bottomRGB[2]-c.topRGB[2])*frac);
        return 'rgb('+r+','+g+','+b+')';
    },

    _moveCelestial:function(){
        var h=this.getHour();
        var scene=document.querySelector('.scene');
        if(!scene||!this._sunEl||!this._moonEl)return;
        var sw=scene.offsetWidth||400, sh=scene.offsetHeight||600;

        // SUN: arc from left to right 6h-20h
        if(h>=6&&h<20){
            var p=(h-6)/14;
            var sx=p*(sw-90)+10;
            var sy=sh*.02+(1-Math.sin(p*Math.PI))*sh*.10;
            var al=Math.min(1,Math.min((h-6)/1.5,(20-h)/1.5));
            this._sunEl.style.left=sx+'px';
            this._sunEl.style.top=sy+'px';
            this._sunEl.style.opacity=al;
        }else{this._sunEl.style.opacity='0';}

        // MOON: arc 20h-6h
        if(h>=20||h<6){
            var nh=h>=20?h-20:h+4,p2=nh/10;
            var mx=p2*(sw-65)+8;
            var my=sh*.02+(1-Math.sin(p2*Math.PI))*sh*.08;
            var ma=Math.min(1,Math.min(nh,10-nh));
            this._moonEl.style.opacity=ma;
            this._moonEl.style.left=mx+'px';
            this._moonEl.style.top=my+'px';
            this._moonEl.style.opacity=ma;
        }else{this._moonEl.style.opacity='0';}
    },

    _cloudSVG:function(dark){
        var fill=dark?'%23aab0bd':'%23ffffff';
        var fill2=dark?'%239aa0ad':'%23f2f5fb';
        return 'data:image/svg+xml;utf8,'+
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 90">'+
        '<g fill="'+fill+'">'+
        '<ellipse cx="55" cy="58" rx="48" ry="30"/>'+
        '<ellipse cx="105" cy="42" rx="56" ry="38"/>'+
        '<ellipse cx="150" cy="56" rx="46" ry="30"/>'+
        '<ellipse cx="100" cy="62" rx="80" ry="26"/>'+
        '</g>'+
        '<g fill="'+fill2+'" opacity="0.6">'+
        '<ellipse cx="95" cy="40" rx="44" ry="26"/>'+
        '</g>'+
        '</svg>';
    },
    _initClouds:function(){
        var self=this;
        var container=document.getElementById('layer-clouds');if(!container)return;
        container.innerHTML='';
        this._cloudEls=[];
        var scene=document.querySelector('.scene');
        var sw=scene?scene.offsetWidth:400;
        for(var i=0;i<6;i++){
            var el=document.createElement('div');
            el.className='cloud-el';
            var w=90+Math.random()*110;
            var h=w*0.38;
            el.style.cssText='width:'+w+'px;height:'+(w*0.45)+'px;top:'+(-4+Math.random()*32)+'px;left:'+(Math.random()*sw)+'px;background:url(\''+self._cloudSVG(false)+'\') center/contain no-repeat;opacity:'+(0.78+Math.random()*0.18)+';filter:drop-shadow(0 4px 6px rgba(0,0,0,.06));';
            container.appendChild(el);
            this._cloudEls.push({el:el,x:parseFloat(el.style.left),s:0.12+Math.random()*0.35,w:w,baseOp:el.style.opacity||'0.85'});
        }
        // Animate clouds
        setInterval(function(){
            var sw2=scene?scene.offsetWidth:400;
            var raining=self._isRaining();
            for(var j=0;j<self._cloudEls.length;j++){
                var cl=self._cloudEls[j];
                cl.x+=cl.s*(raining?1.8:1);if(cl.x>sw2+cl.w+20)cl.x=-(cl.w+20);
                cl.el.style.left=cl.x+'px';
                // Darken clouds when raining
                if(raining){cl.el.style.filter='brightness(0.55) saturate(0.7)';cl.el.style.opacity='0.95';}
                else{cl.el.style.filter='';cl.el.style.opacity=cl.baseOp||'0.85';}
            }
            // Extra rain clouds
            if(raining&&self._cloudEls.length<10){self._addRainCloud(sw2);}
            else if(!raining&&self._cloudEls.length>6){
                var extra=self._cloudEls.pop();if(extra&&extra.el)extra.el.remove();
            }
        },50);
    },

    launchRocket:function(){
        var scene=document.querySelector('.scene');if(!scene)return;
        if(typeof World!=='undefined'&&World.on){World.launch();return;}
        var r=document.createElement('div');
        r.textContent='🚀';
        r.style.cssText='position:absolute;left:50%;bottom:35%;font-size:34px;z-index:8;pointer-events:none;transform:translateX(-50%) rotate(-45deg)';
        scene.appendChild(r);
        // Trail
        if(r.animate){
            r.animate([
                {bottom:'35%',opacity:1,transform:'translateX(-50%) rotate(-45deg) scale(1)'},
                {bottom:'105%',opacity:0,transform:'translateX(20%) rotate(-45deg) scale(.5)'}
            ],{duration:2500,easing:'ease-in',fill:'forwards'}).onfinish=function(){r.remove();};
        }else{setTimeout(function(){r.remove();},2500);}
    },
    _checkRocketLaunch:function(){
        var l=(typeof App!=='undefined'&&App.pet)?App.pet.housingLevel||0:0;
        var ho=(typeof Engine!=='undefined'&&Engine.HOUSING)?Engine.HOUSING[l]:null;
        if(!ho||ho.bg!=='spacex'||this.mars()||Mars.busy())return; // sur Mars, elle reste posée près de lui
        var gameHour=this.getHour();
        var gameMin=Math.floor((this.startHour*60+(Date.now()-this.startTime)/this.HOUR_MS*60));
        // Launch every 10 game-minutes
        var slot=Math.floor(gameMin/(typeof World!=='undefined'&&World.on?30:10)); // le vrai décollage dure plus longtemps
        if(this._lastRocketSlot===undefined)this._lastRocketSlot=slot;
        if(slot>this._lastRocketSlot){this._lastRocketSlot=slot;this.launchRocket();}
    },
    updateBuilding:function(){
        var d=this.getBri()>.45;
        var l=(typeof App!=='undefined'&&App.pet)?App.pet.housingLevel||0:0;
        var ho=(typeof Engine!=='undefined'&&Engine.HOUSING)?Engine.HOUSING[l]||Engine.HOUSING[0]:{bg:'poulailler'};
        var src='assets/backgrounds/'+ho.bg+'_jour.png';
        // Per-building vertical position from bottom
        var vPos={poulailler:25,bois:25,brique:10,chateau:15,palace:20,spacex:18}[ho.bg]||25;
        var el=document.getElementById('layer-building');
        if(el){el.style.bottom=vPos+'%';
            // Night: dim the building + warm doorway glow
            if(!d){el.style.filter='brightness(0.66) saturate(0.92)';}
            else{el.style.filter='none';}
        }
        if(this.lastBuildingState!==src){this.lastBuildingState=src;
            if(el)el.innerHTML='<img src="'+src+'">';
            if(typeof World!=='undefined')World.building(el&&el.firstChild,ho.bg);}
    },
    updateClock:function(){
        var h=this.getHour(),hh=Math.floor(h),mm=Math.floor((h-hh)*60);
        var el=document.getElementById('hud-clock');
        if(el)el.textContent=(h>=7&&h<21?'☀️':'🌙')+' '+String(hh).padStart(2,'0')+':'+String(mm).padStart(2,'0');
    },

    // Canvas only used for rain now
    _addRainCloud:function(sw){
        var container=document.getElementById('layer-clouds');if(!container)return;
        var el=document.createElement('div');el.className='cloud-el';
        var w=110+Math.random()*90,h=w*0.4;
        el.style.cssText='width:'+w+'px;height:'+(w*0.45)+'px;top:'+(-4+Math.random()*30)+'px;left:'+(Math.random()*sw)+'px;background:url(\''+this._cloudSVG(true)+'\') center/contain no-repeat;opacity:0.92;';
        container.appendChild(el);
        this._cloudEls.push({el:el,x:parseFloat(el.style.left),s:0.18+Math.random()*0.4,w:w,baseOp:'0.85'});
    },
    _forceRain:function(on){this._forcedRain=on;},
    _isRaining:function(){
        if(this._forcedRain)return true;
        if(this.mars())return false;
        if(typeof World!=='undefined'&&World.on&&this.dayKind().snow)return false;
        var h=this.getHour();
        for(var j=0;j<this.SCHEDULE.rain.length;j++){
            if(h>=this.SCHEDULE.rain[j][0]&&h<this.SCHEDULE.rain[j][1])return true;
        }
        return false;
    },
    isSnowing:function(){return typeof World!=='undefined'&&World.on&&this.now.snow>.3;},
    // Tempête de sable (sur Mars, aux heures des averses)
    isDusty:function(){var h=this.getHour();return this.mars()&&(!!this._forcedRain||this.SCHEDULE.rain.some(function(r){return h>=r[0]&&h<r[1];}));},
    _suspend:function(){this._suspended=true;},
    _resume:function(){if(this._suspended){this._suspended=false;if(this.ctx&&!this._looping){this._looping=true;var s=this;requestAnimationFrame(function(){s._loop();});}}},
    _loop:function(){
        if(!this.ctx){this._looping=false;return;}
        // En arrière-plan : on stoppe la boucle (reprise via _resume)
        if(this._suspended){this._looping=false;return;}
        this._looping=true;
        if(typeof App!=='undefined'&&App.paused){var s=this;requestAnimationFrame(function(){s._loop();});return;}
        var ctx=this.ctx,cw=this.canvas.width,ch=this.canvas.height,h=this.getHour();
        ctx.clearRect(0,0,cw,ch);
        if(typeof World!=='undefined'&&World.shown){var w=this;setTimeout(function(){w._loop();},500);return;}
        var inten=0;
        for(var j=0;j<this.SCHEDULE.rain.length;j++){
            var rs=this.SCHEDULE.rain[j][0],re=this.SCHEDULE.rain[j][1];
            if(h>=rs&&h<re){var mid=(rs+re)/2;inten=h<mid?(h-rs)/(mid-rs):1-(h-mid)/(re-mid);}
        }
        // Pluie forcée (tempête) : pluie TRÈS forte
        if(this._forcedRain)inten=1.4;
        var tgt=Math.floor(inten*200);
        while(this.raindrops.length<tgt)this.raindrops.push({x:Math.random()*cw,y:Math.random()*-ch,s:5+Math.random()*8,l:10+Math.random()*18});
        while(this.raindrops.length>tgt)this.raindrops.pop();
        if(this.raindrops.length){
            var heavy=this._forcedRain;
            ctx.strokeStyle=heavy?'rgba(180,210,240,.8)':'rgba(160,196,232,.65)';ctx.lineWidth=heavy?2.2:1.5;
            for(var k=0;k<this.raindrops.length;k++){
                var d=this.raindrops[k];d.y+=d.s*(heavy?1.5:1);d.x-=(heavy?3:1.5);
                if(d.y>ch){d.y=-30;d.x=Math.random()*cw;}
                ctx.beginPath();ctx.moveTo(d.x,d.y);ctx.lineTo(d.x-(heavy?4:2),d.y+d.l*(heavy?1.4:1));ctx.stroke();
            }
        }
        var self=this;requestAnimationFrame(function(){self._loop();});
    }
};

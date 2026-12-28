// ═══════════════════════════════════════════════════════════
// GARDEN — le jardin de Francis : ce qu'on achète avec les pièces et qui vit dans le décor.
//
// Un canvas entre la maison et Francis : les objets (js/art.js) y prennent la lumière du moment, leur ombre
// portée et la neige, et suivent le vent. Chacun a son effet : plus de trouvailles (js/finds.js), prévision du
// temps, renards tenus à distance, vœu quotidien. Le jardin appartient à la partie en cours (pet.garden).
// Garden.tick(dt) est appelé à chaque image par js/app.js.
// ═══════════════════════════════════════════════════════════
var Garden=(function(){
    // x : milieu, b : pied (en % de la scène), w : largeur en pixels sur un téléphone de 393 de large
    var ITEMS=[
        {id:'parterre',cost:150,x:86,b:13.5,w:100},
        {id:'lanterne',cost:300,x:27,b:21,w:40},
        {id:'moulin',cost:600,x:9.5,b:29.5,w:52},
        {id:'epouvantail',cost:1200,x:91,b:28.5,w:52},
        {id:'nichoir',cost:2000,x:77.5,b:24,w:38},
        {id:'puits',cost:3000,x:13.5,b:14,w:72}
    ];
    var FLOWERS=[['lavande',-41,-23,20],['tournesol',-29,-26,27],['tulipe',-17,-21,21],['marguerite',-6,-25,20],['lavande',4,-22,21],['tulipe',14,-26,22],['tournesol',26,-23,24],['marguerite',37,-24,20],['tulipe',-34,-15,18],['marguerite',22,-15,17]]; // image, x, y du pied, largeur (% du parterre)
    var WISHES=[[60,40],[120,30],[250,22],[800,8]]; // pièces, chances sur 100
    var cv=null,x=null,top=-1,W=0,H=0,D=1,S=1,t=0,acc=0,lag=.016,down=0,cache={},key='',tint='#fff',snowed=0,idle=false,seen=0,blank=true,sails=0,pops={},toss=null,sparks=[],bird={t:4,on:0},TAU=Math.PI*2;
    function clamp(v,a,b){return v<a?a:(v>b?b:v);}
    function rnd(a,b){return a+Math.random()*(b-a);}
    function pet(){return typeof App!=='undefined'&&App.pet;}
    function has(id){var p=pet();return !!(p&&p.garden&&p.garden[id]);}
    function item(id){for(var i=0;i<ITEMS.length;i++)if(ITEMS[i].id===id)return ITEMS[i];return null;}
    function alive(){return typeof World!=='undefined'&&World.shown;}
    function dark(){return alive()?Weather.light.night||0:clamp((.62-Weather.getBri())/.4,0,1);} // sans WebGL : d'après l'heure
    // Francis est-il libre de ses mouvements (ni soin, ni événement, ni sieste) ?
    // Le canvas ne couvre que le bas de la scène, sauf quand quelque chose vole plus haut ; masqué s'il n'a rien à montrer
    function fit(tall){
        var y=tall?0:Math.max(0,Math.floor(H*.705-104*S));if(y===top)return;
        top=y;cv.style.top=y+'px';cv.style.height=H-y+'px';cv.width=Math.round(W*D);cv.height=Math.round((H-y)*D);
    }
    function free(panel){var r=Renderer,p=pet();return !!p&&!p.estMort&&!p.isSleeping&&!r._asleep&&!r._actionLock&&!r._calinLock&&!r._showerLock&&!r._studyLock&&!r._eventMood&&!r._chantalActive&&(panel===true||!idle);}

    // ── Images à la bonne taille, éclairées comme le paysage ──
    function layer(w,h){var c=document.createElement('canvas');c.width=w;c.height=h;return c;}
    function sprite(name,w,bright){
        var img=Art.image(name);if(!img||!img.complete||!img.naturalWidth)return null;
        var s=Art.size(name),pw=Math.max(2,Math.round(w*D)),ph=Math.max(2,Math.round(pw*s[1]/s[0])),id=name+pw+(bright||''),c=cache[id];
        if(!c){
            c=cache[id]={raw:layer(pw,ph),lit:layer(pw,ph),dark:layer(pw,ph),key:''};
            c.raw.getContext('2d').drawImage(img,0,0,pw,ph);
            var d=c.dark.getContext('2d');d.drawImage(c.raw,0,0);d.globalCompositeOperation='source-in';d.fillStyle='#0b1626';d.fillRect(0,0,pw,ph);
        }
        if(c.key!==key){
            c.key=key;var g=c.lit.getContext('2d');g.globalCompositeOperation='source-over';g.globalAlpha=1;g.clearRect(0,0,pw,ph);g.drawImage(c.raw,0,0);
            if(snowed>.05&&!bright){ // la neige coiffe tout ce qui regarde le ciel
                var k=layer(pw,ph),q=k.getContext('2d');q.drawImage(c.raw,0,0);q.globalCompositeOperation='source-in';q.fillStyle='#f4f9ff';q.fillRect(0,0,pw,ph);
                q.globalCompositeOperation='destination-out';q.drawImage(c.raw,0,Math.max(2,ph*.055)*(.5+snowed));g.globalAlpha=Math.min(1,snowed*1.2);g.drawImage(k,0,0);g.globalAlpha=1;
            }
            g.globalCompositeOperation='multiply';g.fillStyle=bright?'rgb('+tint.up.join(',')+')':'rgb('+tint.land.join(',')+')';g.fillRect(0,0,pw,ph);
            g.globalCompositeOperation='destination-in';g.drawImage(c.raw,0,0);
        }
        return c;
    }
    function light(){
        var l=Weather.light,a=l.land||[1,1,1],n=dark(),f=1.06+.12*n+1.2*(Weather.now.flash||0);
        function rgb(k,m){return a.map(function(v){return Math.round(255*clamp(v*k+m,0,1));});}
        tint={land:rgb(f,0),up:rgb(f,.3*n)};
        snowed=alive()?Math.round(clamp(Weather.now.snowed||0,0,1)*8)/8:0;
        key=tint.land.map(function(v){return v>>2;}).join()+'/'+snowed;
    }
    // Pose une image : px,py = milieu du pied ; o : rot, sx, sy, alpha, shade (ombre portée), bright (reste lisible la nuit)
    function put(name,px,py,w,o){
        o=o||{};var c=sprite(name,w,o.bright?'+':'');if(!c)return;
        var s=Art.size(name),h=w*s[1]/s[0],sh=Weather.light.shade,a=o.alpha===undefined?1:o.alpha;
        if(o.shade&&sh&&sh[2]>.03){
            x.save();x.translate(px,py-h*.015);x.globalAlpha=a*Math.min(.42,sh[2]*o.shade);x.transform(1,0,-sh[0],-sh[1],0,0);if(o.rot)x.rotate(o.rot);x.drawImage(c.dark,-w/2*(o.sx||1),-h*(o.sy||1),w*(o.sx||1),h*(o.sy||1));x.restore();
        }
        x.save();x.globalAlpha=a;x.translate(px,py);if(o.rot)x.rotate(o.rot);if(o.sx!==undefined)x.scale(o.sx,o.sy===undefined?1:o.sy);
        x.drawImage(c.lit,-w/2,o.mid?-h/2:-h,w,h);x.restore();
    }
    function glow(px,py,r,c,a){
        if(a<=.01)return;var g=x.createRadialGradient(px,py,0,px,py,r);g.addColorStop(0,'rgba('+c+','+a+')');g.addColorStop(.35,'rgba('+c+','+a*.42+')');g.addColorStop(1,'rgba('+c+',0)');
        x.globalCompositeOperation='lighter';x.fillStyle=g;x.fillRect(px-r,py-r,r*2,r*2);x.globalCompositeOperation='source-over';
    }
    function spark(px,py,n,v,c){for(var i=0;i<n;i++){var a=rnd(0,TAU),q=rnd(.35,1)*v;sparks.push({x:px,y:py,vx:Math.cos(a)*q,vy:Math.sin(a)*q-v*.5,t:0,d:rnd(.5,1.1),r:rnd(1.6,3.6),c:c||'255,226,120'});}}
    function twinkles(dt){
        for(var i=sparks.length-1;i>=0;i--){
            var p=sparks[i];p.t+=dt/p.d;if(p.t>=1){sparks.splice(i,1);continue;}p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=150*dt;
            var r=p.r*(1-p.t*.6);x.globalAlpha=1-p.t*p.t;x.fillStyle='rgb('+p.c+')';x.beginPath();for(var k=0;k<8;k++){var a=k*TAU/8+p.t*2,q=k%2?r*.42:r*1.5;x[k?'lineTo':'moveTo'](p.x+Math.cos(a)*q,p.y+Math.sin(a)*q);}x.fill();
        }
        x.globalAlpha=1;
    }

    // ── Les objets ──
    function place(it){var w=it.w*S;return {x:it.x/100*W,y:H*(1-it.b/100),w:w,h:w*Art.size(it.id)[1]/Art.size(it.id)[0]};}
    function draw(it,dt){
        var p=place(it),n=Weather.now,l=Weather.light,gust=n.gust||.2,night=dark(),sx=1,sy=1,i,f;
        if(pops[it.id]!==undefined){ // vient d'être acheté : il surgit du sol
            var q=pops[it.id]+=dt*1.5;if(q>=1)delete pops[it.id];else{sy=q<0?0:1-Math.cos(q*7.5)*Math.exp(-q*4.2);sx=q<0?0:2-sy;if(sy<=.01)return;sx=clamp(sx,.6,1.4);}
        }
        // ombre douce au pied
        x.fillStyle='rgba(8,22,14,'+(.26*(1-.4*night))+')';x.beginPath();x.ellipse(p.x,p.y-1,p.w*(it.id==='parterre'?.49:(it.id==='puits'?.42:.26))*sx,p.w*(it.id==='parterre'?.07:.075),0,0,TAU);x.fill();
        if(it.id==='parterre'){
            put('parterre',p.x,p.y,p.w,{sx:sx,sy:sy});
            for(i=0;i<FLOWERS.length;i++){f=FLOWERS[i];put(f[0],p.x+f[1]/100*p.w,p.y+f[2]/100*p.w*.62,f[3]/100*p.w,{rot:Math.sin(t*(1.3+(i%3)*.17)+i*1.9)*(.035+.05*gust)-.13*gust,sx:sx,sy:sy,shade:.7});}
            if(Weather.mars()&&sy===1)bubble(p,p.w*.55,p.w*.5);return;
        }
        if(it.id==='epouvantail'){put('epouvantail',p.x,p.y,p.w,{rot:Math.sin(t*1.7)*(.012+.03*gust)-.03*gust,sx:sx,sy:sy,shade:1});return;}
        put(it.id,p.x,p.y,p.w,{sx:sx,sy:sy,shade:1});
        if(it.id==='moulin'){sails-=dt*(.25+2.7*gust);put('ailes',p.x,p.y-p.h*92/130*sy,p.w*.98,{rot:sails,sx:sy,sy:sy,mid:true});}
        if(it.id==='lanterne'){
            var on=clamp((night-.3)/.5+(l.gray>.75?.35:0),0,1),lx=p.x+p.w*15/70,ly=p.y-p.h*87/140,fl=.92+.05*Math.sin(t*7.3)+.04*Math.sin(t*12.7+1);
            if(on>.02&&sy===1){glow(lx,ly,p.w*2.5,'255,178,78',.5*on*fl);glow(lx,ly,p.w*.42,'255,236,170',.95*on*fl);
                x.save();x.translate(lx-p.w*.1,p.y-1);x.scale(1,.24);glow(0,0,p.w*1.75,'255,170,70',.42*on*fl);x.restore();}
        }
        if(it.id==='nichoir'){tit(p,dt,night>.4||n.rain>.3||n.storm>.3);if(Weather.mars()&&sy===1)bubble(p,p.w*.82,p.h*1.12);}
        if(it.id==='puits'&&sy===1&&wishReady()){
            var up=Math.sin(t*2.2)*3*S,sc=1+.06*Math.sin(t*3.1);glow(p.x,p.y-p.h*1.16+up,p.w*.42,'255,220,120',.4);
            put('etoile',p.x,p.y-p.h*1.06+up,p.w*.3,{bright:true,sx:sc,sy:sc});
        }
    }
    // Sur Mars, ce qui est vivant pousse sous une bulle de verre
    function bubble(p,w,h){
        var X=p.x,Y=p.y+3*S,b=.45+.55*(1-dark()),g=x.createLinearGradient(X-w,0,X+w,0);g.addColorStop(0,'rgba(214,240,255,.34)');g.addColorStop(.25,'rgba(214,240,255,.08)');g.addColorStop(.75,'rgba(214,240,255,.05)');g.addColorStop(1,'rgba(214,240,255,.3)');
        x.beginPath();x.moveTo(X-w,Y);x.bezierCurveTo(X-w*1.02,Y-h*1.32,X+w*1.02,Y-h*1.32,X+w,Y);x.ellipse(X,Y,w,w*.13,0,0,Math.PI);x.fillStyle=g;x.fill();x.lineWidth=1.4*S;x.strokeStyle='rgba(255,255,255,'+.75*b+')';x.stroke();
        x.beginPath();x.ellipse(X,Y,w,w*.13,0,0,Math.PI);x.lineWidth=3.4*S;x.strokeStyle='rgb('+[226,222,232].map(function(v){return Math.round(v*b);})+')';x.stroke();
        x.beginPath();x.moveTo(X-w*.74,Y-h*.36);x.quadraticCurveTo(X-w*.66,Y-h*.72,X-w*.36,Y-h*.86);x.lineWidth=4*S;x.lineCap='round';x.strokeStyle='rgba(255,255,255,'+.6*b+')';x.stroke();
    }
    // Une mésange sort du nichoir, regarde le temps qu'il fait, et rentre
    function tit(p,dt,away){
        bird.t-=dt;if(away&&bird.on>0)bird.t=Math.min(bird.t,.4);
        if(bird.t<=0){bird.on=bird.on||away?0:1;bird.t=bird.on?rnd(7,13):rnd(6,15);bird.dir=Math.random()<.5?-1:1;}
        bird.k=(bird.k||0)+((bird.on?1:0)-(bird.k||0))*Math.min(1,dt*7);if(bird.k<.04)return;
        var hop=bird.on?Math.max(0,Math.sin(t*9))*(Math.sin(t*.9)>.72?3:0):0,hx=p.x,hy=p.y-p.h*92/150,px=p.x-p.w*.02,py=p.y-p.h*70/150,k=bird.k;
        put('mesange',hx+(px-hx)*k,hy+(py-hy)*k-hop*S,p.w*.44*(.35+.65*k),{alpha:clamp(k*2,0,1),sx:bird.dir*(Math.sin(t*.55)>.5?-1:1),sy:1});
    }

    // ── Prévision du moulin : les trois prochains changements de temps ──
    function forecast(){
        var W0=Weather.startTime,h0=Weather.getHour(),out=[],now=mood(),was=-1;
        function mood(){var p=Weather.plan(),h=Weather.getHour(),r=alive()?p.rain>.3:Weather._isRaining();
            return p.dust>.4?'🌪️':p.storm>.4&&r?'⛈️':(r?'🌧️':(alive()&&p.snow>.3?'❄️':(alive()&&p.rainbow>.4?'🌈':(alive()&&p.aurora>.4?'🌌':(h>=20||h<6?'🌙':'☀️')))));}
        for(var d=.25;d<24&&out.length<3;d+=.25){Weather.startTime=W0-d*Weather.HOUR_MS;var m=mood();if(m!==now&&d-was>=1){out.push(m+' '+Math.floor((h0+d)%24)+' h');was=d;now=m;}}
        Weather.startTime=W0;
        return out.join('   ');
    }

    // ── Puits à souhaits : un vœu par jour ──
    function today(){var d=new Date();return d.getFullYear()+'-'+d.getMonth()+'-'+d.getDate();}
    function wishReady(){var p=pet();return has('puits')&&p.garden.wish!==today();}
    function wish(){
        var p=pet(),at=place(item('puits')),me=Renderer.currentPetX/100*W;
        if(toss)return;
        if(!wishReady()){Renderer.toast(I18n.t('g_wish_done'));return;}
        p.garden.wish=today();
        var r=Math.random()*100,win=WISHES[0][0];for(var i=0;i<WISHES.length;i++){r-=WISHES[i][1];if(r<0){win=WISHES[i][0];break;}}
        p.coins+=win;p.experience+=10;Features.addJournal(p,I18n.t('g_wish_journal',{n:win}));Storage.save(p); // crédité tout de suite : fermer le jeu ne perd pas le vœu
        toss={t:0,x0:me,y0:H*.8,x1:at.x,y1:at.y-at.h*.33,win:win,at:at};
        if(free())Renderer._faceTo(at.x/W*100);
    }
    function tossing(dt){
        if(!toss)return;var q=toss.t+=dt*1.15,c=toss;
        if(q<1){
            var X=c.x0+(c.x1-c.x0)*q,Y=c.y0+(c.y1-c.y0)*q-Math.sin(q*Math.PI)*H*.24,w=Math.abs(Math.cos(q*16));
            x.fillStyle='#b9770c';x.beginPath();x.ellipse(X,Y,7*S*(.2+.8*w),7*S,0,0,TAU);x.fill();x.fillStyle='#ffd84a';x.beginPath();x.ellipse(X-1,Y-1,5.6*S*(.15+.85*w),5.6*S,0,0,TAU);x.fill();
        }else if(!c.done){
            c.done=true;spark(c.x1,c.y1-4,16,90,'190,226,255');spark(c.x1,c.y1-10,22,130);gain(c.x1,c.at.y-c.at.h,c.win);
            Renderer.sceneNotif(I18n.t(c.win>=800?'g_wish_big':'g_wish_ok',{n:c.win}));Renderer.update(pet());if(free())Renderer.petHappyAnimation();
        }else if(q>2)toss=null;
    }
    // « +12 » qui s'envole ; px,py dans la scène
    function gain(px,py,n){var r=api.rect(),k=r.width/W;Renderer.showCoinAt(r.left+px*k-10,r.top+py*k,n);}

    var api={
        ITEMS:ITEMS,has:has,free:free,put:put,glow:glow,spark:spark,gain:gain,forecast:forecast,wishReady:wishReady,wish:wish,
        owned:function(){var n=0;ITEMS.forEach(function(i){if(has(i.id))n++;});return n;},
        size:function(){return {W:W,H:H,S:S};},
        rect:function(){var s=document.getElementById('scene');return cv&&s&&s.getBoundingClientRect();},
        tick:function(dt){
            var sc=document.getElementById('scene');if(!sc||typeof Weather==='undefined')return;
            t+=dt;acc+=dt;seen-=dt;lag+=(dt-lag)*.03;
            if(seen<=0){ // deux fois par seconde : taille de la scène, panneau ouvert, lumière
                seen=.5;idle=!!document.querySelector('.overlay:not(.hidden),.event-overlay:not(.hidden),.birth-video-overlay:not(.hidden)');
                var w=sc.clientWidth,h=sc.clientHeight,d=Math.min(2,window.devicePixelRatio||1);
                if(!cv){cv=document.createElement('canvas');cv.id='garden';x=cv.getContext('2d');sc.insertBefore(cv,document.getElementById('pet-wrapper'));}
                if(w!==W||h!==H||d!==D){W=w;H=h;D=d;top=-1;cache={};document.body.classList.toggle('bas',H<300);}
                S=(App._isDesktop?.7:1)*clamp(H/606,.72,1.3);light();
            }
            var gone=World.shift();if(gone!==down){down=gone;cv.style.transform=gone?'translateY('+gone+'px)':'';cv.style.visibility=gone>H*.7?'hidden':'';} // en route vers Mars, il reste au sol
            if(!W||idle||Puppet.focused())return;
            Finds.live(dt);
            if(acc<(lag>.03?.075:.03))return; // appareil qui peine : le jardin s'anime deux fois moins souvent
            dt=Math.min(acc,.1);acc=0;
            var any=Finds.visible()||sparks.length||toss,i;for(i=0;i<ITEMS.length&&!any;i++)any=has(ITEMS[i].id);
            if(!any){if(!blank){cv.style.display='none';blank=true;}return;}
            if(Weather.now.flash>.05)light();
            if(blank){blank=false;cv.style.display='block';}
            fit(sparks.length||toss||Finds.flying());x.setTransform(D,0,0,D,0,-top*D);x.clearRect(0,top,W,H-top);
            ITEMS.slice().sort(function(a,b){return b.b-a.b;}).forEach(function(it){if(has(it.id))draw(it,dt);});
            Finds.draw(x,dt,W,H,S);tossing(dt);twinkles(dt);
        },
        // Un appui dans la scène : vrai s'il a servi au jardin ou à une trouvaille
        tap:function(cx,cy){
            var p=pet();if(!cv||!W||!p||p.estMort||App.paused||idle)return false;
            var r=api.rect(),k=W/r.width,X=(cx-r.left)*k,Y=(cy-r.top)*k;
            if(Finds.tap(X,Y))return true;
            var me=document.getElementById('pet-wrapper').getBoundingClientRect();if(cx>me.left&&cx<me.right&&cy>me.top&&cy<me.bottom)return false; // Francis est devant
            function on(id){if(!has(id))return false;var q=place(item(id));return Math.abs(X-q.x)<Math.max(24,q.w*.5)&&Y>q.y-q.h*1.25&&Y<q.y+6;}
            if(on('puits')){wish();return true;}
            if(on('moulin')){App.announce(I18n.t('g_forecast')+'  '+forecast(),7000);sails-=.6;return true;}
            return false;
        },
        buy:function(id){
            var p=pet(),it=item(id);if(!p||!it||has(id))return {ok:false,msg:I18n.t('g_have')};
            if(p.coins<it.cost)return {ok:false,msg:I18n.t('m_not_enough',{c:it.cost})};
            p.coins-=it.cost;if(!p.garden)p.garden={};p.garden[id]=1;pops[id]=-.35;
            Features.addJournal(p,I18n.t('g_journal',{o:I18n.t('g_'+id)}));
            return {ok:true,msg:I18n.t('g_new',{o:I18n.t('g_'+id)})};
        },
        // Panneau « Jardin »
        render:function(box,bought){
            var p=pet();box.innerHTML='<p class="shop-note">'+I18n.t('g_note')+'</p>'+ITEMS.map(function(it){
                var own=has(it.id),can=!own&&p.coins>=it.cost;
                return '<div class="housing-item shop-item'+(own?' current':(can?' can-buy':' short'))+'" data-garden="'+it.id+'"><span class="shop-art"><img src="'+Art.url(it.id)+'" alt="">'+(it.id==='moulin'?'<img class="shop-sails" src="'+Art.url('ailes')+'" alt="">':'')+(it.id==='parterre'?'<img class="shop-flower" src="'+Art.url('tournesol')+'" alt=""><img class="shop-flower two" src="'+Art.url('tulipe')+'" alt=""><img class="shop-flower three" src="'+Art.url('marguerite')+'" alt="">':'')+'</span>'+
                    '<div class="housing-info"><div class="housing-name">'+I18n.t('g_'+it.id)+'</div><div class="shop-effect">'+I18n.t('ge_'+it.id)+'</div></div><span class="shop-price">'+(own?'✓':it.cost+' 🪙')+'</span></div>';}).join('');
            box.querySelectorAll('[data-garden]').forEach(function(el){el.addEventListener('click',function(){
                var id=el.dataset.garden;if(has(id))return;
                var r=api.buy(id);if(!r.ok){Renderer.toast(r.msg);return;}
                Storage.save(p);Renderer.update(p);if(bought)bought(id,r.msg);
            });});
        },
        // Après l'achat : l'objet surgit, poussière et étincelles, Francis se tourne vers lui
        welcome:function(id){var q=place(item(id));idle=false;seen=0;setTimeout(function(){spark(q.x,q.y-q.h*.5,26,130);if(free()){Renderer._faceTo(q.x/W*100);Renderer.petHappyAnimation();}},420);}
    };
    return api;
})();

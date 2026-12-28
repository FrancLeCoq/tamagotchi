// ═══════════════════════════════════════════════════════════
// FINDS — les trouvailles : la météo, l'heure et la saison font apparaître de petits trésors dans la prairie.
//
// On touche, Francis court la chercher : pièces, et une place dans l'album. Un objet à la fois, qui repart si on
// l'ignore. Le jardin (js/garden.js) les rend plus fréquentes. L'album est gardé à part de la partie : il survit à
// Francis, seul « Reset » l'efface.
// ═══════════════════════════════════════════════════════════
var Finds=(function(){
    // w : chances relatives ; come : façon d'arriver ; when(c) : le temps qu'il faut
    var LIST=[
        {id:'coccinelle',coins:8,w:10,when:function(c){return c.day&&c.dry&&!c.white;}},
        {id:'trefle',coins:30,w:3,when:function(c){return c.day&&c.dry&&!c.white;}},
        {id:'plume',coins:15,w:7,come:'float',when:function(c){return c.day&&c.dry&&c.wind>.38;}},
        {id:'oeuf',coins:150,w:.4,shine:'255,214,90',when:function(c){return c.day;}},
        {id:'ver',coins:8,w:10,come:'dig',food:5,when:function(c){return c.wet>.3&&!c.white;}},
        {id:'escargot',coins:10,w:8,come:'crawl',when:function(c){return (c.rain>.1||c.wet>.25)&&!c.white;}},
        {id:'champignon',coins:18,w:7,when:function(c){return (c.wet>.06&&c.rain<.15||c.fog>.4)&&!c.white;}},
        {id:'goutte',coins:60,w:14,come:'float',shine:'210,190,255',when:function(c){return c.rainbow>.35;}},
        {id:'luisant',coins:10,w:10,shine:'205,255,90',when:function(c){return c.night&&c.dry&&!c.white;}},
        {id:'chouette',coins:15,w:7,come:'float',when:function(c){return c.night&&c.dry;}},
        {id:'lune',coins:25,w:4,shine:'170,195,255',when:function(c){return c.night&&c.dry&&c.clear;}},
        {id:'etoile',coins:60,w:3,come:'fall',shine:'255,220,110',when:function(c){return c.night&&c.dry&&c.clear;}},
        {id:'cerisier',coins:20,w:8,come:'float',when:function(c){return c.season==='printemps'&&c.day&&c.dry;}},
        {id:'papillon',coins:20,w:8,come:'fly',when:function(c){return c.season==='ete'&&c.day&&c.dry;}},
        {id:'gland',coins:20,w:8,when:function(c){return c.season==='automne'&&c.day&&c.dry;}},
        {id:'cristal',coins:20,w:8,come:'float',shine:'190,230,255',when:function(c){return c.season==='hiver'&&(c.snow>.2||c.white);}},
        // rien que sur Mars
        {id:'fossile',mars:1,coins:25,w:8,when:function(c){return c.day;}},
        {id:'robot',mars:1,coins:35,w:6,come:'crawl',when:function(c){return c.day&&c.dust<.3;}},
        {id:'meteorite',mars:1,coins:45,w:6,come:'fall',shine:'255,150,70',when:function(c){return c.night;}},
        {id:'rose',mars:1,coins:60,w:9,shine:'255,206,160',when:function(c){return c.dust>.3||c.frost;}}
    ];
    var ALSO={oeuf:1,lune:1,etoile:1}; // celles de la Terre qu'on trouve aussi sur Mars
    var PAGES=[{id:'soleil',icon:'☀️',bonus:200},{id:'pluie',icon:'🌧️',bonus:200},{id:'nuit',icon:'🌙',bonus:200},{id:'saisons',icon:'🍂',bonus:500},{id:'mars',icon:'🔴',bonus:1000}];
    var KEY='francis_album',FIRST=20,book=null,cur=null,wait=11,t=0,TAU=Math.PI*2,cardT=0;
    function clamp(v,a,b){return v<a?a:(v>b?b:v);}
    function rnd(a,b){return a+Math.random()*(b-a);}
    function find(id){for(var i=0;i<LIST.length;i++)if(LIST[i].id===id)return LIST[i];return null;}

    // ── Album ──
    function album(){
        if(book)return book;
        try{book=JSON.parse(localStorage.getItem(KEY));}catch(e){}
        if(!book||typeof book!=='object'||!book.n)book={n:{},p:{},fresh:[]};
        return book;
    }
    function save(){try{localStorage.setItem(KEY,JSON.stringify(album()));}catch(e){}}
    function count(){var a=album(),n=0;LIST.forEach(function(f){if(a.n[f.id])n++;});return n;}
    function badge(){var d=document.getElementById('album-dot');if(d)d.classList.toggle('hidden',!album().fresh.length);}

    // ── Le temps qu'il fait, vu par les trouvailles ──
    function sky(){
        var n=Weather.now,on=typeof World!=='undefined'&&World.shown,bri=Weather.getBri(),night=on?(Weather.light.night||0)>.5:bri<.45,rain=on?n.rain:(Weather._isRaining()?1:0);
        return {mars:Weather.mars(),dust:on?n.dust:(Weather.isDusty()?1:0),frost:on&&n.snowed>.12,day:!night,night:night,rain:rain,dry:rain<.1,wet:on?n.wet:rain,white:on&&n.snowed>.3,snow:on?n.snow:0,fog:on?n.fog:0,rainbow:on?n.rainbow:0,wind:on?n.wind:.3,clear:!on||(Weather.light.gray||0)<.5,season:Weather.season()};
    }
    // Tire une trouvaille possible maintenant ; sure (visite guidée) : jamais « rien », pas les plus rares, et posée au sol si possible
    function pick(sure){
        var c=sky(),a=album(),bag=[],sum=sure?0:3;
        LIST.forEach(function(f){if((c.mars?!f.mars&&!ALSO[f.id]:f.mars)||!f.when(c)||sure&&f.w<3)return;var w=f.w*(a.n[f.id]?1:2);bag.push([f,w]);sum+=w;});
        if(sure){var low=bag.filter(function(b){return !/float|fall|fly/.test(b[0].come);});if(low.length){bag=low;sum=0;bag.forEach(function(b){sum+=b[1];});}}
        if(!bag.length)return null;
        var r=Math.random()*sum;for(var i=0;i<bag.length;i++){r-=bag[i][1];if(r<0)return bag[i][0];}
        return sure?bag[0][0]:null;
    }
    // Attente avant la prochaine : le parterre attire le jour, la lanterne la nuit, le nichoir tout le temps
    function pause(){var k=1,night=sky().night;if(Garden.has('parterre')&&!night)k*=.5;if(Garden.has('lanterne')&&night)k*=.5;if(Garden.has('nichoir'))k*=.7;return rnd(38,70)*k;}
    function appear(f,at){
        var me=Renderer.currentPetX,x=at;if(x===undefined)do{x=rnd(17,83);}while(Math.abs(x-me)<17);
        cur={f:f,x:x,t:0,on:0,p:rnd(0,9),dir:x>me?-1:1,life:f.come==='dig'?20:rnd(24,32),called:false};
        // il l'a vue : il tourne la tête
        setTimeout(function(){if(cur&&cur.f===f&&Garden.free()&&Renderer.actor&&!Renderer.actor.busy())Renderer.actor.lookAt((x-Renderer.currentPetX)/30,.35,2.2);},900);
    }
    // Position du pied, inclinaison, échelle
    function pose(c,W,H,S){
        var q=c.t,x=c.x/100*W,g=H*.935,o={x:x,y:g,rot:0,s:1,a:1,up:0},land={float:4.2,fall:1.05,fly:1.6}[c.f.come]||.55,u=clamp(q/land,0,1),k;
        c.on=q-land;
        if(c.f.come==='float'){k=1-u;o.up=H*.6*k;o.x+=Math.sin(q*1.9+c.p)*W*.09*k;o.rot=Math.sin(q*1.9+c.p+1)*.55*k;o.a=clamp(q*2,0,1);}
        else if(c.f.come==='fall'){k=1-u;o.up=H*.95*k;o.x+=W*.34*k*c.dir;o.rot=q*9*k;if(u===1){var b=c.on*3.1;o.up=b<Math.PI?Math.sin(b)*H*.045:0;}}
        else if(c.f.come==='fly'){k=c.called?.35:1;o.up=H*(.1+.07*Math.sin(q*1.3+c.p)+.05*Math.sin(q*2.9))*k+H*.4*(1-u);o.x+=Math.sin(q*.8+c.p)*W*.07*k;o.fly=true;}
        else{o.s=u<1?1-Math.cos(u*7)*Math.exp(-u*3.6):1;if(u===0)o.s=0;}
        if(c.f.come==='dig'&&!c.called&&c.on>0){k=c.on%4.6;o.dig=k>3.5?Math.sin((k-3.5)/1.1*Math.PI):0;} // le ver plonge et ressort
        if(c.f.come==='crawl')o.x+=c.on>0&&!c.called?c.dir*-Math.min(c.on,20)*1.1*S:0;
        var left=c.life-c.on;if(left<0)o.a*=clamp(1+left/.8,0,1);else if(left<5&&!c.called)o.a*=.62+.38*Math.cos((5-left)*7);
        return o;
    }
    function take(){
        var c=cur,p=App.pet,s=Garden.size(),o=pose(c,s.W,s.H,s.S),a=album(),f=c.f,first=!a.n[f.id],n=f.coins+(first?FIRST:0),name=I18n.t('fi_'+f.id);
        cur=null;wait=pause();
        a.n[f.id]=(a.n[f.id]||0)+1;p.coins+=n;p.experience+=5;if(f.food)p.faim=Engine.cl(p.faim+f.food);
        Garden.spark(o.x,o.y-o.up-14*s.S,first?26:14,first?150:110);Garden.gain(o.x,o.y-o.up-34*s.S,n);
        fly(f.id,o,s);
        Features.trackQuest(p,'find',1);if(sky().night)Features.trackQuest(p,'night',1);
        if(first){
            a.fresh.push(f.id);Features.addJournal(p,I18n.t('fi_journal',{f:name}));card(f,n);
            var i=LIST.indexOf(f)>>2,page=PAGES[i];
            if(!a.p[page.id]&&LIST.slice(i*4,i*4+4).every(function(q){return a.n[q.id];})){
                a.p[page.id]=1;p.coins+=page.bonus;
                setTimeout(function(){Renderer.sceneNotif(I18n.t(count()===LIST.length?'fi_all':'fi_page',{p:I18n.t('fp_'+page.id),n:page.bonus}));Garden.spark(s.W/2,s.H*.4,50,240);Renderer.update(p);},3900);
            }
            Renderer.petHappyAnimation();
        }
        save();badge();Renderer.update(p);Storage.save(p);
        api.taken=true;
    }
    // La trouvaille file se ranger dans l'album
    function fly(id,o,s){
        var r=Garden.rect(),b=document.getElementById('btn-album'),i=document.createElement('img');if(!r||!b||!i.animate)return;
        var q=b.getBoundingClientRect(),h=document.body.getBoundingClientRect(),w=40*s.S,x=r.left-h.left+o.x*r.width/s.W-w/2,y=r.top-h.top+(o.y-o.up)*r.height/s.H-w,dx=q.left-h.left+q.width/2-w/2-x,dy=q.top-h.top+q.height/2-w/2-y;
        i.src=Art.url(id);i.className='find-fly';i.style.cssText='left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+w+'px';document.body.appendChild(i);
        i.animate([{transform:'none'},{transform:'translate(0,-34px) scale(1.5)',offset:.32,easing:'ease-in'},{transform:'translate('+dx+'px,'+dy+'px) scale(.35)',opacity:.9}],{duration:1150,easing:'ease-out'}).onfinish=function(){i.remove();b.classList.remove('bump');void b.offsetWidth;b.classList.add('bump');};
    }
    function card(f,n){
        var c=document.getElementById('find-card');if(!c)return;
        c.innerHTML='<img src="'+Art.url(f.id)+'" alt=""><div><small>'+I18n.t('fi_new')+'</small><b>'+I18n.t('fi_'+f.id)+'</b><span>+'+n+' 🪙</span></div>';
        c.classList.remove('hidden');c.classList.remove('in');void c.offsetWidth;c.classList.add('in');clearTimeout(cardT);cardT=setTimeout(function(){c.classList.add('hidden');},3700);
    }

    var api={
        LIST:LIST,PAGES:PAGES,count:count,badge:badge,album:album,taken:false,
        quiet:false, // vrai : pas d'apparition spontanée (visite guidée)
        visible:function(){return !!cur;},
        current:function(){return cur;},
        flying:function(){return !!cur&&/float|fall|fly/.test(cur.f.come||'')&&(cur.on<.2||cur.f.come==='fly');},
        clear:function(){cur=null;},
        // Où elle est, en pixels de l'écran
        where:function(){
            var c=cur,s=Garden.size(),r=Garden.rect();if(!c||!r||!s.W)return null;
            var o=pose(c,s.W,s.H,s.S),k=r.width/s.W,q=62*s.S*k;return {x:r.left+o.x*k-q/2,y:r.top+(o.y-o.up-17*s.S)*k-q/2,w:q,h:q};
        },
        // Le temps passe : à chaque image, quand rien ne couvre la scène
        live:function(dt){
            var c=cur;t+=dt;
            if(c){
                c.t+=dt;
                if(c.on>c.life+.8&&!c.called){cur=null;wait=pause()*.6;return;}
                if(c.on>c.life)c.on=c.called?c.life-.01:c.on;
                if(c.called){
                    if(c.goal&&Renderer._goal!==c.goal&&!c.near)c.goal=null; // interrompu par un soin ou un événement
                    if(!c.goal&&!c.near&&Garden.free())run();
                    if(c.near&&(c.near+=dt)>(c.f.come==='fly'?.65:.95))take();
                }
            }else if(!api.quiet&&Garden.free()&&(wait-=dt)<=0){var f=pick();if(f)appear(f);wait=9;}
        },
        tap:function(X,Y){
            var c=cur,s=Garden.size();if(!c||c.called||c.on>c.life)return false;
            var o=pose(c,s.W,s.H,s.S);if(Math.abs(X-o.x)>36||Math.abs(Y-(o.y-o.up-16*s.S))>40)return false;
            c.called=true;c.life+=20;if(o.x!==c.x/100*s.W&&c.f.come==='crawl')c.x=o.x/s.W*100;
            return true;
        },
        draw:function(x,dt,W,H,S){
            var c=cur;if(!c)return;var o=pose(c,W,H,S),f=c.f,w=38*S,l=Weather.light,night=l.night||0,y=o.y-o.up,wig=c.on>0&&f.come!=='fly'?Math.sin(c.t*2.6)*.05:0,pul=.5+.5*Math.sin(t*3.2);
            if(o.a<=0)return;
            if(f.come==='fall'&&c.on<0){ // traînée de l'étoile filante
                var X=o.x+W*.3*c.dir,Y=y-H*.42,g=x.createLinearGradient(o.x,y-w*.4,X,Y);g.addColorStop(0,'rgba(255,240,180,.95)');g.addColorStop(1,'rgba(255,220,120,0)');
                x.strokeStyle=g;x.lineWidth=5*S;x.lineCap='round';x.beginPath();x.moveTo(o.x,y-w*.4);x.lineTo(X,Y);x.stroke();
            }
            Garden.glow(o.x,y-w*.45,w*(f.shine?1.25:1),f.shine||'255,246,190',(f.shine?.34+.3*night:.2)*(.6+.4*pul)*o.a);
            x.fillStyle='rgba(8,22,14,'+.3*o.a*clamp(1-o.up/(H*.3),0,1)+')';x.beginPath();x.ellipse(o.x,o.y-1,w*.4*o.s,w*.09,0,0,TAU);x.fill();
            if(o.dig){x.save();x.beginPath();x.rect(o.x-w,y-w*1.5,w*2,w*1.5);x.clip();Garden.put(f.id,o.x,y+w*.78*o.dig,w,{alpha:o.a,bright:true});x.restore();
                x.fillStyle='rgb(94,58,33)';x.beginPath();x.ellipse(o.x,y-1,w*.36,w*.1,0,Math.PI,TAU);x.fill();}
            else if(o.fly){var flap=.3+.7*Math.abs(Math.sin(c.t*11));Garden.put(f.id,o.x,y,w,{alpha:o.a,rot:Math.sin(c.t*2)*.25,sx:flap,sy:1,bright:true});}
            else Garden.put(f.id,o.x,y,w,{alpha:o.a,rot:o.rot+wig,sx:o.s*(f.come==='crawl'?(1+.05*Math.sin(c.t*3))*-c.dir:1),sy:o.s,bright:true});
            // petit éclat qui attire l'œil
            var q=(t*.62)%1;if(q<.42&&c.on>0){var r=6.5*S*Math.sin(q/.42*Math.PI),a=o.x+w*.34,b=y-w*.86;x.fillStyle='rgba(255,255,245,'+o.a+')';x.beginPath();for(var k=0;k<8;k++){var z=k*TAU/8,v=k%2?r*.26:r;x[k?'lineTo':'moveTo'](a+Math.sin(z)*v,b-Math.cos(z)*v);}x.fill();}
        },
        // Fait apparaître une trouvaille maintenant (id au choix, sinon ce que permet le temps)
        show:function(id,at){api.taken=false;var f=id?find(id):pick(true)||find(Weather.mars()?'fossile':'plume');appear(f,at);return f.id;},
        reset:function(){book=null;cur=null;try{localStorage.removeItem(KEY);}catch(e){}badge();},
        render:function(box){
            var a=album(),n=count(),fresh=a.fresh;
            box.innerHTML='<div class="album-top"><div class="album-bar"><i style="width:'+n/LIST.length*100+'%"></i></div><b>'+n+' / '+LIST.length+'</b></div><p class="album-note" id="album-note">'+I18n.t('fi_note')+'</p>'+PAGES.map(function(p,i){
                var row=LIST.slice(i*4,i*4+4),done=a.p[p.id];
                return '<div class="album-page'+(done?' done':'')+'"><h3>'+p.icon+' '+I18n.t('fp_'+p.id)+'<span>'+(done?'✓ ':'')+'+'+p.bonus+' 🪙</span></h3><div class="album-row">'+row.map(function(f){
                    var k=a.n[f.id];return '<button class="album-cell'+(k?'':' unknown')+(fresh.indexOf(f.id)>=0?' fresh':'')+'" data-find="'+f.id+'"><img src="'+Art.url(f.id)+'" alt=""><span>'+(k?I18n.t('fi_'+f.id):'?')+'</span>'+(k>1?'<em>×'+k+'</em>':'')+'</button>';}).join('')+'</div></div>';}).join('');
            box.querySelectorAll('[data-find]').forEach(function(el){el.addEventListener('click',function(){
                var id=el.dataset.find,k=a.n[id],note=document.getElementById('album-note');
                box.querySelectorAll('.sel').forEach(function(e){e.classList.remove('sel');});el.classList.add('sel');
                note.innerHTML=k?'<b>'+I18n.t('fi_'+id)+'</b> '+I18n.t('fd_'+id):'<b>?</b> '+I18n.t('fh_'+id);
            });});
            a.fresh=[];save();badge();
        }
    };
    // Francis y court, s'arrête le bec au-dessus, et picore
    function run(){
        var c=cur,s=Garden.size(),o=pose(c,s.W,s.H,s.S),x=o.x/s.W*100,stage=Engine.STAGES[App.pet.stade],off=stage.size*Renderer._petScale()*.4/s.W*100,dir=x>=Renderer.currentPetX?1:-1,to=x-dir*off;
        if(to<9||to>91){dir=-dir;to=x-dir*off;}
        c.goal=Renderer.fetch(clamp(to,9,91),function(){
            if(cur!==c)return;c.near=.001;Renderer._turn(dir);Renderer._rest=2.2;Renderer._walking=false;Renderer.actor.play(c.f.come==='fly'?'flap':'peck');
        });
    }
    return api;
})();

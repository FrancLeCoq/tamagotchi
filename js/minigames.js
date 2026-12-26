const Minigames = {
    active:false, timer:null, score:0, onComplete:null,

    // Compte à rebours circulaire dans le titre
    _startTitleCD:function(seconds){
        var badge=document.getElementById('mg-title-cd');
        var arc=document.getElementById('mg-title-arc');
        var num=document.getElementById('mg-title-num');
        if(!badge)return;
        badge.classList.remove('hidden');
        var circ=100.5;if(arc){arc.style.strokeDasharray=circ;arc.style.strokeDashoffset=0;}
        if(num)num.textContent=seconds;
        this._cdTotal=seconds;
    },
    _updateTitleCD:function(remainPct,remainSec){
        var arc=document.getElementById('mg-title-arc');
        var num=document.getElementById('mg-title-num');
        var circ=100.5;
        if(arc)arc.style.strokeDashoffset=(circ*(1-remainPct/100));
        if(num)num.textContent=Math.max(0,remainSec);
    },
    _stopTitleCD:function(){
        var badge=document.getElementById('mg-title-cd');if(badge)badge.classList.add('hidden');
    },

    // ═══ HORLOGE COMMUNE ═══
    // Appelle tick(t,dt) à chaque image (temps de jeu en ms) jusqu'à la fin de la partie.
    // Une seule horloge à la fois : fermer ou relancer un jeu arrête la précédente, rien ne peut s'accumuler.
    // Appli en arrière-plan ou téléphone qui bloque : la partie attend, elle ne rattrape pas son retard d'un coup.
    _clock:function(duration,tick,end){
        var self=this,id=this._run=(this._run||0)+1,last=0,t=0,shown=-1,timerEl=document.getElementById('mg-timer');
        if(typeof Puppet!=='undefined')Puppet.focus(document.getElementById('minigame-screen')); // la scène derrière se repose
        this._startTitleCD(Math.round(duration/1000));
        requestAnimationFrame(function frame(now){
            if(id!==self._run||!self.active)return;
            var dt=last?Math.min(100,Math.max(0,now-last)):0;last=now;t+=dt;
            if(t>=duration){self.active=false;self._stopTitleCD();end();return;}
            var tenth=Math.floor(t/100);
            if(tenth!==shown){
                shown=tenth;var pct=(1-t/duration)*100;
                timerEl.style.width=pct+'%';timerEl.style.background=pct>30?'#2ecc71':pct>10?'#f39c12':'#e74c3c';
                self._updateTitleCD(pct,Math.ceil((duration-t)/1000));
            }
            tick(t,dt);
            requestAnimationFrame(frame);
        });
    },
    // Tire dans un sac mélangé : chaque série contient tout, une fois chacun
    _bag:function(all){
        var bag=[],prev=null;
        return function(){
            if(!bag.length){
                bag=all.slice();
                for(var i=bag.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),x=bag[i];bag[i]=bag[j];bag[j]=x;}
                if(bag[bag.length-1]===prev)bag.reverse();
            }
            return prev=bag.pop();
        };
    },

    startPlay(onComplete) {
        this.onComplete=onComplete;
        document.getElementById('minigame-title').textContent=I18n.t('mg_grains_title');
        document.getElementById('minigame-screen').classList.remove('hidden');
        var area=document.getElementById('minigame-area');var self=this;
        area.innerHTML='<div class="mini-intro"><div style="font-size:54px">🌾</div><h3>'+I18n.t('mg_grains_h')+'</h3><p>'+I18n.t('mg_grains_p')+'</p><button class="mini-btn" id="mg-start">'+I18n.t('mg_go')+'</button></div>';
        document.getElementById('mg-start').addEventListener('click',function(){self.startTapGame();});
    },



    // ═══ JEU 2 : Attrape la nourriture qui tombe (drag coq 60s) ═══
    startCatch(onComplete) {
        this.onComplete=onComplete;
        this.active=false;
        if(this._interval){clearInterval(this._interval);this._interval=null;}
        document.getElementById('minigame-title').textContent=I18n.t('mg_catch_title');
        document.getElementById('minigame-screen').classList.remove('hidden');
        var area=document.getElementById('minigame-area');var self=this;
        area.innerHTML=I18n.t('mg_catch_intro');
        document.getElementById('mg-start').addEventListener('click',function(){self.startCatchGame();});
    },
    startCatchGame() {
        this.active=true; this.score=0;
        var area=document.getElementById('minigame-area');
        area.innerHTML='<div class="mini-score" id="mg-score">0</div><div class="mini-timer-bar" id="mg-timer" style="width:100%"></div><div class="mini-field catch-field" id="mg-field"><div class="catch-coq" id="catch-coq">🐔</div></div>';
        var field=document.getElementById('mg-field'), scoreEl=document.getElementById('mg-score'), coq=document.getElementById('catch-coq');
        var self=this;
        var coqX=50; // percent
        coq.style.left=coqX+'%';
        // Drag control
        function moveTo(clientX){
            var r=field.getBoundingClientRect();
            var pct=((clientX-r.left)/r.width)*100;
            coqX=Math.max(6,Math.min(94,pct));
            coq.style.left=coqX+'%';
        }
        var dragging=false;
        field.addEventListener('touchstart',function(e){dragging=true;moveTo(e.touches[0].clientX);});
        field.addEventListener('touchmove',function(e){if(dragging){e.preventDefault();moveTo(e.touches[0].clientX);}},{passive:false});
        field.addEventListener('touchend',function(){dragging=false;});
        field.addEventListener('mousedown',function(e){dragging=true;moveTo(e.clientX);});
        field.addEventListener('mousemove',function(e){if(dragging)moveTo(e.clientX);});
        field.addEventListener('mouseup',function(){dragging=false;});
        // La nourriture tombe toujours à la même vitesse, et un aliment part à intervalle fixe
        var EVERY=700,SPEED=.044; // ms entre deux aliments ; % de la hauteur par ms
        var items=[],sent=0,H=field.clientHeight||340,draw=this._bag(['🌽','🌾','🥖','🧀','🍞','💀','☠️']);
        this._clock(60000,function(t,dt){
            if(t>=(sent+1)*EVERY){
                sent++;
                var em=draw(),it=document.createElement('div');
                it.className='catch-item';it.textContent=em;
                var x=8+Math.random()*84;it.style.left=x+'%';
                field.appendChild(it);items.push({el:it,y:-8,x:x,bad:em==='💀',poison:em==='☠️'});
            }
            for(var i=items.length-1;i>=0;i--){
                var o=items[i];o.y+=SPEED*dt;
                // Attrapé près du bas (coq à ~88%)
                if(o.y>=80&&o.y<=95&&Math.abs(o.x-coqX)<12){
                    if(o.poison){ // POISON attrapé = perdu !
                        self.active=false;self._stopTitleCD();self._poisoned=true;self.endCatchGame();return;
                    }
                    if(o.bad){self.score=Math.max(0,self.score-2);}else{self.score++;}
                    scoreEl.textContent=self.score;o.el.remove();items.splice(i,1);continue;
                }
                if(o.y>105){o.el.remove();items.splice(i,1);continue;}
                o.el.style.transform='translate3d(-50%,'+(o.y*H/100).toFixed(1)+'px,0)';
            }
        },function(){self.endCatchGame();});
    },
    endCatchGame() {
        var area=document.getElementById('minigame-area');
        var self=this;
        if(this._poisoned){
            // Poison attrapé : aucun gain
            this._poisoned=false;
            this._reward={coins:0,faim:0,jeu:0};
            area.innerHTML='<div class="mini-result"><div style="font-size:48px;margin-bottom:12px">☠️</div><div style="font-size:22px;font-weight:800;color:#e74c3c;margin-bottom:4px">'+I18n.t('mg_poison_title')+'</div><div style="font-size:14px;color:#c88;margin:8px 0;line-height:1.6">'+I18n.t('mg_poison_desc')+'</div><button class="mini-btn" id="mg-done">'+I18n.t('mg_too_bad')+'</button></div>';
        }else{
            // Pas de gain de pièces pour ce jeu
            this._reward={coins:0,faim:Math.min(30,this.score),jeu:30};
            area.innerHTML='<div class="mini-result"><div style="font-size:48px;margin-bottom:12px">🌽</div><div style="font-size:24px;font-weight:800;color:#f0c040;margin-bottom:4px">'+I18n.t('mg_caught',{n:this.score})+'</div><div style="font-size:14px;color:#5fe08a;margin:8px 0;line-height:1.6">'+I18n.t('mg_catch_result',{f:Math.min(30,this.score)})+'</div><button class="mini-btn" id="mg-done">'+I18n.t('mg_harvest')+'</button></div>';
        }
        document.getElementById('mg-done').addEventListener('click',function(){self.close();if(self.onComplete)self.onComplete(self._reward);});
    },

    // ═══ JEU 3 : Roost Clicker (tapote le coq 60s, pièces x2) ═══
    startRoostClicker(onComplete) {
        this.onComplete=onComplete;
        this.active=false;
        if(this._interval){clearInterval(this._interval);this._interval=null;}
        document.getElementById('minigame-title').textContent=I18n.t('mg_roost_title');
        document.getElementById('minigame-screen').classList.remove('hidden');
        var area=document.getElementById('minigame-area');
        var self=this;
        // Écran de consigne
        area.innerHTML=I18n.t('mg_roost_intro');
        document.getElementById('mg-start').addEventListener('click',function(){self.startRoostGame();});
    },
    startRoostGame() {
        this.active=true; this.score=0; this.taps=0; var timeLeft=60000;
        var area=document.getElementById('minigame-area');
        this._startTitleCD(60);
        area.innerHTML='<div class="mini-score" id="mg-score">0</div><div class="mini-timer-bar" id="mg-timer" style="width:100%"></div><div class="mini-field roost-field" id="mg-field"><div class="roost-coq" id="roost-coq">🐓</div></div>';
        var field=document.getElementById('mg-field'), scoreEl=document.getElementById('mg-score'), timerEl=document.getElementById('mg-timer'), coq=document.getElementById('roost-coq');
        var self=this;
        function tap(e){
            if(!self.active)return;
            e.preventDefault();e.stopPropagation();
            self.taps++;
            // Multiplicateur par paliers basés sur les PIÈCES gagnées : >1000 = x4, >500 = x3, sinon x2
            var mult=self.score>=1000?4:(self.score>=500?3:2);
            self.score+=mult;
            scoreEl.textContent=self.score;
            coq.style.transition='transform .1s ease';
            coq.style.transform='scale(1.5)';
            setTimeout(function(){coq.style.transform='scale(1)';},120);
            // pièce qui s'envole, affiche le multiplicateur courant
            var fl=document.createElement('div');fl.className='roost-float';fl.textContent='+'+mult+'🪙';
            fl.style.left=(35+Math.random()*30)+'%';fl.style.top='55%';
            if(mult>=4)fl.style.color='#ffd700';else if(mult>=3)fl.style.color='#a3e635';
            field.appendChild(fl);
            if(fl.animate){fl.animate([
                {transform:'translateY(0) scale(1)',opacity:1},
                {transform:'translateY(-140px) scale(1.2)',opacity:0}
            ],{duration:1100,easing:'ease-out'}).onfinish=function(){fl.remove();};}
            else{setTimeout(function(){fl.remove();},1100);}
            if(Renderer.haptic)Renderer.haptic('light');
        }
        coq.addEventListener('touchstart',tap,{passive:false});
        coq.addEventListener('mousedown',tap);
        var st=Date.now();
        this._interval=setInterval(function(){
            var e=Date.now()-st, pct=Math.max(0,(1-e/timeLeft)*100);
            timerEl.style.width=pct+'%';timerEl.style.background=pct>30?'#2ecc71':pct>10?'#f39c12':'#e74c3c';
            self._updateTitleCD(pct,Math.ceil((timeLeft-e)/1000));
            if(e>=timeLeft){self.active=false;clearInterval(self._interval);self._stopTitleCD();self.endRoostGame();}
        },50);
    },
    endRoostGame() {
        var area=document.getElementById('minigame-area');
        // score = déjà x2 (pièces). Gain JEU +20%.
        this._reward={coins:this.score,faim:0,jeu:20};
        area.innerHTML='<div class="mini-result"><div style="font-size:48px;margin-bottom:12px">👆</div><div style="font-size:24px;font-weight:800;color:#f0c040;margin-bottom:4px">'+I18n.t('mg_roost_coins',{n:this.score})+'</div><div style="font-size:14px;color:#5fe08a;margin:8px 0;line-height:1.6">'+I18n.t('mg_roost_result',{c:this.score})+'</div><button class="mini-btn" id="mg-done">'+I18n.t('mg_harvest')+'</button></div>';
        var self=this;
        document.getElementById('mg-done').addEventListener('click',function(){self.close();if(self.onComplete)self.onComplete(self._reward);});
    },

    startMorpion(onComplete) {
        this.onComplete=onComplete;
        this.active=false;
        if(this._interval){clearInterval(this._interval);this._interval=null;}
        if(this._spawnIv){clearInterval(this._spawnIv);this._spawnIv=null;}
        if(this.timer){clearTimeout(this.timer);this.timer=null;}
        if(this.botTimer){clearInterval(this.botTimer);this.botTimer=null;}
        document.getElementById('minigame-title').textContent=I18n.t('mg_morpion_title');
        var area=document.getElementById('minigame-area');if(area)area.innerHTML='';
        document.getElementById('minigame-screen').classList.remove('hidden');
        this.morpionBoard=['','','','','','','','',''];
        this.morpionOver=false;this.botThinking=false;
        this.renderMorpion();
    },
    renderMorpion(msg) {
        var area=document.getElementById('minigame-area');if(!area)return;
        var self=this;
        var html='<div class="morpion-msg">'+(msg||I18n.t('mg_your_turn'))+'</div>';
        html+='<div class="morpion-grid">';
        for(var i=0;i<9;i++){
            html+='<div class="morpion-cell" data-i="'+i+'">'+(this.morpionBoard[i]||'')+'</div>';
        }
        html+='</div>';
        area.innerHTML=html;
        area.querySelectorAll('.morpion-cell').forEach(function(el){
            el.addEventListener('click',function(){
                if(self.morpionOver||self.botThinking)return;
                var i=parseInt(el.getAttribute('data-i'));
                if(self.morpionBoard[i])return;
                self.morpionBoard[i]='❌';
                if(self.checkMorpion('❌')){self.endMorpion(true);return;}
                if(self.morpionBoard.every(function(x){return x;})){self.endMorpion(false,I18n.t('mg_draw'));return;}
                // Bot thinks for 5 seconds with countdown
                self.botThinking=true;
                var sec=2;
                self.renderMorpion(I18n.t('mg_bot_thinking')+sec+'s');
                self.botTimer=setInterval(function(){
                    sec--;
                    if(sec<=0){
                        clearInterval(self.botTimer);
                        self.botThinking=false;
                        self.botMove();
                    }else{
                        self.renderMorpion(I18n.t('mg_bot_thinking')+sec+'s');
                    }
                },1000);
            });
        });
    },
    botMove() {
        var b=this.morpionBoard,self=this;
        // Bot is ⭕: win if possible, block if needed, else center/corner/random
        function tryLine(mark){
            var wins=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
            for(var w=0;w<wins.length;w++){
                var L=wins[w],vals=L.map(function(i){return b[i];});
                var cnt=vals.filter(function(v){return v===mark;}).length;
                var empty=L.filter(function(i){return !b[i];});
                if(cnt===2&&empty.length===1)return empty[0];
            }
            return -1;
        }
        var move=tryLine('⭕');
        if(move<0)move=tryLine('❌');
        if(move<0&&!b[4])move=4;
        if(move<0){var corners=[0,2,6,8].filter(function(i){return !b[i];});if(corners.length)move=corners[Math.floor(Math.random()*corners.length)];}
        if(move<0){var empty=[];for(var i=0;i<9;i++)if(!b[i])empty.push(i);move=empty[Math.floor(Math.random()*empty.length)];}
        b[move]='⭕';
        if(this.checkMorpion('⭕')){this.endMorpion(false,I18n.t('mg_bot_won'));return;}
        if(b.every(function(x){return x;})){this.endMorpion(false,I18n.t('mg_draw'));return;}
        this.renderMorpion();
    },
    checkMorpion(mark) {
        var b=this.morpionBoard;
        var wins=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
        return wins.some(function(L){return L.every(function(i){return b[i]===mark;});});
    },
    endMorpion(win,msg) {
        this.morpionOver=true;this.botThinking=false;if(this.botTimer)clearInterval(this.botTimer);
        var self=this;
        this.renderMorpion(win?I18n.t('mg_you_won'):(msg||I18n.t('mg_retry')));
        setTimeout(function(){
            document.getElementById('minigame-screen').classList.add('hidden');
            if(self.onComplete)self.onComplete(win);
        },1500);
    },

    startSudoku(onComplete) {
        this.onComplete=onComplete;
        document.getElementById('minigame-title').textContent=I18n.t('mg_sudoku_title');
        document.getElementById('minigame-screen').classList.remove('hidden');
        this.startSudokuGame();
    },

    close() {
        this.active=false; this._run=(this._run||0)+1; clearTimeout(this.timer); clearInterval(this._interval);
        this._stopTitleCD();
        document.getElementById('minigame-screen').classList.add('hidden');
    },

    // ─── Tap Game ──────────────────────────────────────
    startTapGame() {
        this.active=true; this.score=0;
        const area=document.getElementById('minigame-area');
        area.innerHTML=`<div class="mini-score" id="mg-score">0</div><div class="mini-timer-bar" id="mg-timer" style="width:100%"></div><div class="mini-field" id="mg-field"></div>`;
        const field=document.getElementById('mg-field'), scoreEl=document.getElementById('mg-score');
        // Un aliment par seconde, du début à la fin, que le précédent ait été attrapé ou non
        const BEAT=1000, draw=this._bag(['🌾','🌽','🥖','🧀','💀']);
        let beat=-1, current=null, px=50, py=50;
        const spawn=()=>{
            if(current)current.remove();
            const t=current=document.createElement('div'), emoji=draw();
            const pts=emoji==='💀'?-2:(emoji==='🌾'?1:2);
            // Jamais au même endroit deux fois de suite
            let x,y;do{x=5+Math.random()*75;y=5+Math.random()*65;}while(Math.abs(x-px)<22&&Math.abs(y-py)<28);
            px=x;py=y;
            t.className='mini-target'; t.textContent=emoji; t.style.left=x+'%'; t.style.top=y+'%';
            t.style.animationDuration=BEAT+'ms';
            // pointerdown : compte dès que le doigt touche, même s'il glisse un peu
            t.addEventListener('pointerdown',(e)=>{
                e.stopPropagation(); if(!this.active||!t.isConnected)return;
                this.score=Math.max(0,this.score+pts); scoreEl.textContent=this.score;
                t.remove(); Renderer.haptic(pts>0?'light':'medium');
                const fl=document.createElement('div'); fl.className='float-item';
                fl.textContent=pts>0?'+'+pts:''+pts; fl.style.color=pts>0?'#2ecc71':'#e74c3c';
                fl.style.left=t.style.left; fl.style.top=t.style.top; fl.style.fontSize='18px'; fl.style.fontWeight='700';
                field.appendChild(fl); setTimeout(()=>fl.remove(),1000);
            });
            field.appendChild(t);
        };
        this._clock(30000,(t)=>{const b=Math.floor(t/BEAT);if(b!==beat){beat=b;spawn();}},()=>this.endTapGame());
    },
    endTapGame() {
        const area=document.getElementById('minigame-area');
        // 1 truc collecté = 1% de jauge de jeu. Aucun gain de pièces ni de faim.
        const jeu=Math.max(0,this.score);
        this._reward={jeu:jeu,jeuOnly:true};
        area.innerHTML=`<div class="mini-result"><div style="font-size:48px;margin-bottom:12px">🌾</div><div style="font-size:24px;font-weight:800;color:#f0c040;margin-bottom:4px">${I18n.t('mg_grains_score',{s:this.score})}</div><div style="font-size:14px;color:#5fe08a;margin:8px 0;line-height:1.6">${I18n.t('mg_grains_result',{j:jeu})}</div><button class="mini-btn" id="mg-done">${I18n.t('mg_collect')}</button></div>`;
        document.getElementById('mg-done').addEventListener('click',()=>{this.close();if(this.onComplete)this.onComplete(this._reward);});
    },

    // ─── Mini Sudoku 4×4 ───────────────────────────────
    startSudokuGame() {
        this.active=true;
        const area=document.getElementById('minigame-area');
        
        // Generate a valid 4×4 sudoku
        const solution=this.generateSudoku4();
        const puzzle=solution.map(r=>[...r]);
        // Remove some cells
        let removals=0;
        while(removals<8){
            const r=Math.floor(Math.random()*4), c=Math.floor(Math.random()*4);
            if(puzzle[r][c]!==0){puzzle[r][c]=0;removals++;}
        }

        let selected=null, mistakes=0;
        const startTime=Date.now();

        const render=()=>{
            let html=`<div style="text-align:center;margin-bottom:8px"><span style="color:#f0c040;font-weight:700">Erreurs: ${mistakes}/3</span></div>`;
            html+=`<div class="sudoku-grid">`;
            for(let r=0;r<4;r++) for(let c=0;c<4;c++){
                const v=puzzle[r][c], isFixed=v!==0;
                const sel=selected&&selected[0]===r&&selected[1]===c;
                let cls='sudoku-cell';if(isFixed)cls+=' fixed';if(!isFixed)cls+=' empty';if(sel)cls+=' selected';
                html+=`<div class="${cls}" data-r="${r}" data-c="${c}">${v||''}</div>`;
            }
            html+=`</div>`;
            html+=`<div class="sudoku-numpad">`;
            for(let n=1;n<=4;n++) html+=`<div class="sudoku-num" data-num="${n}">${n}</div>`;
            html+=`</div>`;
            area.innerHTML=html;

            // Bind cells
            area.querySelectorAll('.sudoku-cell:not(.fixed)').forEach(el=>{
                el.addEventListener('click',()=>{
                    selected=[parseInt(el.dataset.r),parseInt(el.dataset.c)];
                    render();
                });
            });
            // Bind numpad
            area.querySelectorAll('.sudoku-num').forEach(el=>{
                el.addEventListener('click',()=>{
                    if(!selected) return;
                    const [r,c]=selected, num=parseInt(el.dataset.num);
                    if(num===solution[r][c]){
                        puzzle[r][c]=num;
                        selected=null;
                        // Check win
                        const complete=puzzle.every(row=>row.every(v=>v!==0));
                        if(complete) this.endSudokuGame(mistakes,startTime);
                        else render();
                    } else {
                        mistakes++;
                        if(mistakes>=3) this.endSudokuGame(mistakes,startTime);
                        else {
                            // Flash wrong
                            const cell=area.querySelector(`[data-r="${r}"][data-c="${c}"]`);
                            if(cell){cell.classList.add('wrong');setTimeout(()=>render(),500);}
                        }
                    }
                });
            });
        };
        render();
    },

    endSudokuGame(mistakes,startTime) {
        const area=document.getElementById('minigame-area');
        const won=mistakes<3;
        const elapsed=Math.floor((Date.now()-startTime)/1000);
        const bonus=won?Math.max(5,20-elapsed-mistakes*3):2;
        area.innerHTML=`<div class="mini-result">
            <div style="font-size:48px;margin-bottom:12px">${won?'🧠':'😵'}</div>
            <div style="font-size:24px;font-weight:800;color:${won?'#f0c040':'#e74c3c'};margin-bottom:8px">${won?I18n.t('mg_solved'):I18n.t('mg_too_many')}</div>
            <div style="font-size:14px;color:#8888aa;margin-bottom:16px">${I18n.t('mg_sudoku_stats',{t:elapsed,b:bonus})}</div>
            <button class="mini-btn" id="mg-done">${won?I18n.t('mg_brilliant'):I18n.t('mg_retry')}</button>
        </div>`;
        document.getElementById('mg-done').addEventListener('click',()=>{this.close();if(this.onComplete)this.onComplete(bonus);});
    },

    generateSudoku4() {
        // Generate valid 4x4 sudoku using backtracking
        const grid=[[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]];
        const isValid=(g,r,c,n)=>{
            for(let i=0;i<4;i++){if(g[r][i]===n||g[i][c]===n) return false;}
            const br=r<2?0:2, bc=c<2?0:2;
            for(let i=br;i<br+2;i++) for(let j=bc;j<bc+2;j++) if(g[i][j]===n) return false;
            return true;
        };
        const solve=(g)=>{
            for(let r=0;r<4;r++) for(let c=0;c<4;c++){
                if(g[r][c]===0){
                    const nums=[1,2,3,4].sort(()=>Math.random()-.5);
                    for(const n of nums){if(isValid(g,r,c,n)){g[r][c]=n;if(solve(g)) return true;g[r][c]=0;}}
                    return false;
                }
            }
            return true;
        };
        solve(grid);
        return grid;
    },
};

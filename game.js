(() => {
  const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
  const W=1280,H=720, world={w:2600,h:1800};
  const ui=Object.fromEntries(['startScreen','endScreen','playBtn','againBtn','endTitle','endText','killsStat','timeStat','aliveCount','timer','healthNum','shieldNum','healthBar','shieldBar','ammo','reserve','reloadBtn','phaseLabel','notice','toast','crosshair','killfeed','soundBtn'].map(id=>[id,document.getElementById(id)]));
  const keys=new Set(), rand=(a,b)=>a+Math.random()*(b-a), clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const COLORS=['#d57450','#d3a854','#82a68c','#7c9eb0','#a77b91','#bd7655'];
  let player,bots=[],bullets=[],particles=[],pickups=[],decor=[],running=false,elapsed=0,ringRadius=990,ringWait=18,kills=0,lastTime=0,ammo=24,reserve=144,reload=0,pulseCd=0,dashCd=0,firing=false,mouse={x:640,y:360},soundOn=false,toastTimer=0,noticeTimer=0;
  function makeMap(){
    decor=[];pickups=[];
    for(let i=0;i<64;i++){decor.push({x:rand(80,world.w-80),y:rand(80,world.h-80),r:rand(15,46),type:Math.random()<.54?'rock':'tree',rot:rand(0,6.28),tone:rand(.75,1.2)});}
    const buildings=[{x:430,y:390,w:190,h:130,c:'#73776b'},{x:665,y:305,w:135,h:180,c:'#77766a'},{x:875,y:450,w:210,h:145,c:'#6a7269'},{x:1230,y:300,w:190,h:155,c:'#77786c'},{x:1550,y:475,w:235,h:145,c:'#78796d'},{x:1920,y:380,w:165,h:175,c:'#6f776e'},{x:330,y:980,w:190,h:145,c:'#77776a'},{x:740,y:1100,w:230,h:160,c:'#70786e'},{x:1370,y:1010,w:185,h:155,c:'#74776a'},{x:1780,y:1170,w:220,h:155,c:'#76796d'}];
    decor.push(...buildings.map(b=>({...b,type:'building'})));
    for(let i=0;i<12;i++){let x=rand(100,2500),y=rand(100,1700);if(!buildings.some(b=>x>b.x-70&&x<b.x+b.w+70&&y>b.y-70&&y<b.y+b.h+70))pickups.push({x,y,type:Math.random()<.57?'ammo':'med',bob:rand(0,7)});}
  }
  function reset(){
    makeMap();player={x:1290,y:900,r:16,health:100,shield:75,speed:225,angle:0,invuln:0};bots=[];
    for(let i=0;i<11;i++){let a=rand(0,Math.PI*2),d=rand(250,870);bots.push({x:clamp(player.x+Math.cos(a)*d,60,world.w-60),y:clamp(player.y+Math.sin(a)*d,60,world.h-60),r:15,health:75,shield:35,angle:0,fire:rand(.2,2),speed:rand(72,105),color:COLORS[i%COLORS.length],name:['Rook','Mako','Sable','Kestrel','Vex','Onyx','Harlow','Juno','Cinder','Rift','Vale'][i],alive:true});}
    bullets=[];particles=[];elapsed=0;ringRadius=990;ringWait=18;kills=0;ammo=24;reserve=144;reload=0;pulseCd=0;dashCd=0;running=true;ui.startScreen.classList.add('hidden');ui.endScreen.classList.add('hidden');ui.crosshair.style.display='block';ui.killfeed.innerHTML='<span class="feed-icon">✦</span> <b>YOU</b> dropped into the arena <time>NOW</time>';setNotice('LAND. LOOT. SURVIVE.',2.5);updateHUD();
  }
  function setNotice(text,sec=2){ui.notice.textContent=text;noticeTimer=sec;}
  function toast(text){ui.toast.textContent=text;ui.toast.classList.add('show');toastTimer=1.6;}
  function fmt(n){return `${Math.floor(n/60).toString().padStart(2,'0')}:${Math.floor(n%60).toString().padStart(2,'0')}`;}
  function updateHUD(){ui.healthNum.textContent=Math.max(0,Math.ceil(player?.health||0));ui.shieldNum.textContent=Math.max(0,Math.ceil(player?.shield||0));ui.healthBar.style.width=`${clamp(player?.health||0,0,100)}%`;ui.shieldBar.style.width=`${clamp((player?.shield||0)/75*100,0,100)}%`;ui.ammo.textContent=ammo;ui.reserve.textContent=reserve;ui.aliveCount.textContent=bots.filter(b=>b.alive).length+(player.health>0?1:0);ui.phaseLabel.textContent=elapsed<ringWait?'DROP ZONE':'RING CLOSING';let t=elapsed<ringWait?ringWait-elapsed:Math.max(0,120-(elapsed-ringWait));ui.timer.textContent=fmt(t);}
  function endGame(win){running=false;ui.crosshair.style.display='none';ui.endTitle.textContent=win?'CHAMPION':'ELIMINATED';ui.endTitle.style.color=win?'#e47450':'#a9b5ad';ui.endText.textContent=win?'The frontier is yours. A clean run.':'The frontier claimed another. Drop back in.';ui.killsStat.textContent=kills;ui.timeStat.textContent=fmt(elapsed);ui.endScreen.classList.remove('hidden');}
  function reloadGun(){if(reload||ammo===24||reserve<=0||!running)return;reload=1.25;toast('RELOADING');}
  function shoot(){if(!running||reload>0)return;if(ammo<=0){reloadGun();return;}ammo--;let a=player.angle+rand(-.035,.035);bullets.push({x:player.x+Math.cos(a)*24,y:player.y+Math.sin(a)*24,vx:Math.cos(a)*780,vy:Math.sin(a)*780,life:.8,owner:'player',damage:26});for(let i=0;i<3;i++)particles.push({x:player.x+Math.cos(a)*24,y:player.y+Math.sin(a)*24,vx:rand(-65,65)+Math.cos(a)*90,vy:rand(-65,65)+Math.sin(a)*90,life:.15,color:'#f7c275',size:rand(2,4)});if(ammo===0)reloadGun();updateHUD();}
  function abilityPulse(){if(!running||pulseCd>0)return;pulseCd=11;for(let i=0;i<28;i++){let a=i/28*Math.PI*2;particles.push({x:player.x,y:player.y,vx:Math.cos(a)*260,vy:Math.sin(a)*260,life:.75,color:'#69d1ce',size:3});}let count=0;for(const b of bots){if(b.alive&&Math.hypot(b.x-player.x,b.y-player.y)<380){b.health-=22;b.shield=0;b.stun=.85;count++;}}setNotice(count?`TRACKER PULSE · ${count} TARGET${count>1?'S':''} HIT`:'TRACKER PULSE · AREA CLEAR',1.8);}
  function dash(){if(!running||dashCd>0)return;dashCd=4;let dx=(keys.has('d')?1:0)-(keys.has('a')?1:0),dy=(keys.has('s')?1:0)-(keys.has('w')?1:0);if(!dx&&!dy){dx=Math.cos(player.angle);dy=Math.sin(player.angle);}let l=Math.hypot(dx,dy);player.x=clamp(player.x+dx/l*160,25,world.w-25);player.y=clamp(player.y+dy/l*160,25,world.h-25);player.invuln=.35;for(let i=0;i<12;i++)particles.push({x:player.x-dx/l*i*10,y:player.y-dy/l*i*10,vx:rand(-12,12),vy:rand(-12,12),life:.4,color:'#77d5cc',size:rand(3,6)});}
  function interact(){if(!running)return;let p=pickups.find(p=>Math.hypot(p.x-player.x,p.y-player.y)<55);if(!p){toast('NOTHING IN REACH');return;}if(p.type==='med'){player.health=Math.min(100,player.health+35);toast('MED KIT · +35 HEALTH');}else{reserve=Math.min(240,reserve+48);toast('LIGHT ROUNDS · +48');}pickups.splice(pickups.indexOf(p),1);updateHUD();}
  function killBot(b){if(!b.alive)return;b.alive=false;kills++;pickups.push({x:b.x,y:b.y,type:Math.random()<.5?'ammo':'med',bob:0});ui.killfeed.innerHTML=`<span class="feed-icon">✦</span> <b>YOU</b> eliminated ${b.name} <time>NOW</time>`;for(let i=0;i<12;i++)particles.push({x:b.x,y:b.y,vx:rand(-110,110),vy:rand(-110,110),life:rand(.3,.7),color:b.color,size:rand(2,5)});updateHUD();}
  function hurt(amount){if(player.invuln>0)return;let rest=amount;if(player.shield>0){let take=Math.min(player.shield,rest);player.shield-=take;rest-=take;}player.health-=rest;if(player.health<=0){player.health=0;updateHUD();endGame(false);}else updateHUD();}
  window.addEventListener('keydown',e=>{let k=e.key.toLowerCase();keys.add(k);if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();if(k==='q')abilityPulse();if(k==='e')interact();if(k==='r')reloadGun();if(k==='shift')dash();});window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
  canvas.addEventListener('mousemove',e=>{let r=canvas.getBoundingClientRect();mouse.x=(e.clientX-r.left)/r.width*W;mouse.y=(e.clientY-r.top)/r.height*H;ui.crosshair.style.left=`${mouse.x/W*100}%`;ui.crosshair.style.top=`${mouse.y/H*100}%`;});canvas.addEventListener('mousedown',e=>{if(e.button===0){firing=true;shoot();}});window.addEventListener('mouseup',()=>firing=false);canvas.addEventListener('contextmenu',e=>e.preventDefault());
  ui.playBtn.onclick=reset;ui.againBtn.onclick=reset;ui.reloadBtn.onclick=reloadGun;ui.soundBtn.onclick=()=>{soundOn=!soundOn;ui.soundBtn.textContent=soundOn?'◖×)':'◖))';toast(soundOn?'AUDIO ENABLED':'AUDIO MUTED');};
  function update(dt){if(!running)return;elapsed+=dt;pulseCd=Math.max(0,pulseCd-dt);dashCd=Math.max(0,dashCd-dt);player.invuln=Math.max(0,player.invuln-dt);if(noticeTimer>0&&((noticeTimer-=dt)<=0))ui.notice.textContent='';if(toastTimer>0&&((toastTimer-=dt)<=0))ui.toast.classList.remove('show');
    if(reload>0){reload-=dt;if(reload<=0){let n=Math.min(24-ammo,reserve);ammo+=n;reserve-=n;updateHUD();}}
    let dx=(keys.has('d')?1:0)-(keys.has('a')?1:0),dy=(keys.has('s')?1:0)-(keys.has('w')?1:0),len=Math.hypot(dx,dy);if(len){player.x=clamp(player.x+dx/len*player.speed*dt,22,world.w-22);player.y=clamp(player.y+dy/len*player.speed*dt,22,world.h-22);}let camX=clamp(player.x-W/2,0,world.w-W),camY=clamp(player.y-H/2,0,world.h-H);player.angle=Math.atan2(mouse.y+camY-player.y,mouse.x+camX-player.x);if(firing&&elapsed%0.13<dt)shoot();
    if(elapsed>ringWait)ringRadius=Math.max(250,ringRadius-dt*3.35);let dist=Math.hypot(player.x-1300,player.y-900);if(elapsed>ringWait&&dist>ringRadius){hurt(9*dt);if(Math.floor(elapsed*2)%10===0)setNotice('WARNING · OUTSIDE THE RING',1);}
    for(const b of bots){if(!b.alive)continue;let d=Math.hypot(player.x-b.x,player.y-b.y);b.angle=Math.atan2(player.y-b.y,player.x-b.x);b.stun=Math.max(0,(b.stun||0)-dt);if(b.stun<=0&&d>135){b.x+=Math.cos(b.angle)*b.speed*dt;b.y+=Math.sin(b.angle)*b.speed*dt;}b.fire-=dt;if(d<530&&b.fire<=0&&b.stun<=0){b.fire=rand(.9,1.7);let a=b.angle+rand(-.16,.16);bullets.push({x:b.x+Math.cos(a)*20,y:b.y+Math.sin(a)*20,vx:Math.cos(a)*460,vy:Math.sin(a)*460,life:1.3,owner:'bot',damage:rand(7,12)});}}
    for(const q of bullets){
      q.x+=q.vx*dt;q.y+=q.vy*dt;q.life-=dt;
      if(q.owner==='player'){
        for(const b of bots){
          if(!b.alive)continue;
          if(Math.hypot(q.x-b.x,q.y-b.y)<b.r+4){
            let damage=q.damage;
            if(b.shield>0){let take=Math.min(b.shield,damage);b.shield-=take;damage-=take;}
            b.health-=damage;q.life=0;
            for(let i=0;i<4;i++)particles.push({x:q.x,y:q.y,vx:rand(-70,70),vy:rand(-70,70),life:.25,color:'#f0b887',size:2});
            if(b.health<=0)killBot(b);
            break;
          }
        }
      }else if(Math.hypot(q.x-player.x,q.y-player.y)<player.r+4){
        hurt(q.damage);q.life=0;
      }
    }
    bullets=bullets.filter(q=>q.life>0&&q.x>0&&q.y>0&&q.x<world.w&&q.y<world.h);for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;p.vx*=.96;p.vy*=.96;}particles=particles.filter(p=>p.life>0);if(elapsed%1<dt)updateHUD();if(!bots.some(b=>b.alive))endGame(true);
  }
  function drawWorld(){
    if(!player)return;
    const camX=clamp(player.x-W/2,0,world.w-W),camY=clamp(player.y-H/2,0,world.h-H);
    ctx.clearRect(0,0,W,H);
    ctx.fillStyle='#26312f';ctx.fillRect(0,0,W,H);
    ctx.save();ctx.translate(-camX,-camY);
    ctx.fillStyle='#34413d';ctx.fillRect(0,0,world.w,world.h);
    ctx.strokeStyle='#40514c';ctx.lineWidth=1;
    for(let x=0;x<world.w;x+=80){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,world.h);ctx.stroke();}
    for(let y=0;y<world.h;y+=80){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(world.w,y);ctx.stroke();}
    ctx.fillStyle='#70817822';
    ctx.beginPath();ctx.ellipse(1300,900,760,560,0,0,Math.PI*2);ctx.fill();
    for(const d of decor){
      if(d.type==='building'){ctx.fillStyle=d.c;ctx.fillRect(d.x,d.y,d.w,d.h);ctx.fillStyle='#9da398';ctx.fillRect(d.x+12,d.y+12,d.w-24,8);ctx.fillStyle='#202927';ctx.fillRect(d.x+d.w*.44,d.y+d.h*.38,24,d.h*.62);continue;}
      ctx.save();ctx.translate(d.x,d.y);ctx.rotate(d.rot);ctx.fillStyle=d.type==='rock'?'#69746d':'#5d765e';ctx.beginPath();
      if(d.type==='rock'){ctx.moveTo(-d.r*.8,-d.r*.4);ctx.lineTo(-d.r*.2,-d.r*.8);ctx.lineTo(d.r*.7,-d.r*.25);ctx.lineTo(d.r*.55,d.r*.55);ctx.lineTo(-d.r*.6,d.r*.45);}
      else{ctx.arc(0,0,d.r*.65,0,Math.PI*2);}ctx.fill();ctx.restore();
    }
    ctx.strokeStyle='#74c9c0';ctx.lineWidth=7;ctx.setLineDash([18,12]);ctx.beginPath();ctx.arc(1300,900,ringRadius,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
    for(const p of pickups){let bob=Math.sin(elapsed*3+p.bob)*4;ctx.fillStyle=p.type==='med'?'#dc8a70':'#d1bd75';ctx.beginPath();ctx.arc(p.x,p.y+bob,9,0,Math.PI*2);ctx.fill();ctx.fillStyle='#f8f2df';ctx.fillRect(p.x-2,p.y+bob-7,4,14);if(p.type==='med')ctx.fillRect(p.x-7,p.y+bob-2,14,4);}
    for(const b of bots){if(!b.alive)continue;ctx.fillStyle='#111918';ctx.beginPath();ctx.arc(b.x,b.y,b.r+4,0,Math.PI*2);ctx.fill();ctx.fillStyle=b.color;ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,Math.PI*2);ctx.fill();ctx.fillStyle='#dbe1d7';ctx.beginPath();ctx.moveTo(b.x+Math.cos(b.angle)*b.r,b.y+Math.sin(b.angle)*b.r);ctx.lineTo(b.x+Math.cos(b.angle+.9)*b.r*.7,b.y+Math.sin(b.angle+.9)*b.r*.7);ctx.lineTo(b.x+Math.cos(b.angle-.9)*b.r*.7,b.y+Math.sin(b.angle-.9)*b.r*.7);ctx.fill();}
    for(const q of bullets){ctx.strokeStyle=q.owner==='player'?'#f6d4a2':'#ef8066';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(q.x-q.vx*.018,q.y-q.vy*.018);ctx.lineTo(q.x,q.y);ctx.stroke();}
    ctx.save();ctx.translate(player.x,player.y);ctx.rotate(player.angle);ctx.fillStyle='#101a19';ctx.beginPath();ctx.arc(0,0,player.r+5,0,Math.PI*2);ctx.fill();ctx.fillStyle='#dfe7dc';ctx.beginPath();ctx.arc(0,0,player.r,0,Math.PI*2);ctx.fill();ctx.fillStyle='#d86848';ctx.fillRect(8,-5,24,10);ctx.fillStyle='#7f9190';ctx.fillRect(22,-3,12,6);ctx.restore();
    for(const p of particles){ctx.globalAlpha=clamp(p.life*2,0,1);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;
    ctx.restore();
  }
  function frame(now){
    const dt=Math.min(.033,(now-lastTime)/1000||0);lastTime=now;
    update(dt);drawWorld();requestAnimationFrame(frame);
  }
  updateHUD();drawWorld();requestAnimationFrame(frame);
})();


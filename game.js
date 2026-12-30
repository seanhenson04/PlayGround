
  // Core gameplay
  function updatePlayer(dt){
    if(!player.alive)return;
    const accel=(keys.w||keys.arrowup||heldTouch.has('gas'))?520:0;
    const brake=(keys.s||keys.arrowdown||heldTouch.has('brake'))?1:0;
    let steer=(keys.a||keys.arrowleft||heldTouch.has('left')?-1:0)+(keys.d||keys.arrowright||heldTouch.has('right')?1:0);
    if(player.invuln>0)player.invuln-=dt;
    if(player.boost>0){player.boost-=dt;player.speed+=240*dt}else if(accel)player.speed+=accel*dt;
    if(brake)player.speed-=390*dt;
    if(!accel&&!brake)player.speed*=Math.pow(.985,dt*60);
    const max=player.boost>0?520:340;
    player.speed=Math.max(-95,Math.min(max,player.speed));
    const near=nearestTrack(player.x,player.y);const onRoad=near.distance<120;
    if(!onRoad)player.speed*=Math.pow(.965,dt*60);
    const turnRate=(1.45-(Math.max(0,Math.abs(player.speed)-160)/1000));
    if(Math.abs(player.speed)>8)player.angle+=steer*turnRate*dt*Math.sign(player.speed)*(onRoad?1:.72);
    player.x+=Math.cos(player.angle)*player.speed*dt;
    player.y+=Math.sin(player.angle)*player.speed*dt;
    player.x=Math.max(35,Math.min(W-35,player.x));player.y=Math.max(35,Math.min(H-35,player.y));
    if(player.shield>0)player.shield-=dt;

    if(!player.alive)return;
    for(const c of crates){
      if(c.active&&dist(player,c)<42){c.active=false;c.respawn=5;giveItem();effects.push({type:'ring',x:c.x,y:c.y,life:.5,max:.5})}
      if(!c.active){c.respawn-=dt;if(c.respawn<=0)c.active=true}
    }
    for(const b of effects){if(b.type==='banana'&&dist(player,b)<28&&player.invuln<=0)damageKart(player)}
  }

  function updateRivals(dt){
    for(const r of rivals){
      if(!r.alive)continue;
      if(r.invuln>0)r.invuln-=dt;if(r.stun>0){r.stun-=dt;r.speed*=.92;continue}
      if(r.shield>0)r.shield-=dt;
      r.aiTimer-=dt;
      if(r.aiTimer<=0){r.aiTimer=1.8+rand()*3;r.shield=rand()<.12?3:0}
      r.aiIndex=(r.aiIndex+Math.round((r.speed/8)*dt))%track.length;
      const target=track[r.aiIndex];
      let targetAngle=Math.atan2(target.y-r.y,target.x-r.x);
      let diff=((targetAngle-r.angle+Math.PI*3)%TAU)-Math.PI;
      r.angle+=Math.max(-1.2,Math.min(1.2,diff))*dt*1.7;
      r.speed+=((100+rand()*35)-r.speed)*dt*.8;
      r.x+=Math.cos(r.angle)*r.speed*dt;r.y+=Math.sin(r.angle)*r.speed*dt;
      r.x=Math.max(25,Math.min(W-25,r.x));r.y=Math.max(25,Math.min(H-25,r.y));
      if(dist(r,player)<34&&player.invuln<=0){damageKart(r,true);r.speed*=.55;damageKart(player,false);player.speed*=.65}
    }
  }

  function updateProjectiles(dt){
    for(let i=projectiles.length-1;i>=0;i--){
      const p=projectiles[i];p.life-=dt;
      if(p.type==='shell'&&p.target&&p.target.alive){
        const aim=Math.atan2(p.target.y-p.y,p.target.x-p.x);let diff=((aim-p.angle+Math.PI*3)%TAU)-Math.PI;p.angle+=diff*Math.min(1,dt*5)
      }else if(p.type==='shell')p.target=nearestRival();
      p.x+=Math.cos(p.angle)*p.speed*dt;p.y+=Math.sin(p.angle)*p.speed*dt;
      if(p.owner==='player'){
        for(const r of rivals){if(r.alive&&dist(p,r)<26){damageKart(r,true);p.life=0;break}}
      }else if(p.owner==='rival'&&dist(p,player)<26){damageKart(player);p.life=0}
      if(p.life<=0){
        if(p.type==='bomb'||p.type==='shell')effects.push({type:'spark',x:p.x,y:p.y,life:.35,max:.35});
        projectiles.splice(i,1)
      }
    }
  }

  function updateEffects(dt){
    for(let i=effects.length-1;i>=0;i--){effects[i].life-=dt;if(effects[i].life<=0)effects.splice(i,1)}
  }

  function updateHUD(){
    const alive=rivals.filter(r=>r.alive).length+(player.alive?1:0);
    $('alive-count').textContent=String(alive).padStart(2,'0');
    const place=1+rivals.filter(r=>r.alive&&nearestTrack(r.x,r.y).index>nearestTrack(player.x,player.y).index).length;
    $('place').innerHTML=String(place).padStart(2,'0')+'<small>/08</small>';
    $('race-clock').textContent=timeText(elapsed);$('speed').textContent=String(Math.round(Math.abs(player?.speed||0)*.72)).padStart(3,'0');
    $('speed-fill').style.width=Math.min(100,Math.abs(player?.speed||0)/5.2)+'%';$('gear').textContent=player?.boost>0?'5':String(Math.max(1,Math.ceil(Math.abs(player?.speed||0)/80)));
    $('progress').style.width=Math.min(100,(nearestTrack(player.x,player.y).index/track.length)*100)+'%';
  }

  function step(dt){
    elapsed+=dt;if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)$('toast').classList.remove('show')}
    updatePlayer(dt);updateRivals(dt);updateProjectiles(dt);updateEffects(dt);updateHUD();
    if(rivals.every(r=>!r.alive)){finishGame(true)}
  }

  // Camera and rendering
  function worldToScreen(x,y,camera){return {x:x-camera.x,y:y-camera.y}}
  function drawWorld(){
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,vw,vh);
    const camera={x:Math.max(0,Math.min(W-vw,player.x-vw*.5)),y:Math.max(0,Math.min(H-vh,player.y-vh*.48))};
    ctx.save();ctx.translate(-camera.x,-camera.y);

    ctx.fillStyle='#74b96f';ctx.fillRect(0,0,W,H);
    ctx.fillStyle='#69a96a';for(let y=60;y<H;y+=110){ctx.fillRect(0,y,W,8)}
    ctx.fillStyle='#82c4a8';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(W,0);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.closePath();ctx.fill();
    ctx.fillStyle='#69a96a';ctx.beginPath();ctx.arc(1400,1000,1180,0,TAU);ctx.fill();

    ctx.strokeStyle='#c8b47f';ctx.lineWidth=92;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();track.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.stroke();
    ctx.strokeStyle='#d9c997';ctx.lineWidth=72;ctx.stroke();
    ctx.strokeStyle='rgba(255,255,238,.42)';ctx.lineWidth=3;ctx.setLineDash([18,22]);ctx.stroke();ctx.setLineDash([]);

    drawProps();
    for(const c of crates)if(c.active)drawCrate(c);
    for(const r of rivals)if(r.alive)drawKart(r,r.name);
    if(player?.alive)drawKart(player,'YOU');
    drawProjectiles();drawEffects();
    ctx.restore();drawMinimap();
  }

  function drawProps(){
    const sorted=[...props].sort((a,b)=>a.y-b.y);
    for(const p of sorted){
      if(p.x<player.x-vw-300||p.x>player.x+vw+300||p.y<player.y-vh-300||p.y>player.y+vh+300)continue;
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rotation);
      if(p.type==='tree'){ctx.fillStyle='rgba(34,75,55,.18)';ctx.beginPath();ctx.ellipse(7,10,p.size*.8,p.size*.35,0,0,TAU);ctx.fill();ctx.fillStyle='#4d7d53';ctx.fillRect(-3,-2,6,13);ctx.fillStyle=p.hue%2?'#8abe65':'#70ad60';ctx.beginPath();ctx.arc(0,-5,p.size*.75,0,TAU);ctx.fill();ctx.fillStyle='rgba(210,246,168,.22)';ctx.beginPath();ctx.arc(-p.size*.25,-p.size*.45,p.size*.3,0,TAU);ctx.fill()}
      else if(p.type==='rock'){ctx.fillStyle='rgba(35,70,65,.18)';ctx.beginPath();ctx.ellipse(5,8,p.size*.75,p.size*.28,0,0,TAU);ctx.fill();ctx.fillStyle='#78938a';ctx.beginPath();ctx.moveTo(-p.size*.7,p.size*.35);ctx.lineTo(-p.size*.45,-p.size*.45);ctx.lineTo(p.size*.25,-p.size*.6);ctx.lineTo(p.size*.7,p.size*.15);ctx.lineTo(p.size*.45,p.size*.55);ctx.closePath();ctx.fill()}
      else{ctx.fillStyle='rgba(35,70,65,.2)';ctx.fillRect(-p.size*.45,p.size*.55,p.size*.9,p.size*.16);ctx.fillStyle='#f1c4a2';ctx.fillRect(-p.size*.55,-p.size*.25,p.size*1.1,p.size*.75);ctx.fillStyle='#d96f61';ctx.beginPath();ctx.moveTo(-p.size*.65,-p.size*.25);ctx.lineTo(0,-p.size*.8);ctx.lineTo(p.size*.65,-p.size*.25);ctx.closePath();ctx.fill();ctx.fillStyle='#6a8c91';ctx.fillRect(-p.size*.12,-p.size*.05,p.size*.24,p.size*.42)}
      ctx.restore()
    }
  }

  function drawCrate(c){ctx.save();ctx.translate(c.x,c.y);const bob=Math.sin(performance.now()/220+c.phase)*5;ctx.translate(0,bob);ctx.rotate(performance.now()/1800+c.phase*.1);ctx.fillStyle='rgba(28,82,72,.2)';ctx.beginPath();ctx.ellipse(0,23,28,9,0,0,TAU);ctx.fill();ctx.fillStyle='#ffd45f';ctx.strokeStyle='#fff6b8';ctx.lineWidth=5;ctx.beginPath();ctx.rect(-20,-20,40,40);ctx.fill();ctx.stroke();ctx.fillStyle='#df7c48';ctx.fillRect(-4,-17,8,34);ctx.fillRect(-17,-4,34,8);ctx.restore()}

  function drawKart(k,name){ctx.save();ctx.translate(k.x,k.y);ctx.rotate(k.angle);if(k.shield>0){ctx.strokeStyle='rgba(210,246,112,.8)';ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,0,29+Math.sin(performance.now()/90)*2,0,TAU);ctx.stroke()}if(k.invuln>0&&Math.floor(k.invuln*12)%2===0)ctx.globalAlpha=.45;ctx.fillStyle='rgba(28,63,58,.28)';ctx.beginPath();ctx.ellipse(1,8,25,17,0,0,TAU);ctx.fill();ctx.fillStyle='#17394a';ctx.fillRect(-20,-15,9,30);ctx.fillRect(11,-15,9,30);ctx.fillStyle=k.color;ctx.beginPath();ctx.moveTo(23,0);ctx.lineTo(12,-16);ctx.lineTo(-16,-13);ctx.lineTo(-23,0);ctx.lineTo(-16,13);ctx.lineTo(12,16);ctx.closePath();ctx.fill();ctx.fillStyle='#e9e4c8';ctx.fillRect(-10,-10,12,20);ctx.fillStyle='#31566a';ctx.beginPath();ctx.moveTo(-6,-7);ctx.lineTo(8,-5);ctx.lineTo(8,5);ctx.lineTo(-6,7);ctx.closePath();ctx.fill();ctx.restore();ctx.save();ctx.translate(k.x,k.y);ctx.fillStyle=name==='YOU'?'#d9f86a':'#fff';ctx.font='800 9px DM Sans';ctx.textAlign='center';ctx.fillText(name,k.x===k.x?0:0,-32);ctx.restore()}

  function drawProjectiles(){
    for(const p of projectiles){
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.angle);
      if(p.type==='shell'){
        ctx.fillStyle='#e9f4bd';ctx.beginPath();ctx.ellipse(0,0,12,8,0,0,TAU);ctx.fill();ctx.strokeStyle='#84a85c';ctx.lineWidth=3;ctx.stroke();
      }else{
        ctx.fillStyle='#e94f58';ctx.beginPath();ctx.arc(0,0,12,0,TAU);ctx.fill();ctx.fillStyle='#fff';ctx.fillRect(-2,-16,4,7);
      }
      ctx.restore();
    }
  }

  function drawEffects(){
    for(const e of effects){
      ctx.save();ctx.translate(e.x,e.y);ctx.globalAlpha=Math.max(0,e.life/e.max);
      if(e.type==='banana'){ctx.fillStyle='#f7d45c';ctx.beginPath();ctx.ellipse(0,0,15,8,.5,0,TAU);ctx.fill();ctx.fillStyle='#c69c3e';ctx.beginPath();ctx.arc(7,5,4,0,TAU);ctx.fill()}
      else if(e.type==='ring'||e.type==='spark'||e.type==='hit'){ctx.strokeStyle=e.type==='hit'?'#ff745b':'#fff';ctx.lineWidth=5;ctx.beginPath();ctx.arc(0,0,(1-e.life/e.max)*46+8,0,TAU);ctx.stroke()}
      else{ctx.fillStyle='#ffb34e';for(let i=0;i<8;i++){const a=i/8*TAU,r=(1-e.life/e.max)*38;ctx.beginPath();ctx.arc(Math.cos(a)*r,Math.sin(a)*r,5,0,TAU);ctx.fill()}}
      ctx.restore();
    }
  }

  function drawMinimap(){
    mx.clearRect(0,0,190,140);mx.save();mx.scale(.0678,.07);mx.translate(-360,-260);
    mx.fillStyle='rgba(10,57,62,.45)';mx.beginPath();mx.arc(1400,1000,1180,0,TAU);mx.fill();mx.strokeStyle='#d5c58f';mx.lineWidth=70;mx.beginPath();track.forEach((p,i)=>i?mx.lineTo(p.x,p.y):mx.moveTo(p.x,p.y));mx.closePath();mx.stroke();mx.restore();
    mx.save();mx.scale(.0678,.07);mx.translate(-360,-260);
    for(const r of rivals){if(r.alive){mx.fillStyle='#ff8e7a';mx.beginPath();mx.arc(r.x,r.y,22,0,TAU);mx.fill()}}
    mx.fillStyle='#d8f86a';mx.beginPath();mx.arc(player.x,player.y,28,0,TAU);mx.fill();mx.restore();
  }

  function loop(now){
    if(!running||paused||gameOver)return;
    const dt=Math.min(.033,(now-last)/1000||0);last=now;step(dt);drawWorld();if(running&&!paused&&!gameOver)requestAnimationFrame(loop);
  }
})();


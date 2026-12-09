'use strict';

(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const W = canvas.width;
  const H = canvas.height;
  const WORLD_WIDTH = 6800;
  const RACE_FINISH_X = WORLD_WIDTH - 160;
  const GROUND_Y = 430;
  const REQUIRED_GEMS = 20;

  const biomes = [
    { name: '🌳 BOS', start: 0, end: 1600, sky: ['#70c8ec', '#d7f0b5'], ground: '#70513b', grass: '#56a64d' },
    { name: '🏜️ WOESTIJN', start: 1600, end: 3200, sky: ['#f5be78', '#ffe9ad'], ground: '#b98249', grass: '#e7c078' },
    { name: '❄️ IJSWERELD', start: 3200, end: 4800, sky: ['#80c9ed', '#e1f4ff'], ground: '#769bad', grass: '#d3f5ff' },
    { name: '🌋 VULKAAN', start: 4800, end: WORLD_WIDTH, sky: ['#50334f', '#d87851'], ground: '#49333a', grass: '#ca6743' }
  ];

  const levels = [
    { name: 'Bos — De eerste sprong', start: 0, end: 800, challenge: 'gems', target: 3, label: 'verzamel 3 kristallen' },
    { name: 'Bos — Monsterpad', start: 800, end: 1600, challenge: 'enemies', target: 1, label: 'versla 1 monster' },
    { name: 'Woestijn — Zandstorm', start: 1600, end: 2400, challenge: 'gems', target: 3, label: 'verzamel 3 kristallen' },
    { name: 'Woestijn — Verloren schat', start: 2400, end: 3200, challenge: 'chests', target: 1, label: 'open 1 schatkist' },
    { name: 'IJswereld — Gladde helling', start: 3200, end: 4000, challenge: 'enemies', target: 1, label: 'versla 1 monster' },
    { name: 'IJswereld — Kristalgrot', start: 4000, end: 4800, challenge: 'gems', target: 3, label: 'verzamel 3 kristallen' },
    { name: 'Vulkaan — Lavabrug', start: 4800, end: 5600, challenge: 'enemies', target: 1, label: 'versla 1 monster' },
    { name: 'Vulkaan — Portaalrace', start: 5600, end: WORLD_WIDTH, challenge: 'chests', target: 1, label: 'open 1 schatkist' }
  ];
  const rivalData = [
    { name: 'Nova', emoji: '🦊', speed: 210, color: '#f48a54' },
    { name: 'Bliksem', emoji: '🐸', speed: 235, color: '#f3d44e' },
    { name: 'Pixel', emoji: '🤖', speed: 260, color: '#bd8bff' }
  ];

  const platformData = [
    [330,350,145],[590,300,150],[890,355,165],[1200,310,160],[1450,355,110],
    [1770,350,160],[2050,300,155],[2350,350,160],[2630,305,160],[2940,355,160],
    [3300,350,160],[3570,292,155],[3850,347,160],[4150,290,170],[4460,350,150],
    [4920,350,150],[5200,290,165],[5500,345,165],[5800,285,165],[6110,345,165]
  ];
  const platforms = platformData.map(([x,y,w]) => ({ x, y, w, h: 18 }));
  const gemSpots = [
    [220,375],[365,310],[470,370],[640,260],[765,375],[930,310],[1090,375],[1265,270],[1440,310],
    [1720,375],[1840,300],[2050,255],[2260,375],[2430,310],[2630,260],[2850,375],[3070,300],
    [3280,375],[3450,300],[3650,245],[3880,310],[4100,250],[4320,375],[4520,295],
    [4890,375],[5080,310],[5270,245],[5480,300],[5700,375],[5900,245],[6150,295],[6400,370]
  ];
  const spikeSpots = [1030,1510,1900,2560,3020,3400,3970,4570,5010,5650,6240];
  const checkpointSpots = [1500,3200,4800];
  const trampolineSpots = [760,2200,3650,5350];
  const chestSpots = [830,2400,4050,5700];

  let state = 'menu';
  let player;
  let cameraX = 0;
  let lives = 3;
  let gemsCollected = 0;
  let chestsOpened = 0;
  let challengeProgress = [];
  let activeLevelIndex = 0;
  let rivals = [];
  let checkpointX = 80;
  let elapsed = 0;
  let invulnerable = 0;
  let messageTimer = 0;
  let gems = [];
  let chests = [];
  let enemies = [];
  let particles = [];
  let clouds = [];
  let lastTime = 0;
  const keys = { left: false, right: false, jump: false };

  const random = (min, max) => min + Math.random() * (max - min);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const biomeAt = (x) => biomes.find((biome) => x >= biome.start && x < biome.end) || biomes[3];
  const levelAt = (x) => {
    const index = levels.findIndex((level) => x < level.end);
    return index < 0 ? levels.length - 1 : index;
  };

  function challengeComplete(index) {
    return challengeProgress[index] >= levels[index].target;
  }

  function racePosition() {
    return 1 + rivals.filter((rival) => rival.x > player.x).length;
  }

  function recordChallenge(kind, x) {
    const index = levelAt(x);
    if (levels[index].challenge !== kind || challengeComplete(index)) return;
    challengeProgress[index] += 1;
    if (challengeComplete(index)) setMessage(`⭐ Uitdaging gehaald: ${levels[index].label}!`);
  }

  function setMessage(text, seconds = 2.5) {
    $('statusMessage').textContent = text;
    messageTimer = seconds;
  }

  function updateHud() {
    const playerX = player ? player.x : 0;
    const levelIndex = levelAt(playerX);
    const level = levels[levelIndex];
    $('levelLabel').textContent = `${levelIndex + 1} / ${levels.length}`;
    $('livesLabel').textContent = '❤️'.repeat(Math.max(0, lives)) + '🖤'.repeat(Math.max(0, 3 - lives));
    $('gemsLabel').textContent = `${gemsCollected} / ${REQUIRED_GEMS}`;
    $('chestsLabel').textContent = `${chestsOpened} / ${chestSpots.length}`;
    const percentage = Math.round((playerX / WORLD_WIDTH) * 100);
    $('distanceText').textContent = `${percentage}%`;
    $('distanceBar').style.width = `${percentage}%`;
    $('challengeText').textContent = `🎯 ${level.name}: ${level.label} (${Math.min(challengeProgress[levelIndex], level.target)}/${level.target})`;
    const standings = [...rivals, { name: 'Jij', x: playerX, emoji: '🧑‍🚀' }]
      .sort((a, b) => b.x - a.x);
    $('raceText').textContent = `🏁 Plek ${racePosition()}/${standings.length} · ${standings.map((racer) => `${racer.emoji} ${racer.name} ${Math.round(racer.x / RACE_FINISH_X * 100)}%`).join('  ')}`;
  }

  function showOverlay(html) {
    $('dialog').innerHTML = html;
    $('overlay').hidden = false;
  }

  function hideOverlay() { $('overlay').hidden = true; }

  function createPlayer() {
    return { x: 90, y: GROUND_Y - 49, w: 32, h: 49, vx: 0, vy: 0, grounded: false, facing: 1, walkCycle: 0 };
  }

  function resetWorld() {
    player = createPlayer();
    cameraX = 0;
    lives = 3;
    gemsCollected = 0;
    chestsOpened = 0;
    challengeProgress = levels.map(() => 0);
    activeLevelIndex = 0;
    rivals = rivalData.map((rival) => ({ ...rival, x: 80, finished: false }));
    checkpointX = 80;
    elapsed = 0;
    invulnerable = 0;
    gems = gemSpots.map(([x,y], index) => ({ x, y, got: false, phase: index }));
    chests = chestSpots.map((x) => ({ x, open: false }));
    enemies = [
      [530,475,650,55],[1150,1080,1370,72],[1990,1810,2200,70],[2780,2660,2920,86],
      [3550,3370,3770,86],[4330,4200,4600,95],[5140,4900,5350,100],[5940,5750,6130,115]
    ].map(([x,min,max,speed]) => ({ x, min, max, speed, direction: 1, alive: true, y: GROUND_Y - 27 }));
    particles = [];
    clouds = Array.from({ length: 12 }, (_, i) => ({ x: i * 190 + random(-30, 30), y: random(55, 165), scale: random(.7, 1.35) }));
    Object.keys(keys).forEach((key) => { keys[key] = false; });
    state = 'playing';
    hideOverlay();
    setMessage('Ontdek de wereld! Verzamel kristallen en zoek schatten.');
    updateHud();
    lastTime = performance.now();
  }

  function intersects(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function addParticles(x, y, color, count = 9) {
    for (let i = 0; i < count; i += 1) {
      particles.push({ x, y, vx: random(-140,140), vy: random(-190,30), life: random(.35,.8), maxLife: .8, color });
    }
  }

  function loseLife() {
    if (invulnerable > 0) return;
    lives -= 1;
    if (lives <= 0) {
      state = 'gameover';
      updateHud();
      showOverlay(`<div class="hero-emoji">😵</div><h2>GAME OVER</h2><p>Je eindigde op plek ${racePosition()}/4. Je verzamelde ${gemsCollected} kristallen en opende ${chestsOpened} schatkisten.</p><button class="primary-button" data-action="restart">↻ Probeer opnieuw</button>`);
      return;
    }
    player.x = checkpointX;
    player.y = GROUND_Y - player.h;
    player.vx = 0;
    player.vy = 0;
    invulnerable = 2;
    cameraX = clamp(player.x - 330, 0, WORLD_WIDTH - W);
    setMessage('Oeps! Je bent terug bij je laatste checkpoint.');
    updateHud();
  }

  function winGame() {
    state = 'won';
    const completedChallenges = challengeProgress.filter((progress, index) => progress >= levels[index].target).length;
    showOverlay(`<div class="hero-emoji">🏆</div><h2>WILD WORLD VOLTOOID!</h2><p>Je eindigde op plek ${racePosition()}/4 en bereikte het magische portaal!</p><p>🎯 Uitdagingen: ${completedChallenges}/${levels.length} · 💎 Kristallen: ${gemsCollected} · 🧰 Schatten: ${chestsOpened}</p><button class="primary-button" data-action="restart">🌍 Speel opnieuw</button>`);
  }

  function update(dt) {
    elapsed += dt;
    if (messageTimer > 0) messageTimer -= dt;
    if (invulnerable > 0) invulnerable -= dt;

    const direction = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    player.vx = direction * 275;
    if (direction !== 0) {
      player.facing = direction;
      player.walkCycle += dt * 12;
    }

    const previousBottom = player.y + player.h;
    player.x = clamp(player.x + player.vx * dt, 0, WORLD_WIDTH - player.w);
    player.vy += 1550 * dt;
    player.y += player.vy * dt;
    player.grounded = false;

    if (player.y + player.h >= GROUND_Y && previousBottom <= GROUND_Y + 12 && player.vy >= 0) {
      player.y = GROUND_Y - player.h;
      player.vy = 0;
      player.grounded = true;
    }

    for (const platform of platforms) {
      const overlapsX = player.x + player.w > platform.x && player.x < platform.x + platform.w;
      if (overlapsX && previousBottom <= platform.y + 9 && player.y + player.h >= platform.y && player.vy >= 0) {
        player.y = platform.y - player.h;
        player.vy = 0;
        player.grounded = true;
      }
    }

    if (keys.jump && player.grounded) {
      player.vy = -650;
      player.grounded = false;
      keys.jump = false;
    }

    for (const x of trampolineSpots) {
      const pad = { x, y: GROUND_Y - 13, w: 55, h: 13 };
      if (intersects(player, pad) && player.vy >= 0 && previousBottom <= GROUND_Y + 5) {
        player.vy = -890;
        player.grounded = false;
        addParticles(x + 27, GROUND_Y - 10, '#b1fd87', 12);
        setMessage('BOING! SUPERSPRONG!');
      }
    }

    if (player.y > H + 100) {
      loseLife();
      return;
    }

    for (const x of checkpointSpots) {
      if (player.x > x && checkpointX < x + 20) {
        checkpointX = x + 20;
        setMessage('🚩 CHECKPOINT BEREIKT!');
      }
    }

    for (const gem of gems) {
      if (!gem.got && Math.hypot(player.x + player.w / 2 - gem.x, player.y + player.h / 2 - gem.y) < 30) {
        gem.got = true;
        gemsCollected += 1;
        recordChallenge('gems', gem.x);
        addParticles(gem.x, gem.y, '#62f4ff', 12);
        setMessage(`💎 Kristal verzameld! ${gemsCollected}/${REQUIRED_GEMS}`);
      }
    }

    for (const chest of chests) {
      if (!chest.open && Math.abs(player.x + player.w / 2 - chest.x) < 34 && player.y + player.h > GROUND_Y - 55) {
        chest.open = true;
        chestsOpened += 1;
        gemsCollected += 3;
        recordChallenge('chests', chest.x);
        addParticles(chest.x, GROUND_Y - 30, '#ffd56d', 17);
        setMessage('🧰 SCHATKIST! +3 KRISTALLEN!');
      }
    }

    for (const enemy of enemies) {
      if (!enemy.alive) continue;
      enemy.x += enemy.speed * enemy.direction * dt;
      if (enemy.x < enemy.min || enemy.x > enemy.max) {
        enemy.direction *= -1;
        enemy.x = clamp(enemy.x, enemy.min, enemy.max);
      }
      const enemyBox = { x: enemy.x, y: enemy.y, w: 30, h: 27 };
      if (intersects(player, enemyBox)) {
        if (player.vy > 70 && previousBottom < enemy.y + 16) {
          enemy.alive = false;
          player.vy = -390;
          recordChallenge('enemies', enemy.x);
          addParticles(enemy.x + 15, enemy.y, '#91ec75', 15);
          setMessage('👾 MONSTER VERSLAGEN!');
        } else {
          loseLife();
          if (state !== 'playing') return;
        }
      }
    }

    for (const x of spikeSpots) {
      if (intersects(player, { x, y: GROUND_Y - 27, w: 24, h: 27 })) {
        loseLife();
        if (state !== 'playing') return;
      }
    }

    if (player.x > WORLD_WIDTH - 280 && gemsCollected < REQUIRED_GEMS) {
      $('statusMessage').textContent = `🔒 Verzamel nog ${REQUIRED_GEMS - gemsCollected} kristallen om het portaal te openen!`;
    } else if (messageTimer <= 0) {
      $('statusMessage').textContent = 'Verken de wereld en zoek naar schatten!';
    }

    if (player.x > RACE_FINISH_X && gemsCollected >= REQUIRED_GEMS && player.y + player.h >= GROUND_Y - 5) {
      winGame();
      return;
    }

    for (const rival of rivals) {
      rival.x = Math.min(RACE_FINISH_X, rival.x + rival.speed * dt);
    }

    const reachedLevelIndex = levelAt(player.x);
    while (activeLevelIndex < reachedLevelIndex) {
      const previousLevel = levels[activeLevelIndex];
      setMessage(challengeComplete(activeLevelIndex)
        ? `🏆 Level ${activeLevelIndex + 1} gehaald! ${previousLevel.name}`
        : `➡️ Volgende level! Uitdaging gemist: ${previousLevel.label}.`);
      activeLevelIndex += 1;
    }

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const particle = particles[i];
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 390 * dt;
      particle.life -= dt;
      if (particle.life <= 0) particles.splice(i, 1);
    }

    const targetCamera = clamp(player.x - 330, 0, WORLD_WIDTH - W);
    cameraX += (targetCamera - cameraX) * Math.min(1, dt * 7);
    updateHud();
  }

  function roundedRect(x, y, width, height, radius, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fill();
  }

  function drawSky() {
    const biome = biomeAt(cameraX + W / 2);
    const gradient = ctx.createLinearGradient(0, 0, 0, H);
    gradient.addColorStop(0, biome.sky[0]);
    gradient.addColorStop(1, biome.sky[1]);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#fff4c4a0';
    ctx.beginPath();
    ctx.arc(730, 92, 42, 0, Math.PI * 2);
    ctx.fill();

    for (const cloud of clouds) {
      const x = ((cloud.x - cameraX * .23) % (W + 220) + W + 220) % (W + 220) - 110;
      ctx.fillStyle = '#ffffff52';
      ctx.beginPath();
      ctx.ellipse(x, cloud.y, 43 * cloud.scale, 12 * cloud.scale, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 24 * cloud.scale, cloud.y - 9 * cloud.scale, 24 * cloud.scale, 17 * cloud.scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = biome.name.includes('VULKAAN') ? '#452e40' : '#668d9380';
    for (let i = 0; i < 8; i += 1) {
      const x = ((i * 190 - cameraX * .38) % (W + 260) + W + 260) % (W + 260) - 120;
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y);
      ctx.lineTo(x + 95, 195 + (i % 3) * 38);
      ctx.lineTo(x + 215, GROUND_Y);
      ctx.fill();
    }
  }

  function drawGround() {
    for (const biome of biomes) {
      const x = biome.start - cameraX;
      const width = biome.end - biome.start;
      if (x + width < 0 || x > W) continue;
      ctx.fillStyle = biome.ground;
      ctx.fillRect(x, GROUND_Y, width, H - GROUND_Y);
      ctx.fillStyle = biome.grass;
      ctx.fillRect(x, GROUND_Y, width, 8);
      ctx.fillStyle = '#ffffff20';
      for (let i = 0; i < Math.floor(width / 35); i += 1) {
        const detailX = x + i * 35 + (i % 3) * 5;
        if (detailX > -20 && detailX < W + 20) ctx.fillRect(detailX, GROUND_Y + 18 + (i % 3) * 14, 12, 3);
      }
    }
  }

  function drawTree(worldX, kind) {
    const x = worldX - cameraX;
    if (x < -90 || x > W + 90) return;
    if (kind === 'forest') {
      ctx.fillStyle = '#755039'; ctx.fillRect(x - 8, GROUND_Y - 57, 16, 57);
      ctx.fillStyle = '#246d40';
      ctx.beginPath();
      ctx.arc(x, GROUND_Y - 72, 35, 0, Math.PI * 2);
      ctx.arc(x - 20, GROUND_Y - 52, 24, 0, Math.PI * 2);
      ctx.arc(x + 22, GROUND_Y - 54, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#55a951'; ctx.beginPath(); ctx.arc(x - 9, GROUND_Y - 83, 16, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'ice') {
      ctx.fillStyle = '#326d81'; ctx.beginPath(); ctx.moveTo(x, GROUND_Y - 90); ctx.lineTo(x - 26, GROUND_Y); ctx.lineTo(x + 26, GROUND_Y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e3f9ff'; ctx.beginPath(); ctx.moveTo(x, GROUND_Y - 90); ctx.lineTo(x - 11, GROUND_Y - 49); ctx.lineTo(x, GROUND_Y - 58); ctx.lineTo(x + 12, GROUND_Y - 48); ctx.closePath(); ctx.fill();
    }
  }

  function drawDecorations() {
    for (let x = 90; x < 1600; x += 210) drawTree(x, 'forest');
    for (let x = 1750; x < 3200; x += 260) {
      const screenX = x - cameraX;
      if (screenX > -90 && screenX < W + 90) {
        ctx.fillStyle = '#459c4b'; ctx.fillRect(screenX - 5, GROUND_Y - 37, 10, 37);
        ctx.fillStyle = '#38974a'; ctx.beginPath(); ctx.arc(screenX, GROUND_Y - 38, 17, 0, Math.PI * 2); ctx.fill();
      }
    }
    for (let x = 3300; x < 4800; x += 235) drawTree(x, 'ice');
    for (let x = 4920; x < WORLD_WIDTH; x += 260) {
      const screenX = x - cameraX;
      if (screenX > -60 && screenX < W + 60) {
        ctx.fillStyle = '#e47b42'; ctx.beginPath(); ctx.moveTo(screenX, GROUND_Y); ctx.lineTo(screenX + 27, GROUND_Y - 55); ctx.lineTo(screenX + 53, GROUND_Y); ctx.fill();
        ctx.fillStyle = '#ffca76'; ctx.fillRect(screenX + 24, GROUND_Y - 12, 7, 12);
      }
    }
  }

  function drawPlatforms() {
    for (const platform of platforms) {
      const x = platform.x - cameraX;
      if (x + platform.w < 0 || x > W) continue;
      const biome = biomeAt(platform.x);
      roundedRect(x, platform.y, platform.w, platform.h, 5, biome.ground);
      ctx.fillStyle = biome.grass; ctx.fillRect(x, platform.y, platform.w, 6);
      ctx.fillStyle = '#ffffff24'; ctx.fillRect(x + 10, platform.y + 9, platform.w - 20, 3);
    }
  }

  function drawGems() {
    for (const gem of gems) {
      if (gem.got) continue;
      const x = gem.x - cameraX;
      if (x < -20 || x > W + 20) continue;
      const y = gem.y + Math.sin(elapsed * 3 + gem.phase) * 5;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(elapsed * .7);
      ctx.shadowBlur = 15; ctx.shadowColor = '#44edff'; ctx.fillStyle = '#58f0ff';
      ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(9, 0); ctx.lineTo(0, 12); ctx.lineTo(-9, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(-2, -6, 3, 7);
      ctx.restore();
    }
  }

  function drawObjects() {
    for (const x of spikeSpots) {
      const screenX = x - cameraX;
      if (screenX < -30 || screenX > W + 30) continue;
      for (let offset = 0; offset < 24; offset += 19) {
        ctx.fillStyle = '#d5e0e0'; ctx.strokeStyle = '#6b7581'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(screenX + offset, GROUND_Y); ctx.lineTo(screenX + offset + 10, GROUND_Y - 27); ctx.lineTo(screenX + offset + 19, GROUND_Y); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
    for (const x of trampolineSpots) {
      const screenX = x - cameraX;
      if (screenX < -70 || screenX > W + 70) continue;
      roundedRect(screenX, GROUND_Y - 13, 55, 13, 5, '#39485b');
      ctx.fillStyle = '#b2fa73'; ctx.fillRect(screenX + 4, GROUND_Y - 17, 47, 5);
    }
    for (const chest of chests) {
      const x = chest.x - cameraX;
      if (x < -40 || x > W + 40) continue;
      roundedRect(x - 17, GROUND_Y - 32, 34, 27, 5, chest.open ? '#987a3c' : '#a66a27');
      ctx.fillStyle = '#f9c64b'; ctx.fillRect(x - 18, GROUND_Y - 33, 36, 7);
      ctx.fillStyle = '#edda85'; ctx.fillRect(x - 3, GROUND_Y - 26, 6, 11);
    }
    for (const x of checkpointSpots) {
      const screenX = x - cameraX;
      if (screenX < -20 || screenX > W + 20) continue;
      ctx.fillStyle = '#e4e6d7'; ctx.fillRect(screenX, GROUND_Y - 69, 5, 69);
      ctx.fillStyle = checkpointX >= x + 20 ? '#69dd79' : '#e9ba5a';
      ctx.beginPath(); ctx.moveTo(screenX + 5, GROUND_Y - 68); ctx.lineTo(screenX + 43, GROUND_Y - 54); ctx.lineTo(screenX + 5, GROUND_Y - 40); ctx.closePath(); ctx.fill();
    }
    for (const enemy of enemies) {
      if (!enemy.alive) continue;
      const x = enemy.x - cameraX;
      if (x < -40 || x > W + 40) continue;
      ctx.save(); ctx.translate(x + 15, enemy.y + 13);
      ctx.shadowBlur = 8; ctx.shadowColor = '#5cdb6e'; ctx.fillStyle = '#5abe62';
      ctx.beginPath(); ctx.ellipse(0, 0, 16, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-6, -3, 4, 0, Math.PI * 2); ctx.arc(6, -3, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#263a2d'; ctx.beginPath(); ctx.arc(-5, -3, 1.8, 0, Math.PI * 2); ctx.arc(7, -3, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    for (const rival of rivals) {
      const x = rival.x - cameraX;
      if (x < -40 || x > W + 40) continue;
      ctx.save();
      ctx.translate(x + 15, GROUND_Y - 38);
      ctx.fillStyle = rival.color;
      ctx.beginPath(); ctx.arc(0, 8, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#26384b';
      ctx.fillRect(-7, 17, 5, 12); ctx.fillRect(3, 17, 5, 12);
      ctx.font = '18px system-ui'; ctx.textAlign = 'center'; ctx.fillText(rival.emoji, 0, 6);
      ctx.font = 'bold 9px system-ui'; ctx.fillStyle = '#fff'; ctx.fillText(rival.name, 0, -9);
      ctx.restore();
    }
    const portalX = WORLD_WIDTH - 160 - cameraX;
    if (portalX > -70 && portalX < W + 70) {
      ctx.save(); ctx.translate(portalX, GROUND_Y - 73); ctx.shadowBlur = 25; ctx.shadowColor = '#8c65f8';
      ctx.strokeStyle = '#b89aff'; ctx.lineWidth = 12; ctx.beginPath(); ctx.ellipse(0, 39, 29, 39, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#533f9e99'; ctx.beginPath(); ctx.ellipse(0, 39, 19, 29, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center'; ctx.fillText(gemsCollected >= REQUIRED_GEMS ? 'OPEN' : 'LOCKED', portalX, GROUND_Y - 125);
    }
  }

  function drawPlayer() {
    if (!player || (invulnerable > 0 && Math.floor(elapsed * 12) % 2 === 0)) return;
    const x = player.x - cameraX;
    ctx.save(); ctx.translate(x + player.w / 2, player.y);
    if (player.facing < 0) ctx.scale(-1, 1);
    const legSwing = Math.sin(player.walkCycle) * 4 * (player.grounded ? 1 : 0);
    ctx.fillStyle = '#e45b55'; ctx.beginPath(); ctx.moveTo(-9, 15); ctx.lineTo(-17, 41 + Math.sin(player.walkCycle) * 4); ctx.lineTo(4, 38); ctx.lineTo(10, 15); ctx.fill();
    roundedRect(-10, 36, 8, 12 + legSwing, 3, '#334360');
    roundedRect(3, 36, 8, 12 - legSwing, 3, '#334360');
    roundedRect(-12, 10, 24, 30, 7, '#3985dc');
    ctx.fillStyle = '#f6c99c'; ctx.beginPath(); ctx.arc(0, 1, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5a382a'; ctx.beginPath(); ctx.arc(0, -3, 13, Math.PI, Math.PI * 2); ctx.fill(); ctx.fillRect(-12, -4, 5, 8);
    ctx.fillStyle = '#7ed6fa'; ctx.fillRect(-8, 13, 16, 5);
    ctx.fillStyle = '#26384b'; ctx.fillRect(4, 0, 3, 3);
    roundedRect(-17, 17, 7, 17, 3, '#e7b54e');
    ctx.restore();
  }

  function draw() {
    drawSky(); drawDecorations(); drawGround(); drawPlatforms(); drawGems(); drawObjects(); drawPlayer();
    for (const particle of particles) {
      ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      ctx.fillStyle = particle.color;
      ctx.beginPath(); ctx.arc(particle.x - cameraX, particle.y, 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    roundedRect(14, 14, 165, 34, 9, '#172c3b99');
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'left'; ctx.fillText(biomeAt(cameraX + W / 2).name, 26, 36);
  }

  function openMap() {
    if (state !== 'playing') return;
    state = 'paused';
    const cards = levels.map((level, index) => {
      const colors = ['#397d47','#bc8b50','#719eaf','#814538'];
      const biomeIndex = Math.floor(index / 2);
      return `<div style="padding:12px 4px;border-radius:9px;background:${colors[biomeIndex]};font-size:11px;font-weight:800">${index + 1}. ${level.name}<br><small>${challengeComplete(index) ? '⭐ Uitdaging gehaald' : level.label}</small></div>`;
    }).join('');
    showOverlay(`<h2>🗺️ LEVELKAART</h2><p>Voltooi de uitdaging van elk level en race tegen Nova, Bliksem en Pixel.</p><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:14px 0">${cards}</div><p>Verzamel ${REQUIRED_GEMS} kristallen om het portaal te openen.</p><button class="primary-button" data-action="resume">Terug naar de wereld</button>`);
  }

  function handleOverlayClick(event) {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    if (button.dataset.action === 'start' || button.dataset.action === 'restart') resetWorld();
    if (button.dataset.action === 'resume') {
      state = 'playing';
      hideOverlay();
      lastTime = performance.now();
    }
  }

  $('overlay').addEventListener('click', handleOverlayClick);
  $('startButton').addEventListener('click', resetWorld);
  $('restartButton').addEventListener('click', () => {
    resetWorld();
    showOverlay(`<h2>🌍 NIEUW AVONTUUR</h2><p>Je wereld is opnieuw begonnen. Veel plezier!</p><button class="primary-button" data-action="resume">Verder spelen</button>`);
    state = 'paused';
  });
  $('pauseButton').addEventListener('click', () => {
    if (state === 'playing') {
      state = 'paused';
      showOverlay(`<h2>Ⅱ GEPAUZEERD</h2><p>Even op adem komen. Je avontuur wacht op je.</p><button class="primary-button" data-action="resume">▶ Verder spelen</button>`);
    } else if (state === 'paused') {
      state = 'playing'; hideOverlay(); lastTime = performance.now();
    }
  });
  $('mapButton').addEventListener('click', openMap);

  const keyMap = { arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', arrowup: 'jump', w: 'jump', ' ': 'jump' };
  window.addEventListener('keydown', (event) => {
    const key = keyMap[event.key.toLowerCase()];
    if (key) {
      event.preventDefault();
      keys[key] = true;
    }
  });
  window.addEventListener('keyup', (event) => {
    const key = keyMap[event.key.toLowerCase()];
    if (key) keys[key] = false;
  });
  window.addEventListener('blur', () => Object.keys(keys).forEach((key) => { keys[key] = false; }));

  document.querySelectorAll('[data-control]').forEach((button) => {
    const control = button.dataset.control === 'up' ? 'jump' : button.dataset.control;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      keys[control] = true;
      try { button.setPointerCapture(event.pointerId); } catch { /* Sommige browsers ondersteunen dit niet. */ }
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((type) => {
      button.addEventListener(type, () => { keys[control] = false; });
    });
  });

  function frame(now) {
    const dt = Math.min(0.035, (now - lastTime) / 1000 || 0);
    lastTime = now;
    if (state === 'playing') update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  resetWorld();
  state = 'menu';
  showOverlay(`<div class="hero-emoji">🌳 🏜️ ❄️ 🌋</div><p class="eyebrow">JOUW AVONTUUR BEGINT HIER</p><h2>WILD WORLD</h2><p>Race door 8 levels, voltooi unieke uitdagingen, versla monsters en haal drie rivalen in!</p><div class="feature-list"><span>🗺️ 8 levels</span><span>🏁 3 rivalen</span><span>🎯 leveluitdagingen</span><span>💎 geheime schatten</span></div><button class="primary-button" data-action="start">▶ Start avontuur</button>`);
  lastTime = performance.now();
  requestAnimationFrame(frame);
})();

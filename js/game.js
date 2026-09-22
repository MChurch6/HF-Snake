"use strict";

const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");
const shell = document.querySelector("#gameShell");
const scoreEl = document.querySelector("#score");
const bestEl = document.querySelector("#best");
const startScreen = document.querySelector("#startScreen");
const modal = document.querySelector("#gameOverModal");
const finalScore = document.querySelector("#finalScore");
const resultMessage = document.querySelector("#resultMessage");
const shareStatus = document.querySelector("#shareStatus");
const pauseBadge = document.querySelector("#pauseBadge");
const soundToggle = document.querySelector("#soundToggle");
const logo = new Image();
logo.src = "assets/HF_Logo_White.png";

const COLS = 20;
const BASE_STEP = 155;
const MIN_STEP = 64;
const STORAGE_KEY = "hf-snake-best";
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
let size = 500, cell = size / COLS, dpr = 1;
let snake = [], previousSnake = [], food = {x:14,y:10};
let direction = {x:1,y:0}, queuedDirection = {x:1,y:0};
let score = 0, best = Number(localStorage.getItem(STORAGE_KEY) || 0);
let running = false, paused = false, lastFrame = 0, accumulator = 0;
let particles = [], flash = 0, audioContext = null, soundOn = true;

bestEl.textContent = best;

function resizeCanvas(){
  const rect = shell.getBoundingClientRect();
  size = Math.floor(rect.width); dpr = Math.min(devicePixelRatio || 1,2);
  canvas.width = Math.round(size*dpr); canvas.height = Math.round(size*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0); cell = size/COLS;
  draw(1);
}

function reset(){
  snake = [{x:9,y:10},{x:8,y:10},{x:7,y:10},{x:6,y:10}];
  previousSnake = snake.map(p=>({...p}));
  direction = {x:1,y:0}; queuedDirection = {x:1,y:0};
  score = 0; scoreEl.textContent = "0"; particles = []; flash = 0;
  spawnFood(); accumulator = 0;
}

function start(){
  reset(); startScreen.classList.add("hidden"); modal.close();
  running = true; paused = false; pauseBadge.hidden = true; lastFrame = performance.now();
  ensureAudio(); requestAnimationFrame(loop);
}

function spawnFood(){
  const free=[];
  for(let y=1;y<COLS-1;y++) for(let x=1;x<COLS-1;x++) if(!snake.some(p=>p.x===x&&p.y===y)) free.push({x,y});
  food = free[Math.floor(Math.random()*free.length)] || {x:1,y:1};
}

function setDirection(x,y){
  if(!running) return;
  if(x===-direction.x && y===-direction.y) return;
  queuedDirection={x,y};
}

function step(){
  previousSnake = snake.map(p=>({...p})); direction=queuedDirection;
  const head={x:snake[0].x+direction.x,y:snake[0].y+direction.y};
  if(head.x<0||head.y<0||head.x>=COLS||head.y>=COLS||snake.some(p=>p.x===head.x&&p.y===head.y)){endGame();return;}
  snake.unshift(head);
  if(head.x===food.x&&head.y===food.y){
    score++; scoreEl.textContent=score; burst(food.x+.5,food.y+.5); flash=1; playCollect();
    if(score>best){best=score;bestEl.textContent=best;localStorage.setItem(STORAGE_KEY,String(best));}
    spawnFood();
  } else snake.pop();
}

function loop(now){
  if(!running) return;
  const delta=Math.min(now-lastFrame,100); lastFrame=now;
  if(!paused){
    accumulator+=delta; const stepTime=Math.max(MIN_STEP,BASE_STEP-score*3.4);
    while(accumulator>=stepTime&&running){step();accumulator-=stepTime;}
    updateParticles(delta); flash=Math.max(0,flash-delta/220); draw(reduceMotion?1:accumulator/stepTime);
  }
  requestAnimationFrame(loop);
}

function draw(alpha){
  ctx.clearRect(0,0,size,size);
  const gradient=ctx.createRadialGradient(size*.5,size*.2,0,size*.5,size*.5,size*.75);
  gradient.addColorStop(0,"#0b3d7b");gradient.addColorStop(1,"#031f47");ctx.fillStyle=gradient;ctx.fillRect(0,0,size,size);
  ctx.strokeStyle="rgba(255,255,255,.035)";ctx.lineWidth=1;
  for(let i=1;i<COLS;i++){ctx.beginPath();ctx.moveTo(i*cell,0);ctx.lineTo(i*cell,size);ctx.stroke();ctx.beginPath();ctx.moveTo(0,i*cell);ctx.lineTo(size,i*cell);ctx.stroke();}
  drawFood();
  for(let i=snake.length-1;i>=0;i--){
    const current=snake[i], old=previousSnake[i]||previousSnake[previousSnake.length-1]||current;
    const x=(old.x+(current.x-old.x)*alpha)*cell, y=(old.y+(current.y-old.y)*alpha)*cell;
    drawSegment(x,y,i===0,i);
  }
  particles.forEach(p=>{ctx.globalAlpha=Math.max(0,p.life);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x*cell,p.y*cell,p.r,0,Math.PI*2);ctx.fill();});ctx.globalAlpha=1;
  if(flash){ctx.fillStyle=`rgba(255,255,255,${flash*.11})`;ctx.fillRect(0,0,size,size);}
}

function drawSegment(x,y,isHead,index){
  const pad=cell*.1, radius=cell*(isHead?.36:.31);
  ctx.save();ctx.shadowColor="rgba(255,255,255,.28)";ctx.shadowBlur=isHead?12:7;ctx.fillStyle=index%2?"#eaf4ff":"#fff";
  roundRect(ctx,x+pad,y+pad,cell-pad*2,cell-pad*2,radius);ctx.fill();ctx.shadowBlur=0;
  if(isHead){
    const perp={x:-direction.y,y:direction.x}, front={x:direction.x,y:direction.y};
    for(const side of [-1,1]){const ex=x+cell*.5+perp.x*cell*.19*side+front.x*cell*.19,ey=y+cell*.5+perp.y*cell*.19*side+front.y*cell*.19;ctx.fillStyle="#052e66";ctx.beginPath();ctx.arc(ex,ey,cell*.055,0,Math.PI*2);ctx.fill();}
  }ctx.restore();
}

function drawFood(){
  const cx=(food.x+.5)*cell,cy=(food.y+.5)*cell,pulse=1+Math.sin(performance.now()/260)*.045;
  ctx.save();ctx.translate(cx,cy);ctx.scale(pulse,pulse);ctx.shadowColor="rgba(116,190,255,.8)";ctx.shadowBlur=18;
  ctx.beginPath();ctx.arc(0,0,cell*.43,0,Math.PI*2);ctx.fillStyle="rgba(255,255,255,.13)";ctx.fill();ctx.shadowBlur=0;
  if(logo.complete)ctx.drawImage(logo,-cell*.34,-cell*.28,cell*.68,cell*.56);ctx.restore();
}

function roundRect(c,x,y,w,h,r){c.beginPath();c.roundRect(x,y,w,h,r);}
function burst(x,y){for(let i=0;i<16;i++){const a=Math.random()*Math.PI*2,s=.0025+Math.random()*.004;particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:1,r:1.5+Math.random()*2.5,color:i%3?"#fff":"#79bdff"});}}
function updateParticles(ms){particles.forEach(p=>{p.x+=p.vx*ms;p.y+=p.vy*ms;p.vy+=.000006*ms;p.life-=ms/520;});particles=particles.filter(p=>p.life>0);}

function endGame(){
  running=false;playGameOver();finalScore.textContent=score;
  resultMessage.textContent=score===best&&score>0?"New best! HF logos collected.":"HF logos collected";
  shareStatus.textContent="";setTimeout(()=>modal.showModal(),180);
}

function togglePause(){if(!running)return;paused=!paused;pauseBadge.hidden=!paused;if(!paused){lastFrame=performance.now();}}
function ensureAudio(){if(!soundOn)return;audioContext ||= new (window.AudioContext||window.webkitAudioContext)();if(audioContext.state==="suspended")audioContext.resume();}
function tone(freq,start,duration,volume=.045){if(!soundOn)return;ensureAudio();const o=audioContext.createOscillator(),g=audioContext.createGain();o.connect(g);g.connect(audioContext.destination);o.frequency.value=freq;g.gain.setValueAtTime(volume,audioContext.currentTime+start);g.gain.exponentialRampToValueAtTime(.001,audioContext.currentTime+start+duration);o.start(audioContext.currentTime+start);o.stop(audioContext.currentTime+start+duration);}
function playCollect(){tone(520,0,.08);tone(760,.055,.12,.035)}
function playGameOver(){tone(330,0,.18);tone(220,.14,.32)}

async function share(){
  const text=`I collected ${score} HF logos in HF Snake! Can you beat my score?`;
  try{if(navigator.share)await navigator.share({title:"HF Snake",text,url:location.href});else{await navigator.clipboard.writeText(`${text} ${location.href}`);shareStatus.textContent="Score copied to clipboard!";}}catch(err){if(err.name!=="AbortError")shareStatus.textContent="Sharing isn't available on this device.";}
}

document.querySelector("#startButton").addEventListener("click",start);
document.querySelector("#restartButton").addEventListener("click",start);
document.querySelector("#shareButton").addEventListener("click",share);
document.querySelectorAll("[data-direction]").forEach(button=>button.addEventListener("pointerdown",e=>{e.preventDefault();const map={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};setDirection(...map[button.dataset.direction]);}));
soundToggle.addEventListener("click",()=>{soundOn=!soundOn;soundToggle.textContent=soundOn?"on":"off";soundToggle.setAttribute("aria-pressed",String(soundOn));if(soundOn)ensureAudio();});
addEventListener("keydown",e=>{const keys={ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1],ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0]};if(keys[e.key]){e.preventDefault();setDirection(...keys[e.key]);}if(e.code==="Space"){e.preventDefault();togglePause();}if(e.key==="Enter"&&!running)start();});
let touchStart=null;shell.addEventListener("pointerdown",e=>{touchStart={x:e.clientX,y:e.clientY};});shell.addEventListener("pointerup",e=>{if(!touchStart)return;const dx=e.clientX-touchStart.x,dy=e.clientY-touchStart.y;touchStart=null;if(Math.hypot(dx,dy)<24)return;if(Math.abs(dx)>Math.abs(dy))setDirection(Math.sign(dx),0);else setDirection(0,Math.sign(dy));});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&running&&!paused)togglePause();});
new ResizeObserver(resizeCanvas).observe(shell);logo.addEventListener("load",()=>draw(1));reset();resizeCanvas();
if("serviceWorker" in navigator)addEventListener("load",()=>navigator.serviceWorker.register("service-worker.js").catch(()=>{}));

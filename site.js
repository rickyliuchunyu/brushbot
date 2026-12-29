'use strict';
const one = (query, parent = document) => parent.querySelector(query);
const all = (query, parent = document) => [...parent.querySelectorAll(query)];
const motionOK = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;
let chinese = false;
const local = (en, zh) => chinese ? zh : en;
const svgElement = tag => document.createElementNS('http://www.w3.org/2000/svg', tag);

for (const link of all('a[href^="https:"], a[target="_blank"]')) {
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
}
const menu = one('#menu'), nav = one('nav');
function toggleNav(open) {
  menu.setAttribute('aria-expanded', open);
  nav.classList.toggle('open', open);
}
menu.addEventListener('click', () => toggleNav(!nav.classList.contains('open')));
document.addEventListener('click', e => {
  if (!menu.contains(e.target)) toggleNav(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && nav.classList.contains('open')) {
    toggleNav(false);
    menu.focus();
  }
});
const links = all('nav a');
function markSection() {
  const nearEnd = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
  const current = nearEnd ? links.at(-1) : links.filter(a =>
    one(a.hash).getBoundingClientRect().top <= 0.29 * innerHeight + 50
  ).at(-1) || links[0];
  if (current.hasAttribute('aria-current')) return;
  for (const a of links) a.removeAttribute('aria-current');
  current.setAttribute('aria-current','location');
}
window.addEventListener('scroll',markSection,{passive:true});
window.addEventListener('resize',markSection);
markSection();

// The recording has no narration. The adjacent chapter links describe each action.
const movie = one('video'), overlay = one('#playDemo'), chapters = all('[data-start]');
overlay.hidden = false;
movie.controls = false;
function playDemo(time) {
  if (time != null) movie.currentTime = time;
  movie.controls = true;
  overlay.hidden = true;
  movie.play().catch(() => { movie.controls = true; });
}
one('#watch').addEventListener('click', () => playDemo(0));
overlay.addEventListener('click', () => playDemo(0));
chapters.forEach(button => button.addEventListener('click', () => {
  playDemo(Number(button.dataset.start));
  if (movie.getBoundingClientRect().top < one('header').offsetHeight)
    movie.scrollIntoView({block:'center'});
}));
function updatePlayback() {
  const index = movie.paused ? -1 : movie.currentTime >= +chapters[1].dataset.start ? 1 : 0;
  chapters.forEach((chapter,i) => {
    if (i === index) chapter.setAttribute('aria-current','true');
    else chapter.removeAttribute('aria-current');
  });
}
for (const event of ['timeupdate','play','pause','seeked']) movie.addEventListener(event, updatePlayback);
movie.addEventListener('ended', () => {overlay.hidden=false;movie.controls=false;});

// A figure and its explanation always select the same subsystem.
const panels = all('.accordion button');
const figures = all('.technical figure');
function openPanel(index) {
  panels.forEach((button,i) => {
    button.setAttribute('aria-expanded',i===index);
    one('#'+button.getAttribute('aria-controls')).hidden = i!==index;
    figures[i].hidden = i!==index;
  });
}
panels.forEach((button,i) => button.addEventListener('click', () => {
  if (button.getAttribute('aria-expanded') === 'true') {
    one('#'+button.getAttribute('aria-controls')).hidden = true;
    button.setAttribute('aria-expanded','false');
    return;
  }
  openPanel(i);
  if (matchMedia('(max-width:780px)').matches)
    one('.system-grid').scrollIntoView({block:'start'});
  else if (button.getBoundingClientRect().top < one('header').offsetHeight)
    one('.system-grid').scrollIntoView({block:'center'});
}));
all('.hotspot').forEach(link => link.addEventListener('click', () => openPanel(+link.dataset.panel)));

function makeChoices(target, entries, choose) {
  return entries.map((entry,index) => {
    const button = document.createElement('button');
    button.textContent = entry;
    button.addEventListener('click', () => choose(index));
    one(target).append(button);
    return button;
  });
}
function select(buttons,index) {
  buttons.forEach((b,i) => b.setAttribute('aria-pressed',index===i));
}
// Stroke order is preserved. Replay timing is proportional to path length.
const files = ['','xin','yong','hao','wo','jian'];
const chars = ['中','心','永','好','我','建'];
const glyphs = makeChoices('.glyphs',chars,i => loadGlyph(i,true));
const trace = one('#trace'), slider = one('#progress'), count = one('#count'), replay = one('#replay');
const archive = 'https://github.com/HappyEthan/FYP/blob/d904ac9578bde94a2cae5a23d72828258996d474/';
let glyphIndex, paths, totalLength, marker, frame;
function glyphInfo() {
  const measured = glyphIndex===0;
  const prefix = chars[glyphIndex]+'  ·  ';
  one('#pathTitle').textContent = prefix + (measured ?
    local('Measured robot motion','实测机械臂轨迹') : local('Planned template','模板规划轨迹'));
  one('#pathInfo').textContent = measured ?
    local('Run 9 records the robot’s tool center. Raised travel is hidden. The line shows motion, not the ink footprint. Replay speed is illustrative.',
          '第 9 次实验记录了机械臂工具中心的实际位置，已去掉抬笔移动。线条表示运动路径，无法直接推断纸面墨迹。回放速度仅作示意。') :
    local('This XY path comes from the template library. Stroke order follows the plan. Replay speed and line width are illustrative.',
          '该路径取自模板库，按规划顺序展示各笔的 XY 坐标。回放速度和线宽仅作示意。');
}
function loadGlyph(index, animate) {
  stopReplay();
  glyphIndex = index;
  select(glyphs,index);
  glyphInfo();
  const file = files[index];
  const source = one('#pathSource');
  source.href = archive + (index === 0 ?
    'runs/brush2/2026-09-25/11_中字连续方向姿态/raw/21-09-54_中_整字_方向姿态_pi_第9次/actual_tcp.csv' :
    'outputs/stroke_templates/characters/'+file+'_composed_'+(file==='yong'?'20261017_v2':'20261019_v1')+'/fit/paths.csv');
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  trace.replaceChildren();
  totalLength = 0;
  paths = window.strokePaths[chars[index]].map(points => {
    const path = svgElement('path');
    path.setAttribute('d','M'+points.join('L'));
    const guide = path.cloneNode();
    guide.setAttribute('class','outline');
    trace.append(guide,path);
    const start = totalLength;
    const length = path.getTotalLength();
    totalLength += length;
    path.style.strokeDasharray = length+' '+(length+1);
    return {path,length,start};
  });
  marker = svgElement('circle');
  marker.setAttribute('r',2.3);
  trace.append(marker);
  if (animate && motionOK()) startReplay();
  else {drawGlyph(1);replayLabel();}
}
function drawGlyph(fraction) {
  slider.value = Math.round(fraction*1000);
  const position = fraction*totalLength;
  let stroke = 0;
  paths.forEach(({path,length,start},i) => {
    const distance = Math.min(length,Math.max(0,position-start));
    path.style.strokeDashoffset = length-distance;
    path.style.visibility = distance>0 ? 'visible':'hidden';
    if (position>=start) {
      stroke = i;
      const point = path.getPointAtLength(distance);
      marker.setAttribute('cx',point.x);
      marker.setAttribute('cy',point.y);
    }
  });
  count.value = (stroke+1)+' / '+paths.length;
}
function replayLabel() {
  one('span',replay).textContent = frame ? local('Pause','暂停') :
    +slider.value===1000 ? local('Replay','回放') : local('Play','播放');
  one('svg',replay).style.display = frame || +slider.value!==1000 ? 'none':'';
}
function stopReplay() {
  cancelAnimationFrame(frame);
  frame = null;
  replayLabel();
}
function startReplay(from=0) {
  const duration = Math.min(6500,Math.max(3300,totalLength*13));
  const start = performance.now() - duration*from;
  drawGlyph(from);
  function tick(now) {
    const fraction = Math.max(0,Math.min(1,(now-start)/duration));
    drawGlyph(fraction);
    if (fraction<1) frame=requestAnimationFrame(tick);
    else stopReplay();
  }
  frame=requestAnimationFrame(tick);
  replayLabel();
}
slider.addEventListener('input',() => {stopReplay();drawGlyph(slider.value/1000);});
replay.addEventListener('click',() => {
  if (frame) stopReplay();
  else startReplay(+slider.value===1000 ? 0 : slider.value/1000);
});
loadGlyph(0,false);

// Both plots use the same sample index on the sensor clock.
const labels = ['Right dot','Turn & hook','Turn & fall','Left fall','Right fall','Horizontal','Vertical'];
const classes = makeChoices('#strokes',labels,loadSignal);
const time = one('#time'), plot = one('.plot');
let signal;
function labelSignals() {
  classes.forEach((button,i) => {
    button.textContent = chinese ? window.strokeSignals[i].label : labels[i];
  });
}
function loadSignal(index) {
  signal = window.strokeSignals[index];
  select(classes,index);
  const points = signal.points;
  time.max = points.length - 1;
  one('#xy path').setAttribute('d','M'+points.map(([x,y]) => [x,y]).join('L'));
  one('.signal-line').setAttribute('d','M'+points.map((p,i) => [600*i/time.max,180-180*p[2]/450]).join('L'));
  one('#duration').value = signal.duration.toFixed(2)+' s';
  showSample();
}
function showSample() {
  const [x,y,field] = signal.points[time.value];
  const fraction = time.value/time.max;
  one('#xy circle').setAttribute('cx',x);
  one('#xy circle').setAttribute('cy',y);
  one('#cursor').setAttribute('transform','translate('+600*fraction+' 0)');
  one('#sample').style.left = 100*fraction+'%';
  one('#sample').style.top = 100*(1-field/450)+'%';
  one('#instant').value = (signal.duration*fraction).toFixed(2)+' s';
  one('#reading').value = field.toFixed(1)+' µT';
  time.setAttribute('aria-valuetext', one('#instant').value+', '+one('#reading').value);
}
time.addEventListener('input',showSample);
function scrub(e) {
  const box=plot.getBoundingClientRect();
  time.value = Math.round((e.clientX-box.left)/box.width*time.max);
  showSample();
}
plot.addEventListener('pointermove',e => {if(e.pointerType==='mouse'||e.buttons) scrub(e);});
plot.addEventListener('pointerdown',scrub);
loadSignal(1);

const translations = all('[data-zh]').map(el => [el,el.textContent]);
const language = one('#language');
function switchLanguage(zh) {
  chinese=zh;
  document.documentElement.lang = local('en','zh-CN');
  language.lang = local('zh-CN','en');
  language.textContent = local('中文','EN');
  document.title = local('BrushBot — Robotic Calligraphy · HKUST','BrushBot — 磁触觉书法机器人 · 香港科技大学');
  translations.forEach(([el,en]) => el.textContent=local(en,el.dataset.zh));
  labelSignals();
  glyphInfo();
  replayLabel();
  markSection();
}
language.addEventListener('click',() => switchLanguage(!chinese));

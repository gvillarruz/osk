// Illustrated memories for direct review and missing chapter captures. These
// are sampled once into the same luminous grains as the player's recordings.
import { rng, TAU } from './util.js';

const ink = '#332446', gold = '#ffb738', cream = '#fff1bf', peach = '#ffb98b';
const blue = '#4a7cdd', mint = '#7cdeaf', rose = '#f87671', ice = '#98dbff';

export function illustrate(c, key) {
  const rand = rng(132 + key.length);
  c.lineCap = c.lineJoin = 'round';
  const paint = (fill, line, w) => {
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (line) { c.strokeStyle = line; c.lineWidth = w; c.stroke(); }
  };
  const oval = (x, y, a, b, f, r = 0, l, w = 2) => {
    c.beginPath(); c.ellipse(x, y, a, b, r, 0, TAU); paint(f, l, w);
  };
  const path = (s, fill, l, w = 2) => {
    const p = new Path2D(s);
    if (fill) { c.fillStyle = fill; c.fill(p); }
    if (l) { c.strokeStyle = l; c.lineWidth = w; c.stroke(p); }
  };
  const line = (s, l = cream, w = 2) => path(s, null, l, w);
  const at = (x, y, s, draw, flip = false, angle = 0) => {
    c.save(); c.translate(x, y); c.scale(flip ? -s : s, s); c.rotate(angle); draw(); c.restore();
  };
  const star = (x, y, s) => at(x, y, s, () => path('M0 -7 Q1 0 5 0 Q1 0 0 7 Q-1 0 -5 0 Q-1 0 0 -7', cream));
  const daisy = (x, y, s) => at(x, y, s, () => {
    for (let i = 0; i < 9; i++) { c.rotate(TAU / 9); oval(0, -10, 3.9, 8, cream); }
    oval(0, 0, 6, 6, gold);
  });
  function field() {
    line('M15 179 Q135 156 306 180', mint, 3);
    for (let i = 0; i < 29; i++) {
      const x = 23 + rand() * 271, y = 175 + rand() * 9;
      oval(x, y - 6, 2, 5 + rand() * 13, i % 3 ? mint : '#379a90', rand() - .3);
      if (i % 4 === 0) daisy(x, y - 17, .29);
    }
  }
  function head(j, eyesClosed = false) {
    const hair = j ? '#644274' : '#c9552d', shine = j ? '#b275a7' : '#ff9451';
    if (j) {
      for (let i = 8; i >= 0; --i) oval(-20 - 6 * i, 7 + Math.sin(i * .39) * 10 + i * 3, 8 - i * .4, 5, hair, i % 2 ? .3 : -1, ink, 1.4);
      oval(-63, 32, 4, 4, rose);
    }
    path('M-16 20 Q-34 14 -24 -11 Q-13 -34 11 -23 Q31 -17 20 9 L4 22Z', hair, ink);
    path('M-11 -12 Q16 -22 20 -4 L24 3 L21 5 Q22 22 6 22 Q-16 21 -14 7Z', peach, ink, 1.6);
    path('M-12 18 Q-25 7 -21 -8 Q-12 -32 13 -21 Q26 -17 23 -7 L12 -15 L13 -8 L3 -14 Q1 -3 -7 0 L-10 12Z', hair);
    line('M-19 -6 Q-11 -23 7 -21 M-5 -22 Q-3 -32 6 -28', shine, 2.7);
    oval(-7, 5, 4.2, 5, peach);
    if (!j) { oval(-3,-10,4,3,rose,.5); oval(4,-10,4,3,rose,-.5); }
    if (eyesClosed) line('M9 1 Q12 5 16 1', ink, 2.2);
    else { oval(13, 1, 4, 6, ink); oval(14, -1, 1.5, 2, cream); }
    oval(6, 8, 4, 2.3, rose);
    line('M13 12 Q17 15 19 10', ink, 1.6);
  }
  // The head is the anchor. Fingertips meet the flower, leaf or lantern
  // at (49,32) in a reaching pose, whatever the scale of the vignette.
  function girl(x, y, s, j, pose, flip = false, angle = 0) {
    at(x, y, s, () => {
      const colour = j ? blue : gold, sit = pose === 'sit', run = pose === 'run', up = pose === 'dance';
      const leg = j ? '#edcdb3' : peach;
      const legs = sit ? ['M0 65 L23 55 L38 78','M-7 63 L16 51 L30 80']
        : run ? ['M2 59 L25 71 L19 96','M-3 61 L-18 81 L-42 75']
        : ['M-9 58 L-11 95','M6 59 L12 96'];
      for (const d of legs) { line(d, ink, 14); line(d, leg, 10); }
      for (const [x, y] of sit ? [[38,78],[30,80]] : run ? [[19,96],[-42,75]] : [[-11,95],[12,96]]) {
        oval(x, y - 3, 6, 7, cream); oval(x + 3, y + 2, 10, 5, j ? '#a56748' : '#ed5842', 0, ink, 1.5);
      }
      const arm = (d, x, y) => {
        line(d, ink, 12); line(d, j ? blue : peach, 8); oval(x, y, 5.6, 5, peach);
      };
      if (up) arm('M-6 30 L-32 21 L-47 -4', -47,-4);
      else if (run) arm('M-5 34 L-32 50 L-48 45',-48,45);
      path('M-13 43 L13 44 L21 65 L5 68 L2 60 L-1 68 L-21 65Z', blue, ink);
      path(j ? 'M-9 17 Q-16 23 -18 39 L-31 70 Q-13 79 18 68 L13 23Z'
        : 'M-6 16 Q-17 21 -32 42 Q-12 55 23 48 L11 21Z', colour, j ? gold : cream, 3);
      if (j) {
        line('M-16 43 L14 41', ink, 6); oval(6,42,5,4,gold);
        path('M8 21 C-22 9 -43 42 -73 27 Q-46 54 -11 28 L13 26Z',gold);
      }
      if (sit) arm('M-3 32 Q-5 54 19 55',19,55);
      else if (up) arm('M8 30 L34 15 L42 -8',42,-8);
      else if (run) arm('M5 32 L24 45 L38 26',38,26);
      else arm('M5 32 Q24 43 49 32',49,32);
      head(j, up || pose === 'smile');
    }, flip, angle);
  }
  function osk(x, y, s, asleep = false) {
    at(x,y,s,() => {
      oval(-7,-8,57,47,'#498d86',0,mint);
      for (let i = 0; i < 8; i++) oval(-46 + 10 * i, -34 - Math.sin(i * .42) * 18, 7, 16, [mint,'#3ba17d',gold][i%3], -.88);
      oval(6,4,48,40,'#f4d6a2',0,cream);
      for (const side of [-1,1]) {
        if (asleep) oval(6 + side * 23,-1,10,2,ink);
        else {
          oval(6 + side * 23,-2,10,13,ink,0,gold,3);
          oval(9 + side * 23,-7,3,4,cream);
        }
        oval(6 + side * 9,-27,10,4,'#619767',side * -.58);
      }
      oval(8,11,10,7,ink); oval(10,9,3,1.5,cream);
      line('M-4 20 Q10 27 19 20',ink);
      line('M-22 38 Q0 53 25 40',rose,4); oval(4,51,9,9,gold,0,cream);
    });
  }
  function waves(y) {
    for (let i = 0; i < 24; i++) {
      const x = 28 + rand() * 235;
      oval(x, y + rand() * 24, 5 + rand() * 21, 1.4, i % 4 ? ice : gold);
    }
  }
  switch (key) {
    case 'run':
      field();
      line('M48 72 Q96 46 135 60 M18 94 Q51 75 103 85 M148 51 Q226 14 275 45',cream,2);
      for (let i=0;i<4;i++) oval(31+i*52,56+i*5,8,3,mint,-.52);
      girl(130,62,1.06,true,'run',false,.22);
      girl(236,85,.83,false,'run',false,.27);
      break;
    case 'flower':
      field();
      girl(95,81,1.08,false,'reach');
      girl(218,61,1.28,true,'smile',true);
      line('M143 138 Q162 96 147 67',mint,5);
      oval(163,105,17,6,mint,-.48); oval(139,92,13,6,mint,.68);
      daisy(147,58,1.74);
      star(107,36,1.1); star(187,47,1.5);
      break;
    case 'spiders':
      at(224,78,1,()=>{
        for (let i=0;i<9;i++) {
          c.rotate(TAU/9);
          line('M0 0 L0 -75 M0 -60 Q-10 -42 -39 -46 M0 -39 Q-9 -26 -25 -30', '#aa95c9',1.8);
        }
      });
      line('M221 15 V87',cream);
      for (let i=0;i<4;i++) for(const s of [-1,1]) at(221,89,1,()=>{
        line('M14 2 Q32 -23 43 1','#cf9de7',4);
      },s<0,-.72+i*.55);
      oval(221,92,25,22,'#865691',0,'#d7b7ff');
      for (const x of [212,230]) { oval(x,90,7,9,cream); oval(x-2,91,3,5,ink); }
      girl(87,75,1.03,false,'run',true,.15);
      line('M136 40 L145 24 M146 54 L164 49',gold,5);
      break;
    case 'pal':
      field();
      girl(104,68,1.18,false,'sit');
      oval(222,140,32,30,peach);
      oval(250,144,13,12,cream);
      for (const x of [196,218]) {
        oval(x,68,12,40,cream,.18); oval(x,65,6,31,rose,.18);
      }
      oval(201,111,32,28,cream);
      oval(187,107,5,7,ink); oval(188,104,2,2,cream);
      oval(169,117,5,3,rose);
      oval(197,162,16,6,cream); oval(228,164,13,5,cream);
      daisy(157,103,.66);
      break;
    case 'osk':
      field();
      osk(213,96,1.18);
      girl(91,73,1.13,false,'smile');
      oval(151,111,9,5,peach,.14); star(151,94,1.2);
      for(let i=0;i<6;i++) oval(32+rand()*88,12+rand()*25,8,3,mint,rand());
      break;
    case 'frog':
      waves(160);
      oval(80,161,56,11,'#46ab7e',0,mint);
      oval(228,147,61,13,'#46ab7e',-.06,mint);
      girl(64,85,.92,false,'sit');
      oval(221,110,40,29,'#7ec65b',0,mint);
      oval(220,119,31,18,'#d6eb97');
      for(const x of [201,236]){
        oval(x,86,15,17,'#a0e366'); oval(x-2,83,10,10,cream); oval(x-5,83,6,7,ink);
        oval(x,136,14,6,mint);
      }
      line('M198 107 Q218 124 239 105',ink,3);
      for(let i=0;i<6;i++) oval(134+i*8,65-i*6,2+i*.7,6+i*.65,ice,.42);
      break;
    case 'dance':
      for(let i=0;i<45;i++) oval(27+rand()*271,14+rand()*160,1.1,6+rand()*6,ice,.32);
      waves(160);
      girl(106,78,.86,false,'dance',false,-.15);
      girl(216,61,1.01,true,'dance',true,-.14);
      path('M67 45 Q126 -22 181 40 Q155 32 144 47 Q122 32 106 49 Q86 36 67 45',rose,cream,2);
      line('M120 17 Q104 22 106 47 M121 17 Q144 23 144 45',cream);
      break;
    case 'fly':
      oval(256,49,35,35,'#ffe1a1');
      for(let i=0;i<7;i++) star(30+rand()*190,13+rand()*58,.5+rand()*.7);
      path('M190 104 Q58 77 12 131 Q62 107 105 131 Q176 165 220 129', '#4d9983', mint, 3);
      girl(136,59,.69,true,'sit');
      girl(176,61,.56,false,'sit');
      path('M179 115 Q107 63 37 84 Q63 122 147 143 L162 146Z','#429a92',mint,3);
      for(let i=0;i<5;i++) oval(70+i*19,99+i*6,17,5,i%2?gold:mint,.47);
      osk(231,118,.86);
      line('M15 157 Q93 165 119 152 Q127 148 120 144 M76 177 Q179 190 267 160',ice,3);
      break;
    case 'wings':
      waves(158);
      path('M12 119 Q62 145 110 116 Q167 79 264 105 Q315 120 273 146 Q147 173 60 150Z','#247cc1',ice,3);
      for(let i=0;i<6;i++) oval(82+rand()*110,127+rand()*18,5,3,ice);
      girl(130,64,.62,false,'sit');
      for(let i=0;i<4;i++) at(215,100,.88,()=>{
        path('M0 0 Q-39 -50 -17 -69 Q-7 -24 8 1',rose,gold,2);
      },false,i*.33-.73);
      oval(251,99,20,23,ice); oval(249,100,14,17,ink); oval(254,94,6,7,cream);
      line('M247 129 Q276 136 289 124',ink,3);
      line('M96 113 Q97 38 60 70',gold,3); oval(60,74,9,11,cream);
      star(36,75,1.1); star(77,51,1.4);
      break;
    case 'soup':
      line('M25 144 H294 M51 147 V184 M265 147 V184', '#cf8860',10);
      path('M119 122 L132 82 Q163 65 186 84 L206 122Z', '#a86084');
      oval(152,24,17,15,cream); oval(159,45,31,23,'#ddccbc'); oval(164,59,24,22,peach);
      line('M139 50 Q168 47 176 33 Q177 44 190 50',cream,9);
      for(const x of [153,175]) { oval(x,59,10,9,null,0,ink,2.2); line('M'+(x-4)+' 59 l8 -1',ink,2); }
      line('M162 59 h4 M158 70 q6 5 12 0',ink,2);
      path('M140 78 Q160 89 185 77 L198 114 L123 114Z',gold,cream);
      girl(64,81,.96,false,'sit');
      girl(255,65,1.12,true,'sit',true);
      for(const x of [92,159,223]) at(x,129,1,()=>{
        path('M-23 -8 Q-15 29 15 12 L23 -8Z',blue,ice);
        oval(0,-8,22,5,gold,0,cream);
        line('M-3 -17 C-11 -25 4 -25 -1 -33 M6 -19 Q0 -23 8 -29',cream,2);
      });
      break;
    case 'curl':
      for(let i=0;i<35;i++) oval(45+rand()*223,25+rand()*126,1.4,7,ice,.24);
      path('M238 108 C315 226 12 185 70 105 C99 64 158 80 199 122', '#368584',mint,4);
      for(let i=0;i<9;i++) oval(63+i*16,103+Math.sin(i*.64)*15,13,7,mint,-.65);
      osk(213,99,1,true);
      girl(127,83,.85,false,'sit',false,.19);
      star(58,46,1.5);
      break;
    case 'sit':
      oval(161,43,32,32,'#ffe1a1');
      waves(110);
      path('M11 164 Q113 132 300 164 L220 181 L94 184Z','#469689',mint);
      girl(194,65,1.04,true,'sit',true,-.13);
      girl(145,85,.86,false,'sit',false,-.13);
      for (let i=0;i<7;i++) star(29+rand()*250,15+rand()*57,.48+rand()*.55);
      break;
    default: throw Error('Missing light mural ' + key);
  }
}

// The camera looks along +Z, so screen-right is negative X. Give the
// surface a shallow bow so a memory has depth as it drifts off to the side.
export function mural(key, low) {
  const w = low ? 160 : 224, h = w * 5 / 8;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.scale(w / 320, h / 200);
  illustrate(ctx, key);
  const pixels = ctx.getImageData(0, 0, w, h).data;
  let n = 0;
  for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 60) n++;
  const pos = new Float32Array(3 * n), cl = new Float32Array(3 * n), sz = new Float32Array(n);
  const grain = 2.06 / w, jitter = rng(1208);
  let j = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] <= 60) continue;
    const x = ((i / 4) % w) / w - .5;
    pos[3*j] = -2.06 * x + (jitter() - .5) * grain * .34;
    pos[3*j+1] = (h - Math.floor(i / 4 / w) + jitter() * .34) * grain;
    pos[3*j+2] = x * x * .58 + jitter() * .018;
    for (let k = 0; k < 3; k++) cl[3*j+k] = .014 + 1.32 * (pixels[i+k] / 255) ** 2.15;
    sz[j++] = .5 + .5 * pixels[i+3] / 255;
  }
  return { key, c: grain * 1.80, illustration: { n, pos, cl, sz } };
}

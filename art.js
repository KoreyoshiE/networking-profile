// Native 384 by 216 pixel backdrops. All palette, geometry and motion are source assets.
export const WIDTH = 384;
export const HEIGHT = 216;
const paintings = new Map();

function sequence(seed) {
  let n = seed >>> 0;
  return () => {
    n = (Math.imul(1664525, n) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}

function painter(ctx) {
  let ink = '';
  const rect = (x, y, w, h, colour) => {
    if (w <= 0 || h <= 0) return;
    if (ink !== colour) {
      ctx.fillStyle = colour;
      ink = colour;
    }
    ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
  };

  function polygon(points, colour) {
    const ys = points.map(point => point[1]);
    const xAt = [];
    const first = Math.max(0, Math.min(...ys));
    const last = Math.min(HEIGHT, Math.max(...ys));
    for (let y = first; y < last; y++) {
      xAt.length = 0;
      for (let n = 0; n < points.length; n++) {
        const [ax, ay] = points[n];
        const [bx, by] = points[(n + 1) % points.length];
        if ((ay <= y && by > y) || (by <= y && ay > y)) {
          xAt.push(ax + (bx - ax) * (y - ay) / (by - ay));
        }
      }
      xAt.sort((a, b) => a - b);
      for (let n = 1; n < xAt.length; n += 2) {
        const x = Math.ceil(xAt[n - 1]);
        rect(x, y, Math.ceil(xAt[n]) - x, 1, colour);
      }
    }
  }

  function line(ax, ay, bx, by, colour, size = 1) {
    let x = Math.round(ax);
    let y = Math.round(ay);
    const endX = Math.round(bx), endY = Math.round(by);
    const dx = Math.abs(endX - x), dy = -Math.abs(endY - y);
    const sx = x < endX ? 1 : -1, sy = y < endY ? 1 : -1;
    let err = dx + dy;
    while (true) {
      rect(x, y, size, size, colour);
      if (x === endX && y === endY) break;
      const e = err * 2;
      if (e >= dy) { err += dy; x += sx; }
      if (e <= dx) { err += dx; y += sy; }
    }
  }

  function disc(cx, cy, radius, colour, yScale = 1) {
    const height = Math.ceil(radius * yScale);
    for (let row = -height; row <= height; row++) {
      const other = Math.sqrt(Math.max(0, radius * radius - (row / yScale) ** 2));
      if (other > 0) rect(cx - Math.floor(other), cy + row, 1 + 2 * Math.floor(other), 1, colour);
    }
  }

  function texture(rng, x, y, w, h, colours, count, scatter = 4) {
    for (let n = 0; n < count; n++) {
      rect(x + rng() * w, y + rng() * h, 1 + rng() * scatter, 1, colours[Math.floor(rng() * colours.length)]);
    }
  }

  return { rect, polygon, line, disc, texture };
}

const skies = {
  dawn: ['#33394e', '#5e5061', '#946c76', '#cc947e', '#e6ad87', '#f5c39a'],
  day: ['#435d79', '#59728c', '#6b8799', '#88a3a8', '#a8b8ad', '#c4c8ae'],
  dusk: ['#302e4c', '#493850', '#6d4959', '#a66065', '#d38a74', '#eeb185']
};

function sky(p, light, top, horizon, sunX, sunY, rng, sunSize = 14) {
  const { rect, polygon, disc, texture } = p;
  const colours = skies[light] || skies.dusk;
  colours.forEach((colour, i) => {
    const y = top + Math.floor((horizon - top) * i / colours.length);
    const bottom = top + Math.floor((horizon - top) * (i + 1) / colours.length);
    rect(0, y, WIDTH, bottom - y, colour);
    if (i > 0) texture(rng, 0, y - 1, WIDTH, 3, [colour, colours[i - 1]], 95, 8);
  });

  const clouds = [
    [1, 22, 78, 5], [99, 28, 49, 3], [215, 26, 76, 5], [281, 35, 61, 3],
    [34, 54, 74, 4], [112, 58, 39, 3], [262, 67, 88, 4], [8, 78, 60, 3],
    [303, 15, 72, 3], [167, 33, 32, 2]
  ];
  for (const [x,y,w,h] of clouds) {
    if (y >= horizon - 9) continue;
    const colour = light === 'day' ? '#97a8a7' : '#a37278';
    polygon([[x,y+h],[x+9,y+h],[x+9,y+1],[x+w*0.46|0,y+1],[x+w*0.65|0,y],
      [x+w-10,y+1],[x+w,y+3],[x+w-5,y+4],[x+w-5,y+h+2],[x+11,y+h+2]], colour);
    rect(x + 15, y + h + 1, Math.max(2, w - 38), 1, light === 'day' ? '#c2c4ae' : '#bf8c80');
    rect(x + 5, y + h + 4, w / 2, 1, colour);
  }
  disc(sunX, sunY, sunSize + 4, light === 'day' ? '#c3c5ab' : '#df9f7a');
  disc(sunX, sunY, sunSize, '#ffe6ad');
  rect(sunX - sunSize + 1, sunY + sunSize * .4, sunSize * 2 - 2, 2, '#f4c58c');
  rect(sunX - sunSize + 4, sunY + sunSize * .73, sunSize * 2 - 8, 1, '#e8ac79');
  if (light !== 'day') {
    [[27,13],[90,17],[156,8],[223,16],[290,11],[341,28],[365,12],[206,10]]
      .forEach(([x,y], i) => rect(x, y, i % 3 ? 1 : 2, 1, '#d29a89'));
  }
}

function water(p, firstY, bottomY, sunX, rng, palette, waves = 410) {
  const { rect } = p;
  const [near, far, grey, shine, gold, light] = palette;
  rect(0, firstY, WIDTH, bottomY - firstY, near);
  for (let y = firstY; y < bottomY; y += 2) {
    const age = (y - firstY) / (bottomY - firstY);
    rect(0, y, WIDTH, 1, age < .35 ? far : grey);
    for (let i = 0; i < (age < .5 ? 3 : 6); i++) {
      rect(rng() * WIDTH, y + 1, 2 + rng() * (15 + age * 15), 1, i % 3 ? grey : shine);
    }
  }
  for (let i = 0; i < waves; i++) {
    const y = firstY + rng() * (bottomY - firstY);
    const f = (y - firstY) / (bottomY - firstY);
    const w = rng() * (6 + 18 * f);
    const x = sunX + (rng() + rng() - 1) * (18 + 76 * f);
    const colour = i % 7 === 0 && f < .8 ? light : i % 3 === 0 ? gold : far;
    rect(x - w / 2, y, w, i % 19 === 0 && f > .5 ? 2 : 1, colour);
  }
}

function books(p, rng, x, y, w, h) {
  const { rect } = p;
  const colours = ['#4d5d63', '#755e70', '#8b6759', '#916e50', '#c18b5c', '#4c6463',
    '#3c4d5b', '#897f63', '#a26052', '#626356', '#6c8278', '#a29a71'];
  rect(x, y, w, h, '#222a38');
  let at = x + 2;
  while (at < x + w - 3) {
    const bookW = Math.min(3 + Math.floor(rng() * 6), x+w-at);
    const height = Math.floor(8 + rng() * (h - 8));
    const bottom = y + h;
    const colour = colours[Math.floor(rng() * colours.length)];
    rect(at, bottom - height, bookW, height, colour);
    rect(at, bottom - height, 1, height, '#b09772');
    rect(at + 1, bottom - height + 3, bookW - 2, 1, '#3e3a45');
    if (bookW > 4) {
      rect(at + 1, bottom - 5, bookW - 2, 1, '#c2ae8b');
      rect(at + 2, bottom - 4, 1, 2, '#a4987d');
    }
    at += bookW + (rng() < .36 ? 2 : 1);
  }
}

function plant(p, rng, x, y, size = 1, light = false) {
  const { rect, polygon, line } = p;
  const at = (dx, dy) => [Math.round(x + dx * size), Math.round(y + dy * size)];
  polygon([at(-7,0),at(7,0),at(5,10),at(-5,10)], light ? '#af6e5a' : '#7d554f');
  rect(x - 8 * size, y - size, 16 * size, 3 * size, light ? '#d28f65' : '#a57158');
  rect(x - 4 * size, y + 4 * size, 2 * size, 4 * size, '#bd835f');
  const stems = [[-13,-17],[-6,-23],[1,-30],[7,-22],[14,-14],[-11,-11],[11,-8]];
  const greens = light ? ['#8e935d','#697756','#abb478','#496659'] : ['#60745b','#495b58','#798269','#3e5453'];
  stems.forEach(([dx,dy], i) => {
    line(...at(0,0), ...at(dx,dy), greens[1]);
    const vx = dx > 0 ? 4 : -4;
    polygon([at(dx,dy),at(dx - 2,dy + 3),at(dx + vx,dy + 4),at(dx + vx * 2,dy - 1),at(dx + vx,dy - 2)],
      greens[i % greens.length]);
    const [px,py] = at(dx - 1, dy + 1);
    rect(px, py, 2 * size, 1, greens[2]);
    if (i > 1) {
      const [tx,ty] = at(dx * .55, dy * .56);
      rect(tx,ty,2,1,greens[Math.floor(rng()*greens.length)]);
    }
  });
}

function floor(p, rng, start) {
  const { rect, line, texture, polygon } = p;
  rect(0, start, WIDTH, HEIGHT - start, '#463443');
  const rows = [start + 3, start + 8, start + 14, start + 22, start + 31, start + 43, start + 57, start + 74];
  rows.forEach((y, i) => {
    const next = rows[i + 1] || HEIGHT;
    rect(0,y,WIDTH,1,'#251f32');
    rect(0,y+1,WIDTH,1,i % 2 ? '#765044' : '#5f4140');
    for (let x = -25 + (i*37)%63; x < WIDTH; x += 69 + i*5) {
      line(x,y+2,x+(x-190)*.08,next-1,'#302639');
      line(x+2,y+2,x+2+(x-190)*.08,next-1,'#624445');
    }
    if (next > y+3) texture(rng,0,y+3,WIDTH,next-y-4,['#534045','#664744','#795044','#3c3040'],65,24);
  });

  polygon([[129,147],[225,147],[320,216],[153,216]], '#684747');
  polygon([[162,148],[193,148],[251,216],[202,216]], '#85604d');
  polygon([[196,148],[211,148],[284,216],[261,216]], '#794f46');
  for (const y of rows) {
    const f = (y-148) / 68;
    if (y > 148 && y < HEIGHT) rect(130 + f*57,y, 63+f*98,1,'#503a42');
  }

  const rug = [[125,166],[248,166],[291,201],[263,211],[99,211],[85,202]];
  polygon(rug,'#2d263b');
  polygon([[126,163],[248,163],[285,198],[261,207],[101,207],[88,198]], '#754b55');
  polygon([[129,166],[245,166],[277,197],[259,203],[105,203],[95,198]], '#a77967');
  polygon([[132,168],[241,168],[273,196],[256,200],[109,200],[102,196]], '#764d56');
  polygon([[141,171],[232,171],[257,195],[247,197],[121,197],[115,195]], '#514356');
  for (let i = 0; i < 31; i++) {
    const x = 102 + i * 5;
    line(x,204,x-1,208 + (i % 3), i % 3 === 1 ? '#a77967' : '#655061');
  }
  for (let y = 173; y < 194; y += 4) {
    const offset = Math.floor((y - 173)*.8);
    for (let x = 148-offset; x < 230+offset; x += 10) {
      rect(x,y,2,1,'#87686a');
      rect(x-1,y+1,4,1,'#735c66');
    }
  }
  for (const [x, y] of [[130,190],[145,185],[190,183],[228,185],[246,190]]) {
    polygon([[x-8,y],[x,y-4],[x+8,y],[x,y+4]], '#aa7767');
    polygon([[x-5,y],[x,y-2],[x+5,y],[x,y+2]], '#664c60');
    rect(x,y,1,1,'#c8a485');
  }
}

function camera(p, x, y, scale = 1) {
  const { rect, disc } = p;
  const box = (dx,dy,w,h,colour) => rect(x+dx*scale,y+dy*scale,w*scale,h*scale,colour);
  box(-1,3,24,13,'#252434'); box(0,2,22,12,'#373846'); box(0,3,22,3,'#918b7e');
  box(6,0,9,3,'#b1a294'); box(8,-1,5,2,'#46414b'); box(17,2,4,2,'#cfb78c');
  box(1,8,20,3,'#514349'); disc(x+12*scale,y+9*scale,5*scale,'#232537');
  disc(x+12*scale,y+9*scale,4*scale,'#8f7b76'); disc(x+12*scale,y+9*scale,3*scale,'#343b51');
  box(10,7,2,1,'#a5a6a2'); box(11,8,1,1,'#546e79'); box(1,2,4,1,'#d5b898');
}

function home(p, light, rng) {
  const { rect, polygon, line, disc, texture } = p;
  // The panorama is painted fully before window reveals and split by mullions.
  sky(p,light,0,78,215,63,rng,14);
  water(p,78,132,215,rng,['#5d536c','#726073','#67566c','#996e77','#b7807f','#f2ac88'],510);
  polygon([[92,80],[117,71],[136,71],[151,66],[163,68],[181,74],[194,79]], '#585267');
  rect(134,79,62,1,'#8a737b');
  polygon([[241,80],[259,73],[271,71],[280,66],[290,67],[304,61],[323,74],[340,80]], '#544d62');
  polygon([[239,82],[259,75],[273,73],[285,74],[308,68],[333,81]], '#655a6b');
  rect(275,76,8,1,'#b18480');
  rect(255,79,2,1,'#f4bd8b');
  rect(257,79,1,1,'#eaa278');
  // Painted boarding and dark framing.
  rect(0,0,384,27,'#242432'); rect(0,118,384,45,'#39303c');
  rect(0,24,116,142,'#393340'); rect(292,23,92,144,'#41343d');
  polygon([[0,15],[98,20],[114,31],[114,150],[0,162]],'#3d3744');
  polygon([[294,23],[384,7],[384,168],[293,151]],'#443740');
  rect(0,14,384,6,'#181c2a'); rect(0,19,384,3,'#52505a');
  rect(0,22,384,5,'#272736'); rect(0,26,384,2,'#594950');
  rect(0,119,384,2,'#6d4d46'); rect(0,147,384,3,'#322839');
  for (const x of [8,28,51,76,101,300,325,351,375]) {
    rect(x,28,1,119,'#312b39'); rect(x+1,29,1,118,'#51404a');
  }
  for (let x = 120; x < 292; x+=19) {
    rect(x,125,1,23,'#292837');
    rect(x+1,127,1,19,'#514049');
  }
  texture(rng,0,29,107,116,['#41404a','#493c48','#2f2b39'],350,7);
  texture(rng,297,29,87,113,['#4c3d45','#4d3d47','#3d323e'],280,6);
  rect(112,24,181,5,'#65504c'); rect(112,28,182,3,'#342b39');
  rect(115,27,6,93,'#252332'); rect(119,28,3,92,'#745749');
  rect(125,28,155,2,'#473442');
  rect(281,26,8,97,'#292537'); rect(287,28,5,93,'#6b4a46');
  rect(122,116,163,3,'#35283a'); rect(112,120,184,4,'#7b5849');
  rect(112,123,184,3,'#bc8260'); rect(116,126,177,3,'#593c42');
  for (const x of [170,228]) {
    rect(x,30,5,87,'#493645'); rect(x+2,31,1,85,'#a77261');
    rect(x+4,32,1,85,'#362d41');
  }
  rect(122,83,159,2,'#513a49'); rect(122,85,159,1,'#9c6f5c');
  rect(126,33,35,1,'#8a6360'); rect(236,34,43,1,'#8a635e');
  line(135,46,148,34,'#b7907d'); line(175,64,184,51,'#ad8277');
  line(244,76,254,63,'#a27973'); line(251,72,256,64,'#a27973');
  // Sill objects interrupt the horizontal frame.
  plant(p,rng,139,112,.75,true);
  rect(155,105,15,15,'#573d45'); rect(157,106,11,11,'#c1a489'); rect(158,108,9,7,'#676573');
  rect(159,113,8,2,'#ae7f70'); rect(270,114,8,7,'#a98168'); rect(269,113,10,2,'#c8a57a');
  // Framing behind the loft joins the floor.
  rect(0,146,384,5,'#2c2738'); rect(0,151,384,2,'#96684f'); rect(0,153,384,4,'#593e42');
  floor(p,rng,157);
  // Shelving and shipping cabinet.
  rect(4,41,96,114,'#242737'); rect(8,42,91,109,'#614640');
  rect(11,48,83,97,'#2e2938'); rect(10,44,83,2,'#a27054');
  rect(7,44,3,103,'#825746'); rect(94,43,5,106,'#815645'); rect(95,47,1,99,'#ab7454');
  books(p,rng,14,51,63,25); books(p,rng,17,92,44,19); books(p,rng,17,117,69,21);
  for (const y of [76,111,138]) {
    rect(10,y,87,3,'#94634e'); rect(10,y+2,87,2,'#593e45');
    texture(rng,13,y+1,81,1,['#a97859','#64484a'],23,5);
  }
  rect(78,69,11,7,'#a57565'); rect(77,68,13,2,'#c89b70');
  plant(p,rng,84,68,.56);
  // Tuning dial and speaker grill.
  rect(57,88,31,21,'#39313e'); rect(58,90,29,16,'#967354');
  rect(59,92,12,11,'#4d4650');
  for (let row = 93; row < 103; row+=2) rect(60,row,10,1,'#70626b');
  rect(73,93,10,4,'#d2bd91'); rect(74,95,8,1,'#715d61'); rect(77,94,1,3,'#9d6a60');
  disc(80,102,2,'#2f303e'); rect(79,101,1,1,'#eab782');
  line(78,89,74,80,'#b79879'); rect(73,80,2,1,'#dec397');
  rect(54,110,39,1,'#3e3342');
  rect(10,143,11,11,'#a97862'); rect(85,143,13,11,'#806051');
  rect(7,150,94,6,'#2b293b'); rect(9,150,90,2,'#724f4c');
  // Trunk and leather handles.
  polygon([[19,149],[57,149],[65,154],[65,175],[16,175],[14,170],[14,153]],'#252637');
  rect(16,151,46,21,'#8c6256'); rect(16,153,45,2,'#bc8a64'); rect(16,161,46,1,'#6b4d52');
  rect(61,154,3,16,'#4e3c49'); rect(17,172,43,3,'#53404b');
  for (const x of [24,51]) {
    rect(x,153,2,19,'#caa077'); rect(x-1,159,4,4,'#d6ab7b');
    rect(x,160,2,2,'#5d484f');
  }
  rect(34,148,12,2,'#c49a72'); rect(34,147,2,3,'#70505a'); rect(45,147,2,3,'#70505a');
  rect(33,164,8,5,'#d1a67a'); rect(34,165,6,1,'#846c69'); rect(44,166,4,3,'#6e8c86');
  // Postcards on a cord.
  line(303,48,376,58,'#846558');
  for (const [x,y,w,cl] of [[309,56,17,'#96a19a'],[337,57,16,'#b4917a'],[361,62,14,'#958c99']]) {
    rect(x,y,w,15,'#282939'); rect(x,y,w-2,14,'#c4a486');
    rect(x+2,y+2,w-6,8,cl); polygon([[x+1,y+10],[x+5,y+5],[x+8,y+7],[x+w-4,y+10]],'#5b646e');
    rect(x+2,y+11,w-7,1,'#9d7968'); rect(x+6,y-4,2,6,'#b08969');
  }
  // Workspace shadow, supports and drawers.
  polygon([[270,143],[371,144],[384,173],[350,186],[255,176]],'#312936');
  rect(280,132,6,44,'#69484a'); rect(284,132,3,42,'#90604c');
  rect(364,126,6,47,'#5d4350'); rect(370,125,3,44,'#825648');
  rect(336,130,34,29,'#694747'); rect(340,132,27,22,'#9f6950');
  rect(341,142,25,1,'#543f49'); rect(340,153,26,2,'#603f4a');
  rect(350,136,8,2,'#ddae73'); rect(350,146,8,2,'#cf9e6a');
  polygon([[283,118],[364,118],[378,128],[276,133],[266,127]],'#9d6a50');
  polygon([[282,118],[364,118],[372,124],[274,129]],'#b58059');
  rect(270,129,108,4,'#754b49'); rect(273,129,100,1,'#cf9565');
  texture(rng,282,124,82,5,['#c59364','#ac7354','#d1a06e'],55,7);
  // Desk objects.
  camera(p,291,111,.82);
  polygon([[314,121],[327,120],[334,124],[317,127]],'#e2b88b');
  line(317,124,328,122,'#9a766d'); rect(315,125,3,1,'#b08372');
  rect(334,114,8,8,'#d5ad83'); rect(335,113,6,2,'#eed1a3'); rect(342,116,3,4,'#bb8b73');
  rect(336,115,5,2,'#7b6366');
  // Shaded lamp and visible light cone.
  polygon([[352,96],[369,96],[383,121],[335,123]],'rgba(238,173,98,0.10)');
  rect(357,105,3,17,'#6c5754'); rect(358,104,1,17,'#d4a66f');
  rect(352,121,13,2,'#806654'); rect(354,120,10,1,'#ba966d');
  polygon([[353,88],[365,88],[369,100],[346,100]],'#c29666');
  polygon([[356,90],[364,90],[367,100],[350,100]],'#e1b67d');
  rect(348,100,21,2,'#ffe1a8'); rect(352,102,12,1,'#d9a673');
  plant(p,rng,373,117,.8,true);
  // Small stool and woven basket in front.
  rect(316,157,22,4,'#42303d'); rect(316,176,3,12,'#4d3643');
  rect(335,174,3,14,'#604047'); rect(320,177,2,7,'#93614c');
  rect(334,179,1,8,'#8b5c4c');
  disc(327,173,15,'#503845',.28); disc(327,171,15,'#a9785c',.23);
  rect(316,170,17,1,'#d0a17b');
  polygon([[350,179],[368,177],[376,183],[371,195],[350,195],[345,185]],'#765a57');
  for (let y=182;y<195;y+=2) {
    rect(349,y,25-(y-182)*.44,1,y%4===0?'#aa7c62':'#8c6659');
    for (let x=351;x<372-(y-182)*.33;x+=4) rect(x+(y%4)/2,y,1,2,'#5c4a51');
  }
  // Foreground darkness frames the view.
  polygon([[0,195],[22,201],[32,216],[0,216]],'#252b3c');
  polygon([[384,193],[367,201],[352,216],[384,216]],'#292b3b');
  plant(p,rng,9,207,1.25);
  rect(0,0,8,152,'#242536'); rect(379,0,5,140,'#272637');
}

function mountain(p, rng, points, colour, shadow) {
  const { polygon, rect } = p;
  polygon(points,colour);
  for (let n=1;n<points.length-2;n++) {
    const [x,y] = points[n];
    if (n % 2 === 0) rect(x+1,y+2,3+rng()*9,1,shadow);
  }
}

function tallGrass(p, rng, startX, bottom, count, colours) {
  const { rect, line } = p;
  for (let i=0;i<count;i++) {
    const x = startX + rng() * (WIDTH - startX + 8);
    const y = bottom - rng() * 12;
    const up = 1 + rng() * 9;
    const sideways = (rng()-.5)*9;
    const col = colours[Math.floor(rng()*colours.length)];
    line(x,y,x+sideways,y-up,col);
    if (i%9===0) rect(x+sideways,y-up-1,2,2,'#d8ad75');
  }
}

function station(p, light, rng) {
  const { rect, polygon, line, texture, disc } = p;
  sky(p,light,0,116,269,81,rng,16);
  mountain(p,rng,[[0,94],[18,87],[35,87],[52,78],[69,81],[95,70],[104,75],[118,72],[146,87],
    [166,86],[194,97],[220,95],[246,88],[260,88],[274,93],[297,94],[324,83],[343,77],[358,77],
    [381,88],[384,89],[384,139],[0,139]], '#706174','#ab7b7a');
  mountain(p,rng,[[0,101],[36,102],[58,96],[77,100],[104,97],[128,94],[143,97],[176,103],
    [196,103],[219,109],[254,105],[283,100],[297,103],[315,99],[333,104],[355,102],[384,100],
    [384,145],[0,145]],'#57586b','#896c73');
  polygon([[0,118],[18,108],[42,110],[59,104],[82,105],[110,112],[135,107],[156,110],
    [175,107],[194,113],[232,113],[258,117],[311,114],[338,118],[384,112],[384,157],[0,157]],'#4e525a');
  texture(rng,0,120,384,26,['#46515a','#5a575c','#655c61','#877467'],400,5);
  for(let x=2;x<384;x+=3+Math.floor(rng()*4)) {
    const h=2+rng()*7;
    rect(x,116-h,1,h+9,x%7?'#555963':'#69646c');
  }
  for(let x=9;x<384;x+=51) {
    rect(x,96,2,42,'#4a4d60'); rect(x-5,100,13,1,'#535468');
    rect(x-5,99,2,2,'#89807d'); rect(x+6,99,2,2,'#89807d');
  }
  line(0,103,384,102,'#6c6271'); line(0,105,384,105,'#746472');
  // Track ballast and twin glinting rails.
  rect(0,144,384,25,'#4e434d');
  texture(rng,0,144,384,27,['#61525b','#6e5b5e','#373946','#805f59'],600,6);
  for(let x=-24;x<384;x+=28) polygon([[x,144],[x+9,144],[x+31,170],[x+18,170]],'#3a353f');
  for(const y of [149,163]) {
    rect(0,y,384,2,'#2c2d3a'); rect(0,y+2,384,1,'#c49577');
  }
  rect(0,168,384,4,'#312938');
  // Golden platform and soft canopy shadow.
  rect(0,171,384,45,'#71605e');
  rect(0,172,384,4,'#be956d'); rect(0,176,384,2,'#977760');
  for(let x=0;x<384;x+=10) rect(x,173,5,1,'#e8bd84');
  polygon([[0,179],[181,179],[297,216],[0,216]],'#63535a');
  for(const y of [183,195,211]) {
    rect(0,y,384,1,'#574959'); rect(0,y+1,384,1,'#957361');
  }
  for(let x=-100;x<450;x+=45) line(x,178, (x-192)*1.4+192,216,'#5b4b56');
  texture(rng,2,179,380,37,['#78625f','#887268','#68535a','#997769','#a4806b'],650,5);
  // Shelter.
  polygon([[0,49],[187,49],[217,86],[0,86]], '#2f313f');
  polygon([[0,50],[185,50],[211,78],[0,78]], '#5c4a4e');
  polygon([[0,53],[183,53],[204,73],[0,73]], '#715557');
  for(let x=3;x<191;x+=9) line(x,53,x+15,75,x%2?'#513f47':'#967068');
  rect(0,77,214,5,'#b48a68'); rect(0,82,217,4,'#423744');
  rect(0,86,213,3,'#292e3c');
  for(const x of [21,156]) {
    rect(x,87,7,102,'#3d3a47'); rect(x+2,88,4,96,'#7d665e'); rect(x+5,91,1,92,'#b8866f');
    rect(x-3,186,13,5,'#433b48'); rect(x-3,186,11,1,'#be946f');
    line(x+3,101,x+18,87,'#584653',2);
  }
  rect(47,89,99,20,'#302f3f'); rect(49,89,95,17,'#d3a974');
  rect(51,91,91,13,'#a47665');
  rect(54,92,85,11,'#dfba83');
  glyphs(p,64,95,'JUNIPER HALT','#57434b');
  // Windowed timetable cabinet and a sturdy bench.
  rect(30,116,26,41,'#322f40'); rect(31,115,24,39,'#7f665e');
  rect(34,118,18,23,'#bca584'); rect(36,120,14,12,'#d7bd95');
  for(let y=122;y<131;y+=2) rect(37,y,11-(y%3),1,'#917c71');
  rect(34,144,18,7,'#686271');
  for(const x of [77,124]) { rect(x,163,4,16,'#3e3847'); rect(x,162,4,3,'#a07b68'); }
  rect(74,149,59,5,'#835c57'); rect(74,150,59,1,'#c49071');
  rect(75,155,57,4,'#855d59'); rect(73,160,62,5,'#493844'); rect(73,160,62,2,'#be8d68');
  // Ticket machine, signal, signs and envelopes.
  rect(188,139,15,36,'#484554'); rect(190,138,13,34,'#a37565');
  rect(191,141,9,10,'#34384b'); rect(192,143,7,5,'#86a091');
  rect(193,156,5,3,'#554450'); rect(192,165,7,2,'#6f5360'); rect(187,173,16,3,'#3f3945');
  rect(313,118,3,60,'#494655'); rect(314,118,1,56,'#8d796e');
  rect(304,117,29,13,'#4f4654'); rect(306,118,25,11,'#c7926c');
  rect(309,123,18,1,'#4e4b5c');
  rect(337,134,4,43,'#443b4a'); rect(336,132,8,15,'#403d51');
  disc(339,136,2,'#c78062'); rect(339,142,1,1,'#c3a273');
  rect(340,160,11,7,'#8a756a'); rect(343,159,6,1,'#d0b098');
  tallGrass(p,rng,0,219,235,['#4b5155','#5d5957','#746b5c','#987d65','#3b4450']);
}

const characters = {
  A:['010','101','111','101','101'], B:['110','101','110','101','110'],
  C:['011','100','100','100','011'], E:['111','100','110','100','111'],
  F:['111','100','110','100','100'], G:['011','100','101','101','011'],
  H:['101','101','111','101','101'], I:['111','010','010','010','111'],
  L:['100','100','100','100','111'], M:['101','111','111','101','101'],
  N:['101','111','111','111','101'], O:['010','101','101','101','010'],
  R:['110','101','110','101','101'], S:['011','100','010','001','110'],
  T:['111','010','010','010','010'], U:['101','101','101','101','111'],
  V:['101','101','101','101','010'], W:['101','101','111','111','101'],
  Y:['101','101','010','010','010']
};

function glyphs(p,x,y,text,colour,scale=1) {
  [...text].forEach((char,i) => characters[char]?.forEach((row,dy) =>
    [...row].forEach((px,dx) => {
      if(px==='1') p.rect(x+(i*4+dx)*scale,y+dy*scale,scale,scale,colour);
    })
  ));
}

function coast(p, light, rng) {
  const { rect, polygon, line, texture, disc } = p;
  sky(p,light,0,94,283,65,rng,15);
  mountain(p,rng,[[0,92],[39,81],[53,83],[83,76],[101,80],[113,80],[130,89],[154,92],
    [189,90],[220,86],[241,91],[250,92],[384,93],[384,96],[0,96]],'#64576b','#a67c7f');
  water(p,94,197,283,rng,['#365c69','#587883','#49737c','#65908f','#a08d85','#dfb1a0'],380);
  rect(0,94,384,1,'#978386');
  const shore=[[0,139],[24,132],[44,133],[65,122],[97,123],[132,124],[155,133],[191,139],[208,151],
    [235,155],[248,166],[273,165],[287,174],[300,177],[305,185],[351,192],[384,185]];
  polygon([...shore,[384,216],[0,216]],'#81847d');
  const stones=shore.map(([x,y])=>[x,y+4]);
  polygon([...stones,[384,216],[0,216]],'#4a5e64');
  polygon([[0,151],[46,143],[69,128],[101,129],[131,130],[153,137],[181,145],[206,162],
    [233,164],[245,172],[282,178],[320,197],[344,216],[0,216]],'#55585c');
  polygon([[0,153],[54,147],[76,136],[111,134],[138,138],[154,145],[184,149],[206,167],
    [232,170],[252,184],[278,188],[305,202],[319,216],[0,216]], '#686769');
  polygon([[0,170],[52,162],[77,153],[132,155],[155,164],[190,166],[222,180],[259,186],
    [298,200],[313,216],[0,216]], '#80756b');
  polygon([[0,191],[48,187],[90,174],[151,175],[176,177],[217,185],[247,187],[281,201],
    [303,216],[0,216]],'#a08a73');
  polygon([[0,200],[38,196],[79,192],[111,181],[149,182],[174,185],[218,190],[258,199],
    [285,216],[0,216]],'#b59a7d');
  polygon([[0,210],[52,204],[82,202],[116,193],[159,196],[201,201],[227,198],
    [259,207],[272,216],[0,216]],'#9a826f');
  texture(rng,0,174,248,42,['#99866f','#af9379','#be9e7b','#807669','#725f61'],800,8);
  // Slab edges and tufts along the first ridge.
  for (let n=0;n<150;n++) {
    const x=rng()*340, seg=shore.findIndex(([sx])=>sx>x);
    if(seg<1) continue;
    const [a,b]=[shore[seg-1],shore[seg]];
    const y=a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])+4+rng()*14;
    rect(x,y,1+rng()*12,1,['#8a8c80','#43595f','#667479','#95a08b'][n%4]);
  }
  polygon([[0,155],[20,140],[38,141],[57,137],[66,141],[48,152],[22,165],[0,164]],'#536c65');
  texture(rng,0,146,54,11,['#657560','#7a8867','#638478','#4e6762'],175,6);
  for(let i=0;i<115;i++) {
    const x=rng()*80,y=144+rng()*25;
    if(x+y*.56>158) continue;
    rect(x,y,1+rng()*4,1,i%3?'#63775f':'#a1a27b');
    if(i%8===0) rect(x+2,y-1,1,1,'#d3b890');
  }
  // Lighthouse and the keeper's roof.
  polygon([[89,129],[96,76],[105,76],[115,130]],'#ad8d7b');
  polygon([[99,79],[105,78],[112,129],[104,129]],'#dbb999');
  polygon([[94,94],[108,94],[110,102],[92,102]],'#925e64');
  polygon([[92,107],[110,107],[112,113],[91,113]],'#a97470');
  rect(87,126,29,4,'#584e5d'); rect(90,124,22,2,'#d1aa93');
  rect(98,116,6,10,'#545260'); rect(99,117,3,3,'#e4bc86');
  rect(90,71,22,6,'#635665'); rect(88,76,25,3,'#463d51'); rect(91,73,20,1,'#f2c597');
  polygon([[91,70],[92,61],[100,55],[109,61],[111,70]],'#675262');
  polygon([[92,63],[102,57],[110,63]],'#95666e');
  rect(93,65,16,6,'#e0ba90'); rect(93,65,2,6,'#6f5e6a'); rect(103,64,2,6,'#695463');
  rect(97,66,5,3,'#fff1b0'); rect(100,53,1,4,'#d4ad82');
  polygon([[51,121],[75,111],[94,120],[94,137],[54,140]],'#8f7b73');
  polygon([[49,122],[72,106],[99,121],[95,125],[73,113],[53,125]],'#875e66');
  rect(55,125,21,12,'#a58b7c'); rect(78,125,13,11,'#5e5f67');
  rect(66,125,6,7,'#57505e'); rect(67,125,3,5,'#e5b88b'); rect(84,127,3,5,'#c0a18a');
  for(let x=121;x<190;x+=11) { rect(x,140+(x-121)/6,2,10,'#665d66'); line(x+1,142+(x-121)/6,x+11,143+(x-121)/6,'#aba08e'); }
  // Weathered leaning coast marker on the path.
  polygon([[222,172],[225,172],[230,195],[225,196]],'#6f5a57');
  polygon([[210,170],[237,171],[243,177],[239,182],[210,178]],'#99846c');
  rect(212,172,24,4,'#c4a888'); glyphs(p,214,172,'SEA','#67575b');
  rect(219,194,11,1,'#6d645f');
  tallGrass(p,rng,0,221,270,['#6b7664','#546562','#819174','#9a886f','#b79976']);
}

function rain(p, light, rng) {
  const { rect, polygon, line, texture, disc } = p;
  rect(0,0,384,216,'#273548');
  const cool = light==='day' ? ['#667a8b','#607686','#58677a','#53687c'] : ['#33435a','#3a4b5f','#47536a','#4d596c'];
  for(let i=0;i<4;i++) rect(0,i*31,384,31,cool[i]);
  texture(rng,0,1,384,123,['#3c4d62','#536277','#44566d'],400,6);
  for(let x=0;x<384;) {
    const w=16+rng()*22,h=38+rng()*69;
    rect(x,132-h,w,h,'#303d52'); rect(x,133-h,w,2,'#4d586a');
    for(let y=138-h;y<115;y+=8) {
      for(let col=3;col<w-4;col+=5) {
        if(rng()>.76) rect(x+col,y,2,3,rng()>.7?'#c1a18b':'#817c86');
      }
    }
    x+=w+2;
  }
  polygon([[0,125],[145,125],[187,114],[269,115],[324,126],[384,123],[384,216],[0,216]],'#303b4e');
  rect(0,163,384,53,'#3c465a');
  polygon([[0,164],[113,165],[195,162],[259,166],[384,156],[384,196],[0,209]],'#445268');
  polygon([[0,184],[102,180],[210,179],[300,172],[384,177],[384,216],[0,216]],'#343f53');
  for(const y of [170,177,185,197,207]) {
    rect(0,y,384,1,'#536575'); rect(0,y+1,384,1,'#303d51');
  }
  texture(rng,0,166,384,50,['#49596d','#4d5b70','#5b697a','#3d4b60','#314058'],590,9);
  // Low dark building behind the shop.
  polygon([[226,82],[360,64],[384,75],[384,156],[225,162]],'#34394c');
  polygon([[225,85],[358,75],[384,83],[384,150],[225,158]],'#454653');
  for(let y=95;y<151;y+=7) { rect(228,y,154,1,'#535260'); rect(228,y+1,154,1,'#354254'); }
  for(const x of [264,293,322,350]) {
    rect(x,91,17,25,'#293749'); rect(x+2,93,13,20,'#576171');
    rect(x+3,94,11,18,x===322?'#ad8f81':'#3a4d64'); rect(x+7,94,1,18,'#566173'); rect(x+3,102,11,1,'#566173');
  }
  polygon([[12,84],[209,78],[225,97],[219,164],[11,166]],'#262e43');
  rect(15,86,205,78,'#434350');
  rect(10,80,211,6,'#3d3847');
  rect(15,80,198,3,'#8c6b65');
  for(let y=91;y<161;y+=5) {
    rect(17,y,201,1,'#56505e');
    for(let x=19+(y%2)*7;x<216;x+=13) rect(x,y+1,1,3,'#333e50');
  }
  texture(rng,14,87,205,72,['#49505e','#514b5b','#373f50'],430,5);
  // Shop sign and awning.
  rect(32,88,163,16,'#242c40'); rect(34,89,158,12,'#7f5667');
  rect(36,91,155,9,'#d9a274'); rect(37,91,153,1,'#efbd89');
  glyphs(p,57,93,'LATE LIGHT','#574253');
  glyphs(p,152,93,'STORE','#625168');
  polygon([[11,103],[220,103],[224,118],[7,118]],'#6e5769');
  for(let x=9;x<223;x+=14) {
    polygon([[x+4,104],[x+12,104],[x+15,116],[x+3,116]],x%4?'#997173':'#795b73');
  }
  rect(7,117,217,3,'#c99281'); rect(10,120,210,2,'#433b51');
  rect(24,122,89,35,'#272b44'); rect(27,123,83,31,'#ddaf83');
  rect(114,122,39,41,'#292b40'); rect(117,123,33,37,'#a98679');
  rect(157,122,44,34,'#262b40'); rect(160,123,38,30,'#d4a881');
  for(const [x,w] of [[28,81],[161,36]]) {
    for(let y=135;y<153;y+=7) {
      rect(x,y,w,1,'#7c6a68');
      for(let col=x+2;col<x+w-5;col+=4) {
        const h=1+rng()*5;
        rect(col,y-h,2,h,['#79676a','#ad8e7b','#b57b68','#8d7972','#eed2a0'][Math.floor(rng()*5)]);
      }
    }
    line(x+4,147,x+21,126,'#efd4ae');
    line(x+7,144,x+21,127,'#c9ac93');
  }
  rect(64,122,2,36,'#67586c'); rect(120,126,25,26,'#56586c');
  rect(123,128,19,20,'#d3a993'); rect(126,131,14,5,'#6a6678');
  rect(127,132,12,1,'#e6cbae'); rect(119,153,29,5,'#6a5668'); rect(141,146,4,2,'#e5b292');
  rect(18,162,199,3,'#786070'); rect(20,162,194,1,'#9b7782');
  // Off-centre lamppost and roadside details.
  rect(283,101,3,76,'#283448'); rect(284,103,1,74,'#727080');
  rect(276,102,15,2,'#282d44'); rect(276,103,15,3,'#b99b8b');
  rect(278,106,10,2,'#ffd1a1'); rect(280,108,6,1,'#d4a48a');
  polygon([[276,108],[289,108],[311,169],[257,168]],'rgba(255,199,148,.08)');
  rect(218,147,10,19,'#444457'); rect(217,145,12,4,'#6e6172');
  rect(230,151,7,13,'#3c475a'); rect(229,149,9,3,'#565e70');
  rect(319,144,29,6,'#5a596b'); rect(322,151,23,2,'#9a7680'); rect(323,151,2,16,'#48475d');
  rect(341,150,2,16,'#565369'); rect(320,149,26,1,'#aca0a0');
  // Reflected sign light, intentionally broken by wet paving.
  for(let i=0;i<610;i++) {
    const y=164+rng()*43, f=(y-164)/43;
    const bright=rng()>.7;
    const x=32+rng()*167+(rng()-.5)*18*f;
    const col=bright?['#a17c84','#c99880','#8c7181'][i%3]:['#62596e','#786278','#6e626e'][i%3];
    if(rng()>.16+.65*f) rect(x,y,1+rng()*(2+f*15),1,col);
  }
  for(let i=0;i<75;i++) {
    const y=171+rng()*37, f=(y-170)/37, x=282+(rng()-.5)*(13+27*f);
    rect(x,y,2+rng()*8,1,i%3?'#746274':'#9b7b85');
  }
  disc(50,190,23,'#5d586c',.1);
  disc(172,181,21,'#6d6274',.08);
  disc(297,200,29,'#536376',.055);
}

const renderers = { home, station, coast, rain };

function backdrop(scene, light) {
  const key = scene + '/' + light;
  if (paintings.has(key)) return paintings.get(key);
  const bitmap = typeof OffscreenCanvas === 'function' ?
    new OffscreenCanvas(WIDTH, HEIGHT) : Object.assign(document.createElement('canvas'), { width: WIDTH,height: HEIGHT });
  const ctx = bitmap.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  const rnd = sequence({home:123,station:415,coast:831,rain:614}[scene]);
  renderers[scene](painter(ctx),light,rnd);
  paintings.set(key,bitmap);
  return bitmap;
}

function gull(p,x,y,t,colour) {
  const wave = Math.sin(t*5)>0;
  const { rect } = p;
  rect(x-4,y+(wave?-1:2),2,1,colour);
  rect(x-2,y+(wave?0:1),2,1,colour);
  rect(x,y+1,2,1,colour);
  rect(x+2,y+(wave?0:1),2,1,colour);
  rect(x+4,y+(wave?-1:2),2,1,colour);
}

function seaMotion(p,scene,t) {
  const rng=sequence(scene==='home'?719:161);
  const { rect }=p;
  for(let i=0;i<90;i++) {
    const origin=rng()*WIDTH, r=rng(), span=10+rng()*19, speed=.32+rng()*1.55;
    const x=(origin+t*speed*7)%384;
    const y=scene==='home'?87+Math.floor(r*26):98+Math.floor(r*64);
    if (scene==='home') {
      if(x<123||x>277||Math.abs(x-172)<5||Math.abs(x-230)<5||x<157&&y>95) continue;
    } else if(y>124&&x<145||y>131&&x<185||y>151&&x<244) continue;
    const glint=.5+Math.sin(t*2.1+i*3.2)*.5;
    if(glint>.76) rect(x,y,span*glint*.44,1,scene==='home'?'#d7967e':i%4?'#81999a':'#b8a49a');
  }
  if(scene==='coast') {
    for(let i=0;i<4;i++) gull(p,(t*16+i*29+150)%420-18,49+i*5+Math.sin(t+i)*5,t+i,'#494958');
  } else {
    const x=124+(t*10)%154;
    if(Math.abs(x-172)>8&&Math.abs(x-230)>8) gull(p,x,51+Math.sin(t*.9)*6,t,'#675261');
    const lamp = .034 + Math.sin(t*2.7)*.012;
    rect(349,101,20,1,'rgba(255,218,149,'+lamp+')');
  }
}

export function stationTrainBounds(t) {
  const cycle = t % 41;
  if (cycle < 8 || cycle > 24) return null;
  const left = 440 - (cycle - 8) * 64;
  const right = left + 332;
  return left < WIDTH && right > 0 ? [left, right] : null;
}

function train(p,t) {
  const { rect, polygon, disc } = p;
  const bounds = stationTrainBounds(t);
  if (!bounds) return;
  const [x] = bounds;
  for(let i=0;i<3;i++) {
    const at=x+i*113;
    polygon([[at,148],[at,122],[at+11,115],[at+93,115],[at+106,120],[at+106,149]],'#524856');
    polygon([[at+1,145],[at+1,123],[at+11,118],[at+93,117],[at+104,123],[at+104,146]],'#aa7c69');
    rect(at+3,135,99,8,'#825d64'); rect(at+1,140,102,1,'#cc9b76');
    rect(at+6,120,93,2,'#d1a17a'); rect(at+4,145,97,4,'#3e3c4b');
    for(let n=0;n<5;n++) {
      rect(at+11+n*17,124,14,11,'#514c5e');
      rect(at+12+n*17,125,12,7,n===0?'#daa981':'#a7a193');
      rect(at+12+n*17,128,12,1,'#c8a48b');
    }
    disc(at+22,150,4,'#373845'); disc(at+88,150,4,'#373845');
    if(i===0) rect(at+1,137,3,3,'#ffc78d');
    if(i<2) rect(at+104,144,13,2,'#343644');
  }
  // Only the foreground post silhouettes overlap the train's drawing band.
  if(x<159&&x+335>21) for(const px of [21,156]) {
    rect(px,115,7,35,'#3d3a47'); rect(px+2,115,4,35,'#7d665e');
    rect(px+5,115,1,35,'#b8866f');
  }
  if(x<188&&x+335>188) {
    rect(188,139,16,12,'#484554'); rect(190,139,13,12,'#a37565');
    rect(191,141,9,10,'#34384b'); rect(192,143,7,5,'#86a091');
  }
  if(x<135&&x+335>73){
    rect(74,149,59,5,'#835c57'); rect(74,150,59,1,'#c49071');
  }
}

function rainfall(p,t) {
  const {rect,line,disc} = p;
  const rng=sequence(702);
  for(let i=0;i<170;i++) {
    const origin=rng()*WIDTH, start=rng()*HEIGHT, speed=45+rng()*100;
    const y=(start+t*speed)%230-9;
    const x=(origin-t*speed*.30%384+384)%384;
    const len=3+(i%11===0?9:3)*rng();
    const colour=i%5?'rgba(147,174,194,.25)':'rgba(179,199,202,.45)';
    line(x,y,x-len*.3,y+len,colour);
    if(i%7===0&&y>174&&y<208) disc(x,y,3+(i%4),'rgba(173,178,191,.17)',.16);
  }
  for(let i=0;i<15;i++) {
    const x=47+i*12+Math.sin(t+i)*5;
    const y=166+i%5*6+Math.sin(t*2+i)*2;
    rect(x,y,2+i%7,1,'rgba(226,173,155,.22)');
  }
}

export function renderScene(ctx, scene, t = 0, light = 'dusk', motion = true) {
  if (!(scene in renderers)) scene='home';
  if (!(light in skies)) light='dusk';
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(backdrop(scene,light),0,0);
  if (!motion) return;
  const p=painter(ctx);
  if(scene==='home'||scene==='coast') seaMotion(p,scene,t);
  if(scene==='station') {
    train(p,t);
    if(t%17<7) gull(p,219+(t%17)*15,61, t,'#675663');
  }
  if(scene==='rain') rainfall(p,t);
}

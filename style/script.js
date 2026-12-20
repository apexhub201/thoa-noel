/**
 * ============================================================================
 * CHRISTMAS SURPRISE WEBSITE FOR THOA 🎄
 * Upgraded Engine:
 * - Low-glare crisp particle transitions -> Candy Bubble 3D typography scenes
 * - Depth-sorted 3D Volumetric Christmas Tree (zero blowout) + 3D Gift Boxes
 * ============================================================================
 */
(() => {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. CẤU HÌNH TỔNG & BẢNG MÀU DỊU MẮT, SẮC NÉT
  // --------------------------------------------------------------------------
  const CONFIG = {
    manifestUrl: 'style/images.json',
    imgBasePath: 'style/img/',
    fallbackImages: [
      'image1.jpg',
      'image2.jpg',
      'image3.jpg',
      'image4.jpg',
      'image5.jpg',
      'image6.jpg'
    ],
    musicVolume: 0.45,
    timings: {
      unlockToScene1: 650,
      textFormBeforeCandy: 1450,
      scene1Hold: 3800,
      scene1Scatter: 1150,
      scene2Hold: 3700,
      scene2Scatter: 1150,
      scene3FormBeforeSvg: 1550,
      scene3Hold: 4100,
      scene3Scatter: 1250,
      galleryPhotoStagger: 430,
      galleryHoldAfterAll: 4600,
      galleryDissolveToTree: 1400
    }
  };

  // Bảng màu đậm đà, có chiều sâu, không bị cháy trắng khi chồng lớp
  const PALETTE = {
    pink: '#ff88c8',
    hotPink: '#f04498',
    red: '#e8223d',
    white: '#f7edf5',
    lavender: '#cc94fa',
    pineDark: '#127841',
    green: '#1ea355',
    mint: '#38c77b',
    aqua: '#32b8a8',
    gold: '#f5c842',
    goldBright: '#ffe680',
    cookie: '#d6894b'
  };

  const PALETTE_KEYS = Object.keys(PALETTE);
  const CANDY_COLOR_CLASSES = ['c-pink', 'c-red', 'c-white', 'c-pink', 'c-red', 'c-lavender', 'c-white'];

  // --------------------------------------------------------------------------
  // 2. DOM & TRẠNG THÁI
  // --------------------------------------------------------------------------
  const canvas = document.getElementById('scene-canvas');
  const ctx = canvas.getContext('2d', { alpha: true });

  const unlockStage = document.getElementById('unlock-stage');
  const unlockBtn = document.getElementById('unlock-btn');
  const candyTextStage = document.getElementById('candy-text-stage');
  const candySceneBox = document.getElementById('candy-scene-box');
  const candyLinesEl = document.getElementById('candy-lines');
  const merryStage = document.getElementById('merry-stage');
  const galleryStage = document.getElementById('gallery-stage');
  const galleryCaption = document.getElementById('gallery-caption');
  const photoField = document.getElementById('photo-field');
  const bgMusic = document.getElementById('bg-music');

  const sampleCanvas = document.createElement('canvas');
  const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

  const state = {
    width: window.innerWidth,
    height: window.innerHeight,
    dpr: Math.min(window.devicePixelRatio || 1, 2),
    isMobile: window.innerWidth < 768,
    scene: 'idle', // idle | unlock | text1 | text2 | merry | gallery | tree
    subPhase: 'idle', // form | crystallize | scatter | ambient
    unlocked: false,
    time: 0,
    lastFrame: performance.now(),
    treeAngle: 0,
    treeIntroProgress: 0,
    pointerX: 0,
    pointerY: 0,
    loadedImages: [],
    particleCount: 2000
  };

  // Pre-rendered sprites dịu mắt (lõi sắc nét, quầng sáng gọn không gây lóa)
  const dotSprites = {};
  const starSprites = {};

  let mainParticles = [];
  let bgSnow = [];
  let orbitParticles = [];
  let treeGiftBoxes = [];
  let depthQueue = [];

  // --------------------------------------------------------------------------
  // 3. TẠO SPRITE HẠT DỊU MẮT (GIẢM CHÓI TỐI ĐA)
  // --------------------------------------------------------------------------
  function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const num = parseInt(clean, 16);
    return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
  }

  function createCrispDotSprite(hex) {
    const size = 48;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    const { r, g: gr, b } = hexToRgb(hex);

    // Quầng sáng rất gọn, lõi màu rõ thay vì toàn màu trắng chói
    const rad = g.createRadialGradient(24, 24, 0, 24, 24, 23);
    rad.addColorStop(0, `rgba(${Math.min(255, r + 55)}, ${Math.min(255, gr + 55)}, ${Math.min(255, b + 55)}, 0.96)`);
    rad.addColorStop(0.32, `rgba(${r}, ${gr}, ${b}, 0.88)`);
    rad.addColorStop(0.62, `rgba(${r}, ${gr}, ${b}, 0.24)`);
    rad.addColorStop(1, `rgba(${r}, ${gr}, ${b}, 0)`);

    g.fillStyle = rad;
    g.fillRect(0, 0, size, size);
    return c;
  }

  function createSubtleStarSprite(hex) {
    const size = 48;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    const { r, g: gr, b } = hexToRgb(hex);

    const rad = g.createRadialGradient(24, 24, 0, 24, 24, 20);
    rad.addColorStop(0, `rgba(${Math.min(255, r + 80)}, ${Math.min(255, gr + 80)}, ${Math.min(255, b + 80)}, 0.85)`);
    rad.addColorStop(0.42, `rgba(${r}, ${gr}, ${b}, 0.25)`);
    rad.addColorStop(1, `rgba(${r}, ${gr}, ${b}, 0)`);
    g.fillStyle = rad;
    g.fillRect(0, 0, size, size);

    g.fillStyle = 'rgba(255, 250, 253, 0.92)';
    g.beginPath();
    g.moveTo(24, 6);
    g.quadraticCurveTo(24, 22, 42, 24);
    g.quadraticCurveTo(24, 26, 24, 42);
    g.quadraticCurveTo(24, 26, 6, 24);
    g.quadraticCurveTo(24, 22, 24, 6);
    g.closePath();
    g.fill();
    return c;
  }

  function initSprites() {
    for (const key of PALETTE_KEYS) {
      dotSprites[key] = createCrispDotSprite(PALETTE[key]);
      starSprites[key] = createSubtleStarSprite(PALETTE[key]);
    }
  }

  // --------------------------------------------------------------------------
  // 4. KHỞI TẠO HẠT
  // --------------------------------------------------------------------------
  function computeOptimalParticleCount() {
    const cores = navigator.hardwareConcurrency || 4;
    const area = state.width * state.height;
    if (state.isMobile || cores <= 4) {
      return area < 400000 ? 1450 : 1750;
    }
    return area > 1400000 ? 2500 : 2200;
  }

  function createParticle(index) {
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.random() * Math.max(state.width, state.height) * 0.55;
    return {
      x: state.width * 0.5 + Math.cos(angle) * dist,
      y: state.height * 0.5 + Math.sin(angle) * dist,
      tx: state.width * 0.5,
      ty: state.height * 0.5,
      vx: 0,
      vy: 0,
      size: 1.5 + Math.random() * 1.8,
      tSize: 1.8,
      alpha: 0,
      tAlpha: 0,
      color: index % 2 === 0 ? 'pink' : 'white',
      isStar: Math.random() < 0.06,
      phase: Math.random() * Math.PI * 2,
      speed: 0.05 + Math.random() * 0.045,
      role: 'ambient',
      // 3D Tree coords
      bx: 0,
      by: 0,
      bz: 0,
      u: 0,
      // Cached projected values for depth sort
      sx: 0,
      sy: 0,
      rz: 0,
      scale: 1
    };
  }

  function initParticles() {
    state.particleCount = computeOptimalParticleCount();
    mainParticles = [];
    for (let i = 0; i < state.particleCount; i++) {
      mainParticles.push(createParticle(i));
    }

    orbitParticles = [];
    const orbitCount = state.isMobile ? 38 : 58;
    for (let i = 0; i < orbitCount; i++) {
      orbitParticles.push({
        angle: Math.random() * Math.PI * 2,
        radius: 64 + Math.random() * 62,
        speed: (0.28 + Math.random() * 0.52) * (Math.random() < 0.5 ? 1 : -1),
        size: 1.7 + Math.random() * 2.4,
        color: ['pink', 'white', 'lavender', 'hotPink'][i % 4],
        phase: Math.random() * Math.PI * 2,
        wobble: 4 + Math.random() * 12,
        isStar: i % 5 === 0
      });
    }

    bgSnow = [];
    const snowCount = state.isMobile ? 60 : 100;
    for (let i = 0; i < snowCount; i++) {
      bgSnow.push({
        x: Math.random() * state.width,
        y: Math.random() * state.height,
        vx: (Math.random() - 0.5) * 12,
        vy: 12 + Math.random() * 26,
        size: 1.2 + Math.random() * 2.2,
        alpha: 0.16 + Math.random() * 0.4,
        phase: Math.random() * Math.PI * 2,
        color: i % 5 === 0 ? 'pink' : i % 7 === 0 ? 'lavender' : 'white'
      });
    }
  }

  // --------------------------------------------------------------------------
  // 5. DỰNG PHONG CẢNH CHỮ BONG BÓNG KẸO 3D (CẢNH 1 & CẢNH 2)
  // --------------------------------------------------------------------------
  function renderCandyTypography(lines, isLarge) {
    candyLinesEl.innerHTML = '';
    candySceneBox.classList.toggle('scene-large', Boolean(isLarge));

    let colorIndex = 0;
    lines.forEach((line) => {
      const row = document.createElement('div');
      row.className = 'candy-row';

      const chars = Array.from(line.normalize('NFC'));
      chars.forEach((ch) => {
        if (ch === ' ') {
          const sp = document.createElement('span');
          sp.className = 'candy-space';
          row.appendChild(sp);
          return;
        }
        const span = document.createElement('span');
        const colClass = CANDY_COLOR_CLASSES[colorIndex % CANDY_COLOR_CLASSES.length];
        const tilt = ((colorIndex % 2 === 0 ? -1 : 1) * (2 + (colorIndex % 4) * 1.1)).toFixed(1);
        span.className = `candy-char ${colClass}`;
        span.dataset.ch = ch;
        span.textContent = ch;
        span.style.setProperty('--tilt', `${tilt}deg`);
        row.appendChild(span);
        colorIndex++;
      });

      candyLinesEl.appendChild(row);
    });
  }

  // Lấy mẫu hạt theo đúng hình dáng 2 dòng chữ để hạt hội tụ rồi kết tinh mượt thành chữ kẹo 3D
  function sampleCandyTextTargets(lines, isLarge) {
    const w = Math.floor(state.width);
    const h = Math.floor(state.height);
    sampleCanvas.width = w;
    sampleCanvas.height = h;
    sampleCtx.clearRect(0, 0, w, h);

    const maxChars = Math.max(...lines.map((l) => l.length));
    const horizontalBudget = w * (state.isMobile ? 0.78 : 0.68);
    const baseSize = isLarge
      ? Math.min(w * 0.115, h * 0.17, 108)
      : Math.min(w * 0.098, h * 0.145, 92);
    let fontSize = Math.max(32, Math.min(baseSize, (horizontalBudget / maxChars) * 1.55));

    sampleCtx.textAlign = 'center';
    sampleCtx.textBaseline = 'middle';
    sampleCtx.font = `800 ${fontSize}px "Baloo 2", "Quicksand", sans-serif`;

    const widest = Math.max(...lines.map((line) => sampleCtx.measureText(line).width));
    if (widest > horizontalBudget) {
      fontSize *= horizontalBudget / widest;
      sampleCtx.font = `800 ${fontSize}px "Baloo 2", "Quicksand", sans-serif`;
    }

    const lineHeight = fontSize * 1.12;
    const totalH = lineHeight * lines.length;
    const startY = h * 0.5 - totalH * 0.5 + lineHeight * 0.5;

    sampleCtx.fillStyle = '#ffffff';
    lines.forEach((line, idx) => {
      sampleCtx.fillText(line, w * 0.5, startY + idx * lineHeight);
    });

    const imgData = sampleCtx.getImageData(0, 0, w, h).data;
    const rawPoints = [];
    const step = state.isMobile ? 3 : 4;

    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        if (imgData[(y * w + x) * 4 + 3] > 110) {
          rawPoints.push({ x, y });
        }
      }
    }

    shuffleArray(rawPoints);

    const desiredShapeCount = Math.floor(state.particleCount * 0.82);
    const points = [];
    const candyColors = ['pink', 'red', 'white', 'lavender', 'hotPink'];

    for (let i = 0; i < desiredShapeCount; i++) {
      const p = rawPoints[i % rawPoints.length];
      // Phối màu theo từng vùng ngang mô phỏng các chữ cái nhiều màu kẹo
      const bucket = Math.floor(((p.x - (w * 0.5 - widest * 0.5)) / Math.max(1, widest)) * 7);
      const color = candyColors[Math.abs(bucket) % candyColors.length];
      points.push({
        x: p.x + (Math.random() - 0.5) * 1.8,
        y: p.y + (Math.random() - 0.5) * 1.8,
        color,
        size: (state.isMobile ? 1.45 : 1.75) + Math.random() * 0.9,
        alpha: 0.72 + Math.random() * 0.18,
        isStar: Math.random() < 0.04,
        role: 'shape'
      });
    }

    // Các đốm sao li ti nhẹ nhàng xoay quanh phong cảnh chữ
    const boxW = Math.min(w * 0.9, widest + 160);
    const boxH = Math.min(h * 0.65, totalH + 140);
    for (let i = desiredShapeCount; i < state.particleCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const rx = (0.42 + Math.random() * 0.28) * boxW;
      const ry = (0.42 + Math.random() * 0.34) * boxH;
      points.push({
        x: w * 0.5 + Math.cos(angle) * rx,
        y: h * 0.5 + Math.sin(angle) * ry,
        color: ['pink', 'white', 'lavender', 'red'][i % 4],
        size: 1.4 + Math.random() * 1.9,
        alpha: 0.36 + Math.random() * 0.38,
        isStar: Math.random() < 0.38,
        role: 'halo'
      });
    }

    return points;
  }

  // --------------------------------------------------------------------------
  // 6. LẤY MẪU TỌA ĐỘ MÀU CHO CẢNH 3 (MERRY CHRISTMAS)
  // --------------------------------------------------------------------------
  function sampleMerryTargets() {
    const w = Math.floor(state.width);
    const h = Math.floor(state.height);
    sampleCanvas.width = w;
    sampleCanvas.height = h;
    sampleCtx.clearRect(0, 0, w, h);

    const svgWidth = Math.min(w * (state.isMobile ? 0.96 : 0.94), 760);
    const svgHeight = svgWidth * (420 / 840);
    const offsetX = (w - svgWidth) * 0.5;
    const offsetY = (h - svgHeight) * 0.5;
    const sc = svgWidth / 840;

    sampleCtx.save();
    sampleCtx.translate(offsetX, offsetY);
    sampleCtx.scale(sc, sc);
    sampleCtx.textAlign = 'center';
    sampleCtx.textBaseline = 'alphabetic';

    const drawChar = (ch, x, y, size, color, rotDeg) => {
      sampleCtx.save();
      sampleCtx.translate(x, y);
      sampleCtx.rotate((rotDeg * Math.PI) / 180);
      sampleCtx.font = `800 ${size}px "Baloo 2", "Quicksand", sans-serif`;
      sampleCtx.fillStyle = color;
      sampleCtx.fillText(ch, 0, 0);
      sampleCtx.restore();
    };

    drawChar('M', 212, 184, 136, '#ff88c8', -6);
    drawChar('e', 316, 178, 126, '#e8223d', 3);
    drawChar('r', 392, 176, 126, '#ffffff', -3);
    drawChar('r', 454, 174, 126, '#ff88c8', 4);
    drawChar('y', 526, 178, 126, '#e8223d', -4);

    // Mũ Noel, bánh gừng, cây thông mini, kẹo gậy, hộp quà
    sampleCtx.fillStyle = '#e8223d';
    sampleCtx.beginPath();
    sampleCtx.arc(205, 92, 40, Math.PI, 0);
    sampleCtx.fill();
    sampleCtx.fillStyle = '#ffffff';
    sampleCtx.fillRect(145, 96, 118, 22);

    sampleCtx.fillStyle = '#d6894b';
    sampleCtx.beginPath();
    sampleCtx.arc(616, 136, 24, 0, Math.PI * 2);
    sampleCtx.fill();
    sampleCtx.fillRect(584, 152, 62, 44);

    sampleCtx.fillStyle = '#1ea355';
    sampleCtx.beginPath();
    sampleCtx.moveTo(712, 136);
    sampleCtx.lineTo(762, 246);
    sampleCtx.lineTo(652, 246);
    sampleCtx.closePath();
    sampleCtx.fill();

    sampleCtx.strokeStyle = '#e8223d';
    sampleCtx.lineWidth = 20;
    sampleCtx.lineCap = 'round';
    sampleCtx.beginPath();
    sampleCtx.moveTo(136, 360);
    sampleCtx.lineTo(116, 276);
    sampleCtx.arc(132, 272, 18, Math.PI, 0);
    sampleCtx.stroke();

    drawChar('C', 214, 336, 146, '#ffffff', -5);
    drawChar('h', 306, 332, 122, '#e8223d', 2);
    drawChar('r', 376, 330, 120, '#ffffff', -3);
    sampleCtx.fillStyle = '#ff88c8';
    sampleCtx.fillRect(408, 268, 28, 66);
    sampleCtx.fillStyle = '#ffffff';
    sampleCtx.beginPath();
    sampleCtx.arc(422, 242, 16, 0, Math.PI * 2);
    sampleCtx.fill();
    drawChar('s', 476, 330, 120, '#e8223d', -3);
    drawChar('t', 534, 329, 122, '#cc94fa', 4);
    drawChar('m', 612, 332, 116, '#ffffff', -2);
    drawChar('a', 684, 336, 116, '#e8223d', 4);
    drawChar('s', 744, 342, 114, '#ff88c8', -5);

    sampleCtx.fillStyle = '#f04498';
    sampleCtx.fillRect(748, 262, 56, 52);

    sampleCtx.restore();

    const data = sampleCtx.getImageData(0, 0, w, h).data;
    const raw = [];
    const step = state.isMobile ? 4 : 5;

    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const idx = (y * w + x) * 4;
        if (data[idx + 3] > 100) {
          raw.push({
            x,
            y,
            color: classifySampleColor(data[idx], data[idx + 1], data[idx + 2])
          });
        }
      }
    }

    shuffleArray(raw);
    const points = [];
    const shapeTotal = Math.floor(state.particleCount * 0.84);

    for (let i = 0; i < shapeTotal; i++) {
      const p = raw[i % raw.length];
      points.push({
        x: p.x + (Math.random() - 0.5) * 2,
        y: p.y + (Math.random() - 0.5) * 2,
        color: p.color,
        size: (state.isMobile ? 1.5 : 1.8) + Math.random() * 1,
        alpha: 0.78,
        isStar: Math.random() < 0.04,
        role: 'shape'
      });
    }

    for (let i = shapeTotal; i < state.particleCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      points.push({
        x: w * 0.5 + Math.cos(angle) * (svgWidth * 0.55 * (0.76 + Math.random() * 0.32)),
        y: h * 0.5 + Math.sin(angle) * (svgHeight * 0.6 * (0.76 + Math.random() * 0.32)),
        color: ['pink', 'white', 'red', 'lavender'][i % 4],
        size: 1.5 + Math.random() * 1.9,
        alpha: 0.4 + Math.random() * 0.35,
        isStar: Math.random() < 0.42,
        role: 'halo'
      });
    }

    return points;
  }

  function classifySampleColor(r, g, b) {
    if (g > 135 && r < 90) return 'green';
    if (r > 195 && g > 120 && b < 110) return 'cookie';
    if (r > 230 && g > 230 && b > 230) return 'white';
    if (b > 210 && r > 170 && g < 195) return 'lavender';
    if (r > 205 && g < 75 && b < 95) return 'red';
    if (r > 210 && b > 130) return g > 110 ? 'pink' : 'hotPink';
    return 'pink';
  }

  // --------------------------------------------------------------------------
  // 7. CẢNH 5 — CÂY THÔNG NOEL 3D SẮC NÉT, GIẢM CHÓI + HỘP QUÀ 3D TRANG TRÍ
  // --------------------------------------------------------------------------
  const GIFT_THEMES = [
    { top: '#ffb3db', front: '#ff74bc', side: '#d43d8a', ribbon: '#fff6fb', bow: '#f0213b' },
    { top: '#ff7082', front: '#e8223d', side: '#a60e23', ribbon: '#fde068', bow: '#fff5b8' },
    { top: '#e4c4ff', front: '#c084fc', side: '#8b46d4', ribbon: '#ffb3db', bow: '#fff7fc' },
    { top: '#fff7fc', front: '#f2dff0', side: '#cbb2cf', ribbon: '#f0213b', bow: '#ff6e9c' },
    { top: '#86efac', front: '#2ec476', side: '#15824a', ribbon: '#ff88c8', bow: '#ffe1f0' },
    { top: '#ffe885', front: '#f5be36', side: '#c28812', ribbon: '#e8223d', bow: '#ff7088' }
  ];

  function buildChristmasTree3D() {
    const count = state.particleCount;
    const minDim = Math.min(state.width, state.height);
    const treeHeight = Math.min(state.height * 0.65, minDim * 0.9);
    const maxRadius = treeHeight * 0.4;
    const topY = -treeHeight * 0.54;
    const bottomY = treeHeight * 0.33;
    const floorY = bottomY + treeHeight * 0.12;
    const tiers = 7;

    // 7.1. Dựng các hộp quà 3D nổi (cả dưới gốc cây lẫn hộp quà mini treo trang trí trên tán lá!)
    const gScale = Math.min(1.08, Math.max(0.68, minDim / 680));
    treeGiftBoxes = [];

    // 7 hộp quà lớn nhỏ quây đều quanh gốc cây
    const baseGifts = [
      { angle: 0.25, dist: maxRadius * 0.64, w: 40, h: 32, d: 38, theme: 0 },
      { angle: 1.15, dist: maxRadius * 0.52, w: 34, h: 36, d: 34, theme: 1 },
      { angle: 2.08, dist: maxRadius * 0.66, w: 42, h: 30, d: 40, theme: 2 },
      { angle: 3.05, dist: maxRadius * 0.56, w: 34, h: 28, d: 34, theme: 3 },
      { angle: 3.92, dist: maxRadius * 0.68, w: 38, h: 34, d: 36, theme: 4 },
      { angle: 4.85, dist: maxRadius * 0.54, w: 32, h: 28, d: 32, theme: 5 },
      { angle: 5.62, dist: maxRadius * 0.42, w: 28, h: 24, d: 28, theme: 1 }
    ];

    baseGifts.forEach((g) => {
      const w = g.w * gScale;
      const h = g.h * gScale;
      const d = g.d * gScale;
      treeGiftBoxes.push({
        type: 'giftBox',
        bx: Math.cos(g.angle) * g.dist,
        by: floorY - h * 0.5,
        bz: Math.sin(g.angle) * g.dist,
        w,
        h,
        d,
        rot: g.angle + 0.35,
        theme: GIFT_THEMES[g.theme % GIFT_THEMES.length],
        isHanging: false
      });
    });

    // 8 hộp quà mini đáng yêu treo trang trí ngay trên các tầng cây thông
    const hangingCount = 8;
    for (let i = 0; i < hangingCount; i++) {
      const u = 0.28 + (i / hangingCount) * 0.62;
      const angle = i * 2.39996 + 0.5;
      const tierPhase = (u * tiers) % 1;
      const r = maxRadius * u * (0.74 + 0.3 * tierPhase) + 4 * gScale;
      const s = (13.5 + (i % 3) * 2.2) * gScale;
      treeGiftBoxes.push({
        type: 'giftBox',
        bx: Math.cos(angle) * r,
        by: topY + u * (bottomY - topY) + 4,
        bz: Math.sin(angle) * r,
        w: s,
        h: s * 0.92,
        d: s,
        rot: angle,
        theme: GIFT_THEMES[(i + 1) % GIFT_THEMES.length],
        isHanging: true
      });
    }

    // 7.2. Phân bổ hạt 3D tạo tán cây nhiều tầng rõ nét, dịu mắt
    const nCanopy = Math.floor(count * 0.66);
    const nGarland = Math.floor(count * 0.13);
    const nOrnaments = Math.floor(count * 0.075);
    const nStar = Math.floor(count * 0.055);
    const nTrunk = Math.floor(count * 0.03);
    const nBaseHalo = count - nCanopy - nGarland - nOrnaments - nStar - nTrunk;

    let idx = 0;

    // Tán cây 7 tầng lá xòe mềm mại, chuyển sắc xanh thông đậm -> xanh ngọc -> phủ tuyết hồng/trắng đầu cành
    for (let i = 0; i < nCanopy; i++, idx++) {
      const p = mainParticles[idx];
      const u = Math.sqrt(Math.random());
      const tierFloat = u * tiers;
      const tierPhase = tierFloat - Math.floor(tierFloat);

      const theta = Math.random() * Math.PI * 2;
      const branches = 5 + Math.floor(u * 5);
      const tierFlare = 0.56 + 0.48 * Math.pow(tierPhase, 0.78);
      const scallop = 0.84 + 0.18 * Math.cos(theta * branches + Math.floor(tierFloat) * 1.15);
      // Tập trung nhiều hạt ở lớp vỏ tán để khối cây rõ nét, không bị mờ đặc bên trong
      const shellDepth = 0.42 + 0.58 * Math.pow(Math.random(), 0.38);

      const radius = maxRadius * u * tierFlare * scallop * shellDepth;
      const droop = Math.pow(tierPhase, 1.5) * 11 * u * shellDepth;

      p.bx = Math.cos(theta) * radius;
      p.by = topY + u * (bottomY - topY) + droop;
      p.bz = Math.sin(theta) * radius;
      p.u = u;
      p.role = 'tree';

      const rnd = Math.random();
      if (shellDepth > 0.93 && tierPhase > 0.72 && rnd < 0.24) {
        p.color = rnd < 0.14 ? 'white' : 'pink';
      } else if (shellDepth < 0.68) {
        p.color = 'pineDark';
      } else if (rnd < 0.5) {
        p.color = 'green';
      } else if (rnd < 0.82) {
        p.color = 'mint';
      } else {
        p.color = 'aqua';
      }

      p.tSize = (state.isMobile ? 1.5 : 1.85) + Math.random() * 1.1;
      p.tAlpha = 0.72 + Math.random() * 0.24;
      p.isStar = false;
    }

    // Dải đèn ruy băng ánh sáng vàng & hồng pastel quấn xoắn gọn gàng dọc các tầng cây
    for (let i = 0; i < nGarland; i++, idx++) {
      const p = mainParticles[idx];
      const strand = i % 2;
      const u = i / nGarland;
      const turns = 5.2;
      const theta = u * Math.PI * 2 * turns + strand * Math.PI;
      const tierPhase = (u * tiers) % 1;
      const r = maxRadius * u * (0.72 + 0.32 * tierPhase) + 5;

      p.bx = Math.cos(theta) * r + (Math.random() - 0.5) * 2.5;
      p.by = topY + u * (bottomY - topY) + (Math.random() - 0.5) * 2.5;
      p.bz = Math.sin(theta) * r + (Math.random() - 0.5) * 2.5;
      p.u = u;
      p.role = 'garland';
      p.color = strand === 0 ? 'gold' : 'pink';
      p.tSize = (state.isMobile ? 1.9 : 2.3) + Math.random() * 0.8;
      p.tAlpha = 0.88;
      p.isStar = i % 11 === 0;
    }

    // Các quả châu Noel tròn bóng (vẽ dạng hạt ngọc 3D rõ nét, không chói lòa)
    const baubleColors = ['red', 'pink', 'gold', 'lavender', 'hotPink'];
    for (let i = 0; i < nOrnaments; i++, idx++) {
      const p = mainParticles[idx];
      const u = 0.14 + (i / nOrnaments) * 0.82;
      const theta = i * 2.39996;
      const tierPhase = (u * tiers) % 1;
      const r = maxRadius * u * (0.74 + 0.3 * tierPhase) + 3;

      p.bx = Math.cos(theta) * r;
      p.by = topY + u * (bottomY - topY);
      p.bz = Math.sin(theta) * r;
      p.u = u;
      p.role = 'ornament';
      p.color = baubleColors[i % baubleColors.length];
      p.tSize = (state.isMobile ? 3.2 : 4.1) + Math.random() * 1.3;
      p.tAlpha = 0.96;
      p.isStar = false;
    }

    // Ngôi sao 5 cánh trên đỉnh cây (đường nét sắc sảo, vàng ấm dễ nhìn)
    const starOuter = Math.max(22, treeHeight * 0.072);
    const starInner = starOuter * 0.42;
    const starCenterY = topY - starOuter * 0.52;
    const starVerts = [];
    for (let k = 0; k < 10; k++) {
      const a = (k * Math.PI) / 5 - Math.PI / 2;
      const r = k % 2 === 0 ? starOuter : starInner;
      starVerts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }

    for (let i = 0; i < nStar; i++, idx++) {
      const p = mainParticles[idx];
      const e = i % 10;
      const v1 = starVerts[e];
      const v2 = starVerts[(e + 1) % 10];
      const t = Math.random();
      const fill = Math.random() < 0.62 ? 1 : Math.sqrt(Math.random());

      p.bx = (v1.x + (v2.x - v1.x) * t) * fill;
      p.by = starCenterY + (v1.y + (v2.y - v1.y) * t) * fill;
      p.bz = (1 - fill * 0.7) * (Math.random() - 0.5) * starOuter * 0.35;
      p.u = 0;
      p.role = 'starTop';
      p.color = Math.random() < 0.3 ? 'goldBright' : 'gold';
      p.tSize = (state.isMobile ? 1.8 : 2.2) + Math.random() * 1;
      p.tAlpha = 0.92;
      p.isStar = i % 9 === 0;
    }

    // Thân gỗ ấm
    for (let i = 0; i < nTrunk; i++, idx++) {
      const p = mainParticles[idx];
      const a = Math.random() * Math.PI * 2;
      const r = maxRadius * 0.095 * (0.45 + Math.random() * 0.55);
      p.bx = Math.cos(a) * r;
      p.by = bottomY + Math.random() * (floorY - bottomY);
      p.bz = Math.sin(a) * r;
      p.u = 1;
      p.role = 'trunk';
      p.color = 'cookie';
      p.tSize = 2.0;
      p.tAlpha = 0.8;
      p.isStar = false;
    }

    // Vòng tuyết & hạt sáng tinh tế dưới sàn quanh các hộp quà
    for (let i = 0; i < nBaseHalo && idx < count; i++, idx++) {
      const p = mainParticles[idx];
      const a = Math.random() * Math.PI * 2;
      const r = maxRadius * (0.32 + Math.random() * 0.92);
      p.bx = Math.cos(a) * r;
      p.by = floorY + (Math.random() - 0.5) * 6;
      p.bz = Math.sin(a) * r;
      p.u = 1;
      p.role = 'halo';
      p.color = i % 3 === 0 ? 'gold' : i % 3 === 1 ? 'pink' : 'white';
      p.tSize = 1.3 + Math.random() * 1.4;
      p.tAlpha = 0.35 + Math.random() * 0.32;
      p.isStar = i % 6 === 0;
    }
  }

  // Vẽ từng hộp quà 3D nổi khối thật có ruy băng & nơ xoay theo đúng góc nhìn của cây thông
  function draw3DGiftBox(box, cosY, sinY, cosX, sinX, fov, cx, cy, globalAlpha) {
    if (globalAlpha <= 0.02) return;

    const hw = box.w * 0.5;
    const hh = box.h * 0.5;
    const hd = box.d * 0.5;
    const cLoc = Math.cos(box.rot);
    const sLoc = Math.sin(box.rot);

    // Chuyển tọa độ cục bộ của hộp -> không gian cây -> chiếu phối cảnh 2D
    const projectLocal = (lx, ly, lz) => {
      const wx = box.bx + (lx * cLoc - lz * sLoc);
      const wy = box.by + ly;
      const wz = box.bz + (lx * sLoc + lz * cLoc);

      const rx = wx * cosY - wz * sinY;
      const rz0 = wx * sinY + wz * cosY;
      const ry = wy * cosX - rz0 * sinX;
      const rz = wy * sinX + rz0 * cosX;

      const depth = fov + rz + 250;
      const sc = depth > 40 ? fov / depth : 0.1;
      return { x: cx + rx * sc, y: cy + ry * sc, z: rz, sc };
    };

    const corners = [
      projectLocal(-hw, -hh, -hd), // 0: top back left
      projectLocal(hw, -hh, -hd),  // 1: top back right
      projectLocal(hw, -hh, hd),   // 2: top front right
      projectLocal(-hw, -hh, hd),  // 3: top front left
      projectLocal(-hw, hh, -hd),  // 4: bottom back left
      projectLocal(hw, hh, -hd),   // 5: bottom back right
      projectLocal(hw, hh, hd),    // 6: bottom front right
      projectLocal(-hw, hh, hd)    // 7: bottom front left
    ];

    const t = box.theme;
    // 6 mặt hộp theo thứ tự đỉnh để xét mặt hướng ra trước
    const faces = [
      { idx: [0, 1, 2, 3], color: t.top, crossRibbon: true },    // Nắp trên
      { idx: [3, 2, 6, 7], color: t.front, vRibbon: true },      // Mặt trước
      { idx: [1, 0, 4, 5], color: t.front, vRibbon: true },      // Mặt sau
      { idx: [2, 1, 5, 6], color: t.side, vRibbon: true },       // Mặt phải
      { idx: [0, 3, 7, 4], color: t.side, vRibbon: true }        // Mặt trái
    ];

    // Sắp xếp mặt xa vẽ trước, mặt gần vẽ sau
    faces.forEach((f) => {
      f.avgZ = (corners[f.idx[0]].z + corners[f.idx[1]].z + corners[f.idx[2]].z + corners[f.idx[3]].z) * 0.25;
    });
    faces.sort((a, b) => b.avgZ - a.avgZ);

    const bilerp = (p0, p1, p2, p3, u, v) => {
      const topX = p0.x + (p1.x - p0.x) * u;
      const topY = p0.y + (p1.y - p0.y) * u;
      const botX = p3.x + (p2.x - p3.x) * u;
      const botY = p3.y + (p2.y - p3.y) * u;
      return { x: topX + (botX - topX) * v, y: topY + (botY - topY) * v };
    };

    ctx.save();
    ctx.globalAlpha = globalAlpha;
    ctx.lineJoin = 'round';

    for (const f of faces) {
      const p0 = corners[f.idx[0]];
      const p1 = corners[f.idx[1]];
      const p2 = corners[f.idx[2]];
      const p3 = corners[f.idx[3]];

      // Mặt quay ra phía sau thì bỏ qua (Back-face culling)
      const cross = (p1.x - p0.x) * (p2.y - p1.y) - (p1.y - p0.y) * (p2.x - p1.x);
      if (cross >= 0) continue;

      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // Vẽ ruy băng bám chuẩn phối cảnh 3D trên từng mặt hộp
      ctx.fillStyle = t.ribbon;
      if (f.vRibbon) {
        const a = bilerp(p0, p1, p2, p3, 0.41, 0);
        const b = bilerp(p0, p1, p2, p3, 0.59, 0);
        const c = bilerp(p0, p1, p2, p3, 0.59, 1);
        const d = bilerp(p0, p1, p2, p3, 0.41, 1);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.lineTo(c.x, c.y);
        ctx.lineTo(d.x, d.y);
        ctx.closePath();
        ctx.fill();
      }
      if (f.crossRibbon) {
        // 2 dải ruy băng chéo chữ thập trên nắp hộp
        const r1a = bilerp(p0, p1, p2, p3, 0.41, 0);
        const r1b = bilerp(p0, p1, p2, p3, 0.59, 0);
        const r1c = bilerp(p0, p1, p2, p3, 0.59, 1);
        const r1d = bilerp(p0, p1, p2, p3, 0.41, 1);
        ctx.beginPath();
        ctx.moveTo(r1a.x, r1a.y);
        ctx.lineTo(r1b.x, r1b.y);
        ctx.lineTo(r1c.x, r1c.y);
        ctx.lineTo(r1d.x, r1d.y);
        ctx.closePath();
        ctx.fill();

        const r2a = bilerp(p0, p1, p2, p3, 0, 0.41);
        const r2b = bilerp(p0, p1, p2, p3, 1, 0.41);
        const r2c = bilerp(p0, p1, p2, p3, 1, 0.59);
        const r2d = bilerp(p0, p1, p2, p3, 0, 0.59);
        ctx.beginPath();
        ctx.moveTo(r2a.x, r2a.y);
        ctx.lineTo(r2b.x, r2b.y);
        ctx.lineTo(r2c.x, r2c.y);
        ctx.lineTo(r2d.x, r2d.y);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Vẽ chiếc nơ xinh trên đỉnh hộp quà
    const topCenter = projectLocal(0, -hh - 1.2, 0);
    const bowR = Math.max(3.2, box.w * 0.2 * topCenter.sc);
    ctx.fillStyle = t.bow;
    ctx.beginPath();
    ctx.ellipse(topCenter.x - bowR * 0.75, topCenter.y - bowR * 0.35, bowR * 0.85, bowR * 0.48, -0.45, 0, Math.PI * 2);
    ctx.ellipse(topCenter.x + bowR * 0.75, topCenter.y - bowR * 0.35, bowR * 0.85, bowR * 0.48, 0.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = t.ribbon;
    ctx.beginPath();
    ctx.arc(topCenter.x, topCenter.y - bowR * 0.12, bowR * 0.32, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // 8. CHUYỂN ĐỔI HẠT MƯỢT MÀ
  // --------------------------------------------------------------------------
  function assignTargets(points, swirlStrength = 0.6) {
    const cx = state.width * 0.5;
    const cy = state.height * 0.5;

    for (let i = 0; i < mainParticles.length; i++) {
      const p = mainParticles[i];
      const t = points[i % points.length];
      p.tx = t.x;
      p.ty = t.y;
      p.color = t.color;
      p.tSize = t.size;
      p.tAlpha = t.alpha;
      p.isStar = t.isStar;
      p.role = t.role;
      p.speed = 0.052 + Math.random() * 0.045;

      const dx = p.x - cx;
      const dy = p.y - cy;
      const dist = Math.hypot(dx, dy) || 1;
      p.vx += (-dy / dist) * swirlStrength * (2 + Math.random() * 3.5);
      p.vy += (dx / dist) * swirlStrength * (2 + Math.random() * 3.5);
    }
  }

  // Khi chữ kẹo 3D hiện lên, hạt lõi tản nhẹ ra làm vòng sao lung linh -> chữ đọc rõ 100%
  function softenShapeParticlesForReading() {
    state.subPhase = 'crystallize';
    for (const p of mainParticles) {
      if (p.role === 'shape') {
        p.tAlpha = 0.06;
      } else {
        p.tAlpha = 0.65;
      }
    }
  }

  function scatterParticles(intensity = 1) {
    state.subPhase = 'scatter';
    const cx = state.width * 0.5;
    const cy = state.height * 0.5;

    for (let i = 0; i < mainParticles.length; i++) {
      const p = mainParticles[i];
      if (p.role === 'shape') {
        p.alpha = 0.82;
      }
      const dx = p.x - cx;
      const dy = p.y - cy;
      const baseAngle = Math.atan2(dy, dx) + (Math.random() - 0.5) * 1.4;
      const burst = (1.6 + Math.random() * 4.8) * intensity;

      p.vx = Math.cos(baseAngle) * burst - Math.sin(baseAngle) * burst * 0.52;
      p.vy = Math.sin(baseAngle) * burst + Math.cos(baseAngle) * burst * 0.52 - 0.5;
      p.tAlpha = 0.42 + Math.random() * 0.38;
      p.tSize = 1.4 + Math.random() * 1.8;
    }
  }

  function burstFromUnlockButton() {
    const rect = unlockBtn.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const radius = rect.width * 0.5;

    for (let i = 0; i < mainParticles.length; i++) {
      const p = mainParticles[i];
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() < 0.72 ? radius * (0.94 + Math.random() * 0.14) : radius * Math.random() * 0.85;
      p.x = cx + Math.cos(a) * r;
      p.y = cy + Math.sin(a) * r;
      const outSpeed = 2.4 + Math.random() * 6.8;
      p.vx = Math.cos(a) * outSpeed - Math.sin(a) * 3.4;
      p.vy = Math.sin(a) * outSpeed + Math.cos(a) * 3.4;
      p.alpha = 0.88;
      p.tAlpha = 0.78;
      p.size = 1.5 + Math.random() * 2.1;
      p.color = ['pink', 'white', 'hotPink', 'lavender'][i % 4];
      p.isStar = Math.random() < 0.14;
    }
  }

  // --------------------------------------------------------------------------
  // 9. TẢI ẢNH KỶ NIỆM TỪ style/img/
  // --------------------------------------------------------------------------
  async function preloadMemories() {
    let filenames = [];
    try {
      const res = await fetch(CONFIG.manifestUrl, { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.images)) filenames = json.images;
      }
    } catch (_) {
      filenames = CONFIG.fallbackImages;
    }

    if (!filenames.length) filenames = CONFIG.fallbackImages;

    const checks = filenames.map(
      (name) =>
        new Promise((resolve) => {
          const src = name.startsWith('http') || name.startsWith('style/')
            ? name
            : CONFIG.imgBasePath + name;
          const img = new Image();
          img.onload = () =>
            resolve({
              src,
              naturalWidth: img.naturalWidth || 4,
              naturalHeight: img.naturalHeight || 3
            });
          img.onerror = () => resolve(null);
          img.src = src;
        })
    );

    const results = await Promise.all(checks);
    state.loadedImages = results.filter(Boolean);
  }

  function buildMemoryLayout(images) {
    const fieldRect = photoField.getBoundingClientRect();
    const fw = fieldRect.width || state.width * 0.92;
    const fh = fieldRect.height || state.height * 0.78;
    const count = images.length;

    let cols;
    if (count <= 1) cols = 1;
    else if (count === 2) cols = state.isMobile ? 1 : 2;
    else if (count <= 4) cols = 2;
    else if (count <= 9) cols = state.isMobile ? 2 : 3;
    else cols = state.isMobile ? 3 : 4;

    const rows = Math.ceil(count / cols);
    const cellW = fw / cols;
    const cellH = fh / rows;

    const maxImgW = Math.min(cellW * (state.isMobile ? 0.84 : 0.78), state.isMobile ? 170 : 255);
    const maxImgH = Math.min(cellH * (state.isMobile ? 0.82 : 0.78), state.isMobile ? 185 : 260);

    return images.map((item, idx) => {
      const row = Math.floor(idx / cols);
      const col = idx % cols;
      const itemsInRow = row === rows - 1 ? count - row * cols : cols;
      const rowOffset = ((cols - itemsInRow) * cellW) / 2;

      const jitterX = (Math.random() - 0.5) * cellW * 0.14;
      const jitterY = (Math.random() - 0.5) * cellH * 0.14;
      const xPx = rowOffset + (col + 0.5) * cellW + jitterX;
      const yPx = (row + 0.5) * cellH + jitterY;
      const rot = (idx % 2 === 0 ? -1 : 1) * (2.5 + Math.random() * 4.5);

      return {
        ...item,
        xPercent: (xPx / fw) * 100,
        yPercent: (yPx / fh) * 100,
        maxW: Math.max(96, Math.round(maxImgW)),
        maxH: Math.max(106, Math.round(maxImgH)),
        rot: rot.toFixed(1),
        startRot: (rot * 2.2).toFixed(1),
        swayDur: (4.4 + Math.random() * 2.2).toFixed(2)
      };
    });
  }

  function dissolveGalleryIntoParticles() {
    const rects = [];
    const captionRect = galleryCaption.getBoundingClientRect();
    if (captionRect.width > 0) rects.push({ rect: captionRect, isCaption: true });

    const cards = photoField.querySelectorAll('.memory-card');
    cards.forEach((card) => {
      const r = card.getBoundingClientRect();
      if (r.width > 0) rects.push({ rect: r, isCaption: false });
    });

    if (rects.length > 0) {
      for (let i = 0; i < mainParticles.length; i++) {
        const p = mainParticles[i];
        const targetBox = rects[i % rects.length];
        const r = targetBox.rect;
        p.x = r.left + Math.random() * r.width;
        p.y = r.top + Math.random() * r.height;
        const a = Math.random() * Math.PI * 2;
        const spd = 1.4 + Math.random() * 3.8;
        p.vx = Math.cos(a) * spd;
        p.vy = Math.sin(a) * spd - (1.1 + Math.random() * 2);
        p.alpha = 0.85;
        p.tAlpha = 0.75;
        p.size = 1.5 + Math.random() * 1.9;
        p.color = targetBox.isCaption
          ? (i % 2 === 0 ? 'pink' : 'white')
          : ['pink', 'white', 'lavender', 'gold', 'hotPink'][i % 5];
        p.isStar = Math.random() < 0.12;
      }
    }

    galleryCaption.classList.add('dissolving');
    cards.forEach((c) => c.classList.add('dissolving'));
  }

  // --------------------------------------------------------------------------
  // 10. CHUỖI KỂ CHUYỆN (STORY TIMELINE)
  // --------------------------------------------------------------------------
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function playBackgroundMusic() {
    if (!bgMusic) return;
    bgMusic.volume = 0.01;
    const playPromise = bgMusic.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {});
    }

    const start = performance.now();
    const fadeDuration = 1600;
    const stepFade = (now) => {
      const progress = Math.min(1, (now - start) / fadeDuration);
      bgMusic.volume = Math.max(0.01, progress * CONFIG.musicVolume);
      if (progress < 1) requestAnimationFrame(stepFade);
    };
    requestAnimationFrame(stepFade);
  }

  async function runStorySequence() {
    if (document.fonts && document.fonts.ready) {
      await Promise.race([document.fonts.ready, wait(1200)]);
    }

    // --- BƯỚC 0: MỞ KHÓA ---
    state.scene = 'unlock';
    state.subPhase = 'scatter';
    unlockBtn.classList.add('unlocking');
    playBackgroundMusic();
    burstFromUnlockButton();

    await wait(CONFIG.timings.unlockToScene1);
    unlockStage.classList.remove('active');

    // --- CẢNH 1: "chúc thoa iu của thịnh" (Hạt li ti -> Phong cảnh chữ kẹo 3D) ---
    state.scene = 'text1';
    state.subPhase = 'form';
    const scene1Lines = ['chúc thoa iu', 'của thịnh'];
    renderCandyTypography(scene1Lines, false);
    assignTargets(sampleCandyTextTargets(scene1Lines, false), 0.75);

    await wait(CONFIG.timings.textFormBeforeCandy);
    candyTextStage.classList.remove('dissolving');
    candyTextStage.classList.add('show');
    softenShapeParticlesForReading();

    await wait(CONFIG.timings.scene1Hold);
    candyTextStage.classList.remove('show');
    candyTextStage.classList.add('dissolving');
    scatterParticles(1.1);
    await wait(CONFIG.timings.scene1Scatter);
    candyTextStage.classList.remove('dissolving');

    // --- CẢNH 2: "giáng sinh vui vẻ" (Hạt li ti -> Phong cảnh chữ kẹo 3D) ---
    state.scene = 'text2';
    state.subPhase = 'form';
    const scene2Lines = ['giáng sinh', 'vui vẻ'];
    renderCandyTypography(scene2Lines, true);
    assignTargets(sampleCandyTextTargets(scene2Lines, true), 0.72);

    await wait(CONFIG.timings.textFormBeforeCandy);
    candyTextStage.classList.add('show');
    softenShapeParticlesForReading();

    await wait(CONFIG.timings.scene2Hold);
    candyTextStage.classList.remove('show');
    candyTextStage.classList.add('dissolving');
    scatterParticles(1.15);
    await wait(CONFIG.timings.scene2Scatter);
    candyTextStage.classList.remove('dissolving');

    // --- CẢNH 3: "Merry Christmas" ---
    state.scene = 'merry';
    state.subPhase = 'form';
    assignTargets(sampleMerryTargets(), 0.7);

    await wait(CONFIG.timings.scene3FormBeforeSvg);
    merryStage.classList.add('show');
    softenShapeParticlesForReading();

    await wait(CONFIG.timings.scene3Hold);
    merryStage.classList.remove('show');
    merryStage.classList.add('dissolving');
    scatterParticles(1.25);

    await wait(CONFIG.timings.scene3Scatter);
    merryStage.classList.remove('dissolving');

    // --- CẢNH 4: NHỮNG BỨC ẢNH KỶ NIỆM ---
    await runGalleryScene();

    // --- CẢNH 5: CÂY THÔNG NOEL 3D + HỘP QUÀ 3D ---
    state.scene = 'tree';
    state.subPhase = 'form';
    state.treeIntroProgress = 0;
    buildChristmasTree3D();

    for (const p of mainParticles) {
      p.speed = 0.04 + Math.random() * 0.03;
    }
  }

  async function runGalleryScene() {
    state.scene = 'gallery';
    state.subPhase = 'ambient';
    photoField.innerHTML = '';
    galleryCaption.classList.remove('visible', 'dissolving');
    galleryStage.classList.add('active');

    for (let i = 0; i < mainParticles.length; i++) {
      const p = mainParticles[i];
      p.tx = Math.random() * state.width;
      p.ty = Math.random() * state.height;
      p.tAlpha = i % 3 === 0 ? 0.34 : 0.08;
      p.tSize = 1.3 + Math.random() * 1.5;
      p.color = ['pink', 'white', 'lavender', 'gold'][i % 4];
      p.isStar = i % 10 === 0;
      p.speed = 0.015 + Math.random() * 0.015;
    }

    await wait(220);
    galleryCaption.classList.add('visible');

    const images = state.loadedImages;
    if (images.length > 0) {
      const layout = buildMemoryLayout(images);
      const cards = layout.map((item) => {
        const card = document.createElement('div');
        card.className = 'memory-card';
        card.style.setProperty('--x', `${item.xPercent}%`);
        card.style.setProperty('--y', `${item.yPercent}%`);
        card.style.setProperty('--rot', `${item.rot}deg`);
        card.style.setProperty('--start-rot', `${item.startRot}deg`);
        card.style.setProperty('--max-w', `${item.maxW}px`);
        card.style.setProperty('--max-h', `${item.maxH}px`);
        card.style.setProperty('--sway-dur', `${item.swayDur}s`);

        const img = document.createElement('img');
        img.src = item.src;
        img.alt = 'Kỷ niệm Giáng Sinh của Thoa';
        img.decoding = 'async';
        card.appendChild(img);
        photoField.appendChild(card);
        return card;
      });

      for (const card of cards) {
        await wait(CONFIG.timings.galleryPhotoStagger);
        card.classList.add('landed');
        setTimeout(() => {
          if (!card.classList.contains('dissolving')) card.classList.add('floating');
        }, 1400);
      }

      await wait(CONFIG.timings.galleryHoldAfterAll);
    } else {
      await wait(3200);
    }

    state.subPhase = 'scatter';
    dissolveGalleryIntoParticles();
    await wait(CONFIG.timings.galleryDissolveToTree);
    galleryStage.classList.remove('active');
    photoField.innerHTML = '';
  }

  // --------------------------------------------------------------------------
  // 11. VÒNG LẶP RENDER DỊU MẮT & CHIỀU SÂU 3D CHUẨN (SOURCE-OVER + Z-SORT)
  // --------------------------------------------------------------------------
  function drawBackgroundSnow(dt) {
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < bgSnow.length; i++) {
      const s = bgSnow[i];
      s.y += s.vy * dt;
      s.x += (s.vx + Math.sin(state.time * 0.9 + s.phase) * 11) * dt;

      if (s.y > state.height + 12) {
        s.y = -12;
        s.x = Math.random() * state.width;
      }
      if (s.x < -12) s.x = state.width + 12;
      if (s.x > state.width + 12) s.x = -12;

      const twinkle = 0.7 + 0.3 * Math.sin(state.time * 2.1 + s.phase);
      const drawR = s.size * 2.3;
      ctx.globalAlpha = s.alpha * twinkle;
      ctx.drawImage(dotSprites[s.color], s.x - drawR, s.y - drawR, drawR * 2, drawR * 2);
    }
  }

  function drawUnlockOrbitParticles() {
    const cx = state.width * 0.5;
    const cy = state.height * 0.5;
    ctx.globalCompositeOperation = 'source-over';

    for (let i = 0; i < orbitParticles.length; i++) {
      const o = orbitParticles[i];
      o.angle += o.speed * 0.016;
      const r = o.radius + Math.sin(state.time * 1.6 + o.phase) * o.wobble;
      const x = cx + Math.cos(o.angle) * r;
      const y = cy + Math.sin(o.angle) * r;
      const alpha = 0.42 + 0.45 * Math.sin(state.time * 2.4 + o.phase);
      const sprite = o.isStar ? starSprites[o.color] : dotSprites[o.color];
      const rad = o.size * (o.isStar ? 3.2 : 2.2);

      ctx.globalAlpha = Math.max(0.08, alpha);
      ctx.drawImage(sprite, x - rad, y - rad, rad * 2, rad * 2);
    }
  }

  function updateAndDrawMainParticles(dt) {
    // Dùng source-over để giữ màu sắc trong trẻo, tuyệt đối không bị cháy chói trắng
    ctx.globalCompositeOperation = 'source-over';
    const time = state.time;

    if (state.scene === 'tree') {
      updateAndDrawTree3D(dt);
      return;
    }

    for (let i = 0; i < mainParticles.length; i++) {
      const p = mainParticles[i];

      if (state.subPhase === 'scatter') {
        const swirl = 0.42 * dt;
        const oldVx = p.vx;
        p.vx = p.vx * Math.cos(swirl) - p.vy * Math.sin(swirl);
        p.vy = oldVx * Math.sin(swirl) + p.vy * Math.cos(swirl);
        p.vx *= 0.985;
        p.vy *= 0.985;
        p.x += p.vx * (dt * 60);
        p.y += p.vy * (dt * 60);
      } else {
        const floatAmp = p.role === 'halo' ? 7 : 1.1;
        const fx = p.tx + Math.sin(time * 1.8 + p.phase) * floatAmp;
        const fy = p.ty + Math.cos(time * 1.5 + p.phase) * floatAmp;

        p.vx = p.vx * 0.84 + (fx - p.x) * p.speed;
        p.vy = p.vy * 0.84 + (fy - p.y) * p.speed;
        p.x += p.vx;
        p.y += p.vy;
      }

      p.alpha += (p.tAlpha - p.alpha) * 0.08;
      p.size += (p.tSize - p.size) * 0.08;

      if (p.alpha < 0.02) continue;

      const shimmer = 0.82 + 0.18 * Math.sin(time * 3.1 + p.phase);
      const sprite = p.isStar ? starSprites[p.color] : dotSprites[p.color];
      const rad = p.size * (p.isStar ? 3.2 : 2.1);

      ctx.globalAlpha = Math.min(0.92, p.alpha * shimmer);
      ctx.drawImage(sprite, p.x - rad, p.y - rad, rad * 2, rad * 2);
    }
  }

  function updateAndDrawTree3D(dt) {
    state.treeIntroProgress = Math.min(1, state.treeIntroProgress + dt * 0.45);
    const easeIntro = 1 - Math.pow(1 - state.treeIntroProgress, 3);

    state.treeAngle += dt * (0.32 + state.pointerX * 0.22);

    const cx = state.width * 0.5;
    const cy = state.height * 0.54;
    const fov = Math.max(540, Math.min(state.width, state.height) * 0.98);
    const tiltX = 0.14 + state.pointerY * 0.06;
    const cosY = Math.cos(state.treeAngle);
    const sinY = Math.sin(state.treeAngle);
    const cosX = Math.cos(tiltX);
    const sinX = Math.sin(tiltX);

    // Sóng sáng dịu chạy dọc các tầng cây
    const wavePos = (state.time * 0.24) % 1.35;

    // Đưa tất cả hạt cây & hộp quà 3D vào hàng đợi để sắp xếp theo độ sâu Z (xa vẽ trước, gần vẽ sau)
    depthQueue.length = 0;

    for (let i = 0; i < mainParticles.length; i++) {
      const p = mainParticles[i];
      const rx = p.bx * cosY - p.bz * sinY;
      const rz0 = p.bx * sinY + p.bz * cosY;
      const ry = p.by * cosX - rz0 * sinX;
      const rz = p.by * sinX + rz0 * cosX;

      const depth = fov + rz + 250;
      const scale = depth > 40 ? fov / depth : 0.1;

      const breathe = p.role === 'tree' ? Math.sin(state.time * 1.8 + p.phase) * 1.2 : 0;
      const targetX = cx + rx * scale + breathe;
      const targetY = cy + ry * scale;

      const lerpFactor = 0.045 + easeIntro * 0.14;
      p.x += (targetX - p.x) * lerpFactor;
      p.y += (targetY - p.y) * lerpFactor;
      p.alpha += (p.tAlpha - p.alpha) * 0.06;
      p.size += (p.tSize - p.size) * 0.08;
      p.rz = rz;
      p.scale = scale;

      depthQueue.push(p);
    }

    // Thêm các hộp quà 3D vào cùng danh sách sắp xếp độ sâu Z
    const giftAlpha = Math.max(0, Math.min(1, (easeIntro - 0.35) / 0.65));
    for (let i = 0; i < treeGiftBoxes.length; i++) {
      const box = treeGiftBoxes[i];
      const rz0 = box.bx * sinY + box.bz * cosY;
      box.rz = box.by * sinX + rz0 * cosX;
      depthQueue.push(box);
    }

    // Sắp xếp từ xa đến gần (Z lớn -> Z nhỏ)
    depthQueue.sort((a, b) => b.rz - a.rz);

    // Vẽ từng phần tử theo đúng chiều sâu không gian 3D
    ctx.globalCompositeOperation = 'source-over';

    for (let i = 0; i < depthQueue.length; i++) {
      const item = depthQueue[i];

      if (item.type === 'giftBox') {
        draw3DGiftBox(item, cosY, sinY, cosX, sinX, fov, cx, cy, giftAlpha);
        continue;
      }

      const p = item;
      const distToWave = Math.abs(p.u - (1.15 - wavePos));
      const waveBoost = distToWave < 0.12 ? (1 - distToWave / 0.12) * 0.32 : 0;

      // Mặt sau cây tối dịu hơn mặt trước để tạo khối 3D có chiều sâu rõ ràng
      const depthShade = Math.max(0.32, Math.min(1.0, (p.scale - 0.48) * 1.55));
      const twinkle = 0.84 + 0.16 * Math.sin(state.time * (p.role === 'garland' ? 3.8 : 2.4) + p.phase);

      if (p.role === 'ornament') {
        // Vẽ quả châu tròn bóng 3D sắc nét có chấm phản sáng nhỏ
        const r = Math.max(2.1, p.size * p.scale * (1 + waveBoost * 0.25));
        ctx.globalAlpha = Math.min(0.98, p.alpha * depthShade);
        ctx.fillStyle = PALETTE[p.color];
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();

        // Chấm sáng phản chiếu tạo hiệu ứng quả châu thủy tinh
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.beginPath();
        ctx.arc(p.x - r * 0.32, p.y - r * 0.32, r * 0.3, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }

      const drawAlpha = Math.min(0.95, p.alpha * depthShade * twinkle + waveBoost * 0.22);
      const drawSize = p.size * p.scale * (1 + waveBoost * 0.28);
      const useStar = p.isStar || (p.role === 'garland' && waveBoost > 0.22 && i % 5 === 0);
      const sprite = useStar ? starSprites[p.color] : dotSprites[p.color];
      const rad = drawSize * (useStar ? 3.1 : 2.15);

      ctx.globalAlpha = drawAlpha;
      ctx.drawImage(sprite, p.x - rad, p.y - rad, rad * 2, rad * 2);
    }

    // Vẽ thêm lõi ngôi sao vàng 5 cánh sắc nét, dịu mắt trên đỉnh cây
    if (easeIntro > 0.45) {
      const minDim = Math.min(state.width, state.height);
      const treeHeight = Math.min(state.height * 0.65, minDim * 0.9);
      const starOuter = Math.max(22, treeHeight * 0.072);
      const starAnchorY = -treeHeight * 0.54 - starOuter * 0.52;
      const starYRot = starAnchorY * cosX;
      const starZRot = -starAnchorY * sinX;
      const starScale = fov / (fov + starZRot + 250);
      const sx = cx;
      const sy = cy + starYRot * starScale;
      const rOut = starOuter * 0.72 * starScale;
      const rIn = rOut * 0.44;

      ctx.save();
      ctx.globalAlpha = ((easeIntro - 0.45) / 0.55) * 0.92;
      ctx.translate(sx, sy);
      ctx.rotate(Math.sin(state.time * 1.4) * 0.08);
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = (k * Math.PI) / 5 - Math.PI / 2;
        const r = k % 2 === 0 ? rOut : rIn;
        if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fillStyle = '#fde047';
      ctx.shadowColor = 'rgba(253, 224, 71, 0.55)';
      ctx.shadowBlur = 12;
      ctx.fill();
      ctx.restore();
    }
  }

  function animate(now) {
    const dt = Math.min((now - state.lastFrame) / 1000, 0.05);
    state.lastFrame = now;
    state.time += dt;

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, state.width, state.height);

    drawBackgroundSnow(dt);

    if (state.scene === 'idle') {
      drawUnlockOrbitParticles();
    } else {
      updateAndDrawMainParticles(dt);
    }

    requestAnimationFrame(animate);
  }

  // --------------------------------------------------------------------------
  // 12. TIỆN ÍCH & SỰ KIỆN
  // --------------------------------------------------------------------------
  function shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  }

  function handleResize() {
    state.width = window.innerWidth;
    state.height = window.innerHeight;
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.isMobile = state.width < 768;

    canvas.width = Math.floor(state.width * state.dpr);
    canvas.height = Math.floor(state.height * state.dpr);
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    if (state.scene === 'text1' && state.subPhase === 'form') {
      assignTargets(sampleCandyTextTargets(['chúc thoa iu', 'của thịnh'], false), 0.2);
    } else if (state.scene === 'text2' && state.subPhase === 'form') {
      assignTargets(sampleCandyTextTargets(['giáng sinh', 'vui vẻ'], true), 0.2);
    } else if (state.scene === 'merry' && state.subPhase === 'form') {
      assignTargets(sampleMerryTargets(), 0.2);
    } else if (state.scene === 'tree') {
      buildChristmasTree3D();
    }
  }

  function bindEvents() {
    unlockBtn.addEventListener('click', () => {
      if (state.unlocked) return;
      state.unlocked = true;
      runStorySequence();
    });

    window.addEventListener(
      'pointermove',
      (e) => {
        state.pointerX = (e.clientX / state.width - 0.5) * 2;
        state.pointerY = (e.clientY / state.height - 0.5) * 2;
      },
      { passive: true }
    );

    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(handleResize, 160);
    });
  }

  
  function init() {
    initSprites();
    handleResize();
    initParticles();
    bindEvents();
    preloadMemories();
    requestAnimationFrame(animate);
  }

  init();
})();

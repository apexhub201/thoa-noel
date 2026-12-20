/**
 * ============================================================================
 * CHRISTMAS SURPRISE WEBSITE FOR THOA 🎄
 * Engine: Unified Canvas 2D Particle Morphing + 3D Volumetric Particle Tree
 * Sequence: Unlock -> Scene 1 -> Scene 2 -> Scene 3 -> Scene 4 -> Scene 5
 * ============================================================================
 */
(() => {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. CẤU HÌNH TỔNG & BẢNG MÀU
  // --------------------------------------------------------------------------
  const CONFIG = {
    manifestUrl: 'style/images.json',
    imgBasePath: 'style/img/',
    // Danh sách dự phòng nếu mở file trực tiếp (file://) không hỗ trợ fetch JSON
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
      unlockToScene1: 680,
      scene1Hold: 4400,
      scene1Scatter: 1250,
      scene2Hold: 4200,
      scene2Scatter: 1250,
      scene3FormBeforeSvg: 1850,
      scene3Hold: 4300,
      scene3Scatter: 1350,
      galleryPhotoStagger: 430,
      galleryHoldAfterAll: 4600,
      galleryDissolveToTree: 1450
    }
  };

  // Bảng màu kẹo ngọt & Giáng Sinh để dựng sprite phát sáng siêu mượt (60fps)
  const PALETTE = {
    pink: '#ff94cc',
    hotPink: '#ff52a8',
    red: '#ff2e4c',
    white: '#fff7fc',
    lavender: '#d8b4fe',
    green: '#22c55e',
    mint: '#34d399',
    aqua: '#2dd4bf',
    gold: '#fde047',
    cookie: '#f0a66c'
  };

  const PALETTE_KEYS = Object.keys(PALETTE);

  // --------------------------------------------------------------------------
  // 2. DOM REFERENCES & TRẠNG THÁI ỨNG DỤNG
  // --------------------------------------------------------------------------
  const canvas = document.getElementById('scene-canvas');
  const ctx = canvas.getContext('2d', { alpha: true });

  const unlockStage = document.getElementById('unlock-stage');
  const unlockBtn = document.getElementById('unlock-btn');
  const merryStage = document.getElementById('merry-stage');
  const galleryStage = document.getElementById('gallery-stage');
  const galleryCaption = document.getElementById('gallery-caption');
  const photoField = document.getElementById('photo-field');
  const bgMusic = document.getElementById('bg-music');

  // Offscreen canvas dùng để lấy mẫu tọa độ văn bản & hình khối
  const sampleCanvas = document.createElement('canvas');
  const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

  const state = {
    width: window.innerWidth,
    height: window.innerHeight,
    dpr: Math.min(window.devicePixelRatio || 1, 2),
    isMobile: window.innerWidth < 768,
    scene: 'idle', // idle | unlock | text1 | text2 | merry | gallery | tree
    subPhase: 'idle', // form | hold | scatter
    unlocked: false,
    time: 0,
    lastFrame: performance.now(),
    treeAngle: 0,
    treeIntroProgress: 0,
    pointerX: 0,
    pointerY: 0,
    loadedImages: [],
    particleCount: 2400
  };

  // Pre-rendered glow sprites cho hiệu năng tối ưu trên iOS & Android
  const glowSprites = {};
  const starSprites = {};

  // Các mảng hạt
  let mainParticles = [];
  let bgSnow = [];
  let orbitParticles = [];
  let fireworksOrSparks = [];

  // --------------------------------------------------------------------------
  // 3. KHỞI TẠO SPRITE PHÁT SÁNG (TỐI ƯU GPU THAY VÌ SHADOWBLUR)
  // --------------------------------------------------------------------------
  function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const num = parseInt(clean, 16);
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255
    };
  }

  function createGlowSprite(hex) {
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    const { r, g: gr, b } = hexToRgb(hex);

    const rad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    rad.addColorStop(0.22, `rgba(${r}, ${gr}, ${b}, 0.92)`);
    rad.addColorStop(0.52, `rgba(${r}, ${gr}, ${b}, 0.34)`);
    rad.addColorStop(1, `rgba(${r}, ${gr}, ${b}, 0)`);

    g.fillStyle = rad;
    g.fillRect(0, 0, size, size);
    return c;
  }

  function createStarSprite(hex) {
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    const { r, g: gr, b } = hexToRgb(hex);

    // Quầng sáng mềm
    const rad = g.createRadialGradient(32, 32, 0, 32, 32, 28);
    rad.addColorStop(0, 'rgba(255,255,255,0.95)');
    rad.addColorStop(0.35, `rgba(${r}, ${gr}, ${b}, 0.45)`);
    rad.addColorStop(1, `rgba(${r}, ${gr}, ${b}, 0)`);
    g.fillStyle = rad;
    g.fillRect(0, 0, size, size);

    // Ngôi sao 4 cánh lấp lánh
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(32, 5);
    g.quadraticCurveTo(32, 30, 59, 32);
    g.quadraticCurveTo(32, 34, 32, 59);
    g.quadraticCurveTo(32, 34, 5, 32);
    g.quadraticCurveTo(32, 30, 32, 5);
    g.closePath();
    g.fill();
    return c;
  }

  function initSprites() {
    for (const key of PALETTE_KEYS) {
      glowSprites[key] = createGlowSprite(PALETTE[key]);
      starSprites[key] = createStarSprite(PALETTE[key]);
    }
  }

  // --------------------------------------------------------------------------
  // 4. HỆ THỐNG HẠT CHÍNH & HẠT NỀN
  // --------------------------------------------------------------------------
  function computeOptimalParticleCount() {
    const cores = navigator.hardwareConcurrency || 4;
    const area = state.width * state.height;
    if (state.isMobile || cores <= 4) {
      return area < 400000 ? 1550 : 1850;
    }
    return area > 1400000 ? 3100 : 2650;
  }

  function createParticle(index) {
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.random() * Math.max(state.width, state.height) * 0.6;
    return {
      x: state.width * 0.5 + Math.cos(angle) * dist,
      y: state.height * 0.5 + Math.sin(angle) * dist,
      tx: state.width * 0.5,
      ty: state.height * 0.5,
      vx: 0,
      vy: 0,
      size: 1.6 + Math.random() * 2.4,
      tSize: 2.2,
      alpha: 0,
      tAlpha: 0,
      color: index % 2 === 0 ? 'pink' : 'white',
      isStar: Math.random() < 0.08,
      phase: Math.random() * Math.PI * 2,
      speed: 0.045 + Math.random() * 0.045,
      role: 'ambient', // ambient | shape | halo | tree | garland | ornament | starTop | gift | trunk
      // Dữ liệu không gian 3D cho Cảnh 5 (Cây thông Noel)
      bx: 0,
      by: 0,
      bz: 0,
      u: 0,
      orbitRadius: 0
    };
  }

  function initParticles() {
    state.particleCount = computeOptimalParticleCount();
    mainParticles = [];
    for (let i = 0; i < state.particleCount; i++) {
      mainParticles.push(createParticle(i));
    }

    // Hạt sáng bay quanh nút mở khóa
    orbitParticles = [];
    const orbitCount = state.isMobile ? 42 : 68;
    for (let i = 0; i < orbitCount; i++) {
      orbitParticles.push({
        angle: Math.random() * Math.PI * 2,
        radius: 64 + Math.random() * 64,
        speed: (0.28 + Math.random() * 0.55) * (Math.random() < 0.5 ? 1 : -1),
        size: 1.8 + Math.random() * 3.1,
        color: ['pink', 'white', 'lavender', 'hotPink'][i % 4],
        phase: Math.random() * Math.PI * 2,
        wobble: 4 + Math.random() * 14,
        isStar: i % 5 === 0
      });
    }

    // Tuyết & đốm sáng nền bay nhẹ xuyên suốt website
    bgSnow = [];
    const snowCount = state.isMobile ? 65 : 115;
    for (let i = 0; i < snowCount; i++) {
      bgSnow.push({
        x: Math.random() * state.width,
        y: Math.random() * state.height,
        vx: (Math.random() - 0.5) * 14,
        vy: 12 + Math.random() * 28,
        size: 1.2 + Math.random() * 2.8,
        alpha: 0.16 + Math.random() * 0.48,
        phase: Math.random() * Math.PI * 2,
        color: i % 5 === 0 ? 'pink' : i % 7 === 0 ? 'lavender' : 'white'
      });
    }
  }

  // --------------------------------------------------------------------------
  // 5. LẤY MẪU TỌA ĐỘ TỪ VĂN BẢN (CẢNH 1 & CẢNH 2)
  // --------------------------------------------------------------------------
  function sampleTextTargets(lines, options = {}) {
    const w = Math.floor(state.width);
    const h = Math.floor(state.height);
    sampleCanvas.width = w;
    sampleCanvas.height = h;
    sampleCtx.clearRect(0, 0, w, h);

    // Tự động tính kích thước font sao cho không bao giờ tràn màn hình
    const maxLineLength = Math.max(...lines.map((l) => l.length));
    const horizontalBudget = w * (state.isMobile ? 0.88 : 0.82);
    const baseSize = options.large
      ? Math.min(w * 0.13, h * 0.22, 138)
      : Math.min(w * 0.105, h * 0.18, 114);

    let fontSize = Math.max(34, Math.min(baseSize, (horizontalBudget / maxLineLength) * 1.65));

    sampleCtx.textAlign = 'center';
    sampleCtx.textBaseline = 'middle';
    sampleCtx.font = `800 ${fontSize}px "Baloo 2", "Quicksand", sans-serif`;

    // Kiểm tra độ rộng thực tế để co chữ chính xác 100%
    const widest = Math.max(...lines.map((line) => sampleCtx.measureText(line).width));
    if (widest > horizontalBudget) {
      fontSize *= horizontalBudget / widest;
      sampleCtx.font = `800 ${fontSize}px "Baloo 2", "Quicksand", sans-serif`;
    }

    const lineHeight = fontSize * 1.22;
    const totalHeight = lineHeight * lines.length;
    const startY = h * 0.5 - totalHeight * 0.5 + lineHeight * 0.5;

    sampleCtx.fillStyle = '#ffffff';
    lines.forEach((line, idx) => {
      sampleCtx.fillText(line, w * 0.5, startY + idx * lineHeight);
    });

    const imgData = sampleCtx.getImageData(0, 0, w, h).data;
    const rawPoints = [];
    const step = state.isMobile ? 3 : 4;

    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const a = imgData[(y * w + x) * 4 + 3];
        if (a > 110) {
          rawPoints.push({ x, y });
        }
      }
    }

    // Xáo trộn đều để mật độ hạt phủ mượt khắp mọi chữ cái
    shuffleArray(rawPoints);

    const desiredShapeCount = Math.floor(state.particleCount * 0.86);
    const points = [];
    const palette = options.palette || ['pink', 'white', 'pink', 'hotPink', 'lavender'];

    for (let i = 0; i < desiredShapeCount; i++) {
      const p = rawPoints[i % rawPoints.length];
      const normX = p.x / w;
      let color = palette[i % palette.length];
      if (options.gradientPinkWhite) {
        // Phối chuyển sắc hồng pastel - trắng kem tự nhiên
        const mix = (Math.sin(normX * Math.PI * 3 + (p.y / h) * 4) + 1) * 0.5;
        color = mix > 0.62 ? 'white' : mix > 0.25 ? 'pink' : 'hotPink';
      }
      points.push({
        x: p.x + (Math.random() - 0.5) * 1.6,
        y: p.y + (Math.random() - 0.5) * 1.6,
        color,
        size: (state.isMobile ? 1.7 : 2.1) + Math.random() * 1.4,
        alpha: 0.85 + Math.random() * 0.15,
        isStar: Math.random() < 0.04,
        role: 'shape'
      });
    }

    // Các hạt còn lại tạo vòng sao lấp lánh quanh dòng chữ
    const boxW = Math.min(w * 0.9, widest + 130);
    const boxH = Math.min(h * 0.65, totalHeight + 130);
    for (let i = desiredShapeCount; i < state.particleCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const rx = (0.45 + Math.random() * 0.25) * boxW;
      const ry = (0.45 + Math.random() * 0.35) * boxH;
      points.push({
        x: w * 0.5 + Math.cos(angle) * rx,
        y: h * 0.5 + Math.sin(angle) * ry,
        color: i % 3 === 0 ? 'white' : i % 3 === 1 ? 'pink' : 'lavender',
        size: 1.5 + Math.random() * 2.5,
        alpha: 0.45 + Math.random() * 0.5,
        isStar: Math.random() < 0.42,
        role: 'halo'
      });
    }

    return points;
  }

  // --------------------------------------------------------------------------
  // 6. LẤY MẪU TỌA ĐỘ MÀU CHO CẢNH 3 (MERRY CHRISTMAS BUBBLE EMBLEM)
  // --------------------------------------------------------------------------
  function sampleMerryTargets() {
    const w = Math.floor(state.width);
    const h = Math.floor(state.height);
    sampleCanvas.width = w;
    sampleCanvas.height = h;
    sampleCtx.clearRect(0, 0, w, h);

    // Khớp chính xác vị trí và tỷ lệ của #merry-svg (viewBox 840x420)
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

    // Vẽ lại các chữ cái và chi tiết bằng màu phân vùng chuẩn để lấy mẫu particle
    const drawChar = (ch, x, y, size, color, rotDeg) => {
      sampleCtx.save();
      sampleCtx.translate(x, y);
      sampleCtx.rotate((rotDeg * Math.PI) / 180);
      sampleCtx.font = `800 ${size}px "Baloo 2", "Quicksand", sans-serif`;
      sampleCtx.fillStyle = color;
      sampleCtx.fillText(ch, 0, 0);
      sampleCtx.restore();
    };

    // Hàng 1: Merry
    drawChar('M', 212, 184, 136, '#ff7fc1', -6);
    drawChar('e', 316, 178, 126, '#ff2943', 3);
    drawChar('r', 392, 176, 126, '#ffffff', -3);
    drawChar('r', 454, 174, 126, '#ff7fc1', 4);
    drawChar('y', 526, 178, 126, '#ff2943', -4);

    // Mũ Noel trên chữ M
    sampleCtx.fillStyle = '#ff2943';
    sampleCtx.beginPath();
    sampleCtx.arc(205, 92, 42, Math.PI, 0);
    sampleCtx.fill();
    sampleCtx.fillStyle = '#ffffff';
    sampleCtx.fillRect(145, 96, 118, 22);

    // Bánh gừng
    sampleCtx.fillStyle = '#f0a66c';
    sampleCtx.beginPath();
    sampleCtx.arc(616, 136, 24, 0, Math.PI * 2);
    sampleCtx.fill();
    sampleCtx.fillRect(584, 152, 62, 44);

    // Cây thông mini
    sampleCtx.fillStyle = '#22c55e';
    sampleCtx.beginPath();
    sampleCtx.moveTo(712, 136);
    sampleCtx.lineTo(762, 246);
    sampleCtx.lineTo(652, 246);
    sampleCtx.closePath();
    sampleCtx.fill();
    sampleCtx.fillStyle = '#fde047';
    sampleCtx.beginPath();
    sampleCtx.arc(714, 132, 14, 0, Math.PI * 2);
    sampleCtx.fill();

    // Kẹo gậy bên trái
    sampleCtx.strokeStyle = '#ff2943';
    sampleCtx.lineWidth = 22;
    sampleCtx.lineCap = 'round';
    sampleCtx.beginPath();
    sampleCtx.moveTo(136, 360);
    sampleCtx.lineTo(116, 276);
    sampleCtx.arc(132, 272, 18, Math.PI, 0);
    sampleCtx.stroke();

    // Hàng 2: Christmas
    drawChar('C', 214, 336, 146, '#ffffff', -5);
    drawChar('h', 306, 332, 122, '#ff2943', 2);
    drawChar('r', 376, 330, 120, '#ffffff', -3);
    // Chữ i + trái tim
    sampleCtx.fillStyle = '#ff7fc1';
    sampleCtx.fillRect(408, 268, 28, 66);
    sampleCtx.fillStyle = '#ffffff';
    sampleCtx.beginPath();
    sampleCtx.arc(422, 242, 16, 0, Math.PI * 2);
    sampleCtx.fill();

    drawChar('s', 476, 330, 120, '#ff2943', -3);
    drawChar('t', 534, 329, 122, '#d8b4fe', 4);
    drawChar('m', 612, 332, 116, '#ffffff', -2);
    drawChar('a', 684, 336, 116, '#ff2943', 4);
    drawChar('s', 744, 342, 114, '#ff7fc1', -5);

    // Hộp quà bên phải
    sampleCtx.fillStyle = '#ff52a8';
    sampleCtx.fillRect(748, 262, 56, 52);

    sampleCtx.restore();

    const data = sampleCtx.getImageData(0, 0, w, h).data;
    const raw = [];
    const step = state.isMobile ? 4 : 5;

    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const idx = (y * w + x) * 4;
        const a = data[idx + 3];
        if (a > 100) {
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          raw.push({ x, y, color: classifySampleColor(r, g, b) });
        }
      }
    }

    shuffleArray(raw);
    const points = [];
    const shapeTotal = Math.floor(state.particleCount * 0.88);

    for (let i = 0; i < shapeTotal; i++) {
      const p = raw[i % raw.length];
      points.push({
        x: p.x + (Math.random() - 0.5) * 2,
        y: p.y + (Math.random() - 0.5) * 2,
        color: p.color,
        size: (state.isMobile ? 1.8 : 2.2) + Math.random() * 1.5,
        alpha: 0.9,
        isStar: Math.random() < 0.05,
        role: 'shape'
      });
    }

    for (let i = shapeTotal; i < state.particleCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      points.push({
        x: w * 0.5 + Math.cos(angle) * (svgWidth * 0.56 * (0.75 + Math.random() * 0.35)),
        y: h * 0.5 + Math.sin(angle) * (svgHeight * 0.62 * (0.75 + Math.random() * 0.35)),
        color: ['pink', 'white', 'red', 'lavender'][i % 4],
        size: 1.8 + Math.random() * 2.6,
        alpha: 0.55 + Math.random() * 0.4,
        isStar: Math.random() < 0.5,
        role: 'halo'
      });
    }

    return points;
  }

  function classifySampleColor(r, g, b) {
    if (g > 165 && r < 100) return 'green';
    if (r > 235 && g > 205 && b < 120) return 'gold';
    if (r > 210 && g > 140 && b < 130) return 'cookie';
    if (r > 230 && g > 230 && b > 230) return 'white';
    if (b > 215 && r > 180 && g < 210) return 'lavender';
    if (r > 220 && g < 85 && b < 110) return 'red';
    if (r > 220 && b > 140) return g > 110 ? 'pink' : 'hotPink';
    return 'pink';
  }

  // --------------------------------------------------------------------------
  // 7. CẢNH 5 — DỰNG CÂY THÔNG NOEL 3D CHI TIẾT BẰNG HẠT ÁNH SÁNG
  // --------------------------------------------------------------------------
  function buildChristmasTree3D() {
    const count = state.particleCount;
    const minDim = Math.min(state.width, state.height);
    const treeHeight = Math.min(state.height * 0.66, minDim * 0.92);
    const maxRadius = treeHeight * 0.39;
    const topY = -treeHeight * 0.54;
    const bottomY = treeHeight * 0.34;
    const tiers = 8;

    // Phân bổ tỷ lệ chi tiết cho cây thông 3D
    const nCanopy = Math.floor(count * 0.65);
    const nGarland = Math.floor(count * 0.13);
    const nOrnaments = Math.floor(count * 0.06);
    const nStar = Math.floor(count * 0.055);
    const nGifts = Math.floor(count * 0.065);
    const nBaseHalo = count - nCanopy - nGarland - nOrnaments - nStar - nGifts;

    let idx = 0;

    // 7.1. Thân tán cây nhiều tầng lá (có gợn cành & độ sâu thể tích 3D)
    for (let i = 0; i < nCanopy; i++, idx++) {
      const p = mainParticles[idx];
      // Phân bố đều diện tích từ ngọn tới đáy
      const u = Math.sqrt(Math.random()); // 0 = đỉnh, 1 = đáy
      const tierFloat = u * tiers;
      const tierPhase = tierFloat - Math.floor(tierFloat); // 0 -> 1 trong từng tầng lá

      const theta = Math.random() * Math.PI * 2;
      const branchCount = 5 + Math.floor(u * 5);
      // Tán lá xòe ra cuối mỗi tầng và thu gọn nhẹ ở đầu tầng kế tiếp
      const tierFlare = 0.62 + 0.44 * Math.pow(tierPhase, 0.82);
      const branchScallop = 0.86 + 0.17 * Math.cos(theta * branchCount + Math.floor(tierFloat) * 1.1);
      // Độ dày thể tích bên trong tán cây (tập trung nhiều ở viền ngoài)
      const volumeDepth = 0.35 + 0.65 * Math.pow(Math.random(), 0.42);

      const radius = maxRadius * u * tierFlare * branchScallop * volumeDepth;
      // Đầu nhánh lá hơi rủ nhẹ tự nhiên
      const droop = Math.pow(tierPhase, 1.5) * 10 * u * volumeDepth;

      p.bx = Math.cos(theta) * radius;
      p.by = topY + u * (bottomY - topY) + droop;
      p.bz = Math.sin(theta) * radius;
      p.u = u;
      p.role = 'tree';

      // Phối màu: xanh lá Noel, xanh ngọc, đầu cành có ánh trắng & hồng nhẹ
      const rnd = Math.random();
      if (volumeDepth > 0.92 && rnd < 0.15) {
        p.color = rnd < 0.08 ? 'white' : 'pink';
      } else if (rnd < 0.44) {
        p.color = 'green';
      } else if (rnd < 0.78) {
        p.color = 'mint';
      } else {
        p.color = 'aqua';
      }
      p.tSize = (state.isMobile ? 1.5 : 1.9) + Math.random() * 1.5;
      p.tAlpha = 0.68 + Math.random() * 0.32;
      p.isStar = Math.random() < 0.04;
    }

    // 7.2. Dải đèn xoắn ốc phát sáng chạy dọc các tầng cây (2 dải đan xen)
    for (let i = 0; i < nGarland; i++, idx++) {
      const p = mainParticles[idx];
      const strand = i % 2;
      const u = i / nGarland;
      const turns = 5.4;
      const theta = u * Math.PI * 2 * turns + strand * Math.PI;
      const tierPhase = (u * tiers) % 1;
      const r = maxRadius * u * (0.76 + 0.3 * tierPhase) + 6;

      p.bx = Math.cos(theta) * r + (Math.random() - 0.5) * 4;
      p.by = topY + u * (bottomY - topY) + (Math.random() - 0.5) * 4;
      p.bz = Math.sin(theta) * r + (Math.random() - 0.5) * 4;
      p.u = u;
      p.role = 'garland';
      p.color = strand === 0 ? (i % 4 === 0 ? 'white' : 'gold') : (i % 4 === 0 ? 'lavender' : 'pink');
      p.tSize = (state.isMobile ? 2.2 : 2.7) + Math.random() * 1.3;
      p.tAlpha = 0.95;
      p.isStar = i % 7 === 0;
    }

    // 7.3. Các quả châu Noel phát sáng gắn trên đầu cành
    const baubleCenters = [];
    const baubleCount = 34;
    for (let b = 0; b < baubleCount; b++) {
      const u = 0.16 + (b / baubleCount) * 0.8;
      const theta = b * 2.39996; // Góc vàng (Golden Angle) phân bố cân đối tuyệt đẹp
      const r = maxRadius * u * 1.01;
      baubleCenters.push({
        x: Math.cos(theta) * r,
        y: topY + u * (bottomY - topY),
        z: Math.sin(theta) * r,
        u,
        color: ['red', 'pink', 'gold', 'lavender', 'hotPink'][b % 5]
      });
    }

    for (let i = 0; i < nOrnaments; i++, idx++) {
      const p = mainParticles[idx];
      const center = baubleCenters[i % baubleCount];
      // Cụm hạt tạo quả châu tròn 3D nhỏ
      const phi = Math.random() * Math.PI * 2;
      const costheta = Math.random() * 2 - 1;
      const rad = (2.5 + Math.random() * 3.5);
      const s = Math.sqrt(1 - costheta * costheta);

      p.bx = center.x + rad * s * Math.cos(phi);
      p.by = center.y + rad * costheta;
      p.bz = center.z + rad * s * Math.sin(phi);
      p.u = center.u;
      p.role = 'ornament';
      p.color = i % 5 === 0 ? 'white' : center.color;
      p.tSize = (state.isMobile ? 2.6 : 3.2) + Math.random() * 1.5;
      p.tAlpha = 1;
      p.isStar = i % 4 === 0;
    }

    // 7.4. Ngôi sao 5 cánh lớn phát sáng rực rỡ trên đỉnh cây
    const starOuter = Math.max(24, treeHeight * 0.075);
    const starInner = starOuter * 0.42;
    const starCenterY = topY - starOuter * 0.45;
    const starVertices = [];
    for (let k = 0; k < 10; k++) {
      const a = (k * Math.PI) / 5 - Math.PI / 2;
      const r = k % 2 === 0 ? starOuter : starInner;
      starVertices.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }

    for (let i = 0; i < nStar; i++, idx++) {
      const p = mainParticles[idx];
      const edgeIdx = i % 10;
      const v1 = starVertices[edgeIdx];
      const v2 = starVertices[(edgeIdx + 1) % 10];
      const t = Math.random();
      // Kết hợp viền sao sắc nét + ruột sao phát sáng có độ dày 3D
      const fillRatio = Math.random() < 0.52 ? 1 : Math.sqrt(Math.random());
      const px = (v1.x + (v2.x - v1.x) * t) * fillRatio;
      const py = (v1.y + (v2.y - v1.y) * t) * fillRatio;
      const pz = (1 - fillRatio * 0.7) * (Math.random() - 0.5) * starOuter * 0.45;

      p.bx = px;
      p.by = starCenterY + py;
      p.bz = pz;
      p.u = 0;
      p.role = 'starTop';
      p.color = Math.random() < 0.35 ? 'white' : 'gold';
      p.tSize = (state.isMobile ? 2.4 : 2.9) + Math.random() * 1.8;
      p.tAlpha = 1;
      p.isStar = i % 5 === 0;
    }

    // 7.5. Những hộp quà phát sáng 3D đặt dưới gốc cây
    const giftSpecs = [
      { angle: 0.4, dist: maxRadius * 0.48, w: 34, h: 30, d: 34, boxCol: 'pink', ribCol: 'gold' },
      { angle: 1.9, dist: maxRadius * 0.55, w: 40, h: 34, d: 38, boxCol: 'red', ribCol: 'white' },
      { angle: 3.35, dist: maxRadius * 0.46, w: 32, h: 28, d: 32, boxCol: 'lavender', ribCol: 'pink' },
      { angle: 4.8, dist: maxRadius * 0.54, w: 36, h: 32, d: 36, boxCol: 'hotPink', ribCol: 'gold' },
      { angle: 5.7, dist: maxRadius * 0.36, w: 26, h: 24, d: 26, boxCol: 'aqua', ribCol: 'white' }
    ];

    const scaleGift = Math.min(1.12, Math.max(0.7, minDim / 680));
    const floorY = bottomY + treeHeight * 0.11;

    for (let i = 0; i < nGifts; i++, idx++) {
      const p = mainParticles[idx];
      const g = giftSpecs[i % giftSpecs.length];
      const gw = g.w * scaleGift;
      const gh = g.h * scaleGift;
      const gd = g.d * scaleGift;

      const cx = Math.cos(g.angle) * g.dist;
      const cz = Math.sin(g.angle) * g.dist;
      const cy = floorY - gh * 0.5;

      // Dựng 12 cạnh hộp + dây ruy băng chữ thập trên nắp & 4 mặt
      let lx = 0, ly = 0, lz = 0;
      let isRibbon = false;
      const mode = Math.random();

      if (mode < 0.65) {
        // 12 cạnh của hình lập phương
        const edge = Math.floor(Math.random() * 12);
        const s = (Math.random() - 0.5);
        if (edge < 4) {
          lx = s * gw;
          ly = (edge % 2 === 0 ? -0.5 : 0.5) * gh;
          lz = (edge < 2 ? -0.5 : 0.5) * gd;
        } else if (edge < 8) {
          const e = edge - 4;
          lx = (e % 2 === 0 ? -0.5 : 0.5) * gw;
          ly = s * gh;
          lz = (e < 2 ? -0.5 : 0.5) * gd;
        } else {
          const e = edge - 8;
          lx = (e % 2 === 0 ? -0.5 : 0.5) * gw;
          ly = (e < 2 ? -0.5 : 0.5) * gh;
          lz = s * gd;
        }
      } else {
        // Ruy băng & nơ trên nắp hộp
        isRibbon = true;
        const rPart = Math.random();
        if (rPart < 0.35) {
          lx = (Math.random() - 0.5) * gw;
          ly = -0.5 * gh;
          lz = 0;
        } else if (rPart < 0.7) {
          lx = 0;
          ly = -0.5 * gh;
          lz = (Math.random() - 0.5) * gd;
        } else {
          // Nơ nhỏ trên đỉnh hộp
          const bowA = Math.random() * Math.PI * 2;
          lx = Math.cos(bowA) * gw * 0.24;
          ly = -0.5 * gh - Math.abs(Math.sin(bowA)) * gh * 0.22;
          lz = Math.sin(bowA * 2) * gd * 0.14;
        }
      }

      // Xoay nhẹ từng hộp quà cho tự nhiên
      const rot = g.angle + 0.4;
      const rx = lx * Math.cos(rot) - lz * Math.sin(rot);
      const rz = lx * Math.sin(rot) + lz * Math.cos(rot);

      p.bx = cx + rx;
      p.by = cy + ly;
      p.bz = cz + rz;
      p.u = 1;
      p.role = 'gift';
      p.color = isRibbon ? g.ribCol : g.boxCol;
      p.tSize = (state.isMobile ? 1.8 : 2.2) + Math.random() * 1.1;
      p.tAlpha = 0.92;
      p.isStar = isRibbon && Math.random() < 0.18;
    }

    // 7.6. Thân gỗ nhẹ & vòng hào quang stardust dưới chân cây thông
    for (let i = 0; i < nBaseHalo && idx < count; i++, idx++) {
      const p = mainParticles[idx];
      if (i < nBaseHalo * 0.28) {
        // Thân cây ánh vàng ấm
        const a = Math.random() * Math.PI * 2;
        const r = maxRadius * 0.085 * (0.4 + Math.random() * 0.6);
        p.bx = Math.cos(a) * r;
        p.by = bottomY + Math.random() * (floorY - bottomY);
        p.bz = Math.sin(a) * r;
        p.role = 'trunk';
        p.color = 'cookie';
        p.tSize = 2.0;
        p.tAlpha = 0.75;
        p.isStar = false;
      } else {
        // Vòng sáng tinh vân xoắn dưới sàn
        const a = Math.random() * Math.PI * 2;
        const r = maxRadius * (0.35 + Math.random() * 0.85);
        p.bx = Math.cos(a) * r;
        p.by = floorY + (Math.random() - 0.5) * 8;
        p.bz = Math.sin(a) * r;
        p.u = 1;
        p.role = 'halo';
        p.color = i % 3 === 0 ? 'gold' : i % 3 === 1 ? 'pink' : 'white';
        p.tSize = 1.5 + Math.random() * 1.8;
        p.tAlpha = 0.45 + Math.random() * 0.4;
        p.isStar = Math.random() < 0.25;
      }
    }
  }

  // --------------------------------------------------------------------------
  // 8. ĐIỀU PHỐI CHUYỂN CẢNH HẠT (PARTICLE MORPHING)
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
      p.speed = 0.048 + Math.random() * 0.045;

      // Tạo xung xoáy mềm khi bắt đầu hội tụ
      const dx = p.x - cx;
      const dy = p.y - cy;
      const dist = Math.hypot(dx, dy) || 1;
      p.vx += (-dy / dist) * swirlStrength * (2 + Math.random() * 4);
      p.vy += (dx / dist) * swirlStrength * (2 + Math.random() * 4);
    }
  }

  function scatterParticles(intensity = 1) {
    state.subPhase = 'scatter';
    const cx = state.width * 0.5;
    const cy = state.height * 0.5;

    for (let i = 0; i < mainParticles.length; i++) {
      const p = mainParticles[i];
      const dx = p.x - cx;
      const dy = p.y - cy;
      const baseAngle = Math.atan2(dy, dx) + (Math.random() - 0.5) * 1.4;
      const burst = (1.6 + Math.random() * 5.2) * intensity;

      // Đẩy tỏa ra kèm xoáy nhẹ tựa bụi tiên
      p.vx = Math.cos(baseAngle) * burst - Math.sin(baseAngle) * burst * 0.55;
      p.vy = Math.sin(baseAngle) * burst + Math.cos(baseAngle) * burst * 0.55 - 0.6;
      p.tAlpha = 0.45 + Math.random() * 0.45;
      p.tSize = 1.4 + Math.random() * 2.1;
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
      // 70% hạt sinh ra từ viền nút phát sáng, 30% từ bên trong ổ khóa
      const r = Math.random() < 0.72 ? radius * (0.94 + Math.random() * 0.14) : radius * Math.random() * 0.85;
      p.x = cx + Math.cos(a) * r;
      p.y = cy + Math.sin(a) * r;
      const outSpeed = 2.5 + Math.random() * 7.5;
      p.vx = Math.cos(a) * outSpeed - Math.sin(a) * 3.8;
      p.vy = Math.sin(a) * outSpeed + Math.cos(a) * 3.8;
      p.alpha = 0.95;
      p.tAlpha = 0.9;
      p.size = 1.6 + Math.random() * 2.6;
      p.color = ['pink', 'white', 'hotPink', 'lavender'][i % 4];
      p.isStar = Math.random() < 0.16;
    }
  }

  // --------------------------------------------------------------------------
  // 9. TẢI ẢNH KỶ NIỆM TỪ THƯ MỤC style/img/ THÔNG QUA MANIFEST
  // --------------------------------------------------------------------------
  async function preloadMemories() {
    let filenames = [];
    try {
      const res = await fetch(CONFIG.manifestUrl, { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.images)) {
          filenames = json.images;
        }
      }
    } catch (_) {
      filenames = CONFIG.fallbackImages;
    }

    if (!filenames.length) {
      filenames = CONFIG.fallbackImages;
    }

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

  // Bố cục các bức ảnh thông minh, giữ nguyên tỷ lệ ảnh gốc và tránh chồng lấn quá mức
  function buildMemoryLayout(images) {
    const fieldRect = photoField.getBoundingClientRect();
    const fw = fieldRect.width || state.width * 0.92;
    const fh = fieldRect.height || state.height * 0.78;
    const count = images.length;

    let cols;
    if (count <= 1) cols = 1;
    else if (count === 2) cols = state.isMobile ? 1 : 2;
    else if (count <= 4) cols = 2;
    else if (count <= 6) cols = state.isMobile ? 2 : 3;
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
      // Canh giữa hàng cuối nếu số ảnh không lấp đầy đủ cột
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

  // Biến toàn bộ các bức ảnh & chữ Cảnh 4 tan thành hạt ánh sáng li ti
  function dissolveGalleryIntoParticles() {
    const rects = [];
    const captionRect = galleryCaption.getBoundingClientRect();
    if (captionRect.width > 0) {
      rects.push({ rect: captionRect, isCaption: true });
    }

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
        // Đặt hạt ngay trên diện tích của ảnh và dòng chữ trước khi bốc bay lên
        p.x = r.left + Math.random() * r.width;
        p.y = r.top + Math.random() * r.height;
        const a = Math.random() * Math.PI * 2;
        const spd = 1.4 + Math.random() * 4.2;
        p.vx = Math.cos(a) * spd;
        p.vy = Math.sin(a) * spd - (1.2 + Math.random() * 2.2);
        p.alpha = 0.92;
        p.tAlpha = 0.85;
        p.size = 1.6 + Math.random() * 2.4;
        p.color = targetBox.isCaption
          ? (i % 2 === 0 ? 'pink' : 'white')
          : ['pink', 'white', 'lavender', 'gold', 'hotPink'][i % 5];
        p.isStar = Math.random() < 0.16;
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
      playPromise.catch(() => {
        // Trường hợp chưa có file style/nhac.mp3, vẫn chạy mượt animation không báo lỗi
      });
    }

    // Tăng âm lượng mượt mà đến mức vừa phải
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
    // Chờ font chữ sẵn sàng (giới hạn tối đa 1.2s để không bị đứng nếu offline)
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

    // --- CẢNH 1: "chúc thoa iu của thịnh" ---
    state.scene = 'text1';
    state.subPhase = 'form';
    const scene1Lines = state.width < 680 ? ['chúc thoa iu', 'của thịnh'] : ['chúc thoa iu của thịnh'];
    assignTargets(
      sampleTextTargets(scene1Lines, {
        large: false,
        gradientPinkWhite: true
      }),
      0.85
    );

    await wait(CONFIG.timings.scene1Hold);
    scatterParticles(1.1);
    await wait(CONFIG.timings.scene1Scatter);

    // --- CẢNH 2: "giáng sinh vui vẻ" ---
    state.scene = 'text2';
    state.subPhase = 'form';
    const scene2Lines = state.width < 560 ? ['giáng sinh', 'vui vẻ'] : ['giáng sinh vui vẻ'];
    assignTargets(
      sampleTextTargets(scene2Lines, {
        large: true,
        gradientPinkWhite: true
      }),
      0.75
    );

    await wait(CONFIG.timings.scene2Hold);
    scatterParticles(1.15);
    await wait(CONFIG.timings.scene2Scatter);

    // --- CẢNH 3: "Merry Christmas" (Candy 3D Bubble) ---
    state.scene = 'merry';
    state.subPhase = 'form';
    assignTargets(sampleMerryTargets(), 0.7);

    // Khi hạt hội tụ thành hình chữ Merry Christmas, kết tinh mượt lớp kẹo 3D bóng bẩy
    await wait(CONFIG.timings.scene3FormBeforeSvg);
    merryStage.classList.add('show');

    // Giảm nhẹ hạt lõi để nhường ánh sáng nổi bật cho chữ kẹo 3D, giữ các hạt sao xung quanh lung linh
    for (const p of mainParticles) {
      if (p.role === 'shape') {
        p.tAlpha = 0.22;
      } else {
        p.tAlpha = 0.85;
      }
    }

    await wait(CONFIG.timings.scene3Hold);

    // Tan chữ Merry Christmas thành hàng nghìn đốm sáng
    for (const p of mainParticles) {
      p.alpha = 0.95;
      p.tAlpha = 0.85;
    }
    merryStage.classList.remove('show');
    merryStage.classList.add('dissolving');
    scatterParticles(1.3);

    await wait(CONFIG.timings.scene3Scatter);
    merryStage.classList.remove('dissolving');

    // --- CẢNH 4: NHỮNG BỨC ẢNH KỶ NIỆM ---
    await runGalleryScene();

    // --- CẢNH 5: CÂY THÔNG NOEL 3D BẰNG ÁNH SÁNG ---
    state.scene = 'tree';
    state.subPhase = 'form';
    state.treeIntroProgress = 0;
    buildChristmasTree3D();

    // Xoáy nhẹ toàn bộ các hạt trước khi kết thành cây thông 3D
    for (const p of mainParticles) {
      p.speed = 0.036 + Math.random() * 0.032;
    }
  }

  async function runGalleryScene() {
    state.scene = 'gallery';
    state.subPhase = 'ambient';
    photoField.innerHTML = '';
    galleryCaption.classList.remove('visible', 'dissolving');
    galleryStage.classList.add('active');

    // Hạt nền chuyển sang chế độ đốm sáng nhẹ bay xung quanh khung ảnh
    for (let i = 0; i < mainParticles.length; i++) {
      const p = mainParticles[i];
      p.tx = Math.random() * state.width;
      p.ty = Math.random() * state.height;
      p.tAlpha = i % 3 === 0 ? 0.42 : 0.12;
      p.tSize = 1.4 + Math.random() * 1.8;
      p.color = ['pink', 'white', 'lavender', 'gold'][i % 4];
      p.isStar = i % 9 === 0;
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

      // Cho từng bức ảnh bay nhẹ từ trên xuống lần lượt
      for (const card of cards) {
        await wait(CONFIG.timings.galleryPhotoStagger);
        card.classList.add('landed');
        setTimeout(() => {
          if (!card.classList.contains('dissolving')) {
            card.classList.add('floating');
          }
        }, 1400);
      }

      await wait(CONFIG.timings.galleryHoldAfterAll);
    } else {
      // Nếu người dùng chưa kịp bỏ ảnh vào style/img/, vẫn giữ lời chúc rồi chuyển sang cây thông
      await wait(3200);
    }

    // Tan toàn bộ ảnh & dòng chữ thành hạt ánh sáng li ti
    state.subPhase = 'scatter';
    dissolveGalleryIntoParticles();

    await wait(CONFIG.timings.galleryDissolveToTree);
    galleryStage.classList.remove('active');
    photoField.innerHTML = '';
  }

  // --------------------------------------------------------------------------
  // 11. VÒNG LẶP RENDER 60FPS (REQUESTANIMATIONFRAME)
  // --------------------------------------------------------------------------
  function drawBackgroundSnow(dt) {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < bgSnow.length; i++) {
      const s = bgSnow[i];
      s.y += s.vy * dt;
      s.x += (s.vx + Math.sin(state.time * 0.9 + s.phase) * 12) * dt;

      if (s.y > state.height + 12) {
        s.y = -12;
        s.x = Math.random() * state.width;
      }
      if (s.x < -12) s.x = state.width + 12;
      if (s.x > state.width + 12) s.x = -12;

      const twinkle = 0.65 + 0.35 * Math.sin(state.time * 2.2 + s.phase);
      const drawR = s.size * 3.1;
      ctx.globalAlpha = s.alpha * twinkle;
      ctx.drawImage(glowSprites[s.color], s.x - drawR, s.y - drawR, drawR * 2, drawR * 2);
    }
  }

  function drawUnlockOrbitParticles() {
    const cx = state.width * 0.5;
    const cy = state.height * 0.5;
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < orbitParticles.length; i++) {
      const o = orbitParticles[i];
      o.angle += o.speed * 0.016;
      const r = o.radius + Math.sin(state.time * 1.6 + o.phase) * o.wobble;
      const x = cx + Math.cos(o.angle) * r;
      const y = cy + Math.sin(o.angle) * r;
      const alpha = 0.45 + 0.55 * Math.sin(state.time * 2.6 + o.phase);
      const sprite = o.isStar ? starSprites[o.color] : glowSprites[o.color];
      const rad = o.size * (o.isStar ? 3.8 : 2.8);

      ctx.globalAlpha = Math.max(0.08, alpha);
      ctx.drawImage(sprite, x - rad, y - rad, rad * 2, rad * 2);
    }
  }

  function updateAndDrawMainParticles(dt) {
    ctx.globalCompositeOperation = 'lighter';
    const time = state.time;

    if (state.scene === 'tree') {
      updateAndDrawTree3D(dt);
      return;
    }

    for (let i = 0; i < mainParticles.length; i++) {
      const p = mainParticles[i];

      if (state.subPhase === 'scatter') {
        // Bụi sáng xoáy trôi mượt
        const swirl = 0.45 * dt;
        const oldVx = p.vx;
        p.vx = p.vx * Math.cos(swirl) - p.vy * Math.sin(swirl);
        p.vy = oldVx * Math.sin(swirl) + p.vy * Math.cos(swirl);
        p.vx *= 0.985;
        p.vy *= 0.985;
        p.x += p.vx * (dt * 60);
        p.y += p.vy * (dt * 60);
      } else {
        // Hội tụ mượt bằng lực đàn hồi + dao động thở nhẹ
        const floatAmp = p.role === 'halo' ? 7.5 : 1.15;
        const fx = p.tx + Math.sin(time * 1.8 + p.phase) * floatAmp;
        const fy = p.ty + Math.cos(time * 1.5 + p.phase) * floatAmp;

        p.vx = p.vx * 0.84 + (fx - p.x) * p.speed;
        p.vy = p.vy * 0.84 + (fy - p.y) * p.speed;
        p.x += p.vx;
        p.y += p.vy;
      }

      p.alpha += (p.tAlpha - p.alpha) * 0.07;
      p.size += (p.tSize - p.size) * 0.08;

      if (p.alpha < 0.02) continue;

      const shimmer = 0.78 + 0.22 * Math.sin(time * 3.4 + p.phase);
      const sprite = p.isStar ? starSprites[p.color] : glowSprites[p.color];
      const rad = p.size * (p.isStar ? 3.8 : 2.75);

      ctx.globalAlpha = Math.min(1, p.alpha * shimmer);
      ctx.drawImage(sprite, p.x - rad, p.y - rad, rad * 2, rad * 2);
    }
  }

  function updateAndDrawTree3D(dt) {
    state.treeIntroProgress = Math.min(1, state.treeIntroProgress + dt * 0.42);
    const easeIntro = 1 - Math.pow(1 - state.treeIntroProgress, 3);

    // Xoay cây thông 3D đều đặn + tương tác nhẹ theo con trỏ chuột/chạm
    state.treeAngle += dt * (0.34 + state.pointerX * 0.25);

    const cx = state.width * 0.5;
    const cy = state.height * 0.54;
    const fov = Math.max(540, Math.min(state.width, state.height) * 0.98);
    const tiltX = 0.11 + state.pointerY * 0.06; // Góc nhìn 3D hơi nghiêng từ trên xuống để thấy rõ hộp quà
    const cosY = Math.cos(state.treeAngle);
    const sinY = Math.sin(state.treeAngle);
    const cosX = Math.cos(tiltX);
    const sinX = Math.sin(tiltX);

    // Sóng ánh sáng chạy dọc các tầng cây liên tục
    const wavePos = (state.time * 0.26) % 1.35;

    // Vẽ hào quang mềm phía sau ngôi sao đỉnh cây
    const minDim = Math.min(state.width, state.height);
    const treeHeight = Math.min(state.height * 0.66, minDim * 0.92);
    const starAnchorY = -treeHeight * 0.54 - Math.max(24, treeHeight * 0.075) * 0.45;
    const starYRot = starAnchorY * cosX;
    const starZRot = -starAnchorY * sinX;
    const starScale = fov / (fov + starZRot + 240);
    const starScreenX = cx;
    const starScreenY = cy + starYRot * starScale;

    if (easeIntro > 0.35) {
      const flareAlpha = (easeIntro - 0.35) * 0.95 * (0.82 + 0.18 * Math.sin(state.time * 3.2));
      const flareSize = (state.isMobile ? 74 : 108) * (0.94 + 0.08 * Math.sin(state.time * 2.4));
      ctx.globalAlpha = flareAlpha * 0.55;
      ctx.drawImage(starSprites.gold, starScreenX - flareSize, starScreenY - flareSize, flareSize * 2, flareSize * 2);
    }

    // Chiếu 3D -> 2D và di chuyển mượt các hạt vào đúng vị trí không gian của cây thông
    for (let i = 0; i < mainParticles.length; i++) {
      const p = mainParticles[i];

      // Phép xoay 3D quanh trục Y và nghiêng trục X
      const rx = p.bx * cosY - p.bz * sinY;
      const rz0 = p.bx * sinY + p.bz * cosY;
      const ry = p.by * cosX - rz0 * sinX;
      const rz = p.by * sinX + rz0 * cosX;

      const depth = fov + rz + 240;
      const scale = depth > 40 ? fov / depth : 0.1;

      // Nhịp thở rất nhẹ cho tán cây sống động
      const breathe = p.role === 'tree' ? Math.sin(state.time * 1.9 + p.phase) * 1.5 : 0;
      const targetX = cx + rx * scale + breathe;
      const targetY = cy + ry * scale;

      const lerpFactor = 0.045 + easeIntro * 0.14;
      p.x += (targetX - p.x) * lerpFactor;
      p.y += (targetY - p.y) * lerpFactor;
      p.alpha += (p.tAlpha - p.alpha) * 0.06;
      p.size += (p.tSize - p.size) * 0.08;

      // Hiệu ứng sóng sáng chạy dọc chiều cao cây (u: 0 -> 1)
      const distToWave = Math.abs(p.u - (1.15 - wavePos));
      const waveBoost = distToWave < 0.14 ? (1 - distToWave / 0.14) * 0.65 : 0;

      // Giảm sáng nhẹ các hạt ở mặt sau để tạo chiều sâu không gian 3D rõ nét
      const depthAlpha = Math.max(0.32, Math.min(1.15, (scale - 0.52) * 1.55));
      const twinkle = 0.76 + 0.24 * Math.sin(state.time * (p.role === 'ornament' ? 4.4 : 2.8) + p.phase);

      let drawAlpha = Math.min(1, p.alpha * depthAlpha * twinkle + waveBoost * 0.45);
      let drawSize = p.size * scale * (1 + waveBoost * 0.42);

      // Ngôi sao đỉnh cây & quả châu sáng rực hơn
      const useStar = p.isStar || (waveBoost > 0.42 && i % 4 === 0);
      const sprite = useStar ? starSprites[p.color] : glowSprites[p.color];
      const rad = drawSize * (useStar ? 3.9 : 2.8);

      ctx.globalAlpha = drawAlpha;
      ctx.drawImage(sprite, p.x - rad, p.y - rad, rad * 2, rad * 2);
    }
  }

  function animate(now) {
    const dt = Math.min((now - state.lastFrame) / 1000, 0.05);
    state.lastFrame = now;
    state.time += dt;

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, state.width, state.height);

    // Tuyết và hạt sáng nền luôn chuyển động nhẹ nhàng
    drawBackgroundSnow(dt);

    if (state.scene === 'idle') {
      drawUnlockOrbitParticles();
    } else {
      updateAndDrawMainParticles(dt);
    }

    requestAnimationFrame(animate);
  }

  // --------------------------------------------------------------------------
  // 12. TIỆN ÍCH, RESPONSIVE & SỰ KIỆN TƯƠNG TÁC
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

    // Cập nhật lại tọa độ mục tiêu nếu người dùng xoay màn hình giữa chừng
    if (state.scene === 'text1' && state.subPhase === 'form') {
      const lines = state.width < 680 ? ['chúc thoa iu', 'của thịnh'] : ['chúc thoa iu của thịnh'];
      assignTargets(sampleTextTargets(lines, { large: false, gradientPinkWhite: true }), 0.2);
    } else if (state.scene === 'text2' && state.subPhase === 'form') {
      const lines = state.width < 560 ? ['giáng sinh', 'vui vẻ'] : ['giáng sinh vui vẻ'];
      assignTargets(sampleTextTargets(lines, { large: true, gradientPinkWhite: true }), 0.2);
    } else if (state.scene === 'merry' && state.subPhase === 'form') {
      assignTargets(sampleMerryTargets(), 0.2);
    } else if (state.scene === 'tree') {
      buildChristmasTree3D();
    }
  }

  function bindEvents() {
    // Nút mở khóa duy nhất kích hoạt cả âm thanh lẫn chuỗi hiệu ứng
    unlockBtn.addEventListener('click', () => {
      if (state.unlocked) return;
      state.unlocked = true;
      runStorySequence();
    });

    // Tương tác góc nhìn 3D rất nhẹ trên desktop & mobile khi ở cảnh cây thông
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

  // --------------------------------------------------------------------------
  // 13. KHỞI CHẠY ỨNG DỤNG
  // --------------------------------------------------------------------------
  function init() {
    initSprites();
    handleResize();
    initParticles();
    bindEvents();
    preloadMemories(); // Tải sẵn toàn bộ ảnh trong lúc chờ nhấn nút mở khóa
    requestAnimationFrame(animate);
  }

  init();
})();

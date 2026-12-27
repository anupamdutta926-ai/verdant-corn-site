/* ==========================================================================
   VERDANT — Corn. Revolutionized.
   Interactive Scroll Storytelling & Real-Time Canvas 3D Engine
   ========================================================================== */

(() => {
  'use strict';

  const scenes = Array.from(document.querySelectorAll('.scene'));
  const chapterDots = Array.from(document.querySelectorAll('.chapter-dot'));
  const headerChapter = document.getElementById('header-chapter');
  const scrollIndex = document.getElementById('scroll-index');
  const scrollRing = document.getElementById('scroll-ring-progress');
  const scrollNextBtn = document.getElementById('scroll-next-btn');
  const menuToggle = document.getElementById('menu-toggle');
  const navDrawer = document.getElementById('nav-drawer');
  const drawerClose = document.getElementById('drawer-close');
  const motionToggle = document.getElementById('motion-toggle');
  const cursorHalo = document.getElementById('cursor-halo');
  const cursorDot = document.getElementById('cursor-dot');

  const RING_CIRCUMFERENCE = 2 * Math.PI * 20; // r = 20
  let currentScene = 0;
  let scrollProgress = 0;
  let smoothScroll = window.scrollY;
  let reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let pointer = { x: window.innerWidth * 0.5, y: window.innerHeight * 0.5, nx: 0, ny: 0, active: false };

  if (reducedMotion) {
    document.body.classList.add('reduced-motion');
    motionToggle.setAttribute('aria-pressed', 'true');
  }

  /* ------------------------------------------------------------------------
     Utility: DPR Canvas Resize
     ------------------------------------------------------------------------ */
  function resizeCanvas(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  /* ------------------------------------------------------------------------
     Navigation, Active Scene Observer & Scroll Progress
     ------------------------------------------------------------------------ */
  function setActiveScene(index) {
    if (index < 0 || index >= scenes.length) return;
    currentScene = index;
    scenes.forEach((s, i) => s.classList.toggle('is-active', i === index));
    chapterDots.forEach((d, i) => d.classList.toggle('is-active', i === index));
    const label = scenes[index].dataset.label || `0${index + 1}`;
    if (headerChapter) headerChapter.textContent = label;
    if (scrollIndex) scrollIndex.textContent = `0${index + 1}/0${scenes.length}`;
    if (index === 5) triggerMatrixReveal();
  }

  function jumpToScene(index) {
    const target = scenes[Math.max(0, Math.min(scenes.length - 1, index))];
    if (!target) return;
    closeDrawer();
    target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
  }

  document.querySelectorAll('[data-jump]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      jumpToScene(parseInt(el.dataset.jump, 10));
    });
  });

  if (scrollNextBtn) {
    scrollNextBtn.addEventListener('click', () => {
      jumpToScene(currentScene < scenes.length - 1 ? currentScene + 1 : 0);
    });
  }

  // IntersectionObserver for crisp scene reveals
  const observer = new IntersectionObserver(
    (entries) => {
      let best = null;
      entries.forEach((entry) => {
        if (entry.isIntersecting && (!best || entry.intersectionRatio > best.intersectionRatio)) {
          best = entry;
        }
      });
      if (best) {
        setActiveScene(parseInt(best.target.dataset.index, 10));
      }
    },
    { threshold: [0.35, 0.55, 0.72] }
  );
  scenes.forEach((s) => observer.observe(s));

  // Drawer open/close
  function openDrawer() {
    navDrawer.classList.add('is-open');
    navDrawer.setAttribute('aria-hidden', 'false');
    menuToggle.setAttribute('aria-expanded', 'true');
  }
  function closeDrawer() {
    navDrawer.classList.remove('is-open');
    navDrawer.setAttribute('aria-hidden', 'true');
    menuToggle.setAttribute('aria-expanded', 'false');
  }
  menuToggle?.addEventListener('click', () => {
    if (navDrawer.classList.contains('is-open')) closeDrawer();
    else openDrawer();
  });
  drawerClose?.addEventListener('click', closeDrawer);
  navDrawer?.addEventListener('click', (e) => {
    if (e.target.classList.contains('nav-drawer-backdrop')) closeDrawer();
  });

  // Motion toggle
  motionToggle?.addEventListener('click', () => {
    reducedMotion = !reducedMotion;
    document.body.classList.toggle('reduced-motion', reducedMotion);
    motionToggle.setAttribute('aria-pressed', String(reducedMotion));
    motionToggle.querySelector('.header-action-label').textContent = reducedMotion ? 'CALM MODE' : 'LIVE 3D';
  });

  // Keyboard navigation
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeDrawer();
      closeModal();
      return;
    }
    if (navDrawer.classList.contains('is-open') || modalBackdrop.classList.contains('is-open')) return;
    if (e.key === 'ArrowDown' || e.key === 'PageDown') {
      e.preventDefault();
      jumpToScene(currentScene + 1);
    } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
      e.preventDefault();
      jumpToScene(currentScene - 1);
    }
  });

  // Pointer tracking & custom cursor + magnetic buttons
  window.addEventListener('pointermove', (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.nx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ny = (e.clientY / window.innerHeight) * 2 - 1;
    pointer.active = true;
    document.body.classList.add('has-pointer');
    if (cursorDot) {
      cursorDot.style.left = `${e.clientX}px`;
      cursorDot.style.top = `${e.clientY}px`;
    }
  });

  document.querySelectorAll('button, a, .plot-cell').forEach((el) => {
    el.addEventListener('pointerenter', () => document.body.classList.add('cursor-hover'));
    el.addEventListener('pointerleave', () => document.body.classList.remove('cursor-hover'));
  });

  document.querySelectorAll('.magnetic-btn').forEach((btn) => {
    btn.addEventListener('pointermove', (e) => {
      if (reducedMotion) return;
      const rect = btn.getBoundingClientRect();
      const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.22;
      const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.22;
      btn.style.transform = `translate(${dx}px, ${dy}px)`;
    });
    btn.addEventListener('pointerleave', () => {
      btn.style.transform = '';
    });
  });

  /* ------------------------------------------------------------------------
     Global Ambient Spores Canvas
     ------------------------------------------------------------------------ */
  const ambientCanvas = document.getElementById('ambient-canvas');
  let amb = resizeCanvas(ambientCanvas);
  const spores = Array.from({ length: 68 }, () => ({
    x: Math.random() * amb.w,
    y: Math.random() * amb.h,
    r: Math.random() * 2.1 + 0.5,
    vy: Math.random() * 0.35 + 0.1,
    vx: (Math.random() - 0.5) * 0.25,
    alpha: Math.random() * 0.55 + 0.18,
    hue: Math.random() > 0.36 ? '130, 242, 152' : '245, 193, 67',
    phase: Math.random() * Math.PI * 2,
  }));

  /* ------------------------------------------------------------------------
     Scene 01: Sculpted Golden Corn Cob & Emerald Husks (Real-Time Canvas)
     ------------------------------------------------------------------------ */
  const heroCanvas = document.getElementById('hero-canvas');
  let heroC = resizeCanvas(heroCanvas);
  const heroMotes = Array.from({ length: 48 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 0.8 + Math.random() * 2.4,
    vy: 0.0002 + Math.random() * 0.00045,
    alpha: 0.2 + Math.random() * 0.6,
  }));

  function drawHero(t) {
    const { ctx, w, h } = heroC;
    ctx.clearRect(0, 0, w, h);

    // Rich emerald studio radial glow
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.48, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.62);
    bg.addColorStop(0, '#19693b');
    bg.addColorStop(0.32, '#0d4024');
    bg.addColorStop(0.68, '#051a10');
    bg.addColorStop(1, '#020806');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Soft rotating studio god-rays
    ctx.save();
    ctx.translate(w * 0.5, h * 0.48);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI) / 3 + (reducedMotion ? 0.2 : t * 0.035);
      ctx.save();
      ctx.rotate(ang);
      const rg = ctx.createLinearGradient(0, 0, 0, -Math.max(w, h) * 0.55);
      rg.addColorStop(0, 'rgba(130, 224, 130, 0.08)');
      rg.addColorStop(1, 'rgba(130, 224, 130, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(-22, 0);
      ctx.lineTo(-140, -Math.max(w, h) * 0.55);
      ctx.lineTo(140, -Math.max(w, h) * 0.55);
      ctx.lineTo(22, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Sculpted Corn Cob Centerpiece
    const sway = reducedMotion ? 0 : Math.sin(t * 0.55) * 0.018;
    const cx = w * 0.5 + pointer.nx * 14;
    const cy = h * 0.58 + pointer.ny * 8;
    const cobH = Math.min(h * 0.72, 540);
    const cobW = cobH * 0.27;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(sway + pointer.nx * 0.025);

    // Back husk leaves
    function drawHuskLeaf(side, width, height, openAngle, shade1, shade2, shade3) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.translate(cobW * 0.28, cobH * 0.36);
      ctx.rotate(openAngle);
      const g = ctx.createLinearGradient(0, -height, width * 1.1, 20);
      g.addColorStop(0, shade1);
      g.addColorStop(0.55, shade2);
      g.addColorStop(1, shade3);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(width * 0.45, -height * 0.25, width * 1.18, -height * 0.58, width * 0.72, -height * 1.05);
      ctx.bezierCurveTo(width * 0.42, -height * 0.65, width * 0.14, -height * 0.28, -cobW * 0.35, 0);
      ctx.closePath();
      ctx.fill();

      // Specular leaf rim
      ctx.strokeStyle = 'rgba(182, 245, 160, 0.32)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(width * 0.45, -height * 0.25, width * 1.18, -height * 0.58, width * 0.72, -height * 1.05);
      ctx.stroke();

      // Botanical veins
      ctx.strokeStyle = 'rgba(4, 24, 12, 0.28)';
      ctx.lineWidth = 1;
      for (let v = 1; v <= 4; v++) {
        const f = v / 5;
        ctx.beginPath();
        ctx.moveTo(-cobW * 0.1 * f, -10);
        ctx.quadraticCurveTo(width * 0.42 * f, -height * 0.52, width * 0.66 * f, -height * (0.98 - f * 0.12));
        ctx.stroke();
      }
      ctx.restore();
    }

    drawHuskLeaf(-1, cobW * 1.4, cobH * 0.96, -0.34, '#1b6d33', '#0e4520', '#06210f');
    drawHuskLeaf(1, cobW * 1.45, cobH * 0.98, -0.38, '#217c3a', '#0f4922', '#06210f');

    // Cob silhouette base
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, -cobH * 0.56);
    ctx.bezierCurveTo(cobW * 0.85, -cobH * 0.5, cobW * 1.04, cobH * 0.08, cobW * 0.82, cobH * 0.44);
    ctx.lineTo(-cobW * 0.82, cobH * 0.44);
    ctx.bezierCurveTo(-cobW * 1.04, cobH * 0.08, -cobW * 0.85, -cobH * 0.5, 0, -cobH * 0.56);
    ctx.closePath();
    const coreGrad = ctx.createLinearGradient(-cobW, 0, cobW, 0);
    coreGrad.addColorStop(0, '#5a3208');
    coreGrad.addColorStop(0.28, '#d98a18');
    coreGrad.addColorStop(0.5, '#ffd75a');
    coreGrad.addColorStop(0.75, '#cf7d12');
    coreGrad.addColorStop(1, '#4c2606');
    ctx.fillStyle = coreGrad;
    ctx.fill();
    ctx.clip();

    // Sculpted kernel rows wrapping around 3D cylinder
    const rows = 20;
    const cols = 9;
    for (let r = 0; r < rows; r++) {
      const rf = r / (rows - 1);
      const y = -cobH * 0.5 + rf * cobH * 0.9;
      const taper = 0.56 + Math.sin(Math.min(1, rf * 1.15) * Math.PI * 0.7) * 0.46;
      const rowH = (cobH * 0.9) / rows;
      for (let c = 0; c < cols; c++) {
        const cf = (c + 0.5) / cols;
        const angle = (cf - 0.5) * Math.PI * 0.98;
        const x = Math.sin(angle) * cobW * taper * 1.02;
        const light = Math.cos(angle);
        const kw = ((cobW * taper * 2.05) / cols) * Math.max(0.45, light);
        const kh = rowH * 0.88;

        const kg = ctx.createRadialGradient(x - kw * 0.18, y - kh * 0.18, 1, x, y, Math.max(kw, kh) * 0.95);
        const bright = 0.65 + light * 0.35;
        kg.addColorStop(0, `rgba(255, ${Math.round(238 * bright)}, ${Math.round(138 * bright)}, 1)`);
        kg.addColorStop(0.55, `rgba(${Math.round(240 * bright)}, ${Math.round(166 * bright)}, 28, 1)`);
        kg.addColorStop(1, `rgba(${Math.round(145 * bright)}, ${Math.round(76 * bright)}, 8, 1)`);
        ctx.fillStyle = kg;
        ctx.beginPath();
        ctx.roundRect(x - kw * 0.46, y - kh * 0.46, kw * 0.92, kh * 0.92, Math.min(kw, kh) * 0.36);
        ctx.fill();
      }
    }
    ctx.restore();

    // Warm rim halo around cob
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(0, -cobH * 0.12, cobW * 0.2, 0, -cobH * 0.05, cobH * 0.55);
    halo.addColorStop(0, 'rgba(255, 214, 92, 0.28)');
    halo.addColorStop(0.5, 'rgba(255, 162, 42, 0.08)');
    halo.addColorStop(1, 'rgba(255, 140, 20, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, -cobH * 0.05, cobH * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Front wrapping husk leaves
    drawHuskLeaf(-1, cobW * 1.12, cobH * 0.72, -0.14, '#2f9646', '#15592a', '#072711');
    drawHuskLeaf(1, cobW * 1.16, cobH * 0.75, -0.18, '#38a64f', '#17602d', '#072711');

    ctx.restore();

    // Floating golden pollen motes
    heroMotes.forEach((m) => {
      if (!reducedMotion) {
        m.y -= m.vy;
        if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); }
      }
      ctx.beginPath();
      ctx.arc(m.x * w, m.y * h, m.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 216, 108, ${m.alpha})`;
      ctx.fill();
    });
  }

  /* ------------------------------------------------------------------------
     Scene 02: Real-Time 3D Glowing Orange DNA Double Helix
     ------------------------------------------------------------------------ */
  const dnaCanvas = document.getElementById('dna-canvas');
  let dna = resizeCanvas(dnaCanvas);
  const dnaDust = Array.from({ length: 85 }, () => ({
    x: Math.random(),
    y: Math.random(),
    size: Math.random() * 2.6 + 0.6,
    speed: Math.random() * 0.0005 + 0.00018,
    alpha: Math.random() * 0.6 + 0.15,
    color: Math.random() > 0.25 ? '116, 232, 134' : '255, 148, 56',
  }));

  function drawDNA(t) {
    const { ctx, w, h } = dna;
    ctx.clearRect(0, 0, w, h);

    // Ambient bioluminescent spores
    dnaDust.forEach((p) => {
      if (!reducedMotion) {
        p.y -= p.speed;
        if (p.y < -0.02) {
          p.y = 1.02;
          p.x = Math.random();
        }
      }
      ctx.beginPath();
      ctx.arc(p.x * w, p.y * h, p.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${p.color}, ${p.alpha})`;
      ctx.fill();
    });

    // Organic Double Helix centered slightly right of center on desktop
    const centerX = w > 900 ? w * 0.56 + pointer.nx * 24 : w * 0.5;
    const radius = Math.min(w, h) * (w > 900 ? 0.165 : 0.25);
    const segments = 92;
    const spin = (reducedMotion ? 0.6 : t * 0.48) + scrollProgress * 8.5;
    const tilt = Math.sin(t * 0.22) * 0.07 + pointer.nx * 0.08;

    ctx.save();
    ctx.translate(centerX, h * 0.5);
    ctx.rotate(tilt);

    const pointsA = [];
    const pointsB = [];
    for (let i = 0; i <= segments; i++) {
      const f = i / segments;
      const y = (f - 0.5) * h * 1.18;
      // Subtle organic pinch / swell matching the reference video silhouette
      const envelope = 0.72 + Math.sin(f * Math.PI * 2.1 + 0.2) * 0.32;
      const angle = f * Math.PI * 3.1 + spin;
      const x1 = Math.sin(angle) * radius * envelope;
      const z1 = Math.cos(angle);
      const x2 = Math.sin(angle + Math.PI) * radius * envelope;
      const z2 = Math.cos(angle + Math.PI);
      pointsA.push({ x: x1, y, z: z1, f });
      pointsB.push({ x: x2, y, z: z2, f });
    }

    // Glowing connecting base-pair filaments
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < segments; i += 3) {
      const a = pointsA[i];
      const b = pointsB[i];
      const depthAlpha = 0.16 + ((a.z + b.z) * 0.5 + 1) * 0.12;
      const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
      grad.addColorStop(0, `rgba(255, 130, 32, ${depthAlpha})`);
      grad.addColorStop(0.5, `rgba(255, 205, 92, ${depthAlpha * 0.7})`);
      grad.addColorStop(1, `rgba(255, 76, 22, ${depthAlpha})`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // Helper: draw multi-filament glowing organic strand
    function drawRibbon(pts, offsetPhase, coreColor, glowColor) {
      for (let strand = -2; strand <= 2; strand++) {
        ctx.beginPath();
        pts.forEach((p, idx) => {
          const wave = Math.sin(p.f * 16 + t * 1.4 + strand * 1.2 + offsetPhase) * (strand * 4.2);
          const px = p.x + wave;
          const py = p.y;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.strokeStyle = strand === 0 ? coreColor : glowColor;
        ctx.lineWidth = strand === 0 ? 5.2 : 1.7 + (2 - Math.abs(strand)) * 0.7;
        ctx.shadowColor = '#ff5a16';
        ctx.shadowBlur = strand === 0 ? 28 : 14;
        ctx.stroke();
      }
    }

    drawRibbon(pointsB, 1.4, 'rgba(255, 168, 66, 0.92)', 'rgba(255, 78, 22, 0.34)');
    drawRibbon(pointsA, 0.0, 'rgba(255, 214, 108, 0.96)', 'rgba(255, 108, 26, 0.42)');

    // Bright fiery energy nodes along helix intersections
    pointsA.forEach((p, idx) => {
      if (idx % 6 === 0 && p.z > -0.2) {
        const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 16);
        glow.addColorStop(0, 'rgba(255, 238, 170, 0.95)');
        glow.addColorStop(0.4, 'rgba(255, 118, 28, 0.45)');
        glow.addColorStop(1, 'rgba(255, 72, 18, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 16, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
  }

  /* ------------------------------------------------------------------------
     Scene 03: Interactive Genetic Trait Network Constellation + Kernels
     ------------------------------------------------------------------------ */
  const networkCanvas = document.getElementById('network-canvas');
  const networkTooltip = document.getElementById('network-tooltip');
  const ttCode = document.getElementById('tt-code');
  const ttName = document.getElementById('tt-name');
  const ttDesc = document.getElementById('tt-desc');
  const ttFill = document.getElementById('tt-fill');
  let net = resizeCanvas(networkCanvas);

  const TRAIT_META = [
    { code: 'TR-01', name: 'DroughtGuard', desc: 'Sustains kernel fill under severe moisture deficit.', pct: 92 },
    { code: 'TR-02', name: 'StalkShield', desc: 'Reinforces lower internodes against high-wind lodging.', pct: 88 },
    { code: 'TR-03', name: 'NitroUse+', desc: 'Maximizes grain output per unit of applied nitrogen.', pct: 84 },
    { code: 'TR-04', name: 'DeepRoot X', desc: 'Expands lateral root biomass for early nutrient uptake.', pct: 95 },
    { code: 'TR-05', name: 'YieldCore', desc: 'Consistent ear flexing across diverse planting densities.', pct: 97 },
    { code: 'TR-06', name: 'EarlyVigor', desc: 'Rapid cold-soil emergence for shorter spring windows.', pct: 89 },
    { code: 'TR-07', name: 'BlightLock', desc: 'Multi-gene protection against northern leaf blight.', pct: 91 },
    { code: 'TR-08', name: 'DryDown Pro', desc: 'Accelerates late-season grain moisture release.', pct: 86 },
  ];

  const netNodes = Array.from({ length: 28 }, (_, i) => {
    const isFeatured = i < TRAIT_META.length;
    return {
      x: 0.28 + Math.random() * 0.64,
      y: 0.14 + Math.random() * 0.72,
      vx: (Math.random() - 0.5) * 0.00022,
      vy: (Math.random() - 0.5) * 0.00022,
      r: isFeatured ? 7.5 + Math.random() * 3.5 : 3.2 + Math.random() * 2.5,
      color: isFeatured ? (i % 2 === 0 ? '245, 224, 92' : '116, 250, 178') : '78, 226, 172',
      trait: isFeatured ? TRAIT_META[i] : null,
      phase: Math.random() * Math.PI * 2,
    };
  });

  const floatingKernels = Array.from({ length: 9 }, () => ({
    x: Math.random(),
    y: Math.random(),
    rx: 10 + Math.random() * 14,
    ry: 14 + Math.random() * 16,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.012,
    vy: 0.00025 + Math.random() * 0.00035,
    alpha: 0.45 + Math.random() * 0.45,
  }));

  function drawNetwork(t) {
    const { ctx, w, h } = net;
    ctx.clearRect(0, 0, w, h);

    // Update node motion
    netNodes.forEach((n) => {
      if (!reducedMotion) {
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < 0.18 || n.x > 0.94) n.vx *= -1;
        if (n.y < 0.1 || n.y > 0.9) n.vy *= -1;
      }
    });

    // Connections
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < netNodes.length; i++) {
      for (let j = i + 1; j < netNodes.length; j++) {
        const a = netNodes[i];
        const b = netNodes[j];
        const ax = a.x * w;
        const ay = a.y * h;
        const bx = b.x * w;
        const by = b.y * h;
        const dist = Math.hypot(ax - bx, ay - by);
        const maxDist = Math.min(w, h) * 0.28;
        if (dist < maxDist) {
          const alpha = (1 - dist / maxDist) * 0.36;
          ctx.strokeStyle = `rgba(116, 236, 168, ${alpha})`;
          ctx.lineWidth = a.trait && b.trait ? 1.6 : 0.9;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.stroke();

          // Traveling pulse dot along selected links
          if ((i + j) % 5 === 0 && !reducedMotion) {
            const p = ((t * 0.4 + i * 0.37) % 1);
            const px = ax + (bx - ax) * p;
            const py = ay + (by - ay) * p;
            ctx.fillStyle = 'rgba(245, 224, 110, 0.75)';
            ctx.beginPath();
            ctx.arc(px, py, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    // Hover detection for featured trait nodes
    let hovered = null;
    const rect = networkCanvas.getBoundingClientRect();
    const mx = pointer.x - rect.left;
    const my = pointer.y - rect.top;
    const mouseInside = my >= 0 && my <= rect.height && mx >= 0 && mx <= rect.width;

    // Nodes
    netNodes.forEach((n) => {
      const px = n.x * w;
      const py = n.y * h;
      const pulse = 1 + Math.sin(t * 2.4 + n.phase) * 0.16;
      const r = n.r * pulse;

      if (mouseInside && n.trait && Math.hypot(mx - px, my - py) < 34) {
        hovered = { n, px, py };
      }

      const glow = ctx.createRadialGradient(px, py, 0, px, py, r * 4.4);
      glow.addColorStop(0, `rgba(${n.color}, 0.95)`);
      glow.addColorStop(0.32, `rgba(${n.color}, 0.32)`);
      glow.addColorStop(1, `rgba(${n.color}, 0)`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px, py, r * 4.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px, py, n.trait ? 4.2 : 2.2, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.globalCompositeOperation = 'source-over';

    // Floating 3D-styled amber corn kernels drifting past
    floatingKernels.forEach((k) => {
      if (!reducedMotion) {
        k.y += k.vy;
        k.rot += k.vrot;
        if (k.y > 1.08) {
          k.y = -0.08;
          k.x = 0.15 + Math.random() * 0.78;
        }
      }
      ctx.save();
      ctx.translate(k.x * w, k.y * h);
      ctx.rotate(k.rot);
      const grad = ctx.createRadialGradient(-k.rx * 0.25, -k.ry * 0.25, 2, 0, 0, k.ry * 1.1);
      grad.addColorStop(0, `rgba(255, 224, 112, ${k.alpha})`);
      grad.addColorStop(0.55, `rgba(232, 134, 34, ${k.alpha * 0.92})`);
      grad.addColorStop(1, `rgba(116, 48, 8, ${k.alpha * 0.65})`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, -k.ry);
      ctx.bezierCurveTo(k.rx, -k.ry * 0.85, k.rx * 1.1, k.ry * 0.65, 0, k.ry);
      ctx.bezierCurveTo(-k.rx * 1.1, k.ry * 0.65, -k.rx, -k.ry * 0.85, 0, -k.ry);
      ctx.fill();
      ctx.restore();
    });

    // Update tooltip
    if (hovered && currentScene === 2) {
      ttCode.textContent = hovered.n.trait.code;
      ttName.textContent = hovered.n.trait.name;
      ttDesc.textContent = hovered.n.trait.desc;
      ttFill.style.width = `${hovered.n.trait.pct}%`;
      networkTooltip.style.left = `${Math.min(window.innerWidth - 240, pointer.x)}px`;
      networkTooltip.style.top = `${pointer.y}px`;
      networkTooltip.classList.add('is-visible');
    } else {
      networkTooltip.classList.remove('is-visible');
    }
  }

  /* ------------------------------------------------------------------------
     Scene 04: 3D Cylindrical Soil Cutaway, Germinating Seed & Glowing Roots
     ------------------------------------------------------------------------ */
  const sproutCanvas = document.getElementById('sprout-canvas');
  let spr = resizeCanvas(sproutCanvas);
  const sproutOrbs = Array.from({ length: 42 }, () => ({
    x: 0.42 + Math.random() * 0.44,
    y: Math.random(),
    r: 1.2 + Math.random() * 2.4,
    vy: 0.00038 + Math.random() * 0.0006,
    isGold: Math.random() > 0.42,
    alpha: 0.25 + Math.random() * 0.55,
  }));
  const fallingSeeds = Array.from({ length: 5 }, (_, i) => ({
    ox: -90 + i * 44,
    phase: i * 1.4,
    size: 8 + (i % 3) * 2.5,
  }));

  function drawSprout(t) {
    const { ctx, w, h } = spr;
    ctx.clearRect(0, 0, w, h);

    const cx = w > 900 ? w * 0.65 + pointer.nx * 14 : w * 0.5;
    const potY = h * 0.66;
    const potW = Math.min(w * 0.34, 320);
    const potH = Math.min(h * 0.44, 310);

    // Subtle dramatic teal spotlight behind vessel
    const spot = ctx.createRadialGradient(cx, potY - potH * 0.25, 20, cx, potY - potH * 0.1, potW * 1.65);
    spot.addColorStop(0, 'rgba(52, 216, 197, 0.26)');
    spot.addColorStop(0.55, 'rgba(12, 82, 88, 0.12)');
    spot.addColorStop(1, 'rgba(2, 16, 20, 0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, w, h);

    // Floating falling golden seeds above vessel
    fallingSeeds.forEach((s) => {
      const fy = ((reducedMotion ? 0.35 : (t * 0.12 + s.phase * 0.22) % 1));
      const sx = cx + s.ox + Math.sin(t + s.phase) * 14;
      const sy = h * 0.1 + fy * (potY - potH * 0.52 - h * 0.1);
      const alpha = Math.sin(fy * Math.PI);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(t * 0.5 + s.phase);
      const kg = ctx.createRadialGradient(-2, -2, 1, 0, 0, s.size);
      kg.addColorStop(0, `rgba(255, 238, 150, ${alpha})`);
      kg.addColorStop(0.65, `rgba(232, 150, 32, ${alpha * 0.95})`);
      kg.addColorStop(1, `rgba(120, 56, 8, ${alpha * 0.6})`);
      ctx.fillStyle = kg;
      ctx.beginPath();
      ctx.ellipse(0, 0, s.size * 0.72, s.size, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // 3D Cylindrical Cutaway Vessel
    ctx.save();
    const topY = potY - potH * 0.45;
    const botY = potY + potH * 0.48;
    const rx = potW * 0.5;
    const ry = rx * 0.22;

    // Back inner rim
    const vesselGrad = ctx.createLinearGradient(cx - rx, topY, cx + rx, botY);
    vesselGrad.addColorStop(0, '#071112');
    vesselGrad.addColorStop(0.45, '#121d1c');
    vesselGrad.addColorStop(1, '#050b0c');
    ctx.fillStyle = vesselGrad;
    ctx.beginPath();
    ctx.moveTo(cx - rx, topY);
    ctx.lineTo(cx - rx * 0.84, botY);
    ctx.ellipse(cx, botY, rx * 0.84, ry * 0.8, 0, Math.PI, 0, true);
    ctx.lineTo(cx + rx, topY);
    ctx.ellipse(cx, topY, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rich dark soil surface ellipse
    const soilTop = ctx.createRadialGradient(cx, topY, 10, cx, topY, rx);
    soilTop.addColorStop(0, '#2b2016');
    soilTop.addColorStop(0.65, '#140e0a');
    soilTop.addColorStop(1, '#0a0705');
    ctx.fillStyle = soilTop;
    ctx.beginPath();
    ctx.ellipse(cx, topY, rx * 0.96, ry * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rim highlight (translucent glowing glass edge)
    ctx.strokeStyle = 'rgba(130, 236, 224, 0.48)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, topY, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Outer glass cutaway sheen
    ctx.strokeStyle = 'rgba(130, 236, 224, 0.18)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx - rx, topY);
    ctx.lineTo(cx - rx * 0.84, botY);
    ctx.ellipse(cx, botY, rx * 0.84, ry * 0.8, 0, Math.PI, 0, true);
    ctx.lineTo(cx + rx, topY);
    ctx.stroke();

    // Germinating golden seed nestled below soil rim
    const seedX = cx - 8;
    const seedY = topY + potH * 0.22;

    // Branching glowing white roots
    const rootPaths = [
      [[0, 0], [-10, 48], [-38, 105], [-56, 152]],
      [[0, 0], [8, 56], [28, 118], [52, 165]],
      [[-8, 36], [-48, 72], [-78, 104]],
      [[4, 48], [46, 86], [76, 128]],
      [[2, 18], [2, 96], [-12, 160]],
      [[-24, 82], [-34, 132]],
      [[22, 92], [18, 146]],
    ];
    ctx.save();
    ctx.translate(seedX, seedY + 6);
    ctx.globalCompositeOperation = 'lighter';
    rootPaths.forEach((pts, idx) => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i][0], pts[i][1]);
      }
      ctx.strokeStyle = idx < 2 ? 'rgba(220, 255, 246, 0.88)' : 'rgba(130, 238, 224, 0.56)';
      ctx.lineWidth = idx < 2 ? 2.6 : 1.3;
      ctx.shadowColor = '#34d8c5';
      ctx.shadowBlur = 14;
      ctx.stroke();

      // Animated energy pulse gliding down roots
      if (!reducedMotion) {
        const pf = (t * 0.45 + idx * 0.24) % 1;
        const seg = Math.min(pts.length - 2, Math.floor(pf * (pts.length - 1)));
        const lf = pf * (pts.length - 1) - seg;
        const px = pts[seg][0] + (pts[seg + 1][0] - pts[seg][0]) * lf;
        const py = pts[seg][1] + (pts[seg + 1][1] - pts[seg][1]) * lf;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(px, py, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.restore();

    // Glowing germinating seed kernel
    const seedGrad = ctx.createRadialGradient(seedX - 5, seedY - 5, 2, seedX, seedY, 22);
    seedGrad.addColorStop(0, '#fff2ad');
    seedGrad.addColorStop(0.55, '#f5b832');
    seedGrad.addColorStop(1, '#9e4c06');
    ctx.fillStyle = seedGrad;
    ctx.shadowColor = '#f5c143';
    ctx.shadowBlur = 22;
    ctx.beginPath();
    ctx.ellipse(seedX, seedY, 16, 12, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Vibrant green young seedling shoot curving upward out of the soil
    const sway = reducedMotion ? 0 : Math.sin(t * 1.1) * 5;
    ctx.strokeStyle = '#6fe875';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(seedX + 8, seedY - 4);
    ctx.bezierCurveTo(cx + 12, topY - 12, cx - 10 + sway * 0.4, topY - 78, cx + 6 + sway, topY - 128);
    ctx.stroke();

    // Unfurling young leaves
    function drawSproutLeaf(x0, y0, dx, dy, curveX, curveY, colorA, colorB) {
      const g = ctx.createLinearGradient(x0, y0, x0 + dx, y0 + dy);
      g.addColorStop(0, colorA);
      g.addColorStop(1, colorB);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(x0 + curveX, y0 + curveY, x0 + dx, y0 + dy);
      ctx.quadraticCurveTo(x0 + dx * 0.35, y0 + dy * 0.25, x0, y0);
      ctx.fill();
    }
    drawSproutLeaf(cx + 2 + sway * 0.5, topY - 72, -62, -52, -32, -58, '#4be06b', '#a8ff8e');
    drawSproutLeaf(cx + 4 + sway * 0.8, topY - 108, 72, -68, 42, -74, '#36c95d', '#9ef582');
    ctx.restore();

    // Ambient floating orbs
    ctx.globalCompositeOperation = 'lighter';
    sproutOrbs.forEach((o) => {
      if (!reducedMotion) {
        o.y += o.isGold ? o.vy : -o.vy;
        if (o.y > 1.02) o.y = -0.02;
        if (o.y < -0.02) o.y = 1.02;
      }
      const x = o.x * w;
      const y = o.y * h;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, o.r * 5);
      const col = o.isGold ? '245, 193, 67' : '52, 216, 197';
      grad.addColorStop(0, `rgba(${col}, ${o.alpha})`);
      grad.addColorStop(1, `rgba(${col}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, o.r * 5, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalCompositeOperation = 'source-over';
  }

  /* ------------------------------------------------------------------------
     Scene 05: Macro Young Corn Plant with Sunlit Bokeh & Morning Dew
     ------------------------------------------------------------------------ */
  const fieldCanvas = document.getElementById('field-canvas');
  let fld = resizeCanvas(fieldCanvas);
  const bokehOrbs = Array.from({ length: 24 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 36 + Math.random() * 95,
    hue: Math.random() > 0.35 ? '98, 158, 74' : '212, 198, 96',
    alpha: 0.08 + Math.random() * 0.14,
  }));

  function drawField(t) {
    const { ctx, w, h } = fld;
    ctx.clearRect(0, 0, w, h);

    // Warm sunlit olive/emerald background
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#0a1c10');
    bg.addColorStop(0.5, '#193619');
    bg.addColorStop(1, '#26441c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Creamy depth-of-field bokeh
    ctx.globalCompositeOperation = 'lighter';
    bokehOrbs.forEach((b, i) => {
      const ox = reducedMotion ? 0 : Math.sin(t * 0.25 + i) * 14;
      const g = ctx.createRadialGradient(b.x * w + ox, b.y * h, 0, b.x * w + ox, b.y * h, b.r);
      g.addColorStop(0, `rgba(${b.hue}, ${b.alpha})`);
      g.addColorStop(1, `rgba(${b.hue}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(b.x * w + ox, b.y * h, b.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalCompositeOperation = 'source-over';

    // Crisp hero corn stalk rising slightly right of center
    const sway = reducedMotion ? 0 : Math.sin(t * 0.85) * 12;
    const bx = w > 900 ? w * 0.62 : w * 0.54;
    const topX = bx + sway;

    // Arching ribbed corn leaves
    function drawMacroLeaf(yBase, dir, len, archY, width) {
      const x0 = bx + (topX - bx) * (1 - yBase / h);
      const tipX = x0 + dir * len + sway * 0.8;
      const tipY = yBase + archY * 0.45;
      const ctrlX = x0 + dir * len * 0.52;
      const ctrlY = yBase - archY;

      const g = ctx.createLinearGradient(x0, yBase, tipX, tipY);
      g.addColorStop(0, '#1e5c24');
      g.addColorStop(0.5, '#469e3a');
      g.addColorStop(1, '#84cc58');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x0, yBase);
      ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
      ctx.quadraticCurveTo(ctrlX, ctrlY + width, x0, yBase + width * 0.82);
      ctx.closePath();
      ctx.fill();

      // Sunlit central midrib highlight
      ctx.strokeStyle = 'rgba(220, 255, 168, 0.58)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x0, yBase + width * 0.35);
      ctx.quadraticCurveTo(ctrlX, ctrlY + width * 0.38, tipX, tipY);
      ctx.stroke();

      // Dew droplet catching golden light
      const dx = x0 + (ctrlX - x0) * 0.7;
      const dy = yBase + (ctrlY - yBase) * 0.58;
      ctx.fillStyle = 'rgba(245, 255, 232, 0.82)';
      ctx.beginPath();
      ctx.arc(dx, dy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    drawMacroLeaf(h * 0.84, -1, w * 0.28, 120, 44);
    drawMacroLeaf(h * 0.76, 1, w * 0.32, 130, 42);
    drawMacroLeaf(h * 0.6, -1, w * 0.26, 145, 36);
    drawMacroLeaf(h * 0.48, 1, w * 0.28, 150, 34);
    drawMacroLeaf(h * 0.34, -1, w * 0.2, 140, 26);
    drawMacroLeaf(h * 0.24, 1, w * 0.22, 125, 24);

    // Central sturdy green stalk
    const stalkGrad = ctx.createLinearGradient(bx - 18, 0, bx + 18, 0);
    stalkGrad.addColorStop(0, '#1c4f20');
    stalkGrad.addColorStop(0.5, '#68bd4d');
    stalkGrad.addColorStop(1, '#256128');
    ctx.fillStyle = stalkGrad;
    ctx.beginPath();
    ctx.moveTo(bx - 20, h + 10);
    ctx.quadraticCurveTo(bx - 10, h * 0.5, topX - 5, h * 0.08);
    ctx.lineTo(topX + 5, h * 0.08);
    ctx.quadraticCurveTo(bx + 18, h * 0.5, bx + 24, h + 10);
    ctx.closePath();
    ctx.fill();
  }

  /* ------------------------------------------------------------------------
     Scene 06: Procedural Aerial Crop-Plot Mosaic + Matrix Scanline Reveal
     ------------------------------------------------------------------------ */
  const gridCanvas = document.getElementById('grid-canvas');
  let grd = resizeCanvas(gridCanvas);
  const PLOT_PALETTE = [
    '#1f5d32', '#2f7a3d', '#4f9c42', '#75b546', '#9cc245',
    '#c8b138', '#d48d2d', '#b87628', '#2a6f59', '#388565',
    '#1a4d2c', '#5e8f3a', '#8aa83e', '#d6b847', '#266144',
  ];

  function drawAerialMosaic() {
    const { ctx, w, h } = grd;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0e2416';
    ctx.fillRect(0, 0, w, h);

    const cols = 10;
    const rows = 6;
    const cw = w / cols;
    const ch = h / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const subX = 2;
        const subY = 2;
        const sw = cw / subX;
        const sh = ch / subY;
        for (let sy = 0; sy < subY; sy++) {
          for (let sx = 0; sx < subX; sx++) {
            const hash = Math.abs(Math.sin((r * 19 + sy * 7) * 12.9898 + (c * 11 + sx * 13) * 78.233)) * 1000;
            const color = PLOT_PALETTE[Math.floor(hash) % PLOT_PALETTE.length];
            const x = c * cw + sx * sw + 2;
            const y = r * ch + sy * sh + 2;
            ctx.fillStyle = color;
            ctx.fillRect(x, y, sw - 4, sh - 4);

            // Fine parallel planted crop rows inside each test plot
            ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
            const horizontal = (r + c + sx) % 2 === 0;
            if (horizontal) {
              for (let ry = y + 3; ry < y + sh - 5; ry += 5) {
                ctx.fillRect(x + 2, ry, sw - 8, 1.4);
              }
            } else {
              for (let rx = x + 3; rx < x + sw - 5; rx += 5) {
                ctx.fillRect(rx, y + 2, 1.4, sh - 8);
              }
            }
          }
        }
      }
    }
  }
  drawAerialMosaic();

  /* ------------------------------------------------------------------------
     Scene 07: Giant Backlit Translucent Golden Corn Kernel Backdrop
     ------------------------------------------------------------------------ */
  const closingCanvas = document.getElementById('closing-canvas');
  let cls = resizeCanvas(closingCanvas);

  function drawClosing(t) {
    const { ctx, w, h } = cls;
    ctx.clearRect(0, 0, w, h);

    // Lush deep emerald gradient
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#1e5c2b');
    bg.addColorStop(0.38, '#0c3b20');
    bg.addColorStop(1, '#03150c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Giant smooth glowing golden kernel descending from top center
    const bob = reducedMotion ? 0 : Math.sin(t * 0.7) * 8;
    const krx = Math.min(w * 0.17, 175);
    const kry = Math.min(h * 0.25, 210);
    const kx = w * 0.5;
    const ky = -kry * 0.1 + bob;

    // Warm golden aura glow behind kernel
    const aura = ctx.createRadialGradient(kx, ky + kry * 0.5, krx * 0.2, kx, ky + kry * 0.45, krx * 2.4);
    aura.addColorStop(0, 'rgba(255, 208, 72, 0.36)');
    aura.addColorStop(0.5, 'rgba(220, 152, 24, 0.12)');
    aura.addColorStop(1, 'rgba(12, 60, 28, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(kx, ky + kry * 0.45, krx * 2.4, 0, Math.PI * 2);
    ctx.fill();

    // Kernel sculpted body
    const kg = ctx.createRadialGradient(kx, ky + kry * 0.36, 12, kx, ky + kry * 0.3, krx * 1.15);
    kg.addColorStop(0, '#fff3a8');
    kg.addColorStop(0.42, '#f5c038');
    kg.addColorStop(0.78, '#d47c18');
    kg.addColorStop(1, '#6e3406');
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(kx - krx * 1.05, ky - 40);
    ctx.bezierCurveTo(kx - krx * 1.18, ky + kry * 0.72, kx - krx * 0.62, ky + kry * 1.04, kx, ky + kry * 1.04);
    ctx.bezierCurveTo(kx + krx * 0.62, ky + kry * 1.04, kx + krx * 1.18, ky + kry * 0.72, kx + krx * 1.05, ky - 40);
    ctx.closePath();
    ctx.fillStyle = kg;
    ctx.fill();
    ctx.clip();

    // Subtle internal bottom translucency rim light
    const rim = ctx.createRadialGradient(kx, ky + kry * 0.96, 8, kx, ky + kry * 0.96, krx * 0.95);
    rim.addColorStop(0, 'rgba(255, 246, 190, 0.55)');
    rim.addColorStop(0.45, 'rgba(255, 210, 88, 0.16)');
    rim.addColorStop(1, 'rgba(255, 190, 60, 0)');
    ctx.fillStyle = rim;
    ctx.fillRect(kx - krx * 1.2, ky, krx * 2.4, kry * 1.2);
    ctx.restore();
  }

  /* ------------------------------------------------------------------------
     Scene 06: Digital Matrix Scanline Reveal + Interactive Plot Telemetry
     ------------------------------------------------------------------------ */
  const matrixCanvas = document.getElementById('matrix-canvas');
  let mtx = resizeCanvas(matrixCanvas);
  let matrixAlpha = 0;

  function triggerMatrixReveal() {
    if (reducedMotion) return;
    matrixAlpha = 1.0;
  }

  function drawMatrix() {
    const { ctx, w, h } = mtx;
    if (matrixAlpha <= 0.01) {
      ctx.clearRect(0, 0, w, h);
      return;
    }
    ctx.clearRect(0, 0, w, h);
    const cols = 38;
    const cellW = w / cols;
    const rowH = 14;
    const rows = Math.ceil(h / rowH);
    for (let r = 0; r < rows; r++) {
      if (Math.random() < matrixAlpha * 0.55) {
        const y = r * rowH;
        for (let c = 0; c < cols; c++) {
          if (Math.random() < matrixAlpha * 0.6) {
            const x = c * cellW;
            const palette = Math.random() > 0.35 ? '126, 242, 141' : '245, 193, 67';
            ctx.fillStyle = `rgba(${palette}, ${matrixAlpha * 0.42})`;
            ctx.fillRect(x + 1, y + 1, cellW - 2, rowH - 5);
          }
        }
      }
    }
    matrixAlpha *= 0.935;
  }

  // Build 10x6 interactive plot overlay
  const plotHoverLayer = document.getElementById('plot-hover-layer');
  const plotTooltip = document.getElementById('plot-tooltip');
  const ptId = document.getElementById('pt-id');
  const ptYield = document.getElementById('pt-yield');
  const ptMoist = document.getElementById('pt-moist');
  const ptGdu = document.getElementById('pt-gdu');

  if (plotHoverLayer) {
    const rows = 'ABCDEF';
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 10; c++) {
        const cell = document.createElement('div');
        cell.className = 'plot-cell';
        const seed = (r * 17 + c * 31) % 29;
        const data = {
          id: `PLOT ${rows[r]}-${210 + r * 40 + c * 3}`,
          yield: `${224 + seed} bu/ac`,
          moist: `${(16.2 + (seed % 11) * 0.3).toFixed(1)}%`,
          gdu: `${(2540 + seed * 12).toLocaleString()}`,
        };
        cell.addEventListener('pointerenter', () => {
          ptId.textContent = data.id;
          ptYield.textContent = data.yield;
          ptMoist.textContent = data.moist;
          ptGdu.textContent = data.gdu;
          plotTooltip.classList.add('is-visible');
        });
        cell.addEventListener('pointermove', (e) => {
          plotTooltip.style.left = `${Math.min(window.innerWidth - 235, e.clientX)}px`;
          plotTooltip.style.top = `${e.clientY}px`;
        });
        cell.addEventListener('pointerleave', () => {
          plotTooltip.classList.remove('is-visible');
        });
        plotHoverLayer.appendChild(cell);
      }
    }
  }

  /* ------------------------------------------------------------------------
     Interactive Modals Content
     ------------------------------------------------------------------------ */
  const modalBackdrop = document.getElementById('modal-backdrop');
  const modalBody = document.getElementById('modal-body');
  const modalClose = document.getElementById('modal-close');

  const LIBRARY_ITEMS = [
    { cat: 'DROUGHT', code: 'VD-2408', title: 'Aquamax Elite', desc: 'Deep moisture extraction with consistent ear fill under high-heat July stress.', gain: '+12.4 bu/ac' },
    { cat: 'YIELD', code: 'VD-3192', title: 'Quantum Flex', desc: 'Top-end yield leader adapting cleanly from 32K to 38K plants per acre.', gain: '+18.2 bu/ac' },
    { cat: 'DISEASE', code: 'VD-1874', title: 'ShieldGuard Pro', desc: 'Stacked resistance package for northern corn leaf blight and gray leaf spot.', gain: '96% defense' },
    { cat: 'DROUGHT', code: 'VD-2910', title: 'AridCore X', desc: 'Optimized stomatal response keeping canopy temperature cooler in dry spells.', gain: '+10.8 bu/ac' },
    { cat: 'YIELD', code: 'VD-4051', title: 'Apex Hybrid 111', desc: 'Flagship maturity-111 line bred for rapid drydown and superior test weight.', gain: '+21.0 bu/ac' },
    { cat: 'DISEASE', code: 'VD-2216', title: 'StalkAnchor 9', desc: 'Exceptional late-season stalk integrity for delayed harvest durability.', gain: '94% stand' },
  ];

  const REGION_STATS = {
    midwest: [
      { label: 'Verdant Apex 111', val: 256, max: 270, unit: 'bu/ac' },
      { label: 'Regional Trial Check', val: 234, max: 270, unit: 'bu/ac' },
      { label: 'Stalk Standability', val: 96, max: 100, unit: '%' },
      { label: 'Heat Stress Resilience', val: 92, max: 100, unit: '%' },
    ],
    plains: [
      { label: 'Verdant Aquamax Elite', val: 229, max: 270, unit: 'bu/ac' },
      { label: 'Regional Trial Check', val: 204, max: 270, unit: 'bu/ac' },
      { label: 'Water-Use Efficiency', val: 94, max: 100, unit: '%' },
      { label: 'Wind Lodging Score', val: 91, max: 100, unit: '%' },
    ],
    east: [
      { label: 'Verdant ShieldGuard Pro', val: 244, max: 270, unit: 'bu/ac' },
      { label: 'Regional Trial Check', val: 221, max: 270, unit: 'bu/ac' },
      { label: 'Foliar Disease Defense', val: 97, max: 100, unit: '%' },
      { label: 'Grain Drydown Speed', val: 89, max: 100, unit: '%' },
    ],
  };

  function openModal(type) {
    if (type === 'library') {
      modalBody.innerHTML = `
        <p class="modal-eyebrow">GERMPLASM ARCHIVE // 2026 LINEUP</p>
        <h3 class="modal-title" id="modal-title">EXPLORE THE LIBRARY</h3>
        <p class="modal-lead">Filter leading experimental and commercialized corn hybrids by agronomic strength.</p>
        <div class="filter-tabs" id="lib-tabs">
          <button type="button" class="filter-tab is-active" data-cat="ALL">ALL</button>
          <button type="button" class="filter-tab" data-cat="YIELD">YIELD</button>
          <button type="button" class="filter-tab" data-cat="DROUGHT">DROUGHT</button>
          <button type="button" class="filter-tab" data-cat="DISEASE">DISEASE</button>
        </div>
        <div class="modal-grid" id="lib-grid"></div>
      `;
      const renderLib = (cat) => {
        const list = cat === 'ALL' ? LIBRARY_ITEMS : LIBRARY_ITEMS.filter((i) => i.cat === cat);
        document.getElementById('lib-grid').innerHTML = list
          .map(
            (item) => `
          <div class="trait-card">
            <div class="trait-card-top"><span>${item.code}</span><span>${item.gain}</span></div>
            <h4>${item.title}</h4>
            <p>${item.desc}</p>
          </div>`
          )
          .join('');
      };
      renderLib('ALL');
      document.querySelectorAll('#lib-tabs .filter-tab').forEach((tab) => {
        tab.addEventListener('click', () => {
          document.querySelectorAll('#lib-tabs .filter-tab').forEach((t) => t.classList.remove('is-active'));
          tab.classList.add('is-active');
          renderLib(tab.dataset.cat);
        });
      });
    } else if (type === 'stats') {
      modalBody.innerHTML = `
        <p class="modal-eyebrow">MULTI-LOCATION TRIAL RESULTS</p>
        <h3 class="modal-title" id="modal-title">FIELD PERFORMANCE STATS</h3>
        <p class="modal-lead">Compare replicated trial averages across three major growing zones.</p>
        <div class="filter-tabs" id="stat-tabs">
          <button type="button" class="filter-tab is-active" data-reg="midwest">MIDWEST</button>
          <button type="button" class="filter-tab" data-reg="plains">HIGH PLAINS</button>
          <button type="button" class="filter-tab" data-reg="east">EASTERN BELT</button>
        </div>
        <div class="stat-chart" id="stat-chart"></div>
      `;
      const renderStats = (reg) => {
        document.getElementById('stat-chart').innerHTML = REGION_STATS[reg]
          .map(
            (s) => `
          <div>
            <div class="stat-row-label"><span>${s.label}</span><strong>${s.val} ${s.unit}</strong></div>
            <div class="stat-track"><div class="stat-fill" style="width:${(s.val / s.max) * 100}%"></div></div>
          </div>`
          )
          .join('');
      };
      renderStats('midwest');
      document.querySelectorAll('#stat-tabs .filter-tab').forEach((tab) => {
        tab.addEventListener('click', () => {
          document.querySelectorAll('#stat-tabs .filter-tab').forEach((t) => t.classList.remove('is-active'));
          tab.classList.add('is-active');
          renderStats(tab.dataset.reg);
        });
      });
    } else if (type === 'news') {
      modalBody.innerHTML = `
        <p class="modal-eyebrow">SEASONAL DISPATCH</p>
        <h3 class="modal-title" id="modal-title">SIGN UP FOR NEWS</h3>
        <p class="modal-lead">Receive breeding breakthroughs, trial reports, and field-day invitations directly in your inbox.</p>
        <form class="form-stack" id="news-form">
          <input class="field-input" type="text" placeholder="Full Name" required />
          <input class="field-input" type="email" placeholder="Work or Farm Email" required />
          <select class="field-select">
            <option>Primary Interest: Yield Optimization</option>
            <option>Primary Interest: Drought Resilience</option>
            <option>Primary Interest: Seed Genetics Research</option>
          </select>
          <button type="submit" class="btn-primary">SUBSCRIBE TO DISPATCH</button>
        </form>
      `;
      document.getElementById('news-form').addEventListener('submit', (e) => {
        e.preventDefault();
        modalBody.innerHTML = `
          <p class="modal-eyebrow">CONFIRMED</p>
          <h3 class="modal-title" id="modal-title">YOU&rsquo;RE ON THE LIST.</h3>
          <p class="modal-lead">Thanks for subscribing to the Verdant Seed Science seasonal dispatch. Demo form submitted locally.</p>
        `;
      });
    } else if (type === 'contact') {
      modalBody.innerHTML = `
        <p class="modal-eyebrow">REGIONAL AGRONOMY</p>
        <h3 class="modal-title" id="modal-title">TERRITORY MANAGERS</h3>
        <p class="modal-lead">Connect with a local agronomist to match hybrids with your soil profile and climate window.</p>
        <div class="modal-grid">
          <div class="trait-card">
            <div class="trait-card-top"><span>ZONE 01</span><span>IOWA / IL</span></div>
            <h4>Elena Morales</h4>
            <p>Lead Field Agronomist &bull; High-density corn systems &amp; nitrogen efficiency.</p>
          </div>
          <div class="trait-card">
            <div class="trait-card-top"><span>ZONE 02</span><span>NE / KS</span></div>
            <h4>Marcus Vance</h4>
            <p>Drought Trait Specialist &bull; Limited-irrigation hybrid placement.</p>
          </div>
          <div class="trait-card">
            <div class="trait-card-top"><span>ZONE 03</span><span>IN / OH</span></div>
            <h4>Priya Nair</h4>
            <p>Pathology Advisor &bull; Foliar disease defense &amp; late-season standability.</p>
          </div>
        </div>
      `;
    } else if (type === 'legal') {
      modalBody.innerHTML = `
        <p class="modal-eyebrow">NOTICES</p>
        <h3 class="modal-title" id="modal-title">LEGAL &amp; TRADEMARK</h3>
        <p class="modal-lead">This interactive showcase is an original creative demonstration built under the fictional brand <strong>Verdant Seed Science</strong>. All figures, plot metrics, and trait codes are illustrative demo data created for visual storytelling.</p>
      `;
    } else if (type === 'podcast') {
      modalBody.innerHTML = `
        <p class="modal-eyebrow">AUDIO SERIES // EPISODE 14</p>
        <h3 class="modal-title" id="modal-title">CORN REVOLUTION PODCAST</h3>
        <p class="modal-lead">Inside the century-long quest to decode yield stability, soil microbiomes, and climate-ready genetics.</p>
        <div class="podcast-bar">
          <button type="button" class="play-btn" id="pod-play" aria-label="Play preview">▶</button>
          <div>
            <strong style="display:block;font-family:var(--font-display);font-size:22px;letter-spacing:0.03em;">Ep. 14 — From Lab Bench to 250 Bushels</strong>
            <span class="mono-label" id="pod-status">24:18 &bull; CLICK TO PREVIEW AMBIENT AUDIO</span>
          </div>
        </div>
      `;
      let playing = false;
      let audioCtx = null;
      const playBtn = document.getElementById('pod-play');
      const status = document.getElementById('pod-status');
      playBtn.addEventListener('click', () => {
        playing = !playing;
        playBtn.textContent = playing ? '❚❚' : '▶';
        status.textContent = playing ? 'PLAYING SOFT SYNTH PREVIEW...' : 'PAUSED • 24:18';
        if (playing && !audioCtx && window.AudioContext) {
          audioCtx = new window.AudioContext();
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = 'sine';
          osc.frequency.value = 174;
          gain.gain.value = 0.03;
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start();
          modalClose.addEventListener('click', () => {
            try { audioCtx.close(); } catch (_) {}
          }, { once: true });
        } else if (!playing && audioCtx) {
          try { audioCtx.close(); } catch (_) {}
          audioCtx = null;
        }
      });
    }

    modalBackdrop.classList.add('is-open');
    modalBackdrop.setAttribute('aria-hidden', 'false');
  }

  function closeModal() {
    modalBackdrop.classList.remove('is-open');
    modalBackdrop.setAttribute('aria-hidden', 'true');
  }

  document.querySelectorAll('[data-modal]').forEach((el) => {
    el.addEventListener('click', () => openModal(el.dataset.modal));
  });
  modalClose?.addEventListener('click', closeModal);
  modalBackdrop?.addEventListener('click', (e) => {
    if (e.target === modalBackdrop) closeModal();
  });

  /* ------------------------------------------------------------------------
     Main Animation Loop (60fps smooth parallax, progress ring & canvases)
     ------------------------------------------------------------------------ */
  let cursorX = pointer.x;
  let cursorY = pointer.y;

  function tick(now) {
    const t = now * 0.001;

    // Smooth scroll progress
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    smoothScroll += (window.scrollY - smoothScroll) * 0.14;
    scrollProgress = Math.max(0, Math.min(1, smoothScroll / maxScroll));

    if (scrollRing) {
      scrollRing.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - scrollProgress));
    }

    // Subtle custom cursor halo lag
    if (cursorHalo && pointer.active) {
      cursorX += (pointer.x - cursorX) * 0.16;
      cursorY += (pointer.y - cursorY) * 0.16;
      cursorHalo.style.left = `${cursorX}px`;
      cursorHalo.style.top = `${cursorY}px`;
    }

    // Subtle scroll parallax on background images
    if (!reducedMotion) {
      document.querySelectorAll('.parallax-layer').forEach((layer) => {
        const speed = parseFloat(layer.dataset.speed || '0.12');
        const parent = layer.closest('.scene');
        if (!parent) return;
        const rect = parent.getBoundingClientRect();
        const offset = rect.top * speed;
        if (layer.classList.contains('hero-img')) {
          const scale = 1.05 + Math.min(0.12, Math.abs(rect.top) / window.innerHeight * 0.08);
          layer.style.transform = `translate3d(${pointer.nx * -12}px, ${offset * 0.6}px, 0) scale(${scale})`;
        } else {
          layer.style.transform = `translate3d(0, ${offset}px, 0) scale(1.06)`;
        }
      });

      const wm = document.querySelector('.watermark-outline');
      if (wm) {
        wm.style.transform = `translateX(${-scrollProgress * 260}px)`;
      }
    }

    // Global ambient spores
    amb.ctx.clearRect(0, 0, amb.w, amb.h);
    spores.forEach((p) => {
      if (!reducedMotion) {
        p.y -= p.vy;
        p.x += p.vx + Math.sin(t + p.phase) * 0.08;
        if (p.y < -10) {
          p.y = amb.h + 10;
          p.x = Math.random() * amb.w;
        }
      }
      amb.ctx.beginPath();
      amb.ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      amb.ctx.fillStyle = `rgba(${p.hue}, ${p.alpha})`;
      amb.ctx.fill();
    });

    // Render active / nearby scene canvases for high performance
    if (currentScene <= 1) drawHero(t);
    if (currentScene <= 2) drawDNA(t);
    if (currentScene >= 1 && currentScene <= 3) drawNetwork(t);
    if (currentScene >= 2 && currentScene <= 4) drawSprout(t);
    if (currentScene >= 3 && currentScene <= 5) drawField(t);
    if (currentScene === 5 || matrixAlpha > 0.01) drawMatrix();
    if (currentScene >= 5) drawClosing(t);

    requestAnimationFrame(tick);
  }

  // Handle window resize cleanly
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      amb = resizeCanvas(ambientCanvas);
      heroC = resizeCanvas(heroCanvas);
      dna = resizeCanvas(dnaCanvas);
      net = resizeCanvas(networkCanvas);
      spr = resizeCanvas(sproutCanvas);
      fld = resizeCanvas(fieldCanvas);
      grd = resizeCanvas(gridCanvas);
      drawAerialMosaic();
      mtx = resizeCanvas(matrixCanvas);
      cls = resizeCanvas(closingCanvas);
    }, 120);
  });

  // Boot — draw first frame of every canvas immediately so zero blank flashes
  drawHero(0);
  drawDNA(0);
  drawNetwork(0);
  drawSprout(0);
  drawField(0);
  drawAerialMosaic();
  drawClosing(0);
  setActiveScene(0);
  requestAnimationFrame(tick);
})();

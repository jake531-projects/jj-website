/* ============================================
   J&J Designs — main.js
   Animations · Theme Toggle · Canvas Effects
   ============================================ */

/* ---- Set nav initial hidden state (before preloader ends) ---- */
document.addEventListener('DOMContentLoaded', () => {
  if (typeof gsap === 'undefined') return;
  gsap.set('#navLogo',                                    { opacity: 0 });
  gsap.set('.nav__links .nav__link:not(.nav__link--cta)', { opacity: 0, y: -16 });
  gsap.set('.nav__link--cta',                             { opacity: 0, y: -16, scale: 0.9 });
  gsap.set('.theme-toggle',                               { opacity: 0, scale: 0.8 });
});

/* ---- Theme Toggle ---- */
(function initThemeToggle() {
  const toggle = document.getElementById('themeToggle');
  if (!toggle) return;

  function setTheme(theme) {
    document.documentElement.classList.add('theme-switching');
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
    window.dispatchEvent(new CustomEvent('themechange', { detail: { theme } }));
    setTimeout(() => document.documentElement.classList.remove('theme-switching'), 500);
  }

  toggle.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    setTheme(current === 'dark' ? 'light' : 'dark');
  });

  // Respect OS-level changes when user hasn't manually picked
  window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', e => {
    if (!localStorage.getItem('theme')) {
      setTheme(e.matches ? 'light' : 'dark');
    }
  });
})();

/* ---- Smooth Scroll (Lenis) ---- */
let lenis;
if (typeof Lenis !== 'undefined') {
  lenis = new Lenis({
    lerp: 0.1,
    smoothWheel: true,
    touchMultiplier: 2,
    syncTouch: true,
    infinite: false,
    autoResize: true,
  });

  if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => { lenis.raf(time * 1000); });
    gsap.ticker.lagSmoothing(0);
  } else {
    function rafLoop(time) {
      lenis.raf(time);
      requestAnimationFrame(rafLoop);
    }
    requestAnimationFrame(rafLoop);
  }
}

/* ---- Custom Cursor — Fluid Dot + Organic Trail ---- */
(function initCursor() {
  const dot    = document.getElementById('cursorDot');
  const canvas = document.getElementById('cursorTrail');
  if (!dot || !canvas) return;

  canvas.width  = window.innerWidth;
  canvas.height = window.innerHeight;
  window.addEventListener('resize', () => {
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;
  });

  const ctx = canvas.getContext('2d');
  const MAX = 13; // short organic trail
  const trail = [];

  let mouseX = window.innerWidth  / 2;
  let mouseY = window.innerHeight / 2;

  // Dot physics state
  let dotX    = mouseX, dotY = mouseY;
  let vx      = 0, vy = 0;
  let stretch = 1, angle = 0;
  let hoverScale = 1;
  let isHovering = false;

  function lerp(a, b, t) { return a + (b - a) * t; }

  // Dark gray in both themes; slightly lighter on dark bg for visibility
  function getCursorRGB() {
    return document.documentElement.getAttribute('data-theme') === 'light'
      ? [28, 28, 30]
      : [155, 155, 160];
  }

  let rgb = getCursorRGB();
  window.addEventListener('themechange', () => { rgb = getCursorRGB(); });

  document.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
    trail.push({ x: mouseX, y: mouseY });
    if (trail.length > MAX) trail.shift();
  });

  function drawTrail() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (trail.length < 3) return;

    const [r, g, b] = rgb;

    // Smooth points with one pass of averaging
    const s = [trail[0]];
    for (let i = 1; i < trail.length - 1; i++) {
      s.push({
        x: (trail[i - 1].x + trail[i].x * 2 + trail[i + 1].x) / 4,
        y: (trail[i - 1].y + trail[i].y * 2 + trail[i + 1].y) / 4,
      });
    }
    s.push(trail[trail.length - 1]);

    // Draw as tapered bezier-smoothed segments
    for (let i = 1; i < s.length; i++) {
      const t = i / s.length;
      const opacity = Math.pow(t, 1.6) * 0.3;
      const width   = t * 3;

      const prev = s[i - 1], curr = s[i];
      // Use midpoints for bezier control points
      const mx = (prev.x + curr.x) / 2;
      const my = (prev.y + curr.y) / 2;

      ctx.beginPath();
      if (i === 1) {
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(curr.x, curr.y);
      } else {
        const pprev = s[i - 2];
        const pmx = (pprev.x + prev.x) / 2;
        const pmy = (pprev.y + prev.y) / 2;
        ctx.moveTo(pmx, pmy);
        ctx.quadraticCurveTo(prev.x, prev.y, mx, my);
      }
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${opacity})`;
      ctx.lineWidth   = width;
      ctx.lineCap     = 'round';
      ctx.lineJoin    = 'round';
      ctx.stroke();
    }
  }

  function tick() {
    // Velocity from cursor delta
    const targetVX = mouseX - dotX;
    const targetVY = mouseY - dotY;
    vx = lerp(vx, targetVX, 0.22);
    vy = lerp(vy, targetVY, 0.22);

    // Dot position with very slight lag for organic feel
    dotX = lerp(dotX, mouseX, 0.75);
    dotY = lerp(dotY, mouseY, 0.75);
    dot.style.left = dotX.toFixed(1) + 'px';
    dot.style.top  = dotY.toFixed(1) + 'px';

    // Speed-based elongation (squishes perp to motion like a liquid drop)
    const speed = Math.sqrt(vx * vx + vy * vy);
    const targetStretch = Math.min(1 + speed * 0.13, 4);

    if (speed > 0.8) {
      const targetAngle = Math.atan2(vy, vx);
      let da = targetAngle - angle;
      while (da >  Math.PI) da -= 2 * Math.PI;
      while (da < -Math.PI) da += 2 * Math.PI;
      angle += da * 0.2;
    }

    stretch    = lerp(stretch, targetStretch, 0.16);
    hoverScale = lerp(hoverScale, isHovering ? 1.9 : 1, 0.12);

    const squish = 1 / Math.sqrt(Math.max(stretch, 0.1));
    const sx = stretch * hoverScale;
    const sy = squish  * hoverScale;

    const [r, g, b] = rgb;
    dot.style.background = `rgb(${r},${g},${b})`;
    dot.style.transform = `translate(-50%,-50%) rotate(${angle.toFixed(3)}rad) scaleX(${sx.toFixed(3)}) scaleY(${sy.toFixed(3)})`;

    drawTrail();
    requestAnimationFrame(tick);
  }

  tick();

  // Hover state — grow the dot
  const hoverTargets = 'a, button, .work-card, .service-card, .btn, .theme-toggle';
  document.querySelectorAll(hoverTargets).forEach(el => {
    el.addEventListener('mouseenter', () => { document.body.classList.add('cursor-hover'); isHovering = true; });
    el.addEventListener('mouseleave', () => { document.body.classList.remove('cursor-hover'); isHovering = false; });
  });
})();

/* ---- Wave Background Animation ---- */
(function initWave() {
  const canvas = document.getElementById('waveCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  function resize() {
    canvas.width  = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  function getWaves() {
    const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
    if (isDark) {
      return [
        { amp: 38, freq: 0.0055, speed: 0.018, yRatio: 0.72, color: [70, 130, 180],  alpha: 0.07 },
        { amp: 26, freq: 0.009,  speed: 0.024, yRatio: 0.62, color: [200, 149, 42],   alpha: 0.05 },
        { amp: 50, freq: 0.004,  speed: 0.012, yRatio: 0.82, color: [70, 130, 180],   alpha: 0.04 },
        { amp: 20, freq: 0.014,  speed: 0.03,  yRatio: 0.52, color: [101, 121, 142],  alpha: 0.04 },
      ];
    } else {
      return [
        { amp: 38, freq: 0.0055, speed: 0.018, yRatio: 0.72, color: [58, 107, 148],   alpha: 0.055 },
        { amp: 26, freq: 0.009,  speed: 0.024, yRatio: 0.62, color: [150, 120, 15],   alpha: 0.04 },
        { amp: 50, freq: 0.004,  speed: 0.012, yRatio: 0.82, color: [58, 107, 148],   alpha: 0.03 },
        { amp: 20, freq: 0.014,  speed: 0.03,  yRatio: 0.52, color: [107, 114, 128],  alpha: 0.035 },
      ];
    }
  }

  let waves = getWaves();
  window.addEventListener('themechange', () => { waves = getWaves(); });

  let frame = 0;
  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const w = canvas.width;
    const h = canvas.height;

    waves.forEach(wave => {
      const baseY = h * wave.yRatio;
      ctx.beginPath();
      ctx.moveTo(0, baseY);
      for (let x = 0; x <= w; x += 2) {
        const y = baseY
          + Math.sin(x * wave.freq + frame * wave.speed) * wave.amp
          + Math.sin(x * wave.freq * 1.7 + frame * wave.speed * 0.6) * (wave.amp * 0.4);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();

      const [r, g, b] = wave.color;
      const grad = ctx.createLinearGradient(0, baseY - wave.amp, 0, h);
      grad.addColorStop(0, `rgba(${r},${g},${b},${wave.alpha})`);
      grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = grad;
      ctx.fill();
    });

    frame++;
    requestAnimationFrame(draw);
  }
  draw();
})();

/* ---- Preloader ---- */
(function initPreloader() {
  const preloader = document.getElementById('preloader');
  if (!preloader) return;

  window.addEventListener('load', () => {
    setTimeout(() => {
      if (typeof gsap !== 'undefined') {
        gsap.to(preloader, {
          opacity: 0,
          duration: 0.6,
          ease: 'power2.out',
          onComplete: () => {
            preloader.style.display = 'none';
            initHeroAnimation();
          }
        });
      } else {
        preloader.style.display = 'none';
        initHeroAnimation();
      }
    }, 1500);
  });
})();

/* ---- Header Entrance + Hero Text Animation ---- */
function initHeroAnimation() {
  if (typeof gsap === 'undefined') return;

  /* Nav staggered entrance */
  gsap.to('#navLogo', { opacity: 1, duration: 0.5, ease: 'power2.out', delay: 0 });
  gsap.to('#navLogo .logo-mark', { y: '0%', duration: 1.1, ease: 'power4.out', delay: 0.08 });
  gsap.to('#navLogo .logo-sub',  { y: '0%', duration: 1.1, ease: 'power4.out', delay: 0.20 });

  document.querySelectorAll('.nav__links .nav__link:not(.nav__link--cta)').forEach((link, i) => {
    gsap.to(link, {
      opacity: 1, y: 0,
      duration: 0.65,
      ease: 'power3.out',
      delay: 0.18 + i * 0.11,
    });
  });

  gsap.to('.nav__link--cta', {
    opacity: 1, y: 0, scale: 1,
    duration: 0.7,
    ease: 'back.out(1.4)',
    delay: 0.52,
  });

  gsap.to('.theme-toggle', {
    opacity: 1, scale: 1,
    duration: 0.5,
    ease: 'back.out(1.4)',
    delay: 0.55,
  });

  /* Hero content */
  gsap.to('.hero__badge', { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out', delay: 0.30 });
  gsap.to('.hl-inner', { y: '0%', duration: 0.9, stagger: 0.12, ease: 'power3.out', delay: 0.42 });
  gsap.to('#heroSub',     { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out', delay: 0.90 });
  gsap.to('#heroActions', { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out', delay: 1.08 });
}

/* ---- GSAP ScrollTrigger Animations (Scrollytelling) ---- */
(function initScrollAnimations() {
  if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;

  gsap.registerPlugin(ScrollTrigger);

  /* ========== Hero Parallax Exit ========== */
  const heroContent = document.querySelector('.hero__content');
  const heroBg      = document.querySelector('.hero__bg');
  const heroScroll  = document.querySelector('.hero__scroll');

  if (heroContent) {
    gsap.to(heroContent, {
      y: -150,
      scale: 0.92,
      opacity: 0,
      ease: 'none',
      scrollTrigger: {
        trigger: '.hero',
        start: 'top top',
        end: 'bottom 40%',
        scrub: true,
      }
    });
  }

  if (heroBg) {
    gsap.to(heroBg, {
      y: 100,
      scale: 1.1,
      ease: 'none',
      scrollTrigger: {
        trigger: '.hero',
        start: 'top top',
        end: 'bottom top',
        scrub: true,
      }
    });
  }

  if (heroScroll) {
    gsap.to(heroScroll, {
      opacity: 0,
      y: -30,
      ease: 'none',
      scrollTrigger: {
        trigger: '.hero',
        start: 'top top',
        end: '15% top',
        scrub: true,
      }
    });
  }

  /* ========== Marquee Scroll-Velocity Skew ========== */
  const marqueeContent = document.querySelector('.marquee__content');
  if (marqueeContent) {
    let currentSkew = 0;
    ScrollTrigger.create({
      trigger: document.body,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => {
        const velocity = self.getVelocity();
        const targetSkew = Math.max(-6, Math.min(6, velocity / 300));
        currentSkew += (targetSkew - currentSkew) * 0.1;
        marqueeContent.style.transform = `translateX(${marqueeContent.style.transform?.match(/-?\d+\.?\d*/)?.[0] || 0}%) skewX(${currentSkew.toFixed(2)}deg)`;
      }
    });
  }

  /* ========== Section Label & Title Reveals ========== */
  // Animated line draw for section labels
  document.querySelectorAll('.section-label').forEach(el => {
    gsap.fromTo(el,
      { opacity: 0, x: -20 },
      {
        opacity: 1, x: 0,
        duration: 0.8,
        ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 88%' }
      }
    );
  });

  // Reveal text section titles with staggered word animation
  document.querySelectorAll('.reveal-text').forEach(el => {
    const text = el.innerHTML;
    const words = text.split(/(\s+)/);
    el.innerHTML = words.map(word => {
      if (!word.trim()) return word;
      return `<span class="word"><span class="word-inner">${word}</span></span>`;
    }).join('');

    const inners = el.querySelectorAll('.word-inner');
    gsap.fromTo(inners,
      { y: '105%', rotateX: 40 },
      {
        y: '0%',
        rotateX: 0,
        duration: 1,
        stagger: 0.06,
        ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 85%' }
      }
    );
  });

  // Section descriptions fade in
  document.querySelectorAll('.section-desc').forEach(el => {
    gsap.fromTo(el,
      { opacity: 0, y: 20 },
      {
        opacity: 1, y: 0,
        duration: 0.8,
        ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 88%' }
      }
    );
  });

  /* ========== Service Cards — Staggered Scale Reveal ========== */
  gsap.utils.toArray('.service-card').forEach((card, i) => {
    gsap.fromTo(card,
      { opacity: 0, y: 60, scale: 0.95, rotateX: 4 },
      {
        opacity: 1, y: 0, scale: 1, rotateX: 0,
        duration: 0.9,
        ease: 'power3.out',
        delay: i * 0.2,
        scrollTrigger: { trigger: card, start: 'top 90%' }
      }
    );
  });

  /* ========== Work Cards — Horizontal Scroll Pin ========== */
  const workSection = document.querySelector('.work');
  const workGrid    = document.querySelector('.work__grid');

  if (workSection && workGrid) {
    // Set initial visible state on cards (horizontal scroll handles the reveal)
    gsap.utils.toArray('.work-card').forEach(card => {
      gsap.set(card, { opacity: 1, y: 0 });
    });

    // Only apply horizontal scroll on wider screens
    const mm = gsap.matchMedia();
    mm.add('(min-width: 769px)', () => {
      // Make grid horizontal
      gsap.set(workGrid, {
        display: 'flex',
        gap: '2rem',
        flexWrap: 'nowrap',
        width: 'max-content',
      });

      gsap.set('.work-card', { minWidth: '380px', maxWidth: '420px' });

      const scrollWidth = workGrid.scrollWidth - workSection.offsetWidth + 100;

      gsap.to(workGrid, {
        x: -scrollWidth,
        ease: 'none',
        scrollTrigger: {
          trigger: workSection,
          start: 'top 10%',
          end: () => `+=${scrollWidth * 1.5}`,
          pin: true,
          scrub: 1,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        }
      });

      // Parallax each card's image as it moves through viewport
      gsap.utils.toArray('.work-card__image').forEach(img => {
        gsap.fromTo(img.querySelector('.work-card__mockup'),
          { x: 30 },
          {
            x: -30,
            ease: 'none',
            scrollTrigger: {
              trigger: img,
              containerAnimation: gsap.getById && gsap.getById('workScroll'),
              start: 'left right',
              end: 'right left',
              scrub: true,
            }
          }
        );
      });
    });

    // Mobile: simple stagger reveal
    mm.add('(max-width: 768px)', () => {
      gsap.utils.toArray('.work-card').forEach((card, i) => {
        gsap.fromTo(card,
          { opacity: 0, y: 40 },
          {
            opacity: 1, y: 0,
            duration: 0.7,
            ease: 'power3.out',
            delay: i * 0.12,
            scrollTrigger: { trigger: card, start: 'top 88%' }
          }
        );
      });
    });
  }

  /* ========== Process Steps — Pinned Sequential Reveal ========== */
  const processSection = document.querySelector('.process');
  const processSteps   = gsap.utils.toArray('.process-step');

  if (processSection && processSteps.length) {
    const mm = gsap.matchMedia();

    mm.add('(min-width: 769px)', () => {
      // Create a pinned timeline for the process section
      const processTL = gsap.timeline({
        scrollTrigger: {
          trigger: processSection,
          start: 'top 15%',
          end: () => `+=${processSteps.length * 400}`,
          pin: true,
          scrub: 0.8,
          anticipatePin: 1,
        }
      });

      processSteps.forEach((step, i) => {
        // Each step fades in, slides up, then fades out (except last)
        processTL.fromTo(step,
          { opacity: 0, y: 60, scale: 0.96 },
          { opacity: 1, y: 0, scale: 1, duration: 1, ease: 'power2.out' },
          i * 1.5
        );

        // Animate the step number with a scale pop
        const num = step.querySelector('.process-step__number');
        if (num) {
          processTL.fromTo(num,
            { scale: 0.5, opacity: 0 },
            { scale: 1, opacity: 1, duration: 0.6, ease: 'back.out(2)' },
            i * 1.5
          );
        }

        // Fade out all but the last step
        if (i < processSteps.length - 1) {
          processTL.to(step,
            { opacity: 0.15, y: -30, scale: 0.98, duration: 0.8, ease: 'power2.in' },
            i * 1.5 + 1.2
          );
        }
      });
    });

    // Mobile fallback
    mm.add('(max-width: 768px)', () => {
      processSteps.forEach((step, i) => {
        gsap.fromTo(step,
          { opacity: 0, y: 40 },
          {
            opacity: 1, y: 0,
            duration: 0.7,
            ease: 'power3.out',
            delay: i * 0.18,
            scrollTrigger: { trigger: step, start: 'top 85%' }
          }
        );
      });
    });
  }

  /* ========== Stats — Scrub-Driven Scale & Counter ========== */
  gsap.utils.toArray('.stat').forEach((stat, i) => {
    gsap.fromTo(stat,
      { opacity: 0, y: 50, scale: 0.9 },
      {
        opacity: 1, y: 0, scale: 1,
        duration: 0.7,
        ease: 'power3.out',
        delay: i * 0.1,
        scrollTrigger: { trigger: stat, start: 'top 88%' }
      }
    );
  });

  /* ========== Testimonials — Staggered Cinematic Reveal ========== */
  gsap.utils.toArray('.testimonial-card').forEach((card, i) => {
    gsap.fromTo(card,
      { opacity: 0, y: 60, rotateY: i % 2 === 0 ? -5 : 5 },
      {
        opacity: 1, y: 0, rotateY: 0,
        duration: 1,
        ease: 'power3.out',
        delay: i * 0.2,
        scrollTrigger: { trigger: card, start: 'top 88%' }
      }
    );
  });

  /* ========== CTA Section — Dramatic Entrance ========== */
  const ctaSection = document.querySelector('.cta');
  if (ctaSection) {
    const ctaContent = ctaSection.querySelector('.cta__content');
    const ctaOrbs    = ctaSection.querySelectorAll('.cta__orb');

    if (ctaContent) {
      gsap.fromTo(ctaContent,
        { opacity: 0, y: 80, scale: 0.95 },
        {
          opacity: 1, y: 0, scale: 1,
          duration: 1.2,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: ctaSection,
            start: 'top 70%',
            end: 'top 30%',
            scrub: 1,
          }
        }
      );
    }

    // Orbs parallax inward as you scroll into the CTA
    ctaOrbs.forEach((orb, i) => {
      gsap.fromTo(orb,
        { scale: 0.5, opacity: 0 },
        {
          scale: 1, opacity: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: ctaSection,
            start: 'top 80%',
            end: 'top 20%',
            scrub: true,
          }
        }
      );
    });
  }

  /* ========== Parallax Depth Layers ========== */
  // Section headers float up slower than the page (subtle parallax)
  document.querySelectorAll('.section-header').forEach(header => {
    gsap.to(header, {
      y: -40,
      ease: 'none',
      scrollTrigger: {
        trigger: header,
        start: 'top bottom',
        end: 'bottom top',
        scrub: true,
      }
    });
  });

  /* ========== Nav Background on Scroll ========== */
  const nav = document.getElementById('nav');
  if (nav) {
    ScrollTrigger.create({
      start: 'top -80',
      onUpdate: (self) => {
        if (self.progress > 0) nav.classList.add('scrolled');
        else nav.classList.remove('scrolled');
      }
    });
  }
})();

/* ---- Counter Animation ---- */
(function initCounters() {
  const counters = document.querySelectorAll('.stat__number');
  if (!counters.length) return;

  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  function animateCounter(el) {
    const target   = parseInt(el.dataset.target, 10);
    const duration = 1800;
    const start    = performance.now();

    function update(now) {
      const elapsed  = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const value    = Math.round(easeOut(progress) * target);
      el.textContent = value;
      if (progress < 1) requestAnimationFrame(update);
    }

    requestAnimationFrame(update);
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        animateCounter(entry.target);
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.5 });

  counters.forEach(el => observer.observe(el));
})();

/* ---- Unified Physics Magnetic System ---- */
(function initMagneticSystem() {
  if (window.matchMedia('(hover: none)').matches) return;

  let mouseX = 0, mouseY = 0, loopRunning = false;
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* Full-body magnets (buttons, CTA link) */
  const fullMagnets = [];
  document.querySelectorAll('.btn, .service-card__link, .nav__link--cta').forEach(el => {
    el.style.willChange = 'transform';
    fullMagnets.push({ el, x: 0, y: 0 });
  });

  function updateFull() {
    fullMagnets.forEach(m => {
      const rect   = m.el.getBoundingClientRect();
      const cx     = rect.left + rect.width  / 2;
      const cy     = rect.top  + rect.height / 2;
      const dx     = mouseX - cx;
      const dy     = mouseY - cy;
      const dist   = Math.sqrt(dx * dx + dy * dy);
      const radius = Math.max(rect.width, rect.height) * 1.1;

      if (dist < radius) {
        const norm  = dist / radius;
        const force = (1 - norm) * (1 - norm);
        m.x = lerp(m.x, dx * force * 0.45, 0.11);
        m.y = lerp(m.y, dy * force * 0.45, 0.11);
      } else {
        m.x = lerp(m.x, 0, 0.11);
        m.y = lerp(m.y, 0, 0.11);
      }
      m.el.style.transform = `translate(${m.x.toFixed(2)}px, ${m.y.toFixed(2)}px)`;
    });
  }

  /* Edge-only magnets (work cards, service cards) */
  const EDGE_INNER = 38, EDGE_OUTER = 70;
  const edgeMagnets = [];
  document.querySelectorAll('.work-card, .service-card').forEach(el => {
    el.style.willChange = 'transform';
    edgeMagnets.push({ el, x: 0, y: 0, rx: 0, ry: 0 });
  });

  function updateEdge() {
    edgeMagnets.forEach(m => {
      const rect = m.el.getBoundingClientRect();
      const cx   = rect.left + rect.width  / 2;
      const cy   = rect.top  + rect.height / 2;
      const dx   = mouseX - cx;
      const dy   = mouseY - cy;

      const edgeX = Math.max(0, Math.abs(dx) - rect.width  / 2);
      const edgeY = Math.max(0, Math.abs(dy) - rect.height / 2);
      const edgeDist = Math.sqrt(edgeX * edgeX + edgeY * edgeY);

      const inZone = edgeDist < EDGE_OUTER;
      const edgeStrength = inZone ? Math.max(0, (EDGE_OUTER - edgeDist) / (EDGE_OUTER - EDGE_INNER)) : 0;
      const tx = inZone ? (dx / (rect.width  / 2)) * edgeStrength * 7 : 0;
      const ty = inZone ? (dy / (rect.height / 2)) * edgeStrength * 7 : 0;

      const inside = mouseX > rect.left && mouseX < rect.right && mouseY > rect.top && mouseY < rect.bottom;
      const normX  = inside ? (mouseX - cx) / (rect.width  / 2) : 0;
      const normY  = inside ? (mouseY - cy) / (rect.height / 2) : 0;

      m.x  = lerp(m.x,  tx,        0.07);
      m.y  = lerp(m.y,  ty,        0.07);
      m.rx = lerp(m.rx, -normY * 5, 0.07);
      m.ry = lerp(m.ry,  normX * 5, 0.07);

      m.el.style.transform = `perspective(900px) rotateX(${m.rx.toFixed(3)}deg) rotateY(${m.ry.toFixed(3)}deg) translate(${m.x.toFixed(2)}px, ${m.y.toFixed(2)}px)`;
    });
  }

  function physicsLoop() {
    updateFull();
    updateEdge();
    requestAnimationFrame(physicsLoop);
  }

  document.addEventListener('mousemove', e => {
    mouseX = e.clientX;
    mouseY = e.clientY;
    if (!loopRunning) { loopRunning = true; physicsLoop(); }
  }, { passive: true });
})();

/* ---- Mobile Menu ---- */
(function initMobileMenu() {
  const hamburger  = document.getElementById('hamburger');
  const mobileMenu = document.getElementById('mobileMenu');
  if (!hamburger || !mobileMenu) return;

  hamburger.addEventListener('click', () => {
    hamburger.classList.toggle('active');
    mobileMenu.classList.toggle('open');
    document.body.style.overflow = mobileMenu.classList.contains('open') ? 'hidden' : '';
  });

  mobileMenu.querySelectorAll('.mobile-menu__link').forEach(link => {
    link.addEventListener('click', () => {
      hamburger.classList.remove('active');
      mobileMenu.classList.remove('open');
      document.body.style.overflow = '';
    });
  });
})();

/* ---- Smooth anchor scrolling ---- */
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
  anchor.addEventListener('click', (e) => {
    const target = document.querySelector(anchor.getAttribute('href'));
    if (!target) return;
    e.preventDefault();
    if (lenis) {
      lenis.scrollTo(target, { offset: -80, lerp: 0.07 });
    } else {
      target.scrollIntoView({ behavior: 'smooth' });
    }
  });
});

/* ---- Contact Form Handler ---- */
(function initContactForm() {
  const form = document.getElementById('contactForm');
  if (!form) return;

  const fields = {
    name:    { el: document.getElementById('cf-name'),    err: document.getElementById('cf-name-error') },
    email:   { el: document.getElementById('cf-email'),   err: document.getElementById('cf-email-error') },
    message: { el: document.getElementById('cf-message'), err: document.getElementById('cf-message-error') },
  };
  const submitBtn     = document.getElementById('cf-submit');
  const successBanner = document.getElementById('cf-success');
  const errorBanner   = document.getElementById('cf-error');
  const errorText     = document.getElementById('cf-error-text');

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function clearErrors() {
    Object.values(fields).forEach(({ el, err }) => {
      el.classList.remove('has-error');
      if (err) err.textContent = '';
    });
  }

  function showFieldError(key, msg) {
    const { el, err } = fields[key];
    el.classList.add('has-error');
    if (err) {
      err.textContent = msg;
      el.setAttribute('aria-describedby', err.id);
    }
  }

  function validateClient() {
    const name    = fields.name.el.value.trim();
    const email   = fields.email.el.value.trim();
    const message = fields.message.el.value.trim();
    let firstInvalid = null;

    if (name.length < 2) {
      showFieldError('name', 'Please enter your full name.');
      firstInvalid = firstInvalid || fields.name.el;
    }
    if (!EMAIL_RE.test(email)) {
      showFieldError('email', 'Please enter a valid email address.');
      firstInvalid = firstInvalid || fields.email.el;
    }
    if (message.length < 10) {
      showFieldError('message', 'Please write at least a sentence about your project.');
      firstInvalid = firstInvalid || fields.message.el;
    }

    if (firstInvalid) {
      firstInvalid.focus();
      return false;
    }
    return true;
  }

  function setLoading(loading) {
    submitBtn.disabled = loading;
    submitBtn.classList.toggle('is-loading', loading);
  }

  function showSuccess() {
    successBanner.hidden = false;
    errorBanner.hidden   = true;
    form.reset();
    clearErrors();
    if (lenis) {
      lenis.scrollTo(successBanner, { offset: -120, lerp: 0.07 });
    } else {
      successBanner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  function showError(msg) {
    errorText.textContent = msg || 'Something went wrong. Please try again.';
    errorBanner.hidden    = false;
    successBanner.hidden  = true;
    if (lenis) {
      lenis.scrollTo(errorBanner, { offset: -120, lerp: 0.07 });
    } else {
      errorBanner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  // Live error clearing — only after first submit attempt
  let submitted = false;
  Object.entries(fields).forEach(([key, { el }]) => {
    el.addEventListener('input', () => {
      if (!submitted) return;
      el.classList.remove('has-error');
      const errEl = fields[key].err;
      if (errEl) errEl.textContent = '';
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    submitted = true;
    clearErrors();
    errorBanner.hidden   = true;
    successBanner.hidden = true;

    if (!validateClient()) return;

    setLoading(true);

    const payload = {
      name:    fields.name.el.value.trim(),
      email:   fields.email.el.value.trim(),
      company: (form.elements['company'].value || '').trim(),
      message: fields.message.el.value.trim(),
    };

    try {
      const res  = await fetch('/api/contact', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(payload),
      });
      const data = await res.json();

      if (res.ok && data.success) {
        showSuccess();
      } else {
        const msg = data.errors ? data.errors.join(' ') : (data.error || 'Something went wrong.');
        showError(msg);
      }
    } catch (_err) {
      showError('Network error. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  });
})();

/* === BUTTON INTERACTIONS === */
(function initButtonSystem() {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- 1. Random Variant Assignment ---- */
  if (!prefersReducedMotion) {
    const variants = ['btn--variant-shimmer', 'btn--variant-glow', 'btn--variant-lift'];
    // All .btn EXCEPT .btn--large (those get the dedicated CTA pulse instead)
    document.querySelectorAll('.btn:not(.btn--large)').forEach(btn => {
      const variant = variants[Math.floor(Math.random() * variants.length)];
      btn.classList.add(variant);
    });
  }

  /* ---- 2. Ripple on Click ---- */
  if (!prefersReducedMotion) {
    document.addEventListener('pointerdown', (e) => {
      const btn = e.target.closest('.btn');
      if (!btn) return;

      const rect = btn.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const size = Math.max(rect.width, rect.height) * 2;

      const ripple = document.createElement('span');
      ripple.className = 'btn-ripple';
      ripple.style.width = size + 'px';
      ripple.style.height = size + 'px';
      ripple.style.left = x + 'px';
      ripple.style.top = y + 'px';

      btn.appendChild(ripple);

      // Clean up after animation finishes
      ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
      // Fallback timeout in case animationend doesn't fire
      setTimeout(() => { if (ripple.parentNode) ripple.remove(); }, 550);
    });
  }

  /* ---- 3. Enhanced Magnetic for .btn--primary ---- */
  if (!prefersReducedMotion) {
    // Skip on touch/coarse-pointer devices
    const isTouch = window.matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window);
    if (!isTouch) {
      const MAX_X = 6;
      const MAX_Y = 4;

      document.querySelectorAll('.btn--primary').forEach(btn => {
        // Ensure it has the magnetic class for the cursor system too
        if (!btn.classList.contains('magnetic')) {
          btn.classList.add('magnetic');
        }

        let animFrame = null;
        let targetX = 0, targetY = 0;
        let currentX = 0, currentY = 0;

        function lerp(a, b, t) { return a + (b - a) * t; }

        function animate() {
          currentX = lerp(currentX, targetX, 0.15);
          currentY = lerp(currentY, targetY, 0.15);

          // Compose with any existing scale/translateY from hover states
          // We apply magnetic offset as an additive translation
          btn.style.transform = `translate(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px)`;

          if (Math.abs(currentX - targetX) > 0.1 || Math.abs(currentY - targetY) > 0.1) {
            animFrame = requestAnimationFrame(animate);
          } else {
            animFrame = null;
          }
        }

        btn.addEventListener('mousemove', (e) => {
          const rect = btn.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const dx = e.clientX - cx;
          const dy = e.clientY - cy;
          const halfW = rect.width / 2;
          const halfH = rect.height / 2;

          // Normalize to ±1 range, clamp
          targetX = Math.max(-MAX_X, Math.min(MAX_X, (dx / halfW) * MAX_X));
          targetY = Math.max(-MAX_Y, Math.min(MAX_Y, (dy / halfH) * MAX_Y));

          if (!animFrame) animFrame = requestAnimationFrame(animate);
        });

        btn.addEventListener('mouseleave', () => {
          targetX = 0;
          targetY = 0;
          if (!animFrame) animFrame = requestAnimationFrame(animate);
        });
      });
    }
  }
})();

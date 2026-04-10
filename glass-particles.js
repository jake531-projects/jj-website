/* ============================================
   J&J Designs — Liquid Glass + Magnetic Particles
   Premium interactive animation for Services section
   ============================================ */

(function initGlassParticles() {
  'use strict';

  const container = document.getElementById('servicesAnimation');
  if (!container) return;

  /* ---- State ---- */
  const mouse = { x: 0.5, y: 0.5, px: 0.5, py: 0.5, vx: 0, vy: 0, speed: 0, down: false };
  const ripples = [];
  let width = container.offsetWidth;
  let height = container.offsetHeight;
  let dpr = Math.min(window.devicePixelRatio, 2);
  let animationId = null;
  let isVisible = false;

  /* ============================
     LAYER 1 — WebGL Liquid Glass
     ============================ */
  let glCanvas, gl, program, glUniforms, startTime;
  let posBuffer;

  const VERT = `
    attribute vec2 a_position;
    void main() {
      gl_Position = vec4(a_position, 0.0, 1.0);
    }
  `;

  const FRAG = `
    precision highp float;

    uniform vec2 u_resolution;
    uniform float u_time;
    uniform vec2 u_mouse;
    uniform vec2 u_mouseVel;
    uniform float u_mouseSpeed;
    uniform float u_click;
    uniform vec4 u_ripples[8];

    // Simplex-style noise
    vec3 mod289(vec3 x) { return x - floor(x / 289.0) * 289.0; }
    vec2 mod289(vec2 x) { return x - floor(x / 289.0) * 289.0; }
    vec3 permute(vec3 x) { return mod289((x * 34.0 + 1.0) * x); }

    float snoise(vec2 v) {
      const vec4 C = vec4(0.211324865405187, 0.366025403784439,
                          -0.577350269189626, 0.024390243902439);
      vec2 i = floor(v + dot(v, C.yy));
      vec2 x0 = v - i + dot(i, C.xx);
      vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
      vec4 x12 = x0.xyxy + C.xxzz;
      x12.xy -= i1;
      i = mod289(i);
      vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
      vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
      m = m * m; m = m * m;
      vec3 x = 2.0 * fract(p * C.www) - 1.0;
      vec3 h = abs(x) - 0.5;
      vec3 ox = floor(x + 0.5);
      vec3 a0 = x - ox;
      m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
      vec3 g;
      g.x = a0.x * x0.x + h.x * x0.y;
      g.yz = a0.yz * x12.xz + h.yz * x12.yw;
      return 130.0 * dot(m, g);
    }

    void main() {
      vec2 uv = gl_FragCoord.xy / u_resolution;
      vec2 aspect = vec2(u_resolution.x / u_resolution.y, 1.0);
      vec2 uvA = uv * aspect;

      float t = u_time * 0.15;

      // Base liquid noise field — layered octaves for depth
      float n1 = snoise(uvA * 2.0 + t * 0.3) * 0.5;
      float n2 = snoise(uvA * 4.0 - t * 0.2) * 0.25;
      float n3 = snoise(uvA * 8.0 + t * 0.5) * 0.125;
      float noise = n1 + n2 + n3;

      // Mouse proximity distortion
      vec2 mouseA = u_mouse * aspect;
      float mouseDist = length(uvA - mouseA);
      float mouseInfluence = smoothstep(0.5, 0.0, mouseDist);

      // Trailing distortion — follows cursor with velocity
      vec2 velDir = normalize(u_mouseVel + vec2(0.001));
      float trail = smoothstep(0.4, 0.0, mouseDist) * u_mouseSpeed * 0.3;
      float trailNoise = snoise((uvA - mouseA) * 6.0 + t) * trail;

      // Glass refraction offset
      vec2 distortion = vec2(
        snoise(uvA * 3.0 + vec2(t, 0.0) + noise * 0.5),
        snoise(uvA * 3.0 + vec2(0.0, t) + noise * 0.5)
      ) * 0.012;

      // Mouse-driven refraction (increases near cursor)
      distortion += vec2(
        snoise((uvA - mouseA * 0.5) * 5.0 + t * 0.8),
        snoise((uvA - mouseA * 0.5) * 5.0 - t * 0.6)
      ) * mouseInfluence * 0.025;

      vec2 distortedUV = uv + distortion + trailNoise * velDir * 0.02;

      // === Ripple / shockwave effects ===
      float rippleEffect = 0.0;
      for (int i = 0; i < 8; i++) {
        vec4 rip = u_ripples[i];
        if (rip.w > 0.0) {
          vec2 ripPos = rip.xy * aspect;
          float ripRadius = rip.z;
          float ripStrength = rip.w;
          float d = length(uvA - ripPos);
          float wave = sin((d - ripRadius) * 30.0) * exp(-d * 4.0) * ripStrength;
          wave *= smoothstep(ripRadius + 0.3, ripRadius, d) * smoothstep(ripRadius - 0.3, ripRadius, d);
          rippleEffect += wave;
        }
      }
      distortedUV += rippleEffect * 0.02;

      // === Subtle grid pattern ===
      vec2 gridUV = distortedUV * vec2(u_resolution.x / 60.0, u_resolution.y / 60.0);
      float gridX = smoothstep(0.96, 1.0, fract(gridUV.x)) + smoothstep(0.04, 0.0, fract(gridUV.x));
      float gridY = smoothstep(0.96, 1.0, fract(gridUV.y)) + smoothstep(0.04, 0.0, fract(gridUV.y));
      float grid = (gridX + gridY) * 0.03;

      // === Color composition ===
      // Dark base: #0a0c0f
      vec3 baseColor = vec3(0.039, 0.047, 0.059);

      // Subtle gradient — steel blue undertone
      vec3 gradientA = vec3(0.055, 0.067, 0.09);  // slightly lighter blue-gray
      vec3 gradientB = vec3(0.035, 0.04, 0.055);   // deep dark
      float gradMix = smoothstep(0.0, 1.0, distortedUV.y * 0.8 + noise * 0.15);
      vec3 bg = mix(gradientA, gradientB, gradMix);

      // Glass caustic highlights near cursor
      float caustic = snoise(distortedUV * 12.0 + t * 2.0) * 0.5 + 0.5;
      caustic = pow(caustic, 3.0) * mouseInfluence * 0.15;

      // Accent glow — very subtle silver/blue (#708090 range)
      vec3 glowColor = vec3(0.44, 0.5, 0.565); // silver-slate
      float glowMask = mouseInfluence * 0.08 + caustic;

      // Soft bloom near mouse
      float bloom = exp(-mouseDist * mouseDist * 8.0) * 0.06 * (1.0 + u_mouseSpeed * 0.5);

      vec3 color = bg;
      color += grid * vec3(0.3, 0.35, 0.42); // grid lines — subtle blue-gray
      color += glowColor * glowMask;
      color += vec3(0.275, 0.51, 0.706) * bloom; // steel blue bloom #4682B4
      color += rippleEffect * vec3(0.3, 0.35, 0.4) * 0.3;

      // Vignette
      float vignette = 1.0 - smoothstep(0.4, 1.4, length(uv - 0.5) * 1.4);
      color *= vignette;

      gl_FragColor = vec4(color, 1.0);
    }
  `;

  function initGL() {
    glCanvas = document.createElement('canvas');
    glCanvas.className = 'glass-canvas';
    container.appendChild(glCanvas);

    gl = glCanvas.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: false });
    if (!gl) {
      console.warn('WebGL not available, falling back to static bg');
      container.style.background = 'linear-gradient(180deg, #0e1117 0%, #0a0c0f 100%)';
      return false;
    }

    // Compile shaders
    function compile(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.error('Shader compile error:', gl.getShaderInfoLog(s));
        return null;
      }
      return s;
    }

    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return false;

    program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('Program link error:', gl.getProgramInfoLog(program));
      return false;
    }

    gl.useProgram(program);

    // Fullscreen quad
    posBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -1, -1, 1, -1, -1, 1,
      -1, 1, 1, -1, 1, 1
    ]), gl.STATIC_DRAW);

    const posLoc = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    // Uniforms
    glUniforms = {
      resolution: gl.getUniformLocation(program, 'u_resolution'),
      time: gl.getUniformLocation(program, 'u_time'),
      mouse: gl.getUniformLocation(program, 'u_mouse'),
      mouseVel: gl.getUniformLocation(program, 'u_mouseVel'),
      mouseSpeed: gl.getUniformLocation(program, 'u_mouseSpeed'),
      click: gl.getUniformLocation(program, 'u_click'),
      ripples: gl.getUniformLocation(program, 'u_ripples'),
    };

    startTime = performance.now();
    resizeGL();
    return true;
  }

  function resizeGL() {
    if (!glCanvas || !gl) return;
    const w = Math.floor(width * dpr * 0.75); // slight downscale for perf
    const h = Math.floor(height * dpr * 0.75);
    glCanvas.width = w;
    glCanvas.height = h;
    gl.viewport(0, 0, w, h);
    gl.uniform2f(glUniforms.resolution, w, h);
  }

  function renderGL(time) {
    if (!gl) return;
    const t = (time - startTime) / 1000;
    gl.uniform1f(glUniforms.time, t);
    gl.uniform2f(glUniforms.mouse, mouse.x, 1.0 - mouse.y); // flip Y for GL
    gl.uniform2f(glUniforms.mouseVel, mouse.vx, -mouse.vy);
    gl.uniform1f(glUniforms.mouseSpeed, Math.min(mouse.speed, 1.0));

    // Pack ripples into uniform
    const rippleData = new Float32Array(32); // 8 ripples * 4 components
    for (let i = 0; i < Math.min(ripples.length, 8); i++) {
      const r = ripples[i];
      rippleData[i * 4 + 0] = r.x;
      rippleData[i * 4 + 1] = 1.0 - r.y;
      rippleData[i * 4 + 2] = r.radius;
      rippleData[i * 4 + 3] = r.strength;
    }
    gl.uniform4fv(glUniforms.ripples, rippleData);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }


  /* ============================
     LAYER 2 — Magnetic Particles
     ============================ */
  let pCanvas, pCtx;
  const PARTICLE_COUNT = 1800;
  const particles = [];

  // CTA bounding boxes for shape-snapping
  let ctaRects = [];

  class Particle {
    constructor() {
      this.reset();
    }

    reset() {
      this.x = Math.random() * width;
      this.y = Math.random() * height;
      this.baseX = this.x;
      this.baseY = this.y;
      this.vx = (Math.random() - 0.5) * 0.3;
      this.vy = (Math.random() - 0.5) * 0.3;
      this.size = Math.random() * 1.8 + 0.4;
      this.alpha = Math.random() * 0.4 + 0.1;
      this.baseAlpha = this.alpha;
      this.life = Math.random() * 1000;
      this.drift = Math.random() * 0.002 + 0.001;
      this.orbitAngle = Math.random() * Math.PI * 2;
      this.orbitSpeed = (Math.random() - 0.5) * 0.02;
      // Trail history
      this.trail = [];
      this.maxTrail = Math.floor(Math.random() * 4) + 2;
    }

    update(time) {
      this.life += 1;

      // Save trail position
      if (this.trail.length >= this.maxTrail) this.trail.shift();
      this.trail.push({ x: this.x, y: this.y, a: this.alpha * 0.3 });

      // Idle drift — slow, organic noise-like motion
      const driftX = Math.sin(this.life * this.drift + this.baseX * 0.01) * 0.15;
      const driftY = Math.cos(this.life * this.drift * 0.7 + this.baseY * 0.01) * 0.12;

      // Mouse distance
      const mx = mouse.x * width;
      const my = mouse.y * height;
      const dx = mx - this.x;
      const dy = my - this.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // === CURSOR ILLUMINATE ZONE (medium range ~150px) ===
      const glowRadius = 150;
      let fx = 0, fy = 0;

      if (dist < glowRadius && dist > 3) {
        // Smooth quadratic falloff — strongest at center, fades to edge
        const proximity = 1 - dist / glowRadius;
        const glow = proximity * proximity; // quadratic = premium feel

        // Light up: boost alpha + size smoothly
        const targetAlpha = this.baseAlpha + glow * 0.55;
        const targetSize = (this.size * 0.5) + glow * 2.2;
        this.alpha += (Math.min(targetAlpha, 0.8) - this.alpha) * 0.12;
        this.size += (Math.min(targetSize, 3.2) - this.size) * 0.1;

        // Track if particle is "lit" for the draw method bloom
        this._lit = glow;

        // Very gentle attraction — just a soft nudge, not a magnet
        const angle = Math.atan2(dy, dx);
        this.orbitAngle += this.orbitSpeed * (1 + mouse.speed * 0.5);
        const nudge = glow * 0.15;
        fx = Math.cos(angle + this.orbitAngle) * nudge;
        fy = Math.sin(angle + this.orbitAngle) * nudge;
        fx += dx / dist * glow * 0.08;
        fy += dy / dist * glow * 0.08;

      } else {
        // Smoothly return to base state
        this.alpha += (this.baseAlpha - this.alpha) * 0.03;
        this.size += ((Math.random() * 1.8 + 0.4) - this.size) * 0.008;
        this._lit = Math.max(0, (this._lit || 0) - 0.03); // fade out glow
      }

      // Apply forces with easing (never linear)
      this.vx += (driftX + fx - this.vx) * 0.04;
      this.vy += (driftY + fy - this.vy) * 0.04;

      // Damping
      this.vx *= 0.96;
      this.vy *= 0.96;

      this.x += this.vx;
      this.y += this.vy;

      // Wrap edges softly
      if (this.x < -20) this.x = width + 20;
      if (this.x > width + 20) this.x = -20;
      if (this.y < -20) this.y = height + 20;
      if (this.y > height + 20) this.y = -20;

      // Pulse alpha subtly
      this.alpha += Math.sin(this.life * 0.02) * 0.005;
    }

    draw(ctx) {
      const lit = this._lit || 0;

      // Draw trail
      for (let i = 0; i < this.trail.length; i++) {
        const t = this.trail[i];
        const progress = i / this.trail.length;
        const ta = t.a * progress * 0.5;
        if (ta < 0.01) continue;
        ctx.beginPath();
        ctx.arc(t.x, t.y, this.size * progress * 0.6, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(180, 195, 210, ${ta})`;
        ctx.fill();
      }

      // Draw particle core — brighter when lit
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      if (lit > 0.05) {
        // Warm white when illuminated
        const r = Math.round(200 + lit * 55);
        const g = Math.round(210 + lit * 40);
        const b = Math.round(225 + lit * 30);
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${this.alpha})`;
      } else {
        ctx.fillStyle = `rgba(200, 210, 225, ${this.alpha})`;
      }
      ctx.fill();

      // Soft bloom halo — shows when cursor is near (the "star lighting up" effect)
      if (lit > 0.08) {
        // Inner glow — warm silver
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size * 2.5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(200, 215, 235, ${lit * 0.12})`;
        ctx.fill();

        // Outer bloom — steel blue aura
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size * 5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(70, 130, 180, ${lit * 0.06})`;
        ctx.fill();
      }

      // Base bloom for bright particles (even without cursor)
      if (this.alpha > 0.4 && lit < 0.1) {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size * 3, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(70, 130, 180, ${(this.alpha - 0.4) * 0.12})`;
        ctx.fill();
      }
    }
  }

  function initParticles() {
    pCanvas = document.createElement('canvas');
    pCanvas.className = 'particles-canvas';
    container.appendChild(pCanvas);
    pCtx = pCanvas.getContext('2d');
    resizeParticles();

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      particles.push(new Particle());
    }
  }

  function resizeParticles() {
    if (!pCanvas) return;
    pCanvas.width = width * dpr;
    pCanvas.height = height * dpr;
    pCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function renderParticles(time) {
    pCtx.clearRect(0, 0, width, height);

    // Connection lines between nearby particles (very subtle)
    const CONNECTION_DIST = 80;
    for (let i = 0; i < particles.length; i++) {
      const pi = particles[i];
      // Only check relatively bright/large particles for connections
      if (pi.alpha < 0.25) continue;
      for (let j = i + 1; j < particles.length; j++) {
        const pj = particles[j];
        if (pj.alpha < 0.25) continue;
        const dx = pi.x - pj.x;
        const dy = pi.y - pj.y;
        const d = dx * dx + dy * dy;
        if (d < CONNECTION_DIST * CONNECTION_DIST) {
          const alpha = (1 - Math.sqrt(d) / CONNECTION_DIST) * 0.06;
          pCtx.beginPath();
          pCtx.moveTo(pi.x, pi.y);
          pCtx.lineTo(pj.x, pj.y);
          pCtx.strokeStyle = `rgba(180, 195, 210, ${alpha})`;
          pCtx.lineWidth = 0.5;
          pCtx.stroke();
        }
      }
    }

    for (const p of particles) {
      p.update(time);
      p.draw(pCtx);
    }
  }


  /* ============================
     INTERACTION HANDLERS
     ============================ */
  function onMouseMove(e) {
    const rect = container.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    mouse.vx = (nx - mouse.x) * 0.5;
    mouse.vy = (ny - mouse.y) * 0.5;
    mouse.speed = Math.sqrt(mouse.vx * mouse.vx + mouse.vy * mouse.vy);
    mouse.px = mouse.x;
    mouse.py = mouse.y;
    mouse.x = nx;
    mouse.y = ny;
  }

  function onMouseClick(e) {
    const rect = container.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    // Add shockwave ripple
    ripples.push({
      x: nx,
      y: ny,
      radius: 0,
      strength: 1.0,
      speed: 0.8,
      born: performance.now(),
    });

    // Burst particles away from click
    const cx = nx * width;
    const cy = ny * height;
    for (const p of particles) {
      const dx = p.x - cx;
      const dy = p.y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 200) {
        const force = (1 - dist / 200) * 8;
        p.vx += (dx / dist) * force;
        p.vy += (dy / dist) * force;
        p.alpha = Math.min(p.alpha + 0.3, 0.9);
      }
    }
  }

  function onTouchMove(e) {
    if (e.touches.length > 0) {
      const touch = e.touches[0];
      onMouseMove({ clientX: touch.clientX, clientY: touch.clientY });
    }
  }

  function onTouchStart(e) {
    if (e.touches.length > 0) {
      const touch = e.touches[0];
      onMouseClick({ clientX: touch.clientX, clientY: touch.clientY });
    }
  }


  /* ============================
     RIPPLE PHYSICS
     ============================ */
  function updateRipples() {
    const now = performance.now();
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      const age = (now - r.born) / 1000;
      r.radius = age * r.speed;
      r.strength = Math.max(0, 1.0 - age * 0.8);
      if (r.strength <= 0.01) {
        ripples.splice(i, 1);
      }
    }
  }


  /* ============================
     MOUSE EASING (smooth decay)
     ============================ */
  function easeMouse() {
    mouse.speed *= 0.92; // smooth decay
    mouse.vx *= 0.92;
    mouse.vy *= 0.92;
  }


  /* ============================
     MAIN LOOP
     ============================ */
  function animate(time) {
    if (!isVisible) {
      animationId = requestAnimationFrame(animate);
      return;
    }

    easeMouse();
    updateRipples();
    renderGL(time);
    renderParticles(time);

    animationId = requestAnimationFrame(animate);
  }


  /* ============================
     RESIZE
     ============================ */
  function onResize() {
    width = container.offsetWidth;
    height = container.offsetHeight;
    dpr = Math.min(window.devicePixelRatio, 2);
    resizeGL();
    resizeParticles();

    // Re-scatter particles that are out of bounds
    for (const p of particles) {
      if (p.x > width || p.y > height) {
        p.x = Math.random() * width;
        p.y = Math.random() * height;
      }
    }
  }


  /* ============================
     VISIBILITY (IntersectionObserver)
     ============================ */
  function initVisibility() {
    const zone = document.getElementById('immersiveZone') || container;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        isVisible = entry.isIntersecting;
      });
    }, { threshold: 0.02 });
    observer.observe(zone);
  }


  /* ============================
     CTA HOVER — Snap Particles to Shape
     ============================ */
  function initCTAHover() {
    const zone = document.getElementById('immersiveZone') || container;
    const ctas = zone.querySelectorAll('.btn, .service-card__link, .work-card__tags span');
    ctas.forEach(cta => {
      cta.addEventListener('mouseenter', () => {
        const rect = cta.getBoundingClientRect();
        const containerRect = container.getBoundingClientRect();
        const localX = rect.left - containerRect.left;
        const localY = rect.top - containerRect.top;

        // Generate outline points for this CTA
        const points = [];
        const perimeter = 2 * (rect.width + rect.height);
        const numPoints = Math.floor(perimeter / 4);
        for (let i = 0; i < numPoints; i++) {
          const t = i / numPoints;
          const p_along = t * perimeter;
          let px, py;
          if (p_along < rect.width) {
            px = localX + p_along;
            py = localY;
          } else if (p_along < rect.width + rect.height) {
            px = localX + rect.width;
            py = localY + (p_along - rect.width);
          } else if (p_along < 2 * rect.width + rect.height) {
            px = localX + rect.width - (p_along - rect.width - rect.height);
            py = localY + rect.height;
          } else {
            px = localX;
            py = localY + rect.height - (p_along - 2 * rect.width - rect.height);
          }
          points.push({ x: px, y: py });
        }

        // Attract nearest N particles to these points
        const nearest = particles
          .map((p, idx) => {
            const dx = p.x - (localX + rect.width / 2);
            const dy = p.y - (localY + rect.height / 2);
            return { idx, dist: Math.sqrt(dx * dx + dy * dy) };
          })
          .sort((a, b) => a.dist - b.dist)
          .slice(0, points.length);

        nearest.forEach((n, i) => {
          const p = particles[n.idx];
          const target = points[i];
          // Strong attraction to shape point
          p._snapTarget = target;
          p._snapping = true;
        });
      });

      cta.addEventListener('mouseleave', () => {
        // Release all snapping particles
        for (const p of particles) {
          p._snapping = false;
          p._snapTarget = null;
        }
      });
    });
  }

  // Extend particle update to handle snapping
  const originalUpdate = Particle.prototype.update;
  Particle.prototype.update = function(time) {
    if (this._snapping && this._snapTarget) {
      const dx = this._snapTarget.x - this.x;
      const dy = this._snapTarget.y - this.y;
      // Smooth eased attraction (cubic-bezier style)
      this.vx += dx * 0.06;
      this.vy += dy * 0.06;
      this.vx *= 0.88;
      this.vy *= 0.88;
      this.x += this.vx;
      this.y += this.vy;
      this.alpha = Math.min(this.alpha + 0.02, 0.8);

      // Trail
      if (this.trail.length >= this.maxTrail) this.trail.shift();
      this.trail.push({ x: this.x, y: this.y, a: this.alpha * 0.3 });
      return;
    }
    originalUpdate.call(this, time);
  };


  /* ============================
     INIT
     ============================ */
  function init() {
    const glOk = initGL();
    initParticles();
    initVisibility();
    initCTAHover();

    // Events
    container.addEventListener('mousemove', onMouseMove, { passive: true });
    container.addEventListener('click', onMouseClick);
    container.addEventListener('touchmove', onTouchMove, { passive: true });
    container.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('resize', onResize);

    // Start
    isVisible = true;
    animate(performance.now());
  }

  // Wait for DOM
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

/* Carrusel 3D (coverflow) · GSAP core. Sin plugins. Solo anima transform y opacity.
   No hace falta editarlo para cambiar fotos o textos: eso se hace en index.html.
   Ajustes: data-autoplay="ms" en la <section> (0 = sin autoplay). Parámetros del efecto: ver POSES. */
(() => {
  const root = document.querySelector('[data-carrusel-3d]');
  if (!root || !window.gsap) return;

  const $ = (s, c = root) => c.querySelector(s);
  const stage = $('[data-cov-stage]');
  const track = $('[data-cov-track]');
  const panels = [...track.children];
  const tilts = panels.map((p) => $('[data-cov-tilt]', p));
  const veils = panels.map((p) => $('[data-cov-veil]', p));
  const texts = panels.map((p) => [...p.querySelectorAll('[data-cov-txt]')]);
  const titles = panels.map((p) => ($('h3', p)?.textContent || '').trim());
  const prevBtn = $('[data-cov-prev]');
  const nextBtn = $('[data-cov-next]');
  const toggleBtn = $('[data-cov-toggle]');
  const bar = $('[data-cov-bar]');
  const live = $('[data-cov-live]');
  const bgBox = $('[data-cov-bg]');
  const bgImgs = [...root.querySelectorAll('[data-cov-bgimg]')];
  const useBg = root.dataset.fondo === 'on' && bgBox && bgImgs.length === 2;
  if (bgBox && !useBg) bgBox.hidden = true;
  const n = panels.length;
  const autoMs = Number(root.dataset.autoplay) || 0;
  if (n < 9) console.warn('Carrusel 3D: se necesitan 9 tarjetas o más; con menos el giro puede parpadear.');

  // Pose según la distancia c (0 = centro, 1, 2 = laterales, 3 = oculta) a la tarjeta central.
  const POSES = {
    scale: [1.14, 1, 0.88, 0.8, 0.76],  // la central es mayor que las demás
    z:     [0, 1, 1.6, 2.0, 2.4],       // × profundidad
    angle: [0, 34, 46, 54, 66],        // grados de giro en Y (la 5.ª es la pose oculta: giran hacia dentro al salir)
    veil:  [0, 0.38, 0.62, 0.74, 0.8] // oscurecimiento
  };
  const PERSPECTIVE = 1400; // px; se aplica a la pista y se usa para calcular la separación
  const GAP = 0.065;        // hueco entre tarjetas contiguas (× ancho de tarjeta), igual para todas
  const DUR = 0.9;
  const TILT_SIDE = 22; // grados máximos de giro hacia los lados (eje vertical) según el ratón; 0 = sin giro
  const TILT_UPDOWN = 8; // grados máximos arriba/abajo; 0 = sin giro
  const EASE = 'power3.inOut';

  let active = 0;
  let userPlay = autoMs > 0;
  let inView = true;
  let docHidden = document.hidden;
  let hold = false;
  let ptr = null; // posición del ratón normalizada (-1..1) sobre el escenario, o null
  const state = new Map(); // offset actual de cada tarjeta

  // Un solo gsap.matchMedia con condiciones (reglas de GSAP de Ernesto)
  const mm = gsap.matchMedia();
  mm.add(
    {
      // Mantener estos cortes igual que los de css/styles.css (--pw por tamaño de pantalla)
      isMobile: '(max-width: 699px)', // 1 tarjeta
      isTablet: '(min-width: 700px) and (max-width: 1099px)', // 3 tarjetas
      isDesktop: '(min-width: 1100px) and (max-width: 1920px)', // 5 tarjetas
      isWide: '(min-width: 1921px)', // 7 tarjetas
      reduceMotion: '(prefers-reduced-motion: reduce)'
    },
    (ctx) => {
      const { isMobile, isTablet, isWide, reduceMotion } = ctx.conditions;
      const ac = new AbortController();
      const { signal } = ac;
      const visible = isMobile ? 0 : isTablet ? 1 : isWide ? 3 : 2; // tarjetas a cada lado de la central
      track.style.perspective = PERSPECTIVE + 'px';
      let m = { xs: [0, 0, 0, 0, 0], depth: 0 };

      // Posiciones X que dejan el MISMO hueco (GAP) entre los bordes proyectados de todas las tarjetas contiguas
      const measure = () => {
        const pw = panels[0].offsetWidth;
        const f = PERSPECTIVE;
        const depth = pw * 0.3;
        const gap = pw * GAP;
        const xs = [0];
        let prevOut = (pw * POSES.scale[0]) / 2; // borde exterior (proyectado) de la tarjeta anterior
        for (let c = 1; c <= 4; c++) {
          const h = (pw * POSES.scale[c]) / 2;
          const th = (POSES.angle[c] * Math.PI) / 180;
          const zc = -POSES.z[c] * depth;
          const xIn = prevOut + gap;
          const xc = (xIn * (f - zc + h * Math.sin(th))) / f + h * Math.cos(th);
          xs.push(xc);
          prevOut = ((xc + h * Math.cos(th)) * f) / (f - zc - h * Math.sin(th));
        }
        m = { xs, depth };
      };
      const offsetOf = (i, a) => {
        let o = (((i - a) % n) + n) % n;
        if (o > n / 2) o -= n;
        return o;
      };
      const pose = (o) => {
        const s = Math.sign(o);
        const a = Math.abs(o);
        const hidden = a > visible;
        const c = hidden ? 4 : a;
        // Las tarjetas que salen (o entran) lo hacen hacia dentro, girando y desvaneciéndose bajo la vecina,
        // y reaparecen por el otro lado: sin cruzar por detrás de todo el carrusel.
        const x = hidden ? (visible > 0 ? m.xs[visible] - (m.xs[visible] - m.xs[visible - 1]) * 0.55 : m.xs[1]) : m.xs[c];
        return {
          x: s * x,
          z: -POSES.z[c] * m.depth,
          scale: POSES.scale[c],
          rotationY: -s * POSES.angle[c],
          autoAlpha: hidden ? 0 : 1
        };
      };

      // Inclinación con el ratón: solo la tarjeta activa, solo con ratón, sin reduce-motion ni móvil
      const tiltOn = !isMobile && !reduceMotion && (TILT_SIDE > 0 || TILT_UPDOWN > 0);
      const qx = tilts.map((t) => gsap.quickTo(t, 'rotationX', { duration: 0.7, ease: 'power3' }));
      const qy = tilts.map((t) => gsap.quickTo(t, 'rotationY', { duration: 0.7, ease: 'power3' }));
      if (tiltOn) gsap.set(tilts, { transformPerspective: 900 });
      function applyTilt() {
        if (!tiltOn) return;
        tilts.forEach((_, i) => {
          const on = i === active && ptr;
          qy[i](on ? ptr.x * TILT_SIDE : 0);
          qx[i](on ? -ptr.y * TILT_UPDOWN : 0);
        });
      }
      if (tiltOn) {
        stage.addEventListener('pointermove', (e) => {
          if (e.pointerType !== 'mouse') return;
          const r = stage.getBoundingClientRect();
          ptr = { x: gsap.utils.clamp(-1, 1, (e.clientX - (r.left + r.width / 2)) / (r.width * 0.4)), y: gsap.utils.clamp(-1, 1, ((e.clientY - r.top) / r.height) * 2 - 1) };
          applyTilt();
        }, { signal });
        stage.addEventListener('pointerleave', () => { ptr = null; applyTilt(); }, { signal });
      }

      // Flechas en el borde exterior del carrusel: justo fuera de las tarjetas exteriores visibles
      // (si no hay sitio fuera, se quedan a 8 px del borde de la pantalla)
      function placeArrows() {
        const at = (o) => panels.find((p) => state.get(p) === o);
        const l = at(-visible);
        const r = at(visible);
        if (!l || !r) return;
        const sr = stage.getBoundingClientRect();
        const lr = l.getBoundingClientRect();
        const rr = r.getBoundingClientRect();
        const w = prevBtn.offsetWidth;
        const left = Math.max(lr.left - sr.left - w - 10, 8 - sr.left);
        const right = Math.max(sr.right - rr.right - w - 10, 8 - (document.documentElement.clientWidth - sr.right));
        prevBtn.style.left = left + 'px';
        nextBtn.style.right = right + 'px';
      }

      function render(instant) {
        const dur = instant || reduceMotion ? 0 : DUR;
        panels.forEach((p, i) => {
          const o = offsetOf(i, active);
          const prev = state.get(p);
          const a = Math.abs(o);
          const target = pose(o);
          const jump = instant || prev === undefined || (Math.abs(prev) > visible && a > visible);
          gsap.set(p, { zIndex: 10 - Math.min(a, 9), xPercent: -50, yPercent: -50 });
          if (jump || dur === 0) gsap.set(p, target);
          else gsap.to(p, { ...target, duration: dur, ease: EASE, overwrite: true });
          const veilTo = { opacity: POSES.veil[a > visible ? 4 : a] };
          const txtTo = { autoAlpha: o === 0 ? 1 : 0 };
          if (jump || dur === 0) {
            gsap.set(veils[i], veilTo);
            gsap.set(texts[i], txtTo);
          } else {
            gsap.to(veils[i], { ...veilTo, duration: dur * 0.8, ease: 'power2.out', overwrite: true });
            gsap.to(texts[i], { ...txtTo, duration: o === 0 ? 0.5 : 0.25, delay: o === 0 ? dur * 0.45 : 0, ease: 'power2.out', overwrite: true });
          }
          state.set(p, o);
          p.classList.toggle('is-active', o === 0);
          p.setAttribute('aria-hidden', a <= visible ? 'false' : 'true');
        });
        applyTilt();
      }

      // Fondo opcional: cada tarjeta puede llevar data-bg; al cambiar la central, el fondo nuevo entra con un
      // pequeño desplazamiento hacia la izquierda (hacia la derecha si se retrocede) mientras se funde con el anterior.
      const BG_SHIFT = 2.2; // % del ancho de la imagen: movimiento suave, no un desplazamiento fuerte
      let bgFront = 0; // índice de la capa visible
      let bgSrc = '';
      function setBg(i, dir, instant) {
        if (!useBg) return;
        const src = panels[i].dataset.bg || '';
        if (src === bgSrc) return;
        bgSrc = src;
        const dur = instant || reduceMotion ? 0 : 1.1;
        const front = bgImgs[bgFront];
        const back = bgImgs[1 - bgFront];
        if (!src) {
          gsap.to(front, { autoAlpha: 0, duration: dur, overwrite: true });
          return;
        }
        let done = false;
        const show = () => {
          if (done || src !== bgSrc) return; // ya mostrado, o ya se pidió otro fondo
          done = true;
          gsap.set(back, { zIndex: 2 });
          gsap.set(front, { zIndex: 1 });
          gsap.fromTo(back, { xPercent: dur ? dir * BG_SHIFT : 0 }, { xPercent: 0, duration: dur, ease: 'power2.out', overwrite: true });
          gsap.to(back, { autoAlpha: 1, duration: dur * 0.8, ease: 'power2.inOut' });
          if (front.getAttribute('src')) {
            gsap.to(front, { xPercent: dur ? -dir * BG_SHIFT : 0, duration: dur, ease: 'power2.out', overwrite: true });
            gsap.to(front, { autoAlpha: 0, duration: dur * 0.8, ease: 'power2.inOut' });
          }
          bgFront = 1 - bgFront;
        };
        back.onload = show;
        back.onerror = () => { bgSrc = ''; };
        back.src = src;
        if (back.complete && back.naturalWidth) show();
        // precarga de los fondos vecinos (solo 2 peticiones)
        [i - 1, i + 1].forEach((j) => { const nb = panels[((j % n) + n) % n].dataset.bg; if (nb) new Image().src = nb; });
      }

      // Barra de progreso = temporizador del autoplay
      const prog = autoMs
        ? gsap.fromTo(bar, { scaleX: 0 }, { scaleX: 1, duration: autoMs / 1000, ease: 'none', paused: true, onComplete: () => goTo(active + 1) })
        : null;
      const running = () => autoMs > 0 && !reduceMotion && userPlay && inView && !docHidden && !hold;
      const sync = () => {
        if (!prog) return;
        if (running()) prog.play();
        else prog.pause();
      };

      function goTo(i, announce) {
        const next = ((i % n) + n) % n;
        const dir = offsetOf(next, active) >= 0 ? 1 : -1; // 1 = avanza (el fondo se mueve a la izquierda)
        active = next;
        render(false);
        setBg(active, dir, false);
        if (announce) live.textContent = `${titles[active] || 'Tarjeta ' + (active + 1)}, ${active + 1} de ${n}`;
        if (prog) { prog.restart(); sync(); }
      }

      prevBtn.addEventListener('click', () => goTo(active - 1, true), { signal });
      nextBtn.addEventListener('click', () => goTo(active + 1, true), { signal });
      toggleBtn.hidden = !autoMs || reduceMotion;
      toggleBtn.addEventListener('click', () => {
        userPlay = !userPlay;
        toggleBtn.setAttribute('aria-pressed', String(!userPlay));
        toggleBtn.textContent = userPlay ? 'Pausar reproducción automática' : 'Reanudar reproducción automática';
        sync();
      }, { signal });

      // Teclado
      stage.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') { e.preventDefault(); goTo(active + 1, true); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(active - 1, true); }
      }, { signal });

      // Deslizar con el dedo o el ratón + clic en tarjetas laterales
      let sx = null;
      let swiped = false;
      track.addEventListener('pointerdown', (e) => { sx = e.clientX; swiped = false; }, { signal });
      track.addEventListener('pointerup', (e) => {
        if (sx === null) return;
        const dx = e.clientX - sx;
        sx = null;
        if (Math.abs(dx) > 45) { swiped = true; goTo(active + (dx < 0 ? 1 : -1), true); }
      }, { signal });
      track.addEventListener('pointercancel', () => { sx = null; }, { signal });
      panels.forEach((p, i) => p.addEventListener('click', () => {
        if (swiped || state.get(p) === 0 || Math.abs(state.get(p)) > visible) return;
        goTo(i, true);
      }, { signal }));

      // Pausas del autoplay: ratón encima, foco de teclado, pestaña oculta, fuera de pantalla
      root.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { hold = true; sync(); } }, { signal });
      root.addEventListener('pointerleave', () => { hold = false; sync(); }, { signal });
      root.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) { hold = true; sync(); } }, { signal });
      root.addEventListener('focusout', () => { hold = false; sync(); }, { signal });
      document.addEventListener('visibilitychange', () => { docHidden = document.hidden; sync(); }, { signal });
      const io = new IntersectionObserver(([en]) => { inView = en.isIntersecting; sync(); }, { threshold: 0.25 });
      io.observe(root);

      // Recolocar al cambiar el tamaño
      const ro = new ResizeObserver(() => { measure(); render(true); placeArrows(); });
      ro.observe(stage);
      measure();
      render(true);
      placeArrows();
      setBg(active, 1, true);

      sync();

      return () => { ac.abort(); io.disconnect(); ro.disconnect(); prog?.kill(); };
    }
  );
})();

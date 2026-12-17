const nav = document.getElementById('nav'),
  toggle = document.querySelector('.menu-toggle');
const selected = !document.body.classList.contains('home-page');
const sticky = document.querySelector('.bar');
const mobile = matchMedia('(max-width:760px)');
const terms = document.querySelector('.terms-column');
if (terms) {
  const heading = terms.querySelector('h2'),
    list = terms.querySelector('dl');
  const button = document.createElement('button');
  button.textContent = heading.textContent;
  list.id = 'terms-list';
  button.setAttribute('aria-controls', list.id);
  heading.replaceChildren(button);
  let open = false;
  function sync() {
    list.hidden = mobile.matches && !open;
    button.disabled = !mobile.matches;
    button.setAttribute('aria-expanded', String(!list.hidden));
  }
  button.onclick = () => {
    open = !open;
    sync();
  };
  mobile.addEventListener('change', sync);
  sync();
}
function closeMenu() {
  nav.classList.remove('open');
  toggle.setAttribute('aria-expanded', 'false');
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav.classList.contains('open')) {
    closeMenu();
    toggle.focus();
  }
});
document.addEventListener('click', (e) => {
  if (!e.target.closest('.menu-toggle,#nav')) closeMenu();
});
document.addEventListener('focusin', (e) => {
  if (!e.target.closest('.menu-toggle,#nav,.bar .quick-contacts')) closeMenu();
});
if (selected) {
  const anchor = document.querySelector('.estimate-page')
    ? 'cost'
    : location.pathname.includes('/products/')
      ? 'solutions'
      : null;
  const active = anchor && nav.querySelector('a[href$="#' + anchor + '"]');
  if (active) {
    active.classList.add('active');
    active.setAttribute('aria-current', 'location');
  }
}
toggle.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  toggle.setAttribute('aria-expanded', String(open));
});
const navLinks = [...nav.querySelectorAll('a')];
navLinks.forEach((a) =>
  a.addEventListener('click', () => {
    nav.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
  }),
);
const sections = selected ? [] : navLinks.map((a) => document.querySelector(a.getAttribute('href')));
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let pending = false;
const driftMedia = matchMedia(
  '(min-width:761px) and (hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)',
);
const layers = [...document.querySelectorAll('.metal-drift')].map((node) => ({
  node,
  anchor: node.parentElement,
  direction: Number(node.dataset.direction),
}));

// One continuous curve. Its endpoints follow the two sections, even when text reflows.
function bridge(hero, tasks) {
  const layer = document.createElement('div');
  layer.className = 'bridge';
  layer.setAttribute('aria-hidden', 'true');
  hero.parentElement.prepend(layer);
  layers.push({ node: layer, anchor: hero, direction: -1 });
  const ns = 'http://www.w3.org/2000/svg';
  function el(name, attrs = {}, parent) {
    const e = document.createElementNS(ns, name);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (parent) parent.append(e);
    return e;
  }
  function draw() {
    const w = hero.offsetWidth,
      h = hero.offsetHeight + tasks.offsetHeight;
    if (!w || !h) return;
    layer.style.height = h + 'px';
    layer.style.top = hero.offsetTop + 'px';
    layer.replaceChildren();
    const svg = el('svg', { viewBox: `0 0 ${w} ${h}`, focusable: false }, layer);
    const defs = el('defs', {}, svg);
    const pt = (x, y) => [x * w, y];
    const start = hero.offsetHeight,
      end = start + tasks.offsetHeight * 0.72;
    const segments = [
      [pt(0.026, start * 0.075), pt(0.1, start * 0.18), pt(0.105, start * 0.47), pt(0.13, start * 0.67)],
      [
        pt(0.13, start * 0.67),
        pt(0.155, start * 0.88),
        pt(0.25, start + tasks.offsetHeight * 0.12),
        pt(0.245, end),
      ],
    ];
    const width = mobile.matches ? 17 : Math.min(66, w * 0.045);
    const coords = [];
    for (let i = 0; i < segments.length; i++) {
      const [a, b, c, d] = segments[i];
      for (let j = i ? 1 : 0; j <= 60; j++) {
        const t = j / 60,
          q = 1 - t;
        coords.push([
          q * q * q * a[0] + 3 * q * q * t * b[0] + 3 * q * t * t * c[0] + t * t * t * d[0],
          q * q * q * a[1] + 3 * q * q * t * b[1] + 3 * q * t * t * c[1] + t * t * t * d[1],
        ]);
      }
    }
    const a = coords[0],
      b = coords.at(-1),
      id = 'hero-left';
    const grad = el(
      'linearGradient',
      { id: id + '-metal', gradientUnits: 'userSpaceOnUse', x1: a[0], y1: a[1], x2: b[0], y2: b[1] },
      defs,
    );
    for (const [offset, color, alpha] of [
      [0, '#0c333a', 0],
      [0.13, '#176974', 0.55],
      [0.29, '#52b4b8', 0.8],
      [0.44, '#b9eeee', 0.95],
      [0.5, '#72d0d1', 0.88],
      [0.67, '#22747c', 0.85],
      [0.85, '#0e444c', 0.65],
      [1, '#70c8cb', 0],
    ])
      el('stop', { offset, 'stop-color': color, 'stop-opacity': alpha }, grad);
    const edge = el(
      'linearGradient',
      { id: id + '-edge', gradientUnits: 'userSpaceOnUse', x1: a[0], y1: a[1], x2: b[0], y2: b[1] },
      defs,
    );
    for (const [offset, color, alpha] of [
      [0, '#d98245', 0],
      [0.25, '#c27a49', 0.7],
      [0.48, '#ffe0bd', 0.9],
      [0.7, '#ae6638', 0.75],
      [1, '#d98245', 0],
    ])
      el('stop', { offset, 'stop-color': color, 'stop-opacity': alpha }, edge);
    const left = [],
      right = [];
    for (let i = 0; i < coords.length; i++) {
      const p = coords[i],
        q = coords[Math.max(0, i - 1)],
        r = coords[Math.min(coords.length - 1, i + 1)],
        dx = r[0] - q[0],
        dy = r[1] - q[1],
        length = Math.hypot(dx, dy) || 1,
        t = i / (coords.length - 1),
        th = width * (0.13 + 0.87 * Math.pow(Math.sin(Math.PI * t), 0.75)) * (0.84 + 0.16 * Math.cos(t * 7));
      left.push([p[0] - ((dy / length) * th) / 2, p[1] + ((dx / length) * th) / 2]);
      right.push([p[0] + ((dy / length) * th) / 2, p[1] - ((dx / length) * th) / 2]);
    }
    const path = (ps) =>
      ps.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(2) + ' ' + p[1].toFixed(2)).join(' ');
    const group = el('g', { opacity: 0.46 }, svg);
    el(
      'path',
      {
        d: path(left) + ' ' + path(right.slice().reverse()).replace(/^M/, 'L') + ' Z',
        fill: `url(#${id}-metal)`,
      },
      group,
    );
    el(
      'path',
      {
        d: path(left),
        fill: 'none',
        stroke: `url(#${id}-edge)`,
        'stroke-width': mobile.matches ? 0.8 : 1.55,
      },
      group,
    );
    el(
      'path',
      { d: path(right), fill: 'none', stroke: `url(#${id}-edge)`, 'stroke-width': 0.55, opacity: 0.35 },
      group,
    );
  }
  const resize = new ResizeObserver(draw);
  resize.observe(hero);
  resize.observe(tasks);
}
if (!selected) bridge(document.querySelector('#top'), document.querySelector('#tasks'));

function positionMetal() {
  const enabled = driftMedia.matches;
  for (const { node, anchor, direction } of layers) {
    const rect = anchor.getBoundingClientRect();
    const off = innerHeight / 2 - rect.top - rect.height / 2;
    const y = enabled ? Math.max(-39.1, Math.min(39.1, off * 0.08625)) : 0;
    const x = enabled ? Math.max(-52.9, Math.min(52.9, off * 0.10925)) * direction : 0;
    node.style.setProperty('--my', y + 'px');
    node.style.setProperty('--mx', x + 'px');
  }
}
driftMedia.addEventListener('change', positionMetal);

function highlight() {
  const maxScroll = Math.max(0, document.documentElement.scrollHeight - innerHeight);
  document.querySelector('.scroll-fill').style.transform =
    'scaleX(' + (maxScroll > 0 ? Math.max(0, Math.min(1, scrollY / maxScroll)) : 0) + ')';
  if (!selected) {
    const y = window.scrollY + sticky.offsetHeight + 55;
    let i = -1;
    sections.forEach((s, j) => {
      if (s && s.getBoundingClientRect().top + window.scrollY <= y) i = j;
    });
    if (window.scrollY + innerHeight >= document.documentElement.scrollHeight - 4) i = sections.length - 1;
    navLinks.forEach((a, j) => {
      a.classList.toggle('active', i === j);
      if (i === j) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
  }
  positionMetal();
  pending = false;
}
addEventListener(
  'scroll',
  () => {
    if (!pending) {
      pending = true;
      requestAnimationFrame(highlight);
    }
  },
  { passive: true },
);
addEventListener('resize', highlight);
highlight();

new ResizeObserver(highlight).observe(document.body);
const toast = document.getElementById('notice');
let timer;
document.addEventListener('click', async (e) => {
  const button = e.target.closest('.copy-email');
  if (!button) return;
  const email = document.body.dataset.email;
  clearTimeout(timer);
  try {
    await navigator.clipboard.writeText(email);
    toast.textContent = 'Почта скопирована: ' + email;
    toast.hidden = false;
    timer = setTimeout(() => (toast.hidden = true), 2600);
  } catch {
    const input = document.createElement('input');
    input.value = email;
    input.readOnly = true;
    input.setAttribute('aria-label', 'Электронная почта');
    const close = document.createElement('button');
    close.textContent = 'Закрыть';
    close.onclick = () => {
      toast.hidden = true;
      (button.offsetWidth ? button : toggle).focus();
    };
    toast.replaceChildren('Скопируйте вручную', input, close);
    toast.hidden = false;
    input.focus();
    input.select();
  }
});
if (!motion.matches && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('arrived');
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.12 },
  );
  document.querySelectorAll('main .section > .wrap').forEach((el) => observer.observe(el));
}

// v9: pointer-responsive motion only, no ambient wobble.
const floatMedia = matchMedia(
  '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
);
const startPanel = document.querySelector('.home-page aside.start');
if (startPanel) {
  const glowMedia = matchMedia('(min-width: 761px) and ' + floatMedia.media);
  const hide = () => startPanel.classList.remove('has-glow');
  const follow = (event) => {
    if (!glowMedia.matches || event.pointerType !== 'mouse') return hide();
    const rect = startPanel.getBoundingClientRect();
    startPanel.style.setProperty('--shine-x', event.clientX - rect.left - startPanel.clientLeft + 'px');
    startPanel.style.setProperty('--shine-y', event.clientY - rect.top - startPanel.clientTop + 'px');
    startPanel.classList.add('has-glow');
  };
  startPanel.addEventListener('pointerenter', follow);
  startPanel.addEventListener('pointermove', follow);
  startPanel.addEventListener('pointerleave', hide);
  startPanel.addEventListener('pointercancel', hide);
  glowMedia.addEventListener('change', hide);
  window.addEventListener('blur', hide);
}
for (const card of document.querySelectorAll('.calc-visual')) {
  let bounds = null;
  const reset = () => {
    bounds = null;
    card.classList.remove('is-floating');
    for (const name of ['--rx', '--ry', '--shine-x', '--shine-y']) card.style.removeProperty(name);
  };
  card.addEventListener('pointerenter', (e) => {
    if (!floatMedia.matches || e.pointerType === 'touch') return;
    bounds = card.getBoundingClientRect();
    card.classList.add('is-floating');
  });
  card.addEventListener('pointermove', (e) => {
    if (!bounds || !floatMedia.matches) return;
    const x = Math.max(0, Math.min(1, (e.clientX - bounds.left) / bounds.width)),
      y = Math.max(0, Math.min(1, (e.clientY - bounds.top) / bounds.height));
    card.style.setProperty('--rx', ((0.5 - y) * 7).toFixed(2) + 'deg');
    card.style.setProperty('--ry', ((x - 0.5) * 8).toFixed(2) + 'deg');
    card.style.setProperty('--shine-x', (x * 100).toFixed(1) + '%');
    card.style.setProperty('--shine-y', (y * 100).toFixed(1) + '%');
  });
  card.addEventListener('pointerleave', reset);
  card.addEventListener('pointercancel', reset);
  floatMedia.addEventListener('change', reset);
}
motion.addEventListener('change', highlight);
function initContactStatus() {
  const status = document.querySelector('[data-contact-status]');
  if (!status) return;
  const { opens, closes, timeZone, replyMinutes } = status.dataset;
  const clock = new Intl.DateTimeFormat('ru-RU', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

  function update() {
    const time = clock.format(new Date());
    const reply =
      time >= closes
        ? `Ответим завтра после ${opens} МСК`
        : time < opens
          ? `Ответим сегодня после ${opens} МСК`
          : `Ответим в течение ${replyMinutes} минут`;
    if (status.textContent !== reply) status.textContent = reply;
  }

  update();
  window.setInterval(update, 30_000);
}

initContactStatus();

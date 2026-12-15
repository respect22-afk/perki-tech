function initNavigation() {
  const navigation = document.getElementById('primary-nav');
  if (!navigation) return;
  const header = navigation.closest('.topbar');

  function measureHeader() {
    const height = header.getBoundingClientRect().height + parseFloat(getComputedStyle(header).top);
    document.documentElement.style.setProperty('--topbar-scroll-padding', Math.ceil(height) + 'px');
  }

  measureHeader();

  // An initial fragment can be positioned before the sticky header has its final height.
  const initialHash = location.hash;
  if (initialHash) {
    window.addEventListener('load', () => requestAnimationFrame(() => {
      if (location.hash !== initialHash) return;
      let id;
      try { id = decodeURIComponent(initialHash.slice(1)); } catch { return; }
      const target = document.getElementById(id);
      if (!target || header.contains(target)) return;
      measureHeader();
      const top = target.getBoundingClientRect().top;
      const bottom = header.getBoundingClientRect().bottom;
      if (top >= -1 && top < bottom) {
        window.scrollBy({ top: top - Math.ceil(bottom) - 8, behavior: 'instant' });
      }
    }), { once: true });
  }
  new ResizeObserver(measureHeader).observe(header);
  header.addEventListener('focusin', measureHeader);
  header.addEventListener('focusout', () => requestAnimationFrame(measureHeader));

  const pagePath = (path) => path.replace(/\/index\.html$/, '/');
  const anchors = new Map();
  for (const link of navigation.querySelectorAll('a[href]')) {
    if (link.hash && pagePath(link.pathname) === pagePath(location.pathname)) {
      anchors.set(link.hash.slice(1), link);
    }
  }
  const sections = [...document.querySelectorAll('main section[id]')].filter(section => anchors.has(section.id));
  if (!sections.length) return;

  const defaultLink = navigation.querySelector('[aria-current]');
  const defaultType = defaultLink?.getAttribute('aria-current');
  let current = defaultLink;
  let frame = 0;

  function updateCurrent() {
    frame = 0;
    const boundary = header.getBoundingClientRect().bottom + 24;
    const atBottom = window.scrollY > 0 && Math.ceil(window.scrollY + document.documentElement.clientHeight) >= document.documentElement.scrollHeight;
    const section = atBottom ? sections.at(-1) : sections.findLast(item => item.getBoundingClientRect().top <= boundary);
    const next = section ? anchors.get(section.id) : defaultLink;
    if (next === current) return;
    current?.removeAttribute('aria-current');
    next?.setAttribute('aria-current', section ? 'location' : defaultType);
    current = next;
  }

  function scheduleUpdate() {
    if (!frame) frame = requestAnimationFrame(updateCurrent);
  }

  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate);
  window.addEventListener('hashchange', scheduleUpdate);
  window.addEventListener('pageshow', scheduleUpdate);
  scheduleUpdate();
}

function initCalculator() {
  const calculator = document.querySelector('[data-calculator]');
  if (!calculator) return;

  const operations = calculator.querySelector('#ops');
  const minutes = calculator.querySelector('#mins');
  const operationsValue = calculator.querySelector('#opsOut');
  const minutesValue = calculator.querySelector('#minsOut');
  const hours = calculator.querySelector('#hours');

  function update() {
    operationsValue.value = operations.value;
    minutesValue.value = minutes.value;
    hours.value = Math.round(operations.valueAsNumber * minutes.valueAsNumber * 4 / 60);
  }

  calculator.addEventListener('input', update);
  update();
}

function initContactStatus() {
  const status = document.querySelector('[data-contact-status]');
  if (!status) return;
  const { opens, closes, timeZone, replyMinutes } = status.dataset;
  const clock = new Intl.DateTimeFormat('ru-RU', {
    timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });

  function update() {
    const time = clock.format(new Date());
    const reply = time >= closes
      ? `Ответим завтра после ${opens} МСК.`
      : time < opens
        ? `Ответим сегодня после ${opens} МСК.`
        : `Ответим в течение ${replyMinutes} минут.`;
    if (status.textContent !== reply) status.textContent = reply;
  }

  update();
  window.setInterval(update, 30_000);
}

function initCaseDemo() {
  const demo = document.querySelector('[data-case-demo]');
  if (!demo) return;

  function openFromHash() {
    if (location.hash === '#demo') demo.open = true;
  }

  for (const link of document.querySelectorAll('a[href="#demo"]')) {
    link.addEventListener('click', () => { demo.open = true; });
  }
  window.addEventListener('hashchange', openFromHash);
  openFromHash();
}

function initEmailCopy() {
  for (const contact of document.querySelectorAll('[data-email-copy]')) {
    const address = contact.querySelector('[data-email-address]');
    const button = contact.querySelector('[data-copy-email]');
    const status = contact.querySelector('[data-copy-status]');
    const shortcut = contact.classList.contains('mail-shortcut');
    let timer;
    function dismiss() {
      clearTimeout(timer);
      status.textContent = '';
      if (shortcut) address.hidden = true;
    }
    if (shortcut) {
      contact.addEventListener('keydown', event => {
        if (event.key === 'Escape') dismiss();
      });
      document.addEventListener('pointerdown', event => {
        if (!contact.contains(event.target)) dismiss();
      });
    }
    function copied() {
      dismiss();
      status.textContent = 'Почта скопирована';
      timer = setTimeout(dismiss, 3000);
      button.dispatchEvent(new Event('perki:email-copied', { bubbles: true }));
    }
    button.hidden = false;
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(address.textContent);
        copied();
        return;
      } catch {
        // Clipboard API can be unavailable on HTTP or blocked by the browser.
      }

      dismiss();
      address.hidden = false;
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(address);
      selection.removeAllRanges();
      selection.addRange(range);
      try {
        if (document.execCommand('copy')) {
          selection.removeAllRanges();
          copied();
          return;
        }
      } catch {
        // The address stays selected for manual copying.
      }
      status.textContent = 'Скопируйте выделенный адрес вручную';
    });
  }
}

function initEdition() {
  const button = document.querySelector('[data-edition-switch]');
  if (!button) return;
  const root = document.documentElement;
  const key = 'perki.edition';
  function apply(copper) {
    if (copper) root.dataset.edition = 'copper';
    else delete root.dataset.edition;
    const label = copper ? 'Включить светлую тему' : 'Включить медную тему';
    button.setAttribute('aria-label', label);
    button.title = label;
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let transition;
  let desired = root.dataset.edition === 'copper';

  function change(copper, animate = false) {
    desired = copper;
    const busy = Boolean(transition);
    transition?.skipTransition();
    if (busy || !animate || reduce.matches || !document.startViewTransition) {
      apply(copper);
      return;
    }
    const rect = button.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const radius = Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)));
    root.style.setProperty('--wave-origin', x + 'px ' + y + 'px');
    root.style.setProperty('--wave-radius', radius + 'px');
    root.classList.add('edition-wave');
    function clear() {
      root.classList.remove('edition-wave');
      root.style.removeProperty('--wave-origin');
      root.style.removeProperty('--wave-radius');
      transition = undefined;
    }
    try {
      // A repeated click may arrive before the first snapshot is available.
      transition = document.startViewTransition(() => apply(desired));
      transition.ready.catch(() => apply(desired));
      transition.finished.then(clear, clear);
    } catch {
      clear();
      apply(desired);
    }
  }

  apply(desired);
  button.hidden = false;
  button.addEventListener('click', () => {
    const copper = !desired;
    change(copper, true);
    try {
      localStorage.setItem(key, copper ? 'copper' : 'light');
    } catch {
      // The selected edition still works in this document with storage disabled.
    }
  });
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) change(event.newValue === 'copper');
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      try { change(localStorage.getItem(key) === 'copper'); } catch { /* Storage is optional. */ }
    }
  });
}

function initResultMotion() {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  document.addEventListener('input', event => {
    if (reduce.matches) return;
    const area = event.target.closest('[data-calculator], .lab-kpi-content, .lab-sales');
    const result = area?.querySelector('#hours, .lab-kpi-receipt, .lab-kpi-compare, .sales-total');
    if (!result?.animate) return;
    result.animate([{ opacity: .9 }, { opacity: 1 }], { duration: 175, easing: 'ease-out' });
  });
}

function initScrollProgress() {
  const bar = document.querySelector('[data-scroll-progress]');
  if (!bar) return;
  let frame = 0;
  function update() {
    frame = 0;
    const root = document.documentElement;
    const extent = root.scrollHeight - root.clientHeight;
    bar.hidden = extent <= 0;
    const value = extent > 0 ? Math.max(0, Math.min(1, window.scrollY / extent)) : 0;
    bar.style.setProperty('--scroll-progress', value);
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }
  update();
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  window.addEventListener('pageshow', schedule);
  new ResizeObserver(schedule).observe(document.body);
}

initEdition();
initScrollProgress();
initResultMotion();
initNavigation();
initCalculator();
initContactStatus();
initCaseDemo();
initEmailCopy();

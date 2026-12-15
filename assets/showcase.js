function initShowcase(root) {
  const stage = root.querySelector('.hero-showcase__stage');
  const slides = [...root.querySelectorAll('[data-showcase-slide]')];
  const choices = [...root.querySelectorAll('[data-showcase-choice]')];
  const controls = root.querySelector('[data-showcase-controls]');
  const motionButton = root.querySelector('[data-showcase-motion]');
  const captionLink = root.querySelector('[data-showcase-link]');
  const status = root.querySelector('[data-showcase-status]');
  if (!stage || !controls || !motionButton || !captionLink || slides.length < 2 || choices.length !== slides.length) return;

  const sources = slides.map((slide) => ({
    title: slide.dataset.title,
    href: slide.querySelector('.hero-showcase__target')?.getAttribute('href'),
  }));
  if (!sources.every(({ title, href }) => title && href)) return;

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const interval = 7600;
  let visible = !('IntersectionObserver' in window);
  let automatic = !motion.matches;
  let hovered = root.matches(':hover');
  let focused = root.contains(document.activeElement);
  let index = 0;
  let timer;

  function schedule() {
    window.clearTimeout(timer);
    if (!automatic || hovered || focused || document.hidden || !visible) return;
    timer = window.setTimeout(() => {
      select((index + 1) % slides.length);
      schedule();
    }, interval);
  }

  function select(next, { animate = true, announce = false } = {}) {
    const changed = next !== index;
    index = next;
    for (const [position, slide] of slides.entries()) {
      const active = position === index;
      slide.hidden = !active;
      slide.classList.toggle('hero-showcase__slide--entering', active && changed && animate);
      choices[position].setAttribute('aria-pressed', String(active));
    }

    captionLink.setAttribute('href', sources[index].href);
    captionLink.textContent = sources[index].title;
    if (announce && status) status.textContent = `${sources[index].title}. Интерфейс ${index + 1} из ${slides.length}.`;
  }

  function setAutomatic(value) {
    automatic = value;
    motionButton.textContent = value ? 'Пауза' : 'Автосмена';
    motionButton.setAttribute('aria-label', value ? 'Пауза — остановить автоматическую смену' : 'Автосмена — запустить автоматическую смену');
    schedule();
  }

  for (const [position, choice] of choices.entries()) {
    if (stage.id) choice.setAttribute('aria-controls', stage.id);
    choice.addEventListener('click', () => {
      select(position, { announce: true });
      schedule();
    });
    choice.addEventListener('keydown', (event) => {
      const targets = {
        ArrowLeft: (position + slides.length - 1) % slides.length,
        ArrowRight: (position + 1) % slides.length,
        Home: 0,
        End: slides.length - 1,
      };
      if (!Object.hasOwn(targets, event.key)) return;
      event.preventDefault();
      const next = targets[event.key];
      choices[next].focus();
      select(next, { announce: true });
      schedule();
    });
  }

  motionButton.addEventListener('click', () => setAutomatic(!automatic));
  root.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'touch') return;
    hovered = true;
    schedule();
  });
  root.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'touch') return;
    hovered = false;
    schedule();
  });
  root.addEventListener('focusin', () => {
    focused = true;
    schedule();
  });
  root.addEventListener('focusout', (event) => {
    focused = root.contains(event.relatedTarget);
    schedule();
  });
  document.addEventListener('visibilitychange', schedule);
  motion.addEventListener('change', (event) => {
    if (event.matches) setAutomatic(false);
  });

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.25;
      schedule();
    }, { threshold: 0.25 });
    observer.observe(stage);
  }

  select(index, { animate: false });
  controls.hidden = false;
  setAutomatic(automatic);
}

for (const showcase of document.querySelectorAll('[data-showcase]')) initShowcase(showcase);

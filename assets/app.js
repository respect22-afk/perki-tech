function initMenu() {
  const button = document.querySelector('.menu');
  const navigation = document.getElementById('primary-nav');
  if (!button || !navigation) return;
  button.closest('.topbar')?.setAttribute('data-menu-ready', '');

  function setExpanded(expanded) {
    button.setAttribute('aria-expanded', String(expanded));
    navigation.classList.toggle('is-open', expanded);
  }

  button.addEventListener('click', () => setExpanded(button.getAttribute('aria-expanded') === 'false'));
  navigation.addEventListener('click', (event) => {
    if (event.target.closest('a')) setExpanded(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && button.getAttribute('aria-expanded') === 'true') {
      setExpanded(false);
      button.focus();
    }
  });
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

initMenu();
initCalculator();

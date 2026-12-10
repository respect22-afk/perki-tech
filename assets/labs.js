const modules = new Set(['crm', 'segmentation', 'service', 'sales', 'kpi']);
const revision = new URL(import.meta.url).search;

async function loadDemo(root, variant) {
  const module = root.dataset.lab;
  if (!modules.has(module)) return;
  root.setAttribute('aria-busy', 'true');
  try {
    const { mount } = await import(`./labs/${module}.js${revision}`);
    mount(root, { variant });
  } catch (error) {
    const message = document.createElement('p');
    message.textContent = 'Интерфейс не загрузился. Обновите страницу, чтобы повторить попытку.';
    root.replaceChildren(message);
    console.error(error);
  } finally {
    root.removeAttribute('aria-busy');
  }
}

const initialView = new URLSearchParams(location.search).get('view');
for (const root of document.querySelectorAll('[data-lab-live]')) {
  const variant = root.dataset.lab === 'service' && initialView === 'board' ? 'board' : root.dataset.initial;
  loadDemo(root, variant || undefined);
}

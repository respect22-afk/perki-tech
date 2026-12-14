import { escapeHTML } from './html.mjs';

export function analyticsOptions(env) {
  const metrika = env.ANALYTICS_METRIKA_PUBLIC === 'true';
  const google = env.ANALYTICS_GOOGLE_PUBLIC === 'true';
  if (!metrika && !google) return { enabled: false };

  const version = env.ANALYTICS_CONSENT_VERSION ?? '';
  const url = URL.parse(env.ANALYTICS_CONSENT_URL ?? '');
  if (!/^[\w.-]{1,60}$/.test(version) || url?.protocol !== 'https:' ||
      url.username || url.password || url.search || url.hash) {
    throw new Error('Для включения аналитики укажите ANALYTICS_CONSENT_VERSION и HTTPS-адрес утверждённого текста ANALYTICS_CONSENT_URL.');
  }
  return { enabled: true, metrika, google, version, url: url.href };
}

export const analyticsSettings = '<button class="text-link analytics-settings" type="button" aria-controls="analytics-consent" aria-expanded="false" data-analytics-open hidden>Настройки аналитики</button>';

export function analyticsPanel(options, { url, title, type, service, caseId }) {
  return `<section class="analytics-consent" id="analytics-consent" aria-labelledby="analytics-title" tabindex="-1" hidden
  data-analytics-version="${options.version}" data-page-location="${escapeHTML(url)}"
  data-page-title="${escapeHTML(title)}" data-page-type="${type}"
  data-service-id="${service ?? ''}" data-case-id="${caseId ?? ''}">
  <h2 id="analytics-title">Статистика посещений</h2>
  <p>Выберите, каким сервисам разрешить собирать статистику. Выбор можно изменить в настройках аналитики.</p>
  <form>
    ${options.metrika ? '<label><input type="checkbox" name="metrika"> Яндекс Метрика</label>' : ''}
    ${options.google ? '<label><input type="checkbox" name="google"> Google Analytics через Google Tag Manager</label>' : ''}
    <a class="text-link" href="${escapeHTML(options.url)}" target="_blank" rel="noopener noreferrer">Текст согласия на аналитику</a>
    <div class="analytics-consent__actions">
      <button class="btn" type="submit">Сохранить выбор</button>
      <button class="btn" type="button" data-analytics-reject>Отклонить все</button>
    </div>
  </form>
</section>`;
}

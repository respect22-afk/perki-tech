// The viewport and marker positions use the same equirectangular projection.
const locations = {
  moscow: ['Москва', 37.617, 55.755],
  spb: ['Санкт-Петербург', 30.315, 59.939],
  kazan: ['Казань', 49.109, 55.796],
  ekb: ['Екатеринбург', 60.598, 56.838],
  novosibirsk: ['Новосибирск', 82.92, 55.03],
  barnaul: ['Барнаул', 83.78, 53.35],
  krasnoyarsk: ['Красноярск', 92.87, 56.01],
  irkutsk: ['Иркутск', 104.28, 52.29],
  khabarovsk: ['Хабаровск', 135.07, 48.48],
  vladivostok: ['Владивосток', 131.89, 43.12],
  rostov: ['Ростов-на-Дону', 39.72, 47.24],
  ufa: ['Уфа', 55.96, 54.74],
  perm: ['Пермь', 56.25, 58.01],
  omsk: ['Омск', 73.37, 54.99],
  tomsk: ['Томск', 84.95, 56.48],
};
const labelledCities = new Set(['moscow', 'spb', 'ekb', 'novosibirsk', 'krasnoyarsk', 'irkutsk', 'vladivostok']);

export const cities = Object.fromEntries(Object.entries(locations).map(([id, [label, lon, lat]]) => [
  id, { label, x: (lon - 21) / 126 * 100, y: (75 - lat) / 35 * 100 },
]));

export function mapMarkup({ counts, selected = '', legend = '', statuses = new Map() }) {
  const place = cities[selected];
  const points = [...counts].flatMap(([id, count]) => {
    const city = cities[id];
    if (!city || !Number.isInteger(count) || count < 1) return [];
    const colorIndex = [1, 2, 3].includes(statuses.get(id)) ? statuses.get(id) : 1;
    return [{ id, count, city, colorIndex }];
  });
  const buttons = points.map(({ id, count, city, colorIndex }) => `<button
    type="button" class="lab-pin lab-pin--${colorIndex}" data-city="${id}" aria-pressed="${id === selected}"
    style="--city-x:${city.x.toFixed(2)}%;--city-y:${city.y.toFixed(2)}%" aria-label="${city.label}: ${count}" title="${city.label}: ${count}">${count}${labelledCities.has(id) ? `<span class="lab-pin__label" aria-hidden="true">${city.label}</span>` : ''}</button>`).join('');
  const cityList = points.map(({ id, count, city }) =>
    `<button type="button" data-city="${id}" aria-pressed="${id === selected}">${city.label} <span>${count}</span></button>`
  ).join('');

  return `<div class="lab-geography">
    <div class="lab-map" role="group" aria-label="Географическая карта">
      <div class="lab-map__tag">${place ? place.label : 'География выборки'}</div>
      ${buttons || '<p class="lab-map__empty">В этой выборке нет точек на карте</p>'}
      <small class="lab-map__source">Natural Earth</small>
    </div>
    ${legend ? `<div class="lab-map__legend">${legend}</div>` : ''}
    ${cityList ? `<div class="lab-map__cities" role="group" aria-label="Список городов">${cityList}</div>` : ''}
  </div>`;
}

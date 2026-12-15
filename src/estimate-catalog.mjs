// Single source for the configurator, commercial proposals and price exports.
export const revision = { version: '3.1.1', updated: '2026-12-15' };
const excel = 'Может потребоваться лицензия Excel.';
const local = 'Для автономного файла регулярных платежей нет.';
const pack = (id, name, price, days, hours, description, scope, limit, running, link) => ({
  id, name, price, days, hours, description, scope, limit, running,
  links: { kwork: 'https://kwork.ru/' + link }, ...revision,
});
export const packages = Object.fromEntries([
  pack('excel', 'Excel-калькулятор', 2000, 3, 1.5,
    'Расчёт в одном файле XLSX.', 'Одна готовая формула, до 8 полей и 3 итогов, проверка ввода.',
    'Без макросов, импорта и интеграций.', excel, 'personal-assistant/55762889/excel-kalkulyator-dlya-biznesa'),
  pack('browser', 'Браузерный калькулятор', 3500, 4, 2.5,
    'Автономный HTML для одного расчёта.', 'Один сценарий по готовым формулам, проверка ввода и вывод результата.',
    'Без встраивания, сервера и хранения истории.', local, 'script-programming/55773942/brauzerniy-kalkulyator-dlya-biznesa'),
  pack('audit', 'Аудит бизнес-процесса', 3500, 4, 2.5,
    'Разбор одного процесса по письменному брифу.', 'Схема текущих шагов, узкие места и приоритет улучшений.',
    'Без интервью, разработки и внедрения.', 'Нет регулярных платежей.', 'training-consulting/55773970/audit-odnogo-biznes-protsessa'),
  pack('segments', 'Анализ клиентской базы', 4000, 4, 3,
    'Сводка и сегментация клиентской базы.', 'Одна обезличенная выгрузка XLSX или CSV до 200 строк, отметки пропусков и дублей, два критерия сегментации.',
    'Без ручной очистки, подключения к CRM и обзвона.', excel, 'personal-assistant/55773979/analiz-i-segmentatsiya-klientskoy-bazy-crm'),
  pack('kpi', 'KPI и мотивация', 4500, 4, 3.5,
    'Сравнение премий в Excel.', 'Одна роль, до двух заданных моделей, план и факт для контрольного примера.',
    'Без начисления зарплаты и связи с бухгалтерией.', excel, 'personal-assistant/55773993/kalkulyator-motivatsii-i-kpi-sotrudnikov'),
  pack('report', 'Автоматизация отчётности', 4000, 5, 3,
    'Повторяемый отчёт в Excel.', 'Один файл постоянной структуры, один итоговый лист по готовому образцу, обновление вручную одной командой.',
    'Без расписания, API и нескольких источников.', excel, 'personal-assistant/55773988/avtomatizatsiya-regulyarnogo-otchyota-v-excel'),
  pack('bot', 'Telegram-бот', 3000, 5, 2.25,
    'Простой приём заявки в Telegram.', 'Один линейный сценарий до 3 вопросов по готовому тексту, уведомление в один чат, исходники.',
    'Без развёртывания, хранения данных, платежей и CRM.', 'Для постоянной работы может понадобиться сервер.', 'script-programming/51113205/telegram-bot-dlya-priyoma-zayavok'),
  pack('dashboard', 'Дашборд Excel', 4500, 5, 3.5,
    'Показатели на одном листе Excel.', 'Одна готовая таблица, до 3 заданных показателей и 2 графиков, ручное обновление.',
    'Без объединения источников и автоматической загрузки.', excel, 'personal-assistant/55773983/dashbord-pokazateley-biznesa-v-excel'),
  pack('files', 'Автоматизация файловых процессов', 3500, 6, 2.5,
    'Локальная обработка файла по образцу.', 'Один файл на входе, одна операция по готовому правилу, один выходной файл того же формата, исходники.',
    'Без пакетной обработки папок, API и развёртывания.', local, 'script-programming/55774022/avtomatizatsiya-odnogo-faylovogo-protsessa'),
  pack('landing', 'Сайт-лендинг', 8000, 7, 6,
    'Адаптивная статическая страница.', 'До 6 блоков из готовых текстов и изображений, мобильная и настольная версии.',
    'Без CMS, обработки заявок, публикации и копирайтинга.', 'Домен и размещение зависят от выбранной площадки.', 'frontend/55774006/adaptivniy-lending-po-vashim-materialam'),
].map(p => [p.id, p]));
export const terms = 'Включены краткая инструкция и один раунд правок в согласованных границах.';

// Selecting a different package replaces the base. Shared feature IDs are charged only once.
const base = (id, label = packages[id].name) => ({ label, pack: id });
const included = label => ({ label });
const custom = label => ({ label, custom: true });
const plus = (id, label, price, hours, days = 1, running) => ({ id, label, price, hours, days, running });
const field = (label, ...options) => ({ label, options });
const source = plus('source', 'Второй файл того же формата', 1200, 1);
const tariffs = plus('tariff', 'Два тарифа по условию', 1200, 1);
const checks = plus('checks', 'Две проверки входных данных', 900, 0.75);
const reports = plus('plan', 'План и факт по одному показателю', 1200, 1);
const branded = plus('style', 'Цвета и логотип заказчика', 900, 0.75);
const download = plus('csv', 'Выгрузка результата в CSV', 1200, 1);
const noPlan = 'Состав и регулярные расходы уточним по задаче.';
export const estimateCatalog = {
  site: {
    name: 'Сайт или лендинг', intro: 'Соберём страницу из ваших материалов. Для каталога обсудим структуру и товары.',
    fields: [
      field('Тип сайта', base('landing'), custom('Корпоративный сайт'), custom('Каталог товаров')),
      field('Объём', included('До 6 блоков'), plus('blocks', '7–8 блоков', 1800, 1.5), custom('Больше 8 блоков или несколько страниц')),
      field('Дизайн', included('На основе вашего стиля'), custom('Индивидуальный дизайн')),
      field('Материалы', included('Всё готово'), plus('edit', 'Редактура до 2 000 знаков', 1200, 1)),
    ],
    extras: [custom('Редактирование через CMS'), custom('Интеграция с CRM'),
      plus('language', 'Второй язык с готовым переводом', 3000, 2.5, 2), custom('Каталог с корзиной')],
  },
  excel: {
    name: 'Excel / Google Sheets', intro: 'Выберите один результат. Обработка исходного файла и выпуск отчёта — разные задачи.',
    fields: [
      field('Задача', base('excel'), base('report'), base('files', 'Обработка файла')),
      field('Объём', included('Один источник'), source, custom('Три и более источников')),
      field('Данные', included('Готовый пример'), plus('import', 'Импорт из файла', 1200, 1), custom('Внешняя система')),
      field('Среда', included('Excel / локальный файл'), custom('Google Sheets'), custom('Обе среды')),
    ],
    extras: [plus('command', 'Кнопка запуска операции', 1200, 1), custom('Дополнительный дашборд'),
      checks, download],
  },
  calc: {
    name: 'Бизнес-калькулятор', intro: 'Стоимость зависит от формата и правил расчёта.',
    fields: [
      field('Формат', base('browser', 'В браузере'), base('excel', 'В Excel'), custom('Оба формата')),
      field('Количество сценариев', included('Один расчёт'), plus('scenario', 'Второй расчёт', 1800, 1.5), custom('Три и более')),
      field('Сложность расчёта', included('Готовые формулы'), tariffs, custom('Связанные правила')),
      field('Дизайн', included('Простой интерфейс'), branded),
    ],
    extras: [download, plus('compare', 'Сравнение двух вариантов', 1500, 1.25),
      tariffs, custom('Интеграция с сайтом')],
  },
  analytics: {
    name: 'Аналитика и отчётность', intro: 'Выберите отчёт по образцу или набор графиков и показателей.',
    fields: [
      field('Результат', base('dashboard'), base('report'), custom('Несколько отчётов')),
      field('Источники', included('Один файл'), source, custom('API или разные системы')),
      field('Обновление данных', included('По запросу'), custom('По расписанию'), custom('В реальном времени')),
      field('Показатели', included('Уже определены'), plus('metrics', 'Подбор до 3 показателей', 1500, 1.25)),
    ],
    extras: [reports, plus('filter', 'Один фильтр по отделам', 900, 0.75), custom('Уведомления'),
      checks],
  },
  crm: {
    name: 'CRM и управление', intro: 'Анализ готовой таблицы доступен отдельным пакетом. Разработку CRM оценим по процессам и доступам.',
    fields: [
      field('Что нужно', custom('Учёт сделок или карта'), base('segments', 'Анализ выгрузки'), custom('Продажи и сервис')),
      field('Доступ', included('Для одного человека'), custom('Для отдела'), custom('Для нескольких команд')),
      field('Данные', included('До 200 строк'), plus('rows', '201–500 строк', 1200, 1), custom('Миграция из системы')),
      field('Формат', included('Локальный файл'), custom('Совместная работа онлайн')),
    ],
    extras: [custom('Роли и права доступа'), plus('segment', 'Ещё один критерий сегментации', 900, 0.75),
      custom('Напоминания'), custom('Интеграции')],
  },
  kpi: {
    name: 'KPI и мотивация', intro: 'Сравните варианты премий для заданных ролей.',
    fields: [
      field('Задача', base('kpi', 'Расчёт премии'), base('kpi', 'План и факт по KPI'), custom('Мотивация отдела')),
      field('Количество ролей', included('Одна роль'), plus('role', 'Вторая роль по тем же правилам', 1800, 1.5), custom('Три и более')),
      field('Модель расчёта', included('Готовые правила'), plus('model', 'Третья готовая модель', 1800, 1.5), custom('Разработка модели')),
      field('Формат', included('Excel'), custom('Браузер')),
    ],
    extras: [plus('team', 'Один командный показатель', 1200, 1), plus('margin', 'Один порог по марже', 900, 0.75),
      custom('История периодов'), download],
  },
  web: {
    name: 'Веб-приложение', intro: 'Сначала обсудим, как устроена работа. Для приложения нет типового бюджета.',
    running: 'Сервер, база и внешние сервисы зависят от архитектуры.',
    fields: [
      field('Объём', custom('Прототип одного процесса'), custom('Несколько процессов'), custom('Комплексный сервис')),
      field('Пользователи', custom('Один пользователь'), custom('Команда и роли')),
      field('Хранение', custom('Локально'), custom('База данных')),
      field('Дизайн', custom('Рабочий интерфейс'), custom('Фирменный стиль')),
    ],
    extras: ['Импорт и экспорт', 'Интеграция API', 'Уведомления', 'Расширенные отчёты'].map(custom),
  },
  bot: {
    name: 'Бот / интеграция', intro: 'Начните со сбора заявки в Telegram. Для обмена между системами уточним API.',
    fields: [
      field('Задача', base('bot'), { ...plus('commandBot', 'Бот и команда справки', 900, 0.75), pack: 'bot' }, custom('Связь двух систем')),
      field('Сценарии', included('Один сценарий'), plus('questions', 'Ещё два вопроса', 900, 0.75), custom('Несколько сценариев')),
      field('Данные', included('Без внешних источников'), custom('Таблица'), custom('API / база')),
      field('Размещение', included('Только исходники'), custom('Развернуть на сервере')),
    ],
    extras: [custom('Доступ по ролям'), custom('Уведомления по расписанию'), custom('Журнал операций'), custom('Дополнительная интеграция')],
  },
  unknown: {
    name: 'Другая задача / не знаю', intro: 'Начните с обсуждения или выберите отдельный аудит одного процесса.',
    fields: [
      field('Что хотите улучшить?', ...['Сэкономить время', 'Упростить расчёты', 'Управлять продажами', 'Увидеть показатели', 'Другая задача'].map(included)),
      field('С чего начать?', custom('Обсудить задачу'), base('audit', 'Аудит одного процесса'), custom('Подобрать инструмент')),
    ],
    extras: [],
  },
};
for (const item of Object.values(estimateCatalog)) item.running ??= noPlan;

export const model = { catalog: estimateCatalog, packages, revision, terms };

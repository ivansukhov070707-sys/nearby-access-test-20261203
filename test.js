'use strict';
(async () => {
  const testId = document.getElementById('test-id').textContent;
  const status = { html: 'Загружена', css: 'Ожидается', js: 'Работает', json: 'Ожидается' };
  const button = document.getElementById('copy');
  function show(id, text, ok) {
    const element = document.getElementById(id);
    element.textContent = text;
    element.className = ok ? 'ok' : 'error';
  }
  show('js', status.js, true);
  const cssOk = getComputedStyle(document.documentElement).getPropertyValue('--asset-check').trim() === 'loaded';
  status.css = cssOk ? 'Загружено' : 'Не загрузилось';
  show('css', status.css, cssOk);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  let jsonOk = false;
  try {
    const response = await fetch('health.json?check=' + Date.now(), { cache: 'no-store', signal: controller.signal });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const data = await response.json();
    if (data.status !== 'ok' || data.test_id !== testId) throw new Error('Неверный ответ');
    jsonOk = true;
    status.json = 'Загружен (HTTP 200)';
  } catch (error) {
    status.json = error.name === 'AbortError' ? 'Нет ответа за 8 секунд' : 'Ошибка: ' + error.message;
  } finally {
    clearTimeout(timer);
  }
  show('json', status.json, jsonOk);
  document.getElementById('summary').textContent = cssOk && jsonOk
    ? 'Все проверки прошли. Пришлите результат и укажите: Wi-Fi или мобильная сеть, VPN выключен.'
    : 'Часть файлов не загрузилась. Пришлите результат или снимок экрана.';
  const result = [
    'NEARBY — проверка доступа', 'Тест: ' + testId,
    'Адрес: ' + location.origin + location.pathname,
    'Время устройства (UTC): ' + new Date().toISOString(),
    'Страница: ' + status.html, 'Оформление: ' + status.css,
    'JavaScript: ' + status.js, 'JSON: ' + status.json,
    'VPN: укажите вручную', 'Сеть: укажите Wi-Fi или мобильного оператора'
  ].join('\n');
  const field = document.getElementById('result');
  field.value = result;
  button.disabled = false;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(result);
      button.textContent = 'Результат скопирован';
    } catch {
      field.hidden = false;
      field.focus();
      field.select();
      button.textContent = 'Выделите и скопируйте текст ниже';
    }
  });
})();

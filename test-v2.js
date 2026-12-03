'use strict';
(() => {
  const testId = document.getElementById('test-id').textContent;
  const apiUrl = 'https://agiwasolqtgjvrwvzkni.supabase.co/functions/v1/nearby-connectivity-test/health';
  const photoUrl = 'https://agiwasolqtgjvrwvzkni.supabase.co/storage/v1/object/public/nearby-connectivity-test/fili-5140c8f6b87e8090.jpg';
  const photoHash = '5140c8f6b87e8090e1711b420767b724b32a96c7e1e0f0616d1c17bb6f4bde67';
  const copy = document.getElementById('copy'), retry = document.getElementById('retry'), field = document.getElementById('result');
  let busy = false, objectUrl = null;
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  const hex = bytes => Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
  async function get(url, timeout, read) {
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(url, { signal: controller.signal, cache: 'no-store', credentials: 'omit', mode: 'cors' });
      if (response.status !== 200) throw new Error('HTTP ' + response.status);
      return await read(response);
    } finally { clearTimeout(timer); }
  }
  async function checkCss() {
    const link = document.getElementById('test-css'), deadline = Date.now() + 15000;
    do {
      const box = document.getElementById('css-probe').getBoundingClientRect();
      if (link.sheet && Math.abs(box.width - 37) < .1 && Math.abs(box.height - 29) < .1) return 'CSS загружен и применён';
      if (link.dataset.assetState === 'failed') break;
      await pause(100);
    } while (Date.now() < deadline);
    const text = await get(link.href, 8000, r => r.text());
    if (text.includes('#css-probe')) throw new Error('CSS-файл доступен (HTTP 200), применение не подтверждено');
    throw new Error('Неожиданный CSS-файл');
  }
  async function checkJson() {
    const data = await get('health.json?v=2&check=' + Date.now(), 12000, r => r.json());
    if (data.status !== 'ok' || data.test_id !== testId) throw new Error('Другая версия теста; обновите страницу');
    return 'HTTP 200, версия теста подтверждена';
  }
  async function checkApi() {
    const nonce = hex(crypto.getRandomValues(new Uint8Array(12))), started = Date.now();
    const data = await get(apiUrl + '?nonce=' + nonce, 20000, r => r.json());
    if (data.status !== 'ok' || data.test_id !== testId || data.runtime !== 'supabase-edge' || data.nonce !== nonce ||
        !data.request_id || !Number.isFinite(Date.parse(data.server_time))) throw new Error('Ответ тестового сервера не подтверждён');
    window.__nearbyAccessTest.server = data;
    return 'HTTP 200, свежий ответ сервера (' + ((Date.now() - started) / 1000).toFixed(1) + ' с)';
  }
  async function checkPhoto() {
    const blob = await get(photoUrl + '?check=' + Date.now(), 25000, async r => {
      if (!r.headers.get('content-type')?.startsWith('image/jpeg')) throw new Error('Ожидалась фотография JPEG');
      const b = await r.blob();
      if (!b.size || b.size > 1048576) throw new Error('Неожиданный размер фотографии');
      const digest = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', await b.arrayBuffer())));
      if (digest !== photoHash) throw new Error('Получена другая фотография');
      return b;
    });
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = URL.createObjectURL(blob);
    const image = document.getElementById('test-photo');
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Файл загружен, отображение не подтверждено')), 8000);
      image.onload = () => { clearTimeout(timer); image.naturalWidth > 0 ? resolve() : reject(new Error('Фото не декодировано')); };
      image.onerror = () => { clearTimeout(timer); reject(new Error('Не удалось декодировать фотографию')); };
      image.src = objectUrl;
    });
    document.getElementById('photo-figure').hidden = false;
    return 'HTTP 200, фото отображено (' + Math.round(blob.size / 1024) + ' КБ)';
  }
  async function run() {
    if (busy) return;
    busy = true; copy.disabled = true; retry.disabled = true;
    copy.textContent = 'Скопировать результат';
    document.getElementById('summary').textContent = 'Проверяем загрузку. Обычно это несколько секунд; предел ожидания — около 35 секунд.';
    const state = window.__nearbyAccessTest = { test_id: testId, checked_at: new Date().toISOString(), api_url: apiUrl, photo_url: photoUrl,
      results: { html: { ok: true, text: 'Загружена' }, js: { ok: true, text: 'Работает' } } };
    document.getElementById('js').textContent = 'Работает'; document.getElementById('js').className = 'ok';
    await Promise.all([['css', checkCss], ['json', checkJson], ['api', checkApi], ['photo', checkPhoto]].map(async ([id, check]) => {
      const element = document.getElementById(id); element.textContent = 'Проверяется…'; element.className = '';
      try { state.results[id] = { ok: true, text: await check() }; }
      catch (error) { state.results[id] = { ok: false, text: error.name === 'AbortError' ? 'Время ожидания истекло' : String(error.message || error) }; }
      element.textContent = state.results[id].text; element.className = state.results[id].ok ? 'ok' : 'error';
    }));
    const passed = Object.values(state.results).filter(r => r.ok).length;
    document.getElementById('summary').textContent = 'Готово: ' + passed + ' из 6 проверок прошли. Пришлите результат и укажите сеть и состояние VPN.';
    field.value = ['NEARBY — проверка сайта, API и фото', 'Тест: ' + testId, 'Время устройства (UTC): ' + state.checked_at,
      ...Object.entries({ html: 'HTML', css: 'Оформление', js: 'JavaScript', json: 'JSON', api: 'Серверный API', photo: 'Фото' })
        .map(([id, name]) => name + ': ' + (state.results[id].ok ? 'OK — ' : 'НЕ ПОДТВЕРЖДЕНО — ') + state.results[id].text),
      'API: ' + apiUrl, 'Фото: ' + photoUrl, 'Запрос сервера: ' + (state.server?.request_id || 'нет подтверждённого ответа'),
      'VPN: укажите вручную', 'Сеть: укажите Wi-Fi или мобильного оператора'].join('\n');
    state.finished = true; state.all_passed = passed === 6;
    copy.disabled = false; retry.disabled = false; busy = false;
  }
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(field.value); copy.textContent = 'Результат скопирован'; }
    catch { field.hidden = false; field.focus(); field.select(); copy.textContent = 'Выделите и скопируйте текст ниже'; }
  });
  retry.addEventListener('click', run);
  run();
})();

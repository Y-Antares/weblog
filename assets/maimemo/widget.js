(() => {
  'use strict';
  const selector = '.maimemo-widget[data-api]';
  const initialized = new WeakSet();
  const requests = new Map();
  const numbers = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 });
  const dates = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const dayPattern = /^\d{4}-\d{2}-\d{2}$/;
  const isCount = value => Number.isSafeInteger(value) && value >= 0;
  const show = value => value == null ? '—' : numbers.format(value);

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function valid(data) {
    return dayPattern.test(data?.date) && isCount(data.streak) &&
      Array.isArray(data.week) && data.week.length === 7 &&
      data.week.every(day => dayPattern.test(day?.date) && (day.finished === null || isCount(day.finished))) &&
      (data.today === null || (isCount(data.today?.finished) && isCount(data.today?.target) &&
        Number.isFinite(data.today?.minutes) && data.today.minutes >= 0));
  }

  function load(url) {
    const cached = requests.get(url);
    if (cached?.until > Date.now()) return cached.promise;
    const promise = fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(8000) })
      .then(async response => {
        if (!response.ok) throw new Error('Stats unavailable');
        const data = await response.json();
        if (!valid(data)) throw new Error('Invalid stats response');
        return data;
      })
      .catch(error => {
        requests.delete(url);
        throw error;
      });
    requests.set(url, { promise, until: Date.now() + 60_000 });
    return promise;
  }

  function render(widget, data) {
    if (!data.updatedAt) {
      widget.textContent = '暂无背词记录';
      return;
    }
    const today = data.today;
    const header = element('div', 'maimemo-heading');
    header.append(element('span', '', '今日背词'), element('span', 'maimemo-streak', '连续 ' + show(data.streak) + ' 天'));
    const count = element('div', 'maimemo-count');
    count.append(element('strong', '', show(today?.finished)),
      element('span', '', today ? '/ ' + show(today.target) + ' 词' : '今日尚未同步'));
    const items = [header, count];
    if (today?.target > 0) {
      const progress = element('progress', 'maimemo-progress');
      progress.max = today.target;
      progress.value = Math.min(today.finished, today.target);
      progress.setAttribute('aria-label', '今日计划进度');
      items.push(progress);
    }
    const caption = element('div', 'maimemo-caption');
    caption.append(element('span', '', '最近 7 天'), element('span', '', today ? show(today.minutes) + ' 分钟' : ''));
    const week = element('ul', 'maimemo-week');
    week.setAttribute('aria-label', '最近七天每日完成词数');
    const max = Math.max(1, ...data.week.map(day => day.finished ?? 0));
    data.week.forEach(day => {
      const item = element('li', 'maimemo-day');
      const label = day.date.slice(5).replace('-', '/') + ' · ' + (day.finished == null ? '无记录' : show(day.finished) + ' 词');
      item.title = label;
      const plot = element('span', 'maimemo-plot');
      plot.setAttribute('aria-hidden', 'true');
      const bar = element('span', 'maimemo-bar');
      if (day.finished == null) bar.classList.add('maimemo-missing');
      bar.style.setProperty('--maimemo-height', ((day.finished ?? 0) / max * 100) + '%');
      plot.append(bar);
      const dayText = element('span', 'maimemo-date', String(Number(day.date.slice(8))));
      dayText.setAttribute('aria-hidden', 'true');
      item.append(plot, dayText, element('span', 'maimemo-sr', label));
      week.append(item);
    });
    items.push(caption, week);
    const updated = new Date(data.updatedAt);
    if (Number.isFinite(updated.getTime())) {
      const time = element('time', 'maimemo-updated', '更新于 ' + dates.format(updated));
      time.dateTime = updated.toISOString();
      items.push(time);
    }
    widget.replaceChildren(...items);
  }

  function initialize(widget) {
    if (initialized.has(widget)) return;
    initialized.add(widget);
    const url = widget.dataset.api;
    const key = 'maimemo:summary:v1:' + url;
    const studyDay = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(Date.now() - 4 * 3600000);
    let shown = false;
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (valid(saved) && saved.date === studyDay && saved.updatedAt) {
        render(widget, saved);
        widget.removeAttribute('aria-busy');
        shown = true;
      }
    } catch { /* Storage may be unavailable in private browsing. */ }
    load(url)
      .then(data => {
        render(widget, data);
        try { localStorage.setItem(key, JSON.stringify(data)); } catch {}
      })
      .catch(() => {
        if (!shown) widget.textContent = '背词记录暂不可用';
      })
      .finally(() => { widget.removeAttribute('aria-busy'); });
  }

  document.querySelectorAll(selector).forEach(initialize);
  new MutationObserver(changes => {
    for (const { addedNodes } of changes) {
      for (const node of addedNodes) {
        if (!(node instanceof Element)) continue;
        if (node.matches(selector)) initialize(node);
        node.querySelectorAll(selector).forEach(initialize);
      }
    }
  }).observe(document.body, { childList: true, subtree: true });
})();

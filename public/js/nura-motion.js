// Nura Health: shared dashboard motion. Pure progressive enhancement; safe to load on any page.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const content = document.getElementById('content');
  const title = document.getElementById('view-title');

  // Count-up for KPI numbers, only while a view is entering (never on background polls).
  const NUM = /^(\D*?)(-?\d[\d,]*(?:\.\d+)?)(.*)$/;
  function countUp(root) {
    if (reduce) return;
    root.querySelectorAll('.kpi b, .x-kpi b, .stat b').forEach((el) => {
      if (el.dataset.cu || el.children.length) return;
      const m = NUM.exec(el.textContent.trim());
      if (!m) return;
      const [, pre, raw, post] = m;
      const end = parseFloat(raw.replace(/,/g, ''));
      if (!isFinite(end) || end === 0) return;
      el.dataset.cu = '1';
      const dec = (raw.split('.')[1] || '').length, comma = raw.includes(',');
      const t0 = performance.now(), dur = 900 + Math.min(600, end * 4);
      const fmt = (v) => { const s = v.toFixed(dec); return comma ? Number(s).toLocaleString('en-GB', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : s; };
      const tick = (t) => {
        const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
        el.textContent = pre + fmt(end * e) + post;
        if (p < 1) requestAnimationFrame(tick);
      };
      el.textContent = pre + fmt(0) + post;
      requestAnimationFrame(tick);
    });
  }

  function stagger(root) {
    const groups = [root, ...root.querySelectorAll('.kpis, .x-kpis, .grid, .cols')];
    groups.forEach((g) => [...g.children].forEach((c, i) => c.style.setProperty('--mi', Math.min(i, 12))));
    root.querySelectorAll('.chip,.badge').forEach((c, i) => c.style.setProperty('--mi', Math.min(i, 10)));
  }

  let timer;
  function enter() {
    if (!content || reduce) return;
    clearTimeout(timer);
    content.removeAttribute('data-enter');
    void content.offsetWidth;
    stagger(content);
    content.setAttribute('data-enter', '');
    countUp(content);
    timer = setTimeout(() => content.removeAttribute('data-enter'), 1300);
  }

  if (content) {
    // Enter on first render, then whenever the view title changes (a different view), not on polling re-renders.
    let first = true, last = title ? title.textContent : '';
    const mo = new MutationObserver(() => {
      if (first && content.children.length) { first = false; enter(); return; }
      const now = title ? title.textContent : '';
      if (now !== last) { last = now; requestAnimationFrame(() => requestAnimationFrame(enter)); }
    });
    mo.observe(content, { childList: true });
    if (title) mo.observe(title, { childList: true, characterData: true, subtree: true });
    if (content.children.length) { first = false; enter(); }
  }

  // Header clock tick polish: nothing to do; tabular-nums handles it in CSS.
})();

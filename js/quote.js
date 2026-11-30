/* LLISR: a request for a human-reviewed proposal; no prices or booking checkout. */
(() => {
  'use strict';
  const requestedLanguage = new URLSearchParams(location.search).get('lang');
  if (requestedLanguage === 'he' && location.pathname.endsWith('/request-quote.html')) {
    const target = new URL('he-request-quote.html', location.href);
    target.search = location.search;
    target.searchParams.delete('lang');
    target.hash = location.hash;
    location.replace(target.href);
    return;
  }
  const form = document.getElementById('quote-form');
  if (!form) return;
  // Keep the chosen form language when returning to the main website.
  try { localStorage.setItem('ll-lang', document.documentElement.lang); } catch (_) {}
  const copy = JSON.parse(form.dataset.copy);
  const loadedAt = Date.now();
  const endpoint = 'https://script.google.com/macros/s/AKfycby_Cnt7Y1mxcPiZrs0yIa2KIYF20xD1hJNxOwBR15D5nJIC4JKyIFmtMOEJLqpxR7-yzQ/exec';
  const get = id => document.getElementById(id);
  const boxes = [...form.querySelectorAll('input[name="services"]')];
  const summary = get('request-summary');
  const button = get('quote-submit');
  const error = get('quote-error');
  // One-use, same-tab handoff. Never put contact details in URLs or localStorage.
  const handoffKey = 'll-quote-language-handoff';
  const languagePaths = new Set(['/request-quote.html', '/fr-request-quote.html', '/es-request-quote.html', '/he-request-quote.html']);
  const fields = [...form.querySelectorAll('input[id], textarea[id], select[id]')];
  function restoreLanguageHandoff() {
    try {
      const raw = sessionStorage.getItem(handoffKey);
      if (!raw) return;
      sessionStorage.removeItem(handoffKey);
      const draft = JSON.parse(raw);
      if (draft.path !== location.pathname || !Number.isFinite(draft.createdAt) ||
          Date.now() - draft.createdAt > 30 * 60 * 1000 || draft.createdAt > Date.now() ||
          !draft.fields || typeof draft.fields !== 'object') return;
      fields.forEach(field => {
        const value = draft.fields[field.id];
        if (field.type === 'checkbox' && typeof value === 'boolean') field.checked = value;
        else if (field.type !== 'checkbox' && typeof value === 'string') field.value = value;
      });
    } catch (_) { /* Storage may be unavailable; the normal form still works. */ }
  }
  form.closest('body').querySelectorAll('header nav a[lang]').forEach(link => {
    link.addEventListener('click', event => {
      const target = new URL(link.href, location.href);
      if (target.origin !== location.origin || !languagePaths.has(target.pathname)) return;
      // A single handoff belongs to this tab, so always keep the language switch in it.
      if (event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const values = Object.fromEntries(fields.map(field => [field.id,
        field.type === 'checkbox' ? field.checked : field.value]));
      try {
        sessionStorage.setItem(handoffKey, JSON.stringify({
          path: target.pathname, createdAt: Date.now(), fields: values
        }));
        location.assign(target.href);
      } catch (_) {
        event.preventDefault();
        error.textContent = copy.language_failed;
        error.hidden = false;
        error.setAttribute('role', 'alert');
        error.scrollIntoView({ block: 'nearest' });
      }
    });
  });
  const detailed = () => get('request-mode').value === 'detailed';
  const selected = () => (detailed() ? boxes : []).filter(box => box.checked).map(box => ({
    id: box.value, label: box.dataset.label, quantity: get(`qty-${box.value}`).value
  }));
  const textNode = (tag, text) => { const el = document.createElement(tag); el.textContent = text; return el; };
  function datesText() {
    const dates = [get('start').value, get('end').value].filter(Boolean).join(' → ');
    return get('flexible').checked ? `${copy.flex}${dates ? ` (${dates})` : ''}` : dates || copy.pending;
  }
  function refresh() {
    const isDetailed = detailed();
    form.classList.toggle('quote-mode-short', !isDetailed);
    get('quote-short').setAttribute('aria-pressed', String(!isDetailed));
    get('quote-detailed').setAttribute('aria-pressed', String(isDetailed));
    get('quote-service-options').hidden = !isDetailed;
    get('quote-service-options').querySelectorAll('input, textarea').forEach(field => { field.disabled = !isDetailed; });
    get('quote-destination').hidden = !isDetailed;
    get('quote-destination').disabled = !isDetailed;
    get('quote-company').hidden = !isDetailed;
    get('company').disabled = !isDetailed;
    get('email').required = isDetailed;
    const phoneValid = /^[+()\d\s.-]+$/.test(get('phone').value.trim()) && get('phone').value.replace(/\D/g, '').length >= 7;
    get('phone').setCustomValidity(!isDetailed && !get('email').value.trim() && !phoneValid ? copy.contacterror : '');
    if (!button.disabled) button.textContent = !isDetailed && !get('email').value.trim() && phoneValid ? copy.whatsend : isDetailed ? copy.send : copy.shortsend;
    const items = selected();
    ['name', 'country'].forEach(id => get(id).setCustomValidity(get(id).value.trim() || (id === 'country' && !isDetailed) ? '' : `${copy[id]}: ${copy.pending}`));
    boxes[0].setCustomValidity('');
    get('activity').setCustomValidity(items.length || get('activity').value.trim() || (isDetailed && get('service-notes').value.trim()) ? '' : copy.validation);
    boxes.forEach(box => {
      get(`q-${box.value}`).hidden = !box.checked;
      get(`qty-${box.value}`).disabled = !isDetailed || !box.checked;
      get(`qty-${box.value}`).required = isDetailed && box.checked;
    });
    const other = items.some(item => item.id === 'other');
    get('other-wrap').hidden = !other;
    get('other-detail').disabled = !other;
    get('other-detail').required = other;
    get('other-detail').setCustomValidity(other && !get('other-detail').value.trim() ? copy.othererror : '');
    const flexible = get('flexible').checked;
    get('start').required = get('end').required = isDetailed && !flexible;
    get('end').min = get('start').value;
    get('end').setCustomValidity(get('start').value && get('end').value && get('end').value < get('start').value ? copy.enderror : '');
    summary.replaceChildren();
    if (!items.length) summary.append(textNode('p', copy.empty));
    const list = document.createElement('ul');
    items.forEach(item => {
      const li = document.createElement('li');
      li.append(textNode('span', `${item.quantity || '—'} × ${item.label}`));
      const remove = textNode('button', copy.remove);
      remove.type = 'button'; remove.className = 'quote-remove';
      remove.setAttribute('aria-label', `${copy.remove}: ${item.label}`);
      remove.addEventListener('click', () => {
        const box = get(`s-${item.id}`); box.checked = false;
        refresh(); box.focus({ preventScroll: true });
      });
      li.append(remove); list.append(li);
    });
    summary.append(list);
    const dl = document.createElement('dl');
    [[copy.activity, get('activity').value.trim()], [copy.service_notes, get('service-notes').value.trim()]].forEach(([label, value]) => {
      if (value) dl.append(textNode('dt', label), textNode('dd', value));
    });
    [[copy.destination, [get('country').value.trim(),get('city').value.trim()].filter(Boolean).join(' / ') || copy.pending], [copy.dates, datesText()]].forEach(([label, value]) => {
      dl.append(textNode('dt',label), textNode('dd',value));
    });
    summary.append(dl);
    // Service choices may appear in the URL; other fields use the one-use handoff.
    form.closest('body').querySelectorAll('header nav a[lang]').forEach(link => {
      const url = new URL(link.getAttribute('href'), location.href);
      url.searchParams.delete('service'); url.searchParams.delete('services');
      if (items.length) url.searchParams.set('services',items.map(item => item.id).join(','));
      link.href = url.pathname + url.search;
    });
  }
  function message() {
    if (!detailed()) return `${copy.shortsummary}\n\n${get('activity').value.trim()}`;
    const lines = [copy.summarytitle,'',...(get('activity').value.trim() ? [`${copy.activity}:`, get('activity').value.trim(), ''] : []),...(get('service-notes').value.trim() ? [`${copy.service_notes}:`, get('service-notes').value.trim(), ''] : []),...selected().map(item => `${item.quantity} × ${item.label}${item.id === 'other' ? `: ${get('other-detail').value.trim()}` : ''}`),'',`${copy.country}: ${get('country').value.trim()}`,`${copy.city}: ${get('city').value.trim() || '—'}`,`${copy.dates}: ${datesText()}`];
    if (get('notes').value.trim()) lines.push('',`${copy.hours}:`,get('notes').value.trim());
    return lines.join('\n');
  }
  function contactMessage() {
    return `${message()}\n\n${copy.name}: ${get('name').value.trim()}\n${copy.email}: ${get('email').value.trim()}\n${copy.phone}: ${get('phone').value.trim() || '—'}${detailed() ? `\n${copy.company}: ${get('company').value.trim() || '—'}` : ''}`;
  }
  function showFallback() {
    const body = contactMessage();
    get('quote-email').href = `mailto:liranlouzon@gmail.com?subject=${encodeURIComponent(copy.summarytitle)}&body=${encodeURIComponent(body)}`;
    get('quote-whatsapp').href = `https://wa.me/972523954958?text=${encodeURIComponent(body)}`;
    get('quote-fallback').hidden = false;
  }
  form.addEventListener('input', () => { refresh(); if (!get('quote-fallback').hidden) showFallback(); });
  form.addEventListener('change', refresh);
  form.addEventListener('submit', async event => {
    event.preventDefault(); refresh();
    if (!form.checkValidity()) { form.reportValidity(); return; }
    if (!detailed() && !get('email').value.trim()) {
      showFallback();
      window.open(get('quote-whatsapp').href, '_blank', 'noopener');
      return;
    }
    const data = new FormData(form);
    // The established inquiry endpoint reads message, name, email, phone and consent.
    // Put the whole service request in message so it is retained by the current Sheet.
    const submittedSummary = contactMessage();
    data.set('message',submittedSummary);
    data.set('language',document.documentElement.lang);
    data.set('pageUrl',location.href);
    data.set('loadedAt',String(loadedAt));
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(),20000);
    button.disabled = true; button.textContent = copy.sending;
    form.setAttribute('aria-busy','true'); error.hidden = true;
    try {
      const response = await fetch(endpoint,{method:'POST',body:data,signal:controller.signal});
      if (!response.ok) throw new Error('Request not confirmed');
      const result = await response.json();
      if (!result.ok) throw new Error('Request not accepted');
      try { sessionStorage.removeItem(handoffKey); } catch (_) {}
      get('sent-summary').textContent = submittedSummary;
      form.hidden = true; get('quote-success').hidden = false; get('quote-success').focus();
    } catch (_) {
      error.textContent = copy.failed; error.hidden = false; showFallback();
    } finally {
      clearTimeout(timeout); button.disabled = false; button.textContent = copy.send;
      form.removeAttribute('aria-busy');
      refresh();
    }
  });
  get('quote-edit').addEventListener('click', () => {
    get('quote-success').hidden = true; form.hidden = false;
    get('quote-error').hidden = true; get('quote-fallback').hidden = true;
    get('activity').focus();
  });
  get('quote-short').addEventListener('click', () => { get('request-mode').value = 'short'; refresh(); });
  get('quote-detailed').addEventListener('click', () => { get('request-mode').value = 'detailed'; refresh(); });
  const params = new URLSearchParams(location.search);
  const initial = (params.get('services') || params.get('service') || '').split(',');
  boxes.forEach(box => { box.checked = initial.includes(box.value); });
  if (boxes.some(box => box.checked)) get('request-mode').value = 'detailed';
  restoreLanguageHandoff();
  refresh();
})();

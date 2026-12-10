/*
 * LiberCom page behaviour. Reads window.LIBERCOM_CONFIG (config.js) and:
 *   1. fills every [data-bind] with a config value and every [data-href] with a link,
 *   2. points the free-data button at Atli, or shows "Coming soon" if it is off,
 *   3. builds one big button per Global Plus plan, with its price,
 *   4. loads Atli's plan finder ("the panel") once, with a fallback link.
 * No framework, no build step, ES5 so it parses everywhere.
 */
(function () {
  'use strict';

  var config = window.LIBERCOM_CONFIG;
  if (!config) return; // config.js missing: the static fallbacks in index.html stay.

  function get(path) {
    var value = config;
    var parts = path.split('.');
    for (var i = 0; i < parts.length; i++) {
      if (value == null) return undefined;
      value = value[parts[i]];
    }
    return value;
  }

  function each(selector, fn) {
    var list = document.querySelectorAll(selector);
    for (var i = 0; i < list.length; i++) fn(list[i]);
  }

  /** Only absolute https URLs count. Anything else is treated as missing. */
  function httpsUrl(value) {
    if (typeof value !== 'string' || !/^https:\/\/[^\s/]+\.[^\s/]+/i.test(value.trim())) return null;
    try { return new URL(value.trim()).href; } catch (e) { return null; }
  }

  /** url with ?name=value&… appended, skipping empty values. */
  function withParams(url, params) {
    if (!url) return null;
    var parts = [];
    for (var i = 0; i < params.length; i++) {
      if (params[i][1]) parts.push(encodeURIComponent(params[i][0]) + '=' + encodeURIComponent(params[i][1]));
    }
    if (!parts.length) return url;
    return url + (url.indexOf('?') === -1 ? '?' : '&') + parts.join('&');
  }

  var brand = config.brand || {};
  var free = config.freeData || {};
  var global = config.globalPlan || {};

  /* ---- 1. Text and footer links ----------------------------------------- */

  each('[data-bind]', function (el) {
    var value = get(el.getAttribute('data-bind'));
    if (value !== undefined && value !== null && value !== '') el.textContent = String(value);
  });

  each('[data-href]', function (el) {
    var href = httpsUrl(get(el.getAttribute('data-href')));
    if (href) el.setAttribute('href', href);
  });

  each('[data-year]', function (el) { el.textContent = String(new Date().getFullYear()); });

  var canonical = httpsUrl(config.site && config.site.canonicalUrl);
  if (canonical && !document.querySelector('link[rel="canonical"]')) {
    var link = document.createElement('link');
    link.rel = 'canonical';
    link.href = canonical;
    document.head.appendChild(link);
  }

  /* ---- 2. Option 2: free data -------------------------------------------- */

  var freeUrl = free.enabled === true ? withParams(httpsUrl(free.url), [['referral', free.referral]]) : null;
  var freeCard = document.querySelector('[data-free]');
  if (freeCard) freeCard.setAttribute('data-state', freeUrl ? 'available' : 'coming-soon');
  each('[data-free-cta]', function (el) {
    if (freeUrl) {
      el.setAttribute('href', freeUrl);
    } else if (el.parentNode) {
      el.parentNode.removeChild(el);
    }
  });
  each('[data-free-soon]', function (el) { el.hidden = !!freeUrl; });

  /* ---- 3. Option 1: one button per plan, with its price ----------------- */

  function formatPrice(amount, currency, cents) {
    if (typeof amount !== 'number' || !isFinite(amount) || !currency) return '';
    try {
      var whole = !cents && amount % 1 === 0;
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency,
        minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }).format(amount);
    } catch (e) {
      return currency + ' ' + amount.toFixed(2);
    }
  }

  var purchaseUrl = httpsUrl(global.purchaseUrl);
  var plans = global.plans || [];
  each('[data-plan-buttons]', function (box) {
    for (var i = 0; i < plans.length; i++) {
      var plan = plans[i];
      var href = withParams(purchaseUrl, [['destination', plan.destination], ['referral', global.code]]);
      if (!href || !plan.destination || !plan.dataGb) continue;

      var a = document.createElement('a');
      a.className = 'btn btn-plan' + (i === 0 ? ' btn-gold' : ' btn-light');
      a.href = href;
      a.target = '_blank';
      a.rel = 'sponsored noopener';
      a.setAttribute('data-plan', String(plan.dataGb));

      var hint = document.createElement('span');
      hint.className = 'sr-only';
      hint.textContent = 'Global plan: ';
      a.appendChild(hint);
      var size = document.createElement('span');
      size.className = 'plan-size';
      size.textContent = plan.dataGb + ' GB';
      a.appendChild(size);
      var list = formatPrice(plan.price, global.currency, true);
      var deal = plan.discountedPrice < plan.price ? formatPrice(plan.discountedPrice, global.currency, true) : '';
      if (deal || list) {
        var cost = document.createElement('span');
        cost.className = 'plan-price';
        cost.textContent = deal || list;
        a.appendChild(cost);
      }
      if (deal && list) {
        var was = document.createElement('s');
        was.className = 'plan-was';
        was.innerHTML = '<span class="sr-only">instead of </span>';
        was.appendChild(document.createTextNode(list));
        a.appendChild(was);
      }
      var days = document.createElement('span');
      days.className = 'plan-days';
      days.textContent = plan.days ? plan.days + ' days' : '';
      a.appendChild(days);
      a.insertAdjacentHTML('beforeend', '<svg class="icon" aria-hidden="true" viewBox="0 0 20 20"><path d="M7 13 13 7m0 0H8m5 0v5"/></svg>');
      box.appendChild(a);
    }
  });

  each('[data-price-note]', function (el) {
    var any = false;
    for (var i = 0; i < plans.length; i++) if (formatPrice(plans[i].price, global.currency)) any = true;
    el.hidden = !any;
  });

  // "With … % off" note: only when at least one plan shows a discounted price.
  var discounted = false;
  for (var d = 0; d < plans.length; d++) if (plans[d].discountedPrice < plans[d].price) discounted = true;
  each(discounted ? '[data-price-list]' : '[data-price-deal]', function (el) {
    if (el.parentNode) el.parentNode.removeChild(el);
  });
  each('[data-price-deal]', function (el) { el.hidden = false; });

  /* ---- Side note: Starlink Wi-Fi on Liberty Island ---------------------- */

  var starlink = config.starlink || {};
  var monthly = formatPrice(starlink.pricePerMonth, starlink.currency);
  if (monthly) each('[data-starlink-price]', function (el) { el.textContent = monthly; });

  // Only relative paths to this site's own files: the page loads nothing from elsewhere.
  var photos = (starlink.photos || []).filter(function (p) {
    return p && typeof p.src === 'string' && /^[\w./-]+$/.test(p.src) && p.src.indexOf('..') === -1;
  });
  each('[data-starlink-photos]', function (box) {
    for (var i = 0; i < photos.length && i < 3; i++) {
      var img = document.createElement('img');
      img.src = photos[i].src;
      img.alt = photos[i].alt || '';
      img.loading = 'lazy';
      img.decoding = 'async';
      box.appendChild(img);
    }
    box.hidden = !box.children.length;
    if (!box.hidden && box.parentNode) box.parentNode.classList.add('has-photos');
  });

  /* ---- 4. The panel: Atli's plan finder ---------------------------------- */

  var widget = config.widget || {};
  var section = document.querySelector('[data-widget-section]');
  var frame = document.querySelector('[data-widget-frame]');
  var fallback = document.querySelector('[data-widget-fallback]');
  var status = document.querySelector('[data-widget-status]');
  var scriptUrl = httpsUrl(widget.scriptUrl);

  each('[data-widget-link]', function (el) {
    var href = withParams(httpsUrl(brand.partnerUrl) || 'https://heyatli.com/', [['referral', widget.referral]]);
    if (href) el.setAttribute('href', href);
  });

  function setWidgetState(state) {
    if (!frame || frame.getAttribute('data-state') === 'ready') return;
    frame.setAttribute('data-state', state);
    if (fallback) fallback.hidden = state !== 'failed';
    if (status && state === 'ready') status.textContent = 'eSIM plans loaded.';
    if (status && state === 'failed') status.textContent = 'The plan finder could not be loaded. A link to Atli’s website is shown instead.';
  }

  function mountWidget() {
    if (!frame) return;
    if (!scriptUrl) { setWidgetState('failed'); return; }

    // The frame posts 'atli:resize' once it has rendered: our "it works" signal.
    var origin = new URL(scriptUrl).origin;
    window.addEventListener('message', function (event) {
      if (event.origin !== origin) return;
      var data = event.data;
      if (data && typeof data === 'object' && data.type === 'atli:resize') setWidgetState('ready');
    });

    // Load once, even if this file were somehow included twice.
    if (window.HeyAtli || document.querySelector('script[data-atli-widget]')) return;

    var script = document.createElement('script');
    script.src = scriptUrl;
    script.async = true;
    script.setAttribute('data-atli-widget', '');
    script.setAttribute('data-target', '#atli-esim-widget');
    script.setAttribute('data-title', 'Atli eSIM plans by destination');
    if (widget.theme) script.setAttribute('data-theme', widget.theme);
    if (widget.themePriority) script.setAttribute('data-theme-priority', widget.themePriority);
    if (widget.referral) script.setAttribute('data-referral', widget.referral);
    var cssUrl = httpsUrl(widget.cssUrl);
    if (cssUrl) script.setAttribute('data-css', cssUrl);
    script.onerror = function () { setWidgetState('failed'); };
    document.body.appendChild(script);

    // The iframe is lazy, so the clock only starts once the panel is near the screen.
    var wait = Number(widget.fallbackAfterMs) || 15000;
    function startClock() {
      setTimeout(function () {
        if (frame.getAttribute('data-state') !== 'ready') setWidgetState('failed');
      }, wait);
    }
    if ('IntersectionObserver' in window) {
      var seen = new IntersectionObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) {
          if (entries[i].isIntersecting) { seen.disconnect(); startClock(); return; }
        }
      }, { rootMargin: '200px 0px' });
      seen.observe(frame);
    } else {
      startClock();
    }
  }

  if (widget.enabled === false) {
    if (section && section.parentNode) section.parentNode.removeChild(section);
  } else {
    mountWidget();
  }
})();

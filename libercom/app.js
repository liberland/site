/*
 * LiberCom page behaviour. Reads window.LIBERCOM_CONFIG (config.js) and:
 *   1. fills every [data-bind] with a config value and every [data-href] with a link,
 *   2. points the free-data button at Atli, or shows "Coming soon" if it is off,
 *   3. builds one big button per Global Plus plan.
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

  /* ---- 2. Option 1: free data -------------------------------------------- */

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

  /* ---- 3. Option 2: one button per plan ---------------------------------- */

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
      var days = document.createElement('span');
      days.className = 'plan-days';
      days.textContent = plan.days ? plan.days + ' days' : '';
      a.appendChild(size);
      a.appendChild(days);
      a.insertAdjacentHTML('beforeend', '<svg class="icon" aria-hidden="true" viewBox="0 0 20 20"><path d="M7 13 13 7m0 0H8m5 0v5"/></svg>');
      box.appendChild(a);
    }
  });
})();

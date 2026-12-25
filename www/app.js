/* ==========================================================================
   راصد البورصة — منطق التطبيق (Vanilla JS، بدون أي مفاتيح أو أسرار)
   ========================================================================== */
(function () {
  'use strict';

  var APP_NAME = 'راصد البورصة';

  var STORAGE_KEYS = {
    watchlist: 'rased.egx.watchlist.v1',
    portfolio: 'rased.egx.portfolio.v1',
    settings: 'rased.egx.settings.v1',
    liveCache: 'rased.egx.liveCache.v1'
  };

  var STATE_DEFS = {
    buy: { key: 'buy', emoji: '🟢', label: 'اشترِ الآن', priority: 0 },
    wait: { key: 'wait', emoji: '🟡', label: 'انتظر التراجع', priority: 1 },
    sell: { key: 'sell', emoji: '🔴', label: 'لا تشترِ / بيع', priority: 2 },
    watch: { key: 'watch', emoji: '⚪', label: 'راقب فقط', priority: 3 }
  };

  var STATE_KEYS = ['buy', 'wait', 'sell', 'watch'];

  var TREND_LABELS = {
    up: 'صاعد',
    down: 'هابط',
    sideways: 'عرضي',
    unknown: 'غير محدد'
  };

  var MARKET_OPEN_MINUTES = 10 * 60;
  var MARKET_CLOSE_MINUTES = 14 * 60 + 30;
  var MAX_STOCKS = 300;
  var LIVE_CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
  var API_TIMEOUT_MS = 15000;

  /* ------------------------------------------------------------------------
     بيانات تجريبية (للوضع التجريبي فقط — لا تُستخدم أبداً كبيانات حية)
     ------------------------------------------------------------------------ */
  var DEMO_INDICES = [
    { code: 'EGX30', name: 'مؤشر EGX30', value: 32450.18, change: 198.62, changePercent: 0.616 },
    { code: 'EGX70', name: 'مؤشر EGX70', value: 9865.4, change: -31.75, changePercent: -0.321 }
  ];

  var DEMO_STOCKS = [
    { symbol: 'COMI', name: 'البنك التجاري الدولي – مصر', sector: 'بنوك', price: 86.4, prevClose: 84.75, open: 85.0, high: 86.9, low: 84.9, volume: 5420000, trend: 'up', sma20: 83.2, sma50: 79.8, rsi: 61.5, support: 83.5, resistance: 91.5, atr: 2.1 },
    { symbol: 'HRHO', name: 'المجموعة المالية هيرميس القابضة', sector: 'خدمات مالية', price: 24.8, prevClose: 23.9, open: 24.1, high: 25.0, low: 23.95, volume: 8100000, trend: 'up', sma20: 23.4, sma50: 21.9, rsi: 72.5, support: 23.2, resistance: 26.5, atr: 0.75 },
    { symbol: 'ETEL', name: 'المصرية للاتصالات', sector: 'اتصالات', price: 52.3, prevClose: 51.1, open: 51.3, high: 52.45, low: 51.05, volume: 3200000, trend: 'up', sma20: 49.8, sma50: 47.2, rsi: 66.0, support: 49.5, resistance: 52.4, atr: 1.3 },
    { symbol: 'SWDY', name: 'السويدي إلكتريك', sector: 'صناعة', price: 44.7, prevClose: 43.55, open: 43.8, high: 45.0, low: 43.6, volume: 2700000, trend: 'up', sma20: 42.9, sma50: 40.3, rsi: 58.0, support: 42.5, resistance: 47.8, atr: 1.25 },
    { symbol: 'TMGH', name: 'مجموعة طلعت مصطفى القابضة', sector: 'عقارات', price: 56.2, prevClose: 54.8, open: 55.0, high: 56.5, low: 54.9, volume: 6800000, trend: 'up', sma20: 53.5, sma50: 50.1, rsi: 59.5, support: 52.8, resistance: 60.5, atr: 1.65 },
    { symbol: 'ABUK', name: 'أبو قير للأسمدة', sector: 'كيماويات', price: 61.6, prevClose: 60.2, open: 60.4, high: 62.0, low: 60.1, volume: 1300000, trend: 'up', sma20: 59.4, sma50: 57.8, rsi: 56.2, support: 58.6, resistance: 65.5, atr: 1.6 },
    { symbol: 'EAST', name: 'الشرقية للدخان', sector: 'سلع استهلاكية', price: 34.85, prevClose: 33.7, open: 33.9, high: 35.2, low: 33.8, volume: 2100000, trend: 'up', sma20: 32.8, sma50: 31.0, rsi: 68.5, support: 32.2, resistance: 35.0, atr: 0.95 },
    { symbol: 'MFPC', name: 'مصر لإنتاج الأسمدة (موبكو)', sector: 'كيماويات', price: 78.9, prevClose: 77.1, open: 77.5, high: 79.5, low: 77.2, volume: 1100000, trend: 'up', sma20: 75.3, sma50: 72.1, rsi: 71.8, support: 74.0, resistance: 82.0, atr: 2.3 },
    { symbol: 'SKPC', name: 'سيدي كرير للبتروكيماويات', sector: 'بتروكيماويات', price: 17.35, prevClose: 16.7, open: 16.8, high: 17.5, low: 16.75, volume: 4200000, trend: 'up', sma20: 16.4, sma50: 15.6, rsi: 67.2, support: 15.9, resistance: 17.5, atr: 0.55 },
    { symbol: 'AMOC', name: 'الإسكندرية للزيوت المعدنية', sector: 'طاقة', price: 8.95, prevClose: 9.25, open: 9.2, high: 9.3, low: 8.9, volume: 5300000, trend: 'down', sma20: 9.4, sma50: 9.8, rsi: 36.5, support: 8.7, resistance: 9.45, atr: 0.3 },
    { symbol: 'ESRS', name: 'حديد عز', sector: 'صناعة', price: 31.4, prevClose: 32.8, open: 32.5, high: 32.7, low: 31.2, volume: 3900000, trend: 'down', sma20: 33.5, sma50: 35.2, rsi: 31.8, support: 31.0, resistance: 33.5, atr: 1.1 },
    { symbol: 'ORWE', name: 'النساجون الشرقيون', sector: 'سلع معمرة', price: 12.15, prevClose: 12.5, open: 12.45, high: 12.55, low: 12.1, volume: 2000000, trend: 'down', sma20: 12.7, sma50: 13.4, rsi: 38.2, support: 12.0, resistance: 12.8, atr: 0.35 },
    { symbol: 'PHDC', name: 'بالم هيلز للتعمير', sector: 'عقارات', price: 5.42, prevClose: 5.65, open: 5.6, high: 5.66, low: 5.39, volume: 9800000, trend: 'down', sma20: 5.7, sma50: 6.0, rsi: 34.0, support: 5.3, resistance: 5.65, atr: 0.18 },
    { symbol: 'OCDI', name: 'السادس من أكتوبر للتنمية (سوديك)', sector: 'عقارات', price: 18.75, prevClose: 18.7, open: 18.72, high: 18.95, low: 18.55, volume: 1200000, trend: 'sideways', sma20: 18.7, sma50: 18.8, rsi: 50.4, support: 18.1, resistance: 19.4, atr: 0.45 },
    { symbol: 'EKHO', name: 'مصر الكويت القابضة', sector: 'استثمار', price: 71.5, prevClose: 71.6, open: 71.55, high: 72.3, low: 71.1, volume: 800000, trend: 'sideways', sma20: 71.4, sma50: 71.7, rsi: 49.1, support: 69.8, resistance: 73.2, atr: 1.4 },
    { symbol: 'CIEB', name: 'كريدي أجريكول مصر', sector: 'بنوك', price: 142.6, prevClose: 142.1, open: 142.2, high: 143.3, low: 141.9, volume: 650000, trend: null, sma20: null, sma50: null, rsi: 52.0, support: null, resistance: null, atr: null },
    { symbol: 'JUFO', name: 'جهينة للصناعات الغذائية', sector: 'أغذية ومشروبات', price: 12.85, prevClose: 12.5, open: 12.55, high: 13.0, low: 12.48, volume: 1900000, trend: 'up', sma20: 12.3, sma50: 11.9, rsi: 60.3, support: 11.9, resistance: 13.6, atr: 0.4 },
    { symbol: 'ISPH', name: 'ابن سينا فارما', sector: 'رعاية صحية', price: 9.1, prevClose: 8.74, open: 8.8, high: 9.18, low: 8.76, volume: 3100000, trend: 'up', sma20: 8.55, sma50: 8.2, rsi: 71.6, support: 8.35, resistance: 9.35, atr: 0.3 },
    { symbol: 'ADIB', name: 'مصرف أبوظبي الإسلامي – مصر', sector: 'بنوك إسلامية', price: 38.9, prevClose: 37.8, open: 38.0, high: 39.3, low: 37.9, volume: 1500000, trend: 'up', sma20: 37.2, sma50: 35.6, rsi: 62.8, support: 36.8, resistance: 42.0, atr: 1.15 },
    { symbol: 'FWRY', name: 'فوري لتكنولوجيا البنوك', sector: 'تكنولوجيا مالية', price: 9.65, prevClose: 9.28, open: 9.3, high: 9.72, low: 9.25, volume: 7400000, trend: 'up', sma20: 9.05, sma50: 8.7, rsi: 64.5, support: 8.9, resistance: 10.4, atr: 0.3 }
  ];

  var API_SAMPLE = [
    '{',
    '  "source": "My EGX API",',
    '  "asOf": "2026-12-25T10:30:00+02:00",',
    '  "indices": [',
    '    { "code": "EGX30", "value": 32450.18, "change": 198.62, "changePercent": 0.62 },',
    '    { "code": "EGX70", "value": 9865.40, "change": -31.75, "changePercent": -0.32 }',
    '  ],',
    '  "stocks": [',
    '    {',
    '      "symbol": "COMI",',
    '      "name": "البنك التجاري الدولي – مصر",',
    '      "sector": "بنوك",',
    '      "price": 86.40,',
    '      "prevClose": 84.75,',
    '      "open": 85.00, "high": 86.90, "low": 84.90,',
    '      "volume": 5420000,',
    '      "trend": "up",',
    '      "sma20": 83.20, "sma50": 79.80,',
    '      "rsi": 61.5,',
    '      "support": 83.50,',
    '      "resistance": 91.50,',
    '      "atr": 2.10',
    '    }',
    '  ]',
    '}'
  ].join('\n');

  /* ------------------------------------------------------------------------
     حالة التطبيق والمراجع
     ------------------------------------------------------------------------ */
  var state = {
    tab: 'scanner',
    mode: 'demo',
    snapshot: null,
    stale: false,
    loading: false,
    error: null,
    settings: { apiUrl: '', apiKey: '' },
    watchlist: [],
    portfolio: [],
    filter: 'all',
    search: '',
    sort: 'priority',
    detailSymbol: null,
    session: null,
    fetchSeq: 0,
    lastFocus: null,
    toastTimer: null,
    calc: { capital: 50000, riskPct: 1 }
  };

  var els = {};

  function cacheDom() {
    var ids = [
      'headerMode', 'refreshBtn', 'headerSettingsBtn', 'sourceBanner',
      'view-scanner', 'view-watchlist', 'view-portfolio', 'view-settings',
      'sessionCard', 'indicesStrip', 'indicesSourceTag', 'searchInput', 'sortSelect',
      'filterChips', 'scannerMeta', 'stockList', 'watchlistCount', 'watchlistContent',
      'portfolioDemoTag', 'portfolioSummary', 'holdingsList', 'holdingForm', 'holdingId',
      'holdingSymbol', 'holdingQty', 'holdingAvg', 'holdingNote', 'holdingFormError',
      'holdingFormMode', 'holdingSubmitBtn', 'holdingCancelBtn', 'holdingFormTitle',
      'symbolOptions', 'settingsModeBadge', 'settingsStatus', 'settingsForm', 'apiUrlInput',
      'apiKeyInput', 'settingsError', 'saveApiBtn', 'demoModeBtn', 'apiSample',
      'exportJsonBtn', 'exportCsvBtn', 'copyJsonBtn', 'importFileBtn', 'backupFileInput',
      'restoreTextarea', 'restoreTextBtn', 'backupStatus',
      'detailModal', 'detailPanel', 'detailContent', 'toast'
    ];
    ids.forEach(function (id) {
      els[id] = document.getElementById(id);
    });
    els.views = Array.prototype.slice.call(document.querySelectorAll('.view'));
    els.navItems = Array.prototype.slice.call(document.querySelectorAll('.nav-item'));
  }

  /* ------------------------------------------------------------------------
     أدوات مساعدة عامة
     ------------------------------------------------------------------------ */
  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function toLatinDigits(value) {
    var arabic = '٠١٢٣٤٥٦٧٨٩';
    var persian = '۰۱۲۳۴۵۶۷۸۹';
    return String(value).replace(/[٠-٩۰-۹]/g, function (ch) {
      var idx = arabic.indexOf(ch);
      if (idx >= 0) return String(idx);
      idx = persian.indexOf(ch);
      return idx >= 0 ? String(idx) : ch;
    });
  }

  function parseNumber(value) {
    if (value === null || value === undefined || value === '') return null;
    if (typeof value === 'number') return Number.isFinite(value) ? value : null;
    var s = toLatinDigits(String(value)).trim();
    if (!s) return null;
    s = s.replace(/[٪%]/g, '').replace(/[,\s\u00A0]/g, '');
    if (/^\(.*\)$/.test(s)) s = '-' + s.slice(1, -1);
    var n = Number(s);
    return Number.isFinite(n) ? n : null;
  }

  function positiveNumber(value) {
    var n = parseNumber(value);
    return n !== null && n > 0 ? n : null;
  }

  function firstDefined(obj, keys) {
    if (!obj || typeof obj !== 'object') return null;
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        var value = obj[key];
        if (value !== undefined && value !== null && value !== '') return value;
      }
    }
    return null;
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function storageGet(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (err) {
      return fallback;
    }
  }

  function storageSet(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      if (els.toast) showToast('تعذر الحفظ المحلي على الجهاز.', 'error');
      return false;
    }
  }

  function storageRemove(key) {
    try {
      window.localStorage.removeItem(key);
    } catch (err) {
      /* تجاهل: التخزين غير متاح */
    }
  }

  function uniqueStrings(list) {
    var seen = {};
    var out = [];
    (Array.isArray(list) ? list : []).forEach(function (item) {
      var value = String(item === null || item === undefined ? '' : item).trim();
      if (!value || seen[value]) return;
      seen[value] = true;
      out.push(value);
    });
    return out;
  }

  function normalizeArabic(value) {
    var s = String(value === null || value === undefined ? '' : value).toLowerCase();
    s = s.replace(/[\u064B-\u065F\u0670\u0640]/g, '');
    s = s.replace(/[أإآٱ]/g, 'ا');
    s = s.replace(/ى/g, 'ي');
    s = s.replace(/ة/g, 'ه');
    s = s.replace(/ؤ/g, 'و');
    s = s.replace(/ئ/g, 'ي');
    return s.trim();
  }

  function normalizeSymbol(value) {
    return String(value === null || value === undefined ? '' : value)
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9.\-]/g, '')
      .slice(0, 12);
  }

  function cleanText(value, maxLength, fallback) {
    if (value === null || value === undefined) return fallback || '';
    var s = String(value).replace(/\s+/g, ' ').trim();
    if (!s) return fallback || '';
    if (maxLength && s.length > maxLength) s = s.slice(0, maxLength);
    return s;
  }

  /* ------------------------------------------------------------------------
     تنسيق الأرقام والتواريخ
     ------------------------------------------------------------------------ */
  var numberFormatters = {};
  var cairoDateTimeFormatter = null;
  var cairoClockFormatter = null;
  var cairoPartsFormatter = null;

  function formatNumber(value, digits) {
    var n = parseNumber(value);
    if (n === null) return '—';
    var d = typeof digits === 'number' ? digits : 2;
    var key = 'n' + d;
    if (!numberFormatters[key]) {
      numberFormatters[key] = new Intl.NumberFormat('en-US', {
        minimumFractionDigits: d,
        maximumFractionDigits: d
      });
    }
    if (Math.abs(n) < 0.00000005) n = 0;
    return numberFormatters[key].format(n);
  }

  function priceDigits(value) {
    var n = Math.abs(Number(value));
    return n > 0 && n < 1 ? 3 : 2;
  }

  function formatPrice(value) {
    var n = parseNumber(value);
    if (n === null) return '—';
    return formatNumber(n, priceDigits(n));
  }

  function formatSigned(value, digits, suffix) {
    var n = parseNumber(value);
    if (n === null) return '—';
    if (Math.abs(n) < 0.00000005) n = 0;
    var d = typeof digits === 'number' ? digits : 2;
    var sign = n > 0 ? '+' : '';
    return sign + formatNumber(n, d) + (suffix || '');
  }

  function formatPercent(value, digits) {
    var n = parseNumber(value);
    if (n === null) return '—';
    var d = typeof digits === 'number' ? digits : 2;
    return formatSigned(n, d, '%');
  }

  function changeClass(value) {
    var n = parseNumber(value);
    if (n === null || Math.abs(n) < 0.00000005) return 'flat';
    return n > 0 ? 'pos' : 'neg';
  }

  function formatVolume(value) {
    var n = positiveNumber(value);
    if (n === null) return '—';
    if (n >= 1000000000) return formatNumber(n / 1000000000, 2) + ' مليار';
    if (n >= 1000000) return formatNumber(n / 1000000, 2) + ' مليون';
    if (n >= 1000) return formatNumber(n / 1000, 1) + ' ألف';
    return formatNumber(n, 0);
  }

  function parseDateValue(value) {
    if (value === null || value === undefined || value === '') return null;
    if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) return null;
      var ms = value < 100000000000 ? value * 1000 : value;
      var dNum = new Date(ms);
      return isNaN(dNum.getTime()) ? null : dNum;
    }
    var s = String(value).trim();
    if (/^\d{10,13}$/.test(s)) {
      var n = Number(s);
      var dNumeric = new Date(n < 100000000000 ? n * 1000 : n);
      return isNaN(dNumeric.getTime()) ? null : dNumeric;
    }
    var d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
  }

  function formatCairoDateTime(value) {
    var d = parseDateValue(value);
    if (!d) return '—';
    try {
      if (!cairoDateTimeFormatter) {
        cairoDateTimeFormatter = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
          timeZone: 'Africa/Cairo',
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
          hour12: true
        });
      }
      return cairoDateTimeFormatter.format(d);
    } catch (err) {
      return d.toISOString();
    }
  }

  function formatCairoTime(value) {
    var d = parseDateValue(value);
    if (!d) return '—';
    try {
      if (!cairoClockFormatter) {
        cairoClockFormatter = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
          timeZone: 'Africa/Cairo',
          hour: '2-digit',
          minute: '2-digit',
          hour12: true
        });
      }
      return cairoClockFormatter.format(d);
    } catch (err) {
      return '—';
    }
  }

  /* ------------------------------------------------------------------------
     جلسة البورصة المصرية بتوقيت القاهرة
     الأحد–الخميس: 10:00 ص – 2:30 م (لا يشمل جدول العطلات الرسمية)
     ------------------------------------------------------------------------ */
  var DAY_ORDER = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var DAY_AR = {
    Sun: 'الأحد',
    Mon: 'الاثنين',
    Tue: 'الثلاثاء',
    Wed: 'الأربعاء',
    Thu: 'الخميس',
    Fri: 'الجمعة',
    Sat: 'السبت'
  };

  function getCairoParts(date) {
    try {
      if (!cairoPartsFormatter) {
        cairoPartsFormatter = new Intl.DateTimeFormat('en-US', {
          timeZone: 'Africa/Cairo',
          weekday: 'short',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hourCycle: 'h23'
        });
      }
      var map = {};
      cairoPartsFormatter.formatToParts(date).forEach(function (part) {
        if (part.type !== 'literal') map[part.type] = part.value;
      });
      var hour = Number(map.hour);
      if (hour === 24) hour = 0;
      return {
        weekday: map.weekday,
        year: Number(map.year),
        month: Number(map.month),
        day: Number(map.day),
        hour: hour,
        minute: Number(map.minute),
        second: Number(map.second)
      };
    } catch (err) {
      return {
        weekday: DAY_ORDER[date.getDay()],
        year: date.getFullYear(),
        month: date.getMonth() + 1,
        day: date.getDate(),
        hour: date.getHours(),
        minute: date.getMinutes(),
        second: date.getSeconds()
      };
    }
  }

  function formatClockFromParts(parts) {
    var hour12 = parts.hour % 12;
    if (hour12 === 0) hour12 = 12;
    var suffix = parts.hour < 12 ? 'ص' : 'م';
    return hour12 + ':' + pad2(parts.minute) + ' ' + suffix;
  }

  function nextOpenLabel(currentWeekday) {
    var idx = DAY_ORDER.indexOf(currentWeekday);
    if (idx < 0) return 'قريباً';
    for (var i = 1; i <= 7; i++) {
      var wd = DAY_ORDER[(idx + i) % 7];
      if (wd !== 'Fri' && wd !== 'Sat') {
        if (i === 1) return 'غداً';
        return 'يوم ' + DAY_AR[wd];
      }
    }
    return 'قريباً';
  }

  function formatRemaining(minutes) {
    var m = Math.max(1, Math.round(minutes));
    var h = Math.floor(m / 60);
    var rest = m % 60;
    if (h > 0) return h + ' س' + (rest > 0 ? ' ' + rest + ' د' : '');
    return rest + ' د';
  }

  function computeMarketSession(now) {
    var date = now instanceof Date ? now : new Date();
    var parts = getCairoParts(date);
    var totalMinutes = parts.hour * 60 + parts.minute;
    var isWeekend = parts.weekday === 'Fri' || parts.weekday === 'Sat';
    var status;
    var label;
    var detail;

    if (isWeekend) {
      status = 'weekend';
      label = 'عطلة نهاية الأسبوع';
      detail = 'السوق مغلق؛ تفتح الجلسة القادمة ' + nextOpenLabel(parts.weekday) + ' 10:00 ص بتوقيت القاهرة.';
    } else if (totalMinutes < MARKET_OPEN_MINUTES) {
      status = 'closed';
      label = 'مغلقة الآن';
      detail = 'لم تبدأ جلسة اليوم بعد؛ تفتح 10:00 ص بتوقيت القاهرة.';
    } else if (totalMinutes >= MARKET_CLOSE_MINUTES) {
      status = 'closed';
      label = 'مغلقة الآن';
      detail = 'انتهت جلسة اليوم؛ تفتح الجلسة القادمة ' + nextOpenLabel(parts.weekday) + ' 10:00 ص بتوقيت القاهرة.';
    } else {
      status = 'open';
      label = 'السوق مفتوحة الآن';
      detail = 'تغلق الجلسة 2:30 م بتوقيت القاهرة — متبقٍ ' + formatRemaining(MARKET_CLOSE_MINUTES - totalMinutes) + '.';
    }

    return {
      status: status,
      label: label,
      detail: detail,
      isWeekend: isWeekend,
      cairoTime: formatClockFromParts(parts),
      weekdayAr: DAY_AR[parts.weekday] || '',
      cairoParts: parts
    };
  }

  function currentSession() {
    if (!state.session) state.session = computeMarketSession(new Date());
    return state.session;
  }

  /* ------------------------------------------------------------------------
     تطبيع بيانات API (مرن مع الأسماء الشائعة، دون اختلاق أي قيمة)
     ------------------------------------------------------------------------ */
  function normalizeTrend(value) {
    if (value === null || value === undefined) return null;
    var s = String(value).trim().toLowerCase();
    if (!s) return null;
    if (s === 'up' || s === 'uptrend' || s === 'bullish' || s === 'bull' || s === 'صاعد' || s === 'صاعدة' || s === 'اتجاه صاعد') return 'up';
    if (s === 'down' || s === 'downtrend' || s === 'bearish' || s === 'bear' || s === 'هابط' || s === 'هابطة' || s === 'اتجاه هابط') return 'down';
    if (s === 'sideways' || s === 'flat' || s === 'range' || s === 'neutral' || s === 'عرضي' || s === 'جانبي' || s === 'متردد' || s === 'محايد') return 'sideways';
    return null;
  }

  function firstPositive(obj, keys) {
    for (var i = 0; i < keys.length; i++) {
      if (obj && Object.prototype.hasOwnProperty.call(obj, keys[i])) {
        var n = positiveNumber(obj[keys[i]]);
        if (n !== null) return n;
      }
    }
    return null;
  }

  function firstNumeric(obj, keys) {
    for (var i = 0; i < keys.length; i++) {
      if (obj && Object.prototype.hasOwnProperty.call(obj, keys[i])) {
        var n = parseNumber(obj[keys[i]]);
        if (n !== null) return n;
      }
    }
    return null;
  }

  function normalizeApiStock(raw, fallbackUpdatedAt) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    var symbol = normalizeSymbol(firstDefined(raw, ['symbol', 'code', 'ticker', 'stock', 'id']));
    if (!symbol) return null;

    var name = cleanText(firstDefined(raw, ['name', 'nameAr', 'arabicName', 'companyName', 'company', 'title']), 80, symbol);
    var sector = cleanText(firstDefined(raw, ['sector', 'industry', 'sectorName', 'category']), 40, 'غير محدد');
    var price = firstPositive(raw, ['price', 'last', 'lastPrice', 'ltp', 'currentPrice', 'close', 'closePrice', 'marketPrice']);
    var prevClose = firstPositive(raw, ['prevClose', 'previousClose', 'prev_close', 'prev_price', 'previous_price', 'prev']);
    var open = firstPositive(raw, ['open', 'openPrice', 'openingPrice']);
    var high = firstPositive(raw, ['high', 'highPrice', 'dayHigh', 'high_price']);
    var low = firstPositive(raw, ['low', 'lowPrice', 'dayLow', 'low_price']);
    var volume = firstNumeric(raw, ['volume', 'vol', 'tradeVolume', 'tradedVolume', 'quantity']);
    if (volume !== null && volume < 0) volume = null;

    var change = firstNumeric(raw, ['change', 'priceChange', 'changeValue', 'dailyChange']);
    var changePercent = firstNumeric(raw, ['changePercent', 'changePct', 'change_percent', 'pctChange', 'percentChange', 'changePercentage', 'change_percentage']);
    if (price !== null && prevClose !== null) {
      if (change === null) change = price - prevClose;
      if (changePercent === null) changePercent = ((price - prevClose) / prevClose) * 100;
    }

    var rsi = firstNumeric(raw, ['rsi', 'rsi14', 'rsi_14', 'RSI']);
    if (rsi !== null && (rsi < 0 || rsi > 100)) rsi = null;

    var updatedAtRaw = firstDefined(raw, ['updatedAt', 'updated_at', 'time', 'timestamp', 'asOf']);
    var updatedAtDate = parseDateValue(updatedAtRaw);
    var updatedAt = updatedAtDate ? updatedAtDate.toISOString() : fallbackUpdatedAt;

    return {
      symbol: symbol,
      name: name,
      sector: sector,
      price: price,
      prevClose: prevClose,
      open: open,
      high: high,
      low: low,
      volume: volume,
      change: change,
      changePercent: changePercent,
      trend: normalizeTrend(firstDefined(raw, ['trend', 'direction', 'trendDirection', 'marketTrend'])),
      sma20: firstPositive(raw, ['sma20', 'sma_20', 'ma20', 'ma_20']),
      sma50: firstPositive(raw, ['sma50', 'sma_50', 'ma50', 'ma_50']),
      rsi: rsi,
      support: firstPositive(raw, ['support', 'supportLevel', 'support_level']),
      resistance: firstPositive(raw, ['resistance', 'resistanceLevel', 'resistance_level']),
      atr: firstPositive(raw, ['atr', 'atr14', 'atr_14']),
      updatedAt: updatedAt
    };
  }

  function normalizeIndexCode(item, fallbackCode) {
    var text = String(
      (item && (item.code || item.symbol || item.ticker || item.name)) || fallbackCode || ''
    ).toUpperCase().replace(/\s+/g, '');
    if (text.indexOf('EGX30') >= 0 || text === 'EGX30' || text === '30') return 'EGX30';
    if (text.indexOf('EGX70') >= 0 || text === 'EGX70' || text === '70') return 'EGX70';
    return null;
  }

  function normalizeIndices(raw) {
    if (!raw || typeof raw !== 'object') return [];
    var entries = [];
    if (Array.isArray(raw)) {
      raw.forEach(function (item) {
        if (item && typeof item === 'object') entries.push({ item: item, key: null });
      });
    } else {
      Object.keys(raw).forEach(function (key) {
        var value = raw[key];
        if (value && typeof value === 'object' && !Array.isArray(value)) {
          entries.push({ item: value, key: key });
        } else if (typeof value === 'number' || typeof value === 'string') {
          entries.push({ item: { value: value }, key: key });
        }
      });
    }

    var found = {};
    entries.forEach(function (entry) {
      var item = entry.item;
      var code = normalizeIndexCode(item, entry.key);
      if (!code || found[code]) return;
      var value = firstPositive(item, ['value', 'last', 'price', 'level', 'close', 'index', 'current']);
      if (value === null) return;
      var change = firstNumeric(item, ['change', 'changeValue', 'priceChange', 'dailyChange']);
      var changePercent = firstNumeric(item, ['changePercent', 'changePct', 'change_percent', 'pctChange', 'percentChange']);
      var prevClose = firstPositive(item, ['prevClose', 'previousClose', 'prev_close']);
      if (change === null && changePercent !== null) {
        var prev = value / (1 + changePercent / 100);
        if (Number.isFinite(prev) && prev > 0) change = value - prev;
      }
      if (changePercent === null && change !== null) {
        var base = prevClose !== null ? prevClose : value - change;
        if (base > 0) changePercent = (change / base) * 100;
      }
      var fallbackName = code === 'EGX30' ? 'مؤشر EGX30' : 'مؤشر EGX70';
      found[code] = {
        code: code,
        name: cleanText(item.name, 40, fallbackName),
        value: value,
        change: change,
        changePercent: changePercent
      };
    });

    return ['EGX30', 'EGX70'].map(function (code) { return found[code]; }).filter(Boolean);
  }

  function sourceLabel(value, fallbackUrl) {
    if (value && typeof value === 'object') {
      value = value.name || value.title || value.provider || '';
    }
    var s = cleanText(value, 60, '');
    if (s) return s;
    try {
      return new URL(fallbackUrl).hostname;
    } catch (err) {
      return 'مصدر مخصص';
    }
  }

  function normalizeApiPayload(payload, url) {
    if (payload === null || payload === undefined || typeof payload !== 'object') {
      throw new Error('استجابة API غير صالحة.');
    }

    var container = payload;
    var rawStocks = null;
    if (Array.isArray(payload)) {
      rawStocks = payload;
    } else {
      if (payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)) {
        if (!Array.isArray(payload.stocks) && (Array.isArray(payload.data.stocks) || Array.isArray(payload.data))) {
          container = payload.data;
        }
      }
      if (Array.isArray(container.stocks)) rawStocks = container.stocks;
      else if (Array.isArray(container)) rawStocks = container;
      else if (Array.isArray(payload.stocks)) rawStocks = payload.stocks;
      else if (Array.isArray(payload.data)) rawStocks = payload.data;
    }

    if (!Array.isArray(rawStocks)) {
      throw new Error('استجابة API لا تحتوي على قائمة أسهم (stocks).');
    }

    var rawIndices = null;
    if (container && !Array.isArray(container) && container.indices !== undefined) rawIndices = container.indices;
    else if (payload && !Array.isArray(payload) && payload.indices !== undefined) rawIndices = payload.indices;

    var rawAsOf = firstDefined(container, ['asOf', 'as_of', 'updatedAt', 'updated_at', 'timestamp', 'time', 'date']);
    if (rawAsOf === null && payload !== container) {
      rawAsOf = firstDefined(payload, ['asOf', 'as_of', 'updatedAt', 'updated_at', 'timestamp', 'time', 'date']);
    }
    var asOfDate = parseDateValue(rawAsOf) || new Date();
    var asOfIso = asOfDate.toISOString();

    var sourceValue = firstDefined(container, ['source', 'provider', 'dataSource']);
    if (sourceValue === null && payload !== container) {
      sourceValue = firstDefined(payload, ['source', 'provider', 'dataSource']);
    }

    var stocks = [];
    var seen = {};
    for (var i = 0; i < rawStocks.length && stocks.length < MAX_STOCKS; i++) {
      var normalized = normalizeApiStock(rawStocks[i], asOfIso);
      if (!normalized || seen[normalized.symbol]) continue;
      seen[normalized.symbol] = true;
      stocks.push(normalized);
    }

    if (!stocks.length) {
      throw new Error('لم ترد أي رموز أسهم صالحة في استجابة API.');
    }

    return {
      source: sourceLabel(sourceValue, url),
      asOf: asOfIso,
      indices: normalizeIndices(rawIndices),
      stocks: stocks,
      demo: false
    };
  }

  function fetchLiveSnapshot(settings) {
    var controller = null;
    try {
      if (typeof AbortController !== 'undefined') controller = new AbortController();
    } catch (err) {
      controller = null;
    }
    var timedOut = false;
    var timer = setTimeout(function () {
      timedOut = true;
      if (controller) {
        try { controller.abort(); } catch (err) { /* تجاهل */ }
      }
    }, API_TIMEOUT_MS);

    var headers = { 'Accept': 'application/json' };
    if (settings.apiKey) headers['X-API-Key'] = settings.apiKey;

    var options = {
      method: 'GET',
      headers: headers,
      cache: 'no-store'
    };
    if (controller) options.signal = controller.signal;

    return window.fetch(settings.apiUrl, options).then(function (response) {
      clearTimeout(timer);
      if (!response.ok) {
        throw new Error('استجاب المصدر بالرمز HTTP ' + response.status + '.');
      }
      return response.json().catch(function () {
        throw new Error('استجابة API ليست JSON صالحاً.');
      });
    }, function (err) {
      clearTimeout(timer);
      if (timedOut || (err && err.name === 'AbortError')) {
        throw new Error('انتهت مهلة الاتصال بمصدر البيانات (' + Math.round(API_TIMEOUT_MS / 1000) + ' ثانية).');
      }
      throw new Error('تعذر الاتصال بمصدر البيانات. تحقق من الرابط والاتصال وسماح CORS.');
    }).then(function (payload) {
      return normalizeApiPayload(payload, settings.apiUrl);
    });
  }

  /* ------------------------------------------------------------------------
     التخزين المحلي والنسخ المؤقت للبيانات الحية
     ------------------------------------------------------------------------ */
  function loadLocalState() {
    var rawWatch = storageGet(STORAGE_KEYS.watchlist, []);
    state.watchlist = uniqueStrings(Array.isArray(rawWatch) ? rawWatch.map(normalizeSymbol) : []);
    state.portfolio = sanitizePortfolio(storageGet(STORAGE_KEYS.portfolio, []));
    var rawSettings = storageGet(STORAGE_KEYS.settings, {});
    if (rawSettings && typeof rawSettings === 'object') {
      state.settings.apiUrl = typeof rawSettings.apiUrl === 'string' ? rawSettings.apiUrl : '';
      state.settings.apiKey = typeof rawSettings.apiKey === 'string' ? rawSettings.apiKey : '';
    }
  }

  function sanitizePortfolio(raw) {
    if (!Array.isArray(raw)) return [];
    var out = [];
    var seenIds = {};
    raw.forEach(function (item) {
      if (!item || typeof item !== 'object') return;
      var symbol = normalizeSymbol(item.symbol);
      var quantity = parseNumber(item.quantity);
      var avgPrice = positiveNumber(item.avgPrice !== undefined ? item.avgPrice : item.avg_price);
      if (!symbol || quantity === null || quantity <= 0 || !Number.isFinite(quantity) || avgPrice === null) return;
      var id = cleanText(item.id, 40, '');
      if (!id || seenIds[id]) id = createId('h');
      seenIds[id] = true;
      out.push({
        id: id,
        symbol: symbol,
        quantity: quantity,
        avgPrice: avgPrice,
        note: cleanText(item.note, 120, ''),
        createdAt: item.createdAt || new Date().toISOString()
      });
    });
    return out.slice(0, 500);
  }

  function createId(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  function saveWatchlist() {
    storageSet(STORAGE_KEYS.watchlist, state.watchlist);
  }

  function savePortfolio() {
    storageSet(STORAGE_KEYS.portfolio, state.portfolio);
  }

  function saveSettings() {
    storageSet(STORAGE_KEYS.settings, {
      apiUrl: state.settings.apiUrl,
      apiKey: state.settings.apiKey
    });
  }

  function saveLiveCache(url, rawSnapshot) {
    var cache = {
      url: url,
      savedAt: new Date().toISOString(),
      snapshot: rawSnapshot
    };
    try {
      window.localStorage.setItem(STORAGE_KEYS.liveCache, JSON.stringify(cache));
    } catch (err) {
      /* تجاهل امتلاء التخزين: الكاش اختياري */
    }
  }

  function readLiveCache(url) {
    var cache = storageGet(STORAGE_KEYS.liveCache, null);
    if (!cache || typeof cache !== 'object' || cache.url !== url || !cache.snapshot) return null;
    var savedAt = parseDateValue(cache.savedAt);
    if (!savedAt || (Date.now() - savedAt.getTime()) > LIVE_CACHE_MAX_AGE_MS) return null;
    return cache.snapshot;
  }

  function clearLiveCache() {
    storageRemove(STORAGE_KEYS.liveCache);
  }

  /* ------------------------------------------------------------------------
     محرك القرار الموحد — 4 حالات فقط
     buy  : 🟢 اشترِ الآن
     wait : 🟡 انتظر التراجع
     sell : 🔴 لا تشترِ / بيع
     watch: ⚪ راقب فقط (اتجاه عرضي أو بيانات غير مكتملة)
     ------------------------------------------------------------------------ */
  function resolveTrend(stock) {
    if (stock.trend === 'up' || stock.trend === 'down' || stock.trend === 'sideways') {
      return stock.trend;
    }
    if (stock.price === null || stock.price === undefined) return 'unknown';
    var p = stock.price;
    if (stock.sma20 !== null && stock.sma20 !== undefined && stock.sma50 !== null && stock.sma50 !== undefined) {
      if (p > stock.sma20 && stock.sma20 > stock.sma50) return 'up';
      if (p < stock.sma20 && stock.sma20 < stock.sma50) return 'down';
      return 'sideways';
    }
    if (stock.sma20 !== null && stock.sma20 !== undefined) {
      if (p > stock.sma20 * 1.005) return 'up';
      if (p < stock.sma20 * 0.995) return 'down';
      return 'sideways';
    }
    if (stock.sma50 !== null && stock.sma50 !== undefined) {
      if (p > stock.sma50 * 1.005) return 'up';
      if (p < stock.sma50 * 0.995) return 'down';
      return 'sideways';
    }
    return 'unknown';
  }

  function roundPrice(value, referencePrice) {
    var digits = priceDigits(referencePrice);
    var factor = Math.pow(10, digits);
    return Math.round(value * factor) / factor;
  }

  function buildRiskMetrics(entry, target, stop) {
    var risk = entry - stop;
    var reward = target - entry;
    return {
      riskPerShare: risk,
      rewardPerShare: reward,
      riskPercent: entry > 0 ? (risk / entry) * 100 : null,
      rewardPercent: entry > 0 ? (reward / entry) * 100 : null,
      rewardRisk: risk > 0 ? reward / risk : null
    };
  }

  function emptyPlan() {
    return {
      entry: null,
      target: null,
      stop: null,
      zoneLow: null,
      zoneHigh: null,
      riskPerShare: null,
      riskPercent: null,
      rewardPercent: null,
      rewardRisk: null,
      reevaluateAbove: null,
      breakdownBelow: null,
      watchAbove: null,
      watchBelow: null
    };
  }

  function deriveBuyDecision(stock) {
    var p = stock.price;
    var maxStopDistance = stock.atr !== null ? clamp(stock.atr * 1.5, p * 0.025, p * 0.08) : p * 0.055;
    var stop = p - maxStopDistance;
    if (stock.support !== null && stock.support < p) {
      stop = Math.max(stop, stock.support * 0.985);
    }
    stop = Math.min(stop, p * 0.985);
    stop = roundPrice(stop, p);
    if (stop >= p) stop = roundPrice(p * 0.97, p);

    var minTarget = p + 1.5 * (p - stop);
    var target;
    var usedResistance = false;
    if (stock.resistance !== null && stock.resistance > p) {
      target = Math.max(stock.resistance, minTarget);
      if (stock.resistance >= minTarget - 0.0001) usedResistance = true;
    } else {
      target = p + 2 * (p - stop);
    }
    target = roundPrice(target, p);
    if (target <= p) target = roundPrice(p + 2 * (p - stop), p);

    var metrics = buildRiskMetrics(p, target, stop);
    var plan = emptyPlan();
    plan.entry = p;
    plan.target = target;
    plan.stop = stop;
    plan.riskPerShare = metrics.riskPerShare;
    plan.riskPercent = metrics.riskPercent;
    plan.rewardPercent = metrics.rewardPercent;
    plan.rewardRisk = metrics.rewardRisk;

    var reasons = ['الاتجاه العام صاعد وفق بيانات الاتجاه أو المتوسطات المتحركة.'];
    if (stock.rsi !== null) {
      reasons.push('مؤشر القوة النسبية RSI عند ' + formatNumber(stock.rsi, 1) + '، وهو دون منطقة التشبع الشرائي (70).');
    }
    if (usedResistance) {
      reasons.push('الهدف عند مستوى المقاومة ' + formatPrice(stock.resistance) + ' مع عائد/مخاطرة لا يقل عن 1.5.');
    } else if (stock.resistance !== null && stock.resistance > p) {
      reasons.push('المقاومة القريبة ' + formatPrice(stock.resistance) + ' قريبة جداً، لذلك رُفع الهدف إلى ' + formatPrice(target) + ' ليحقق عائد/مخاطرة 1.5 على الأقل.');
    } else {
      reasons.push('لا توجد مقاومة محددة أعلى من السعر؛ الهدف محسوب عند ضعف المخاطرة تقريباً.');
    }
    if (stock.support !== null && stock.support < p) {
      reasons.push('وقف الخسارة عند ' + formatPrice(stop) + ' أسفل الدعم ' + formatPrice(stock.support) + ' وفي حدود المخاطرة المسموحة.');
    } else {
      reasons.push('وقف الخسارة عند ' + formatPrice(stop) + ' وفق المخاطرة المسموحة (' + formatNumber(metrics.riskPercent, 1) + '%).');
    }
    if (stock.changePercent !== null && stock.changePercent > 0 && stock.changePercent < 4.5) {
      reasons.push('ارتفاع اليوم ' + formatPercent(stock.changePercent) + ' ولا يُعد مطاردة للسعر.');
    }

    var noChase = roundPrice(p * 1.015, p);
    var conditions = [
      'ادخل حول ' + formatPrice(p) + '؛ لا تطارد السعر أعلى من ' + formatPrice(noChase) + '.',
      'وقف الخسارة عند ' + formatPrice(stop) + '؛ إغلاق دون هذا المستوى يلغي الفكرة.',
      'اجنِ الأرباح عند ' + formatPrice(target) + ' أو ارفع الوقف تدريجياً مع صعود السعر.'
    ];

    var summary = 'اتجاه صاعد وزخم متوازن؛ خطة الشراء: الدخول ' + formatPrice(p) + '، الهدف ' + formatPrice(target) + '، والوقف ' + formatPrice(stop) + ' (عائد/مخاطرة ' + formatNumber(metrics.rewardRisk, 1) + ').';
    var baseScore = 80 + clamp(15 - Math.abs((stock.rsi !== null ? stock.rsi : 58) - 58), 0, 15) + clamp(stock.changePercent || 0, -2, 4);

    return {
      key: 'buy',
      emoji: STATE_DEFS.buy.emoji,
      label: STATE_DEFS.buy.label,
      summary: summary,
      reasons: reasons,
      conditions: conditions,
      plan: plan,
      missingFields: [],
      score: baseScore
    };
  }

  function deriveWaitDecision(stock, factors) {
    var p = stock.price;
    var reasons = ['الاتجاه العام صاعد، لكن الدخول الحالي غير مناسب؛ انتظر تراجعاً بدلاً من مطاردة السعر.'];
    var factorLabels = [];

    if (factors.rsiHot) {
      reasons.push('مؤشر RSI عند ' + formatNumber(stock.rsi, 1) + ' (منطقة تشبع شرائي 70 فأكثر)، واحتمال التهدئة أو التصحيح مرتفع.');
      factorLabels.push('RSI مرتفع (' + formatNumber(stock.rsi, 1) + ')');
    }
    if (factors.atResistance) {
      reasons.push('السعر عند مقاومة ' + formatPrice(stock.resistance) + '؛ يُفضل انتظار اختراق مؤكد أو ارتداد لمستوى أفضل.');
      factorLabels.push('السعر ملاصق للمقاومة ' + formatPrice(stock.resistance));
    }
    if (factors.extended) {
      reasons.push('ارتفاع الجلسة ' + formatPercent(stock.changePercent) + ' يستدعي تجنب مطاردة السعر.');
      factorLabels.push('ارتفاع اليوم ' + formatPercent(stock.changePercent));
    }

    var supportNear = stock.support !== null && stock.support < p && stock.support >= p * 0.94;
    var center = supportNear ? stock.support : p * 0.97;
    var zoneLow = center * 0.992;
    var zoneHigh = Math.min(p * 0.992, Math.max(center * 1.004, zoneLow + p * 0.004));
    if (zoneHigh <= zoneLow) zoneHigh = Math.min(p * 0.992, zoneLow + p * 0.01);
    var entry = roundPrice(zoneHigh, p);
    zoneLow = roundPrice(zoneLow, p);
    zoneHigh = roundPrice(zoneHigh, p);
    if (zoneHigh <= zoneLow) zoneHigh = roundPrice(zoneLow + Math.max(p * 0.005, 0.001), p);
    entry = zoneHigh;

    var maxStopDistance = stock.atr !== null ? clamp(stock.atr * 1.5, entry * 0.025, entry * 0.08) : entry * 0.055;
    var stop = entry - maxStopDistance;
    if (stock.support !== null && stock.support < entry) {
      stop = Math.max(stop, stock.support * 0.985);
    }
    stop = Math.min(stop, entry * 0.985);
    stop = roundPrice(stop, entry);
    if (stop >= entry) stop = roundPrice(entry * 0.97, entry);

    var minTarget = entry + 1.5 * (entry - stop);
    var target;
    var usedResistance = false;
    if (stock.resistance !== null && stock.resistance > entry * 1.02) {
      target = Math.max(stock.resistance, minTarget);
      if (stock.resistance >= minTarget - 0.0001) usedResistance = true;
    } else {
      target = entry + 2 * (entry - stop);
    }
    target = roundPrice(target, entry);
    if (target <= entry) target = roundPrice(entry + 2 * (entry - stop), entry);

    var metrics = buildRiskMetrics(entry, target, stop);
    var plan = emptyPlan();
    plan.entry = entry;
    plan.zoneLow = zoneLow;
    plan.zoneHigh = zoneHigh;
    plan.target = target;
    plan.stop = stop;
    plan.riskPerShare = metrics.riskPerShare;
    plan.riskPercent = metrics.riskPercent;
    plan.rewardPercent = metrics.rewardPercent;
    plan.rewardRisk = metrics.rewardRisk;

    if (supportNear) {
      reasons.push('منطقة الانتظار المقترحة ' + formatPrice(zoneLow) + ' – ' + formatPrice(zoneHigh) + ' قرب الدعم ' + formatPrice(stock.support) + '.');
    } else {
      reasons.push('منطقة الانتظار المقترحة ' + formatPrice(zoneLow) + ' – ' + formatPrice(zoneHigh) + ' أسفل السعر الحالي بنحو ' + formatNumber(p > 0 ? ((p - entry) / p) * 100 : 0, 1) + '%.');
    }
    if (usedResistance) {
      reasons.push('الهدف ' + formatPrice(target) + ' عند المقاومة ' + formatPrice(stock.resistance) + '، والتوقف عند ' + formatPrice(stop) + '.');
    } else {
      reasons.push('الهدف ' + formatPrice(target) + ' محسوب لعائد/مخاطرة لا يقل عن 1.5، والتوقف عند ' + formatPrice(stop) + '.');
    }

    var conditions = [
      'انتظر وصول السعر إلى منطقة ' + formatPrice(zoneLow) + ' – ' + formatPrice(zoneHigh) + ' ثم ادخل فقط بعد ظهور ارتداد مؤكد.',
      'إلغاء الفكرة بإغلاق دون وقف الخسارة ' + formatPrice(stop) + '.',
      'الهدف الأول ' + formatPrice(target) + '؛ لا تطارد السعر قبل اكتمال التراجع.'
    ];
    if (factors.atResistance) {
      conditions.push('بديل: اختراق مؤكد للمقاومة ' + formatPrice(stock.resistance) + ' بكميات مع وقف جديد قد يلغي شرط الانتظار.');
    }

    var factorText = factorLabels.join('، ');
    var summary = 'الاتجاه صاعد لكن ' + factorText + '؛ لا تطع السعر الآن. انتظر منطقة ' + formatPrice(zoneLow) + ' – ' + formatPrice(zoneHigh) + ' ثم ادخل بعد تأكيد الارتداد. الهدف ' + formatPrice(target) + ' والوقف ' + formatPrice(stop) + '.';

    return {
      key: 'wait',
      emoji: STATE_DEFS.wait.emoji,
      label: STATE_DEFS.wait.label,
      summary: summary,
      reasons: reasons,
      conditions: conditions,
      plan: plan,
      missingFields: [],
      score: 60 + (stock.rsi !== null ? clamp(stock.rsi - 65, 0, 15) : 0) + (factors.atResistance ? 4 : 0)
    };
  }

  function deriveSellDecision(stock) {
    var p = stock.price;
    var reevaluate = stock.resistance !== null && stock.resistance > p ? stock.resistance : p * 1.04;
    var breakdown = stock.support !== null && stock.support < p ? stock.support : p * 0.97;
    reevaluate = roundPrice(reevaluate, p);
    breakdown = roundPrice(breakdown, p);
    if (breakdown >= p) breakdown = roundPrice(p * 0.97, p);
    if (reevaluate <= p) reevaluate = roundPrice(p * 1.04, p);

    var plan = emptyPlan();
    plan.reevaluateAbove = reevaluate;
    plan.breakdownBelow = breakdown;

    var reasons = ['الاتجاه العام هابط وفق بيانات الاتجاه أو المتوسطات المتحركة.'];
    if (stock.rsi !== null) {
      reasons.push('مؤشر RSI عند ' + formatNumber(stock.rsi, 1) + (stock.rsi < 50 ? ' دون الخمسين، ما يعكس ضعف الزخم.' : ' ولا يظهر زخماً إيجابياً كافياً لانعكاس الاتجاه.'));
    }
    if (stock.changePercent !== null && stock.changePercent < 0) {
      reasons.push('السهم منخفض ' + formatPercent(stock.changePercent) + ' في الجلسة، والاتجاه الهابط لم ينكسر بعد.');
    }
    reasons.push('لا توجد إشارة انعكاس مؤكدة؛ الشراء في اتجاه هابط يخالف قاعدة إدارة المخاطر.');

    var conditions = [
      'لا تفتح مركزاً شرائياً جديداً بينما الاتجاه هابط.',
      'لمن يملك السهم: أي ارتداد دون ' + formatPrice(reevaluate) + ' يُستخدم لتقليص المركز.',
      'كسر ' + formatPrice(breakdown) + ' يؤكد استمرار الضعف وقد يفتح مزيداً من الهبوط.'
    ];

    var summary = 'الاتجاه هابط؛ لا تشترِ الآن. لمن يملك السهم: استخدم الارتدادات دون ' + formatPrice(reevaluate) + ' لتخفيف المركز، وكسر ' + formatPrice(breakdown) + ' إشارة ضعف إضافية.';

    return {
      key: 'sell',
      emoji: STATE_DEFS.sell.emoji,
      label: STATE_DEFS.sell.label,
      summary: summary,
      reasons: reasons,
      conditions: conditions,
      plan: plan,
      missingFields: [],
      score: 30 + clamp(Math.abs(stock.changePercent || 0), 0, 6)
    };
  }

  function deriveWatchDecision(stock, trendResolved) {
    var p = stock.price;
    if (trendResolved === 'unknown' || p === null) {
      var missing = [];
      if (p === null) missing.push('سعر صالح');
      if (trendResolved === 'unknown') missing.push('اتجاه السعر (trend أو sma20/sma50)');
      var missingText = missing.join('، ');
      return {
        key: 'watch',
        emoji: STATE_DEFS.watch.emoji,
        label: STATE_DEFS.watch.label,
        summary: 'البيانات غير مكتملة (' + missingText + ')؛ لا يمكن إصدار قرار موثوق، لذلك راقب فقط حتى تكتمل البيانات.',
        reasons: ['لا تتوفر بيانات كافية لتحديد الاتجاه وبناء خطة دخول موثوقة.'],
        conditions: ['حدّث مصدر البيانات أو انتظر وصول الحقول الناقصة: ' + missingText + '.', 'لا تنفذ صفقة بناءً على بيانات ناقصة.'],
        plan: emptyPlan(),
        missingFields: missing,
        score: 5
      };
    }

    var rangeHigh = stock.resistance !== null && stock.resistance > p ? stock.resistance : p * 1.03;
    var rangeLow = stock.support !== null && stock.support < p ? stock.support : p * 0.97;
    if (rangeLow >= rangeHigh) {
      rangeHigh = p * 1.03;
      rangeLow = p * 0.97;
    }
    rangeHigh = roundPrice(rangeHigh, p);
    rangeLow = roundPrice(rangeLow, p);

    var plan = emptyPlan();
    plan.watchAbove = rangeHigh;
    plan.watchBelow = rangeLow;

    var reasons = ['الاتجاه عرضي؛ لا يوجد زخم صاعد أو هابط واضح.'];
    if (stock.rsi !== null) {
      if (stock.rsi >= 45 && stock.rsi <= 55) reasons.push('مؤشر RSI عند ' + formatNumber(stock.rsi, 1) + ' في المنطقة المحايدة.');
      else reasons.push('مؤشر RSI عند ' + formatNumber(stock.rsi, 1) + ' ولا يوفر إشارة اتجاه قوية ضمن نطاق عرضي.');
    }
    if (stock.support !== null || stock.resistance !== null) {
      reasons.push('نطاق التداول المرجعي بين ' + formatPrice(rangeLow) + ' و' + formatPrice(rangeHigh) + '.');
    } else {
      reasons.push('لا توجد مستويات دعم ومقاومة واضحة؛ النطاق المرجعي تقديري حول السعر الحالي.');
    }

    var conditions = [
      'راقب اختراقاً مؤكداً فوق ' + formatPrice(rangeHigh) + ' بكميات قبل التفكير في الشراء.',
      'كسر ' + formatPrice(rangeLow) + ' مع ضغط بيعي يرجح استمرار الضعف.',
      'تتحول القراءة إلى «اشترِ الآن» أو «انتظر التراجع» عند وضوح الاتجاه، وإلى «لا تشترِ / بيع» عند كسر النطاق.'
    ];

    var summary = 'الاتجاه عرضي والسوق مترددة؛ راقب فقط. اختراق ' + formatPrice(rangeHigh) + ' بإغلاق وكميات قد يفتح فرصة، وكسر ' + formatPrice(rangeLow) + ' ينقل القراءة إلى الضعف.';

    return {
      key: 'watch',
      emoji: STATE_DEFS.watch.emoji,
      label: STATE_DEFS.watch.label,
      summary: summary,
      reasons: reasons,
      conditions: conditions,
      plan: plan,
      missingFields: [],
      score: 45
    };
  }

  function deriveDecision(stock) {
    var trendResolved = stock.trendResolved;
    if (stock.price === null || stock.price === undefined || trendResolved === 'unknown') {
      return deriveWatchDecision(stock, 'unknown');
    }
    if (trendResolved === 'down') {
      return deriveSellDecision(stock);
    }
    if (trendResolved === 'sideways') {
      return deriveWatchDecision(stock, 'sideways');
    }
    if (trendResolved === 'up') {
      var rsiHot = stock.rsi !== null && stock.rsi >= 70;
      var atResistance = stock.resistance !== null && stock.resistance > 0 && stock.price >= stock.resistance * 0.99;
      var extended = stock.changePercent !== null && stock.changePercent >= 4.5;
      if (rsiHot || atResistance || extended) {
        return deriveWaitDecision(stock, { rsiHot: rsiHot, atResistance: atResistance, extended: extended });
      }
      return deriveBuyDecision(stock);
    }
    return deriveWatchDecision(stock, 'unknown');
  }

  function enrichStock(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var symbol = normalizeSymbol(raw.symbol);
    if (!symbol) return null;

    var s = {};
    Object.keys(raw).forEach(function (key) { s[key] = raw[key]; });
    s.symbol = symbol;
    s.name = cleanText(raw.name, 80, symbol);
    s.sector = cleanText(raw.sector, 40, 'غير محدد');
    s.price = positiveNumber(raw.price);
    s.prevClose = positiveNumber(raw.prevClose);
    s.open = positiveNumber(raw.open);
    s.high = positiveNumber(raw.high);
    s.low = positiveNumber(raw.low);
    s.volume = parseNumber(raw.volume);
    if (s.volume !== null && s.volume < 0) s.volume = null;
    s.sma20 = positiveNumber(raw.sma20);
    s.sma50 = positiveNumber(raw.sma50);
    s.support = positiveNumber(raw.support);
    s.resistance = positiveNumber(raw.resistance);
    s.atr = positiveNumber(raw.atr);
    s.rsi = parseNumber(raw.rsi);
    if (s.rsi !== null && (s.rsi < 0 || s.rsi > 100)) s.rsi = null;
    s.trend = normalizeTrend(raw.trend);
    s.change = parseNumber(raw.change);
    s.changePercent = parseNumber(raw.changePercent);
    s.updatedAt = raw.updatedAt || null;

    if (s.price !== null && s.prevClose !== null) {
      if (s.change === null) s.change = s.price - s.prevClose;
      if (s.changePercent === null) s.changePercent = ((s.price - s.prevClose) / s.prevClose) * 100;
    }

    s.trendResolved = resolveTrend(s);
    s.decision = deriveDecision(s);
    return s;
  }

  function prepareSnapshot(raw) {
    var stocks = [];
    var seen = {};
    (Array.isArray(raw.stocks) ? raw.stocks : []).forEach(function (item) {
      var enriched = enrichStock(item);
      if (!enriched || seen[enriched.symbol]) return;
      seen[enriched.symbol] = true;
      stocks.push(enriched);
    });
    var nowIso = new Date().toISOString();
    var asOfDate = parseDateValue(raw.asOf);
    return {
      source: cleanText(raw.source, 60, 'مصدر مخصص'),
      asOf: asOfDate ? asOfDate.toISOString() : nowIso,
      receivedAt: raw.receivedAt || nowIso,
      indices: Array.isArray(raw.indices) ? raw.indices : [],
      stocks: stocks,
      demo: raw.demo === true
    };
  }

  function buildDemoRawSnapshot() {
    var nowIso = new Date().toISOString();
    return {
      source: 'بيانات تجريبية',
      asOf: nowIso,
      receivedAt: nowIso,
      indices: DEMO_INDICES.map(function (item) {
        return { code: item.code, name: item.name, value: item.value, change: item.change, changePercent: item.changePercent };
      }),
      stocks: DEMO_STOCKS.map(function (item) {
        var copy = {};
        Object.keys(item).forEach(function (key) { copy[key] = item[key]; });
        return copy;
      }),
      demo: true
    };
  }

  function countDecisions(stocks) {
    var counts = { all: stocks.length, buy: 0, wait: 0, sell: 0, watch: 0 };
    stocks.forEach(function (stock) {
      var key = stock.decision && stock.decision.key;
      if (counts[key] !== undefined) counts[key] += 1;
    });
    return counts;
  }

  function findStock(symbol) {
    if (!state.snapshot) return null;
    var target = normalizeSymbol(symbol);
    for (var i = 0; i < state.snapshot.stocks.length; i++) {
      if (state.snapshot.stocks[i].symbol === target) return state.snapshot.stocks[i];
    }
    return null;
  }

  /* ------------------------------------------------------------------------
     التنبيهات والرأس وشريط المصدر
     ------------------------------------------------------------------------ */
  var ICON_REFRESH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.6-3.9L4 9"></path><path d="M4 4v5h5"></path><path d="M4 13a8 8 0 0 0 14.6 3.9L20 15"></path><path d="M20 20v-5h-5"></path></svg>';

  function isDemoMode() {
    return state.mode === 'demo';
  }

  function showToast(message, type) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.className = 'toast show' + (type ? ' ' + type : '');
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      els.toast.className = 'toast';
    }, type === 'error' ? 4300 : 2800);
  }

  function renderHeaderState() {
    var cls = 'demo';
    var label = 'تجريبي';
    if (state.mode === 'live') {
      if (state.loading) {
        cls = 'loading';
        label = 'جارٍ التحديث';
      } else if (state.stale) {
        cls = 'stale';
        label = 'غير محدّث';
      } else if (state.error) {
        cls = 'error';
        label = 'خطأ';
      } else {
        cls = 'live';
        label = 'حي';
      }
    }
    els.headerMode.className = 'mode-chip ' + cls;
    els.headerMode.textContent = label;
    els.refreshBtn.disabled = !!state.loading;
    els.refreshBtn.classList.toggle('spinning', !!state.loading);
    els.refreshBtn.setAttribute('aria-label', state.loading ? 'جارٍ تحديث البيانات' : 'تحديث البيانات');
  }

  function renderSourceBanner() {
    var html = '';
    if (state.mode === 'demo') {
      html = '<div class="source-banner demo" role="status">' +
        '<span class="banner-icon" aria-hidden="true">🧪</span>' +
        '<div class="banner-text"><strong>بيانات تجريبية</strong>' +
        '<span>وضع تجريبي: الأسعار والمؤشرات المعروضة افتراضية للعرض فقط وليست بيانات حية.</span></div>' +
        '<div class="banner-actions"><button type="button" class="banner-action" data-goto="settings">ربط API</button></div>' +
        '</div>';
      els.sourceBanner.innerHTML = html;
      return;
    }

    var hasSnapshot = !!state.snapshot;
    if (!hasSnapshot && state.loading) {
      html = '<div class="source-banner loading" role="status">' +
        '<span class="banner-icon" aria-hidden="true">' + ICON_REFRESH + '</span>' +
        '<div class="banner-text"><strong>جارٍ جلب البيانات الحية...</strong>' +
        '<span>يتم الاتصال بمصدر البيانات المخصص.</span></div>' +
        '</div>';
    } else if (hasSnapshot && (state.error || state.stale)) {
      var staleDetail = state.snapshot && state.snapshot.source ? ' من ' + escapeHtml(state.snapshot.source) : '';
      var syncedAt = state.snapshot && state.snapshot.asOf ? ' (وقت البيانات: ' + escapeHtml(formatCairoDateTime(state.snapshot.asOf)) + ')' : '';
      var reason = state.error ? escapeHtml(state.error) : 'جارٍ تحديث البيانات الحية...';
      html = '<div class="source-banner stale" role="status">' +
        '<span class="banner-icon" aria-hidden="true">⚠</span>' +
        '<div class="banner-text"><strong>تعذر تحديث البيانات الحية</strong>' +
        '<span>تُعرض آخر بيانات حية محفوظة' + staleDetail + syncedAt + ' وليست لحظية. ' + reason + '</span></div>' +
        '<div class="banner-actions"><button type="button" class="banner-action" data-retry="1">إعادة المحاولة</button></div>' +
        '</div>';
    } else if (hasSnapshot) {
      var source = escapeHtml(state.snapshot.source || 'مصدر مخصص');
      var asOf = escapeHtml(formatCairoDateTime(state.snapshot.asOf));
      html = '<div class="source-banner live" role="status">' +
        '<span class="banner-icon" aria-hidden="true">●</span>' +
        '<div class="banner-text"><strong>بيانات حية · ' + source + '</strong>' +
        '<span>آخر تحديث: ' + asOf + ' — تحديث تلقائي كل 60 ثانية.</span></div>' +
        '</div>';
    } else {
      var errText = state.error ? escapeHtml(state.error) : 'لم تصل بيانات حية بعد.';
      html = '<div class="source-banner error" role="status">' +
        '<span class="banner-icon" aria-hidden="true">✕</span>' +
        '<div class="banner-text"><strong>تعذر جلب البيانات الحية</strong><span>' + errText + '</span></div>' +
        '<div class="banner-actions">' +
        '<button type="button" class="banner-action" data-retry="1">إعادة المحاولة</button>' +
        '<button type="button" class="banner-action" data-goto="settings">الإعدادات</button>' +
        '</div></div>';
    }
    els.sourceBanner.innerHTML = html;
  }

  /* ------------------------------------------------------------------------
     بطاقة الجلسة والمؤشرات
     ------------------------------------------------------------------------ */
  function renderSessionCard() {
    var s = computeMarketSession(new Date());
    state.session = s;
    els.sessionCard.setAttribute('data-status', s.status);
    els.sessionCard.innerHTML =
      '<div class="session-top">' +
        '<div>' +
          '<p class="session-label">جلسة البورصة المصرية · ' + escapeHtml(s.weekdayAr) + '</p>' +
          '<h2 class="session-status"><span class="session-dot" aria-hidden="true"></span>' + escapeHtml(s.label) + '</h2>' +
        '</div>' +
        '<div class="session-clock" aria-label="توقيت القاهرة">' +
          '<span class="clock-time">' + escapeHtml(s.cairoTime) + '</span>' +
          '<span class="clock-zone">توقيت القاهرة</span>' +
        '</div>' +
      '</div>' +
      '<p class="session-detail"><span aria-hidden="true">🕒</span><span>' + escapeHtml(s.detail) + '</span></p>' +
      '<p class="session-note"><span aria-hidden="true">ℹ️</span><span>الجلسة النظامية: الأحد–الخميس 10:00 ص – 2:30 م. لا يشمل ذلك العطلات الرسمية.</span></p>';
  }

  function renderIndices() {
    var isDemo = isDemoMode();
    var indices = state.snapshot && Array.isArray(state.snapshot.indices) ? state.snapshot.indices : [];
    var hasSnapshot = !!state.snapshot;

    if (isDemo) {
      els.indicesSourceTag.className = 'mini-tag warn';
      els.indicesSourceTag.textContent = 'بيانات تجريبية';
    } else if (!hasSnapshot && state.loading) {
      els.indicesSourceTag.className = 'mini-tag';
      els.indicesSourceTag.textContent = 'جارٍ التحميل';
    } else if (!hasSnapshot) {
      els.indicesSourceTag.className = 'mini-tag warn';
      els.indicesSourceTag.textContent = 'غير متوفر';
    } else if (!indices.length) {
      els.indicesSourceTag.className = 'mini-tag warn';
      els.indicesSourceTag.textContent = 'لا ترد مؤشرات من المصدر';
    } else {
      els.indicesSourceTag.className = 'mini-tag ok';
      els.indicesSourceTag.textContent = 'بيانات حية';
    }

    var html = ['EGX30', 'EGX70'].map(function (code) {
      var item = null;
      for (var i = 0; i < indices.length; i++) {
        if (indices[i] && indices[i].code === code) { item = indices[i]; break; }
      }
      if (!item) {
        var placeholder = !hasSnapshot && state.mode === 'live'
          ? (state.loading ? 'بانتظار البيانات الحية...' : 'لا توجد بيانات حية.')
          : 'غير متوفر من المصدر.';
        return '<div class="index-card unavailable">' +
          '<div class="index-head"><span class="index-code">' + code + '</span>' +
          (isDemo ? '<span class="demo-pill">تجريبي</span>' : '') + '</div>' +
          '<div class="index-empty">' + escapeHtml(placeholder) + '</div>' +
          '</div>';
      }
      var cls = changeClass(item.changePercent);
      var arrow = cls === 'pos' ? '▲' : (cls === 'neg' ? '▼' : '•');
      var pctText = item.changePercent !== null && item.changePercent !== undefined ? formatPercent(item.changePercent) : '—';
      var amountText = item.change !== null && item.change !== undefined ? ' (' + formatSigned(item.change, 2) + ')' : '';
      return '<div class="index-card">' +
        '<div class="index-head"><span class="index-code">' + escapeHtml(item.code) + '</span>' +
        (isDemo ? '<span class="demo-pill">تجريبي</span>' : '<span class="mini-tag">مؤشر</span>') + '</div>' +
        '<div class="index-value">' + escapeHtml(formatNumber(item.value, 2)) + '</div>' +
        '<div class="index-change ' + cls + '"><span class="arrow" aria-hidden="true">' + arrow + '</span>' +
        '<span>' + escapeHtml(pctText) + '</span>' + (amountText ? '<span>' + escapeHtml(amountText.trim()) + '</span>' : '') + '</div>' +
        '</div>';
    }).join('');

    els.indicesStrip.innerHTML = html;
  }

  /* ------------------------------------------------------------------------
     الماسح: التصفية والبحث والبطاقات
     ------------------------------------------------------------------------ */
  function renderFilterChips() {
    var stocks = state.snapshot ? state.snapshot.stocks : [];
    var counts = countDecisions(stocks);
    var html = '<button type="button" class="filter-chip' + (state.filter === 'all' ? ' active' : '') + '" data-filter="all" aria-pressed="' + (state.filter === 'all') + '">الكل <span class="filter-count">' + counts.all + '</span></button>';
    STATE_KEYS.forEach(function (key) {
      var def = STATE_DEFS[key];
      var active = state.filter === key;
      html += '<button type="button" class="filter-chip' + (active ? ' active' : '') + '" data-filter="' + key + '" aria-pressed="' + active + '">' +
        '<span class="chip-emoji" aria-hidden="true">' + def.emoji + '</span>' +
        escapeHtml(def.label) +
        ' <span class="filter-count">' + counts[key] + '</span></button>';
    });
    els.filterChips.innerHTML = html;
  }

  function getFilteredStocks() {
    if (!state.snapshot) return [];
    var stocks = state.snapshot.stocks.slice();
    if (state.filter !== 'all') {
      stocks = stocks.filter(function (stock) {
        return stock.decision.key === state.filter;
      });
    }
    var query = normalizeArabic(state.search);
    if (query) {
      stocks = stocks.filter(function (stock) {
        return normalizeArabic(stock.symbol + ' ' + stock.name).indexOf(query) !== -1;
      });
    }

    var sort = state.sort;
    stocks.sort(function (a, b) {
      if (sort === 'name') return a.name.localeCompare(b.name, 'ar');
      if (sort === 'change_desc' || sort === 'change_asc') {
        var av = a.changePercent === null ? -Infinity : a.changePercent;
        var bv = b.changePercent === null ? -Infinity : b.changePercent;
        if (av === bv) return a.symbol.localeCompare(b.symbol);
        if (sort === 'change_desc') return bv - av;
        return av - bv;
      }
      var pa = STATE_DEFS[a.decision.key].priority;
      var pb = STATE_DEFS[b.decision.key].priority;
      if (pa !== pb) return pa - pb;
      if (b.decision.score !== a.decision.score) return b.decision.score - a.decision.score;
      return a.symbol.localeCompare(b.symbol);
    });
    return stocks;
  }

  function stateBadge(key, extraClass) {
    var def = STATE_DEFS[key] || STATE_DEFS.watch;
    return '<span class="state-badge' + (extraClass ? ' ' + extraClass : '') + '" data-state="' + def.key + '">' +
      '<span class="state-emoji" aria-hidden="true">' + def.emoji + '</span>' + escapeHtml(def.label) + '</span>';
  }

  function changeHtml(stock, baseClass) {
    var base = baseClass || 'change';
    if (stock.changePercent === null || stock.changePercent === undefined) {
      return '<span class="' + base + ' flat">—</span>';
    }
    var text = formatPercent(stock.changePercent);
    if (stock.change !== null && stock.change !== undefined) {
      var digits = stock.price !== null ? priceDigits(stock.price) : 2;
      text += ' (' + formatSigned(stock.change, digits) + ')';
    }
    return '<span class="' + base + ' ' + changeClass(stock.changePercent) + '" dir="ltr">' + escapeHtml(text) + '</span>';
  }

  function renderCardPlan(stock) {
    var plan = stock.decision.plan;
    if (stock.decision.key === 'buy' && plan.entry !== null) {
      return '<div class="plan-grid">' +
        '<div class="plan-item"><span>الدخول</span><strong>' + escapeHtml(formatPrice(plan.entry)) + '</strong></div>' +
        '<div class="plan-item"><span>الهدف</span><strong class="pos">' + escapeHtml(formatPrice(plan.target)) + '</strong></div>' +
        '<div class="plan-item"><span>الوقف</span><strong class="neg">' + escapeHtml(formatPrice(plan.stop)) + '</strong></div>' +
        '</div>';
    }
    if (stock.decision.key === 'wait' && plan.zoneLow !== null && plan.zoneHigh !== null) {
      return '<div class="plan-grid">' +
        '<div class="plan-item"><span title="منطقة انتظار الشراء">منطقة الانتظار</span><strong>' + escapeHtml(formatPrice(plan.zoneLow) + ' – ' + formatPrice(plan.zoneHigh)) + '</strong></div>' +
        '<div class="plan-item"><span>الهدف</span><strong class="pos">' + escapeHtml(formatPrice(plan.target)) + '</strong></div>' +
        '<div class="plan-item"><span>الوقف</span><strong class="neg">' + escapeHtml(formatPrice(plan.stop)) + '</strong></div>' +
        '</div>';
    }
    if (stock.decision.key === 'sell' && plan.reevaluateAbove !== null) {
      return '<div class="plan-grid two">' +
        '<div class="plan-item"><span>إعادة التقييم فوق</span><strong>' + escapeHtml(formatPrice(plan.reevaluateAbove)) + '</strong></div>' +
        '<div class="plan-item"><span>كسر تحت</span><strong class="neg">' + escapeHtml(formatPrice(plan.breakdownBelow)) + '</strong></div>' +
        '</div>';
    }
    if (stock.decision.key === 'watch' && plan.watchAbove !== null && plan.watchBelow !== null) {
      return '<div class="plan-grid two">' +
        '<div class="plan-item"><span>اختراق فوق</span><strong>' + escapeHtml(formatPrice(plan.watchAbove)) + '</strong></div>' +
        '<div class="plan-item"><span>كسر تحت</span><strong class="neg">' + escapeHtml(formatPrice(plan.watchBelow)) + '</strong></div>' +
        '</div>';
    }
    var missingText = stock.decision.missingFields && stock.decision.missingFields.length
      ? ' (' + stock.decision.missingFields.join('، ') + ')'
      : '';
    return '<p class="stock-warning">البيانات غير مكتملة' + escapeHtml(missingText) + ' — راقب فقط حتى تكتمل البيانات.</p>';
  }

  function renderStockCard(stock) {
    var key = stock.decision.key;
    var starred = state.watchlist.indexOf(stock.symbol) !== -1;
    var isDemo = isDemoMode();
    var starLabel = starred ? 'إزالة ' + stock.symbol + ' من قائمة المتابعة' : 'إضافة ' + stock.symbol + ' إلى قائمة المتابعة';
    var openLabel = 'عرض تفاصيل ' + stock.symbol + ' — ' + stock.name + ' — ' + stock.decision.label;
    var rsiText = stock.rsi !== null && stock.rsi !== undefined ? 'RSI ' + formatNumber(stock.rsi, 1) : 'RSI —';

    return '<article class="stock-card" data-state="' + key + '" data-symbol="' + escapeHtml(stock.symbol) + '">' +
      '<button type="button" class="card-hit" data-open="' + escapeHtml(stock.symbol) + '" aria-label="' + escapeHtml(openLabel) + '"></button>' +
      '<div class="stock-head">' +
        '<div class="stock-id">' +
          '<span class="symbol-chip">' + escapeHtml(stock.symbol) + '</span>' +
          '<div class="stock-names"><h3 class="stock-name">' + escapeHtml(stock.name) + '</h3>' +
          '<p class="stock-sector">' + escapeHtml(stock.sector) + '</p></div>' +
        '</div>' +
        '<button type="button" class="star-btn' + (starred ? ' active' : '') + '" data-star="' + escapeHtml(stock.symbol) + '" aria-label="' + escapeHtml(starLabel) + '" aria-pressed="' + starred + '" title="' + (starred ? 'إزالة من المتابعة' : 'إضافة للمتابعة') + '">' + (starred ? '★' : '☆') + '</button>' +
      '</div>' +
      '<div class="stock-quote">' +
        '<div class="price-wrap"><span class="stock-price">' + escapeHtml(formatPrice(stock.price)) + '</span>' +
        '<span class="currency">ج.م</span>' + (isDemo ? '<span class="demo-pill">تجريبي</span>' : '') + '</div>' +
        changeHtml(stock) +
      '</div>' +
      '<div class="stock-decision">' + stateBadge(key) + '<span class="rsi-chip">' + escapeHtml(rsiText) + '</span></div>' +
      renderCardPlan(stock) +
      '</article>';
  }

  function emptyStateHtml(icon, title, text, actionHtml) {
    return '<div class="empty-state">' +
      '<div class="empty-icon" aria-hidden="true">' + icon + '</div>' +
      '<h3>' + escapeHtml(title) + '</h3>' +
      '<p>' + escapeHtml(text) + '</p>' +
      (actionHtml || '') +
      '</div>';
  }

  function skeletonCardsHtml(count) {
    var html = '';
    for (var i = 0; i < count; i++) {
      html += '<div class="skeleton-card" aria-hidden="true">' +
        '<div class="sk-row"><div class="sk-row" style="flex:1;justify-content:flex-start">' +
        '<div class="skeleton sk-chip"></div><div class="skeleton sk-title"></div></div>' +
        '<div class="skeleton" style="width:36px;height:36px;border-radius:11px"></div></div>' +
        '<div class="sk-row" style="margin-top:14px"><div class="skeleton sk-price"></div><div class="skeleton sk-change"></div></div>' +
        '<div class="sk-row" style="margin-top:12px;justify-content:flex-start"><div class="skeleton sk-badge"></div></div>' +
        '<div class="skeleton sk-plan" style="margin-top:10px"></div>' +
        '</div>';
    }
    return html;
  }

  function renderScanner() {
    renderFilterChips();
    var listEl = els.stockList;
    var metaEl = els.scannerMeta;

    if (state.mode === 'live' && !state.snapshot) {
      if (state.loading) {
        metaEl.textContent = 'جارٍ تحميل البيانات الحية...';
        listEl.innerHTML = skeletonCardsHtml(4);
        return;
      }
      metaEl.textContent = 'لا توجد بيانات حية متاحة حالياً.';
      listEl.innerHTML = emptyStateHtml(
        '📡',
        'تعذر جلب البيانات الحية',
        (state.error || 'لم تصل بيانات من المصدر المخصص.') + ' لم يتم عرض أي بيانات تجريبية بدلاً منها.',
        '<div class="btn-row" style="justify-content:center">' +
          '<button type="button" class="btn primary small" data-retry="1">إعادة المحاولة</button>' +
          '<button type="button" class="btn subtle small" data-goto="settings">إعدادات API</button>' +
        '</div>'
      );
      return;
    }

    if (!state.snapshot) {
      metaEl.textContent = '';
      listEl.innerHTML = emptyStateHtml('📭', 'لا توجد بيانات', 'لم يتم تحميل أي بيانات بعد.');
      return;
    }

    var total = state.snapshot.stocks.length;
    var filtered = getFilteredStocks();
    var filterLabel = state.filter === 'all' ? '' : STATE_DEFS[state.filter].label;
    var metaParts = ['عرض ' + filtered.length + ' من ' + total + ' سهم'];
    if (filterLabel) metaParts.push('التصفية: ' + filterLabel);
    if (state.search.trim()) metaParts.push('البحث: «' + state.search.trim() + '»');
    metaEl.textContent = metaParts.join(' · ');

    if (!total) {
      listEl.innerHTML = emptyStateHtml('📭', 'لا توجد أسهم', 'أعاد المصدر قائمة أسهم فارغة. أعد المحاولة لاحقاً أو راجع إعدادات المصدر.');
      return;
    }
    if (!filtered.length) {
      listEl.innerHTML = emptyStateHtml(
        '🔎',
        'لا توجد نتائج مطابقة',
        'جرّب كلمة بحث أخرى أو أزل التصفية الحالية لعرض بقية الأسهم.',
        '<button type="button" class="btn subtle small" data-reset-filters="1">إظهار كل الأسهم</button>'
      );
      return;
    }

    var html = '';
    filtered.forEach(function (stock) {
      html += renderStockCard(stock);
    });
    listEl.innerHTML = html;
  }

  function renderDatalist() {
    var stocks = state.snapshot ? state.snapshot.stocks : [];
    els.symbolOptions.innerHTML = stocks.map(function (stock) {
      return '<option value="' + escapeHtml(stock.symbol) + '">' + escapeHtml(stock.name) + '</option>';
    }).join('');
  }

  /* ------------------------------------------------------------------------
     قائمة المتابعة
     ------------------------------------------------------------------------ */
  function renderMissingWatchCard(symbol) {
    var isDemo = isDemoMode();
    var label = 'إزالة ' + symbol + ' من قائمة المتابعة';
    return '<article class="stock-card" data-state="watch">' +
      '<div class="stock-head">' +
        '<div class="stock-id"><span class="symbol-chip">' + escapeHtml(symbol) + '</span>' +
        '<div class="stock-names"><h3 class="stock-name">' + escapeHtml(symbol) + '</h3>' +
        '<p class="stock-sector">غير متوفر في البيانات الحالية</p></div></div>' +
        '<button type="button" class="star-btn active" data-star="' + escapeHtml(symbol) + '" aria-label="' + escapeHtml(label) + '" aria-pressed="true" title="إزالة من المتابعة">★</button>' +
      '</div>' +
      '<p class="stock-warning">هذا الرمز محفوظ في قائمة المتابعة لكنه غير موجود في البيانات الحالية' + (isDemo ? ' (الوضع التجريبي)' : '') + '. سيظهر تلقائياً عند توفره في المصدر.</p>' +
      '</article>';
  }

  function renderWatchlist() {
    els.watchlistCount.textContent = String(state.watchlist.length);
    if (!state.watchlist.length) {
      els.watchlistContent.innerHTML = emptyStateHtml(
        '⭐',
        'قائمة المتابعة فارغة',
        'أضف الأسهم التي تريد متابعتها بالضغط على النجمة في بطاقة السهم، وستبقى محفوظة على جهازك.',
        '<button type="button" class="btn primary small" data-goto="scanner">استكشف فرص الماسح</button>'
      );
      return;
    }

    var cards = [];
    var missingCount = 0;
    state.watchlist.forEach(function (symbol) {
      var stock = findStock(symbol);
      if (stock) {
        cards.push(renderStockCard(stock));
      } else {
        missingCount++;
        cards.push(renderMissingWatchCard(symbol));
      }
    });

    var intro = '';
    if (missingCount > 0) {
      var note;
      if (state.mode === 'live' && state.loading && !state.snapshot) note = 'جارٍ تحميل البيانات الحالية...';
      else if (state.mode === 'live' && !state.snapshot) note = 'لا تتوفر بيانات حية حالياً لعرض أسعار الرموز المحفوظة.';
      else if (isDemoMode() && state.snapshot) note = 'بعض الرموز المحفوظة غير موجودة في البيانات التجريبية الحالية.';
      else note = 'بعض الرموز غير متاحة في البيانات الحالية وستظهر عند توفرها.';
      intro = '<p class="list-meta">' + escapeHtml(note) + '</p>';
    }

    els.watchlistContent.innerHTML = intro + '<div class="stock-list">' + cards.join('') + '</div>';
  }

  /* ------------------------------------------------------------------------
     المحفظة الشخصية
     ------------------------------------------------------------------------ */
  function computePortfolioRows() {
    var rows = state.portfolio.map(function (holding) {
      var stock = findStock(holding.symbol);
      var price = stock && stock.price !== null ? stock.price : null;
      var cost = holding.quantity * holding.avgPrice;
      var value = price !== null ? holding.quantity * price : null;
      var pnl = value !== null ? value - cost : null;
      var pnlPct = pnl !== null && cost > 0 ? (pnl / cost) * 100 : null;
      return {
        holding: holding,
        stock: stock,
        price: price,
        cost: cost,
        value: value,
        pnl: pnl,
        pnlPct: pnlPct
      };
    });

    var totals = {
      count: rows.length,
      pricedCount: 0,
      missingCount: 0,
      costAll: 0,
      costPriced: 0,
      value: 0,
      pnl: 0,
      pnlPct: null
    };
    rows.forEach(function (row) {
      totals.costAll += row.cost;
      if (row.price !== null) {
        totals.pricedCount++;
        totals.costPriced += row.cost;
        totals.value += row.value;
        totals.pnl += row.pnl;
      } else {
        totals.missingCount++;
      }
    });
    totals.pnlPct = totals.costPriced > 0 ? (totals.pnl / totals.costPriced) * 100 : null;
    return { rows: rows, totals: totals };
  }

  function moneyHtml(value, cls) {
    var text = formatNumber(value, 2) + ' <span class="currency">ج.م</span>';
    return '<p class="summary-value num' + (cls ? ' ' + cls : '') + '">' + text + '</p>';
  }

  function renderPortfolio() {
    els.portfolioDemoTag.classList.toggle('hidden', !isDemoMode());
    var data = computePortfolioRows();
    var totals = data.totals;

    var pnlCls = totals.pricedCount === 0 ? 'flat' : changeClass(totals.pnl);
    var pnlText = formatSigned(totals.pnl, 2);
    var pnlPctText = totals.pnlPct !== null ? formatPercent(totals.pnlPct) : null;

    var subPrimary;
    if (!totals.count) {
      subPrimary = 'أضف أول مركز لبدء متابعة قيمة المحفظة.';
    } else if (totals.missingCount > 0) {
      subPrimary = 'التكلفة الإجمالية: ' + formatNumber(totals.costAll, 2) + ' ج.م · ' + totals.missingCount + ' مركز بدون سعر حالي غير محتسب في القيمة.';
    } else {
      subPrimary = 'التكلفة الإجمالية: ' + formatNumber(totals.costAll, 2) + ' ج.م · القيمة السوقية محسوبة بأسعار ' + (isDemoMode() ? 'تجريبية' : 'البيانات الحالية') + '.';
    }

    var summaryHtml =
      '<div class="summary-card primary">' +
        '<p class="summary-label">القيمة السوقية' + (isDemoMode() ? ' <span class="demo-pill">تجريبي</span>' : '') + '</p>' +
        moneyHtml(totals.value, '') +
        '<p class="summary-sub">' + escapeHtml(subPrimary) + '</p>' +
      '</div>' +
      '<div class="summary-card">' +
        '<p class="summary-label">الربح / الخسارة غير المحققة</p>' +
        moneyHtml(totals.pnl, pnlCls) +
        '<p class="summary-sub">' +
          (totals.pricedCount > 0
            ? escapeHtml((totals.pnl > 0 ? 'ربح ' : (totals.pnl < 0 ? 'خسارة ' : 'بدون تغيير ')) + 'بنسبة ' + (pnlPctText || '0.00%') + ' على المراكز المتوفرة لها سعر.')
            : 'لا تتوفر أسعار حالية لحساب الأداء.') +
        '</p>' +
      '</div>' +
      '<div class="summary-card">' +
        '<p class="summary-label">إجمالي التكلفة</p>' +
        moneyHtml(totals.costAll, '') +
        '<p class="summary-sub">' + totals.pricedCount + ' من ' + totals.count + ' مركز بسعر حالي متاح.</p>' +
      '</div>' +
      '<div class="summary-card">' +
        '<p class="summary-label">عدد المراكز</p>' +
        '<p class="summary-value num">' + totals.count + '</p>' +
        '<p class="summary-sub">' + (totals.missingCount > 0 ? totals.missingCount + ' مركز بدون سعر حالي.' : 'جميع المراكز لديها سعر حالي.') + '</p>' +
      '</div>';
    els.portfolioSummary.innerHTML = summaryHtml;

    if (!data.rows.length) {
      els.holdingsList.innerHTML = emptyStateHtml(
        '💼',
        'المحفظة فارغة',
        'أضف مراكزك من النموذج أدناه (رمز السهم، الكمية، متوسط سعر الشراء) لتتابع قيمتها وأرباحها غير المحققة.',
        ''
      );
      return;
    }

    var html = data.rows.map(function (row) {
      var holding = row.holding;
      var stock = row.stock;
      var stateKey = stock ? stock.decision.key : 'watch';
      var hasPrice = row.price !== null;
      var pnlClsRow = !hasPrice ? 'flat' : changeClass(row.pnl);
      var pnlTextRow = hasPrice
        ? formatSigned(row.pnl, 2) + ' ج.م <small>(' + formatPercent(row.pnlPct) + ')</small>'
        : 'السعر الحالي غير متوفر';
      var qtyText = formatNumber(holding.quantity, Number.isInteger(holding.quantity) ? 0 : 2);
      var stateHtml = stock ? stateBadge(stateKey) : '<span class="mini-tag">بدون بيانات حالية</span>';
      var noteHtml = holding.note ? '<p class="holding-note">📝 ' + escapeHtml(holding.note) + '</p>' : '';

      return '<article class="holding-card" data-holding-id="' + escapeHtml(holding.id) + '">' +
        '<div class="holding-head">' +
          '<div class="holding-title"><span class="symbol-chip small">' + escapeHtml(holding.symbol) + '</span>' +
          '<span>' + escapeHtml(stock ? stock.name : 'غير متوفر في البيانات الحالية') + '</span></div>' +
          stateHtml +
        '</div>' +
        '<div class="holding-stats">' +
          '<div class="stat"><span>الكمية</span><strong>' + escapeHtml(qtyText) + '</strong></div>' +
          '<div class="stat"><span>المتوسط</span><strong>' + escapeHtml(formatPrice(holding.avgPrice)) + '</strong></div>' +
          '<div class="stat"><span>الحالي</span><strong>' + escapeHtml(hasPrice ? formatPrice(row.price) : '—') + '</strong></div>' +
          '<div class="stat"><span>القيمة</span><strong>' + escapeHtml(hasPrice ? formatNumber(row.value, 2) : '—') + '</strong></div>' +
        '</div>' +
        '<div class="holding-foot">' +
          '<span class="holding-pnl ' + pnlClsRow + '">' + pnlTextRow + '</span>' +
          '<div class="holding-actions">' +
            '<button type="button" class="mini-btn" data-edit-holding="' + escapeHtml(holding.id) + '">تعديل</button>' +
            '<button type="button" class="mini-btn danger" data-delete-holding="' + escapeHtml(holding.id) + '">حذف</button>' +
          '</div>' +
        '</div>' +
        noteHtml +
        '</article>';
    }).join('');
    els.holdingsList.innerHTML = html;
  }

  function resetHoldingForm() {
    els.holdingForm.reset();
    els.holdingId.value = '';
    els.holdingFormError.textContent = '';
    els.holdingFormMode.textContent = 'جديد';
    els.holdingFormTitle.textContent = 'إضافة مركز';
    els.holdingSubmitBtn.textContent = 'إضافة للمحفظة';
    els.holdingCancelBtn.classList.add('hidden');
  }

  function startEditHolding(id) {
    var holding = null;
    for (var i = 0; i < state.portfolio.length; i++) {
      if (state.portfolio[i].id === id) { holding = state.portfolio[i]; break; }
    }
    if (!holding) return;
    els.holdingId.value = holding.id;
    els.holdingSymbol.value = holding.symbol;
    els.holdingQty.value = String(holding.quantity);
    els.holdingAvg.value = String(holding.avgPrice);
    els.holdingNote.value = holding.note || '';
    els.holdingFormError.textContent = '';
    els.holdingFormMode.textContent = 'تعديل';
    els.holdingFormTitle.textContent = 'تعديل المركز';
    els.holdingSubmitBtn.textContent = 'تحديث المركز';
    els.holdingCancelBtn.classList.remove('hidden');
    if (els.holdingForm.scrollIntoView) {
      try {
        els.holdingForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } catch (err) {
        els.holdingForm.scrollIntoView();
      }
    }
    try { els.holdingSymbol.focus({ preventScroll: true }); } catch (err) { /* تجاهل */ }
  }

  function deleteHolding(id) {
    var holding = null;
    for (var i = 0; i < state.portfolio.length; i++) {
      if (state.portfolio[i].id === id) { holding = state.portfolio[i]; break; }
    }
    if (!holding) return;
    if (!window.confirm('حذف مركز ' + holding.symbol + ' (الكمية ' + holding.quantity + ') من المحفظة؟')) return;
    state.portfolio = state.portfolio.filter(function (item) { return item.id !== id; });
    savePortfolio();
    if (els.holdingId.value === id) resetHoldingForm();
    renderPortfolio();
    showToast('تم حذف المركز من المحفظة.', 'success');
  }

  function handleHoldingSubmit(event) {
    event.preventDefault();
    els.holdingFormError.textContent = '';

    var rawSymbol = els.holdingSymbol.value.trim().toUpperCase();
    if (!/^[A-Z0-9.\-]{1,12}$/.test(rawSymbol)) {
      els.holdingFormError.textContent = 'أدخل رمز سهم صحيحاً (أحرف إنجليزية وأرقام فقط، مثل COMI).';
      els.holdingSymbol.focus();
      return;
    }
    var symbol = normalizeSymbol(rawSymbol);

    var qty = parseNumber(els.holdingQty.value);
    if (qty === null || !Number.isInteger(qty) || qty <= 0 || qty > 1000000000) {
      els.holdingFormError.textContent = 'الكمية يجب أن تكون عدداً صحيحاً موجباً (مثال: 100).';
      els.holdingQty.focus();
      return;
    }

    var avgPrice = positiveNumber(els.holdingAvg.value);
    if (avgPrice === null || avgPrice > 1000000000) {
      els.holdingFormError.textContent = 'أدخل متوسط سعر شراء صحيحاً وأكبر من صفر.';
      els.holdingAvg.focus();
      return;
    }

    var note = cleanText(els.holdingNote.value, 120, '');
    var editId = els.holdingId.value.trim();
    var existing = null;
    for (var i = 0; i < state.portfolio.length; i++) {
      if (state.portfolio[i].id === editId) { existing = state.portfolio[i]; break; }
    }

    if (existing) {
      existing.symbol = symbol;
      existing.quantity = qty;
      existing.avgPrice = avgPrice;
      existing.note = note;
      savePortfolio();
      resetHoldingForm();
      renderPortfolio();
      showToast('تم تحديث المركز في المحفظة.', 'success');
      return;
    }

    if (state.portfolio.length >= 500) {
      els.holdingFormError.textContent = 'وصلت المحفظة إلى الحد الأقصى (500 مركز).';
      return;
    }

    state.portfolio.push({
      id: createId('h'),
      symbol: symbol,
      quantity: qty,
      avgPrice: avgPrice,
      note: note,
      createdAt: new Date().toISOString()
    });
    savePortfolio();
    resetHoldingForm();
    renderPortfolio();
    showToast('تمت إضافة المركز إلى المحفظة.', 'success');
  }

  /* ------------------------------------------------------------------------
     النسخ الاحتياطي: تصدير واستيراد JSON / CSV (بدون إعدادات API أو المفتاح)
     ------------------------------------------------------------------------ */
  function buildBackupObject() {
    return {
      app: APP_NAME,
      version: 1,
      exportedAt: new Date().toISOString(),
      watchlist: state.watchlist.slice(),
      portfolio: state.portfolio.map(function (item) {
        return {
          id: item.id,
          symbol: item.symbol,
          quantity: item.quantity,
          avgPrice: item.avgPrice,
          note: item.note || '',
          createdAt: item.createdAt || null
        };
      })
    };
  }

  function buildBackupJson() {
    return JSON.stringify(buildBackupObject(), null, 2);
  }

  function csvCell(value) {
    var s = value === null || value === undefined ? '' : String(value);
    if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function buildBackupCsv() {
    var rows = [['record_type', 'symbol', 'quantity', 'avg_price', 'note'].join(',')];
    state.watchlist.forEach(function (symbol) {
      rows.push(['watchlist', csvCell(symbol), '', '', ''].join(','));
    });
    state.portfolio.forEach(function (item) {
      rows.push(['portfolio', csvCell(item.symbol), csvCell(item.quantity), csvCell(item.avgPrice), csvCell(item.note || '')].join(','));
    });
    return '\uFEFF' + rows.join('\r\n') + '\r\n';
  }

  function backupDateStamp() {
    var d = new Date();
    return d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '-' + pad2(d.getHours()) + pad2(d.getMinutes());
  }

  function downloadTextFile(filename, content, mime) {
    var blob = new Blob([content], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      if (a.parentNode) a.parentNode.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1800);
  }

  function legacyCopy(text) {
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      var ok = false;
      try {
        ta.focus();
        ta.select();
        ta.setSelectionRange(0, ta.value.length);
        ok = document.execCommand('copy');
      } catch (err) {
        ok = false;
      }
      document.body.removeChild(ta);
      if (ok) resolve();
      else reject(new Error('copy failed'));
    });
  }

  function copyTextToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () {
        return legacyCopy(text);
      });
    }
    return legacyCopy(text);
  }

  function parseCsvRows(text) {
    var rows = [];
    var row = [];
    var field = '';
    var inQuotes = false;
    var i = 0;
    var s = String(text).replace(/^\uFEFF/, '');
    while (i < s.length) {
      var ch = s.charAt(i);
      if (inQuotes) {
        if (ch === '"') {
          if (s.charAt(i + 1) === '"') {
            field += '"';
            i += 2;
            continue;
          }
          inQuotes = false;
          i++;
          continue;
        }
        field += ch;
        i++;
        continue;
      }
      if (ch === '"') {
        inQuotes = true;
        i++;
        continue;
      }
      if (ch === ',') {
        row.push(field);
        field = '';
        i++;
        continue;
      }
      if (ch === '\r' || ch === '\n') {
        if (ch === '\r' && s.charAt(i + 1) === '\n') i++;
        row.push(field);
        field = '';
        rows.push(row);
        row = [];
        i++;
        continue;
      }
      field += ch;
      i++;
    }
    if (field.length > 0 || row.length > 0) {
      row.push(field);
      rows.push(row);
    }
    return rows.filter(function (r) {
      return r.some(function (cell) { return String(cell).trim() !== ''; });
    });
  }

  function importWatchlistFromRows(watchlist) {
    return uniqueStrings(watchlist.map(normalizeSymbol).filter(Boolean)).slice(0, 500);
  }

  function parseBackupPortfolioArray(portfolio) {
    return sanitizePortfolio(Array.isArray(portfolio) ? portfolio : []);
  }

  function parseBackupJsonText(text) {
    var cleaned = String(text).replace(/^\uFEFF/, '').trim();
    var data;
    try {
      data = JSON.parse(cleaned);
    } catch (err) {
      throw new Error('ملف JSON غير صالح. تأكد من نسخه كاملاً.');
    }

    var sourceObj;
    if (Array.isArray(data)) {
      if (data.length > 0 && typeof data[0] === 'object' && data[0] !== null) sourceObj = { portfolio: data };
      else sourceObj = { watchlist: data };
    } else if (data && typeof data === 'object') {
      sourceObj = data;
    } else {
      throw new Error('صيغة النسخة الاحتياطية غير معروفة.');
    }

    var hasWatch = Array.isArray(sourceObj.watchlist);
    var hasPortfolio = Array.isArray(sourceObj.portfolio);
    if (!hasWatch && !hasPortfolio) {
      throw new Error('النسخة لا تحتوي على watchlist أو portfolio.');
    }

    var watchlist = hasWatch ? importWatchlistFromRows(sourceObj.watchlist) : [];
    var portfolio = hasPortfolio ? parseBackupPortfolioArray(sourceObj.portfolio) : [];
    return { watchlist: watchlist, portfolio: portfolio };
  }

  function findHeaderIndex(headers, aliases) {
    for (var i = 0; i < headers.length; i++) {
      var h = String(headers[i]).replace(/^\uFEFF/, '').trim().toLowerCase();
      if (aliases.indexOf(h) !== -1) return i;
    }
    return -1;
  }

  function parseBackupCsvText(text) {
    var rows = parseCsvRows(text);
    if (!rows.length) throw new Error('ملف CSV فارغ.');
    var headers = rows[0].map(function (h) { return String(h).replace(/^\uFEFF/, '').trim().toLowerCase(); });
    var idxType = findHeaderIndex(headers, ['record_type', 'type', 'record', 'kind', 'النوع']);
    var idxSymbol = findHeaderIndex(headers, ['symbol', 'ticker', 'code', 'الرمز', 'رمز']);
    var idxQty = findHeaderIndex(headers, ['quantity', 'qty', 'الكمية', 'كمية']);
    var idxAvg = findHeaderIndex(headers, ['avg_price', 'avgprice', 'average_price', 'averageprice', 'avg', 'متوسط', 'متوسط_الشراء', 'متوسط الشراء']);
    var idxNote = findHeaderIndex(headers, ['note', 'notes', 'ملاحظة', 'ملاحظات']);

    if (idxType < 0 || idxSymbol < 0) {
      throw new Error('ملف CSV يجب أن يحتوي على ترويسة record_type,symbol على الأقل.');
    }

    var watchlist = [];
    var portfolio = [];
    var invalidRows = 0;

    rows.slice(1).forEach(function (cells) {
      var type = String(cells[idxType] || '').trim().toLowerCase();
      var symbol = normalizeSymbol(cells[idxSymbol] || '');
      if (!symbol) return;

      if (type === 'watchlist' || type === 'watch' || type === 'متابعة' || type === 'قائمة المتابعة') {
        watchlist.push(symbol);
        return;
      }

      if (type === 'portfolio' || type === 'holding' || type === 'محفظة' || type === 'محفظة شخصية') {
        var qty = parseNumber(idxQty >= 0 ? cells[idxQty] : '');
        var avg = positiveNumber(idxAvg >= 0 ? cells[idxAvg] : '');
        if (qty === null || !Number.isInteger(qty) || qty <= 0 || avg === null) {
          invalidRows++;
          return;
        }
        var note = cleanText(idxNote >= 0 ? cells[idxNote] : '', 120, '');
        portfolio.push({
          id: createId('h'),
          symbol: symbol,
          quantity: qty,
          avgPrice: avg,
          note: note,
          createdAt: new Date().toISOString()
        });
      }
    });

    watchlist = importWatchlistFromRows(watchlist);
    portfolio = sanitizePortfolio(portfolio);

    if (!watchlist.length && !portfolio.length) {
      throw new Error('لم يتم العثور على سجلات صالحة في ملف CSV.');
    }
    return { watchlist: watchlist, portfolio: portfolio, invalidRows: invalidRows };
  }

  function parseBackupText(text) {
    var cleaned = String(text === null || text === undefined ? '' : text).replace(/^\uFEFF/, '').trim();
    if (!cleaned) throw new Error('النص فارغ.');
    if (cleaned.charAt(0) === '{' || cleaned.charAt(0) === '[') {
      return parseBackupJsonText(cleaned);
    }
    return parseBackupCsvText(cleaned);
  }

  function applyBackup(parsed, sourceLabel) {
    var message = 'سيتم استبدال البيانات الحالية بالنسخة المستوردة' + (sourceLabel ? ' (' + sourceLabel + ')' : '') + ':\n' +
      '• قائمة المتابعة: ' + parsed.watchlist.length + '\n' +
      '• المحفظة: ' + parsed.portfolio.length + ' مركز\n' +
      'هل تريد المتابعة؟';
    if (!window.confirm(message)) return false;

    state.watchlist = importWatchlistFromRows(parsed.watchlist);
    state.portfolio = sanitizePortfolio(parsed.portfolio);
    saveWatchlist();
    savePortfolio();
    resetHoldingForm();
    renderAll();
    var statusText = 'تم الاستيراد: قائمة المتابعة (' + state.watchlist.length + ') · المحفظة (' + state.portfolio.length + ' مركز).';
    if (parsed.invalidRows && parsed.invalidRows > 0) statusText += ' تم تجاهل ' + parsed.invalidRows + ' سطراً غير صالح.';
    setBackupStatus(statusText, 'success');
    showToast('تم استيراد النسخة الاحتياطية بنجاح.', 'success');
    return true;
  }

  function handleImportText(text, sourceLabel) {
    try {
      var parsed = parseBackupText(text);
      return applyBackup(parsed, sourceLabel || '');
    } catch (err) {
      var msg = err && err.message ? err.message : 'تعذر قراءة النسخة الاحتياطية.';
      setBackupStatus(msg, 'error');
      showToast(msg, 'error');
      return false;
    }
  }

  function setBackupStatus(message, type) {
    els.backupStatus.className = 'form-status' + (type ? ' ' + type : '');
    els.backupStatus.textContent = message || '';
  }

  function renderBackupStatus() {
    els.backupStatus.className = 'form-status';
    els.backupStatus.textContent = 'البيانات المحفوظة حالياً: قائمة المتابعة (' + state.watchlist.length + ') · المحفظة (' + state.portfolio.length + ' مركز).';
  }

  /* ------------------------------------------------------------------------
     الإعدادات: حالة المصدر
     ------------------------------------------------------------------------ */
  function syncSettingsInputs() {
    els.apiUrlInput.value = state.settings.apiUrl || '';
    els.apiKeyInput.value = state.settings.apiKey || '';
  }

  function renderSettings() {
    var live = state.mode === 'live';
    var badgeClass = 'mini-tag';
    var badgeText = 'وضع تجريبي';
    if (live) {
      if (state.stale || state.error) {
        badgeClass = 'mini-tag warn';
        badgeText = state.stale ? 'حي · غير محدّث' : 'حي · خطأ';
      } else if (state.loading) {
        badgeClass = 'mini-tag';
        badgeText = 'جارٍ التحديث';
      } else {
        badgeClass = 'mini-tag ok';
        badgeText = 'بيانات حية';
      }
    } else {
      badgeClass = 'mini-tag warn';
    }
    els.settingsModeBadge.className = badgeClass;
    els.settingsModeBadge.textContent = badgeText;
    els.settingsError.textContent = '';

    var html = '';
    if (!live) {
      html = '<div class="status-box demo"><strong>الوضع التجريبي نشط</strong>' +
        'لم يتم ضبط رابط API؛ جميع الأسهم والمؤشرات المعروضة بيانات تجريبية للعرض فقط وليست بيانات حية. أدخل رابط API أدناه ثم احفظ لتفعيل الجلب الحي.</div>';
    } else {
      var cls = state.error ? 'error' : (state.stale ? 'demo' : 'ok');
      var title;
      if (state.error) title = 'تعذر تحديث البيانات الحية';
      else if (state.loading) title = 'جارٍ جلب البيانات الحية...';
      else if (state.stale) title = 'بيانات حية غير محدّثة';
      else title = 'البيانات الحية مفعّلة';
      var lines = '<span class="status-url ltr">' + escapeHtml(state.settings.apiUrl) + '</span>';
      if (state.snapshot) {
        lines += '<span class="status-line">المصدر: ' + escapeHtml(state.snapshot.source) + ' · آخر تحديث: ' +
          escapeHtml(formatCairoDateTime(state.snapshot.asOf)) + ' · ' + state.snapshot.stocks.length + ' سهم.</span>';
      }
      if (state.settings.apiKey) {
        lines += '<span class="status-line">المفتاح الاختياري محفوظ محلياً على الجهاز، ويُرسل في الترويسة X-API-Key فقط إلى الرابط أعلاه. لا يُعرض ولا يُصدَّر.</span>';
      }
      if (state.error) lines += '<span class="status-error">' + escapeHtml(state.error) + '</span>';
      html = '<div class="status-box ' + cls + '"><strong>' + escapeHtml(title) + '</strong>' + lines + '</div>';
    }
    els.settingsStatus.innerHTML = html;
  }

  /* ------------------------------------------------------------------------
     قائمة المتابعة: تبديل النجمة والمزامنة
     ------------------------------------------------------------------------ */
  function syncStarButtons() {
    var buttons = document.querySelectorAll('[data-star]');
    Array.prototype.forEach.call(buttons, function (btn) {
      var symbol = normalizeSymbol(btn.getAttribute('data-star'));
      var active = state.watchlist.indexOf(symbol) !== -1;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.setAttribute('aria-label', active ? 'إزالة ' + symbol + ' من قائمة المتابعة' : 'إضافة ' + symbol + ' إلى قائمة المتابعة');
      if (btn.classList.contains('star-btn')) {
        btn.textContent = active ? '★' : '☆';
        btn.setAttribute('title', active ? 'إزالة من المتابعة' : 'إضافة للمتابعة');
      }
    });
  }

  function toggleWatch(symbol) {
    var sym = normalizeSymbol(symbol);
    if (!sym) return;
    var idx = state.watchlist.indexOf(sym);
    var added;
    if (idx !== -1) {
      state.watchlist.splice(idx, 1);
      added = false;
    } else {
      state.watchlist.push(sym);
      state.watchlist = importWatchlistFromRows(state.watchlist);
      added = true;
    }
    saveWatchlist();
    renderScanner();
    renderWatchlist();
    if (state.tab === 'settings') renderBackupStatus();
    syncStarButtons();
    showToast(added ? 'أُضيف ' + sym + ' إلى قائمة المتابعة.' : 'أُزيل ' + sym + ' من قائمة المتابعة.', added ? 'success' : '');
  }

  /* ------------------------------------------------------------------------
     نافذة تفاصيل السهم: الهيكل، الخطة، الشارت، الحاسبة
     ------------------------------------------------------------------------ */
  function tradingViewUrl(symbol) {
    var params = new URLSearchParams();
    params.set('symbol', 'EGX:' + symbol);
    params.set('interval', 'D');
    params.set('hidesidetoolbar', '1');
    params.set('hidetoptoolbar', '0');
    params.set('symboledit', '0');
    params.set('saveimage', '0');
    params.set('toolbarbg', '0b1220');
    params.set('theme', 'dark');
    params.set('style', '1');
    params.set('timezone', 'Africa/Cairo');
    params.set('locale', 'ar_EG');
    params.set('withdateranges', '1');
    params.set('allow_symbol_change', '0');
    return 'https://s.tradingview.com/widgetembed/?' + params.toString();
  }

  function planBoxHtml(label, value, cls) {
    return '<div class="plan-box' + (cls ? ' ' + cls : '') + '">' +
      '<span>' + escapeHtml(label) + '</span>' +
      '<strong>' + escapeHtml(value) + '</strong>' +
      '</div>';
  }

  function renderDetailHero(stock) {
    var key = stock.decision.key;
    var isDemo = isDemoMode();
    var session = computeMarketSession(new Date());
    state.session = session;
    var sessionHtml;
    if (session.status === 'open') {
      sessionHtml = '<p class="session-note"><span class="note-icon" aria-hidden="true">🕒</span><span>السوق مفتوحة الآن (توقيت القاهرة ' +
        escapeHtml(session.cairoTime) + '). راجع السعر اللحظي قبل التنفيذ.</span></p>';
    } else {
      sessionHtml = '<p class="session-note"><span class="note-icon" aria-hidden="true">🕒</span><span>السوق ' + escapeHtml(session.label) +
        ' الآن (' + escapeHtml(session.cairoTime) + ' بتوقيت القاهرة). الخطة مبنية على آخر بيانات متاحة وتُطبَّق عند الافتتاح؛ راجع السعر قبل التنفيذ.</span></p>';
    }
    var demoHtml = isDemo
      ? '<p class="session-note"><span class="note-icon" aria-hidden="true">🧪</span><span>هذه الأسعار والأرقام تجريبية للعرض فقط، وليست بيانات حية.</span></p>'
      : '';

    return '<section class="detail-hero" data-state="' + key + '">' +
      '<div class="hero-top">' + stateBadge(key, 'big') + (isDemo ? '<span class="demo-pill">بيانات تجريبية</span>' : '') + '</div>' +
      '<div class="hero-quote">' +
        '<div class="hero-price-wrap"><span class="hero-price">' + escapeHtml(formatPrice(stock.price)) + '</span><span class="currency">ج.م</span></div>' +
        changeHtml(stock, 'hero-change') +
      '</div>' +
      '<p class="hero-summary">' + escapeHtml(stock.decision.summary) + '</p>' +
      demoHtml + sessionHtml +
      '</section>';
  }

  function renderDetailChart(stock) {
    var url = tradingViewUrl(stock.symbol);
    return '<section class="card chart-card">' +
      '<div class="card-head"><h3>الشارت الفني</h3><span class="mini-tag" dir="ltr">TradingView · EGX:' + escapeHtml(stock.symbol) + '</span></div>' +
      '<div class="chart-wrap">' +
        '<iframe src="' + escapeHtml(url) + '" title="شارت ' + escapeHtml(stock.symbol) + ' على TradingView" loading="eager" allowfullscreen></iframe>' +
      '</div>' +
      '<p class="chart-note">الشارت من TradingView ويعرض بيانات السوق الفعلية للرمز EGX:' + escapeHtml(stock.symbol) +
      '، وقد يختلف عن الأسعار ' + (isDemoMode() ? 'التجريبية ' : '') + 'في التطبيق. يتطلب اتصالاً بالإنترنت.</p>' +
      '</section>';
  }

  function renderDetailPlan(stock) {
    var decision = stock.decision;
    var plan = decision.plan;
    var key = decision.key;
    var boxes = '';
    var ratios = '';
    var alertHtml = '';

    if (key === 'buy') {
      boxes = '<div class="plan-metrics">' +
        planBoxHtml('سعر الدخول المقترح', formatPrice(plan.entry), 'entry') +
        planBoxHtml('الهدف المتوقع', formatPrice(plan.target), 'target') +
        planBoxHtml('وقف الخسارة', formatPrice(plan.stop), 'stop') +
        '</div>';
    } else if (key === 'wait') {
      boxes = '<div class="plan-metrics">' +
        planBoxHtml('منطقة انتظار الشراء', formatPrice(plan.zoneLow) + ' – ' + formatPrice(plan.zoneHigh), 'wait entry') +
        planBoxHtml('الهدف بعد الدخول', formatPrice(plan.target), 'target') +
        planBoxHtml('وقف الخسارة', formatPrice(plan.stop), 'stop') +
        '</div>';
    } else if (key === 'sell') {
      boxes = '<div class="plan-metrics two">' +
        planBoxHtml('إعادة التقييم فوق', formatPrice(plan.reevaluateAbove), 'entry') +
        planBoxHtml('كسر يؤكد الضعف', formatPrice(plan.breakdownBelow), 'stop') +
        '</div>';
      alertHtml = '<div class="plan-alert danger"><span aria-hidden="true">🔴</span><span>الاتجاه هابط: لا تفتح مركزاً شرائياً جديداً. لمن يملك السهم، استخدم الارتدادات دون مستوى إعادة التقييم لتقليص المركز.</span></div>';
    } else if (key === 'watch' && plan.watchAbove !== null) {
      boxes = '<div class="plan-metrics two">' +
        planBoxHtml('اختراق مؤكد فوق', formatPrice(plan.watchAbove), 'entry') +
        planBoxHtml('كسر تحت', formatPrice(plan.watchBelow), 'stop') +
        '</div>';
      alertHtml = '<div class="plan-alert"><span aria-hidden="true">👀</span><span>راقب فقط: لا يوجد اتجاه واضح. لا تدخل قبل اختراق مؤكد للمقاومة أو كسر واضح للدعم.</span></div>';
    } else {
      var missingText = decision.missingFields && decision.missingFields.length ? decision.missingFields.join('، ') : 'بيانات الاتجاه';
      alertHtml = '<div class="plan-alert warn"><span aria-hidden="true">⚠️</span><span>لا يمكن بناء خطة أرقام لأن البيانات غير مكتملة: ' +
        escapeHtml(missingText) + '. راقب فقط ولا تنفذ صفقة بناءً على هذه البيانات.</span></div>';
    }

    if (plan.rewardRisk !== null) {
      ratios = '<div class="plan-ratios">' +
        '<span>المخاطرة من الدخول: <b class="neg">' + formatNumber(plan.riskPercent, 1) + '%</b></span>' +
        '<span>العائد حتى الهدف: <b class="pos">' + formatNumber(plan.rewardPercent, 1) + '%</b></span>' +
        '<span>العائد/المخاطرة: <b>' + formatNumber(plan.rewardRisk, 2) + ':1</b></span>' +
        '</div>';
    }

    var reasonsHtml = decision.reasons.map(function (reason) {
      return '<li>' + escapeHtml(reason) + '</li>';
    }).join('');
    var conditionsHtml = decision.conditions.map(function (condition) {
      return '<li>' + escapeHtml(condition) + '</li>';
    }).join('');

    return '<section class="card plan-card">' +
      '<div class="card-head"><h3>خطة التداول المبسطة</h3><span class="mini-tag">' + decision.emoji + ' ' + escapeHtml(decision.label) + '</span></div>' +
      boxes + alertHtml + ratios +
      '<div class="plan-block"><h4>لماذا هذا القرار؟</h4><ul class="plan-list">' + reasonsHtml + '</ul></div>' +
      '<div class="plan-block"><h4>شروط التنفيذ والإلغاء</h4><ul class="plan-list">' + conditionsHtml + '</ul></div>' +
      '</section>';
  }

  function getCalcPrefill(stock) {
    var plan = stock.decision.plan;
    var entry = plan.entry !== null ? plan.entry : (plan.zoneHigh !== null ? plan.zoneHigh : stock.price);
    return {
      entry: entry,
      stop: plan.stop,
      target: plan.target
    };
  }

  function inputValueAttr(value) {
    if (value === null || value === undefined) return '';
    return escapeHtml(String(value));
  }

  function renderDetailCalculator(stock) {
    var prefill = getCalcPrefill(stock);
    return '<section class="card calc-card" aria-labelledby="calcTitle">' +
      '<div class="card-head"><h3 id="calcTitle">حاسبة حجم الصفقة</h3>' +
      '<button type="button" class="link-btn" id="calcResetBtn">استخدم مستويات الخطة</button></div>' +
      '<form id="calcForm" novalidate>' +
        '<div class="form-grid two">' +
          '<label class="field"><span>رأس المال (ج.م)</span>' +
            '<input id="calcCapital" class="text-input" type="number" min="1" step="any" inputmode="decimal" value="' + inputValueAttr(state.calc.capital) + '"></label>' +
          '<label class="field"><span>نسبة المخاطرة من رأس المال (%)</span>' +
            '<input id="calcRisk" class="text-input" type="number" min="0.1" max="100" step="0.1" inputmode="decimal" value="' + inputValueAttr(state.calc.riskPct) + '"></label>' +
          '<label class="field"><span>سعر الدخول (ج.م)</span>' +
            '<input id="calcEntry" class="text-input" type="number" min="0.0001" step="any" inputmode="decimal" value="' + inputValueAttr(prefill.entry) + '"></label>' +
          '<label class="field"><span>سعر الوقف (ج.م)</span>' +
            '<input id="calcStop" class="text-input" type="number" min="0.0001" step="any" inputmode="decimal" value="' + inputValueAttr(prefill.stop) + '"></label>' +
          '<label class="field"><span>الهدف (اختياري)</span>' +
            '<input id="calcTarget" class="text-input" type="number" min="0.0001" step="any" inputmode="decimal" value="' + inputValueAttr(prefill.target) + '"></label>' +
        '</div>' +
        '<div id="calcResults" class="calc-results" aria-live="polite"></div>' +
      '</form>' +
      '<p class="hint">للصفقات الشرائية فقط (Long). النتائج تقديرية ولا تشمل العمولات والضرائب وفروق السيولة؛ الكمية تُقرَّب لأسفل وتُقيَّد بقيمة رأس المال المتاح.</p>' +
      '</section>';
  }

  function renderDetailStats(stock) {
    var items = [
      { label: 'الاتجاه', value: TREND_LABELS[stock.trendResolved] || 'غير محدد', numeric: false },
      { label: 'RSI (14)', value: stock.rsi !== null ? formatNumber(stock.rsi, 1) : '—', numeric: true },
      { label: 'الحجم', value: stock.volume !== null ? formatVolume(stock.volume) : '—', numeric: false },
      { label: 'الدعم', value: stock.support !== null ? formatPrice(stock.support) : '—', numeric: true },
      { label: 'المقاومة', value: stock.resistance !== null ? formatPrice(stock.resistance) : '—', numeric: true },
      { label: 'نطاق اليوم', value: stock.high !== null && stock.low !== null ? formatPrice(stock.low) + ' – ' + formatPrice(stock.high) : '—', numeric: true }
    ];
    var html = items.map(function (item) {
      return '<div class="stat-box"><span>' + escapeHtml(item.label) + '</span>' +
        '<strong' + (item.numeric ? ' class="num"' : '') + '>' + escapeHtml(item.value) + '</strong></div>';
    }).join('');
    var tag = stock.decision.missingFields && stock.decision.missingFields.length
      ? '<span class="mini-tag warn">بيانات ناقصة</span>'
      : '<span class="mini-tag ok">بيانات مكتملة</span>';
    return '<section class="card stats-card">' +
      '<div class="card-head"><h3>قراءة سريعة</h3>' + tag + '</div>' +
      '<div class="stats-grid">' + html + '</div>' +
      '</section>';
  }

  function buildDetailHtml(stock) {
    var starred = state.watchlist.indexOf(stock.symbol) !== -1;
    var starLabel = starred ? 'إزالة ' + stock.symbol + ' من قائمة المتابعة' : 'إضافة ' + stock.symbol + ' إلى قائمة المتابعة';
    var closeIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg>';

    return '<header class="detail-header">' +
        '<button type="button" class="icon-btn" data-close-detail="1" aria-label="إغلاق تفاصيل السهم" title="إغلاق">' + closeIcon + '</button>' +
        '<div class="detail-title-wrap">' +
          '<span class="symbol-chip">' + escapeHtml(stock.symbol) + '</span>' +
          '<div class="detail-title-text"><h2 id="detailTitle">' + escapeHtml(stock.name) + '</h2>' +
          '<p>' + escapeHtml(stock.sector) + ' · EGX:' + escapeHtml(stock.symbol) + '</p></div>' +
        '</div>' +
        '<button type="button" id="detailStar" class="star-btn' + (starred ? ' active' : '') + '" data-star="' + escapeHtml(stock.symbol) + '" aria-label="' + escapeHtml(starLabel) + '" aria-pressed="' + starred + '" title="' + (starred ? 'إزالة من المتابعة' : 'إضافة للمتابعة') + '">' + (starred ? '★' : '☆') + '</button>' +
      '</header>' +
      '<div class="detail-body">' +
        renderDetailHero(stock) +
        renderDetailChart(stock) +
        renderDetailPlan(stock) +
        renderDetailCalculator(stock) +
        renderDetailStats(stock) +
        '<p class="detail-disclaimer">تحليل تعليمي آلي مبني على البيانات المتاحة، وليس توصية استثمارية. الأسعار قد تكون متأخرة والشارت من TradingView. القرار النهائي وإدارة المخاطر مسؤوليتك.</p>' +
      '</div>';
  }

  function openDetail(symbol) {
    var stock = findStock(symbol);
    if (!stock) {
      showToast('هذا السهم غير متوفر في البيانات الحالية.', 'error');
      return;
    }
    state.lastFocus = document.activeElement;
    state.detailSymbol = stock.symbol;
    els.detailContent.innerHTML = buildDetailHtml(stock);
    els.detailModal.classList.remove('hidden');
    document.body.classList.add('modal-open');
    els.detailPanel.scrollTop = 0;
    updateCalculator();
    setTimeout(function () {
      var focusTarget = els.detailModal.querySelector('.detail-header [data-close-detail]');
      if (focusTarget && state.detailSymbol) {
        try { focusTarget.focus({ preventScroll: true }); } catch (err) { /* تجاهل */ }
      }
    }, 40);
  }

  function closeDetail() {
    if (!state.detailSymbol && els.detailModal.classList.contains('hidden')) return;
    state.detailSymbol = null;
    els.detailModal.classList.add('hidden');
    els.detailContent.innerHTML = '';
    document.body.classList.remove('modal-open');
    if (state.lastFocus && typeof state.lastFocus.focus === 'function') {
      try { state.lastFocus.focus({ preventScroll: true }); } catch (err) { /* تجاهل */ }
    }
    state.lastFocus = null;
  }

  function updateCalculator() {
    var resultsEl = document.getElementById('calcResults');
    if (!resultsEl) return;

    var capitalEl = document.getElementById('calcCapital');
    var riskEl = document.getElementById('calcRisk');
    var entryEl = document.getElementById('calcEntry');
    var stopEl = document.getElementById('calcStop');
    var targetEl = document.getElementById('calcTarget');
    if (!capitalEl || !riskEl || !entryEl || !stopEl || !targetEl) return;

    var capital = parseNumber(capitalEl.value);
    var riskPct = parseNumber(riskEl.value);
    var entry = parseNumber(entryEl.value);
    var stop = parseNumber(stopEl.value);
    var targetRaw = targetEl.value.trim();
    var target = targetRaw === '' ? null : parseNumber(targetRaw);

    if (capital !== null && capital > 0) state.calc.capital = capital;
    if (riskPct !== null && riskPct > 0 && riskPct <= 100) state.calc.riskPct = riskPct;

    function hint(text, cls) {
      resultsEl.innerHTML = '<div class="calc-hint' + (cls ? ' ' + cls : '') + '">' + escapeHtml(text) + '</div>';
    }

    if (capital === null || capital <= 0) { hint('أدخل رأس مال صحيحاً أكبر من صفر.', 'error'); return; }
    if (riskPct === null || riskPct <= 0 || riskPct > 100) { hint('أدخل نسبة مخاطرة بين 0.1% و100%.', 'error'); return; }
    if (entry === null || entry <= 0) { hint('أدخل سعر دخول صحيحاً أكبر من صفر.', 'error'); return; }
    if (stop === null || stop <= 0) { hint('أدخل سعر وقف صحيحاً أكبر من صفر، أو استخدم زر «استخدم مستويات الخطة».', 'error'); return; }
    if (stop >= entry) { hint('وقف الخسارة يجب أن يكون أقل من سعر الدخول (الحاسبة للشراء فقط).', 'error'); return; }
    if (targetRaw !== '' && (target === null || target <= 0)) { hint('أدخل هدفاً صحيحاً أكبر من صفر أو اتركه فارغاً.', 'error'); return; }
    if (target !== null && target <= entry) { hint('الهدف يجب أن يكون أعلى من سعر الدخول، أو اتركه فارغاً.', 'error'); return; }

    var riskAmount = capital * (riskPct / 100);
    var riskPerShare = entry - stop;
    var rawShares = Math.floor((riskAmount / riskPerShare) + 1e-9);
    var maxShares = Math.floor((capital / entry) + 1e-9);

    if (maxShares < 1) {
      hint('رأس المال (' + formatNumber(capital, 2) + ' ج.م) لا يكفي لشراء سهم واحد عند سعر الدخول ' + formatPrice(entry) + ' ج.م.', 'error');
      return;
    }
    if (rawShares < 1) {
      hint('المخاطرة المخصصة (' + formatNumber(riskAmount, 2) + ' ج.م) أقل من مخاطرة سهم واحد (' + formatNumber(riskPerShare, 2) + ' ج.م). ارفع نسبة المخاطرة أو رأس المال قليلاً.', 'error');
      return;
    }

    var shares = Math.min(rawShares, maxShares);
    var positionCost = shares * entry;
    var actualRisk = shares * riskPerShare;
    var actualRiskPct = (actualRisk / capital) * 100;
    var weight = (positionCost / capital) * 100;
    var reward = target !== null ? shares * (target - entry) : null;
    var rr = target !== null ? (target - entry) / riskPerShare : null;
    var returnPct = target !== null ? ((target - entry) / entry) * 100 : null;
    var cappedByCapital = rawShares > maxShares;

    var html = '<div class="calc-results-grid">' +
      '<div class="calc-stat"><span>عدد الأسهم</span><strong>' + formatNumber(shares, 0) + '</strong><small>أكبر كمية ضمن حدود المخاطرة ورأس المال</small></div>' +
      '<div class="calc-stat"><span>قيمة الصفقة</span><strong>' + formatNumber(positionCost, 2) + ' <span class="currency">ج.م</span></strong><small>' + formatNumber(weight, 1) + '% من رأس المال</small></div>' +
      '<div class="calc-stat"><span>المخاطرة المحتملة</span><strong class="neg">' + formatNumber(actualRisk, 2) + ' <span class="currency">ج.م</span></strong><small>' + formatNumber(actualRiskPct, 2) + '% من رأس المال</small></div>' +
      '<div class="calc-stat"><span>الربح المحتمل عند الهدف</span><strong' + (reward !== null ? ' class="pos"' : '') + '>' +
        (reward !== null ? formatNumber(reward, 2) + ' <span class="currency">ج.م</span>' : '—') + '</strong><small>' +
        (reward !== null ? '+' + formatNumber(returnPct, 2) + '% · عائد/مخاطرة ' + formatNumber(rr, 2) + ':1' : 'أدخل هدفاً أعلى من الدخول') +
      '</small></div>' +
      '</div>' +
      '<p class="calc-note">المخاطرة المخصصة: ' + formatNumber(riskAmount, 2) + ' ج.م · المخاطرة لكل سهم: ' + formatNumber(riskPerShare, 2) + ' ج.م.</p>';
    if (cappedByCapital) {
      html += '<p class="calc-note warn">تم تقييد عدد الأسهم بقيمة رأس المال المتاح؛ الحد الأقصى للشراء ' + formatNumber(maxShares, 0) + ' سهم. يمكنك رفع الوقف (تقليل المخاطرة لكل سهم) أو قبول كمية أقل.</p>';
    }
    resultsEl.innerHTML = html;
  }

  function resetCalculatorLevels() {
    var stock = state.detailSymbol ? findStock(state.detailSymbol) : null;
    if (!stock) return;
    var prefill = getCalcPrefill(stock);
    var entryEl = document.getElementById('calcEntry');
    var stopEl = document.getElementById('calcStop');
    var targetEl = document.getElementById('calcTarget');
    if (!entryEl || !stopEl || !targetEl) return;
    entryEl.value = prefill.entry !== null ? String(prefill.entry) : '';
    stopEl.value = prefill.stop !== null ? String(prefill.stop) : '';
    targetEl.value = prefill.target !== null ? String(prefill.target) : '';
    updateCalculator();
  }

  /* ------------------------------------------------------------------------
     أوضاع البيانات: التجريبي / الحي
     ------------------------------------------------------------------------ */
  function renderAll() {
    renderHeaderState();
    renderSourceBanner();
    renderSessionCard();
    renderIndices();
    renderScanner();
    renderWatchlist();
    renderPortfolio();
    renderSettings();
    renderDatalist();
  }

  function enterDemoMode(opts) {
    opts = opts || {};
    state.fetchSeq += 1;
    state.mode = 'demo';
    state.loading = false;
    state.error = null;
    state.stale = false;
    state.settings.apiUrl = '';
    state.settings.apiKey = '';
    if (opts.persist !== false) {
      saveSettings();
      clearLiveCache();
    }
    state.snapshot = prepareSnapshot(buildDemoRawSnapshot());
    syncSettingsInputs();
    closeDetail();
    renderAll();
    if (opts.notify !== false) {
      showToast('تم تفعيل الوضع التجريبي. البيانات المعروضة افتراضية للعرض فقط.', '');
    }
  }

  function loadLiveData(opts) {
    opts = opts || {};
    var settings = { apiUrl: state.settings.apiUrl, apiKey: state.settings.apiKey };
    if (!settings.apiUrl) return Promise.resolve();

    var seq = ++state.fetchSeq;
    state.loading = true;
    state.error = null;
    if (!opts.silent) {
      renderHeaderState();
      renderSourceBanner();
      renderIndices();
      renderScanner();
      renderSettings();
    }

    return fetchLiveSnapshot(settings).then(function (raw) {
      if (seq !== state.fetchSeq || state.mode !== 'live' || state.settings.apiUrl !== settings.apiUrl) return;
      var snapshot = prepareSnapshot(raw);
      state.snapshot = snapshot;
      state.stale = false;
      state.error = null;
      state.loading = false;
      saveLiveCache(settings.apiUrl, {
        source: raw.source,
        asOf: raw.asOf,
        indices: raw.indices,
        stocks: raw.stocks,
        demo: false
      });
      renderAll();
      if (!opts.silent && !opts.initial) {
        showToast('تم تحديث البيانات الحية بنجاح.', 'success');
      }
    }, function (err) {
      if (seq !== state.fetchSeq || state.mode !== 'live' || state.settings.apiUrl !== settings.apiUrl) return;
      var msg = err && err.message ? err.message : 'تعذر جلب البيانات الحية.';
      state.loading = false;
      state.error = msg;
      if (state.snapshot) {
        state.stale = true;
      } else {
        state.stale = false;
      }
      renderAll();
      if (!opts.silent && !opts.initial) {
        showToast('تعذر جلب البيانات الحية: ' + msg, 'error');
      }
    });
  }

  function handleRefreshClick() {
    if (state.loading) return;
    if (state.mode === 'demo') {
      closeDetail();
      state.snapshot = prepareSnapshot(buildDemoRawSnapshot());
      renderAll();
      showToast('تم تحديث البيانات التجريبية للعرض.', '');
      return;
    }
    loadLiveData({ silent: false });
  }

  function setSettingsError(message) {
    els.settingsError.textContent = message || '';
  }

  function handleSettingsSubmit(event) {
    event.preventDefault();
    setSettingsError('');
    var raw = els.apiUrlInput.value.trim();
    if (!raw) {
      setSettingsError('أدخل رابط API أولاً، أو استخدم «العودة للوضع التجريبي».');
      els.apiUrlInput.focus();
      return;
    }

    var normalized;
    try {
      var parsed = new URL(raw);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        throw new Error('protocol');
      }
      if (parsed.username || parsed.password) {
        throw new Error('credentials');
      }
      normalized = parsed.href;
    } catch (err) {
      setSettingsError('أدخل رابطاً صحيحاً يبدأ بـ https:// (أو http:// للتطوير المحلي فقط). لا تضع اسم مستخدم أو كلمة مرور داخل الرابط.');
      els.apiUrlInput.focus();
      return;
    }

    var apiKey = els.apiKeyInput.value.trim();
    state.fetchSeq += 1;
    state.mode = 'live';
    state.settings.apiUrl = normalized;
    state.settings.apiKey = apiKey;
    state.error = null;
    state.loading = true;
    saveSettings();

    var cache = readLiveCache(normalized);
    state.snapshot = cache ? prepareSnapshot(cache) : null;
    state.stale = !!cache;
    syncSettingsInputs();
    closeDetail();
    renderAll();
    loadLiveData({ silent: false });
  }

  function handleDemoModeClick() {
    if (state.mode === 'live') {
      var ok = window.confirm('العودة للوضع التجريبي؟\nسيتم مسح رابط API والمفتاح المحفوظين على الجهاز، وستُعرض بيانات تجريبية للعرض فقط.');
      if (!ok) return;
    }
    enterDemoMode({ persist: true, notify: true });
    renderBackupStatus();
  }

  /* ------------------------------------------------------------------------
     التنقل بين التبويبات
     ------------------------------------------------------------------------ */
  function switchTab(tab) {
    if (['scanner', 'watchlist', 'portfolio', 'settings'].indexOf(tab) === -1) return;
    if (state.detailSymbol) closeDetail();
    state.tab = tab;
    els.views.forEach(function (view) {
      view.classList.toggle('hidden', view.getAttribute('data-view') !== tab);
    });
    els.navItems.forEach(function (btn) {
      var active = btn.getAttribute('data-tab') === tab;
      btn.classList.toggle('active', active);
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });
    if (tab === 'settings') {
      renderSettings();
      renderBackupStatus();
    } else if (tab === 'portfolio') {
      renderDatalist();
      renderPortfolio();
    } else if (tab === 'watchlist') {
      renderWatchlist();
    } else {
      renderScanner();
    }
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      window.scrollTo(0, 0);
    }
  }

  /* ------------------------------------------------------------------------
     معالجات النسخ الاحتياطي
     ------------------------------------------------------------------------ */
  function handleExportJson() {
    downloadTextFile('rased-backup-' + backupDateStamp() + '.json', buildBackupJson(), 'application/json;charset=utf-8');
    setBackupStatus('تم تجهيز ملف JSON للتنزيل. إذا لم يبدأ التنزيل داخل التطبيق فاستخدم «نسخ JSON».', 'success');
    showToast('تم تجهيز نسخة JSON للتنزيل.', 'success');
  }

  function handleExportCsv() {
    downloadTextFile('rased-backup-' + backupDateStamp() + '.csv', buildBackupCsv(), 'text/csv;charset=utf-8');
    setBackupStatus('تم تجهيز ملف CSV للتنزيل (متوافق مع Excel). إذا لم يبدأ التنزيل فاستخدم نسخة JSON.', 'success');
    showToast('تم تجهيز نسخة CSV للتنزيل.', 'success');
  }

  function handleCopyJson() {
    var text = buildBackupJson();
    copyTextToClipboard(text).then(function () {
      setBackupStatus('تم نسخ نسخة JSON إلى الحافظة. يمكنك لصقها في أي مكان آمن كنسخة احتياطية.', 'success');
      showToast('تم نسخ نسخة JSON إلى الحافظة.', 'success');
    }, function () {
      setBackupStatus('تعذر النسخ التلقائي. جرّب «تنزيل JSON» أو انسخ النص من مربع الاستعادة.', 'error');
      showToast('تعذر النسخ إلى الحافظة.', 'error');
    });
  }

  function handleImportFileClick() {
    if (els.backupFileInput) {
      els.backupFileInput.value = '';
      els.backupFileInput.click();
    }
  }

  function handleBackupFileChange() {
    var files = els.backupFileInput && els.backupFileInput.files;
    var file = files && files.length ? files[0] : null;
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var text = typeof reader.result === 'string' ? reader.result : '';
      handleImportText(text, file.name || 'ملف');
      els.backupFileInput.value = '';
    };
    reader.onerror = function () {
      setBackupStatus('تعذر قراءة الملف المحدد.', 'error');
      showToast('تعذر قراءة الملف.', 'error');
      els.backupFileInput.value = '';
    };
    reader.readAsText(file);
  }

  function handleRestoreTextClick() {
    var text = els.restoreTextarea.value;
    if (!text.trim()) {
      setBackupStatus('الصق نسخة JSON أو محتوى CSV في المربع أولاً.', 'error');
      els.restoreTextarea.focus();
      return;
    }
    var ok = handleImportText(text, 'نص ملصق');
    if (ok) els.restoreTextarea.value = '';
  }

  /* ------------------------------------------------------------------------
     الأحداث
     ------------------------------------------------------------------------ */
  function handleDelegatedClick(event) {
    var target = event.target;
    if (target && target.nodeType === 3) target = target.parentNode;
    if (!target || !target.closest) return;

    var star = target.closest('[data-star]');
    if (star) {
      event.preventDefault();
      event.stopPropagation();
      toggleWatch(star.getAttribute('data-star'));
      return;
    }

    var closeBtn = target.closest('[data-close-detail]');
    if (closeBtn) {
      closeDetail();
      return;
    }

    var openBtn = target.closest('[data-open]');
    if (openBtn) {
      event.preventDefault();
      openDetail(openBtn.getAttribute('data-open'));
      return;
    }

    var gotoTab = target.closest('[data-goto]');
    if (gotoTab) {
      switchTab(gotoTab.getAttribute('data-goto'));
      return;
    }

    var retryBtn = target.closest('[data-retry]');
    if (retryBtn) {
      if (state.mode === 'demo') handleRefreshClick();
      else loadLiveData({ silent: false });
      return;
    }

    var resetFilters = target.closest('[data-reset-filters]');
    if (resetFilters) {
      state.filter = 'all';
      state.search = '';
      els.searchInput.value = '';
      renderScanner();
      return;
    }

    var filterChip = target.closest('[data-filter]');
    if (filterChip) {
      var filter = filterChip.getAttribute('data-filter');
      if (filter === 'all' || STATE_DEFS[filter]) {
        state.filter = filter;
        renderFilterChips();
        renderScanner();
      }
      return;
    }

    var editBtn = target.closest('[data-edit-holding]');
    if (editBtn) {
      startEditHolding(editBtn.getAttribute('data-edit-holding'));
      return;
    }

    var deleteBtn = target.closest('[data-delete-holding]');
    if (deleteBtn) {
      deleteHolding(deleteBtn.getAttribute('data-delete-holding'));
      return;
    }

    if (target.closest('#calcResetBtn')) {
      resetCalculatorLevels();
    }
  }

  function handleDetailInput(event) {
    var target = event.target;
    if (target && target.closest && target.closest('#calcForm')) {
      updateCalculator();
    }
  }

  function handleKeydown(event) {
    if (event.key === 'Escape' && state.detailSymbol) {
      event.preventDefault();
      closeDetail();
      return;
    }
    if (event.key === 'Tab' && state.detailSymbol) {
      var focusable = els.detailPanel.querySelectorAll('button:not([disabled]), input:not([disabled]), iframe, select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
      var nodes = Array.prototype.filter.call(focusable, function (el) {
        return el.offsetWidth > 0 || el.offsetHeight > 0 || el === document.activeElement;
      });
      if (!nodes.length) return;
      var first = nodes[0];
      var last = nodes[nodes.length - 1];
      if (event.shiftKey) {
        if (document.activeElement === first || !els.detailPanel.contains(document.activeElement)) {
          event.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  function startTimers() {
    setInterval(function () {
      renderSessionCard();
    }, 30000);

    setInterval(function () {
      if (state.mode !== 'live' || !state.settings.apiUrl) return;
      if (state.detailSymbol || state.loading) return;
      if (document.visibilityState === 'hidden') return;
      loadLiveData({ silent: true });
    }, 60000);

    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState !== 'visible') return;
      renderSessionCard();
      if (state.mode === 'live' && state.settings.apiUrl && !state.loading && !state.detailSymbol && (state.stale || state.error || !state.snapshot)) {
        loadLiveData({ silent: true });
      }
    });
  }

  function bindEvents() {
    els.refreshBtn.addEventListener('click', handleRefreshClick);
    els.headerSettingsBtn.addEventListener('click', function () { switchTab('settings'); });

    els.navItems.forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchTab(btn.getAttribute('data-tab'));
      });
    });

    els.searchInput.addEventListener('input', function () {
      state.search = els.searchInput.value;
      renderScanner();
    });

    els.sortSelect.addEventListener('change', function () {
      state.sort = els.sortSelect.value;
      renderScanner();
    });

    els.settingsForm.addEventListener('submit', handleSettingsSubmit);
    els.demoModeBtn.addEventListener('click', handleDemoModeClick);
    els.apiUrlInput.addEventListener('input', function () { setSettingsError(''); });
    els.apiKeyInput.addEventListener('input', function () { setSettingsError(''); });

    els.holdingForm.addEventListener('submit', handleHoldingSubmit);
    els.holdingForm.addEventListener('input', function () { els.holdingFormError.textContent = ''; });
    els.holdingCancelBtn.addEventListener('click', resetHoldingForm);

    els.exportJsonBtn.addEventListener('click', handleExportJson);
    els.exportCsvBtn.addEventListener('click', handleExportCsv);
    els.copyJsonBtn.addEventListener('click', handleCopyJson);
    els.importFileBtn.addEventListener('click', handleImportFileClick);
    els.backupFileInput.addEventListener('change', handleBackupFileChange);
    els.restoreTextBtn.addEventListener('click', handleRestoreTextClick);

    document.addEventListener('click', handleDelegatedClick);
    els.detailModal.addEventListener('input', handleDetailInput);
    els.detailModal.addEventListener('submit', function (event) {
      if (event.target && event.target.id === 'calcForm') {
        event.preventDefault();
        updateCalculator();
      }
    });
    document.addEventListener('keydown', handleKeydown);
  }

  /* ------------------------------------------------------------------------
     التهيئة
     ------------------------------------------------------------------------ */
  function init() {
    cacheDom();
    els.apiSample.textContent = API_SAMPLE;
    loadLocalState();
    bindEvents();
    syncSettingsInputs();

    if (state.settings.apiUrl) {
      state.mode = 'live';
      state.loading = true;
      state.error = null;
      state.stale = false;
      var cache = readLiveCache(state.settings.apiUrl);
      if (cache) {
        state.snapshot = prepareSnapshot(cache);
        state.stale = true;
      } else {
        state.snapshot = null;
      }
      renderAll();
      renderBackupStatus();
      loadLiveData({ silent: false, initial: true });
    } else {
      enterDemoMode({ persist: false, notify: false });
      renderBackupStatus();
    }
    startTimers();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

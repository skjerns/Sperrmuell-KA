(function () {
  'use strict';

  var MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli',
    'August', 'September', 'Oktober', 'November', 'Dezember'];
  var WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  var WD_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  var CENTER = [49.0069, 8.4037];
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var wide = window.matchMedia('(min-width: 56.01rem)');

  var $ = function (id) { return document.getElementById(id); };
  var state = { years: [], year: null, data: null, dates: [], date: null, cache: {} };
  var dayMarkers = {};

  // ---------- dates ----------
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parse(s) { var p = s.split('-'); return new Date(+p[0], p[1] - 1, +p[2]); }
  var today = iso(new Date());
  var tomorrow = iso(new Date(Date.now() + 864e5));
  function longDate(s) {
    var d = parse(s);
    return WEEKDAYS[d.getDay()] + ', ' + d.getDate() + '. ' + MONTHS[d.getMonth()];
  }
  function shortDate(s) {
    var d = parse(s);
    return WEEKDAYS[d.getDay()].slice(0, 2) + ' ' + d.getDate() + '. ' + MONTHS[d.getMonth()];
  }
  function dayOfYear(s) { var d = parse(s); return (d - new Date(d.getFullYear(), 0, 1)) / 864e5; }

  // ---------- map ----------
  var map = L.map('map', { zoomSnap: 0.5, zoomControl: false, renderer: L.canvas({ tolerance: 5 }) })
    .setView(CENTER, 12);
  L.control.zoom({ position: 'topright', zoomInTitle: 'Hineinzoomen', zoomOutTitle: 'Herauszoomen' }).addTo(map);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende'
  }).addTo(map);
  var yearLayer = L.layerGroup().addTo(map);
  var dayLayer = L.layerGroup().addTo(map);

  function escapeHtml(s) {
    return s.replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function drawYear() {
    yearLayer.clearLayers();
    state.dates.forEach(function (date) {
      state.data.days[date].forEach(function (s) {
        if (s[1] === null) return;
        L.circleMarker([s[1], s[2]], {
          radius: 4, color: '#f7f7f4', weight: 1, fillColor: '#2a2e31', fillOpacity: 0.55
        })
          .bindTooltip(escapeHtml(s[0]) + ' <small>' + shortDate(date) + '</small>',
            { className: 'tip', direction: 'top', offset: [0, -4] })
          .on('click', function () { select(date, s[0]); })
          .addTo(yearLayer);
      });
    });
  }

  function drawDay(fit) {
    dayLayer.clearLayers();
    dayMarkers = {};
    var pts = [];
    state.data.days[state.date].forEach(function (s) {
      if (s[1] === null) return;
      var m = L.circleMarker([s[1], s[2]], {
        radius: 7.5, color: '#2a2e31', weight: 1.5, fillColor: '#e3640d', fillOpacity: 1
      })
        .bindTooltip(escapeHtml(s[0]), { className: 'tip', direction: 'top', offset: [0, -8] })
        .on('click', function () { highlight(s[0]); })
        .addTo(dayLayer);
      dayMarkers[s[0]] = m;
      pts.push([s[1], s[2]]);
    });
    if (fit && pts.length) {
      var pad = wide.matches
        ? { paddingTopLeft: [$('day').offsetWidth + 50, 40], paddingBottomRight: [40, 40] }
        : { padding: [30, 30] };
      pad.maxZoom = 15;
      pad.animate = !reduceMotion;
      map.fitBounds(L.latLngBounds(pts), pad);
    }
  }

  function highlight(name) {
    var buttons = $('streets').querySelectorAll('button');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].classList.toggle('active', buttons[i].dataset.name === name);
    }
    var m = dayMarkers[name];
    if (!m) return;
    if (!map.getBounds().pad(-0.1).contains(m.getLatLng())) {
      map.panTo(m.getLatLng(), { animate: !reduceMotion });
    }
    m.openTooltip();
  }

  // ---------- year switch ----------
  function drawYears() {
    var nav = $('years');
    nav.innerHTML = '';
    state.years.forEach(function (y) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = y;
      b.setAttribute('aria-pressed', String(y === state.year));
      b.addEventListener('click', function () {
        if (y === state.year) return;
        // keep roughly the same time of year when switching
        var target = state.date ? dayOfYear(state.date) : null;
        loadYear(y).then(function () {
          var best = state.dates[0];
          if (target !== null) {
            best = state.dates.reduce(function (a, b) {
              return Math.abs(dayOfYear(b) - target) < Math.abs(dayOfYear(a) - target) ? b : a;
            });
          }
          select(best);
        });
      });
      nav.appendChild(b);
    });
  }

  function loadYear(y) {
    var p = state.cache[y] || fetch('data/' + y + '.json').then(function (r) {
      if (!r.ok) throw new Error('Daten für ' + y + ' fehlen');
      return r.json();
    });
    state.cache[y] = p;
    return p.then(function (data) {
      state.year = y;
      state.data = data;
      state.dates = Object.keys(data.days).sort();
      state.index = [];
      state.dates.forEach(function (date) {
        data.days[date].forEach(function (s) {
          state.index.push({ name: s[0], key: norm(s[0]), date: date });
        });
      });
      drawYears();
      drawCalendar();
      drawYear();
      search();
    });
  }

  // ---------- calendar ----------
  function drawCalendar() {
    var wrap = $('calendar');
    var html = '';
    var y = state.year;
    for (var m = 0; m < 12; m++) {
      var cells = '';
      WD_SHORT.forEach(function (w) { cells += '<span class="wd" aria-hidden="true">' + w.charAt(0) + '</span>'; });
      var offset = (new Date(y, m, 1).getDay() + 6) % 7;
      for (var i = 0; i < offset; i++) cells += '<span aria-hidden="true"></span>';
      var len = new Date(y, m + 1, 0).getDate();
      for (var d = 1; d <= len; d++) {
        var key = y + '-' + pad(m + 1) + '-' + pad(d);
        var cls = key === today ? ' today' : '';
        var streets = state.data.days[key];
        if (streets) {
          cells += '<button type="button" class="' + cls.trim() + '" data-date="' + key +
            '" aria-pressed="false" aria-label="' + longDate(key) + ', ' + streets.length +
            ' Straßen">' + d + '</button>';
        } else {
          cells += '<span class="d' + cls + '">' + d + '</span>';
        }
      }
      html += '<div class="month"><h3>' + MONTHS[m] + '</h3><div class="grid">' + cells + '</div></div>';
    }
    wrap.innerHTML = html;
  }

  $('calendar').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-date]');
    if (b) select(b.dataset.date);
  });

  function markCalendar() {
    var buttons = $('calendar').querySelectorAll('button[data-date]');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute('aria-pressed', String(buttons[i].dataset.date === state.date));
    }
  }

  // ---------- selected day ----------
  function select(date, focusName) {
    if (!state.data.days[date]) return;
    var changed = date !== state.date;
    state.date = date;
    history.replaceState(null, '', '#' + date);

    var streets = state.data.days[date];
    var rel = date === today ? 'heute' : date === tomorrow ? 'morgen' : '';
    $('day-date').textContent = longDate(date);
    $('day-meta').innerHTML = (rel ? '<strong>' + rel + '</strong>, ' : '') +
      streets.length + (streets.length === 1 ? ' Straße' : ' Straßen') + ' im Jahr ' + state.year;

    var idx = state.dates.indexOf(date);
    $('prev').disabled = idx <= 0;
    $('next').disabled = idx >= state.dates.length - 1;

    var list = $('streets');
    list.innerHTML = '';
    streets.forEach(function (s) {
      var li = document.createElement('li');
      if (s[1] === null) {
        li.innerHTML = '<span class="nopos">' + escapeHtml(s[0]) + ' <small>(Lage unbekannt)</small></span>';
      } else {
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = s[0];
        b.dataset.name = s[0];
        li.appendChild(b);
      }
      list.appendChild(li);
    });
    if (changed) list.scrollTop = 0;

    markCalendar();
    drawDay(changed || !focusName);
    if (focusName) {
      // wait for the map to settle before opening the tooltip
      setTimeout(function () { highlight(focusName); }, reduceMotion ? 0 : 350);
    }
  }

  $('streets').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-name]');
    if (b) highlight(b.dataset.name);
  });

  function step(dir) {
    var idx = state.dates.indexOf(state.date) + dir;
    if (idx >= 0 && idx < state.dates.length) select(state.dates[idx]);
  }
  $('prev').addEventListener('click', function () { step(-1); });
  $('next').addEventListener('click', function () { step(1); });
  document.addEventListener('keydown', function (e) {
    var t = e.target.tagName;
    if (t === 'INPUT' || t === 'TEXTAREA' || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });

  // ---------- search ----------
  function norm(s) {
    return s.toLowerCase()
      .replace(/ß/g, 'ss')
      .replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u')
      .replace(/strasse|str\.?/g, 'str')
      .replace(/[^a-z0-9]/g, '');
  }

  function search() {
    // also match while typing "...stra", "...strass" etc.
    var q = norm($('q').value).replace(/stra(s(s(e)?)?)?$/, 'str');
    var out = $('results');
    if (!q) { out.innerHTML = ''; return; }
    var hits = state.index.filter(function (h) { return h.key.indexOf(q) !== -1; });
    hits.sort(function (a, b) {
      return (a.key.indexOf(q) !== 0) - (b.key.indexOf(q) !== 0) || a.name.localeCompare(b.name, 'de');
    });
    if (!hits.length) {
      out.innerHTML = '<p>Keine Straße mit „' + escapeHtml($('q').value.trim()) +
        '“ im Jahr ' + state.year + '. Vielleicht anders geschrieben?</p>';
      return;
    }
    var more = hits.length - 8;
    out.innerHTML = '<ul>' + hits.slice(0, 8).map(function (h) {
      return '<li><button type="button" data-date="' + h.date + '" data-name="' + escapeHtml(h.name) + '">' +
        '<span>' + escapeHtml(h.name) + '</span><span class="when">' + shortDate(h.date) + '</span></button></li>';
    }).join('') + '</ul>' + (more > 0 ? '<p>und ' + more + ' weitere, bitte genauer suchen</p>' : '');
  }

  $('q').addEventListener('input', search);
  $('q').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      var first = $('results').querySelector('button');
      if (first) first.click();
    }
  });
  $('results').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-date]');
    if (!b) return;
    select(b.dataset.date, b.dataset.name);
    if (!wide.matches) $('map').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
  });

  // ---------- start ----------
  function fromHash() {
    var m = /^#(\d{4})(-\d\d-\d\d)?$/.exec(location.hash);
    return m ? { year: +m[1], date: m[2] ? m[1] + m[2] : null } : null;
  }

  function start(target) {
    var y = target && state.years.indexOf(target.year) !== -1 ? target.year
      : state.years.indexOf(+today.slice(0, 4)) !== -1 ? +today.slice(0, 4)
      : state.years[state.years.length - 1];
    return loadYear(y).then(function () {
      var date = target && target.date;
      if (!date || !state.data.days[date]) {
        // next upcoming date, otherwise the first one of the year
        date = state.dates.filter(function (d) { return d >= today; })[0] || state.dates[0];
      }
      select(date);
    });
  }

  window.addEventListener('hashchange', function () {
    var t = fromHash();
    if (t && t.date !== state.date) start(t);
  });

  fetch('data/years.json')
    .then(function (r) { return r.json(); })
    .then(function (list) {
      state.years = list.map(function (y) { return y.year; }).sort();
      return start(fromHash());
    })
    .catch(function (err) {
      $('day-date').textContent = 'Daten konnten nicht geladen werden';
      $('day-meta').textContent = 'Bitte die Seite neu laden. (' + err.message + ')';
    });
})();

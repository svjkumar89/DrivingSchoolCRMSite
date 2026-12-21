/* DrivingSchoolCRM home page tools: reminder preview, missed-renewals calculator, plan picker.
   Everything runs in the browser; nothing is sent anywhere. Needs js/main.js (window.DSC). */
(function () {
  'use strict';
  var doc = document;

  function ready(fn) { if (doc.readyState !== 'loading') fn(); else doc.addEventListener('DOMContentLoaded', fn); }
  function el(tag, cls, text) { var e = doc.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function flash(node) {
    node.classList.remove('result-flash'); void node.offsetWidth; node.classList.add('result-flash');
  }
  var inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
  function num(input, min, max, fallback) {
    var v = parseFloat(input.value);
    if (!isFinite(v)) return fallback;
    return Math.min(max, Math.max(min, v));
  }

  ready(function () {
    var D = window.DSC;
    if (!D) return;
    simulator(D);
    calculator();
    picker();
  });

  /* ---------- reminder preview ---------- */
  function simulator(D) {
    var form = doc.getElementById('sim-form');
    if (!form) return;
    var reg = form.elements.reg, name = form.elements.name, docSel = form.elements.doc, date = form.elements.date;
    var out = doc.getElementById('sim-out');
    var q = function (k) { return out.querySelector('[data-sim="' + k + '"]'); };
    var today = D.addDays(new Date(), 0);

    // Default: 12 days from today, so the first view shows an amber chip and an upcoming reminder.
    var def = D.addDays(today, 12);
    date.value = def.getFullYear() + '-' + String(def.getMonth() + 1).padStart(2, '0') + '-' + String(def.getDate()).padStart(2, '0');

    function cleanReg(v) { return v.toUpperCase().replace(/[^A-Z0-9 *]/g, '').replace(/\s+/g, ' ').trim(); }

    function update() {
      var plate = cleanReg(reg.value) || 'TN 00 AB ****';
      var opt = docSel.options[docSel.selectedIndex];
      var type = opt.value;
      var personal = opt.getAttribute('data-personal') === '1';
      var first = name.value.trim().split(/\s+/)[0] || '';
      q('plate').textContent = plate;

      var parts = (date.value || '').split('-');
      var when = q('when');
      when.textContent = '';
      if (parts.length !== 3 || !parts[0]) {
        q('chip').className = 'chip';
        q('chip').textContent = 'No date';
        q('status').textContent = 'Pick an expiry date to see the reminder days.';
        q('msg').textContent = '';
        return;
      }
      var exp = new Date(+parts[0], +parts[1] - 1, +parts[2]);
      var left = Math.round((exp - today) / 86400000);
      var c = D.chip(left);
      q('chip').className = 'chip chip--' + c[0];
      q('chip').textContent = c[1];
      var label = { active: 'Active', expiring: 'Expiring soon', expired: 'Expired' }[c[0]];
      q('status').textContent = type + (left < 0 ? ' expired on ' : ' expires on ') + D.fmt(exp) + '. Today it shows as ' + label + '.';

      var steps = [
        [-30, 'Moves to Expiring soon on your dashboard and Renewals tab'],
        [-7, '9:00 AM push reminder to you, and a WhatsApp reminder to the customer with the add-on'],
        [-1, 'Second push reminder and WhatsApp reminder, one day before'],
        [0, 'Expiry day. From the next day it shows as Expired in red']
      ];
      steps.forEach(function (s) {
        var d = D.addDays(exp, s[0]);
        var li = el('li');
        var t = el('time', null, D.fmt(d));
        t.setAttribute('datetime', d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'));
        var past = d < today;
        var span = el('span', past ? 'past' : null, s[1]);
        if (past) span.appendChild(el('span', 'visually-hidden', ' (already passed)'));
        li.appendChild(t); li.appendChild(span);
        when.appendChild(li);
      });

      var greet = first ? 'Hi ' + first + ',' : 'Hi,';
      q('msg').textContent = personal
        ? greet + ' this is a reminder that your ' + type + ' is expiring on ' + D.fmt(exp) + '. Please contact us to renew it at the earliest.'
        : greet + ' this is a reminder that your vehicle ' + plate + '\u2019s ' + type + ' is expiring on ' + D.fmt(exp) + '. Please contact us to renew it at the earliest.';
      flash(q('chip'));
    }
    form.addEventListener('input', update);
    form.addEventListener('change', update);
    form.addEventListener('submit', function (e) { e.preventDefault(); update(); });
    update();
  }

  /* ---------- missed renewals calculator ---------- */
  function calculator() {
    var form = doc.getElementById('calc-form');
    if (!form) return;
    var veh = form.elements.vehicles, fee = form.elements.fee, miss = form.elements.missed;
    var out = doc.getElementById('calc-miss-out');
    var result = doc.getElementById('calc-result');
    var brk = doc.getElementById('calc-break');
    function update() {
      var v = Math.round(num(veh, 0, 100000, 0));
      var f = Math.round(num(fee, 0, 100000, 0));
      var m = Math.round(num(miss, 0, 50, 0));
      out.textContent = m + '%';
      var missed = Math.round(v * m / 100);
      var total = missed * f;
      result.textContent = '\u20B9' + inr.format(total);
      brk.textContent = '';
      [inr.format(v) + ' vehicles \u00D7 1 renewal a year = ' + inr.format(v) + ' renewals',
       m + '% missed = ' + inr.format(missed) + ' renewals',
       inr.format(missed) + ' \u00D7 \u20B9' + inr.format(f) + ' = \u20B9' + inr.format(total)
      ].forEach(function (t) { brk.appendChild(el('li', null, t)); });
      flash(result);
    }
    form.addEventListener('input', update);
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    update();
  }

  /* ---------- plan picker: limits exactly as listed on the plan cards ---------- */
  function picker() {
    var form = doc.getElementById('picker');
    if (!form) return;
    var out = doc.getElementById('picker-out');
    var plans = {};
    doc.querySelectorAll('[data-plan]').forEach(function (p) { plans[p.getAttribute('data-plan')] = p; });
    function radio(n) { var r = form.querySelector('input[name="' + n + '"]:checked'); return r && r.value === 'yes'; }
    function update() {
      var c = num(doc.getElementById('pk-cust'), 0, 1e7, 0);
      var v = num(doc.getElementById('pk-veh'), 0, 1e7, 0);
      var b = num(doc.getElementById('pk-br'), 1, 1000, 1);
      var staff = radio('pk-staff'), multi = radio('pk-multi');
      var plan, why;
      if (staff || c > 500 || v > 2000 || b > 5) {
        plan = 'business';
        why = staff ? 'staff logins are on Business' : c > 500 ? 'Pro covers up to 500 customers' : v > 2000 ? 'Pro covers up to 2,000 vehicles' : 'Pro covers up to 5 branches';
      } else if (multi || c > 25 || v > 25 || b > 1) {
        plan = 'pro';
        why = multi ? 'more than one phone needs cloud sync' : c > 25 ? 'Free covers up to 25 customers' : v > 25 ? 'Free covers up to 25 vehicles' : 'Free covers 1 branch';
      } else {
        plan = 'free';
        why = 'everything you entered is within the Free limits';
      }
      Object.keys(plans).forEach(function (k) { plans[k].classList.toggle('is-fit', k === plan); });
      var name = { free: 'Free', pro: 'Pro', business: 'Business' }[plan];
      out.textContent = name + ' fits you: ' + why + '.';
      if (b > 10) {
        out.textContent = 'Business covers up to 10 branches. For more, ';
        var a = el('a', 'js-demo', 'message us on WhatsApp');
        a.href = form.getAttribute('data-wa') || 'https://wa.me/918300930050';
        a.target = '_blank'; a.rel = 'noopener';
        a.setAttribute('data-cta', 'picker-branches');
        out.appendChild(a);
        out.appendChild(doc.createTextNode('.'));
      }
    }
    form.addEventListener('input', update);
    form.addEventListener('change', update);
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    update();
  }
})();

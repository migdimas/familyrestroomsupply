// En-tête qui se solidifie, menu mobile, onglets des modèles Klimbo, apparitions, formulaire de soumission (mailto).
(function () {
  var top = document.querySelector('.top');
  var onScroll = function () { top.classList.toggle('solid', window.scrollY > 40); };
  onScroll(); window.addEventListener('scroll', onScroll, { passive: true });

  var burger = document.querySelector('.burger');
  burger.addEventListener('click', function () {
    var open = top.classList.toggle('open');
    burger.setAttribute('aria-expanded', open);
  });

  var tabs = document.querySelectorAll('[data-tab]');
  tabs.forEach(function (b) {
    b.addEventListener('click', function () {
      tabs.forEach(function (x) {
        var on = x === b, panel = document.getElementById('m-' + x.dataset.tab);
        x.setAttribute('aria-selected', on);
        panel.hidden = !on; panel.classList.toggle('on', on);
      });
    });
  });

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.1, rootMargin: '0px 0px -30px 0px' });
    document.querySelectorAll('.reveal').forEach(function (el) { io.observe(el); });
  } else document.querySelectorAll('.reveal').forEach(function (el) { el.classList.add('in'); });

  // Suivi (3 déc. 2026). Source de la visite : utm_* du lien (courriels de Miguel : utm_source=miguel&utm_medium=email),
  // sinon le référent. Première source gardée 90 jours (localStorage), dernière source pour la session.
  // Elle est inscrite dans chaque demande de soumission et transmise à klimbo.co sur les boutons d'achat.
  var src = (function () {
    var p = new URLSearchParams(location.search), o = {};
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'].forEach(function (k) { if (p.get(k)) o[k] = p.get(k); });
    if (!o.utm_source && document.referrer && document.referrer.indexOf(location.host) < 0) {
      try { o.utm_source = new URL(document.referrer).hostname.replace(/^www\./, ''); o.utm_medium = 'referral'; } catch (e) {}
    }
    try {
      if (o.utm_source) sessionStorage.setItem('frsSrc', JSON.stringify(o));
      var first = JSON.parse(localStorage.getItem('frsFirst') || 'null');
      if (o.utm_source && (!first || Date.now() - first.t > 7776e6)) localStorage.setItem('frsFirst', JSON.stringify({ s: o, t: Date.now() }));
      var last = JSON.parse(sessionStorage.getItem('frsSrc') || 'null');
      first = JSON.parse(localStorage.getItem('frsFirst') || 'null');
      return { last: last || (first && first.s) || { utm_source: 'direct' }, first: first ? first.s : null };
    } catch (e) { return { last: o.utm_source ? o : { utm_source: 'direct' }, first: null }; }
  })();
  var srcTxt = function (o) { return [o.utm_source, o.utm_medium, o.utm_campaign, o.utm_content].filter(Boolean).join(' / '); };
  var track = function (name, params) { if (typeof window.gtag === 'function') window.gtag('event', name, params || {}); };

  // Boutons d'achat vers la boutique klimbo.co : UTM ajoutés pour que la vente soit attribuée au site dans GA4 Klimbo.
  document.querySelectorAll('[data-buy]').forEach(function (b) {
    var u = new URL(b.href);
    u.searchParams.set('utm_source', 'familyrestroomsupply');
    u.searchParams.set('utm_medium', 'referral');
    u.searchParams.set('utm_campaign', 'frs_' + (src.last.utm_source || 'direct').replace(/[^a-z0-9_.-]/gi, '_').toLowerCase());
    u.searchParams.set('utm_content', b.dataset.buy);
    b.href = u.toString();
    b.addEventListener('click', function () {
      track('begin_checkout', { currency: 'USD', value: +b.dataset.price, items: [{ item_id: b.dataset.buy, item_name: 'Klimbo ' + b.dataset.buy, price: +b.dataset.price, quantity: 1 }] });
    });
  });
  document.querySelectorAll('[data-ev]').forEach(function (b) { b.addEventListener('click', function () { track(b.dataset.ev, { link_url: b.href }); }); });
  document.querySelectorAll('a[href^="mailto:"]').forEach(function (b) { b.addEventListener('click', function () { track('email_click', { link_url: b.href }); }); });

  var form = document.getElementById('qform');
  if (!form) return;
  // ?p=<catégorie> coche le produit, ?m=<modèle> l'inscrit au message, ?mk=<marché> choisit le marché
  var q = new URLSearchParams(location.search);
  if (q.get('p')) form.querySelectorAll('[name=products]').forEach(function (c) { if (c.value === q.get('p')) c.checked = true; });
  if (q.get('mk')) form.elements['market'].value = q.get('mk');
  if (q.get('m')) form.elements['msg'].value = 'Klimbo ' + q.get('m') + ' x ';
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var lines = [];
    form.querySelectorAll('label').forEach(function (l) {
      var i = l.querySelector('input:not([type=checkbox]),select,textarea');
      if (i && i.value) lines.push(l.firstChild.textContent.trim() + ': ' + (i.tagName === 'SELECT' ? i.options[i.selectedIndex].text : i.value));
    });
    var prods = [].map.call(form.querySelectorAll('[name=products]:checked'), function (c) { return c.dataset.label; });
    if (prods.length) lines.push(form.querySelector('legend').textContent + ': ' + prods.join(', '));
    lines.push('');
    lines.push((document.body.dataset.lang === 'es' ? 'Origen' : 'Source') + ': ' + srcTxt(src.last) + (src.first && srcTxt(src.first) !== srcTxt(src.last) ? ' (first visit: ' + srcTxt(src.first) + ')' : ''));
    track('generate_lead', { currency: 'USD', lead_source: srcTxt(src.last), market: form.elements['market'].value });
    var subject = form.dataset.subject + ' | ' + (form.elements['company'].value || form.elements['name'].value);
    var mt = 'mailto:' + form.dataset.to + '?cc=' + encodeURIComponent(form.dataset.cc) + '&subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(lines.join('\n'));
    // data-dry sur <html> : essai sans ouvrir l'application de courriel
    if (document.documentElement.hasAttribute('data-dry')) form.dataset.mailto = mt; else location.href = mt;
  });
})();

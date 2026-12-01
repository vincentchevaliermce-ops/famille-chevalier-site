/* Mesure d'audience du site et des emails (voir la politique de confidentialité).
   1. Un lien d'email porte ?u=<jeton> : la visite est signalée une fois par
      session, le jeton est gardé le temps de la session, puis l'adresse est nettoyée.
   2. Les clics vers Amazon (commander, avis, boutique) sont comptés : avec le
      jeton si la visite vient d'un email, sans aucun identifiant sinon.
   3. Sur /go/, le clic d'un email est noté puis le lecteur est redirigé aussitôt.
   4. Chaque page vue est comptée : la page et le type de provenance (moteur de
      recherche, réseau social, email, accès direct...), sans aucun identifiant.
      Provenance « autre » : le nom du site d'origine (domaine seul, jamais
      l'adresse exacte de la page).
   5. Rien n'est compté hors de editions-chevalier.fr, depuis un navigateur piloté
      (robots, tests automatiques) ni sur un appareil où le comptage est coupé :
      ?moi=1 le coupe sur l'appareil, ?moi=0 le rétablit (repère « suivi-non »,
      le même que « Compter cet appareil : NON » dans l'espace parents du jeu).
      Pour tester l'envoi : localStorage « suivi-test » = « 1 ».
   Aucun cookie. */
(function () {
    'use strict';
    var ENDPOINT = 'https://script.google.com/macros/s/AKfycbz7HmkseaDtIbT70xaE7Sqhhik7ZKOYYFcPkMzWCB-ML--BAWutLYwUYuyHhJM4fKJM6A/exec';
    var AMAZON = 'https://www.amazon.fr';
    var BOUTIQUE = AMAZON + '/stores/author/B0CJ6VJG76';

    /* Balises Amazon Attribution (console Amazon Ads, campagne « editions-chevalier.fr »,
       16 livres). Les mêmes paramètres servent pour tous les livres : Amazon rattache
       la vente au livre acheté.
       site  : boutons « Commander » et liens boutique du site
       email : liens des emails (passent par /go/), et visites arrivées par un email */
    var ATTRIBUTION = {
        site: 'maas=maas_adg_4CFC82BDF97BCE49F83EA4417F2CA9A6_afap_abs&ref_=aa_maas&tag=maas',
        email: 'maas=maas_adg_AB9C6CE477EF35B641E9B405B20D5D0D_afap_abs&ref_=aa_maas&tag=maas'
    };

    var RE_JETON = /^[a-z0-9]{4,12}$/;
    var RE_ASIN = /^[A-Z0-9]{10}$/;
    /* 01/12/2026 : les pages à la racine (cadeaux-noel-livres-enfants.html, bon-cadeau-livre.html...) sont acceptées */
    var RE_CHEMIN = /^((livres|livre|ressources)\/)?[A-Za-z0-9_-][A-Za-z0-9._-]*\.(pdf|html)$/;

    function lire(cle) { try { return window.sessionStorage.getItem(cle); } catch (e) { return null; } }
    function ecrire(cle, v) { try { window.sessionStorage.setItem(cle, v); } catch (e) {} }

    function signaler(type, jeton, asin, page) {
        if (!compter) return;
        var url = ENDPOINT + '?action=clic&t=' + encodeURIComponent(type) +
            '&u=' + encodeURIComponent(jeton || '') +
            '&a=' + encodeURIComponent(asin || '') +
            '&p=' + encodeURIComponent(page || window.location.pathname);
        try {
            window.fetch(url, { mode: 'no-cors', keepalive: true });
        } catch (e) {
            try { new Image().src = url; } catch (e2) {}
        }
    }

    function avecBalise(url, canal) {
        var p = ATTRIBUTION[canal];
        if (!p || url.indexOf('maas=') >= 0) return url;
        return url + (url.indexOf('?') >= 0 ? '&' : '?') + p;
    }

    function lienAchat(asin, canal) {
        return avecBalise(AMAZON + '/dp/' + asin, canal);
    }

    function asinDe(href) {
        var m = href.match(/\/dp\/([A-Z0-9]{10})/) || href.match(/[?&]asin=([A-Z0-9]{10})/);
        return m ? m[1] : '';
    }

    function nature(href) {
        if (/\/review\//.test(href)) return 'avis';
        if (/\/stores\//.test(href)) return 'boutique';
        if (/\/dp\//.test(href)) return 'achat';
        return '';
    }

    var qs;
    try { qs = new URLSearchParams(window.location.search); } catch (e) { return; }

    /* 5. Appareil exclu du comptage, robots, copies hors du site. */
    function lireLocal(cle) { try { return window.localStorage.getItem(cle); } catch (e) { return null; } }
    function annoncer(texte) {
        function montrer() {
            var d = document.createElement('div');
            d.setAttribute('role', 'status');
            d.textContent = texte;
            d.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483647;' +
                'max-width:90vw;padding:10px 16px;border-radius:8px;background:#1c1f2a;color:#fff;' +
                'font:14px/1.4 system-ui,-apple-system,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.25)';
            document.body.appendChild(d);
            window.setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 6000);
        }
        if (document.body) montrer(); else document.addEventListener('DOMContentLoaded', montrer);
    }
    function nettoyerAdresse() {
        var reste = qs.toString();
        if (window.history && window.history.replaceState) {
            window.history.replaceState({}, '',
                window.location.pathname + (reste ? '?' + reste : '') + window.location.hash);
        }
    }
    var moi = qs.get('moi');
    if (moi === '1' || moi === '0') {
        try {
            if (moi === '1') window.localStorage.setItem('suivi-non', '1');
            else window.localStorage.removeItem('suivi-non');
        } catch (e) {}
        qs.delete('moi');
        annoncer(moi === '1' ? 'Compteur coupé sur cet appareil : vos visites ne sont plus comptées.'
            : 'Compteur rétabli sur cet appareil : vos visites sont de nouveau comptées.');
    }
    var ROBOT = /(googlebot|bingbot|adsbot|applebot|yandex|baiduspider|duckduckbot|facebookexternalhit|bingpreview|headlesschrome|lighthouse|pagespeed|google-inspectiontool|crawler|spider|slurp)/i;
    var compter = (function () {
        if (lireLocal('suivi-non') === '1') return false;
        if (lireLocal('suivi-test') === '1') return true;
        if (!/(^|\.)editions-chevalier\.fr$/.test(window.location.hostname)) return false;
        try { if (window.navigator.webdriver) return false; } catch (e) {}
        return !ROBOT.test(window.navigator.userAgent || '');
    })();
    var jeton = (qs.get('u') || '').toLowerCase();
    if (!RE_JETON.test(jeton)) jeton = '';
    var depuisEmail = !!jeton;

    /* 3. Page /go/ : noter, puis rediriger. */
    if (/\/go\/?(index\.html)?$/.test(window.location.pathname)) {
        var k = qs.get('k') || '';
        var asin = (qs.get('a') || '').toUpperCase();
        var to = qs.get('to') || '';
        var dest = '/';
        if (!RE_ASIN.test(asin)) asin = '';
        if (!RE_CHEMIN.test(to)) to = '';
        if (k === 'achat' && asin) {
            dest = lienAchat(asin, 'email');
        } else if (k === 'avis' && asin) {
            dest = AMAZON + '/review/create-review?asin=' + asin;
        } else if (k === 'achat' || k === 'avis' || k === 'boutique') {
            k = 'boutique';
            dest = avecBalise(BOUTIQUE, 'email');
        } else {
            k = (k === 'livre' && to) ? 'livre' : 'page';
            dest = '/' + to;
        }
        if (jeton) ecrire('fc_u', jeton);
        signaler(k, jeton, asin, to ? '/' + to : '/go/');
        var suite = document.getElementById('suite');
        if (suite) suite.setAttribute('href', dest);
        window.setTimeout(function () { window.location.replace(dest); }, 150);
        return;
    }

    /* 1. Arrivée depuis un email. */
    if (jeton) {
        ecrire('fc_u', jeton);
        if (!lire('fc_u_' + jeton)) {
            ecrire('fc_u_' + jeton, '1');
            signaler('visite', jeton, '', window.location.pathname);
        }
        qs.delete('u');
        nettoyerAdresse();
    } else {
        jeton = lire('fc_u') || '';
        if (!RE_JETON.test(jeton)) jeton = '';
        if (moi === '1' || moi === '0') nettoyerAdresse();
    }

    /* 4. Page vue : la page et le type de provenance, rien d'autre
          (pour « autre », le nom du site d'origine, sans le chemin). */
    var origine = '';
    function provenance() {
        if (depuisEmail) return 'email';
        var src = (qs.get('src') || '').toLowerCase();
        if (src === 'instagram' || src === 'facebook' || src === 'pinterest') return src;
        var ref = document.referrer || '';
        if (!ref) return 'direct';
        var hote = '';
        try { hote = new URL(ref).hostname.toLowerCase(); } catch (e) { return 'autre'; }
        if (hote === window.location.hostname) return 'interne';
        if (/(^|\.)google\./.test(hote)) return 'google';
        if (/(^|\.)bing\.com$/.test(hote)) return 'bing';
        if (/(^|\.)instagram\.com$/.test(hote)) return 'instagram';
        if (/(^|\.)(facebook\.com|fb\.com|fb\.me)$/.test(hote)) return 'facebook';
        if (/(^|\.)pinterest\./.test(hote)) return 'pinterest';
        if (/(^|\.)amazon\./.test(hote)) return 'amazon';
        origine = hote.replace(/^www\./, '').slice(0, 60);
        return 'autre';
    }
    function signalerVue() {
        if (!compter) return;
        var s = provenance();
        var url = ENDPOINT + '?action=vue&s=' + encodeURIComponent(s) +
            '&p=' + encodeURIComponent(window.location.pathname) +
            (s === 'autre' && origine ? '&o=' + encodeURIComponent(origine) : '');
        try { window.fetch(url, { mode: 'no-cors', keepalive: true }); } catch (e) {}
    }
    if (document.prerendering) {
        document.addEventListener('prerenderingchange', signalerVue, { once: true });
    } else {
        signalerVue();
    }

    /* 2. Clics vers Amazon. */
    function preparer() {
        var canal = jeton ? 'email' : 'site';
        var liens = document.querySelectorAll('a[href*="amazon.fr/dp/"]');
        for (var i = 0; i < liens.length; i++) {
            var a = asinDe(liens[i].getAttribute('href') || '');
            if (a) liens[i].setAttribute('href', lienAchat(a, canal));
        }
        var boutiques = document.querySelectorAll('a[href^="' + BOUTIQUE + '"]');
        for (var j = 0; j < boutiques.length; j++) {
            boutiques[j].setAttribute('href', avecBalise(boutiques[j].getAttribute('href'), canal));
        }
    }
    function surClic(ev) {
        var el = ev.target;
        while (el && el.nodeName !== 'A') el = el.parentNode;
        if (!el || !el.getAttribute) return;
        var href = el.getAttribute('href') || '';
        if (href.indexOf('amazon.fr') < 0) return;
        var type = nature(href);
        if (type) signaler(type, jeton, asinDe(href), window.location.pathname);
    }
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', preparer);
    } else {
        preparer();
    }
    document.addEventListener('click', surClic, true);
    document.addEventListener('auxclick', function (ev) { if (ev.button === 1) surClic(ev); }, true);
})();

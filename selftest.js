/* Selbsttest im Browser: dist/index.html?selftest (lädt diese Datei nach). Ergänzt die Kern-Tests (tools/test.js).
   Beantwortet jede Frage über die echte Oberfläche, bedient jede Abbildung, die Weltkarte und eine ganze Prüfung und öffnet
   jede Seite in Hell und Dunkel (Titel, Zurück, Tippflächen ≥ 44 px, nichts breiter als der Bildschirm).
   Ergebnis: window.selbsttest = { ok, fails, errors, n, ms, karteMs } – fails und errors müssen leer sein.
   Der Lernstand wird vorher gesichert und danach wiederhergestellt.
   Neue Funktion → hier einen Abschnitt fang('…', () => { … }) ergänzen. */
(async function () {
  'use strict';
  const t0 = performance.now(), fails = [], errors = [], zeiten = {};
  let n = 0, bild = 0;
  const ok = (cond, text) => { n++; if (!cond) fails.push(text); };
  const gleich = (a, b, text) => ok(JSON.stringify(a) === JSON.stringify(b), text + ' – erwartet ' + JSON.stringify(b) + ', war ' + JSON.stringify(a));
  const fang = (text, fn) => { const t1 = performance.now(); try { fn(); } catch (e) { errors.push(text + ': ' + (e && e.stack || e)); } if (!text.startsWith('Seite ')) zeiten[text] = Math.round(performance.now() - t1); };
  const onErr = (e) => errors.push('window.onerror: ' + (e.message || e.reason || e));
  window.addEventListener('error', onErr); window.addEventListener('unhandledrejection', onErr);

  const { App, Store, Atlas, Geo, Lernlogik, Bewerter } = window.app;
  const altStand = JSON.stringify(Store.data), KEYS = ['.vorImport', '.pruefung'].map((x) => APP.kuerzel + x), altKeys = KEYS.map((k) => localStorage.getItem(k));
  const $ = (q) => App.view.querySelector(q), $$ = (q) => [...App.view.querySelectorAll(q)], klick = (x) => { if (!x) throw new Error('Element fehlt'); x.click(); }, txt = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
  const tipp = (x, wert) => { x.value = wert; x.dispatchEvent(new Event(x.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); };
  const text = (md) => { const d = document.createElement('div'); d.innerHTML = U.inline(U.esc(md)); return txt(d); };
  const knopf = (liste, t) => { const z = text(t), roh = (b) => txt(b), ohne = (b) => txt(b).replace(/^\d+(?=\D)/, ''), k = [(b) => roh(b) === z, (b) => ohne(b) === z, (b) => roh(b).startsWith(z), (b) => ohne(b).startsWith(z)].reduce((x, f) => x || liste.find(f), null); if (!k) throw new Error('Knopf „' + t + '“ fehlt'); return k; };
  const alle = Atlas.vorrat;                    // alle Fragen und die Fragen zu den Fachbegriffen

  fang('Inhalte', () => { const p = Atlas.pruefen(); ok(!p.fehler.length, 'Inhaltsfehler: ' + p.fehler.join(' | ')); ok(alle.length > 0, 'keine Fragen'); });

  /* ---------- Frage über die echte Oberfläche richtig beantworten ---------- */
  const antworte = {
    mc: (f) => f.optionen.filter((o) => o.r).forEach((o) => klick(knopf($$('.opts .opt'), o.t))),
    wf: (f) => klick(knopf($$('.opt'), f.wahr ? 'Wahr' : 'Falsch')),
    luecke: (f) => Atlas.luecken(f.text).luecken.forEach((l, i) => tipp($$('.luecke')[i], l[0])),
    zahl: (f) => tipp($('.zahl'), String(f.loesung).replace('.', ',')),
    reihe: (f) => f.schritte.forEach((s) => klick(knopf($$('.reihe > .chips .chip'), s))),
    paare: (f) => f.paare.forEach((p) => { klick(knopf($$('.spalten > div:first-child .opt'), p[0])); klick(knopf($$('.spalten > div:last-child .opt'), p[1])); }),
    offen: () => { if ($('textarea')) tipp($('textarea'), 'Test'); },
    karte: () => {},
    beschriften: (f) => Atlas.teile(f).forEach(() => { const m = $('.marke.an'), F = Atlas.figuren[f.figur], x = parseFloat(m.style.left) / 100 * F.breite, y = parseFloat(m.style.top) / 100 * F.hoehe; const t = Atlas.teile(f).find((q) => Math.abs(q.x - x) < 0.1 && Math.abs(q.y - y) < 0.1); klick(knopf($$('.beschriften .chip:not(.belegt)'), t.name)); }),
    antippen: (f) => { const F = Atlas.figuren[f.figur], t = F.teile.find((q) => q.id === f.teil), r = $('.bildfeld').getBoundingClientRect(); $('.bildfeld').dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + t.x / F.breite * r.width, clientY: r.top + t.y / F.hoehe * r.height })); },
    ort: (f) => { const o = Geo.finde(f.ziel.art, f.ziel.id), m = Geo.mitte(f.ziel.art, o); $('.weltkarte')._karte.onTipp(m[0], m[1]); },
  };
  const runde = (l) => App.oeffne(App.runde, { r: new Runde(l, 'Test'), a: null, loesung: false, merk: {} });
  fang('Lernrunde', () => {
    Store.data = Store.defaults(); App.tab('ueben'); runde(alle); ok(document.body.classList.contains('ohne-tabs'), 'Runde ohne Reiterleiste');
    for (const f of alle) {
      let stelle = f.typ;
      try {
        if (!TYPEN[f.typ].selbst) ok($('#pruefen').disabled, f.qid + ': Prüfen erst nach Antwort');
        antworte[f.typ](f); stelle = 'prüfen'; klick($('#pruefen')); stelle = 'weiter';
        if (f.typ === 'karte') klick($('[data-s="1"]')); else { if (f.typ === 'offen') $$('.opts .opt').forEach(klick); else ok(/^Richtig$/.test(txt($('.urteil'))), f.qid + ': nicht als richtig gewertet (' + txt($('.urteil')) + ')'); klick($('#weiter')); }
        ok(Store.rec(f.qid) && Store.rec(f.qid).r === 1, f.qid + ': nicht als gewusst gespeichert');
      } catch (e) { errors.push(f.qid + ' (' + stelle + '): ' + e.message); break; }
    }
    ok(txt($('.kopf h1')) === 'Geschafft' && !$('#nochmal'), 'Ergebnis nach fehlerfreier Runde');
    klick($('#fertig')); ok(txt($('.kopf h1')) === 'Üben', 'Fertig führt zurück');
  });
  fang('Falsch und Wiederkehr', () => {
    const f = alle.find((x) => x.typ === 'mc'), g = alle.find((x) => x.typ === 'wf') || alle.find((x) => x !== f && !TYPEN[x.typ].selbst); if (!f || !g) return;       // noch zu wenig Inhalte
    runde([f, g]);
    klick($('#weissnicht')); ok(/So ist es richtig/.test(txt($('.urteil'))) && !$('#geraten'), 'Weiß nicht zeigt die Lösung'); klick($('#weiter')); ok(txt($('.zaehler')) === '2/3', 'kommt wieder'); App.neu(); ok(txt($('.zaehler')) === '2/3', 'Neu zeichnen behält den Stand');
    antworte[g.typ](g); klick($('#pruefen')); if ($('#geraten')) klick($('#geraten')); else klick($('#weiter')); antworte.mc(f); klick($('#pruefen')); klick($('#weiter')); ok(/1 Frage nochmal/.test(txt($('#nochmal'))), 'Ergebnis bietet „nochmal“ an'); klick($('#nochmal')); ok(txt($('.zaehler')) === '1/1', '„nochmal“ startet');
    const l = alle.find((x) => x.typ === 'luecke' && !x.auswahl); if (l) { runde([l]); tipp($$('.luecke')[0], 'xyzxyz'); klick($('#pruefen')); klick(knopf($$('.lueckentext .btn'), 'Doch richtig')); ok($$('.luecke')[0].classList.contains('ok'), '„Doch richtig“ wirkt'); }
  });

  /* ---------- Abbildungen (ohne Bewegung: der Regler springt sofort auf den Endwert des Schritts) ---------- */
  fang('Abbildungen', () => {
    Store.data.set.bewegung = 'aus';
    for (const id in Atlas.figuren) { const F = Atlas.figuren[id]; App.oeffne(App.figurSeite, id);
      const box = $('.bildfeld').getBoundingClientRect(); ok(Math.abs(box.width / box.height - F.breite / F.hoehe) < 0.03, id + ': Seitenverhältnis');
      for (let i = 0; i < (F.schritte || []).length; i++) { klick($('.schritte .btn')); ok(txt($('.bildtext')).includes(text(F.schritte[i].titel || '')), id + ': Schritt ' + (i + 1)); const w = F.schritte[i].wert; if (w != null) ok(+$('.regler input').value === [].concat(w).pop(), id + ': Schritt ' + (i + 1) + ' stellt den Regler'); }
      if (F.teile) { klick($('.legende button')); ok(txt($('.bildtext')).startsWith(F.teile[0].name) && $$('.marke.an').length === 1, id + ': Teil antippen'); }
      if (F.regler) { const R = F.regler, bild = () => $('.bildfeld svg').innerHTML; tipp($('.regler input'), String(R.min)); const v = bild(); tipp($('.regler input'), String(R.max)); ok(bild() !== v, id + ': Regler wirkt');
        tipp($('.regler input'), String(R.start)); const a = document.createElement('div'); a.append(Figur.feld(id, { abfrage: true }).el); ok(a.querySelector('svg').querySelectorAll('*').length >= $('.bildfeld svg').querySelectorAll('*').length, id + ': Frage zeigt das fertige Bild'); } }
    Store.data.set.bewegung = 'auto';
  });

  /* ---------- Weltkarte ---------- */
  fang('Weltkarte', () => {
    for (const modus of ['globus', 'flach']) for (const stil of ['physisch', 'politisch']) {
      const k = new Weltkarte({ modus, stil, ansicht: 'europa', namen: ['meer', 'land', 'region', 'fluss', 'stadt'], ebenen: ['fluesse', 'seen', 'grenzen', 'staedte'], ziele: [{ art: 'land', id: 'DEU', name: true }] }); k.el.style.width = '358px'; App.view.appendChild(k.el);
      const t1 = performance.now(); k.groesse(); const ms = performance.now() - t1; ok(ms < 400, 'Karte zeichnet schnell genug (' + Math.round(ms) + ' ms)'); bild = Math.max(bild, ms);
      const p = k.punkt(10, 51), px = k.c.getContext('2d').getImageData(Math.round(p[0] * k.dpr), Math.round(p[1] * k.dpr), 1, 1).data; ok(px[3] === 255 && px[0] > px[2], modus + '/' + stil + ': Deutschland markiert');
      let tr = null; k.onTipp = (a, b) => { tr = [a, b]; }; const r = k.c.getBoundingClientRect(), ev = (n, x, y) => k.c.dispatchEvent(new PointerEvent(n, { pointerId: 5, clientX: r.left + x, clientY: r.top + y, bubbles: true }));
      ev('pointerdown', p[0], p[1]); ev('pointerup', p[0], p[1]); ok(tr && Math.abs(tr[0] - 10) < 0.2 && Math.abs(tr[1] - 51) < 0.2, modus + ': Antippen trifft den Ort');
      const lon = k.lon; tr = null; ev('pointerdown', 180, 160); ev('pointermove', 120, 160); ev('pointerup', 120, 160); ok(k.lon > lon && !tr, modus + ': Ziehen dreht und zählt nicht als Tipp'); k.ende(); k.el.remove();
    }
  });

  /* ---------- Prüfung ---------- */
  fang('Prüfung', () => {
    Store.data = Store.defaults(); Store.pruefungMerken(null); App.tab('ueben'); klick($('#pruefungStart')); const P = Store.pruefungLaden(), L = App._pFragen(P); ok(L.length > 0 && /^\d+:\d\d$/.test(txt($('.uhr'))), 'Prüfung läuft mit Uhr');
    L.forEach(({ f }, i) => { antworte[f.typ](f); ok(!$('.urteil'), 'keine Rückmeldung in der Prüfung'); if (i < L.length - 1) klick($('#pWeiter')); });
    App.tab('start'); ok(/Angefangene Prüfung/.test(txt($('.hinweis'))), 'Startseite bietet Fortsetzen an'); App.oeffne(App.pruefungLauf); klick($('#pAbgeben')); ok(txt($('.kopf h1')) === 'Auswertung', 'Auswertung');
    $$('details[open] .opts.mehr .opt').forEach(klick); $$('details:not([open])').forEach((d) => { d.open = true; }); const von = L.reduce((s, x) => s + x.teil.punkte, 0);
    ok(txt($('.ergebnis b')) === U.fmtNum(von) + ' von ' + U.fmtNum(von) + ' Punkten', 'alles richtig = volle Punktzahl (' + txt($('.ergebnis b')) + ')'); klick($('#pFertig')); ok(Store.data.pruef.length === 1 && !Store.pruefungLaden() && /Prüfungen/.test(txt(App.view)), 'Ergebnis gespeichert');
  });

  /* ---------- Lernmodi, Themenwahl, Mini-Prüfung, roter Faden ---------- */
  fang('Lernmodi', () => {
    Store.data = Store.defaults(); App._kapWahl = null; App.tab('ueben'); const titel = () => txt($('.kopf h1'));
    for (const d in DAUER) { klick($('#dauer-' + d)); ok(Store.data.set.dauer === d && $('#dauer-' + d).classList.contains('on'), 'Lernzeit ' + d); for (const m of ['heute', 'mix', 'begriffe', 'blitz', 'bild', 'offen']) { klick($('#modus-' + m)); ok(titel() === MODI[m].name && !!$('.zaehler'), 'Modus ' + m + ' startet (' + d + ')'); klick($('.kopf .ib')); ok(titel() === 'Üben', m + ': ohne Antwort direkt zurück'); } }
    klick($('#modus-mix')); ok(txt($('.zaehler')) === 'Frage 1' && !$('.fortschritt'), 'Endlos ohne Balken'); klick($('#weissnicht')); klick($('.nachlesen')); ok(!!$('.kopf .ib') && titel() !== 'Bunt gemischt', 'Im Zusammenhang ansehen'); klick($('.kopf .ib')); ok(!!$('.urteil'), 'zurück in die Runde, Auflösung noch da'); klick($('#weiter'));
    App.stapel[App.stapel.length - 1].args[0].r.beenden(); App.neu(); ok(titel() === 'Zwischenstand', 'Beenden zeigt das Ergebnis'); klick($('#fertig')); klick($('#dauer-mittel'));
    const K = Atlas.kapitelListe, [a, b] = [K[1], K[K.length - 1]]; klick($('#themen')); klick($('[data-kapitel=' + a.id + ']')); klick($('[data-kapitel=' + b.id + ']')); klick($('#themenFertig')); gleich(App._kapWahl, [a.id, b.id], 'Themen gewählt');
    klick($('#modus-mix')); const F = App.stapel[App.stapel.length - 1].args[0].r.folge; ok(F.every((f) => [a.id, b.id].includes(f.kapitel)) && new Set(F.map((f) => f.kapitel)).size === 2, 'Runde nur aus den gewählten Themen'); klick($('.kopf .ib'));
    klick($('#themen')); klick(knopf($$('.chip'), 'Alles')); klick($('#themenFertig')); ok(App._kapWahl === null, 'Alles gewählt');
    Store.pruefungMerken(null); klick($('#miniStart')); const P = Store.pruefungLaden(); ok(P.mini === 1 && App._pFragen(P).length < Lernlogik.pruefung().reduce((s, t) => s + t.fragen.length, 0) && P.ende - P.start === Lernlogik.miniForm().minuten * 60000, 'Mini-Prüfung ist kürzer'); Store.pruefungMerken(null); App.tab('start');
  });
  fang('Roter Faden', () => {
    Store.data = Store.defaults(); const K = Atlas.kapitelListe, k = K[0]; App.tab('start'); klick($('#weiterImStoff')); ok(txt($('.kopf h1')) === text(k.abschnitte[0].titel), 'Weiter im Stoff beginnt vorn');
    klick($('.kopf .ib')); klick($('#kapitelWeiter')); klick($('#abfragen'));
    for (let i = 0; i < 99 && $('#weissnicht,#pruefen,#weiter'); i++) { const R = App.stapel[App.stapel.length - 1].args[0], f = R.r.folge[R.r.i]; antworte[f.typ](f); klick($('#pruefen')); if (f.typ === 'karte') klick($('[data-s="1"]')); else { if (f.typ === 'offen') $$('.opts .opt').forEach(klick); klick($('#weiter')); } }
    klick($('#naechster')); ok(txt($('.kopf h1')) === text(k.abschnitte[1].titel), 'nach dem Abfragen weiter zum nächsten Abschnitt'); klick($('.kopf .ib')); ok(txt($('.kopf h1')) === text(k.titel), 'Zurück führt ins Kapitel');
    App.oeffne(App.abschnitt, k.id, k.abschnitte[k.abschnitte.length - 1].id); klick($('.uebergang .zeile')); ok(txt($('.kopf h1')) === text(K[1].titel), 'Übergang zum nächsten Kapitel'); klick($('.kopf .ib')); ok(App.stapel.length === 1, 'danach zurück zur Übersicht');
    for (const s of Atlas.faden.siehe) for (const [x, y] of [s, s.slice().reverse()]) { App.oeffne(App.abschnitt, ...x.split('/')); const z = Atlas.ort(y).a.titel; ok($$('.siehe .chip').some((c) => txt(c).endsWith(text(z))), x + ': Verweis auf ' + y); }
  });

  fang('Tagesplan', () => {
    Store.data = Store.defaults(); App.tab('start'); ok(/^0 von 15 Minuten/.test($('.leiste').getAttribute('aria-label')) && /Lernen · \d+ min/.test(txt($('#startHeute'))), 'Startseite zeigt den Tagesplan');
    gleich($$('.insel').length, Atlas.kapitelListe.length, 'eine Insel je Kapitel'); gleich($$('.archipel').length, Atlas.teileListe().length, 'ein Archipel je Teil');
    const I = $$('.insel').map((b) => b.getBoundingClientRect()), R = $('.inseln').getBoundingClientRect(); ok(I.every((r) => r.left >= R.left - 1 && r.right <= R.right + 1 && r.bottom <= R.bottom + 1), 'Inseln im Rahmen'); ok(!I.some((a, i) => I.some((b, j) => j > i && a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 6 && b.top < a.bottom - 6)), 'Inseln überdecken sich nicht');
    klick($('#startHeute')); ok(txt($('.kopf h1')) === 'Heute lernen' && /^1\//.test(txt($('.zaehler'))), 'Tagesplan startet'); const F = App.stapel[1].args[0].r.folge.slice(); for (const f of F) Store.antwort(f, 1, false, 10);
    App.tab('start'); ok(/Tagesziel geschafft/.test(txt($('.heute'))) && txt($('#startHeute')) === 'Mehr üben', 'Tagesziel geschafft'); App.tab('ueben'); ok($('#modus-heute').disabled, 'Üben: Heute ist geschafft');
    App.oeffne(App.einstellungen); klick(knopf($$('.seg button'), '30')); ok(Store.data.set.tagMin === 30, 'Lernzeit pro Tag'); App.tab('start'); ok(/Weiterlernen/.test(txt($('#startHeute'))), 'mehr Lernzeit, mehr Plan'); App.tab('stand'); klick($('#aussicht')); ok(txt($('.kopf h1')) === 'Einstellungen', 'Aussicht führt zur Lernzeit');
    $('.seite').getAnimations().forEach((a) => a.finish()); App.view.scrollTop = 300; ok(Math.abs($('.kopf').getBoundingClientRect().top - App.view.getBoundingClientRect().top) < 1, 'Kopf mit Zurück bleibt stehen');
    const w = (x0, x1, y1) => { const ev = (n, k, x, y) => { const e = new Event(n, { bubbles: true }); e[k] = [{ clientX: x, clientY: y }]; $('.inhalt').dispatchEvent(e); }; ev('touchstart', 'touches', x0, 300); ev('touchend', 'changedTouches', x1, y1); };
    w(100, 260, 300); w(8, 120, 420); ok(App.stapel.length === 2, 'Wischen: nur vom Rand und waagerecht'); w(8, 160, 310); ok(App.stapel.length === 1, 'Wischen vom Rand geht zurück');
  });

  fang('Fachbegriffe', () => {
    Store.data = Store.defaults(); const B = Atlas.begriffListe, titel = () => txt($('.kopf h1')), dlg = () => document.querySelector('.dlg'), zu = (t) => klick([...dlg().querySelectorAll('button')].find((b) => txt(b) === t)); if (!B.length) return;
    App.tab('stand'); klick($('#standBegriffe')); gleich($$('.begriff').length, B.length, 'Lexikon zeigt jeden Begriff');
    for (const b of B) { tipp($('.suche input'), b.name); ok(!!$('[data-begriff="' + b.id + '"]'), 'Lexikon findet „' + b.name + '“'); }
    tipp($('.suche input'), 'qqqq'); ok(!!$('.leer'), 'Suche ohne Treffer'); const b = B[0], F = Atlas.ort(b.kapitel + '/' + b.abschnitt).a; tipp($('.suche input'), b.name); klick($('[data-begriff="' + b.id + '"]')); ok(txt(dlg()).includes(text(b.text)), 'Dialog erklärt den Begriff'); zu('Zum Abschnitt'); klick($('.kopf .ib')); ok(titel() === 'Lexikon' || !dlg(), 'Dialog geschlossen');
    App.tab('start'); klick($('#schnell-begriffe')); ok(titel() === 'Fachbegriffe' && !!$('.zaehler'), 'Schnellstart Fachbegriffe'); klick($('.kopf .ib'));
    App.oeffne(App.kapitel, b.kapitel); klick($('#kapitelBegriffe')); gleich($$('.begriff').length, Atlas.kapitelById[b.kapitel].begriffe.length, 'Fachbegriffe eines Kapitels'); klick($('#lexikonUeben')); ok(!!$('.zaehler'), 'Kapitelbegriffe üben'); klick($('.kopf .ib')); klick($('.kopf .ib'));
    App.oeffne(App.abschnitt, b.kapitel, b.abschnitt); gleich($$('.begriffe dt').length, F.begriffe.length, 'Fachbegriffe im Abschnitt'); klick($('#begriffeUeben')); ok(!!$('.zaehler'), 'Abschnittsbegriffe üben');
    let v = 0; for (const K of Atlas.kapitelListe) for (const a of K.abschnitte) { const d = document.createElement('div'); d.innerHTML = U.md(a.text || ''); const vor = d.textContent; App.verlinke(d); ok(d.textContent === vor, K.id + '/' + a.id + ': Verlinken ändert den Text'); v += d.querySelectorAll('.fb').length; } ok(v > 50, 'Begriffe in Texten antippbar (' + v + ')');
    App._atlasTeil = 'karte'; App.tab('atlas'); tipp($('.suche input'), b.name); klick($('.treffer [data-begriff="' + b.id + '"]')); ok(!!dlg(), 'Atlas-Suche erklärt Fachbegriffe'); zu('Schließen'); ok(!dlg(), 'Dialog zu');
  });

  /* ---------- Speicher und alle Seiten; Tippflächen und Breite in beiden Farbschemata ---------- */
  fang('Sicherung', () => { const vorher = JSON.stringify(Store.data.k), t = Store.exportText(); Store.data = Store.defaults(); Store.importText(t); gleich(JSON.stringify(Store.data.k), vorher, 'Sicherung hin und zurück'); Store.zuruecksetzen(); ok(Store.vorImportZurueck() && JSON.stringify(Store.data.k) === vorher, 'Zurückholen'); });
  fang('Seiten', () => {
    const vomStart = () => { App.reiter = 'start'; App.stapel = [{ fn: App.home, args: [] }]; };       // Startseite nur auf den Stapel legen, nicht jedes Mal zeichnen (spart fast eine Minute)
    const seiten = [['Start', () => App.tab('start')], ['Atlas', () => { App._atlasTeil = 'karte'; App.tab('atlas'); }], ['Atlas Abbildungen', () => { App._atlasTeil = 'bilder'; App.tab('atlas'); }], ['Atlas Begriffe', () => { App._atlasTeil = 'begriffe'; App.tab('atlas'); }], ['Üben', () => App.tab('ueben')], ['Themen', () => App.oeffne(App.themen)], ['Lexikon', () => App.oeffne(App.lexikon)], ['Lexikon Kapitel', () => App.oeffne(App.lexikon, Atlas.kapitelListe[0].id)], ['Stand', () => App.tab('stand')], ['Einstellungen', () => App.oeffne(App.einstellungen)], ['Bildnachweis', () => App.oeffne(App.bildnachweis)]];
    for (const k of Atlas.kapitelListe) { seiten.push([k.id, () => { vomStart(); App.oeffne(App.kapitel, k.id); }]); for (const a of k.abschnitte) seiten.push([k.id + '/' + a.id, () => { vomStart(); App.oeffne(App.abschnitt, k.id, a.id); }]); }
    for (const theme of ['dunkel', 'hell']) { Store.data.set.theme = theme; App.theme(); for (const [name, fn] of seiten) fang('Seite ' + name, () => {
      fn(); $$('details.begriffe').forEach((d) => { d.open = true; }); ok(txt($('.kopf h1')).length > 0, name + ': ohne Titel'); ok(App.stapel.length === 1 || !!$('.kopf .ib'), name + ': ohne Zurück'); ok(App.view.scrollWidth <= App.view.clientWidth + 1, name + ': breiter als der Bildschirm (' + App.view.scrollWidth + ')');
      const klein = $$('button').filter((b) => { const r = b.getBoundingClientRect(); return r.width && (r.height < 43.5 || r.width < 43.5); }); ok(!klein.length, name + ': Tippfläche zu klein: ' + klein.map((b) => txt(b) || b.className).slice(0, 3).join(', '));
    }); }
    App._atlasTeil = 'karte'; App.tab('atlas'); klick($('#kartennamen')); ok(App._karte.namen === false, 'Kartennamen aus'); klick($('#kartennamen')); tipp($('.suche input'), 'donau'); ok(/Donau/.test(txt($('.treffer'))), 'Suche findet die Donau'); klick($('.treffer button')); ok(/Donau/.test(txt($('.karteninfo'))), 'Suche zeigt die Donau');
    tipp($('.suche input'), 'pingo'); ok(/Pingo/.test(txt($('.treffer'))), 'Suche findet Fachbegriffe'); klick(knopf($$('#atlasWahl button'), 'Begriffe')); ok($$('.begriff').length === Atlas.begriffListe.length && !$('.kopf .ib'), 'Begriffe im Atlas'); klick(knopf($$('#atlasWahl button'), 'Bilder'));
    const D = $$('details.klappe'); D.forEach((d) => { d.open = true; d.dispatchEvent(new Event('toggle')); }); gleich($$('.galerie button').length, Object.keys(Atlas.figuren).length, 'Galerie zeigt jede Abbildung einmal'); App._atlasTeil = 'karte';
    App.bestaetigen('Test', 'Text'); const d = document.querySelector('.dlg'); klick([...d.querySelectorAll('button')].find((b) => txt(b) === 'Abbrechen')); ok(!document.querySelector('.dlg'), 'Dialog schließt');
  });

  /* ---------- Privates Bilderpaket: laden, anzeigen, vergrößern, entfernen (in einer eigenen Test-Datenbank) ---------- */
  {
    const B = window.app.Bilderpaket, alt = [B.name, B.stand, B.liste]; B.name = APP.kuerzel + '.bilder.test';
    try {
      const k = Atlas.kapitelListe[0], a = k.abschnitte[0], c = document.createElement('canvas'); c.width = 40; c.height = 30; c.getContext('2d').fillRect(0, 0, 40, 30);
      const bild = new Uint8Array(await (await new Promise((f) => c.toBlob(f))).arrayBuffer()), kopf = new TextEncoder().encode(JSON.stringify({ app: APP.kuerzel, v: 1, stand: '2026-12-31', bilder: [{ id: 't1', ort: k.id + '/' + a.id, t: 'Testbild', q: 'VL01, S. 1', b: 40, h: 30, von: 0, n: bild.length }] }));
      const paket = new Uint8Array(15 + kopf.length + bild.length); paket.set(new TextEncoder().encode(B.MARKE)); new DataView(paket.buffer).setUint32(11, kopf.length, true); paket.set(kopf, 15); paket.set(bild, 15 + kopf.length);
      const da = async (f) => { for (let i = 0; i < 60 && !f(); i++) await new Promise((z) => setTimeout(z, 50)); return !!f(); };
      gleich(await B.laden(paket), 1, 'Bilderpaket geladen'); B._merke(null, []); gleich(await B.start(), 1, 'Bilderpaket nach Neustart noch da');
      App.oeffne(App.abschnitt, k.id, a.id); ok(/Testbild · VL01, S. 1/.test(txt($('.folien'))), 'Folienbild im Abschnitt mit Quelle'); $('.folien').scrollIntoView(); ok(await da(() => $('.folie img').naturalWidth === 40), 'Folienbild erscheint');
      klick($('.folie')); ok(txt($('.kopf h1')) === 'Testbild' && await da(() => $('.foliefeld img').naturalWidth === 40), 'Großansicht'); klick($('.foliefeld')); ok($('.foliefeld').scrollWidth > $('.foliefeld').clientWidth * 2 && App.view.scrollWidth <= App.view.clientWidth + 1, 'Vergrößern bleibt im Rahmen');
      App.oeffne(App.einstellungen); ok(/1 Bild geladen/.test(txt($('#bilderpaket'))), 'Einstellungen zeigen das Paket');
      await B.laden(new Uint8Array(20)).then(() => ok(false, 'kaputtes Paket angenommen'), (e) => ok(/kein Bilderpaket/.test(e.message) && B.liste.length === 1, 'kaputtes Paket lässt das alte stehen'));
      await B.entfernen(); App.neu(); ok(/Noch kein/.test(txt($('#bilderpaket'))) && await B.start() === 0, 'Bilderpaket entfernt');
    } catch (e) { errors.push('Bilderpaket: ' + (e && e.stack || e)); }
    indexedDB.deleteDatabase(B.name); B.name = alt[0]; B._merke(alt[1], alt[2]);
  }

  /* ---------- Aufräumen, Ergebnis ---------- */
  window.removeEventListener('error', onErr); window.removeEventListener('unhandledrejection', onErr);
  Store.data = JSON.parse(altStand); Store.save(); App.theme();
  KEYS.forEach((k, i) => { if (altKeys[i] == null) localStorage.removeItem(k); else localStorage.setItem(k, altKeys[i]); });
  App.tab('start');
  const res = { ok: !fails.length && !errors.length, fails, errors, n, ms: Math.round(performance.now() - t0), karteMs: Math.round(bild), zeiten };
  window.selbsttest = res;
  const zeilen = ['Selbsttest: ' + (res.ok ? 'alles in Ordnung' : 'PROBLEME') + ' · ' + n + ' Prüfungen · ' + res.ms + ' ms'].concat(errors.map((e) => 'FEHLER ' + e), fails.map((f) => 'NICHT ERFÜLLT ' + f));
  console[res.ok ? 'log' : 'error'](zeilen.join('\n'));
  const box = document.createElement('pre');
  box.id = 'selftest';
  box.style.cssText = 'position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);z-index:99;max-height:60vh;overflow:auto;padding:12px;border-radius:12px;font:12px/1.4 ui-monospace,monospace;white-space:pre-wrap;background:' + (res.ok ? '#e4f5ea' : '#fde7e7') + ';color:#111';
  box.textContent = zeilen.join('\n') + '\n\n(Tippen zum Schließen)';
  box.onclick = () => box.remove();
  document.body.appendChild(box);
})();

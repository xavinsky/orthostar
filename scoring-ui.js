/* Panneau « Scores en ligne » commun aux jeux : profil, groupes, partage du score, classement, sauvegarde et
 * restauration. Il s'appuie sur window.Scoring (client généré) et sur un adaptateur fourni par le jeu :
 *
 *   ScoringUI.configure({
 *     getLocalUser: function () { return nom du joueur local courant, ou '' },
 *     metrics: [{ id: 'stars', label: "Total d'étoiles", value: function () { return entier (ou promesse) } }, ...],
 *     // Une page qui réunit plusieurs jeux (EduStar) précise le jeu de chaque mesure (`game`) et, quand deux mesures ont la
 *     // même métrique (`stars:2026-12` pour deux jeux), un `id` unique et le nom de la métrique envoyée (`name`).
 *     // `compile` et `restore` sont facultatifs : sans eux, le panneau n'offre ni sauvegarde ni restauration.
 *     compile: function () { return entrées { "<jeu>": { "<clé>": entier } } du joueur courant (ou promesse) },
 *     restore: function (localUser, data) { range les scores restaurés et inscrit le joueur (promesse admise) },
 *     onClose: function () { facultatif : rafraîchit l'écran du jeu à la fermeture du panneau }
 *   });
 *   ScoringUI.open();          // panneau du joueur courant
 *   ScoringUI.groupsBlockHtml(localUser, { primaryClass, ghostClass, noBackup });  // partie « Groupes » du profil (boutons data-sc-open)
 *   ScoringUI.renderRanking(element, {  // classement commun aux jeux, dans la page du jeu (même options que configure, plus :)
 *     local: [{ metric: 'stars', rows: [{ name, note, value, me }] }],  // classement local, trié, par mesure
 *     buttonClass: 'btn primary'   // classes du bouton de partage
 *   });
 *   Chaque mesure peut avoir format: function (valeur) { return texte }.
 *   ScoringUI.openRestore();   // panneau limité à « J'ai déjà un compte »
 *
 * Si le client de scoring est absent, le panneau l'indique et rien d'autre ne change dans le jeu.
 */
(function (root) {
  'use strict';

  var host = null, dialog = null, body = null, restoreOnly = false, activeUser = '';
  var LAST_GROUP = 'scoring-ui:last-group';

  var MESSAGES = {
    network: "Pas de réseau : réessaie plus tard.",
    server_error: "Le serveur de scores est indisponible : réessaie plus tard.",
    stale_request: "L'heure de cet appareil est décalée : corrige-la puis réessaie.",
    invalid_group_or_secret: 'Groupe ou secret invalide.',
    invalid_param: 'Valeur refusée : vérifie les champs (pseudo : lettres et chiffres, 20 au plus).',
    invalid_token: 'Envoi refusé, réessaie.',
    invalid_blob: "Envoi illisible : recharge la page puis réessaie.",
    version_refused: 'Cette version du jeu est trop ancienne : recharge la page.',
    daily_limit_reached: "Limite du jour atteinte.",
    no_backup: 'Aucune sauvegarde pour cet identifiant.',
    user_exists: 'Un autre joueur porte déjà ce nom sur cet appareil.',
    unknown_group: "Tu n'as pas rejoint ce groupe.",
    unknown_user: "Crée d'abord ton profil en ligne.",
    not_ready: 'Scores en ligne pas encore prêts : réessaie.'
  };
  function message(error) { return MESSAGES[error && error.code] || 'Erreur : ' + (error && (error.code || error.message) || error); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(id) { return body.querySelector('#' + id); }

  var CSS = '' +
    'dialog.sc-dialog{width:min(520px,94vw);max-height:90vh;padding:0;border:1px solid #888;border-radius:10px;' +
    'background:var(--sc-bg,#fff);color:var(--sc-ink,#222);font:inherit;box-shadow:0 12px 40px rgba(0,0,0,.35)}' +
    'dialog.sc-dialog::backdrop{background:rgba(0,0,0,.45)}' +
    '.sc-head{display:flex;align-items:center;justify-content:space-between;padding:10px 14px;border-bottom:1px solid #ccc}' +
    '.sc-head h2{margin:0;font-size:1.1em}' +
    '.sc-body{padding:6px 14px 14px;overflow:auto;max-height:calc(90vh - 52px)}' +
    '.sc-body h3{margin:14px 0 6px;font-size:.95em;text-transform:uppercase;letter-spacing:.04em;color:var(--sc-accent,#345ab2)}' +
    '.sc-body p,.sc-body li{margin:4px 0;line-height:1.35}' +
    '.sc-body input,.sc-body select{font:inherit;padding:4px 6px;border:1px solid #999;border-radius:6px;max-width:100%;' +
    'background:#fff;color:#222}' +
    '.sc-body label{display:inline-block;margin:2px 8px 2px 0}' +
    '.sc-body button{font:inherit;padding:4px 10px;margin:2px 4px 2px 0;border:0;border-radius:6px;cursor:pointer;' +
    'background:var(--sc-accent,#345ab2);color:#fff}' +
    '.sc-body button.sc-quiet{background:#e5e5e5;color:#222}' +
    '.sc-body button:disabled{opacity:.5;cursor:default}' +
    '.sc-status{min-height:1.2em;margin:8px 0 0;font-weight:600}' +
    '.sc-status.sc-err{color:#b3261e}.sc-status.sc-ok{color:#1b7a3a}' +
    '.sc-note{font-size:.85em;opacity:.8}' +
    '.sc-warn{font-size:.85em;color:#8a5a00}' +
    '.sc-group{display:flex;flex-wrap:wrap;align-items:center;gap:4px;padding:3px 0;border-bottom:1px dotted #ccc}' +
    '.sc-group b{flex:1 1 8em}' +
    '.sc-table{width:100%;border-collapse:collapse}.sc-table td,.sc-table th{padding:3px 6px;border-bottom:1px solid #ddd;text-align:left}' +
    '.sc-table td:last-child,.sc-table th:last-child{text-align:right}' +
    '.sc-secret{font-family:monospace}';

  // Fermeture : prévient le jeu une seule fois, qu'elle vienne d'un bouton, d'Échap ou du fond.
  var pendingClose = false;
  function notifyClose() {
    if (!pendingClose) return;
    pendingClose = false;
    if (host && host.onClose) host.onClose();
  }
  function closePanel() {
    if (dialog.open) dialog.close();
    notifyClose();
  }

  function ensureDialog() {
    if (dialog) return;
    var style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    dialog = document.createElement('dialog');
    dialog.className = 'sc-dialog';
    dialog.innerHTML = '<div class="sc-head"><h2>Scores en ligne</h2><button type="button" class="sc-quiet" id="sc-close" ' +
      'style="font:inherit;padding:2px 10px;border:0;border-radius:6px;cursor:pointer">Fermer</button></div><div class="sc-body"></div>';
    document.body.appendChild(dialog);
    body = dialog.querySelector('.sc-body');
    dialog.querySelector('#sc-close').addEventListener('click', closePanel);
    dialog.addEventListener('click', function (e) { if (e.target === dialog) closePanel(); });
    dialog.addEventListener('close', notifyClose);
  }

  function status(text, kind) {
    var el = $('sc-status');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'sc-status' + (kind ? ' sc-' + kind : '');
  }
  function guard(button, fn) {
    return async function () {
      button.disabled = true;
      status('…');
      try { await fn(); } catch (error) { status(message(error), 'err'); }
      if (button.isConnected) button.disabled = false;
    };
  }
  function on(id, fn) {
    var el = $(id);
    if (el) el.addEventListener('click', guard(el, fn));
  }

  function suggestedNickname(name) {
    var plain = String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]/g, '');
    return (plain || 'Joueur').slice(0, 20);
  }
  function lastGroup(names) {
    var saved = null;
    try { saved = root.localStorage.getItem(LAST_GROUP); } catch (e) { /* stockage indisponible */ }
    return names.indexOf(saved) >= 0 ? saved : names[0];
  }
  function groupOptions(names, selected) {
    return names.map(function (n) { return '<option' + (n === selected ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('');
  }
  function metricOptions() {
    return host.metrics.map(function (m) { return '<option value="' + esc(m.id) + '">' + esc(m.label) + '</option>'; }).join('');
  }
  function metricById(id) { return host.metrics.filter(function (m) { return m.id === id; })[0]; }
  // Nom de la métrique envoyée au serveur et jeu de la mesure (`undefined` : le jeu du client).
  function mName(m) { return m.name || m.id; }

  // ---------- écrans ----------
  function restoreFormHtml(localUser) {
    return '<h3>J\'ai déjà un compte</h3>' +
      '<p class="sc-note">Sur l\'ancien appareil, ouvre « Scores en ligne » et relève l\'identifiant du joueur. Il faut y avoir fait au moins une sauvegarde.</p>' +
      '<p><label>Identifiant <input id="sc-rid" size="24" autocomplete="off"></label></p>' +
      '<p><label>Nom du joueur sur cet appareil <input id="sc-rname" maxlength="40" value="' + esc(localUser) + '"></label></p>' +
      '<button type="button" id="sc-restore">Restaurer</button>';
  }

  function bindRestore() {
    on('sc-restore', async function () {
      var id = $('sc-rid').value.trim(), name = $('sc-rname').value.trim();
      if (!name) { status('Indique un nom de joueur.', 'err'); return; }
      var result = await root.Scoring.restoreUser(name, id);
      await host.restore(name, result.data, result);
      activeUser = name;
      restoreOnly = false;
      await render();
      status('Joueur restauré.', 'ok');
    });
  }

  function renderCreate(localUser) {
    body.innerHTML =
      '<h3>Créer mon profil en ligne</h3>' +
      '<p>Pour comparer tes scores avec ceux d\'un groupe. Le pseudo et la description sont visibles par les membres des groupes que tu rejoins : <b>pas de nom réel</b>.</p>' +
      '<p><label>Pseudo <input id="sc-nick" maxlength="20" value="' + esc(suggestedNickname(localUser)) + '"></label> <span class="sc-note">lettres et chiffres, 20 au plus</span></p>' +
      '<p><label>Description <input id="sc-desc" maxlength="40" size="28"></label> <span class="sc-note">facultative, 40 au plus</span></p>' +
      '<button type="button" id="sc-create">Créer mon profil</button>' +
      restoreFormHtml(localUser) + '<div class="sc-status" id="sc-status"></div>';
    on('sc-create', async function () {
      root.Scoring.createUser(localUser, $('sc-nick').value.trim(), $('sc-desc').value.trim());
      await render();
    });
    bindRestore();
  }

  function renderRestoreOnly() {
    body.innerHTML = restoreFormHtml('') + '<div class="sc-status" id="sc-status"></div>';
    bindRestore();
  }

  // Après un code 1 : la description est déjà prise avec ce pseudo, le joueur choisit une autre description.
  function askDescription(localUser, proposed, retry) {
    var box = $('sc-conflict');
    box.innerHTML = '<p class="sc-warn">Ce pseudo et cette description sont déjà pris. Choisis une autre description :</p>' +
      '<p><input id="sc-newdesc" maxlength="40" size="28" value="' + esc(proposed) + '"> ' +
      '<button type="button" id="sc-retry">Valider et réessayer</button></p>';
    on('sc-retry', async function () {
      root.Scoring.updateProfile(localUser, { description: $('sc-newdesc').value.trim() });
      box.innerHTML = '';
      await retry();
    });
    status('');
  }

  async function renderProfile(localUser) {
    var S = root.Scoring, st = S.state(localUser), groups = S.groups(localUser), names = groups.map(function (g) { return g.group_name; });
    var chosen = lastGroup(names);
    var html = '<h3>Mon profil</h3>' +
      '<p>Pseudo : <b>' + esc(st.nickname) + '</b></p>' +
      '<p><label>Description <input id="sc-desc" maxlength="40" size="28" value="' + esc(st.description) + '"></label> ' +
      '<button type="button" id="sc-savedesc" class="sc-quiet">Enregistrer</button></p>' +
      '<p>Identifiant : <span class="sc-secret" id="sc-pid">••••••••••••••••••••••</span> ' +
      '<button type="button" class="sc-quiet" id="sc-showpid">Afficher</button><button type="button" class="sc-quiet" id="sc-copypid">Copier</button></p>' +
      '<p class="sc-warn">Cet identifiant donne accès à ton compte (scores sauvegardés, groupes) : ne le partage pas.</p>' +

      '<h3>Mes groupes</h3>' +
      (groups.length ? groups.map(function (g) {
        return '<div class="sc-group" data-g="' + esc(g.group_name) + '"><b>' + esc(g.group_name) + '</b>' +
          '<span class="sc-secret" data-secret></span>' +
          '<button type="button" class="sc-quiet" data-act="show">Secret</button>' +
          '<button type="button" class="sc-quiet" data-act="copy">Copier</button>' +
          '<button type="button" class="sc-quiet" data-act="leave">Quitter</button></div>';
      }).join('') + '<p class="sc-note">Le secret permet à un ami de rejoindre le groupe : donne-le à qui tu veux.</p>' : '<p>Aucun groupe pour l\'instant.</p>') +
      '<p><label>Groupe <input id="sc-gname" maxlength="40" size="14"></label><label>Secret <input id="sc-gsecret" maxlength="64" size="12" autocomplete="off"></label>' +
      '<button type="button" id="sc-join">Rejoindre</button></p>' +

      '<h3>Partager mon score</h3>';
    if (!groups.length) {
      html += '<p>Rejoins d\'abord un groupe.</p>';
    } else {
      html += '<p><label>Groupe <select id="sc-sgroup">' + groupOptions(names, chosen) + '</select></label>' +
        '<label>Score <select id="sc-smetric">' + metricOptions() + '</select></label></p>' +
        '<p id="sc-sinfo"></p><button type="button" id="sc-share">Partager ce score</button>' +
        (host.metrics.length > 1 ? ' <button type="button" id="sc-shareall">Partager tous mes scores</button>' : '') +
        '<p class="sc-note">3 envois par jour au plus, pour chaque groupe et chaque type de score. Rien n\'est envoyé sans ton clic.</p>' +
        '<h3>Classement</h3>' +
        '<p><label>Groupe <select id="sc-lgroup">' + groupOptions(names, chosen) + '</select></label>' +
        '<label>Score <select id="sc-lmetric">' + metricOptions() + '</select></label>' +
        '<button type="button" id="sc-board">Afficher</button></p><div id="sc-boardout"></div>';
    }
    if (host.compile) {
      html += '<h3>Sauvegarde</h3><p class="sc-note">Garde tes scores en ligne pour les retrouver sur un autre appareil. Une sauvegarde par jour.</p>' +
        '<button type="button" id="sc-backup">Sauvegarder mes scores</button>';
    }
    html += '<div id="sc-conflict"></div><div class="sc-status" id="sc-status"></div>' +
      (host.restore ? '<details><summary>Restaurer un autre joueur</summary>' + restoreFormHtml('') + '</details>' : '');
    body.innerHTML = html;

    on('sc-savedesc', async function () {
      S.updateProfile(localUser, { description: $('sc-desc').value.trim() });
      status('Description enregistrée.', 'ok');
    });
    var pidShown = false;
    on('sc-showpid', async function () {
      pidShown = !pidShown;
      $('sc-pid').textContent = pidShown ? S.playerId(localUser) : '••••••••••••••••••••••';
      $('sc-showpid').textContent = pidShown ? 'Masquer' : 'Afficher';
      status('');
    });
    on('sc-copypid', async function () {
      await root.navigator.clipboard.writeText(S.playerId(localUser));
      status('Identifiant copié.', 'ok');
    });
    Array.prototype.forEach.call(body.querySelectorAll('.sc-group'), function (row) {
      var name = row.getAttribute('data-g');
      Array.prototype.forEach.call(row.querySelectorAll('button'), function (b) {
        b.addEventListener('click', async function () {
          var secret = S.groups(localUser).filter(function (g) { return g.group_name === name; })[0].group_secret;
          var act = b.getAttribute('data-act');
          if (act === 'show') row.querySelector('[data-secret]').textContent = row.querySelector('[data-secret]').textContent ? '' : secret;
          else if (act === 'copy') { try { await root.navigator.clipboard.writeText(secret); status('Secret copié.', 'ok'); } catch (e) { status(message(e), 'err'); } }
          else if (act === 'leave' && root.confirm('Quitter le groupe « ' + name + ' » sur cet appareil ? Tes scores déjà publiés y restent.')) {
            S.leave(localUser, name);
            await render();
          }
        });
      });
    });

    async function join() {
      var name = $('sc-gname').value.trim(), secret = $('sc-gsecret').value.trim();
      var result = await S.join(localUser, name, secret);
      if (result.code === 1) { askDescription(localUser, result.proposed_description, join); return; }
      await render();
      status('Groupe rejoint : ' + name + '.', 'ok');
    }
    on('sc-join', join);

    if (groups.length) {
      var refreshInfo = async function () {
        var metric = metricById($('sc-smetric').value), g = $('sc-sgroup').value;
        var value = await metric.value();
        $('sc-sinfo').innerHTML = 'Score à envoyer : <b>' + esc(value) + '</b> · envois restants aujourd\'hui : <b>' + S.remaining(localUser, g, mName(metric), metric.game) + '</b>';
      };
      $('sc-sgroup').addEventListener('change', refreshInfo);
      $('sc-smetric').addEventListener('change', refreshInfo);
      refreshInfo();
      async function share() {
        var g = $('sc-sgroup').value, metric = metricById($('sc-smetric').value);
        try { root.localStorage.setItem(LAST_GROUP, g); } catch (e) { /* stockage indisponible */ }
        var result = await S.submit(localUser, g, mName(metric), await metric.value(), metric.game);
        if (result.code === 1) { askDescription(localUser, result.proposed_description, share); return; }
        rememberPublished(localUser, g, metric, Number(await metric.value()) || 0);
        status('Score partagé dans « ' + g + ' ».', 'ok');
        refreshInfo();
      }
      on('sc-share', share);
      // Envoie d'un coup toutes les mesures (tous les jeux) dont le score a changé et dont le quota du jour le permet.
      async function shareAll() {
        var g = $('sc-sgroup').value, done = [], current = [], blocked = [], empty = [];
        try { root.localStorage.setItem(LAST_GROUP, g); } catch (e) { /* stockage indisponible */ }
        for (var i = 0; i < host.metrics.length; i++) {
          var m = host.metrics[i], value = Number(await m.value()) || 0, known = publishedValue(localUser, g, m);
          if (value <= 0) { empty.push(m.label); continue; }
          if (known !== null && known >= value) { current.push(m.label); continue; }
          if (S.remaining(localUser, g, mName(m), m.game) <= 0) { blocked.push(m.label); continue; }
          var result = await S.submit(localUser, g, mName(m), value, m.game);
          if (result.code === 1) { askDescription(localUser, result.proposed_description, shareAll); return; }
          rememberPublished(localUser, g, m, value);
          done.push(m.label);
        }
        var parts = [];
        if (done.length) parts.push('Partagé dans « ' + g + ' » : ' + done.join(', ') + '.');
        if (current.length) parts.push('Déjà à jour : ' + current.join(', ') + '.');
        if (blocked.length) parts.push('Limite d\'envois du jour atteinte : ' + blocked.join(', ') + '.');
        if (empty.length) parts.push('Pas encore de score : ' + empty.join(', ') + '.');
        status(parts.join(' '), blocked.length && !done.length ? 'err' : 'ok');
        refreshInfo();
      }
      on('sc-shareall', shareAll);
      on('sc-board', async function () {
        var g = $('sc-lgroup').value, metric = metricById($('sc-lmetric').value);
        var rows = await S.leaderboard(localUser, g, mName(metric), metric.game);
        $('sc-boardout').innerHTML = rows.length
          ? '<table class="sc-table"><tr><th>#</th><th>Joueur</th><th>Score</th></tr>' + rows.map(function (r) {
            var mine = r.nickname === st.nickname && r.description === st.description;
            return '<tr' + (mine ? ' style="font-weight:700"' : '') + '><td>' + r.rank + '</td><td>' + esc(r.nickname) +
              (r.description ? ' <span class="sc-note">' + esc(r.description) + '</span>' : '') + '</td><td>' + esc(r.value) + '</td></tr>';
          }).join('') + '</table>'
          : '<p>Personne n\'a encore partagé de score ici.</p>';
        status('');
      });
    }
    on('sc-backup', async function () {
      if (!S.canBackup(localUser)) { status('Une sauvegarde par jour : reviens demain.', 'err'); return; }
      await S.backupUser(localUser, await host.compile());
      status('Scores sauvegardés.', 'ok');
    });
    bindRestore();
  }

  async function render() {
    var S = root.Scoring;
    if (!S) { body.innerHTML = '<p>Les scores en ligne ne sont pas disponibles dans cette version.</p>'; return; }
    await S.ready();
    if (restoreOnly) { renderRestoreOnly(); return; }
    var localUser = activeUser;
    if (!localUser) { body.innerHTML = '<p>Choisis d\'abord un joueur.</p>'; return; }
    if (!S.state(localUser).exists) renderCreate(localUser);
    else await renderProfile(localUser);
  }

  function show(only) {
    if (!host) throw new Error('ScoringUI.configure doit être appelé d\'abord');
    ensureDialog();
    restoreOnly = !!only;
    activeUser = host.getLocalUser() || '';
    if (!dialog.open) dialog.showModal();
    pendingClose = true;
    render().catch(function (error) { body.innerHTML = '<p>' + esc(message(error)) + '</p>'; });
  }

  // ---------- classement dans la page du jeu ----------
  function publishedKey(localUser, group, metric) {
    return 'scoring:published:' + localUser + ':' + group + ':' + (metric.game || (root.Scoring && root.Scoring.game) || '') + ':' + mName(metric);
  }
  function publishedValue(localUser, group, metric) {
    try { var v = parseInt(root.localStorage.getItem(publishedKey(localUser, group, metric)), 10); return isNaN(v) ? null : v; }
    catch (e) { return null; }
  }
  function rememberPublished(localUser, group, metric, value) {
    var before = publishedValue(localUser, group, metric);
    if (before !== null && before >= value) return;
    try { root.localStorage.setItem(publishedKey(localUser, group, metric), String(value)); } catch (e) { /* stockage indisponible */ }
  }
  function fmt(metric, value) { return metric.format ? metric.format(value) : String(value); }
  function rowHtml(rank, name, note, valueText, me) {
    return '<div class="profile-row' + (me ? ' me lb-me' : '') + '"><div class="lb-name"><span class="lb-rank">' + esc(rank) + '</span>' + esc(name) +
      (note ? ' <span class="muted">' + esc(note) + '</span>' : '') + (me ? ' <span class="muted">(toi)</span>' : '') + '</div>' +
      '<div class="star-glyphs has">' + esc(valueText) + '</div><span></span></div>';
  }

  async function groupSection(S, localUser, st, group, metric, total, buttonClass) {
    var title = '<h4>' + esc(metric.label) + '</h4>', rows;
    try { rows = await S.leaderboard(localUser, group, mName(metric), metric.game); }
    catch (e) { return title + '<p class="muted">Classement indisponible : ' + esc(message(e)) + '</p>'; }
    var mine = rows.filter(function (r) { return r.nickname === st.nickname && (r.description || '') === (st.description || ''); })[0];
    if (mine) rememberPublished(localUser, group, metric, mine.value);
    var published = publishedValue(localUser, group, metric), left = S.remaining(localUser, group, mName(metric), metric.game);
    var canShare = total > 0 && (published === null || total > published);
    return title + (rows.length
      ? '<div class="profile-list">' + rows.map(function (r) {
        return rowHtml(r.rank, r.nickname, r.description, fmt(metric, r.value), r === mine);
      }).join('') + '</div>'
      : '<p class="muted">Personne n\'a encore partagé de score ici.</p>') +
      (canShare
        ? '<p><button type="button" class="' + esc(buttonClass) + '" data-sc-share="' + esc(group) + '|' + esc(metric.id) + '"' + (left > 0 ? '' : ' disabled') + '>Partager mon nouveau score (' +
          esc(fmt(metric, total)) + ')</button></p><p class="muted" data-sc-msg="' + esc(group) + '|' + esc(metric.id) + '">' +
          (left > 0 ? 'Il te reste ' + left + ' envoi' + (left > 1 ? 's' : '') + ' aujourd\'hui.' : "Limite d'envois atteinte aujourd'hui : reviens demain.") + '</p>'
        : (published !== null ? '<p class="muted">Ton score publié (' + esc(fmt(metric, published)) + ') est à jour.</p>' : ''));
  }

  async function renderRanking(element, options) {
    host = options;
    var S = root.Scoring, localUser = (options.getLocalUser && options.getLocalUser()) || '';
    var buttonClass = options.buttonClass || 'btn primary', html = '';
    element.innerHTML = '<p class="muted">Chargement du classement…</p>';
    if (S && localUser) {
      try {
        await S.ready();
        var st = S.state(localUser);
        if (st.exists && st.groups.length) {
          var totals = {};
          for (var i = 0; i < options.metrics.length; i++) totals[options.metrics[i].id] = Number(await options.metrics[i].value()) || 0;
          for (var g = 0; g < st.groups.length; g++) {
            html += '<h3>Groupe « ' + esc(st.groups[g]) + ' »</h3>';
            for (var m = 0; m < options.metrics.length; m++) {
              html += await groupSection(S, localUser, st, st.groups[g], options.metrics[m], totals[options.metrics[m].id], buttonClass);
            }
          }
        }
      } catch (e) { html = '<p class="muted">Classement des groupes indisponible : ' + esc(message(e)) + '</p>'; }
    }
    var local = options.local || [];
    html += '<h3>Classement local</h3>';
    html += local.some(function (l) { return l.rows.length; })
      ? local.map(function (l) {
        var metric = options.metrics.filter(function (x) { return x.id === l.metric; })[0] || { label: l.metric };
        return '<h4>' + esc(metric.label) + '</h4>' + (l.rows.length
          ? '<div class="profile-list">' + l.rows.map(function (r, i) { return rowHtml(i + 1, r.name, r.note, fmt(metric, r.value), r.me); }).join('') + '</div>'
          : '<p class="muted">Personne pour l\'instant.</p>');
      }).join('')
      : '<p class="muted">Personne au classement pour l\'instant. Termine une partie pour y apparaître !</p>';
    element.innerHTML = html;
    Array.prototype.forEach.call(element.querySelectorAll('[data-sc-share]'), function (button) {
      button.addEventListener('click', async function () {
        var parts = button.getAttribute('data-sc-share').split('|'), group = parts[0], metricId = parts[1];
        var metric = options.metrics.filter(function (x) { return x.id === metricId; })[0];
        var message_ = element.querySelector('[data-sc-msg="' + group + '|' + metricId + '"]');
        button.disabled = true;
        try {
          var value = Number(await metric.value()) || 0;
          var result = await S.submit(localUser, group, mName(metric), value, metric.game);
          if (result.code === 1) { show(false); return; }
          rememberPublished(localUser, group, metric, value);
          renderRanking(element, options);
        } catch (e) {
          button.disabled = false;
          if (message_) message_.textContent = message(e);
        }
      });
    });
  }

  /* Partie « Groupes » du profil du jeu : groupes rejoints et boutons (attribut data-sc-open) qui ouvrent le panneau.
   * options : { primaryClass, ghostClass, noBackup }. Le jeu branche les boutons data-sc-open sur son ouverture du panneau. */
  function groupsBlockHtml(localUser, options) {
    var S = root.Scoring, names = [], hasAccount = false;
    try {
      if (S && S.state(localUser).exists) { hasAccount = true; names = S.state(localUser).groups; }
    } catch (e) { /* pas de profil en ligne */ }
    var primary = esc(options.primaryClass), ghost = esc(options.ghostClass);
    return '<div class="reset-block"><h3>Groupes</h3>' +
      (names.length
        ? '<p>Groupes rejoints : <b>' + names.map(esc).join(', ') + '</b></p>' +
          '<div class="actions"><button type="button" class="' + primary + '" data-sc-open>Partager mes scores avec le groupe</button>' +
          '<button type="button" class="' + ghost + '" data-sc-open>Rejoindre un autre groupe</button></div>'
        : '<p class="muted">Rejoins un groupe (avec son nom et son code) pour comparer tes scores avec les autres membres.</p>' +
          '<div class="actions"><button type="button" class="' + primary + '" data-sc-open>' +
          (hasAccount ? 'Rejoindre un groupe' : 'Créer mon profil en ligne et rejoindre un groupe') + '</button></div>') +
      (options.noBackup ? '' : '<div class="actions"><button type="button" class="' + ghost + '" data-sc-open>Scores en ligne : sauvegarde et restauration</button></div>') + '</div>';
  }

  root.ScoringUI = {
    configure: function (options) { host = options; },
    groupsBlockHtml: groupsBlockHtml,
    renderRanking: renderRanking,
    open: function () { show(false); },
    openRestore: function () { show(true); }
  };
})(window);

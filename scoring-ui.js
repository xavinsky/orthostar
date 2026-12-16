/* Panneau « Scores en ligne » commun aux jeux : profil, groupes, partage du score, classement, sauvegarde et
 * restauration. Il s'appuie sur window.Scoring (client généré) et sur un adaptateur fourni par le jeu :
 *
 *   ScoringUI.configure({
 *     getLocalUser: function () { return pseudo du joueur local courant, ou '' },
 *     category: function () { return 1 (collégien ou étranger) ou 2 (lycéen ou adulte), facultatif : icône dans les classements },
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
    user_exists: 'Un autre joueur porte déjà ce pseudo sur cet appareil.',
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
      '<p><label>Pseudo du joueur sur cet appareil <input id="sc-rname" maxlength="40" value="' + esc(localUser) + '"></label></p>' +
      '<button type="button" id="sc-restore">Restaurer</button>';
  }

  function bindRestore() {
    on('sc-restore', async function () {
      var id = $('sc-rid').value.trim(), name = $('sc-rname').value.trim();
      if (!name) { status('Indique un pseudo.', 'err'); return; }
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
      (host.category ? '<fieldset id="sc-catset" style="border:1px solid #888;border-radius:6px;margin:0 0 8px"><legend>Je suis (obligatoire)</legend>' +
        '<label><input type="radio" name="sc-cat" value="1"> ' + categoryIcon(1) + 'collégien ou étranger</label> ' +
        '<label><input type="radio" name="sc-cat" value="2"> ' + categoryIcon(2) + 'lycéen ou adulte</label>' +
        '<div class="sc-note">Cette catégorie apparaît en icône dans les classements de groupe.</div></fieldset>' : '') +
      '<button type="button" id="sc-create">Créer mon profil</button>' +
      restoreFormHtml(localUser) + '<div class="sc-status" id="sc-status"></div>';
    on('sc-create', async function () {
      var chosen = body.querySelector('input[name="sc-cat"]:checked');
      if (host.category && !chosen) { status('Choisis ta catégorie : collégien ou adulte.', 'err'); return; }
      root.Scoring.createUser(localUser, $('sc-nick').value.trim(), $('sc-desc').value.trim());
      if (chosen) { try { root.localStorage.setItem(CATEGORY_KEY + localUser, chosen.value); } catch (e) { /* stockage indisponible */ } }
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
      '<p><label>Pseudo <input id="sc-nick" maxlength="20" size="20" value="' + esc(st.nickname) + '"></label></p>' +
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
      S.updateProfile(localUser, { nickname: $('sc-nick').value.trim(), description: $('sc-desc').value.trim() });
      status('Pseudo et description enregistrés : ils changent dans les groupes au prochain partage de score.', 'ok');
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
      await sendCategory(S, localUser, name, undefined);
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
        await sendCategory(S, localUser, g, metric.game);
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
          await sendCategory(S, localUser, g, m.game);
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
        var categories = await categoryMap(S, localUser, g, metric.game);
        $('sc-boardout').innerHTML = rows.length
          ? '<table class="sc-table"><tr><th>#</th><th>Joueur</th><th>Score</th></tr>' + rows.map(function (r) {
            var mine = r.nickname === st.nickname && r.description === st.description;
            return '<tr' + (mine ? ' style="font-weight:700"' : '') + '><td>' + r.rank + '</td><td>' + categoryIcon(categories[rowKey(r.nickname, r.description)]) + esc(r.nickname) +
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
  // Catégorie du joueur, publiée sous la mesure technique `category` (1 : collégien ou étranger, 2 : lycéen ou adulte)
  // et affichée en icône devant son pseudo dans les classements.
  var CATEGORY_ICONS = {
    1: { title: 'Collégien ou étranger', src: 'data:image/png;base64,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' },
    2: { title: 'Lycéen ou adulte', src: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADgAAAA4CAMAAACfWMssAAACx1BMVEX///8zIjNEIjMRESIzESJVESJ3IiKqMzN3M0QiIjNmIiKZIiK7MzPMMzPMRDOqRESZMzOIMzPuRETdRDNmESK7IiLdMyLdIiKqIiLdMzO7RERVMzMiESKZESKIIiLMIiLMVUQzIiKqESLMRERVIiIzMzNEMzNVM0REM0QiMzMzM0RVVVWIESJEESIAESIRIjNERER3ESIRIiJEIiJ3MzPuMyLuMzPdRERmIjOIIjOZIjOIRERmM0RVZndmd4hVVWZEVWYzRFWqu8wiM0QiIkSIiJkzRERmd3dERFW7u8zMzN27u7u7zMzu7v9VZmbu7u7d3d3////MzMyZmap3iIh3d4h3iJmqqqqqqrtmZndVVXeImaqZqqozM1WImZkAETMiM1VEZncRM1UAM1VVVTOId0RmZkREZohEVXfM3d2qiCLuqjP/uzP/zETMqmaZmZnu//+7iDP/uyLdmTP/zDP/zGa7qmZ3d1V3ZjP/zFXMu2ZVRDN3VTOIZjPuqiKId1WIVTOIVSJ3VSLMiDP/qiL/qjPuu1WId3e7dzO7ZiJmRCJVRCJERDN3IjOIiIiqZiLdiCLddyK7dyLMdyIzMyLd7u7uiCJVRESZqrtmRDOZVSKZZiJVIjNVVURmMzNmVVVmZma7MyKIM0TMMyLd3e67zN2IVVWZiJlEVVWIRFXM3e53RFV3ZneqIjOIZnd3VWZ3VVVmVWZ3d3eZRESZmYiZiHeZd3eqVVWqRDOZRDOIZmaqZmaZZmaIRDNmVURmZlV3ZkSqd3eZVVXdVVV3RDMzVWYzRHd3d2aIVUTuZlXdVUQzVXd3RETud2aIMyJ3ZlW7Zma7VVWqiIiqMyJ3VUSId2aZd1WqmYi7qpmZd2aZiIhmVTOIZkSIiHfMqoi7mYjMu6ruzKr/7sz/7rvu3bv/7t27RDOqmXfdqne7u6q7VUTMmWbu3aq4LZGtAAAAAXRSTlMAQObYZgAAAAFvck5UAc+id5oAAAY6SURBVEjHrZb5XxR1GMfd27licZllBpZBcrdgh2UWobhi2WUCuWR3RASitKxM0xLJTkmTDtICFTO0VgRX7aDDIjApU1OTzLIDgg5NUbvsj+j5ziCCDMEPfV772tmd/b75PM/3eb7PMG3a/y6NFqSZptMbjKbp2FQpPU6QFOiGMHO4mZxhCZ8iFkFbrdZImmFoKwuyWqOip4DZIgjEWSOtdAwDF5CVnIKlnmOYSHl1JMPFKmAkO3NySyMTQ8uLIVTEIe9I64ywybg45sYYRjGUmVgaUmVoetZklnYmhmBiERNLE0Zcq9FoHKCbbo6fBMQZAgwiaQ4YDEsYkZNPmCxFhkiMcNmSBAXAQBpk63b+dy0IIlmvSwLNRkQKbuQIyJAmSdJkTo2GVpoIxPVJslCrEXSsVdYtt8qypEWFpaZrVUGdkKSz6VPsOG40gltGZiYByjSbw8OzboO7EcnJRptq+e0QG8ElR7j0zmyPJ8fr8QiK4JMmOTExMUKvShExMYlA2XSCLzc3WxRvFzx58ubmzykoECPQtqmkx8Wgv+iyIQOxsMjrKS4qKi6ZWyrm54vZfn8g26bXqdhxiXIgOqAwMWGONK8oUDa/fIFfqkBgeWVe8TxBbTtR/IkGhCWIoEpJClTdUR3IK5YCPme+OCe7+s5K1VIaEOgCUJQ1T5LyvFhZsb9C8heIEOpdVZULVUGdy5CcrBdGgQt8i3xVEoBeURS8dwsLF4oTVd+mE6+CFZJUfc/iexdIlZLfh913/xJxcV7FxF0njIAeaW6l54GlZSXLpBLHg8tXPPQwn1NcOjkorJSkuTWSP1C4rJJfVfvIqtrVjz72eH7SZCDmgBxBxVW8O/+JWlkrVj/51JLZk4HOPMQVutfUPb1qbe0wCeg6QR1cNALyRQDOdzyzvv7Ztc8B9fxypBUvuFW5OJso1wMTHO6cAIAFDS9uqN9YD9oo66W6l9Wq0cgZgEGWALpzmlbyfGHDps1bmjdsat66dUtz/Svqm9MIwwkY6FRRwJxuWU3byuu2vgra3FzncEzQABk05xKVWAWdw8HzLS08v9K/nd/x2uvr15R6eH6CBjDSFKGVDy3CYa61uOHVVFLonY0JBXk57nydKmdrZGiWIoKYEqyAOZxO984WsHXHOyDnFndrUD1FGIwETbFkOLBA+gpgzrkh2l1A8207nRpTqhqnNcEgJsl2imLZqN3RGObLrc5xYo54NyTL7+IdOpxKVZuO6QwS3R6i0CPRErVb27Rn297tVU4MgzjjEwRXO0lqVUGj3WAw2HEjwYQQmxa2741lNXty8zyeN2HitbazVIaaYwpuh6HNEBwOtFFhybeaAjXb9ry9d3t5OCSPG9WezLp0mLwkrA7RjNEFk5JBMZMdZTWSVPSOmaU4A0exUeODDb7LUBSJSJal4GEF4hgqq8P8XiDwfur+TNzOoF/CrifjzEw7clBIWEFwHIcbW5rI9o4PyPAPG+VoWOqGzvFVVAD2qsCeojM+yqIohuK6ooZvsmlj00wxKdsxmkRiug+gG3TDAZb6+KCJNJPsWMvwYUNYOgakez5B/+qEej41H/qs7fCRVI6dNTpLaBt6eClBKlVUvsX2HEVfQ5/31OV425aWHmqkLFmjSpExwrGc8vEYa0GX0L6jlAx2Hz/xxUnvid5Wmp15rQ2CDHM1tZDRSKDrl8dOjQUP8V+d5Et7IdYZp0cOVCZwJJQDGpzBDXKWaV/L5Ah49JszpW2H23o7cYqdpRllSGY22nHocsKFM3Ipvv0uKoSI7+VYsrp/6Gvr/5HvjQrSrGX6tQyZDLMpbHpqOsG5OILs7B4YHBwc+KmTYjsbZNC8nzL3tZUeMaW1EtB4imUcwVDKWSI7gy6tQ9v687q+X3b0/dp/1sSaOuSfTKcpynS87yCblgqNaGmVQRehbCRFkGS0KPrOdp37rau/v3/g/HkTS2ZRShsNv1mycOj1zjEgZ2LxBNHp48+cuzB08dLQ0GUAr+sk1hJmh538XY5VD8cQ9qGdY00wpUSniP1xYejCn5cuXv7LxI7T3whk5bFl49DMCBEciw8/47oAvALgoAo4M0jAMVLGlkEeNxxHp8igAODFf65cGro8QI4HTwUJSMz8L5ye27ORuAfwAAAAAElFTkSuQmCC' }
  };
  var CATEGORY_KEY = 'scoring:category:';
  /* Catégorie choisie à la création du profil en ligne, sinon celle du jeu. */
  function categoryOf(localUser) {
    var stored = 0;
    try { stored = parseInt(root.localStorage.getItem(CATEGORY_KEY + localUser), 10); } catch (e) { /* stockage indisponible */ }
    return CATEGORY_ICONS[stored] ? stored : (host.category && host.category());
  }
  function categoryIcon(category) {
    var icon = CATEGORY_ICONS[category];
    return icon ? '<img src="' + icon.src + '" alt="' + esc(icon.title) + '" title="' + esc(icon.title) + '" width="22" height="22" ' +
      'style="vertical-align:middle;margin-right:4px"> ' : '';
  }
  function rowKey(nickname, description) { return nickname + '\n' + (description || ''); }
  /* Catégories des joueurs d'un groupe pour un jeu : { pseudo et description : 1 ou 2 }. */
  async function categoryMap(S, localUser, group, game) {
    var map = {};
    try {
      (await S.leaderboard(localUser, group, 'category', game)).forEach(function (r) { map[rowKey(r.nickname, r.description)] = r.value; });
    } catch (e) { /* classement des catégories indisponible : pas d'icône */ }
    return map;
  }
  /* Publie la catégorie du joueur dans le groupe, une fois par valeur, sans bloquer ni signaler d'erreur. */
  async function sendCategory(S, localUser, group, game) {
    var category = categoryOf(localUser);
    if (!CATEGORY_ICONS[category]) return;
    var metric = { name: 'category', game: game };
    if (publishedValue(localUser, group, metric) === category) return;
    try {
      var result = await S.submit(localUser, group, 'category', category, game);
      if (result.code) return;
      root.localStorage.setItem(publishedKey(localUser, group, metric), String(category));
    } catch (e) { /* tant pis : l'icône apparaîtra au prochain partage */ }
  }
  function fmt(metric, value) { return metric.format ? metric.format(value) : String(value); }
  function rowHtml(rank, name, note, valueText, me, category) {
    return '<div class="profile-row' + (me ? ' me lb-me' : '') + '"><div class="lb-name"><span class="lb-rank">' + esc(rank) + '</span>' + categoryIcon(category) + esc(name) +
      (note ? ' <span class="muted">' + esc(note) + '</span>' : '') + (me ? ' <span class="muted">(toi)</span>' : '') + '</div>' +
      '<div class="star-glyphs has">' + esc(valueText) + '</div><span></span></div>';
  }

  async function groupSection(S, localUser, st, group, metric, total, buttonClass) {
    var title = '<h4>' + esc(metric.label) + '</h4>', rows;
    try { rows = await S.leaderboard(localUser, group, mName(metric), metric.game); }
    catch (e) { return title + '<p class="muted">Classement indisponible : ' + esc(message(e)) + '</p>'; }
    var mine = rows.filter(function (r) { return r.nickname === st.nickname && (r.description || '') === (st.description || ''); })[0];
    var categories = await categoryMap(S, localUser, group, metric.game);
    if (mine) rememberPublished(localUser, group, metric, mine.value);
    var published = publishedValue(localUser, group, metric), left = S.remaining(localUser, group, mName(metric), metric.game);
    var canShare = total > 0 && (published === null || total > published);
    return title + (rows.length
      ? '<div class="profile-list">' + rows.map(function (r) {
        return rowHtml(r.rank, r.nickname, r.description, fmt(metric, r.value), r === mine, categories[rowKey(r.nickname, r.description)]);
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
    categoryIcon: categoryIcon,
    groupsBlockHtml: groupsBlockHtml,
    renderRanking: renderRanking,
    open: function () { show(false); },
    openRestore: function () { show(true); }
  };
})(window);

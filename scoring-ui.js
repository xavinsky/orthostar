/* Panneau « Scores en ligne » commun à EduStar et aux jeux : groupes, partage des scores, classement,
 * sauvegarde et restauration. Il s'affiche dans la page (jamais en fenêtre surgissante), de la même façon partout. Il
 * s'appuie sur window.Scoring (client généré) et sur un adaptateur fourni par la page :
 *
 *   ScoringUI.mount(element, {
 *     getLocalUser: function () { return pseudo du joueur local courant, ou '' },
 *     category: function () { return 1 (collégien ou étranger) ou 2 (lycéen ou adulte), facultatif : icône dans les classements },
 *     metrics: [{ id: 'stars', label: "Total d'étoiles", value: function () { return entier (ou promesse) } }, ...],
 *     // Une page qui réunit plusieurs jeux (EduStar) précise le jeu de chaque mesure (`game`) et, quand deux mesures ont la
 *     // même métrique (`stars:2026-12` pour deux jeux), un `id` unique et le nom de la métrique envoyée (`name`).
 *     onShared: function (groupe) { facultatif : appelé après un partage réussi (la page ouvre le classement) },
 *     backupUrl: 'adresse du profil EduStar' : sans `compile`, le panneau renvoie la sauvegarde vers cette page
 *     // `compile` et `restore` sont facultatifs : sans eux, le panneau n'offre ni sauvegarde ni restauration.
 *     compile: function () { return entrées { "<jeu>": { "<clé>": entier } } du joueur courant (ou promesse) },
 *     restore: function (localUser, data) { range les scores restaurés et inscrit le joueur (promesse admise) }
 *   });
 *   ScoringUI.renderRanking(element, {  // classement commun aux jeux, dans la page du jeu (mêmes options, plus :)
 *     local: [{ metric: 'stars', rows: [{ name, category, value, me }] }],  // classement local, trié, par mesure
 *     buttonClass: 'btn primary'   // classes du bouton de partage
 *   });
 *   Chaque mesure peut avoir format: function (valeur) { return texte }.
 *
 * Si le client de scoring est absent, le panneau l'indique et rien d'autre ne change dans la page.
 */
(function (root) {
  'use strict';

  var host = null, body = null, activeUser = '';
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
    unknown_user: "Rejoins d'abord un groupe.",
    not_ready: 'Scores en ligne pas encore prêts : réessaie.'
  };
  function message(error) { return MESSAGES[error && error.code] || 'Erreur : ' + (error && (error.code || error.message) || error); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(id) { return root.document.getElementById(id); }

  var CSS = '' +
    '.sc-body{padding:0 0 6px}' +
    '.sc-form{border:1px solid var(--border,var(--line,#c9d3ea));border-radius:10px;padding:12px 14px;margin:8px 0;max-width:34rem;background:var(--surface,#fff);box-shadow:0 3px 10px rgba(30,50,100,.15)}' +
    '.sc-form .sc-field{display:grid;gap:3px;font-weight:700;margin:0 0 10px}' +
    '.sc-form .sc-field input{font-weight:400;padding:7px 10px}' +
    '.sc-form .sc-fieldlabel{font-weight:700;margin:0 0 4px}' +
    '.sc-cats{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;margin-bottom:10px}' +
    '.sc-cat{position:relative;display:flex;align-items:center;gap:10px;padding:10px 12px;border:2px solid var(--border,var(--line,#c9d3ea));border-radius:10px;background:var(--surface,#fff)}' +
    '.sc-cat strong{display:block}.sc-cat small{display:block;opacity:.8}' +
    '.sc-cat.pick{cursor:pointer}.sc-cat.pick input{position:absolute;opacity:0;pointer-events:none}' +
    '.sc-cat.on,.sc-cat:has(input:checked){border-color:var(--h1,var(--accent,#345ab2));background:var(--h1-soft,#e3eaf8)}' +
    '.sc-cat.on strong,.sc-cat:has(input:checked) strong{color:var(--h1,var(--accent,#345ab2))}' +
    '.sc-form[hidden]{display:none}' +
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
    '.sc-rank{width:100%;border-collapse:collapse;margin:6px 0 12px;background:#fff;color:#1c2333;box-shadow:0 5px 16px rgba(30,50,100,.18)}' +
    '.sc-rank th{background:#e4eaf7;color:#1f3a7a;padding:6px 10px;text-align:left;border-bottom:1px solid #c9d4ee}' +
    '.sc-rank td{padding:6px 10px;border-bottom:1px solid #e3e7f0}.sc-rank tbody tr:nth-child(even) td{background:#f5f7fc}' +
    '.sc-rank .r{width:3em;text-align:right}.sc-rank .v{text-align:right;white-space:nowrap;font-weight:600}' +
    '.sc-rank tr.me td{background:#fff1c9;font-weight:700}.sc-rank .muted{color:#5b6b84;font-size:.85em;font-weight:400}' +
    '.sc-rank img,.sc-rank svg{vertical-align:middle;margin-right:6px}' +
    '.sc-table{width:100%;border-collapse:collapse}.sc-table td,.sc-table th{padding:3px 6px;border-bottom:1px solid #ddd;text-align:left}' +
    '.sc-table td:last-child,.sc-table th:last-child{text-align:right}' +
    '.sc-secret{font-family:monospace}' + darkCss(':root[data-theme="dark"] ') +
    '@media (prefers-color-scheme:dark){' + darkCss(':root:not([data-theme="light"]) ') + '}';

  /* Couleurs du panneau en thème sombre (les tableaux de classement ont leur propre fond, indépendant du site). */
  function darkCss(scope) {
    var rules = [
      ['.sc-rank', 'background:#1f1f1f;color:#e4e6eb;box-shadow:none'],
      ['.sc-rank th', 'background:#262b38;color:#8aa6e6;border-bottom-color:#3a3f4d'],
      ['.sc-rank td', 'border-bottom-color:#2c303b'],
      ['.sc-rank tbody tr:nth-child(even) td', 'background:#181a20'],
      ['.sc-rank tr.me td', 'background:#4b3c0f;color:#fff'],
      ['.sc-rank .muted', 'color:#b4bccb'],
      ['.sc-table td,' + scope + '.sc-table th', 'border-bottom-color:#3a3f4d'],
      ['.sc-group', 'border-bottom-color:#3a3f4d'],
      ['.sc-body input,' + scope + '.sc-body select', 'background:#14161c;color:#e6e8ee;border-color:#5b6275'],
      ['.sc-body button.sc-quiet', 'background:#3a3f4d;color:#e6e8ee'],
      ['.sc-status.sc-err', 'color:#ff8a80'],
      ['.sc-status.sc-ok', 'color:#6fd08c'],
      ['.sc-warn', 'color:#e6b04d']
    ];
    return rules.map(function (r) { return scope + r[0] + '{' + r[1] + '}'; }).join('');
  }

  var styled = false;
  function ensureStyle() {
    if (styled) return;
    styled = true;
    var style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
  }

  // Formulaire dont le bouton est en cours d'action : les messages (erreurs comprises) s'affichent dans ce formulaire.
  var activeForm = null;
  function formStatus(form) {
    var el = form.querySelector('.sc-formstatus');
    if (!el) { el = root.document.createElement('div'); el.className = 'sc-status sc-formstatus'; form.appendChild(el); }
    return el;
  }
  function status(text, kind) {
    var el = activeForm && activeForm.isConnected ? formStatus(activeForm) : $('sc-status');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'sc-status' + (el.classList.contains('sc-formstatus') ? ' sc-formstatus' : '') + (kind ? ' sc-' + kind : '');
  }
  function guard(button, fn) {
    return async function () {
      button.disabled = true;
      activeForm = button.closest('.sc-form, [data-status]');
      status('…');
      try { await fn(); } catch (error) { status(message(error), 'err'); }
      activeForm = null;
      if (button.isConnected) button.disabled = false;
    };
  }
  function on(id, fn) {
    var el = $(id);
    if (el) el.addEventListener('click', guard(el, fn));
  }

  function nicknameOf(localUser) { return root.PlayerUI ? root.PlayerUI.nicknameOf(localUser) : suggestedNickname(localUser); }
  function descriptionOf(localUser) { return root.PlayerUI ? root.PlayerUI.descriptionOf(localUser) : ''; }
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
  // Scores proposables au partage : ceux de tous les jeux (`shareMetrics`), où que soit le formulaire.
  function shareList() { return host.shareMetrics || host.metrics; }
  function metricOptions(list) {
    return list.map(function (m) { return '<option value="' + esc(m.id) + '">' + esc(m.label) + '</option>'; }).join('');
  }
  function metricById(id) { return shareList().filter(function (m) { return m.id === id; })[0]; }
  // Nom de la métrique envoyée au serveur et jeu de la mesure (`undefined` : le jeu du client).
  function mName(m) { return m.name || m.id; }

  // ---------- formulaires d'action : cachés, un bouton les affiche dans un cadre ----------
  // Hôte sans sauvegarde propre (jeu) : renvoie vers la sauvegarde globale d'EduStar.
  function backupLinkHtml() {
    return host.backupUrl ? '<p class="sc-note">La sauvegarde range tes scores dans le cloud pour que tu puisses les remettre sur un autre poste. Elle se fait pour tous les jeux à la fois, dans <a href="' + esc(host.backupUrl) + '">le profil d\'EduStar</a>.</p>' : '';
  }
  // Section « Sauvegarde et restauration » : sous les scores de la page si l'hôte fournit `backupMount`, sinon à la suite.
  function backupSectionHtml(localUser, hasAccount) {
    var inner = '';
    if (host.compile) {
      inner = '<p class="sc-note">La sauvegarde range tes scores dans le cloud (en ligne) pour que tu puisses les remettre sur un autre poste. Une sauvegarde par jour.</p>' + (hasAccount ?
        '<p>Identifiant : <span class="sc-secret" id="sc-pid">••••••••••••••••••••••</span> ' +
        '<button type="button" class="sc-quiet" id="sc-showpid">Afficher</button><button type="button" class="sc-quiet" id="sc-copypid">Copier</button></p>' +
        '<p class="sc-warn">Cet identifiant donne accès à ton compte (scores sauvegardés, groupes) : ne le partage pas.</p>' +
        '<div data-status><button type="button" id="sc-backup">Sauvegarder mes scores</button></div>' :
        '<div data-status><button type="button" id="sc-backup0">Sauvegarder mes scores</button></div>');
    } else inner = backupLinkHtml();
    if (host.restore) inner += restoreFormHtml(hasAccount ? '' : localUser);
    if (!inner) return '';
    return '<section id="sc-backup-sec" data-status><h2>Sauvegarde et restauration</h2>' + inner + '</section>';
  }
  function placeBackup(html) {
    if (!host.backupMount) return html;
    host.backupMount.classList.add('sc-body');
    host.backupMount.innerHTML = html;
    return '';
  }
  function newGroupLinkHtml() {
    return '<p class="sc-note"><a href="' + esc((host.helpUrl || 'aide.html') + '#groupes') + '">Créer un nouveau groupe</a> : un groupe se crée sur demande, voir l\'aide.</p>';
  }
  function formHtml(id, inner) { return '<div class="sc-form" id="' + id + '" hidden>' + inner + '</div>'; }
  function toggleHtml(id, label, quiet) { return '<button type="button"' + (quiet ? ' class="sc-quiet"' : '') + ' data-toggle="' + id + '">' + esc(label) + '</button>'; }
  function cancelHtml(id) { return '<button type="button" class="sc-quiet" data-toggle="' + id + '">Annuler</button>'; }
  function showForm(form) {
    form.hidden = false;
    var field = form.querySelector('input:not([type=radio]), select');
    if (field) field.focus();
  }
  function bindToggles() {
    var zones = [body, host.backupMount].filter(Boolean);
    zones.forEach(function (zone) { Array.prototype.forEach.call(zone.querySelectorAll('[data-toggle]'), bindToggle); });
    function bindToggle(b) {
      b.addEventListener('click', function () {
        var form = root.document.getElementById(b.getAttribute('data-toggle'));
        if (!form) return;
        if (form.hidden) showForm(form); else form.hidden = true;
      });
    }
  }
  // ---------- écrans ----------
  function restoreFormHtml(localUser) {
    return '<p>' + toggleHtml('sc-restoreform', 'Restaurer depuis un autre poste') + '</p>' + formHtml('sc-restoreform',
      '<p class="sc-note">La restauration récupère dans le cloud les scores sauvegardés sur un autre poste. Sur cet autre poste, relève l\'identifiant du joueur dans la partie Sauvegarde de son profil. Il faut y avoir fait au moins une sauvegarde.</p>' +
      '<p><label>Identifiant <input id="sc-rid" size="24" autocomplete="off"></label></p>' +
      '<p><label>Pseudo du joueur sur cet appareil <input id="sc-rname" maxlength="40" value="' + esc(localUser) + '"></label></p>' +
      '<button type="button" id="sc-restore">Restaurer</button> ' + cancelHtml('sc-restoreform'));
  }

  function bindRestore() {
    on('sc-restore', async function () {
      var id = $('sc-rid').value.trim(), name = $('sc-rname').value.trim();
      if (!name) { status('Indique un pseudo.', 'err'); return; }
      var result = await root.Scoring.restoreUser(name, id);
      await host.restore(name, result.data, result);
      activeUser = name;
      if (host.onRestored) { host.onRestored(name); return; }
      await render();
      status(result.merged ? 'Scores fusionnés dans le joueur existant.' : 'Joueur restauré.', 'ok');
    });
  }

  /* Joueur sans compte en ligne : il n'existe que par les groupes. Rejoindre un groupe crée le compte avec le pseudo et la
   * description du joueur (modifiables par le stylo de la carte du joueur). */
  function renderCreate(localUser) {
    body.innerHTML =
      '<p>Aucun groupe pour l\'instant.</p>' +
      '<p>' + toggleHtml('sc-joinform', 'Rejoindre un groupe') + '</p>' +
      formHtml('sc-joinform',
        '<label class="sc-field">Groupe <input id="sc-gname" maxlength="40"></label>' +
        '<label class="sc-field">Secret <input id="sc-gsecret" maxlength="64" autocomplete="off"></label>' +
        '<div class="sc-note" style="margin-bottom:8px">Tu rejoins avec le pseudo « <b>' + esc(nicknameOf(localUser)) + '</b> »' + (descriptionOf(localUser) ? ' et la description « ' + esc(descriptionOf(localUser)) + ' »' : '') + ' (modifiables avec le crayon de ta carte).</div>' +
        '<button type="button" id="sc-join">Rejoindre</button> ' + cancelHtml('sc-joinform') + newGroupLinkHtml()) +
      '<div class="sc-status" id="sc-status"></div>' + placeBackup(backupSectionHtml(localUser, false));
    bindToggles();
    on('sc-backup0', async function () {
      root.Scoring.createUser(localUser, nicknameOf(localUser), descriptionOf(localUser));
      await render();
      $('sc-backup').click();
    });
    on('sc-join', async function () {
      var name = $('sc-gname').value.trim(), secret = $('sc-gsecret').value.trim();
      root.Scoring.createUser(localUser, nicknameOf(localUser), descriptionOf(localUser));
      await render();
      showForm($('sc-joinform'));
      $('sc-gname').value = name; $('sc-gsecret').value = secret;
      $('sc-join').click();
    });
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
    var html = '' +
      (groups.length ? groups.map(function (g) {
        return '<div class="sc-group" data-g="' + esc(g.group_name) + '"><b>' + esc(g.group_name) + '</b>' +
          '<span class="sc-secret" data-secret></span>' +
          '<button type="button" class="sc-quiet" data-act="show">Secret</button>' +
          '<button type="button" class="sc-quiet" data-act="copy">Copier</button>' +
          '<button type="button" class="sc-quiet" data-act="leave">Quitter</button></div>';
      }).join('') + '<p class="sc-note">Le secret permet à un ami de rejoindre le groupe : donne-le à qui tu veux.</p>' : '<p>Aucun groupe pour l\'instant.</p>') +
      '<p>' + toggleHtml('sc-joinform', groups.length ? 'Rejoindre un autre groupe' : 'Rejoindre un groupe') + '</p>' +
      formHtml('sc-joinform',
        '<p><label>Groupe <input id="sc-gname" maxlength="40" size="14"></label> <label>Secret <input id="sc-gsecret" maxlength="64" size="12" autocomplete="off"></label></p>' +
        '<button type="button" id="sc-join">Rejoindre</button> ' + cancelHtml('sc-joinform') + newGroupLinkHtml()) +

      '<h2>Partager mes scores</h2>';
    if (!groups.length) {
      html += '<p>Rejoins d\'abord un groupe.</p>';
    } else {
      html += '<p>' + toggleHtml('sc-shareform', 'Partager') + '</p>' +
        formHtml('sc-shareform',
          '<p><label>Groupe <select id="sc-sgroup">' + groupOptions(names, chosen) + '</select></label> ' +
          '<label id="sc-smlabel">Score à partager <select id="sc-smetric"></select></label></p>' +
          '<p id="sc-sinfo"></p><button type="button" id="sc-share">Partager ce score</button>' +
          (shareList().length > 1 ? ' <button type="button" id="sc-shareall">Partager tous mes scores</button>' : '') + ' ' + cancelHtml('sc-shareform') +
          '<p class="sc-note">3 envois par jour au plus, pour chaque groupe et chaque type de score. Rien n\'est envoyé sans ton clic.</p>');
    }
    html += '<div id="sc-conflict"></div><div class="sc-status" id="sc-status"></div>' + placeBackup(backupSectionHtml('', true));
    body.innerHTML = html;
    bindToggles();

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
          else if (act === 'leave') {
            // Confirmation dans la page : le premier clic demande, le second quitte le groupe.
            if (b.getAttribute('data-confirm') !== '1') {
              b.setAttribute('data-confirm', '1');
              b.textContent = 'Confirmer : quitter';
              var note = row.querySelector('.sc-confirm');
              if (!note) {
                note = root.document.createElement('div');
                note.className = 'sc-confirm sc-warn';
                note.style.flex = '1 0 100%';
                row.appendChild(note);
              }
              note.textContent = 'Quitter le groupe « ' + name + ' » sur cet appareil ? Tes scores déjà publiés y restent. Clique encore pour confirmer.';
            } else {
              S.leave(localUser, name);
              await render();
            }
          }
        });
      });
    });

    async function join() {
      var name = $('sc-gname').value.trim(), secret = $('sc-gsecret').value.trim();
      var result = await S.join(localUser, name, secret, categoryOf(localUser));
      if (result.code === 1) { askDescription(localUser, result.proposed_description, join); return; }
      await render();
      status('Groupe rejoint : ' + name + '.', 'ok');
    }
    on('sc-join', join);

    if (groups.length) {
      // Le menu ne propose que les scores pas encore à jour dans le groupe choisi.
      var fillMetrics = async function () {
        var g = $('sc-sgroup').value, pending = [], list = shareList();
        for (var i = 0; i < list.length; i++) {
          if ((await shareState(localUser, g, list[i])).need) pending.push(list[i]);
        }
        var select = $('sc-smetric'), before = select.value;
        select.innerHTML = pending.length ? metricOptions(pending) : '<option value="">Tous tes scores sont à jour</option>';
        if (pending.some(function (m) { return m.id === before; })) select.value = before;
        select.disabled = !pending.length;
        $('sc-share').disabled = !pending.length;
      };
      var refreshInfo = async function () {
        await fillMetrics();
        var metric = metricById($('sc-smetric').value), g = $('sc-sgroup').value;
        if (!metric) { $('sc-sinfo').textContent = ''; return; }
        var value = await metric.value();
        $('sc-sinfo').innerHTML = 'Valeur à publier : <b>' + esc(value) + '</b> · envois possibles aujourd\'hui pour ce score dans ce groupe : <b>' + S.remaining(localUser, g, mName(metric), metric.game) + '</b>';
      };
      $('sc-sgroup').addEventListener('change', refreshInfo);
      $('sc-smetric').addEventListener('change', async function () {
        var metric = metricById($('sc-smetric').value);
        if (metric) $('sc-sinfo').innerHTML = 'Valeur à publier : <b>' + esc(await metric.value()) + '</b> · envois possibles aujourd\'hui pour ce score dans ce groupe : <b>' + S.remaining(localUser, $('sc-sgroup').value, mName(metric), metric.game) + '</b>';
      });
      refreshInfo();
      async function share() {
        var g = $('sc-sgroup').value, metric = metricById($('sc-smetric').value);
        try { root.localStorage.setItem(LAST_GROUP, g); } catch (e) { /* stockage indisponible */ }
        var value = (await shareState(localUser, g, metric)).value;
        var result = await S.submit(localUser, g, mName(metric), value, metric.game, categoryOf(localUser));
        if (result.code === 1) { askDescription(localUser, result.proposed_description, share); return; }
        rememberPublished(localUser, g, metric, value);
        status('Score partagé dans « ' + g + ' ».', 'ok');
        refreshInfo();
        if (host.onShared) host.onShared(g);
      }
      on('sc-share', share);
      // Envoie d'un coup toutes les mesures (tous les jeux) dont le score a changé et dont le quota du jour le permet.
      async function shareAll() {
        var g = $('sc-sgroup').value, done = [], current = [], blocked = [], empty = [];
        try { root.localStorage.setItem(LAST_GROUP, g); } catch (e) { /* stockage indisponible */ }
        var all = shareList();
        for (var i = 0; i < all.length; i++) {
          var m = all[i], state = await shareState(localUser, g, m), value = state.value;
          if ((Number(await m.value()) || 0) <= 0) { empty.push(m.label); continue; }
          if (!state.need) { current.push(m.label); continue; }
          if (S.remaining(localUser, g, mName(m), m.game) <= 0) { blocked.push(m.label); continue; }
          var result = await S.submit(localUser, g, mName(m), value, m.game, categoryOf(localUser));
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
        if (done.length && host.onShared) host.onShared(g);
      }
      on('sc-shareall', shareAll);
    }
    on('sc-backup', async function () {
      if (!S.canBackup(localUser)) { status('Une sauvegarde par jour : reviens demain.', 'err'); return; }
      await S.backupUser(localUser, await host.compile());
      status('Scores sauvegardés dans le cloud (' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + '). Note ton identifiant pour restaurer sur un autre poste.', 'ok');
    });
    bindRestore();
  }

  async function render() {
    var S = root.Scoring;
    if (host.backupMount) host.backupMount.textContent = '';
    if (!S) { body.innerHTML = '<p>Les scores en ligne ne sont pas disponibles dans cette version.</p>'; return; }
    await S.ready();
    var localUser = activeUser;
    if (!localUser) { body.innerHTML = '<p class="sc-note">Choisis d\'abord un joueur.</p>'; return; }
    if (!S.state(localUser).exists) renderCreate(localUser);
    else await renderProfile(localUser);
  }

  /* Restauration seule, sans joueur sélectionné (nouveau poste) : formulaire affiché dans `element`. */
  function mountRestore(element, options) {
    host = options;
    ensureStyle();
    body = element;
    body.classList.add('sc-body');
    activeUser = '';
    body.innerHTML = restoreFormHtml('') + '<div class="sc-status" id="sc-status"></div>';
    bindToggles();
    var form = $('sc-restoreform');
    var toggle = body.querySelector('[data-toggle=sc-restoreform]');
    if (toggle) toggle.parentNode.remove();
    form.hidden = false;
    bindRestore();
  }

  /* Affiche le panneau dans `element`, pour le joueur courant de l'adaptateur. */
  function mount(element, options) {
    host = options;
    ensureStyle();
    body = element;
    body.classList.add('sc-body');
    activeUser = host.getLocalUser() || '';
    return render().catch(function (error) { body.innerHTML = '<p>' + esc(message(error)) + '</p>'; });
  }

  // ---------- classement dans la page du jeu ----------
  function publishedKey(localUser, group, metric) {
    return 'scoring:published:' + localUser + ':' + group + ':' + (metric.game || (root.Scoring && root.Scoring.game) || '') + ':' + mName(metric);
  }
  function publishedValue(localUser, group, metric) {
    try { var v = parseInt(root.localStorage.getItem(publishedKey(localUser, group, metric)), 10); return isNaN(v) ? null : v; }
    catch (e) { return null; }
  }
  // Pseudo et description sous lesquels le score a été publié : s'ils ont changé depuis, le score est à renvoyer.
  function identityOf(localUser) {
    var st = root.Scoring.state(localUser);
    return st.nickname + '\n' + (st.description || '');
  }
  function publishedIdentity(localUser, group, metric) {
    try { return root.localStorage.getItem(publishedKey(localUser, group, metric) + ':id'); } catch (e) { return null; }
  }
  function rememberPublished(localUser, group, metric, value) {
    var before = publishedValue(localUser, group, metric);
    if (before !== null && before > value) return;
    try {
      root.localStorage.setItem(publishedKey(localUser, group, metric), String(value));
      root.localStorage.setItem(publishedKey(localUser, group, metric) + ':id', identityOf(localUser));
    } catch (e) { /* stockage indisponible */ }
  }
  // Un score est à mettre à jour s'il est non nul et soit jamais publié, soit plus haut, soit publié sous un autre pseudo
  // ou une autre description. Rend { value à envoyer, need }.
  async function shareState(localUser, group, metric) {
    var value = Number(await metric.value()) || 0, known = publishedValue(localUser, group, metric);
    var need = value > 0 && (known === null || known < value || publishedIdentity(localUser, group, metric) !== identityOf(localUser));
    if (known !== null && known > value) value = known;
    return { value: value, need: need };
  }
  // Catégorie du joueur, envoyée avec chaque score (1 : collégien ou étranger, 2 : lycéen ou adulte)
  // et affichée en icône devant son pseudo dans les classements.
  var CATEGORY_ICONS = {
    1: { title: 'Collégien ou étranger', src: 'data:image/png;base64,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' },
    2: { title: 'Lycéen ou adulte', src: 'data:image/png;base64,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' }
  };
  var CATEGORY_KEY = 'scoring:category:';
  /* Catégorie choisie en rejoignant un premier groupe, sinon celle du jeu. */
  function categoryOf(localUser) {
    var own = host.category && host.category();
    if (CATEGORY_ICONS[own]) return own;
    var stored = 0;
    try { stored = parseInt(root.localStorage.getItem(CATEGORY_KEY + localUser), 10); } catch (e) { /* stockage indisponible */ }
    return CATEGORY_ICONS[stored] ? stored : 1; // profil sans catégorie : « collégien ou étranger », comme à la restauration
  }
  function categoryIcon(category, size) {
    var icon = CATEGORY_ICONS[category];
    return icon ? '<img src="' + icon.src + '" alt="' + esc(icon.title) + '" title="' + esc(icon.title) + '" width="' + (size || 22) + '" height="' + (size || 22) + '" ' +
      'style="vertical-align:middle;margin-right:4px"> ' : '';
  }
  function fmt(metric, value) { return metric.format ? metric.format(value) : String(value); }
  function rowHtml(rank, name, note, valueText, me, category) {
    return '<tr' + (me ? ' class="me"' : '') + '><td class="r">' + esc(rank) + '</td><td>' + categoryIcon(category) + esc(name) +
      (note ? ' <span class="muted">' + esc(note) + '</span>' : '') + (me ? ' <span class="muted">(toi)</span>' : '') + '</td>' +
      '<td class="v">' + esc(valueText) + '</td></tr>';
  }
  function rankTable(rowsHtml) {
    return '<table class="sc-rank"><thead><tr><th class="r">#</th><th>Joueur</th><th class="v">Score</th></tr></thead><tbody>' + rowsHtml + '</tbody></table>';
  }
  async function groupSection(S, localUser, st, group, metric, total, buttonClass) {
    var title = '<h4>' + esc(metric.label) + '</h4>', rows;
    try { rows = await S.leaderboard(localUser, group, mName(metric), metric.game); }
    catch (e) { return title + '<p class="muted">Classement indisponible : ' + esc(message(e)) + '</p>'; }
    // Un score de 0 ne s'affiche jamais.
    var all = rows;
    rows = rows.filter(function (r) { return Number(r.value) > 0; });
    var mine = all.filter(function (r) { return r.nickname === st.nickname && (r.description || '') === (st.description || ''); })[0];
    if (mine) rememberPublished(localUser, group, metric, mine.value);
    var published = publishedValue(localUser, group, metric), left = S.remaining(localUser, group, mName(metric), metric.game);
    var canShare = total > 0 && (published === null || total > published);
    if (!rows.length && !canShare) return '';
    return title + (rows.length
      ? rankTable(rows.map(function (r) {
        return rowHtml(r.rank, r.nickname, r.description ? '(' + r.description + ')' : '', fmt(metric, r.value), r === mine, r.category);
      }).join(''))
      : '') +
      (canShare
        ? '<p><button type="button" class="' + esc(buttonClass) + '" data-sc-share="' + esc(group) + '|' + esc(metric.id) + '"' + (left > 0 ? '' : ' disabled') + '>Partager mon nouveau score (' +
          esc(fmt(metric, total)) + ')</button></p><p class="muted" data-sc-msg="' + esc(group) + '|' + esc(metric.id) + '">' +
          (left > 0 ? 'Il te reste ' + left + ' envoi' + (left > 1 ? 's' : '') + ' aujourd\'hui.' : "Limite d'envois atteinte aujourd'hui : reviens demain.") + '</p>'
                : (published > 0 ? '<p class="muted">Ton score publié (' + esc(fmt(metric, published)) + ') est à jour.</p>' : ''));
  }

  async function renderRanking(element, options) {
    host = options;
    ensureStyle();
    var S = root.Scoring, localUser = (options.getLocalUser && options.getLocalUser()) || '';
    var buttonClass = options.buttonClass || 'btn primary', html = '', inGroup = false;
    element.innerHTML = '<p class="muted">Chargement du classement…</p>';
    if (S && localUser) {
      try {
        await S.ready();
        var st = S.state(localUser);
        if (st.exists && st.groups.length) {
          inGroup = true;
          var totals = {};
          for (var i = 0; i < options.metrics.length; i++) totals[options.metrics[i].id] = Number(await options.metrics[i].value()) || 0;
          for (var g = 0; g < st.groups.length; g++) {
            var sections = '';
            for (var m = 0; m < options.metrics.length; m++) {
              sections += await groupSection(S, localUser, st, st.groups[g], options.metrics[m], totals[options.metrics[m].id], buttonClass);
            }
            if (sections) html += '<h3>Groupe « ' + esc(st.groups[g]) + ' »</h3>' + sections;
          }
        }
      } catch (e) { html = '<p class="muted">Classement des groupes indisponible : ' + esc(message(e)) + '</p>'; }
    }
    var local = (options.local || []).map(function (l) {
      return { metric: l.metric, rows: l.rows.filter(function (r) { return Number(r.value) > 0; }) };
    });
    if (!options.local && !html && !inGroup) html = '<p class="muted">Rejoins un groupe dans ton profil pour voir son classement.</p>';
    if (options.local) html += '<h3>Classement local</h3>';
    if (options.local) html += local.some(function (l) { return l.rows.length; })
      ? local.map(function (l) {
        var metric = options.metrics.filter(function (x) { return x.id === l.metric; })[0] || { label: l.metric };
        if (!l.rows.length) return '';
        return '<h4>' + esc(metric.label) + '</h4>' + (l.rows.length
          ? rankTable(l.rows.map(function (r, i) { return rowHtml(i + 1, r.name, '', fmt(metric, r.value), r.me, r.category); }).join(''))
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
          var result = await S.submit(localUser, group, mName(metric), value, metric.game, categoryOf(localUser));
          if (result.code === 1) {
            button.disabled = false;
            if (message_) message_.textContent = 'Ce pseudo et cette description sont déjà pris dans ce groupe : change ta description dans ton profil.';
            return;
          }
          rememberPublished(localUser, group, metric, value);
          renderRanking(element, options);
        } catch (e) {
          button.disabled = false;
          if (message_) message_.textContent = message(e);
        }
      });
    });
  }

  root.ScoringUI = {
    categoryIcon: categoryIcon,
    mount: mount,
    mountRestore: mountRestore,
    renderRanking: renderRanking
  };
})(window);

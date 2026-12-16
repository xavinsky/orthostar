/* Joueur sélectionné, partagé par EduStar et ses jeux (sites voisins : même stockage local) : bloc « Joueur » des
 * pages de profil. Source lisible ; les jeux en embarquent une copie.
 *
 *   PlayerUI.configure({
 *     games: ['orthostar', 'verbstar'],   // préfixes de stockage des jeux : un joueur est créé dans chacun
 *     primaryClass, ghostClass, inputClass,   // classes des boutons et champs de la page (facultatif)
 *     onSelect: function (nom) {},        // le joueur sélectionné change (le jeu adopte ce joueur ; peut renvoyer une promesse)
 *     onEdit: function (nom) {},          // facultatif : « Modifier » descend par défaut au profil en ligne de la page
 *     onChange: function () {}            // la page se redessine
 *   });
 *   PlayerUI.selected()                   // nom du joueur sélectionné et connu, ou ''
 *   PlayerUI.select(nom)                  // mémorise la sélection (sans appeler onSelect)
 *   PlayerUI.render(element, { locked })  // dessine le bloc ; locked : partie en cours, pas de changement possible
 *   PlayerUI.renderOnline(element, host)  // section « profil en ligne et groupes » (ScoringUI.mount, host : voir scoring-ui.js)
 *
 * Stockage (le même que celui des jeux) : `<jeu>:players_list` (tableau de noms), `<jeu>:profile:<nom>` = { category },
 * `<jeu>:leaderboard:<nom>` = { name, category, totalStars } ; la sélection est `edustar:selected`. */
(function (root) {
  'use strict';
  var SELECTED_KEY = 'edustar:selected';
  var CATEGORIES = { 1: 'collégien ou étranger', 2: 'lycéen ou adulte' };
  var options = { games: [] };

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function read(key) { try { return JSON.parse(root.localStorage.getItem(key)); } catch (e) { return null; } }
  function write(key, value) { root.localStorage.setItem(key, JSON.stringify(value)); }
  function same(a, b) { return String(a).toLowerCase() === String(b).toLowerCase(); }

  /** Joueurs de tous les jeux, sans doublon (casse ignorée), dans l'ordre alphabétique. */
  function players() {
    var found = [];
    options.games.forEach(function (game) {
      var list = read(game + ':players_list');
      (Array.isArray(list) ? list : []).forEach(function (name) {
        if (typeof name === 'string' && name && !found.some(function (n) { return same(n, name); })) found.push(name);
      });
    });
    return found.sort(function (a, b) { return a.localeCompare(b, 'fr', { sensitivity: 'base' }); });
  }

  function categoryOf(name) {
    for (var i = 0; i < options.games.length; i++) {
      var profile = read(options.games[i] + ':profile:' + name);
      if (profile && CATEGORIES[profile.category]) return profile.category;
    }
    return null;
  }

  function selected() {
    var name = '';
    try { name = root.localStorage.getItem(SELECTED_KEY) || ''; } catch (e) { return ''; }
    return players().filter(function (n) { return n === name; })[0] || '';
  }
  function select(name) { try { root.localStorage.setItem(SELECTED_KEY, name); } catch (e) { /* stockage indisponible */ } }

  /** Crée le joueur dans tous les jeux, au format des jeux, et le sélectionne. */
  var DESCRIPTION_KEY = 'edustar:description:';
  function create(name, category, description) {
    if (!name) throw new Error('Indique un pseudo.');
    if (!CATEGORIES[category]) throw new Error('Choisis ta catégorie : collégien ou adulte.');
    if (players().some(function (n) { return same(n, name); })) throw new Error('Ce pseudo existe déjà sur ce navigateur.');
    options.games.forEach(function (game) {
      var list = read(game + ':players_list');
      list = Array.isArray(list) ? list : [];
      list.push(name);
      write(game + ':players_list', list);
      write(game + ':profile:' + name, { category: category });
      if (!root.localStorage.getItem(game + ':leaderboard:' + name)) write(game + ':leaderboard:' + name, { name: name, category: category, totalStars: 0 });
    });
    if (description) { try { root.localStorage.setItem(DESCRIPTION_KEY + name, description); } catch (e) { /* stockage indisponible */ } }
    select(name);
  }

  function descriptionOf(name) {
    try { return root.localStorage.getItem(DESCRIPTION_KEY + name) || ''; } catch (e) { return ''; }
  }

  function configure(next) { options = Object.assign({ games: [] }, next); }

  function button(label, cls, onClick) {
    var b = root.document.createElement('button');
    b.type = 'button'; b.className = cls || ''; b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  }
  async function pick(name) {
    select(name);
    if (options.onSelect) await options.onSelect(name);
    if (options.onChange) options.onChange();
  }

  /* « Modifier » : affiche le formulaire du profil en ligne de la page, où le pseudo et la description se modifient. */
  function editProfile(name) {
    if (options.onEdit) { options.onEdit(name); return; }
    var section = root.document.getElementById('pu-online');
    if (section) section.scrollIntoView();
    if (root.ScoringUI) root.ScoringUI.openEditor();
  }

  /** Section « profil en ligne et groupes » : le panneau de scores en ligne, affiché dans la page. */
  function renderOnline(element, host) {
    var doc = root.document;
    element.textContent = '';
    var section = doc.createElement('section');
    section.id = 'pu-online';
    var title = doc.createElement('h2');
    title.textContent = 'Mes groupes et mon profil en ligne';
    var inner = doc.createElement('div');
    section.append(title, inner);
    element.appendChild(section);
    if (root.ScoringUI) root.ScoringUI.mount(inner, host);
    else inner.textContent = 'Les scores en ligne ne sont pas disponibles dans cette version.';
  }

  function newPlayerForm(box) {
    var doc = root.document;
    var form = doc.createElement('form');
    form.style.cssText = 'margin:.5rem 0;display:grid;gap:.4rem;max-width:28rem;border:1px solid #888;border-radius:8px;padding:8px 12px;background:rgba(127,127,127,.08)';
    var icon = root.ScoringUI && root.ScoringUI.categoryIcon;
    form.innerHTML = '<label>Pseudo du joueur <input type="text" name="pu-nick" maxlength="20" autocomplete="off" placeholder="Mon pseudo" class="' + esc(options.inputClass || '') + '"></label>' +
      '<label>Description <input type="text" name="pu-desc" maxlength="40" autocomplete="off" placeholder="Facultative, visible dans les groupes" class="' + esc(options.inputClass || '') + '"></label>' +
      '<div style="display:flex;flex-wrap:wrap;gap:.2rem .8rem;align-items:center"><span>Je suis (obligatoire) :</span>' + Object.keys(CATEGORIES).map(function (c) {
        return '<label style="display:inline-flex;align-items:center;gap:.25rem"><input type="radio" name="pu-cat" value="' + c + '"> ' + (icon ? icon(Number(c)) : '') + esc(CATEGORIES[c]) + '</label>';
      }).join('') + '</div>' +
      '<div><button type="submit" class="' + esc(options.primaryClass || '') + '">Créer le joueur</button></div><p style="margin:0;color:#b3261e;font-weight:600"></p>';
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var chosen = form.querySelector('input[name="pu-cat"]:checked');
      try { create(form.elements['pu-nick'].value.trim(), chosen ? Number(chosen.value) : 0, form.elements['pu-desc'].value.trim()); }
      catch (error) { form.querySelector('p').textContent = error.message; return; }
      pick(selected());
    });
    box.appendChild(form);
    form.elements['pu-nick'].focus();
  }

  /** Bloc « Joueur » : joueur sélectionné (avec modification), choix d'un autre joueur, nouveau joueur. */
  function render(element, opts) {
    var doc = root.document, locked = !!(opts && opts.locked), current = selected(), all = players();
    element.textContent = '';
    var box = doc.createElement('section');
    box.className = 'pu-block';
    box.style.cssText = 'margin:.5rem 0 1rem';
    var head = doc.createElement('div');
    if (current) {
      var category = categoryOf(current), icons = root.ScoringUI && root.ScoringUI.categoryIcon;
      head.innerHTML = '<h2 style="margin:0">' + (icons ? icons(category) : '') + esc(current) + '</h2>' +
        '<div class="muted">' + (category ? esc(CATEGORIES[category]) : '') + '</div>';
      head.querySelector('h2').style.cssText = 'display:flex;align-items:center;gap:.25rem';
      var edit = button('Modifier mon pseudo et ma description', options.ghostClass, function () { editProfile(current); });
      edit.style.marginTop = '.4rem';
      head.appendChild(edit);
    } else {
      head.innerHTML = '<h2 style="margin:0">Choisis un joueur</h2>' +
        (all.length ? '' : '<p class="muted">Aucun joueur sur ce navigateur pour le moment : crée le premier.</p>');
    }
    box.appendChild(head);
    if (locked) {
      var note = doc.createElement('p');
      note.className = 'muted';
      note.textContent = 'Une partie est en cours : termine-la pour changer de joueur.';
      box.appendChild(note);
    } else {
      if (all.length > (current ? 1 : 0)) {
        var label = doc.createElement('div');
        label.className = 'muted';
        label.style.marginTop = '.6rem';
        label.textContent = current ? 'Changer de joueur' : 'Joueurs de ce navigateur';
        box.appendChild(label);
        var row = doc.createElement('div');
        row.style.cssText = 'display:flex;flex-wrap:wrap;gap:.4rem;margin:.3rem 0';
        all.forEach(function (name) {
          if (name === current) return;
          row.appendChild(button(name, options.ghostClass, function () { pick(name); }));
        });
        box.appendChild(row);
      }
      var formBox = doc.createElement('div');
      box.appendChild(button('Nouveau joueur', options.primaryClass, function () {
        if (formBox.firstChild) formBox.textContent = ''; else newPlayerForm(formBox);
      }));
      box.appendChild(formBox);
    }
    element.appendChild(box);
  }

  root.PlayerUI = { configure: configure, players: players, categoryOf: categoryOf, selected: selected, select: select, descriptionOf: descriptionOf, create: create, render: render, renderOnline: renderOnline };
})(typeof window !== 'undefined' ? window : globalThis);

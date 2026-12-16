/* Thème clair ou sombre : bouton tout à droite de la barre du haut. Le choix est gardé dans le navigateur (clé
 * `edustar:theme`, commune à EduStar et à ses jeux) ; sans choix, le thème du système s'applique et le suit. Ce fichier
 * est identique dans chaque site ; il se charge dans <head> pour appliquer le thème avant l'affichage. */
(function () {
  var KEY = 'edustar:theme', root = document.documentElement, dark = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  function stored() { try { var v = localStorage.getItem(KEY); return v === 'dark' || v === 'light' ? v : null; } catch (e) { return null; } }
  function system() { return dark && dark.matches ? 'dark' : 'light'; }
  function current() { return stored() || system(); }
  function apply(forced) {
    var theme = forced || current();
    root.setAttribute('data-theme', theme);
    var button = document.querySelector('.theme-toggle');
    if (button) {
      var label = theme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre';
      button.textContent = theme === 'dark' ? '☀' : '☾';
      button.title = label; button.setAttribute('aria-label', label);
    }
  }
  apply();
  if (dark && dark.addEventListener) dark.addEventListener('change', function () { if (!stored()) apply(); });
  window.addEventListener('storage', function (event) { if (event.key === KEY) apply(); });
  document.addEventListener('DOMContentLoaded', function () {
    var nav = document.querySelector('nav.nav');
    if (!nav || nav.querySelector('.theme-toggle')) return;
    var button = document.createElement('button');
    button.type = 'button'; button.className = 'theme-toggle';
    button.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(KEY, next); } catch (e) { /* stockage indisponible : le choix vaut pour cette page */ }
      apply(next);
    });
    nav.appendChild(button);
    apply();
  });
})();

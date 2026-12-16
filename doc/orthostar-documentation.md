# OrthoStar — Documentation fonctionnelle

Jeu de révision de l'orthographe française (lexique, conjugaison, grammaire) pour préparer la dictée du brevet. C'est une application web autonome : `index.html` et ses fichiers voisins, sans serveur. En ligne : https://tekio.org/orthostar/ (dépôt `xavinsky/orthostar`). Le jeu reprend le système de points, de risque/récompense et de progression par joueur de VerbStar, un jeu de révision des verbes anglais. Après chaque réponse, les explications renvoient aux règles du site `../prepa-dictee-brevet/` : page Conjugaison (`conjugaison.html`, à l'ancre du temps demandé ; `#temps-composes` pour un temps composé) et page Grammaire pour le reste.

---

## 1. Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | Page du jeu : barre de navigation, onglets « Jouer », « Profil », « Classement » et « Règles du jeu », icône et lien « Autres jeux » vers EduStar. |
| `jeux.js` | Fonctionnement du jeu : écrans, tirage, points, records, étoiles, profil, classement. |
| `conjugaison.js` | Moteur de conjugaison : tables des verbes, fabrication des questions et des pièges. |
| `lexique.tsv` | **Liste de référence du lexique**, à modifier dans un tableur ou un éditeur de texte (section 11). |
| `lexique-data.js` | Lexique chargé par le jeu, produit à partir de `lexique.tsv` par `outils/lexique_vers_js.py`. Ne pas modifier à la main. |
| `grammaire.js` | Règles de grammaire et fabrication des questions (section 12). |
| `style.css` | Style de la page : celui du site Prépa dictée, plus les éléments propres au jeu. |

---

## 2. Contenu pédagogique

### 2a. Rubriques

| Rubrique | Contenu | Type de question |
|---|---|---|
| **Lexique** | 2 009 mots : 59 écrits à la main (dont les pluriels particuliers et les mots à deux orthographes admises) et 1 950 mots tirés de Lexique 3.83, dont plus de 800 avec des fautes réellement commises relevées dans WiCoPaCo (section 10). Pièges : consonnes doubles, h, graphies savantes (ph, th, rh, ch, y), sons à plusieurs écritures ([s], [o], voyelles nasales, [é] / [è]), accents, lettres finales muettes, noms en -té / -tié / -ée, -amment / -emment, trait d'union, apostrophe. | Une définition, plusieurs orthographes : cocher **la ou les** bonnes. Certains mots acceptent deux orthographes (*clé / clef*, *événement / évènement*, *oignon / ognon*, *chariot / charriot*, *paie / paye*, *nénuphar / nénufar*) : il faut cocher les deux. Cocher seulement une partie des bonnes orthographes, sans erreur, est un résultat **neutre** (voir 6a). |
| **Grammaire** | 32 règles, 8 par niveau ; chaque phrase est fabriquée au tirage avec un vocabulaire pris au hasard (section 12). | Une seule bonne réponse. |
| **Conjugaison** | Questions fabriquées au moment du tirage : 69 verbes, 13 temps, 6 personnes (voir section 3). | Une seule bonne réponse. |

Chaque question de lexique et de grammaire comporte une explication et un lien vers la règle correspondante de la page Grammaire du site Prépa dictée.

### 2b. Niveaux de difficulté

Quatre niveaux, de 1 (facile) à 4 (expert), avec un code couleur : 1 vert, 2 bleu, 3 ambre, 4 rouge bordeaux.

| Niveau | Lexique (mots) | Grammaire (règles) | Conjugaison (temps) |
|---|---|---|---|
| 1 · facile | 511 | 8 | présent, impératif présent |
| 2 · moyen | 511 | 8 | imparfait, futur simple, passé composé |
| 3 · difficile | 503 | 8 | passé simple, conditionnel présent, plus-que-parfait |
| 4 · expert | 484 | 8 | passé antérieur, futur antérieur, conditionnel passé, subjonctif présent, subjonctif passé |

En lexique et en grammaire, le niveau mesure la difficulté de la question. En conjugaison, il correspond aux temps : de ceux de l'école primaire aux temps de 4e et de 3e du programme de français du cycle 4 (BO n° 10 du 5 mars 2026).

---

## 3. Conjugaison

### 3a. Verbes

69 verbes, choisis pour couvrir chaque famille de conjugaison :

| Groupe | Familles (verbes) |
|---|---|
| Auxiliaires | être, avoir |
| 1er groupe | régulier (chanter, aimer) · -cer (placer, commencer) · -ger (manger, nager) · e → è (lever, mener) · é → è (céder, espérer) · consonne doublée (appeler, jeter) · è sans doubler (acheter, geler) · -oyer (employer, nettoyer) · -uyer (essuyer) · -ayer (payer) · envoyer · -ier (étudier, crier) |
| aller | aller |
| 2e groupe | finir, choisir, grandir |
| 3e groupe en -ir | venir, tenir · partir, dormir, sentir · courir · mourir · ouvrir, offrir, cueillir |
| 3e groupe en -oir | recevoir, apercevoir · voir · devoir · pouvoir · vouloir · savoir |
| 3e groupe en -re | rendre, répondre, attendre · prendre, apprendre, comprendre · mettre, promettre · peindre, éteindre, craindre, plaindre, joindre · résoudre · suivre · vivre · lire · dire · écrire · croire · boire · connaître · rire · conclure · faire |

### 3b. Moteur de conjugaison

- Les formes sont calculées par famille. Pour le 1er groupe, à partir de règles : cédille, e après g, e → è, é → è, consonne doublée, y → i. Pour les autres verbes, à partir d'une description explicite : présent, radical du passé simple et son type (-a, -i, -u, -in), radical du futur, radicaux du subjonctif, participe passé.
- **Temps composés** : auxiliaire au temps voulu suivi du participe passé. Avec *être* (aller, venir, partir, mourir), le participe s'accorde avec le sujet. Avec je, tu, nous et vous, le genre n'est pas précisé : les deux accords sont comptés justes.
- **Variantes admises** : une forme peut avoir plusieurs orthographes acceptées (*il paie / il paye*, *je céderai / je cèderai*, *il connaît / il connait*, *je peux / je puis*). Une variante admise n'est jamais proposée comme piège.
- **Impératif** : seulement aux 2e personne du singulier, 1re et 2e du pluriel. *Pouvoir* et *devoir* n'ont pas d'impératif dans le jeu.

### 3c. Forme des questions

- **Énoncé** : un début de phrase qui met sur la voie du temps, le sujet, un trou, puis le verbe à l'infinitif, par exemple `Si c'était possible, il ___ (verbe : prendre)`.
  - Les débuts de phrase (`CUES` dans `conjugaison.js`) sont tirés au hasard parmi deux ou trois par temps et vont avec n'importe quel verbe et n'importe quelle personne. Chacun est choisi pour qu'aucun piège tiré d'un temps voisin ne donne aussi une phrase correcte : « Maintenant » (présent ; pas « tous les jours », qui irait aussi à l'imparfait), « Chaque soir » (imparfait ; pas « autrefois », qui irait aussi au passé simple), « Si c'est possible » ou « Quand ce sera l'heure » (futur ; pas « demain », qui irait aussi au conditionnel), « Si c'était possible » (conditionnel présent), « Soudain » (passé simple), « Hier » (passé composé), « Tout le monde était fatigué : la veille » (plus-que-parfait), « Dès que … ___, tout changea. » (passé antérieur), « D'ici ce soir » (futur antérieur), « Si j'avais su » (conditionnel passé), « Il faut que » (subjonctif présent), « Il est dommage que » (subjonctif passé). L'impératif n'en a pas.
  - L'explication rappelle ce que le début de phrase indique (« Indice : « si » + imparfait → conditionnel présent… »).
  - Le sujet est je, tu, il ou elle, nous, vous, ils ou elles ; le genre de la 3e personne est tiré au hasard.
  - Au subjonctif, le sujet est précédé de « que » ou « qu' » (« Il faut qu'il »). À l'impératif, le pronom est entre parenthèses : (tu), (nous), (vous).
  - « je » s'affiche « je / j' » quand une réponse commence par une voyelle ; une fois la réponse donnée, l'énoncé affiche la bonne forme (« que j'aie connu »).
  - Les débuts de phrase qui supposent une action terminée à une échéance (« Il faut que … avant ce soir », « D'ici ce soir », « Dans une heure », « Demain à cette heure-ci ») ne sont pas tirés pour les verbes d'état (être, avoir, connaître, savoir, pouvoir, vouloir, devoir, croire, craindre, aimer, vivre, sentir), qui gardent « Il est dommage que », « Il est possible que », « D'ici là ».
- **Réponses** : uniquement la forme verbale, une bonne et trois pièges.
- **Étiquettes** au-dessus de l'énoncé : rubrique, niveau, puis le **temps**, en petites capitales sur sa couleur (voir 3f).

### 3d. Enchaînement

- **Les personnes s'enchaînent dans l'ordre** : je, tu, il/elle, nous, vous, ils/elles, puis de nouveau je.
- **Les temps passent à tour de rôle** : tous les temps des niveaux cochés, dans un ordre mélangé, quel que soit le score. Un temps ne revient pas deux fois de suite. Un temps impossible pour la personne en cours est sauté : par exemple l'impératif avec je, il ou ils.
- **Le verbe change à chaque question.** Il est tiré parmi les verbes du temps choisi, avec la pondération décrite en 6b.

### 3e. Pièges

Aux temps simples, les candidats sont notés, puis les trois mieux notés sont retenus, au hasard à égalité :

1. **Formes qui se prononcent comme la bonne réponse**, en priorité : *finis / finit / finissent*, *chantai / chantais*, *aurai / aurais*. La proximité de prononciation est estimée par une clé simplifiée qui ignore les accents et les terminaisons muettes.
2. **Confusions de temps** pour la même personne :
   - présent et subjonctif ;
   - imparfait et passé simple ;
   - futur et conditionnel ;
   - plus-que-parfait et passé antérieur ;
   - futur antérieur et conditionnel passé ;
   - impératif et présent.
3. **Fautes typiques de la famille du verbe** : cédille ou e après g oubliés, consonne doublée ou non, accent oublié ou mal orienté, y ou i, s / t / d finaux échangés.
4. **Formes régularisées** : futur construit sur l'infinitif (*je voirai*), passé simple sur le modèle du 1er groupe ou avec la mauvaise voyelle (*il prena*, *il courit*), subjonctif construit sur le radical de l'imparfait (*qu'il faise*).
5. **Temps composés** : les pièges sont croisés (voir plus bas).

**Pièges croisés des temps composés.** Une réponse composée a deux parties, l'auxiliaire et le participe. Si chaque piège ne se trompait que sur une partie (*aurai été / serai été / aurais été / aura été*), la bonne réponse serait celle qui partage le plus avec les autres : l'auxiliaire juste reviendrait trois fois sur quatre, et on la trouverait sans connaître le verbe. Les quatre réponses croisent donc deux choix, chacun juste dans deux réponses sur quatre :
- **le plus souvent (deux fois sur trois), le même auxiliaire partout** : auxiliaire au bon temps et à la bonne personne ou non, croisé avec un participe bien ou mal écrit (*aviez mangé / aviez mangait / … / …*, *serai parti / serai partit / serais parti / serais partit*) ;
- **de temps en temps, avoir et être** : bon auxiliaire ou l'autre, croisé avec le participe ou avec le temps de l'auxiliaire (*auront été / seront été / auraient été / seraient été*, *serions allés / serions allé / aurions allés / aurions allé*).

Les erreurs croisées : auxiliaire à un temps qu'on confond (*aurai / aurais*) ou à une autre personne qui se prononce pareil (*as / a*) ; mauvais auxiliaire (*il a parti*, *il est pris*) ; participe mal écrit (*il a prit*, *a chanter*, *a chantez*, *a chantait*) ; mauvais accord (*elles sont parti*, *ils ont prises*). Quand aucun croisement n'est possible, les pièges sont notés comme aux temps simples.

Un piège n'est jamais une orthographe acceptée pour la question posée.

### 3f. Couleurs des temps

- **La teinte suit la place du temps sur la ligne du temps**, dans l'ordre de l'arc-en-ciel : passé vers le violet, présent vert, futur vers l'orange.
- **La clarté suit le niveau** : très clair au niveau 1, foncé au niveau 4. Le texte de l'étiquette est foncé aux niveaux 1 et 2, blanc aux niveaux 3 et 4.

| Niveau | Temps · couleur |
|---|---|
| 1 | présent · vert ; impératif présent · vert-jaune |
| 2 | imparfait · bleu ; passé composé · cyan ; futur simple · orange |
| 3 | plus-que-parfait · violet ; passé simple · indigo ; conditionnel présent · jaune doré |
| 4 | passé antérieur · violet profond ; subjonctif passé · bleu nuit ; subjonctif présent · vert sapin ; conditionnel passé · brun doré ; futur antérieur · orange brûlé |

### 3g. Après la réponse

Que la réponse soit juste ou fausse, le jeu affiche :
- **l'explication**, une liste de phrases courtes fabriquée par `conjugaison.js` (`explainConj`) à partir de la forme attendue :
  - le **groupe du verbe** et ce qui le définit (infinitif en -er ; -ir avec -iss- ; tous les autres pour le 3e groupe, aller compris) ;
  - la **formation du temps** : radical utilisé (radical de « nous » pour l'imparfait, de « ils » pour le subjonctif, radical du futur…) et série des terminaisons ;
  - la **terminaison de la personne demandée** : pourquoi un s, un t, un x, un d ou rien (je chante sans s mais je finis avec s, il prend avec d, il chantera sans t, je chanterai / je chanterais avec l'astuce de « nous », impératif sans s au 1er groupe, -âmes / -îmes / -ûmes avec accent circonflexe, double i de nous étudiions, exceptions sommes, êtes, dites, faites, ont, sont, font, vont…) ;
  - pour un temps composé : auxiliaire et son temps, terminaison du participe passé (-é, -i, -u, ou consonne qu'on entend au féminin : pris → prise, écrit → écrite ; dû) et règle d'accord avec être ou avoir ;
  - si le piège de l'autre auxiliaire fait partie des réponses proposées, il est expliqué. Pour un verbe avec avoir qui accepte un complément d'objet direct, la forme avec être existe, mais c'est la voix passive : « tu étais tenu » (par quelqu'un, ou « être tenu de ») n'est pas le plus-que-parfait de tenir. Pour les autres verbes, la forme avec l'autre auxiliaire n'existe pas (« j'ai parti », « nous serons dormi ») ;
  - les **pièges du radical** présents dans la forme : cédille, e après g, è ou é selon la syllabe muette, consonne doublée ou non (appeler, jeter, acheter), y ou i, deux r du futur, deux n, -gn- et absence de d des verbes en -indre, î de connaître ;
  - les variantes admises s'il y en a, et les deux accords possibles avec être quand le sujet est je, tu, nous ou vous ;
  - pour les auxiliaires et le 3e groupe, la règle de la famille du verbe (« À retenir »).
  - Les exemples reprennent le sujet de la question (elle, elles).
- **le tableau de conjugaison complet du verbe**, 13 cartes aux couleurs des temps.
  - Chaque temps simple est placé à côté de son temps composé : présent / passé composé, imparfait / plus-que-parfait, passé simple / passé antérieur, futur / futur antérieur, conditionnel présent / passé, subjonctif présent / passé ; l'impératif vient en dernier.
  - La carte du temps demandé a une bordure épaisse de sa couleur, et la ligne de la personne demandée est encadrée.

---

## 4. Écran 1 — Qui joue ?

- **Nom du joueur**, à taper ou à choisir parmi les joueurs déjà connus sur ce navigateur (boutons).
- **Catégorie**, à choisir pour un nouveau joueur ; un joueur connu retrouve la sienne automatiquement :

  | Catégorie | Handicap |
  |---|---|
  | Collégien ou étranger | aucun |
  | Lycéen ou adulte | −1 étoile (voir section 5) |

- Le bouton **Continuer** reste grisé tant qu'aucune catégorie n'est choisie.
- Boutons « Voir mon profil » et « Voir le classement », qui ouvrent les onglets correspondants.

## 5. Écran 2 — Réglages de la partie

On ne change pas de joueur depuis l'onglet Jouer : c'est le bouton « Changer de joueur » de l'onglet **Profil**, qui ramène à l'écran 1 (« Qui joue ? ») dans l'onglet Jouer.

### Exercice conseillé
- En haut de l'écran, un encadré montre l'exercice qui sera joué (étiquettes de rubrique, carrés de niveaux, étoiles visées et facteur), avec le bouton **Commencer** et le bouton **🎲 Tirer un exo**.
- À chaque arrivée sur l'écran, un exercice conseillé est **déjà tiré au sort** ; « Tirer un exo » en tire un autre.
- Le tirage prend une rubrique au hasard parmi Lexique, Conjugaison, Grammaire et Toutes les rubriques, puis une ligne de score au hasard parmi les **prochaines étapes** de cette rubrique :
  - un niveau seul est toujours ouvert ;
  - « Tous les niveaux » s'ouvre quand les quatre niveaux ont chacun au moins une étoile ;
  - chaque ligne ouverte qui n'a pas le maximum d'étoiles est proposée avec une étoile de plus que son meilleur résultat.
- Si la rubrique tirée n'a plus d'étape, une autre est tirée. Si plus aucune ligne n'en a, l'encadré félicite le joueur et l'invite à choisir un exercice.
- L'encadré s'intitule « 🎲 Exercice conseillé » pour un tirage, « Ta sélection » dès qu'on modifie un réglage à la main.
- Les règles du jeu en donnent un exemple (« Le prochain exercice conseillé »).

### Automatique ou choisir un exercice
En haut de l'écran de jeu, un sélecteur propose **Automatique** (l'encadré de l'exercice conseillé, avec le bouton 🎲 pour en tirer un autre et le bouton « ＋ ★ Plus difficile » pour ajouter une étoile à la proposition) ou **Choisir un exercice** (la rubrique, les niveaux et le facteur de risque décrits ci-dessous). On arrive en mode automatique ; VerbStar fonctionne de la même façon.

### Rubriques
- Choix unique parmi quatre cases : Lexique, Conjugaison, Grammaire, ou **Toutes les rubriques**. On ne peut pas en combiner deux. Aucune n'est choisie à l'ouverture.
- Chaque case affiche son nombre de questions, ou « 69 verbes · 13 temps » pour la conjugaison.

### Niveaux de difficulté
- Sélections possibles : **un seul niveau** ou **tous les niveaux** (case « Tous les niveaux »). Le niveau 1 est coché à l'ouverture.
- Un clic sur un niveau ne coche que lui ; un clic sur « Tous les niveaux » coche les quatre.
- Les lignes de score d'anciennes sélections de deux ou trois niveaux sont supprimées au chargement du joueur.
- Quand seule la conjugaison est cochée, chaque case de niveau affiche ses temps.

### Facteur de risque
- Une ligne d'état rappelle la sélection (étiquettes de rubriques, carrés de niveaux) et l'une des trois mentions : le meilleur niveau d'étoiles obtenu, « Pas encore de victoire — meilleur score : X pts », ou « Aucune partie jouée avec cette sélection ».
- Les niveaux de risque proposés dépendent de la catégorie :

  | Facteur | Bonne / mauvaise réponse | Questions | Collégien ou étranger | Lycéen ou adulte |
  |---|---|---|---|---|
  | ×10 | +32 / −3 | 40 | ★ | non proposé |
  | ×1 | +10 / −10 | 40 | ★★ | ★ |
  | ×0,5 | +7 / −14 | 80 | ★★★ | ★★ |
  | ×0,3 | +5 / −18 | 160 | ★★★★ | ★★★ |
  | ×0,1 | +3 / −32 | 240 | ★★★★★ | ★★★★ |

- **Calcul des points** : `gain = round(10 × √facteur)`, `perte = round(10 / √facteur)`.
- Les étoiles s'affichent sur le maximum de la catégorie : 5 pour un collégien ou étranger, 4 pour un lycéen ou adulte.
- **Présélection** : le jeu propose le niveau d'étoiles juste au-dessus du meilleur résultat obtenu sur la sélection, ou le premier niveau accessible s'il n'y en a pas. Le joueur peut en choisir un autre.
- Un aperçu affiche les points d'une bonne et d'une mauvaise réponse.

Le bouton **Commencer** (dans l'encadré du haut) reste grisé tant qu'aucune rubrique ou aucun niveau n'est choisi.

---

## 6. Partie

### 6a. Déroulement
- Le score part de 0. **Victoire à 100 points**, **défaite à −30 points**.
- La partie compte 40 questions, multipliées par le multiplicateur du niveau de risque.
- **Affichage**, de haut en bas, pour que la question et les réponses tiennent en haut de l'écran d'un téléphone sans défilement :
  - la carte de la question, avec une bande en haut à la couleur de son niveau, ses réponses, puis après la réponse le bouton **Continuer** et l'explication : si la réponse est juste, **Continuer** vient juste sous « Bien joué », avant l'explication, pour enchaîner sans défiler sur téléphone ; sinon il vient après l'explication ;
  - sous la carte : le score, le bouton **Terminer**, une jauge entre défaite et victoire, la raison du tirage et le nombre de questions restantes ;
  - en conjugaison, après la réponse, le tableau complet du verbe en dernier.
- **Lexique** : on coche une ou plusieurs réponses, puis on valide. **Conjugaison et grammaire** : un clic sur une réponse suffit.
- **Clavier** : les touches 1 à 4 choisissent une réponse, Entrée valide ou passe à la question suivante.
- **Après la réponse** : bonnes et mauvaises réponses en couleur, points gagnés ou perdus, explication, lien « Voir la règle ».
- **Résultat neutre** (lexique) : si le joueur coche une partie seulement des orthographes admises, sans aucune erreur, la réponse ne compte ni comme une réussite ni comme une erreur. Le jeu affiche « Attention : il existait d'autres orthographes possibles », montre les orthographes oubliées en pointillés verts, et le score reste inchangé (±0). Cette réponse n'entre ni dans les statistiques de la question ni dans le taux de réussite. Le bouton **Continuer** est placé au-dessus du tableau de conjugaison.
- Le bouton **Terminer** arrête la partie à tout moment.

### 6b. Tirage des questions
- **Choix du niveau** pour le lexique et la grammaire :
  - sous 21 points, le niveau le plus facile coché ;
  - au-dessus de 79 points, le plus difficile ;
  - entre les deux, rotation régulière du plus facile au plus difficile.
  - En conjugaison, ce palier ne s'applique pas : les temps tournent comme décrit en 3d.
- **Pas de répétition** : une question ne revient pas dans la même partie, sauf si toute la sélection est épuisée. En conjugaison, une question est un couple verbe + temps. En grammaire, une question est une règle : elle peut revenir dans la partie, avec une autre phrase, mais jamais deux fois de suite.
- **Toutes les rubriques** : le jeu tire d'abord une rubrique au hasard, à égalité, parmi celles qui ont des questions possibles, puis une question dans cette rubrique. Sans cela, le lexique, beaucoup plus nombreux, éclipserait la grammaire.
- **Pondération** : parmi les questions possibles, celles que le joueur a ratées récemment ou n'a pas vues depuis longtemps sortent plus souvent.
  - Poids = `1 + 3 × (erreurs parmi les 10 dernières tentatives) + min(30, jours depuis la dernière tentative)`.
  - Une question jamais tentée a le poids 31, multiplié par sa priorité. En lexique, la priorité vaut 2 pour un mot à fautes réelles, 0,5 pour un mot qui n'a que des pièges faibles, 1 sinon. Dès que le joueur a tenté la question, seul son historique compte.

### 6c. Fin de partie
- La partie s'arrête sur une victoire, une défaite, la limite de questions atteinte, ou le bouton « Terminer ».
- **Écran de résultat** :
  - le statut, le score et le pourcentage de réussite ;
  - les étoiles gagnées s'il y en a ;
  - la réussite par niveau ;
  - la liste « À revoir en priorité » : les questions ratées, avec la bonne réponse et le temps pour la conjugaison.
- **Boutons** : **Nouvelle partie**, qui ouvre les réglages ; après un arrêt par « Terminer », **Reprendre où j'en étais** en plus. Le profil et le classement s'ouvrent par le menu.

### 6d. Challenge total
- Proposé sur l'écran des réglages, sous l'exercice conseillé, avec le record du joueur et le bouton **Lancer le challenge**.
- **120 questions** : 10 par rubrique et par niveau (3 rubriques × 4 niveaux × 10). Pour la catégorie « Lycéen ou adulte », la répartition par rubrique est 4, 8, 12 et 16 questions aux niveaux 1 à 4 (`challengeCells`) : toujours 120 questions, mais plus de difficiles. Elles viennent par **séries de 6 questions d'un même niveau** : niveau 1, 2, 3, 4, puis un nouveau tour, soit 5 tours de 24 questions. Chaque série compte 2 questions de chaque rubrique, dans un ordre mélangé. Dans chaque case (rubrique + niveau), la question est tirée comme dans une partie normale (pondération, pas de répétition, personnes et temps qui tournent en conjugaison).
- **Répartition des types** : dans chaque rubrique et chaque niveau, les types de questions sont répartis de façon homogène, à une question près : catégories du lexique (usage, doubles), règles de grammaire, temps de conjugaison du niveau. Le plan fixe le type de chaque case (`challengeTypes`, `balancedTypes`) ; en conjugaison, si le temps imposé n'existe pas à la personne en cours (impératif), la personne change.
- **Points** : une bonne réponse rapporte son niveau (1 à 4 points), soit **300 points** au maximum. Une erreur ne retire rien. Handicap « Lycéen ou adulte » : une bonne réponse rapporte son niveau moins 1 point, au minimum 1 (1, 1, 2, 3 points), soit **252 points** au maximum avec la répartition ci-dessus. Le plan et le gain suivent la catégorie du joueur au lancement ; le record garde le handicap de la partie.
- **Fin** : à la **3e erreur**, après la 120e question, ou par **Terminer**. Un résultat neutre (lexique) ne compte ni comme un point ni comme une erreur.
- **Affichage** : le score, la jauge de progression (question n / 120), les erreurs restantes (● disponible, ✗ utilisée) et la valeur d'une bonne réponse au niveau en cours.
- **Résultat** : le score, la question atteinte, « Nouveau record ! » ou le record à battre, puis la réussite par niveau et les questions à revoir, comme une partie normale.
- **Record** : le meilleur score de chaque joueur est gardé, avec le nombre de questions jouées et si le challenge a été terminé. Il ne donne pas d'étoiles et ne compte pas dans les lignes de score.

---

## 7. Records, étoiles, profil, classement

### Lignes de score
- Une **ligne de score** (ou combinaison) correspond à une rubrique (ou toutes) et un niveau ou tous les niveaux : 4 × 5 = **20 lignes**. Chacune a ses propres étoiles.
- Le facteur de risque ne crée pas de ligne : il ne fait que fixer les étoiles d'une victoire sur la ligne jouée. Pour gagner plus d'étoiles, on améliore une ligne avec un risque plus élevé, ou on en ouvre une autre en changeant de rubrique ou de niveaux.
- Les règles du jeu (onglet « Règles du jeu », « Comment gagner de nouvelles étoiles ») l'expliquent avec des exemples.
- Les records d'anciennes combinaisons de deux rubriques restent affichés dans le profil et comptent dans le total.
- Le jeu garde le meilleur résultat de chaque ligne :
  - une victoire bat toujours un résultat sans victoire ;
  - entre deux victoires, le facteur le plus petit l'emporte ;
  - sans victoire, le score le plus élevé l'emporte.
- Une victoire ne compte pour les étoiles qu'à partir de 100 points.
- Le record garde le handicap de la catégorie qu'avait le joueur au moment de la partie.

### Étoiles
- Étoiles du niveau de risque : 1★ pour ×10, puis 2★ pour ×1 ou moins, 3★ pour ×0,5 ou moins, 4★ pour ×0,3 ou moins, 5★ pour ×0,1.
- Étoiles gagnées = étoiles du niveau de risque − handicap de la catégorie.

### Profil
- Onglet **Profil** de la barre de navigation, avec le sous-onglet **Classement**. Une fois le joueur choisi, l'onglet porte son nom : « Profil Xavier ». Il s'affiche à côté de l'écran de jeu sans le remplacer : une partie en cours reste intacte et le bouton « Reprendre la partie » y ramène.
- Sans joueur choisi, l'onglet propose d'en choisir un.
- Le nom, la catégorie et le **total d'étoiles**.
- Le record du **challenge total**, s'il y en a un.
- La liste des lignes de score jouées : étiquettes de rubriques, carrés de niveaux, facteur, étoiles ou meilleur score.
- Une ligne **sans étoile** peut être supprimée ; une ligne étoilée est protégée.
- Un bouton réinitialise les statistiques par question, avec confirmation. Les étoiles et les records sont conservés.

### Mois et exercices modifiés
- **Mois** : le challenge total et les classements en ligne sont mensuels. Le mois courant (`currentMonth`, date locale) donne la clé du challenge (`challenge:<nom>:<AAAA-MM>`) et les métriques en ligne `stars:<AAAA-MM>` et `challenge:<AAAA-MM>`. Au changement de mois, le record du challenge repart de zéro et les classements en ligne sont ceux du nouveau mois ; les étoiles locales sont conservées et sont à republier (« Partager mon nouveau score »). La première publication est `FIRST_RELEASE_MONTH` (2026-12) : base des lignes sans révision, à ne jamais changer.
- **Exercices modifiés** : un exercice est une rubrique à un niveau (`lexique:3`). `REVISIONS` (dans `jeux.js`) liste ceux qu'une version mensuelle a modifiés, avec le mois de cette version. Chaque ligne de score garde la révision de sa sélection à son obtention (`rev`, la plus récente de ses exercices : une sélection « toutes les rubriques » ou « tous les niveaux » dépend de chacun). Si l'un des exercices a une révision plus récente, la ligne est supprimée au chargement et le profil l'indique. Dans la sauvegarde, la clé est `<ligne>@<révision>` : restaurer une ancienne sauvegarde ne redonne pas les étoiles d'un exercice modifié.
- **Rythme des versions** : une grosse version par mois, où les classements repartent de zéro et où les exercices modifiés remettent leurs étoiles à zéro ; entre deux, seulement des correctifs, qui n'affectent jamais les étoiles.
- **À faire pour la version mensuelle** : pour chaque exercice dont le contenu change (questions du lexique d'un niveau, règle de grammaire, verbes ou temps d'un niveau), ajouter ou mettre à jour `REVISIONS['<rubrique>:<niveau>'] = 'AAAA-MM'` avec le mois de la version. **Pour un correctif** (faute dans une question, explication, bogue) : ne rien écrire dans `REVISIONS`, même si le fichier de questions change.

### Classement
- Onglet de la barre de navigation, après « Profil ». Même affichage que dans VerbStar (panneau commun `scoring-ui.js`) : classements des groupes liés, puis classement local.
- Tous les joueurs de ce navigateur, rangés par total d'étoiles, avec leur catégorie. Le joueur en cours est mis en évidence.
- Dessous, le classement du **challenge total** : les joueurs qui ont un record, rangés par meilleur score.
- Le classement n'est pas partagé entre ordinateurs ou navigateurs.

---

## 8. Stockage des données

- Toutes les données restent dans le navigateur, en `localStorage`, sous le préfixe `orthostar:`. Rien n'est envoyé à un serveur.

  | Clé | Contenu |
  |---|---|
  | `players_list` | Joueurs connus. |
  | `profile:<nom>` | Catégorie du joueur. |
  | `stats:<nom>` | 10 dernières tentatives par question (juste ou faux, date). |
  | `records:<nom>` | Meilleur résultat par ligne de score. |
  | `challenge:<nom>:<AAAA-MM>` | Meilleur challenge total du mois : points, questions jouées, terminé ou non, date (un record sans mois, ancien, vaut pour le mois de publication). |
  | `leaderboard:<nom>` | Nom, catégorie, total d'étoiles, record du challenge du mois courant (et son mois). |
  | `reset:<nom>` | Lignes de score remises à zéro ce mois-ci parce qu'un exercice a été modifié (affiché dans le profil). |

- Si `localStorage` n'est pas disponible, un stockage en mémoire prend le relais : le jeu reste jouable, sans conservation après rechargement.

---

## 9. Habillage

- Style du site Prépa dictée : palette bleue, coins carrés sur les cadres, ombres prononcées, titres en Palatino, texte en Georgia, mise en page compacte, mode sombre.
- **Téléphone** (largeur de 600 px ou moins) :
  - les cases de réglage passent sur deux colonnes, les niveaux de risque sur trois ;
  - les réponses forment une grille de deux, avec de grandes zones à toucher ;
  - le tableau de conjugaison passe sur deux colonnes ;
  - les numéros de touche 1 à 4 sont masqués, sur petit écran comme sur écran tactile.
- Onglets : **Jouer** (le jeu seul), **Profil**, **Classement**, **Règles du jeu** (toutes les explications). Les écrans de jeu ne contiennent que les textes nécessaires à l'action. Le clavier ne pilote la partie que lorsque l'onglet Jouer est affiché. L'icône de la barre (manchot d'EduStar, 36 px, comme les menus des sites de tekio.org) et « Autres jeux » ramènent à EduStar pour choisir un autre jeu.
- Codes couleur :
  - **rubriques** : bleu canard ;
  - **niveaux** : vert, bleu, ambre, rouge bordeaux ;
  - **catégories de joueur** : bleu ;
  - **temps de conjugaison** : voir 3f.

---

## 10. Fabrication de la liste du lexique

La liste combine deux sources :
- **Lexique 3.83** (New, Pallier et al., [www.lexique.org](http://www.lexique.org)) : une base d'environ 140 000 mots avec leur prononciation et leur fréquence dans des livres et des sous-titres de films. Licence **CC BY-SA 4.0**.
- **WiCoPaCo** (A. Max et G. Wisniewski, [LREC 2010](https://aclanthology.org/L10-1571/)) : les corrections faites dans l'historique de Wikipédia en français (408 816 modifications, dont 72 493 fautes d'orthographe sur des mots qui n'existent pas). Licence **GNU FDL**. Le site d'origine n'est plus public ; les fichiers ont été récupérés le 8 novembre 2026 depuis l'archive Internet (web.archive.org).

`lexique-data.js` est diffusé sous licence CC BY-SA 4.0. Les deux sources sont citées dans l'onglet Règles du jeu et sur la page Sources du site Prépa dictée.

| Élément | Emplacement |
|---|---|
| Base téléchargée | `donnees/lexique383/` (`Lexique383.tsv`, manuel, licence) |
| Corpus de fautes | `donnees/wicopaco/` (`spelling_error-v3.xml`, `wrhc-fr_070101-sch1-v2.xml.gz`, page d'accueil archivée avec la licence) |
| Statistiques de fautes | `outils/wicopaco_stats.py` → `donnees/wicopaco_stats.tsv` |
| Clé de prononciation | `outils/phonetique.py` |
| Pièges équilibrés | `outils/equilibre.py` |
| Sélection et pièges | `outils/lexique_pieges.py` → `donnees/lexique_candidats.tsv` |
| Définitions | `donnees/definitions_1.json` à `definitions_6.json` |
| Propositions de nouveaux mots | `outils/lexique_construire.py` → `donnees/lexique_propositions.tsv` |

**Fautes réelles** (`wicopaco_stats.py`, `phonetique.py`) :
- Sont gardées les corrections étiquetées « non_word_error » (le mot fautif n'existe pas) qui portent sur un seul mot. Le mot corrigé est rattaché à son lemme dans Lexique.
- Les mots à majuscule initiale sont ignorés : la correction porte souvent sur l'accent d'une capitale (*Eglise* → *Église*).
- Une faute devient un piège si :
  - elle **se prononce comme le mot juste**, d'après une clé de prononciation approximative (*notament*, *parmis*, *déja*, *occurence*) ;
  - elle revient au moins deux fois, et au moins une fois pour 100 occurrences par million de fréquence du mot ;
  - ce n'est pas une faute de frappe : lettres interverties, lettre triplée, voyelle doublée, lettre doublée en début ou en fin de mot.
- Ces fautes réelles sont les pièges prioritaires (règle « reel »). Le taux de fautes réelles du mot (fautes rapportées à sa fréquence) compte dans sa difficulté.

**Sélection** (`lexique_pieges.py`) :
- Lemmes de Lexique de 4 lettres ou plus : noms, adjectifs, adverbes, verbes, prépositions, conjonctions. Fréquence moyenne livres et films d'au moins 3 occurrences par million, ou d'au moins 1 pour un mot qui a des fautes réelles.
- D'abord tous les mots qui ont des fautes réelles, puis les plus fréquents, jusqu'à 2 000 mots.
- Les mots déjà présents dans `lexique.tsv` sont exclus des propositions (section 11).

**Fabrication des pièges** : des règles de réécriture produisent des fausses orthographes plausibles :
- consonne doublée ou non ;
- son [s] (s, ss, c, ç, sc, -tion / -ssion / -cion) ;
- ph, th, rh, ch prononcé [k], y ;
- h initial ou entre deux voyelles ;
- son [o] (o, au, eau, ô) ;
- voyelles nasales (an / en, in / ain / ein, m devant b et p) ;
- -amment / -emment ;
- [é] / [è] (é, er, et, ai, è, ê) ;
- -té / -tée ;
- accents oubliés (jamais sur î et û, admis sans accent depuis 1990) ;
- lettre finale muette absente ou changée ;
- qu / c, ge / j ;
- trait d'union, apostrophe.

Les règles et leur sélection :
- Un piège qui est un vrai mot de Lexique, sous n'importe quelle forme, est écarté. Un mot composé écrit en deux mots n'est pas proposé quand les deux mots existent séparément (*peut être*).
- Chaque règle a un poids de plausibilité. Le script classe les pièges, les mieux notés d'abord, en variant les règles.
- **Pièges équilibrés** (`equilibre.py`) : la bonne réponse ne doit pas se deviner en comparant les propositions. Si chaque piège ne fait qu'une faute, à des endroits différents (*appeler / apeler / appeller*), la bonne réponse est celle qui ressemble le plus aux autres : à chaque endroit, la majorité des propositions a la bonne écriture. Le script retient donc deux fautes A et B à des endroits différents, et un troisième piège qui les cumule (*appeler / apeler / appeller / apeller*) : à chaque endroit, deux propositions ont la bonne écriture et deux la mauvaise. Un cumul qui serait un vrai mot est écarté (*emmener / emener / ammener* donnerait *amener*). Sans cumul possible, il garde des pièges qui ne laissent rien deviner (fautes au même endroit : *très / trés / tres*), sinon les trois meilleurs.
- **Critère** : une proposition est « au centre » quand la somme de ses distances d'édition aux autres est strictement la plus petite. Les propositions sont devinables quand une bonne réponse est au centre ; `lexique_vers_js.py` le signale par un avertissement.
- Un mot n'est retenu que s'il a au moins deux pièges crédibles.

**Niveaux** : la difficulté d'un mot combine trois signaux, chacun ramené à son rang dans la liste (percentile) :
- **les pièges** : leur pouvoir de tromperie (le plus fort compte double), plus un bonus par difficulté réputée cumulée ;
- **la rareté** : un mot moins fréquent est moins familier à l'œil ;
- **les fautes réelles** : fautes relevées dans WiCoPaCo rapportées à la fréquence du mot.

Pondération : 35 % pièges, 25 % rareté, 40 % fautes réelles quand le mot en a. Sans faute réelle : 60 % pièges, 40 % rareté. Les quatre niveaux sont les quarts de cette difficulté, soit environ 500 mots chacun. Les mots qui n'ont que des pièges faibles se retrouvent au niveau 1, et les mots rares à fautes réelles fréquentes au niveau 4.

Pouvoir de tromperie de chaque règle :
- élevé pour -amment / -emment, consonne double oubliée, sc, -té / -tée ;
- moyen pour le son [s], le son [o], les voyelles nasales, h, ph, th, y ;
- faible pour un accent oublié ou une lettre finale fantaisiste.

Les pièges retenus pour un mot sont choisis parmi les plus plausibles et les plus trompeurs.

**Priorité de tirage** : 2 pour un mot à fautes réelles, 0,5 pour un mot qui n'a que des pièges faibles (lettre finale, accent, m devant b et p, an / en sur un mot courant), 1 sinon (voir 6b).

**Définitions** : une courte définition par mot, qui ne contient jamais le mot ni un mot de sa famille. La définition sert seulement à identifier le mot, puisque toutes les réponses sont des orthographes du même mot.

**Exclusions des propositions** (`lexique_construire.py`) : mots grossiers ou trop familiers, fréquents dans les sous-titres de films ; noms propres ; entrées douteuses de la base ; *noeud*, que la base écrit sans « œ » ; *quant* et *être*, déjà traités ailleurs ou ambigus.

**Explication affichée** : les fautes réellement fréquentes (« Faute très souvent commise : « notament » »), puis la liste des autres pièges du mot (« Pièges de ce mot : consonne simple ou double ; son nasal à plusieurs écritures… »), avec un lien vers la règle du site Prépa dictée.

**Chercher de nouveaux mots** (sans toucher à `lexique.tsv`) :

```
python3 -I outils/wicopaco_stats.py donnees/wicopaco/spelling_error-v3.xml donnees/wicopaco/wrhc-fr_070101-sch1-v2.xml.gz donnees/lexique383/Lexique383.tsv donnees/wicopaco_stats.tsv
python3 -I outils/lexique_pieges.py donnees/lexique383/Lexique383.tsv donnees/lexique_candidats.tsv <nombre> "" donnees/wicopaco_stats.tsv
python3 -I outils/lexique_construire.py donnees/lexique_candidats.tsv lexique.tsv donnees/lexique_propositions.tsv donnees/definitions_*.json
```

`lexique_propositions.tsv` a le même format que `lexique.tsv` et ne contient que des mots absents de `lexique.tsv`. Une proposition sans définition a une définition vide à écrire. Les lignes retenues se recopient dans `lexique.tsv` (section 11).

---

## 11. Modifier le lexique

Pour la version mensuelle qui modifie des questions d'un niveau (ajout, retrait, changement de réponse), renseigner `REVISIONS['lexique:<niveau>']` (section 7, « Mois et exercices modifiés ») ; pas pour un correctif.

`lexique.tsv` est la liste de référence : une ligne par mot, colonnes séparées par des tabulations, encodage UTF-8. Il s'ouvre dans LibreOffice Calc ou Excel (séparateur : tabulation, sans séparateur de texte) ou dans un éditeur de texte.

| Colonne | Contenu |
|---|---|
| `mot` | Le mot, unique ; c'est la première bonne réponse. |
| `niveau` | 1 à 4. |
| `priorite` | Priorité de tirage : 2 (fautes réelles), 1 (normal), 0.5 (pièges faibles). |
| `definition` | Énoncé affiché ; ne doit pas contenir le mot. |
| `bonnes_reponses` | Orthographes admises séparées par « / » (*clé / clef*). Plusieurs bonnes réponses : le joueur doit toutes les cocher (résultat neutre s'il n'en coche qu'une partie). |
| `pieges` | Fausses orthographes séparées par « / ». |
| `explication` | Texte affiché après la réponse. |
| `regle` | Ancre de la règle sur `../prepa-dictee-brevet/grammaire.html` : `doubles`, `usage`, `pluriels`… |
| `source` | `manuel`, `lexique` ou `wicopaco`. |
| `actif` | `oui` ou `non` : `non` retire le mot du jeu sans effacer la ligne. |

**Après chaque modification** :

```
python3 -I outils/lexique_vers_js.py
```

Le script vérifie le fichier, puis écrit `lexique-data.js` ; il suffit ensuite de recharger la page du jeu.
- **Erreurs bloquantes** : colonnes manquantes, mot en double, niveau ou priorité invalide, mot absent des bonnes réponses, aucun piège, piège identique à une bonne réponse. En cas d'erreur, `lexique-data.js` n'est pas modifié.
- **Avertissements** : moins de trois réponses proposées, bonne réponse devinable en comparant les propositions (section 10), définition qui contient le mot, règle inconnue.

Les scripts de génération (section 10) n'écrivent jamais dans `lexique.tsv`.

---

## 12. Grammaire

Pour la version mensuelle qui modifie une règle (ou ajoute ou retire une règle d'un niveau), renseigner `REVISIONS['grammaire:<niveau>']` ; pour la conjugaison, `REVISIONS['conjugaison:<niveau>']` quand les verbes ou les temps d'un niveau changent (section 7). Pas pour un correctif.

`grammaire.js` décrit 32 règles, 8 par niveau. Chaque règle fabrique une phrase à trou à partir d'un vocabulaire tiré au hasard :
- prénoms et groupes (*Léa*, *mon frère*, *les filles*, *mes cousins*), avec leur genre ;
- noms avec leur pluriel, leur genre et leur sorte (animal, objet, vêtement, bâtiment, lieu, plante) ;
- adjectifs avec leurs quatre formes, leur place et les sortes de noms qu'ils peuvent qualifier ;
- verbes et compléments compatibles avec tous les sujets (*chanter dans la chorale*, *prendre le bus*) ;
- participes passés avec leurs accords.

Les formes verbales viennent du moteur de conjugaison.

- **Statistiques** : elles portent sur la **règle**, pas sur la phrase. Une règle souvent ratée revient plus souvent ; la phrase, elle, change.
- **Pièges** : pour les homophones, les autres mots du groupe (*a / à*, *ces / ses / c'est / s'est*). Pour les accords, les autres formes de l'adjectif ou du participe. Pour les verbes, les formes du même temps aux autres personnes, en priorité celles qui se prononcent pareil.
- **Explication** : la règle et son astuce, avec un lien vers la page Grammaire du site Prépa dictée.
- **Nom de la règle** : affiché dans une étiquette **seulement après la réponse**, pour ne pas mettre sur la voie.
- **Une seule réponse juste** : les phrases sont construites pour qu'aucun piège ne soit correct aussi. Par exemple « Inès a rangé ___ propres jouets » (sinon « ces jouets » irait aussi), « J'ai vu des chatons ___ petits » plutôt que « Ils sont ___ petits » (où « tous », pronom, irait aussi), et pas d'« elles sont ___ émues » pour la même raison.
- **Place de l'adjectif** : la plupart des adjectifs se mettent après le nom (couleur, forme, matière, participe : *une robe verte*, *une porte ouverte*). Quelques adjectifs courts et fréquents se mettent avant (*petit, grand, joli, long, beau, bon, vieux, jeune, gros*) : *un petit chat*, et au pluriel *de petits chats* (« des » devient « de » devant l'adjectif). Certains changent de sens selon la place (*un ancien élève* / *une maison ancienne*, *un grand homme* / *un homme grand*) : on ne les emploie que dans le sens voulu. Chaque adjectif porte sa place (`avant: true` s'il précède le nom) ; un adjectif placé avant ne commence pas par une voyelle, sinon le déterminant (*de* / *d'*, *beau* / *bel*) trahirait la réponse. Un adjectif qui qualifie plusieurs noms les suit : seuls les adjectifs placés après servent à cette règle.
- **Sens** : un adjectif ou un participe ne qualifie que les noms qui lui conviennent (pas de *chien neuf* ni de *lampe ouverte*), d'après la sorte du nom ou une liste de noms.
- **Relecture** : `node outils/grammaire_phrases.js [règle]` vérifie le vocabulaire (chaque adjectif a un nom possible, pas de voyelle initiale pour un adjectif placé avant) et écrit toutes les phrases que chaque règle peut produire, bonne réponse entre crochets. Une erreur bloque la publication.
- **Indication** : quand la phrase demande de conjuguer, le verbe et le temps sont indiqués entre parenthèses (*(attendre, imparfait)*).

| Niveau | Règles |
|---|---|
| 1 | a / à · et / est · on / ont · son / sont · ou / où · accord du sujet et du verbe · accord du nom et de l'adjectif · -é / -er / -ez / -ait |
| 2 | ce / se · ces / ses / c'est / s'est · la / là / l'a · leur / leurs · sujet éloigné du verbe · participe passé avec être · participe passé avec avoir · pluriels particuliers |
| 3 | quel / quelle / qu'elle · peu / peut / peux · quand / quant / qu'en · sans / s'en · accord après « qui » · pronom complément devant le verbe · adjectifs de couleur · tout / tous / toute / toutes devant un nom |
| 4 | participe passé avec avoir et COD placé avant · participe passé des verbes pronominaux · vingt / cent / mille · tout devant un adjectif · même / mêmes · adjectif qui qualifie plusieurs noms · sujets de personnes différentes · participe passé employé seul |

**Ajouter une règle** : appeler `rule(id, niveau, nom, ancre, explication, générateur)` dans `grammaire.js`. Le générateur reçoit une fonction de hasard et renvoie `Q(phrase avec ___, bonne réponse, pièges)`. Pour garder l'équilibre, il faut autant de règles à chaque niveau.

---

## 13. Publication

- **Dépôt** : `xavinsky/orthostar` sur GitHub. Le site est publié par GitHub Pages à https://tekio.org/orthostar/.
- **Workflow** `.github/workflows/pages.yml`, lancé à chaque push sur `main` :
  1. `python3 outils/lexique_vers_js.py` vérifie `lexique.tsv` et génère `lexique-data.js` ; une erreur dans le lexique bloque la publication ;
  2. `node outils/grammaire_phrases.js` vérifie le vocabulaire de grammaire ;
  3. les fichiers du site sont copiés dans `_site/` (`index.html`, `*.js`, `style.css`) ;
  4. `_site/` est publié.
- **Fichiers ignorés par git** : `lexique-data.js` (généré) et `_site/` ; les sources brutes `donnees/lexique383/` et `donnees/wicopaco/` (117 Mo, à retélécharger, section 10).
- **En local** : lancer `python3 -I outils/lexique_vers_js.py` avant d'ouvrir `index.html`.
- **Liens vers le cours** : relatifs (`../prepa-dictee-brevet/…`). Ils fonctionnent en ligne (sites voisins sur tekio.org) et en local quand les dépôts `orthostar` et `prepa-dictee-brevet` sont côte à côte.

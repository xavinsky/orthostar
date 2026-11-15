"""Pièges équilibrés : la bonne réponse ne doit pas se deviner par comparaison.

Avec trois pièges qui font chacun une seule faute à des endroits différents
(appeler / apeler / appeller / appelerr), la bonne réponse est celle qui
ressemble le plus aux autres : à chaque endroit, la majorité des propositions
a la bonne écriture. On la trouve sans connaître le mot.

Parade : deux fautes A et B à des endroits différents, et un troisième piège
qui cumule les deux (appeler / apeler / appeller / apeller). À chaque endroit,
deux propositions ont la bonne écriture et deux la mauvaise : rien ne
distingue la bonne réponse.

Critère de vérification : une proposition est « au centre » quand la somme de
ses distances d'édition aux autres est strictement la plus petite. Les
propositions sont devinables quand une bonne réponse est au centre.
"""
import difflib
import itertools


def distance(a, b):
    """Distance d'édition (Levenshtein)."""
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


def devinable(goods, traps):
    """Vrai si une bonne réponse est au centre des propositions."""
    opts = list(goods) + list(traps)
    if len(opts) < 3:
        return False
    sums = [sum(distance(o, p) for p in opts) for o in opts]
    best = min(sums)
    return sums.count(best) == 1 and sums.index(best) < len(goods)


def _edits(good, trap):
    m = difflib.SequenceMatcher(None, good, trap, autojunk=False)
    return [(i1, i2, trap[j1:j2]) for tag, i1, i2, j1, j2 in m.get_opcodes() if tag != 'equal']


def cumul(good, a, b):
    """Orthographe qui cumule les fautes de a et de b, ou None si elles
    portent sur les mêmes lettres (ou insèrent toutes deux au même endroit,
    où l'ordre des lettres serait ambigu)."""
    ea, eb = _edits(good, a), _edits(good, b)
    if not ea or not eb:
        return None
    for x in ea:
        for y in eb:
            lo, hi = max(x[0], y[0]), min(x[1], y[1])
            if lo < hi or x[0] == x[1] == y[0] == y[1]:
                return None
    out = good
    for i1, i2, txt in sorted(ea + eb, reverse=True):
        out = out[:i1] + txt + out[i2:]
    return out


def equilibrer(goods, singles, is_word=lambda w: False):
    """Choisit les pièges parmi `singles` (une faute chacun, du meilleur au
    moins bon) pour que la bonne réponse ne soit pas devinable.

    Dans l'ordre : deux fautes et leur cumul ; sinon trois pièges, puis deux,
    qui ne laissent rien deviner (fautes au même endroit). Renvoie None si
    aucune combinaison ne convient. `is_word` écarte un cumul qui serait un vrai
    mot."""
    good = goods[0]
    taken = set(goods)
    for a, b in itertools.combinations(singles, 2):
        ab = cumul(good, a, b)
        if ab and ab not in taken and ab not in (a, b) and not is_word(ab) and not devinable(goods, [a, b, ab]):
            return [a, b, ab]
    for n in (3, 2):
        for traps in itertools.combinations(singles, n):
            if not devinable(goods, traps):
                return list(traps)
    return None

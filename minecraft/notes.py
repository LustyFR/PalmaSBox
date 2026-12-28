#!/usr/bin/env python3
"""Notes CurseForge (format Discord, entrée standard) -> JSON {"fr": …, "en": …} : sépare les deux langues et aère le texte. Une langue absente reste vide."""
import json, re, sys

EN = re.compile(r'\((?:EN|ENG|English)\)|\bEnglish\b|🇬🇧|🇺🇸', re.I)
FR = re.compile(r'\((?:FR|FRA|Fran[cç]ais)\)|^\W*(?:Version )?Fran[cç]aise?\W*$|^\W*🇫🇷', re.I)
VERSION = re.compile(r'Palma\s+v?\d|patch ?notes?|changelog', re.I)
titre = lambda l: re.fullmatch(r'\*\*[^*]+\*\*', l)

def francais(t):  # langue d'un texte sans indication
    mots = re.findall(r"[a-zà-ÿ]+", t.lower())
    return sum(m in ('le', 'la', 'les', 'des', 'et', 'est', 'une', 'pour', 'dans') for m in mots) > sum(m in ('the', 'and', 'is', 'of', 'to', 'for', 'with', 'in', 'a') for m in mots)

def propre(lignes):
    s = []
    for l in lignes:
        if not l.strip(): continue
        if s and (titre(l) or not l.startswith('- ')): s.append('')   # une ligne vide avant chaque partie, aucune ailleurs
        s.append(l)
    return '\n'.join(s)

parts, langue = {'fr': [], 'en': [], None: []}, None
for l in sys.stdin.read().split('\n'):
    l = l.strip()
    if titre(l):
        if EN.search(l): langue = 'en'; continue
        if FR.search(l): langue = 'fr'; continue
        if VERSION.search(l): langue = None; continue   # « Palma x.y.z – Patch note » : déjà dans le titre du message
    parts[langue].append(l)
reste = propre(parts[None])
if reste:   # texte placé avant le premier titre de langue
    k = 'fr' if francais(reste) else 'en'
    parts[k] = parts[None] + parts[k]
print(json.dumps({k: propre(parts[k]) for k in ('fr', 'en')}, ensure_ascii=False))

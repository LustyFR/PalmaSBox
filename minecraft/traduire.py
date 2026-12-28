#!/usr/bin/env python3
"""Notes de version publiques, « traduire.py en fr » ou « traduire.py fr en » (MyMemory, gratuit, sans compte). Entrée/sortie standard, code 1 si une ligne échoue."""
import html, json, re, sys, time, urllib.parse, urllib.request

PAIRE = '|'.join(sys.argv[1:3]) or 'en|fr'

def traduire(t):
    for essai in range(3):
        try:
            u = 'https://api.mymemory.translated.net/get?' + urllib.parse.urlencode({'q': t, 'langpair': PAIRE})
            with urllib.request.urlopen(u, timeout=15) as r: d = json.load(r)
            if str(d.get('responseStatus')) == '200' and 'MYMEMORY WARNING' not in d['responseData']['translatedText']:
                return html.unescape(d['responseData']['translatedText']).strip()
        except Exception: pass
        time.sleep(2 * (essai + 1))
    sys.exit(1)

def morceaux(t, n=450):  # le service refuse plus de 500 octets : on coupe entre deux phrases
    m = ''
    for p in re.split(r'(?<=[.!?]) ', t):
        if m and len((m + ' ' + p).encode()) > n: yield m; m = p
        else: m = (m + ' ' + p).strip()
    yield m

for ligne in sys.stdin.read().split('\n'):
    debut, texte = re.match(r'(\s*(?:[-•*] |#+ )?)(.*)', ligne).groups()
    gras = re.fullmatch(r'\*\*(.+)\*\*', texte)
    if gras: texte = gras[1]
    fr = ' '.join(traduire(m) for m in morceaux(texte)) if re.search('[A-Za-z]{2}', texte) else texte
    print(debut + (f'**{fr}**' if gras else fr))

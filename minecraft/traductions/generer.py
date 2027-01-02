#!/usr/bin/env python3
# Titres des succès et noms des objets en français. Relancé par maj-palma.sh après chaque mise à jour du pack.
#   generer.py            écrit bot-etat/succes-fr.json et bot-etat/noms-fr.json, lus par le bot (Discord et panel)
#   generer.py --jeu DIR  écrit aussi DIR/kubejs/assets/<mod>/lang/fr_fr.json, à mettre dans le modpack des joueurs
# Sources, de la plus forte à la plus faible : succes.txt (nos traductions), minecraft_fr.json (officiel), français livré dans les mods.
import glob, io, json, os, re, sys, zipfile
ICI = os.path.dirname(os.path.abspath(__file__)); BASE = os.path.dirname(ICI); D = BASE + '/data'
en, fr, adv, ns, muets = {}, {}, {}, {}, set()

def lire(b):
    try: return json.loads(b.decode('utf-8-sig'), strict=False)
    except Exception: return None
def parcourir(z):
    for n in z.namelist():
        if m := re.match(r'assets/([^/]+)/lang/(en_us|fr_fr)\.json$', n):
            j = lire(z.read(n))
            if isinstance(j, dict):
                j = {k: v for k, v in j.items() if isinstance(v, str)}
                (en if m[2] == 'en_us' else fr).update(j)
                for k in j: ns.setdefault(k, m[1])
        elif m := re.match(r'data/([^/]+)/advancements?/(.+)\.json$', n):
            j = lire(z.read(n))
            if isinstance(j, dict) and isinstance(j.get('display'), dict): adv[m[1] + ':' + m[2]] = j['display'].get('title'); (muets if j['display'].get('announce_to_chat') is False else set()).add(m[1] + ':' + m[2])
        elif re.match(r'META-INF/jarjar/.+\.jar$', n):
            try: parcourir(zipfile.ZipFile(io.BytesIO(z.read(n))))
            except Exception: pass
for f in sorted(glob.glob(D + '/libraries/net/minecraft/server/*/*.jar')) + sorted(glob.glob(D + '/mods/*.jar')):
    try: parcourir(zipfile.ZipFile(f))
    except Exception as e: print('ignoré :', os.path.basename(f), e)

officiel = json.load(open(ICI + '/minecraft_fr.json', encoding='utf-8'))
nous, mod = {}, ''
for l in open(ICI + '/succes.txt', encoding='utf-8'):
    l = l.strip()
    if l.startswith('## '): mod = l[3:]
    elif '|' in l and not l.startswith('#'):
        a, b = l.split('|', 1); nous[mod, a.strip()] = b.strip()

titres, ids, jeu, manque, utiles = {}, {}, {}, [], set()
for i, t in sorted(adv.items(), key=lambda x: (not x[0].startswith('minecraft:'), x[0])):
    cle = t.get('translate') if isinstance(t, dict) else None
    brut = en.get(cle, t.get('fallback', cle)) if cle else str(t.get('text', '') if isinstance(t, dict) else t or '')
    if not brut: continue
    m = i.split(':')[0]; notre = nous.get((m, brut.strip()))
    if notre: utiles.add((m, brut.strip()))
    x = notre or officiel.get(cle) or fr.get(cle)
    if not x:
        if i not in muets: manque.append(i + ' | ' + brut.strip())  # les succès jamais annoncés dans le chat ne comptent pas
        continue
    ids[i] = x.strip(); titres.setdefault(brut.strip(), x.strip())
    if notre and cle and notre != fr.get(cle): jeu.setdefault(ns.get(cle, m), {})[cle] = notre

sortie = BASE + '/bot-etat/succes-fr.json'
with open(sortie + '.tmp', 'w', encoding='utf-8') as f: json.dump({'titres': titres, 'ids': ids}, f, ensure_ascii=False)
os.replace(sortie + '.tmp', sortie)
print(f'{len(ids)} succès en français, {len(manque)} sans traduction, {len(nous) - len(utiles)} lignes inutilisées')
# Noms des objets, blocs et créatures : français du jeu ou du mod, sinon anglais du mod
noms_officiels = json.load(open(ICI + '/minecraft_noms_fr.json', encoding='utf-8')); maison = {}
for f in glob.glob(D + '/kubejs/assets/*/lang/fr_fr.json'):
    try: maison.update({k: v for k, v in json.load(open(f, encoding='utf-8-sig')).items() if isinstance(v, str)})
    except Exception as e: print('ignoré :', f, e)
noms = {'objets': {}, 'creatures': {}}; francais = 0
for k in sorted({**en, **fr, **noms_officiels, **maison}):  # block avant item : le nom de l'objet l'emporte
    if not (m := re.match(r'(item|block|entity)\.([a-z0-9_-]+)\.([a-z0-9_/-]+)$', k)): continue
    f = noms_officiels.get(k) or maison.get(k) or fr.get(k); v = re.sub(r'[§&][0-9a-fk-or]', '', f or en.get(k, '')).strip()
    if v and '%' not in v: francais += bool(f); noms['creatures' if m[1] == 'entity' else 'objets'][m[2] + ':' + m[3]] = v
sortie = BASE + '/bot-etat/noms-fr.json'
with open(sortie + '.tmp', 'w', encoding='utf-8') as f: json.dump(noms, f, ensure_ascii=False)
os.replace(sortie + '.tmp', sortie)
print(f"{len(noms['objets'])} objets et {len(noms['creatures'])} créatures nommés, dont {francais} en français")
if '-v' in sys.argv: print('\n'.join(manque)); print('inutilisées :', sorted(set(nous) - utiles))
if '--jeu' in sys.argv:
    for m, l in jeu.items():
        d = f'{sys.argv[sys.argv.index("--jeu") + 1]}/kubejs/assets/{m}/lang'; os.makedirs(d, exist_ok=True)
        json.dump(l, open(d + '/fr_fr.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1, sort_keys=True)
    print(sum(map(len, jeu.values())), 'titres pour le jeu,', len(jeu), 'mods')

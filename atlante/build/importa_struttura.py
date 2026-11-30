"""Riporta nei file una versione della struttura pubblicata dal gestionale (admin/ → Struttura → «Esporta per i file (JSON)»).

Uso:
  python3 atlante/build/importa_struttura.py versione.json            mostra che cosa cambia, non scrive niente
  python3 atlante/build/importa_struttura.py versione.json --applica  scrive content/mappa.json e content/percorsi/*.json, aumenta le
                                                                      versioni (e quella di content/index.json) e poi controlla tutto
                                                                      con testi.py

La versione è {numero, il, struttura: [righe]}: una riga per nodo, {ambito: 'mappa' | <percorso>, id, tipo, dati, nuovo, tolto}.
Le regole sono le stesse di applica() in js/struttura.js (tenerle uguali): nella mappa «dati» ha i campi cambiati (null = campo tolto)
o tutti quelli di un nodo nuovo, «genitore» sposta il nodo; in un percorso «dati» è il nodo intero. Dopo l'importazione le righe
della versione coincidono con i file e nell'app non cambiano più niente; si possono togliere dalla bozza del gestionale con calma.
I passi dei corsi a quiz non sono in content/mappa.json (vengono dai file dei quesiti): una riga su un passo di un corso a quiz si
segnala e non si scrive.
"""
import json, os, sys, subprocess, copy
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
C = os.path.join(ROOT, 'content')

LV = {'corso': 0, 'pianeta': 1, 'satellite': 2, 'passo': 3}
KIDS = {'corso': 'pianeti', 'pianeta': 'satelliti', 'satellite': 'passi'}
UP = ['', 'corso', 'pianeta', 'satellite']

def indice(mappa):
    I = {}
    for c in mappa.get('corsi', []):
        I[c['id']] = (c, 'corso', mappa['corsi'], None)
        for p in c.get('pianeti', []):
            I[p['id']] = (p, 'pianeta', c['pianeti'], c)
            for s in p.get('satelliti', []):
                I[s['id']] = (s, 'satellite', p['satelliti'], p)
                for ps in s.get('passi', []):
                    I[ps['id']] = (ps, 'passo', s['passi'], s)
    return I

def put(n, d):
    for k, v in (d or {}).items():
        if k == 'genitore': continue
        if v is None: n.pop(k, None)
        else: n[k] = copy.deepcopy(v)

def is_quiz(mappa, sid):
    for c in mappa.get('corsi', []):
        if c.get('quiz') or c['id'] == 'ucbm':
            for p in c.get('pianeti', []):
                if any(s['id'] == sid for s in p.get('satelliti', [])): return True
    return False

def applica(mappa, perc, righe):
    err = []
    M = sorted([r for r in righe if r.get('ambito') == 'mappa' and r.get('tipo') in LV], key=lambda r: LV[r['tipo']])
    toccati = []
    for r in M:
        I = indice(mappa); x = I.get(r['id']); d = r.get('dati') or {}
        if r.get('tolto'):
            if x: x[2].remove(x[0])
            continue
        if x and x[1] != r['tipo']:
            err.append(f"{r['id']}: nella mappa è un {x[1]}, non un {r['tipo']}"); continue
        if r['tipo'] == 'passo':
            sat = d.get('genitore') or (x[3]['id'] if x else r['id'].rsplit('.', 1)[0])
            if sat and is_quiz(mappa, sat):
                err.append(f"{r['id']}: passo di un corso a quiz (viene dal file dei quesiti), non si scrive nella mappa"); continue
        if 'genitore' in d and r['tipo'] != 'corso':
            g = I.get(d['genitore'])
            if not g or g[1] != UP[LV[r['tipo']]]:
                err.append(f"{r['id']}: il genitore «{d['genitore']}» non c'è nella mappa"); continue
            arr = g[0].setdefault(KIDS[g[1]], [])
            if x and x[2] is not arr:
                x[2].remove(x[0]); arr.append(x[0])
            if not x:
                n = {'id': r['id']}; put(n, d)
                if r['tipo'] in KIDS: n[KIDS[r['tipo']]] = []
                arr.append(n)
                if r['tipo'] == 'passo': toccati.append(g[0])
                continue
            if r['tipo'] == 'passo': toccati.append(g[0])
        elif not x:
            if r['tipo'] != 'corso':
                err.append(f"{r['id']}: nodo nuovo senza genitore"); continue
            n = {'id': r['id']}; put(n, d); n['pianeti'] = []; mappa.setdefault('corsi', []).append(n); continue
        put(x[0], d)
        if r['tipo'] == 'passo': toccati.append(x[3])
    for s in toccati:
        if isinstance(s.get('passi'), list): s['passi'].sort(key=lambda p: p.get('n', 99))
    for pid, P in perc.items():
        for r in righe:
            if r.get('ambito') != pid or r.get('tipo') not in LV: continue
            i = next((k for k, n in enumerate(P['nodi']) if n['id'] == r['id']), -1)
            if r.get('tolto'):
                if i >= 0: P['nodi'].pop(i)
                continue
            n = {'id': r['id'], 'tipo': r['tipo'], **copy.deepcopy(r.get('dati') or {})}
            if i >= 0: P['nodi'][i] = n
            else: P['nodi'].append(n)
    return err

# content/mappa.json è scritta con un rientro di uno spazio e le foglie (elenchi di valori, oggetti di soli valori) su una riga
def _leaf(v): return not isinstance(v, (dict, list))
def _flat(v):
    return _leaf(v) or (isinstance(v, list) and all(_leaf(x) for x in v)) or \
        (isinstance(v, dict) and all(_leaf(x) or (isinstance(x, list) and all(_leaf(y) for y in x)) for x in v.values()))
def dump_mappa(v, ind=0):
    sp = ' ' * (ind + 1)
    if isinstance(v, list) and not all(_leaf(x) for x in v):
        return '[\n' + ',\n'.join(sp + dump_mappa(x, ind + 1) for x in v) + '\n' + ' ' * ind + ']'
    if isinstance(v, dict) and (ind == 0 or not _flat(v)):
        return '{\n' + ',\n'.join(sp + json.dumps(k, ensure_ascii=False) + ': ' + dump_mappa(x, ind + 1) for k, x in v.items()) + '\n' + ' ' * ind + '}'
    return json.dumps(v, ensure_ascii=False, separators=(', ', ': '))

def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if len(args) != 1: raise SystemExit(__doc__)
    V = json.load(open(args[0], encoding='utf-8'))
    righe = V.get('struttura') if isinstance(V, dict) else None
    if not isinstance(righe, list): raise SystemExit('Il file non è una versione esportata dal gestionale (manca «struttura»).')
    idx = json.load(open(os.path.join(C, 'index.json')))
    mappa = json.load(open(os.path.join(C, 'mappa.json')))
    files = {x['id']: x['file'] for x in idx.get('percorsi', []) if x.get('file')}
    perc = {pid: json.load(open(os.path.join(C, f))) for pid, f in files.items()}
    m0, p0 = copy.deepcopy(mappa), copy.deepcopy(perc)
    altri = sorted({r.get('ambito') for r in righe} - {'mappa'} - set(files))
    err = applica(mappa, perc, righe)
    print(f"Versione {V.get('numero', '?')} del gestionale ({V.get('il', '')[:10]}): {len(righe)} righe.")
    for e in err: print('  ! ' + e)
    for a in altri: print(f'  ! percorso «{a}» non è nel catalogo di content/index.json: righe saltate')
    cambiati = []
    if mappa != m0: cambiati.append('mappa.json')
    cambiati += [files[pid] for pid in perc if perc[pid] != p0[pid]]
    if not cambiati:
        print('Niente da cambiare: i file sono già come la versione.'); return
    I0, I1 = indice(m0), indice(mappa)
    for k in sorted(set(I0) | set(I1)):
        if k not in I0: print(f'  + {I1[k][1]} {k} «{I1[k][0].get("nome", "")}»')
        elif k not in I1: print(f'  - {I0[k][1]} {k}')
        else:
            a = {x: y for x, y in I0[k][0].items() if x not in KIDS.values()}
            b = {x: y for x, y in I1[k][0].items() if x not in KIDS.values()}
            if a != b or [n['id'] for n in I0[k][0].get(KIDS.get(I0[k][1], ''), [])] != [n['id'] for n in I1[k][0].get(KIDS.get(I1[k][1], ''), [])]:
                print(f'  ~ {I1[k][1]} {k}: ' + ', '.join(sorted(x for x in set(a) | set(b) if a.get(x) != b.get(x)) or ['figli']))
    for pid in perc:
        a = {n['id']: n for n in p0[pid]['nodi']}; b = {n['id']: n for n in perc[pid]['nodi']}
        d = [f'+{k}' for k in b if k not in a] + [f'-{k}' for k in a if k not in b] + [f'~{k}' for k in b if k in a and a[k] != b[k]]
        if d: print(f'  percorso {pid}: ' + ' '.join(d))
    if '--applica' not in sys.argv:
        print('\nFile che cambierebbero: ' + ', '.join(cambiati) + '. Per scriverli aggiungi --applica.'); return
    if 'mappa.json' in cambiati:
        mappa['version'] = m0.get('version', 0) + 1
        open(os.path.join(C, 'mappa.json'), 'w', encoding='utf-8').write(dump_mappa(mappa) + '\n')
    for pid, P in perc.items():
        if files[pid] not in cambiati and 'mappa.json' not in cambiati: continue
        P['version'] = p0[pid].get('version', 0) + 1
        if isinstance(P.get('mappa'), dict): P['mappa']['version'] = mappa.get('version')
        P['rilascio'] = {'numero': V.get('numero'), 'pubblicato_il': (V.get('il') or '')[:10], 'da': 'gestionale'}
        open(os.path.join(C, files[pid]), 'w', encoding='utf-8').write(json.dumps(P, ensure_ascii=False, indent=1) + '\n')
    idx['version'] = idx.get('version', 0) + 1
    open(os.path.join(C, 'index.json'), 'w', encoding='utf-8').write(json.dumps(idx, ensure_ascii=False, indent=1) + '\n')
    print('\nScritti: ' + ', '.join(cambiati) + f" e content/index.json (contenuti {idx['version']}). Controllo tutto con testi.py…")
    subprocess.run([sys.executable, os.path.join(HERE, 'testi.py')], check=True)

if __name__ == '__main__':
    main()

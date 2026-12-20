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

Seconda parte (domande e casi clinici): le righe 'domande' vanno nei file di testi/: un quesito di un corso a quiz nel suo
testi/ucbm-*.json o testi/mcb-*.json, una domanda scritta per un passo dell'anatomia (q.dx.…) in testi/domande.json (e il suo id tra
le strutture del passo in content/mappa.json); le righe 'casi' in testi/casi.json. Un campo cambiato prende fonte «docente» e stato
«corretto», con il valore di prima in verifica.prima; un quesito o un caso nuovo fonte «docente» e stato «da verificare».

Schede di «Leggi e guarda» e strategie (v0.230.0, editor del gestionale admin/schede.js): campi «leggi» e «strategia» delle righe dei
satelliti. Se il satellite le ha in un file di testi/ (Corso Standard ABA: testi/aba-*.json; LUISS: solo le strategie di testi/luiss-*.json)
vanno lì, stato «corretto» (testi_schede); altrimenti in content/mappa.json. Le schede ABA nascono da docs/corso-standard-aba/ con
importa_aba.py: rilanciandolo, una scheda corretta qui resta finché la fonte in docs/ non cambia (verifica.prima uguale alla fonte); se la
fonte cambia, vince la fonte e lo script lo dice.
"""
import json, os, sys, subprocess, copy, datetime
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import testi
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

RISERVATI = {'app', 'mappa', 'catalogo', 'domande', 'casi', 'tutto'}

def applica_catalogo(cat, righe):
    """Catalogo dei percorsi (Universo, v0.175.0): come applicaCatalogo() in js/struttura.js. Righe {ambito: 'catalogo', tipo: 'percorso'}:
    tolto = esce da index.json → percorsi (il file del percorso resta); nuovo = voce nuova con il file percorsi/<id>.json; altrimenti i campi
    cambiati (nome, descrizione, nascosto, bozza, ordine, riservato: v0.176.0, enti). Ordine: «ordine» se c'è, altrimenti la posizione di prima (i nuovi in fondo).
    Restituisce (errori, id dei percorsi nuovi)."""
    err, nuovi = [], []
    pos = {x['id']: i + 1 for i, x in enumerate(cat)}
    for r in righe:
        if r.get('ambito') != 'catalogo' or r.get('tipo') != 'percorso': continue
        i = next((k for k, x in enumerate(cat) if x['id'] == r['id']), None)
        if r.get('tolto'):
            if r['id'] == 'base': err.append('base: il percorso completo non si toglie'); continue
            if i is not None: cat.pop(i)
            continue
        d = r.get('dati') or {}
        if i is None:
            if r['id'] in RISERVATI: err.append(f"{r['id']}: id riservato"); continue
            x = {'id': r['id']}; put(x, d); x.setdefault('nome', r['id']); cat.append(x); pos[r['id']] = len(cat); nuovi.append(r['id']); continue
        put(cat[i], d)
        if cat[i]['id'] == 'base': cat[i].pop('nascosto', None); cat[i].pop('riservato', None)
    cat.sort(key=lambda x: x['ordine'] - 0.5 if x.get('ordine') is not None else pos[x['id']])
    return err, nuovi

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
    # domande dei passi dell'anatomia: l'id del quesito esce dai passi dove stava ed entra nel passo di «passo» (i passi dei corsi a quiz
    # non sono nella mappa: quei quesiti vanno solo nei file di testi/, vedi testi_domande)
    I = indice(mappa)
    for r in righe:
        if r.get('ambito') != 'domande' or r.get('tipo') != 'domanda': continue
        d = r.get('dati') or {}; dest = None if r.get('tolto') else d.get('passo')
        if dest and is_quiz(mappa, dest.rsplit('.', 1)[0]): dest = 'quiz'
        x = I.get(dest) if dest and dest != 'quiz' else None
        if dest and dest != 'quiz' and (not x or x[1] != 'passo' or not isinstance(x[0].get('strutture'), list)):
            err.append(f"{r['id']}: il passo «{d.get('passo')}» non c'è (o usa tutte le strutture)"); continue
        # come applica() in js/struttura.js (v0.249.0): già nel passo = resta al suo posto; altrimenti esce dai passi dei satelliti originali
        # (le copie dell'editor, con «origine», tengono il loro elenco) ed entra in fondo
        gia = bool(x) and r['id'] in x[0]['strutture']
        if not gia:
            for y in I.values():
                if y[1] == 'passo' and isinstance(y[0].get('strutture'), list) and r['id'] in y[0]['strutture']:
                    if not r.get('tolto') and (y[3] or {}).get('origine'): continue
                    y[0]['strutture'].remove(r['id'])
        if x and not gia: x[0]['strutture'].append(r['id'])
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

QCAMPI = [('c', 'concetto'), ('d', 'domanda'), ('o', 'opzioni'), ('s', 'scritta'), ('x', 'spiegazione')]
DOM_TESTA = {'version': 0, 'tipo': 'domande', 'nota': "Domande scritte nel gestionale per i passi dell'anatomia e riportate qui da atlante/build/importa_struttura.py. "
             "Id domanda.dx.<satellite>.<n> (nell'app q.dx.<satellite>.<n>, tra le strutture del passo in content/mappa.json). La prima opzione è quella giusta.",
             'campi': {'concetto': 'Concetto (spiegazione prima della domanda)', 'domanda': 'Domanda', 'opzioni': 'Opzioni (la prima è quella giusta)',
                       'scritta': 'Risposte scritte accettate', 'spiegazione': 'Spiegazione'}, 'voci': []}

def metti(voce, campo, valore, nuovo, prima_n, oggi):
    """scrive un dato di una voce di testi/: True se è cambiato"""
    dd = voce.setdefault('dati', {}); old = dd.get(campo)
    if valore is None or valore == '' or valore == []:
        return dd.pop(campo, None) is not None
    if old and old.get('valore') == valore: return False
    if nuovo or not old: dd[campo] = {'valore': valore, 'fonte': 'docente', 'stato': 'da verificare', 'verifica': None}
    else: dd[campo] = {'valore': valore, 'fonte': 'docente', 'stato': 'corretto',
                       'verifica': {'chi': 'gestionale', 'quando': oggi, 'nota': f'dal gestionale, versione {prima_n}', 'prima': old.get('valore')}}
    return True

def ordina(voce, campi):
    if 'dati' in voce: voce['dati'] = {k: voce['dati'][k] for k in list(campi) + [k for k in voce['dati'] if k not in campi] if k in voce['dati']}

def testi_domande(righe, mappa, num, oggi, err):
    """applica le righe 'domande' e 'casi' ai file di testi/ (in memoria): {tipo: oggetto del file} dei file cambiati, più le righe da stampare"""
    T = {}; out = []
    def obj(t):
        if t not in T:
            T[t] = copy.deepcopy(testi.file_intero(t)) if t in testi.TIPI else copy.deepcopy(DOM_TESTA)
        return T[t]
    quizsat = {s['id']: c for c in mappa.get('corsi', []) if c.get('quiz') or c['id'] == 'ucbm' for p in c.get('pianeti', []) for s in p.get('satelliti', [])}
    QF = testi.UCBM + testi.MCB + testi.LUISS + testi.ABA  # v0.253.0: anche i quesiti dei test d'ammissione
    def trova(q):
        for t in QF:
            for v in obj(t)['voci']:
                if v['id'] in ('ucbm.' + q[2:], q[2:]): return t, v
        if 'domande' in testi.TIPI or 'domande' in T:
            for v in obj('domande')['voci']:
                if v['id'] == 'domanda.' + q[2:]: return 'domande', v
        return None, None
    cambiati = set()
    for r in righe:
        if r.get('ambito') != 'domande' or r.get('tipo') != 'domanda': continue
        q = r['id']; d = r.get('dati') or {}; t, v = trova(q)
        if r.get('tolto'):
            if v: obj(t)['voci'].remove(v); cambiati.add(t); out.append(f'  - domanda {q} ({t})')
            continue
        dest = d.get('passo') or ''; sat, _, n = dest.rpartition('.')
        if sat in quizsat:
            if not v:
                t = next((x for x in QF if any(y.get('sat') == sat for y in obj(x)['voci'])), None)
                if not t and quizsat[sat].get('quiz'): t = quizsat[sat]['quiz'][:-5] if quizsat[sat]['quiz'][:-5] in QF else None
                if not t: err.append(f'{q}: non trovo il file di testi/ del satellite {sat}'); continue
                v = {'id': ('ucbm.' + q[2:]) if t.startswith('ucbm-') else q[2:], 'sat': sat, 'passo': int(n), 'dati': {}}; obj(t)['voci'].append(v); nuovo = True
            else: nuovo = False
            v['sat'] = sat; v['passo'] = int(n)
        else:
            if not q.startswith('q.dx.'): err.append(f'{q}: in un passo dell\'anatomia vanno solo le domande q.dx.…'); continue
            if v and t != 'domande': err.append(f'{q}: è un quesito di {t}, non si sposta nell\'anatomia'); continue
            t = 'domande'; nuovo = not v
            if not v: v = {'id': 'domanda.' + q[2:], 'passo': dest, 'dati': {}}; obj(t)['voci'].append(v)
            v['passo'] = dest
        ch = nuovo
        for k, campo in QCAMPI: ch = metti(v, campo, d.get(k), nuovo, num, oggi) or ch
        u = d.get('u')
        if u and v.get('unita') != u: v['unita'] = u; ch = True
        if not u and 'unita' in v: v.pop('unita'); ch = True
        # v0.253.0: tabella e trappola (dati verificabili), tipo e ordine fisso (campi della voce); una chiave assente lascia com'è
        for k, campo in (('tb', 'tabella'), ('t', 'trappola')):
            if k in d: ch = metti(v, campo, d.get(k), nuovo, num, oggi) or ch
        # v0.273.0: «dr» = campo «dato» della voce (dato da ricordare: nome, data, sigla, formula, elenco)
        for k, campo in (('ty', 'tipo'), ('f', 'ordine'), ('dr', 'dato')):
            if k in d:
                if d.get(k) is None:
                    if campo in v: v.pop(campo); ch = True
                elif v.get(campo) != d[k]: v[campo] = d[k]; ch = True
        ordina(v, [c for _, c in QCAMPI])
        if ch: cambiati.add(t); out.append(f"  {'+' if nuovo else '~'} domanda {q} ({t}, passo {dest})")
    # casi clinici
    mus = {testi.slug(v['ref']): v['ref'] for v in testi.carica('muscoli')}
    for r in righe:
        if r.get('ambito') != 'casi' or r.get('tipo') != 'caso': continue
        mod, _, cid = r['id'].partition('.'); vid = f'caso.{mod}.{cid}'; d = r.get('dati') or {}
        C = obj('casi'); v = next((x for x in C['voci'] if x['id'] == vid), None)
        if r.get('tolto'):
            if v: C['voci'].remove(v); cambiati.add('casi'); out.append(f'  - caso {r["id"]}')
            continue
        nuovo = not v
        if nuovo: v = {'id': vid, 'modulo': mod, 'caso': cid, 'dati': {}}; C['voci'].append(v)
        ch = nuovo
        if d.get('mid'):
            nm = mus.get(d['mid'])
            if not nm: err.append(f"{r['id']}: muscolo {d['mid']} sconosciuto"); continue
            if v.get('muscolo') != nm: v['muscolo'] = nm; v.pop('struttura', None); ch = True
        elif d.get('bid'):
            if v.get('struttura') != d['bid']: v['struttura'] = d['bid']; v.pop('muscolo', None); ch = True
        cl = d.get('clues') or []
        for i in range(1, 10):
            ch = metti(v, f'indizio_{i}', cl[i - 1] if i <= len(cl) else None, nuovo, num, oggi) or ch
        for k, campo in (('a', 'risposta'), ('opts', 'opzioni'), ('r', 'spiegazione')): ch = metti(v, campo, d.get(k), nuovo, num, oggi) or ch
        ordina(v, [f'indizio_{i}' for i in range(1, 10)] + ['risposta', 'opzioni', 'spiegazione'])
        if ch: cambiati.add('casi'); out.append(f"  {'+' if nuovo else '~'} caso {r['id']}")
    return {t: T[t] for t in cambiati}, out

# ---------------------------------------------------------------- schede di «Leggi e guarda» e strategia (v0.230.0, Corso Standard ABA fase 6)
def domanda_pulita(d):
    """v0.241.0: scelta {d, o, x}, Likert {k, d, min, max} o aperta {k, d}"""
    if d.get('k') == 'likert': return {x: d[x] for x in ('k', 'd', 'min', 'max') if d.get(x)}
    if d.get('k') == 'aperta': return {x: d[x] for x in ('k', 'd') if d.get(x)}
    return {x: d[x] for x in ('d', 'o', 'x') if d.get(x)}


def norm_leggi(L):
    """forma delle schede nei file di testi/ (come le scrive importa_aba.py): {registrazione, sezioni: [{titolo, testo, lunga?, misura?}]}"""
    if not L: return {'registrazione': '', 'sezioni': []}
    sz = []
    for z in L.get('sezioni') or []:
        if z.get('tipo') == 'video':   # v0.231.0 (fase 7): scheda video, numero del contenuto di Studia (l'id di YouTube resta sul server)
            y = {'tipo': 'video', 'titolo': z['titolo'], 'video': int(z['video'])}
            if z.get('sottotitoli'): y['sottotitoli'] = z['sottotitoli']
            if z.get('domanda'): y['domanda'] = domanda_pulita(z['domanda'])
            sz.append(y); continue
        if z.get('tipo') == 'domanda':   # v0.241.0 (fase G5): domanda come scheda a sé (scelta, Likert o aperta)
            sz.append({'tipo': 'domanda', 'titolo': z['titolo'], 'domanda': domanda_pulita(z['domanda'])}); continue
        y = {'titolo': z['titolo'], 'testo': z['testo']}
        if z.get('lunga'): y['lunga'] = True
        if z.get('misura') in ('piccolo', 'grande'): y['misura'] = z['misura']
        sz.append(y)
    return {'registrazione': L.get('registrazione') or '', 'sezioni': sz}

def testi_schede(righe, num, oggi, err):
    """Le righe della mappa sui satelliti con «leggi» o «strategia»: se il satellite ha le sue schede o la sua strategia in un file di testi/
    (Corso Standard ABA: testi/aba-*.json, leggi e strategie; galassia LUISS: testi/luiss-*.json, solo strategie) il campo va lì, con fonte
    «docente» e stato «corretto» e in verifica.prima il testo di prima (quello della fonte, che resta anche dopo più correzioni: importa_aba.py
    lo confronta con docs/corso-standard-aba/ per non perdere la correzione); altrimenti resta nella riga e finisce in content/mappa.json.
    null = tolte: nel file restano come «corretto» con sezioni vuote (strategia vuota), così importa_aba.py non le rimette.
    Restituisce (righe senza i campi riportati in testi/, {tipo: oggetto del file} dei file cambiati, righe da stampare)."""
    T, out, ch = {}, [], set()
    def obj(t):
        if t not in T: T[t] = copy.deepcopy(testi.file_intero(t))
        return T[t]
    def dove(sid, campo):
        for t in testi.ABA:
            if any(x['id'] == sid for x in obj(t).get('satelliti') or []): return t
        if campo == 'strategia':
            L = [t for t in testi.LUISS if t != 'luiss-partenza']   # il Test di partenza non ha satelliti suoi
            for t in L:
                if sid in (obj(t).get('strategie') or {}): return t
            for t in L:
                if any(v.get('sat') == sid for v in obj(t).get('voci') or []): return t
        return None
    def prima(old, valore):
        v = old.get('verifica') or {}
        return v['prima'] if old.get('stato') == 'corretto' and 'prima' in v else valore
    nuove = []
    for r in righe:
        d = r.get('dati') or {}
        if r.get('ambito') != 'mappa' or r.get('tipo') != 'satellite' or r.get('tolto') or not ('leggi' in d or 'strategia' in d):
            nuove.append(r); continue
        d = dict(d); sid = r['id']
        if 'leggi' in d and (t := dove(sid, 'leggi')):
            L = obj(t).setdefault('leggi', {}); old = L.get(sid) or {}
            vecchio = norm_leggi(old) if old else {'registrazione': '', 'sezioni': []}
            nuovo = norm_leggi(d['leggi'])
            if nuovo != vecchio:
                L[sid] = {'fonte': 'docente', 'stato': 'corretto', 'origine': old.get('origine', ''), **nuovo,
                          'verifica': {'chi': 'gestionale', 'quando': oggi, 'nota': f'dal gestionale, versione {num}', 'prima': prima(old, vecchio)}}
                ch.add(t); out.append(f"  ~ «Leggi e guarda» di {sid} ({t}): {len(nuovo['sezioni'])} schede" + (' (tolte)' if not nuovo['sezioni'] else ''))
            del d['leggi']
        if 'strategia' in d and (t := dove(sid, 'strategia')):
            G = obj(t).setdefault('strategie', {}); old = G.get(sid) or {}
            v = (d['strategia'] or '').strip()
            if v != (old.get('valore') or ''):
                G[sid] = {'valore': v, 'fonte': 'docente', 'stato': 'corretto',
                          'verifica': {'chi': 'gestionale', 'quando': oggi, 'nota': f'dal gestionale, versione {num}', 'prima': prima(old, old.get('valore') or '')}}
                ch.add(t); out.append(f"  ~ strategia di {sid} ({t})" + (' (tolta)' if not v else ''))
            del d['strategia']
        if d or r.get('nuovo'): nuove.append({**r, 'dati': d})   # senza altri campi la riga non tocca content/mappa.json
    return nuove, {t: T[t] for t in ch}, out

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

def di_enti(righe):
    """righe che sono di un ente (v0.213.2): restano solo sul server, mai nei file pubblici del repository. Stesse regole di private.con_ente
    (20270131090000_dextera_ente_materie.sql): galassie con dati.ente e il loro contenuto; corsi con dati.ente e, seguendo il genitore, ciò
    che contengono; domande dei loro passi; casi con dati.ente."""
    gal = {r['id'] for r in righe if r.get('ambito') == 'catalogo' and (r.get('dati') or {}).get('ente')}
    M = {r['id']: r for r in righe if r.get('ambito') == 'mappa'}
    def gen(r):
        d = r.get('dati') or {}
        return d.get('genitore') or (r['id'].split('.')[0] if r.get('tipo') == 'passo' else None)
    own = {i for i, r in M.items() if r.get('tipo') == 'corso' and (r.get('dati') or {}).get('ente')}
    for _ in range(4):
        own |= {i for i, r in M.items() if r.get('tipo') != 'corso' and gen(r) in own}
    # anche il prefisso dell'id (obbligatorio per le righe degli enti): «<ente>-», «q.<ente>-», «q.dx.<ente>-», «<modulo>.<ente>-»
    EN = {(r.get('dati') or {}).get('ente') for r in righe} - {None, ''}
    def pref(a, i):
        for e in EN:
            if a == 'mappa' and i.startswith(e + '-'): return True
            if a == 'domande' and (i.startswith('q.' + e + '-') or i.startswith('q.dx.' + e + '-')): return True
            if a == 'casi' and '.' in i and i.split('.', 1)[1].startswith(e + '-'): return True
        return False
    def ente(r):
        a, d = r.get('ambito'), r.get('dati') or {}
        if a in ('mappa', 'domande', 'casi') and pref(a, r['id']): return True
        if a == 'catalogo': return r['id'] in gal
        if a == 'mappa': return r['id'] in own
        if a == 'domande': return d.get('passo') in own
        if a == 'casi': return bool(d.get('ente'))
        return a in gal
    return [r for r in righe if ente(r)]

def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if len(args) != 1: raise SystemExit(__doc__)
    V = json.load(open(args[0], encoding='utf-8'))
    righe = V.get('struttura') if isinstance(V, dict) else None
    if not isinstance(righe, list): raise SystemExit('Il file non è una versione esportata dal gestionale (manca «struttura»).')
    E = di_enti(righe)
    if E:
        ids = {(r.get('ambito'), r.get('id')) for r in E}
        righe = [r for r in righe if (r.get('ambito'), r.get('id')) not in ids]
        print(f'Saltate {len(E)} righe degli enti (galassie, materie, domande e casi degli enti restano solo sul server).')
    idx = json.load(open(os.path.join(C, 'index.json')))
    mappa = json.load(open(os.path.join(C, 'mappa.json')))
    idx0 = copy.deepcopy(idx)
    files = {x['id']: x['file'] for x in idx.get('percorsi', []) if x.get('file')}
    perc = {pid: json.load(open(os.path.join(C, f))) for pid, f in files.items()}
    m0, p0 = copy.deepcopy(mappa), copy.deepcopy(perc)
    # catalogo (v0.175.0): voci cambiate, nuove e tolte; un percorso senza file che riceve nodi (nuovo, o Fisioterapia) ha il suo file
    errc, _ = applica_catalogo(idx.setdefault('percorsi', []), righe)
    con_nodi = {r.get('ambito') for r in righe if r.get('tipo') in LV and not r.get('tolto')}
    for x in idx['percorsi']:
        if x['id'] not in files and x['id'] in con_nodi:
            x['file'] = 'percorsi/' + x['id'] + '.json'; files[x['id']] = x['file']
            perc[x['id']] = {'formato': 1, 'id': x['id'], 'nome': x['nome'], 'nodi': []}; p0[x['id']] = copy.deepcopy(perc[x['id']]); p0[x['id']]['version'] = 0
            if x['file'] not in idx.setdefault('files', []): idx['files'].append(x['file'])
    for k in [k for k in files if k not in {x['id'] for x in idx['percorsi']}]: del files[k]; perc.pop(k, None); p0.pop(k, None)
    altri = sorted({r.get('ambito') for r in righe} - {'mappa', 'catalogo'} - set(files))
    altri = [a for a in altri if a not in ('domande', 'casi')]
    oggi = (V.get('il') or datetime.date.today().isoformat())[:10]
    righe, TS, txs = testi_schede(righe, V.get('numero', '?'), oggi, errc)   # v0.230.0: schede e strategie che stanno in testi/
    err = errc + applica(mappa, perc, righe)
    TX, txt = testi_domande(righe, mappa, V.get('numero', '?'), oggi, err)
    for t, o in TS.items():
        if t in TX: err.append(f'testi/{t}.json cambia sia per le schede sia per le domande: rilancia lo script dopo il primo --applica')
        else: TX[t] = o
    txt = txs + txt
    print(f"Versione {V.get('numero', '?')} del gestionale ({V.get('il', '')[:10]}): {len(V['struttura'])} righe.")
    for e in err: print('  ! ' + e)
    for a in altri: print(f'  ! percorso «{a}» non è nel catalogo di content/index.json: righe saltate')
    cambiati = []
    if mappa != m0: cambiati.append('mappa.json')
    cambiati += [files[pid] for pid in perc if perc[pid] != p0[pid]]
    cat_cambiato = [x for x in idx['percorsi']] != idx0.get('percorsi', [])
    if cat_cambiato:
        a = {x['id']: x for x in idx0.get('percorsi', [])}
        for x in idx['percorsi']:
            if x['id'] not in a: print(f"  + percorso {x['id']} «{x.get('nome', '')}»")
            elif x != a[x['id']]: print(f"  ~ percorso {x['id']}: " + ', '.join(sorted(k for k in set(x) | set(a[x['id']]) if x.get(k) != a[x['id']].get(k))))
        for k in a:
            if k not in {x['id'] for x in idx['percorsi']}: print(f'  - percorso {k} (tolto dal catalogo; il file resta)')
        if [x['id'] for x in idx['percorsi']] != [x['id'] for x in idx0.get('percorsi', [])]: print('  ordine del catalogo: ' + ', '.join(x['id'] for x in idx['percorsi']))
    if not cambiati and not TX and not cat_cambiato:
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
    for x in txt: print(x)
    tutti = cambiati + ['testi/' + t + '.json' for t in sorted(TX)] + (['index.json (catalogo)'] if cat_cambiato else [])
    if '--applica' not in sys.argv:
        print('\nFile che cambierebbero: ' + ', '.join(tutti) + '. Per scriverli aggiungi --applica.'); return
    for t, o in TX.items():
        o['version'] = o.get('version', 0) + 1; testi.scrivi_file(t, o)
    if 'mappa.json' in cambiati:
        mappa['version'] = m0.get('version', 0) + 1
        open(os.path.join(C, 'mappa.json'), 'w', encoding='utf-8').write(dump_mappa(mappa) + '\n')
    for pid, P in perc.items():
        if files[pid] not in cambiati and 'mappa.json' not in cambiati: continue
        if not P.get('nodi') and p0[pid].get('version') == 0: continue  # percorso nuovo ancora vuoto: niente file
        P['version'] = p0[pid].get('version', 0) + 1
        if isinstance(P.get('mappa'), dict): P['mappa']['version'] = mappa.get('version')
        P['rilascio'] = {'numero': V.get('numero'), 'pubblicato_il': (V.get('il') or '')[:10], 'da': 'gestionale'}
        open(os.path.join(C, files[pid]), 'w', encoding='utf-8').write(json.dumps(P, ensure_ascii=False, indent=1) + '\n')
    if 'domande' in TX and 'domande.json' not in idx.get('files', []): idx.setdefault('files', []).append('domande.json')
    idx['version'] = idx.get('version', 0) + 1
    open(os.path.join(C, 'index.json'), 'w', encoding='utf-8').write(json.dumps(idx, ensure_ascii=False, indent=1) + '\n')
    print('\nScritti: ' + ', '.join(tutti) + f" e content/index.json (contenuti {idx['version']}). Controllo tutto con testi.py…")
    subprocess.run([sys.executable, os.path.join(HERE, 'testi.py')], check=True)

if __name__ == '__main__':
    main()

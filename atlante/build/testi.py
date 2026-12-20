"""Testi anatomici verificabili: legge testi/ e li applica ai file generati.

Ogni dato anatomico (nome, descrizione, origine, inserzione, azione, innervazione, testi di gruppi e casi) sta in testi/,
con id stabile, valore, fonte e stato di verifica; le correzioni alla fonte stanno in testi/correzioni.json, ognuna con
il motivo. atlante/dati.json e content/ sono generati: non si correggono mai a mano.

Uso:  python3 atlante/build/testi.py
      1. applica testi e correzioni ad atlante/dati.json (nomi, descrizioni, schede dei muscoli, aree di origine e
         inserzione, gruppi di muscoli e strati dell'encefalo, parti da specchiare). Non serve Blender: si parte dal
         dati.json esistente e tutto è idempotente (si può rifare quante volte si vuole);
      2. scrive content/nervi-cranici.json, content/neuro-strutture.json e content/lezioni.json (dati del percorso:
         reperi con nome, descrizione e osso del 2D; per ogni struttura della mappa l'id della sua voce in testi/;
         stato dei dati già verificati, corretti o segnalati);
      3. rifà i moduli 2D (node proietta_2d.mjs, poi contenuti_2d.py) e aumenta le versioni dei file cambiati
         e quella di content/index.json.
Gli altri script (za_dati.py, contenuti_2d.py) importano questo modulo per leggere i testi.
"""
import json, re, os, sys, subprocess, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
TESTI = os.path.join(ROOT, 'testi')
TIPI = ['muscoli', 'ossa', 'reperi', 'encefalo', 'torace', 'nervi-cranici', 'gruppi', 'casi', 'neuro']
# test d'ingresso UCBM (fase 6): un file per materia, testi/ucbm-<materia>.json (quesiti, non dati anatomici)
UCBM = sorted(f[:-5] for f in os.listdir(TESTI) if f.startswith('ucbm-') and f.endswith('.json'))
# corsi a quiz del percorso MCB (rilascio 2: Patologia e clinica): testi/mcb-<corso>.json, stesso formato dei file UCBM
MCB = sorted(f[:-5] for f in os.listdir(TESTI) if f.startswith('mcb-') and f.endswith('.json'))
# galassia «Test di ammissione LUISS» (9/12/2026): testi/luiss-<pianeta>.json (quesiti dei satelliti) e testi/luiss-partenza.json (Test di partenza)
LUISS = sorted(f[:-5] for f in os.listdir(TESTI) if f.startswith('luiss-') and f.endswith('.json'))
# Corso Standard ABA (galassia «Test di ammissione LUISS con Docente», 18/12/2026): testi/aba-<sistema>.json, scritti da importa_aba.py
ABA = sorted(f[:-5] for f in os.listdir(TESTI) if f.startswith('aba-') and f.endswith('.json'))
TIPI += UCBM + MCB + LUISS + ABA
# domande scritte nel gestionale per i passi dell'anatomia e riportate nei file (importa_struttura.py): testi/domande.json, se c'è
DOMANDE = ['domande'] if os.path.exists(os.path.join(TESTI, 'domande.json')) else []
TIPI += DOMANDE
STATI = ['da verificare', 'verificato', 'corretto', 'segnalato']
FONTI = ['Z-Anatomy', 'TA2', 'AI', 'docente', 'lezione']   # lezione: materiale del corso (guida e slide del docente)

_cache = {}
def carica(tipo):
    """voci di testi/<tipo>.json (con 'correzioni' le correzioni alla fonte)"""
    if tipo not in _cache: _cache[tipo] = json.load(open(os.path.join(TESTI, tipo + '.json')))
    return _cache[tipo]['voci']
# Ogni valore letto da val() porta con sé l'id del suo dato (<voce>.<campo>): scrivendo i file generati si annota dove finisce
# (content/fonti.json). Il gestionale lo usa quando l'amministratore accetta la correzione di un docente: salva i punti esatti
# dei contenuti da cambiare, e l'app li corregge al caricamento (js/correzioni.js) finché la correzione non entra in testi/.
class _Str(str): pass
class _Lst(list): pass
def _tag(x, did):
    if isinstance(x, str): t = _Str(x)
    elif isinstance(x, list): t = _Lst(x)
    else: return x
    t.did = did; return t
def val(voce, campo, default=None):
    d = voce.get('dati', {}).get(campo)
    return _tag(d['valore'], voce['id'] + '.' + campo) if d else default
FONTI_MAP = {}
def registra(rel, obj, path=()):
    """annota in FONTI_MAP i valori di testi/ dentro obj (file rel, percorso delle chiavi)"""
    if isinstance(obj, (_Str, _Lst)): FONTI_MAP.setdefault(obj.did, []).append([rel, *path]); return
    if isinstance(obj, dict):
        for k, v in obj.items(): registra(rel, v, path + (k,))
    elif isinstance(obj, list):
        for i, v in enumerate(obj): registra(rel, v, path + (i,))
def scrivi_fonti():
    files = sorted({p[0] for L in FONTI_MAP.values() for p in L})
    fi = {f: i for i, f in enumerate(files)}
    out = {'files': files, 'd': {d: [[fi[p[0]], *p[1:]] for p in L] for d, L in sorted(FONTI_MAP.items())}}
    path = os.path.join(ROOT, 'content/fonti.json')
    try: old = json.load(open(path))
    except Exception: old = None
    if old != out: json.dump(out, open(path, 'w'), ensure_ascii=False, separators=(',', ':')); print('scritto content/fonti.json')
DATI_MEM = None
def per_ref(tipo):
    return {v['ref']: v for v in carica(tipo)}
def scrivi_file(tipo, obj):
    """riscrive testi/<tipo>.json nel formato del repository: una voce per riga di intestazione, un dato per riga"""
    L = ['{']
    for k, v in obj.items():
        if k != 'voci': L.append(' %s: %s,' % (json.dumps(k), json.dumps(v, ensure_ascii=False)))
    L.append(' "voci": [')
    for i, vo in enumerate(obj['voci']):
        fine = ',' if i < len(obj['voci']) - 1 else ''
        if 'dati' not in vo: L.append('  ' + json.dumps(vo, ensure_ascii=False) + fine); continue
        head = {k: v for k, v in vo.items() if k != 'dati'}
        L.append('  ' + json.dumps(head, ensure_ascii=False)[:-1] + ', "dati": {')
        items = list(vo['dati'].items())
        for j, (c, d) in enumerate(items):
            L.append('   %s: %s%s' % (json.dumps(c), json.dumps(d, ensure_ascii=False), ',' if j < len(items) - 1 else ''))
        L.append('  }}' + fine)
    L += [' ]', '}']
    open(os.path.join(TESTI, tipo + '.json'), 'w').write('\n'.join(L) + '\n')
    _cache.pop(tipo, None)
def file_intero(tipo):
    carica(tipo); return _cache[tipo]
def correzioni(tipo=None):
    return [c for c in carica('correzioni') if tipo is None or c['tipo'] == tipo]

# ---------------------------------------------------------------- correzioni alla fonte
def refuso(t):
    """refusi della traduzione italiana di TA2 (una sostituzione per testo, come prima)"""
    if not isinstance(t, str): return t
    for c in correzioni('refuso'):
        if c['cerca'] in t: return t.replace(c['cerca'], c['sostituisci'])
    return t

KIND = re.compile(r'\.([oe])\d*[rl]$')
def correggi_aree(mus, ordine):
    """Aree di origine (o) e inserzione (e) dei muscoli. Si riparte ogni volta dalla fonte (il tipo dell'area è nel suo
    nome: .o… origine, .e… inserzione) e si applicano le correzioni nell'ordine del file: così è idempotente.
    ordine: nomi delle parti nell'ordine del modello (per tenere le liste nello stesso ordine di sempre)."""
    pos = {n: i for i, n in enumerate(ordine)}
    cs = [c for c in correzioni() if c['tipo'] in ('inverti_aree', 'aree_origine', 'sposta_aree')]
    for r, m in mus.items():
        aree = sorted(set(m['o']) | set(m['e']), key=lambda a: pos.get(a, len(pos)))
        o = [a for a in aree if KIND.search(a).group(1) == 'o']; e = [a for a in aree if KIND.search(a).group(1) == 'e']; fix = False
        for c in cs:
            if c['muscolo'] != r: continue
            if c['tipo'] == 'inverti_aree': o, e = e, o; fix = True
            elif c['tipo'] == 'aree_origine':
                st = [a for a in e if a.startswith(c['prefisso'])]
                if st: e = [a for a in e if a not in st]; o = o + st; fix = True
            elif c['tipo'] == 'sposta_aree':
                for a, dove in c['aree'].items():
                    da, a_ = (e, o) if dove == 'o' else (o, e)
                    if a in da: da.remove(a); a_.append(a); fix = True
        m['o'], m['e'] = o, e
        if fix: m['fix'] = 1
        else: m.pop('fix', None)

# ---------------------------------------------------------------- applicazione ad atlante/dati.json
B = lambda n: re.sub(r'\.(?:[oe]\d*[rl]|[rl]|[a-z])$', '', n)

def card_of(v):
    c = {}
    for k, campo in (('ot', 'origine'), ('it', 'inserzione'), ('a', 'azione'), ('nv', 'innervazione'), ('nota', 'nota')):
        x = val(v, campo)
        if x: c[k] = x
    return c

def schede_muscoli(mus):
    """nome, nome latino e scheda (origine, inserzione, azione, innervazione) di ogni muscolo"""
    for v in carica('muscoli'):
        m = mus.get(v['ref'])
        if not m: continue
        if val(v, 'nome'): m['n'] = val(v, 'nome')
        m['la'] = val(v, 'latino', m.get('la', ''))
        c = card_of(v)
        if c: m['card'] = c

def nomi(D):
    """nomi italiani e latini di ossa, reperi, strutture dell'encefalo e del torace; poi i refusi di TA2 su tutti i nomi"""
    for tipo in ('ossa', 'reperi', 'encefalo', 'torace'):
        for v in carica(tipo):
            if v['ref'] in D['names'] and val(v, 'nome'):
                D['names'][v['ref']][0] = val(v, 'nome')
                if val(v, 'latino') is not None: D['names'][v['ref']][1] = val(v, 'latino')
    for v in D['names'].values(): v[0] = refuso(v[0])
    for m in D['mus'].values(): m['n'] = refuso(m['n'])

def descrizioni(D):
    """desc: testo breve per nome inglese senza lato (ossa, reperi, encefalo, midollo, meningi, cuore, vasi, polmoni). Una struttura
    dell'encefalo senza descrizione propria prende quella del suo gruppo nella fonte (gruppo.fonte.*)."""
    osso = {v['ref']: val(v, 'descrizione') for v in carica('ossa') if val(v, 'descrizione')}
    enc = {v['ref']: val(v, 'descrizione') for v in carica('encefalo') if val(v, 'descrizione')}
    rep = {v['ref']: val(v, 'descrizione') for v in carica('reperi') if val(v, 'descrizione')}
    fonte = {v['ref']: val(v, 'descrizione') for v in carica('gruppi') if v['id'].startswith('gruppo.fonte.')}
    tor = {v['ref']: val(v, 'descrizione') for v in carica('torace') if val(v, 'descrizione') and not v.get('solo2d')}
    desc = {}
    for n, v in D['objs'].items():
        b = B(n)
        if b in desc: continue
        if v[0] == 'ossa': t = osso.get(b)
        elif v[0] in ('encefalo', 'midollo', 'meningi'): t = enc.get(b) or fonte.get(v[2])
        elif v[0] in ('vasi', 'visceri'): t = tor.get(b) or enc.get(b)  # cuore, vasi, polmoni; ipofisi ed epifisi stanno nei visceri
        else: t = enc.get(b)
        if t: desc[b] = t
    for l in D['lm']:
        if l[0] in rep: desc[l[0]] = rep[l[0]]
        elif l[0] in enc: desc[l[0]] = enc[l[0]]
    D['desc'] = desc

def gruppi_atlante(D):
    """gruppi di muscoli (COMBO), strati dell'encefalo (ST) e parti da specchiare, letti da atlante.js"""
    G = carica('gruppi')
    D['combo'] = {v['ref']: {'n': val(v, 'nome'), 'la': val(v, 'latino'), 'mus': val(v, 'membri'), **({'fly': v['vista']} if v.get('vista') else {}), 't': val(v, 'descrizione')}
                  for v in G if v['id'].startswith('gruppo.muscoli.')}
    D['strati'] = [{'n': val(v, 'nome'), 't': val(v, 'descrizione')} for v in sorted((v for v in G if v['id'].startswith('gruppo.strato-encefalo.')), key=lambda v: v['ref'])]
    D['specchia'] = {c['parte']: c['da'] for c in correzioni('specchia')}
    # strati dei due apparati nell'atlante (SYS in atlante.js): nome e testo di ogni strato
    D['sistemi'] = {}
    for v in G:
        if v['id'].startswith('gruppo.strato-cuore.') or v['id'].startswith('gruppo.strato-polmoni.'):
            D['sistemi'].setdefault(v['sistema'], {})[v['ref']] = {'n': val(v, 'nome'), 't': val(v, 'descrizione')}

def applica(D):
    """tutti i testi e le correzioni su un dati.json (anche già generato: idempotente)"""
    schede_muscoli(D['mus'])
    nomi(D)
    descrizioni(D)
    correggi_aree(D['mus'], list(D['objs']))
    gruppi_atlante(D)

# ---------------------------------------------------------------- testi per i moduli 2D
def gruppo_ossa(g):
    v = next(x for x in carica('gruppi') if x['id'] == 'gruppo.ossa.' + g)
    return {'n': val(v, 'nome'), 'l': val(v, 'latino'), 'r': val(v, 'regione'), 'f': val(v, 'descrizione'), 'k': val(v, 'clinica')}
def gruppi_encefalo():
    out = {}
    for v in carica('gruppi'):
        if not v['id'].startswith('gruppo.encefalo.'): continue
        g = {'n': val(v, 'nome'), 'l': val(v, 'latino'), 'r': val(v, 'regione'), 'col': v['col']}
        if val(v, 'in_breve'): g['q'] = val(v, 'in_breve')
        g['f'] = val(v, 'descrizione'); g['k'] = val(v, 'clinica'); out[v['ref']] = g
    return out
def casi(modulo):
    out = []
    for v in carica('casi'):
        if v['modulo'] != modulo: continue
        c = {'id': v['caso'], 'clues': [val(v, 'indizio_%d' % i) for i in range(1, 10) if val(v, 'indizio_%d' % i)], 'a': val(v, 'risposta'), 'opts': _tag(list(val(v, 'opzioni')), v['id'] + '.opzioni')}
        if v.get('muscolo'): c['mid'] = v['muscolo']
        if v.get('struttura'): c['bid'] = v['struttura']
        c['r'] = val(v, 'spiegazione'); out.append(c)
    return out
def gruppi_modulo(mod):
    """gruppi di un modulo 2D di apparato (cuore, polmoni): id → testi come nel contenuto (n, l, r, col, q, f, k)"""
    out = {}
    for v in carica('gruppi'):
        if v.get('modulo') != mod or not v['id'].startswith('gruppo.' + mod + '.'): continue
        g = {'n': val(v, 'nome'), 'l': val(v, 'latino'), 'r': val(v, 'regione'), 'col': v['col']}
        if val(v, 'in_breve'): g['q'] = val(v, 'in_breve')
        g['f'] = val(v, 'descrizione')
        if val(v, 'clinica'): g['k'] = val(v, 'clinica')
        out[v['ref']] = g
    return out
def desc_torace(n):
    v = per_ref('torace').get(n)
    return val(v, 'descrizione') if v else None
def nervi():
    return [{'n': v['numero'], 'nm': val(v, 'nome'), 't': val(v, 'tipo'), 'f': val(v, 'funzione')} for v in carica('nervi-cranici')]

# ---------------------------------------------------------------- scrittura con versioni
def _senza_versione(o): return {k: v for k, v in o.items() if k != 'version'} if isinstance(o, dict) else o
def scrivi_versionato(path, obj, **dump):
    """scrive obj; se il contenuto è cambiato aumenta 'version' (altrimenti tiene quella di prima). True se cambiato."""
    try: old = json.load(open(path))
    except Exception: old = None
    registra(os.path.relpath(path, ROOT), obj)
    changed = old is None or _senza_versione(old) != _senza_versione(obj)
    obj = {'version': ((old or {}).get('version', 0) + 1) if changed else old.get('version', 1), **_senza_versione(obj)}
    if changed: json.dump(obj, open(path, 'w'), ensure_ascii=False, **(dump or {'separators': (',', ':')}))
    return changed

def contenuti_piccoli():
    a = scrivi_versionato(os.path.join(ROOT, 'content/nervi-cranici.json'), {'items': nervi()}, indent=1)
    b = scrivi_versionato(os.path.join(ROOT, 'content/neuro-strutture.json'), {'items': gruppi_encefalo()}, indent=1)
    return a or b

def lezioni():
    """content/lezioni.json: ciò che le lezioni del percorso leggono oltre a content/corpo.json (sezioni 3 e 12)"""
    p = os.path.join(ROOT, 'content/mappa.json')
    if not os.path.exists(p): return False
    M = json.load(open(p)); C = json.load(open(os.path.join(ROOT, 'content/corpo.json')))
    ossa2d = {s['id'] for s in C['structures']}
    usati = set()
    for pl in M['corsi'][0]['pianeti']:
        for s in pl['satelliti']:
            for ps in s['passi']:
                if isinstance(ps['strutture'], list): usati |= set(ps['strutture'])
    voci = {}
    rep = {v['id']: v for v in carica('reperi')}
    oss = {v['id']: v for v in carica('ossa')}; enc = {v['id']: v for v in carica('encefalo')}
    reperi = {}
    for i in sorted(usati):
        if i.startswith('r.'):
            v = rep.get('repere.' + i[2:])
            if not v: continue
            src = v
            if v.get('vedi'): src = oss.get(v['vedi']) or enc.get(v['vedi']) or v
            ref = re.sub(r'\.[rl]$', '', v.get('osso') or '')
            o = 'o.teeth' if 'tooth' in ref.lower() else 'o.' + slug(ref)
            nome = val(src, 'nome') or v['ref']
            reperi[i] = {'n': nome, 'l': val(src, 'latino') or '', 'd': val(src, 'descrizione') or '', 'o': o if o in ossa2d else None}
            voci[i] = src['id']
        elif i.startswith('o.'): voci[i] = 'osso.' + i[2:]
        else: voci[i] = 'muscolo.' + i
    # corso di neurologia: testi delle voci (n.<voce>) e casi clinici del modulo neuro
    neuro = {}
    for co in M['corsi'][1:]:
        for pl in co['pianeti']:
            for s in pl['satelliti']:
                for ps in s['passi']:
                    if isinstance(ps['strutture'], list): usati |= {i for i in ps['strutture'] if i.startswith('n.')}
    for v in carica('neuro'):
        i = 'n.' + v['id'][6:]
        if i not in usati: continue
        n = {'n': val(v, 'nome'), 'd': val(v, 'dove') or '', 'f': val(v, 'funzione') or ''}
        if val(v, 'lesione'): n['le'] = val(v, 'lesione')
        if val(v, 'connessioni'): n['c'] = val(v, 'connessioni')
        if v.get('figura'): n['fig'] = v['figura']
        if v.get('ref'): n['ref'] = v['ref']
        neuro[i] = n; voci[i] = v['id']
    casi_neuro = [{**c, 'src': 'neuro'} for c in casi('neuro')]
    # corsi di cuore e vasi e del respiratorio (fase 6): strutture c.<slug> e p.<slug> dei moduli 2D, testi in testi/torace.json
    tor = {v['id'][7:]: v for v in carica('torace')}
    for co in M['corsi']:
        if co.get('modulo') not in ('cuore', 'polmoni'): continue
        for pl in co['pianeti']:
            for s in pl['satelliti']:
                for ps in s['passi']:
                    for i in ps['strutture'] if isinstance(ps['strutture'], list) else []:
                        if i[2:] in tor: voci[i] = 'torace.' + i[2:]
    # test UCBM: quesiti q.<materia>.<argomento>.<n> → voce ucbm.<materia>.<argomento>.<n>
    for t in UCBM:
        for v in carica(t): voci['q.' + v['id'][5:]] = v['id']
    # corsi a quiz MCB: quesiti q.mcb.<corso>.<argomento>.<n> → voce mcb.<corso>.<argomento>.<n>
    for t in MCB:
        for v in carica(t): voci['q.' + v['id']] = v['id']
    # galassia LUISS: quesiti q.luiss.<argomento>.<n> → voce luiss.<argomento>.<n> (anche quelli del Test di partenza, q.luiss.dt.<n>)
    for t in LUISS:
        for v in carica(t): voci['q.' + v['id']] = v['id']
    # domande del gestionale: quesiti q.dx.<satellite>.<n> → voce domanda.dx.<satellite>.<n>
    for t in DOMANDE:
        for v in carica(t): voci['q.' + v['id'][8:]] = v['id']
    stati = {}
    for t in TIPI:
        for v in carica(t):
            for c, d in v.get('dati', {}).items():
                if d['stato'] != 'da verificare':
                    q = (d.get('verifica') or {}).get('quando')
                    stati[v['id'] + '.' + c] = [d['stato'], q] if q else [d['stato']]
    return scrivi_versionato(os.path.join(ROOT, 'content/lezioni.json'), {'voci': voci, 'reperi': reperi, 'stati': stati, 'neuro': neuro, 'casi_neuro': casi_neuro})

PASSI_UCBM = [(1, 'concetti', 'Concetti'), (2, 'applicazione', 'Applicazione'), (3, 'test', 'Quesiti del test')]
PASSI_MCB = [(1, 'concetti', 'Concetti'), (2, 'applicazione', 'Applicazione'), (3, 'test', "Quesiti d'esame")]
PASSI_LUISS = [(1, 'concetti', 'Il metodo'), (2, 'applicazione', 'Esercizi'), (3, 'test', 'Quesiti come nel test')]
def ucbm():
    """content/ucbm.json: quesiti del test d'ingresso UCBM (testi/ucbm-*.json) e passi dei satelliti del corso 'ucbm'."""
    return quiz('ucbm', UCBM, r'^ucbm\.[a-z]{2,4}\.[a-z0-9]{2,20}\.\d{2}$', lambda i: 'q.' + i[5:], PASSI_UCBM, 'test UCBM')

def mcb():
    """content/mcb-<corso>.json: corsi a quiz del percorso MCB (testi/mcb-<corso>.json), uno per file; quesiti q.mcb.<corso>.<arg>.<n>."""
    ch = False
    for t in MCB:
        ch = quiz(t, [t], r'^mcb\.[a-z]{2,4}\.[a-z0-9]{2,20}\.\d{2}$', lambda i: 'q.' + i, PASSI_MCB, 'MCB ' + t[4:]) or ch
    return ch

def luiss():
    """content/luiss.json: galassia «Test di ammissione LUISS». Quesiti e passi dei satelliti (testi/luiss-<pianeta>.json, 3 o 4 opzioni),
    riquadri «Strategia» dei satelliti (strategie) e prove intere (prove: il Test di partenza da testi/luiss-partenza.json, ordine fisso)."""
    if not LUISS: return False
    sat_t = [t for t in LUISS if t != 'luiss-partenza']
    strategie, err = {}, []
    for t in sat_t:
        carica(t)
        for s_, d in (_cache[t].get('strategie') or {}).items():
            if d.get('stato') == 'corretto' and not str(d.get('valore') or '').strip(): continue   # v0.230.0: tolta dal gestionale
            if d.get('stato') not in STATI or d.get('fonte') not in FONTI or not str(d.get('valore') or '').strip(): err.append(f'{t}: strategia di {s_} non valida')
            strategie[s_] = d['valore']
    prove = {}
    if 'luiss-partenza' in LUISS:
        V = carica('luiss-partenza')
        ns = [v.get('n') for v in V]
        if sorted(ns) != list(range(1, len(V) + 1)): err.append('luiss-partenza: numeri delle domande (n) non in sequenza')
        prove['partenza'] = {'nome': 'Test di partenza', 'ids': ['q.' + v['id'] for v in sorted(V, key=lambda v: v['n'])]}
    if err: raise SystemExit('testi/luiss non valido:\n  ' + '\n  '.join(err))
    return quiz('luiss', LUISS, r'^luiss\.[a-z]{2,6}\.\d{2}$', lambda i: 'q.' + i, PASSI_LUISS, 'LUISS', nopt=(3, 4),
                extra={'strategie': strategie, 'prove': prove})

PASSI_ABA = PASSI_LUISS
def domanda_ok(d):
    """v0.241.0: scelta {d, o (2–5, diverse), x}, Likert {k:'likert', d, min, max} o aperta {k:'aperta', d}"""
    if not isinstance(d, dict) or not str(d.get('d') or '').strip(): return False
    if d.get('k') in ('likert', 'aperta'): return True
    o = d.get('o')
    return isinstance(o, list) and 2 <= len(o) <= 5 and len({str(x).strip().lower() for x in o}) == len(o)


def domanda_pulita(d):
    if d.get('k') == 'likert': return {x: d[x] for x in ('k', 'd', 'min', 'max') if d.get(x)}
    if d.get('k') == 'aperta': return {x: d[x] for x in ('k', 'd') if d.get(x)}
    return {x: d[x] for x in ('d', 'o', 'x') if d.get(x)}


def aba():
    """content/aba.json: Corso Standard ABA, 5 corsi a quiz della mappa (aba-metodo = Livello 1; aba-verbale, aba-quantitativo, aba-logica,
    aba-dati = Livello 2) con lo stesso file. Quesiti q.aba.<argomento>.<n> da testi/aba-*.json (3, 4 o 5 opzioni; ordine fisso, tabella,
    trappola come LUISS; nel passo 1 il concetto è facoltativo: la spiegazione sta in «Leggi e guarda»). I quesiti LUISS riusati
    (satelliti → luiss) restano q.luiss.* in content/luiss.json: si aggiungono al passo 3 se nella LUISS erano nel passo 3, altrimenti al
    passo 2 (revisione pedagogica, 18/12/2026). In più: leggi (schede di «Leggi e guarda» di ogni satellite: registrazione, sezioni
    [{titolo, testo, lunga, misura}]), strategie e prove (il Test di partenza della LUISS, comune a tutta la galassia)."""
    if not ABA: return False
    M = json.load(open(os.path.join(ROOT, 'content/mappa.json')))
    corsi = [c for c in M['corsi'] if c.get('quiz') == 'aba.json']
    if {c['id'] for c in corsi} != set(ABA): raise SystemExit(f"content/mappa.json: i corsi con quiz «aba.json» ({sorted(c['id'] for c in corsi)}) devono essere quelli di testi/aba-*.json ({ABA})")
    LQ = json.load(open(os.path.join(ROOT, 'content/luiss.json')))
    strategie, leggi, piu, err = {}, {}, {}, []
    for t in ABA:
        F = file_intero(t)
        for s_, d in (F.get('strategie') or {}).items():
            if d.get('stato') == 'corretto' and not str(d.get('valore') or '').strip(): continue   # v0.230.0: tolta dal gestionale
            if d.get('stato') not in STATI or d.get('fonte') not in FONTI or not str(d.get('valore') or '').strip(): err.append(f'{t}: strategia di {s_} non valida')
            strategie[s_] = d['valore']
        for s_, L in (F.get('leggi') or {}).items():
            if L.get('stato') not in STATI or L.get('fonte') not in FONTI: err.append(f'{t}: «Leggi e guarda» di {s_} senza stato o fonte validi')
            sz = []
            for z in L.get('sezioni') or []:
                if z.get('tipo') == 'video':   # v0.231.0 (fase 7): scheda video (numero del contenuto di Studia; l'id di YouTube resta sul server)
                    d = z.get('domanda')
                    if not str(z.get('titolo') or '').strip() or not isinstance(z.get('video'), int) or z['video'] < 1: err.append(f'{t}: scheda video non valida in {s_}')
                    elif d and not domanda_ok(d): err.append(f'{t}: domanda sul video non valida in {s_}')
                    y = {'tipo': 'video', 'titolo': z.get('titolo'), 'video': z.get('video')}
                    if z.get('sottotitoli'): y['sottotitoli'] = z['sottotitoli']
                    if d: y['domanda'] = domanda_pulita(d)
                    sz.append(y); continue
                if z.get('tipo') == 'domanda':   # v0.241.0 (fase G5): domanda come scheda a sé (scelta, Likert o aperta)
                    d = z.get('domanda') or {}
                    if not str(z.get('titolo') or '').strip() or not domanda_ok(d): err.append(f'{t}: scheda domanda non valida in {s_}')
                    sz.append({'tipo': 'domanda', 'titolo': z.get('titolo'), 'domanda': domanda_pulita(d)}); continue
                if not str(z.get('titolo') or '').strip() or not str(z.get('testo') or '').strip(): err.append(f'{t}: scheda vuota in {s_}')
                y = {'titolo': z['titolo'], 'testo': z['testo']}
                if z.get('lunga'): y['lunga'] = True
                if z.get('misura') in ('piccolo', 'grande'): y['misura'] = z['misura']   # v0.230.0, editor delle schede (medio = niente)
                sz.append(y)
            # v0.230.0: il server ne accetta fino a 20 (private.schede_ok); l'editor del gestionale avvisa sopra 10
            if len(sz) > 20: err.append(f'{t}: {s_} ha {len(sz)} schede (al massimo 20)')
            elif len(sz) > 10: print(f'  avviso: {t}: {s_} ha {len(sz)} schede (ne sono consigliate al massimo 10)')
            leggi[s_] = {'registrazione': L.get('registrazione') or '', 'sezioni': sz}
        for s_ in F.get('satelliti') or []:
            for q in s_.get('luiss') or []:
                x = LQ['quesiti'].get(q)
                if not x or not x.get('p'): err.append(f"{t}: {s_['id']} riusa {q}, che non è un quesito dei passi della LUISS"); continue
                piu.setdefault(s_['id'], {}).setdefault(3 if x['p'] == 3 else 2, []).append(q)
    P = LQ.get('prove', {}).get('partenza')
    if not P: err.append('content/luiss.json: manca il Test di partenza')
    prove = {'partenza': P}
    # v0.236.0 (fase 11): simulazione 1, simulazione 2 e prova finale (testi/prove-aba.json, da docs/corso-standard-aba/build_prove.py):
    # ids, satellite e area di ogni quesito e la lezione dopo cui si apre; i quesiti devono stare nei passi 2–3 di un satellite della galassia
    pa = os.path.join(TESTI, 'prove-aba.json')
    if os.path.exists(pa):
        nei_passi = {}
        for t in ABA:
            for v in file_intero(t).get('voci') or []:
                if v.get('passo') in (2, 3): nei_passi['q.' + v['id']] = v.get('sat')
        for s_, d in piu.items():
            for q in d.get(2, []) + d.get(3, []): nei_passi[q] = s_
        visti = set()
        for pid, pr in json.load(open(pa))['prove'].items():
            xs = pr.get('quesiti') or []
            if not re.match(r'^[a-z0-9]{2,20}$', pid) or pid == 'partenza': err.append(f'prove-aba: id «{pid}» non valido'); continue
            if not str(pr.get('nome') or '').strip() or not isinstance(pr.get('lezione'), int) or not xs: err.append(f'prove-aba: {pid} senza nome, lezione o quesiti'); continue
            for x in xs:
                q = x.get('id')
                if q not in nei_passi: err.append(f'prove-aba: {pid} usa {q}, che non è nei passi della galassia')
                if q in visti: err.append(f'prove-aba: {q} è in due prove')
                visti.add(q)
                if not x.get('sat') or not x.get('area'): err.append(f'prove-aba: {pid}, {q} senza satellite o area')
            prove[pid] = {'nome': pr['nome'], 'lezione': pr['lezione'], 'ids': [x['id'] for x in xs],
                          'sat': [x['sat'] for x in xs], 'ar': [x['area'] for x in xs]}
    if err: raise SystemExit('testi/aba non valido:\n  ' + '\n  '.join(err[:30]))
    return quiz([c['id'] for c in corsi], ABA, r'^aba\.[a-z0-9]{2,20}\.\d{2}$', lambda i: 'q.' + i, PASSI_ABA, 'Corso Standard ABA', nopt=(3, 4, 5),
                extra={'leggi': leggi, 'strategie': strategie, 'prove': prove}, piu=piu, concetto1=False)

def quiz(cid, tipi, id_re, qid, nomi, label, nopt=(5,), extra=None, piu=None, concetto1=True):
    """content/<mappa → corso → quiz>: quesiti e passi dei satelliti di un corso a quiz della mappa (Test UCBM, corsi MCB).
    La mappa resta scritta a mano senza passi: content.js li aggiunge al caricamento; un pianeta senza passi resta «in arrivo».
    Quesito: d domanda, o 5 opzioni (la prima giusta), s risposte scritte accettate (testi o numeri), c concetto (passo 1),
    x spiegazione, u unità di misura, sat, p passo. Solo LUISS (nopt 3 o 4): f ordine fisso delle opzioni (indici di o, dal campo «ordine»),
    tb tabella {titolo, colonne, righe}, t trappola, ty tipo di quesito; le voci con «prova» (Test di partenza) hanno p 0 e non entrano nei passi,
    ma portano area (ar), tipo di errore (er) e numero (n).
    Corso Standard ABA: cid è l'elenco dei corsi che usano lo stesso file; piu = {satellite: {passo: [quesiti di altri file]}} aggiunti in coda
    ai passi (i quesiti LUISS riusati); concetto1=False: il concetto nel passo 1 è facoltativo."""
    M = json.load(open(os.path.join(ROOT, 'content/mappa.json')))
    cids = cid if isinstance(cid, list) else [cid]
    cos = [c for c in M['corsi'] if c['id'] in cids]
    if not cos: return False
    co = cos[0]
    if any(not c.get('quiz') or c['quiz'] != co['quiz'] for c in cos): raise SystemExit(f"content/mappa.json: i corsi {cids} non hanno lo stesso file dei quesiti (quiz)")
    sats = {s['id'] for c in cos for pl in c['pianeti'] for s in pl['satelliti']}
    err = []; Q = {}; per = {}
    for t in tipi:
        for v in carica(t):
            i = v['id']; q = qid(i)
            if not re.match(id_re, i): err.append(f'{i}: id non valido'); continue
            if v.get('sat') not in sats: err.append(f"{i}: satellite {v.get('sat')}")
            prova = v.get('prova')
            if not prova and v.get('passo') not in (1, 2, 3): err.append(f"{i}: passo {v.get('passo')}")
            o = val(v, 'opzioni') or []
            if not val(v, 'domanda'): err.append(f'{i}: manca la domanda')
            if len(o) not in nopt or len({x.strip().lower() for x in o}) != len(o) or not all(isinstance(x, str) and x.strip() for x in o): err.append(f"{i}: servono {' o '.join(map(str, nopt))} opzioni diverse")
            od = v.get('ordine')
            if od is not None and sorted(od) != list(range(len(o))): err.append(f'{i}: ordine non valido')
            tb = val(v, 'tabella')
            if tb is not None and not (isinstance(tb, dict) and isinstance(tb.get('colonne'), list) and tb['colonne'] and isinstance(tb.get('righe'), list) and tb['righe']
                                       and all(isinstance(r, list) and len(r) == len(tb['colonne']) for r in tb['righe'])): err.append(f'{i}: tabella non valida')
            if nopt == (5,) and (od is not None or tb is not None or val(v, 'trappola')): err.append(f'{i}: ordine, tabella e trappola valgono solo per LUISS')
            if concetto1 and v.get('passo') == 1 and not val(v, 'concetto'): err.append(f'{i}: il passo 1 vuole il concetto')
            if v.get('passo') == 3 and val(v, 'scritta'): err.append(f'{i}: il passo 3 è solo a scelta (formato del test)')
            if not val(v, 'spiegazione'): err.append(f'{i}: manca la spiegazione')
            sc = val(v, 'scritta')
            if sc is not None and (not isinstance(sc, list) or not sc or not all(isinstance(x, (str, int, float)) for x in sc)): err.append(f'{i}: scritta non valida')
            x = {'sat': v['sat'], 'p': 0 if prova else v['passo'], 'd': val(v, 'domanda'), 'o': o, 'x': val(v, 'spiegazione')}
            if val(v, 'concetto'): x['c'] = val(v, 'concetto')
            if sc: x['s'] = sc
            if v.get('unita'): x['u'] = v['unita']
            if od is not None: x['f'] = od
            if tb is not None: x['tb'] = tb
            if val(v, 'trappola'): x['t'] = val(v, 'trappola')
            if v.get('tipo') and nopt != (5,): x['ty'] = v['tipo']
            if v.get('dato') is not None:
                if v['dato'] not in DATO_TIPI: err.append(f"{i}: dato {v['dato']!r} (uno fra {', '.join(DATO_TIPI)})")
                else: x['dr'] = v['dato']
            if prova: x.update({'n': v['n'], 'ar': v.get('area', ''), 'er': v.get('errore', '')}); Q[q] = x; continue
            Q[q] = x; per.setdefault(v['sat'], {}).setdefault(v['passo'], []).append(q)
    if err: raise SystemExit(f'testi/{cid} non valido:\n  ' + '\n  '.join(err[:30]))
    for sat, P in (piu or {}).items():
        if sat not in sats: err.append(f'{sat}: satellite dei quesiti riusati non nella mappa'); continue
        for n, L in P.items():
            dup = set(L) & set(per.get(sat, {}).get(n, []))
            if dup: err.append(f'{sat}: quesiti riusati due volte {sorted(dup)[:3]}')
    if err: raise SystemExit(f'testi/{cids[0]} non valido:\n  ' + '\n  '.join(err[:30]))
    passi = {}
    for sat in sorted(set(per) | set(piu or {})):
        P = per.get(sat, {}); X = (piu or {}).get(sat, {})
        passi[sat] = [{'id': f'{sat}.{n}', 'n': n, 'tipo': tipo, 'nome': nome, 'aspetto': 'q', 'domande': ['scelta', 'nome'] if n < 3 else ['scelta'], 'giochi': [],
                       'strutture': sorted(P.get(n, [])) + list(X.get(n, []))}
                      for n, tipo, nome in nomi if P.get(n) or X.get(n)]
    print(label + ':', len(Q), 'quesiti in', len(passi), 'satelliti')
    return scrivi_versionato(os.path.join(ROOT, 'content', co['quiz']), {'quesiti': Q, 'passi': passi, **(extra or {})})

DATO_TIPI = ('nome', 'data', 'sigla', 'formula', 'elenco')  # v0.275.0: «dato da ricordare» di un quesito (campo dato → dr)

def domande():
    """content/domande.json: domande scritte nel gestionale per i passi dell'anatomia (testi/domande.json, riportate da importa_struttura.py).
    Voce: id domanda.dx.<satellite>.<n>, passo (id del passo della mappa), dati domanda, opzioni (2–6, la prima giusta), spiegazione,
    concetto e scritta facoltativi. Nell'app il quesito è q.dx.<satellite>.<n> e sta tra le strutture del suo passo (mappa.json)."""
    if not DOMANDE: return False
    M = json.load(open(os.path.join(ROOT, 'content/mappa.json')))
    passi = {ps['id']: (s['id'], ps) for co in M['corsi'] if not (co.get('quiz') or co['id'] == 'ucbm')
             for pl in co['pianeti'] for s in pl['satelliti'] for ps in s.get('passi', [])}
    err = []; Q = {}
    for v in carica('domande'):
        i = v['id']; q = 'q.' + i[8:]
        if not re.match(r'^domanda\.dx\.[a-z0-9-]{1,40}\.\d{2,3}$', i): err.append(f'{i}: id non valido'); continue
        if v.get('passo') not in passi: err.append(f"{i}: passo {v.get('passo')}"); continue
        sat, ps = passi[v['passo']]
        if not isinstance(ps.get('strutture'), list) or q not in ps['strutture']: err.append(f"{i}: non è tra le strutture del passo {v['passo']} in content/mappa.json")
        o = val(v, 'opzioni') or []
        if not val(v, 'domanda'): err.append(f'{i}: manca la domanda')
        if not 2 <= len(o) <= 6 or len({str(x).strip().lower() for x in o}) != len(o): err.append(f'{i}: servono da 2 a 6 opzioni diverse')
        if not val(v, 'spiegazione'): err.append(f'{i}: manca la spiegazione')
        x = {'sat': sat, 'p': ps['n'], 'd': val(v, 'domanda'), 'o': o, 'x': val(v, 'spiegazione')}
        if val(v, 'concetto'): x['c'] = val(v, 'concetto')
        if val(v, 'scritta'): x['s'] = val(v, 'scritta')
        if v.get('unita'): x['u'] = v['unita']
        if v.get('dato') is not None:
            if v['dato'] not in DATO_TIPI: err.append(f"{i}: dato {v['dato']!r} (uno fra {', '.join(DATO_TIPI)})")
            else: x['dr'] = v['dato']
        Q[q] = x
    if err: raise SystemExit('testi/domande.json non valido:\n  ' + '\n  '.join(err[:30]))
    print('domande del gestionale:', len(Q))
    return scrivi_versionato(os.path.join(ROOT, 'content/domande.json'), {'quesiti': Q})

def domande_ids():
    """id dei quesiti del gestionale che possono stare tra le strutture di un passo dell'anatomia"""
    return {'q.' + v['id'][8:] for t in DOMANDE for v in carica(t)}

def controlla_percorsi():
    """ogni nodo di content/percorsi/*.json esiste nella mappa, i passi sono del satellite, il caso esiste"""
    d = os.path.join(ROOT, 'content/percorsi')
    if not os.path.isdir(d): return
    M = json.load(open(os.path.join(ROOT, 'content/mappa.json'))); C = json.load(open(os.path.join(ROOT, 'content/corpo.json')))
    casi = {c['id'] for c in C['cases']} | {v['caso'] for v in carica('casi') if v['modulo'] in ('neuro', 'cuore', 'polmoni')}; err = []; nodi = {}
    # ogni corso ha il suo colore (SUNS e PCS in js/path.js, COLORI in js/logo.js: 16 colori dal Corso Standard ABA): oltre, due corsi dello stesso percorso si ripeterebbero
    if len(M['corsi']) > 16: err.append(f"mappa.json: {len(M['corsi'])} corsi, ma i colori dei soli sono 16: aggiungine in SUNS/PCS (js/path.js) e COLORI (js/logo.js)")
    for co in M['corsi']:
        nodi[co['id']] = 'corso'
        for pl in co['pianeti']:
            nodi[pl['id']] = 'pianeta'
            for s in pl['satelliti']: nodi[s['id']] = {ps['id'] for ps in s['passi']}
    for f in sorted(os.listdir(d)):
        P = json.load(open(os.path.join(d, f)))
        for n in P['nodi']:
            if n['id'] not in nodi: err.append(f"{f}: nodo {n['id']}"); continue
            if n['tipo'] == 'satellite':
                err += [f"{f}: passo {x}" for x in n.get('passi', []) if x not in nodi[n['id']]]
                if n.get('caso') and n['caso'] not in casi: err.append(f"{f}: caso {n['caso']}")
                # satellite ospite: sta dentro un satellite di questo percorso (Test UCBM: l'anatomia in «Anatomia e fisiologia»)
                h = n.get('ospite_di')
                if h and (h == n['id'] or not any(m['id'] == h and m['tipo'] == 'satellite' and not m.get('ospite_di') for m in P['nodi'])): err.append(f"{f}: ospite_di {h} di {n['id']}")
    # catalogo in content/index.json → percorsi: ogni file esiste, ha lo stesso id ed è in files (si scarica per l'uso offline)
    I = json.load(open(os.path.join(ROOT, 'content/index.json')))
    for x in I.get('percorsi', []):
        f = x.get('file')
        if not f: continue
        if not os.path.exists(os.path.join(ROOT, 'content', f)): err.append(f"index.json: {x['id']} senza il file {f}"); continue
        if json.load(open(os.path.join(ROOT, 'content', f))).get('id') != x['id']: err.append(f"index.json: {f} ha un id diverso da {x['id']}")
        if f not in I.get('files', []): err.append(f"index.json: {f} manca in files")
    # corsi a quiz della mappa: il file dei quesiti dev'essere in files (l'app scarica solo quelli)
    err += [f"index.json: {co['quiz']} (quesiti di {co['id']}) manca in files" for co in M['corsi'] if co.get('quiz') and co['quiz'] not in I.get('files', [])]
    if err: raise SystemExit('content/percorsi non valido:\n  ' + '\n  '.join(err[:30]))
    print('content/percorsi: nodi validi')

def controlla():
    """id unici, stati e fonti ammessi"""
    seen = set(); err = []
    for t in TIPI + ['correzioni']:
        for v in carica(t):
            if v['id'] in seen: err.append('id doppio: ' + v['id'])
            seen.add(v['id'])
            ds = v['dati'].values() if 'dati' in v else [v]
            for d in ds:
                if d['stato'] not in STATI: err.append(f"{v['id']}: stato '{d['stato']}'")
                if d['fonte'] not in FONTI: err.append(f"{v['id']}: fonte '{d['fonte']}'")
    if err: raise SystemExit('testi/ non valido:\n  ' + '\n  '.join(err[:30]))

def slug(s):
    import unicodedata
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower(); return re.sub(r'[^a-z0-9]+', '-', s).strip('-')

def controlla_mappa():
    """ogni id di content/mappa.json esiste nei contenuti; ossa e muscoli del 2D tutti in almeno un satellite"""
    p = os.path.join(ROOT, 'content/mappa.json')
    if not os.path.exists(p): return
    M = json.load(open(p)); C = json.load(open(os.path.join(ROOT, 'content/corpo.json')))
    D = json.load(open(os.path.join(ROOT, 'atlante/dati.json')))
    ok = {s['id'] for s in C['structures']} | {m['id'] for m in C['muscles']} | {'r.' + slug(l[0]) for l in D['lm']}
    gr = {g['id'] for g in C['groups']}; usati = set(); err = []; QD = domande_ids()
    for pl in M['corsi'][0]['pianeti']:
        for s in pl['satelliti']:
            err += [f"{s['id']}: gruppo {g}" for g in s['ossa'] if g not in gr]
            for ps in s['passi']:
                ids = [i for i in (ps['strutture'] if isinstance(ps['strutture'], list) else []) if i not in QD]
                usati |= set(ids); err += [f"{ps['id']}: {i}" for i in ids if i not in ok]
    manca = sorted(({m['id'] for m in C['muscles']} | {i for g in C['groups'] for i in g['m']}) - usati)
    # corso di neurologia: strutture n.<voce di testi/neuro.json>, figure del cervello 2D esistenti, casi del modulo neuro
    B = json.load(open(os.path.join(ROOT, 'content/cervello.json')))
    fig = {s['id'] for s in B['structures']} | {'g:' + g['id'] for g in B['groups']}
    nv = {v['id'][6:]: v for v in carica('neuro')}; nc = {v['caso']: v for v in carica('casi') if v['modulo'] == 'neuro'}; nu = set()
    for co in M['corsi'][1:]:
        if co['id'] != 'neurologia': continue
        for pl in co['pianeti']:
            for s in pl['satelliti']:
                for ps in s['passi']:
                    ids = [i for i in (ps['strutture'] if isinstance(ps['strutture'], list) else []) if i not in QD]
                    nu |= {i[2:] for i in ids}; err += [f"{ps['id']}: {i}" for i in ids if not i.startswith('n.') or i[2:] not in nv]
                    err += [f"{ps['id']}: caso {c}" for c in ps.get('casi', []) if c not in nc]
    err += [f"{v['id']}: figura {f}" for v in nv.values() for f in v.get('figura', []) if f not in fig]
    err += [f"caso.neuro.{k}: struttura {v['struttura']}" for k, v in nc.items() if v['struttura'][2:] not in nv]
    manca += sorted('neuro.' + k for k in set(nv) - nu)
    # cuore e vasi, respiratorio (fase 6): strutture dei moduli 2D con la voce in testi/torace.json, casi del loro modulo;
    # corsi «in arrivo» (test UCBM): solo la struttura, senza passi
    tor = {v['id'][7:] for v in carica('torace')}
    for co in M['corsi']:
        if co.get('in_arrivo'):
            err += [f"{s['id']}: un corso in arrivo non ha passi" for pl in co['pianeti'] for s in pl['satelliti'] if s['passi']]
            continue
        if co.get('modulo') not in ('cuore', 'polmoni'): continue
        X = json.load(open(os.path.join(ROOT, f"content/{co['modulo']}.json")))
        sid = {s['id'] for s in X['structures']}; cs = {c['id'] for c in X['cases']}
        for pl in co['pianeti']:
            for s in pl['satelliti']:
                for ps in s['passi']:
                    ids = [i for i in (ps['strutture'] if isinstance(ps['strutture'], list) else []) if i not in QD]
                    err += [f"{ps['id']}: {i}" for i in ids if i not in sid or i[2:] not in tor]
                    err += [f"{ps['id']}: caso {c}" for c in ps.get('casi', []) if c not in cs]
    if err or manca: raise SystemExit('content/mappa.json non valido:\n  ' + '\n  '.join((err + ['non in nessun satellite: ' + i for i in manca])[:30]))
    print('content/mappa.json: id validi')

def main():
    controlla()
    path = os.path.join(ROOT, 'atlante/dati.json')
    D = json.load(open(path)); before = json.dumps(D, sort_keys=True)
    applica(D)
    global DATI_MEM; DATI_MEM = D; registra('atlante/dati.json', D)
    if json.dumps(D, sort_keys=True) != before:
        json.dump(D, open(path, 'w'), ensure_ascii=False, separators=(',', ':')); print('scritto atlante/dati.json')
    else: print('atlante/dati.json invariato')
    changed = contenuti_piccoli()
    with tempfile.TemporaryDirectory() as tmp:
        p = os.path.join(tmp, 'proiezioni.json')
        subprocess.run(['node', os.path.join(HERE, 'proietta_2d.mjs'), p], check=True, stdout=subprocess.DEVNULL)
        sys.argv = [sys.argv[0], p]
        import contenuti_2d
        changed = contenuti_2d.main(p) or changed
    changed = lezioni() or changed
    changed = ucbm() or changed
    changed = mcb() or changed
    changed = luiss() or changed
    changed = aba() or changed
    changed = domande() or changed
    idx = os.path.join(ROOT, 'content/index.json')
    if changed:
        I = json.load(open(idx)); I['version'] += 1; json.dump(I, open(idx, 'w'), ensure_ascii=False, indent=1); open(idx, 'a').write('\n')
        print('contenuti cambiati: content/index.json alla versione', I['version'])
    else: print('contenuti invariati')
    scrivi_fonti()
    controlla_mappa()
    controlla_percorsi()

if __name__ == '__main__':
    sys.path.insert(0, HERE)
    import testi   # un solo modulo: contenuti_2d importa testi e annota nella stessa FONTI_MAP
    testi.main()

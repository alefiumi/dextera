"""Corso Standard ABA (galassia «Test di ammissione LUISS con Docente», id aba-test-docente, ente 001): porta in Dextera i contenuti
approvati di docs/corso-standard-aba/ (livello1.json, verbale.json, quantitativo.json, logica.json, dati.json; formato in
satelliti-proposta.md e carosello.py). Fase 1 del piano docs/corso-standard-aba/piano-codice.md, niente SQL.

Scrive:
  1. testi/aba-<sistema>.json (aba-metodo, aba-verbale, aba-quantitativo, aba-logica, aba-dati), nel formato di testi/luiss-*.json:
     voci aba.<argomento>.<nn> (3, 4 o 5 opzioni, la prima giusta; «ordine» = ordine fisso delle opzioni, come «f» di LUISS; «tabella»),
     più in testa «satelliti» (pianeta, lezione live, minuti, quesiti LUISS riusati), «strategie» e «leggi» (schede di «Leggi e guarda»,
     con «lunga» per quelle che scorrono dentro). Ogni dato resta con la sua fonte e lo stato «da verificare».
  2. content/mappa.json: i 5 corsi a quiz aba-* (quiz «aba.json»), con pianeti e satelliti (senza passi: li aggiunge content.js da
     content/aba.json); i corsi aba-* che ci sono già si sostituiscono, gli altri corsi non si toccano.
  3. docs/corso-standard-aba/dextera-galassie-aba-test-docente.json: file «dextera-galassie» (formato di admin/scambio.js) con i soli nodi
     del percorso aba-test-docente (5 sistemi, pianeti, satelliti), da importare dal gestionale con «⬆ Importa galassie… → Sostituisci».
     La voce del catalogo ripete i campi di oggi (nome, ente, solo_enti), così l'importazione non la cambia.
Poi va lanciato python3 atlante/build/testi.py, che scrive content/aba.json.

I quesiti LUISS riusati (campo «luiss» dei satelliti) non si copiano: restano q.luiss.* in content/luiss.json e testi.py li mette nel passo 3
se nella LUISS erano nel passo 3, altrimenti nel passo 2 (revisione pedagogica, 18/12/2026).
Si può rifare quante volte si vuole: il risultato dipende solo dai file di docs/corso-standard-aba/, salvo le schede di «Leggi e guarda» e le
strategie corrette dal gestionale (v0.230.0, editor delle schede; riportate in testi/ da importa_struttura.py, stato «corretto»): restano
finché la loro fonte in docs/ non cambia (tieni_corrette). Per farle diventare la fonte, copiarle a mano in docs/corso-standard-aba/.
Uso:  python3 atlante/build/importa_aba.py
"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
SRC = os.path.join(ROOT, 'docs', 'corso-standard-aba')
sys.path.insert(0, HERE)
import testi  # scrivi_file: stesso formato di testi/ (una riga per dato)

FILE = ['livello1', 'verbale', 'quantitativo', 'logica', 'dati']   # ordine dei sistemi nella galassia (Livello 1, poi Livello 2)
GALASSIA = 'aba-test-docente'
CAMPI = {'concetto': 'Concetto (spiegazione prima della domanda)', 'domanda': 'Domanda', 'tabella': 'Tabella o grafico (titolo, colonne, righe)',
         'opzioni': 'Opzioni (la prima è quella giusta)', 'spiegazione': 'Spiegazione', 'trappola': "Trappola (l'errore tipico)"}
NOTA = ("Corso Standard ABA, galassia «Test di ammissione LUISS con Docente» (aba-test-docente, ente 001), sistema «{nome}»{liv}. "
        "Generato da atlante/build/importa_aba.py dai contenuti approvati di docs/corso-standard-aba/{file}.json (17–18/12/2026): non correggere "
        "qui senza correggere anche la fonte, o rilanciando lo script le correzioni si perdono. Corso a quiz con 3 passi per satellite: 1 Il metodo "
        "(esercizi della lezione con la soluzione passo passo), 2 Esercizi, 3 Quesiti come nel test (solo scelta, con il tempo). opzioni: 3, 4 o 5, la "
        "prima è quella giusta; «ordine» è l'ordine fisso in cui si mostrano (indici delle opzioni). tabella: dati di un grafico o di una tabella, "
        "mostrati dopo il primo paragrafo della domanda. trappola: l'errore tipico. satelliti: pianeta, lezione live (1–20), minuti, quesiti LUISS "
        "riusati (restano q.luiss.*: passo 3 se lo erano nella LUISS, altrimenti passo 2). leggi: schede di «Leggi e guarda» (lunga = scorre dentro). "
        "strategie: il riquadro «Strategia». Fonte «lezione» = slide e schede di ABA riscritte; «AI» = scritto dall'AI. Tutto da verificare con un "
        "docente. Dextera non è prodotta né approvata da LUISS.")
ID_RE = re.compile(r'^aba\.[a-z0-9]{2,20}\.\d{2}$')


def carica(f):
    return json.load(open(os.path.join(SRC, f + '.json')))


def dato(d):
    """{valore, fonte, stato}: la fonte e lo stato della sorgente (sempre «da verificare» all'import)"""
    f = d.get('fonte', 'AI')
    if f == 'file 02':   # esercizi del «file 02» (che l'autore non ha): riscritti da zero dall'AI (decisione del 17/12/2026)
        return {'valore': d['valore'], 'fonte': 'AI', 'stato': 'da verificare', 'nota': "riscritto dall'AI al posto di un esercizio del «file 02»"}
    if f not in testi.FONTI: raise SystemExit(f'fonte sconosciuta: {f}')
    return {'valore': d['valore'], 'fonte': f, 'stato': 'da verificare'}


def testo_file(f, D, err):
    sis = D['sistema']; tipo = sis['id']
    voci = []
    for v in D['voci']:
        if not ID_RE.match(v['id']): err.append(f"{v['id']}: id non valido")
        o = v['dati']['opzioni']['valore']
        if not 3 <= len(o) <= 5: err.append(f"{v['id']}: {len(o)} opzioni (servono da 3 a 5)")
        x = {'id': v['id'], 'sat': v['sat'], 'passo': v['passo'], 'tipo': v['tipo']}
        if 'ordine' in v: x['ordine'] = v['ordine']
        if v.get('origine'): x['origine'] = v['origine']
        # fase 2 dei contenuti del Livello 1 (19/12/2026): forma (esempio, aiuto-alto, aiuto-medio, solo-consegna, modello) e «dati da ricordare»;
        # 20/12/2026: «dato» (tipo del dato) va in content/ come «dr» (testi.py, «Dato da ricordare» nell'app); forma e ricordare restano per il docente
        if v.get('forma'): x['forma'] = v['forma']
        if v.get('ricordare'): x['ricordare'] = v['ricordare']
        if v.get('dato'): x['dato'] = v['dato']
        x['dati'] = {c: dato(v['dati'][c]) for c in CAMPI if c in v['dati']}
        extra = set(v['dati']) - set(CAMPI)
        if extra: err.append(f"{v['id']}: campi sconosciuti {sorted(extra)}")
        voci.append(x)
    sats, strategie, leggi = [], {}, {}
    for s in D['satelliti']:
        sats.append({'id': s['id'], 'nome': s['nome'], 'pianeta': s['pianeta'], 'lezione': s['lezione'], 'minuti': s.get('minuti'), 'luiss': s.get('luiss', [])})
        if s.get('strategia'): strategie[s['id']] = dato(s['strategia'])
        L = s.get('leggi') or {}
        sz = []
        for z in L.get('sezioni', []):
            if not str(z.get('titolo', '')).strip() or not str(z.get('testo', '')).strip(): err.append(f"{s['id']}: scheda di «Leggi e guarda» vuota")
            y = {'titolo': z['titolo'], 'testo': z['testo']}
            if z.get('lunga'): y['lunga'] = True
            sz.append(y)
        if sz: leggi[s['id']] = {'fonte': 'lezione', 'stato': 'da verificare', 'origine': L.get('fonte', ''), 'registrazione': L.get('registrazione', ''), 'sezioni': sz}
        # i passi della sorgente devono coincidere con le voci del satellite
        ids = {i for p in s.get('passi', {}).values() for i in p}
        mine = {v['id'] for v in D['voci'] if v['sat'] == s['id']}
        if ids != mine: err.append(f"{s['id']}: passi della sorgente diversi dalle voci")
    tieni_corrette(tipo, strategie, leggi)
    liv = f", Livello {sis['livello']}" if sis.get('livello') else ', Livello 2'
    obj = {'version': D.get('version', 1), 'tipo': tipo, 'nota': NOTA.format(nome=sis['nome'], liv=liv, file=f), 'campi': CAMPI,
           'sistema': {'id': tipo, 'nome': sis['nome'], 'icona': sis.get('icona', ''), 'livello': sis.get('livello', 2)},
           'pianeti': [{'id': p['id'], 'nome': p['nome'], 'lezioni': p.get('lezioni', []), 'satelliti': p['satelliti']} for p in D['pianeti']],
           'satelliti': sats, 'strategie': strategie, 'leggi': leggi, 'voci': voci}
    return tipo, obj


def tieni_corrette(tipo, strategie, leggi):
    """v0.230.0 (editor delle schede del gestionale): schede e strategie corrette dal gestionale e riportate in testi/ da importa_struttura.py
    (stato «corretto», verifica.prima = il testo della fonte prima della correzione). Se la fonte di docs/corso-standard-aba/ è ancora quella
    (uguale a verifica.prima) la correzione resta; se la fonte è cambiata vince la fonte, e lo script lo dice."""
    try: F = testi.file_intero(tipo)
    except Exception: return
    def forma(L): return {'registrazione': L.get('registrazione') or '', 'sezioni': L.get('sezioni') or []}
    for sid, old in (F.get('leggi') or {}).items():
        if old.get('stato') != 'corretto': continue
        pr = (old.get('verifica') or {}).get('prima')
        if sid in leggi and pr is not None and forma(pr) == forma(leggi[sid]): leggi[sid] = old
        elif sid not in leggi and pr == {'registrazione': '', 'sezioni': []}: leggi[sid] = old
        else: print(f'  ! {tipo}: «Leggi e guarda» di {sid} corretto dal gestionale, ma la fonte in docs/ è cambiata: vale la fonte')
    for sid, old in (F.get('strategie') or {}).items():
        if old.get('stato') != 'corretto': continue
        pr = (old.get('verifica') or {}).get('prima')
        if (strategie.get(sid) or {}).get('valore', '') == pr: strategie[sid] = old
        else: print(f'  ! {tipo}: strategia di {sid} corretta dal gestionale, ma la fonte in docs/ è cambiata: vale la fonte')


def programma(s, L):
    t = [z['titolo'] for z in (L.get('sezioni') or [])][:4]
    return f"Lezione {s['lezione']}" + (': ' + '; '.join(t) if t else '') + '.'


def corso_mappa(f, D):
    sis = D['sistema']; liv = sis.get('livello', 2)
    sats = {s['id']: s for s in D['satelliti']}
    pianeti = []
    for p in D['pianeti']:
        S = []
        for i, sid in enumerate(p['satelliti'], 1):
            s = sats[sid]
            S.append({'id': sid, 'nome': s['nome'], 'ordine': i, 'lezione': s['lezione'], 'programma': programma(s, s.get('leggi') or {}), 'passi': []})
        pn = p['nome']
        pianeti.append({'id': p['id'], 'titolo': 'Esperto di ' + pn[0].lower() + pn[1:], 'nome': pn, 'satelliti': S})
    return {'id': sis['id'], 'ambiti': ['economia', 'matematica'], 'nome': sis['nome'], 'modulo': None, 'in_arrivo': True, 'quiz': 'aba.json',
            'opzioni': [3, 4, 5], 'bozza': True, 'livello': liv, 'icona': sis.get('icona', ''),
            'nota': (f"Corso Standard ABA, Livello {liv}: sistema della galassia «Test di ammissione LUISS con Docente» (aba-test-docente, ente 001). "
                     "Corso a quiz con 3 passi per satellite (Il metodo, Esercizi, Quesiti come nel test), da 3 a 5 opzioni; quesiti, schede di «Leggi e "
                     "guarda» e strategie in content/aba.json, generato da testi.py da testi/aba-*.json (a loro volta scritti da atlante/build/importa_aba.py "
                     "dai contenuti approvati di docs/corso-standard-aba/). Ogni satellite ha la sua lezione live (lezione). Da verificare con un docente."),
            'fonte': "Materiale e syllabus del Corso Standard ABA (lezioni dal vivo), riscritti; quesiti della galassia LUISS di Dextera riusati. Dextera non è prodotta né approvata da LUISS.",
            'pianeti': pianeti}


def nodi_percorso(Ds):
    N = []
    for i, D in enumerate(Ds, 1):
        cid = D['sistema']['id']
        N.append({'id': cid, 'tipo': 'corso', 'genitore': None, 'ordine': i})
        for j, p in enumerate(D['pianeti'], 1):
            N.append({'id': p['id'], 'tipo': 'pianeta', 'genitore': cid, 'ordine': j})
            for k, sid in enumerate(p['satelliti'], 1):
                N.append({'id': sid, 'tipo': 'satellite', 'genitore': p['id'], 'ordine': k})
    return N


def main():
    Ds = [carica(f) for f in FILE]; err = []
    # id unici fra tutti i sistemi (pianeti, satelliti, voci)
    seen = set()
    for D in Ds:
        for x in [D['sistema']['id']] + [p['id'] for p in D['pianeti']] + [s['id'] for s in D['satelliti']] + [v['id'] for v in D['voci']]:
            if x in seen: err.append('id doppio: ' + x)
            seen.add(x)
    out = [testo_file(f, D, err) for f, D in zip(FILE, Ds)]
    if err: raise SystemExit('docs/corso-standard-aba non valido:\n  ' + '\n  '.join(err[:30]))
    for tipo, obj in out:
        testi.scrivi_file(tipo, obj); print(f"scritto testi/{tipo}.json ({len(obj['voci'])} quesiti, {len(obj['satelliti'])} satelliti)")
    # v0.236.0 (fase 11): prove della galassia (simulazione 1, simulazione 2, prova finale) da prove.json, scritto da build_prove.py
    pv = os.path.join(SRC, 'prove.json')
    if os.path.exists(pv):
        PV = json.load(open(pv)); tp = os.path.join(ROOT, 'testi', 'prove-aba.json')
        json.dump(PV, open(tp, 'w'), ensure_ascii=False, indent=1); open(tp, 'a').write('\n')
        print(f"scritto testi/prove-aba.json ({', '.join(p['nome'] for p in PV['prove'].values())})")
    # content/mappa.json: corsi aba-* in fondo all'array «corsi» (l'ultima chiave del file), scritti come in importa_struttura.py
    # (dump_mappa); il resto del file resta com'è, carattere per carattere
    from importa_struttura import dump_mappa
    mp = os.path.join(ROOT, 'content', 'mappa.json'); txt = open(mp).read(); M = json.loads(txt)
    nuovi = [corso_mappa(f, D) for f, D in zip(FILE, Ds)]
    if [c for c in M['corsi'] if c['id'].startswith('aba-')] != nuovi:
        if list(M)[-1] != 'corsi' or not txt.endswith('\n  }\n ]\n}\n'): raise SystemExit('content/mappa.json: «corsi» non è in fondo al file')
        k = txt.find(',\n  {\n   "id": "aba-')
        testa = txt[:k] if k >= 0 else txt[:-len('\n ]\n}\n')]
        txt = testa + ''.join(',\n  ' + dump_mappa(c, 2) for c in nuovi) + '\n ]\n}\n'
        v = M['version']; txt = txt.replace('"version": %d,' % v, '"version": %d,' % (v + 1), 1)
        M2 = json.loads(txt)
        if [c for c in M2['corsi'] if not c['id'].startswith('aba-')] != [c for c in M['corsi'] if not c['id'].startswith('aba-')]: raise SystemExit('content/mappa.json: errore interno')
        open(mp, 'w').write(txt); print('scritto content/mappa.json, versione', v + 1)
    else: print('content/mappa.json invariato')
    # file «dextera-galassie» con i soli nodi del percorso
    g = {'formato': 'dextera-galassie', 'versione': 1, 'esportato_il': '2026-12-18T00:00:00.000Z', 'numero': 0, 'il': '2026-12-18T00:00:00.000Z',
         'nota': ("Corso Standard ABA, fase 1: nodi del percorso aba-test-docente (5 sistemi, pianeti e satelliti) scritti da atlante/build/importa_aba.py. "
                  "Si importa dal gestionale: Struttura → «⬆ Importa galassie…» → «Sostituisci quella che c'è» (toglie la copia della LUISS), poi «Pubblica». "
                  "Materie, quesiti e casi non ci sono: le materie aba-* arrivano con content/mappa.json (rilascio dell'app). La voce del catalogo ripete "
                  "quella di oggi (nome, ente, solo_enti), così non cambia. «badge» (badge e titoli del corso, solo in questa galassia) e «badge_ente» "
                  "(badge di base dell'ente 001, in tutte le sue galassie) si creano o si aggiornano subito importando (v0.240.0, fase G4)."),
         'galassie': [{'id': GALASSIA, 'catalogo': {'nome': 'Test di ammissione LUISS con Docente', 'ente': '001', 'solo_enti': True},
                       'nodi': nodi_percorso(Ds), 'materie': [], 'domande': {}, 'casi': {},
                       'badge': BADGE_CORSO, 'badge_ente': BADGE_BASE}],
         'struttura': []}
    gp = os.path.join(SRC, 'dextera-galassie-aba-test-docente.json')
    json.dump(g, open(gp, 'w'), ensure_ascii=False, indent=1); open(gp, 'a').write('\n')
    print('scritto', os.path.relpath(gp, ROOT), f"({len(g['galassie'][0]['nodi'])} nodi)")


# v0.240.0 (fase G4 di docs/corso-standard-aba/piano-gamification-tracciamento.md): badge e titoli del corso, proposti dall'AI e da rivedere
# (le soglie di punteggio 30 e 35 su 50 sono indicative: il test non pubblica una soglia di superamento), e badge di base dell'ente
# (gli stessi di BASE_ENTE in admin/studenti.js: tenerli uguali). Tipi in private.badge_tipi() e TIPI di js/badges.js.
def _b(i, ic, n, d, t, s, par=None, tit=None, o=0):
    x = {'id': i, 'icona': ic, 'nome': n, 'desc': d, 'tipo': t, 'soglia': s, 'attivo': True, 'ordine': o}
    if par: x['parametro'] = par
    if tit: x['titolo'] = tit
    return x
BADGE_CORSO = [
    _b('punto-di-partenza', '🧭', 'Punto di partenza', 'Finisci il Test di partenza', 'prova_finita', 1, 'partenza', o=1),
    _b('memoria-allenata', '🧠', 'Memoria allenata', 'Completa il sistema «Metodo di studio e memoria»', 'sistema', 1, 'aba-metodo', "Memoria d'acciaio", 2),
    _b('lettore-attento', '📖', 'Lettore attento', 'Completa il sistema «Ragionamento verbale»', 'sistema', 1, 'aba-verbale', 'Lettore attento', 3),
    _b('mente-numerica', '🔢', 'Mente numerica', 'Completa il sistema «Ragionamento quantitativo»', 'sistema', 1, 'aba-quantitativo', 'Mente numerica', 4),
    _b('logico', '🧩', 'Logico', 'Completa il sistema «Deduzione logica»', 'sistema', 1, 'aba-logica', 'Logico', 5),
    _b('analista', '📊', 'Analista', 'Completa il sistema «Interpretazione dei dati»', 'sistema', 1, 'aba-dati', 'Analista dei dati', 6),
    _b('prima-simulazione', '🏁', 'Prima simulazione', 'Finisci la simulazione 1', 'prova_finita', 1, 'sim1', o=7),
    _b('oltre-meta', '📈', 'Oltre metà', 'Fai almeno 30 punti nella simulazione 2', 'punti_prova', 30, 'sim2', o=8),
    _b('prova-finale', '🎖️', 'Prova finale', 'Finisci la prova finale', 'prova_finita', 1, 'finale', o=9),
    _b('pronto-per-il-test', '🏆', 'Pronto per il test', 'Fai almeno 35 punti nella prova finale', 'punti_prova', 35, 'finale', 'Pronto per il test', 10),
    _b('tutto-acceso', '🛰️', 'Tutto acceso', 'Accendi tutti i satelliti del Livello 2', 'livello_accesi', 1, '2', o=11),
    _b('sempre-presente', '🎓', 'Sempre presente', 'Leggi almeno l\'80% dei «Leggi e guarda» già aperti', 'frequenza', 80, None, 'Sempre presente', 12)]
BADGE_BASE = [_b(i, ic, n, d, t, s, None, tit or None, 100 + k) for k, (i, ic, n, d, t, s, tit) in enumerate([
    ('tre-di-fila', '🔥', 'Tre di fila', 'Studia 3 giorni di seguito', 'serie', 3, ''),
    ('una-settimana', '📅', 'Una settimana', 'Studia 7 giorni di seguito', 'serie', 7, ''),
    ('un-mese-costante', '🗓️', 'Un mese costante', 'Studia 30 giorni di seguito', 'serie', 30, 'Costante'),
    ('sempre-qui', '🚪', 'Sempre qui', 'Studia in 10 giorni diversi', 'accessi', 10, ''),
    ('di-casa', '🏠', 'Di casa', 'Studia in 40 giorni diversi', 'accessi', 40, 'Di casa'),
    ('concentrato', '⏱️', 'Concentrato', 'Studia 25 minuti di fila, senza pause oltre 5 minuti', 'minuti_fila', 25, ''),
    ('in-flusso', '🌊', 'In flusso', 'Studia 50 minuti di fila, senza pause oltre 5 minuti', 'minuti_fila', 50, 'Mente in flusso'),
    ('prima-ora', '⌛', 'Prima ora', 'Raggiungi 60 minuti di studio', 'minuti', 60, ''),
    ('dieci-ore', '📚', 'Dieci ore', 'Raggiungi 600 minuti di studio', 'minuti', 600, 'Studioso'),
    ('cento-giuste', '✅', 'Cento giuste', 'Dai 100 risposte giuste', 'giuste', 100, ''),
    ('cinquecento-giuste', '🎯', 'Cinquecento giuste', 'Dai 500 risposte giuste', 'giuste', 500, 'Preciso'),
    ('lettore', '📖', 'Lettore', 'Leggi fino in fondo 5 «Leggi e guarda»', 'letti', 5, ''),
    ('spettatore-attento', '🎬', 'Spettatore attento', 'Rispondi alla domanda di 5 video', 'video', 5, ''),
    ('in-aula', '🎓', 'In aula', 'Collegati a 5 lezioni dal vivo', 'live', 5, '')])]

if __name__ == '__main__':
    main()

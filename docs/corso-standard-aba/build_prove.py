#!/usr/bin/env python3
"""Fase 11 del Corso Standard ABA: simulazione 1, simulazione 2 e prova finale della galassia aba-test-docente.

Le tre prove non hanno quesiti nuovi: si compongono con i quesiti dei passi 2 e 3 già approvati in revisione pedagogica (i file di questa
cartella e i quesiti LUISS riusati), letti da content/aba.json (rigenerarlo prima con testi.py se i quesiti sono cambiati).
Scrive prove.json in questa cartella; atlante/build/importa_aba.py lo copia in testi/prove-aba.json e testi.py lo porta in content/aba.json.
Una prova già scritta non si ricalcola da sola: si rilancia questo script solo per rifarle (e si rileggono).

Regole (decise il 18/12/2026, «la revisione va bene, procedi»):
- 50 quesiti per prova, come il test (75 minuti); un quesito non compare in due prove; prima i quesiti del passo 3, poi del passo 2.
- Solo argomenti già fatti: ogni prova si apre alla fine della lezione dal vivo indicata in «lezione» e usa solo satelliti di lezioni
  fino a quella. Mai quesiti sulla probabilità (nessuna lezione la spiega; la simulazione 2 era stata chiesta senza).
- Niente quesiti del satellite «Regole, tempi e punteggio» (lezione 11): sono domande sulle regole del test, non quesiti del test.
- Aree in alternanza come nel Test di partenza; dentro un'area i satelliti a turno, in ordine di lezione; scelta fissa (seme).
"""
import json, os, random, re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'prove.json')

AREE = {'aba-verbale': 'Ragionamento verbale', 'aba-quantitativo': 'Ragionamento quantitativo',
        'aba-logica': 'Deduzione logica', 'aba-dati': 'Interpretazione dei dati'}
ESCLUSI = {'aba-regole'}
# id, nome, lezione dopo cui si apre, quesiti per area (in totale 50)
PROVE = [
    ('sim1', 'Simulazione 1', 16, {'aba-verbale': 25, 'aba-quantitativo': 25}),
    ('sim2', 'Simulazione 2', 19, {'aba-verbale': 13, 'aba-quantitativo': 13, 'aba-logica': 12, 'aba-dati': 12}),
    ('finale', 'Prova finale', 20, {'aba-verbale': 15, 'aba-quantitativo': 12, 'aba-logica': 12, 'aba-dati': 11}),
]
# nella prova finale almeno questi quesiti dai satelliti della lezione 20 (valutazioni, distrattori), mai visti nelle simulazioni
MIN_L20 = 6


def main():
    A = json.load(open(os.path.join(ROOT, 'content', 'aba.json')))
    L = json.load(open(os.path.join(ROOT, 'content', 'luiss.json')))['quesiti']
    M = json.load(open(os.path.join(ROOT, 'content', 'mappa.json')))
    Q = {**L, **A['quesiti']}
    sats = []   # (corso, lezione, satellite, [quesiti del passo 3], [quesiti del passo 2])
    for c in M['corsi']:
        if c['id'] not in AREE: continue
        for p in c['pianeti']:
            for s in p['satelliti']:
                if s['id'] in ESCLUSI: continue
                ps = {x['n']: x['strutture'] for x in A['passi'][s['id']]}
                ok = lambda i: not re.search(r'probabilit', Q[i]['d'] + ' ' + ' '.join(Q[i]['o']), re.I)
                sats.append((c['id'], int(s['lezione']), s['id'], [i for i in ps.get(3, []) if ok(i)], [i for i in ps.get(2, []) if ok(i)]))
    lezione_di = {x[2]: x[1] for x in sats}
    usati, out = set(), {}
    rnd = random.Random(20261218)
    for pid, nome, lez, quote in PROVE:
        per_area = {}
        for area, n in quote.items():
            S = sorted([x for x in sats if x[0] == area and x[1] <= lez], key=lambda x: (x[1], x[2]))
            code = []
            for _, _, sid, p3, p2 in S:
                a, b = [i for i in p3 if i not in usati], [i for i in p2 if i not in usati]
                rnd.shuffle(a); rnd.shuffle(b); code.append([sid, a + b])
            def giro(code, quanti, scelti):
                k = 0
                while len(scelti) < quanti and any(c[1] for c in code):
                    sid, q = code[k % len(code)]
                    if q: scelti.append((q.pop(0), sid))
                    k += 1
            scelti = []
            if pid == 'finale' and area == 'aba-verbale':   # prima le valutazioni e i distrattori della lezione 20
                giro([c for c in code if lezione_di[c[0]] == 20], MIN_L20, scelti)
            giro(code, n, scelti)
            if len(scelti) < n: raise SystemExit(f'{pid}: in {area} ci sono solo {len(scelti)} quesiti liberi (ne servono {n})')
            usati.update(i for i, _ in scelti)
            per_area[area] = scelti
        # aree in alternanza, come nel Test di partenza
        ordine, aree = [], list(quote)
        while any(per_area[a] for a in aree):
            for a in aree:
                if per_area[a]: i, sid = per_area[a].pop(0); ordine.append({'id': i, 'sat': sid, 'area': AREE[a]})
        out[pid] = {'nome': nome, 'lezione': lez, 'quesiti': ordine}
    doc = {'version': 1, 'galassia': 'aba-test-docente',
           'nota': ("Prove della galassia del Corso Standard ABA (fase 11), composte da build_prove.py con i quesiti già approvati dei passi 2 e 3. "
                    "Ogni prova si apre alla fine della lezione dal vivo «lezione» (per chi non ha il calendario: sempre aperta). "
                    "Quesiti scritti per Dextera: da verificare con un docente."),
           'prove': out}
    json.dump(doc, open(OUT, 'w'), ensure_ascii=False, indent=1); open(OUT, 'a').write('\n')
    for pid, p in out.items():
        from collections import Counter
        print(pid, p['nome'], 'lezione', p['lezione'], len(p['quesiti']), dict(Counter(x['area'] for x in p['quesiti'])))


if __name__ == '__main__':
    main()

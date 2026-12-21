#!/usr/bin/env python3
"""Kit di produzione dei 10 video del Livello 1 senza docente, ricavato da docs/senza-docente/video.md.

Uso: python3 docs/senza-docente/build_kit.py

Scrive in docs/senza-docente/kit/, per ogni video:
  video-NN.md     scaletta riga per riga: tempo, durata, scritta sullo schermo, richiesta per l'immagine, voce
  video-NN-voce.txt   testo della voce diviso per riga, da incollare nel sintetizzatore vocale
  video-NN.srt    sottotitoli in italiano con i tempi del copione (da riallineare all'audio vero nel montaggio)
e controllo.md con le righe in cui la voce è troppo veloce per il tempo del copione.
Il copione resta la sola fonte: se cambia video.md, si rilancia lo script.
"""
import os
import re

QUI = os.path.dirname(os.path.abspath(__file__))
SORGENTE = os.path.join(QUI, 'video.md')
USCITA = os.path.join(QUI, 'kit')

PAROLE_MINUTO = 130   # ritmo della voce scelto in video.md
TROPPO_VELOCE = 160   # oltre questo ritmo la riga va segnalata
PAUSA_S = 3           # secondi di «Metti in pausa e prova»
RIGA_SRT = 42         # caratteri per riga di sottotitolo, due righe al massimo

STILE = ("Illustrazione cartoon piatta in stile didattico, contorni morbidi, colori vivaci ma non accesi, sfondo semplice e pulito, "
         "formato orizzontale 16:9. Nessuna scritta, lettera o numero nell'immagine, salvo le forme chieste. Nessuna persona reale riconoscibile.")

# Schemi (curve, linee del tempo, griglie, post-it…): si costruiscono nel montaggio con forme, icone e testo,
# perché i generatori di immagini sbagliano scritte e numeri.
GRAFICA = ('curva', 'linea del tempo', 'La linea', 'griglia', 'cerchio', 'frecce', 'post-it', 'calendario', 'quaderno', 'diario',
           'paragrafo', 'mappa mentale', 'colonna', 'Scritte', 'Si evidenzia', 'prova finale', 'blocco', 'Il pomeriggio', '→')

# Righe sistemate a mano: immagine da riusare, oppure descrizione più adatta a un generatore.
SCHEMA = {'04-07', '04-10'}
RIUSO = {'06-09': '01-08', '08-12': '08-11'}
IMMAGINE = {
    '01-07': "Un cane seduto nel marsupio di un canguro gigante che salta nel deserto australiano; il cane tiene un boccale di birra.",
    '01-08': "Un canguro alto come un palazzo salta sopra il Teatro dell'Opera di Sydney con un cane nel marsupio; la birra del cane schizza ovunque.",
    '05-03': "Un limone intero giallo acceso, con la buccia porosa e una foglia verde, al centro della scena.",
    '06-06': "Una pila stilo alta come un grattacielo; in cima una ballerina piroetta sul polo positivo.",
    '06-13': "Un vigile gigante con il fischietto alza la mano e ferma una pallina luminosa (un neutrone) che sfreccia come un'auto da corsa e frena con una nuvola di fumo.",
    '08-11': "Una colomba gigante cavalca un toro che nuota nell'oceano; il toro addenta una pagnotta enorme che galleggia davanti a lui.",
    '09-04': "Una mano gigante che saluta così forte da rovesciare un cartone di latte, che schizza ovunque.",
    '09-07': "Una candela accesa enorme galleggia su un grande fiume; la fiamma non si spegne nemmeno sotto le onde.",
    '09-13': "Un topo sulla riva di un fiume stappa una bottiglia di spumante per Capodanno; il tappo colpisce un libro enorme con la copertina importante.",
    '05-04':"Un coltello taglia a metà un limone giallo su un tagliere di legno; goccioline di succo schizzano intorno.",
    '05-05': "Mezzo limone appena tagliato con spruzzi di succo e una piccola nuvola di profumo che sale.",
    '06-07': "Una ballerina fa una giravolta in cima a una pila elettrica alta come un grattacielo; a ogni giro partono scintille azzurre e i suoi capelli si rizzano come per una scossa.",
    '01-11': "Una grande scultura di ghiaccio a forma di numero otto che pattina su un lago gelato e travolge un alce sorpreso.",
    '07-03': "Un cucchiaio da cucina al centro di un tavolo vuoto, visto dall'alto.",
    '07-10': "Un elastico colorato al centro di un tavolo vuoto, visto dall'alto.",
    '02-08': "Una luna sottile nel cielo notturno sopra un letto con il cuscino e una coperta, atmosfera tranquilla.",
}
FUMETTO = "Un personaggio cartoon generico e simpatico, a mezzo busto, con un fumetto vuoto sopra la testa (il testo si aggiunge nel montaggio)."


# Righe che sono solo testo sullo schermo (diapositiva), senza bisogno di un'immagine generata.
SOLO_TESTO = ('Titolo', 'Scritta', 'Riassunto', 'Tre domande', 'Tre regole', 'Le tre parole', 'Chiusura', 'Nota su schermo',
              'Ricordo', 'La tabella', 'Il metodo', 'La lista', 'Nell\'app', 'Due colonne', 'Domande sparse', 'Due esempi',
              'Le risposte', 'La parola', 'L\'altra direzione', 'Il numero')


def secondi(t):
    m, s = t.split(':')
    return int(m) * 60 + int(s)


def mmss(x):
    x = int(round(x))
    return f'{x // 60}:{x % 60:02d}'


def srt_tempo(x):
    ms = int(round(x * 1000))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f'{h:02d}:{m:02d}:{s:02d},{ms:03d}'


def leggi():
    testo = open(SORGENTE, encoding='utf-8').read()
    video = []
    for blocco in re.split(r'\n## Video ', testo)[1:]:
        intesta = blocco.split('\n', 1)[0]
        num, titolo = re.match(r'(\d+) – (.+)', intesta).groups()
        sat = re.search(r'\*\*Satellite\*\*: (.+?) ·', blocco).group(1)
        righe = []
        for r in re.findall(r'^\| (\d+:\d\d) \| (.+?) \| (.+?) \|$', blocco, re.M):
            t, schermo, voce = r
            righe.append({'t': secondi(t), 'schermo': schermo.strip(), 'voce': voce.strip()})
        video.append({'n': int(num), 'titolo': titolo.strip(), 'sat': sat, 'righe': righe})
    return video


def pausa(riga):
    return '**[PAUSA]**' in riga['schermo']


def schermo_pulito(riga):
    return riga['schermo'].replace('**[PAUSA]**', '').strip()


def parole(s):
    return len(re.findall(r"[\wàèéìòù'’]+", s))


def dividi_scena(riga, rid=''):
    """Restituisce (tipo, scritta sullo schermo, descrizione dell'immagine o None).
    tipo: 'scritta' (diapositiva), 'grafica' (schema nel montaggio), 'immagine' (dal generatore), 'riuso'."""
    s = schermo_pulito(riga)
    if rid in RIUSO:
        return 'riuso', s, RIUSO[rid]
    if rid in IMMAGINE:
        return 'immagine', (s.split('Scena:')[0].strip(' .') if 'Scena:' in s
                            else 'Esempio possibile' if s.startswith('Esempio possibile') else ''), IMMAGINE[rid]
    if 'Scena:' in s:
        prima, scena = s.split('Scena:', 1)
        return 'immagine', prima.strip(' .'), scena.strip()
    if s.startswith('Esempio possibile:'):
        return 'immagine', 'Esempio possibile', s.split(':', 1)[1].strip()
    if s.startswith('Fumetto'):
        return 'immagine', s, FUMETTO
    if s.startswith(SOLO_TESTO) or re.search(r'\b[A-ZÀÈÉÌÒÙ]{3,}\b', s):
        return 'scritta', s, None
    if rid in SCHEMA or any(g in s for g in GRAFICA):
        return 'grafica', s, None
    return 'immagine', '', s


def richiesta(descr):
    # Le parole tra « » sono scritte: nell'immagine non vanno, si aggiungono nel montaggio.
    d = re.sub(r';?\s*suono[^;.]*', '', descr)  # i suoni si aggiungono nel montaggio
    d = re.sub(r'^(Disegno semplice|Compare [^:]+|Il limone appare):\s*', '', d)
    d = re.sub(r'«[^»]*»', '', d)
    d = re.sub(r'\(\s*\)', '', d)
    d = re.sub(r'\s+([,.;:])', r'\1', re.sub(r'\s{2,}', ' ', d)).strip()
    return f'{d[:1].upper()}{d[1:]} {STILE}'


def durate(righe):
    out = []
    for i, r in enumerate(righe):
        if i + 1 < len(righe):
            out.append(righe[i + 1]['t'] - r['t'])
        else:
            out.append(parole(r['voce']) / PAROLE_MINUTO * 60 + 2)
    return out


def pezzi_srt(voce, con_pausa):
    """Divide la voce in sottotitoli di al massimo due righe; nelle righe con la pausa «…» segna il silenzio (None)."""
    parti = re.split(r'\s*…\s*', voce) if con_pausa else [voce]
    out = []
    for n, parte in enumerate(parti):
        if n:
            out.append(None)
        frasi = []
        for frase in re.split(r'(?<=[.!?])\s+', parte.strip()):
            while len(frase) > 2 * RIGA_SRT:
                taglio = frase.rfind(', ', 0, 2 * RIGA_SRT)
                if taglio < RIGA_SRT // 2:
                    taglio = frase.rfind(': ', 0, 2 * RIGA_SRT)
                if taglio < RIGA_SRT // 2:
                    taglio = frase.rfind(' ', 0, 2 * RIGA_SRT)
                frasi.append(frase[:taglio + 1].strip())
                frase = frase[taglio + 1:].strip()
            if frase:
                frasi.append(frase)
        # unisce le frasi corte finché stanno in due righe
        for f in frasi:
            if out and out[-1] is not None and len(out[-1]) + 1 + len(f) <= 2 * RIGA_SRT:
                out[-1] += ' ' + f
            else:
                out.append(f)
    return out


def due_righe(s):
    if len(s) <= RIGA_SRT:
        return s
    meta = len(s) // 2
    sp = min((i for i, c in enumerate(s) if c == ' '), key=lambda i: abs(i - meta))
    return s[:sp] + '\n' + s[sp + 1:]


def scrivi_srt(v, d):
    voci = []
    for r, dur in zip(v['righe'], d):
        pezzi = pezzi_srt(r['voce'], pausa(r))
        silenzi = pezzi.count(None)
        testo = [p for p in pezzi if p]
        tot = sum(len(p) for p in testo) or 1
        parlato = max(dur - silenzi * PAUSA_S, dur * 0.5)
        t = r['t']
        for p in pezzi:
            if p is None:
                t += PAUSA_S
                continue
            dt = parlato * len(p) / tot
            voci.append((t, t + dt - 0.05, p))
            t += dt
    righe = []
    for i, (a, b, p) in enumerate(voci, 1):
        righe.append(f'{i}\n{srt_tempo(a)} --> {srt_tempo(b)}\n{due_righe(p)}\n')
    return '\n'.join(righe)


def scrivi_voce(v):
    out = [f'Video {v["n"]} – {v["titolo"]}',
           'Testo da incollare nel sintetizzatore vocale, una riga del copione per volta (un file audio per riga).',
           'Voce di catalogo, calma, circa 130 parole al minuto. [silenzio 3 secondi] = lasciare 3 secondi senza voce.', '']
    for i, r in enumerate(v['righe'], 1):
        voce = re.sub(r'\s*…\s*', ' [silenzio 3 secondi] ', r['voce']) if pausa(r) else r['voce']
        out += [f'--- {v["n"]:02d}-{i:02d} ({mmss(r["t"])}) ---', voce.strip(), '']
    return '\n'.join(out)


def cella(s):
    return s.replace('|', '/').replace('\n', ' ')


def scrivi_scaletta(v, d):
    nome = f'video-{v["n"]:02d}'
    out = [f'# Video {v["n"]} – {v["titolo"]}', '',
           f'Satellite: {v["sat"]}. Generato da `build_kit.py` a partire da `video.md`: non modificarlo a mano, cambia il copione e rilancia.', '',
           f'File: `{nome}-voce.txt` (voce), `{nome}.srt` (sottotitoli). Stile delle immagini: vedi `README.md` del kit.', '',
           '## Da preparare', '',
           '- [ ] Audio di ogni riga dal file della voce',
           '- [ ] Immagini delle righe con «Immagine» (stesso stile per tutte)',
           '- [ ] Grafiche e schemi nel montaggio',
           '- [ ] Diapositive delle scritte',
           '- [ ] Montaggio, con la dichiarazione dell\'AI scritta nei primi secondi',
           '- [ ] Sottotitoli riallineati all\'audio vero e ricontrollati',
           '- [ ] Caricato su YouTube («Non in elenco», contenuti sintetici: Sì) e collegato dal gestionale', '',
           '## Scaletta', '']
    for i, (r, dur) in enumerate(zip(v['righe'], d), 1):
        rid = f'{v["n"]:02d}-{i:02d}'
        tipo, scritta, scena = dividi_scena(r, rid)
        out.append(f'### {rid} · {mmss(r["t"])} · circa {round(dur)} s' + (' · PAUSA' if pausa(r) else ''))
        out.append('')
        if pausa(r):
            out.append(f'- **Pausa**: sullo schermo «Metti in pausa e prova» per {PAUSA_S} secondi, dove la voce lascia il silenzio.')
        if tipo == 'grafica':
            out.append(f'- **Grafica da fare nel montaggio** (forme, icone e testo, niente generatore): {scritta}')
        elif scritta:
            out.append(f'- **Scritta / diapositiva**: {scritta}')
        if tipo == 'riuso':
            out.append(f'- **Immagine**: riusa quella della riga {scena}.')
        elif scena:
            nota = ' Stesso personaggio in tutti i fumetti del video: generalo una volta e riusalo.' if scena == FUMETTO else ''
            out.append(f'- **Immagine** (richiesta per il generatore):{nota}')
            out.append(f'  > {richiesta(scena)}')
        out.append(f'- **Voce**: {r["voce"]}')
        out.append('')
    return '\n'.join(out)


def main():
    os.makedirs(USCITA, exist_ok=True)
    video = leggi()
    assert len(video) == 10, len(video)
    controllo = ['# Controllo dei tempi', '',
                 f'Righe in cui la voce, a {PAROLE_MINUTO} parole al minuto, non sta nel tempo del copione (oltre {TROPPO_VELOCE} parole al minuto).',
                 'Non è un errore: nel montaggio quella riga dura di più e le successive slittano. Generato da `build_kit.py`.', '',
                 '| Riga | Parole | Secondi | Parole al minuto |', '|---|---|---|---|']
    segnalate = 0
    for v in video:
        d = durate(v['righe'])
        nome = f'video-{v["n"]:02d}'
        open(os.path.join(USCITA, nome + '.md'), 'w', encoding='utf-8').write(scrivi_scaletta(v, d) + '\n')
        open(os.path.join(USCITA, nome + '-voce.txt'), 'w', encoding='utf-8').write(scrivi_voce(v) + '\n')
        open(os.path.join(USCITA, nome + '.srt'), 'w', encoding='utf-8').write(scrivi_srt(v, d))
        for i, (r, dur) in enumerate(zip(v['righe'], d), 1):
            utile = dur - (PAUSA_S if pausa(r) and '…' in r['voce'] else 0)
            ritmo = parole(r['voce']) / max(utile, 1) * 60
            if ritmo > TROPPO_VELOCE:
                segnalate += 1
                controllo.append(f'| {v["n"]:02d}-{i:02d} ({mmss(r["t"])}) | {parole(r["voce"])} | {round(utile)} | {round(ritmo)} |')
        tot = sum(parole(r['voce']) for r in v['righe'])
        print(f'{nome}: {len(v["righe"])} righe, {tot} parole, circa {mmss(tot / PAROLE_MINUTO * 60)} di voce')
    if not segnalate:
        controllo.append('| – | – | – | nessuna |')
    open(os.path.join(USCITA, 'controllo.md'), 'w', encoding='utf-8').write('\n'.join(controllo) + '\n')
    print(f'righe troppo veloci: {segnalate}')


if __name__ == '__main__':
    main()

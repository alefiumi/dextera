#!/usr/bin/env python3
"""Scrive docs/corso-standard-aba/dati.json: sistema «Interpretazione dei dati» (lezione 19) della galassia «Test di ammissione LUISS con Docente»
(aba-test-docente). Stesso formato di logica.json; in più il campo «tabella» ({titolo, colonne, righe}) come nei quesiti LUISS di grafici:
l'app la mostra dopo il primo paragrafo della domanda. Fonti: «lezione» = materiale docente e asincrono della lezione 19; «file 02» = parte
«dati» del file 02 di ABA (risposte dalla parte commentata). Le domande 1–3, 4 e 13 del file 02 non sono usate: i dati del grafico non si
leggono nel file o la soluzione non corrisponde alla domanda (vedi l'elenco per il docente). Tutto «da verificare».
Uso: python3 docs/corso-standard-aba/build_dati.py"""
import json, os


def campo(v, fonte):
    return {'valore': v, 'fonte': fonte, 'stato': 'da verificare'}


VOCI, SAT = [], []


def q(id, sat, passo, tipo, intro, tb, domanda, opzioni, spiegazione, trappola=None, concetto=None, fonte='AI', origine=None, giusta=0):
    """intro = primo paragrafo (che cosa si guarda); tb = (titolo, colonne, righe), mostrata dopo il primo paragrafo; opzioni nell'ordine
    in cui si mostrano, giusta = indice della risposta giusta."""
    opz = [opzioni[giusta]] + [o for i, o in enumerate(opzioni) if i != giusta]
    assert len(set(opz)) == len(opz), id
    d = {}
    if concetto: d['concetto'] = campo(concetto, 'AI')
    d['domanda'] = campo(f'Nel rispondere alla prossima domanda si consideri {intro}.\n{domanda}', fonte)
    d['tabella'] = campo({'titolo': tb[0], 'colonne': tb[1], 'righe': tb[2]}, fonte)
    d['opzioni'] = campo(opz, fonte)
    d['spiegazione'] = campo(spiegazione, 'AI')
    if trappola: d['trappola'] = campo(trappola, 'AI')
    v = {'id': id, 'sat': sat, 'passo': passo, 'tipo': tipo}
    if giusta or fonte != 'AI': v['ordine'] = [opz.index(o) for o in opzioni]
    if origine: v['origine'] = origine
    v['dati'] = d
    VOCI.append(v)


def sat(id, nome, pianeta, lezione, minuti, leggi, strategia, luiss):
    SAT.append({'id': id, 'nome': nome, 'pianeta': pianeta, 'lezione': lezione, 'minuti': minuti,
                'leggi': {'sezioni': [{'titolo': t, 'testo': x} for t, x in leggi], 'registrazione': f'Registrazione della lezione {lezione}',
                          'fonte': 'slide della lezione, riscritte', 'stato': 'da verificare'},
                'strategia': campo(strategia, 'AI'), 'luiss': ['q.luiss.graf.%02d' % n for n in luiss]})


L19 = 'Lezione 19, slide {}'
AS = 'Lezione 19, materiale asincrono, esercizio {}'
F02 = 'File 02, dati, domanda {}'
REGOLE = ("Le tre regole di lettura",
          "1) Leggi titolo, assi, intestazioni delle colonne e note prima dei numeri. 2) Guarda le unità di misura: milioni, decine di migliaia, "
          "percentuali, euro. Un errore di unità fa sbagliare anche con il calcolo giusto. 3) Leggi le risposte prima di calcolare: se sono "
          "lontane tra loro basta una stima; se la domanda cita un dato che non c'è, la risposta è «non è possibile rispondere».")
CONTI = ("I conti che servono",
         "Percentuale → decimale: 8% = 0,08. Da uno spicchio noto al totale: totale = valore ÷ percentuale. Variazione percentuale: "
         "(finale − iniziale) ÷ iniziale × 100. Spesa totale = numero di elementi × valore medio. Medie con lo stesso divisore: confronta le somme.")
STRAT = ("1. Titolo, unità di misura e note.\n2. Leggi la domanda e le opzioni.\n3. Cerca solo i dati che servono: gli altri sono distrattori.\n"
         "4. Calcola, o stima se le opzioni sono lontane; poi rileggi l'ultima frase della domanda.")

# ═════════ tabelle dei dati ═════════
AUTO = ("Importazione di automobili, in milioni di euro (letture approssimative del grafico lineare)", ['Anno', 'Germania', 'Francia', 'Italia', 'Polonia'],
        [['2000', '900', '800', '600', '400'], ['2001', '1.100', '1.000', '600', '500'], ['2002', '1.200', '1.000', '700', '600'],
         ['2003', '1.300', '1.100', '800', '600'], ['2004', '1.300', '1.200', '1.000', '500']])
SETT = ("Settimanali acquistati dagli uomini in una famiglia italiana, percentuale per mese (istogramma)", ['Mese', 'Quota'],
        [[m, p] for m, p in zip(['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'],
                                ['3%', '1%', '6%', '5%', '10%', '10%', '20%', '25%', '10%', '5%', '3%', '2%'])])
ABACO = ("Appartamenti venduti dall'agenzia Abaco srl nei primi sei mesi (istogramma)", ['Mese', '2011', '2012'],
         [['Gennaio', '80', '105'], ['Febbraio', '75', '65'], ['Marzo', '95', '110'], ['Aprile', '85', '95'], ['Maggio', '75', '95'], ['Giugno', '70', '80']])
RETR = ("Retribuzioni del personale per reparto, quota del budget per le retribuzioni (grafico a barre)", ['Reparto', 'Quota'],
        [['Tecnico', '30'], ['Amministrativo', '10'], ['Produttivo', '20'], ['Spedizioni', '25'], ['Commerciale', '15']])
AGRI = ("Grafico a torta: spese totali 2011 dell'agriturismo «Montagne Verdi»", ['Voce', 'Quota'],
        [['Biancheria', '15%'], ['Colazioni', '10%'], ['Personale', '30%'], ['Promozione', '(non indicata)'], ['Spese generali', '20%']])
NEG = ("Grafico a torta: spese sostenute dal negozio per l'anno 2009", ['Voce di spesa', 'Quota'],
       [['Spese generali', '15%'], ['Pubblicità', '8%'], ['Omaggi', '7%'], ['Personale vendita', '20%'], ['Affitto locali', '20%'], ['Personale tecnico', '30%']])
TRAS = ("Grafico a torta: mezzo di trasporto preferito per gli spostamenti in città (campione di italiani, gennaio 2013)", ['Mezzo', 'Quota'],
        [['Bicicletta', '3%'], ['Bus', '25%'], ['Metropolitana', '20%'], ['Treno', '15%'], ['Automobile', '25%'], ['Moto/scooter', '12%']])
MICH = ("Grafico a torta: spese per la ristrutturazione dell'appartamento di Michele (budget complessivo 50.000 €)", ['Voce', 'Quota'],
        [['Pavimenti', '15%'], ['Impianto elettrico', '35%'], ['Cucina', '45%'], ['Climatizzazione', '5%']])
CITTA = ("Grafico a torta: distribuzione tra quattro città di un budget di 950.000 € per il settore sociale", ['Città', 'Quota'],
         [['Milano', '30%'], ['Roma', '27%'], ['Firenze', '23%'], ['Catania', '20%']])
SPORT = ("Sportivi italiani nel 2011", ['Sport', 'Persone che lo praticano*', 'Spesa annuale media per persona (€)'],
         [['Calcio', '4,5', '880'], ['Nuoto', '3,5', '710'], ['Tennis', '1,3', '580'], ['Pallacanestro', '0,6', '560'], ['* cifre espresse in milioni di individui', '', '']])
OCCH = ("Mercato italiano di occhiali da vista e da sole (in decine di migliaia)", ['Azienda', 'N 2008', '% 2008', 'N 2009', '% 2009'],
        [['NewLook', '90', '12,9', '111', '15,9'], ['Bon-Ton Girl', '55', '7,9', '61', '8,7'], ['Diorama', '99,5', '14,2', '123', '17,6'],
         ['Vision', '130', '18,6', '102', '14,6'], ['Rossi Ottica', '75', '10,7', '79', '11,3'], ['Altri', '250', '35,7', '224', '32,0']])
IMP = ("Numero di impiegati in alcune aziende", ['Anno', 'Y', 'T', 'F', 'E'], [['2011', '500', '100', '800', '460'], ['2012', '530', '850', '1.000', '500']])
STIP = ("Dipendenti e stipendio netto mensile medio di alcune aziende", ['Azienda', 'Dipendenti', 'Stipendio medio mensile'],
        [['Rossi', '100', '1.600 €'], ['Bianchi', '150', '1.000 €'], ['Verdi', '100', '1.500 €'], ['Neri', '50', '800 €']])
ANN = ("Annunci sui quotidiani in una settimana (solo le righe che servono)", ['Giorno', 'Divertimenti', 'Totale annunci'],
       [['Lunedì', '12', '102'], ['Martedì', '18', '176'], ['Mercoledì', '12', '68'], ['Giovedì', '10', '66'], ['Venerdì', '8', '72'], ['Sabato', '18', '106'], ['Domenica', '42', '196']])
TULL = ("Tullio S.p.A., anno 2001", ['Prodotto', 'Costo di produzione', 'Pezzi venduti (migliaia)', "Prezzo all'ingrosso"],
        [['T-shirt', '12 €', '10', '20 €'], ['Canottiere', '13 €', '8', '20 €'], ['Camicie', '7 €', '15', '15 €'], ['Pantaloni', '15 €', '15', '25 €']])
TESS = ("Vendite per tipo di tessuto, valori in percentuale (cotone · lana · seta)", ['Paese e anno', 'Cotone', 'Lana', 'Seta'],
        [[f'{p} {a}', *v.split()] for p, rows in [
            ('Stati Uniti', [('1990', '3 35 62'), ('1995', '3 34 63'), ('2001', '3 33 64'), ('2003', '2 32 66')]),
            ('Gran Bretagna', [('1990', '2 39 59'), ('1995', '2 37 61'), ('2001', '2 35 63'), ('2003', '2 36 62')]),
            ('Giappone', [('1990', '6 47 47'), ('1995', '5 42 53'), ('2001', '4 43 53'), ('2003', '3 42 55')]),
            ('Francia', [('1990', '6 38 56'), ('1995', '5 38 57'), ('2001', '4 34 62'), ('2003', '4 34 62')]),
            ('Germania', [('1990', '3 50 47'), ('1995', '3 44 53'), ('2001', '3 42 55'), ('2003', '2 38 60')]),
            ('Canada', [('1990', '4 31 65'), ('1995', '4 32 64'), ('2001', '4 33 63'), ('2003', '3 30 67')])] for a, v in rows])
BELLA = ("Negozio BellaBlu: prezzi prima e dopo lo sconto dei saldi", ['Capo', 'Prezzo intero', 'Prezzo scontato'],
         [['Maglione', '250,00 €', '175,00 €'], ['Pantaloni', '270,00 €', '216,00 €'], ['Cappello', '25,00 €', '21,25 €'], ['Borsa', '370,00 €', '277,50 €'], ['Cintura', '80,00 €', '68,00 €']])
GRL, IST, TOR, TAB = 'il grafico che segue (grafico lineare)', 'il grafico che segue (istogramma)', 'il grafico che segue (grafico a torta)', 'la tabella che segue'

P = 'aba-grafici'
# ═════════ 31 · Grafici lineari e istogrammi ═════════
S = 'aba-lineari'
sat(S, 'Grafici lineari e istogrammi', P, 19, 30, [
    ("Che cosa chiede quest'area",
     "Cinque domande su cinquanta, il 10%: un grafico lineare, un istogramma, un grafico a torta o una tabella, e una domanda. La matematica è "
     "elementare (percentuali, proporzioni, medie): la difficoltà è scegliere i dati utili, con attenzione e in fretta, circa un minuto e mezzo a domanda."),
    REGOLE,
    ("Il grafico lineare",
     "Mostra quantità che cambiano nel tempo: oltre ai singoli valori fa vedere l'andamento, se una linea sale, scende o ne incrocia un'altra. Leggi "
     "solo il punto che serve (l'anno, la linea) e poi l'unità di misura dell'asse."),
    ("L'istogramma",
     "Barre verticali che mostrano come si distribuisce un insieme di dati. Prima di tutto: le barre sono numeri assoluti o percentuali? Se sono "
     "percentuali e la domanda dà un valore assoluto, quel valore fa da ponte: se il 5% vale 25 copie, l'1% vale 5 copie."),
    CONTI,
], STRAT, [2, 3, 4, 5, 6, 9, 10, 13, 14, 17, 20, 21, 23, 25, 30])
T = 'Grafico lineare'
q('aba.lin.01', S, 1, T, GRL, AUTO,
  "Considerando che nel grafico i valori sono espressi in milioni di euro, nel 2002 quanto ha speso la Francia in più della Polonia per l'importazione di automobili?",
  ['€ 600.000.000,00', '€ 700.000.000,00', '€ 850.000.000,00', '€ 400.000.000,00', 'Nessuna delle precedenti è corretta'],
  "Passo 1: solo l'anno 2002: Francia 1.000, Polonia 600.\nPasso 2: 1.000 − 600 = 400.\nPasso 3: unità di misura: milioni di euro, quindi 400 × 1.000.000 = 400.000.000 €.",
  "Fermarsi a «400» e scegliere «nessuna delle precedenti», o prendere 600 milioni, che è il valore della Polonia.",
  concetto="Grafico lineare: leggi solo il punto che serve e poi applica l'unità di misura dell'asse.", fonte='lezione', origine=L19.format(7), giusta=3)
T = 'Istogramma'
q('aba.lin.02', S, 1, T, IST, SETT,
  "Considerando che nel mese di aprile gli uomini hanno acquistato 25 settimanali, quanti settimanali sono stati acquistati dal pubblico maschile a luglio?",
  ['55', '75', '150', '100', '220'],
  "Passo 1: le barre sono percentuali, il dato assoluto è aprile: 5% = 25 settimanali.\nPasso 2: quindi 1% = 5 settimanali.\nPasso 3: luglio è il 20%: 20 × 5 = 100. "
  "Con la proporzione: 5 : 25 = 20 : x, x = 100. Gli altri mesi non servono.", "Trattare le percentuali come numeri di copie.",
  concetto="Istogramma in percentuale: un valore assoluto noto fa da ponte per tutti gli altri.", fonte='lezione', origine=L19.format(9), giusta=3)
q('aba.lin.03', S, 1, T, IST, ABACO,
  "Quale è la proporzione tra le vendite totali di febbraio per entrambi gli anni in esame e le vendite totali di aprile per entrambi gli anni in esame?",
  ['1:2', '2:3', '2:5', '4:5', '7:9'],
  "Passo 1: «entrambi gli anni» = somma delle due barre. Febbraio: 75 + 65 = 140. Aprile: 85 + 95 = 180.\nPasso 2: 140 : 180, dividendo per 20: 7 : 9.\n"
  "Passo 3: 4 : 5 (0,8) è molto vicino a 7 : 9 (0,78): qui la stima non basta, serve il conto esatto.", "Scegliere 4:5 stimando a occhio.",
  fonte='lezione', origine=L19.format(20), giusta=4)
q('aba.lin.04', S, 1, T, IST, ABACO,
  "Considerando entrambi gli anni presi in esame, il numero medio di appartamenti venduti nel mese di giugno è maggiore del valore medio riscontrato nel mese di:",
  ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio'],
  "Tutte le medie dividono per 2: basta confrontare le somme. Giugno 150; gennaio 185, febbraio 140, marzo 205, aprile 180, maggio 170. Solo febbraio è sotto giugno.",
  "Calcolare tutte le medie una per una, perdendo tempo.", concetto="Medie con lo stesso divisore: confronta direttamente le somme.",
  fonte='lezione', origine=L19.format(21), giusta=1)
q('aba.lin.05', S, 2, T, IST, ABACO, "Qual è il numero medio di appartamenti venduti nei primi sei mesi dell'anno 2011?",
  ['73', '80', '83', '85', '90'], "Solo la colonna 2011: 80 + 75 + 95 + 85 + 75 + 70 = 480; 480 ÷ 6 = 80. La colonna 2012 è un distrattore.", "Usare anche il 2012.",
  fonte='lezione', origine=AS.format(5), giusta=1)
q('aba.lin.06', S, 2, T, IST, ABACO,
  "Considerando entrambi gli anni presi in esame, le vendite totali di giugno corrispondono a quale percentuale delle vendite totali di marzo?",
  ['58,77%', '62,08%', '73,17%', '85,25%', '91,01%'],
  "Giugno: 70 + 80 = 150; marzo: 95 + 110 = 205. 150 ÷ 205 = 0,7317, cioè 73,17%. Si divide per marzo, perché la domanda chiede giugno rispetto a marzo.",
  "Dividere marzo per giugno.", fonte='lezione', origine=AS.format(6), giusta=2)
T = 'Grafico lineare'
q('aba.lin.07', S, 2, T, GRL, AUTO,
  "Se in Francia nel 2005 si è speso il 15% in meno rispetto al 2004 per l'importazione di automobili, a quanto ammonta la spesa per il 2005 in questo stato?",
  ['€ 1.100.000.000,00', '€ 1.000.100.000,00', '€ 1.020.000.000,00', '€ 900.000.000,00', '€ 620.200.000,00'],
  "Francia 2004: 1.200 milioni. Il 15% è 180 milioni; 1.200 − 180 = 1.020 milioni = 1.020.000.000 €. Più rapido: 1.200 × 0,85 = 1.020.",
  "Togliere 150 milioni invece del 15%.", fonte='file 02', origine=F02.format(18), giusta=2)
q('aba.lin.08', S, 2, T, GRL, AUTO, "Nel 2003 quanto ha speso l'Italia in meno della Germania per l'importazione delle automobili?",
  ['€ 500.000.000,00', '€ 300.100.000,00', '€ 600.000.000,00', '€ 5.600.000,00', 'nessuna delle precedenti è corretta'],
  "2003: Germania 1.300, Italia 800. Differenza 500 milioni = 500.000.000 €.", "Leggere l'anno sbagliato.", fonte='file 02', origine=F02.format(19), giusta=0)
T = 'Istogramma'
q('aba.lin.09', S, 3, T, 'il grafico a barre che segue', RETR, "Qual è il rapporto tra le retribuzioni dei tecnici e quelle degli amministrativi?",
  ['3/1', '1/3', '1/2', '2/3', '2/1'], "Tecnici 30, amministrativi 10: 30/10 = 3/1. L'ordine conta: tecnici al numeratore.", "Rovesciare il rapporto (1/3).",
  fonte='file 02', origine=F02.format(20), giusta=0)
q('aba.lin.10', S, 3, T, 'il grafico a barre che segue', RETR,
  "Qual è la proporzione del budget destinata alle retribuzioni del personale addetto alle spedizioni?",
  ['1/25', '1/5', '1/8', '1/4', '1/3'], "Totale: 30 + 10 + 20 + 25 + 15 = 100. Spedizioni 25: 25/100 = 1/4.", "Leggere 25 come 1/25.",
  fonte='file 02', origine=F02.format(21), giusta=3)

# ═════════ 32 · Grafici a torta ═════════
S = 'aba-torta'
sat(S, 'Grafici a torta', P, 19, 25, [
    REGOLE,
    ("Il grafico a torta",
     "Mostra come un totale si divide nelle sue parti. Tutta la torta vale il 100%; ogni spicchio è una frazione del totale. Quasi tutte le domande "
     "si risolvono in due modi: dalla percentuale alla cifra (percentuale × totale) o da uno spicchio noto al totale (valore ÷ percentuale)."),
    ("Dati mancanti e dati superflui",
     "Se uno spicchio non ha la percentuale, chiediti se serve: spesso no. Se la domanda cita una voce che nella torta non c'è (i taxi, per esempio), "
     "non si può calcolare: la risposta è «non è possibile rispondere»."),
    CONTI,
], "1. Il totale è dato o va ricavato da uno spicchio?\n2. Percentuale → decimale (35% = 0,35) e moltiplica.\n3. La voce della domanda è nella torta? "
   "Se no, «non è possibile rispondere».\n4. Controlla la virgola: 7% è 0,07, non 7.", [1, 11, 12, 22])
T = 'Grafico a torta'
q('aba.tor.01', S, 1, T, TOR, AGRI,
  "Nel 2012 le percentuali di spesa non sono cambiate rispetto al 2011 e per la voce biancheria sono stati spesi 6.000 €. A quanto ammontano le spese totali per il 2012?",
  ['60.000 €', '95.000 €', '45.000 €', '40.000 €'],
  "Passo 1: la promozione non ha la percentuale, ma non serve.\nPasso 2: biancheria 15% = 6.000 €.\nPasso 3: totale = 6.000 ÷ 0,15 = 40.000 €. Verifica: 15% di 40.000 = 6.000.",
  "Perdere tempo a ricavare la promozione.", concetto="Torta: da uno spicchio noto al totale, totale = valore ÷ percentuale.",
  fonte='lezione', origine=L19.format(11), giusta=3)
q('aba.tor.02', S, 1, T, TOR, NEG, "Fatta pari a P la somma destinata alle spese, si può affermare che:",
  ["La spesa destinata agli «Omaggi» corrisponde a 7P", "La spesa destinata al «Personale» (tecnico e di vendita complessivamente) corrisponde a 0,50P",
   "Le «Spese generali» corrispondono a 1,5P", "Le spese per il «Personale tecnico» saranno minori di quelle per il «Personale di vendita»", 'Nessuna di queste affermazioni è corretta'],
  "P è tutta la torta. Omaggi 7% = 0,07P; personale 30% + 20% = 50% = 0,50P; spese generali 15% = 0,15P; il tecnico (30%) costa più della vendita (20%). Vera la seconda.",
  "Sbagliare la virgola: 7% non è 7P.", fonte='lezione', origine=L19.format(16), giusta=1)
q('aba.tor.03', S, 1, T, TOR, TRAS,
  "Nel grafico non figurano le persone che preferiscono muoversi a piedi. Sappiamo però che queste sono pari a un terzo di coloro che preferiscono muoversi in taxi. Quante sono per gennaio 2013 le persone che preferiscono muoversi a piedi?",
  ['La metà di quanti preferiscono muoversi in metropolitana', 'Il doppio di quanti preferiscono muoversi con la bicicletta', 'Il 7% del campione totale',
   'Il 25% di quanti preferiscono muoversi con il bus', 'Non è possibile rispondere in base ai dati disponibili'],
  "I pedoni sono un terzo di chi va in taxi, ma il taxi nella torta non c'è. Senza quel dato non si può calcolare nulla: le altre opzioni sono numeri plausibili messi per far partire i conti.",
  "Cominciare a calcolare senza controllare che il dato citato ci sia.", concetto="Se la domanda cita un dato che non è nel grafico, la risposta è «non è possibile rispondere».",
  fonte='lezione', origine=L19.format(18), giusta=4)
q('aba.tor.04', S, 1, T, TOR, TRAS,
  "A febbraio 2013 le percentuali sono le stesse di gennaio, ma il gruppo totale è composto da 3.200 persone. Si può dire che hanno indicato come mezzo preferito:",
  ['il bus, 800 persone', 'la moto, 500 persone', 'la bicicletta, 32 persone', "l'automobile, 640 persone", 'il treno, 1.050 persone'],
  "Parti dalla più facile: bus 25% = un quarto di 3.200 = 800. Vera. (Moto 384, bicicletta 96, automobile 800, treno 480.) Trovata una vera, ti puoi fermare.",
  None, fonte='lezione', origine=L19.format(19), giusta=0)
q('aba.tor.05', S, 1, T, TOR, MICH,
  "Per comprare un nuovo forno a gas, Michele spende metà dei soldi destinati ai lavori da fare in cucina. Quanto spende per il forno a gas?",
  ['11.250 €', '18.750 €', '22.500 €', '25.525 €', '45.000 €'],
  "Passo 1: cucina 45% di 50.000 = 22.500 €.\nPasso 2: metà: 11.250 €. 22.500 è chi dimentica di dividere per due; 45.000 è chi legge «45%» come «45.000».",
  "Dimenticare l'ultimo passaggio (la metà).", fonte='lezione', origine=L19.format(25), giusta=0)
q('aba.tor.06', S, 2, T, TOR, NEG,
  "Sappiamo che nell'anno 2009 sono stati spesi 2.500 € in pubblicità. Quanto è stato speso per l'affitto dei locali, in quello stesso anno?",
  ['1.500 €', '2.750 €', '31.250 €', '6.250 €', '12.500 €'],
  "Pubblicità 8% = 2.500: totale = 2.500 ÷ 0,08 = 31.250 €. Affitto 20%: 31.250 × 0,20 = 6.250 €. 31.250 è il totale, non la risposta.", "Fermarsi al totale.",
  fonte='lezione', origine=AS.format(1), giusta=3)
q('aba.tor.07', S, 2, T, TOR, TRAS,
  "Sapendo che nel campione le persone che preferiscono muoversi in treno sono 210, quante persone hanno indicato come mezzo preferito la metropolitana?",
  ['230', '270', '280', '300', '310'], "Treno 15% = 210: totale 1.400. Metropolitana 20%: 280. Con la proporzione: 15 : 210 = 20 : x, x = 280.", None,
  fonte='lezione', origine=AS.format(3), giusta=2)
q('aba.tor.08', S, 2, T, TOR, TRAS, "Quale frazione del campione preferisce come mezzo di trasporto l'automobile?",
  ['1/3', '2/3', '1/4', '4/7', '2/5'], "Automobile 25% = 25/100 = 1/4.", None, fonte='lezione', origine=AS.format(4), giusta=2)
q('aba.tor.09', S, 2, T, TOR, MICH, "Quanto spende Michele per l'impianto elettrico?",
  ['12.000 €', '14.000 €', '17.500 €', '27.300 €', '35.000 €'], "35% di 50.000 = 50.000 × 0,35 = 17.500 €.", "Leggere «35%» come «35.000».",
  fonte='lezione', origine=AS.format(8), giusta=2)
q('aba.tor.10', S, 3, T, TOR, CITTA, "Quanto denaro è stato dato alla città di Catania?",
  ['€ 180.000,00', '€ 177.000,00', '€ 200.000,00', '€ 190.000,00', '€ 218.500,00'], "Catania 20% di 950.000 = 190.000 €. 218.500 è la quota di Firenze (23%).",
  None, fonte='file 02', origine=F02.format(11), giusta=3)
q('aba.tor.11', S, 3, T, TOR, CITTA, "Quanto denaro è stato dato complessivamente alle città di Roma e Firenze?",
  ['€ 475.000,00', '€ 551.000,00', '€ 484.000,00', '€ 455.500,00', '€ 549.500,00'],
  "Somma prima le percentuali: 27% + 23% = 50%, metà di 950.000 = 475.000 €. Un solo calcolo invece di due.", None, fonte='file 02', origine=F02.format(12), giusta=0)
q('aba.tor.12', S, 3, T, TOR, CITTA, "Quanto denaro hanno ricevuto Milano e Catania insieme, rispetto a Roma e Firenze insieme?",
  ['Esattamente la stessa somma', '95.000 € in più', '95.000 € in meno', '28.500 € in più'],
  "Milano + Catania = 30% + 20% = 50%; Roma + Firenze = 27% + 23% = 50%. Stessa quota, quindi stessa somma: non serve nessun calcolo in euro.",
  "Calcolare le quattro cifre in euro prima di confrontare le percentuali.")

# ═════════ 33 · Tabelle ═════════
S = 'aba-tabelle'
sat(S, 'Tabelle a doppia entrata', P, 19, 30, [
    REGOLE,
    ("La tabella",
     "Mette in relazione più dati: spesso si moltiplicano due colonne (persone × spesa media, pezzi × prezzo). Le note in fondo alla tabella sono il "
     "posto preferito dove si nasconde l'unità di misura («cifre in milioni»)."),
    ("Quando le opzioni sono la stessa cifra",
     "Se le opzioni sono tutte 336 con zeri diversi, la domanda non controlla il conto: controlla se hai letto la nota sull'unità. Se si distinguono "
     "solo per il segno (più o meno), controlla in che direzione stai sottraendo."),
    CONTI,
], "1. Riga e colonna giuste: evidenziale con il dito.\n2. Note e unità di misura.\n3. Una sola colonna non basta quasi mai: chi ha più dipendenti non è "
   "per forza chi spende di più.\n4. Variazioni percentuali: dividi sempre per il valore iniziale.", [7, 8, 15, 16, 18, 19, 24, 26, 27, 28, 29])
T = 'Tabella'
q('aba.tab.01', S, 1, T, TAB, SPORT,
  "Considerata la spesa media individuale in un anno, quanto spendevano nel 2011 complessivamente gli italiani che praticavano regolarmente la pallacanestro?",
  ['336 €', '33.600 €', '3.360.000 €', '33.600.000 €', '336.000.000 €'],
  "Passo 1: riga della pallacanestro: 0,6 e 560.\nPasso 2: 0,6 × 560 = 336.\nPasso 3: la nota dice che le persone sono in milioni: 336 milioni = 336.000.000 €. Le opzioni "
  "sono tutte 336 con zeri diversi: la domanda controlla la nota.", "Non leggere la nota sotto la tabella.",
  concetto="Tabelle: le note in fondo dicono l'unità di misura; spesso si moltiplicano due colonne.", fonte='lezione', origine=L19.format(13), giusta=4)
q('aba.tab.02', S, 1, T, TAB, OCCH, "A quanto ammonta la differenza di pezzi venduti in totale tra il 2009 e il 2008?",
  ['Più di 500.000 pezzi in più nel 2009', '5.000 pezzi in più nel 2009', '5.000 pezzi in meno nel 2009', '10.000 pezzi in meno nel 2009', 'La differenza è molto vicina allo zero'],
  "Passo 1: «in decine di migliaia»: ogni unità vale 10.000 pezzi.\nPasso 2: 2008: 699,5; 2009: 700. Differenza +0,5.\nPasso 3: 0,5 × 10.000 = 5.000 pezzi in più nel 2009. "
  "«Molto vicina allo zero» è vero in senso relativo, ma la domanda chiede di quantificare.", "Sbagliare il segno della sottrazione.",
  fonte='lezione', origine=L19.format(17), giusta=1)
q('aba.tab.03', S, 1, T, TAB, IMP, "In percentuale, di quanto sono aumentati i dipendenti di F dal 2011 al 2012?",
  ['25 %', '30 %', '50 %', '75 %'], "Da 800 a 1.000: +200. 200 ÷ 800 = 0,25 = 25%. Si divide per il valore iniziale: con 1.000 al denominatore verrebbe 20%.",
  "Dividere per il valore finale.", concetto="Variazione percentuale = (finale − iniziale) ÷ iniziale × 100.", fonte='lezione', origine=L19.format(22), giusta=0)
q('aba.tab.04', S, 1, T, TAB, IMP,
  "Dopo il 2012, T licenzierà 150 persone ogni anno, mentre Y ne assumerà altre 30 ogni anno. In quale anno la Y avrà per la prima volta un numero di dipendenti maggiore dei dipendenti di T?",
  ['2013', '2014', '2015', '2016', '2017'],
  "2012: Y 530, T 850. 2013: Y 560, T 700. 2014: Y 590, T 550: Y passa davanti. Più rapido: il divario di 320 cala di 180 l'anno: dopo due anni è negativo.",
  None, fonte='lezione', origine=L19.format(23), giusta=1)
q('aba.tab.05', S, 1, T, TAB, STIP, "Quale azienda ha la maggiore uscita mensile, considerando solo gli stipendi netti mensili?",
  ['Rossi', 'Bianchi', 'Verdi', 'Neri', 'Verdi e Neri'],
  "Uscita = dipendenti × stipendio medio. Rossi 160.000; Bianchi 150.000; Verdi 150.000; Neri 40.000. Bianchi ha più dipendenti, Rossi lo stipendio più alto: decide il prodotto.",
  "Guardare una sola colonna.", fonte='lezione', origine=L19.format(24), giusta=0)
q('aba.tab.06', S, 2, T, TAB, OCCH, "Quale azienda ha avuto la più grande diminuzione di vendite tra il 2008 e l'anno seguente?",
  ['NewLook', 'Bon-Ton Girl', 'Diorama', 'Vision', 'Rossi Ottica'],
  "Solo Vision cala: da 130 a 102, −28, cioè 280.000 pezzi. Le altre aziende crescono. «Altri» cala di 26 ma non è tra le opzioni.", None,
  fonte='lezione', origine=AS.format(2), giusta=3)
q('aba.tab.07', S, 2, T, TAB, STIP, "Quanto percepisce in media ogni anno un dipendente della Verdi, considerando 14 mensilità?",
  ['18.000 €', '19.000 €', '20.000 €', '21.000 €', '29.000 €'], "1.500 € × 14 = 21.000 €. Il numero di dipendenti è un distrattore: la domanda riguarda un dipendente.",
  None, fonte='lezione', origine=AS.format(7), giusta=3)
q('aba.tab.08', S, 2, T, TAB, ANN,
  "La percentuale di annunci relativi all'argomento «Divertimenti» rispetto al totale degli annunci di ciascun giorno è:",
  ['maggiore il mercoledì del lunedì', 'minore la domenica del giovedì', 'maggiore il sabato del mercoledì', 'minore il sabato del martedì', 'maggiore il lunedì del mercoledì'],
  "Lunedì 12/102 ≈ 12%; martedì 18/176 ≈ 10%; mercoledì 12/68 ≈ 18%; giovedì 10/66 ≈ 15%; sabato 18/106 ≈ 17%; domenica 42/196 ≈ 21%. Vera la prima. "
  "Basta la stima: 12 su 68 è molto più di 12 su 102, perché il numeratore è lo stesso.", "Confrontare i numeri di annunci invece delle percentuali.",
  fonte='file 02', origine=F02.format(5) + ' (dalla tabella si riportano solo le righe che servono: nel file il grafico non si legge, i valori sono quelli della soluzione)', giusta=0)
q('aba.tab.09', S, 2, T, TAB, TULL, "Per quale prodotto c'è stato il maggior profitto?",
  ['t-shirt', 'canottiere', 'camicie', 'pantaloni', 'non è possibile rispondere in base a questi dati'],
  "Profitto = (prezzo − costo) × pezzi. T-shirt 8 × 10.000 = 80.000; canottiere 7 × 8.000 = 56.000; camicie 8 × 15.000 = 120.000; pantaloni 10 × 15.000 = 150.000.",
  "Guardare solo il margine per pezzo o solo i pezzi venduti.", fonte='file 02', origine=F02.format(6), giusta=3)
q('aba.tab.10', S, 2, T, TAB, TULL, "Qual è stata l'entrata totale data dalla vendita di canottiere nel 2001?",
  ['€ 13.000,00', '€ 20.000,00', '€ 56.000,00', '€ 160.000,00', 'non è possibile rispondere in base a questi dati'],
  "Entrata = prezzo × pezzi: 20 € × 8.000 = 160.000 €. 56.000 è il profitto, non l'entrata.", "Confondere entrata e profitto.", fonte='file 02', origine=F02.format(7), giusta=3)
q('aba.tab.11', S, 3, T, TAB, TESS, "Dai dati in tabella si può osservare che:",
  ["le vendite del cotone negli Stati Uniti erano, nel 2003, pari a un terzo di quelle francesi nello stesso anno",
   "per la seta nel 2001 in Canada si sono registrate vendite pari a quelle degli Stati Uniti",
   "il Giappone è il paese che ha manifestato il maggior decremento percentuale delle vendite per quanto attiene al cotone",
   "la lana era il tipo di tessuto trainante in Giappone nel 1990", "non è possibile rispondere in base a questi dati"],
  "Cotone 2003: USA 2, Francia 4 (la metà, non un terzo). Seta 2001: Canada 63, USA 64. Cotone in Giappone da 6 a 3: il calo maggiore. Giappone 1990: lana 47 = seta 47.",
  None, fonte='file 02', origine=F02.format(8), giusta=2)
q('aba.tab.12', S, 3, T, TAB, TESS, "Dai dati riportati in tabella risulta che:",
  ["le vendite del cotone hanno subito una forte flessione durante gli anni in Germania",
   "la vendita della seta, nel periodo considerato, ha avuto l'incremento percentuale maggiore in Giappone",
   "nel periodo considerato in nessun caso si sono registrati incrementi superiori a 8 punti percentuali",
   "nel periodo considerato il decremento percentuale maggiore nella vendita della lana è osservabile per la Germania",
   "non è possibile rispondere in base a questi dati"],
  "Lana in Germania da 50 a 38: −12 punti, il calo maggiore. La seta in Germania sale da 47 a 60 (+13): più del Giappone (+8) e più di 8 punti. Il cotone in Germania passa da 3 a 2.",
  None, fonte='file 02', origine=F02.format(9), giusta=3)
q('aba.tab.13', S, 3, T, TAB, TESS, "In base alle informazioni fornite nella tabella, quale delle seguenti affermazioni è esatta?",
  ["la differenza più contenuta tra le vendite della lana e della seta per il 2003 è osservabile in Germania",
   "in tutti i paesi considerati e per tutti gli anni le vendite della seta sono superiori a quelle della lana",
   "in tutti i paesi, tra l'inizio e la fine del periodo considerato, si osservano decrementi delle vendite per la lana",
   "nel 1995 le vendite della lana dei paesi considerati manifestano differenze non superiori al 5%", "non è possibile rispondere in base a questi dati"],
  "Lana dal 1990 al 2003: USA 35→32, GB 39→36, Giappone 47→42, Francia 38→34, Germania 50→38, Canada 31→30: cala ovunque. La differenza lana–seta più piccola nel 2003 è il "
  "Giappone (42 e 55); nel 1990 in Germania la lana supera la seta; nel 1995 la lana va da 32 a 44.", None, fonte='file 02', origine=F02.format(10), giusta=2)
q('aba.tab.14', S, 3, T, TAB, BELLA, "Nel negozio BellaBlu, quale percentuale di sconto è stata applicata al maglione?",
  ['30%', '70%', '25%', '40%', '35%'], "Sconto 250 − 175 = 75 €; 75 ÷ 250 = 0,30 = 30%. 70% è il prezzo pagato, non lo sconto.", "Rispondere con la percentuale pagata.",
  fonte='file 02', origine=F02.format(14), giusta=0)
q('aba.tab.15', S, 3, T, TAB, BELLA, "Quale percentuale di sconto è stata applicata ai pantaloni, nel negozio BellaBlu?",
  ['15%', '30%', '50%', '25%', '20%'], "270 − 216 = 54 €; 54 ÷ 270 = 0,20 = 20%.", None, fonte='file 02', origine=F02.format(15), giusta=4)
q('aba.tab.16', S, 3, T, TAB, BELLA, "Quale percentuale di sconto è stata applicata alla cintura, nel negozio BellaBlu?",
  ['10%', '20%', '5%', '15%', '25%'], "80 − 68 = 12 €; 12 ÷ 80 = 0,15 = 15%.", "Dividere lo sconto per il prezzo scontato (12 ÷ 68 ≈ 18%).",
  fonte='file 02', origine=F02.format(16), giusta=3)

# ───────────────────────── scrittura ─────────────────────────
PIANETI = [{'id': P, 'nome': 'Grafici e tabelle', 'lezioni': [19], 'satelliti': [s['id'] for s in SAT]}]
ids = [v['id'] for v in VOCI]
assert len(ids) == len(set(ids)), 'id doppi'
for s in SAT:
    mie = [v for v in VOCI if v['sat'] == s['id']]
    s['passi'] = {n: [v['id'] for v in mie if v['passo'] == n] for n in (1, 2, 3)}
    s['quesiti_passi_2_3'] = len(s['luiss']) + len(s['passi'][2]) + len(s['passi'][3])
OUT = {'version': 1, 'galassia': 'aba-test-docente', 'nome_galassia': 'Test di ammissione LUISS con Docente',
       'sistema': {'id': 'aba-dati', 'nome': 'Interpretazione dei dati', 'icona': '📊'},
       'nota': ("Contenuti del sistema «Interpretazione dei dati», scritti il 18/12/2026 dalla chat principale. Le tre regole di lettura e la stima stanno nel "
                "«Leggi e guarda» di ogni satellite (deciso: non sono un satellite a sé). Passo 1 = esempi ed esercitazioni della lezione 19, con la "
                "soluzione passo passo; passi 2 e 3 = esercizi dell'asincrono, del file 02, uno nuovo («AI») e i quesiti di grafici della galassia LUISS. "
                "I grafici sono dati come tabella (campo «tabella»), come nella galassia LUISS: in futuro si possono affiancare i grafici originali. "
                "Tutto da verificare dal docente. Dextera non è prodotta né approvata da LUISS."),
       'pianeti': PIANETI, 'satelliti': SAT, 'voci': VOCI}
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'dati.json')
import carosello; carosello.applica(SAT)  # «Leggi e guarda» divisi in schede per il carosello
json.dump(OUT, open(p, 'w'), ensure_ascii=False, indent=1)
for s in SAT:
    print(f"{s['id']:14} passo1={len(s['passi'][1]):2}  nuovi2/3={len(s['passi'][2])+len(s['passi'][3]):2}  luiss={len(s['luiss']):2}  tot2/3={s['quesiti_passi_2_3']}")
print(len(VOCI), 'voci')

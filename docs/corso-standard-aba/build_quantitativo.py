#!/usr/bin/env python3
"""Scrive docs/corso-standard-aba/quantitativo.json: sistema «Ragionamento quantitativo» (lezioni 14–16) della galassia «Test di ammissione LUISS con
Docente» (aba-test-docente). Stesso formato di verbale.json. Fonti: «lezione» = slide delle lezioni (materiale docente e slide V0 di
del Corso Standard ABA, con la numerazione dei quiz del syllabus); «file 02» = «02 - Set di esercizi e soluzioni commentate» di ABA (problem solving);
«AI» = scritto qui. Tutto «da verificare». Uso: python3 docs/corso-standard-aba/build_quantitativo.py"""
import json, os


def campo(v, fonte):
    return {'valore': v, 'fonte': fonte, 'stato': 'da verificare'}


VOCI, SAT = [], []


def q(id, sat, passo, tipo, domanda, opzioni, spiegazione, trappola=None, concetto=None, fonte='AI', origine=None, giusta=0):
    """opzioni nell'ordine in cui si mostrano; giusta = indice della risposta giusta. Si salvano con la giusta per prima e «ordine» fisso."""
    opz = [opzioni[giusta]] + [o for i, o in enumerate(opzioni) if i != giusta]
    assert len(set(opz)) == len(opz), id
    d = {}
    if concetto: d['concetto'] = campo(concetto, 'AI')
    d['domanda'] = campo(domanda, fonte)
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
                'strategia': campo(strategia, 'AI'), 'luiss': ['q.luiss.' + x for x in luiss]})


L = lambda n: f'q.luiss.{n}'
V0 = 'Slide V0 «Matematica e logica matematica», quiz {}'
L14 = 'Lezione 14, slide {}'
PS = 'Slide V0 «Problem solving», domanda {}'
L15 = 'Lezione 15, slide {}'
F02 = 'File 02, problem solving, domanda {}'
L16 = 'Lezione 16, slide {}'

# ═════════ Pianeta 1 · Aritmetica e algebra (lezione 14) ═════════
P = 'aba-aritmetica'
S = 'aba-numeri'
sat(S, 'Numeri, frazioni, potenze e radici', P, 14, 30, [
    ("I numeri reali",
     "I numeri reali sono tutti i numeri che stanno su una retta. Si dividono in razionali, che si scrivono come rapporto di due interi (1/2, "
     "−3, 0,125, 0,333…), e irrazionali, che non si possono scrivere così (√2, π). In forma decimale un razionale è finito o periodico, un "
     "irrazionale è infinito e non periodico."),
    ("Da decimale a frazione",
     "Si scrive il numero senza la virgola al numeratore e, al denominatore, 1 seguito da tanti zeri quante sono le cifre dopo la virgola: "
     "0,085 = 85/1000; 0,020 = 20/1000 = 2/100. Poi, se serve, si semplifica."),
    ("Potenze",
     "Stessa base: nel prodotto gli esponenti si sommano (2³ × 2⁴ = 2⁷), nel quoziente si sottraggono, nella potenza di potenza si moltiplicano "
     "((2³)² = 2⁶). Un esponente negativo vuol dire «uno diviso»: 10⁻² = 1/100."),
    ("Esponenti frazionari e radici",
     "Una potenza con esponente 1/2 è una radice quadrata: (16/9)^(1/2) = √(16/9) = 4/3. La radice di una frazione è la radice del numeratore "
     "diviso la radice del denominatore. Per sommare radici si porta fuori il quadrato: √50 = 5√2, √8 = 2√2."),
], "1. Semplifica prima di calcolare: frazioni ridotte, potenze con la stessa base.\n2. Esponente 1/2 = radice quadrata.\n"
   "3. Da decimale a frazione: numero senza virgola su 1 seguito da tanti zeri quante le cifre decimali.\n4. Controlla l'ordine di grandezza "
   "della risposta prima di sceglierla.",
   ['calc.01', 'calc.02', 'calc.03', 'calc.04', 'calc.11', 'calc.12', 'calc.13', 'calc.14', 'calc.21', 'calc.22', 'calc.23', 'calc.30'])
T = 'Numeri e potenze'
q('aba.num.01', S, 1, T, 'Quale di questi numeri è reale irrazionale?', ['5/2', '0,125', '√2'],
  "Passo 1: un numero è razionale se si scrive come rapporto di due interi.\nPasso 2: 5/2 è già una frazione; 0,125 = 125/1000 = 1/8.\n"
  "Passo 3: √2 non si può scrivere come rapporto di interi (il suo decimale è infinito e non periodico): è irrazionale.",
  'Pensare che ogni numero con la virgola sia irrazionale.', concetto="Razionale = rapporto di due interi (decimale finito o periodico). Irrazionale = no (√2, π).",
  fonte='lezione', origine=V0.format(1) + '; ' + L14.format(5), giusta=2)
q('aba.num.02', S, 1, T, "L'insieme dei numeri reali è un insieme numerico che include:",
  ['solo numeri interi (es: −3, −2, −1, 0, 1, 2, 3)', 'solo numeri razionali (es: 1/2, 2/3, 5/4)', 'tutti i numeri razionali e irrazionali', 'solo numeri negativi'],
  "I reali sono tutti i numeri della retta: razionali e irrazionali insieme. Interi e razionali sono solo una parte.", None,
  fonte='lezione', origine=V0.format(2), giusta=2)
q('aba.num.03', S, 1, T, 'Quanto vale la potenza di (16/9)^(1/2)?', ['8/3', '3/4', '4/3', '16/9'],
  "Passo 1: esponente 1/2 = radice quadrata: (16/9)^(1/2) = √(16/9).\nPasso 2: √16 / √9 = 4/3.\n8/3 viene dal dividere per 2 invece di fare la radice; 3/4 è la frazione capovolta.",
  "Dividere per 2 invece di fare la radice.", concetto="a^(1/2) = √a; la radice di una frazione è la radice del numeratore su quella del denominatore.",
  fonte='lezione', origine=V0.format(20) + '; ' + L14.format(22), giusta=2)
q('aba.num.04', S, 1, T, '0,085 è uguale a:', ['850/100', '8500/10', '85/1000', '85/100'],
  "Passo 1: 0,085 ha tre cifre dopo la virgola.\nPasso 2: numeratore = il numero senza virgola: 85 (gli zeri davanti non contano).\nPasso 3: "
  "denominatore = 1 seguito da tre zeri: 1000. Quindi 85/1000.", "Contare due cifre decimali invece di tre.", fonte='lezione',
  origine=V0.format(21) + '; ' + L14.format(23), giusta=2)
q('aba.num.05', S, 1, T, '0,020 è uguale a:', ['2/100', '20/100', '2/10', '0,2/100'],
  "0,020 = 20/1000, che semplificato (diviso 10 sopra e sotto) dà 2/100. Lo zero finale dopo la virgola non cambia il valore: 0,020 = 0,02.",
  None, fonte='lezione', origine=V0.format(26), giusta=0)
q('aba.num.06', S, 1, T, 'A quanto equivale la potenza (32/2)^(1/2)?', ['9', '7', '4', '7/2'],
  "Passo 1: prima la frazione: 32/2 = 16.\nPasso 2: 16^(1/2) = √16 = 4.", None, fonte='lezione', origine=V0.format(28), giusta=2)
q('aba.num.07', S, 1, T, 'A quanto equivale la potenza (16/64)^(1/2)?', ['8/32', '4/9', '8/4', '1/2'],
  "Passo 1: semplifica: 16/64 = 1/4.\nPasso 2: √(1/4) = 1/2. (Anche √16/√64 = 4/8 = 1/2.) 8/32 viene dal dividere per 2 sopra e sotto invece di fare la radice.",
  "Dimezzare numeratore e denominatore invece di farne la radice.", fonte='lezione', origine=V0.format(38), giusta=3)

S = 'aba-equivalenze'
sat(S, 'Equivalenze e proporzioni', P, 14, 30, [
    ("La scala delle unità",
     "Lunghezza: mm – cm – dm – m – dam – hm – km. Ogni gradino vale 10. Superficie (m²): ogni gradino vale 100. Volume (m³): ogni gradino "
     "vale 1.000. Peso (mg – cg – dg – g – dag – hg – kg) e capacità (ml – cl – dl – l – dal – hl) funzionano come la lunghezza."),
    ("Come si fa",
     "Conta i gradini tra le due unità. Verso un'unità più piccola si moltiplica, verso una più grande si divide: 30 dam → cm sono 3 gradini, "
     "× 1.000 = 30.000 cm; 480 dam² → km² sono 2 gradini da 100, : 10.000 = 0,048 km². Ricorda: 1 dm³ = 1 litro."),
    ("Le proporzioni",
     "In A : B = C : D il prodotto dei medi è uguale al prodotto degli estremi: B × C = A × D. Conoscendo tre termini si ricava il quarto. "
     "Si usano anche nei problemi («3 kg costano 4,20 €, 5 kg costano…») e nei grafici."),
], "1. Superficie: due zeri per gradino. Volume: tre zeri per gradino.\n2. Verso unità più piccole il numero cresce, verso unità più grandi cala: "
   "controlla il verso.\n3. Proporzione: medi per medi uguale estremi per estremi.\n4. 1 dm³ = 1 l, 1 m³ = 1.000 l.",
   ['calc.07', 'calc.09', 'calc.17', 'calc.19', 'calc.26'])
T = 'Equivalenze e proporzioni'
EQ = [('aba.equ.01', '30 dam = ___ cm', ['30.000', '3.000', '300', '0,003'], 0, "Da dam a cm i gradini sono tre (dam → m → dm → cm), verso unità più piccole: × 10³. 30 × 1.000 = 30.000.", V0.format('1 delle equivalenze') + '; ' + L14.format(7)),
      ('aba.equ.02', '500 hm = ___ mm', ['5.000.000', '50.000.000', '500.000.000', '5.000'], 1, "Da hm a mm i gradini sono cinque (hm → dam → m → dm → cm → mm): × 10⁵. 500 × 100.000 = 50.000.000.", V0.format('2 delle equivalenze')),
      ('aba.equ.03', '480 dam² = ___ km²', ['0,48', '0,048', '48', '0,00048'], 1, "Superficie: ogni gradino vale 100. Da dam² a km² due gradini verso unità più grandi: : 10.000. 480 : 10.000 = 0,048.", V0.format('3 delle equivalenze') + '; ' + L14.format(8)),
      ('aba.equ.04', '0,025 dm² = ___ mm²', ['25', '2.500', '250', '2,5'], 2, "Da dm² a mm² due gradini da 100 verso unità più piccole: × 10⁴. 0,025 × 10.000 = 250.", V0.format('4 delle equivalenze')),
      ('aba.equ.05', '8 m³ = ___ dm³', ['800', '80', '80.000', '8.000'], 3, "Volume: ogni gradino vale 1.000. Da m³ a dm³ un gradino verso unità più piccole: 8 × 1.000 = 8.000.", V0.format('5 delle equivalenze') + '; ' + L14.format(9)),
      ('aba.equ.06', '10 dm³ = ___ m³', ['0,1', '0,01', '0,001', '0,0001'], 1, "Da dm³ a m³ un gradino da 1.000 verso un'unità più grande: 10 : 1.000 = 0,01.", V0.format('6 delle equivalenze')),
      ('aba.equ.07', '4 l = ___ cl', ['400', '40', '4.000', '0,004'], 0, "Capacità: come la lunghezza, ogni gradino vale 10. Da l a cl due gradini (l → dl → cl): × 100. 4 × 100 = 400.", V0.format('7 delle equivalenze') + '; ' + L14.format(10)),
      ('aba.equ.09', 'Un\'area di 200 cm² a quanti m² corrisponde?', ['0,2', '2', '20', '0,02'], 3, "Da cm² a m² due gradini da 100 verso unità più grandi: : 10.000. 200 : 10.000 = 0,02.", V0.format(34))]
for i, (id, dom, opz, g, sp, ori) in enumerate(EQ):
    q(id, S, 1, T, dom, opz, "Passo 1: individua la grandezza (lunghezza, superficie, volume, capacità) e quanto vale un gradino.\nPasso 2: " + sp,
      "Usare il fattore 10 anche per superfici e volumi." if '²' in dom or '³' in dom else None,
      concetto=("Lunghezza, peso e capacità: 10 a gradino. Superficie: 100. Volume: 1.000." if i == 0 else None), fonte='lezione', origine=ori, giusta=g)
q('aba.equ.08', S, 1, T, '1.725 : X = 3.450 : 50', ['25', '50', '75', '100'],
  "Passo 1: medi per medi uguale estremi per estremi: X × 3.450 = 1.725 × 50.\nPasso 2: X = 1.725 × 50 / 3.450.\nPasso 3: nota che 3.450 = 2 × 1.725: "
  "X = 50 / 2 = 25. Cercare i rapporti semplici evita il calcolo lungo.", "Moltiplicare medi con estremi.",
  concetto="In A : B = C : D vale B × C = A × D.", fonte='lezione', origine=V0.format(8) + '; ' + L14.format(12) + ' (nella slide le opzioni 2 e 4 erano tutte e due «50»: la quarta è diventata «100»)')
for id, dom, opz, sp, tr in [
    ('aba.equ.10', '3,5 kg = ___ dag', ['350', '35', '3.500', '0,35'], "Da kg a dag due gradini (kg → hg → dag) verso unità più piccole: × 100. 3,5 × 100 = 350.", "Fare un solo gradino."),
    ('aba.equ.11', '2.500 ml = ___ l', ['2,5', '25', '0,25', '250'], "Da ml a l tre gradini (ml → cl → dl → l) verso un'unità più grande: : 1.000. 2.500 : 1.000 = 2,5.", None),
    ('aba.equ.12', '0,6 km² = ___ m²', ['600.000', '6.000', '60.000', '6.000.000'], "Da km² a m² tre gradini da 100: × 1.000.000. 0,6 × 1.000.000 = 600.000.", "Usare × 1.000 come per la lunghezza."),
    ('aba.equ.13', 'Una vasca contiene 1,8 m³ d\'acqua. Quanti litri sono?', ['1.800', '180', '18.000', '18'], "1 m³ = 1.000 dm³ = 1.000 litri. 1,8 × 1.000 = 1.800 litri.", "Dimenticare che 1 dm³ = 1 litro."),
    ('aba.equ.14', 'Su una mappa 4 cm corrispondono a 10 km. A quanti km corrispondono 14 cm?', ['35', '40', '28', '56'], "4 : 10 = 14 : x, quindi x = 10 × 14 / 4 = 35 km.", "Impostare la proporzione al contrario (4 × 14 / 10).")]:
    q(id, S, 2 if id < 'aba.equ.13' else 3, T, dom, opz, sp, tr)

S = 'aba-percentuali'
sat(S, 'Percentuali e media', P, 14, 30, [
    ("La percentuale di un numero",
     "Si moltiplica il numero per la percentuale e si divide per 100: il 15% di 60 = 60 × 15 / 100 = 9. Aiuta conoscere le frazioni più comuni: "
     "50% = 1/2, 25% = 1/4, 20% = 1/5, 10% = 1/10, 75% = 3/4, circa 33% = 1/3."),
    ("La variazione percentuale",
     "(valore finale − valore iniziale) / valore iniziale × 100. Si calcola sempre rispetto al valore iniziale: da 66 a 58 kg il calo è 8/66 = 12,12%, "
     "non 8/58. Due aumenti del 10% di fila non fanno il 20%, ma il 21%: il secondo si applica a un valore già aumentato."),
    ("Percentuali a scaglioni",
     "Quando la percentuale cambia per fasce (1,5% sui primi 10.000 €, 2% sul resto), calcola in euro ogni fascia, somma, e solo alla fine "
     "ritrasforma in percentuale sul totale."),
    ("La media aritmetica",
     "Media = somma dei valori : numero dei valori. Si usa anche al contrario: totale = media × numero; numero = totale : media. Quando si "
     "aggiunge o toglie un elemento, ragiona sui totali: 12 editori con media 20 libri sono 240 libri."),
], "1. Percentuale di un numero: × percentuale : 100 (o con la frazione equivalente).\n2. Variazione: differenza sul valore iniziale.\n"
   "3. Scaglioni: calcola in euro fascia per fascia, poi rifai la percentuale.\n4. Media: lavora con i totali (media × numero).",
   ['calc.05', 'calc.06', 'calc.10', 'calc.15', 'calc.16', 'calc.24', 'calc.25', 'calc.29', 'prob.28', 'prob.30'])
T = 'Percentuali e media'
q('aba.perc.01', S, 1, T, '65% di 700', ['245', '455', '550', '450'],
  "Passo 1: 700 × 65 / 100.\nPasso 2: 7 × 65 = 455. (245 è il 35%, cioè la parte che resta.)", "Calcolare la parte complementare.",
  concetto="Percentuale di un numero: numero × percentuale / 100.", fonte='lezione', origine=V0.format(9) + '; ' + L14.format(14), giusta=1)
q('aba.perc.02', S, 1, T, 'Seguendo una dieta si è passati da 66 kg a 58 kg. Percentualmente quanto si è dimagrito?', ['17,24%', '15,45%', '13,25%', '12,12%'],
  "Passo 1: differenza: 66 − 58 = 8 kg.\nPasso 2: rispetto al valore iniziale: 8 / 66 = 0,1212.\nPasso 3: × 100 = 12,12%. Dividendo per 58 (il valore finale) "
  "si otterrebbe circa 13,8%: sbagliato.", "Dividere per il valore finale.", concetto="Variazione percentuale: differenza / valore iniziale × 100.",
  fonte='lezione', origine=V0.format(10) + '; ' + L14.format(15), giusta=3)
q('aba.perc.03', S, 1, T, "Depositando in banca 15.000 € la banca riconosce l'1,5% di interesse sui primi 10.000 € e il 2% sul rimanente ammontare. Qual è la percentuale finale sull'intero deposito?",
  ['1,67%', '1,80%', '1,55%', '1,85%'],
  "Passo 1: interessi in euro della prima fascia: 1,5% di 10.000 = 150 €.\nPasso 2: seconda fascia: 2% di 5.000 = 100 €.\nPasso 3: totale 250 € su 15.000 €: "
  "250 / 15.000 × 100 = 1,67%. La media semplice delle due percentuali (1,75%) non c'è tra le opzioni e sarebbe sbagliata: le fasce hanno pesi diversi.",
  "Fare la media semplice di 1,5% e 2%.", fonte='lezione', origine=V0.format(11) + '; ' + L14.format(16), giusta=0)
q('aba.perc.04', S, 1, T, '5; 15; 25; 50; 65: qual è la media?', ['35', '38', '32', '30'],
  "Somma: 5 + 15 + 25 + 50 + 65 = 160. Diviso 5 valori: 32.", None, concetto="Media = somma : numero dei valori.",
  fonte='lezione', origine=V0.format(15) + '; ' + L14.format(20), giusta=2)
q('aba.perc.05', S, 1, T, 'Si fanno 15 acquisti con media 15 €. Qual è il totale speso?', ['225', '200', '175', '210'],
  "Media al contrario: totale = media × numero = 15 × 15 = 225 €.", None, fonte='lezione', origine=V0.format(16), giusta=0)
q('aba.perc.06', S, 1, T, 'Si ha un totale speso di 1.250 € con articoli da 50 € di media. Quanti articoli sono stati acquistati?', ['30', '25', '28', '32'],
  "Numero = totale : media = 1.250 : 50 = 25.", None, fonte='lezione', origine=V0.format(17), giusta=1)
q('aba.perc.07', S, 2, T, 'A una fiera del libro sono presenti 12 editori, che in media presentano 20 nuovi libri. Uno di questi editori lascia la fiera dopo un giorno e la media dei nuovi libri presentati dagli editori rimanenti diventa 19. Quanti libri presentava l\'editore che è andato via?',
  ['31', '25', '20', '15'], "Totale iniziale: 12 × 20 = 240 libri. Dopo: 11 × 19 = 209. L'editore che è uscito ne presentava 240 − 209 = 31.",
  "Pensare che abbia presentato 20 libri, la media.", fonte='lezione', origine=PS.format(2), giusta=0)
q('aba.perc.08', S, 2, T, 'Enzo compra 5 libri, con un costo medio di 12 €. In seguito compra un sesto libro, che costa 18 €. Qual è il costo medio dei sei libri?',
  ['13,00 €', '15,00 €', '17,00 €', '17,50 €'], "5 × 12 = 60 €; 60 + 18 = 78 €; 78 : 6 = 13 €. 15 € è la media tra 12 e 18, sbagliata perché i cinque libri pesano più di uno.",
  "Fare la media tra 12 e 18.", fonte='lezione', origine=PS.format(16), giusta=0)
q('aba.perc.09', S, 3, T, "Nell'estate del 2012 a Londra sono caduti in totale 54 mm d'acqua al mese. Se in uno dei tre mesi fosse caduta la metà dell'acqua, quanti mm sarebbero caduti in media al mese?",
  ['26', '48', '45', '63'], "Due mesi da 54 mm e uno da 27: (54 × 2 + 27) = 135 mm; 135 : 3 = 45 mm. (Il testo dice «in totale 54 mm al mese»: vuol dire 54 mm ogni mese.)",
  "Dimezzare tutta la media (27).", fonte='file 02', origine=F02.format(6), giusta=2)

S = 'aba-equazioni'
sat(S, 'Equazioni e sistemi', P, 14, 35, [
    ("Equazioni di primo grado",
     "Si portano le x da una parte e i numeri dall'altra cambiando segno. Il risultato può essere determinato (x = un numero), indeterminato "
     "(0 = 0: infinite soluzioni) o impossibile (0 = un numero diverso da zero: nessuna soluzione)."),
    ("Sistemi: il metodo di sostituzione",
     "Si ricava un'incognita dall'equazione più semplice e la si sostituisce nell'altra. Con 2x + y = 1 e 2x − y = −1: y = 1 − 2x, poi "
     "2x − (1 − 2x) = −1, 4x = 0, x = 0 e y = 1. Spesso al test conviene anche provare le opzioni."),
    ("Il quadrato di binomio",
     "(a + b)² = a² + 2ab + b² e (a − b)² = a² − 2ab + b². Molte equazioni «di secondo grado» del test, una volta sviluppati i quadrati, "
     "perdono la x² e diventano di primo grado: 4x² − 12x + 9 = (2x + 3)² diventa −12x = 12x, cioè x = 0."),
    ("Usare le identità senza risolvere",
     "Se x + y = −3 e x² + y² = 12, non serve trovare x e y: (x + y)² = x² + 2xy + y² dà 9 = 12 + 2xy, quindi 2xy = −3."),
], "1. Prima di risolvere, guarda se conviene provare le opzioni nell'equazione.\n2. Sviluppa i quadrati di binomio e semplifica i termini uguali "
   "dai due lati.\n3. Sistemi: sostituzione dall'equazione più semplice.\n4. Se ti chiedono un'espressione (2xy, x² + y²), cerca un'identità invece "
   "di trovare le incognite.", ['calc.08', 'calc.18', 'calc.20', 'calc.27', 'calc.28'])
T = 'Equazioni e sistemi'
for id, dom, opz, g, sp, ori, tr, co in [
    ('aba.eqz.01', '3x + 6 = x + 2', ['2', '−2', '0', '4'], 1, "Passo 1: x a sinistra, numeri a destra: 3x − x = 2 − 6.\nPasso 2: 2x = −4, x = −2.\nControllo: 3(−2) + 6 = 0 e −2 + 2 = 0.",
     V0.format(12), "Sbagliare il segno spostando i termini.", "Si portano le x da una parte e i numeri dall'altra cambiando segno."),
    ('aba.eqz.02', 'Risolvi il sistema: 2x + y = 1 e 2x − y = −1', ['(0; 1)', '(1; 0)', '(1; −1)', '(0; −1)'], 0,
     "Passo 1: dalla prima y = 1 − 2x.\nPasso 2: nella seconda: 2x − (1 − 2x) = −1, cioè 4x − 1 = −1, 4x = 0, x = 0.\nPasso 3: y = 1 − 0 = 1. Soluzione (0; 1).",
     V0.format(13) + '; ' + L14.format(18), None, "Sostituzione: ricava un'incognita dall'equazione più semplice e mettila nell'altra."),
    ('aba.eqz.03', 'Risolvi il sistema: 3x + y = 2 e x + 2y = −1', ['(1; −1)', '(1; 1)', '(−1; 1)', '(−1; −1)'], 0,
     "Passo 1: dalla prima y = 2 − 3x.\nPasso 2: nella seconda: x + 2(2 − 3x) = −1, cioè x + 4 − 6x = −1, −5x = −5, x = 1.\nPasso 3: y = 2 − 3 = −1. "
     "Più veloce: prova le opzioni nella prima equazione: solo (1; −1) dà 3 − 1 = 2.", V0.format(14), None, None),
    ('aba.eqz.04', 'Se x + y = −3 e x² + y² = 12, qual è il valore di 2xy?', ['−3', '−1', '0', '3'], 0,
     "Passo 1: eleva al quadrato la prima: (x + y)² = 9, cioè x² + 2xy + y² = 9.\nPasso 2: sostituisci x² + y² = 12: 12 + 2xy = 9.\nPasso 3: 2xy = −3.",
     V0.format(22), "Provare a trovare x e y invece di usare l'identità.", "(x + y)² = x² + 2xy + y²: permette di trovare 2xy senza risolvere."),
    ('aba.eqz.05', "Risolvi l'equazione: 4x² − 12x + 9 = (2x + 3)²", ['0', 'Impossibile', '4 e 0', '4 e −3'], 0,
     "Passo 1: sviluppa: (2x + 3)² = 4x² + 12x + 9.\nPasso 2: 4x² − 12x + 9 = 4x² + 12x + 9: 4x² e 9 si tolgono dai due lati.\nPasso 3: −12x = 12x, 24x = 0, x = 0.",
     V0.format(23) + '; ' + L14.format(24), "Pensare che un'equazione con x² abbia per forza due soluzioni.", "(a + b)² = a² + 2ab + b²."),
    ('aba.eqz.06', 'Risolvete: 6x + 5 = 3x + 5', ['3', '−3', '0', 'Impossibile'], 2,
     "6x − 3x = 5 − 5, cioè 3x = 0, x = 0. Non è impossibile: 3x = 0 ha la soluzione x = 0 (impossibile sarebbe 0 = un numero diverso da zero).",
     V0.format(25) + '; ' + L16.format(9), "Confondere 3x = 0 con un'equazione impossibile.", None),
    ('aba.eqz.07', "Risolvi l'equazione x² + 3x + 5 = (x + 2)²", ['2 e 3', 'impossibile', '1', '3 e 5'], 2,
     "Passo 1: (x + 2)² = x² + 4x + 4.\nPasso 2: x² + 3x + 5 = x² + 4x + 4: tolto x², resta 3x + 5 = 4x + 4.\nPasso 3: x = 1.", V0.format(29), None, None),
    ('aba.eqz.08', "Risolvi l'equazione: (x − 3)² = (x + 3)²", ['1 e 3', 'Impossibile', '3 e −3', '0'], 3,
     "Passo 1: x² − 6x + 9 = x² + 6x + 9.\nPasso 2: tolti x² e 9: −6x = 6x, 12x = 0, x = 0.\n3 e −3 è la trappola: rendono zero una delle due basi, non l'uguaglianza.",
     V0.format(33) + '; ' + L16.format(12), "Scegliere 3 e −3 perché compaiono nel testo.", None),
    ('aba.eqz.09', 'Risolvete: x² + 2x + 1 = x² + x + 1', ['x = 0', 'x = 2', 'x = −2', 'x = 1'], 0,
     "Tolti x² e 1 dai due lati: 2x = x, cioè x = 0.", V0.format(39), None, None)]:
    q(id, S, 1, T, dom, opz, sp, tr, co, fonte='lezione', origine=ori, giusta=g)
for id, p, dom, opz, sp, tr in [
    ('aba.eqz.10', 2, 'Risolvi: 2(x + 3) = 2x + 5', ['Impossibile', '0', '1', 'Indeterminata'], "2x + 6 = 2x + 5 diventa 0 = −1: falso per ogni x. Nessuna soluzione: impossibile.", "Confondere impossibile e indeterminata."),
    ('aba.eqz.11', 2, 'Risolvi: 3(x − 1) = 3x − 3', ['Indeterminata: ogni numero è soluzione', 'Impossibile', 'x = 0', 'x = 1'], "3x − 3 = 3x − 3 diventa 0 = 0: vero per ogni x. Infinite soluzioni: indeterminata.", None),
    ('aba.eqz.12', 2, 'Risolvi il sistema: x = 2y e x + y = 12', ['(8; 4)', '(4; 8)', '(6; 6)', '(10; 2)'], "Sostituisci x = 2y nella seconda: 3y = 12, y = 4, x = 8.", "Scambiare x e y nella coppia."),
    ('aba.eqz.13', 3, 'Risolvi: (x + 1)² − x² = 7', ['3', '−3', '4', '7'], "(x + 1)² = x² + 2x + 1. Tolto x²: 2x + 1 = 7, x = 3.", "Pensare che (x + 1)² = x² + 1."),
    ('aba.eqz.14', 3, 'Se x − y = 2 e x² + y² = 20, quanto vale xy?', ['8', '16', '10', '4'], "(x − y)² = x² − 2xy + y² = 4. Quindi 20 − 2xy = 4, 2xy = 16, xy = 8.", "Fermarsi a 2xy = 16.")]:
    q(id, S, p, T, dom, opz, sp, tr)

# ═════════ Pianeta 2 · Problem solving (lezione 15) ═════════
P = 'aba-problemsolving'
S = 'aba-pbequazioni'
sat(S, 'Il metodo F.A.R.E. e i problemi con le equazioni', P, 15, 35, [
    ("Che cos'è il problem solving",
     "Pensare, ragionare, fare ipotesi e risolvere con regole matematiche che già conosci. Il quesito può essere un ragionamento su elementi noti, "
     "un problema di aritmetica, geometria o algebra travestito da situazione reale, o un problema pratico della vita di tutti i giorni."),
    ("Il metodo F.A.R.E.: prima di calcolare",
     "Leggi velocemente il problema e individua quattro tipi di dati: noti (scritti nel testo), utili (quelli che servono davvero), mancanti "
     "(l'incognita) e distrattori (veri ma inutili, messi per farti perdere tempo). Il segreto della velocità è scartare subito i distrattori."),
    ("Le cinque famiglie",
     "Quasi tutti i problemi rientrano in una di cinque famiglie: lavoro a ritmo uguale, lavoro a ritmo diverso, problemi con le equazioni, "
     "distanza-velocità-tempo, proporzioni. Riconoscere la famiglia vuol dire sapere già che cosa fare."),
    ("Tradurre in equazione",
     "«Ha 20 anni più di» diventa x = y + 20; «la metà più il quadruplo» diventa x/2 + 4x; «tra 15 anni il doppio» diventa x + 15 = 2(y + 15). "
     "Due strade: l'equazione, oppure provare le opzioni nel testo. Usa la più rapida per te."),
], "1. F.A.R.E.: dati noti, utili, mancanti e distrattori prima di ogni calcolo.\n2. Riconosci la famiglia del problema.\n3. Traduci parola per "
   "parola in equazione, oppure prova le opzioni partendo da quella centrale.\n4. Controlla che il risultato risponda alla domanda (l'età di chi? oggi o tra 15 anni?).",
   ['prob.13', 'prob.14', 'prob.15', 'prob.16', 'prob.17', 'prob.18'])
T = 'Problemi con le equazioni'
q('aba.pbe.01', S, 1, T, 'Roberto ha 20 anni in più di suo figlio Carlo. Tra 15 anni, l\'età di Roberto sarà il doppio di quella di Carlo. Quanti anni ha oggi Roberto?',
  ['25 anni', '32 anni', '35 anni', '50 anni', '65 anni'],
  "Metodo 1, provare le opzioni: se Roberto ha 25 anni, Carlo ne ha 5; tra 15 anni 40 e 20: 40 è il doppio di 20. Funziona.\nMetodo 2, equazione: "
  "R = C + 20 e R + 15 = 2(C + 15). Sostituendo: C + 35 = 2C + 30, C = 5, R = 25.", "Rispondere con l'età di Carlo o con quella tra 15 anni.",
  concetto="Problemi con le equazioni: traduci il testo in equazione, oppure prova le opzioni nel testo.", fonte='lezione', origine=L15.format(13), giusta=0)
q('aba.pbe.02', S, 1, T, 'Un numero è tale che la somma della sua metà con il suo quadruplo è uguale alla differenza fra se stesso e 21. Il numero è:',
  ['−4', '3', '6', '1', '−6'],
  "Passo 1: traduci: x/2 + 4x = x − 21.\nPasso 2: moltiplica tutto per 2: x + 8x = 2x − 42.\nPasso 3: 7x = −42, x = −6.\nControllo: −3 + (−24) = −27 e −6 − 21 = −27.",
  "Tradurre «la differenza fra se stesso e 21» come 21 − x.", fonte='lezione', origine=L15.format(14), giusta=4)
q('aba.pbe.03', S, 1, T, "Roberto ha il quadruplo degli anni di Irene. Tra sei anni, l'età di Roberto sarà il doppio di quella di Irene. Che età hanno oggi Roberto e Irene?",
  ['12 e 3 anni', '8 e 2 anni', '16 e 4 anni', '32 e 8 anni'],
  "Tutte le opzioni rispettano il quadruplo: decide la seconda condizione.\nProva: 12 + 6 = 18 e 3 + 6 = 9: 18 è il doppio di 9. Le altre no (14 e 8, 22 e 10, 40 e 14).\n"
  "Con l'equazione: R = 4I e R + 6 = 2(I + 6): 4I + 6 = 2I + 12, I = 3, R = 12.", None, fonte='lezione', origine=PS.format('7 e 8'), giusta=0)
q('aba.pbe.04', S, 1, T, 'In un consiglio comunale i 150 consiglieri devono decidere sulla costruzione di un porto turistico: 1/3 dei consiglieri è favorevole, 2/5 sono contrari e gli altri si astengono. Quanti sono gli astenuti?',
  ['32', '40', '35', '42'], "Passo 1: favorevoli 1/3 di 150 = 50; contrari 2/5 di 150 = 60.\nPasso 2: 50 + 60 = 110.\nPasso 3: astenuti 150 − 110 = 40.",
  None, fonte='lezione', origine=PS.format(12), giusta=1)
q('aba.pbe.05', S, 2, T, 'Degli amici viaggiano su due automobili A e B. Se un viaggiatore passasse da B ad A, le due auto avrebbero lo stesso numero di passeggeri; se invece un viaggiatore passasse da A a B, i passeggeri di B sarebbero il triplo di quelli di A. Quanti sono in tutto i viaggiatori?',
  ['5', '6', '8', '10'], "B − 1 = A + 1, quindi B = A + 2. B + 1 = 3(A − 1): A + 3 = 3A − 3, A = 3, B = 5. In tutto 8.", None, fonte='lezione', origine=PS.format(5), giusta=2)
q('aba.pbe.06', S, 2, T, "Il serbatoio di una stampante a getto d'inchiostro è completamente pieno. Dopo la stampa della tesi di uno studente, è pieno per 3/5. La stampa di un tema di un altro studente consuma 20 cc e lascia il serbatoio pieno per 2/5. Qual è la capacità complessiva del serbatoio?",
  ['120 cc', '100 cc', '80 cc', '60 cc', '50 cc'], "Il tema fa scendere il serbatoio da 3/5 a 2/5: consuma 1/5. Se 1/5 = 20 cc, il serbatoio intero è 20 × 5 = 100 cc.",
  "Usare i 3/5 consumati dalla tesi, che non servono.", fonte='file 02', origine=F02.format(4), giusta=1)
q('aba.pbe.07', S, 3, T, "Alle elezioni del consiglio direttivo di un circolo ricreativo si candidano tre presidenti; il presidente uscente è rieletto prendendo il doppio dei voti rispetto alla media dei voti di ognuno dei restanti candidati. Sapendo che 72 persone, il 12% degli aventi diritto, non hanno votato, con quanti voti è stato eletto il presidente?",
  ['44 voti', '301 voti', '204 voti', '264 voti'],
  "Passo 1: 72 : 12 = x : 100, aventi diritto 600; votanti 600 − 72 = 528.\nPasso 2: se gli altri due prendono in media x voti, il presidente ne prende 2x: x + x + 2x = 528, x = 132.\n"
  "Passo 3: presidente 2 × 132 = 264.", "Dimenticare di togliere i non votanti.", fonte='file 02', origine=F02.format(13), giusta=3)
q('aba.pbe.08', S, 3, T, 'In una cassetta ci sono 26 monete da 1 € e da 2 €, per un totale di 38 €. Quante sono le monete da 2 €?', ['12', '14', '13', '19'],
  "Se fossero tutte da 1 € varrebbero 26 €; ne mancano 12, e ogni moneta da 2 € aggiunge 1 €: 12 monete da 2 €. Controllo: 12 × 2 + 14 × 1 = 38.",
  "Rispondere con le monete da 1 € (14).")
q('aba.pbe.09', S, 3, T, 'Una madre ha 36 anni e la figlia 8. Fra quanti anni l\'età della madre sarà il triplo di quella della figlia?', ['6', '4', '8', '12'],
  "36 + x = 3(8 + x): 36 + x = 24 + 3x, 2x = 12, x = 6. Controllo: 42 e 14.", "Calcolare l'età della figlia invece degli anni da aspettare.")

S = 'aba-lavoro'
sat(S, 'Lavoro a ritmo uguale e diverso', P, 15, 30, [
    ("Ritmo uguale",
     "Se tutti lavorano allo stesso ritmo, conta il lavoro totale in «operaio-ore»: 8 meccanici in 1 ora sono 8 meccanico-ore; con 12 meccanici "
     "servono 8/12 = 2/3 di ora. Più lavoratori, meno tempo: è una proporzione inversa, non diretta."),
    ("Ritmo diverso",
     "Ognuno fa una frazione del lavoro in un'unità di tempo: chi impiega 8 ore fa 1/8 all'ora. Si sommano le frazioni e si inverte il risultato: "
     "1/8 + 1/24 + 1/12 = 6/24 = 1/4 all'ora, quindi insieme servono 4 ore. Uno scarico che svuota si sottrae."),
    ("Riportare all'unità",
     "Quando cambiano insieme lavoratori, tempo e quantità (6 operaie, 120 paia, 20 giorni), trova quanto fa una persona in un giorno e poi "
     "moltiplica per ciò che chiede la domanda."),
], "1. Ritmo uguale: lavoro totale = persone × tempo; poi dividi per le nuove persone.\n2. Ritmo diverso: somma le frazioni orarie, poi inverti.\n"
   "3. Più quantità da fare: moltiplica il tempo di un'unità.\n4. Controllo di buon senso: lavorando insieme si impiega meno del più veloce da solo.",
   ['prob.%02d' % i for i in range(1, 13)])
T = 'Problemi di lavoro'
q('aba.lav.01', S, 1, T, 'Se 8 meccanici che lavorano allo stesso ritmo impiegano 1 ora a costruire un motore, quanto impiegherebbero 12 meccanici a effettuare lo stesso lavoro?',
  ['40 min', '3/5 h', '2/5 h', '1/5 h', '20 min'],
  "Passo 1: il lavoro totale è 8 meccanico-ore.\nPasso 2: con 12 meccanici: 8/12 = 2/3 di ora.\nPasso 3: 2/3 × 60 = 40 minuti. Più meccanici, meno tempo: proporzione inversa.",
  "Impostare una proporzione diretta (12/8 di ora).", concetto="Ritmo uguale: lavoro totale = lavoratori × tempo; il tempo è inversamente proporzionale ai lavoratori.",
  fonte='lezione', origine=L15.format(9), giusta=0)
q('aba.lav.02', S, 1, T, "Marco, Pietro e Luigi lavorano nella cucina di un hotel. Ogni giorno vanno pelati 50 kg di patate. Marco da solo impiega 8 ore, Pietro 24 ore, Luigi 12 ore. Quanto tempo impiegherebbero lavorando insieme?",
  ['4 ore', '2 ore', '3 ore', '6 ore', '8 ore'],
  "Passo 1: in un'ora Marco fa 1/8, Pietro 1/24, Luigi 1/12 del lavoro.\nPasso 2: con denominatore 24: 3/24 + 1/24 + 2/24 = 6/24 = 1/4.\nPasso 3: insieme fanno 1/4 "
  "all'ora: servono 4 ore. I 50 kg sono un dato distrattore.", "Fare la media dei tempi.", concetto="Ritmo diverso: somma le frazioni di lavoro all'ora, poi inverti.",
  fonte='lezione', origine=L15.format(11), giusta=0)
for id, p, n, dom, opz, g, sp, tr in [
    ('aba.lav.03', 2, 1, '6 operaie confezionano 120 paia di guanti in 20 giorni. Quanti giorni occorrono a 3 operaie per confezionare 30 paia di guanti dello stesso tipo?',
     ['12', '20', '18', '30', '10'], 4, "Una operaia: 120 : 6 = 20 paia in 20 giorni, cioè 1 paio al giorno. 3 operaie fanno 3 paia al giorno: 30 paia in 10 giorni.", "Cambiare un dato alla volta senza riportare all'unità."),
    ('aba.lav.04', 2, 2, 'Tre falegnami costruiscono un tavolo rispettivamente in quattro, cinque e dieci giorni. Quanto tempo impiegano a costruire 11 tavoli lavorando insieme?',
     ['30 giorni', '40 giorni', '10 giorni', '11 giorni', '20 giorni'], 4, "In un giorno: 1/4 + 1/5 + 1/10 = (5 + 4 + 2)/20 = 11/20 di tavolo. Un tavolo in 20/11 giorni; 11 tavoli in 20/11 × 11 = 20 giorni.", None),
    ('aba.lav.05', 3, 5, 'La Alfa Omega costruisce un motore di aereo in 180 ore con una squadra di nove operai. Se assumesse altri tre operai, quante ore impiegherebbe per costruire lo stesso motore?',
     ['150', '135', '90', '160'], 1, "Lavoro totale 9 × 180 = 1.620 operaio-ore. Con 12 operai: 1.620 : 12 = 135 ore.", "Proporzione diretta: più operai, più ore."),
    ('aba.lav.06', 3, 15, 'La Ginger S.p.A., che dispone di dodici muratori, impiega 27 giorni lavorativi per costruire un pavimento. Prima di iniziare assume altri sei muratori. In quanti giorni può consegnare il pavimento?',
     ['18', '19', '21', '16'], 0, "Lavoro totale 12 × 27 = 324 muratore-giorni. Con 18 muratori: 324 : 18 = 18 giorni.", None)]:
    q(id, S, p, T, dom, opz, sp, tr, fonte='file 02', origine=F02.format(n), giusta=g)

S = 'aba-moto'
sat(S, 'Moto, ingranaggi e proporzioni', P, 15, 35, [
    ("Spazio, velocità e tempo",
     "v = s/t, s = v · t, t = s/v: conoscendone due trovi la terza. Attenzione alle unità: km/h con ore, m/s con secondi; 20 minuti sono 1/3 di "
     "ora. Nelle frasi «andare e tornare», «dal lunedì al venerdì» si nascondono moltiplicazioni."),
    ("Due veicoli",
     "Se si vengono incontro, le velocità si sommano; se uno insegue l'altro, si sottraggono. Una tabella degli orari (partenza e arrivo di "
     "ciascuno) evita gli errori nelle domande «quando A parte, B è ancora in viaggio?»."),
    ("Le proporzioni nei problemi",
     "Noti tre elementi su quattro, imposta A : B = C : D. La difficoltà è capire qual è l'incognita e mettere la proporzione nel verso giusto. "
     "Con più parti (olio : aceto : balsamico = 7 : 2 : 1) somma le parti, trova quanto vale una parte e moltiplica."),
], "1. Scrivi i dati con le unità e convertili prima di calcolare.\n2. Cerca le moltiplicazioni nascoste: andata e ritorno, giorni, giri.\n"
   "3. Due veicoli: una tabella con orari e posizioni.\n4. Proporzioni: controlla il verso (più giri di A, più giri di B).",
   ['prob.19', 'prob.20', 'prob.21', 'prob.22', 'prob.23', 'prob.24', 'prob.25', 'prob.26', 'prob.27', 'prob.29'])
T = 'Moto e proporzioni'
q('aba.mot.01', S, 1, T, "Angelo abita a 8 km dal suo liceo e prende l'autobus per andare a scuola e tornare a casa, tutti i giorni. Se l'autobus viaggia a una velocità media di 24 km/h, quante ore trascorre Angelo sull'autobus dal lunedì al venerdì?",
  ['1 ora e 40 minuti', '2 ore e 20 minuti', '3 ore', '3 ore e 20 minuti', '2 ore e 30 minuti'],
  "Passo 1: andata e ritorno: 16 km al giorno; per 5 giorni: 80 km.\nPasso 2: t = s/v = 80 : 24 = 3,33 ore.\nPasso 3: 0,33 ore = 1/3 di ora = 20 minuti: 3 ore e 20 minuti.",
  "Dimenticare il ritorno (1 ora e 40) o leggere 3,33 ore come 3 ore e 33 minuti.", concetto="t = s/v; cerca le moltiplicazioni nascoste (andata e ritorno, giorni).",
  fonte='lezione', origine=L15.format(16), giusta=3)
q('aba.mot.02', S, 1, T, "In una macchina l'ingranaggio A fa girare quello B. Mentre A fa 12 giri, B ne fa 32. Quanti giri fa B mentre A ne fa 72?",
  ['36', '68', '192', '212', '195'],
  "Passo 1: 12 : 32 = 72 : x.\nPasso 2: x = 32 × 72 / 12.\nPasso 3: 72 / 12 = 6, quindi x = 32 × 6 = 192.", None,
  concetto="Proporzione: A : B = C : D, poi medi per medi = estremi per estremi.", fonte='lezione', origine=L15.format(18), giusta=2)
q('aba.mot.03', S, 1, T, "Dalla portaerei Cavour decollano tre aerei rispettivamente alle 7:00, 9:00, 11:00. Dopo un giro di ricognizione di 3.000 km alle rispettive velocità di 2.000, 1.000 e 3.000 km/h, effettuano l'appontaggio. Quale affermazione è corretta?",
  ['quando il terzo aereo decolla, il primo è ancora in volo', 'quando il secondo aereo decolla, il primo è ancora in volo',
   'quando il terzo aereo decolla, il secondo è ancora in volo', "quando il terzo aereo decolla, il secondo ha già effettuato l'appontaggio"],
  "Passo 1: tempi di volo con t = s/v: 1,5 ore, 3 ore, 1 ora.\nPasso 2: tabella degli orari: primo 7:00–8:30, secondo 9:00–12:00, terzo 11:00–12:00.\n"
  "Passo 3: alle 11:00 il secondo è ancora in volo (atterra alle 12:00): vera la terza. La prima e la seconda sono false (il primo atterra alle 8:30); la quarta è falsa.",
  "Rispondere a naso senza la tabella degli orari.", fonte='lezione',
  origine=L15.format(22) + " (nelle slide V0 la soluzione indicava la quarta opzione: il materiale docente la corregge nella terza)", giusta=2)
q('aba.mot.04', S, 1, T, "In un ristorante, il cuoco prepara una salsa composta da olio, aceto di mele e aceto balsamico, in proporzione 7 : 2 : 1. Se prepara 30 litri di salsa, quanti litri di aceto di mele ha usato?",
  ['2', '6', '8', '10'], "Passo 1: parti totali 7 + 2 + 1 = 10.\nPasso 2: una parte = 30 : 10 = 3 litri.\nPasso 3: aceto di mele 2 parti = 6 litri.",
  "Rispondere 2 (le parti) invece dei litri.", fonte='lezione', origine=L15.format(26), giusta=1)
q('aba.mot.05', S, 2, T, "Elena lavora con gli origami e riesce a creare 5 rose di carta ogni 15 secondi. Quante rose di carta può creare in un'ora, lavorando sempre a questo ritmo?",
  ['600', '1200', '2400', '3600'], "In un minuto (4 × 15 secondi) fa 4 × 5 = 20 rose; in un'ora 60 × 20 = 1.200.", None, fonte='lezione', origine=PS.format(10), giusta=1)
q('aba.mot.06', S, 2, T, "Per costruire le mura intorno a un castello medievale era possibile realizzare in 28 giorni un recinto alto 6 metri, di forma quadrata, con un lato di 55 metri. Se si fosse dovuto costruire un recinto pentagonale della stessa altezza, nello stesso tempo ma con la metà della manodopera, quanto sarebbe stato lungo ogni lato?",
  ['11 metri', '22 metri', '44 metri', 'non ci sono dati a sufficienza'],
  "Recinto quadrato: 4 × 55 = 220 metri in 28 giorni. Con metà manodopera, nello stesso tempo: 110 metri. Pentagono: 110 : 5 = 22 metri. L'altezza è un dato distrattore.",
  None, fonte='file 02', origine=F02.format(8), giusta=1)
q('aba.mot.07', S, 3, T, "Un treno della linea Parigi–Londra impiega 124 minuti per percorrere la tratta di 496 km. Il treno previsto in partenza alle 11:24 parte da Parigi con 7 minuti di ritardo e, per un problema elettrico, percorre i primi 61 km alla velocità di 120 km/h. Quando arriverà a Londra?",
  ['circa 131 minuti dopo l\'orario di partenza effettivo', 'circa 139 minuti dopo l\'orario di partenza previsto', 'arriva a Londra quando a Parigi sono le 13:50', 'non ci sono dati a sufficienza'],
  "Passo 1: arrivo previsto 11:24 + 124 minuti = 13:28; con 7 minuti di ritardo, 13:35.\nPasso 2: velocità normale 496 km : 124 min = 4 km al minuto (240 km/h): i primi "
  "61 km di solito richiedono circa 15 minuti. A 120 km/h ne richiedono circa 30: altri 15 minuti di ritardo.\nPasso 3: 13:35 + 15 = 13:50 (ora di Parigi).",
  None, fonte='file 02', origine=F02.format(7), giusta=2)
q('aba.mot.08', S, 3, T, "Due automobili percorrono la stessa strada in direzione opposta e si incrociano dopo due ore dalla partenza. La prima viaggia a una velocità media doppia dell'altra e, quando si incontrano, ha percorso i due terzi del viaggio complessivo. Quale sarebbe la velocità media necessaria per percorrere la stessa distanza di 210 km in un tempo pari a una volta e mezza quello dell'auto più veloce?",
  ['circa 35 km/h', 'circa 45 km/h', 'circa 70 km/h', 'circa 105 km/h'],
  "Passo 1: in 2 ore la prima auto fa 2/3 del viaggio: tutto il viaggio le richiede 3 ore.\nPasso 2: una volta e mezza: 4,5 ore.\nPasso 3: 210 km : 4,5 h = circa 46,7 km/h, "
  "il conto esatto dà 46,7 km/h; l'opzione più vicina è «circa 45 km/h». Molti dati (la seconda auto, la velocità doppia) servono solo a confondere.",
  "Usare i dati della seconda auto.", fonte='file 02', origine=F02.format(12), giusta=1)

S = 'aba-costi'
sat(S, 'Costi, pareggio e scaglioni', P, 15, 30, [
    ("Ricavi, costi, guadagno",
     "Guadagno = ricavi − costi. Se per ogni pezzo incassi un prezzo e spendi un costo variabile, il margine per pezzo è prezzo − costo variabile; "
     "i costi fissi si coprono con il margine: pezzi di pareggio = costi fissi : margine. Per avere un profitto si arrotonda sempre per eccesso."),
    ("Tariffe a scaglioni",
     "Taxi, muri da dipingere, bollette: il prezzo cambia per fasce. Calcola fascia per fascia, sottrai dal totale ciò che conosci e dividi il resto "
     "per la tariffa dell'ultima fascia. Attenzione a «ogni mezzo chilometro» invece di «ogni chilometro»."),
    ("Due strade",
     "Provare le opzioni (350 partecipanti × 6 € = 2.100 €, meno 1.750 € = 350 €: funziona) o ragionare in modo diretto (di ogni 6 €, 5 coprono i "
     "costi: 1.750 : 5 = 350). Usa la più rapida."),
], "1. Scrivi costi fissi, costi per pezzo e prezzo.\n2. Margine per pezzo = prezzo − costo per pezzo; pareggio = costi fissi : margine.\n"
   "3. Profitto: arrotonda per eccesso.\n4. Scaglioni: fascia per fascia, poi il resto diviso l'ultima tariffa.", [])
T = 'Costi e scaglioni'
q('aba.cos.01', S, 1, T, 'Michela organizza un corso di danza di gruppo in un parco e fa pagare a ogni partecipante 6 €. I costi per organizzare l\'evento sono di 1.750 €. Quanti partecipanti deve avere per guadagnare esattamente 1 € per partecipante?',
  ['150', '250', '300', '350'],
  "Metodo 1, provare: 350 × 6 = 2.100 €; 2.100 − 1.750 = 350 € di guadagno, cioè 1 € a testa. Funziona.\nMetodo 2, diretto: di ogni 6 €, 1 € è guadagno e 5 € coprono "
  "i costi: 1.750 : 5 = 350 partecipanti.", None, concetto="Guadagno = ricavi − costi. Ragiona su quanto di ogni quota va a coprire i costi.",
  fonte='lezione', origine=L15.format(21), giusta=3)
q('aba.cos.02', S, 1, T, 'Paolo ha fatto dipingere il muro del giardino: 250 € al metro per i primi 25 metri, 200 € al metro per i successivi 50 metri, 150 € al metro per il rimanente. Ha pagato in tutto 22.700 €. Quanto era lungo il muro?',
  ['113 metri', '115 metri', '118 metri', '125 metri'],
  "Passo 1: prima fascia 25 × 250 = 6.250 €; seconda 50 × 200 = 10.000 €; insieme 16.250 €.\nPasso 2: resto 22.700 − 16.250 = 6.450 €, a 150 € al metro: 43 metri.\n"
  "Passo 3: 25 + 50 + 43 = 118 metri.", "Rispondere con la sola terza fascia.", concetto="Scaglioni: calcola fascia per fascia, poi dividi il resto per l'ultima tariffa.",
  fonte='lezione', origine=L15.format(24), giusta=2)
q('aba.cos.03', S, 1, T, 'Una bottega produce libri rilegati con un costo complessivo di 1.100 € al mese, più 30 € per ogni libro prodotto. Ogni libro è venduto a 70 €. Qual è il numero minimo di libri da vendere in un mese per avere un profitto?',
  ['26', '28', '30', '32'],
  "Passo 1: margine per libro 70 − 30 = 40 €.\nPasso 2: pareggio 1.100 : 40 = 27,5 libri.\nPasso 3: per un profitto si arrotonda per eccesso: 28 (con 27 si perde ancora).",
  "Arrotondare per difetto.", fonte='lezione', origine=L15.format(25), giusta=1)
q('aba.cos.04', S, 1, T, 'Un taxi costa 8,00 € per il primo chilometro e 2,00 € per ogni mezzo chilometro aggiuntivo. Quanto costerà un tragitto di 6 chilometri?',
  ['28,00 €', '30,00 €', '32,00 €', '34,00 €'],
  "Passo 1: primo chilometro 8 €.\nPasso 2: restano 5 km = 10 mezzi chilometri × 2 € = 20 € (oppure 4 € al chilometro × 5).\nPasso 3: 8 + 20 = 28 €.",
  "Contare 6 km a tariffa aggiuntiva o 2 € al chilometro.", fonte='lezione', origine=L15.format(28), giusta=0)
q('aba.cos.05', S, 1, T, 'A un evento di beneficenza tutti i partecipanti hanno contribuito con almeno 13 € e in totale sono stati raccolti 234 €. Qual è il numero massimo di persone che può aver partecipato?',
  ['16', '18', '21', '24'], "Il numero massimo si ha se tutti hanno dato il minimo: 234 : 13 = 18.", None, fonte='lezione', origine=PS.format(15), giusta=1)
q('aba.cos.06', S, 2, T, "Per produrre uno spot pubblicitario di 30 secondi servono 48.000 €, di cui due terzi per l'ingaggio del testimonial e il resto per i costi di produzione. Supponendo che l'ingaggio del testimonial sia sempre lo stesso, quale sarebbe il budget per produrre due spot di 30 secondi e altri due lunghi il doppio?",
  ['72.000,00 €', '92.000,00 €', '128.000,00 €', '144.000,00 €'],
  "Testimonial 2/3 di 48.000 = 32.000 €, pagato una volta sola («sempre lo stesso»). Produzione: 16.000 € per ogni spot da 30 secondi, 32.000 € per ogni spot doppio. "
  "32.000 + 16.000 × 2 + 32.000 × 2 = 128.000 €.", "Pagare il testimonial per ogni spot.", fonte='file 02', origine=F02.format(9), giusta=2)
q('aba.cos.07', S, 2, T, "La batteria di uno smartphone ha una capacità di 1.600 mAh e si scarica completamente dopo 60 minuti di conversazione e 500 minuti in standby. In standby il telefono consuma 1/5 di quanto consuma in conversazione. Con una batteria da 2.000 mAh, dopo 120 minuti di conversazione per quanti minuti resta acceso in standby?",
  ['300 minuti', '350 minuti', '360 minuti', '400 minuti'],
  "Passo 1: 500 minuti di standby valgono 100 minuti di conversazione: la batteria da 1.600 dura 160 minuti di conversazione.\nPasso 2: con 2.000 mAh: 1.600 : 160 = 2.000 : x, x = 200 minuti.\n"
  "Passo 3: restano 200 − 120 = 80 minuti di conversazione = 80 × 5 = 400 minuti di standby.", None, fonte='file 02', origine=F02.format(10), giusta=3)
q('aba.cos.08', S, 3, T, "Per posare 80 m² di parquet Francesco ha speso 4.980 € + IVA: 180 € fissi di trasporto, 22 € al m² per la posa e il resto per il materiale. Quanto costerebbe a Maria al m² un materiale di seconda scelta se volesse far posare dagli stessi fornitori 90 m² spendendo la stessa cifra?",
  ['poco più di 31 €', 'poco meno di 39 €', 'poco più di 53 €', 'poco meno di 60 €'],
  "Per Maria: trasporto 180 €, posa 22 × 90 = 1.980 €. Per il materiale restano 4.980 − 180 − 1.980 = 2.820 €, cioè 2.820 : 90 = circa 31,3 € al m².",
  "Calcolare la posa sugli 80 m² di Francesco.", fonte='file 02', origine=F02.format(11), giusta=0)
for id, p, dom, opz, sp, tr in [
    ('aba.cos.09', 2, 'Un gelataio spende 600 € al mese di affitto e 1,20 € per ogni cono; vende ogni cono a 2,70 €. Quanti coni deve vendere in un mese per non andare in perdita?', ['400', '500', '223', '300'],
     "Margine per cono 2,70 − 1,20 = 1,50 €. 600 : 1,50 = 400 coni.", "Dividere 600 per il prezzo di vendita."),
    ('aba.cos.10', 2, "Una bolletta dell'acqua costa 0,80 € al m³ per i primi 50 m³ e 1,50 € al m³ oltre i 50. Una famiglia consuma 70 m³. Quanto paga?", ['70 €', '56 €', '105 €', '75 €'],
     "50 × 0,80 = 40 €; 20 × 1,50 = 30 €; totale 70 €.", "Applicare 1,50 € a tutti i 70 m³."),
    ('aba.cos.11', 3, 'Un parcheggio costa 2 € per la prima ora e 1,50 € per ogni ora successiva o frazione di ora. Quanto si paga per 4 ore e 10 minuti?', ['8 €', '6,50 €', '7,25 €', '9,50 €'],
     "Prima ora 2 €; poi 3 ore intere e 10 minuti, cioè 4 ore o frazioni: 4 × 1,50 = 6 €. Totale 8 €.", "Non contare la frazione di ora."),
    ('aba.cos.12', 3, 'Una tipografia chiede 150 € fissi più 0,40 € a copia; un\'altra 90 € fissi più 0,60 € a copia. Da quante copie in su la prima conviene?', ['Più di 300', 'Più di 150', 'Più di 225', 'Più di 600'],
     "Costi uguali quando 150 + 0,40n = 90 + 0,60n: 60 = 0,20n, n = 300. Sopra le 300 copie la prima costa meno.", None),
    ('aba.cos.13', 3, 'Un corso costa 40 € a lezione oppure 300 € per un pacchetto da 10 lezioni. Quanto si risparmia in percentuale con il pacchetto?', ['25%', '30%', '33%', '10%'],
     "10 lezioni singole costano 400 €; il pacchetto 300 €: si risparmiano 100 € su 400, il 25%.", "Calcolare 100 su 300 (33%)."),
    ('aba.cos.14', 2, 'Un noleggio di biciclette costa 5 € per la prima ora e 3 € per ogni ora successiva. Luca ha pagato 20 €. Per quante ore ha noleggiato la bici?', ['6', '5', '7', '4'],
     "Dopo la prima ora restano 20 − 5 = 15 €, cioè 15 : 3 = 5 ore in più. In tutto 6 ore.", "Dimenticare la prima ora."),
    ('aba.cos.15', 3, 'Un artigiano vende braccialetti a 12 € l\'uno; il materiale costa 4 € a braccialetto e il banco al mercato 90 € al giorno. Quanti braccialetti deve vendere in un giorno per guadagnare 70 €?', ['20', '12', '14', '18'],
     "Margine 12 − 4 = 8 € a braccialetto. Deve coprire 90 € di banco più 70 € di guadagno: 160 : 8 = 20.", "Coprire solo il banco (90 : 8).")]:
    q(id, S, p, T, dom, opz, sp, tr)

S = 'aba-conteggi'
sat(S, 'Conteggi e somme', P, 15, 25, [
    ("Contare le coppie senza contarle due volte",
     "Se ognuno di n giocatori sfida ognuno degli altri una volta, le partite sono (n − 1) + (n − 2) + … + 1, cioè n × (n − 1) : 2: con 5 donne "
     "4 + 3 + 2 + 1 = 10. Con andata e ritorno si raddoppia. Se due gruppi diversi si sfidano tra loro (5 uomini contro 5 donne), si moltiplica: 25."),
    ("Somme in fila",
     "Per sommare 10 + 20 + … + 300 si accoppiano il primo con l'ultimo (310), il secondo con il penultimo (310)…: le coppie sono metà degli "
     "addendi. Somma = (primo + ultimo) × numero degli addendi : 2."),
    ("Fai uno schema",
     "Con lettere (A, B, C…) e una tabella si vedono subito le coppie già contate. Non contare a memoria."),
], "1. Due gruppi diversi: moltiplica. Stesso gruppo: n × (n − 1) : 2.\n2. Andata e ritorno: raddoppia.\n3. Somma in fila: (primo + ultimo) × "
   "quanti sono : 2.\n4. Nel dubbio, uno schema con le lettere.", [])
T = 'Conteggi e somme'
q('aba.cnt.01', S, 1, T, 'Vi sono cinque uomini e cinque donne. Ciascuno dei cinque uomini ha giocato a scacchi con ognuna delle cinque donne. Successivamente ognuna delle cinque donne ha giocato con ognuna delle altre quattro. Quante partite in tutto?',
  ['20', '35', '25', '45'],
  "Passo 1: uomini contro donne: 5 × 5 = 25.\nPasso 2: donne tra loro, senza contare due volte la stessa partita: 4 + 3 + 2 + 1 = 10.\nPasso 3: 25 + 10 = 35. "
  "45 viene dal contare due volte le partite tra donne (5 × 4 = 20).", "Contare due volte le partite tra donne.",
  concetto="Gruppi diversi: si moltiplica. Stesso gruppo: n × (n − 1) : 2.", fonte='lezione', origine=L15.format(23), giusta=1)
q('aba.cnt.02', S, 1, T, 'Un gruppetto di scoiattoli accantona 10 noccioline il primo giorno del mese, 20 il secondo, 30 il terzo e così via per tutto il mese. Alla fine del trentesimo giorno quante noccioline hanno accumulato in totale?',
  ['4.500', '4.650', '9.300', '15.000', '16.500'],
  "Passo 1: l'ultimo giorno sono 300.\nPasso 2: primo + ultimo = 310, secondo + penultimo = 310…: le coppie sono 30 : 2 = 15.\nPasso 3: 310 × 15 = 4.650. "
  "9.300 è il doppio (310 × 30, senza dividere per 2).", "Moltiplicare per 30 coppie invece di 15.",
  concetto="Somma in fila: (primo + ultimo) × numero degli addendi : 2.", fonte='file 02', origine=F02.format(3), giusta=1)
q('aba.cnt.03', S, 1, T, 'Sette squadre di pallanuoto si sfidano in un torneo: ogni squadra gioca due partite con ogni altra squadra e alla fine del girone si giocano le finali per il primo, secondo e terzo posto (andata e ritorno). Finora si sono giocate la metà più uno delle partite complessive. Quante sono?',
  ['21 partite', '22 partite', '25 partite', '42 partite'],
  "Passo 1: girone: 6 + 5 + 4 + 3 + 2 + 1 = 21 partite di andata, più 21 di ritorno: 42.\nPasso 2: finali per tre posti, andata e ritorno: 6. Totale 48.\n"
  "Passo 3: metà più uno: 24 + 1 = 25.", "Dimenticare le finali o il ritorno.", fonte='file 02', origine=F02.format(14), giusta=2)
for id, p, dom, opz, sp, tr in [
    ('aba.cnt.04', 2, 'In un torneo di tennis con 8 giocatori ognuno gioca una partita con ciascuno degli altri. Quante partite si giocano?', ['28', '56', '64', '36'],
     "8 × 7 : 2 = 28. 56 conta due volte ogni partita.", "Non dividere per 2."),
    ('aba.cnt.05', 2, 'A una riunione 6 persone si stringono la mano, ognuna una sola volta con ciascuna delle altre. Quante strette di mano?', ['15', '30', '36', '12'],
     "6 × 5 : 2 = 15.", "Contare 6 × 5 = 30."),
    ('aba.cnt.06', 2, 'Quanto fa 1 + 2 + 3 + … + 100?', ['5.050', '5.000', '10.100', '4.950'],
     "(1 + 100) × 100 : 2 = 5.050.", "Dimenticare di dividere per 2."),
    ('aba.cnt.07', 2, 'Quanto fa la somma dei numeri pari da 2 a 40?', ['420', '400', '820', '440'],
     "Sono 20 numeri; (2 + 40) × 20 : 2 = 420.", "Contare 40 addendi."),
    ('aba.cnt.08', 2, 'Un campionato di calcio ha 10 squadre; ognuna gioca con ogni altra due volte (andata e ritorno). Quante partite in tutto?', ['90', '45', '100', '180'],
     "10 × 9 : 2 = 45 partite di andata, raddoppiate: 90.", "Dimenticare il ritorno."),
    ('aba.cnt.09', 3, 'Una sala ha 15 file di poltrone: 10 nella prima fila e 2 in più in ogni fila successiva. Quante poltrone ci sono?', ['360', '300', '390', '330'],
     "L'ultima fila ha 10 + 14 × 2 = 38. (10 + 38) × 15 : 2 = 360.", "Sbagliare l'ultima fila (10 + 15 × 2)."),
    ('aba.cnt.10', 3, 'Un\'agenzia ha 4 impiegati e 3 dirigenti. Ogni impiegato deve fare un colloquio con ogni dirigente, e i dirigenti fanno anche una riunione a due a due. Quanti incontri in tutto?', ['15', '12', '21', '18'],
     "Impiegati con dirigenti: 4 × 3 = 12. Dirigenti a due a due: 3 × 2 : 2 = 3. Totale 15.", None),
    ('aba.cnt.11', 3, 'Marta mette da parte 1 € la prima settimana, 2 € la seconda, 3 € la terza e così via. Dopo quante settimane avrà messo da parte 210 €?', ['20', '21', '15', '30'],
     "n × (n + 1) : 2 = 210, cioè n × (n + 1) = 420 = 20 × 21: n = 20.", "Fermarsi a n = 21 per approssimazione."),
    ('aba.cnt.12', 3, 'In un girone ogni squadra gioca una volta con ogni altra e in tutto si giocano 15 partite. Quante squadre ci sono?', ['6', '5', '7', '15'],
     "n × (n − 1) : 2 = 15, cioè n × (n − 1) = 30 = 6 × 5: 6 squadre.", None),
    ('aba.cnt.13', 3, 'In una piramide di lattine ci sono 12 lattine alla base, 11 nella fila sopra e così via fino a una in cima. Quante lattine in tutto?', ['78', '72', '66', '144'],
     "(12 + 1) × 12 : 2 = 78.", None)]:
    q(id, S, p, T, dom, opz, sp, tr)

# ═════════ Pianeta 3 · Geometria (lezione 16) ═════════
P = 'aba-geometria'
S = 'aba-rette'
sat(S, 'Rette nel piano cartesiano', P, 16, 30, [
    ("Punti e rette",
     "Per due punti passa una sola retta; per tre punti allineati passa ancora una sola retta (la stessa); per un punto ne passano infinite. "
     "Per disegnare una retta bastano due punti."),
    ("y = mx + q",
     "Ogni retta non verticale si scrive y = mx + q. m è il coefficiente angolare: m > 0 retta crescente, m < 0 decrescente, m = 0 orizzontale "
     "(y = −8). q è il punto in cui taglia l'asse y. Prima di leggere m, isola la y con il segno giusto: −y = −2x − 9 diventa y = 2x + 9."),
    ("Due rette",
     "Stesso m e q diverso: parallele. Stesso m e stesso q: coincidenti (la stessa retta scritta in due modi). Prodotto dei coefficienti "
     "angolari −1: perpendicolari. In tutti gli altri casi: incidenti (si incrociano in un punto). y = 4 (orizzontale) e x = 2 (verticale) sono perpendicolari."),
], "1. Riscrivi ogni retta nella forma y = mx + q.\n2. Leggi m: segno (crescente o decrescente) e confronto (paralleli, perpendicolari).\n"
   "3. Stesso m e stesso q: coincidenti.\n4. Per trovare il punto d'incontro, metti a sistema le due equazioni.",
   ['geo.07', 'geo.08', 'geo.09', 'geo.16', 'geo.17', 'geo.18', 'geo.19', 'geo.27', 'geo.28'])
T = 'Rette'
for id, dom, opz, g, sp, ori, tr, co in [
    ('aba.ret.01', 'Quante rette passano per due punti?', ['2', 'Infinite', '1', '0'], 2, "Per due punti distinti passa una e una sola retta.", V0.format(18) + '; ' + L16.format(5), "Confondere con le rette per un punto (infinite).", "Per due punti passa una sola retta."),
    ('aba.ret.02', 'Quanti punti sono necessari per disegnare una retta?', ['Due', 'Infiniti', 'Uno', 'Tre'], 0, "Due punti individuano una retta: bastano due.", V0.format(27), "Pensare che una retta, fatta di infiniti punti, ne richieda infiniti per disegnarla.", None),
    ('aba.ret.03', 'Quante rette passano per tre punti allineati?', ['Una', 'Non è possibile rispondere', 'Infinite', 'Nessuna'], 0, "Se i tre punti sono allineati stanno già tutti sulla stessa retta: una sola.", V0.format(36) + '; ' + L16.format(18), None, None),
    ('aba.ret.04', 'Sul piano la retta −y = −2x − 9 risulta:', ['decrescente', 'orizzontale', 'crescente', 'negativa'], 2,
     "Passo 1: isola la y moltiplicando tutto per −1: y = 2x + 9.\nPasso 2: m = 2, positivo: la retta è crescente.", V0.format(24) + '; ' + L16.format(8), "Leggere m = −2 senza isolare la y.", "y = mx + q: m > 0 crescente, m < 0 decrescente, m = 0 orizzontale."),
    ('aba.ret.05', 'Le rette y = 4x + 1 e 3y − 12x − 3 = 0 sono:', ['perpendicolari', 'parallele', 'coincidenti', 'non incidenti'], 2,
     "Passo 1: riscrivi la seconda: 3y = 12x + 3, y = 4x + 1.\nPasso 2: è la stessa retta della prima (stesso m, stesso q): coincidenti.", V0.format(32) + '; ' + L16.format(11), "Vedere solo lo stesso m e rispondere «parallele».",
     "Stesso m e q diverso: parallele; stesso m e stesso q: coincidenti; m₁ × m₂ = −1: perpendicolari."),
    ('aba.ret.06', 'Le rette y = −8 e y = −3x sono:', ['perpendicolari', 'parallele', 'incidenti', 'non incidenti'], 2,
     "y = −8 è orizzontale (m = 0); y = −3x ha m = −3. I coefficienti sono diversi: si incontrano. Il prodotto è 0, non −1: non sono perpendicolari. Incidenti.",
     V0.format(35), "Pensare che una retta orizzontale sia perpendicolare a ogni retta inclinata.", None),
    ('aba.ret.07', 'Le rette y = x + 1 e y = −x sono:', ['perpendicolari', 'parallele', 'coincidenti', 'non incidenti'], 0,
     "Coefficienti angolari 1 e −1: il prodotto è −1, quindi perpendicolari.", V0.format(37) + '; ' + L16.format(19), None, None)]:
    q(id, S, 1, T, dom, opz, sp, tr, co, fonte='lezione', origine=ori, giusta=g)
q('aba.ret.08', S, 3, T, 'Le rette 2y = 6x + 4 e y = 3x − 5 sono:', ['parallele', 'coincidenti', 'perpendicolari', 'incidenti ma non perpendicolari'],
  "La prima diventa y = 3x + 2: stesso m = 3 della seconda, q diverso (2 e −5): parallele.", "Non dividere per 2 la prima equazione.")

S = 'aba-figure'
sat(S, 'Figure piane: perimetri, aree, cerchio', P, 16, 35, [
    ("Le aree da riconoscere",
     "Quadrato l²; rettangolo e parallelogramma b × h; triangolo b × h : 2; trapezio (B + b) × h : 2; rombo D × d : 2; poligono regolare "
     "perimetro × apotema : 2. Perimetro = somma dei lati."),
    ("Il cerchio",
     "Area π r², circonferenza 2π r = π d. Al contrario: r = c : 2π, r = √(A : π). Se il raggio raddoppia l'area quadruplica."),
    ("Similitudine",
     "Due figure simili hanno gli stessi angoli e i lati in proporzione. Se i lati stanno nel rapporto k, i perimetri stanno nel rapporto k, le "
     "aree nel rapporto k², i volumi nel rapporto k³."),
    ("Problemi a più passaggi",
     "Prima ricava le misure che mancano (l'altezza «supera di 2 il doppio della base»), poi applica la formula. Controlla che cosa chiede la "
     "domanda: il perimetro o il semiperimetro? Quante lastre (area : area di una lastra)?"),
], "1. Disegna la figura e scrivi sopra le misure.\n2. Ricava le misure mancanti, poi la formula.\n3. Rileggi la domanda: perimetro o metà, area o "
   "numero di pezzi.\n4. Figure simili: rapporto k sui lati, k² sulle aree.",
   ['geo.01', 'geo.02', 'geo.04', 'geo.05', 'geo.06', 'geo.10', 'geo.11', 'geo.12', 'geo.15', 'geo.20', 'geo.22', 'geo.23', 'geo.24', 'geo.26', 'geo.29'])
T = 'Figure piane'
q('aba.fig.01', S, 1, T, "La base di un rettangolo misura 8 metri e l'altezza supera di 2 metri il doppio della base. Quanti metri misura metà del perimetro?",
  ['52', '48', '13', '26'],
  "Passo 1: altezza = 2 × 8 + 2 = 18.\nPasso 2: perimetro = 2 × 8 + 2 × 18 = 52.\nPasso 3: la domanda chiede la metà: 26. 52 è la trappola per chi non rilegge.",
  "Fermarsi al perimetro intero.", concetto="Ricava le misure mancanti, applica la formula, rileggi che cosa chiede la domanda.",
  fonte='lezione', origine=V0.format(19) + '; ' + L16.format(6), giusta=3)
q('aba.fig.02', S, 1, T, 'Un piazzale rettangolare, lungo 36 m e largo 3/4 della lunghezza, va pavimentato con lastre di 3 m² ciascuna. Quante lastre servono?',
  ['350', '380', '268', '324'],
  "Passo 1: larghezza 3/4 di 36 = 27 m.\nPasso 2: area 36 × 27 = 972 m².\nPasso 3: lastre 972 : 3 = 324.", None, fonte='lezione', origine=L15.format(27), giusta=3)
q('aba.fig.03', S, 2, T, 'Due triangoli sono simili e i lati del secondo sono il triplo di quelli del primo. Il primo ha area 5 cm². Qual è l\'area del secondo?',
  ['45 cm²', '15 cm²', '135 cm²', '25 cm²'], "Rapporto dei lati 3: rapporto delle aree 3² = 9. 5 × 9 = 45 cm².", "Moltiplicare l'area per 3.")
q('aba.fig.04', S, 3, T, 'Un triangolo ha i lati di 6, 8 e 10 cm. Un triangolo simile ha il lato più corto di 9 cm. Qual è il suo perimetro?',
  ['36 cm', '24 cm', '27 cm', '48 cm'], "Rapporto 9 : 6 = 1,5. Perimetro del primo 24 cm; del secondo 24 × 1,5 = 36 cm.", None)

S = 'aba-pitagora'
sat(S, 'Pitagora ed Euclide', P, 16, 30, [
    ("Il teorema di Pitagora",
     "In ogni triangolo rettangolo il quadrato dell'ipotenusa è uguale alla somma dei quadrati dei cateti: c² = a² + b². Per un cateto: "
     "a² = c² − b². Serve anche per la diagonale di un quadrato (l√2) e di un rettangolo, e per la distanza tra due punti."),
    ("Le terne da riconoscere",
     "3, 4, 5 e i suoi multipli (6, 8, 10; 9, 12, 15); 5, 12, 13; 8, 15, 17. Riconoscerle a colpo d'occhio fa risparmiare il calcolo."),
    ("I teoremi di Euclide",
     "Nel triangolo rettangolo l'altezza h sull'ipotenusa divide l'ipotenusa in due proiezioni p e q. Primo teorema: ogni cateto al quadrato è "
     "uguale all'ipotenusa per la sua proiezione (a² = c × p). Secondo teorema: l'altezza al quadrato è uguale al prodotto delle proiezioni (h² = p × q)."),
], "1. Cerca il triangolo rettangolo (diagonali, altezze, distanze).\n2. Riconosci le terne note prima di calcolare.\n3. Ipotenusa: somma dei "
   "quadrati; cateto: differenza.\n4. Altezza sull'ipotenusa: Euclide (h² = p × q).", ['geo.03', 'geo.13', 'geo.14', 'geo.21', 'geo.25', 'geo.30'])
T = 'Pitagora ed Euclide'
q('aba.pit.01', S, 1, T, 'Quali delle seguenti terne può rappresentare le misure dei lati di un triangolo rettangolo?', ['2, 3, 4', '3, 4, 5', '2, 3, 5', '3, 5, 7'],
  "Passo 1: il lato più lungo dev'essere l'ipotenusa: controlla se il suo quadrato è la somma degli altri due.\nPasso 2: 3² + 4² = 9 + 16 = 25 = 5². Le altre no "
  "(4 + 9 ≠ 16; 4 + 9 ≠ 25; 9 + 25 ≠ 49). 2, 3, 5 non è nemmeno un triangolo: 2 + 3 non supera 5.", None,
  concetto="c² = a² + b²; la terna 3, 4, 5 va riconosciuta a memoria.", fonte='lezione', origine=V0.format(31) + '; ' + L16.format(17), giusta=1)
for id, p, dom, opz, sp, tr in [
    ('aba.pit.02', 2, 'In un triangolo rettangolo l\'ipotenusa è divisa dall\'altezza in due proiezioni di 4 cm e 9 cm. Quanto misura l\'altezza?', ['6 cm', '6,5 cm', '13 cm', '36 cm'],
     "Secondo teorema di Euclide: h² = 4 × 9 = 36, h = 6 cm.", "Fermarsi a h² = 36."),
    ('aba.pit.03', 2, 'In un triangolo rettangolo l\'ipotenusa misura 25 cm e la proiezione di un cateto su di essa 9 cm. Quanto misura quel cateto?', ['15 cm', '12 cm', '16 cm', '20 cm'],
     "Primo teorema di Euclide: cateto² = 25 × 9 = 225, cateto = 15 cm.", None),
    ('aba.pit.04', 3, 'Una scala lunga 5 m è appoggiata a un muro con il piede a 3 m dal muro. A che altezza tocca il muro?', ['4 m', '2 m', '3,5 m', '√34 m'],
     "La scala è l'ipotenusa: √(25 − 9) = √16 = 4 m (terna 3, 4, 5).", "Sommare i quadrati invece di sottrarli."),
    ('aba.pit.05', 3, 'Un rettangolo ha la diagonale di 17 cm e un lato di 8 cm. Qual è la sua area?', ['120 cm²', '136 cm²', '60 cm²', '72 cm²'],
     "Altro lato √(289 − 64) = √225 = 15 cm (terna 8, 15, 17). Area 8 × 15 = 120 cm².", None)]:
    q(id, S, p, T, dom, opz, sp, tr)

S = 'aba-solidi'
sat(S, 'Solidi e spazio', P, 16, 35, [
    ("Le formule dei solidi",
     "Cubo: V = l³, superficie 6l². Parallelepipedo: V = a × b × c, superficie 2(ab + bc + ac). Prisma: V = area di base × altezza. Piramide: "
     "V = area di base × altezza : 3. Cilindro: V = π r² h, superficie totale 2π r (r + h). Cono: V = π r² h : 3, apotema √(r² + h²). Sfera: "
     "V = 4/3 π r³, superficie 4π r²."),
    ("Rette e piani nello spazio",
     "Due rette nello spazio possono essere incidenti, parallele o sghembe (non si incontrano e non stanno sullo stesso piano). Una retta è "
     "perpendicolare a un piano se è perpendicolare a due rette del piano passanti per il suo piede. Due piani sono paralleli o si incontrano in una retta."),
    ("Diedri, triedri, poliedri",
     "Un diedro è la parte di spazio compresa tra due semipiani con la stessa retta di origine (lo spigolo); un triedro (e in generale un angoloide) "
     "è formato da tre o più facce che hanno un vertice in comune. Un poliedro è un solido chiuso da facce poligonali: prismi e piramidi sono poliedri, "
     "cilindro, cono e sfera no (sono solidi di rotazione)."),
    ("Similitudine e volumi",
     "Se le dimensioni di un solido si moltiplicano per k, le superfici si moltiplicano per k² e il volume per k³: raddoppiando lo spigolo di un "
     "cubo il volume diventa 8 volte più grande."),
], "1. Riconosci il solido e scrivi la formula.\n2. Unità coerenti: cm con cm, poi cm³ (1 dm³ = 1 litro).\n3. Piramide e cono: diviso 3.\n"
   "4. Dimensioni × k: superfici × k², volumi × k³.", [])
T = 'Solidi e spazio'
q('aba.sol.01', S, 1, T, 'Un cubo ha lo spigolo di 4 cm. Quanto valgono il volume e la superficie totale?', ['64 cm³ e 96 cm²', '64 cm³ e 64 cm²', '16 cm³ e 96 cm²', '48 cm³ e 96 cm²'],
  "Passo 1: volume l³ = 4 × 4 × 4 = 64 cm³.\nPasso 2: superficie: 6 facce quadrate da 16 cm² = 96 cm².", "Confondere volume e superficie.",
  concetto="Cubo: V = l³, superficie 6l².", origine='Esempio guidato sulle formule della lezione 16, slide 20 (scritto dall\'AI)')
q('aba.sol.02', S, 1, T, 'Un cilindro ha raggio 3 cm e altezza 10 cm. Quanti cm³ è il suo volume?', ['90π', '30π', '60π', '180π'],
  "Passo 1: area della base π r² = 9π cm².\nPasso 2: volume = base × altezza = 9π × 10 = 90π cm³. 60π è la superficie laterale (2π r h), non il volume.",
  "Usare 2π r invece di π r².", concetto="Prisma e cilindro: area di base × altezza.", origine='Esempio guidato sulle formule della lezione 16, slide 20 (scritto dall\'AI)')
q('aba.sol.03', S, 1, T, 'Un cono e un cilindro hanno la stessa base e la stessa altezza. Il cilindro ha volume 30 cm³. Qual è il volume del cono?', ['10 cm³', '15 cm³', '30 cm³', '90 cm³'],
  "Passo 1: il cono ha volume π r² h : 3, il cilindro π r² h.\nPasso 2: con base e altezza uguali il cono è un terzo del cilindro: 30 : 3 = 10 cm³.",
  "Dividere per 2.", concetto="Piramide e cono: un terzo del prisma o del cilindro con la stessa base e altezza.",
  origine='Esempio guidato sulle formule della lezione 16, slide 20 (scritto dall\'AI)')
for id, p, dom, opz, sp, tr in [
    ('aba.sol.04', 2, 'Un parallelepipedo misura 2 dm × 3 dm × 5 dm. Quanti litri contiene?', ['30', '300', '3', '10'], "V = 2 × 3 × 5 = 30 dm³ = 30 litri.", "Dimenticare che 1 dm³ = 1 litro."),
    ('aba.sol.05', 2, 'Se si raddoppia lo spigolo di un cubo, il volume:', ['diventa 8 volte più grande', 'raddoppia', 'quadruplica', 'diventa 6 volte più grande'], "Dimensioni × 2: volume × 2³ = 8.", "Pensare che raddoppi."),
    ('aba.sol.06', 2, 'Una piramide a base quadrata ha il lato di base di 6 cm e l\'altezza di 5 cm. Qual è il suo volume?', ['60 cm³', '180 cm³', '90 cm³', '30 cm³'], "Area di base 36 cm²; V = 36 × 5 : 3 = 60 cm³.", "Dimenticare di dividere per 3."),
    ('aba.sol.07', 2, 'Quale di questi solidi NON è un poliedro?', ['Il cono', 'Il cubo', 'La piramide a base triangolare', 'Il prisma esagonale'], "Un poliedro ha solo facce poligonali; il cono ha una base circolare e una superficie curva: è un solido di rotazione.", None),
    ('aba.sol.08', 2, 'Due rette nello spazio che non si incontrano e non stanno sullo stesso piano si dicono:', ['sghembe', 'parallele', 'perpendicolari', 'incidenti'], "Le parallele stanno su uno stesso piano; le rette che non si incontrano e non sono complanari sono sghembe.", "Pensare che due rette che non si incontrano siano per forza parallele."),
    ('aba.sol.09', 3, 'Una sfera ha raggio 3 cm. Qual è la sua superficie?', ['36π cm²', '12π cm²', '36π cm³', '9π cm²'], "Superficie 4π r² = 4π × 9 = 36π cm². (Anche il volume, 4/3 π × 27, vale 36π, ma in cm³.)", "Confondere unità di superficie e di volume."),
    ('aba.sol.10', 3, 'Che cos\'è un angolo diedro?', ['La parte di spazio compresa tra due semipiani con la stessa retta di origine', "L'angolo tra due rette che si incontrano",
     'La parte di spazio compresa tra tre facce con un vertice comune', 'Un poliedro con due facce'], "Il diedro è formato da due semipiani che hanno in comune lo spigolo; con tre facce e un vertice comune si ha un triedro.", None),
    ('aba.sol.11', 3, 'Un cono ha raggio 6 cm e altezza 8 cm. Quanto misura l\'apotema?', ['10 cm', '14 cm', '√28 cm', '48 cm'], "Apotema = √(r² + h²) = √(36 + 64) = 10 cm (terna 6, 8, 10).", None),
    ('aba.sol.12', 3, 'Una vasca a forma di cubo con lo spigolo di 1,2 m è piena d\'acqua per metà. Quanti litri contiene?', ['864', '1.728', '600', '720'], "Volume 1,2³ = 1,728 m³ = 1.728 litri; metà = 864 litri.", "Dimenticare la metà."),
    ('aba.sol.13', 3, 'Quanti spigoli ha un prisma a base esagonale?', ['18', '12', '8', '24'], "6 spigoli in ogni base (12) più 6 spigoli laterali: 18.", "Contare solo le due basi.")]:
    q(id, S, p, T, dom, opz, sp, tr)

# ───────────────────────── scrittura ─────────────────────────
PIANETI = [{'id': 'aba-aritmetica', 'nome': 'Aritmetica e algebra', 'lezioni': [14]},
           {'id': 'aba-problemsolving', 'nome': 'Problem solving', 'lezioni': [15]},
           {'id': 'aba-geometria', 'nome': 'Geometria', 'lezioni': [16]}]
for p in PIANETI: p['satelliti'] = [s['id'] for s in SAT if s['pianeta'] == p['id']]
ids = [v['id'] for v in VOCI]
assert len(ids) == len(set(ids)), 'id doppi'
for s in SAT:
    mie = [v for v in VOCI if v['sat'] == s['id']]
    s['passi'] = {n: [v['id'] for v in mie if v['passo'] == n] for n in (1, 2, 3)}
    s['quesiti_passi_2_3'] = len(s['luiss']) + len(s['passi'][2]) + len(s['passi'][3])
OUT = {'version': 1, 'galassia': 'aba-test-docente', 'nome_galassia': 'Test di ammissione LUISS con Docente',
       'sistema': {'id': 'aba-quantitativo', 'nome': 'Ragionamento quantitativo', 'icona': '🔢'},
       'nota': ("Contenuti del sistema «Ragionamento quantitativo», scritti il 18/12/2026 dalla chat principale. Passo 1 = esercizi delle lezioni 14–16 "
                "(fonte «lezione»: materiale docente e slide V0, con la numerazione dei quiz del syllabus) e del file 02 (fonte «file 02»), con la soluzione "
                "passo passo; passi 2 e 3 = quesiti della galassia LUISS («luiss») più quesiti del file 02 e nuovi (fonte «AI»). Tutto da verificare dal "
                "docente. Dextera non è prodotta né approvata da LUISS."),
       'pianeti': PIANETI, 'satelliti': SAT, 'voci': VOCI}
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'quantitativo.json')
import carosello; carosello.applica(SAT)  # «Leggi e guarda» divisi in schede per il carosello
json.dump(OUT, open(p, 'w'), ensure_ascii=False, indent=1)
for s in SAT:
    print(f"{s['id']:18} L{s['lezione']}  passo1={len(s['passi'][1]):2}  nuovi2/3={len(s['passi'][2])+len(s['passi'][3]):2}  luiss={len(s['luiss']):2}  tot2/3={s['quesiti_passi_2_3']}")
print(len(VOCI), 'voci')

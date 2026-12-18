#!/usr/bin/env python3
"""Scrive docs/corso-standard-aba/logica.json: sistema «Deduzione logica» (lezioni 17–18) della galassia «Test di ammissione LUISS con Docente»
(aba-test-docente). Stesso formato di verbale.json e quantitativo.json. Fonti: «lezione» = materiale docente delle lezioni 17 e 18;
«file 02» = «02 - Set di esercizi e soluzioni commentate» di ABA, parte di ragionamento logico (le risposte vengono dalla parte commentata:
i numeri soli dopo le opzioni sono i numeri di pagina del PDF); «AI» = scritto qui. Tutto «da verificare».
Uso: python3 docs/corso-standard-aba/build_logica.py"""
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


L17 = 'Lezione 17, slide {}'
L18 = 'Lezione 18, slide {}'
F02 = 'File 02, ragionamento logico, domanda {}'
NESS = 'Nessuna delle altre alternative proposte.'

# ═════════ Pianeta 1 · Logica formale e sillogismi (lezione 17) ═════════
P = 'aba-logicaformale'
S = 'aba-sufficiente'
sat(S, 'Condizione sufficiente e contronominale', P, 17, 30, [
    ("Che cosa chiede il ragionamento logico",
     "Ragionare su informazioni date e riconoscere se una conclusione deriva davvero, in modo rigoroso, dalle premesse. Non conta se le premesse "
     "sono vere nella realtà: conta solo che cosa ne segue con certezza."),
    ("La condizione sufficiente: «se A allora B»",
     "A basta perché B sia vero, ma B può essere vero anche per altri motivi: «se fa caldo apro la finestra» non esclude che io la apra quando fa "
     "freddo. Si riconosce da «se», «quando», «ogni volta che», «chi… »: «chi dorme non piglia pesci» = «se uno dorme, non piglia pesci»."),
    ("L'unica trasformazione valida: il contronominale",
     "«Se A allora B» equivale a «se non B allora non A». Sono sbagliate le due trasformazioni che sembrano naturali: «se B allora A» (la finestra "
     "rotta non prova che hai lanciato la pietra) e «se non A allora non B» (senza pietra la finestra può rompersi lo stesso). L'implicazione non è reversibile."),
    ("Che cosa la smentisce",
     "«Se A allora B» è falsa solo se A è vero e B è falso: un'auto elettrica che fa rumore smentisce «se un'auto è elettrica, è silenziosa»."),
], "1. Riscrivi la frase nella forma «se A allora B».\n2. Dai un nome ad A e a B.\n3. Cerca il contronominale: «se non B allora non A».\n"
   "4. Scarta «se B allora A» e «se non A allora non B»: sono gli errori più comuni.",
   ['cond.01', 'cond.03', 'cond.05', 'cond.11', 'cond.12', 'cond.16', 'cond.17', 'cond.22', 'cond.23', 'cond.28'])
T = 'Condizioni'
q('aba.suf.01', S, 1, T, "«Se uno studente si applica, supererà l'esame.» Quale delle seguenti affermazioni è vera?",
  ["Se uno studente si applica, conseguirà il massimo risultato", "Supererà l'esame solo chi si è applicato",
   "Se uno studente non ha superato l'esame non si è applicato", "Se uno studente non si applica, non supererà l'esame"],
  "Passo 1: A = «si applica», B = «supera l'esame»: «se A allora B», condizione sufficiente.\nPasso 2: l'unica trasformazione valida è «se non B allora non A»: "
  "«se non ha superato l'esame, non si è applicato».\nPasso 3: la seconda e la quarta rendono A necessaria (si può superare l'esame anche senza applicarsi); la prima aggiunge il massimo risultato.",
  "Scegliere «se non si applica, non supererà l'esame».", concetto="«Se A allora B» equivale solo a «se non B allora non A» (contronominale).",
  fonte='lezione', origine=L17.format(7), giusta=2)
q('aba.suf.02', S, 1, T, "«Se Giovanna va al centro commerciale, Matteo va in banca nella filiale di quel centro commerciale.» Dati questi presupposti, posso affermare con certezza che:",
  ["se oggi Matteo non è andato in banca nella filiale del centro commerciale, Giovanna non è andata al centro commerciale",
   "se oggi Matteo è andato in banca nella filiale del centro commerciale, Giovanna è andata al centro commerciale",
   "se oggi Giovanna non è andata al centro commerciale, Matteo non è andato in banca nella filiale del centro commerciale",
   "nessuna delle precedenti affermazioni è corretta"],
  "Passo 1: A = «Giovanna va al centro commerciale», B = «Matteo va in banca».\nPasso 2: contronominale: se non B allora non A: la prima opzione.\nPasso 3: la seconda (se B allora A) "
  "e la terza (se non A allora non B) non sono garantite: Matteo può andare in banca anche per altri motivi.", None, fonte='lezione', origine=L17.format(8), giusta=0)
q('aba.suf.03', S, 1, T, "La proposizione «se Fido è un cane, allora è un animale» è equivalente a:",
  ["se Fido non è un cane, allora non è un animale", "se Fido non è un cane, allora è un animale",
   "se Fido non è un animale, allora non è un cane", "se Fido è un animale, allora è un cane"],
  "A = «è un cane», B = «è un animale». Contronominale: «se non è un animale, non è un cane». Le altre sono sbagliate: un gatto non è un cane ma è un animale "
  "(prima), essere un animale non vuol dire essere un cane (quarta), e la seconda non segue.", None, fonte='lezione',
  origine=L17.format(9) + ' (nella proposta era nel satellite della condizione necessaria: è una condizione sufficiente)', giusta=2)
for id, p, n, dom, opz, g, sp, tr in [
    ('aba.suf.04', 2, 6, "«Se lanciassi una pietra contro la finestra, la finestra si romperebbe.» Vuol dire che:",
     ["Se non lancerai una pietra contro la finestra, la finestra non si romperà", "Se la finestra è rotta, significa che hai lanciato una pietra contro di essa",
      "Se la finestra non è rotta, significa che non hai lanciato una pietra contro di essa", "Se lancio una pietra, la finestra si rompe"], 2,
     "Lanciare la pietra è condizione sufficiente per la rottura, non necessaria: la finestra può rompersi per altri motivi. Il contronominale «finestra non rotta → nessuna pietra» "
     "è l'unico valido. La quarta cambia il tempo del verbo: l'ipotesi diventa un fatto certo, ed è stata scartata dal docente.", "Scegliere «se la finestra è rotta, hai lanciato la pietra»."),
    ('aba.suf.05', 2, 9, "«Quando non piove vado sempre a lavorare in motorino; nei giorni di pioggia preferisco utilizzare i mezzi pubblici; i mezzi pubblici spesso sono in ritardo.» Se le tre premesse sono vere, quale delle seguenti affermazioni è falsa?",
     ["Oggi non piove e sono arrivato in ritardo", "Oggi non piove e ho preso i mezzi pubblici", "Oggi piove e sono arrivato in ritardo", "Oggi piove e sono arrivato puntuale"], 1,
     "«Quando non piove vado sempre in motorino»: se non piove, niente mezzi pubblici. «Non piove e ho preso i mezzi» contraddice la prima premessa. Le altre sono possibili "
     "(si può arrivare in ritardo anche in motorino; i mezzi sono «spesso», non sempre, in ritardo).", "Cercare il ritardo, che è solo «spesso»."),
    ('aba.suf.06', 2, 18, "L'affermazione «Quando bevo troppo, mi si gonfia lo stomaco» implica che:",
     ["Se non mi si gonfia lo stomaco allora non ho bevuto troppo.", "Non mi si gonfia lo stomaco pur avendo bevuto troppo.",
      "A volte capita che non mi si gonfi lo stomaco pur avendo bevuto troppo.", "Se mi si gonfia lo stomaco vuol dire che ho bevuto troppo.", "O bevo troppo o mi si gonfia lo stomaco."], 0,
     "Se A (bevo troppo) allora B (stomaco gonfio). Contronominale: se non B allora non A, la prima. La quarta inverte (lo stomaco può gonfiarsi per altri motivi); seconda e terza contraddicono la premessa.", None),
    ('aba.suf.07', 3, 19, "Da «Chi dorme non piglia pesci» segue logicamente:",
     ["Chi piglia pesci non dorme.", "Chi non piglia pesci non dorme.", "Chi non piglia pesci dorme.", "Chi piglia pesci dorme.", "Nessuna delle altre alternative proposte."], 0,
     "Forma standard: «se uno dorme, non piglia pesci». Contronominale: «se piglia pesci, non dorme». «Chi non piglia pesci dorme» inverte l'implicazione: non è detto.", "Invertire l'implicazione."),
    ('aba.suf.08', 3, 20, "«Se Laura studierà, supererà l'esame»: segue logicamente:",
     ["Se Laura non studierà, non supererà l'esame.", "Laura ha superato l'esame, dunque ha studiato.", "Laura non ha superato l'esame, dunque non ha studiato.",
      "Laura ha studiato, ma non è certo che supererà l'esame.", "Nessuna delle altre alternative proposte."], 2,
     "Da p → q non segue q → p. Vale solo il contronominale: non ha superato l'esame, quindi non ha studiato. La quarta contraddice la premessa (se studia, supera di sicuro).", None),
    ('aba.suf.09', 3, 23, "«Ogni volta che Carlo supera un esame, festeggia bevendo una birra con gli amici» equivale a dire che:",
     ["Se incontro Carlo al pub, è segno che oggi ha superato un esame.", "Stasera Carlo non berrà alcuna birra con gli amici, pertanto non ha superato un esame.",
      "Carlo beve una birra solo se ha superato un esame.", "Carlo è dedito allo studio, ma anche all'alcool.", "Se Carlo supera un esame, potrebbe decidere di bere una birra."], 1,
     "«Se supera un esame, beve una birra». Contronominale: niente birra, nessun esame superato. La prima e la terza invertono l'implicazione; la quinta indebolisce un «ogni volta» in un «potrebbe».",
     "Scegliere «beve una birra solo se ha superato un esame», che rende l'esame necessario.")]:
    q(id, S, p, T, dom, opz, sp, tr, fonte='file 02', origine=F02.format(n), giusta=g)

S = 'aba-necessaria'
sat(S, 'Condizione necessaria, «se e solo se», «oppure»', P, 17, 35, [
    ("La condizione necessaria: «solo se A allora B»",
     "Senza A, B non può valere; ma A da sola non basta. «Solo se fa caldo apro la finestra» vuol dire che, se apro la finestra, fa caldo. Si "
     "riconosce da «solo se», «è necessario», «bisogna», «chi non… non»."),
    ("Le due trasformazioni valide",
     "«Solo se A allora B» equivale a «se B allora A» e a «se non A allora non B». «Solo se c'è il sole Marco esce» = «se Marco esce, c'è il sole» = "
     "«se non c'è il sole, Marco non esce». Non vale invece «se c'è il sole, Marco esce»."),
    ("Necessario, sufficiente, entrambi",
     "«Sufficiente ma non necessario»: chi ha A ha B, ma si può avere B senza A. «Necessario ma non sufficiente»: senza A niente B, ma si può avere A "
     "senza B. «Se e solo se»: A è necessaria e sufficiente, le due cose vanno sempre insieme. Nelle domande «quale situazione è incompatibile» cerca il "
     "caso escluso: chi ha B senza la condizione necessaria, o chi ha la condizione sufficiente senza B."),
    ("«Oppure», «almeno», «al massimo»",
     "«A oppure B» garantisce solo ciò che hanno in comune le due possibilità: una divisa «bianca e blu oppure blu» ha sempre il blu. «Almeno tre» "
     "vuol dire tre o più (anche cinque); «al massimo due» vuol dire zero, uno o due."),
], "1. «Solo se», «necessario»: la condizione sta dopo la freccia: se B allora A.\n2. «Se», «sufficiente»: se A allora B.\n3. Incompatibile: chi ha "
   "il risultato senza la condizione necessaria, o la condizione sufficiente senza il risultato.\n4. «Almeno» e «al massimo»: conta i casi possibili, non uno solo.",
   ['cond.02', 'cond.04', 'cond.09', 'cond.10', 'cond.13', 'cond.14', 'cond.15', 'cond.20', 'cond.21', 'cond.24', 'cond.27', 'cond.29', 'cond.30'])
q('aba.nec.01', S, 1, T, "«Solo se c'è il sole Marco esce da casa.» Se la precedente affermazione è vera, è anche vero che:",
  ["se non c'è il sole allora Marco esce da casa", "se Marco esce da casa allora c'è il sole", "se Marco non esce da casa allora non c'è il sole", "spesso Marco esce da casa"],
  "Passo 1: «solo se A allora B», con A = «c'è il sole», B = «Marco esce»: condizione necessaria.\nPasso 2: equivale a «se B allora A»: se Marco esce, c'è il sole.\n"
  "Passo 3: la terza sembra plausibile ma è sbagliata: Marco può restare a casa anche con il sole.", "Scegliere «se Marco non esce, non c'è il sole».",
  concetto="«Solo se A allora B» equivale a «se B allora A» e a «se non A allora non B».", fonte='lezione', origine=L17.format(10), giusta=1)
q('aba.nec.02', S, 1, T, "«Solo se Benedetta è in montagna scia.» Se la precedente affermazione è vera, è anche vero che:",
  ["se Benedetta non scia allora è in montagna", "qualche volta Benedetta scia", "se Benedetta è in montagna allora non scia", "se Benedetta non è in montagna, allora non scia"],
  "A = «è in montagna», B = «scia». «Se non A allora non B»: se non è in montagna, non scia. La seconda non è garantita (potrebbe non sciare mai); la prima e la terza non seguono.",
  None, fonte='lezione', origine=L17.format(11), giusta=3)
q('aba.nec.03', S, 1, T, "«Per frequentare uno stage estivo di ginnastica artistica al centro olimpico nazionale è sufficiente ma non necessario vincere i campionati regionali di ginnastica artistica.» Assumendo questa argomentazione come vera, quale delle seguenti situazioni è incompatibile?",
  ["Luisa ha vinto i campionati regionali e partecipa allo stage", "Alessia ha vinto i campionati regionali e non partecipa allo stage",
   "Francesca non ha vinto i campionati regionali e partecipa allo stage", "Maria non ha vinto i campionati regionali e non partecipa allo stage"],
  "Passo 1: vincere è sufficiente: chi vince partecipa. Non è necessario: si può partecipare anche senza vincere.\nPasso 2: Luisa, Francesca e Maria sono possibili.\n"
  "Passo 3: Alessia ha vinto (condizione sufficiente) e non partecipa: incompatibile.", None, fonte='lezione', origine=L17.format(18), giusta=1)
q('aba.nec.04', S, 1, T, "«Per essere ammessi all'Accademia Navale della Marina Militare è necessario ma non sufficiente superare delle prove fisiche.» Assumendo questa argomentazione come vera, quale delle seguenti situazioni è incompatibile?",
  ["Marta ha superato le prove fisiche ed è stata ammessa all'accademia", "Andrea non ha superato le prove fisiche e non è stato ammesso all'accademia",
   "Mario non ha superato le prove fisiche ed è stato ammesso all'accademia", "Elena ha superato le prove fisiche e non è stata ammessa all'accademia"],
  "Necessario: senza le prove non si entra. Non sufficiente: superarle non basta. Mario è entrato senza superarle: incompatibile. Elena (superate e non ammessa) è possibile proprio perché non basta.",
  None, fonte='lezione', origine=L17.format(19), giusta=2)
q('aba.nec.05', S, 1, T, "La divisa degli alunni della scuola americana a Bruxelles è bianca e blu oppure blu. Allora sicuramente…",
  ["nella scuola americana a Bruxelles non ci sono persone vestite di bianco e blu", "nelle scuole americane il blu è un colore della divisa",
   "nelle scuole americane il rosso non è un colore della divisa", "nella scuola americana a Bruxelles ci sono alcune persone vestite di blu"],
  "Nelle due possibilità («bianca e blu» oppure «blu») il blu c'è sempre: è l'unica cosa certa. La seconda e la terza parlano di tutte le scuole americane, il testo di una sola; la prima lo contraddice.",
  "Generalizzare da una scuola a tutte.", concetto="«A oppure B» garantisce solo ciò che le due possibilità hanno in comune.", fonte='lezione', origine=L17.format(15), giusta=3)
q('aba.nec.06', S, 1, T, "Sapendo che «Ci sono almeno tre cabine libere al Lido Rimini» possiamo affermare che:",
  ["tutte le cabine sono occupate, tranne tre", "possono anche esserci cinque cabine libere", "ci sono sicuramente cinque cabine libere", "c'è una sola cabina occupata"],
  "«Almeno tre» vuol dire tre o più: cinque è possibile. «Esattamente tre» (prima) e «sicuramente cinque» (terza) sono troppo precise; delle cabine occupate non si sa nulla.",
  "Leggere «almeno tre» come «esattamente tre».", concetto="«Almeno n» = n o più; «al massimo n» = n o meno.", fonte='lezione', origine=L17.format(20), giusta=1)
q('aba.nec.07', S, 2, T, "«Nell'antico Far West solo gli uomini indossavano un cappello e chi portava il cappello aveva sempre gli stivali.» Date le premesse, quale delle seguenti affermazioni è falsa?",
  ["Marco aveva gli stivali e non portava il cappello", "Luisa non portava il cappello e aveva gli stivali",
   "Tutti gli uomini che non avevano il cappello non avevano anche gli stivali", "Era impossibile vedere una donna che avesse indosso cappello e stivali"],
  "Premesse: cappello → uomo; cappello → stivali. Marco e Luisa con gli stivali e senza cappello sono possibili (gli stivali non richiedono il cappello). La quarta è vera (le donne non "
  "portavano il cappello). La terza dice «senza cappello → senza stivali»: è l'implicazione rovesciata, che non segue dalle premesse e che Marco smentisce.",
  "Rovesciare l'implicazione «cappello → stivali».", fonte='file 02',
  origine=F02.format(11) + " (nella tabella delle soluzioni il segno «ESATTA» è accanto a una cella con le opzioni 2–4: la risposta coerente con le premesse è la terza)", giusta=2)
q('aba.nec.08', S, 2, T, "«Per essere ammessi alla prova orale è necessario, ma non sufficiente, superare le prove scritte e avere una media voti non inferiore a sei decimi.» Quale delle seguenti situazioni è incompatibile con la frase precedente?",
  ["Maria ha una media voti pari a 7,2/10, ha superato 2 delle 3 prove scritte e non è ammessa alla prova orale",
   "Elena ha una media voti pari a 8/10, non ha superato una delle prove scritte ed è ammessa alla prova orale",
   "Luigi ha una media voti pari a 6,1/10, ha superato le 3 prove scritte ed è ammesso alla prova orale",
   "Francesco ha superato le 3 prove scritte, ha una media voti pari a 5,9 e non è ammesso alla prova orale"],
  "Le due condizioni sono necessarie: chi è ammesso deve averle tutte e due. Elena è ammessa senza aver superato tutte le prove scritte: incompatibile. Maria e Francesco non hanno "
  "una delle condizioni e non sono ammessi (coerente); Luigi le ha ed è ammesso (possibile: non sufficienti, ma non lo escludono).", None, fonte='file 02',
  origine=F02.format(12) + " (opzione 2 riscritta: nel testo originale non diceva nulla delle prove scritte di Elena, e così nessuna situazione era incompatibile)", giusta=1)

S = 'aba-sillogismi'
sat(S, 'Sillogismi e insiemi', P, 17, 30, [
    ("Che cos'è un sillogismo",
     "Due o più premesse che portano a una conclusione. La verità delle premesse nella realtà non conta: conta solo che la conclusione derivi "
     "necessariamente da esse."),
    ("Il metodo in quattro passi",
     "1) Leggi con attenzione gli enunciati. 2) Analizza le relazioni, anche in un ordine diverso da quello in cui sono scritte. 3) Disegna uno "
     "schema a insiemi: «tutti gli A sono B» è un cerchio A dentro un cerchio B; «nessun A è B» due cerchi separati; «alcuni A sono B» due cerchi "
     "che si sovrappongono. 4) Verifica che la risposta rispetti tutte le condizioni."),
    ("Gli errori tipici",
     "Due insiemi dentro lo stesso insieme più grande non sono per forza uno dentro l'altro: ciclisti e amanti dei biscotti hanno tutti buona "
     "memoria, ma Francesco che ama i biscotti non è per questo un ciclista. «La maggioranza», «spesso», «alcuni» non permettono di concludere "
     "nulla sul singolo."),
], "1. Traduci ogni premessa in insiemi.\n2. Disegna lo schema, anche solo sul foglio.\n3. Una conclusione è certa solo se vale in ogni disegno "
   "possibile.\n4. Scarta le opzioni con «la maggioranza», «spesso» come base, e quelle che invertono «tutti gli A sono B».",
   ['cond.06', 'cond.07', 'cond.08', 'cond.18', 'cond.19', 'cond.25', 'cond.26'])
T = 'Sillogismi'
q('aba.sil.01', S, 1, T, "Tutti i ciclisti hanno una buona memoria. Francesco ama i biscotti. Tutte le persone che amano i biscotti hanno una buona memoria. Se tali affermazioni sono vere, quale delle seguenti è necessariamente vera?",
  ["Francesco è un ciclista", "Tutte le persone che hanno una buona memoria sono ciclisti", "Tutti i ciclisti amano i biscotti", "Francesco ha una buona memoria",
   "Francesco vorrebbe essere un bravo ciclista"],
  "Passo 1: schema: dentro l'insieme «buona memoria» ci sono i ciclisti e chi ama i biscotti; Francesco sta tra chi ama i biscotti.\nPasso 2: quindi Francesco sta dentro «buona memoria».\n"
  "Passo 3: ciclisti e amanti dei biscotti sono due insiemi dentro lo stesso insieme grande: non si sa se si toccano. Francesco ciclista non è certo.",
  "Unire due insiemi solo perché stanno nello stesso insieme più grande.", concetto="Sillogismi: disegna gli insiemi; è certo solo ciò che vale in ogni disegno possibile.",
  fonte='lezione', origine=L17.format(13), giusta=3)
q('aba.sil.02', S, 1, T, "«A Maria piace guardare le stelle, a tutti gli astronomi piace guardare le stelle, tutti coloro a cui piace guardare le stelle hanno molta immaginazione.» Dati questi presupposti, posso affermare con certezza che:",
  ["non tutti gli astronomi hanno molta immaginazione", "Maria è una astronoma", "Maria ha molta immaginazione", "nessuna delle precedenti affermazioni è corretta"],
  "Maria sta nell'insieme di chi ama guardare le stelle, che sta dentro «molta immaginazione»: Maria ha molta immaginazione. Che sia astronoma non segue; la prima contraddice le premesse.",
  None, fonte='lezione', origine=L17.format(16), giusta=2)
q('aba.sil.03', S, 1, T, "Gli appartamenti del nuovo grattacielo costruito di fronte al tribunale sono occupati da Studi associati di avvocati o Aziende multinazionali. Allora sicuramente…",
  ["nel nuovo grattacielo costruito di fronte al tribunale ci sono solo avvocati", "nei dintorni del tribunale ci sono molti Studi associati di avvocati",
   "nei dintorni del tribunale non abitano solo persone private", "nel nuovo grattacielo ci sono più aziende multinazionali che studi di avvocati"],
  "Il grattacielo, che sta davanti al tribunale, è occupato da studi e aziende: quindi intorno al tribunale non ci sono solo persone private. «Solo avvocati» dimentica le aziende; "
  "«molti studi» e «più aziende che studi» non si possono dedurre.", "Scegliere un'opzione «troppo forte».", fonte='lezione',
  origine=L17.format(17) + " (quarta opzione riscritta: era «non ci sono Studi associati di commercialisti», anch'essa certa, e la domanda aveva due risposte giuste)", giusta=2)
for id, p, n, dom, opz, g, sp, tr in [
    ('aba.sil.04', 2, 1, "Dati: Luigi è un noto medico; il collega di Luigi è al convegno di Medicina dello sport; tutti gli iscritti al convegno sono medici. In base ai dati presentati quale delle seguenti affermazioni è vera?",
     ["Il collega di Luigi è un medico", "Luigi è laureato in Medicina dello sport", "Luigi è al convegno"], 0,
     "Il collega è al convegno e tutti gli iscritti sono medici: il collega è un medico. Che Luigi sia medico dello sport, o sia al convegno, non è detto.", None),
    ('aba.sil.05', 2, 2, "Dati: Sara è una cuoca; la figlia di Sara è una cuoca; tutti i cuochi indossano un cappello bianco. In base ai dati presentati quale delle seguenti affermazioni è vera?",
     ["La sorella di Sara è una cuoca", "Sara indossa un cappello bianco", "Sara e sua figlia indossano cappelli differenti"], 1,
     "Sara è cuoca e tutti i cuochi hanno il cappello bianco: Sara indossa un cappello bianco. Della sorella non si sa nulla; i cappelli sono tutti e due bianchi.", None),
    ('aba.sil.06', 2, 4, "Dati: il peperone e la melanzana sono due ortaggi; la pizza «ortolana» è farcita con ortaggi; gli ortaggi sono molto salutari. In base ai dati presentati quale delle seguenti affermazioni è vera?",
     ["la pizza «ortolana» non è salutare", "la melanzana è salutare", "il peperone è più salutare della melanzana"], 1,
     "La melanzana è un ortaggio e gli ortaggi sono salutari: è salutare. Un confronto tra peperone e melanzana non è possibile; la prima va contro le premesse.", None),
    ('aba.sil.07', 3, 17, "Quale di questi ragionamenti è corretto da un punto di vista deduttivo?",
     ["Maria ha 14 anni. Le ragazze sopra i 14 anni non sono bionde. Quindi Maria è bionda.",
      "Luca frequenta la terza liceo. La maggioranza dei ragazzi che frequentano la terza liceo hanno sedici anni. Quindi Luca ha sedici anni.",
      "Andrea ha 12 anni. I ragazzi di 12 anni frequentano le scuole medie. Quindi Andrea frequenta la scuola media.",
      "Francesca ha 15 anni. Le ragazze sopra i 14 anni sono spesso studiose. Quindi Francesca è studiosa."], 2,
     "Solo il terzo parte da una regola generale senza eccezioni e la applica al caso: è deduttivo. «La maggioranza» e «spesso» non bastano; nel primo la premessa non riguarda Maria (14 anni non è «sopra i 14»).",
     "Accettare «la maggioranza» come se fosse «tutti».")]:
    q(id, S, p, T, dom, opz, sp, tr, fonte='file 02', origine=F02.format(n), giusta=g)

# ═════════ Pianeta 2 · Logica concettuale e relazionale (lezione 18) ═════════
P = 'aba-logicarelazionale'
S = 'aba-negazioni'
sat(S, 'Negazioni e doppie negazioni', P, 18, 30, [
    ("La regola dei segni",
     "Come nella moltiplicazione: due affermazioni fanno un'affermazione (+ · + = +), un'affermazione e una negazione fanno una negazione "
     "(+ · − = −), due negazioni fanno un'affermazione (− · − = +). Conta le negazioni («non», «nessuno», «negare», «omettere», «mancare») e "
     "procedi una alla volta, come con i segni in algebra."),
    ("Negare i quantificatori",
     "La negazione di «tutti» è «non tutti», cioè «almeno uno no» (non «nessuno»). La negazione di «nessuno» è «almeno uno sì». La negazione di "
     "«qualcuno sì» è «nessuno». La negazione di «almeno tre» è «al massimo due». «Ogni gatto miagola» si nega con «c'è un gatto che non miagola»."),
    ("Negare «e», «o», «se»",
     "Non (A e B) = non A oppure non B. Non (A o B) = né A né B. Non (se A allora B) = A e non B."),
    ("Non andare oltre",
     "Sciolte le negazioni, la frase garantisce solo il minimo: «non tutti non escono» vuol dire «qualcuno esce», non «molti» o «tutti». Se nel testo "
     "c'è un «potrebbe» o «non è certo», la risposta deve restare una possibilità."),
], "1. Conta le negazioni e applica la regola dei segni.\n2. «Tutti» si nega con «almeno uno no»; «nessuno» con «almeno uno sì».\n"
   "3. La risposta garantisce il minimo: «qualcuno», non «molti».\n4. Possibilità resta possibilità.",
   ['neg.01', 'neg.02', 'neg.03', 'neg.04', 'neg.09', 'neg.10', 'neg.11', 'neg.12', 'neg.13', 'neg.14', 'neg.21', 'neg.22'])
T = 'Negazioni'
q('aba.neg.01', S, 1, T, "«Non c'è alcun motivo di affermare che a casa non vi sia nessuno.» Tale affermazione equivale a dire che:",
  ["non c'è alcun motivo di affermare che a casa vi sia qualcuno", "è il caso di affermare che a casa non vi sia nessuno",
   "è possibile che a casa vi sia qualcuno", "si può affermare che a casa non vi sia qualcuno"],
  "Passo 1: due negazioni: «non c'è alcun motivo» e «non vi sia nessuno».\nPasso 2: «non vi sia nessuno» negato diventa «vi sia qualcuno».\nPasso 3: «non c'è motivo di affermare» non vuol dire "
  "«si può affermare il contrario»: lascia aperta la possibilità. Quindi: è possibile che a casa ci sia qualcuno.",
  "Trasformare «non c'è motivo di dire che…» in una certezza del contrario.", concetto="Due negazioni fanno un'affermazione; ma una mancanza di motivi resta una possibilità, non una certezza.",
  fonte='lezione', origine=L18.format(5) + " (terza opzione riscritta: era «si può affermare che a casa vi sia qualcuno», che va oltre il testo come l'esercizio di Andrea della lezione 13)", giusta=2)
q('aba.neg.02', S, 1, T, "La proposizione «non tutti non escono» è equivalente a:", ["qualcuno non esce", "qualcuno esce", "molti escono", "tutti escono"],
  "«Non tutti non escono» = «non è vero che nessuno esce» = almeno qualcuno esce. Due negazioni danno un'affermazione, ma solo del minimo: qualcuno, non molti né tutti.",
  "Scegliere «tutti escono».", fonte='lezione', origine=L18.format(6), giusta=1)
for id, p, n, dom, opz, g, sp, tr in [
    ('aba.neg.03', 2, 7, "La proposizione «Luca ha negato di non volerle bene» è equivalente a:",
     ["Luca ha affermato di non volerle bene", "Luca ha affermato di volerle bene", "Luca ha negato di volerle bene", "Luca non ha affermato di volerle bene"], 1,
     "«Negare» e «non» sono due negazioni sulla stessa idea: si annullano. Luca ha affermato di volerle bene.", None),
    ('aba.neg.04', 2, 13, "Negare che «ogni bambino è simpatico» equivale a dire che:",
     ["Nessun bambino è simpatico", "Ogni bambino è antipatico", "Tutti i bambini sono antipatici", "Esistono bambini che non sono simpatici"], 3,
     "La negazione di «ogni» è «non ogni»: esiste almeno un bambino non simpatico. «Nessuno» e «tutti antipatici» vanno all'estremo opposto.", "Negare «tutti» con «nessuno»."),
    ('aba.neg.05', 2, 15, "Luigi ha osservato che: «Tutti gli avvocati del foro romano hanno conseguito la laurea con il massimo dei voti». Se tale affermazione è falsa, allora sicuramente…",
     ["Non esistono avvocati nel foro romano che hanno conseguito la laurea con il massimo dei voti", "Esiste almeno un avvocato nel foro romano che ha conseguito la laurea con il massimo dei voti",
      "Esiste almeno un avvocato nel foro romano che non ha conseguito la laurea con il massimo dei voti", "Non esistono avvocati nel foro romano che non hanno conseguito la laurea con il massimo dei voti"], 2,
     "Se «tutti» è falso, almeno uno non l'ha fatto. Che qualcuno abbia il massimo dei voti non è certo (potrebbero non averlo nessuno); la quarta ripete l'affermazione falsa.", None),
    ('aba.neg.06', 3, 21, "Negare che «ogni gatto miagola» equivale a dire che:",
     ["C'è un gatto che non miagola.", "Se non miagola non è un gatto.", "C'è un gatto che miagola.", "Ogni gatto non miagola.", "Nessun gatto miagola."], 0,
     "«Non tutti i gatti miagolano» = esiste almeno un gatto che non miagola. «Nessun gatto miagola» è troppo; «se non miagola non è un gatto» è il contronominale della frase, non la sua negazione.", None),
    ('aba.neg.07', 3, 22, "«Non sono poi così certo che Marco abbia omesso di dire la verità» equivale a dire che:",
     ["Marco ha certamente detto la verità.", "Marco potrebbe aver detto la verità.", "Marco potrebbe aver mentito.", "Marco ha certamente mentito.", "Nessuna delle precedenti affermazioni è corretta."], 1,
     "«Non sono certo che abbia omesso di dire la verità» = è possibile che non l'abbia omessa, cioè che l'abbia detta. Resta una possibilità: scarta le certezze. «Omettere di dire la verità» "
     "non è «mentire»: per questo la terza non è equivalente.", "Trasformare il dubbio in certezza.")]:
    q(id, S, p, T, dom, opz, sp, tr, fonte='file 02', origine=F02.format(n), giusta=g)

S = 'aba-analogie'
sat(S, 'Analogie, sinonimi e contrari', P, 18, 30, [
    ("Proporzioni di parole",
     "X : Y = W : Z, come le proporzioni numeriche, ma con le parole. Le relazioni più comuni: strumento e chi lo usa (pennello : pittore), parte e "
     "tutto (pagina : libro), oggetto e sua qualità (libro : intonso), strumento e ciò che risolve (chiave : serratura), contrari, piccolo dell'animale, "
     "strumento e grandezza che misura (termometro : temperatura)."),
    ("Il metodo",
     "1) Individua il tipo di relazione tra i due termini dati, con una frase («la chiave apre la serratura»). 2) Prova la stessa frase su ogni "
     "opzione e scarta quelle che non funzionano. 3) Attento all'ordine dei termini e al tipo di parola: sostantivo con sostantivo, aggettivo con aggettivo."),
    ("Sinonimi, contrari, unità di misura",
     "Nelle coppie «di significato affine» cerca quella in cui i termini non sono sinonimi (tenace e duttile no). Nelle unità di misura ricorda: "
     "ampere = intensità di corrente, volt = differenza di potenziale, watt = potenza, tesla = induzione magnetica, newton = forza, joule = energia."),
], "1. Metti la relazione in una frase.\n2. Prova la frase su ogni opzione, nello stesso ordine.\n3. Controlla il tipo di parola (sostantivo, aggettivo, verbo).\n"
   "4. Nelle coppie, scarta prima quelle sicuramente giuste.", ['neg.05', 'neg.06', 'neg.07', 'neg.15', 'neg.16', 'neg.17', 'neg.23', 'neg.24', 'neg.25'])
T = 'Analogie'
q('aba.ana.01', S, 1, T, "Completare: X : Intonso = Territorio : Y",
  ["X = Intatto; Y = Disabitato", "X = Capitolo; Y = Area", "X = Libro; Y = Inesplorato", "X = Foglio; Y = Geografia"],
  "Passo 1: «intonso» è il libro mai sfogliato: la relazione è oggetto – qualità (sostantivo – aggettivo).\nPasso 2: la stessa per il territorio: mai esplorato, «inesplorato».\n"
  "Passo 3: la prima è aggettivo – aggettivo, la seconda e la quarta hanno un sostantivo al posto dell'aggettivo.", "Non controllare il tipo di parola.",
  concetto="Analogie: metti in una frase la relazione tra i due termini dati e provala su ogni opzione, nello stesso ordine.", fonte='lezione', origine=L18.format(8), giusta=2)
q('aba.ana.02', S, 1, T, "Completare: X : Serratura = Soluzione : Y", ["X = Chiave; Y = Problema", "X = Dubbio; Y = Rebus", "X = Fabbro; Y = Catena", "X = Ipotesi; Y = Porta"],
  "La chiave apre la serratura; la soluzione «apre» il problema. Stessa relazione (ciò che risolve – ciò che è risolto), stesso ordine.", None, fonte='lezione', origine=L18.format(9), giusta=0)
q('aba.ana.03', S, 1, T, "«X : Lama = Libro : Y». Quale tra le coppie di termini proposte completa logicamente la proporzione verbale?",
  ["X = Segare; Y = Affilato", "X = Barbiere; Y = Segare", "X = Lettore; Y = Affilato", "X = Stampa; Y = Biblioteca", "X = Rasoio; Y = Pagina"],
  "La lama è una parte del rasoio; la pagina è una parte del libro: oggetto – sua parte. Le altre mescolano verbi, aggettivi e relazioni diverse.", None,
  fonte='lezione', origine=L18.format(12), giusta=4)
q('aba.ana.04', S, 2, T, "Individuare l'abbinamento errato:", ["Tesla – Induzione magnetica", "Ampere – Quantità", "Watt – Potenza", "Volt – Differenza di potenziale"],
  "L'ampere misura l'intensità della corrente elettrica, non una «quantità». Gli altri tre abbinamenti sono corretti.", None, fonte='file 02', origine=F02.format(14), giusta=1)
q('aba.ana.05', S, 2, T, "Individuare la coppia di termini che non hanno significato affine:", ["Luminoso – brillante", "Celere – veloce", "Tenace – duttile", "Maestoso – solenne"],
  "Tenace (che resiste, ostinato) e duttile (che si piega, si adatta) non sono sinonimi; le altre tre coppie sì.", None, fonte='file 02', origine=F02.format(16), giusta=2)

S = 'aba-ordinamenti'
sat(S, 'Ordinamenti, posizioni e mentitori', P, 18, 35, [
    ("Relazioni d'ordine",
     "Più alto, più vecchio, arriva prima, ha più clienti: scrivi ogni indizio come una disuguaglianza (B > G, G > C, C > M) e poi incatenale "
     "(B > G > C > M). Un indizio «uguale a» mette due elementi sullo stesso gradino."),
    ("Quando l'ordine non è completo",
     "Se due elementi sono tutti e due maggiori di un terzo (Marco e Olga più vecchi di Nina), tra loro non si sa nulla. È certo solo ciò che vale in "
     "ogni ordine compatibile con gli indizi. Le premesse che non danno informazioni («studiano sempre insieme») sono distrattori."),
    ("Posizioni",
     "File di sedie, piani di un palazzo, posti a tavola: disegna i posti e parti dall'indizio più vincolante (chi sta a un'estremità, chi è "
     "«subito a destra»)."),
    ("Mentitori e veritieri",
     "Quando qualcuno mente sempre e qualcuno dice sempre la verità, fai un'ipotesi («Francesco dice il vero») e segui le conseguenze: se arrivi "
     "a una contraddizione, l'ipotesi era sbagliata. Oppure prova le opzioni e scarta quelle che rendono contraddittorie le frasi."),
], "1. Ogni indizio diventa una disuguaglianza o una casella del disegno.\n2. Parti dall'indizio più vincolante.\n3. È certo solo ciò che vale in ogni "
   "ordine possibile.\n4. Mentitori: ipotesi, conseguenze, contraddizione; oppure prova le opzioni.",
   ['neg.08', 'neg.18', 'neg.19', 'neg.20', 'neg.26', 'neg.27', 'neg.28', 'neg.29', 'neg.30'])
T = 'Ordinamenti e mentitori'
q('aba.ord.01', S, 1, T, "Quattro amici si diplomano nello stesso anno. Gianni ha preso un voto più alto di Chiara. Barbara ha preso un voto più alto di Gianni. Matteo ha preso un voto più basso di Chiara. Quale tra le seguenti è la corretta disposizione, dal voto più alto al più basso?",
  ["Gianni; Barbara; Chiara; Matteo", "Matteo; Chiara; Barbara; Gianni", "Barbara; Gianni; Chiara; Matteo", "Chiara; Gianni; Barbara; Matteo"],
  "Passo 1: indizi come disuguaglianze: G > C, B > G, C > M.\nPasso 2: incatenale: B > G > C > M.\nPasso 3: Barbara, Gianni, Chiara, Matteo.", None,
  concetto="Ordinamenti: ogni indizio è una disuguaglianza; poi le incateni.", fonte='lezione', origine=L18.format(11), giusta=2)
q('aba.ord.02', S, 1, T, "Paolo e Paola, Mauro e Maura, Francesco e Francesca sono tre coppie di fratelli gemelli. Francesco afferma che tra tutti e sei Mauro e Maura sono i più vecchi, e Francesca afferma di essere la più giovane tra le ragazze. Paolo afferma di essere il più giovane in assoluto e Paola dice che Francesca è più giovane di Maura. Sapendo che in ogni coppia uno dei due mente sempre e l'altro dice sempre la verità, qual è l'ordine di nascita delle tre coppie, dal più vecchio al più giovane?",
  ["Francesco e Francesca, Mauro e Maura, Paolo e Paola", "Paolo e Paola, Mauro e Maura, Francesco e Francesca",
   "Francesco e Francesca, Paolo e Paola, Mauro e Maura", "Paolo e Paola, Francesco e Francesca, Mauro e Maura"],
  "Passo 1: nessuna opzione mette Mauro e Maura per primi: Francesco mente.\nPasso 2: allora Francesca dice il vero: è la più giovane delle ragazze, quindi più giovane di Maura: Paola dice il vero.\n"
  "Passo 3: allora Paolo mente: non è il più giovane. Francesco e Francesca sono i più giovani, Paolo e Paola non sono gli ultimi: l'ordine è Paolo e Paola, Mauro e Maura, Francesco e Francesca.",
  "Fidarsi della prima frase senza controllare chi mente.", concetto="Mentitori: fai un'ipotesi su chi dice il vero e segui le conseguenze fino a una contraddizione.",
  fonte='file 02', origine=F02.format(10), giusta=1)
for id, p, n, dom, opz, g, sp, tr in [
    ('aba.ord.03', 2, 3, "Dati: Luca è più alto di Marco; Marco è più alto di Giulio; Luca è il più alto dei tre. In base ai dati presentati quale delle seguenti affermazioni è vera?",
     ["Giulio è più alto di Luca", "Marco è più alto di Luca", "Luca è più alto di Giulio"], 2, "Luca > Marco > Giulio: Luca è più alto di Giulio. Basta anche «Luca è il più alto dei tre».", None),
    ('aba.ord.04', 2, 5, "Dati: la discoteca ha più clienti del pub; il pub ha più clienti del bar; il bar ha più clienti della pasticceria; il ristorante di Luca ha tanti clienti quanti il bar. Allora:",
     ["il ristorante di Luca ha meno clienti della pasticceria", "il pub ha più clienti della discoteca", "la discoteca ha meno clienti della pasticceria",
      "il bar ha meno clienti della discoteca", "Nessuna delle precedenti alternative è corretta"], 3,
     "Discoteca > pub > bar = ristorante > pasticceria. Il bar ha meno clienti della discoteca. Le altre tre invertono la catena.", None),
    ('aba.ord.05', 3, 8, "Premesse: all'interno del campus universitario ci sono tre amiche che studiano sempre insieme; non sempre raggiungono lo stesso risultato; Paola ha una media voti superiore a Maria e pari a quella di Lucia. Quale delle seguenti affermazioni è sicuramente vera?",
     ["Maria non ha mai preso un voto più alto di Paola", "Paola ha un metodo di studi migliore", "Lucia è più preparata di Paola", "Le tre precedenti risposte sono tutte errate"], 3,
     "Paola = Lucia > Maria nella media. Una media più alta non esclude che Maria abbia preso qualche voto più alto; il metodo non è nominato; Lucia e Paola hanno la stessa media. Nessuna delle tre è certa.",
     "Passare dalla media ai singoli voti.")]:
    q(id, S, p, T, dom, opz, sp, tr, fonte='file 02', origine=F02.format(n), giusta=g)
for id, p, dom, opz, sp, tr in [
    ('aba.ord.06', 2, "Su un'isola ci sono cavalieri, che dicono sempre la verità, e furfanti, che mentono sempre. Anna dice: «Io e Bruno siamo furfanti». Che cosa sono Anna e Bruno?",
     ["Anna è una furfante, Bruno un cavaliere", "Sono tutti e due furfanti", "Sono tutti e due cavalieri", "Anna è un cavaliere, Bruno un furfante"],
     "Se Anna fosse un cavaliere, direbbe il vero e sarebbe una furfante: impossibile. Quindi Anna è una furfante e la frase è falsa: non sono tutti e due furfanti, quindi Bruno è un cavaliere.",
     "Prendere per vera la frase di chi potrebbe mentire."),
    ('aba.ord.07', 2, "Tre amici, uno dei quali ha mangiato l'ultima fetta di torta, dicono: Carlo: «Non sono stato io». Dora: «È stato Carlo». Elio: «Non sono stato io». Solo uno dice la verità. Chi ha mangiato la torta?",
     ["Elio", "Carlo", "Dora", "Non si può stabilire"],
     "Prova Carlo: direbbero il vero Dora ed Elio (due): no. Prova Dora: direbbero il vero Carlo ed Elio: no. Prova Elio: Carlo dice il vero, Dora ed Elio mentono: uno solo. È stato Elio.",
     None),
    ('aba.ord.08', 3, "Quattro case in fila, numerate da 1 a 4 da sinistra. Il medico abita subito a destra dell'avvocato. L'ingegnere abita nella casa 1. Il farmacista non abita vicino all'ingegnere. Chi abita nella casa 2?",
     ["L'avvocato", "Il medico", "Il farmacista", "L'ingegnere"],
     "Casa 1: ingegnere. Il farmacista non è nella 2 (vicino all'ingegnere). Avvocato e medico sono attaccati, avvocato a sinistra: con il farmacista che non può stare nella 2, l'unica "
     "sistemazione è avvocato 2, medico 3, farmacista 4.", "Mettere avvocato e medico in 3 e 4, lasciando il farmacista nella 2."),
]:
    q(id, S, p, T, dom, opz, sp, tr)
q('aba.ord.09', S, 3, T, "Tre fratelli, Ivo, Lea e Mia, dicono: Ivo: «Lea è più giovane di me». Lea: «Mia è la più vecchia». Mia: «Ivo è il più giovane». Solo il più giovane mente. Qual è l'ordine dal più vecchio al più giovane?",
  ["Mia, Lea, Ivo", "Ivo, Lea, Mia", "Mia, Ivo, Lea", "Lea, Mia, Ivo"],
  "Prova le ipotesi sul più giovane.\nSe è Lea: Ivo e Mia dicono il vero, ma Mia dice che il più giovane è Ivo: contraddizione.\nSe è Mia: Lea dice il vero («Mia è la più vecchia»), ma Mia è la più giovane: contraddizione.\n"
  "Se è Ivo: Mia dice il vero; Lea dice il vero, quindi Mia è la più vecchia; Ivo mente («Lea è più giovane di me» è falso, infatti Lea è più vecchia). Tutto torna: Mia, Lea, Ivo.",
  "Fermarsi alla prima ipotesi senza controllare tutte le frasi.")
q('aba.ord.10', S, 3, T, "Cinque corridori arrivano al traguardo. Rita arriva prima di Sole ma dopo Tina. Ugo arriva subito dopo Sole. Vera arriva ultima. Chi arriva secondo?",
  ["Rita", "Tina", "Sole", "Ugo"],
  "Vera è quinta. Tina > Rita > Sole, e Ugo subito dopo Sole: Tina, Rita, Sole, Ugo, Vera. Seconda è Rita.", None)

# ───────────────────────── scrittura ─────────────────────────
PIANETI = [{'id': 'aba-logicaformale', 'nome': 'Logica formale e sillogismi', 'lezioni': [17]},
           {'id': 'aba-logicarelazionale', 'nome': 'Logica concettuale e relazionale', 'lezioni': [18]}]
for p in PIANETI: p['satelliti'] = [s['id'] for s in SAT if s['pianeta'] == p['id']]
ids = [v['id'] for v in VOCI]
assert len(ids) == len(set(ids)), 'id doppi'
for s in SAT:
    mie = [v for v in VOCI if v['sat'] == s['id']]
    s['passi'] = {n: [v['id'] for v in mie if v['passo'] == n] for n in (1, 2, 3)}
    s['quesiti_passi_2_3'] = len(s['luiss']) + len(s['passi'][2]) + len(s['passi'][3])
OUT = {'version': 1, 'galassia': 'aba-test-docente', 'nome_galassia': 'Test di ammissione LUISS con Docente',
       'sistema': {'id': 'aba-logica', 'nome': 'Deduzione logica', 'icona': '🧩'},
       'nota': ("Contenuti del sistema «Deduzione logica», scritti il 18/12/2026 dalla chat principale. Passo 1 = esercizi delle lezioni 17–18 (fonte «lezione») "
                "e del file 02 (fonte «file 02»), con la soluzione passo passo; passi 2 e 3 = quesiti della galassia LUISS («luiss») più quesiti del file 02 e "
                "nuovi (fonte «AI»). Le domande 24–31 di logica del file 02 sono valutazioni: stanno in verbale.json. Tutto da verificare dal docente. "
                "Dextera non è prodotta né approvata da LUISS."),
       'pianeti': PIANETI, 'satelliti': SAT, 'voci': VOCI}
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'logica.json')
import carosello; carosello.applica(SAT)  # «Leggi e guarda» divisi in schede per il carosello
json.dump(OUT, open(p, 'w'), ensure_ascii=False, indent=1)
for s in SAT:
    print(f"{s['id']:18} L{s['lezione']}  passo1={len(s['passi'][1]):2}  nuovi2/3={len(s['passi'][2])+len(s['passi'][3]):2}  luiss={len(s['luiss']):2}  tot2/3={s['quesiti_passi_2_3']}")
print(len(VOCI), 'voci')

#!/usr/bin/env python3
"""Scrive docs/corso-standard-aba/verbale.json: contenuti del sistema «Ragionamento verbale» della galassia «Test di ammissione LUISS con Docente»
(aba-test-docente, ente ABA). Formato delle voci come testi/luiss-*.json (opzioni: la prima è la giusta; «ordine» = ordine fisso in cui si
mostrano). Fonte «lezione» = materiale delle lezioni di ABA (slide), riscritto solo dove serviva; fonte «AI» = scritto qui. Tutto «da verificare».
Uso: python3 docs/corso-standard-aba/build_verbale.py"""
import json, os

V = {'V': "vera, poiché è contenuta nel brano o da esso deducibile",
     'F': "falsa, poiché contraddice un'affermazione che è contenuta nel brano o da esso deducibile",
     'N': "non ricavabile dal testo, poiché non ci sono abbastanza informazioni nel brano per trarre conclusioni certe"}
VF_DOM = "Secondo quanto contenuto nel brano, l'affermazione «{}» è:"


def campo(v, fonte):
    return {'valore': v, 'fonte': fonte, 'stato': 'da verificare'}


VOCI = []


def voce(id, sat, passo, tipo, domanda, opzioni, spiegazione, trappola=None, concetto=None, ordine=None, fonte='AI', origine=None):
    d = {}
    if concetto: d['concetto'] = campo(concetto, fonte if fonte == 'lezione' else 'AI')
    d['domanda'] = campo(domanda, fonte)
    d['opzioni'] = campo(opzioni, fonte)
    d['spiegazione'] = campo(spiegazione, 'AI')
    if trappola: d['trappola'] = campo(trappola, 'AI')
    v = {'id': id, 'sat': sat, 'passo': passo, 'tipo': tipo}
    if ordine: v['ordine'] = ordine
    if origine: v['origine'] = origine
    v['dati'] = d
    VOCI.append(v)


def vf(id, sat, passo, brano, affermazione, giusta, spiegazione, trappola=None, concetto=None, fonte='AI', origine=None):
    vista = ['V', 'F', 'N']
    opz = [giusta] + [x for x in vista if x != giusta]
    voce(id, sat, passo, 'Vero / falso / non ricavabile', brano + '\n' + VF_DOM.format(affermazione), [V[x] for x in opz], spiegazione,
         trappola, concetto, [opz.index(x) for x in vista], fonte, origine)


def val(id, sat, passo, chi, conv, info, giusta, spiegazione, trappola=None, concetto=None, fonte='AI', origine=None):
    T = {'C': f'conferma la convinzione di {chi}', 'N': f'non ha influenza sulla convinzione di {chi}', 'X': f'va contro la convinzione di {chi}'}
    vista = ['N', 'X', 'C']
    opz = [giusta] + [x for x in vista if x != giusta]
    voce(id, sat, passo, 'Convinzione + nuova informazione', f'{conv}\nNuova informazione: {info}\nLa nuova informazione:', [T[x] for x in opz],
         spiegazione, trappola, concetto, [opz.index(x) for x in vista], fonte, origine)


# ───────────────────────── satelliti ─────────────────────────
SAT = []


def sat(id, nome, pianeta, lezione, minuti, leggi, strategia, luiss):
    SAT.append({'id': id, 'nome': nome, 'pianeta': pianeta, 'lezione': lezione, 'minuti': minuti,
                'leggi': {'sezioni': [{'titolo': t, 'testo': x} for t, x in leggi], 'registrazione': f'Registrazione della lezione {lezione}',
                          'fonte': 'scheda asincrona e slide della lezione, riscritte', 'stato': 'da verificare'},
                'strategia': campo(strategia, 'AI'), 'luiss': luiss})


# ═════════ Pianeta 1 · Architettura del test e strategia ═════════
S = 'aba-regole'
sat(S, 'Regole, tempi e punteggio', 'aba-architettura', 11, 25, [
    ("Come si usa Dextera in questo corso",
     "Il calendario mostra le lezioni live con data, ora e link per collegarsi. Ogni lezione apre i suoi pianeti: dopo la lezione live su un "
     "argomento, il sistema e i satelliti di quell'argomento si sbloccano. In ogni satellite trovi «Leggi e guarda» (la scheda della lezione e, "
     "dopo la live, il link alla registrazione) e poi tre passi: 1, il metodo, con esempi risolti passo passo; 2, esercizi; 3, quesiti come nel "
     "test, con il tempo. XP, serie di giorni e badge misurano la costanza, non il voto finale."),
    ("Com'è fatto il test",
     "50 domande a risposta multipla in 75 minuti: in media un minuto e mezzo (90 secondi) a domanda. La graduatoria dipende al 100% dal punteggio "
     "del test: la media scolastica non conta. Il fattore più critico è il tempo."),
    ("Che cosa chiede",
     "La maggior parte delle domande misura le competenze psicoattitudinali, in 4 categorie: ragionamento logico (condizioni, sillogismi, negazioni, "
     "analogie, ordinamenti, valutazioni), problem solving (problemi con quantità e numeri), ragionamento non verbale (grafici e tabelle) e ragionamento "
     "verbale (domande su brani tecnici, giuridici, economici, scientifici, giornalistici, storici). Le altre 7 domande su 50 sono di matematica delle "
     "superiori: algebra (numeri reali, radicali e potenze con esponente frazionario, equazioni di primo e secondo grado, sistemi) e geometria "
     "(proporzioni, similitudine, aree e volumi, rette e piani nello spazio, diedri, triedri, angoloidi, prismi, piramidi, cilindro, cono, sfera)."),
    ("Quante opzioni",
     "Si sceglie la risposta «più corretta e completa». Le domande hanno 3, 4 o 5 opzioni: le valutazioni e il vero/falso/non ricavabile ne hanno "
     "sempre 3. Con 3 opzioni indovinare a caso è più facile (1 su 3 invece di 1 su 4 o 1 su 5), eppure le valutazioni sono tra le domande con più "
     "errori: vanno lette con la massima attenzione."),
    ("Il giorno della prova",
     "Il timer parte appena si entra nel test. Si va avanti con il pulsante «Avanti» e non si torna indietro. Il riquadro «Navigazione test» mostra "
     "il tempo rimasto e le domande con risposta (in grigio) e senza (in bianco). Dopo l'ultima domanda si preme «Termina il test», si vede il "
     "riepilogo e si consegna con «Invia tutto e termina», due volte. Se salta la connessione le risposte restano salvate, ma il tempo perso non si "
     "recupera; allo scadere del tempo le risposte date vengono inviate da sole. Per chi ha DSA o disabilità valgono le misure concordate con la segreteria."),
    ("Le regole della piattaforma",
     "Niente calcolatrice, telefono, tablet, smartwatch, cuffie, libri, appunti o formulari: solo due fogli bianchi e una penna. Non si parla e "
     "non si ragiona ad alta voce. La navigazione è sequenziale: confermata una risposta e passati alla domanda dopo, non si torna indietro. Un "
     "riquadro mostra sempre il tempo rimasto e le domande già risposte."),
    ("Il punteggio",
     "Risposta giusta: +1. Risposta lasciata in bianco o con più opzioni segnate: 0. Risposta sbagliata: −0,25. Sbagliare costa, ma poco: "
     "una risposta giusta vale quanto quattro sbagliate."),
    ("Rispondere o lasciare in bianco?",
     "Con 5 opzioni, una risposta a caso vale in media zero (1/5 di +1 e 4/5 di −0,25). Con 4 opzioni vale in media +0,06, con 3 opzioni +0,17. "
     "Se escludi con certezza anche una sola opzione, le opzioni restano di meno e tentare conviene. La regola pratica: se hai escluso almeno "
     "un'opzione, rispondi; se non hai nessuna idea, decidi in fretta e passa oltre: il tempo vale più del punto."),
    ("Il tempo",
     "Non potendo tornare indietro, ogni domanda si chiude quando la incontri. Tieni il ritmo dei 90 secondi: se una domanda ti blocca, "
     "escludi ciò che puoi, scegli e vai avanti. Nel corso si usa la regola dei 68 + 7 minuti: le risposte entro 68 minuti, gli ultimi 7 per "
     "controllare di averle segnate tutte."),
], "1. Ricorda i numeri: 50 domande, 75 minuti, +1 / 0 / −0,25.\n2. Ogni domanda si chiude quando la incontri: non si torna indietro.\n"
   "3. Escludi prima le opzioni impossibili: se ne togli almeno una, rispondere conviene.\n4. Tieni il ritmo dei 90 secondi: una domanda "
   "difficile non deve rubare il tempo alle facili che vengono dopo.", [])

Q = 'Quiz sulle regole'
voce('aba.reg.01', S, 1, Q, 'Quanti punti vale una risposta lasciata in bianco?', ['0', '+1', '−0,25'],
     "Passo 1: ricorda le tre righe del punteggio: giusta +1, bianca o multipla 0, sbagliata −0,25.\nPasso 2: la bianca non dà e non toglie: 0.",
     'Confondere la risposta in bianco con quella sbagliata.', concetto="Punteggio: +1 per la giusta, 0 per la bianca o multipla, −0,25 per la sbagliata.",
     fonte='lezione', origine='Lezione 11, slide 21, domanda 1', ordine=[1, 0, 2])
voce('aba.reg.02', S, 1, Q, 'Dopo aver risposto e essere passati alla domanda successiva, posso tornare indietro a modificare la risposta precedente?',
     ['No, mai', 'Sì, sempre', 'Solo nelle prime 10 domande'],
     "Passo 1: la navigazione della prova è sequenziale.\nPasso 2: sequenziale vuol dire solo in avanti: una risposta confermata è definitiva, per tutte le domande.",
     "Pensare a una verifica scolastica, dove si salta e si torna dopo.", concetto="Navigazione sequenziale: si va solo avanti, non si torna indietro.",
     fonte='lezione', origine='Lezione 11, slide 21, domanda 2', ordine=[1, 0, 2])
voce('aba.reg.03', S, 1, Q, 'Posso usare la calcolatrice durante il test?', ['No', 'Sì', 'Solo per la parte di geometria'],
     "Passo 1: sono vietati tutti i dispositivi (calcolatrice, telefono, tablet, smartwatch, cuffie).\nPasso 2: il divieto vale per tutta la prova, geometria compresa: si calcola a mano sui due fogli.",
     None, fonte='lezione', origine='Lezione 11, slide 21, domanda 3', ordine=[1, 0, 2])
voce('aba.reg.04', S, 1, Q, 'Nella strategia del corso, a quante domande conviene puntare di rispondere con sicurezza?',
     ['Almeno 34 su 50', 'Almeno 25 su 50', 'Tutte e 50 senza saltarne nessuna'],
     "Passo 1: la strategia della lezione 11 fissa un obiettivo realistico di risposte sicure.\nPasso 2: l'obiettivo è almeno 34 su 50: non serve sapere tutto, serve non sprecare le domande che sai.",
     None, fonte='lezione', origine='Lezione 11, slide 22, domanda 4 (testo adattato: la prova non permette di tornare sulle domande saltate)', ordine=[1, 0, 2])
voce('aba.reg.05', S, 1, Q, 'Nella regola dei tempi del corso, entro quanti minuti vanno date le risposte?', ['68 minuti', '60 minuti', '75 minuti'],
     "Passo 1: la regola è «68 + 7».\nPasso 2: 68 minuti per rispondere, gli ultimi 7 per controllare di aver segnato tutto.",
     None, fonte='lezione', origine='Lezione 11, slide 22, domanda 5', ordine=[1, 0, 2])
voce('aba.reg.06', S, 1, Q, 'Quante domande compongono il test, e in quanto tempo vanno svolte?',
     ['50 domande in 75 minuti', '50 domande in 60 minuti', '75 domande in 90 minuti'],
     "Passo 1: 50 domande.\nPasso 2: 75 minuti, cioè 90 secondi a domanda in media.", None, fonte='lezione',
     origine='Lezione 11, slide 22, domanda 6', ordine=[1, 0, 2])

R = 'Regole e punteggio'
voce('aba.reg.07', S, 2, R, 'Una risposta sbagliata costa 0,25 punti. Quante risposte sbagliate annullano una risposta giusta?', ['4', '2', '3', '5'],
     "Una giusta vale +1; ogni sbagliata −0,25. Servono 4 sbagliate per arrivare a −1: 4 × 0,25 = 1.", 'Pensare che due errori annullino una risposta giusta.')
voce('aba.reg.08', S, 2, R, 'Marta risponde a 50 domande: 30 giuste, 12 sbagliate e 8 lasciate in bianco. Quanti punti ottiene?', ['27', '30', '18', '28'],
     "Giuste: 30 × 1 = 30. Sbagliate: 12 × 0,25 = 3 punti in meno. Bianche: 0. Totale 30 − 3 = 27.",
     "Sottrarre 12 punti interi (uno per errore) invece di 12 × 0,25.")
voce('aba.reg.09', S, 2, R, 'Luca risponde a 40 domande e ne lascia 10 in bianco. Ottiene 35 punti. Quante risposte giuste ha dato?', ['36', '35', '37', '38'],
     "Chiama g le giuste: le sbagliate sono 40 − g. Punti = g − 0,25 × (40 − g) = 1,25 × g − 10. Da 1,25 × g − 10 = 35 viene 1,25 × g = 45 e g = 36. "
     "Controllo: 36 giuste e 4 sbagliate danno 36 − 1 = 35.", "Pensare che i punti siano uguali alle risposte giuste.")
voce('aba.reg.10', S, 2, R, 'Una domanda ha 5 opzioni e non hai nessuna idea di quale sia giusta. Rispondendo a caso, quanto guadagni in media?',
     ['0 punti', '+0,2 punti', '−0,25 punti', '+1 punto'],
     "Una volta su 5 indovini (+1), quattro volte su 5 sbagli (−0,25). In media: 1/5 × 1 − 4/5 × 0,25 = 0,2 − 0,2 = 0.",
     "Contare solo la probabilità di indovinare (1/5 = 0,2) e dimenticare la penalità.")
voce('aba.reg.11', S, 2, R, 'Stessa domanda a 5 opzioni, ma ne hai esclusa una con certezza e scegli a caso tra le altre 4. Quanto guadagni in media?',
     ['Circa +0,06 punti', '0 punti', 'Circa −0,06 punti', '+0,25 punti'],
     "Ora indovini una volta su 4: 1/4 × 1 − 3/4 × 0,25 = 0,25 − 0,1875 = 0,0625. Escludere anche una sola opzione rende conveniente rispondere.",
     "Pensare che, senza sapere la risposta, lasciare in bianco convenga sempre.")
voce('aba.reg.12', S, 2, R, 'Perché nella prova non si può usare la strategia «salto le difficili e ci torno alla fine»?',
     ['Perché la navigazione è sequenziale: non si torna sulle domande già passate', 'Perché le domande difficili valgono di più',
      'Perché le domande saltate valgono −0,25', 'Perché il tempo si ferma sulle domande saltate'],
     "Le regole dicono che, passati alla domanda successiva, non si torna indietro. Una domanda lasciata indietro resta in bianco (0 punti): "
     "non è penalizzata, ma non si può più riprendere.", "Pensare che una domanda in bianco costi come una sbagliata.")
voce('aba.reg.13', S, 3, R, 'Quanto tempo hai in media per ogni domanda?', ['1 minuto e 30 secondi', '1 minuto', '2 minuti', '1 minuto e 15 secondi'],
     "75 minuti : 50 domande = 1,5 minuti = 1 minuto e 30 secondi.", "Leggere 1,5 minuti come 1 minuto e 50 secondi.")
voce('aba.reg.14', S, 3, R, 'Che cosa puoi portare con te durante la prova?', ['Due fogli bianchi e una penna', 'Una calcolatrice semplice, non scientifica',
     'Un formulario di una pagina', 'Lo smartwatch, se spento'],
     "Sono ammessi solo due fogli bianchi e una penna. Calcolatrici di ogni tipo, formulari e dispositivi sono vietati, anche spenti.", None)
voce('aba.reg.15', S, 3, R, 'Quanto vale una risposta in cui hai segnato due opzioni?', ['0 punti', '+0,5 punti', '−0,25 punti', '−0,5 punti'],
     "Una risposta multipla vale come una risposta in bianco: 0 punti.", "Pensare che valga mezzo punto o che sia penalizzata.")
voce('aba.reg.16', S, 3, R, 'Paolo ha 20 giuste e 8 sbagliate; Anna ha 19 giuste e 2 sbagliate. Chi ha più punti?',
     ['Anna, con 18,5 punti contro 18', 'Paolo, con 20 punti contro 19', 'Hanno gli stessi punti', 'Paolo, con 18 punti contro 17,5'],
     "Paolo: 20 − 8 × 0,25 = 20 − 2 = 18. Anna: 19 − 2 × 0,25 = 19 − 0,5 = 18,5. Anna ha più punti pur avendo una giusta in meno.",
     "Confrontare solo le risposte giuste.")
voce('aba.reg.17', S, 3, R, 'Sei a metà prova: hai risposto a 25 domande e sono passati 45 minuti. Che cosa ti dice il ritmo dei 90 secondi?',
     ['Sei in ritardo di circa 7 minuti e mezzo: devi accelerare', 'Sei perfettamente in tempo', 'Sei in anticipo di 7 minuti e mezzo',
      'Sei in ritardo di 15 minuti'],
     "25 domande × 90 secondi = 2.250 secondi = 37 minuti e mezzo. Ne sono passati 45: sei indietro di 7 minuti e mezzo.",
     "Confrontare con la metà del tempo totale senza fare il conto.")
voce('aba.reg.18', S, 3, R, 'Una domanda ha 4 opzioni. Ne escludi due con certezza e scegli a caso tra le due rimaste. Quanto guadagni in media?',
     ['+0,375 punti', '+0,5 punti', '0 punti', '+0,25 punti'],
     "Indovini una volta su 2: 1/2 × 1 − 1/2 × 0,25 = 0,5 − 0,125 = 0,375.", "Dimenticare la penalità e rispondere +0,5.")
voce('aba.reg.19', S, 3, R, "Su quale di queste aree NON ci sono domande nella prova, secondo la lezione 11?",
     ['Cultura generale e storia', 'Conoscenze matematiche', 'Ragionamento numerico', 'Ragionamento verbale'],
     "La lezione 11 divide la prova in tre aree: conoscenze matematiche, ragionamento numerico, ragionamento verbale. La cultura generale non è tra queste.",
     None)
voce('aba.reg.20', S, 3, R, 'Hai 10 domande davanti e 12 minuti rimasti. Qual è la scelta migliore?',
     ['Tenere un ritmo di poco più di un minuto a domanda, rispondendo dove escludi almeno un\'opzione', 'Fermarti sulla prima finché non la risolvi',
      'Lasciare tutto in bianco per non perdere punti', 'Rispondere a caso a tutte senza leggerle'],
     "12 minuti per 10 domande sono 72 secondi a domanda. Una domanda difficile non deve consumare il tempo delle altre; dove escludi almeno "
     "un'opzione, rispondere conviene.", None)

# ═════════ Pianeta 2 · Lettura strategica ═════════
S = 'aba-comprendere'
sat(S, 'Comprendere, non interpretare', 'aba-lettura', 12, 30, [
    ("Comprendere e interpretare",
     "Comprendere vuol dire ricostruire esattamente ciò che il brano dice. Interpretare vuol dire dargli un significato riempiendo i vuoti con ciò "
     "che sappiamo o pensiamo noi. Nel test si comprende sempre: la risposta si basa solo sul brano, anche quando sull'argomento sai di più."),
    ("Perché sbagliamo",
     "Leggendo in fretta il cervello vede ciò che si aspetta, non ciò che è scritto: in «Almeno una volta ci ci riuscirò» molti non notano il «ci» "
     "ripetuto. Allo stesso modo si perdono un «non», un «quasi», un numero. Il linguista Noam Chomsky distingue la struttura superficiale "
     "(quello che è scritto) da quella profonda (quello che l'autore aveva in mente): nel test conta la superficiale."),
    ("I quantificatori universali",
     "Tutti, nessuno, sempre, mai, tutto, niente, ogni volta, solo, unico, esclusivamente: esprimono un estremo (zero, sempre, uno solo). Un "
     "brano li garantisce di rado: un'opzione con un quantificatore universale va controllata parola per parola. Se la domanda chiede che cosa "
     "NON si deduce dal brano, spesso è proprio quella. È un segnale, non una regola: a volte il brano lo dice davvero."),
    ("Le parole che misurano",
     "«Alcuni» e «diversi» vogliono dire più di uno, non quanti; «la maggior parte» più della metà; «quasi tutti» lascia fuori qualcuno; "
     "«circa» non è un numero esatto; «più di 300» esclude 300. Confronta ogni parola dell'opzione con quella del brano."),
], "1. Leggi la domanda prima del brano, così sai che cosa cercare.\n2. Per ogni opzione ritrova la frase del brano che ne parla.\n"
   "3. Controlla le parole che misurano: tutti, nessuno, alcuni, quasi, circa, solo.\n4. Se per scegliere un'opzione devi aggiungere qualcosa "
   "che sai tu, scartala.", ['q.luiss.vf.03', 'q.luiss.vf.05', 'q.luiss.vf.07', 'q.luiss.vf.12', 'q.luiss.vf.18', 'q.luiss.vf.21', 'q.luiss.vf.22',
                              'q.luiss.br.05', 'q.luiss.br.06', 'q.luiss.br.14', 'q.luiss.br.16', 'q.luiss.br.30'])
vf('aba.comp.01', S, 1,
   "La demenza associata ad AIDS è caratterizzata da un impoverimento progressivo delle capacità cognitive, disfunzione motoria, anomalie del "
   "comportamento, che si possono presentare associate o in diverse combinazioni. L'esordio è in genere insidioso e i sintomi più frequentemente "
   "riscontrati sono rallentamento psicomotorio, rallentamento nell'elaborazione delle informazioni, ridotta capacità mnemonica e difficoltà di apprendimento.",
   "Nei casi di demenza associata ad AIDS i sintomi riscontrati riguardano soltanto le capacità cognitive, ma non quelle motorie", 'F',
   "Passo 1: l'affermazione contiene «soltanto»: un'esclusione totale, da controllare.\nPasso 2: cerca nel brano se si parla di sintomi motori: "
   "«disfunzione motoria» e «rallentamento psicomotorio».\nPasso 3: il brano dice il contrario dell'affermazione, non tace: la risposta è falsa, "
   "non «non ricavabile».", "Rispondere «non ricavabile»: il brano non tace, dice il contrario.",
   concetto="Un'affermazione con «soltanto», «tutti», «mai» va controllata parola per parola: basta un caso contrario nel brano per renderla falsa.",
   fonte='lezione', origine='Lezione 12, slide 15–16')

S = 'aba-vf'
sat(S, 'Vero, falso o non deducibile', 'aba-lettura', 12, 35, [
    ("Il formato «testo breve»",
     "Un brano breve e, alla fine, un'affermazione. Solo tre risposte possibili, sempre nello stesso ordine: vera, falsa, non ricavabile dal testo."),
    ("Le tre risposte",
     "Vera: il brano lo dice o lo si deduce con certezza, anche con parole diverse. Falsa: il brano dice il contrario, o il contrario si deduce. "
     "Non ricavabile: il brano non dà abbastanza informazioni per decidere. «Falsa» richiede una frase del brano che dica il contrario: se non la "
     "trovi e ti stai basando su un'impressione, la risposta è «non ricavabile»."),
    ("Le regole della lezione",
     "Leggi con attenzione, seleziona le informazioni importanti, collega bene un'informazione all'altra. Non introdurre supposizioni infondate e "
     "non farti condizionare da ciò che pensi tu: se il brano non lo dice, per te non esiste."),
], "1. Leggi prima l'affermazione, poi il brano.\n2. Ritrova la frase, o le frasi, che ne parlano.\n3. Lo dice o si deduce con certezza: vera. "
   "Dice il contrario: falsa. Per decidere dovresti aggiungere qualcosa: non ricavabile.\n4. Non usare ciò che sai già sull'argomento.",
   ['q.luiss.vf.01', 'q.luiss.vf.02', 'q.luiss.vf.04', 'q.luiss.vf.09', 'q.luiss.vf.10', 'q.luiss.vf.11', 'q.luiss.vf.13', 'q.luiss.vf.15',
    'q.luiss.vf.16', 'q.luiss.vf.17', 'q.luiss.vf.19', 'q.luiss.vf.20', 'q.luiss.vf.23', 'q.luiss.vf.24', 'q.luiss.vf.25', 'q.luiss.vf.26',
    'q.luiss.vf.28', 'q.luiss.vf.29', 'q.luiss.vf.30'])
vf('aba.vf.01', S, 1,
   "L'avocado è un frutto dalle molteplici proprietà, ma la sua principale caratteristica nutrizionale è la sua ricchezza di grassi, specialmente "
   "insaturi e Omega-3. Infatti, l'elemento più rilevante per la salute di chi include l'avocado nella sua alimentazione è l'apporto di acido "
   "grasso linolenico e Omega-3, grassi \"buoni\" capaci di stimolare la produzione di colesterolo buono (HDL) e frenare il deposito di quello cattivo (LDL).",
   "L'avocado è un frutto ricco di grassi buoni, che stimolano la produzione di colesterolo HDL", 'V',
   "Passo 1: l'affermazione dice due cose: (a) l'avocado è ricco di grassi buoni; (b) questi grassi stimolano il colesterolo HDL.\nPasso 2: (a) il "
   "brano parla di «ricchezza di grassi» e li chiama «grassi \"buoni\"».\nPasso 3: (b) il brano dice che sono «capaci di stimolare la produzione di "
   "colesterolo buono (HDL)».\nPasso 4: tutte e due le parti sono nel brano: vera.",
   "Cercare un tranello in un'affermazione che il brano conferma parola per parola.",
   concetto="Un'affermazione con più parti è vera solo se il brano le conferma tutte: controllale una per una.", fonte='lezione',
   origine='Lezione 12, slide 17–18')
voce('aba.vf.02', S, 1, 'Quale affermazione è corretta',
     "Sul versante economico ci sono ugualmente chiari indizi di veloci mutamenti, uno dei quali è connesso con la ristrutturazione delle aziende, "
     "un tempo di media durata, ora frequente, anche per fronteggiare la concorrenza internazionale.\nDalla lettura del brano emerge che:",
     ["la concorrenza internazionale ha un peso nella necessità per le aziende di ristrutturazioni più frequenti rispetto al passato",
      "le piccole imprese del nostro Paese non hanno problemi di ristrutturazione", "i nostri prodotti sono competitivi soprattutto all'estero"],
     "Passo 1: per ogni opzione cerca la frase del brano che ne parla.\nPasso 2: le piccole imprese non sono nominate: scartata.\nPasso 3: la "
     "competitività dei prodotti all'estero non è nominata: scartata.\nPasso 4: il brano dice che le ristrutturazioni, «un tempo di media durata, "
     "ora frequente», servono «anche per fronteggiare la concorrenza internazionale»: è la parafrasi dell'opzione giusta.",
     "Scegliere un'opzione vera nella realtà ma che il brano non dice.",
     concetto="Quando le opzioni sono frasi, quella giusta è la parafrasi di ciò che il brano dice; le altre parlano di cose che il brano non nomina.",
     fonte='lezione', origine='Lezione 12, slide 19–20')

S = 'aba-tema'
sat(S, "Tema centrale e scopo dell'autore", 'aba-lettura', 12, 25, [
    ("Che cosa chiede la domanda",
     "L'argomento di cui parla tutto il brano, o lo scopo dell'autore: informare, descrivere, spiegare, convincere. Non un dettaglio."),
    ("Dove cercarlo",
     "Spesso nella prima o nell'ultima frase, dove l'autore riassume. Poi controlla: ogni frase del brano ci sta dentro? Un dettaglio vero ma "
     "parziale è troppo stretto; un argomento che il brano non tratta è troppo largo."),
    ("Informare o convincere",
     "Un testo informativo riporta dati e fatti con un tono neutro. Un testo persuasivo si rivolge al lettore, giudica, consiglia, usa «bisogna», "
     "«è ora di». Un brano pieno di numeri, senza inviti, informa."),
], "1. Leggi la prima e l'ultima frase.\n2. Dai un nome all'argomento in poche parole.\n3. Scarta le opzioni troppo strette (un dettaglio) e quelle "
   "troppo larghe o fuori tema.\n4. Controlla il tono: informa o vuole convincere?", ['q.luiss.br.04', 'q.luiss.br.17', 'q.luiss.br.21'])
voce('aba.tema.01', S, 1, 'Tema centrale e titolo',
     "Berlino e Londra sono le regine del car sharing a livello europeo, mentre Milano che è partita in ritardo sta recuperando posizioni. Questi sono "
     "i principali risultati che si ricavano da una ricerca curata da AlixPartners e presentata nei giorni scorsi a Milano nell'ambito di \"Missione "
     "Mobilità\", evento organizzato da Amoer (Associazione per una mobilità equa e responsabile). Secondo l'indagine, il numero degli utenti e la flotta "
     "dei veicoli in car sharing in Europa sono destinati a crescere in modo significativo nei prossimi anni. Attualmente il primato continentale "
     "dell'auto in condivisione spetta alla Germania, con 37 città servite, una crescita del 37% dal 2012 a oggi, quasi 800mila utenti e oltre 13mila "
     "veicoli sul territorio. Tra le capitali europee domina Berlino (2300 vetture e 207mila utenti), seguita da Londra (2250 veicoli e 120mila utenti) "
     "e Parigi (2000 veicoli e 105mila utenti), mentre Roma è ancora in fase di start up (120 veicoli e 2500 utenti). A livello italiano il primato "
     "spetta a Milano che a fine 2013 poteva contare su una flotta di oltre 1500 vetture e oltre 90mila utenti. Una leadership guadagnata rapidamente "
     "nella seconda metà del 2013 e destinata a rafforzarsi ulteriormente nei mesi a venire. Dalla ricerca emerge come la diffusione della formula "
     "dell'auto condivisa sia effetto di diversi fattori, tra cui la crescente urbanizzazione, la congestione delle città, l'aumento continuo del costo "
     "del carburante, delle spese di gestione della vettura e della vita. Un capitolo dello studio è dedicato alle nuove generazioni: la minore "
     "disponibilità di reddito le rende più sensibili ai costi di gestione e al solo utilizzo dell'auto senza acquistarla.\nQual è la tematica principale del brano?",
     ["Illustrare una classifica delle città in cui il car sharing è presente in misura maggiore", "Spiegare nel dettaglio il servizio del car sharing",
      "Incentivare l'utilizzo dei mezzi pubblici", "Convincere i cittadini a usufruire del servizio del car sharing"],
     "Passo 1: prima frase: «Berlino e Londra sono le regine del car sharing… Milano sta recuperando»: un confronto tra città.\nPasso 2: il corpo del "
     "brano mette in fila Paesi e città con vetture e utenti: è una classifica.\nPasso 3: non spiega come funziona il servizio (scarta la seconda), non "
     "nomina i mezzi pubblici (scarta la terza), non si rivolge al lettore per convincerlo: il tono è descrittivo (scarta la quarta).",
     "Farsi distrarre dai numeri o scegliere un'opzione «vicina» all'argomento ma diversa nello scopo.",
     concetto="Tema centrale: l'argomento di tutto il brano. Un brano pieno di dati comparativi, senza inviti al lettore, informa e confronta.",
     fonte='lezione', origine='Lezione 12, slide 22–23')
T = 'Tema centrale e titolo'
voce('aba.tema.02', S, 2, T,
     "Negli ultimi cinque anni il comune di Sorvalle ha piantato più di duemila alberi lungo i viali e nei cortili delle scuole. Le misure prese "
     "d'estate mostrano che nelle strade alberate la temperatura dell'asfalto è di alcuni gradi più bassa che in quelle senza alberi. I tecnici del "
     "comune stanno ora studiando quali specie resistono meglio alla siccità, perché un quarto delle piante giovani non ha superato le estati più calde.\n"
     "Qual è il tema centrale del brano?",
     ["Gli alberi piantati a Sorvalle: i loro effetti sulla temperatura e le difficoltà nel farli crescere",
      "La siccità delle estati più calde", "Le specie di alberi più resistenti alla siccità",
      "I vantaggi del verde pubblico in tutte le città italiane"],
     "Il brano parla degli alberi piantati a Sorvalle: quanti sono, che effetto hanno (asfalto più fresco), che problema c'è (un quarto non sopravvive). "
     "La siccità e le specie resistenti sono dettagli (troppo stretti); «tutte le città italiane» va oltre il brano (troppo largo).",
     "Scegliere l'ultima informazione del brano come se fosse il tema.")
voce('aba.tema.03', S, 2, T,
     "Chi pensa che leggere sullo schermo sia uguale a leggere sulla carta dovrebbe ricredersi. Diversi studi indicano che, sui testi lunghi, chi legge "
     "su carta ricorda meglio l'ordine degli argomenti. È ora che le scuole smettano di sostituire i libri con i tablet e ritrovino il coraggio della carta.\n"
     "Qual è lo scopo principale dell'autore?",
     ["Convincere le scuole a non sostituire i libri di carta con i tablet", "Descrivere in modo neutrale i risultati di alcuni studi sulla lettura",
      "Spiegare come funzionano i tablet usati nelle scuole", "Raccontare la storia del libro di carta"],
     "Il brano usa dati («diversi studi indicano») per sostenere una tesi e chiude con un invito: «È ora che le scuole smettano…». Il tono è persuasivo, "
     "non neutrale: lo scopo è convincere.", "Fermarsi al dato degli studi e scegliere «descrivere in modo neutrale».")
voce('aba.tema.04', S, 2, T,
     "Il fiume Lenta attraversa tre province e per secoli ha mosso mulini e segherie. Nel Novecento, con la costruzione di due dighe, la sua portata "
     "si è ridotta e molti mulini sono stati abbandonati. Oggi alcuni sono stati restaurati e ospitano un museo e una scuola di cucina; un percorso "
     "ciclabile lungo l'argine li collega tutti.\nQuale titolo riassume meglio il brano?",
     ["I mulini del fiume Lenta, dal lavoro all'abbandono alla nuova vita", "Le dighe del Novecento", "Una pista ciclabile lungo il fiume",
      "Come si costruisce un mulino ad acqua"],
     "Il brano segue i mulini nel tempo: lavoro, abbandono dopo le dighe, restauro. Le dighe e la pista sono parti della storia; la costruzione dei "
     "mulini non è trattata.", "Scegliere un titolo che riprende un solo dettaglio.")
voce('aba.tema.05', S, 2, T,
     "Nel 2025 il servizio di biblioteca mobile di Valcreta ha percorso 12.000 chilometri e raggiunto 40 frazioni di montagna. I prestiti sono stati "
     "8.300, un terzo dei quali a ragazzi sotto i 14 anni. Il furgone si ferma in ogni frazione due volte al mese.\nCon quale scopo è scritto il brano?",
     ["Informare sui risultati del servizio di biblioteca mobile", "Convincere i lettori a usare la biblioteca mobile",
      "Criticare il comune per i pochi passaggi del furgone", "Spiegare perché i ragazzi leggono poco"],
     "Il brano riporta solo dati (chilometri, frazioni, prestiti, frequenza) senza giudizi né inviti: informa.",
     "Attribuire al brano un'intenzione (convincere, criticare) che le parole non mostrano.")
voce('aba.tema.06', S, 3, T,
     "A Pontecorvo, dopo la chiusura della scuola elementare del centro, i bambini vanno a scuola in pullman nel paese vicino. Alcuni genitori hanno "
     "creato un'associazione per riaprire un servizio di doposcuola nei locali della vecchia scuola; il comune ha concesso gli spazi, ma chiede che "
     "l'associazione paghi riscaldamento e pulizie.\nQual è il tema centrale del brano?",
     ["Il tentativo dei genitori di riaprire un doposcuola nella vecchia scuola di Pontecorvo", "Il trasporto in pullman dei bambini di Pontecorvo",
      "Il costo del riscaldamento delle scuole", "La chiusura delle scuole nei piccoli paesi italiani"],
     "La chiusura e il pullman sono l'antefatto; il cuore del brano è l'iniziativa dei genitori e la risposta del comune. Il costo del riscaldamento è "
     "un dettaglio, le scuole italiane in generale vanno oltre il brano.", "Scegliere l'antefatto come tema.")
voce('aba.tema.07', S, 3, T,
     "Ogni anno migliaia di rondini tornano a nidificare sotto i portici di Ferralba. I nidi però sporcano facciate e marciapiedi, e alcuni "
     "commercianti li hanno rimossi. La legge protegge i nidi occupati; il comune ha proposto di installare sotto i portici delle mensole che "
     "raccolgono lo sporco senza toccare i nidi.\nQuale titolo riassume meglio il brano?",
     ["Rondini e portici a Ferralba: un problema e una proposta", "Le rondini migrano ogni anno", "Commercianti contro la legge",
      "Come si costruisce un nido di rondine"],
     "Il brano presenta un conflitto (nidi e sporcizia) e una soluzione (le mensole). Le altre opzioni prendono un solo aspetto o parlano d'altro.", None)
voce('aba.tema.08', S, 3, T,
     "Nel quartiere Borgo Nuovo il mercato coperto, chiuso da dieci anni, riaprirà a marzo dopo i lavori di restauro. Al piano terra torneranno i banchi "
     "di frutta, pesce e formaggi; al primo piano ci saranno una sala per i corsi di cucina e una biblioteca per ragazzi. Il comune ha scelto i "
     "commercianti con un bando che dava punti a chi vende prodotti della zona.\nCon quale scopo è scritto il brano?",
     ["Informare sulla riapertura del mercato coperto e su che cosa conterrà", "Convincere i commercianti a partecipare al bando",
      "Criticare il comune per i dieci anni di chiusura", "Spiegare come si restaura un edificio storico"],
     "Il brano dà notizie (quando riapre, che cosa ci sarà, come sono stati scelti i commercianti) senza giudizi né inviti: informa. I dieci anni di "
     "chiusura sono detti, non criticati.", "Leggere una critica nei «dieci anni» che il brano riporta solo come fatto.")

S = 'aba-cancellazioni'
sat(S, 'Cancellazioni e distorsioni', 'aba-lettura', 13, 35, [
    ("Le cancellazioni: che cosa manca",
     "Nel linguaggio di tutti i giorni si lasciano fuori dei pezzi. Quattro tipi: nomi non specificati («è risaputo che», «la gente dice»: chi?); "
     "verbi non specificati («deve migliorare»: come?); paragoni e giudizi senza termine («serve una comprensione migliore»: migliore di che cosa?); "
     "astrazioni (libertà, successo, qualità: per ognuno vogliono dire una cosa diversa). Un'opzione che riempie il pezzo mancante dice più del brano."),
    ("Le distorsioni: collegamenti forzati",
     "Causa ed effetto: il brano dice che due cose vanno insieme o una viene dopo l'altra, non che una provochi l'altra. «Da quando», «dopo», "
     "«chi fa A fa anche B» non sono «grazie a» o «a causa di». Equivalenza complessa: «leggere vuol dire capire», «volere è potere» mettono un uguale "
     "tra due idee diverse: chiediti in che modo esatto A equivale a B."),
    ("Opinione o fatto",
     "Se il brano riporta un giudizio di qualcuno («il comune considera il servizio un successo»), è un'opinione riferita, non un fatto stabilito dal brano."),
], "1. Nell'opzione cerca le parole di causa: perché, grazie a, provoca, dimostra.\n2. Torna al brano: dice la causa o solo che le cose vanno insieme?\n"
   "3. Cerca i pezzi mancanti: chi lo dice, rispetto a che cosa, in che modo.\n4. Un'opinione riferita non è un fatto.",
   ['q.luiss.vf.06', 'q.luiss.vf.08', 'q.luiss.vf.14', 'q.luiss.br.02', 'q.luiss.br.15', 'q.luiss.br.22', 'q.luiss.br.24'])
voce('aba.canc.01', S, 1, 'Quale affermazione NON è corretta',
     "«Oggi […] si tende a rifugiarsi nel passato […] In musica, come in architettura, la creatività è diventata soprattutto una questione di "
     "materiali […] E non a caso la tecnologia […] attrae i musicisti pop, non condizionati dal passato […] Nel territorio classico invece, "
     "l'eredità è pesante da portare […] La pigrizia e il conservatorismo sono la morte della cultura.» (P. Boulez)\n"
     "Individuate la sola affermazione in polemica con quanto Boulez dice:",
     ["Le nuove tecnologie hanno tolto spazio, o addirittura soffocato, la creatività artistica",
      "L'eredità del passato può indurre a uno sterile conservatorismo", "Il ripiegare sul passato è una moda che nasce dalla paura del futuro",
      "I musicisti pop non hanno remore verso le nuove tecnologie", "Le copie dei modelli tradizionali non è detto che siano una difesa accettabile"],
     "Passo 1: cerca le opzioni con parole di possibilità: «può indurre», «non è detto che»: aprono una possibilità, come fa il testo. Coerenti.\n"
     "Passo 2: i musicisti pop «non condizionati dal passato» e attratti dalla tecnologia: l'opzione sui pop è confermata.\nPasso 3: la fuga nel "
     "passato è ciò che il testo critica: l'opzione sulla moda del passato va nella stessa direzione.\nPasso 4: resta «le tecnologie hanno soffocato "
     "la creatività»: un legame di causa ed effetto netto e negativo che il testo non sostiene; anzi, presenta la tecnologia come un'attrazione per "
     "chi non è frenato dal passato. È quella in polemica.",
     "Confondere un'affermazione in tema con una affermazione sostenuta dal testo.",
     concetto="Distorsione causa-effetto: un'opzione che dice «A ha provocato B» in modo netto, quando il testo non lo dice, è la più lontana dal testo.",
     fonte='lezione', origine="Lezione 13, slide 9")
C = 'Cancellazioni e distorsioni'
vf('aba.canc.02', S, 2,
   "Negli ultimi due anni la libreria Il Ponte ha organizzato un incontro con un autore ogni mese. Nello stesso periodo le vendite di libri per "
   "ragazzi sono cresciute del 20%.",
   "Le vendite di libri per ragazzi sono cresciute grazie agli incontri con gli autori", 'N',
   "Il brano dice che le due cose sono successe nello stesso periodo, non che una abbia causato l'altra. Non si può dire che sia vera, né che sia falsa: "
   "non ricavabile.", "Leggere «nello stesso periodo» come «grazie a».")
vf('aba.canc.03', S, 2,
   "Secondo l'assessore, il nuovo piano del traffico ha reso il centro di Lauria più vivibile. Dall'entrata in vigore del piano, gli incidenti nelle "
   "strade del centro sono passati da 46 a 31 all'anno.",
   "Il brano stabilisce che il centro di Lauria è diventato più vivibile", 'N',
   "Che il centro sia «più vivibile» è il giudizio dell'assessore, riportato dal brano. L'unico fatto è il calo degli incidenti, che da solo non "
   "dice se il centro sia più vivibile (parola astratta, che ognuno riempie a modo suo).",
   "Prendere l'opinione riferita di una persona come un fatto stabilito dal brano.")
voce('aba.canc.04', S, 2, C,
     "«I ragazzi di oggi leggono meno.»\nChe cosa manca a questa frase per poterla verificare?",
     ["Il termine di paragone: meno di chi, o di quando", "Il verbo", "Il soggetto", "Niente: è una frase completa e verificabile"],
     "È un paragone senza termine: «meno» rispetto a che cosa? Ai ragazzi di vent'anni fa, agli adulti, all'anno scorso? Senza il termine la frase "
     "non si può confermare né smentire.", "Pensare che una frase grammaticalmente completa sia anche completa nel significato.")
voce('aba.canc.05', S, 2, C,
     "«È risaputo che il caffè fa male al cuore.»\nChe cosa rende debole questa frase come informazione?",
     ["Non dice chi lo sostiene né su quali prove", "Contiene un quantificatore universale", "È al tempo futuro", "Parla di salute"],
     "«È risaputo» è un nome non specificato: chi lo dice? Uno studio, un medico, il sentito dire? La frase presenta come certo ciò di cui non indica la fonte.",
     "Accettare «è risaputo» come una prova.")
vf('aba.canc.06', S, 3,
   "Nel quartiere San Rocco l'anno scorso è stato aperto un centro sportivo comunale. Quest'anno il numero di ragazzi iscritti a una società sportiva "
   "del quartiere è raddoppiato; secondo l'allenatore della squadra di pallavolo, molti di loro si sono avvicinati allo sport proprio grazie al centro.",
   "Il centro sportivo ha fatto raddoppiare gli iscritti alle società sportive del quartiere", 'N',
   "Il brano riporta il raddoppio e l'opinione dell'allenatore («molti… grazie al centro»), che comunque parla di «molti», non di tutti. Che il centro "
   "abbia causato il raddoppio non è stabilito.", "Trasformare l'opinione di una persona in una causa certa.")
voce('aba.canc.07', S, 3, C,
     "«Studiare la sera significa studiare male.»\nQuale tipo di trappola contiene questa frase?",
     ["Un'equivalenza complessa: presenta come uguali due cose diverse", "Una doppia negazione", "Un dettaglio numerico", "Un quantificatore universale esplicito"],
     "«Studiare la sera significa studiare male» mette un uguale tra due idee senza spiegare in che modo siano la stessa cosa: è un'equivalenza complessa.",
     None)
vf('aba.canc.08', S, 3,
   "Un'indagine su 2.000 adulti ha rilevato che chi pratica sport almeno due volte alla settimana dichiara più spesso di dormire bene. Gli autori "
   "ricordano che l'indagine non permette di stabilire se sia lo sport a migliorare il sonno o se chi dorme bene abbia più energia per fare sport.",
   "Secondo l'indagine, chi fa sport almeno due volte alla settimana dichiara più spesso di dormire bene", 'V',
   "Il legame osservato (sport e sonno vanno insieme) è scritto nel brano: l'affermazione lo riporta senza aggiungere una causa. Vera.",
   "Rispondere «non ricavabile» per la prudenza degli autori: la prudenza riguarda la causa, non il legame osservato.")
voce('aba.canc.09', S, 3, C,
     "In un brano si legge: «Il nuovo metodo di studio dà risultati migliori».\nQuale opzione ripete il brano senza aggiungere nulla?",
     ["Secondo il brano, il nuovo metodo dà risultati migliori", "Il nuovo metodo dà risultati migliori di tutti gli altri metodi",
      "Il nuovo metodo fa prendere voti più alti", "Il nuovo metodo è migliore del metodo tradizionale"],
     "Il brano non dice rispetto a che cosa i risultati siano migliori (paragone senza termine). Le altre opzioni riempiono il vuoto: «di tutti gli altri», "
     "«voti più alti», «del metodo tradizionale». Solo la prima resta dentro il brano.", "Completare il paragone con il termine che sembra più naturale.")

S = 'aba-modali'
sat(S, 'Possibile o certo: modali e doppie negazioni', 'aba-lettura', 13, 30, [
    ("Necessità e possibilità",
     "«Deve», «necessariamente», «sicuramente», «sempre» esprimono certezza; «può», «potrebbe», «forse», «è possibile» esprimono possibilità. "
     "Un'affermazione di certezza è molto più forte, e più facile da smentire, di una di possibilità. Un'opzione che trasforma un «potrebbe» del brano "
     "in un fatto è sbagliata; lo stesso vale per «stanno valutando» letto come «hanno deciso»."),
    ("La negazione della negazione",
     "Per negare qualcosa la mente deve prima pensarlo: per questo le doppie negazioni confondono. La regola è semplice: due negazioni sulla stessa "
     "idea fanno un'affermazione, come meno per meno fa più. «Non posso non ammetterlo» = «devo ammetterlo»."),
    ("Ma solo quanto il testo garantisce",
     "Il contrario di «mai» è «almeno una volta», non «sempre». Il contrario di «tutti» è «non tutti», cioè «almeno uno no», non «nessuno». "
     "«Non è escluso» vuol dire «è possibile», non «è certo». «Non negare» non vuol dire «confermare»."),
], "1. Scomponi la frase: trova l'idea centrale.\n2. Applica le negazioni una alla volta, dall'interno verso l'esterno.\n3. Controlla il modo: "
   "certezza o possibilità? La risposta deve avere lo stesso modo del testo.\n4. Non andare oltre: il contrario di «mai» è «almeno una volta».",
   ['q.luiss.br.07', 'q.luiss.br.08', 'q.luiss.br.10', 'q.luiss.br.18', 'q.luiss.br.19', 'q.luiss.br.20', 'q.luiss.br.26', 'q.luiss.br.27',
    'q.luiss.br.28', 'q.luiss.br.29', 'q.luiss.vf.27'])
voce('aba.mod.01', S, 1, 'Doppie negazioni',
     "«Interrogato dal magistrato, Marco negò fermamente di non aver rifiutato di affermare il vero.»\nQual è l'affermazione esatta?",
     ["Marco ha sostenuto di essersi rifiutato di dire il vero", "Marco ha detto la verità", "Marco ha affermato il falso",
      "Marco potrebbe non aver compreso bene il magistrato", "Nessuna delle precedenti"],
     "Passo 1: l'idea centrale è «rifiutare di affermare il vero».\nPasso 2: «non aver rifiutato» la nega una volta; «negò di non aver rifiutato» la "
     "nega una seconda volta: due negazioni sulla stessa idea si annullano.\nPasso 3: resta che Marco ha dichiarato di aver rifiutato di affermare il vero.\n"
     "Passo 4: rifiutarsi di dire il vero non è dire il falso (potrebbe non aver detto nulla): scarta «ha affermato il falso».",
     "Fermarsi alla prima negazione, o scambiare «rifiutare di dire il vero» con «dire il falso».",
     concetto="Due negazioni sulla stessa idea fanno un'affermazione: scomponi la frase e applicale una alla volta.", fonte='lezione',
     origine="Lezione 13, slide 12 (opzione giusta riscritta: la frase riporta ciò che Marco ha dichiarato)")
voce('aba.mod.02', S, 1, 'Doppie negazioni',
     "«Non c'è ragione di escludere la possibilità che Andrea potrebbe non aver affermato il falso.»\nEquivale a dire che:",
     ["È possibile che Andrea non abbia affermato il falso", "Andrea ha detto la verità", "Andrea ha mentito", "Andrea potrebbe aver mentito",
      "Andrea non è attendibile"],
     "Passo 1: «non c'è ragione di escludere la possibilità» = la possibilità resta aperta: è possibile.\nPasso 2: «potrebbe non aver affermato il falso»: "
     "di nuovo una possibilità.\nPasso 3: insieme: è possibile che Andrea non abbia affermato il falso. Il testo resta sulla possibilità: scarta le certezze "
     "(«ha detto la verità», «ha mentito»).\nPasso 4: «potrebbe aver mentito» dice un'altra possibilità, il contrario di quella del testo.",
     "Trasformare una possibilità in una certezza, o «non aver affermato il falso» in «aver detto il vero».",
     concetto="«Non escludere la possibilità» vuol dire «è possibile», non «è certo».", fonte='lezione',
     origine="Lezione 13, slide 13 (opzione giusta riscritta: nella slide era «potrebbe aver detto la verità», che va oltre il testo)")

S = 'aba-dettagli'
sat(S, 'Dettagli, implicazioni e fonte', 'aba-lettura', 13, 40, [
    ("Dettagli specifici",
     "Domande su un numero, un nome, una data, un luogo. Individua la parola chiave della domanda («prima del 2014», «estate») e leggi solo la parte "
     "del brano che la contiene. Le opzioni sbagliate sono spesso gli altri numeri del brano o numeri quasi uguali (10,2 invece di 10,4; orientale "
     "invece di occidentale)."),
    ("Implicazioni",
     "Che cosa si deduce con certezza, anche se non è scritto. Qui non cerchi una frase ma un ragionamento: se due frasi del brano insieme portano a "
     "una conclusione, quella conclusione vale come scritta. Nelle domande con «NON» scegli ciò che contraddice il brano o non ne segue."),
    ("Contesto e fonte",
     "Da quale tipo di testo viene il brano: rivista scientifica, giornale, manuale, blog? Guarda il lessico (termini tecnici, nomi di riviste e "
     "ricercatori) e lo stile, e procedi per esclusione."),
    ("Brani lunghi con più domande",
     "Leggi il brano una volta con attenzione, poi per ogni domanda torna solo alla parte che serve. Annota sul foglio a che cosa si riferisce ogni numero."),
], "1. Leggi la domanda e sottolinea la parola chiave.\n2. Cerca nel brano solo quella parola e leggi la frase intorno.\n3. Controlla la cifra o il "
   "nome esatto: i distrattori sono quasi uguali.\n4. Per la fonte procedi per esclusione guardando lessico e stile.",
   ['q.luiss.br.01', 'q.luiss.br.03', 'q.luiss.br.09', 'q.luiss.br.11', 'q.luiss.br.12', 'q.luiss.br.13', 'q.luiss.br.23', 'q.luiss.br.25'])
TRAD = ("Se aprire un sito su Internet permette di superare con facilità le distanze geografiche, rimane da affrontare il discorso relativo alle barriere "
        "linguistiche, più evidente quando le informazioni da veicolare sono complesse e l'inglese non è più sufficiente. Questa nuova esigenza dovrebbe "
        "far lievitare il mercato delle traduzioni di testi scritti dagli attuali 10,4 miliardi di dollari a circa 17,2 miliardi di dollari nel 2014. Oggi "
        "la maggior parte dei traduttori sono professionisti free-lance che offrono i loro servizi autonomamente a case editrici, aziende private e altri "
        "clienti. Una ditta informatica di Honolulu ha deciso di costituire un network di 6000 traduttori indipendenti, in grado di tradurre le pagine "
        "Internet in quasi 75 linguaggi. L'utilizzo da parte dell'UE di programmi in grado di tradurre documenti è passato da 2000 pagine nel 1988 a "
        "250.000 lo scorso anno. Nonostante questo sviluppo, però, le differenze fra USA e UE nella diffusione delle nuove tecnologie sono profonde. Un "
        "fattore importante rimane legato alla mentalità: nella maggior parte dei Paesi europei, utilizzare nuove tecnologie richiede sempre una "
        "riflessione maggiore, mentre negli USA l'attitudine al rischio è maggiore.")
voce('aba.det.01', S, 1, 'Dettagli del brano', TRAD + "\nIl mercato delle traduzioni dei testi scritti muoveva, prima del 2014, un giro d'affari di:",
     ["10,4 miliardi di dollari", "10,2 miliardi di dollari", "17,2 miliardi di dollari", "17,2 milioni di dollari"],
     "Passo 1: parola chiave della domanda: «prima del 2014».\nPasso 2: nel brano: «dagli attuali 10,4 miliardi di dollari a circa 17,2 miliardi… nel 2014». "
     "Prima del 2014 = gli «attuali» 10,4 miliardi.\nPasso 3: 17,2 miliardi è la previsione per il 2014; 10,2 e «milioni» sono distrattori quasi uguali.",
     "Leggere in fretta la cifra (10,2) o l'unità (milioni).", concetto="Dettagli: parti dalla parola chiave della domanda e leggi solo la frase che la contiene.",
     fonte='lezione', origine='Lezione 13, slide 16')
voce('aba.det.02', S, 1, 'Quale affermazione NON è corretta',
     "Il turismo, la più grande industria globale, può rivelarsi un grande consumatore delle risorse naturali della Terra […]. Ma può anche trasformarsi "
     "in un prezioso alleato per l'effettiva conservazione degli ecosistemi. […] Dagli anni '90 il WWF promuove il concetto della responsabilità e "
     "sostenibilità del turismo. […] nel 2002 l'Associazione ha prodotto la Carta di qualità del turismo responsabile. Insieme al sano divertimento, la "
     "vacanza con il WWF è anche un'occasione di crescita personale e di sensibilizzazione nei confronti della natura e dell'ambiente. I ragazzi vengono "
     "infatti a contatto con temi quali la sostenibilità, il valore e la tutela della biodiversità e del paesaggio, l'alimentazione naturale e a km 0. "
     "Uno dei principi cardine del turismo responsabile è il coinvolgimento delle comunità locali […].\nQuale tra questi valori NON avrebbe potuto "
     "essere alla base della Carta di qualità del turismo responsabile?",
     ["Poca attenzione alla raccolta differenziata dei rifiuti", "Sensibilizzazione nei confronti degli animali", "Sano divertimento", "Tutela del paesaggio"],
     "Passo 1: la domanda chiede ciò che è incompatibile con il brano (implicazione), non una frase da ritrovare.\nPasso 2: sano divertimento e tutela del "
     "paesaggio sono nominati; la sensibilizzazione verso la natura comprende quella verso gli animali.\nPasso 3: la poca attenzione ai rifiuti va contro "
     "un testo tutto centrato su sostenibilità e tutela dell'ambiente: non avrebbe potuto esserne alla base.",
     "Scegliere «animali» perché la parola non compare nel brano: la domanda chiede ciò che è incompatibile, non ciò che manca.",
     concetto="Implicazioni: si chiede che cosa segue (o che cosa è incompatibile) con il senso del brano, non una frase scritta.", fonte='lezione',
     origine='Lezione 13, slide 18')
voce('aba.det.03', S, 1, 'Contesto e fonte',
     "L'essere umano sarebbe in grado di distinguere tra persone che ridono in modo sincero da coloro che fingono: già alla fine del XIX secolo la "
     "neurologia aveva identificato i muscoli facciali che caratterizzano il cosiddetto «sorriso autentico» […]. Secondo un nuovo studio dell'Università "
     "di Londra, le persone sarebbero in grado di distinguere risate sincere da risate finte anche a partire dalla voce […]. I ricercatori hanno "
     "scoperto che il cervello dell'ascoltatore presenta risposte chiaramente differenti nel caso in cui si trovi ad ascoltare una risata falsa: "
     "maggiori attivazioni sono state riscontrate a carico della corteccia prefrontale […].\nQuale tra le seguenti potrebbe essere la fonte da cui è stato tratto il brano?",
     ["Un articolo di neuropsichiatria", "Un manuale di primo soccorso", "Un blog che tratta di tecnologia", "Una lezione universitaria di cardiologia"],
     "Passo 1: procedi per esclusione. Primo soccorso: non si parla di emergenze. Tecnologia: nessun riferimento. Cardiologia: si parla di cervello, non "
     "di cuore.\nPasso 2: il lessico («neurologia», «corteccia prefrontale», «studio dell'Università») indica un articolo scientifico sul cervello e sul "
     "comportamento: neuropsichiatria.", "Fermarsi a una parola («muscoli») e pensare a un altro campo medico.",
     concetto="Fonte: guarda lessico e stile e procedi per esclusione.", fonte='lezione', origine='Lezione 13, slide 20')
SCIMP = ("Gli scimpanzé ci tengono a farsi delle buone dormite. Così scelgono accuratamente gli alberi in grado di fornire il legno più stabile e comodo e "
         "con i rami si costruiscono un nido che è un vero e proprio letto: una sorta di piattaforma a mezz'aria su cui passano le loro sei-nove ore di sonno "
         "per notte. È il risultato di uno studio pubblicato sulla rivista Plos One. Secondo il ricercatore David Samson, che ha diretto la ricerca, la "
         "capacità di raggiungere un sonno di alta qualità potrebbe aver avuto un ruolo nell'evoluzione degli esseri umani moderni. Samson e i suoi colleghi "
         "hanno misurato la rigidità e la resistenza alla flessione del legno di sette specie arboree comunemente usate dagli scimpanzé della riserva di "
         "Toro-Semiki, nell'Uganda occidentale. Per ciascuna specie hanno tenuto conto anche della superficie delle foglie e della struttura dell'albero. Il "
         "risultato è stato sorprendente: su 1844 nidi di scimpanzé esaminati, il 73,6 per cento era costruito con il legno particolarmente resistente "
         "dell'albero di Cynometra Alexandri, Omuhimbi in lingua locale, anche se è un albero relativamente raro. Gli scimpanzé della riserva dormono sugli "
         "alberi soprattutto per sfuggire ai predatori notturni come leopardi e leoni. I loro giacigli devono essere resistenti, per evitare che gli animali "
         "cadano al suolo mentre dormono. L'albero Omuhimbi, spiega Samson, ha il legno più forte tra le sette specie esaminate e, inoltre, la distanza tra i "
         "germogli è tale da rendere facile intrecciarli, un'altra accortezza che gli scimpanzé adottano per rendere più solido e comodo il letto. La ricerca "
         "di Samson ha anche un altro obiettivo: indagare qual è stato il ruolo del sonno nell'evoluzione umana. Ricerche condotte sia sugli uomini che sugli "
         "oranghi mostrano che una migliore qualità del sonno, con periodi più lunghi di sonno REM, ha effetti positivi sulla memoria e sulle capacità "
         "cognitive. È possibile dunque che, negli antichi primati da cui discendiamo, il miglioramento del sonno abbia contribuito allo sviluppo di un "
         "cervello più grande e complesso.")
O = 'Lezione 13, mini-simulazione 1, domanda {} (slide {})'
voce('aba.det.04', S, 1, 'Quale affermazione NON è corretta', SCIMP + "\nIn base alle informazioni contenute nel brano quale tra le seguenti affermazioni è falsa?",
     ["Omuhimbi è un albero molto raro in Uganda orientale", "Gli scimpanzé dormono dalle sei alle nove ore a notte",
      "Nella ricerca di Samson e colleghi sono state esaminate sette specie arboree", "Gli scimpanzé dormono sugli alberi per difendersi dai predatori notturni"],
     "Passo 1: controlla ogni opzione con il brano. Sei-nove ore: scritto. Sette specie: scritto. Predatori notturni: scritto.\nPasso 2: il brano parla "
     "di «Uganda occidentale» e di albero «relativamente raro», non «molto raro in Uganda orientale»: falsa.", "Non notare il punto cardinale invertito.",
     fonte='lezione', origine=O.format(1, 22))
voce('aba.det.05', S, 1, 'Contesto e fonte', SCIMP + "\nI contenuti e lo stile lasciano ipotizzare che il brano sia tratto da:",
     ["una rivista di scienze", "una rivista di ingegneria", "un libro di geografia", "la cronaca di un giornale"],
     "Uno studio pubblicato su una rivista scientifica, un ricercatore che lo guida, misure e percentuali: una rivista di scienze. Il legno è misurato, "
     "ma l'argomento è il comportamento degli scimpanzé, non l'ingegneria.", None, fonte='lezione', origine=O.format(2, 23))
voce('aba.det.06', S, 1, 'Dettagli del brano', SCIMP + "\nA quale delle seguenti domande il brano NON dà una risposta?",
     ["Quali sono i nomi di tutti i ricercatori che hanno preso parte allo studio?", "Su quale rivista è stata pubblicata la ricerca?",
      "Qual è stato l'obiettivo della ricerca?", "In quale area geografica è stata condotta la ricerca?"],
     "Per esclusione: rivista (Plos One), obiettivo (il ruolo del sonno nell'evoluzione), area (Uganda occidentale) sono nel brano. I ricercatori: è "
     "nominato solo Samson, «e i suoi colleghi» senza nomi.", "Non notare «tutti» nella domanda.", fonte='lezione', origine=O.format(3, 24))
voce('aba.det.07', S, 1, 'Dettagli del brano',
     SCIMP + "\nQuale tra questi NON viene indicato dall'autore come un possibile motivo alla base della scelta del Cynometra Alexandri come legno per i giacigli?",
     ["È un legno flessibile", "Ha germogli facili da intrecciare", "È il legno più forte tra le specie esaminate", "Nessuna di queste risposte è esatta"],
     "Passo 1: germogli facili da intrecciare: scritto. Legno più forte: scritto.\nPasso 2: «flessibile» non è mai detto: il brano parla di legno resistente e forte.",
     "Pensare che «resistente alla flessione» voglia dire «flessibile»: è il contrario.", fonte='lezione',
     origine=O.format(4, 25) + " (terza opzione riscritta: nella slide era «È un legno morbido», anche questa non indicata dal brano, e la domanda aveva due risposte giuste)")
voce('aba.det.08', S, 1, 'Tema centrale e titolo', SCIMP + "\nQuale tra le seguenti alternative coglie al meglio il senso complessivo del brano e si presta a farne da titolo?",
     ["Gli scimpanzé e la scelta del letto", "Scimpanzé: dormono quanto i ghiri?", "Gli scimpanzé di Toro-Semiki preferiscono dormire sul terreno",
      "Ultima ricerca di Samson: un buco nell'acqua"],
     "La prima coglie l'insieme (come e perché scelgono il legno del nido). La seconda è scherzosa e imprecisa, la terza contraddice il brano (dormono sugli "
     "alberi), la quarta giudica inutile una ricerca che il brano presenta come riuscita.", None, fonte='lezione', origine=O.format(5, 26))
DIETA = ("Più omega-3 e meno grassi saturi mantengono il cervello giovane. La dieta mediterranea aiuta a proteggere la memoria e le capacità di ragionamento, "
         "ma solo in chi non soffre di diabete di tipo 2. A svelarlo è un'analisi dell'Università dell'Alabama di Birmingham (Stati Uniti) basata sui dati "
         "raccolti durante lo studio REGARDS che tra il 2003 e il 2007 ha reclutato più di 30mila individui sopra i 45 anni, il cui stato di salute è stato "
         "monitorato da allora fino ad oggi. Secondo quanto riportato sulle pagine di Neurology, la rivista dell'American Academy of Neurology, i risultati "
         "(ottenuti combinando le informazioni sull'alimentazione seguita da più di 17mila di questi individui) hanno dimostrato che fra le persone in buono "
         "stato di salute che seguono più scrupolosamente i principi di una sana dieta mediterranea la probabilità di sviluppare problemi di memoria e di "
         "ragionamento è ridotta del 19%. In particolare, sono stati considerati più fedeli ai principi della dieta mediterranea i partecipanti con "
         "un'alimentazione ricca di cibi contenenti omega-3 (gli acidi grassi \"amici\" della salute), carni bianche, verdure, e povera di grassi saturi, "
         "carne rossa e latticini. \"Dato che non esistono trattamenti definitivi per la maggior parte delle malattie che portano a una riduzione delle "
         "capacità cognitive, sono molto importanti le attività modificabili, come la dieta, che possono ritardare la comparsa dei sintomi della demenza\", "
         "sottolinea il neurologo Georgios Tsivgoulis, primo autore dell'analisi, aggiungendo che \"l'alimentazione è un'importante attività modificabile che "
         "potrebbe aiutare a conservare le funzioni cognitive in età avanzata. Tuttavia, è solo una delle diverse attività importanti nello stile di vita che "
         "potrebbero giocare un ruolo nel funzionamento mentale in età avanzata. Per la prevenzione di diabete e ipertensione sono infatti importanti anche "
         "l'esercizio fisico, evitare l'obesità, non fumare e assumere medicinali\".")
O = 'Lezione 13, mini-simulazione 2, domanda {} (slide {})'
voce('aba.det.09', S, 1, 'Quale affermazione NON è corretta', DIETA + "\nIn base alle informazioni contenute nel brano quale tra le seguenti affermazioni è falsa?",
     ["Nel 2008 sono stati reclutati numerosi soggetti per la ricerca condotta dall'Università dell'Alabama",
      "Un'alimentazione sana implica mangiare poca carne rossa",
      "Seguire la dieta mediterranea può ridurre del 19% la probabilità di sviluppare problemi di memoria e di ragionamento",
      "Secondo il neurologo Georgios Tsivgoulis l'alimentazione riveste un ruolo importante nella conservazione delle funzioni cognitive in età avanzata"],
     "Lo studio ha reclutato i partecipanti «tra il 2003 e il 2007», non nel 2008: è la data alterata. Le altre tre sono nel brano.",
     "Non controllare le date.", fonte='lezione', origine=O.format(6, 28))
voce('aba.det.10', S, 1, 'Contesto e fonte', DIETA + "\nI contenuti e lo stile lasciano ipotizzare che il brano sia tratto da:",
     ["una rivista sulla salute", "una rivista economica", "una pubblicità sulle carni rosse", "una rivista di marketing"],
     "Lessico medico, una rivista di neurologia citata, un neurologo intervistato: una rivista sulla salute. Una pubblicità delle carni rosse non direbbe di mangiarne poca.",
     None, fonte='lezione', origine=O.format(7, 29))
voce('aba.det.11', S, 1, 'Tema centrale e titolo', DIETA + "\nQual è il contenuto principale del brano?",
     ["Dimostrare i risultati di ricerche focalizzate sulla correlazione tra la dieta mediterranea e le capacità cognitive",
      "Illustrare tutte le teorie più importanti del neurologo Georgios Tsivgoulis", "Presentare punto per punto tutti gli alimenti presenti nella dieta mediterranea",
      "Dimostrare la correlazione che sussiste tra soggetti che seguono la dieta mediterranea e l'assenza di insonnia"],
     "Le prime due sbagliate hanno «tutte», «tutti»: il brano non è così completo. L'insonnia non è mai nominata. Il brano riporta i risultati di uno "
     "studio su dieta mediterranea e memoria e ragionamento.", "Farsi attirare da opzioni con «tutte» e «tutti».", fonte='lezione', origine=O.format(8, 30))
voce('aba.det.12', S, 1, 'Tema centrale e titolo', DIETA + "\nQuale tra le seguenti coglie al meglio il senso complessivo del brano e si presta a fare da titolo?",
     ["Per proteggere la memoria è meglio scegliere la dieta mediterranea", "Neurologia: intervista a Georgios Tsivgoulis",
      "Fare esercizio fisico è l'unico modo per mantenere il cervello giovane", "Più grassi saturi, meno problemi di memoria"],
     "L'ultima dice il contrario del brano (meno grassi saturi). «L'unico modo» è un quantificatore che il brano smentisce (la dieta è «una delle» attività). "
     "Il brano non è un'intervista. Resta la prima.", None, fonte='lezione', origine=O.format(9, 31))
voce('aba.det.13', S, 1, 'Dettagli del brano', DIETA + "\nSecondo quanto riportato nel brano, tutte le seguenti sono componenti di uno stile di vita sano, tranne una. Quale?",
     ["Evitare di mangiare verdure", "Non fumare", "Praticare sport", "Mangiare cibi ricchi di omega-3"],
     "Il brano mette le verdure tra i cibi della dieta mediterranea e cita esercizio fisico, non fumare e omega-3. Evitare le verdure va contro il brano.",
     None, fonte='lezione', origine=O.format(10, 32))
F = 'Contesto e fonte'
voce('aba.det.14', S, 2, F,
     "Il paziente, maschio di 58 anni, giunge all'osservazione per dispnea da sforzo insorta da circa tre settimane. All'esame obiettivo si rilevano "
     "edemi declivi bilaterali; la saturazione a riposo è del 94%. Si richiedono ecocardiogramma e dosaggio del peptide natriuretico.\nDa quale fonte è "
     "più probabilmente tratto il brano?",
     ["La cartella clinica di un ospedale", "Un romanzo", "Un articolo di cronaca", "Un volantino pubblicitario"],
     "Termini tecnici (dispnea, edemi declivi, saturazione), frasi impersonali, esami richiesti: è il linguaggio di una cartella clinica.", None)
voce('aba.det.15', S, 2, F,
     "Ragazzi, oggi vi racconto il mio weekend a Lisbona: tre giorni, zero programmi e un sacco di pastéis de nata! Il consiglio numero uno? "
     "Lasciate perdere il tram 28 all'ora di punta, a meno che non vi piaccia viaggiare schiacciati come sardine 😅\nDa quale fonte è più probabilmente tratto il brano?",
     ["Il blog personale di un viaggiatore", "Una guida turistica ufficiale del comune di Lisbona", "Un saggio di storia del Portogallo", "Un regolamento dei trasporti"],
     "Prima persona, tono colloquiale, rivolto ai lettori («ragazzi»), un'emoji: un blog personale. Una guida ufficiale avrebbe un tono neutro.", None)
voce('aba.det.16', S, 2, 'Dettagli del brano',
     "Il festival di Monte Aria si tiene ogni anno a fine luglio. L'edizione 2025 ha avuto 18.000 spettatori in quattro serate, contro i 15.000 del 2024 "
     "in tre serate. Il biglietto per una serata costava 25 euro; l'abbonamento a tutte le serate 80.\nQuanti spettatori ha avuto in media ogni serata del 2025?",
     ["4.500", "6.000", "5.000", "3.750"],
     "18.000 spettatori : 4 serate = 4.500. 6.000 viene da 18.000 : 3 (le serate del 2024); 5.000 da 15.000 : 3; 3.750 da 15.000 : 4.",
     "Usare il numero di serate dell'altro anno.")
voce('aba.det.17', S, 3, 'Dettagli del brano',
     "L'impianto di risalita di Pian dei Larici apre il 1° dicembre e chiude il 6 aprile. Nei giorni feriali funziona dalle 9 alle 16; il sabato e la "
     "domenica dalle 8:30 alle 16:30. Lo skipass giornaliero costa 42 euro, 30 per i ragazzi sotto i 14 anni; dopo le 13 si paga la metà.\nQuanto paga un "
     "ragazzo di 12 anni per uno skipass acquistato alle 14 di un sabato?",
     ["15 euro", "21 euro", "30 euro", "42 euro"],
     "Ragazzo sotto i 14 anni: 30 euro. Dopo le 13 si paga la metà: 30 : 2 = 15 euro. 21 è la metà della tariffa per gli adulti.",
     "Dimezzare la tariffa sbagliata.")
voce('aba.det.18', S, 3, F,
     "Art. 4. Il richiedente deve presentare la domanda entro trenta giorni dalla pubblicazione del presente avviso, allegando copia di un documento "
     "di identità in corso di validità. Le domande pervenute oltre il termine non saranno prese in considerazione.\nDa quale fonte è più probabilmente tratto il brano?",
     ["Un bando pubblico", "Una lettera tra amici", "Un articolo scientifico", "Il diario di uno studente"],
     "Articoli numerati, termini perentori, linguaggio amministrativo («il richiedente», «presente avviso»): un bando pubblico.", None)

# ═════════ Pianeta 3 · Valutazioni e distrattori ═════════
S = 'aba-valutazioni'
sat(S, 'Conferma, va contro, non ha influenza', 'aba-valdistr', 20, 35, [
    ("Com'è fatta una valutazione",
     "Una persona ha una convinzione iniziale; poi arriva una nuova informazione. Decidi se la nuova informazione conferma la convinzione, va contro, "
     "o non ha influenza. Sempre tre risposte, sempre le stesse."),
    ("Quando conferma",
     "Se l'informazione contrasta con la convinzione, la risposta è «va contro» senza dubbi. Il difficile è distinguere «conferma» da «non ha "
     "influenza». Conferma quando l'informazione è specifica e pertinente: contiene una parola chiave che lega i fatti alla convinzione (la Wonder "
     "S.p.A. «ha mandato» Luca al corso di russo: è l'azienda che agisce) o un termine di relazione coerente con la convinzione («alcune bevande "
     "costano meno, mentre alcuni biscotti sono più cari» conferma «solo alcuni prodotti»)."),
    ("Quando non ha influenza",
     "Quando manca la parola chiave o il termine di relazione: l'informazione è generica, riguarda un'altra cosa o una sola parte del confronto. "
     "«Luca si è iscritto a un corso di russo» non dice nulla sulle intenzioni dell'azienda; un biglietto «Auguri mamma» può essere per la madre di "
     "Mara. Non introdurre supposizioni infondate e non generalizzare."),
    ("Il dettaglio che cambia tutto",
     "Controlla che l'informazione riguardi proprio ciò che dice la convinzione: stessa persona, stesso luogo, stesso tempo. Un corso di cinese non "
     "dice nulla su un'espansione in Europa orientale."),
    ("Un solo controesempio",
     "Una convinzione con «tutti», «sempre», «il più…» cade con un solo caso contrario: se Giulio guadagna più di Marco, lo stipendio di Marco non è il "
     "più alto. Ma un caso favorevole non la conferma."),
], "1. Contrasta con la convinzione? Va contro, senza dubbi.\n2. Riguarda proprio ciò che dice la convinzione (stesso soggetto, stessa cosa, tutti i "
   "termini del confronto)? Se no: non ha influenza.\n3. Cerca la parola chiave (chi agisce: «ha mandato», «ha iscritto») o il termine di relazione "
   "(«mentre», «rispetto a») coerente con la convinzione: c'è? Conferma. Manca? Non ha influenza.\n4. Un solo caso contrario smentisce «tutti» e «il più…».", [])
O = 'Lezione 20, slide {}'
val('aba.val.01', S, 1, 'Luca', 'Luca crede che Mara sia madre.', "Luca ha visto sulla scrivania di Mara un bigliettino con su scritto «Auguri mamma».", 'N',
    "Passo 1: l'informazione riguarda Mara? Sì, è sulla sua scrivania.\nPasso 2: prova che Mara sia madre? No: il biglietto potrebbe essere per la madre "
    "di Mara.\nPasso 3: è un indizio compatibile, con altre spiegazioni: non ha influenza.", "Scambiare un indizio per una prova.",
    concetto="Conferma un'informazione specifica e pertinente (parola chiave o termine di relazione coerente). Un indizio generico, con altre spiegazioni ovvie, non ha influenza.",
    fonte='lezione', origine=O.format(6))
val('aba.val.08', S, 1, 'Luca', 'Luca crede che ci voglia lo stesso tempo per il confezionamento di una giacca e di un pantalone.',
    'Luca ha constatato che in un giorno alla Rossi & Co. vengono confezionate 80 giacche e 100 pantaloni.', 'X',
    "Passo 1: se i due capi richiedessero lo stesso tempo, in un giorno se ne confezionerebbe lo stesso numero.\nPasso 2: i numeri sono diversi (80 contro 100): "
    "l'informazione contrasta con la convinzione. Va contro.", "Pensare che servano altri dati (quanti operai, quante ore).", fonte='lezione', origine=O.format(7))
val('aba.val.09', S, 1, 'Luca', 'Luca crede che Mara approfitti della pausa pranzo per fare la spesa.',
    'Luca ha visto più volte Mara rientrare dalla pausa pranzo con le buste del supermercato.', 'C',
    "Passo 1: l'informazione riguarda proprio Mara e proprio la pausa pranzo.\nPasso 2: è specifica (buste del supermercato, al rientro dalla pausa) e "
    "ripetuta («più volte»): conferma. Diverso dal biglietto «Auguri mamma», un singolo indizio ambiguo.", None, fonte='lezione', origine=O.format(8))
val('aba.val.10', S, 1, 'Valentina', "Valentina crede che la Tullio S.p.A. voglia aumentare le proprie vendite nell'Europa orientale.",
    'Valentina ha saputo che la Tullio S.p.A. ha mandato Marco a un corso residenziale per imparare il russo e il polacco commerciale.', 'C',
    "Passo 1: la parola chiave è «ha mandato»: è l'azienda che agisce.\nPasso 2: russo e polacco commerciale sono lingue dell'Europa orientale: "
    "l'iniziativa dell'azienda è coerente con la convinzione. Conferma.\nPasso 3: se fosse stato Marco a iscriversi da solo, l'informazione non direbbe "
    "nulla sulle intenzioni dell'azienda: non avrebbe influenza.", "Non vedere la differenza tra «ha mandato» e «si è iscritto».",
    concetto="Parola chiave: se è il soggetto della convinzione ad agire («l'azienda ha mandato»), l'informazione conferma; se agisce qualcun altro per conto suo, no.",
    fonte='lezione', origine=O.format(9))
val('aba.val.11', S, 1, 'Marco', 'Marco crede che Valentina abbia l\'intenzione di lavorare a lungo per la Tullio S.p.A.',
    'Marco ha sentito dire che Valentina ha comprato una piccola casa a 5 minuti a piedi dalla Tullio S.p.A.', 'C',
    "Comprare casa vicino al lavoro è una scelta di Valentina, specifica e legata proprio alla Tullio S.p.A.: è coerente con l'intenzione di restare a lungo. Conferma.",
    None, fonte='lezione', origine=O.format(10))
val('aba.val.12', S, 1, 'Valentina', 'Valentina crede che la Tullio S.p.A. sia un\'azienda poco all\'avanguardia.',
    'Dalle fatture Valentina ha appurato che la Tullio S.p.A. compra sempre modelli di macchinari, computer e monitor di seconda mano.', 'C',
    "L'informazione riguarda proprio l'azienda, viene da documenti (le fatture) e dice «sempre»: comprare sempre attrezzature di seconda mano è coerente con "
    "un'azienda poco all'avanguardia. Conferma.", None, fonte='lezione', origine=O.format(12))
val('aba.val.13', S, 1, 'Paola', "Paola pensa che la Samuel S.p.A. sia un'azienda che dà molta importanza alla formazione dei lavoratori.",
    'Paola ha saputo che molti lavoratori della Samuel S.p.A. sono stati iscritti a dei corsi di alta formazione che si terranno nell\'anno in corso.', 'C',
    "«Sono stati iscritti»: è l'azienda che iscrive, e non uno ma molti lavoratori, a corsi di alta formazione. Specifica e pertinente: conferma.",
    "Leggere «sono stati iscritti» come «si sono iscritti».", fonte='lezione', origine=O.format(15))
val('aba.val.02', S, 1, 'Valentina', 'Valentina crede che lo spaccio aziendale venda a prezzi agevolati solo alcuni prodotti.',
    "Valentina ha osservato che alcuni tipi di detersivi e di prodotti alimentari costano meno che nei supermercati vicini, mentre alcune bibite e biscotti sono più cari.", 'C',
    "Passo 1: la convinzione ha due parti: alcuni prodotti costano meno, e non tutti.\nPasso 2: l'informazione dice proprio questo: alcuni costano meno, "
    "altri di più.\nPasso 3: conferma.", "Fermarsi a «costano meno» e non vedere che anche il «solo» è confermato.", fonte='lezione', origine=O.format(13))
val('aba.val.03', S, 1, 'Giulio', 'Giulio crede che Sara stia seguendo un rigido regime alimentare.',
    "Giulio non incontra mai Sara alla mensa dove si reca per la pausa pranzo.", 'N',
    "Non vederla alla mensa ha mille spiegazioni (mangia fuori, porta il pranzo da casa, ha un altro orario). Non prova la dieta: non ha influenza.",
    "Completare il ragionamento con la spiegazione che sembra più probabile.", fonte='lezione', origine=O.format(14))
val('aba.val.04', S, 1, 'Luca', "Luca ritiene che la Samuel S.p.A. voglia allargare il proprio mercato all'Europa orientale.",
    "Riccardo, dipendente dell'azienda, racconta a Luca di essersi iscritto a un corso di cinese.", 'N',
    "Passo 1: l'informazione riguarda l'Europa orientale? No: il cinese non si parla in Europa orientale.\nPasso 2: non dice nulla sulla convinzione di Luca "
    "(e Riccardo potrebbe studiarlo per conto suo): non ha influenza.", "Fermarsi alla forma generale («un corso di lingua per espandersi»).",
    fonte='lezione', origine=O.format(16))
val('aba.val.05', S, 1, 'Marco', "Marco ritiene che tra tutti i reparti dell'azienda, quello di segreteria sia quello in cui si svolgono più straordinari.",
    "Marco nota che le segretarie fanno solo un'ora di pausa pranzo e che la maggior parte delle volte restano dopo l'orario di chiusura dell'ufficio.", 'N',
    "Passo 1: la convinzione è un confronto con tutti i reparti.\nPasso 2: l'informazione riguarda solo la segreteria: degli altri reparti non sappiamo "
    "nulla.\nPasso 3: un confronto non si conferma con un solo termine: non ha influenza.", "Confermare un primato guardando un solo termine.",
    fonte='lezione', origine=O.format(18))
val('aba.val.06', S, 1, 'Marco', "Marco ritiene che il suo stipendio sia il più alto dell'azienda.",
    "Marco ha scoperto che lo stipendio del suo collega Giulio è più alto del suo di almeno 50 euro.", 'X',
    "«Il più alto» vuol dire più alto di tutti. Basta un collega che guadagna di più per smentirlo: va contro.", None, fonte='lezione', origine=O.format(19))
val('aba.val.07', S, 1, 'Sara', 'Sara crede che Giulio faccia una vita sedentaria.',
    "Sara incontra Giulio ogni giorno alla piscina pubblica dove si allena per la prossima gara.", 'X',
    "Allenarsi ogni giorno per una gara è il contrario di una vita sedentaria: va contro.", None, fonte='lezione', origine=O.format(20))

# quesiti di valutazione della galassia LUISS, copiati per questa galassia e riallineati al criterio della lezione 20 (decisione del 18/12/2026)
_L = {v['id']: v for v in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'testi', 'luiss-testo.json')))['voci']}
CAMBIA = {
    10: ('C', "Laura sente abbaiare «spesso» e proprio «dal giardino del vicino»: un'osservazione specifica e ripetuta, come le buste della spesa viste più "
              "volte. Conferma.", "Cercare una spiegazione alternativa poco probabile (il cane di un ospite) per rispondere «non ha influenza»."),
    17: ('C', "La parola chiave è «ha assegnato»: è il capo che agisce, e affida a Davide un progetto importante. È una scelta coerente con la soddisfazione "
              "per il suo lavoro. Conferma.", "Non vedere che è il capo stesso ad agire."),
}
for n in range(1, 31):
    src = _L['luiss.val.%02d' % n]
    d = json.loads(json.dumps(src['dati']))
    d.pop('concetto', None)
    for c in d.values(): c['fonte'] = c.get('fonte', 'AI')
    v = {'id': 'aba.val.%02d' % (30 + n), 'sat': S, 'passo': 2 if n <= 15 else 3, 'tipo': src['tipo'], 'ordine': src['ordine'],
         'origine': 'copia di q.luiss.val.%02d' % n, 'dati': d}
    if n in CAMBIA:
        g, sp, tr = CAMBIA[n]
        o = d['opzioni']['valore']; chi = o[0].split('convinzione di ')[-1]
        T = {'C': f'conferma la convinzione di {chi}', 'N': f'non ha influenza sulla convinzione di {chi}', 'X': f'va contro la convinzione di {chi}'}
        opz = [g] + [x for x in ['N', 'X', 'C'] if x != g]
        d['opzioni'] = campo([T[x] for x in opz], 'AI'); v['ordine'] = [opz.index(x) for x in ['N', 'X', 'C']]
        d['spiegazione'] = campo(sp, 'AI'); d['trappola'] = campo(tr, 'AI'); v['origine'] += ', risposta cambiata («conferma»)'
    VOCI.append(v)

# file 02, ragionamento logico, domande 24–31: valutazioni (risposte della parte commentata, coerenti con il criterio della lezione 20)
F02V = 'File 02, ragionamento logico, domanda {}'
for n, chi, conv, info, g, sp, tr in [
    (24, 'Valentina', "Valentina pensa che il processo di produzione per realizzare un capo di abbigliamento da donna sia molto più complesso rispetto al processo di produzione per realizzare un capo da uomo.",
     "Valentina ha saputo che il reparto confezionamento «linea donna» ha un maggior numero di dipendenti rispetto al reparto «linea uomo».", 'N',
     "Più dipendenti possono dipendere da più capi prodotti, non da un processo più complesso; e il dato riguarda solo il confezionamento. Non ha influenza.",
     "Leggere «più dipendenti» come «più complesso»."),
    (25, 'Valentina', "Valentina è convinta che la qualità dei materiali utilizzati per la produzione dei capi di abbigliamento della «Cosmos spa», azienda per la quale lavora, giustifica i prezzi più alti rispetto alla concorrenza.",
     "Valentina, leggendo un report interno dell'ufficio marketing, relativo ad una analisi comparativa della concorrenza, ha appreso che i prezzi dei capi prodotti dalla «Cosmos spa» si collocano nella fascia media del mercato.", 'X',
     "La convinzione dà per scontato che i prezzi siano più alti della concorrenza; il report dice che stanno nella fascia media. Va contro.", None),
    (26, 'Marco', "Marco ritiene che Valentina, sua segretaria dell'area amministrativa, percepisca lo stipendio più elevato tra le segretarie della «Cosmos spa».",
     "Marco ha saputo che due delle segretarie della «Cosmos spa» si sono lamentate di percepire uno stipendio più basso di Valentina.", 'N',
     "Il confronto riguarda solo due segretarie, non tutte: le altre potrebbero guadagnare di più. Non ha influenza.", "Scegliere «conferma» perché due guadagnano meno."),
    (27, 'Marco', "Marco pensa che Stefano, suo collega alla «Cosmos spa», sia molto determinato nel fare carriera all'interno dell'azienda.",
     "Stefano, oltre ad avere una ottima preparazione nella gestione aziendale, si propone sempre per partecipare a progetti speciali interfunzionali promossi dall'azienda.", 'C',
     "«Si propone sempre»: è Stefano che agisce, con costanza, per mettersi in luce nell'azienda. È coerente con la voglia di fare carriera. Conferma.", None),
    (28, 'Valentina', "Valentina è convinta che il prossimo anno avrà un passaggio di categoria con relativo aumento di stipendio.",
     "Valentina ha saputo che il prossimo anno due sue colleghe di reparto con categoria contrattuale superiore alla sua, lasceranno l'azienda per aver raggiunto l'età della pensione.", 'N',
     "Due posti liberi non vogliono dire che li avrà lei: l'azienda può non sostituirle o scegliere altri. Non ha influenza.", "Dare per certo che i posti liberi andranno a Valentina."),
    (29, 'Marco', "Marco, capo di Valentina, pensa che la stessa sia attualmente insoddisfatta dei contenuti del proprio lavoro.",
     "A Marco è stato riferito che Valentina ha recentemente chiesto un incontro con il direttore del personale al fine di poter essere allocata in un altro ufficio.", 'C',
     "«Ha chiesto»: è Valentina che agisce per cambiare ufficio. È coerente con l'insoddisfazione per il lavoro che fa. Conferma.", None),
    (30, 'Marco', "Marco ritiene che la «Cosmos spa», società per la quale lavora, sia ben gestita e realizzi ottimi prodotti.",
     "Marco ha letto in un articolo di una rivista specializzata come la «Cosmos spa» nell'ultimo anno, abbia guadagnato cinque posizioni raggiungendo il terzo posto nella specifica graduatoria nazionale.", 'C',
     "Un terzo posto nazionale e cinque posizioni guadagnate, da una rivista specializzata: un dato specifico e coerente con un'azienda ben gestita. Conferma.", None),
    (31, 'Marco', "Marco ritiene che le procedure di controllo qualità utilizzate nel reparto produzione dalla «Cosmos spa», non siano più attuali.",
     "La direzione generale ha annunciato che per il terzo anno consecutivo la «Cosmos spa» si è classificata al primo posto nella classifica «Azienda di Qualità» stilata dalla locale Camera di Commercio.", 'X',
     "Il primo posto per la qualità tre anni di fila contrasta con l'idea di procedure di controllo superate. Va contro.", None),
]:
    val('aba.val.%02d' % (37 + n), S, 3, chi, conv, info, g, sp, tr, fonte='file 02', origine=F02V.format(n))

S = 'aba-distrattori'
sat(S, 'Dati superflui e distrattori', 'aba-valdistr', 20, 25, [
    ("Che cos'è un distrattore",
     "Un'informazione vera ma inutile per la domanda, o un'opzione costruita per attirare chi legge in fretta: un numero del brano che risponde a "
     "un'altra domanda, una parola quasi uguale, una frase vera nella realtà ma non nel brano."),
    ("Come difendersi",
     "Leggi la domanda prima dei dati e cerca solo ciò che serve. Ignora i dati in più: quanti anni ha il negozio non serve a calcolare lo sconto. "
     "Prima di un calcolo lungo, cerca una via più breve (una stima, un'esclusione). Basati solo su ciò che il testo dà."),
    ("Strategie per tutta la prova",
     "Escludi le opzioni impossibili prima di calcolare. Diffida delle opzioni che ripetono parole del brano ma cambiano un dettaglio. Se una domanda "
     "ti blocca, escludi ciò che puoi, scegli e vai avanti: non si torna indietro."),
], "1. Leggi la domanda e scrivi che cosa ti serve davvero.\n2. Cancella mentalmente i dati che non servono.\n3. Stima prima di calcolare: scarta "
   "le opzioni fuori misura.\n4. Diffida delle opzioni che ripetono il brano cambiando un dettaglio.", [])
D = 'Dati superflui e distrattori'
voce('aba.distr.01', S, 1, D,
     "La pasticceria Dolce Forno, aperta nel 1987, ha 6 dipendenti e vende in media 240 cornetti al giorno. Ogni cornetto costa 1,50 euro. Il lunedì "
     "la pasticceria è chiusa.\nQuanto incassa in media dai cornetti in un giorno di apertura?",
     ["360 euro", "240 euro", "1.440 euro", "2.160 euro"],
     "Passo 1: la domanda chiede l'incasso giornaliero dai cornetti: servono solo cornetti al giorno e prezzo.\nPasso 2: anno di apertura, dipendenti e "
     "giorno di chiusura sono dati superflui.\nPasso 3: 240 × 1,50 = 360 euro. 1.440 viene da 240 × 6 (i dipendenti), 2.160 da 360 × 6 (i giorni di apertura).",
     "Usare un dato del testo solo perché c'è.", concetto="Prima di calcolare, scrivi quali dati servono davvero: gli altri sono distrattori.")
voce('aba.distr.02', S, 1, D,
     "Il treno parte da Rocca alle 7:40 e arriva a Valdimonte alle 9:10, dopo 4 fermate intermedie di 3 minuti ciascuna. Il biglietto costa 12 euro.\n"
     "Quanto dura il viaggio da Rocca a Valdimonte?",
     ["1 ora e 30 minuti", "1 ora e 18 minuti", "1 ora e 42 minuti", "2 ore e 10 minuti"],
     "Passo 1: la durata è la differenza tra arrivo e partenza: 9:10 − 7:40 = 1 ora e 30 minuti.\nPasso 2: le fermate sono già comprese negli orari: "
     "toglierle (1 h 18) o aggiungerle (1 h 42) è sbagliato. Il prezzo non serve.", "Fare un calcolo con le fermate che non serve.")
voce('aba.distr.03', S, 1, D,
     "In un brano si legge: «Nel 2024 la biblioteca di Corte ha prestato 12.400 libri, il 15% in più dell'anno prima».\nQuale opzione è un distrattore "
     "costruito per chi legge in fretta?",
     ["Nel 2024 la biblioteca ha prestato 15.000 libri", "Nel 2024 i prestiti sono aumentati rispetto al 2023",
      "Nel 2023 i prestiti erano meno di 12.400", "Nel 2024 la biblioteca ha prestato 12.400 libri"],
     "Le ultime tre sono corrette (la seconda e la terza si deducono dal «15% in più»). La prima mescola i numeri del brano (12.400 e 15) in un dato che "
     "il brano non dà: è il distrattore.", "Riconoscere un numero «familiare» e sceglierlo.")
voce('aba.distr.04', S, 2, D,
     "Un negozio di biciclette fondato da tre fratelli vende una bici a 480 euro. A novembre la offre con uno sconto del 25%. Il negozio è aperto dal "
     "martedì al sabato.\nQuanto costa la bici scontata?",
     ["360 euro", "455 euro", "120 euro", "380 euro"],
     "Sconto: 25% di 480 = 120. Prezzo: 480 − 120 = 360. Fondatori e giorni di apertura non servono; 120 è lo sconto, non il prezzo.",
     "Rispondere con lo sconto invece che con il prezzo.")
voce('aba.distr.05', S, 2, D,
     "Anna ha 3 fratelli e 2 sorelle. Suo fratello Marco ha 17 anni, cioè 4 più di Anna e 2 meno di Luca.\nQuanti anni ha Anna?",
     ["13", "15", "21", "19"],
     "Marco ha 4 anni più di Anna: 17 − 4 = 13. Luca, i fratelli e le sorelle non servono; 19 è l'età di Luca, 21 è 17 + 4.",
     "Sommare invece di sottrarre, o usare il dato di Luca.")
voce('aba.distr.06', S, 2, D,
     "Il parcheggio della stazione ha 320 posti, 20 dei quali per persone con disabilità. Il costo è di 1,20 euro all'ora, con un massimo di 8 euro al giorno.\n"
     "Quanto paga chi lascia l'auto per 9 ore?",
     ["8 euro", "10,80 euro", "9,60 euro", "1,20 euro"],
     "9 ore × 1,20 = 10,80 euro, ma il massimo giornaliero è 8 euro: si pagano 8. Posti e posti riservati non servono.",
     "Dimenticare il tetto massimo.")
voce('aba.distr.07', S, 2, D,
     "In una classe di 25 studenti, 15 sono ragazze. In matematica 20 studenti hanno la sufficienza, e tra questi 12 sono ragazze.\nQuanti ragazzi hanno la sufficienza in matematica?",
     ["8", "10", "5", "12"],
     "Studenti con la sufficienza: 20; ragazze tra loro: 12; ragazzi: 20 − 12 = 8. Il totale della classe non serve; 10 è il numero dei ragazzi della classe.",
     "Calcolare i ragazzi della classe invece di quelli con la sufficienza.")
voce('aba.distr.08', S, 3, D,
     "Una ditta di traslochi chiede 90 euro all'ora per un furgone con due operai, più 40 euro fissi per il viaggio. Il furgone è lungo 6 metri e porta "
     "fino a 3 tonnellate. Un trasloco dura 4 ore.\nQuanto costa il trasloco?",
     ["400 euro", "360 euro", "520 euro", "440 euro"],
     "4 ore × 90 = 360, più 40 fissi = 400 euro. Lunghezza e portata del furgone non servono; 520 viene da 4 × (90 + 40).",
     "Moltiplicare anche il costo fisso per le ore.")
voce('aba.distr.09', S, 3, D,
     "Un'indagine su 1.200 famiglie della provincia di Rovella, svolta tra marzo e aprile da un istituto di ricerca con sede a Torino, ha rilevato che il "
     "40% possiede almeno una bicicletta elettrica.\nQuante famiglie dell'indagine possiedono almeno una bicicletta elettrica?",
     ["480", "400", "720", "120"],
     "40% di 1.200 = 480. Periodo, istituto e città sono superflui. 720 sono le famiglie senza bicicletta elettrica (il 60%).",
     "Calcolare la parte complementare.")
voce('aba.distr.10', S, 3, D,
     "Un brano dice: «Il museo è aperto da martedì a domenica dalle 10 alle 18; il biglietto intero costa 10 euro, il ridotto 6 euro per studenti e "
     "over 65».\nQuale affermazione NON si ricava dal brano?",
     ["Il museo è il più visitato della città", "Il lunedì il museo è chiuso", "Uno studente paga 6 euro", "Il museo resta aperto otto ore al giorno"],
     "Il lunedì chiuso si deduce dai giorni di apertura; lo studente paga il ridotto; dalle 10 alle 18 sono otto ore. Che sia il più visitato non è detto.",
     "Scegliere un'affermazione vera ma da dedurre, scambiandola per una non ricavabile.")

voce('aba.distr.11', S, 3, D,
     "Una scuola di musica ha 140 iscritti: 60 studiano pianoforte, 45 chitarra e gli altri violino. La retta mensile è di 70 euro per tutti gli strumenti; "
     "la scuola ha 9 insegnanti.\nQuanti iscritti studiano violino?",
     ["35", "105", "15", "45"],
     "140 − 60 − 45 = 35. Retta e insegnanti non servono; 105 sono pianoforte più chitarra, 15 la differenza tra pianoforte e chitarra.",
     "Fermarsi a un passaggio intermedio del calcolo.")
voce('aba.distr.12', S, 2, D,
     "Il brano dice: «Il 70% dei soci del circolo ha votato a favore del nuovo statuto; i soci sono 200 e l'assemblea è durata tre ore».\n"
     "Quale delle seguenti informazioni serve per sapere quanti soci hanno votato a favore?",
     ["Solo la percentuale e il numero dei soci", "La percentuale, il numero dei soci e la durata dell'assemblea",
      "Solo la durata dell'assemblea", "Solo la percentuale"],
     "Servono il 70% e i 200 soci: 70% di 200 = 140. La durata dell'assemblea è un dato superfluo; la sola percentuale non basta.",
     "Pensare che ogni numero del brano serva al calcolo.")
voce('aba.distr.13', S, 3, D,
     "Il brano dice: «Tra il 2020 e il 2025 le iscrizioni al corso serale sono passate da 80 a 120; il corso si tiene in un'aula da 150 posti».\n"
     "Quale opzione è un distrattore?",
     ["Nel 2025 l'aula era piena", "Nel 2025 gli iscritti erano 40 in più del 2020", "Le iscrizioni sono aumentate del 50%",
      "Nel 2025 restavano posti liberi in aula"],
     "120 − 80 = 40 in più; 40 su 80 = +50%; 120 iscritti su 150 posti: restano posti. «L'aula era piena» usa il dato dell'aula per una conclusione sbagliata.",
     "Collegare due numeri del brano che non vanno insieme.")

# ───────────────────────── scrittura ─────────────────────────
PIANETI = [{'id': 'aba-architettura', 'nome': 'Architettura del test e strategia', 'lezioni': [11]},
           {'id': 'aba-lettura', 'nome': 'Lettura strategica', 'lezioni': [12, 13]},
           {'id': 'aba-valdistr', 'nome': 'Valutazioni e distrattori', 'lezioni': [20]}]
for p in PIANETI: p['satelliti'] = [s['id'] for s in SAT if s['pianeta'] == p['id']]
ids = [v['id'] for v in VOCI]
assert len(ids) == len(set(ids)), 'id doppi'
for s in SAT:
    mie = [v for v in VOCI if v['sat'] == s['id']]
    s['passi'] = {n: [v['id'] for v in mie if v['passo'] == n] for n in (1, 2, 3)}
    s['quesiti_passi_2_3'] = len(s['luiss']) + len(s['passi'][2]) + len(s['passi'][3])
OUT = {'version': 1, 'galassia': 'aba-test-docente', 'nome_galassia': 'Test di ammissione LUISS con Docente',
       'sistema': {'id': 'aba-verbale', 'nome': 'Ragionamento verbale', 'icona': '📖'},
       'nota': ("Contenuti del sistema «Ragionamento verbale», scritti il 17/12/2026 dalla chat principale. Passo 1 = esercizi obbligatori della lezione "
                "(fonte «lezione»: slide di ABA, con le correzioni segnate in «origine») con la soluzione passo passo; passi 2 e 3 = quesiti della galassia "
                "LUISS («luiss»: si spostano nel satellite e si dividono tra passo 2 e 3) più quesiti nuovi (fonte «AI»). «leggi» = riquadro «Leggi e "
                "guarda» (scheda e link alla registrazione della live). Tutto da verificare dal docente. Dextera non è prodotta né approvata da LUISS."),
       'pianeti': PIANETI, 'satelliti': SAT, 'voci': VOCI}
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'verbale.json')
import carosello; carosello.applica(SAT)  # «Leggi e guarda» divisi in schede per il carosello
json.dump(OUT, open(p, 'w'), ensure_ascii=False, indent=1)
for s in SAT:
    print(f"{s['id']:18} L{s['lezione']}  passo1={len(s['passi'][1]):2}  nuovi2/3={len(s['passi'][2])+len(s['passi'][3]):2}  luiss={len(s['luiss']):2}  tot2/3={s['quesiti_passi_2_3']}")
print(len(VOCI), 'voci')

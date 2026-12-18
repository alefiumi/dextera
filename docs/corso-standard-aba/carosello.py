"""Divide i «Leggi e guarda» in schede per il carosello (deciso dall'autore il 18/12/2026, regole come in livello1.json):
una sola idea per scheda, schede brevi di 30–70 parole (contate per spazi), al massimo 10 schede per satellite; formule, tabelle ed esempi
svolti non si spezzano e vanno in una scheda «lunga» che scorre dentro. Lo usano build_verbale.py, build_quantitativo.py, build_logica.py e
build_dati.py prima di scrivere il .json: SCHEDE sostituisce le sezioni troppo lunghe o troppo corte (chiave: satellite e titolo della
sezione originale); se una sezione da sostituire non c'è più, o una scheda esce dalle regole, lo script si ferma."""

SCHEDE = {
    ('aba-regole', 'Come si usa Dextera in questo corso'): [
        ("Calendario e sblocco",
         "Il calendario mostra le lezioni live con data, ora e link per collegarsi. Ogni lezione apre i suoi pianeti: dopo la lezione live su un "
         "argomento, il sistema e i satelliti di quell'argomento si sbloccano, così ti eserciti su ciò che hai appena visto in aula."),
        ("Dentro un satellite",
         "Prima «Leggi e guarda»: le schede della lezione e, dopo la live, il link alla registrazione. Poi i quesiti, uno alla volta, in tre passi: "
         "il metodo con esempi risolti, gli esercizi, i quesiti come nel test con il tempo. XP, serie di giorni e badge vengono solo dalle risposte "
         "e misurano la costanza."),
    ],
    ('aba-regole', 'Che cosa chiede'): [
        ("Che cosa chiede: le attitudini",
         "La maggior parte delle domande misura le competenze psicoattitudinali, in 4 categorie: ragionamento logico (condizioni, sillogismi, "
         "negazioni, analogie, ordinamenti, valutazioni), problem solving (problemi con quantità e numeri), ragionamento non verbale (grafici e "
         "tabelle) e ragionamento verbale (brani tecnici, giuridici, economici, scientifici, giornalistici, storici)."),
        ("Che cosa chiede: la matematica",
         "Le altre 7 domande su 50 sono di matematica delle superiori. Algebra: numeri reali, radicali e potenze con esponente frazionario, "
         "equazioni di primo e secondo grado, sistemi. Geometria: proporzioni, similitudine, aree e volumi, rette e piani nello spazio, diedri, "
         "triedri, angoloidi, prismi, piramidi, cilindro, cono, sfera."),
    ],
    ('aba-regole', 'Il giorno della prova'): [
        ("Il giorno della prova: la consegna",
         "Dopo l'ultima domanda si preme «Termina il test», si vede il riepilogo e si consegna con «Invia tutto e termina», due volte. Se salta la "
         "connessione le risposte restano salvate, ma il tempo perso non si recupera; allo scadere del tempo le risposte date partono da sole. Per "
         "DSA o disabilità valgono le misure concordate con la segreteria."),
    ],
    ('aba-regole', 'Le regole della piattaforma'): [
        ("Le regole della piattaforma",
         "Il timer parte appena si entra nel test. Si va avanti con «Avanti» e non si torna indietro; il riquadro «Navigazione test» mostra il tempo "
         "rimasto e le domande con risposta (in grigio) e senza (in bianco). Niente calcolatrice, telefono, smartwatch, cuffie, libri o appunti: solo "
         "due fogli bianchi e una penna, e non si ragiona ad alta voce."),
    ],
    ('aba-regole', 'Il punteggio'): [
        ("Il punteggio e quando rispondere",
         "Giusta +1, in bianco o con più opzioni segnate 0, sbagliata −0,25. Con 5 opzioni una risposta a caso vale in media zero; con 4 vale +0,06, "
         "con 3 +0,17. Se escludi con certezza anche una sola opzione, tentare conviene. Regola pratica: se hai escluso almeno un'opzione, rispondi; "
         "se non hai idea, decidi in fretta e passa oltre."),
    ],
    ('aba-regole', 'Rispondere o lasciare in bianco?'): [],
    ('aba-vf', 'Il formato «testo breve»'): [
        ("Il formato «testo breve»",
         "Un brano breve e, alla fine, un'affermazione. Solo tre risposte possibili, sempre nello stesso ordine: vera, falsa, non ricavabile dal "
         "testo. Rispondi solo con ciò che dice il testo, non con quello che sai: anche un'affermazione vera nella realtà può essere «non ricavabile»."),
    ],
    ('aba-tema', 'Che cosa chiede la domanda'): [
        ("Che cosa chiede la domanda",
         "L'argomento di cui parla tutto il brano, o lo scopo dell'autore: informare, descrivere, spiegare, convincere. Non un dettaglio. Per "
         "riconoscerlo, chiediti di che cosa parlano la prima e l'ultima frase, e quale idea torna in tutti i paragrafi."),
    ],
    ('aba-cancellazioni', 'Opinione o fatto'): [
        ("Opinione o fatto",
         "Se il brano riporta un giudizio di qualcuno («il comune considera il servizio un successo»), è un'opinione riferita, non un fatto stabilito "
         "dal brano. Quindi «il servizio è un successo» non è vero per il brano: al massimo è vero che il comune lo pensa."),
    ],
    ('aba-dettagli', 'Brani lunghi con più domande'): [
        ("Brani lunghi con più domande",
         "Leggi il brano una volta con attenzione, poi per ogni domanda torna solo alla parte che serve. Annota sul foglio a che cosa si riferisce "
         "ogni numero. Così non rileggi tutto a ogni domanda e non confondi due dati vicini."),
    ],
    ('aba-valutazioni', 'Quando conferma'): [
        ("Va contro o conferma?",
         "Se l'informazione contrasta con la convinzione, la risposta è «va contro» senza dubbi. Il difficile è distinguere «conferma» da «non ha "
         "influenza». Conferma quando l'informazione è specifica e pertinente: contiene una parola chiave o un termine di relazione coerente con la convinzione."),
        ("Parola chiave e termine di relazione",
         "Parola chiave: la Wonder S.p.A. «ha mandato» Luca al corso di russo, quindi è l'azienda che agisce. Termine di relazione: «alcune bevande "
         "costano meno, mentre alcuni biscotti sono più cari» conferma la convinzione che solo alcuni prodotti siano più cari."),
    ],
    ('aba-valutazioni', 'Il dettaglio che cambia tutto'): [
        ("Il dettaglio che cambia tutto",
         "Controlla che l'informazione riguardi proprio ciò che dice la convinzione: stessa persona, stesso luogo, stesso tempo. Un corso di cinese "
         "non dice nulla su un'espansione in Europa orientale. Se cambia anche uno solo di questi elementi, la risposta è «non ha influenza»."),
    ],
    ('aba-percentuali', 'Percentuali a scaglioni'): [
        ("Percentuali a scaglioni",
         "Quando la percentuale cambia per fasce (1,5% sui primi 10.000 €, 2% sul resto), calcola in euro ogni fascia, somma, e solo alla fine "
         "ritrasforma in percentuale sul totale. Esempio: su 20.000 €, 150 + 200 = 350 €, cioè l'1,75%."),
    ],
    ('aba-conteggi', 'Fai uno schema'): [
        ("Fai uno schema",
         "Con lettere (A, B, C…) e una tabella si vedono subito le coppie già contate. Non contare a memoria. Esempio: con 4 persone le strette di "
         "mano sono AB, AC, AD, BC, BD, CD: 6, cioè 4 × 3 : 2."),
    ],
    ('aba-figure', 'Il cerchio'): [
        ("Il cerchio",
         "Area π r², circonferenza 2π r = π d. Al contrario: r = c : 2π, r = √(A : π). Se il raggio raddoppia l'area quadruplica. Esempio: con "
         "r = 3 cm l'area è 9π ≈ 28,3 cm² e la circonferenza 6π ≈ 18,85 cm.", True),
    ],
    ('aba-pitagora', 'Le terne da riconoscere'): [
        ("Le terne da riconoscere",
         "3, 4, 5 e i suoi multipli (6, 8, 10; 9, 12, 15); 5, 12, 13; 8, 15, 17. Riconoscerle a colpo d'occhio fa risparmiare il calcolo. "
         "Valgono anche al contrario: un triangolo con lati 5, 12 e 13 è rettangolo.", True),
    ],
    ('aba-solidi', 'Le formule dei solidi'): None,  # formule: scheda lunga, testo invariato
    ('aba-sufficiente', 'Che cosa la smentisce'): [
        ("Che cosa la smentisce",
         "«Se A allora B» è falsa solo se A è vero e B è falso: un'auto elettrica che fa rumore smentisce «se un'auto è elettrica, è silenziosa». "
         "Un'auto a benzina silenziosa invece non la smentisce: la frase non parla delle auto che non sono elettriche."),
    ],
    ('aba-necessaria', 'Necessario, sufficiente, entrambi'): [
        ("Necessario, sufficiente, entrambi",
         "«Sufficiente ma non necessario»: chi ha A ha B, ma si può avere B senza A. «Necessario ma non sufficiente»: senza A niente B, ma si può "
         "avere A senza B. «Se e solo se»: le due cose vanno sempre insieme. Nelle domande sull'incompatibile cerca il caso escluso: B senza la "
         "condizione necessaria, o la condizione sufficiente senza B."),
    ],
    ('aba-sillogismi', "Che cos'è un sillogismo"): [
        ("Che cos'è un sillogismo",
         "Due o più premesse che portano a una conclusione. La verità delle premesse nella realtà non conta: conta solo che la conclusione derivi "
         "necessariamente da esse. Per questo un sillogismo con premesse assurde può essere corretto, e uno con premesse vere può essere sbagliato."),
    ],
    ('aba-negazioni', 'Negare «e», «o», «se»'): [
        ("Negare «e», «o», «se»",
         "Non (A e B) = non A oppure non B. Non (A o B) = né A né B. Non (se A allora B) = A e non B. Esempio: la negazione di «studio e lavoro» "
         "è «non studio oppure non lavoro».", True),
    ],
    ('aba-ordinamenti', 'Posizioni'): [
        ("Posizioni",
         "File di sedie, piani di un palazzo, posti a tavola: disegna i posti e parti dall'indizio più vincolante (chi sta a un'estremità, chi è "
         "«subito a destra»). Ogni nuovo indizio riempie o esclude una casella: alla fine controlla che tutti siano rispettati."),
    ],
}


def scheda(titolo, testo, lunga=False):
    n = len(testo.split())
    assert (30 <= n <= 70) or (lunga and n >= 20), (titolo, n)
    s = {'titolo': titolo, 'testo': testo}
    if lunga: s['lunga'] = True
    return s


def applica(SAT):
    """Mette i «leggi» di ogni satellite in formato carosello e controlla le regole."""
    usate = set()
    for s in SAT:
        nuove = []
        for sez in s['leggi']['sezioni']:
            k = (s['id'], sez['titolo'])
            if k in SAT_KEYS:
                usate.add(k)
                if SCHEDE[k] is None:
                    nuove.append(scheda(sez['titolo'], sez['testo'], True))
                else:
                    nuove += [scheda(*x) for x in SCHEDE[k]]
            else:
                nuove.append(scheda(sez['titolo'], sez['testo']))
        assert len(nuove) <= 10, (s['id'], len(nuove))
        s['leggi'] = {'formato': 'carosello', 'sezioni': nuove, **{k: v for k, v in s['leggi'].items() if k != 'sezioni'}}
    return usate


SAT_KEYS = set(SCHEDE)

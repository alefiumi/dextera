#!/usr/bin/env python3
"""Scrive docs/corso-standard-aba/livello1.json: sistema «Metodo di studio e memoria» (Livello 1, lezioni 1–10) della galassia «Test di ammissione
LUISS con Docente» (aba-test-docente). Stesso formato di logica.json. Fonte: materiale docente delle lezioni 1–10 (kb/Livello1), riscritto con
parole nostre, con le correzioni scientifiche decise il 17/12/2026 (niente stato Alpha, musica barocca, «canale dominante», emisfero logico e
creativo) e nomi descrittivi al posto dei nomi registrati. «Capire prima di memorizzare» (approvato dall'autore il 19/12/2026): schede e
quesiti nei satelliti 6, 9 e 10. Fase 2 dei contenuti (19/12/2026): esempi svolti, esercizi con l'aiuto che cala ed esempi modello nel passo 1 (campi «forma» e «ricordare», vedi in fondo). Il Livello 1 non ha quiz: tutti i quesiti sono nuovi («AI»). Tutto «da verificare».
Uso: python3 docs/corso-standard-aba/build_livello1.py"""
import json, os, re


def campo(v, fonte):
    return {'valore': v, 'fonte': fonte, 'stato': 'da verificare'}


VOCI, SAT, NUM = [], [], {}


def q(arg, sat, passo, tipo, domanda, opzioni, giusta, spiegazione, trappola=None, concetto=None, origine=None, forma=None, ricordare=None):
    """opzioni nell'ordine in cui si mostrano; giusta = indice della risposta giusta. Si salvano con la giusta per prima e «ordine» fisso.
    forma (fase 2 dei contenuti, 19/12/2026): 'esempio' (esempio svolto nel concetto), 'aiuto-alto' / 'aiuto-medio' / 'solo-consegna'
    (esercizi in cui l'aiuto cala), 'modello' (esempio modello e lista di controllo nel concetto). ricordare: elenco dei «dati da ricordare»
    (nomi, date, sigle, formule, elenchi senza logica) di cui parla il quesito; lo userà «capire prima di memorizzare»."""
    NUM[arg] = NUM.get(arg, 0) + 1
    id = 'aba.%s.%02d' % (arg, NUM[arg])
    opz = [opzioni[giusta]] + [o for i, o in enumerate(opzioni) if i != giusta]
    assert len(set(opz)) == len(opz), id
    d = {}
    if concetto: d['concetto'] = campo(concetto, 'AI')
    d['domanda'] = campo(domanda, 'AI')
    d['opzioni'] = campo(opz, 'AI')
    d['spiegazione'] = campo(spiegazione, 'AI')
    if trappola: d['trappola'] = campo(trappola, 'AI')
    v = {'id': id, 'sat': sat, 'passo': passo, 'tipo': tipo}
    if giusta: v['ordine'] = [opz.index(o) for o in opzioni]
    if origine: v['origine'] = origine
    if forma: v['forma'] = forma
    if ricordare: v['ricordare'] = ricordare
    v['dati'] = d
    VOCI.append(v)


def sat(id, nome, pianeta, lezione, minuti, leggi, strategia):
    SAT.append({'id': id, 'nome': nome, 'pianeta': pianeta, 'lezione': lezione, 'minuti': minuti,
                'leggi': {'formato': 'carosello', 'sezioni': [dict({'titolo': t[0], 'testo': t[1]}, **({'lunga': True} if len(t) > 2 and t[2] else {})) for t in leggi],
                          'registrazione': f'Registrazione della lezione {lezione}',
                          'fonte': 'slide della lezione, riscritte con le correzioni decise', 'stato': 'da verificare'},
                'strategia': campo(strategia, 'AI'), 'luiss': []})


def L(n, s):
    return f'Lezione {n}, slide {s}'


# «Leggi e guarda» come carosello (deciso il 18/12/2026): una scheda per idea, circa 40–60 parole, al massimo 8–10 per satellite;
# tabelle, elenchi ed esempi svolti stanno interi in una scheda lunga che scorre dentro (lunga=True).
SCHEDE = {
 'aba-basi': [
  ("Non è questione di spazio", "Il cervello ha circa 86 miliardi di neuroni, ognuno collegato a migliaia di altri. Nessuno sa misurare con precisione quanto possa contenere la memoria a lungo termine, ma per lo studio non è un limite pratico. Il problema, di solito, non è la capacità: è l'organizzazione."),
  ("Dare un indirizzo", "Un'informazione si ritrova se è entrata in memoria con un «indirizzo» chiaro. Le tecniche di questo corso sono modi di dare un indirizzo a ciò che studi. L'archivio o l'hard disk sono solo immagini per capirlo, non una descrizione di come è fatto il cervello."),
  ("Prima base: i sensi", "Ricordiamo meglio le immagini delle parole astratte. Più un'informazione si vede, si sente o si tocca con la mente, più resta. Prova: una mela gigante, viola, che rotola giù da una scala facendo un tonfo a ogni gradino. La parola «mela» da sola si dimentica molto prima."),
  ("Seconda base: le associazioni", "La memoria funziona per collegamenti. Un'informazione isolata si perde; una collegata a qualcosa che sai già resta. Il collegamento è più forte se le due cose agiscono una sull'altra: un cane che apre un ombrello con la bocca, non un cane accanto a un ombrello."),
  ("Terza base: le emozioni", "Ciò che ci sorprende, ci diverte o ci colpisce si ricorda meglio e più a lungo. Non serve che sia sempre divertente: basta che l'emozione sia forte. Una scena esagerata, o un po' assurda, fa proprio questo."),
  ("La formula", "Immagine (sensi) + collegamento (associazione) + emozione = un ricordo che dura. È la formula che userai in tutto il corso. Poi, per tenere il ricordo nel tempo, servono i ripassi: li vedrai nell'ultimo satellite di questo livello."),
 ],
 'aba-attenzione': [
  ("Come si usa Dextera", "Calendario delle lezioni live, «Leggi e guarda» con la registrazione e i tre passi di ogni satellite sono spiegati nel primo satellite del Livello 2, «Regole, tempi e punteggio». Qui ci occupiamo di come organizzare il tempo di studio."),
  ("L'attenzione non è costante", "La concentrazione sale nei primi minuti, resta alta per un periodo limitato e poi cala. Dopo un certo tempo leggi, ma non trattieni quasi nulla: le ultime ore di una lunga sessione senza pause rendono poco e stancano di più."),
  ("Blocchi di 20–40 minuti", "Come indicazione pratica, molti studiano bene a blocchi di 20–40 minuti, con una pausa breve tra uno e l'altro. Non è una regola esatta: la durata giusta cambia da persona a persona e con la materia. Prova e trova la tua."),
  ("La pausa giusta", "Una buona pausa dura 5–10 minuti. Alzati, cammina, bevi un bicchiere d'acqua. Le pause brevi aiutano a mantenere la concentrazione nei blocchi successivi: fanno parte dello studio, non sono tempo perso."),
  ("Niente telefono", "Durante la pausa lascia telefono e social. Catturano l'attenzione con cose nuove, allungano la pausa e rendono più difficile tornare a studiare. Meglio qualcosa che stacca senza trattenerti: muoverti, guardare fuori dalla finestra, fare un po' di stretching."),
  ("Anche il sonno conta", "Dormire bene aiuta a fissare ciò che hai studiato. Per questo la notte in bianco prima di una verifica è una cattiva idea: il giorno dopo attenzione e memoria funzionano peggio, proprio quando ti servono."),
  ("Il tuo piano settimanale", "Prendi un giorno della settimana e conta le ore di studio disponibili. Dividile in blocchi con le pause in mezzo; dopo tre o quattro blocchi fai una pausa più lunga. Scrivi il piano, provalo per una settimana e poi aggiustalo."),
 ],
 'aba-miti': [
  ("Il test di partenza", "Il test di partenza è una prova della galassia, comune a tutto il corso: lo trovi all'inizio del percorso. Non ha un voto e non conta per nulla. Serve a vedere da dove parti, a fissare i tuoi obiettivi e, più avanti, a misurare i progressi."),
  ("Perché pensiamo di non avere fantasia", "A scuola la fantasia si allena meno della logica. Confrontiamo i nostri primi tentativi con chi si allena da anni. E le idee strane vengono spesso giudicate subito, invece che accolte. Così molti finiscono per dire: «Non sono creativo»."),
  ("La fantasia si allena", "La fantasia non è un dono che si ha o non si ha: è un'abilità, e migliora con l'esercizio come qualsiasi altra. Le prossime lezioni ti danno gli esercizi per allenarla: le tue immagini diventeranno via via più rapide e più chiare."),
  ("Le intelligenze multiple", "Secondo un modello noto ci sono diversi tipi di intelligenza: logico-matematica, linguistica, spaziale, musicale, corporea, interpersonale (capire gli altri) e intrapersonale (capire sé stessi). Non è una misura dimostrata: è un modo utile per ricordare che ognuno ha punti di forza diversi."),
  ("Tecniche per persone diverse", "Le tecniche di questo corso non usano un solo canale: uniscono immagini, suoni, movimento ed emozione. Per questo funzionano con persone diverse. I tuoi punti di forza ti aiutano, ma puoi allenare anche tutto il resto."),
  ("Miti sul cervello", "«Usiamo solo il 10% del cervello»: falso, lo usiamo tutto, con aree diverse più attive in momenti diversi. «La memoria è un dono fisso: o ce l'hai o no»: falso, con metodo e ripasso si ricorda meglio."),
  ("Miti sullo studio", "«Rileggere tante volte è il modo migliore»: provare a ricordare senza guardare funziona di più. «Si studia meglio la notte prima»: il sonno aiuta a fissare. «Si possono fare più cose insieme»: l'attenzione salta da una all'altra e lo studio rende meno."),
 ],
 'aba-calma': [
  ("Perché parlarne in un corso di memoria", "Con molta tensione è più difficile concentrarsi, creare immagini nuove e richiamare ciò che sai: è il «vuoto» di molte verifiche. Le tecniche funzionano meglio in uno stato di calma vigile: attento, ma non agitato."),
  ("Modi semplici per rilassarsi", "Respirare lentamente. Contrarre per qualche secondo un gruppo di muscoli e poi rilasciarlo, un gruppo alla volta. Stare qualche minuto in silenzio prima di cominciare. Provali e tieni quelli che ti aiutano.\nSe l'ansia ti blocca spesso o ti fa stare male, non restare da solo: parlane con qualcuno di cui ti fidi o con un professionista, come il medico di base o lo sportello di ascolto."),
  ("E la musica?", "Molti trovano utile una musica calma, senza parole e a basso volume, quando leggono o ripetono. Le parole cantate disturbano la lettura, e per i calcoli di solito è meglio il silenzio. Non esiste una musica che «attiva» il cervello per imparare: conta ciò che aiuta te."),
  ("L'ansia è attivazione", "Cuore che batte forte, mani sudate, testa che sembra vuota: è il corpo che si prepara a qualcosa di importante per te. Il problema non è sentire l'ansia, ma come la leggi."),
  ("Due modi di leggere lo stesso segnale", "«Sono agitato, andrà male» porta al blocco. «Sono attivato, sono pronto» porta energia. Il segnale del corpo è lo stesso, cambia l'interpretazione. Non si tratta di eliminare l'ansia, ma di usarla e tenerla a un livello gestibile."),
  ("Respirazione lenta: 4-7-8", "Inspira contando fino a 4, trattieni il respiro fino a 7, espira lentamente fino a 8. Ripeti per 3–4 cicli. Se trattenere ti dà fastidio, accorcia i tempi: quello che conta è che l'espirazione sia più lunga dell'inspirazione."),
  ("Che cosa aspettarsi", "Il 4-7-8 è una delle tecniche di respirazione lenta che a molte persone aiuta a calmarsi. Non garantisce un risultato migliore nella prova: è un modo per ritrovare la calma prima di studiare, prima della prova o quando ti blocchi."),
 ],
 'aba-sensi': [
  ("Che cosa vuol dire visualizzare", "Visualizzare non è solo «vedere con la mente»: è rappresentarsi qualcosa con qualunque senso. Immagini, suoni, odori, sapori, sensazioni del corpo: tutto può entrare in una scena mentale e aiutarti a ricordarla."),
  ("Un albero, tre modi", "Chi immagina un albero può vederlo, sentire le foglie mosse dal vento o toccarne la corteccia ruvida. In tutti e tre i casi ha visualizzato. Il modo è personale; lo scopo, una scena mentale chiara, è lo stesso per tutti."),
  ("Il «canale dominante»", "Si sente spesso parlare di persone «visive», «uditive» o «cinestesiche», con un canale dominante da scoprire. Si possono avere preferenze, ma le ricerche non mostrano che studiare solo nel proprio canale preferito faccia imparare di più."),
  ("Combinare i sensi", "Una scena è più forte quando unisce più sensi: la torta appena sfornata che vedi dorata, di cui senti il profumo e il calore, e il rumore del coltello che la taglia. Ogni senso in più è un'altra strada per ritrovare il ricordo."),
  ("Immagini precise", "Le immagini generiche si confondono. Non «un animale», ma una specie precisa, con un colore preciso; non «una persona», ma qualcuno che conosci. I dettagli rendono la scena unica e più facile da ritrovare."),
  ("La visualizzazione si allena", "Come la fantasia, anche la visualizzazione migliora con l'esercizio. Ogni giorno scegli un oggetto e, per 30 secondi, immaginalo con più dettagli possibile: colore, forma, peso, suono, odore. Cambia oggetto durante la settimana."),
 ],
 'aba-assurdo': [
  ("Perché un'immagine vivida si ricorda", "Immaginare in modo vivido usa in parte gli stessi meccanismi del vedere e del sentire. Per questo una scena immaginata bene lascia una traccia forte. Non vuol dire che la mente confonda immaginazione e realtà: vuol dire che puoi usare l'immaginazione per costruire ricordi."),
  ("La scena assurda: tre ingredienti", "Per collegare due o più cose costruisci una scena con tre ingredienti. Fuori misura: dimensioni deformate. In azione: qualcosa si muove. Vivida: un'emozione forte. E soprattutto: le immagini devono agire una sull'altra, non stare solo vicine."),
  ("Fuori misura e in azione", "Un elefante piccolo come un gatto, una formica grande come un'auto: le dimensioni sbagliate colpiscono. Ma un elefantino fermo si dimentica, uno che salta e balla resta. Le cose in movimento si ricordano meglio di quelle immobili."),
  ("Vivida", "La scena deve suscitare un'emozione forte: divertente, esagerata, sorprendente, anche un po' fastidiosa. Più è «sopra le righe», più resta. Non serve che sia elegante o realistica: serve che ti colpisca."),
  ("Esempio svolto: elefante e cabaret", "Elefante + cabaret.\nFuori misura: un elefantino piccolo come un gatto.\nIn azione: balla scatenato sul palco.\nVivida: è vestito da ballerina di cabaret, con un boa di piume rosa che gli si impiglia nella proboscide.\nLe due immagini non stanno solo vicine: l'elefante è dentro il cabaret e lo fa.", True),
  ("Immagini precise", "Le immagini devono essere chiare e definite. Non «una donna qualsiasi», ma una persona che conosci; non «un animale», ma una specie precisa, con un colore preciso. Le immagini vaghe si confondono tra loro e si perdono."),
  ("Le parole astratte: parti dal suono", "Un cognome, un termine tecnico, un luogo straniero non hanno un'immagine propria. Invece del significato usa il suono: cerca dentro la parola una parola nota che un'immagine ce l'ha già."),
  ("Esempi svolti: Gronchi e Kanchenjunga", "Gronchi suona quasi come «granchio»: immagini un granchio.\nKanchenjunga, una delle montagne più alte del mondo, si divide in «kanche» → cancello e «njunga» → ninja: un ninja che salta un cancello in cima a una montagna innevata.\nIl suono dà l'immagine; la montagna ricorda che cos'è.", True),
  ("Solo per i dati, dopo aver capito", "Le immagini assurde non servono per tutto. Ciò che ha una logica si capisce: perché succede, come funziona. L'immagine serve per i dati che non hanno una logica: un nome, una data, una sigla, una formula, un elenco. Trasformare in immagine ogni frase stanca e fa perdere il filo del discorso."),
  ("E poi?", "Trasformare in immagini è solo il primo passo. Perché le immagini servano davvero, vanno messe in ordine per ritrovarle (satelliti 8 e 9) e ripassate per tenerle nel tempo (satellite 10)."),
 ],
 'aba-flessibile': [
  ("Che cos'è la creatività", "Una definizione spesso citata: creare è unire elementi che già esistono in combinazioni nuove e utili. È proprio ciò che fai quando colleghi due immagini in una scena: più ti alleni a trovare collegamenti, più le scene ti vengono rapide."),
  ("Il cervello lavora intero", "Si sente dire che l'emisfero sinistro è logico e il destro creativo. È una semplificazione: alcune funzioni sono più attive da un lato (per molti il linguaggio, a sinistra), ma logica e creatività usano tutte e due le metà, che lavorano sempre insieme."),
  ("Che cosa si allena davvero", "Non c'è un emisfero da allenare a parte. Si allena un'abitudine: produrre tante idee e collegarle in modi nuovi. Il brainstorming è l'esercizio più semplice per farlo, e bastano pochi minuti al giorno."),
  ("Il brainstorming", "«Tempesta del cervello»: tante idee diverse sullo stesso problema, in poco tempo. Due regole. Nessun giudizio: ogni idea, anche la più strana, si scrive. Quantità prima della qualità: meglio dieci idee mediocri che restare bloccati a cercarne una perfetta."),
  ("Le prime idee sono le più ovvie", "Se chiedi a molte persone tre parole a caso, tante rispondono «sole, cuore, amore». Le prime idee sono le associazioni più comuni, uguali per tutti. Quelle originali arrivano dopo, quando insisti."),
  ("Il momento del blocco", "Il brainstorming funziona davvero quando pensi «non mi viene più niente»: è lì che si allena la flessibilità. Per ripartire cambia punto di vista: la forma, il materiale, il peso, le dimensioni, chi usa l'oggetto."),
  ("Allenamento quotidiano", "Tieni un quaderno. Scegli un problema semplice, per esempio gli usi diversi di un elastico, e trova 10 soluzioni al giorno, sempre per lo stesso problema, per qualche settimana. Restare sullo stesso problema ti costringe a superare le idee facili."),
 ],
 'aba-codice': [
  ("Perché serve un sistema", "Sai costruire immagini e collegarle. Ma per ricordare 20 cose nell'ordine giusto serve un posto fisso per ogni posizione: come un armadio con 100 cassetti numerati, ognuno con la sua immagine sempre uguale."),
  ("Le 100 immagini dei numeri", "Ogni numero da 1 a 100 ha un'immagine fissa. Per ricordare il 7º elemento di una lista lo colleghi con una scena all'immagine del 7. Le immagini non si scelgono a caso: nascono da un codice che lega le cifre ai suoni."),
  ("Il codice fonetico", "Ogni cifra corrisponde a uno o più suoni consonantici:\n1 = T, D (tè, dado)\n2 = N, GN (neo, gnu)\n3 = M (amo)\n4 = R (re, oro)\n5 = L, GL (ali, aglio)\n6 = C e G dolci: ce, ci, ge, gi (ciao, gelo)\n7 = C e G duri: ca, co, cu, che, chi, ga, go, gu, ghe, ghi (chi, ago)\n8 = F, V (uva, via)\n9 = P, B (boa, ape)\n0 = S, Z, SC (sei, zio)", True),
  ("Tre regole", "1) Le vocali non contano: si guardano solo le consonanti. 2) Una doppia vale un solo suono: TUTA e TUTTA valgono tutte e due 11. 3) Conta il suono, non la lettera: la C di «casa» è dura (7), quella di «cena» è dolce (6); la H non si sente e non conta."),
  ("Esempi svolti", "CASA → C dura, S → 7 e 0 → 70.\nGATTO → G dura, TT → 7 e 1 → 71.\nGELO → G dolce, L → 6 e 5 → 65.\nDal numero alla parola: 14 → T o D + R → «toro»; 32 → M + N → «mina» (la mina della matita; «mano» no: la mano che saluta è già l'immagine del 6).\nLe vocali si aggiungono a piacere: scegli una parola concreta, che si vede.", True),
  ("Le immagini da 1 a 20", "1 tè · 2 neo · 3 «mio» (il tuo peluche) · 4 re · 5 leone (Leo) · 6 una mano che saluta (ciao) · 7 un go-kart (ka) · 8 un fungo (fo) · 9 il fiume Po · 10 tasso\n11 tetti · 12 tonno · 13 tema · 14 toro · 15 tela · 16 un insegnante (teacher) · 17 tacco · 18 tuffo · 19 topo · 20 naso", True),
  ("Lo schema che aiuta", "Da 1 a 9 ogni immagine comincia con un suono diverso. Da 10 a 19 cominciano tutte con T o D, perché la prima cifra è 1; da 20 a 29 con N o GN, perché la prima cifra è 2. La prima cifra dà sempre il primo suono."),
  ("Come impararle", "Un po' per volta, in una o due settimane. Per ogni immagine chiudi gli occhi 30 secondi e fissala nei dettagli: colore, forma, dimensione. Poi esercitati nei due sensi, dal numero all'immagine e dall'immagine al numero, finché il richiamo è rapido."),
 ],
 'aba-liste': [
  ("Il metodo in tre passi", "Per una lista ordinata: 1) guarda la posizione dell'elemento (1º, 2º, 3º…); 2) richiama l'immagine di quel numero; 3) collega immagine ed elemento con una scena assurda. Per ogni scena bastano 10–20 secondi."),
  ("Esempio svolto: una lista di cinque", "1 chiave → tè: una tazza di tè bollente con dentro una chiave che si scioglie come zucchero.\n2 zaino → neo: un neo gigante che si gonfia e diventa uno zaino.\n3 libro → «mio», il tuo peluche, che legge un libro enorme e si arrabbia girando le pagine.\n4 finestra → re: un re che salta fuori da una finestra, con la corona che vola via.\n5 gelato → leone: un leone che lecca un gelato più grande di lui.", True),
  ("Come si ricorda", "Si fa il percorso al contrario: pensi al numero, rivedi la sua immagine e la scena ti restituisce l'elemento. Ogni posizione è indipendente: puoi rispondere a «che cosa c'era al 4?» senza ripartire dall'inizio, e un vuoto non trascina via gli altri."),
  ("Due informazioni per posizione", "Se a ogni posizione servono due cose, per esempio un personaggio e la sua data, fai due scene in fila: immagine del numero → immagine del personaggio (dal suono del nome) → immagine della data (con il codice fonetico)."),
  ("Le date tonde", "Per un anno tondo, se il secolo è chiaro dal contesto, puoi togliere gli zeri finali.\n1800 → 18 → T-F → «tuffo», che è anche l'immagine del 18.\n1500 → 15 → T-L → «tela».\nAttenzione al codice: «tassa» ha i suoni T-S e vale 10, non 18.", True),
  ("Le mappe mentali", "Per avere la visione d'insieme di un argomento: l'argomento al centro del foglio, i sottoargomenti come rami, poi rami più piccoli. Usa parole chiave, colori e piccoli disegni, non frasi intere: la struttura si vede a colpo d'occhio."),
  ("Capire prima di memorizzare", "Quattro passaggi per studiare un paragrafo:\n1) Capisci: perché succede? Come funziona nella realtà? Trova un'analogia con qualcosa che conosci.\n2) Filtra i dati: nomi, date, sigle, formule, elenchi senza logica. Solo a quelli dai un'immagine assurda, agganciata al concetto appena capito.\n3) Spiega a libro chiuso, con parole tue, come se lo insegnassi.\n4) Nei giorni dopo ricostruisci a mente invece di rileggere (satellite 10).", True),
  ("Capire o ancorare?", "Prima di costruire un'immagine chiediti: questo ha una logica che so spiegare? Se sì, capiscilo e spiegalo. Se è un dato che potrebbe essere diverso senza cambiare il senso, come un nome, un numero o una sigla, ancoralo con un'immagine. Bastano pochi secondi, di solito una quindicina: è un'indicazione, non una regola."),
  ("Esempio svolto: l'azione revocatoria", "Il problema: un debitore, prima che i creditori si muovano, vende o regala i suoi beni per farli sparire. L'azione revocatoria permette al creditore di rendere quegli atti inefficaci verso di lui, così può ancora rivalersi su quei beni.\nQuesto si capisce: nessuna immagine.\nI dati senza logica sono il nome e il numero dell'articolo, il 2901 del codice civile. Il nome: un giudice che «revoca», strappando una valigia di soldi dalle mani del debitore in fuga. Il numero, con il codice fonetico: 29 = N-B → «nube», 01 = S-T → «seta». La valigia è avvolta in una nube di seta.", True),
  ("Quale strumento usare", "Un elenco preciso in cui l'ordine conta, come tappe, elementi o date: le 100 immagini dei numeri. Un argomento con parti collegate tra loro: la mappa mentale. Spesso si usano insieme, la mappa per la struttura e le immagini per i dettagli in ordine."),
 ],
 'aba-ripasso': [
  ("Capire non è ricordare", "Si può capire benissimo una lezione e, dopo qualche giorno, ricordarne poco. Capire è necessario, ma non basta: per ricordare nel tempo servono i ripassi, fatti al momento giusto e nel modo giusto."),
  ("La curva dell'oblio", "Senza ripasso si dimentica in fretta, soprattutto nelle prime ore e nei primi giorni; poi il calo rallenta. Quanto si perde cambia molto: dipende dal materiale e da quanto è chiaro e collegato a ciò che sai. Numeri come «l'80% in 24 ore» sono indicativi, non una legge."),
  ("I ripassi a intervalli", "Uno schema pratico: un ripasso dopo circa 10 minuti, uno dopo un giorno, uno dopo una settimana, uno dopo un mese. L'idea è ripassare prima che il ricordo svanisca. I ripassi sono brevi e via via più corti, perché ogni volta il ricordo si rafforza."),
  ("Ripassare provando a ricordare", "Il modo migliore di ripassare è provare a ricordare senza guardare: dire, scrivere, rifare la scena. Poi controlli che cosa mancava. Funziona più che rileggere, che dà la sensazione di sapere senza allenare il richiamo."),
  ("Il diario dei ripassi", "Appena memorizzi qualcosa di importante, segna subito le quattro date dei ripassi: tra 10 minuti, domani, tra una settimana, tra un mese. Se ne salti uno, fallo appena puoi e riprendi lo schema da lì."),
  ("Spiegalo a libro chiuso", "Dopo aver studiato, chiudi il libro e spiega l'argomento con parole tue, come se lo insegnassi a qualcuno, anche a voce alta e con i gesti. Dove ti blocchi, lì non avevi capito o non ricordavi. Mentre spieghi, le immagini che hai costruito fanno tornare i dettagli al momento giusto."),
  ("Il richiamo mirato", "Nei giorni dopo non rileggere tutto: prova a ricostruire il discorso a mente. Se ti blocchi su un passaggio logico, torna a capirlo e rifai l'esempio. Se ti sfugge un nome o un numero, l'immagine era debole: rendila più assurda e più vivida. Poi controlla sul libro che cosa mancava."),
  ("L'impegno con sé stessi", "Un autocontratto è un impegno scritto con te stesso. Un obiettivo concreto, con quando e come, si mantiene più facilmente di un buon proposito generico come «studierò di più». Scriverlo ti obbliga a renderlo preciso."),
  ("Le tre domande dell'autocontratto", "Quando userò le tecniche: quali materie, quali giorni, a che ora? Come terrò il diario dei ripassi? Che cosa farò se in una settimana non rispetto l'impegno? Scrivi le risposte in poche righe e rileggile una volta a settimana."),
  ("La prova finale", "Alla fine del livello c'è una prova: 10 elementi, 20 secondi ciascuno, da ricordare con le immagini dei numeri e le scene assurde. Confronta il risultato con il test di partenza, e poi ripassa anche questa lista con lo schema a intervalli."),
 ],
}


# ═════════ Pianeta 1 · Come funziona la memoria (lezioni 1–4) ═════════
P = 'aba-memoria'
S, A, T = 'aba-basi', 'bas', 'Le tre basi'
sat(S, 'Le tre basi della memoria: sensi, associazioni, emozioni', P, 1, 25, SCHEDE[S], "1. Trasforma l'informazione in qualcosa che si vede, si sente o si tocca.\n2. Collegala a qualcosa che sai già, facendole agire insieme.\n"
   "3. Rendila sorprendente, divertente o esagerata.\n4. Controlla: se chiudi gli occhi, la scena c'è?")
q(A, S, 1, T, "Devi ricordare la parola «mela». Quale rappresentazione mentale usa meglio la base dei sensi?",
  ["Ripetere «mela» dieci volte a voce alta", "Scrivere la parola in stampatello", "Immaginare una mela gigante, viola, che rotola giù da una scala facendo un tonfo a ogni gradino",
   "Pensare alla definizione «frutto del melo»"], 2,
  "Passo 1: la parola da sola è astratta.\nPasso 2: la terza la trasforma in qualcosa da vedere (gigante, viola) e da sentire (i tonfi).\nPasso 3: le altre restano parole o definizioni.",
  "Credere che ripetere basti.", concetto="Le tre basi: sensi, associazioni, emozioni. Immagine + collegamento + emozione = ricordo duraturo.", origine=L(1, '11–12'))
q(A, S, 1, T, "Devi collegare CANE e OMBRELLO. Quale scena usa meglio le associazioni?",
  ["Un cane e un ombrello uno accanto all'altro", "Un cane che apre un ombrello con la bocca e ci si ripara sotto mentre diluvia", "La parola «cane» scritta sull'ombrello",
   "Notare che le due parole hanno cinque e otto lettere"], 1,
  "Passo 1: le due immagini devono essere collegate.\nPasso 2: il collegamento è forte quando una agisce sull'altra: il cane usa l'ombrello.\nPasso 3: accostarle o scriverle non crea un legame.",
  "Accontentarsi di mettere le due cose vicine.", origine=L(1, '13–14'))
q(A, S, 1, T, "Quale combinazione rende un ricordo più duraturo?",
  ["Rileggere più volte lo stesso testo", "Studiare a lungo senza pause", "Copiare la pagina due volte", "Un'immagine, un collegamento con ciò che sai e un'emozione"], 3,
  "È la formula delle tre basi: sensi, associazioni, emozioni insieme. Rileggere e copiare lavorano solo sulle parole.", None, origine=L(1, 16))
for p, dom, opz, g, sp, tr in [
    (2, "Per ricordare che la capitale dell'Australia è Canberra, quale strategia usa tutte e tre le basi?",
     ["Ripetere «Australia, Canberra» finché non la sai", "Scriverla venti volte sul quaderno",
      "Immaginare un canguro che entra in una «camera» (Canberra suona simile) e ci trova una festa a sorpresa che lo fa saltare dalla gioia", "Leggere la voce dell'enciclopedia"], 2,
     "Il canguro è l'immagine dell'Australia (sensi), la camera viene dal suono di Canberra (associazione), la festa a sorpresa aggiunge l'emozione.", None),
    (2, "Quale di queste cose è più difficile da ricordare così com'è?",
     ["Una scena che hai vissuto con emozione", "Una serie di parole astratte senza legame tra loro", "Un luogo in cui sei stato in vacanza", "Una storia divertente che ti hanno raccontato"], 1,
     "Le parole astratte e isolate non hanno né immagine né collegamenti né emozione: sono proprio ciò che le tecniche devono trasformare.", None),
    (2, "Marta deve ricordare: latte, chiodi, rose. Quale scelta segue la base delle associazioni?",
     ["Legge la lista tre volte", "Conta le lettere di ogni parola", "Immagina il latte che schizza su un mazzo di rose inchiodato alla porta", "Mette le parole in ordine alfabetico"], 2,
     "Le tre cose sono unite in una sola scena in cui agiscono una sull'altra.", "Confondere l'ordine alfabetico con un collegamento."),
    (2, "Perché una scena divertente o esagerata aiuta a ricordare?",
     ["Le emozioni rendono il ricordo più saldo e più facile da ritrovare", "Il cervello registra solo ciò che fa ridere", "Si ricorda solo ciò che si vede", "Le scene esagerate sono più brevi"], 0,
     "È la terza base: l'emozione rafforza il ricordo. Non vuol dire che si ricordi solo ciò che fa ridere.", None),
    (2, "«Il problema non è la capacità, è l'organizzazione.» Che cosa vuol dire?",
     ["La memoria è quasi piena e va svuotata", "Conta come metti le informazioni in memoria, per poterle ritrovare", "Chi ha poca memoria non può migliorare", "Basta studiare più ore"], 1,
     "Lo spazio non manca: manca spesso un modo ordinato di depositare e ritrovare le informazioni.", None),
    (2, "Quale affermazione sulla memoria è corretta?",
     ["Contiene esattamente 280 quintilioni di bit", "Si riempie come un disco e poi cancella i ricordi vecchi",
      "Nessuno sa misurare con precisione quanto possa contenere, ma per lo studio non è un limite pratico", "Usiamo solo il 10% del cervello"], 2,
     "I numeri precisi sulla capacità del cervello non hanno basi solide; il «10%» è un mito. Il limite pratico è l'organizzazione, non lo spazio.", "Fidarsi di un numero preciso solo perché suona scientifico."),
    (3, "Devi ricordare il termine «mitocondrio», la parte della cellula che produce energia. Quale immagine è più utile?",
     ["La parola scritta in rosso", "La definizione ripetuta a voce alta", "Un eroe di un mito greco che porta batterie cariche in un condominio per accendere tutte le luci",
      "Una cellula qualsiasi, senza dettagli"], 2,
     "Il suono dà l'immagine (mito + condominio) e l'azione ricorda la funzione (portare energia). Sensi, associazione e un tocco di assurdo.", None),
    (3, "Quale scena rispetta tutte e tre le basi per collegare LIBRO e PIOGGIA?",
     ["Un libro bagnato sotto la pioggia", "La parola «pioggia» dentro un libro", "Pensare che libro e pioggia si trovano tutti e due in città",
      "Un libro enorme che si apre come un ombrello e ti ripara da una pioggia di gocce colorate che ti fanno ridere"], 3,
     "L'ultima ha l'immagine (libro enorme, gocce colorate), l'azione che collega (si apre e ripara) e l'emozione (ridere). La prima è un collegamento debole e senza emozione.", None),
    (3, "Luca dice: «Ho capito la lezione, quindi la ricorderò.» Che cosa gli manca?",
     ["Niente: capire basta", "Un modo per fissarla (immagini, collegamenti, emozione) e poi i ripassi", "Rileggerla tutta la sera prima", "Studiarla con la musica alta"], 1,
     "Capire è necessario ma non basta: senza un modo per fissare e ripassare, i dettagli si perdono in pochi giorni.", "Confondere capire con ricordare."),
    (3, "Hai cinque parole da ricordare in fretta. Quale approccio è più efficace?",
     ["Ripeterle in ordine finché non ti stanchi", "Scriverle una volta e non pensarci più", "Ricordarle una per una, separate", "Inventare una scena buffa in cui le cinque cose agiscono una sull'altra"], 3,
     "Una scena unica con azione ed emozione collega tutte e cinque le parole.", None),
]:
    q(A, S, p, T, dom, opz, g, sp, tr)

S, A, T = 'aba-attenzione', 'att', 'Attenzione e pause'
sat(S, 'Attenzione e pause', P, 2, 20, SCHEDE[S], "1. Scegli la durata del blocco (20–40 minuti) e metti un timer.\n2. Pausa di 5–10 minuti, in piedi, senza telefono.\n3. Dopo tre o quattro "
   "blocchi, una pausa più lunga.\n4. A fine giornata guarda che cosa ha funzionato e aggiusta.")
q(A, S, 1, T, "Hai due ore di studio nel pomeriggio. Quale piano segue l'indicazione della lezione?",
  ["Due ore di fila senza fermarsi", "Tre blocchi da circa 35 minuti, con 5–10 minuti di pausa tra uno e l'altro", "Dodici blocchi da 5 minuti",
   "Un'ora di studio e un'ora di pausa sui social"], 1,
  "Passo 1: 120 minuti.\nPasso 2: blocchi da 20–40 minuti con pause brevi: 3 × 35 = 105, più due pause da 7–8 minuti.\nPasso 3: due ore di fila superano di molto la "
  "durata utile; blocchi da 5 minuti sono troppo corti per entrare in un argomento.", "Pensare che più ore di fila diano più risultato.",
  concetto="Blocchi di 20–40 minuti e pause brevi, senza telefono: un'indicazione pratica, da adattare a sé.", origine=L(2, '12–13'))
q(A, S, 1, T, "Quale pausa è più utile tra due blocchi di studio?",
  ["Scorrere i social per 10 minuti", "Restare seduti a rileggere gli appunti", "Alzarsi, bere un bicchiere d'acqua e fare due passi per 5–10 minuti", "Guardare un episodio di una serie"], 2,
  "Movimento e niente schermi: la pausa stacca davvero e non si allunga. Rileggere non è una pausa; social e serie catturano l'attenzione e durano di più.", None, origine=L(2, 15))
for p, dom, opz, g, sp, tr in [
    (2, "Quanto dovrebbe durare una pausa breve tra due blocchi?", ["30 secondi", "5–10 minuti", "45 minuti", "Non serve fare pause"], 1,
     "Abbastanza per staccare, non tanto da perdere il filo.", None),
    (2, "Perché durante la pausa è meglio lasciare il telefono?",
     ["Consuma la batteria", "Fa dimenticare all'istante ciò che hai studiato", "Cattura l'attenzione con stimoli nuovi, allunga la pausa e rende più difficile ripartire", "È vietato dal regolamento"], 2,
     "Il problema non è un'«amnesia» immediata: è che notifiche e social portano via l'attenzione e la pausa si allunga.", "Scegliere l'opzione più drammatica."),
    (2, "Giulia studia quattro ore di fila e nell'ultima ora non le resta quasi niente. Che cosa le consigli?",
     ["Un caffè e continuare", "Dividere lo studio in blocchi di 20–40 minuti con pause brevi", "Studiare di notte", "Allungare a sei ore"], 1,
     "L'attenzione cala dopo un certo tempo: i blocchi con le pause la mantengono più a lungo.", None),
    (2, "«La pausa è tempo perso.» È vero?",
     ["Sì: ogni minuto va passato sui libri", "No: aiuta a mantenere l'attenzione nei blocchi successivi", "Sì, tranne la sera", "Dipende solo dalla materia"], 1,
     "Una pausa breve fa parte dello studio: senza, la concentrazione scende e le ultime ore rendono poco.", None),
    (2, "Quale segnale indica che è ora di una pausa?",
     ["Hai appena cominciato", "Stai capendo tutto senza fatica", "Rileggi la stessa riga più volte senza capirla", "Il timer segna 10 minuti"], 2,
     "È il segno tipico dell'attenzione che cala.", None),
    (2, "Durante la pausa, quale attività rischia di più di allungarla e di distrarti?", ["Camminare per casa", "Bere un bicchiere d'acqua", "Fare un po' di stretching", "Aprire le notifiche dei social"], 3,
     "Le notifiche portano altrove l'attenzione; le altre attività staccano senza catturarla.", None),
    (3, "Marco ha tre ore il martedì per matematica e storia. Quale piano è migliore?",
     ["Tre ore di matematica e storia solo se avanza tempo", "Blocchi di 30–40 minuti alternando le materie, con pause brevi e una pausa più lunga dopo tre blocchi",
      "Blocchi da 90 minuti", "Tutto il lavoro il giorno prima della verifica"], 1,
     "Blocchi della durata utile, pause brevi e una pausa più lunga dopo qualche blocco. Alternare le materie aiuta anche a non stancarsi.", None),
    (3, "La durata ideale di un blocco di studio è uguale per tutti?",
     ["Sì, esattamente 25 minuti", "Sì, 60 minuti", "No: 20–40 minuti è un'indicazione da provare e adattare", "Dipende solo dall'età"], 2,
     "È un punto di partenza pratico, non una regola esatta: ognuno trova la sua durata provando.", "Prendere un numero come legge."),
    (3, "Il giorno prima della prova, che cosa è più utile?",
     ["Studiare tutta la notte", "Rileggere tutto il libro una volta", "Bere molti caffè e studiare senza pause", "Ripassi brevi con pause e una notte di sonno regolare"], 3,
     "Il sonno aiuta a fissare ciò che si è studiato; ripassi brevi rendono più di una lettura lunga.", None),
    (3, "Hai 50 minuti prima di cena. Quale uso del tempo segue meglio le indicazioni?",
     ["Circa 40 minuti di studio e una pausa breve", "50 minuti senza pause e poi cena senza staccare", "10 minuti di studio e 40 di pausa", "Cinque blocchi da 10 minuti senza pause"], 0,
     "Un blocco della durata utile e una pausa: il resto del tempo resta libero.", None),
]:
    q(A, S, p, T, dom, opz, g, sp, tr)

S, A, T = 'aba-miti', 'miti', 'Falsi miti'
sat(S, 'Test di partenza e falsi miti sulla memoria', P, 3, 20, SCHEDE[S], "Davanti a un'affermazione sulla mente chiediti:\n1. Su quali prove si basa?\n2. Promette troppo (tutto, subito, per sempre)?\n"
   "3. Mi dice che sono «fatto in un modo» e non posso cambiare?\nSe sì, probabilmente è un mito.")
q(A, S, 1, T, "«Non ho fantasia: le tecniche con le immagini non fanno per me.» Qual è la risposta più corretta?",
  ["È vero: o si nasce creativi o no", "La fantasia si allena come un'abilità: con l'esercizio le immagini diventano più rapide e chiare",
   "Basta scegliere un'altra intelligenza e lasciar perdere le immagini", "Le immagini servono solo a chi ha l'intelligenza spaziale"], 1,
  "Passo 1: l'affermazione dice che la fantasia è fissa.\nPasso 2: la lezione mostra perché lo pensiamo (scuola, confronti, giudizi) e che invece si allena.\n"
  "Passo 3: le altre opzioni chiudono la porta a un'abilità che tutti possono esercitare.", "Credere che la fantasia sia un dono di pochi.",
  concetto="La fantasia si allena; le intelligenze multiple sono un modello utile, non una misura dimostrata.", origine=L(3, '9–11'))
q(A, S, 1, T, "Come va usato il modello delle intelligenze multiple?",
  ["Per trovare la propria unica intelligenza e studiare solo con quella", "Per decidere quali materie studiare e quali no",
   "Come un modo di ricordare che ognuno ha punti di forza diversi, non come una misura scientifica precisa", "Come un test che misura il quoziente intellettivo"], 2,
  "È un modello, utile per non giudicarsi con un solo metro. Non dice di studiare in un solo modo: le tecniche del corso uniscono più sensi.", None, origine=L(3, '12–14'))
for p, dom, opz, g, sp, tr in [
    (2, "«Usiamo solo il 10% del cervello.» Come la valuti?",
     ["Vera: il resto è di riserva", "Falsa: usiamo tutto il cervello, con aree diverse più attive in momenti diversi", "Vera solo da adulti", "Vera solo mentre dormiamo"], 1,
     "È uno dei miti più diffusi: non ha basi.", None),
    (2, "«La memoria è un dono: chi ce l'ha scarsa non può migliorare.» Come la valuti?",
     ["Vera", "Vera solo dopo i 18 anni", "Falsa: con metodo e ripasso si ricorda meglio", "Vera per i numeri, falsa per le parole"], 2,
     "Ricordare dipende molto da come si studia: le tecniche e i ripassi servono proprio a questo.", None),
    (2, "Qual è il modo più efficace per controllare se hai imparato un paragrafo?",
     ["Rileggerlo tre volte", "Sottolinearlo tutto", "Copiarlo sul quaderno", "Chiudere il libro e provare a ripeterlo o scriverlo a memoria"], 3,
     "Provare a ricordare senza guardare mostra che cosa sai davvero e rafforza il ricordo; rileggere dà solo l'impressione di sapere.", "Scambiare la familiarità con il ricordo."),
    (2, "Studiare rispondendo ai messaggi:",
     ["Allena il cervello a fare più cose", "Non cambia nulla", "Rallenta e rende lo studio meno efficace, perché l'attenzione salta da una cosa all'altra", "È il modo migliore per non annoiarsi"], 2,
     "Ogni volta che passi da una cosa all'altra perdi tempo e concentrazione.", None),
    (2, "A che cosa serve il test di partenza?",
     ["A dare un voto che conta per l'ammissione", "A vedere da dove parti, per fissare gli obiettivi e misurare i progressi", "A escludere chi va male", "A sapere quale intelligenza hai"], 1,
     "Non è una verifica: è una fotografia del punto di partenza.", None),
    (2, "«Studiare tutta la notte prima della prova è il modo migliore per ricordare.» Come la valuti?",
     ["Falsa: il sonno aiuta a fissare ciò che si è studiato", "Vera: si ricorda ciò che è più recente", "Vera se si beve caffè", "Vera solo per la matematica"], 0,
     "Rinunciare al sonno peggiora attenzione e memoria il giorno dopo.", None),
    (3, "Sara è brava in musica e meno nel disegno. Che cosa può fare con le tecniche del corso?",
     ["Usare solo la musica e lasciar perdere le immagini", "Rinunciare: le tecniche con le immagini non funzionano per lei",
      "Usare anche suoni e ritmi nelle sue scene mentali, e allenare intanto le immagini", "Smettere di studiare con le immagini"], 2,
     "Le tecniche combinano più sensi: i punti di forza aiutano, ma tutti possono allenare anche gli altri.", None),
    (3, "Quale di queste affermazioni è un mito?",
     ["Il sonno aiuta a fissare ciò che si è studiato", "Provare a ricordare senza guardare aiuta più che rileggere", "Le pause brevi aiutano l'attenzione",
      "Ognuno ha un solo modo di imparare e deve studiare solo in quel modo"], 3,
     "Le prime tre hanno buone prove; l'idea di un unico modo di imparare no.", None),
    (3, "Perché a scuola molti pensano di non essere creativi?",
     ["La creatività è rara", "Il cervello smette di essere creativo dopo i 12 anni", "La creatività si allena meno della logica e le idee strane vengono spesso giudicate subito",
      "La creatività dipende solo dall'emisfero destro"], 2,
     "Non manca la capacità: manca l'allenamento, e il giudizio immediato scoraggia.", None),
    (3, "Un sito promette: «Con questa tecnica ricorderai tutto, per sempre, in dieci minuti.» Come lo valuti?",
     ["È vero se lo dice un esperto", "Con sospetto: promette troppo e non dice su quali prove si basa", "È vero per chi ha già una buona memoria", "È vero se costa caro"], 1,
     "«Tutto, per sempre, subito» è il segnale tipico di un mito. Nessuna tecnica toglie il bisogno di esercizio e ripasso.", None),
]:
    q(A, S, p, T, dom, opz, g, sp, tr)

S, A, T = 'aba-calma', 'calma', 'Calma e ansia'
sat(S, 'Calma prima della prova', P, 4, 25, SCHEDE[S], "1. Prima di studiare: un paio di minuti di respiro lento o di silenzio.\n2. Prima della prova: 3–4 cicli di respiro lento e una frase come «sono "
   "attivato, sono pronto».\n3. Durante la prova, se ti blocchi: un respiro lento, rileggi la domanda una volta, poi decidi e vai avanti.")
q(A, S, 1, T, "Quale sequenza descrive la respirazione 4-7-8?",
  ["Inspira fino a 8, trattieni fino a 7, espira fino a 4", "Inspira contando fino a 4, trattieni fino a 7, espira lentamente fino a 8, per 3–4 cicli",
   "Inspira ed espira velocemente 4, 7 e 8 volte", "Trattieni il respiro per 4, 7 e 8 secondi di fila"], 1,
  "Passo 1: inspirazione breve (4).\nPasso 2: una pausa (7).\nPasso 3: espirazione lunga e lenta (8). Il punto è che l'espirazione sia più lunga dell'inspirazione.",
  None, concetto="L'ansia è attivazione da interpretare; la respirazione lenta a molti aiuta a calmarsi, senza promesse sul risultato.", origine=L(4, '17–18'))
q(A, S, 1, T, "Prima della prova senti il cuore battere forte. Quale pensiero ti aiuta di più?",
  ["«Andrà male»", "«Devo eliminare subito l'ansia, altrimenti non posso cominciare»", "«Sono attivato: il mio corpo si sta preparando»", "«Se ho l'ansia, vuol dire che non sono preparato»"], 2,
  "Passo 1: il segnale del corpo è lo stesso.\nPasso 2: cambia l'interpretazione: attivazione invece di minaccia.\nPasso 3: cercare di eliminarla del tutto, o leggerla come un cattivo segno, la aumenta.",
  "Pensare che l'ansia vada eliminata prima di cominciare.", origine=L(4, '14–16'))
q(A, S, 1, T, "Quale sottofondo è più adatto mentre leggi e ripeti un capitolo?",
  ["Canzoni con il testo che conosci a memoria", "La televisione accesa", "Musica ad alto volume per restare sveglio", "Musica calma, senza parole e a basso volume, se ti aiuta; altrimenti il silenzio"], 3,
  "Le parole cantate e la tv competono con la lettura. Una musica calma senza parole aiuta alcuni; altri stanno meglio in silenzio: dipende da te.", None, origine=L(4, '10–12'))
for p, dom, opz, g, sp, tr in [
    (2, "Che effetto ha una tensione molto forte sullo studio e sulla prova?",
     ["Migliora sempre la memoria", "Nessun effetto", "Rende più difficile concentrarsi e richiamare ciò che sai", "Fa dimenticare per sempre ciò che si è studiato"], 2,
     "Un po' di attivazione aiuta; troppa tensione blocca l'accesso a ciò che sai, ma non lo cancella.", None),
    (2, "In che cosa consiste il rilassamento dei muscoli insegnato a lezione?",
     ["Stare immobili trattenendo il respiro", "Contrarre un gruppo di muscoli per qualche secondo e poi rilasciarlo, un gruppo dopo l'altro", "Fare esercizi intensi per stancarsi", "Massaggiarsi le tempie"], 1,
     "Alternare tensione e rilascio aiuta ad accorgersi della tensione e a scioglierla.", None),
    (2, "Per esercizi di matematica con molti passaggi, che cosa conviene di solito?",
     ["Lavorare in silenzio o quasi", "Canzoni con il testo", "La televisione accesa", "Musica ad alto volume"], 0,
     "Per i calcoli serve tutta l'attenzione: il silenzio di solito aiuta.", None),
    (2, "Qual è l'obiettivo con l'ansia da prestazione?",
     ["Eliminarla del tutto prima di iniziare", "Ignorare i segnali del corpo", "Usarla come energia e tenerla a un livello gestibile", "Non pensare mai alla prova"], 2,
     "L'ansia è energia: va indirizzata, non combattuta.", None),
    (2, "Se trattenere il respiro per 7 secondi ti dà fastidio, che cosa fai?",
     ["Lo trattieni ancora più a lungo", "Respiri velocemente", "Rinunci a ogni tecnica di respirazione", "Accorci i tempi, tenendo l'espirazione più lunga dell'inspirazione"], 3,
     "I numeri non sono sacri: conta respirare lentamente, con un'espirazione lunga.", None),
    (2, "Durante la prova resti bloccato su una domanda e senti salire l'agitazione. Che cosa fai?",
     ["Fai un respiro lento, rileggi la domanda una volta e, se resti bloccato, decidi e vai avanti", "Resti sulla domanda finché non la risolvi", "Rispondi a caso a tutte le domande successive",
      "Pensi a quanto sarebbe grave andare male"], 0,
     "Nel test non si torna indietro: un respiro per ritrovare la calma, poi una scelta. Restare fermi costa tempo a tutte le altre domande.", None),
    (3, "Quale affermazione sulla respirazione lenta è corretta?",
     ["Garantisce un punteggio più alto", "Porta il cervello in uno stato speciale in cui si impara di più", "A molte persone aiuta a calmarsi, ma non garantisce un risultato migliore", "Funziona solo con la musica"], 2,
     "È un modo per ritrovare la calma; non ci sono prove che da sola migliori il punteggio.", "Credere alle promesse sugli «stati» del cervello."),
    (3, "Quale affermazione sulla musica durante lo studio è più corretta?",
     ["La musica a 60 battute al minuto attiva un'onda del cervello che fa imparare di più", "Qualsiasi musica migliora la memoria",
      "Dipende dalla persona e dal compito: una musica calma senza parole aiuta alcuni, altri studiano meglio in silenzio", "La musica fa sempre male"], 2,
     "Non ci sono prove di una musica che «attivi» l'apprendimento: conta ciò che aiuta te a restare concentrato.", None),
    (3, "La mattina della prova, quale scelta è più sensata?",
     ["Ripassare tutto fino all'ultimo secondo, senza pause", "Bere tre caffè", "Pensare a tutte le cose che possono andare storte",
      "Aver dormito il giusto, arrivare in anticipo e fare qualche ciclo di respiro lento prima di iniziare"], 3,
     "Sonno, tempo per ambientarsi e un modo per calmarsi: niente fretta e niente agitazione in più.", None),
    (3, "Quale coppia mostra lo stesso segnale del corpo letto in due modi diversi?",
     ["«Mi tremano le mani: andrà male» / «Mi tremano le mani: sono carico»", "«Ho fame» / «Ho sete»", "«Sono stanco» / «Sono riposato»", "«La domanda è facile» / «La domanda è difficile»"], 0,
     "Stesso segnale, due interpretazioni: la seconda trasforma l'agitazione in energia.", None),
]:
    q(A, S, p, T, dom, opz, g, sp, tr)

# ═════════ Pianeta 2 · Immagini e associazioni (lezioni 5–7) ═════════
P = 'aba-immagini'
S, A, T = 'aba-sensi', 'sensi', 'Visualizzare'
sat(S, 'Visualizzare con tutti i sensi', P, 5, 25, SCHEDE[S], "Per ogni immagine chiediti:\n1. Com'è? Colore, forma, dimensione.\n2. Che suono fa?\n3. Che odore, che sapore?\n4. Che cosa sento al tatto?\n"
   "5. Si muove?")
q(A, S, 1, T, "Pensa alla parola PIZZA. Quale rappresentazione usa più sensi?",
  ["La parola PIZZA scritta in grande", "Un triangolo giallo", "La ricetta della pizza",
   "Una pizza fumante: il profumo di basilico, il filo di mozzarella che si allunga, il cornicione che scrocchia sotto i denti"], 3,
  "Passo 1: la parola e il triangolo sono solo visivi e poveri di dettagli.\nPasso 2: l'ultima unisce vista, olfatto, tatto, udito e gusto.\nPasso 3: più sensi, più strade per ritrovare il ricordo.",
  None, concetto="Visualizzare = rappresentarsi qualcosa con qualunque senso. Combinare i sensi rende la scena più forte.", origine=L(5, '4–6'))
q(A, S, 1, T, "Tre studenti immaginano un albero: uno lo vede, uno sente le foglie al vento, uno sente la corteccia ruvida sotto le dita. Chi ha visualizzato?",
  ["Solo chi lo ha visto", "Solo chi lo ha toccato", "Tutti e tre: hanno costruito una scena con sensi diversi", "Nessuno dei tre"], 2,
  "Visualizzare non è solo vedere: il fine è una scena mentale chiara, con qualunque senso.", "Pensare che visualizzare sia solo «vedere».", origine=L(5, '8–9'))
q(A, S, 1, T, "Che cosa dicono le ricerche sul «canale dominante» (visivo, uditivo, cinestesico)?",
  ["Ognuno deve trovare il suo canale e studiare solo con quello", "Chi è visivo non può usare i suoni", "Il canale dominante si misura con un test preciso",
   "Non mostrano che studiare solo nel canale preferito faccia imparare di più: combinare i sensi aiuta tutti"], 3,
  "Si possono avere preferenze, ma l'idea di un solo canale su cui puntare non ha prove. Le scene più forti usano più sensi.", "Credere di dover studiare in un solo modo.",
  origine=L(5, '11–12') + ' (corretto: nella slide il canale dominante era da scoprire)')
for p, dom, opz, g, sp, tr in [
    (2, "Per ricordare la parola «campana», quale dettaglio aggiunge un senso diverso dalla vista?",
     ["La campana è di bronzo", "La campana è grande", "Il DONG fortissimo che ti vibra nel petto", "La campana è appesa in alto"], 2,
     "Il suono e la vibrazione aggiungono udito e tatto a un'immagine solo visiva.", None),
    (2, "Ripensi a una giornata al mare. Quale dettaglio riguarda il tatto?", ["Il blu dell'acqua", "Il rumore delle onde", "La sabbia calda sotto i piedi", "Il profumo della crema solare"], 2,
     "Gli altri sono vista, udito e olfatto: tutti utili, insieme ancora di più.", None),
    (2, "Visualizzare vuol dire solo vedere con la mente?",
     ["Sì, i suoni non c'entrano", "No: vuol dire rappresentarsi qualcosa con qualunque senso", "Sì, ma solo a occhi chiusi", "No: vuol dire disegnare"], 1,
     "Immagini, suoni, odori e sensazioni sono tutti modi di visualizzare.", None),
    (2, "Come alleni la visualizzazione ogni giorno?",
     ["Leggendo più in fretta", "Guardando foto sul telefono", "Scegliendo un oggetto e immaginandolo per 30 secondi con più dettagli possibile: colore, forma, peso, suono", "Ripetendo parole a voce alta"], 2,
     "È l'esercizio della lezione: breve, quotidiano, con più sensi.", None),
    (2, "Paolo dice di essere «uditivo» e per questo non usa mai immagini. Che cosa gli consigli?",
     ["Di continuare solo con i suoni", "Di aggiungere ai suoni anche immagini e sensazioni: più sensi rendono la scena più forte", "Di smettere di usare i suoni", "Di fare un test per esserne sicuro"], 1,
     "Una preferenza non è un limite: combinare i sensi aiuta anche chi preferisce i suoni.", None),
    (2, "Quale scena è più forte per ricordare «limone»?",
     ["Un limone", "La parola «limone» in giallo", "Un frutto qualsiasi", "Un limone giallo brillante che spremi: l'odore acido, il succo che ti schizza negli occhi e te li fa strizzare"], 3,
     "Vista, olfatto, tatto e un'emozione (il fastidio del succo negli occhi).", None),
    (3, "Stai studiando la presa della Bastiglia. Quale modo di rappresentarla usa più sensi?",
     ["Leggere tre volte il paragrafo", "Immaginare la folla che grida, i tamburi, il fumo che fa tossire e le pietre fredde delle mura", "Scrivere la data in rosso", "Guardare la cartina della Francia"], 1,
     "Udito, olfatto, tatto e vista insieme: la scena diventa memorabile.", None),
    (3, "Un'immagine generica («un animale», «una persona qualsiasi») rispetto a una precisa:",
     ["Si ricorda allo stesso modo", "Si ricorda meglio perché è più semplice", "Si ricorda peggio: meglio una specie precisa con un colore preciso, o una persona che conosci", "Non si può visualizzare"], 2,
     "Le immagini precise e dettagliate lasciano una traccia più chiara.", None),
    (3, "Quale affermazione è corretta?",
     ["Ognuno ha un solo canale e deve usare solo quello", "Tutti usano tutti i sensi: si possono avere preferenze, ma combinarli aiuta",
      "Il canale si sceglie una volta per tutte", "I sensi non c'entrano con la memoria"], 1,
     "È il punto della lezione, con la correzione sul «canale dominante».", None),
    (3, "In che ordine conviene costruire una scena da ricordare?",
     ["Prima la definizione, poi l'immagine", "Chiudere gli occhi, fissare colore e forma, aggiungere suono, odore e tatto, poi il movimento", "Scrivere la parola, poi leggerla", "Partire dal movimento e togliere i dettagli"], 1,
     "Si parte dall'immagine precisa e si aggiungono gli altri sensi e l'azione.", None),
]:
    q(A, S, p, T, dom, opz, g, sp, tr)

S, A, T = 'aba-assurdo', 'sce', 'Scene assurde'
sat(S, 'Immagini assurde, in movimento, vivide, e le parole astratte', P, 6, 30, SCHEDE[S], "1. Trova un'immagine precisa per ogni parola (se è astratta, partendo dal suono).\n2. Falle agire una sull'altra.\n3. Cambia le dimensioni e "
   "aggiungi movimento.\n4. Aggiungi un'emozione.\n5. Tieni la scena davanti agli occhi per 10–20 secondi.")
q(A, S, 1, T, "Devi collegare ELEFANTE e CABARET. Quale scena usa tutti e tre gli ingredienti (fuori misura, in azione, vivida)?",
  ["Un elefante seduto in un teatro", "Un elefante enorme fermo davanti a un locale", "Un elefantino piccolo come un gatto che balla scatenato vestito da ballerina di cabaret, con il boa di piume",
   "La parola «cabaret» scritta sulla pancia di un elefante"], 2,
  "Passo 1: fuori misura: piccolo come un gatto.\nPasso 2: in azione: balla scatenato.\nPasso 3: vivida: il costume e il boa la rendono buffa. Le altre sono ferme o solo accostate.",
  None, concetto="Scena assurda: fuori misura, in azione, vivida; e soprattutto le immagini agiscono una sull'altra.", origine=L(6, '6–10'))
q(A, S, 1, T, "Devi collegare MELA e OMBRELLO. Quale scena è migliore?",
  ["Una mela e un ombrello sul tavolo della cucina", "Un ombrello rosso come una mela", "Pensare che tutti e due si comprano al mercato",
   "Una mela gigante che apre un ombrello e vola via con il vento, mentre tu la rincorri ridendo"], 3,
  "Passo 1: la mela agisce sull'ombrello (lo apre).\nPasso 2: dimensioni fuori misura e movimento (vola via).\nPasso 3: l'emozione (rincorrerla ridendo). Il colore in comune è un legame debole e fermo.",
  "Accontentarsi di un legame logico o di un colore in comune.", origine=L(6, 11))
q(A, S, 1, T, "Devi ricordare il cognome «Gronchi». Che cosa fai?",
  ["Ripeti le lettere G-R-O-N-C-H-I", "Cerchi che cosa significa il cognome", "Cerchi nel suono una parola con un'immagine, «granchio», e immagini un granchio", "Lo scrivi dieci volte"], 2,
  "Passo 1: il cognome non ha un'immagine propria.\nPasso 2: si lavora sul suono, non sul significato.\nPasso 3: «granchio» è quasi uguale e si vede subito.", None, origine=L(6, '16–17'))
q(A, S, 1, T, "Devi ricordare «Kanchenjunga», una delle montagne più alte del mondo. Come lo trasformi in immagine?",
  ["Lo dividi in suoni noti: «cancello» + «ninja», e immagini un ninja che salta un cancello in cima a una montagna", "Lo leggi lettera per lettera", "Pensi a una montagna qualsiasi",
   "Cerchi la traduzione del nome"], 0,
  "Le parole lunghe si spezzano in pezzi che suonano come parole note; poi i pezzi si collegano in una scena. La montagna ricorda che cos'è.", None, origine=L(6, 18))
for p, dom, opz, g, sp, tr in [
    (2, "Devi collegare TRENO e FRENO. Quale scena è migliore?",
     ["Un treno fermo in stazione", "Un treno minuscolo che frena di colpo e fa schizzare in aria i passeggeri come popcorn", "Un treno normale che frena normalmente", "Notare che treno e freno fanno rima"], 1,
     "Fuori misura, azione ed emozione in una sola scena; la rima aiuta poco da sola.", None),
    (2, "«Un elefante minuscolo seduto immobile su una sedia.» Che cosa manca alla scena?", ["Le dimensioni fuori misura", "Il colore", "L'azione: farlo muovere", "Niente"], 2,
     "Il paradosso delle dimensioni c'è; manca il movimento, che rende la scena molto più forte.", None),
    (2, "Quale immagine è più adatta a una scena da ricordare?",
     ["Una donna con un cappello", "Una persona qualsiasi", "Un cappello", "Tua zia Lucia con un cappello di paglia enorme che le cade sugli occhi"], 3,
     "Una persona precisa che conosci e un dettaglio fuori misura in azione.", None),
    (2, "Devi ricordare «Mesopotamia», la regione tra due fiumi. Quale immagine parte bene dal suono?",
     ["Un deserto qualsiasi", "«Mezzo» + «potami»: mezzo ippopotamo che nuota tra due fiumi", "La parola scritta su una cartina", "Un fiume"], 1,
     "Il suono dà l'immagine e l'azione ricorda anche il significato (tra due fiumi).", None),
    (2, "Devi collegare PIRAMIDE e PERA. Quale scena è migliore?",
     ["Una pera vicino a una piramide", "Una piramide a forma di pera", "Una pera gigante che si arrampica sulla piramide e la fa crollare a forza di saltare", "Pensare a un viaggio in Egitto"], 2,
     "La pera agisce sulla piramide, con dimensioni fuori misura ed effetto spettacolare.", None),
    (2, "Devi ricordare il cognome «Pascoli». Quale immagine nasce dal suono?", ["Un poeta qualsiasi", "Un pascolo pieno di pecore", "Una penna", "Un libro di poesie"], 1,
     "Il cognome suona come «pascoli»: un'immagine pronta.", None),
    (3, "Perché le due immagini devono agire una sull'altra?",
     ["Perché così la scena è più breve", "Perché un'interazione crea un collegamento: quando ne ricordi una, torna anche l'altra", "Perché è più facile disegnarla", "Non è importante"], 1,
     "Due immagini solo vicine restano separate; se una agisce sull'altra, diventano un'unica scena.", None),
    (3, "Devi ricordare «Termopili». Quale immagine parte dal suono?",
     ["Un campo di battaglia qualsiasi", "La parola su un libro di storia", "«Termo» + «pile»: un termosifone fatto di pile che scalda dei soldati infreddoliti", "Un soldato"], 2,
     "Spezzare la parola in pezzi con un'immagine e unirli in un'azione.", None),
    (3, "Una scena vivida deve essere per forza divertente?",
     ["Sì, sempre", "No: serve un'emozione forte, anche sorpresa o un po' di disgusto, purché ti colpisca", "No: deve essere neutra", "Sì, altrimenti non funziona"], 1,
     "Conta l'intensità dell'emozione, non il tipo.", None),
    (3, "Hai trasformato in immagini dieci termini di biologia. Hai finito?",
     ["Sì: le immagini restano per sempre", "Sì, se le immagini erano belle", "No: ora vanno ordinate e ripassate, altrimenti si perdono", "No: vanno riscritte a parole"], 2,
     "Trasformare è il primo passo: servono un ordine per ritrovarle e i ripassi per tenerle.", "Credere che un'immagine da sola basti per sempre."),
    (2, "Stai studiando perché il ghiaccio galleggia sull'acqua. Che cosa conviene trasformare in un'immagine assurda?",
     ["Ogni frase del paragrafo", "Niente, se il motivo è chiaro: si capisce e si spiega con il ragionamento", "Solo la parola «acqua»", "Tutto, perché le immagini si ricordano sempre meglio"], 1,
     "Un meccanismo che ha una logica si ricorda capendolo; l'immagine serve per i dati che una logica non ce l'hanno.", "Trasformare tutto in immagini."),
    (3, "Leggi: «La fotosintesi avviene nei cloroplasti, grazie alla clorofilla». Che cosa conviene fare?",
     ["Un'immagine assurda per ogni parola della frase", "Ripetere la frase dieci volte", "Capire che cosa fa la fotosintesi e perché serve la luce; poi, solo se i nomi non restano, un'immagine per «cloroplasti»",
      "Fare subito le immagini e capire dopo"], 2,
     "Prima il significato; l'immagine solo per il termine che non resta da solo.", None),
]:
    q(A, S, p, T, dom, opz, g, sp, tr)

S, A, T = 'aba-flessibile', 'fle', 'Brainstorming'
sat(S, 'Pensare in modo flessibile: il brainstorming', P, 7, 25, SCHEDE[S], "1. Scegli il problema e metti un timer di 3 minuti.\n2. Scrivi tutto, senza giudicare.\n3. Al blocco, cambia punto di vista: forma, materiale, "
   "peso, dimensioni, chi lo usa.\n4. Solo alla fine scegli le idee migliori.")
q(A, S, 1, T, "Durante un brainstorming sui modi di usare una graffetta, un compagno propone «usarla come antenna per una formica». Che cosa fai?",
  ["La scrivi come tutte le altre: durante il brainstorming non si giudica", "La scarti perché è ridicola", "La correggi con un'idea più seria", "Interrompi per discuterla"], 0,
  "Passo 1: prima regola: nessun giudizio.\nPasso 2: le idee strane spesso aprono strade nuove.\nPasso 3: si sceglie solo alla fine.",
  "Giudicare le idee mentre nascono.", concetto="Brainstorming: nessun giudizio, quantità prima della qualità; il momento del blocco è quello che allena.", origine=L(7, '12–15'))
q(A, S, 1, T, "Dopo due minuti pensi: «Non mi viene più niente.» Che cosa conviene fare?",
  ["Fermarti: le idee sono finite", "Cambiare problema", "Copiare le idee degli altri", "Continuare: è il momento che allena di più; prova a cambiare punto di vista (forma, materiale, dimensioni)"], 3,
  "Passo 1: le prime idee sono le più ovvie.\nPasso 2: il blocco segna la fine delle idee facili.\nPasso 3: cambiare punto di vista ne fa nascere di nuove.", None, origine=L(7, 13))
q(A, S, 1, T, "Quale affermazione sugli emisferi del cervello è corretta?",
  ["Il sinistro è logico, il destro creativo, e la scuola allena solo il sinistro", "Le tecniche con le immagini usano solo l'emisfero destro",
   "Logica e creatività usano tutte e due le metà del cervello, che lavorano sempre insieme", "Si può allenare un emisfero alla volta"], 2,
  "La divisione netta tra emisfero logico e creativo è una semplificazione senza basi: il cervello lavora intero.", "Credere al mito del cervello diviso.",
  origine=L(7, '5–9') + ' (corretto: nella slide emisfero sinistro logico e destro creativo)')
for p, dom, opz, g, sp, tr in [
    (2, "Quali sono le due regole del brainstorming?",
     ["Poche idee ma buone; discuterle subito", "Nessun giudizio; quantità prima della qualità", "Una sola idea a testa; votare la migliore", "Idee solo realistiche; tempo illimitato"], 1,
     "Senza giudizio e puntando sul numero, le idee arrivano più in fretta e più varie.", None),
    (2, "Tra queste idee per usare un mattone, quale nasce dal pensare al suo peso?",
     ["Dipingerlo come decorazione", "Usarlo come gradino", "Tenere ferma una tenda al vento", "Sbriciolarlo per fare un sentiero rosso"], 2,
     "Le altre nascono dall'aspetto, dalla forma e dal materiale: cambiare punto di vista dà idee diverse.", None),
    (2, "Perché le prime idee sono spesso uguali per tutti (come «sole, cuore, amore»)?",
     ["Perché sono le migliori", "Perché vengono prima le associazioni più comuni; quelle originali arrivano insistendo", "Perché il cervello ne produce solo tre", "Perché si copiano"], 1,
     "Le prime associazioni sono le più frequenti; l'originalità arriva dopo.", None),
    (2, "Quale allenamento suggerisce la lezione?",
     ["10 soluzioni al giorno allo stesso problema, per qualche settimana", "Un problema diverso ogni giorno", "Una soluzione perfetta a settimana", "Leggere idee già pronte"], 0,
     "Restare sullo stesso problema costringe a superare le idee facili.", None),
    (2, "Quale definizione di creatività usa la lezione?",
     ["Inventare qualcosa dal nulla", "Avere talento artistico", "Unire elementi che già esistono in combinazioni nuove e utili", "Fare cose strane"], 2,
     "La creatività come combinazione: proprio ciò che serve per collegare immagini.", None),
    (2, "Che cosa c'entra il brainstorming con le tecniche di memoria?",
     ["Niente", "Allena a trovare in fretta collegamenti e immagini nuove, che servono per le scene da ricordare", "Sostituisce i ripassi", "Serve solo per i temi"], 1,
     "Le scene assurde sono collegamenti nuovi tra immagini: più ti alleni, più ti vengono rapide.", None),
    (3, "Quando si valutano le idee di un brainstorming?", ["Una alla volta, appena escono", "Mai", "Alla fine, dopo averle raccolte tutte", "Prima di cominciare"], 2,
     "Giudicare durante blocca il flusso; si sceglie alla fine.", None),
    (3, "Anna in tre minuti scrive quattro idee e si ferma perché le altre le sembrano stupide. Che cosa ha sbagliato?",
     ["Ha scritto troppe idee", "Ha giudicato le idee mentre le produceva", "Ha scelto un problema troppo facile", "Niente"], 1,
     "Ha violato la regola del «nessun giudizio» e si è fermata prima del momento che allena.", None),
    (3, "Quale frase sulla creatività è un mito?",
     ["La creatività si allena", "Dipende dall'emisfero destro: chi è logico non può essere creativo", "Si può essere creativi anche in matematica", "Le idee nuove nascono spesso combinando cose note"], 1,
     "Le altre tre sono coerenti con la lezione; il cervello diviso è un mito.", None),
    (3, "Devi trovare un'immagine per la parola «inflazione». Come ne trovi molte tra cui scegliere?",
     ["Usi la prima che ti viene", "Lasci perdere: è una parola astratta", "Copi la definizione",
      "Fai un breve brainstorming sul suono e sul significato, senza scartare nulla, e poi scegli la più vivida (per esempio un pallone che si gonfia come i prezzi)"], 3,
     "Il brainstorming produce più candidati; la scelta viene dopo.", None),
]:
    q(A, S, p, T, dom, opz, g, sp, tr)

# ═════════ Pianeta 3 · Sistemi per ricordare e ripasso (lezioni 8–10) ═════════
P = 'aba-sistemi'
S, A, T = 'aba-codice', 'cod', 'Codice fonetico'
sat(S, 'Il codice fonetico dei numeri e le 100 immagini', P, 8, 35, SCHEDE[S], "Dalla parola al numero: togli le vocali, ascolta le consonanti, le doppie valgono una, converti.\nDal numero alla parola: trova i suoni, aggiungi "
   "vocali a piacere, scegli una parola concreta che si vede.")
q(A, S, 1, T, "Quali numeri corrispondono a TUTA e a TUTTA?", ["11 e 111", "11 e 11", "1 e 11", "12 e 11"], 1,
  "Passo 1: si tolgono le vocali: T-T e T-TT.\nPasso 2: la doppia conta come un suono solo.\nPasso 3: T = 1, quindi tutte e due valgono 11.", "Contare la doppia come due suoni.",
  concetto="Codice fonetico: le cifre sono suoni consonantici; le vocali non contano, le doppie valgono uno, conta il suono.", origine=L(8, '7–9'))
q(A, S, 1, T, "Quale numero corrisponde a CASA?", ["60", "70", "07", "700"], 1,
  "Passo 1: consonanti: C e S.\nPasso 2: la C di «casa» è dura (suono K): 7. La S: 0.\nPasso 3: 70. Con una C dolce (come in «cena») sarebbe stato 6.", "Confondere C dura e C dolce.",
  origine=L(8, 10))
q(A, S, 1, T, "Quale parola corrisponde al numero 14?", ["Tetto", "Tana", "Toro", "Tela"], 2,
  "Passo 1: 1 = T o D, 4 = R.\nPasso 2: servono le consonanti T e R, con vocali a piacere.\nPasso 3: toro (T-R). Tetto è 11, tana 12, tela 15.", None, origine=L(8, '11 e 16'))
for p, dom, opz, g, sp, tr in [
    (2, "Quale numero corrisponde a GATTO?", ["71", "711", "17", "61"], 0, "G dura = 7, TT = un suono, 1: 71.", "Contare la doppia come due suoni."),
    (2, "Quale numero corrisponde a PANE?", ["29", "92", "82", "920"], 1, "P = 9, N = 2: 92. Le vocali non contano.", None),
    (2, "Quale numero corrisponde a GELO?", ["75", "56", "65", "650"], 2, "La G di «gelo» è dolce: 6. L = 5: 65.", "Prendere la G dolce per dura."),
    (2, "Quale numero corrisponde a NAVE?", ["24", "82", "29", "28"], 3, "N = 2, V = 8: 28.", None),
    (2, "Quale parola corrisponde al numero 32?", ["Mare", "Nome", "Lama", "Mina"], 3, "3 = M, 2 = N: mina. Mare è 34, nome 23, lama 53.", None),
    (2, "Perché le immagini da 10 a 19 cominciano tutte con T o D?",
     ["Per caso", "Perché la prima cifra è 1, che corrisponde ai suoni T e D", "Perché sono più facili", "Perché sono le prime dieci"], 1,
     "La prima cifra dà il primo suono: per questo da 20 a 29 cominciano con N.", None),
    (3, "Quale numero corrisponde a CHIESA?", ["60", "760", "70", "07"], 2, "CH è un suono solo, duro: 7. S = 0: 70, come CASA.", "Contare C e H come due suoni."),
    (3, "Quale numero corrisponde a CIGNO?", ["72", "62", "672", "26"], 1, "La C di «cigno» è dolce: 6. GN è un suono solo: 2. Quindi 62.", "Separare G e N."),
    (3, "Quale parola corrisponde al numero 85?", ["Lava", "Fiume", "Vela", "Pala"], 2, "8 = F o V, 5 = L: vela. Lava è 58, fiume 83, pala 95.", None),
    (3, "Quale numero corrisponde a BOTTIGLIA?", ["9115", "915", "9175", "195"], 1, "B = 9, TT = 1, GL = 5 (un suono solo): 915.", "Leggere GL come G + L."),
]:
    q(A, S, p, T, dom, opz, g, sp, tr)

S, A, T = 'aba-liste', 'lis', 'Liste e mappe'
sat(S, 'Ricordare liste, sequenze e mappe mentali', P, 9, 30, SCHEDE[S], "1. Numera la lista.\n2. Per ogni posizione richiama l'immagine del numero.\n3. Costruisci la scena con l'elemento (10–20 secondi).\n"
   "4. Alla fine verifica in ordine sparso: «che cosa c'era al 3? e al 5?».")
q(A, S, 1, T, "Lista: 1 chiave, 2 zaino, 3 libro, 4 finestra, 5 gelato. Per la posizione 3 (libro), quale scena usa il metodo?",
  ["Un libro sul tavolo", "Il re (immagine del 4) che legge un libro", "Il tuo peluche (immagine del 3, «mio») che legge un libro enorme e si arrabbia girando le pagine",
   "Ripetere «tre, libro» dieci volte"], 2,
  "Passo 1: posizione 3.\nPasso 2: immagine del 3: «mio», il tuo peluche.\nPasso 3: scena assurda tra peluche e libro. Il re è l'immagine del 4: posizione sbagliata.",
  "Usare l'immagine di un altro numero.", concetto="Lista ordinata: posizione → immagine del numero → scena con l'elemento.", origine=L(9, '4–8'))
q(A, S, 1, T, "Qual è il primo passo per memorizzare l'elemento in quinta posizione?",
  ["Richiamare l'immagine del 5 (il leone) e collegarla con una scena all'elemento", "Collegarlo all'elemento in quarta posizione", "Ripetere la lista dall'inizio", "Scriverlo cinque volte"], 0,
  "Ogni posizione ha la sua immagine fissa: si parte da quella. Collegare all'elemento precedente crea una catena fragile.", None, origine=L(9, 9))
q(A, S, 1, T, "Devi ricordare che un inventore è vissuto nel 1800. Come trasformi la data in immagine?",
  ["1800 → T-S → «tassa»", "Togli gli zeri finali (il secolo è chiaro): 18 → T-F → «tuffo», e colleghi il tuffo all'inventore", "Scrivi 1800 in grande", "Usi l'immagine del 10, il tasso"], 1,
  "Passo 1: senza gli zeri restano 1 e 8.\nPasso 2: 1 = T, 8 = F: «tuffo», che è proprio l'immagine del 18.\nPasso 3: «tassa» ha i suoni T-S, cioè 10, non 18.",
  "Usare «tassa», che vale 10.", origine=L(9, 14) + " (corretto: la slide dava «tassa», che con il codice vale 10)")
q(A, S, 1, T, "Per riassumere un intero capitolo sulla cellula, con tutte le parti collegate tra loro, quale strumento usi?",
  ["Le 100 immagini dei numeri", "La mappa mentale", "Rileggere il capitolo", "Una lista in ordine alfabetico"], 1,
  "Per la visione d'insieme e i collegamenti tra le parti serve la mappa; per un elenco in cui l'ordine conta, le immagini dei numeri.", None, origine=L(9, 18))
for p, dom, opz, g, sp, tr in [
    (2, "Posizione 4: FINESTRA. Quale scena è corretta?",
     ["Un re che salta fuori da una finestra mentre la corona gli vola via", "Un tonno che entra da una finestra", "Una finestra aperta", "Il tuo peluche alla finestra"], 0,
     "L'immagine del 4 è il re. Il tonno è il 12, il peluche il 3.", None),
    (2, "Posizione 2: ZAINO. Quale scena è corretta?",
     ["Un leone con uno zaino", "Un neo gigante sul naso di un amico che si gonfia e diventa uno zaino", "Uno zaino pieno di libri", "Un re con lo zaino"], 1,
     "L'immagine del 2 è il neo. Il leone è il 5, il re il 4.", None),
    (2, "Per sapere che cosa c'era in posizione 5, che cosa fai?",
     ["Ripeti la lista dall'inizio", "Pensi al leone (immagine del 5) e rivedi che cosa stava facendo nella scena", "Indovini", "Pensi all'elemento in posizione 4"], 1,
     "Il numero richiama la sua immagine, e l'immagine la scena.", None),
    (2, "Quale caratteristica ha una buona mappa mentale?",
     ["Frasi complete, in ordine, come un riassunto", "Una colonna di date", "L'argomento al centro, rami con parole chiave, colori e piccoli disegni", "Un solo ramo con tutte le informazioni"], 2,
     "Parole chiave e rami mostrano la struttura a colpo d'occhio.", None),
    (2, "In quale situazione servono le immagini dei numeri più che una mappa?",
     ["Capire come si collegano le cause di un evento", "Ricordare in ordine le otto tappe di un processo", "Avere una visione d'insieme di un capitolo", "Riassumere un argomento"], 1,
     "Quando l'ordine conta, ogni posizione ha bisogno della sua immagine.", None),
    (2, "In posizione 1 devi ricordare un personaggio vissuto nel 1500 (secolo chiaro dal contesto). Come fai?",
     ["Tè (immagine dell'1) → scena con l'immagine del personaggio → scena con la tela (immagine del 15)", "Tè → scena con il numero 1500 scritto", "Tela → tè → personaggio",
      "Solo il personaggio, la data non serve"], 0,
     "Due scene in fila: numero → personaggio → data. 15 = T-L, «tela».", None),
    (3, "Quale immagine usi per l'anno 1700, se il secolo è chiaro dal contesto?", ["Tetto", "Tuffo", "Tasso", "Tacco"], 3,
     "17 = T + CH duro: tacco. Tetto è 11, tuffo 18, tasso 10.", None),
    (3, "Perché con questo metodo puoi rispondere a «che cosa c'era al 7?» senza ripartire dall'inizio?",
     ["Perché ogni elemento è legato all'immagine fissa del suo numero, non all'elemento prima", "Perché la lista è corta", "Perché le immagini sono in ordine alfabetico", "Non si può: bisogna ripartire"], 0,
     "Le posizioni sono indipendenti: il 7 richiama il go-kart, e il go-kart la scena.", None),
    (3, "Al centro della mappa hai scritto «Rivoluzione francese». Quali rami principali sono più utili?",
     ["Le frasi del libro, in ordine", "Cause, fasi, protagonisti, conseguenze", "Tutti i nomi e le date in colonna", "Un solo ramo con tutto"], 1,
     "Pochi rami che dividono l'argomento in parti; i dettagli vanno nei rami più piccoli.", None),
    (3, "Uno studente collega ogni elemento della lista a quello prima, a catena. Che rischio corre?",
     ["Nessuno", "Ricorda solo i primi tre", "Se ne dimentica uno, perde anche tutti quelli dopo", "Le scene diventano troppo vivide"], 2,
     "Con le immagini dei numeri ogni posizione ha un aggancio proprio: un vuoto non trascina via gli altri.", None),
    (2, "Un paragrafo di storia spiega le cause di una guerra e dice in che anno è cominciata. Che cosa trasformi in immagine?",
     ["Le cause", "Tutto il paragrafo", "Niente: basta rileggerlo", "Solo l'anno: le cause hanno una logica e si spiegano"], 3,
     "Le cause si capiscono e si raccontano; l'anno è un dato senza logica, da ancorare con il codice fonetico.", None),
    (3, "Studi l'azione revocatoria (art. 2901 del codice civile). In che ordine procedi?",
     ["Un'immagine per ogni parola della norma, poi la rileggi", "Capisci il problema che risolve, dai un'immagine al nome e al numero dell'articolo, poi la spieghi a libro chiuso",
      "Impari a memoria il testo dell'articolo", "Fai subito l'immagine del numero e la capisci dopo"], 1,
     "Prima la comprensione, poi l'immagine solo sui dati arbitrari, poi la spiegazione con parole tue.", None),
    (3, "All'esame uno studente ricorda il nome di un istituto grazie a un'immagine, ma non sa spiegare a che cosa serve. Che cosa ha saltato?",
     ["Il codice fonetico", "Il ripasso del giorno prima", "La comprensione: l'immagine riporta la parola, non il ragionamento", "Niente: il nome basta"], 2,
     "L'immagine aggancia il dato; il ragionamento si costruisce capendo e spiegando.", "Credere che l'immagine sostituisca la comprensione."),
]:
    q(A, S, p, T, dom, opz, g, sp, tr)

S, A, T = 'aba-ripasso', 'rip', 'Ripasso'
sat(S, 'Ripasso a intervalli e impegno con sé stessi', P, 10, 30, SCHEDE[S], "1. Appena memorizzi qualcosa, segna nel diario le date dei ripassi (10 minuti, 1 giorno, 1 settimana, 1 mese).\n2. A ogni ripasso prova prima "
   "a ricordare senza guardare, poi controlla.\n3. Se salti un ripasso, fallo appena puoi e riprendi lo schema.\n4. Rileggi il tuo autocontratto una "
   "volta a settimana.")
q(A, S, 1, T, "Hai memorizzato una lista lunedì alle 16:00. Quale calendario di ripassi segue lo schema?",
  ["Lunedì alle 16:10, martedì, il lunedì dopo e dopo un mese", "Solo il giorno prima della prova", "Tutti i giorni per un'ora", "Lunedì alle 16:10 e basta"], 0,
  "Passo 1: dopo circa 10 minuti.\nPasso 2: dopo un giorno, poi dopo una settimana.\nPasso 3: dopo un mese. Intervalli sempre più lunghi, ripassi sempre più brevi.",
  "Concentrare tutto alla fine.", concetto="Capire non è ricordare: ripassi brevi a intervalli crescenti, provando a ricordare senza guardare.", origine=L(10, '7–10'))
q(A, S, 1, T, "Qual è il modo più efficace di ripassare?",
  ["Rileggere gli appunti", "Evidenziare di nuovo il testo", "Chiudere il libro, provare a ricordare (dirlo, scriverlo, rifare la scena) e poi controllare", "Ascoltare la registrazione mentre fai altro"], 2,
  "Provare a richiamare rafforza il ricordo e mostra che cosa manca; rileggere dà solo l'impressione di sapere.", "Scambiare la familiarità con il ricordo.", origine=L(10, 8))
q(A, S, 1, T, "Quale frase è scritta meglio per un autocontratto?",
  ["«Studierò di più»", "«Cercherò di fare il possibile»", "«Diventerò il migliore della classe»",
   "«Lunedì, mercoledì e venerdì dalle 17 alle 18 ripasso storia con le immagini dei numeri e segno i ripassi sul diario; se salto un giorno recupero il sabato mattina»"], 3,
  "Passo 1: dice quando (giorni e orari).\nPasso 2: dice come (tecnica e diario).\nPasso 3: dice che cosa fare se salta un giorno. Le altre sono propositi generici.", None, origine=L(10, '12–14'))
for p, dom, opz, g, sp, tr in [
    (2, "Luca ha capito bene il capitolo e non lo ripassa più. Che cosa succederà probabilmente?",
     ["Lo ricorderà tutto per sempre", "Tra qualche giorno ne ricorderà molto meno: capire non basta", "Lo ricorderà meglio tra un mese", "Dipende solo dalla sua intelligenza"], 1,
     "Senza ripasso i dettagli si perdono in fretta, anche se erano chiari.", None),
    (2, "Quando conviene ripassare?",
     ["Solo quando hai dimenticato tutto", "Prima che il ricordo svanisca, a intervalli sempre più lunghi", "Ogni ora, per sempre", "Solo il giorno prima della prova"], 1,
     "Ogni ripasso arriva prima che il ricordo sia perso, e lo rafforza.", None),
    (2, "Quale descrizione della curva dell'oblio è più corretta?",
     ["Si perde sempre esattamente l'80% in 24 ore", "Si dimentica la stessa quantità ogni giorno", "Dopo aver capito non si dimentica",
      "Si dimentica soprattutto nelle prime ore e nei primi giorni, poi il calo rallenta; quanto si perde dipende dal materiale"], 3,
     "L'andamento è questo; i numeri precisi cambiano molto da caso a caso.", "Prendere un numero indicativo come legge."),
    (2, "Che cosa scrivi nel diario dei ripassi appena hai memorizzato una lista?",
     ["Le date dei ripassi: tra 10 minuti, domani, tra una settimana, tra un mese", "Il voto che speri di prendere", "Tutta la lista ricopiata", "Niente, lo scrivi dopo la prova"], 0,
     "Segnare subito le date evita di dimenticare i ripassi.", None),
    (2, "Hai saltato il ripasso di una settimana. Che cosa fai?",
     ["Ricominci tutto da zero", "Lasci perdere quella lista", "Lo fai appena puoi e riprendi lo schema con il ripasso successivo", "Aspetti la prova"], 2,
     "Un ripasso in ritardo è meglio di nessuno; poi si torna allo schema.", None),
    (2, "Perché i ripassi successivi possono essere più brevi?",
     ["Perché ogni ripasso rafforza il ricordo, e richiamarlo richiede meno tempo", "Perché si è più stanchi", "Perché le informazioni sono meno", "Non è vero: devono essere più lunghi"], 0,
     "Il ricordo consolidato si ritrova in fretta: bastano pochi minuti.", None),
    (3, "Mancano 30 giorni alla prova e oggi hai studiato un argomento nuovo. Quale piano è migliore?",
     ["Ripassarlo tutto l'ultimo giorno", "Ripassi brevi a memoria tra poco, domani, tra una settimana e poi prima della prova", "Rileggerlo ogni sera per un'ora", "Non ripassarlo: l'hai già capito"], 1,
     "È lo schema a intervalli adattato alla data della prova, con il ripasso attivo.", None),
    (3, "Quale autocontratto risponde a tutte e tre le domande (quando, come tengo il diario, che cosa faccio se salto)?",
     ["«Studierò ogni giorno»", "«Uso le tecniche per scienze e storia, martedì e giovedì dalle 16 alle 17; segno le date dei ripassi sull'agenda della scuola; se salto un giorno recupero la domenica»",
      "«Terrò un diario dei ripassi»", "«Se salto una settimana, pazienza»"], 1,
     "Solo la seconda dice quando, come e che cosa fare in caso di imprevisto.", None),
    (3, "Dopo la prova finale ricordi 9 elementi su 10. Che cosa fai per non perderli?",
     ["Niente: ormai li sai", "Li rileggi una volta stasera", "Ripassi a memoria dopo 10 minuti, domani, tra una settimana e tra un mese", "Impari subito un'altra lista per sostituirla"], 2,
     "Anche un ricordo costruito bene ha bisogno dei ripassi per durare.", None),
    (3, "Marta rilegge cinque volte il capitolo e le sembra di sapere tutto; alla verifica non ricorda. Perché?",
     ["Ha una cattiva memoria", "Ha riletto troppo poco", "Rileggere dà la sensazione di conoscere il testo, ma non allena a richiamarlo: doveva provare a ricordare senza guardare",
      "Il capitolo era troppo lungo"], 2,
     "Riconoscere un testo non vuol dire saperlo richiamare: l'autoverifica allena proprio questo.", "Credere che rileggere equivalga a ricordare."),
    (2, "Ricostruendo a mente l'argomento, il ragionamento c'è ma ti sfugge il nome di un autore. Che cosa fai?",
     ["Rileggi tutto il capitolo", "Rendi più assurda e vivida l'immagine legata al nome, poi controlli sul libro", "Ricominci lo schema dei ripassi da capo", "Lasci perdere il nome"], 1,
     "Se manca un dato, era debole l'immagine: si rafforza quella, senza rileggere tutto.", None),
    (3, "Ricostruendo a mente, ricordi il nome di una legge ma non sai spiegare perché funziona così. Che cosa fai?",
     ["Rendi più vivida l'immagine del nome", "Ripeti il nome dieci volte", "Passi all'argomento dopo", "Torni a capire il passaggio: rifai l'esempio e lo spieghi a voce, a libro chiuso"], 3,
     "Se manca un passaggio logico non serve un'immagine: serve capire di nuovo.", None),
]:
    q(A, S, p, T, dom, opz, g, sp, tr)

# ═════════ Fase 2 dei contenuti (19/12/2026): esempi svolti, esercizi con l'aiuto che cala, esempi modello ═════════
# Approvata dall'autore con il «Livello 1 senza docente»: al posto della correzione in diretta della live, nel passo 1 («Il metodo») di ogni
# satellite: un esempio svolto passo per passo (nel concetto, mostrato prima della domanda), poi 2 o 3 esercizi in cui l'aiuto cala (il primo
# con quasi tutti i passi dati, l'ultimo con la sola consegna). Nei satelliti su immagini e sistemi (5 visualizzare, 6 immagini assurde,
# 8 codice fonetico, 9 liste) anche un esempio modello con la lista di controllo per giudicare da sé la propria immagine o il proprio sistema.
# Sono quesiti del passo 1 con id che proseguono la numerazione: nella prima lezione arrivano in quest'ordine, dopo quelli di prima (al massimo
# 8 per passo, quante sono le domande di una lezione). Non sono schede: i satelliti 6, 9 e 10 ne hanno già 10. Tutto «da verificare».
def es(S, A, T, forma, domanda, opzioni, giusta, spiegazione, concetto=None, ricordare=None, trappola=None):
    q(A, S, 1, T, domanda, opzioni, giusta, spiegazione, trappola, concetto, 'AI, fase 2 dei contenuti (19/12/2026)', forma, ricordare)


S, A, T = 'aba-basi', 'bas', 'Le tre basi'
es(S, A, T, 'esempio', "Nell'esempio svolto di «pillow», a che cosa serve la piccola scossa della pila?",
   ["Aggiunge l'emozione, la terza base: la sorpresa fa restare la scena", "Spiega che cosa vuol dire «pillow»", "Rende la scena più realistica", "Non serve: si potrebbe togliere senza perdere nulla"], 0,
   "La pila dà l'immagine (sensi), dormirci sopra la collega al cuscino (associazione), la scossa che ti fa sobbalzare aggiunge l'emozione. Senza la scossa la scena è più debole.",
   concetto="Esempio svolto: ricordare che in inglese «pillow» vuol dire cuscino.\n"
            "1. Sensi: «pillow» non ha un'immagine, ma suona quasi come «pila». Immagini una pila enorme, gialla e nera.\n"
            "2. Associazione: la fai agire sul cuscino: dormi con la testa appoggiata sulla pila, al posto del cuscino.\n"
            "3. Emozione: ogni volta che ti giri, la pila ti dà una piccola scossa e ti fa sobbalzare.\n"
            "4. Controllo: chiudi gli occhi. La scena c'è? Pila → «pillow» → il cuscino.",
   ricordare=["pillow = cuscino"])
es(S, A, T, 'aiuto-alto', "Devi ricordare che il simbolo chimico del sodio è Na. Passo 1, sensi: un mucchio di sale da cucina che luccica (il sodio è nel sale). "
   "Passo 2, associazione: «Na» suona come «nano»: un nano che versa il sale. Manca il passo 3. Quale lo completa?",
   ["Scrivi «Na» dieci volte sul quaderno", "Il nano rovescia tutta la saliera nella tua minestra e tu, furioso, lo insegui intorno al tavolo", "Metti un secondo nano accanto al primo",
    "Ripeti la definizione di sodio"], 1,
   "Sensi e associazione ci sono già: manca l'emozione. La rabbia per la minestra rovinata e l'inseguimento la danno; un secondo nano fermo non aggiunge nulla.",
   ricordare=["Na = sodio"])
es(S, A, T, 'aiuto-medio', "Devi ricordare che la Magna Carta del 1215 fu concessa da re Giovanni, detto Senzaterra. Passo 1, sensi: un foglio di carta gigantesco (Magna = grande). "
   "Continua tu: quale scena aggiunge bene associazione ed emozione?",
   ["Re Giovanni seduto a un tavolo con la carta davanti", "La parola «Senzaterra» scritta sulla carta", "Un re qualsiasi che legge un documento",
    "Re Giovanni, che non ha terra sotto i piedi, galleggia in mezzo al mare aggrappato al foglio gigante, terrorizzato a ogni onda"], 3,
   "Il re agisce sulla carta (ci si aggrappa), «senza terra» diventa una scena (in mezzo al mare) e la paura delle onde dà l'emozione. La data si aggancia più avanti, con il codice fonetico.",
   ricordare=["re Giovanni Senzaterra", "Magna Carta"])
es(S, A, T, 'solo-consegna', "Devi ricordare che la capitale del Canada è Ottawa. Quale soluzione usa tutte e tre le basi?",
   ["Otto uova in un cestino", "Ripetere «Canada, Ottawa» finché non la sai", "Otto uova giganti rotolano giù da una montagna innevata e un alce le schiva saltando, terrorizzato",
    "Una bandiera rossa con la foglia d'acero"], 2,
   "«Ottawa» suona come «otto uova» (sensi), l'alce porta il Canada e agisce con le uova (associazione), la fuga dà l'emozione. Le uova nel cestino non dicono «Canada»; la bandiera non dice «Ottawa».",
   ricordare=["Ottawa capitale del Canada"])

S, A, T = 'aba-attenzione', 'att', 'Attenzione e pause'
es(S, A, T, 'esempio', "Nell'esempio svolto di Chiara, perché dopo il terzo blocco la pausa dura 15 minuti?",
   ["Perché il terzo blocco era il più difficile", "Perché dopo tre o quattro blocchi serve una pausa più lunga", "Perché erano avanzati dei minuti a caso", "Perché le pause devono crescere di 5 minuti ogni volta"], 1,
   "È la regola del piano: pause brevi tra i blocchi e una più lunga dopo tre o quattro blocchi. Le pause non crescono di 5 minuti alla volta.",
   concetto="Esempio svolto: Chiara ha due ore e mezza, il giovedì dalle 16:00, per studiare diritto.\n"
            "1. Conta il tempo: 150 minuti.\n"
            "2. Sceglie blocchi da 30 minuti e mette un timer.\n"
            "3. Piano: 16:00–16:30 blocco; 5 minuti di pausa; 16:35–17:05 blocco; 5 minuti; 17:10–17:40 blocco; pausa lunga di 15 minuti; 17:55–18:25 ultimo blocco.\n"
            "4. Nelle pause si alza, beve un bicchiere d'acqua, lascia il telefono in un'altra stanza.\n"
            "5. A sera annota che cosa ha funzionato e aggiusta il piano.")
es(S, A, T, 'aiuto-alto', "Hai 1 ora e 40 minuti per l'inglese. Passo 1: 100 minuti. Passo 2: tre blocchi da 25 minuti. Passo 3: due pause brevi da 5 minuti tra i blocchi, con qualche "
   "minuto di margine. Manca l'ultimo passo: che cosa fai nelle due pause?",
   ["Scorri i social per non annoiarti", "Rileggi gli appunti del blocco appena finito", "Ti alzi, bevi un bicchiere d'acqua e cammini un po', senza telefono", "Cominci un episodio di una serie"], 2,
   "La pausa deve staccare senza catturare l'attenzione: movimento e niente schermi. Rileggere non è una pausa; social e serie la allungano.")
es(S, A, T, 'aiuto-medio', "Hai 2 ore di storia nel pomeriggio. Passo 1 fatto: 120 minuti. Continua tu: quale divisione in blocchi e pause è la migliore?",
   ["Un solo blocco di 120 minuti", "Tre blocchi da 30 minuti con due pause da 7–8 minuti, e qualche minuto di margine", "Sei blocchi da 20 minuti senza pause",
    "Due blocchi da 55 minuti con una pausa di 10 minuti sui social"], 1,
   "30 + 7 + 30 + 7 + 30 = 104 minuti: blocchi della durata utile, pause brevi e margine. Senza pause l'attenzione cala; una pausa sui social non stacca davvero.")
es(S, A, T, 'solo-consegna', "Sabato hai dalle 9:00 alle 12:30 per biologia e chimica. Quale piano è il migliore?",
   ["9:00–12:30 tutto biologia, poi la chimica se avanza tempo", "Biologia fino alle 10:45 senza pause, poi chimica fino alle 12:30",
    "Blocchi di 40 minuti alternando le materie, pause di 10 minuti e una pausa di 20 minuti dopo il terzo blocco (fine alle 12:20)", "Blocchi di 10 minuti con 10 minuti di pausa"], 2,
   "9:00–9:40, 9:50–10:30, 10:40–11:20, pausa lunga, 11:40–12:20: blocchi utili, pause brevi, una più lunga dopo tre blocchi, materie alternate. Blocchi da 10 minuti sono troppo corti.")

S, A, T = 'aba-miti', 'miti', 'Falsi miti'
es(S, A, T, 'esempio', "Nell'esempio svolto, quale segnale mostra subito che l'affermazione promette troppo?",
   ["Parla di inglese", "Promette di imparare senza fatica, mentre dormi", "Parla di registrazioni", "Non dice quante ore ascoltare"], 1,
   "«Senza fatica» e «mentre dormi» sono il segnale tipico: un risultato grande senza esercizio. Il resto dell'affermazione non è il problema.",
   concetto="Esempio svolto: «Se ascolti lezioni registrate mentre dormi, impari l'inglese.»\n"
            "1. Su quali prove si basa? Non ne cita nessuna.\n"
            "2. Promette troppo? Sì: imparare una lingua senza fatica, dormendo.\n"
            "3. Ti dice che sei «fatto in un modo»? No.\n"
            "Conclusione: due segnali su tre, probabilmente è un mito. Quello che si sa: il sonno aiuta a fissare ciò che hai studiato da sveglio, ma non ci sono prove che si impari "
            "una lingua nuova dormendo.")
es(S, A, T, 'aiuto-alto', "«Chi è mancino è più creativo.» Domanda 1 fatta: nessuna prova citata. Domanda 2 fatta: non promette risultati. Domanda 3: ti dice che sei «fatto in un modo»? "
   "Che cosa concludi?",
   ["È vera: lo si sente dire spesso", "Sì, divide le persone in tipi fissi: senza prove è probabilmente un mito o un'esagerazione", "È vera solo per i bambini",
    "No, quindi è sicuramente vera"], 1,
   "Dire che una caratteristica di nascita decide la creatività ti chiude in un tipo fisso; e mancano le prove. Che una frase sia diffusa non la rende vera.",
   trappola="Credere a una frase perché si sente spesso.")
es(S, A, T, 'aiuto-medio', "«Bastano 21 giorni per creare qualsiasi abitudine.» Domanda 1 fatta: nessuna prova citata. Continua tu con le altre due domande: che cosa concludi?",
   ["È vera: 21 è un numero preciso", "Promette troppo (qualsiasi abitudine, lo stesso numero per tutti): da prendere con sospetto, i tempi cambiano da persona a persona",
    "È vera se si comincia di lunedì", "Vale solo per lo studio"], 1,
   "Un numero preciso uguale per tutti e per «qualsiasi» abitudine è un segnale di promessa eccessiva: le ricerche mostrano tempi molto diversi. Un numero preciso non è una prova.",
   trappola="Fidarsi di un numero solo perché è preciso.")
es(S, A, T, 'solo-consegna', "«Un caffè forte prima di dormire ti fa ricordare tutto quello che hai studiato la sera.» Come la valuti?",
   ["Vera: il caffè aiuta sempre la memoria", "Vera se il caffè è forte", "Probabilmente un mito: promette tutto senza prove, e il caffè la sera può peggiorare il sonno, che aiuta a fissare",
    "Vera solo per chi beve caffè ogni giorno"], 2,
   "Le tre domande: nessuna prova, promette «tutto», e ignora il ruolo del sonno. Il caffè la sera rischia proprio di disturbare il sonno.")

S, A, T = 'aba-calma', 'calma', 'Calma e ansia'
es(S, A, T, 'esempio', "Nell'esempio svolto, perché Davide alla domanda 12 non resta lì finché non la risolve?",
   ["Perché quella domanda non conta", "Perché il tempo serve anche alle altre domande: un respiro, una rilettura, poi decide e va avanti", "Perché ha già finito il tempo", "Perché la risposta non esiste"], 1,
   "Restare bloccati costa tempo a tutte le domande dopo. Il respiro lento serve a ritrovare la calma; poi una scelta e avanti.",
   concetto="Esempio svolto: dieci minuti prima della prova Davide sente il cuore battere forte e le mani sudate.\n"
            "1. Nota il segnale del corpo, senza spaventarsi.\n"
            "2. Lo rilegge: «Sono attivato, il mio corpo si sta preparando.»\n"
            "3. Fa 3–4 cicli di respiro lento: 4 inspirando, 7 trattenendo, 8 espirando (se trattenere gli dà fastidio, accorcia i tempi).\n"
            "4. Durante la prova, alla domanda 12 si blocca: un respiro lento, rilegge la domanda una volta, sceglie e va avanti.")
es(S, A, T, 'aiuto-alto', "Prima di un'interrogazione di latino hai le mani sudate. Passi fatti: noti il segnale, ti dici «sono attivato», fai tre cicli di respiro lento. Ultimo passo: "
   "durante l'interrogazione ti sfugge una declinazione. Che cosa fai?",
   ["Ti fermi in silenzio finché non ti torna", "Dici subito che non hai studiato", "Fai un respiro lento e riparti da ciò che sai, per esempio da una parola che si declina così",
    "Pensi a come andrà male il voto"], 2,
   "Un respiro per ritrovare la calma, poi si riparte da un appiglio che conosci. Fermarsi o arrendersi aumenta il blocco.")
es(S, A, T, 'aiuto-medio', "È la sera prima della prova e non riesci a calmarti. Passo 1 fatto: ti accorgi del pensiero «andrà male». Continua tu: che cosa fai?",
   ["Studi tutta la notte per sentirti più sicuro", "Lo rileggi come attivazione, fai qualche ciclo di respiro lento o di rilassamento dei muscoli, prepari le cose e dormi all'ora solita",
    "Cerchi di eliminare l'ansia del tutto prima di andare a letto, a ogni costo", "Guardi video fino a tardi per distrarti"], 1,
   "Leggere il segnale in un altro modo, calmarsi con un esercizio breve e proteggere il sonno. Studiare di notte o fare tardi peggiora il giorno dopo.")
es(S, A, T, 'solo-consegna', "Hai cinque minuti prima di una verifica di matematica in classe. Quale routine segue tutto quello che hai visto?",
   ["Ripassi in fretta tutte le formule chiacchierando", "Noti il segnale del corpo, ti dici «sono pronto», fai 3–4 respiri lenti e ti prepari a rileggere una volta le domande difficili prima di decidere",
    "Ti convinci che non sei agitato", "Ascolti musica ad alto volume fino all'inizio"], 1,
   "Notare, rileggere il segnale, respirare lentamente e avere un piano per i blocchi. Negare l'agitazione o caricarsi di stimoli non aiuta.")

S, A, T = 'aba-sensi', 'sensi', 'Visualizzare'
es(S, A, T, 'esempio', "Nell'esempio svolto del globulo rosso, quale dettaglio aggiunge il tatto?",
   ["Il colore rosso", "Il «plop» mentre scivola", "È morbido ed elastico, si piega per passare nei vasi più stretti", "L'odore di ferro"], 2,
   "Il rosso è vista, il «plop» udito, l'odore di ferro olfatto. Il tatto è la sensazione di morbido ed elastico: e ricorda anche come fa a passare nei capillari.",
   concetto="Esempio svolto: rappresentarsi un globulo rosso con tutti i sensi.\n"
            "1. Com'è? Un dischetto rosso, schiacciato al centro come una ciambella senza buco.\n"
            "2. Che suono fa? Un piccolo «plop» quando scivola nel vaso.\n"
            "3. Che odore? Di ferro, come il sangue.\n"
            "4. Al tatto? Morbido ed elastico: si piega per passare nei vasi più stretti.\n"
            "5. Si muove? Rotola in una corrente veloce, portando bolle d'ossigeno.\n"
            "Più sensi, più strade per ritrovarlo; e molti dettagli ricordano anche come funziona.")
es(S, A, T, 'aiuto-alto', "Devi rappresentarti un mercato medievale. Passi fatti: bancarelle di legno con stoffe colorate (vista); le grida dei venditori (udito); odore di pane e di "
   "stalla (olfatto); ciottoli irregolari sotto i piedi (tatto). Manca il passo 5: si muove?",
   ["Aggiungi l'anno del mercato", "Aggiungi un'altra bancarella", "Un carretto trainato da un mulo si fa largo tra la folla e rovescia una cesta di mele che rotolano ovunque",
    "Scrivi «mercato» sopra la scena"], 2,
   "Il quinto passo chiede movimento: il carretto e le mele che rotolano danno azione alla scena. Un'altra bancarella è ancora ferma.")
es(S, A, T, 'aiuto-medio', "Devi rappresentarti il deserto del Sahara. Passo 1 fatto: dune color ocra a perdita d'occhio. Continua tu con gli altri sensi e il movimento:",
   ["Il fruscio del vento sulla sabbia, l'aria secca che sa di polvere, la sabbia rovente sotto i piedi, una duna che ti scivola via sotto", "Altre dune, più alte",
    "La parola «Sahara» scritta sulla sabbia", "Una cartina dell'Africa"], 0,
   "Udito, olfatto e gusto, tatto, movimento: tutti i passi della strategia. Le altre restano solo visive.")
es(S, A, T, 'modello', "Usa la lista di controllo su questa immagine di un faro: «Una torre bianca e rossa con una luce che gira di notte e illumina il mare.» Quale punto manca?",
   ["È precisa (colore, forma)", "Si muove", "Ha almeno due sensi oltre la vista: per esempio il fischio del vento e l'odore di salsedine", "Niente: è perfetta"], 2,
   "Colori e forma sono precisi, la luce che gira dà il movimento. È però solo visiva: mancano gli altri sensi.",
   concetto="Esempio modello: il neurone.\n"
            "Un albero minuscolo con i rami viola che si muovono come dita (i dendriti), un tronco lunghissimo come un cavo (l'assone) lungo cui corrono scintille che crepitano; "
            "odore di bruciato elettrico; se lo tocchi, vibra.\n"
            "Lista di controllo per la tua immagine:\n"
            "1. È precisa: colore, forma, dimensione?\n"
            "2. Ha almeno due sensi oltre la vista?\n"
            "3. Si muove?\n"
            "4. Ha un dettaglio unico, che non confonderesti con un'altra immagine?\n"
            "5. A occhi chiusi la ritrovi in pochi secondi?\n"
            "Se un punto manca, aggiungilo.")
es(S, A, T, 'solo-consegna', "Devi rappresentarti un ghiacciaio. Quale immagine supera tutta la lista di controllo?",
   ["Una montagna bianca", "Il freddo",
    "Un fiume di ghiaccio azzurro e crepato che scende lentissimo tra due montagne; scricchiola e rimbomba, l'aria pizzica il naso, il ghiaccio ti brucia le mani; un blocco si stacca e cade in acqua",
    "Un ghiacciaio enorme, azzurro, fermo e silenzioso"], 2,
   "Precisa (azzurro, crepato, tra due montagne), più sensi (udito, olfatto, tatto), movimento (scende, un blocco cade), un dettaglio unico. L'ultima è precisa ma ferma e solo visiva.")

S, A, T = 'aba-assurdo', 'sce', 'Scene assurde'
es(S, A, T, 'esempio', "Nell'esempio svolto, perché si parte dal suono di «litio»?",
   ["Perché il litio è un metallo", "Perché «litio» non ha un'immagine propria, mentre «lite» ce l'ha già", "Perché il suono è più corto", "Perché così si capisce che cos'è il litio"], 1,
   "Le parole astratte si trasformano dal suono: «lite» si vede subito. Che cosa sia il litio si capisce studiando, non dall'immagine.",
   concetto="Esempio svolto: ricordare che il litio è il metallo più leggero.\n"
            "1. Un'immagine per ogni parola. «Litio» non ne ha: dal suono, «lite», due vicini di casa che litigano. «Più leggero»: una piuma.\n"
            "2. Falle agire: i due si strappano di mano una pallina di metallo.\n"
            "3. Fuori misura e in movimento: la pallina è grande come un'anguria ma leggera come una piuma, e sale verso il cielo.\n"
            "4. Emozione: uno non la molla e viene sollevato in aria, scalciando, davanti a tutto il condominio.\n"
            "5. Tieni la scena davanti agli occhi per 10–20 secondi.",
   ricordare=["litio, il metallo più leggero"])
es(S, A, T, 'aiuto-alto', "Devi ricordare che la Corte costituzionale ha sede nel Palazzo della Consulta, a Roma. Passi fatti: «Consulta» → un medico che consulta (visita) un "
   "paziente; la Corte → giudici in toga; il medico visita il palazzo con lo stetoscopio. Mancano dimensioni ed emozione. Quale scena le aggiunge?",
   ["Il medico visita il palazzo con calma", "Lo stetoscopio è grande come un tubo dell'acqua: il medico lo appoggia alla facciata, il palazzo tossisce e fa volare via le toghe dei giudici",
    "I giudici guardano il medico dalla finestra", "Il medico scrive una ricetta per i giudici"], 1,
   "Lo stetoscopio gigante dà la dimensione fuori misura, il palazzo che tossisce e le toghe che volano l'azione e la sorpresa. Le altre restano ferme o banali.",
   ricordare=["Palazzo della Consulta, sede della Corte costituzionale"])
es(S, A, T, 'modello', "Usa la lista di controllo su questa scena per ricordare che Lisbona è la capitale del Portogallo: «Un portone (Portogallo) accanto a una lisca di pesce (Lisbona).» "
   "Che cosa manca soprattutto?",
   ["Un'immagine per «Lisbona»", "Le immagini stanno solo vicine: non agiscono una sull'altra, e la scena è ferma e senza emozione", "Un'immagine per «Portogallo»", "Niente: va bene così"], 1,
   "Le immagini dal suono ci sono (portone, lisca), ma il punto 2 della lista non è rispettato: per esempio, una lisca gigante che sfonda il portone a colpi di coda.",
   concetto="Esempio modello: in inglese «squirrel» vuol dire scoiattolo.\n"
            "«Squirrel» suona come «squillo»: uno scoiattolo grande come un frigorifero tiene in mano un vecchio telefono che squilla senza sosta; a ogni squillo fa un salto fino "
            "al soffitto e le ghiande gli piovono in testa.\n"
            "Lista di controllo per la tua scena:\n"
            "1. Ogni parola ha un'immagine precisa (le astratte, dal suono)?\n"
            "2. Le immagini agiscono una sull'altra, non stanno solo vicine?\n"
            "3. Qualcosa è fuori misura?\n"
            "4. Qualcosa si muove?\n"
            "5. Provi un'emozione: ridere, sorpresa, fastidio?\n"
            "6. Dalla scena torni alla parola giusta?",
   ricordare=["Lisbona capitale del Portogallo"])
es(S, A, T, 'solo-consegna', "Devi ricordare che il trattato di pace con la Germania dopo la Prima guerra mondiale fu firmato a Versailles. Quale scena supera tutta la lista di controllo?",
   ["Una reggia con un trattato sul tavolo", "La parola «Versailles» scritta in fondo a un trattato", "Qualcuno che versa un bicchiere d'acqua",
    "Un soldato con un elmetto grande come una vasca «versa» un secchio d'inchiostro sul trattato appena firmato, l'inchiostro allaga la reggia e i diplomatici scivolano tutti"], 3,
   "«Versailles» → «versa»; il soldato agisce sul trattato; elmetto e inchiostro fuori misura; azione ed emozione. La prima è ferma, la terza perde il trattato.",
   ricordare=["Versailles"])

S, A, T = 'aba-flessibile', 'fle', 'Brainstorming'
es(S, A, T, 'esempio', "Nell'esempio svolto della bottiglia, che cosa fa ripartire le idee dopo il blocco?",
   ["Fermarsi a scegliere le migliori", "Cambiare punto di vista: forma, materiale, peso, chi la usa", "Ricominciare dalle idee ovvie", "Cambiare oggetto"], 1,
   "Al blocco le idee facili sono finite; ogni nuovo punto di vista ne fa nascere altre. Si sceglie solo alla fine.",
   concetto="Esempio svolto: usi diversi di una bottiglia di plastica vuota, in 3 minuti.\n"
            "1. Timer di 3 minuti.\n"
            "2. Prime idee, le più ovvie: contenere acqua, vaso per i fiori, salvadanaio.\n"
            "3. Dopo un minuto, il blocco. Cambia punto di vista. Forma: mattarello per la pasta, birillo. Materiale che galleggia: galleggiante per pescare. Peso: piena di sabbia "
            "tiene ferma una tovaglia al vento. Chi la usa: un gatto, che la fa rotolare.\n"
            "4. Alla fine sono 8 idee: solo ora si scelgono le migliori.")
es(S, A, T, 'aiuto-alto', "Brainstorming sugli usi di un cucchiaio. Passi fatti: timer di 3 minuti; idee ovvie (mangiare, mescolare, misurare lo zucchero); al blocco hai cambiato "
   "punto di vista sulla forma (specchio curvo, catapulta per palline di carta). Restano 40 secondi e sei di nuovo bloccato. Che cosa fai?",
   ["Ti fermi: le idee sono finite", "Cambi un altro punto di vista: il materiale (freddo dal freezer, sugli occhi gonfi) o chi lo usa (un bambino: un tamburo)",
    "Scegli subito l'idea migliore", "Riscrivi le idee ovvie con altre parole"], 1,
   "Un nuovo blocco si supera con un nuovo punto di vista, finché suona il timer. La scelta viene dopo.")
es(S, A, T, 'aiuto-medio', "Devi trovare un'immagine per la parola astratta «democrazia». Passo 1 fatto: timer di 3 minuti. Continua tu: come prosegui?",
   ["Prendi la prima immagine che ti viene", "Cerchi la definizione sul vocabolario", "Scarti subito le idee strane",
    "Scrivi tutte le idee, dal suono e dal significato, senza giudicarle; al blocco cambi punto di vista; alla fine scegli la più vivida"], 3,
   "Sono le regole del brainstorming applicate alle immagini: tante idee senza giudizio, il blocco superato cambiando punto di vista, la scelta alla fine.")
es(S, A, T, 'solo-consegna', "Per la festa di classe avanzano 50 bicchieri di carta: dovete trovare modi per usarli. Come organizzi il brainstorming?",
   ["Timer, tutte le idee senza giudicarle, al blocco cambi punto di vista (forma, materiale, chi li usa), alla fine scegliete insieme", "Discutete ogni idea appena viene proposta",
    "Vi fermate alle prime tre idee", "Scegliete subito l'idea più realistica"], 0,
   "Nessun giudizio, quantità prima della qualità, il blocco come momento che allena, la scelta alla fine. Discutere subito blocca il flusso delle idee.")

S, A, T = 'aba-codice', 'cod', 'Codice fonetico'
es(S, A, T, 'esempio', "Nell'esempio svolto, perché «pane» va bene per 92?",
   ["Perché comincia con P", "Perché P = 9 e N = 2, e le vocali non contano", "Perché il pane è un'immagine concreta, qualunque numero dia", "Perché ha quattro lettere"], 1,
   "Si guardano solo le consonanti: P = 9, N = 2. Che sia concreta aiuta, ma prima devono tornare le cifre giuste.",
   concetto="Esempio svolto: ricordare che Colombo arrivò in America nel 1492.\n"
            "1. Dividi in coppie: 14 | 92.\n"
            "2. Trova i suoni: 14 = T o D + R; 92 = P o B + N.\n"
            "3. Aggiungi vocali e scegli parole concrete: 14 → «toro» (l'immagine fissa del 14); 92 → «pane».\n"
            "4. Collega al dato con una scena: un toro sbarca da una caravella e divora un pane enorme sulla spiaggia, mentre Colombo prova a fermarlo.\n"
            "5. Controllo al contrario: toro = T-R = 14, pane = P-N = 92 → 1492.",
   ricordare=["1492"])
es(S, A, T, 'aiuto-alto', "La Costituzione italiana è entrata in vigore il 1° gennaio 1948. Passi fatti: coppie 19 | 48; 19 = T-P → «topo», l'immagine del 19. Ultimo passo: "
   "quale parola per 48?",
   ["Arpa", "Rete", "Riva", "Vero"], 2,
   "48 = R + F o V: riva (R-V). Arpa è R-P = 49, rete R-T = 41, vero V-R = 84: l'ordine dei suoni conta. Scena: un topo approda sulla riva stringendo la Costituzione.",
   trappola="Invertire l'ordine dei suoni (vero = 84).", ricordare=["1948"])
es(S, A, T, 'aiuto-medio', "Il muro di Berlino cadde nel 1989. Passo 1 fatto: coppie 19 | 89. Continua tu: quali parole e quale scena?",
   ["Topo e foca: un topo che cavalca una foca e sfonda il muro", "Tela e fibbia: una tela strappata da una fibbia appesa al muro",
    "Topo e pipa: un topo che fuma la pipa seduto sul muro", "Topo e fibbia: un topo che apre una breccia nel muro a colpi di una fibbia gigante"], 3,
   "19 = T-P = topo; 89 = F-B = fibbia (la doppia vale uno). Foca è F-C dura = 87, pipa P-P = 99, tela T-L = 15.", ricordare=["1989"])
es(S, A, T, 'modello', "Usa la lista di controllo: per ricordare che il Concilio di Nicea fu nel 325, Marco usa «mulo» + «neo». Che cosa non va?",
   ["Niente: le parole sono concrete", "Al contrario dà 352, non 325: «mulo» vale 35. Meglio «mina» (32) + «leone» (5)", "«Neo» non è un'immagine fissa", "Le date non si possono ricordare così"], 1,
   "Il punto 5 della lista (il percorso al contrario) scopre l'errore: mulo = M-L = 35, neo = 2 → 352. Mina = M-N = 32 e leone è l'immagine fissa del 5.",
   concetto="Esempio modello: il Concilio di Trento si aprì nel 1545.\n"
            "15 → «tela» (l'immagine fissa del 15); 45 = R-L → «rullo». Scena: un vescovo dipinge una tela enorme con un rullo da imbianchino che gocciola sugli altri vescovi, "
            "che lo rincorrono arrabbiati.\n"
            "Lista di controllo per un numero:\n"
            "1. Ogni parola dà le cifre giuste (solo consonanti, doppie una volta, conta il suono)?\n"
            "2. Le parole sono concrete, si vedono?\n"
            "3. Hai usato le immagini fisse da 1 a 20 dove ci sono?\n"
            "4. Le parole sono in una scena con il dato, non da sole?\n"
            "5. Rifacendo il percorso al contrario, torna il numero esatto?",
   ricordare=["325"])
es(S, A, T, 'solo-consegna', "L'Unità d'Italia fu proclamata nel 1861. Quale soluzione supera tutta la lista di controllo?",
   ["Tuffo e gatto: una classe si tuffa su un gatto", "Tuffo e gita: una classe in gita si tuffa tutta insieme in un'enorme bandiera tricolore stesa come una piscina",
    "Tetto e gita: una gita sul tetto", "Tuffo e il numero 61 scritto in rosso"], 1,
   "18 = tuffo (immagine fissa), 61 = G dolce + T = gita; la scena con il tricolore aggancia il dato. Gatto ha la G dura (71), tetto vale 11, il numero scritto non è un'immagine.",
   ricordare=["1861"])

S, A, T = 'aba-liste', 'lis', 'Liste e mappe'
es(S, A, T, 'esempio', "Nell'esempio svolto, ti chiedono l'elemento numero 4. Che cosa fai?",
   ["Ripeti la lista dall'inizio", "Pensi al re, l'immagine del 4, e rivedi i birilli: berillio", "Pensi al litio e vai avanti di uno", "Indovini tra gli elementi che ricordi"], 1,
   "Ogni posizione ha la sua immagine fissa: il 4 richiama il re, il re la scena dei birilli, i birilli il berillio. Non serve ripartire dall'inizio.",
   concetto="Esempio svolto: i primi quattro elementi della tavola periodica, in ordine.\n"
            "1. Numera: 1 idrogeno, 2 elio, 3 litio, 4 berillio.\n"
            "2. Immagini dei numeri: 1 tè, 2 neo, 3 «mio» (il tuo peluche), 4 re.\n"
            "3. Un'immagine per ogni elemento, dal suono: idrante, palloncino all'elio, lite, birillo.\n"
            "4. Le scene: un idrante spara tè bollente sulla folla; un neo gigante si gonfia come un palloncino e ti solleva; il tuo peluche litiga furiosamente con un altro "
            "peluche; un re gioca a bowling e abbatte i birilli con la corona.\n"
            "5. Verifica in ordine sparso: al 3? Il peluche litiga: litio.",
   ricordare=["idrogeno, elio, litio, berillio (in ordine)"])
es(S, A, T, 'aiuto-alto', "I primi cinque re di Roma: Romolo, Numa Pompilio, Tullo Ostilio, Anco Marzio, Tarquinio Prisco. Le posizioni da 1 a 4 sono fatte. Manca la 5, Tarquinio "
   "Prisco («Tarquinio» suona un po' come «tacchino»). Quale scena usa il metodo?",
   ["Un re che insegue un tacchino", "Un leone che insegue un tacchino con la corona e lo spenna a ogni salto", "Un tacchino da solo, con la corona", "Una tazza di tè con dentro un tacchino"], 1,
   "L'immagine del 5 è il leone. Il re è l'immagine del 4, il tè dell'1: posizione sbagliata. Senza l'immagine del numero la scena non ha posto.",
   trappola="Usare l'immagine di un altro numero.", ricordare=["i re di Roma, in ordine"])
es(S, A, T, 'modello', "Usa la lista di controllo. Giulia memorizza parole di spagnolo: al 6 «la luna», una mano che saluta la luna (ciao, l'immagine del 6); al 7 «el mar», la luna "
   "cade nel mare. Che cosa non va?",
   ["Niente: le scene sono vivide", "La 6 non usa l'immagine del numero", "Le parole spagnole non si possono ricordare così",
    "La 7 non usa l'immagine del 7 (il go-kart) e si appoggia alla scena del 6: se dimentica il 6, perde anche il 7"], 3,
   "Punti 1 e 4 della lista: ogni posizione con la sua immagine fissa, ogni scena che regge da sola. Meglio un go-kart che sfreccia sulle onde del mare.",
   concetto="Esempio modello: le fasi della mitosi, in ordine: profase, metafase, anafase, telofase.\n"
            "1 tè: un professore (profase) rovescia una tazza di tè sul registro e ci scivola sopra.\n"
            "2 neo: un neo gigante taglia il traguardo, la meta (metafase), di una gara.\n"
            "3 «mio»: il tuo peluche cavalca un'anatra (anafase) che starnazza.\n"
            "4 re: un re urla al telefono (telofase) e lo lancia dalla finestra.\n"
            "Lista di controllo per una lista:\n"
            "1. Ogni posizione usa l'immagine fissa del suo numero?\n"
            "2. Ogni elemento ha un'immagine precisa (dal suono, se è astratto)?\n"
            "3. Immagine del numero ed elemento agiscono uno sull'altro?\n"
            "4. Ogni scena regge da sola, senza quella prima?\n"
            "5. In ordine sparso, ogni numero ti restituisce l'elemento?",
   ricordare=["profase, metafase, anafase, telofase (in ordine)"])
es(S, A, T, 'solo-consegna', "Devi ricordare l'ordine dei primi tre pianeti dal Sole: Mercurio, Venere, Terra. Quale soluzione supera tutta la lista di controllo?",
   ["Un termometro a mercurio, poi la dea Venere, poi un mappamondo, uno dopo l'altro", "Un re con un termometro, un neo con Venere, un peluche con il mappamondo",
    "Un termometro a mercurio bolle nel tè e scoppia; la dea Venere ha un neo gigante che le cresce sul naso; il tuo peluche fa rotolare un mappamondo pesantissimo giù dalle scale",
    "Mercurio porta Venere, che porta la Terra, in una catena"], 2,
   "Ogni posizione ha la sua immagine fissa (tè, neo, peluche) in una scena che regge da sola. La seconda usa il re per l'1; la prima e l'ultima non usano i numeri o fanno una catena.",
   ricordare=["Mercurio, Venere, Terra (in ordine)"])

S, A, T = 'aba-ripasso', 'rip', 'Ripasso'
es(S, A, T, 'esempio', "Nell'esempio svolto, che cosa fa Sara quando non ritrova «Anco Marzio»?",
   ["Rilegge tutta la lista cinque volte", "Ricomincia lo schema dei ripassi da capo", "Rende più assurda e vivida la scena del 4, poi controlla e segue lo schema",
    "Cancella la lista dal diario"], 2,
   "Un nome è un dato senza logica: se sfugge, era debole l'immagine. Si rafforza quella, senza rileggere tutto e senza ricominciare lo schema.",
   concetto="Esempio svolto: martedì 10 marzo alle 17:00 Sara memorizza i primi cinque re di Roma con le immagini dei numeri.\n"
            "1. Segna subito nel diario: alle 17:10, mercoledì 11 marzo, martedì 17 marzo, venerdì 10 aprile.\n"
            "2. A ogni ripasso prima prova senza guardare: scrive i cinque nomi da 1 a 5, poi in ordine sparso. Poi controlla.\n"
            "3. Il 17 marzo non ritrova il 4, Anco Marzio: la scena del re era debole. La rende più assurda e vivida.\n"
            "4. Il ripasso di aprile dura due minuti: il ricordo ormai si ritrova in fretta.",
   ricordare=["i re di Roma, in ordine"])
es(S, A, T, 'aiuto-alto', "Venerdì alle 18:00 memorizzi dieci parole di inglese. Date già segnate nel diario: venerdì alle 18:10, sabato, il venerdì dopo. Manca l'ultima: quando?",
   ["Domenica", "Circa un mese dopo", "Il giorno prima della prova, comunque sia", "Non serve: tre ripassi bastano"], 1,
   "Lo schema è 10 minuti, un giorno, una settimana, un mese: intervalli sempre più lunghi, ripassi sempre più brevi.")
es(S, A, T, 'aiuto-medio', "Lunedì studi la divisione dei poteri (si capisce) e tre date di trattati (dati da ricordare). Passo 1 fatto: hai segnato le date dei ripassi. Ora il "
   "ripasso del giorno dopo: come lo fai?",
   ["Rileggi il capitolo dall'inizio", "A libro chiuso spieghi la divisione dei poteri e scrivi le tre date dalle immagini, poi controlli: se manca un passaggio torni a capire, se manca una data rafforzi l'immagine",
    "Riascolti la lezione mentre fai altro", "Ripeti a voce le tre date dieci volte"], 1,
   "Richiamo a mente, poi controllo, con il rimedio giusto per ogni vuoto: capire di nuovo il ragionamento, rafforzare l'immagine del dato.")
es(S, A, T, 'solo-consegna', "Mancano tre settimane alla prova e hai appena finito il capitolo sulla Rivoluzione francese, con cinque date. Quale piano segue tutto il satellite?",
   ["Rileggere il capitolo ogni sera", "Ripassi a memoria dopo 10 minuti, domani, tra una settimana e nei giorni prima della prova: spiegazione a libro chiuso, date dalle immagini, controllo e immagini rafforzate dove mancano",
    "Ripassare tutto l'ultimo giorno", "Nessun ripasso: il capitolo è chiaro"], 1,
   "Lo schema a intervalli si adatta alla data della prova; ogni ripasso è un richiamo a mente seguito dal controllo. Rileggere ogni sera dà solo l'impressione di sapere.")


# «Dato da ricordare» anche su quesiti già scritti, riconosciuti da un pezzo della domanda
RICORDARE = {"capitale dell'Australia è Canberra": ["Canberra capitale dell'Australia"], "«mitocondrio»": ["mitocondrio"],
             "cognome «Gronchi»": ["Gronchi"], "«Kanchenjunga»": ["Kanchenjunga"], "«Mesopotamia»": ["Mesopotamia"], "cognome «Pascoli»": ["Pascoli"],
             "«Termopili»": ["Termopili"], "vissuto nel 1800": ["1800"], "vissuto nel 1500": ["1500"], "l'anno 1700": ["1700"],
             "(art. 2901 del codice civile)": ["azione revocatoria", "art. 2901 del codice civile"]}
for k, r in RICORDARE.items():
    trovate = [v for v in VOCI if k in v['dati']['domanda']['valore']]
    assert len(trovate) == 1, (k, len(trovate))
    trovate[0].setdefault('ricordare', r)


# ───────────────────────── scrittura ─────────────────────────
PIANETI = [{'id': 'aba-memoria', 'nome': 'Come funziona la memoria', 'lezioni': [1, 2, 3, 4]},
           {'id': 'aba-immagini', 'nome': 'Immagini e associazioni', 'lezioni': [5, 6, 7]},
           {'id': 'aba-sistemi', 'nome': 'Sistemi per ricordare e ripasso', 'lezioni': [8, 9, 10]}]
for p in PIANETI: p['satelliti'] = [s['id'] for s in SAT if s['pianeta'] == p['id']]
ids = [v['id'] for v in VOCI]
assert len(ids) == len(set(ids)), 'id doppi'
VIETATI = re.compile(r'P\.A\.V|Schedario Mentale|Cordua|stato Alpha|barocc', re.I)
for s in SAT:
    mie = [v for v in VOCI if v['sat'] == s['id']]
    s['passi'] = {n: [v['id'] for v in mie if v['passo'] == n] for n in (1, 2, 3)}
    s['quesiti_passi_2_3'] = len(s['passi'][2]) + len(s['passi'][3])
    assert len(s['passi'][1]) <= 8, (s['id'], 'passo 1 oltre le 8 domande di una lezione: esempi ed esercizi non arriverebbero tutti')
    for t, x in [(t['titolo'], t['testo']) for t in s['leggi']['sezioni']] + [('strategia', s['strategia']['valore'])]:
        assert not VIETATI.search(x), (s['id'], t)
for s in SAT:
    sz = s['leggi']['sezioni']
    assert len(sz) <= 10, (s['id'], len(sz))
    for c in sz:
        n = len(c['testo'].split())
        if not c.get('lunga'): assert 30 <= n <= 70, (s['id'], c['titolo'], n)
for v in VOCI:
    testo = json.dumps(v['dati'], ensure_ascii=False)
    assert not re.search(r'P\.A\.V|Schedario Mentale|Cordua', testo), v['id']
# «Dato da ricordare» (20/12/2026): tipo del dato per ogni quesito con «ricordare», per il campo «dato» dell'app
# (nome, data, sigla, formula, elenco: DATO_TIPI in atlante/build/testi.py, DR_TIPI in js/percorso.js). Ogni quesito con «ricordare» deve averlo.
DATO = {'aba.bas.15': 'sigla',
        **{i: 'data' for i in ('aba.lis.03', 'aba.lis.10', 'aba.lis.11', 'aba.cod.14', 'aba.cod.15', 'aba.cod.16', 'aba.cod.17', 'aba.cod.18')},
        **{i: 'elenco' for i in ('aba.lis.18', 'aba.lis.19', 'aba.lis.20', 'aba.lis.21', 'aba.rip.16')}}
for v in VOCI:
    if v.get('ricordare'): v['dato'] = DATO.get(v['id'], 'nome')
assert set(DATO) <= {v['id'] for v in VOCI if v.get('ricordare')}, sorted(set(DATO) - {v['id'] for v in VOCI if v.get('ricordare')})
OUT = {'version': 1, 'galassia': 'aba-test-docente', 'nome_galassia': 'Test di ammissione LUISS con Docente',
       'sistema': {'id': 'aba-metodo', 'nome': 'Metodo di studio e memoria', 'icona': '🧠', 'livello': 1},
       'nota': ("Contenuti del Livello 1 («Metodo di studio e memoria», offerta a parte), scritti il 18/12/2026 dalla chat principale: un satellite per "
                "lezione live (1–10), in tre pianeti. Fonte: materiale docente delle lezioni 1–10, riscritto con parole nostre, con le correzioni "
                "scientifiche decise il 17/12/2026 e nomi descrittivi al posto dei nomi registrati. Il test di partenza resta una prova della galassia "
                "(qui solo richiamato); la guida all'app sta nel primo satellite del Livello 2. Tutti i quesiti sono nuovi («AI») e chiedono di capire "
                "e applicare le tecniche. Fase 2 dei contenuti (19/12/2026, con il «Livello 1 senza docente»): nel passo 1 di ogni satellite un esempio svolto, esercizi in cui l'aiuto cala (campo «forma») e, nei satelliti su immagini e sistemi, un esempio modello con la lista di controllo; il campo «ricordare» segna i dati senza logica e «dato» il loro tipo (nome, data, sigla, formula, elenco), che l'app usa per «Dato da ricordare». Tutto da verificare dal docente. Dextera non è prodotta né approvata da LUISS."),
       'pianeti': PIANETI, 'satelliti': SAT, 'voci': VOCI}
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'livello1.json')
json.dump(OUT, open(p, 'w'), ensure_ascii=False, indent=1)
for s in SAT:
    print(f"{s['id']:16} L{s['lezione']:<2}  passo1={len(s['passi'][1])}  passi2/3={s['quesiti_passi_2_3']}")
print(len(VOCI), 'voci')

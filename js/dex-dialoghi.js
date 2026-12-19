/* DEX fase 3 (v0.141.0, piano approvato dall'autore il 14/12/2026): le battute già scritte di DEX. Solo dati, nessuna logica, niente AI.
   Le regole su quando parla sono in dex-voce.js; il tono è in docs/dex/identita.md:
   - curioso, caldo, un po' sornione; l'ironia è sulla situazione, mai sulla persona;
   - italiano neutro rispetto al genere di chi legge (niente «Bentornato», «bravo/a», «pronto/a»);
   - 4–16 parole per battuta, al massimo 2 frasi; niente fatti medici, niente pressione sulle serie, niente colpa per gli errori;
   - nessuna battuta svela una risposta: DEX parla solo dopo la risposta o fuori dalle domande.
   Segnaposto: {nome} (struttura), {n} (numero), sostituiti e messi in sicurezza da dex-voce.js.
   Ogni momento: posa (file di ASSET qui sotto) e frasi. Per cambiare o aggiungere una battuta basta questo file (e APP_VERSION +1 in sw.js). */
/* Pose e forme di DEX: file in img/dex/ (prima in dex.js, che lo riesporta; v0.172.0). */
export const ASSET=Object.freeze({
 naturale:'dex-neutral.webp',
 curioso:'dex-curious.webp',
 icona:'dex-curious.webp',
 felice:'dex-happy.webp',assonnato:'dex-sleepy.webp',pensieroso:'dex-thoughtful.webp',sorpreso:'dex-surprised.webp',determinato:'dex-determined.webp',sornione:'dex-sly.webp',
 // forme di metamorfosi (solo illustrazioni stilizzate, mai al posto dei modelli anatomici)
 'forma-cuore':'dex-morph-heart.webp','forma-encefalo':'dex-morph-brain.webp','forma-osso':'dex-morph-femur.webp',
 'forma-neurone':'dex-morph-neuron.webp','forma-polmoni':'dex-morph-lungs.webp'
});

export const DIALOGHI=Object.freeze({
 /* ---------- nelle lezioni, dopo la risposta (mai nella domanda) ---------- */
 giusta_ripresa:{posa:'sornione',frasi:[
  'Visto? L\'errore di prima ha fatto il suo lavoro.',
  'Eccola. Un errore ben guardato vale più di una risposta fortunata.',
  'Rotta corretta. Sbagliare prima ha aiutato a ricordare.',
  'Ora sì: questa volta la memoria ha tenuto.']},
 giusta_fila:{posa:'determinato',frasi:[
  '{n} di fila: la mappa si disegna quasi da sola.',
  '{n} giuste di seguito. Il ritmo c\'è.',
  '{n} di fila. Queste strutture cominciano a sembrare familiari.',
  'Ancora giusta: {n} di seguito, senza scossoni.']},
 maestria:{posa:'sorpreso',frasi:[ // v0.145.1: sorpreso (prima felice), scelta dell'autore
  '{nome}: maestria piena raggiunta. Un punto fermo sulla mappa.',
  'Maestria 3 per {nome}: territorio conosciuto.',
  '{nome} arriva a maestria 3. Una rotta ormai sicura.',
  'Maestria piena su {nome}. Il ripasso ne terrà viva la memoria.']},
 errore:{posa:'pensieroso',frasi:[
  'Non era questa. Guarda dove si trova davvero, poi si riparte.',
  'Un errore adesso è una scoperta, non un voto.',
  'Succede a chiunque studi sul serio. La spiegazione qui sotto aiuta.',
  'Nessun problema: è proprio così che una struttura si fissa.',
  'Strada sbagliata, ma ora la mappa è più chiara.']},
 /* v0.148.0 (chiesto dall'autore): tre errori di fila, DEX determinato: niente colpa, si cambia passo */
 errore_fila:{posa:'determinato',frasi:[
  'Momento difficile, succede. Leggi bene la spiegazione e si riparte.',
  'Tre risposte difficili di fila: rallentiamo e rileggiamo insieme.',
  'Qui serve un passo alla volta. La spiegazione sotto è la chiave.']},
 tempo:{posa:'pensieroso',frasi:[
  'Il tempo è volato. Con calma: la risposta è qui sotto.',
  'Tempo scaduto. Leggi la spiegazione, poi si riparte.',
  'Il cronometro ha vinto questo giro. Al prossimo si recupera.']},

 /* ---------- schermata del risultato ---------- */
 /* Esame (v0.145.0, deciso dall'autore): due espressioni, la prima per l'esito e poi (`poi`), in dissolvenza, DEX determinato verso la prossima
    sfida. Superato: felice → determinato; non superato: pensieroso (non triste: niente colpa) → determinato. Ogni battuta contiene già i due tempi. */
 esame_ok:{posa:'felice',poi:'determinato',frasi:[
  'Esame superato: il titolo è meritato. Ora, verso il prossimo pianeta.',
  'Esame superato! Un pianeta attraversato, e la prossima rotta già aspetta.',
  'Promozione sul campo: esame superato. Si riparte verso nuove scoperte.']},
 /* v0.146.0 (chiesto dall'autore): l'esame che completa un sistema (tutti i pianeti con l'esame superato): DEX felice, senza passaggio */
 fine_sistema:{posa:'felice',frasi:[
  'Sistema completato: ogni pianeta, esame dopo esame. Che viaggio!',
  'Tutti i pianeti del sistema superati. Un traguardo da ricordare.',
  'Sistema completato! Una mappa intera, esplorata fino in fondo.']},
 /* v0.147.0 (chiesto dall'autore): l'esame che completa una galassia (tutti i sistemi completati): DEX sorpreso, senza passaggio */
 fine_galassia:{posa:'sorpreso',frasi:[
  'Una galassia intera, completata. Da qui si vede tutta la mappa.',
  'Galassia completata: ogni sistema, ogni pianeta. Straordinario.',
  'Tutti i sistemi della galassia superati. Che viaggio è stato!']},
 esame_ko:{posa:'pensieroso',poi:'determinato',frasi:[
  'Non stavolta. Ripassa i satelliti indicati: la prossima andrà meglio.',
  'Esame non superato, ma ora si sa dove lavorare. Si riprova.',
  'Ogni tentativo mostra la rotta. Un ripasso e si torna all\'esame.']},
 fine_satellite:{posa:'sorpreso',frasi:[ // v0.145.2: di nuovo sorpreso, come la maestria 3 (scelta dell'autore; nella v0.144.2 era felice)
  'Un satellite acceso! Da qui si vede più lontano.',
  'Satellite acceso: un nuovo punto luminoso sulla mappa.',
  'Si è acceso un satellite. Bella scoperta, davvero.']},
 fine_cuori0:{posa:'pensieroso',frasi:[
  'Cuori finiti, ma ora sai dove guardare. Riproviamo quando vuoi.',
  'I cuori sono finiti, non la strada. Le sbagliate tornano presto.',
  'Questa volta è andata così. Le strutture difficili ora hanno un nome.']},
 traguardo:{posa:'felice',frasi:[
  '{n} giorni di fila. Costanza, non fretta: funziona.',
  '{n} giorni di seguito a bordo. Bella rotta.',
  'Traguardo: {n} giorni di fila. Il viaggio continua.']},
 giorno:{posa:'felice',frasi:[
  'Anche oggi a bordo: il giorno conta per la serie.',
  'Il giorno di studio conta già per la serie.',
  'Oggi si è studiato abbastanza perché conti per la serie.']},
 fine_stelle3:{posa:'felice',frasi:[
  'Tre stelle: questa zona ormai è territorio conosciuto.',
  'Tre stelle piene. Una rotta percorsa senza esitazioni.',
  'Tutte e tre le stelle. Questa lezione ha lasciato il segno.']},
 fine_passo:{posa:'determinato',frasi:[
  'Passo fatto. Il prossimo è già sulla mappa.',
  'Un passo in più completato: la rotta prosegue.',
  'Passo fatto. Si può proseguire o fermarsi qui, a scelta.']},
 fine:{posa:'curioso',frasi:[
  'Lezione finita. Ogni giro aggiunge qualcosa alla mappa.',
  'Fatto. Le strutture viste oggi torneranno nel ripasso.',
  'Un altro pezzo di mappa esplorato.',
  'Finita. Una pausa ora aiuta a fissare quanto visto.']},

 /* ---------- Universo: primo accesso del giorno (una volta al giorno): mattina 6–12, pomeriggio 12–18, sera 18–24, notte 0–6 ---------- */
 /* v0.151.0: dialogo (`passi`: una battuta per volta, «›» per andare avanti, ogni battuta con la sua posa). Presentazione di DEX.
    v0.168.0: è il primo passo del tour (tour.js), non più un fumetto nell'Universo. Testi del tour approvati dall'autore il 15/12/2026. */
 presentazione:{posa:'curioso',passi:[
  {posa:'curioso',testo:'Ciao! Sono DEX, compagno di viaggio in questo universo.'},
  // v0.168.0 (chiesto dall'autore, battute approvate il 15/12/2026): DEX spiega che è un mutaforma; `forme`: mentre dice la battuta passa per tutte le sue forme (tour.js)
  {posa:'sornione',testo:'Sono un mutaforma: posso diventare qualsiasi cosa immaginiamo.',forme:true},
  {posa:'determinato',testo:'Prendo la forma di ciò che studi, per aiutarti e guidarti.'},
  {posa:'sornione',testo:'Facciamo un giro veloce: in un minuto sai dove sta tutto.'},
  {posa:'naturale',testo:'Puoi saltare quando vuoi. Il giro si rivede da ⚙️ → Aiuto.'}]},
 saluto_mattina:{posa:'curioso',frasi:[
  'Buongiorno! Una rotta breve per cominciare?',
  'Mattina: buon momento per il ripasso del giorno.',
  'Eccoci di nuovo a bordo. Da dove riprendiamo?']},
 saluto_pomeriggio:{posa:'curioso',frasi:[
  'Buon pomeriggio. Da dove riprendiamo?',
  'Eccoci di nuovo a bordo. Quale sistema oggi?',
  'Pomeriggio di esplorazione? La mappa aspetta.']},
 saluto_sera:{posa:'curioso',frasi:[
  'Buonasera. Anche dieci minuti bastano per un passo.',
  'Sera tranquilla: un ripasso breve prima di chiudere?',
  'Eccoci di nuovo a bordo. Una rotta corta, stasera?']},

 /* da mezzanotte alle 6 (dalla v0.144.1; v0.142.0, scelta dell'autore): DEX assonnato, nessun invito a studiare; una frase sola, decisa dall'autore */
 saluto_notte:{posa:'assonnato',frasi:[
  'A bordo anche di notte. Una cosa breve, poi si riposa.']},

 /* ---------- stati vuoti ---------- */
 /* v0.150.0 (chiesto dall'autore): si apre un pianeta ancora da iniziare (nella mappa, sotto la riga di DEX) */
 pianeta_nuovo:{posa:'curioso',frasi:[
  'Un pianeta nuovo: {nome}. Chissà cosa nasconde.',
  'Prima volta su {nome}? Si comincia dal primo satellite.',
  '{nome}, terra inesplorata. Curiosità accesa?']},
 vuoto_atlante:{posa:'curioso',frasi:[
  'Questo sistema si studia a quiz: l\'atlante vive negli altri.',
  'Qui niente figure da esplorare. Le domande della galassia aspettano.']},
 vuoto_palestra:{posa:'curioso',frasi:[
  'Qui niente giochi: questa galassia si allena sui quesiti.',
  'Palestra vuota in questa galassia. I quesiti della galassia fanno da allenamento.']},

 /* ---------- modalità copilota: toccando DEX nell'Universo (consigli generali, nessun dato dello studente: quelli sono la fase 4) ---------- */
 consiglio:{posa:'sornione',frasi:[
  'Continua riparte dal passo lasciato a metà.',
  'Il Ripasso del giorno è il modo più breve per non dimenticare.',
  'Una struttura sbagliata torna presto: è fatto apposta.',
  'Nell\'atlante le strutture del sistema aperto si vedono in 2D e 3D.',
  '«Lo so già» mette alla prova senza spiegazioni, se la materia è familiare.']}
});

/* ---------- Tour dell'app guidato da DEX (v0.168.0, chiesto dall'autore; battute approvate il 15/12/2026) ----------
   Un passo del tour (chiave `k` in tour.js) → le sue battute, una per volta con ‹ ›, ognuna con la sua posa.
   Il primo passo usa DIALOGHI.presentazione. Con DEX in silenzio il tour usa i testi neutri di tour.js. */
const b=(posa,testo)=>({posa,testo});
export const TOUR=Object.freeze({
 profilo:[b('sornione','Questa foto apre il tuo Profilo: badge, competenze e date degli esami.'),
  b('sornione',"L'anello dorato si riempie con l'esperienza. Quando è pieno, sali di livello.")],
 serie:[b('determinato','🔥 conta i giorni di fila in cui studi.'),
  b('determinato',"⭐ è l'esperienza guadagnata. Per la serie basta l'obiettivo del giorno.")],
 notifiche:[b('curioso','Qui arrivano traguardi, ripasso pronto e messaggi di amici e docenti.'),
  b('curioso','Il numero rosso dice quante sono nuove.')],
 musica:[b('felice','Musica da studio o da gioco, più i suoni delle risposte.'),
  b('felice','Si spegne quando vuoi.')],
 impostazioni:[b('naturale','Account, tema chiaro o scuro, uso offline, privacy e domande frequenti.'),
  b('sornione','Da qui scegli anche quanto parlo io, o se resto in silenzio.')],
 universo:[b('curioso','Ogni galassia è un percorso di studio, ogni sistema una materia.'),
  b('curioso','Dentro un sistema ci sono i pianeti, le unità, e i satelliti, gli argomenti.'),
  b('sorpreso','Ogni satellite ha sei passi. Finiti tutti, il satellite si accende ✨.')],
 galassie:[b('curioso','Tocca il nome della galassia per aprire il pannello: lì cambi galassia.'),
  b('felice','Sotto trovi la vetrina e, in basso, il negozio 🛍. Scorciatoia: tocca di nuovo 🪐 nella barra.')],
 ripasso:[b('pensieroso','Ciò che impari torna dopo 1, 3, 7 giorni: così resta.'),
  b('determinato','Al massimo dieci domande al giorno. Finirle vale un giorno di serie.')],
 palestra:[b('determinato','Qui ci si allena liberamente, anche con modelli 2D e 3D.'),
  b('determinato','Tocca una zona del corpo per allenarti proprio lì.')],
 atlante:[b('sorpreso','Questo porta il mio nome: è il tuo atlante anatomico.'),
  b('curioso','Figura 2D o modello 3D da ruotare, a strati.'),
  b('curioso',"Mostra le strutture del sistema che stai studiando nella Galassia.")],
 flotta:[b('felice','Amici, classifiche e la tua casata: una gara a squadre per stagione.'),
  b('felice','Poi gli equipaggi: piccoli gruppi con un obiettivo ogni settimana.')],
 fine:[b('determinato','Ora tocca a te: Continua porta al prossimo passo.'),
  b('naturale','Io resto qui accanto. Buono studio!')]
});

/* ---------- DEX fase 4 (v0.170.0): consigli sui dati veri dello studente, con regole fisse (dex-voce.js, consiglioDa) ----------
   Battute approvate dall'autore il 15/12/2026. I segnaposto con singolare e plurale ({manca}, {g}, {torna}, {n}) li riempie chi chiama,
   così «1 giorno» e «3 giorni» restano giusti. I nomi di strutture e satelliti tra «» (si legge bene qualunque sia il genere del nome). */
export const CONSIGLI=Object.freeze({
 consiglio_esame:{posa:'determinato',frasi:["{manca} {g} all'esame di {nome}: puntiamo sul ripasso."]},
 consiglio_ripasso:{posa:'determinato',frasi:['Oggi {torna} {n} nel ripasso: pochi minuti e restano.']},
 consiglio_pianeta:{posa:'felice',frasi:["I satelliti di {nome} sono tutti accesi: l'esame ti aspetta."]},
 consiglio_satellite:{posa:'curioso',frasi:['A «{nome}» manca un passo per accendersi.']},
 consiglio_incerta:{posa:'pensieroso',frasi:['La struttura «{nome}» è ancora incerta: proviamo a richiamarla?']},
 consiglio_spegne:{posa:'pensieroso',frasi:['«{nome}» si sta spegnendo: un ripasso lo riaccende.']},
 consiglio_ritorno:{posa:'felice',frasi:['Che bello rivederti! Ripartiamo dal ripasso per riprendere il filo.']},
 consiglio_obiettivo:{posa:'curioso',frasi:["{manca} {xp} XP all'obiettivo di oggi."]},
 fine_difficile:{posa:'sornione',frasi:['«{nome}» ha dato filo da torcere: torna domani nel ripasso.']}
});

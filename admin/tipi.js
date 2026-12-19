/* Tipi di contenuto dell'editor delle galassie (T4, v0.252.0), come i «content types» di H5P: un catalogo da cui si sceglie il tipo, si dice
   dove va e si apre il suo editor con l'anteprima. Solo dati: il disegno e i passi per creare stanno in admin/editor.js.
   k: chiave (anche nelle impostazioni dell'editor, tenerla uguale al file 20270224090000_dextera_editor_tipi.sql);
   dove: 'satellite' | 'passo' | 'modulo' (caso clinico) | null; pronto: false = arriva con una fase dopo (fase);
   modi: modi dell'editor in cui si crea ('dx' amministratori, 'ente' staff dell'ente, 'corso' solo contenuti). */
export const GRUPPI=[['quiz','❓','Quiz e domande'],['media','🎞','Testi e media'],['anatomia','🦴','Anatomia sulla figura e sul modello 3D'],['grafici','📈','Grafici e formule'],['giochi','🕹','Giochi']];
export const TIPI=[
 {k:'quesito',g:'quiz',ic:'❓',nome:'Quesito a scelta multipla',dove:'passo',modi:['dx','ente'],pronto:true,
  desc:'La domanda standard di Dextera: da 3 a 5 risposte (la prima scritta è la giusta, l\'app le mescola), spiegazione, concetto da presentare e risposta scritta facoltativa (parola o numero).',
  uso:'Passi dei corsi a quiz (MCB, Test UCBM, LUISS, ABA) e domande scritte dei passi di anatomia; entra in lezione, ripasso ed esame del pianeta.'},
 {k:'quesito-tabella',g:'quiz',ic:'📋',nome:'Quesito con tabella e trappola',dove:'passo',modi:['dx','ente'],pronto:true,test:true,
  desc:'Il quesito dei test d\'ammissione: tabella o grafico dentro la domanda, ordine fisso delle risposte, trappola spiegata, tipo di quesito; l\'anteprima disegna la tabella o il grafico come l\'app.',uso:'Galassie LUISS e ABA.'},
 {k:'vf',g:'quiz',ic:'⚖️',nome:'Vero, falso o non ricavabile',dove:'passo',modi:['dx','ente'],pronto:true,test:true,
  desc:'Un brano e un\'affermazione: vero, falso o non ricavabile dal testo, sempre in quest\'ordine.',uso:'Galassie LUISS e ABA (testo).'},
 {k:'scelta',g:'quiz',ic:'❓',nome:'Domanda a scelta in «Leggi e guarda»',dove:'satellite',modi:['dx','ente','corso'],pronto:true,
  desc:'Una domanda fra le schede (o dopo un video): la prima risposta è la giusta; dopo un video la giusta dà XP.',uso:'Carosello «Leggi e guarda» del satellite.'},
 {k:'likert',g:'quiz',ic:'📊',nome:'Scala da 1 a 5',dove:'satellite',modi:['dx','ente','corso'],pronto:true,
  desc:'Come si sente lo studente su un punto, da 1 a 5 con le etichette agli estremi. Nessuna risposta giusta, niente XP: va nel registro delle risposte.',uso:'Carosello «Leggi e guarda», dopo i video, nei reel.'},
 {k:'aperta',g:'quiz',ic:'✍️',nome:'Risposta aperta',dove:'satellite',modi:['dx','ente','corso'],pronto:true,
  desc:'Una risposta breve scritta dallo studente (fino a 300 caratteri), salvata nel registro delle risposte.',uso:'Carosello «Leggi e guarda», dopo i video, nei reel.'},
 {k:'caso',g:'quiz',ic:'🩺',nome:'Caso clinico',dove:'modulo',modi:['dx'],pronto:true,
  desc:'Indizi che si scoprono uno alla volta, ipotesi sul distretto e risposta (un muscolo o un osso), con la spiegazione.',uso:'Passo «caso clinico» dei satelliti ed esame del pianeta (anatomia, neurologia, cuore, polmoni).'},
 {k:'testo',g:'media',ic:'📄',nome:'Scheda di testo',dove:'satellite',modi:['dx','ente','corso'],pronto:true,
  desc:'Una idea per scheda, con titoli, elenchi, grassetto e corsivo; misura del carattere e scheda lunga che scorre.',uso:'Carosello «Leggi e guarda» del satellite.'},
 {k:'video',g:'media',ic:'🎬',nome:'Video',dove:'satellite',modi:['dx','corso'],pronto:true,
  desc:'Un video di YouTube con i sottotitoli, riservato o libero, con una domanda facoltativa dopo il video.',uso:'Carosello «Leggi e guarda» del satellite.'},
 {k:'presentazione',g:'media',ic:'🗂',nome:'Presentazione «Leggi e guarda»',dove:'satellite',modi:['dx','ente','corso'],pronto:true,
  desc:'Tutte le schede del satellite insieme, come un carosello: ordine, misura, registrazione della lezione e anteprima come sul telefono.',uso:'Satellite (prima del passo 1).'},
 {k:'strategia',g:'media',ic:'🧭',nome:'Strategia',dove:'satellite',modi:['dx','ente','corso'],pronto:true,
  desc:'Il metodo per affrontare i quesiti di quell\'argomento, mostrato nel satellite.',uso:'Satellite dei corsi a quiz.'},
 {k:'reel',g:'media',ic:'📱',nome:'Reel',dove:'satellite',modi:['dx','ente','corso'],pronto:true,perm:'reel',
  desc:'Un tratto verticale da 1 a 3 minuti di un video di YouTube, con una domanda facoltativa; si attiva dopo il segno «visto».',uso:'Pulsante «🎬 Reel» della galassia.'},
 {k:'studia',g:'media',ic:'📚',nome:'Testo o video di Studia',dove:'satellite',modi:['dx'],pronto:true,
  desc:'Approfondimento gratuito o a pagamento, con «Rivedi la spiegazione» dopo un errore e domande di richiamo alla fine.',uso:'Riquadro «Studia» del sistema, del pianeta e del satellite.'},
 {k:'trova2d',g:'anatomia',ic:'🎯',nome:'Trova sulla figura',dove:'satellite',modi:['dx'],pronto:true,
  desc:'Lo studente tocca sulla figura 2D la struttura chiesta (ossa, reperi, muscoli, parti del cervello).',uso:'Blocco «🎮 Attività» del satellite e Palestra.'},
 {k:'trova3d',g:'anatomia',ic:'🧊',nome:'Trova sul modello 3D',dove:'satellite',modi:['dx'],pronto:true,
  desc:'Lo studente tocca la struttura sul modello 3D di DexAtlante; le strutture si scelgono toccandole sul modello.',uso:'Blocco «🎮 Attività» del satellite e Palestra.'},
 {k:'ricomponi3d',g:'anatomia',ic:'🧩',nome:'Ricomponi sul modello 3D',dove:'satellite',modi:['dx'],pronto:true,
  desc:'Pezzi da rimettere al loro posto sul modello 3D.',uso:'Blocco «🎮 Attività» del satellite e Palestra.'},
 {k:'collega3d',g:'anatomia',ic:'🔗',nome:'Collega sul modello 3D',dove:'satellite',modi:['dx'],pronto:true,
  desc:'Origine e inserzione dei muscoli, o coppie di parti del modello da collegare.',uso:'Blocco «🎮 Attività» del satellite e Palestra.'},
 {k:'grafico',g:'grafici',ic:'📈',nome:'Grafico da esplorare',dove:'satellite',modi:['dx'],pronto:true,
  desc:'Funzioni e dati con i cursori per cambiare i parametri; formule scritte come nei libri.',uso:'Blocco «🎮 Attività» del satellite, quesiti con il grafico.'},
 // giochi del percorso LUISS (v0.263.0, docs/giochi-luiss/piano.md): motori dei pacchetti con stimolo, «Escludi» e cronometro (js/giochi.js)
 {k:'g-vfn',g:'giochi',ic:'⚖️',nome:'Vero, falso o non ricavabile',dove:'satellite',modi:['dx'],pronto:true,
  desc:'Un brano breve a sinistra (sul telefono sopra), una frase alla volta: vero, falso o non ricavabile, con la spiegazione sull\'errore. Ogni frase può allenare un quesito del satellite.',uso:'Blocco «🎮 Attività» del satellite e Palestra (LUISS, ABA, enti).'},
 {k:'g-leggigrafico',g:'giochi',ic:'📊',nome:'Leggi il grafico',dove:'satellite',modi:['dx'],pronto:true,
  desc:'Un grafico o una tabella a sinistra (sul telefono sopra) e domande calcolate dai dati: variazione, variazione percentuale, rapporto, massimo, minimo, quota sul totale. Le risposte sbagliate vengono dagli errori tipici, ognuna con il suo perché.',uso:'Blocco «🎮 Attività» del satellite e Palestra (LUISS, ABA, enti).'},
 {k:'g-seallora',g:'giochi',ic:'🔀',nome:'Smonta il «se… allora»',dove:'satellite',modi:['dx'],pronto:true,
  desc:'Una frase condizionale («se… allora», «tutti», «nessuno», «solo se», «a meno che») resta in vista; a destra 3–4 domande: che cosa ne segue, la negazione, la contronominale, che cosa non segue. Dopo la risposta lo schema della frase.',uso:'Blocco «🎮 Attività» del satellite e Palestra (LUISS, ABA, enti).'},
 {k:'g-calcolo',g:'giochi',ic:'🧮',nome:'Calcolo a mente',dove:'satellite',modi:['dx'],pronto:true,
  desc:'Domande di calcolo fatte dall\'app con modelli controllati (percentuali, sconti, frazioni, proporzioni, media, velocità, scala…): si scelgono modelli, livello e numero di domande, anche in modalità «stima». Le risposte sbagliate vengono dagli errori tipici, ognuna con il suo perché.',uso:'Blocco «🎮 Attività» del satellite e Palestra (LUISS, ABA, enti).'},
 {k:'g-ordina',g:'giochi',ic:'🔢',nome:'Metti in fila',dove:'satellite',modi:['dx'],pronto:true,
  desc:'Ordinamenti con indizi (persone in fila, classifiche, giorni): lo studente sposta gli elementi trascinando, con ↑ ↓ o toccando l\'elemento e poi il posto, e ha due tentativi. I vincoli fanno controllare all\'app che la soluzione sia unica.',uso:'Blocco «🎮 Attività» del satellite e Palestra (LUISS, ABA, enti).'},
 {k:'html',g:'giochi',ic:'🕹',nome:'Gioco HTML',dove:null,modi:['dx'],pronto:false,zip:true,
  desc:'Un gioco fatto a parte (codice HTML), che gira isolato nell\'app. È codice: si carica come pacchetto, solo dagli amministratori.',uso:'Palestra.'}];
export const TIPI_K=TIPI.map(t=>t.k);
export const tipo=k=>TIPI.find(t=>t.k===k);

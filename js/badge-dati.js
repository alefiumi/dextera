/* Dati dei badge del codice e nomi dei tipi di traguardo, senza dipendenze: li usano l'app (badges.js, che sa contare i tipi) e il
   gestionale (admin/, che li mostra e li modifica). Ogni riga: [id, icona, nome, descrizione, tipo, soglia, titolo, per percorso, fase 5].
   Gli id e i testi coincidono con le righe di badge_classes (i primi 20 sono in comune con BodyMania: quelle righe non si toccano).
   I tipi coincidono con private.badge_tipi() del file supabase/migrations/20261203090000_dextera_regole.sql. */
export const TIPI_NOMI={"partite": "Partite finite", "perfetti": "Round perfetti", "serie": "Giorni di serie", "xp": "XP totali", "livello": "Livello", "giuste": "Risposte giuste", "maestria": "Strutture alla maestria piena", "sfide3d": "Sfide diverse sul modello 3D", "casi": "Casi clinici finiti (Palestra)", "moduli": "Moduli giocati (corpo, cervello, 3D)", "satelliti": "Satelliti accesi", "pianeti": "Esami dei pianeti superati", "corsi": "Corsi completati", "sistemi": "Pianeti con tutti i satelliti brillanti", "ripassi": "Ripassi del giorno finiti", "prove": "Prove «Lo so già» superate", "stagioni": "Stagioni vinte con la casata", "equipaggio": "Obiettivi d'equipaggio raggiunti", "minuti": "Minuti di studio in tutto", "minuti_fila": "Minuti di studio di fila (pause sotto i 5 minuti)", "accessi": "Giorni di studio", "letti": "«Leggi e guarda» letti fino in fondo", "video": "Video con la domanda risposta", "live": "Lezioni dal vivo seguite", "prove_intere": "Prove intere finite (Test di partenza, simulazioni)", "prova_finita": "Una prova intera finita (quale: id della prova)", "punti_prova": "Punti in una prova intera (quale: id della prova)", "sistema": "Sistema completato (quale: id del sistema)", "livello_accesi": "Tutti i satelliti di un livello accesi (quale: numero del livello)", "frequenza": "Frequenza di «Leggi e guarda» in % (nella galassia del badge)"}
// v0.240.0: tipi che vogliono il parametro «quale» (solo nei badge dell'ente)
export const TIPI_PARAM=["prova_finita","punti_prova","sistema","livello_accesi"];;
// v0.200.0: badge del codice che di serie si vedono solo dove una galassia ha corsi di anatomia (ambito 'anatomia'); gli altri sono 'generale'
export const AMBITO_ANATOMIA=['m10','m50','m150','d3','d3tutti','casi5','moduli'];
export const BADGE_DATI=[
 ['primo','🎬','Primo passo','Finisci la prima partita','partite',1],
 ['g10','🎮','Allenamento','Finisci 10 partite','partite',10],
 ['g100','🏋️','Instancabile','Finisci 100 partite','partite',100],
 ['perfetto','💯','Round perfetto','Rispondi giusto a tutte le domande di un round','perfetti',1],
 ['perfetti10','🎯','Cecchino','Fai 10 round perfetti','perfetti',10],
 ['s3','🔥','Tre di fila','Gioca 3 giorni di seguito','serie',3],
 ['s7','📅','Una settimana','Gioca 7 giorni di seguito','serie',7],
 ['s30','🗓️','Un mese intero','Gioca 30 giorni di seguito','serie',30],
 ['xp500','⭐','500 XP','Raccogli 500 XP','xp',500],
 ['xp2000','🌟','2000 XP','Raccogli 2000 XP','xp',2000],
 ['xp10000','💫','10000 XP','Raccogli 10000 XP','xp',10000],
 ['ok100','✅','Cento risposte giuste','Dai 100 risposte giuste','giuste',100],
 ['ok1000','🧠','Mille risposte giuste','Dai 1000 risposte giuste','giuste',1000],
 ['m10','🥉','Dieci in oro','Porta 10 strutture alla maestria piena','maestria',10],
 ['m50','🥈','Cinquanta in oro','Porta 50 strutture alla maestria piena','maestria',50],
 ['m150','🥇','Centocinquanta in oro','Porta 150 strutture alla maestria piena','maestria',150],
 ['d3','🧍','In tre dimensioni','Finisci una partita sul modello 3D','sfide3d',1],
 ['d3tutti','🌐','Esploratore 3D','Gioca quattro sfide diverse sul modello 3D','sfide3d',4],
 ['casi5','🩺','Occhio clinico','Finisci 5 casi clinici','casi',5],
 ['moduli','🗺️','Giramondo','Gioca in tutti i moduli: corpo, cervello e 3D','moduli',3],
 ['sat1','🛰️','Primo satellite acceso','Accendi il tuo primo satellite','satelliti',1,null,true,true],
 ['sapevo','💡','Lo sapevo già','Supera una prova «Lo so già»','prove',1,null,false,true],
 ['pianeta1','🪐','Primo pianeta','Supera l\'esame di un pianeta','pianeti',1,null,true,true],
 ['corso1','☀️','Primo corso','Completa un corso: tutti i suoi pianeti con l\'esame superato','corsi',1,'Esperto di un corso intero',true,true],
 ['sistema','✨','Sistema completo','Rendi brillanti tutti i satelliti di un pianeta','sistemi',1,'Mente brillante',true,true],
 ['costante','🔁','Ripasso costante','Finisci 10 Ripassi del giorno','ripassi',10,'Studente costante',false,true],
 ['stagione','🏆','Vincitore di stagione','Porta punti alla casata che vince una stagione','stagioni',1,'Campione di stagione',false,true],
 ['equipaggio','🤝','Obiettivo d\'equipaggio','Raggiungi con il tuo equipaggio l\'obiettivo della settimana','equipaggio',1,'Spirito d\'equipaggio',false,true]
];

/* Nomi a tema dell'interfaccia in un punto solo (DEX fase 1, v0.134.0; decisioni in docs/dex/).
   Nessun import: lo usano l'app (dex.js e gli altri moduli) e la pagina dell'atlante 3D (atlante/atlante.js), che non deve
   portarsi dietro lo stato dell'app. Il nome della sezione Atlante si cambia qui; identificatori, schede (`atlas`), chiavi
   salvate (`dextera-atlante`…) e cartelle (`atlante/`) restano quelli di prima. */
export const NOMI=Object.freeze({
 dex:'DEX',
 atlante:'DexAtlante',
 atlanteLungo:'DexAtlante, atlante anatomico 2D e 3D', // aria-label e title del pulsante in basso
 atlanteSotto:'atlante anatomico'                       // sottotitolo vicino al nome, dove c'è spazio
});

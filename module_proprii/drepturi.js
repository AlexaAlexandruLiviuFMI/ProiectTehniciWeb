/**
 * Obiect cu drepturile posibile ale utilizatorilor în aplicație.
 * @typedef {Object} Drepturi
 * @property {symbol} vizualizareUtilizatori Dreptul de a vizualiza lista de utilizatori
 * @property {symbol} stergereUtilizatori Dreptul de a șterge un utilizator
 * @property {symbol} modificareUtilizatori Dreptul de a modifica datele unui utilizator
 * @property {symbol} cumparareProduse Dreptul de a cumpăra produse
 * @property {symbol} vizualizareProduse Dreptul de a vizualiza produsele
 * @property {symbol} adaugareProduse Dreptul de a adăuga produse noi
 * @property {symbol} modificareProduse Dreptul de a modifica produse existente
 * @property {symbol} stergereProduse Dreptul de a șterge produse
 * @property {symbol} vizualizareGrafice Dreptul de a vizualiza graficele de statistici
 */

/** @type {Drepturi} */
const Drepturi = {
    vizualizareUtilizatori: Symbol("vizualizareUtilizatori"),
    stergereUtilizatori: Symbol("stergereUtilizatori"),
    modificareUtilizatori: Symbol("modificareUtilizatori"),
    cumparareProduse: Symbol("cumparareProduse"),
    vizualizareProduse: Symbol("vizualizareProduse"),
    adaugareProduse: Symbol("adaugareProduse"),
    modificareProduse: Symbol("modificareProduse"),
    stergereProduse: Symbol("stergereProduse"),
    vizualizareGrafice: Symbol("vizualizareGrafice")
};

module.exports = Drepturi;

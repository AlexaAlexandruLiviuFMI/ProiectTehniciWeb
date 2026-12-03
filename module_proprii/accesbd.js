const { Client } = require("pg");

/**
 * Clasă Singleton pentru accesarea și modificarea datelor în PostgreSQL.
 */
class AccesBD {
    /** @type {AccesBD|null} */
    static instanta = null;
    static #initializat = false;

    /**
     * Constructor privat (aruncă eroare dacă instanța a fost deja creată).
     */
    constructor() {
        if (AccesBD.instanta) {
            throw new Error("Clasa AccesBD a fost deja instanțiată!");
        }
        if (!AccesBD.#initializat) {
            throw new Error("Folosiți AccesBD.getInstanta() pentru a obține instanța.");
        }
        /** @type {import("pg").Client|null} */
        this.client = null;
    }

    /**
     * Inițializează conexiunea locală către baza de date PostgreSQL.
     * @param {Object} [config] Datele de autentificare opționale
     * @param {string} [config.user="dulce_user"]
     * @param {string} [config.password="parola_ta"]
     * @param {string} [config.database="dulce_de_povest"]
     * @param {string} [config.host="localhost"]
     * @param {number} [config.port=5432]
     */
    initLocal({
        user = "dulce_user",
        password = "local_development",
        database = "dulce_de_povest",
        host = "localhost",
        port = 5432
    } = {}) {
        this.client = new Client({ user, password, database, host, port });
        this.client.connect().catch((err) => {
            console.error("Eroare la conectarea PostgreSQL:", err.message);
        });
    }

    /**
     * Returnează obiectul Client al conexiunii active.
     * @returns {import("pg").Client}
     */
    getClient() {
        if (!AccesBD.instanta || !this.client) {
            throw new Error("Conexiunea la baza de date nu a fost inițializată.");
        }
        return this.client;
    }

    /**
     * Returnează instanța unică AccesBD și inițializează conexiunea dacă nu există.
     * @param {Object} [optiuni] Opțiuni de inițializare
     * @returns {AccesBD}
     */
    static getInstanta(optiuni = {}) {
        if (!AccesBD.instanta) {
            AccesBD.#initializat = true;
            AccesBD.instanta = new AccesBD();
            AccesBD.instanta.initLocal(optiuni);
        }
        return AccesBD.instanta;
    }

    /**
     * Selectează înregistrări din baza de date (cu callback).
     * @param {Object} obiect Configurația query-ului
     * @param {string} obiect.tabel Numele tabelului
     * @param {string[]} obiect.campuri Lista de coloane
     * @param {string[]} [obiect.conditiiAnd=[]] Condiții WHERE unite cu AND
     * @param {Function} callback Funcție callback (err, rez)
     * @param {Array} [parametriQuery=[]] Valori parametrizate ($1, $2, ...)
     */
    select({ tabel = "", campuri = ["*"], conditiiAnd = [] } = {}, callback, parametriQuery = []) {
        const conditieWhere = conditiiAnd.length > 0 ? `WHERE ${conditiiAnd.join(" AND ")}` : "";
        const comanda = `SELECT ${campuri.join(", ")} FROM ${tabel} ${conditieWhere}`;
        this.client.query(comanda, parametriQuery, callback);
    }

    /**
     * Selectează înregistrări din baza de date (asincron).
     * @param {Object} obiect Configurația query-ului
     * @param {string} obiect.tabel Numele tabelului
     * @param {string[]} obiect.campuri Lista de coloane
     * @param {string[]} [obiect.conditiiAnd=[]] Condiții WHERE unite cu AND
     * @param {Array} [parametriQuery=[]] Valori parametrizate
     * @returns {Promise<import("pg").QueryResult|null>}
     */
    async selectAsync({ tabel = "", campuri = ["*"], conditiiAnd = [] } = {}, parametriQuery = []) {
        const conditieWhere = conditiiAnd.length > 0 ? `WHERE ${conditiiAnd.join(" AND ")}` : "";
        const comanda = `SELECT ${campuri.join(", ")} FROM ${tabel} ${conditieWhere}`;
        try {
            return await this.client.query(comanda, parametriQuery);
        } catch (err) {
            console.error("Eroare selectAsync:", err.message);
            return null;
        }
    }

    /**
     * Inserează o înregistrare în tabel.
     * @param {Object} obiect Configurația inserării
     * @param {string} obiect.tabel Numele tabelului
     * @param {string[]|Object} obiect.campuri Vector de coloane sau obiect {coloana: valoare}
     * @param {Array} [obiect.valori] Vector de valori (când campuri este vector)
     * @param {Function} callback Funcție callback (err, rez)
     */
    insert({ tabel = "", campuri = {}, valori = [] } = {}, callback) {
        let listaCampuri;
        let listaValori;
        if (Array.isArray(campuri)) {
            listaCampuri = campuri;
            listaValori = valori;
        } else {
            listaCampuri = Object.keys(campuri);
            listaValori = Object.values(campuri);
        }
        const placeholders = listaValori.map((_, idx) => `$${idx + 1}`).join(", ");
        const comanda = `INSERT INTO ${tabel} (${listaCampuri.join(", ")}) VALUES (${placeholders}) RETURNING *`;
        this.client.query(comanda, listaValori, callback);
    }

    /**
     * Actualizează înregistrări din tabel.
     * @param {Object} obiect Configurația actualizării
     * @param {string} obiect.tabel Numele tabelului
     * @param {string[]|Object} obiect.campuri Vector de coloane sau obiect {coloana: valoare}
     * @param {Array} [obiect.valori] Vector de valori (când campuri este vector)
     * @param {string[]} [obiect.conditiiAnd=[]] Condiții WHERE unite cu AND
     * @param {Function} callback Funcție callback (err, rez)
     */
    update({ tabel = "", campuri = [], valori = [], conditiiAnd = [] } = {}, callback) {
        let listaCampuri;
        let listaValori;
        if (Array.isArray(campuri)) {
            if (campuri.length !== valori.length) {
                throw new Error("Numărul de câmpuri diferă de numărul de valori.");
            }
            listaCampuri = campuri;
            listaValori = valori;
        } else {
            listaCampuri = Object.keys(campuri);
            listaValori = Object.values(campuri);
        }
        const seturi = listaCampuri.map((c, idx) => `${c} = $${idx + 1}`).join(", ");
        const conditieWhere = conditiiAnd.length > 0 ? `WHERE ${conditiiAnd.join(" AND ")}` : "";
        const comanda = `UPDATE ${tabel} SET ${seturi} ${conditieWhere}`;
        this.client.query(comanda, listaValori, callback);
    }

    /**
     * Șterge înregistrări din tabel.
     * @param {Object} obiect Configurația ștergerii
     * @param {string} obiect.tabel Numele tabelului
     * @param {string[]} [obiect.conditiiAnd=[]] Condiții WHERE unite cu AND
     * @param {Function} callback Funcție callback (err, rez)
     * @param {Array} [parametriQuery=[]] Valori parametrizate
     */
    delete({ tabel = "", conditiiAnd = [] } = {}, callback, parametriQuery = []) {
        const conditieWhere = conditiiAnd.length > 0 ? `WHERE ${conditiiAnd.join(" AND ")}` : "";
        const comanda = `DELETE FROM ${tabel} ${conditieWhere}`;
        this.client.query(comanda, parametriQuery, callback);
    }
}

module.exports = AccesBD;

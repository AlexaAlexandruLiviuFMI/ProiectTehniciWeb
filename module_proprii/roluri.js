const Drepturi = require("./drepturi.js");

/**
 * Clasă de bază pentru rolurile utilizatorilor.
 */
class Rol {
    /**
     * Codul rolului în baza de date.
     * @returns {string}
     */
    static get tip() {
        return "generic";
    }

    /**
     * Lista de drepturi asociate rolului.
     * @returns {symbol[]}
     */
    static get drepturi() {
        return [];
    }

    constructor() {
        /** @type {string} */
        this.cod = this.constructor.tip;
    }

    /**
     * Getter pentru lista de drepturi a instanței.
     * @returns {symbol[]}
     */
    get drepturi() {
        return this.constructor.drepturi;
    }

    /**
     * Verifică dacă rolul deține un anumit drept.
     * @param {symbol} drept Simbolul dreptului verificat
     * @returns {boolean}
     */
    areDreptul(drept) {
        return this.drepturi.includes(drept);
    }
}

/**
 * Rol de administrator: are toate drepturile din aplicație.
 */
class RolAdmin extends Rol {
    /** @returns {string} */
    static get tip() {
        return "admin";
    }

    /** @returns {symbol[]} */
    static get drepturi() {
        return Object.values(Drepturi);
    }

    /**
     * Administratorul are întotdeauna toate drepturile.
     * @param {symbol} _drept
     * @returns {boolean}
     */
    areDreptul(_drept) {
        return true;
    }
}

/**
 * Rol de moderator: administrează utilizatorii, fără drepturi asupra produselor.
 */
class RolModerator extends Rol {
    /** @returns {string} */
    static get tip() {
        return "moderator";
    }

    /** @returns {symbol[]} */
    static get drepturi() {
        return [
            Drepturi.vizualizareUtilizatori,
            Drepturi.stergereUtilizatori,
            Drepturi.modificareUtilizatori,
            Drepturi.vizualizareGrafice
        ];
    }
}

/**
 * Rol de client obișnuit: poate vizualiza și cumpăra produse.
 */
class RolClient extends Rol {
    /** @returns {string} */
    static get tip() {
        return "comun";
    }

    /** @returns {symbol[]} */
    static get drepturi() {
        return [
            Drepturi.vizualizareProduse,
            Drepturi.cumparareProduse
        ];
    }
}

/**
 * Factory pentru crearea obiectelor de tip Rol pe baza codului.
 */
class RolFactory {
    /**
     * Creează o instanță de Rol corespunzătoare codului primit.
     * @param {string} tip Codul rolului ("admin", "moderator", "comun")
     * @returns {Rol}
     */
    static creeazaRol(tip) {
        switch (tip) {
            case RolAdmin.tip:
                return new RolAdmin();
            case RolModerator.tip:
                return new RolModerator();
            case RolClient.tip:
                return new RolClient();
            default:
                return new RolClient();
        }
    }
}

module.exports = {
    Rol,
    RolAdmin,
    RolModerator,
    RolClient,
    RolFactory
};

const crypto = require("crypto");
const nodemailer = require("nodemailer");
const AccesBD = require("./accesbd.js");
const parole = require("./parole.js");
const { RolFactory } = require("./roluri.js");

/**
 * Clasa Utilizator pentru gestionarea utilizatorilor, rolurilor și operațiilor cu baza de date.
 */
class Utilizator {
    static tabel = "utilizatori";
    static parolaCriptare = "dulce_de_poveste_secret";
    static emailServer = process.env.MAIL_USER || "test.tweb.node@gmail.com";
    static lungimeCod = 64;
    static numeDomeniu = "localhost:8080";

    /**
     * Construiește o instanță de Utilizator. Poate fi apelat și fără parametri.
     * @param {Object} [date={}] Proprietățile utilizatorului
     */
    constructor({
        id = null,
        username = "",
        nume = "",
        prenume = "",
        email = "",
        parola = "",
        data_nasterii = null,
        data_inregistrare = new Date(),
        culoare_chat = "black",
        rol = "comun",
        problema_vedere = false,
        fotografie = null,
        cod = null,
        confirmat_mail = false,
        salt = null,
        tema = "light",
        ultima_logare = null,
        ramai_logat = false
    } = {}) {
        this.id = id;
        this.username = username;
        this.nume = nume;
        this.prenume = prenume;
        this.email = email;
        this.parola = parola;
        this.data_nasterii = data_nasterii;
        this.data_inregistrare = data_inregistrare;
        this.culoare_chat = culoare_chat;
        this.rol = typeof rol === "object" && rol !== null && rol.cod
            ? RolFactory.creeazaRol(rol.cod)
            : RolFactory.creeazaRol(rol);
        this.problema_vedere = Boolean(problema_vedere);
        this.fotografie = fotografie;
        this.cod = cod;
        this.confirmat_mail = Boolean(confirmat_mail);
        this.salt = salt;
        this.tema = tema || "light";
        this.ultima_logare = ultima_logare;
        this.ramai_logat = Boolean(ramai_logat);
    }

    /**
     * Verifică dacă numele/prenumele respectă formatul (literă mare urmată de litere mici/cratimă).
     * @param {string} [numeVal=this.nume] Numele de verificat
     * @returns {boolean}
     */
    verificaNume(numeVal = this.nume) {
        return typeof numeVal === "string" && /^[A-ZĂÂÎȘȚ][a-zăâîșț]+(-[A-ZĂÂÎȘȚ][a-zăâîșț]+)*$/.test(numeVal);
    }

    /**
     * Verifică dacă username-ul respectă formatul permis (litere, cifre, _, -, .).
     * @param {string} [usernameVal=this.username] Username-ul de verificat
     * @returns {boolean}
     */
    verificaUsername(usernameVal = this.username) {
        return typeof usernameVal === "string" && /^[A-Za-z0-9_.-]{3,30}$/.test(usernameVal);
    }

    /**
     * Criptează parola folosind scrypt și salt-ul specificat (sau salt-ul implicit).
     * @param {string} parola Parola în clar
     * @param {string} [salt=Utilizator.parolaCriptare] Salt-ul de criptare
     * @returns {string}
     */
    static criptareParola(parola, salt = Utilizator.parolaCriptare) {
        return crypto.scryptSync(parola, salt || Utilizator.parolaCriptare, Utilizator.lungimeCod).toString("hex");
    }

    /**
     * Generează un salt aleator pentru un utilizator.
     * @returns {string}
     */
    static genereazaSalt() {
        return crypto.randomBytes(16).toString("hex");
    }

    /**
     * Salvează un utilizator nou în baza de date. Aruncă eroare dacă username-ul există deja.
     * @returns {Promise<void>}
     */
    async salvareUtilizator() {
        const existent = await Utilizator.getUtilizDupaUsernameAsync(this.username);
        if (existent) {
            throw new Error(`Username-ul "${this.username}" există deja în baza de date.`);
        }

        const saltNou = this.salt || Utilizator.genereazaSalt();
        this.salt = saltNou;
        const parolaCriptata = Utilizator.criptareParola(this.parola, saltNou);
        const token = this.cod || parole.genereazaToken(64);
        this.cod = token;

        await new Promise((resolve, reject) => {
            AccesBD.getInstanta().insert({
                tabel: Utilizator.tabel,
                campuri: {
                    username: this.username,
                    nume: this.nume,
                    prenume: this.prenume,
                    email: this.email,
                    parola: parolaCriptata,
                    salt: saltNou,
                    data_nasterii: this.data_nasterii || null,
                    culoare_chat: this.culoare_chat || "black",
                    rol: this.rol.cod,
                    problema_vedere: this.problema_vedere,
                    fotografie: this.fotografie,
                    cod: token,
                    confirmat_mail: this.confirmat_mail,
                    tema: this.tema || "light",
                    ramai_logat: this.ramai_logat
                }
            }, (err, rez) => {
                if (err) {
                    reject(err);
                } else {
                    if (rez.rows[0]) {
                        this.id = rez.rows[0].id;
                        this.data_inregistrare = rez.rows[0].data_inregistrare;
                    }
                    resolve(rez);
                }
            });
        });
    }

    /**
     * Modifică datele utilizatorului curent în baza de date. Aruncă eroare dacă nu există.
     * @param {Object} dateNoi Câmpurile de actualizat
     * @returns {Promise<void>}
     */
    async modifica(dateNoi = {}) {
        const existent = await Utilizator.getUtilizDupaUsernameAsync(this.username);
        if (!existent && !this.id) {
            throw new Error("Utilizatorul nu există în baza de date și nu poate fi modificat.");
        }

        const campuriActualizate = { ...dateNoi };
        if (campuriActualizate.parola) {
            const saltFolosit = Utilizator.genereazaSalt();
            campuriActualizate.salt = saltFolosit;
            campuriActualizate.parola = Utilizator.criptareParola(campuriActualizate.parola, saltFolosit);
            this.salt = saltFolosit;
        }

        await new Promise((resolve, reject) => {
            const conditie = this.id ? [`id=${Number(this.id)}`] : [`username='${this.username}'`];
            AccesBD.getInstanta().update({
                tabel: Utilizator.tabel,
                campuri: campuriActualizate,
                conditiiAnd: conditie
            }, (err, rez) => {
                if (err) reject(err);
                else if (rez.rowCount === 0) reject(new Error("Utilizatorul nu a fost găsit în baza de date."));
                else {
                    Object.assign(this, dateNoi);
                    resolve(rez);
                }
            });
        });
    }

    /**
     * Șterge utilizatorul curent din baza de date. Aruncă eroare dacă nu există.
     * @returns {Promise<void>}
     */
    async sterge() {
        await new Promise((resolve, reject) => {
            const conditie = this.id ? [`id=${Number(this.id)}`] : [`username='${this.username}'`];
            AccesBD.getInstanta().delete({
                tabel: Utilizator.tabel,
                conditiiAnd: conditie
            }, (err, rez) => {
                if (err) reject(err);
                else if (rez.rowCount === 0) reject(new Error("Utilizatorul nu există în baza de date."));
                else resolve(rez);
            });
        });
    }

    /**
     * Caută un utilizator după username (cu callback) și pasează un obiect auxiliar către callback.
     * @param {string} username Username-ul căutat
     * @param {Object} obParam Obiect cu date auxiliare (ex: parola introdusă)
     * @param {Function} callback Funcție callback (utilizator, obParam, eroare)
     */
    static getUtilizDupaUsername(username, obParam, callback) {
        if (!username) {
            callback(null, obParam, "Username lipsă");
            return;
        }
        AccesBD.getInstanta().select(
            {
                tabel: Utilizator.tabel,
                campuri: ["*"],
                conditiiAnd: ["username = $1"]
            },
            (err, rezSelect) => {
                if (err) {
                    callback(null, obParam, err);
                } else if (rezSelect.rowCount === 0) {
                    callback(null, obParam, "Utilizator inexistent");
                } else {
                    const u = new Utilizator(rezSelect.rows[0]);
                    callback(u, obParam, null);
                }
            },
            [username]
        );
    }

    /**
     * Caută asincron un utilizator după username. Returnează null dacă nu există.
     * @param {string} username Username-ul căutat
     * @returns {Promise<Utilizator|null>}
     */
    static async getUtilizDupaUsernameAsync(username) {
        if (!username) return null;
        const rezSelect = await AccesBD.getInstanta().selectAsync(
            {
                tabel: Utilizator.tabel,
                campuri: ["*"],
                conditiiAnd: ["username = $1"]
            },
            [username]
        );
        if (rezSelect && rezSelect.rowCount > 0) {
            return new Utilizator(rezSelect.rows[0]);
        }
        return null;
    }

    /**
     * Caută utilizatori după proprietățile definite în obParam (cu callback).
     * @param {Object} obParam Obiect cu proprietăți de filtrare
     * @param {Function} callback Funcție callback (err, listaUtilizatori)
     */
    static cauta(obParam = {}, callback) {
        const conditii = [];
        const valori = [];
        let idx = 1;
        for (const [cheie, val] of Object.entries(obParam)) {
            if (val !== undefined) {
                conditii.push(`${cheie} = $${idx}`);
                valori.push(val);
                idx++;
            }
        }
        AccesBD.getInstanta().select(
            { tabel: Utilizator.tabel, campuri: ["*"], conditiiAnd: conditii },
            (err, rez) => {
                if (err) {
                    callback(err, []);
                } else {
                    callback(null, rez.rows.map((r) => new Utilizator(r)));
                }
            },
            valori
        );
    }

    /**
     * Caută asincron utilizatori după proprietățile definite în obParam.
     * @param {Object} [obParam={}] Obiect cu proprietăți de filtrare
     * @returns {Promise<Utilizator[]>}
     */
    static async cautaAsync(obParam = {}) {
        const conditii = [];
        const valori = [];
        let idx = 1;
        for (const [cheie, val] of Object.entries(obParam)) {
            if (val !== undefined) {
                conditii.push(`${cheie} = $${idx}`);
                valori.push(val);
                idx++;
            }
        }
        const rez = await AccesBD.getInstanta().selectAsync(
            { tabel: Utilizator.tabel, campuri: ["*"], conditiiAnd: conditii },
            valori
        );
        if (!rez) return [];
        return rez.rows.map((r) => new Utilizator(r));
    }

    /**
     * Verifică dacă utilizatorul are dreptul specificat, conform rolului său.
     * @param {symbol} drept Simbol din Drepturi
     * @returns {boolean}
     */
    areDreptul(drept) {
        return this.rol.areDreptul(drept);
    }

    /**
     * Trimite un e-mail către adresa utilizatorului curent.
     * @param {string} subiect Subiectul e-mailului
     * @param {string} mesajText Conținutul plain text
     * @param {string} mesajHtml Conținutul HTML
     * @param {Array} [atasamente=[]] Lista de atașamente nodemailer
     * @returns {Promise<void>}
     */
    async trimiteMail(subiect, mesajText, mesajHtml, atasamente = []) {
        let transp;
        let fromAddr = Utilizator.emailServer;
        let folosesteEthereal = false;

        if (process.env.MAIL_PASS) {
            transp = nodemailer.createTransport({
                service: "gmail",
                secure: false,
                auth: {
                    user: Utilizator.emailServer,
                    pass: process.env.MAIL_PASS
                },
                tls: { rejectUnauthorized: false }
            });
        } else {
            folosesteEthereal = true;
            const testAccount = Utilizator._etherealAccount || (Utilizator._etherealAccount = await nodemailer.createTestAccount());
            fromAddr = testAccount.user;
            transp = nodemailer.createTransport({
                host: testAccount.smtp.host,
                port: testAccount.smtp.port,
                secure: testAccount.smtp.secure,
                auth: {
                    user: testAccount.user,
                    pass: testAccount.pass
                }
            });
        }

        const info = await transp.sendMail({
            from: fromAddr,
            to: this.email,
            subject: subiect,
            text: mesajText,
            html: mesajHtml,
            attachments: atasamente
        });

        if (folosesteEthereal) {
            console.log("Preview e-mail (Ethereal):", nodemailer.getTestMessageUrl(info));
        }
    }
}

module.exports = { Utilizator };

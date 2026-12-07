const express = require("express");
const path = require("path");
const fs = require("fs");
const sharp = require("sharp");
const sass = require("sass");
const session = require("express-session");
const formidable = require("formidable");
const AccesBD = require("./module_proprii/accesbd.js");
const { Utilizator } = require("./module_proprii/utilizator.js");
const parole = require("./module_proprii/parole.js");
const Drepturi = require("./module_proprii/drepturi.js");

const app = express();
const PORT = process.env.PORT || 8080;

app.set("view engine", "ejs");

console.log("Folder index.js (__dirname):", __dirname);
console.log("Cale fișier (__filename):", __filename);
console.log("Folder curent de lucru (process.cwd()):", process.cwd());

const obGlobal = {
    obErori: null,
    obImagini: null,
    optiuniMeniu: [],
    folderScss: path.join(__dirname, "resurse", "scss"),
    folderCss: path.join(__dirname, "resurse", "css")
};

const accesBD = AccesBD.getInstanta({
    database: "dulce_de_povest",
    user: "dulce_user",
    password: "local_development",
    host: "localhost",
    port: 5432
});
const client = accesBD.getClient();

client.query("SELECT unnest(enum_range(NULL::categ_prajitura)) AS categ")
    .then((rez) => {
        obGlobal.optiuniMeniu = rez.rows.map((r) => r.categ);
        console.log("Categorii produse încărcate din BD:", obGlobal.optiuniMeniu);
    })
    .catch((err) => {
        console.error("Eroare la conectarea cu PostgreSQL:", err.message);
    });

const caleSqlBonusuri = path.join(__dirname, "resurse", "sql", "utilizatori_bonusuri.sql");
if (fs.existsSync(caleSqlBonusuri)) {
    client.query(fs.readFileSync(caleSqlBonusuri, "utf8")).catch((err) => {
        console.warn("Migrare coloane bonusuri:", err.message);
    });
}

/**
 * Citește opțiunile serverului din resurse/json/optiuni.json.
 * @returns {Object}
 */
function citesteOptiuni() {
    const cale = path.join(__dirname, "resurse", "json", "optiuni.json");
    try {
        return JSON.parse(fs.readFileSync(cale, "utf8"));
    } catch (_err) {
        return { mentenanta: false, durata_sesiune_minute: 1, max_incercari_login: 5, ferestra_incercari_minute: 10, durata_blocare_minute: 60 };
    }
}

const vect_foldere = ["temp", "logs", "backup", "fisiere_uploadate"];
for (const folder of vect_foldere) {
    const caleFolder = path.join(__dirname, folder);
    if (!fs.existsSync(caleFolder)) {
        fs.mkdirSync(caleFolder);
    }
}
const folderPozeUtilizatori = path.join(__dirname, "fisiere_uploadate", "poze_utilizatori");
if (!fs.existsSync(folderPozeUtilizatori)) {
    fs.mkdirSync(folderPozeUtilizatori, { recursive: true });
}

/**
 * Verifică pe stringul brut al fișierului JSON dacă există chei duplicate în același obiect.
 * @param {string} continutJson Conținutul brut al fișierului JSON
 */
function verificaProprietatiDuplicateInString(continutJson) {
    // Scanează fiecare obiect {...} din JSON pe stringul brut pentru a detecta chei duplicate
    const stivaObiecte = [];
    let inString = false;
    let escape = false;
    let stringCurent = "";
    let asteaptaCheie = false;

    for (let i = 0; i < continutJson.length; i++) {
        const ch = continutJson[i];

        if (inString) {
            if (escape) {
                stringCurent += ch;
                escape = false;
            } else if (ch === "\\") {
                escape = true;
            } else if (ch === "\"") {
                inString = false;
                // Verificăm dacă urmează ":" (deci stringul este o cheie a obiectului curent)
                let j = i + 1;
                while (j < continutJson.length && /\s/.test(continutJson[j])) j++;
                if (continutJson[j] === ":" && stivaObiecte.length > 0 && asteaptaCheie) {
                    const obiectCurent = stivaObiecte[stivaObiecte.length - 1];
                    if (obiectCurent.chei.has(stringCurent)) {
                        console.error(
                            `[Eroare erori.json] Proprietatea "${stringCurent}" este specificată de mai multe ori în același obiect!`
                        );
                    } else {
                        obiectCurent.chei.add(stringCurent);
                    }
                    asteaptaCheie = false;
                }
            } else {
                stringCurent += ch;
            }
            continue;
        }

        if (ch === "\"") {
            inString = true;
            stringCurent = "";
        } else if (ch === "{") {
            stivaObiecte.push({ chei: new Set() });
            asteaptaCheie = true;
        } else if (ch === "}") {
            stivaObiecte.pop();
            asteaptaCheie = false;
        } else if (ch === ",") {
            if (stivaObiecte.length > 0) {
                asteaptaCheie = true;
            }
        }
    }
}

/**
 * Validează existența și structura fișierului erori.json și a imaginilor asociate.
 * @param {string} caleJson Calea absolută către erori.json
 */
function verificareErori(caleJson) {
    // 1. Inexistența fișierului erori.json -> mesaj + process.exit()
    if (!fs.existsSync(caleJson)) {
        console.error(`[Eroare critică] Fișierul de erori nu există la calea: ${caleJson}`);
        process.exit(1);
    }

    const continut = fs.readFileSync(caleJson, "utf-8");

    // 2. Proprietăți duplicate în același obiect (verificare pe string)
    verificaProprietatiDuplicateInString(continut);

    const dateErori = JSON.parse(continut);

    // 3. Lipsa proprietăților principale
    for (const prop of ["info_erori", "cale_baza", "eroare_default"]) {
        if (!(prop in dateErori)) {
            console.error(`[Eroare erori.json] Lipsește proprietatea obligatorie "${prop}".`);
        }
    }

    // 4. Lipsa proprietăților din eroare_default
    if (dateErori.eroare_default) {
        for (const prop of ["titlu", "text", "imagine"]) {
            if (!(prop in dateErori.eroare_default)) {
                console.error(`[Eroare erori.json] Din "eroare_default" lipsește proprietatea "${prop}".`);
            }
        }
    }

    // 5. Verificare existență folder cale_baza și a imaginilor asociate erorilor
    if (dateErori.cale_baza) {
        const caleBazaRel = dateErori.cale_baza.replace(/^\/+/, "");
        const folderBazaAbs = path.join(__dirname, caleBazaRel);

        if (!fs.existsSync(folderBazaAbs)) {
            console.error(`[Eroare erori.json] Folderul specificat în "cale_baza" (${folderBazaAbs}) nu există!`);
        } else {
            if (dateErori.eroare_default && dateErori.eroare_default.imagine) {
                const imgDefault = path.join(folderBazaAbs, dateErori.eroare_default.imagine);
                if (!fs.existsSync(imgDefault)) {
                    console.error(`[Eroare erori.json] Imaginea pentru "eroare_default" nu există: ${imgDefault}`);
                }
            }
            if (Array.isArray(dateErori.info_erori)) {
                for (const err of dateErori.info_erori) {
                    if (err.imagine) {
                        const imgErr = path.join(folderBazaAbs, err.imagine);
                        if (!fs.existsSync(imgErr)) {
                            console.error(`[Eroare erori.json] Imaginea pentru eroarea ${err.identificator} nu există: ${imgErr}`);
                        }
                    }
                }
            }
        }
    }

    // 6. Identificatori duplicați în info_erori
    if (Array.isArray(dateErori.info_erori)) {
        const grupate = {};
        for (const err of dateErori.info_erori) {
            if (!grupate[err.identificator]) {
                grupate[err.identificator] = [];
            }
            grupate[err.identificator].push(err);
        }

        for (const id in grupate) {
            if (grupate[id].length > 1) {
                console.error(`[Eroare erori.json] Există ${grupate[id].length} erori cu același identificator (${id}):`);
                for (const err of grupate[id]) {
                    const { identificator, ...restProprietati } = err;
                    console.error("  ->", restProprietati);
                }
            }
        }
    }
}

/**
 * Încarcă erorile din erori.json în obGlobal.obErori și construiește căile imaginilor.
 */
function initErori() {
    const caleJson = path.join(__dirname, "resurse", "json", "erori.json");
    verificareErori(caleJson);
    const continut = fs.readFileSync(caleJson, "utf-8");
    obGlobal.obErori = JSON.parse(continut);

    const errDefault = obGlobal.obErori.eroare_default;
    errDefault.imagine = path.posix.join(obGlobal.obErori.cale_baza, errDefault.imagine);

    for (const eroare of obGlobal.obErori.info_erori) {
        eroare.imagine = path.posix.join(obGlobal.obErori.cale_baza, eroare.imagine);
    }
}

initErori();

/**
 * Încarcă datele galeriilor din galerie.json în obGlobal.obImagini.
 */
function initImagini() {
    const caleJson = path.join(__dirname, "resurse", "json", "galerie.json");
    const continut = fs.readFileSync(caleJson, "utf-8");
    obGlobal.obImagini = JSON.parse(continut);
}

initImagini();

/**
 * Filtrează imaginile galeriei după intervalul orar curent și generează variantele redimensionate cu sharp.
 * @returns {Promise<Array<Object>>} Lista de imagini pregătite pentru randare
 */
async function obtineImaginiGalerie() {
    // Schimbă dataCurenta pentru a testa afișarea pe alte intervale orare
    const dataCurenta = new Date();
    const ora = dataCurenta.getHours();

    let interval = "noapte";
    if (ora >= 5 && ora < 12) {
        interval = "dimineata";
    } else if (ora >= 12 && ora < 20) {
        interval = "zi";
    }

    const filtrate = obGlobal.obImagini.imagini.filter((imag) => imag.timp === interval);
    const nrTrunchiat = Math.floor(filtrate.length / 3) * 3;
    const selectate = filtrate.slice(0, nrTrunchiat);

    const caleAbs = path.join(__dirname, obGlobal.obImagini.cale_galerie);
    const caleAbsMediu = path.join(caleAbs, "mediu");
    const caleAbsMic = path.join(caleAbs, "mic");

    for (const dir of [caleAbsMediu, caleAbsMic]) {
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
    }

    const rezultat = [];
    for (const imag of selectate) {
        const numeFis = path.parse(imag.cale_relativa).name;
        const caleFisAbs = path.join(caleAbs, imag.cale_relativa);
        const caleMediuAbs = path.join(caleAbsMediu, numeFis + ".webp");
        const caleMicAbs = path.join(caleAbsMic, numeFis + ".webp");

        if (!fs.existsSync(caleMediuAbs)) {
            await sharp(caleFisAbs).resize(300, 300, { fit: "cover" }).webp().toFile(caleMediuAbs);
        }
        if (!fs.existsSync(caleMicAbs)) {
            await sharp(caleFisAbs).resize(200, 200, { fit: "cover" }).webp().toFile(caleMicAbs);
        }

        rezultat.push({
            ...imag,
            fisier: path.posix.join("/", obGlobal.obImagini.cale_galerie, imag.cale_relativa),
            fisier_mediu: path.posix.join("/", obGlobal.obImagini.cale_galerie, "mediu", numeFis + ".webp"),
            fisier_mic: path.posix.join("/", obGlobal.obImagini.cale_galerie, "mic", numeFis + ".webp")
        });
    }

    return rezultat;
}

/**
 * Compilează un fișier SCSS în CSS, salvând anterior versiunea veche în backup/resurse/css.
 * @param {string} caleScss Calea către fișierul SCSS
 * @param {string} [caleCss] Calea opțională către fișierul CSS rezultat
 */
function compileazaScss(caleScss, caleCss) {
    if (!caleScss) {
        return;
    }

    const absScss = path.isAbsolute(caleScss)
        ? caleScss
        : path.join(obGlobal.folderScss, caleScss);

    let absCss;
    if (!caleCss) {
        const numeBaza = path.parse(absScss).name + ".css";
        absCss = path.join(obGlobal.folderCss, numeBaza);
    } else if (path.isAbsolute(caleCss)) {
        absCss = caleCss;
    } else {
        absCss = path.join(obGlobal.folderCss, caleCss);
    }

    // Salvare în backup/resurse/css înainte de suprascriere
    if (fs.existsSync(absCss)) {
        const folderBackupCss = path.join(__dirname, "backup", "resurse", "css");
        try {
            if (!fs.existsSync(folderBackupCss)) {
                fs.mkdirSync(folderBackupCss, { recursive: true });
            }
            const caleBackupFis = path.join(folderBackupCss, path.basename(absCss));
            fs.copyFileSync(absCss, caleBackupFis);
        } catch (err) {
            console.error(`Eroare la copierea în backup pentru ${absCss}:`, err.message);
        }
    }

    try {
        const rez = sass.compile(absScss, { sourceMap: false });
        fs.writeFileSync(absCss, rez.css);
    } catch (err) {
        console.error(`Eroare la compilarea SCSS (${absScss}):`, err.message);
    }
}

// Compilare inițială la pornirea serverului
if (fs.existsSync(obGlobal.folderScss)) {
    const fisiereScss = fs.readdirSync(obGlobal.folderScss);
    for (const numeFis of fisiereScss) {
        if (path.extname(numeFis) === ".scss" && !numeFis.startsWith("_")) {
            compileazaScss(numeFis);
        }
    }

    // Compilare automată la modificarea/crearea fișierelor SCSS
    fs.watch(obGlobal.folderScss, function (eveniment, numeFis) {
        if (!numeFis || path.extname(numeFis) !== ".scss" || numeFis.startsWith("_")) {
            return;
        }
        if (eveniment === "change" || eveniment === "rename") {
            const caleCompleta = path.join(obGlobal.folderScss, numeFis);
            if (fs.existsSync(caleCompleta)) {
                compileazaScss(caleCompleta);
            }
        }
    });
}

/**
 * Selectează un număr aleator (9, 12 sau 15) de imagini pentru galeria animată și recompilează SCSS-ul.
 * @returns {Array<Object>} Imaginile selectate pentru galeria animată
 */
function obtineGalerieAnimata() {
    const optiuni = [9, 12, 15];
    const nr = optiuni[Math.floor(Math.random() * optiuni.length)];

    const eligibile = obGlobal.obImagini.imagini.filter((imag) => imag["galerie-animata"] === true);
    const selectate = eligibile.slice(0, nr).map((imag) => ({
        ...imag,
        fisier: path.posix.join("/", obGlobal.obImagini.cale_galerie, imag.cale_relativa)
    }));

    const caleVars = path.join(obGlobal.folderScss, "_galerie_animata_vars.scss");
    fs.writeFileSync(caleVars, `$nr-imagini: ${selectate.length};\n`);
    compileazaScss("galerie-animata.scss", "galerie-animata.css");

    return selectate;
}

/**
 * Afișează pagina de eroare folosind template-ul eroare.ejs.
 * @param {import("express").Response} res Obiectul Response Express
 * @param {number} [identificator] Codul numeric al erorii (ex. 404, 403)
 * @param {string} [titlu] Titlu personalizat
 * @param {string} [text] Text personalizat
 * @param {string} [imagine] Cale imagine personalizată
 */
function afisareEroare(res, identificator, titlu, text, imagine) {
    let eroare = obGlobal.obErori.info_erori.find(function (elem) {
        return elem.identificator == identificator;
    });

    if (eroare) {
        if (eroare.status) {
            res.status(identificator);
        }
    } else {
        eroare = obGlobal.obErori.eroare_default;
    }

    const titluCustom = titlu || eroare.titlu;
    const textCustom = text || eroare.text;
    const imagineCustom = imagine || eroare.imagine;

    res.render("pagini/eroare", {
        titlu: titluCustom,
        text: textCustom,
        imagine: imagineCustom
    });
}

// Bonus 414: URL prea lung (> 200 caractere)
app.use(function (req, res, next) {
    if (req.url.length > 200) {
        afisareEroare(res, 414);
        return;
    }
    next();
});

app.use("/resurse", express.static(path.join(__dirname, "resurse")));
app.use("/fisiere_uploadate", express.static(path.join(__dirname, "fisiere_uploadate")));
app.use("/dist", express.static(path.join(__dirname, "node_modules", "bootstrap", "dist")));

app.use(function (req, res, next) {
    const optiuni = citesteOptiuni();
    if (optiuni.mentenanta) {
        res.status(503).render("pagini/mentenanta");
        return;
    }
    next();
});

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(session({
    secret: "dulce_de_poveste_sesiune_2026",
    resave: true,
    saveUninitialized: false
}));

/**
 * Returnează cea mai recentă dată a modificării unui fișier .ejs din views/.
 * @param {string} dir
 * @returns {number} Timestamp în ms
 */
function obtineMaxMtimeEjs(dir) {
    let maxMs = 0;
    if (!fs.existsSync(dir)) return maxMs;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            maxMs = Math.max(maxMs, obtineMaxMtimeEjs(full));
        } else if (entry.name.endsWith(".ejs")) {
            maxMs = Math.max(maxMs, fs.statSync(full).mtimeMs);
        }
    }
    return maxMs;
}

/**
 * Calculează data ultimei modificări a site-ului: max(data_ultim_produs, data_max_modif_ejs).
 * @returns {Promise<Date>}
 */
async function obtineDataUltimeiModificariSite() {
    const maxEjsMs = obtineMaxMtimeEjs(path.join(__dirname, "views"));
    let maxProdMs = 0;
    try {
        const rez = await client.query("SELECT MAX(data_adaugare) AS max_data FROM prajituri");
        if (rez.rows[0] && rez.rows[0].max_data) {
            maxProdMs = new Date(rez.rows[0].max_data).getTime();
        }
    } catch (_err) {}
    return new Date(Math.max(maxEjsMs, maxProdMs, Date.now() > 0 ? 0 : 0));
}

app.use(async function (req, res, next) {
    if (!req.session.utilizator) {
        try {
            const rezAuto = await client.query(
                "SELECT * FROM utilizatori WHERE ramai_logat = TRUE AND ip_salvat = $1 AND confirmat_mail = TRUE LIMIT 1",
                [req.ip]
            );
            if (rezAuto.rows.length > 0) {
                const uAuto = new Utilizator(rezAuto.rows[0]);
                req.session.utilizator = {
                    id: uAuto.id,
                    username: uAuto.username,
                    nume: uAuto.nume,
                    prenume: uAuto.prenume,
                    email: uAuto.email,
                    data_nasterii: uAuto.data_nasterii,
                    data_inregistrare: uAuto.data_inregistrare,
                    culoare_chat: uAuto.culoare_chat,
                    rol: uAuto.rol.cod,
                    problema_vedere: uAuto.problema_vedere,
                    fotografie: uAuto.fotografie,
                    confirmat_mail: uAuto.confirmat_mail,
                    tema: uAuto.tema || "light",
                    ramai_logat: uAuto.ramai_logat
                };
                req.session.cookie.maxAge = 7 * 24 * 60 * 60 * 1000;
            }
        } catch (_autoErr) {}
    }

    res.locals.optiuniMeniu = obGlobal.optiuniMeniu;
    res.locals.utilizator = req.session.utilizator ? new Utilizator(req.session.utilizator) : null;
    res.locals.Drepturi = Drepturi;
    res.locals.eroareLogin = req.session.eroareLogin || null;
    if (req.session.eroareLogin) {
        delete req.session.eroareLogin;
    }
    res.locals.incarcaTemaServer = Boolean(req.session.incarcaTemaServer);
    if (req.session.incarcaTemaServer) {
        delete req.session.incarcaTemaServer;
    }

    if (req.method === "GET" && req.path !== "/favicon.ico") {
        try {
            const dataModifSite = await obtineDataUltimeiModificariSite();
            res.locals.dataUltimaModificareSite = dataModifSite;

            let ultimaActivitateMs = req.session.ultimaLogareAnterioara
                ? new Date(req.session.ultimaLogareAnterioara).getTime()
                : null;
            if (!ultimaActivitateMs) {
                const rezUlt = await client.query(
                    "SELECT MAX(data_accesare) AS ultima FROM accesari WHERE ip = $1",
                    [req.ip]
                );
                if (rezUlt.rows[0] && rezUlt.rows[0].ultima) {
                    ultimaActivitateMs = new Date(rezUlt.rows[0].ultima).getTime();
                }
            }

            if (ultimaActivitateMs && ultimaActivitateMs < dataModifSite.getTime() && !req.session.vazutNotificareModif) {
                res.locals.auSurvenitModificari = true;
                req.session.vazutNotificareModif = true;
            }

            const userId = req.session.utilizator ? req.session.utilizator.id : null;
            await client.query(
                "INSERT INTO accesari (ip, user_id, pagina) VALUES ($1, $2, $3)",
                [req.ip, userId, req.originalUrl]
            );
        } catch (err) {
            console.error("Eroare la salvarea accesării:", err.message);
        }
    }

    next();
});

app.get("/favicon.ico", function (req, res) {
    res.sendFile(path.join(__dirname, "resurse", "ico", "favicon.ico"));
});

app.get(["/", "/index", "/home"], async function (req, res) {
    const galerie = await obtineImaginiGalerie();
    const galerieAnimata = obtineGalerieAnimata();
    let utilizatoriOnline = [];
    try {
        const rezOnline = await client.query(`
            SELECT u.username, u.prenume, u.nume, MAX(a.data_accesare) AS ultima_accesare
            FROM accesari a
            JOIN utilizatori u ON u.id = a.user_id
            WHERE a.data_accesare >= NOW() - INTERVAL '330 seconds'
            GROUP BY u.id, u.username, u.prenume, u.nume
            ORDER BY ultima_accesare DESC
        `);
        utilizatoriOnline = rezOnline.rows;
    } catch (err) {
        console.error("Eroare la interogarea utilizatorilor online:", err.message);
    }
    let timpDeLaUltimaLogare = null;
    if (req.session.ultimaLogareAnterioara) {
        const diffMs = Date.now() - new Date(req.session.ultimaLogareAnterioara).getTime();
        const sec = Math.max(0, Math.floor(diffMs / 1000));
        if (sec < 60) timpDeLaUltimaLogare = `acum ${sec} secunde`;
        else if (sec < 3600) timpDeLaUltimaLogare = `acum ${Math.floor(sec / 60)} minute`;
        else if (sec < 86400) timpDeLaUltimaLogare = `acum ${Math.floor(sec / 3600)} ore`;
        else timpDeLaUltimaLogare = `acum ${Math.floor(sec / 86400)} zile`;
    }
    res.render("pagini/index", { ip: req.ip, galerie, galerieAnimata, utilizatoriOnline, timpDeLaUltimaLogare });
});

app.get("/galerie", async function (req, res) {
    const galerie = await obtineImaginiGalerie();
    res.render("pagini/galerie", { galerie });
});

app.get("/produse", async function (req, res) {
    try {
        let rez;
        if (req.query.tip) {
            if (!obGlobal.optiuniMeniu.includes(req.query.tip)) {
                afisareEroare(res, 404);
                return;
            }
            rez = await client.query("SELECT * FROM prajituri WHERE categorie = $1 ORDER BY id", [req.query.tip]);
        } else {
            rez = await client.query("SELECT * FROM prajituri ORDER BY id");
        }
        const rezToate = await client.query("SELECT * FROM prajituri ORDER BY id");
        res.render("pagini/produse", {
            produse: rez.rows,
            toateProdusele: rezToate.rows,
            tipSelectat: req.query.tip || "toate"
        });
    } catch (err) {
        console.error("Eroare la /produse:", err.message);
        afisareEroare(res);
    }
});

app.get("/produs/:id", async function (req, res) {
    try {
        const idProdus = parseInt(req.params.id, 10);
        if (isNaN(idProdus)) {
            afisareEroare(res, 404);
            return;
        }
        const rez = await client.query("SELECT * FROM prajituri WHERE id = $1", [idProdus]);
        if (rez.rows.length === 0) {
            afisareEroare(res, 404);
            return;
        }
        res.render("pagini/produs", { prod: rez.rows[0] });
    } catch (err) {
        console.error("Eroare la /produs/:id:", err.message);
        afisareEroare(res);
    }
});

const regexParola = /(?=.*[A-Z])(?=.*[a-z])(?=(?:.*\d){2,})(?=.*\.)/;
const regexNume = /^[A-ZĂÂÎȘȚ][a-zăâîșț]+(-[A-ZĂÂÎȘȚ][a-zăâîșț]+)*$/;
const regexEmail = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

/**
 * Validează câmpurile comune de profil/înregistrare și returnează lista de erori.
 * @param {Object} date
 * @returns {string[]}
 */
function valideazaDateUtilizator({ nume, prenume, email, dataNasterii }) {
    const erori = [];
    if (nume && !regexNume.test(nume)) {
        erori.push("Numele trebuie să înceapă cu literă mare și să conțină doar litere.");
    }
    if (prenume && !regexNume.test(prenume)) {
        erori.push("Prenumele trebuie să înceapă cu literă mare și să conțină doar litere.");
    }
    if (email && !regexEmail.test(email)) {
        erori.push("Adresa de e-mail este invalidă.");
    }
    if (dataNasterii && new Date(dataNasterii) > new Date()) {
        erori.push("Data nașterii nu poate fi în viitor.");
    }
    return erori;
}

app.get("/inregistrare", function (req, res) {
    res.render("pagini/inregistrare");
});

app.post("/inregistrare", function (req, res) {
    const form = new formidable.IncomingForm({
        uploadDir: folderPozeUtilizatori,
        keepExtensions: true,
        allowEmptyFiles: true,
        minFileSize: 0
    });

    form.parse(req, async function (err, fields, files) {
        if (err) {
            res.render("pagini/inregistrare", { eroare: "Eroare la procesarea formularului: " + err.message });
            return;
        }

        const val = (k) => (Array.isArray(fields[k]) ? fields[k][0] : fields[k]) || "";
        const nume = val("nume").trim();
        const prenume = val("prenume").trim();
        const username = val("username").trim();
        const parola = val("parola");
        const email = val("email").trim();
        const dataNasterii = val("data_nasterii").trim();
        const culoareChat = val("culoare_chat").trim() || "black";
        const problemaVedere = Boolean(val("problema_vedere"));

        const fisierPoza = Array.isArray(files.fotografie) ? files.fotografie[0] : files.fotografie;
        const caleTemporaraPoza = fisierPoza && fisierPoza.size > 0 ? fisierPoza.filepath : null;
        const stergePozaTemp = () => {
            if (caleTemporaraPoza && fs.existsSync(caleTemporaraPoza)) {
                fs.unlinkSync(caleTemporaraPoza);
            }
        };

        const erori = valideazaDateUtilizator({ nume, prenume, email, dataNasterii });

        if (!nume || !prenume || !username || !parola || !email) {
            erori.unshift("Toate câmpurile obligatorii trebuie completate.");
        }
        if (parola && !regexParola.test(parola)) {
            erori.push("Parola trebuie să conțină minim o literă mare, o literă mică, 2 cifre și caracterul punct (.).");
        }

        let sugestiiUsername = [];
        const existent = await Utilizator.getUtilizDupaUsernameAsync(username);
        if (existent) {
            erori.push(`Username-ul "${username}" există deja.`);
            const candidati = [
                `${username}1`,
                `${username}2`,
                `${username}_${new Date().getFullYear()}`,
                `${username}_dulce`,
                `${username}${Math.floor(10 + Math.random() * 89)}`,
                `${username}_ro`
            ];
            for (const cand of candidati) {
                if (sugestiiUsername.length >= 3) break;
                const luat = await Utilizator.getUtilizDupaUsernameAsync(cand);
                if (!luat && !sugestiiUsername.includes(cand)) {
                    sugestiiUsername.push(cand);
                }
            }
        }

        if (erori.length > 0) {
            stergePozaTemp();
            res.render("pagini/inregistrare", { eroare: erori.join("<br>"), sugestiiUsername });
            return;
        }

        let calePozaBD = null;
        if (caleTemporaraPoza) {
            const folderUser = path.join(folderPozeUtilizatori, username);
            if (!fs.existsSync(folderUser)) {
                fs.mkdirSync(folderUser, { recursive: true });
            }
            const ext = path.extname(fisierPoza.originalFilename || ".png") || ".png";
            const caleFinala = path.join(folderUser, "poza" + ext);
            fs.renameSync(caleTemporaraPoza, caleFinala);
            calePozaBD = `/fisiere_uploadate/poze_utilizatori/${username}/poza${ext}`;
        }

        const acum = new Date();
        const pad2 = (n) => String(n).padStart(2, "0");
        const token1 = `${acum.getFullYear()}${pad2(acum.getMonth() + 1)}${pad2(acum.getDate())}${pad2(acum.getHours())}${pad2(acum.getMinutes())}${pad2(acum.getSeconds())}`;
        const token2 = parole.genereazaTokenConsoaneMari(80);
        const codComplet = `${token1}/${token2}`;

        const utilizNou = new Utilizator({
            username,
            nume,
            prenume,
            email,
            parola,
            data_nasterii: dataNasterii || null,
            culoare_chat: culoareChat,
            rol: "comun",
            problema_vedere: problemaVedere,
            fotografie: calePozaBD,
            cod: codComplet,
            confirmat_mail: false
        });

        try {
            await utilizNou.salvareUtilizator();
            const dataText = new Date(utilizNou.data_inregistrare || acum).toLocaleString("ro-RO");
            const linkConfirmare = `http://${req.headers.host}/confirmare_mail/${token1}/${encodeURIComponent(username)}/${token2}`;
            const mesajText = `Pe Dulce de Poveste ai username-ul ${username}, începând de azi, ${dataText}. Confirmă contul la: ${linkConfirmare}`;
            const mesajHtml = `<p>Pe Dulce de Poveste ai username-ul <b>${username}</b>, începând de azi, <u style="color: purple;">${dataText}</u>.</p><p><a href="${linkConfirmare}">Click aici pentru confirmarea contului</a></p>`;

            console.log("Link confirmare mail (pentru testare):", linkConfirmare);
            try {
                await utilizNou.trimiteMail("Mesaj înregistrare", mesajText, mesajHtml);
            } catch (mailErr) {
                console.warn("Mail-ul nu a putut fi trimis (SMTP neconfigurat):", mailErr.message);
            }

            res.render("pagini/inregistrare", {
                mesajSucces: `Contul <b>${username}</b> a fost creat! Verifică e-mailul pentru linkul de confirmare (afișat și în consola serverului pentru testare).`
            });
        } catch (saveErr) {
            stergePozaTemp();
            res.render("pagini/inregistrare", { eroare: "Eroare la salvarea utilizatorului: " + saveErr.message });
        }
    });
});

app.get("/confirmare_mail/:token1/:username/:token2", async function (req, res) {
    try {
        const { token1, username, token2 } = req.params;
        const utiliz = await Utilizator.getUtilizDupaUsernameAsync(username);
        if (!utiliz) {
            afisareEroare(res, 404, "Confirmare eșuată", "Utilizatorul nu a fost găsit.");
            return;
        }
        if (utiliz.cod !== `${token1}/${token2}`) {
            afisareEroare(res, 400, "Token invalid", "Linkul de confirmare este invalid sau falsificat. Contul nu a fost confirmat.");
            return;
        }
        await utiliz.modifica({ confirmat_mail: true });
        res.render("pagini/inregistrare", {
            mesajSucces: `Adresa de e-mail pentru <b>${username}</b> a fost confirmată cu succes! Acum te poți loga.`
        });
    } catch (err) {
        afisareEroare(res, 500, "Eroare la confirmare", err.message);
    }
});

app.post("/login", async function (req, res) {
    const referer = req.get("Referer") || "/";
    try {
        const username = (req.body.username || "").trim();
        const parola = req.body.parola || "";

        if (!username || !parola) {
            req.session.eroareLogin = "Te rugăm să completezi username-ul și parola.";
            return res.redirect(referer);
        }

        const utiliz = await Utilizator.getUtilizDupaUsernameAsync(username);
        if (!utiliz) {
            req.session.eroareLogin = "Username sau parolă incorectă.";
            return res.redirect(referer);
        }

        const optiuni = citesteOptiuni();
        const maxIncercari = optiuni.max_incercari_login || 5;
        const fereastraMin = optiuni.ferestra_incercari_minute || 10;
        const durataBlocareMin = optiuni.durata_blocare_minute || 60;

        const rezSec = await client.query(
            "SELECT incercari_gresite, prima_incercare_gresita, blocat_pana FROM utilizatori WHERE id = $1",
            [utiliz.id]
        );
        const secRow = rezSec.rows[0] || {};
        const acum = new Date();
        if (secRow.blocat_pana && new Date(secRow.blocat_pana) > acum) {
            req.session.eroareLogin = `Logarea pentru acest cont este blocată temporar până la ${new Date(secRow.blocat_pana).toLocaleTimeString("ro-RO")}.`;
            return res.redirect(referer);
        }

        if (Utilizator.criptareParola(parola, utiliz.salt || Utilizator.parolaCriptare) !== utiliz.parola) {
            let incercari = secRow.incercari_gresite || 0;
            let primaInc = secRow.prima_incercare_gresita ? new Date(secRow.prima_incercare_gresita) : null;
            if (!primaInc || (acum - primaInc) > fereastraMin * 60 * 1000) {
                incercari = 1;
                primaInc = acum;
            } else {
                incercari += 1;
            }

            if (incercari >= maxIncercari) {
                const blocatPana = new Date(acum.getTime() + durataBlocareMin * 60 * 1000);
                await client.query(
                    "UPDATE utilizatori SET incercari_gresite = $1, prima_incercare_gresita = $2, blocat_pana = $3 WHERE id = $4",
                    [incercari, primaInc, blocatPana, utiliz.id]
                );
                try {
                    await utiliz.trimiteMail(
                        "Avertizare securitate - Dulce de Poveste",
                        `Salut ${utiliz.username}, s-au înregistrat ${incercari} încercări eșuate de autentificare. Contul a fost blocat pentru ${durataBlocareMin} minute.`,
                        `<p>Salut <b>${utiliz.username}</b>,</p><p>S-au înregistrat <b>${incercari}</b> încercări eșuate de autentificare. Logarea a fost blocată pentru ${durataBlocareMin} minute.</p>`
                    );
                } catch (_mailErr) {}
                req.session.eroareLogin = `Ai greșit parola de ${maxIncercari} ori. Contul a fost blocat pentru ${durataBlocareMin} minute și ți-am trimis un e-mail de avertizare.`;
            } else {
                await client.query(
                    "UPDATE utilizatori SET incercari_gresite = $1, prima_incercare_gresita = $2 WHERE id = $3",
                    [incercari, primaInc, utiliz.id]
                );
                req.session.eroareLogin = "Username sau parolă incorectă.";
            }
            return res.redirect(referer);
        }

        if (!utiliz.confirmat_mail) {
            req.session.eroareLogin = "Contul nu a fost confirmat încă. Te rugăm să accesezi linkul de confirmare primit pe e-mail.";
            return res.redirect(referer);
        }

        req.session.ultimaLogareAnterioara = utiliz.ultima_logare ? new Date(utiliz.ultima_logare).toISOString() : null;
        req.session.incarcaTemaServer = true;
        await client.query(
            "UPDATE utilizatori SET ultima_logare = NOW(), incercari_gresite = 0, prima_incercare_gresita = NULL, blocat_pana = NULL, ip_salvat = $2 WHERE id = $1",
            [utiliz.id, utiliz.ramai_logat ? req.ip : null]
        );
        req.session.cookie.maxAge = utiliz.ramai_logat
            ? 7 * 24 * 60 * 60 * 1000
            : (optiuni.durata_sesiune_minute || 1) * 60 * 1000;

        req.session.utilizator = {
            id: utiliz.id,
            username: utiliz.username,
            nume: utiliz.nume,
            prenume: utiliz.prenume,
            email: utiliz.email,
            data_nasterii: utiliz.data_nasterii,
            data_inregistrare: utiliz.data_inregistrare,
            culoare_chat: utiliz.culoare_chat,
            rol: utiliz.rol.cod,
            problema_vedere: utiliz.problema_vedere,
            fotografie: utiliz.fotografie,
            confirmat_mail: utiliz.confirmat_mail,
            tema: utiliz.tema || "light",
            ramai_logat: utiliz.ramai_logat
        };
        res.redirect(referer);
    } catch (err) {
        console.error("Eroare la /login:", err.message);
        req.session.eroareLogin = "Eroare la autentificare.";
        res.redirect(referer);
    }
});

app.post("/api/tema", async function (req, res) {
    if (!req.session.utilizator) {
        return res.status(401).json({ ok: false, mesaj: "Neautentificat" });
    }
    const tema = req.body.tema === "dark" ? "dark" : "light";
    try {
        await client.query("UPDATE utilizatori SET tema = $1 WHERE id = $2", [tema, req.session.utilizator.id]);
        req.session.utilizator.tema = tema;
        res.json({ ok: true, tema });
    } catch (err) {
        res.status(500).json({ ok: false, mesaj: err.message });
    }
});

app.get("/logout", async function (req, res) {
    if (req.session.utilizator && req.session.utilizator.id) {
        try {
            await client.query("UPDATE utilizatori SET ip_salvat = NULL WHERE id = $1", [req.session.utilizator.id]);
        } catch (_err) {}
    }
    req.session.destroy(function () {
        res.redirect("/");
    });
});

app.get("/resetare-parola", function (req, res) {
    res.render("pagini/resetare-parola", { mod: "cerere" });
});

app.post("/resetare-parola", async function (req, res) {
    const username = (req.body.username || "").trim();
    if (!username) {
        return res.render("pagini/resetare-parola", { mod: "cerere", eroare: "Introdu username-ul." });
    }
    try {
        const utiliz = await Utilizator.getUtilizDupaUsernameAsync(username);
        if (!utiliz) {
            return res.render("pagini/resetare-parola", { mod: "cerere", eroare: "Nu există niciun cont cu acest username." });
        }
        const token = parole.genereazaToken(48);
        await client.query(
            "UPDATE utilizatori SET reset_token = $1, reset_expira = NOW() + INTERVAL '1 hour' WHERE id = $2",
            [token, utiliz.id]
        );
        const linkReset = `http://${req.headers.host}/resetare-parola/${token}/${encodeURIComponent(utiliz.username)}`;
        console.log("Link resetare parolă (pentru testare):", linkReset);
        try {
            await utiliz.trimiteMail(
                "Resetare parolă - Dulce de Poveste",
                `Accesează acest link pentru a-ți reseta parola (valabil 1 oră): ${linkReset}`,
                `<p>Salut <b>${utiliz.username}</b>,</p><p><a href="${linkReset}">Click aici pentru a-ți reseta parola</a> (link valabil 1 oră).</p>`
            );
        } catch (mailErr) {
            console.warn("Nu s-a putut trimite mailul de resetare:", mailErr.message);
        }
        res.render("pagini/resetare-parola", {
            mod: "cerere",
            mesajSucces: "Un link de resetare a parolei a fost trimis pe e-mail (și afișat în consola serverului)."
        });
    } catch (err) {
        res.render("pagini/resetare-parola", { mod: "cerere", eroare: err.message });
    }
});

app.get("/resetare-parola/:token/:username", async function (req, res) {
    const { token, username } = req.params;
    try {
        const rez = await client.query(
            "SELECT id FROM utilizatori WHERE username = $1 AND reset_token = $2 AND reset_expira > NOW()",
            [username, token]
        );
        if (rez.rows.length === 0) {
            return res.render("pagini/resetare-parola", { mod: "cerere", eroare: "Linkul de resetare este invalid sau a expirat." });
        }
        res.render("pagini/resetare-parola", { mod: "noua", token, username });
    } catch (err) {
        res.render("pagini/resetare-parola", { mod: "cerere", eroare: err.message });
    }
});

app.post("/resetare-parola/:token/:username", async function (req, res) {
    const { token, username } = req.params;
    const parola = req.body.parola || "";
    const rparola = req.body.rparola || "";
    if (!parola || parola !== rparola || !regexParola.test(parola)) {
        return res.render("pagini/resetare-parola", {
            mod: "noua",
            token,
            username,
            eroare: "Parolele trebuie să coincidă și să respecte formatul cerut (literă mare, mică, 2 cifre și punct)."
        });
    }
    try {
        const rez = await client.query(
            "SELECT id FROM utilizatori WHERE username = $1 AND reset_token = $2 AND reset_expira > NOW()",
            [username, token]
        );
        if (rez.rows.length === 0) {
            return res.render("pagini/resetare-parola", { mod: "cerere", eroare: "Linkul de resetare este invalid sau a expirat." });
        }
        const utiliz = await Utilizator.getUtilizDupaUsernameAsync(username);
        await utiliz.modifica({ parola });
        await client.query("UPDATE utilizatori SET reset_token = NULL, reset_expira = NULL WHERE id = $1", [utiliz.id]);
        res.render("pagini/resetare-parola", {
            mod: "noua",
            mesajSucces: "Parola a fost resetată cu succes! Acum te poți autentifica."
        });
    } catch (err) {
        res.render("pagini/resetare-parola", { mod: "noua", token, username, eroare: err.message });
    }
});

app.get("/profil", async function (req, res) {
    if (!req.session.utilizator) {
        afisareEroare(res, 403, "Acces restricționat", "Trebuie să fii autentificat pentru a accesa pagina de profil.");
        return;
    }
    try {
        const utiliz = await Utilizator.getUtilizDupaUsernameAsync(req.session.utilizator.username);
        if (!utiliz) {
            afisareEroare(res, 404, "Utilizator inexistent", "Contul nu a fost găsit în baza de date.");
            return;
        }
        res.render("pagini/profil", { utiliz });
    } catch (err) {
        console.error("Eroare la GET /profil:", err.message);
        afisareEroare(res, 500, "Eroare profil", err.message);
    }
});

app.post("/profil", function (req, res) {
    const form = new formidable.IncomingForm({
        uploadDir: folderPozeUtilizatori,
        keepExtensions: true,
        allowEmptyFiles: true,
        minFileSize: 0
    });

    form.parse(req, async function (err, fields, files) {
        const fisierPoza = Array.isArray(files.fotografie) ? files.fotografie[0] : files.fotografie;
        const caleTemporaraPoza = fisierPoza && fisierPoza.size > 0 ? fisierPoza.filepath : null;
        const stergePozaTemp = () => {
            if (caleTemporaraPoza && fs.existsSync(caleTemporaraPoza)) {
                fs.unlinkSync(caleTemporaraPoza);
            }
        };

        if (!req.session.utilizator) {
            stergePozaTemp();
            afisareEroare(res, 403, "Acces restricționat", "Trebuie să fii autentificat pentru a modifica profilul.");
            return;
        }

        if (err) {
            stergePozaTemp();
            res.render("pagini/profil", {
                utiliz: res.locals.utilizator,
                eroare: "Eroare la procesarea formularului: " + err.message
            });
            return;
        }

        try {
            const utiliz = await Utilizator.getUtilizDupaUsernameAsync(req.session.utilizator.username);
            if (!utiliz) {
                stergePozaTemp();
                afisareEroare(res, 404, "Utilizator inexistent", "Contul nu a fost găsit.");
                return;
            }

            const val = (k) => (Array.isArray(fields[k]) ? fields[k][0] : fields[k]) || "";
            const nume = val("nume").trim();
            const prenume = val("prenume").trim();
            const email = val("email").trim();
            const dataNasterii = val("data_nasterii").trim();
            const culoareChat = val("culoare_chat").trim() || "black";
            const problemaVedere = Boolean(val("problema_vedere"));
            const ramaiLogat = Boolean(val("ramai_logat"));
            const parolaCurenta = val("parola");
            const parolaNoua = val("parola_noua");
            const rparolaNoua = val("rparola_noua");

            const erori = valideazaDateUtilizator({ nume, prenume, email, dataNasterii });

            if (!parolaCurenta || Utilizator.criptareParola(parolaCurenta, utiliz.salt || Utilizator.parolaCriptare) !== utiliz.parola) {
                erori.unshift("Parola curentă este incorectă sau lipsește. Pentru orice modificare trebuie să introduci parola corectă.");
            }
            if (!nume || !prenume || !email) {
                erori.push("Numele, prenumele și adresa de e-mail sunt obligatorii.");
            }
            if (parolaNoua || rparolaNoua) {
                if (parolaNoua !== rparolaNoua) {
                    erori.push("Parola nouă și confirmarea parolei noi nu coincid.");
                }
                if (parolaNoua && !regexParola.test(parolaNoua)) {
                    erori.push("Parola nouă trebuie să conțină minim o literă mare, o literă mică, 2 cifre și caracterul punct (.).");
                }
            }

            if (erori.length > 0) {
                stergePozaTemp();
                res.render("pagini/profil", { utiliz, eroare: erori.join("<br>") });
                return;
            }

            const dateNoi = {
                nume,
                prenume,
                email,
                data_nasterii: dataNasterii || null,
                culoare_chat: culoareChat,
                problema_vedere: problemaVedere,
                ramai_logat: ramaiLogat
            };

            if (parolaNoua) {
                dateNoi.parola = parolaNoua;
            }

            if (caleTemporaraPoza) {
                const folderUser = path.join(folderPozeUtilizatori, utiliz.username);
                if (!fs.existsSync(folderUser)) {
                    fs.mkdirSync(folderUser, { recursive: true });
                }
                if (utiliz.fotografie) {
                    const caleVeche = path.join(__dirname, utiliz.fotografie.replace(/^\//, ""));
                    if (fs.existsSync(caleVeche) && path.basename(caleVeche) !== "poza.png") {
                        fs.unlinkSync(caleVeche);
                    }
                }
                const caleFinala = path.join(folderUser, "poza.png");
                try {
                    await sharp(caleTemporaraPoza).png().toFile(caleFinala);
                    fs.unlinkSync(caleTemporaraPoza);
                } catch (_sharpErr) {
                    fs.renameSync(caleTemporaraPoza, caleFinala);
                }
                dateNoi.fotografie = `/fisiere_uploadate/poze_utilizatori/${utiliz.username}/poza.png`;
            }

            await utiliz.modifica(dateNoi);
            await client.query("UPDATE utilizatori SET ip_salvat = $1 WHERE id = $2", [ramaiLogat ? req.ip : null, utiliz.id]);
            req.session.cookie.maxAge = ramaiLogat
                ? 7 * 24 * 60 * 60 * 1000
                : (citesteOptiuni().durata_sesiune_minute || 1) * 60 * 1000;

            req.session.utilizator = {
                ...req.session.utilizator,
                nume: utiliz.nume,
                prenume: utiliz.prenume,
                email: utiliz.email,
                data_nasterii: utiliz.data_nasterii,
                culoare_chat: utiliz.culoare_chat,
                problema_vedere: utiliz.problema_vedere,
                ramai_logat: utiliz.ramai_logat,
                fotografie: utiliz.fotografie
            };
            res.locals.utilizator = new Utilizator(req.session.utilizator);

            const mesajText = `Salut ${utiliz.prenume} ${utiliz.nume},\nDatele profilului tău pe Dulce de Poveste au fost actualizate:\n- Username: ${utiliz.username}\n- Nume: ${utiliz.nume} ${utiliz.prenume}\n- E-mail: ${utiliz.email}\n- Culoare chat: ${utiliz.culoare_chat}\n- Problemă vedere: ${utiliz.problema_vedere ? "Da" : "Nu"}`;
            const mesajHtml = `<p>Salut <b>${utiliz.prenume} ${utiliz.nume}</b>,</p><p>Datele profilului tău pe <b>Dulce de Poveste</b> au fost actualizate:</p><ul><li>Username: <b>${utiliz.username}</b></li><li>Nume complet: ${utiliz.nume} ${utiliz.prenume}</li><li>E-mail: ${utiliz.email}</li><li>Culoare chat: ${utiliz.culoare_chat}</li><li>Problemă vedere: ${utiliz.problema_vedere ? "Da" : "Nu"}</li></ul>`;

            try {
                await utiliz.trimiteMail("Actualizare profil - Dulce de Poveste", mesajText, mesajHtml);
            } catch (mailErr) {
                console.warn("Nu s-a putut trimite mailul de actualizare profil:", mailErr.message);
            }

            res.render("pagini/profil", {
                utiliz,
                mesajSucces: "Datele profilului au fost actualizate cu succes! Un e-mail cu noile date a fost trimis la adresa ta."
            });
        } catch (errProc) {
            stergePozaTemp();
            console.error("Eroare la POST /profil:", errProc.message);
            res.render("pagini/profil", {
                utiliz: res.locals.utilizator,
                eroare: "Eroare la actualizarea profilului: " + errProc.message
            });
        }
    });
});

app.get("/utilizatori", async function (req, res) {
    if (!res.locals.utilizator || res.locals.utilizator.rol.cod !== "admin") {
        afisareEroare(res, 403, "Acces interzis", "Această pagină este accesibilă doar administratorilor.");
        return;
    }
    try {
        const toti = await Utilizator.cautaAsync();
        const utilizatori = toti
            .filter((u) => u.id !== req.session.utilizator.id)
            .sort((a, b) => a.id - b.id);
        res.render("pagini/utilizatori", { utilizatori });
    } catch (err) {
        console.error("Eroare la GET /utilizatori:", err.message);
        afisareEroare(res, 500, "Eroare la încărcarea utilizatorilor", err.message);
    }
});

app.post("/sterge_poza", async function (req, res) {
    const esteAjax = req.headers.accept && req.headers.accept.includes("application/json");
    if (!res.locals.utilizator || res.locals.utilizator.rol.cod !== "admin") {
        if (esteAjax) {
            return res.status(403).json({ ok: false, mesaj: "Acces interzis." });
        }
        afisareEroare(res, 403, "Acces interzis", "Doar administratorii pot șterge pozele utilizatorilor.");
        return;
    }

    try {
        const idUtiliz = parseInt(req.body.id, 10);
        if (isNaN(idUtiliz)) {
            if (esteAjax) return res.status(400).json({ ok: false, mesaj: "ID utilizator invalid." });
            return res.redirect("/utilizatori");
        }

        const lista = await Utilizator.cautaAsync({ id: idUtiliz });
        if (lista.length === 0) {
            if (esteAjax) return res.status(404).json({ ok: false, mesaj: "Utilizatorul nu a fost găsit." });
            afisareEroare(res, 404, "Utilizator inexistent", "Utilizatorul nu a fost găsit.");
            return;
        }

        const utiliz = lista[0];
        if (utiliz.fotografie) {
            const caleFisier = path.join(__dirname, utiliz.fotografie.replace(/^\//, ""));
            if (fs.existsSync(caleFisier)) {
                fs.unlinkSync(caleFisier);
            }
            await utiliz.modifica({ fotografie: null });

            const mesaj = `Nu ne mai plăcea cum arăți, ${utiliz.prenume} ${utiliz.nume}, așa că ți-am șters poza. Sorry!`;
            try {
                await utiliz.trimiteMail(
                    "Fotografie de profil ștearsă - Dulce de Poveste",
                    mesaj,
                    `<p>${mesaj}</p>`
                );
            } catch (mailErr) {
                console.warn("Nu s-a putut trimite mailul de ștergere poză:", mailErr.message);
            }
        }

        if (esteAjax) {
            return res.json({
                ok: true,
                mesaj: `Poza utilizatorului ${utiliz.username} a fost ștearsă.`,
                defaultImg: "/resurse/imagini/default-user.svg"
            });
        }
        res.redirect("/utilizatori");
    } catch (err) {
        console.error("Eroare la POST /sterge_poza:", err.message);
        if (esteAjax) {
            return res.status(500).json({ ok: false, mesaj: "Eroare la ștergerea pozei: " + err.message });
        }
        afisareEroare(res, 500, "Eroare la ștergerea pozei", err.message);
    }
});

app.get("/administrare", async function (req, res) {
    if (!res.locals.utilizator || res.locals.utilizator.rol.cod !== "admin") {
        afisareEroare(res, 403, "Acces interzis", "Această pagină este accesibilă doar administratorilor.");
        return;
    }
    try {
        const rez = await client.query("SELECT * FROM prajituri ORDER BY id");
        const mesajAdmin = req.session.mesajAdmin || null;
        const eroareAdmin = req.session.eroareAdmin || null;
        delete req.session.mesajAdmin;
        delete req.session.eroareAdmin;

        res.render("pagini/administrare", {
            produse: rez.rows,
            categorii: ["prajituri", "patiserie", "torturi", "candy_bar"],
            subcategorii: ["clasic", "fara_zahar", "vegan", "festiv"],
            mesajAdmin,
            eroareAdmin
        });
    } catch (err) {
        console.error("Eroare la GET /administrare:", err.message);
        afisareEroare(res, 500, "Eroare la încărcarea paginii de administrare", err.message);
    }
});

function valideazaProdusBody(body) {
    const nume = (body.nume || "").trim();
    const descriere = (body.descriere || "").trim();
    const imagine = (body.imagine || "").trim();
    const categorie = (body.categorie || "").trim();
    const subcategorie = (body.subcategorie || "").trim();
    const pret = parseFloat(body.pret);
    const gramaj = parseInt(body.gramaj, 10);
    const calorii = parseInt(body.calorii, 10);
    const aroma = (body.aroma || "").trim();
    const ingrediente = (body.ingrediente || "").trim();
    const fara_gluten = Boolean(body.fara_gluten);

    if (!nume || !descriere || !imagine || !categorie || !subcategorie || !aroma || !ingrediente) {
        return { eroare: "Toate câmpurile text ale produsului sunt obligatorii." };
    }
    if (isNaN(pret) || pret < 0 || isNaN(gramaj) || gramaj < 0 || isNaN(calorii) || calorii < 0) {
        return { eroare: "Prețul, gramajul și caloriile trebuie să fie numere pozitive." };
    }
    return {
        date: { nume, descriere, imagine, categorie, subcategorie, pret, gramaj, calorii, aroma, ingrediente, fara_gluten }
    };
}

app.post("/administrare/adauga", async function (req, res) {
    if (!res.locals.utilizator || res.locals.utilizator.rol.cod !== "admin") {
        afisareEroare(res, 403, "Acces interzis", "Doar administratorii pot adăuga produse.");
        return;
    }
    const rez = valideazaProdusBody(req.body);
    if (rez.eroare) {
        req.session.eroareAdmin = rez.eroare;
        return res.redirect("/administrare");
    }
    const d = rez.date;
    try {
        await client.query(
            `INSERT INTO prajituri (nume, descriere, imagine, categorie, subcategorie, pret, gramaj, calorii, aroma, ingrediente, fara_gluten)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
            [d.nume, d.descriere, d.imagine, d.categorie, d.subcategorie, d.pret, d.gramaj, d.calorii, d.aroma, d.ingrediente, d.fara_gluten]
        );
        req.session.mesajAdmin = `Produsul "${d.nume}" a fost adăugat cu succes.`;
    } catch (err) {
        req.session.eroareAdmin = "Eroare la adăugarea produsului: " + err.message;
    }
    res.redirect("/administrare");
});

app.post("/administrare/modifica", async function (req, res) {
    if (!res.locals.utilizator || res.locals.utilizator.rol.cod !== "admin") {
        afisareEroare(res, 403, "Acces interzis", "Doar administratorii pot modifica produse.");
        return;
    }
    const idProd = parseInt(req.body.id, 10);
    if (isNaN(idProd)) {
        req.session.eroareAdmin = "ID produs invalid.";
        return res.redirect("/administrare");
    }
    const rez = valideazaProdusBody(req.body);
    if (rez.eroare) {
        req.session.eroareAdmin = rez.eroare;
        return res.redirect("/administrare");
    }
    const d = rez.date;
    try {
        await client.query(
            `UPDATE prajituri
             SET nume = $1, descriere = $2, imagine = $3, categorie = $4, subcategorie = $5,
                 pret = $6, gramaj = $7, calorii = $8, aroma = $9, ingrediente = $10, fara_gluten = $11
             WHERE id = $12`,
            [d.nume, d.descriere, d.imagine, d.categorie, d.subcategorie, d.pret, d.gramaj, d.calorii, d.aroma, d.ingrediente, d.fara_gluten, idProd]
        );
        req.session.mesajAdmin = `Produsul "${d.nume}" (ID ${idProd}) a fost actualizat.`;
    } catch (err) {
        req.session.eroareAdmin = "Eroare la modificarea produsului: " + err.message;
    }
    res.redirect("/administrare");
});

app.post("/administrare/sterge", async function (req, res) {
    if (!res.locals.utilizator || res.locals.utilizator.rol.cod !== "admin") {
        afisareEroare(res, 403, "Acces interzis", "Doar administratorii pot șterge produse.");
        return;
    }
    const idProd = parseInt(req.body.id, 10);
    if (isNaN(idProd)) {
        req.session.eroareAdmin = "ID produs invalid.";
        return res.redirect("/administrare");
    }
    try {
        await client.query("DELETE FROM prajituri WHERE id = $1", [idProd]);
        req.session.mesajAdmin = `Produsul cu ID ${idProd} a fost șters.`;
    } catch (err) {
        req.session.eroareAdmin = "Eroare la ștergerea produsului: " + err.message;
    }
    res.redirect("/administrare");
});

app.get("/stergere-cont", function (req, res) {
    if (!req.session.utilizator) {
        afisareEroare(res, 403, "Acces restricționat", "Trebuie să fii autentificat pentru a-ți șterge contul.");
        return;
    }
    res.render("pagini/stergere-cont");
});

app.post("/stergere-cont", async function (req, res) {
    if (!req.session.utilizator) {
        afisareEroare(res, 403, "Acces restricționat", "Trebuie să fii autentificat pentru a-ți șterge contul.");
        return;
    }

    try {
        const parola = req.body.parola || "";
        const utiliz = await Utilizator.getUtilizDupaUsernameAsync(req.session.utilizator.username);
        if (!utiliz) {
            afisareEroare(res, 404, "Utilizator inexistent", "Contul nu a fost găsit.");
            return;
        }

        if (!parola || Utilizator.criptareParola(parola, utiliz.salt || Utilizator.parolaCriptare) !== utiliz.parola) {
            res.render("pagini/stergere-cont", {
                eroare: "Parola introdusă este incorectă. Contul nu a fost șters."
            });
            return;
        }

        if (utiliz.fotografie) {
            const caleFisier = path.join(__dirname, utiliz.fotografie.replace(/^\//, ""));
            if (fs.existsSync(caleFisier)) {
                fs.unlinkSync(caleFisier);
            }
            const folderUser = path.dirname(caleFisier);
            if (fs.existsSync(folderUser) && fs.readdirSync(folderUser).length === 0) {
                fs.rmdirSync(folderUser);
            }
        }

        await utiliz.sterge();

        const mesajText = `La revedere, ${utiliz.prenume} ${utiliz.nume}! Contul tău (${utiliz.username}) de pe Dulce de Poveste a fost șters conform cererii tale.`;
        const mesajHtml = `<p>La revedere, <b>${utiliz.prenume} ${utiliz.nume}</b>!</p><p>Contul tău (<b>${utiliz.username}</b>) de pe <b>Dulce de Poveste</b> a fost șters definitiv conform cererii tale. Te așteptăm oricând cu drag!</p>`;

        try {
            await utiliz.trimiteMail("La revedere - Dulce de Poveste", mesajText, mesajHtml);
        } catch (mailErr) {
            console.warn("Nu s-a putut trimite mailul de la revedere:", mailErr.message);
        }

        req.session.destroy(function () {
            res.locals.utilizator = null;
            res.render("pagini/stergere-cont", {
                mesajSucces: `Contul <b>${utiliz.username}</b> a fost șters definitiv. La revedere!`
            });
        });
    } catch (err) {
        console.error("Eroare la POST /stergere-cont:", err.message);
        res.render("pagini/stergere-cont", {
            eroare: "Eroare la ștergerea contului: " + err.message
        });
    }
});

// Bonus 405: metodă HTTP nepermisă (non-GET/HEAD) pe rutele de pagină
app.use(function (req, res, next) {
    if (req.method !== "GET" && req.method !== "HEAD") {
        afisareEroare(res, 405);
        return;
    }
    next();
});

app.get("/*pagina", function (req, res) {
    if (path.extname(req.url) === ".ejs") {
        afisareEroare(res, 400);
        return;
    }

    if (req.url.startsWith("/resurse") && path.extname(req.url) === "") {
        afisareEroare(res, 403);
        return;
    }

    res.render("pagini" + req.url, function (eroare, rezultatRandare) {
        if (eroare) {
            if (eroare.message.startsWith("Failed to lookup view")) {
                afisareEroare(res, 404);
            } else {
                afisareEroare(res);
            }
        } else {
            res.send(rezultatRandare);
        }
    });
});

async function curataAccesariVechi() {
    try {
        await client.query("DELETE FROM accesari WHERE data_accesare < NOW() - INTERVAL '1 day'");
    } catch (err) {
        console.error("Eroare la curățarea accesărilor vechi:", err.message);
    }
}
setInterval(curataAccesariVechi, 60 * 60 * 1000);

async function verificaConturiNeconfirmate() {
    const t1Min = 10;
    const t2Min = 10;
    try {
        const deNotificat = await client.query(
            "SELECT * FROM utilizatori WHERE confirmat_mail = FALSE AND notificat_stergere = FALSE AND data_inregistrare < NOW() - ($1 || ' minutes')::INTERVAL",
            [t1Min]
        );
        for (const row of deNotificat.rows) {
            const u = new Utilizator(row);
            try {
                await u.trimiteMail(
                    "Confirmă contul tău - Dulce de Poveste",
                    `Salut ${u.username}, nu ți-ai confirmat încă adresa de e-mail. Contul va fi șters automat peste ${t2Min} minute dacă nu confirmi.`,
                    `<p>Salut <b>${u.username}</b>,</p><p>Nu ți-ai confirmat încă adresa de e-mail. Contul va fi șters automat peste ${t2Min} minute dacă nu confirmi.</p>`
                );
            } catch (_mailErr) {}
            await client.query("UPDATE utilizatori SET notificat_stergere = TRUE WHERE id = $1", [u.id]);
        }

        await client.query(
            "DELETE FROM utilizatori WHERE confirmat_mail = FALSE AND data_inregistrare < NOW() - ($1 || ' minutes')::INTERVAL",
            [t1Min + t2Min]
        );
    } catch (err) {
        console.error("Eroare la verificarea conturilor neconfirmate:", err.message);
    }
}
setInterval(verificaConturiNeconfirmate, 60 * 1000);

app.listen(PORT, function () {
    console.log(`Serverul Dulce de Poveste ascultă pe http://localhost:${PORT}`);
});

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

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(session({
    secret: "dulce_de_poveste_sesiune_2026",
    resave: true,
    saveUninitialized: false
}));

app.use(async function (req, res, next) {
    res.locals.optiuniMeniu = obGlobal.optiuniMeniu;
    res.locals.utilizator = req.session.utilizator ? new Utilizator(req.session.utilizator) : null;
    res.locals.Drepturi = Drepturi;
    res.locals.eroareLogin = req.session.eroareLogin || null;
    if (req.session.eroareLogin) {
        delete req.session.eroareLogin;
    }

    if (req.method === "GET" && req.path !== "/favicon.ico") {
        try {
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
    res.render("pagini/index", { ip: req.ip, galerie, galerieAnimata, utilizatoriOnline });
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

        const existent = await Utilizator.getUtilizDupaUsernameAsync(username);
        if (existent) {
            erori.push(`Username-ul "${username}" există deja.`);
        }

        if (erori.length > 0) {
            stergePozaTemp();
            res.render("pagini/inregistrare", { eroare: erori.join("<br>") });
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
        if (!utiliz || Utilizator.criptareParola(parola) !== utiliz.parola) {
            req.session.eroareLogin = "Username sau parolă incorectă.";
            return res.redirect(referer);
        }

        if (!utiliz.confirmat_mail) {
            req.session.eroareLogin = "Contul nu a fost confirmat încă. Te rugăm să accesezi linkul de confirmare primit pe e-mail.";
            return res.redirect(referer);
        }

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
            confirmat_mail: utiliz.confirmat_mail
        };
        res.redirect(referer);
    } catch (err) {
        console.error("Eroare la /login:", err.message);
        req.session.eroareLogin = "Eroare la autentificare.";
        res.redirect(referer);
    }
});

app.get("/logout", function (req, res) {
    req.session.destroy(function () {
        res.redirect("/");
    });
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
            const parolaCurenta = val("parola");
            const parolaNoua = val("parola_noua");
            const rparolaNoua = val("rparola_noua");

            const erori = valideazaDateUtilizator({ nume, prenume, email, dataNasterii });

            if (!parolaCurenta || Utilizator.criptareParola(parolaCurenta) !== utiliz.parola) {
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
                problema_vedere: problemaVedere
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

            req.session.utilizator = {
                ...req.session.utilizator,
                nume: utiliz.nume,
                prenume: utiliz.prenume,
                email: utiliz.email,
                data_nasterii: utiliz.data_nasterii,
                culoare_chat: utiliz.culoare_chat,
                problema_vedere: utiliz.problema_vedere,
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

        if (!parola || Utilizator.criptareParola(parola) !== utiliz.parola) {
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

app.listen(PORT, function () {
    console.log(`Serverul Dulce de Poveste ascultă pe http://localhost:${PORT}`);
});

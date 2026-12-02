const express = require("express");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = 8080;

app.set("view engine", "ejs");

console.log("Folder index.js (__dirname):", __dirname);
console.log("Cale fișier (__filename):", __filename);
console.log("Folder curent de lucru (process.cwd()):", process.cwd());

const obGlobal = {
    obErori: null
};

const vect_foldere = ["temp", "logs", "backup", "fisiere_uploadate"];
for (const folder of vect_foldere) {
    const caleFolder = path.join(__dirname, folder);
    if (!fs.existsSync(caleFolder)) {
        fs.mkdirSync(caleFolder);
    }
}

function initErori() {
    const caleJson = path.join(__dirname, "resurse", "json", "erori.json");
    const continut = fs.readFileSync(caleJson, "utf-8");
    obGlobal.obErori = JSON.parse(continut);

    const errDefault = obGlobal.obErori.eroare_default;
    errDefault.imagine = path.posix.join(obGlobal.obErori.cale_baza, errDefault.imagine);

    for (const eroare of obGlobal.obErori.info_erori) {
        eroare.imagine = path.posix.join(obGlobal.obErori.cale_baza, eroare.imagine);
    }
}

initErori();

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

app.use("/resurse", express.static(path.join(__dirname, "resurse")));

app.get("/favicon.ico", function (req, res) {
    res.sendFile(path.join(__dirname, "resurse", "ico", "favicon.ico"));
});

app.get(["/", "/index", "/home"], function (req, res) {
    res.render("pagini/index", { ip: req.ip });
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

app.listen(PORT, function () {
    console.log(`Serverul Dulce de Poveste ascultă pe http://localhost:${PORT}`);
});

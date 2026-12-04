// Filtrare, sortare, calculare și resetare produse - Dulce de Poveste (Etapa 6)
window.addEventListener("DOMContentLoaded", function () {
    const inpNume = document.getElementById("inp-nume");
    const inpGramaj = document.getElementById("inp-gramaj");
    const infoGramaj = document.getElementById("info-gramaj");
    const inpAroma = document.getElementById("inp-aroma");
    const inpGluten = document.getElementById("inp-gluten");
    const inpDescriere = document.getElementById("inp-descriere");
    const inpCalorii = document.getElementById("inp-calorii");
    const inpPretMulti = document.getElementById("inp-pret-multi");
    const mesajEroare = document.getElementById("mesaj-eroare-filtre");
    const mesajFaraProduse = document.getElementById("mesaj-fara-produse");
    const nrProduseEl = document.getElementById("nr-produse-afisate");

    const btnFiltreaza = document.getElementById("filtrare");
    const btnSortCresc = document.getElementById("sortCresc");
    const btnSortDesc = document.getElementById("sortDesc");
    const btnCalculeaza = document.getElementById("calculare");
    const btnReseteaza = document.getElementById("resetare");

    const gridProduse = document.getElementById("grid-produse");
    const ordineInitiala = Array.from(gridProduse.querySelectorAll("article.produs"));

    function faraDiacritice(str) {
        return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    }

    function getSterseSesiune() {
        try {
            return JSON.parse(sessionStorage.getItem("produseSterseSesiune") || "[]");
        } catch {
            return [];
        }
    }

    function adaugaStersSesiune(id) {
        const lista = getSterseSesiune();
        if (!lista.includes(id)) {
            lista.push(id);
            sessionStorage.setItem("produseSterseSesiune", JSON.stringify(lista));
        }
    }

    if (inpGramaj && infoGramaj) {
        inpGramaj.addEventListener("input", function () {
            infoGramaj.textContent = `(${inpGramaj.value})`;
        });
    }

    function valideazaInputuri() {
        mesajEroare.textContent = "";
        inpDescriere.classList.remove("is-invalid");
        inpNume.classList.remove("is-invalid");

        // Text: nu trebuie să conțină cifre
        if (/\d/.test(inpNume.value)) {
            inpNume.classList.add("is-invalid");
            mesajEroare.textContent = "Numele căutat nu poate conține cifre.";
            return false;
        }

        // Textarea: dacă e completat, fiecare cuvânt trebuie să înceapă cu + sau - și să aibă cel puțin un caracter după semn
        const textDesc = inpDescriere.value.trim();
        if (textDesc !== "") {
            const cuvinte = textDesc.split(/\s+/);
            for (const cuv of cuvinte) {
                if (!/^[+-]\S+$/.test(cuv)) {
                    inpDescriere.classList.add("is-invalid");
                    mesajEroare.textContent = "În descriere, fiecare cuvânt cheie trebuie să înceapă cu '+' sau '-' fără spațiu (ex: +ciocolata -nuci).";
                    return false;
                }
            }
        }

        return true;
    }

    function aplicaFiltrare() {
        if (!valideazaInputuri()) {
            return;
        }

        const valNume = faraDiacritice(inpNume.value.trim());
        const valGramaj = parseInt(inpGramaj.value, 10);
        const valAroma = faraDiacritice(inpAroma.value.trim());
        const radioSelectat = document.querySelector('input[name="gr_subcateg"]:checked');
        const valSubcateg = radioSelectat ? radioSelectat.value : "toate";
        const doarFaraGluten = inpGluten.checked;
        const valCalorii = inpCalorii.value;

        const intervaleSelectate = Array.from(inpPretMulti.selectedOptions).map((opt) => {
            const [minP, maxP] = opt.value.split("-").map(Number);
            return { minP, maxP };
        });

        const cuvinteDesc = faraDiacritice(inpDescriere.value.trim()).split(/\s+/).filter(Boolean);
        const cuvPlus = cuvinteDesc.filter((c) => c.startsWith("+")).map((c) => c.slice(1));
        const cuvMinus = cuvinteDesc.filter((c) => c.startsWith("-")).map((c) => c.slice(1));

        const sterseSesiune = getSterseSesiune();
        let vizibile = 0;
        const articole = Array.from(gridProduse.querySelectorAll("article.produs"));

        for (const art of articole) {
            if (sterseSesiune.includes(art.dataset.id)) {
                art.style.display = "none";
                continue;
            }

            if (art.classList.contains("pastrat")) {
                art.style.display = "";
                vizibile++;
                continue;
            }

            const nume = faraDiacritice(art.dataset.nume);
            const descriere = faraDiacritice(art.dataset.descriere);
            const pret = parseFloat(art.dataset.pret);
            const gramaj = parseInt(art.dataset.gramaj, 10);
            const calorii = parseInt(art.dataset.calorii, 10);
            const aroma = faraDiacritice(art.dataset.aroma);
            const subcateg = art.dataset.subcategorie;
            const faraGluten = art.dataset.gluten === "true";

            const condNume = valNume === "" || nume.includes(valNume);
            const condGramaj = gramaj <= valGramaj;
            const condAroma = valAroma === "" || aroma.includes(valAroma);
            const condSubcateg = valSubcateg === "toate" || subcateg === valSubcateg;
            const condGluten = !doarFaraGluten || faraGluten;

            let condCalorii = true;
            if (valCalorii === "mic") condCalorii = calorii < 300;
            else if (valCalorii === "mediu") condCalorii = calorii >= 300 && calorii <= 500;
            else if (valCalorii === "mare") condCalorii = calorii > 500;

            let condPret = true;
            if (intervaleSelectate.length > 0) {
                condPret = intervaleSelectate.some((iv) => pret >= iv.minP && pret <= iv.maxP);
            }

            let condDesc = true;
            if (cuvPlus.length > 0) {
                condDesc = cuvPlus.some((c) => descriere.includes(c));
            }
            if (condDesc && cuvMinus.length > 0) {
                condDesc = !cuvMinus.some((c) => descriere.includes(c));
            }

            if (condNume && condGramaj && condAroma && condSubcateg && condGluten && condCalorii && condPret && condDesc) {
                art.style.display = "";
                vizibile++;
            } else {
                art.style.display = "none";
            }
        }

        if (nrProduseEl) nrProduseEl.textContent = vizibile;
        if (mesajFaraProduse) {
            mesajFaraProduse.style.display = vizibile === 0 ? "block" : "none";
        }
    }

    function sorteazaProduse(semn) {
        if (!valideazaInputuri()) {
            return;
        }
        const articole = Array.from(gridProduse.querySelectorAll("article.produs"));
        articole.sort(function (a, b) {
            const pretA = parseFloat(a.dataset.pret);
            const pretB = parseFloat(b.dataset.pret);
            if (pretA !== pretB) {
                return semn * (pretA - pretB);
            }
            const idA = parseInt(a.dataset.id, 10);
            const idB = parseInt(b.dataset.id, 10);
            return semn * (idA - idB);
        });
        for (const art of articole) {
            gridProduse.appendChild(art);
        }
    }

    btnFiltreaza.addEventListener("click", aplicaFiltrare);
    btnSortCresc.addEventListener("click", () => sorteazaProduse(1));
    btnSortDesc.addEventListener("click", () => sorteazaProduse(-1));

    // Bonus 4: filtrare automată la onchange pe toate cele 8 filtre
    [inpNume, inpGramaj, inpAroma, inpGluten, inpDescriere, inpCalorii, inpPretMulti].forEach((el) => {
        if (el) el.addEventListener("change", aplicaFiltrare);
    });
    document.querySelectorAll('input[name="gr_subcateg"]').forEach((r) => {
        r.addEventListener("change", aplicaFiltrare);
    });

    // Bonus 6: butoane per produs (păstrează, ascunde temporar, șterge pe sesiune)
    function actualizeazaContor() {
        const viz = Array.from(gridProduse.querySelectorAll("article.produs"))
            .filter((a) => a.style.display !== "none").length;
        if (nrProduseEl) nrProduseEl.textContent = viz;
        if (mesajFaraProduse) mesajFaraProduse.style.display = viz === 0 ? "block" : "none";
    }

    for (const art of ordineInitiala) {
        const idProd = art.dataset.id;
        if (getSterseSesiune().includes(idProd)) {
            art.style.display = "none";
        }

        const btnPastreaza = art.querySelector(".btn-pastreaza");
        const btnAscunde = art.querySelector(".btn-ascunde-temp");
        const btnStergeSes = art.querySelector(".btn-sterge-sesiune");

        if (btnPastreaza) {
            btnPastreaza.addEventListener("click", function () {
                art.classList.toggle("pastrat");
                btnPastreaza.classList.toggle("activ");
            });
        }
        if (btnAscunde) {
            btnAscunde.addEventListener("click", function () {
                art.style.display = "none";
                actualizeazaContor();
            });
        }
        if (btnStergeSes) {
            btnStergeSes.addEventListener("click", function () {
                adaugaStersSesiune(idProd);
                art.style.display = "none";
                actualizeazaContor();
            });
        }
    }
    actualizeazaContor();

    // Etapa 7 - Punctul 1: apariție treptată a cardurilor cu setTimeout
    const tCard = 80;
    ordineInitiala.forEach(function (art, idx) {
        setTimeout(function () {
            art.classList.add("vizibil");
        }, (idx + 1) * tCard);
    });

    btnCalculeaza.addEventListener("click", function () {
        if (!valideazaInputuri()) {
            return;
        }
        const vizibile = Array.from(gridProduse.querySelectorAll("article.produs"))
            .filter((art) => art.style.display !== "none");

        let suma = 0;
        for (const art of vizibile) {
            suma += parseFloat(art.dataset.pret);
        }
        const medie = vizibile.length > 0 ? (suma / vizibile.length).toFixed(2) : "0.00";

        const vechi = document.getElementById("calcul-fix");
        if (vechi) vechi.remove();

        const divCalc = document.createElement("div");
        divCalc.id = "calcul-fix";
        divCalc.textContent = `Produse afișate: ${vizibile.length} | Sumă prețuri: ${suma.toFixed(2)} lei | Medie: ${medie} lei`;
        document.body.appendChild(divCalc);

        setTimeout(function () {
            divCalc.remove();
        }, 2000);
    });

    btnReseteaza.addEventListener("click", function () {
        if (!confirm("Sigur doriți să resetați toate filtrele și sortarea?")) {
            return;
        }

        inpNume.value = "";
        inpGramaj.value = inpGramaj.max;
        infoGramaj.textContent = `(${inpGramaj.max})`;
        inpAroma.value = "";
        const radioToate = document.getElementById("subcateg-toate");
        if (radioToate) radioToate.checked = true;
        inpGluten.checked = false;
        inpDescriere.value = "";
        inpCalorii.selectedIndex = 0;
        for (const opt of inpPretMulti.options) {
            opt.selected = false;
        }

        mesajEroare.textContent = "";
        inpDescriere.classList.remove("is-invalid");
        inpNume.classList.remove("is-invalid");

        const sterseSesiune = getSterseSesiune();
        let vizibile = 0;
        for (const art of ordineInitiala) {
            if (sterseSesiune.includes(art.dataset.id)) {
                art.style.display = "none";
            } else {
                art.style.display = "";
                vizibile++;
            }
            gridProduse.appendChild(art);
        }
        if (nrProduseEl) nrProduseEl.textContent = vizibile;
        if (mesajFaraProduse) mesajFaraProduse.style.display = vizibile === 0 ? "block" : "none";
    });
});

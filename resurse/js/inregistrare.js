// Validare client-side pentru formularul de înregistrare (Etapa 8, Pasul 2)
window.addEventListener("DOMContentLoaded", function () {
    const form = document.getElementById("form-inregistrare");
    if (!form) return;

    const mesajEroare = document.getElementById("eroare-inregistrare-client");
    const regexParola = /(?=.*[A-Z])(?=.*[a-z])(?=(?:.*\d){2,})(?=.*\.)/;
    const regexNume = /^[A-ZĂÂÎȘȚ][a-zăâîșț]+(-[A-ZĂÂÎȘȚ][a-zăâîșț]+)*$/;
    const regexEmail = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

    form.addEventListener("submit", function (e) {
        const erori = [];
        const nume = document.getElementById("inp-nume-reg").value.trim();
        const prenume = document.getElementById("inp-prenume-reg").value.trim();
        const username = document.getElementById("inp-username-reg").value.trim();
        const parola = document.getElementById("inp-parola-reg").value;
        const rparola = document.getElementById("inp-rparola-reg").value;
        const email = document.getElementById("inp-email-reg").value.trim();
        const dataNasterii = document.getElementById("inp-data-reg").value;

        if (!nume || !prenume || !username || !parola || !rparola || !email) {
            erori.push("Toate câmpurile obligatorii (marcate cu *) trebuie completate.");
        }
        if (parola !== rparola) {
            erori.push("Parola și reintroducerea parolei nu coincid.");
        }
        if (parola && !regexParola.test(parola)) {
            erori.push("Parola trebuie să conțină minim o literă mare, o literă mică, 2 cifre și caracterul punct (.).");
        }
        if (nume && !regexNume.test(nume)) {
            erori.push("Numele trebuie să înceapă cu literă mare și să conțină doar litere.");
        }
        if (prenume && !regexNume.test(prenume)) {
            erori.push("Prenumele trebuie să înceapă cu literă mare și să conțină doar litere.");
        }
        if (email && !regexEmail.test(email)) {
            erori.push("Adresa de e-mail nu are un format valid.");
        }
        if (dataNasterii && new Date(dataNasterii) > new Date()) {
            erori.push("Data nașterii nu poate fi în viitor.");
        }

        if (erori.length > 0) {
            e.preventDefault();
            mesajEroare.innerHTML = erori.join("<br>");
            mesajEroare.style.display = "block";
        } else {
            mesajEroare.style.display = "none";
        }
    });
});

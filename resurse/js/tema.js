// Schimbare temă Light / Dark cu persistare în localStorage (Etapa 6, Punctul 4)
window.addEventListener("DOMContentLoaded", function () {
    const switchTema = document.getElementById("schimba-tema");
    const iconTema = document.getElementById("icon-tema");

    function aplicaTema(esteDark) {
        if (esteDark) {
            document.body.classList.add("dark");
            if (switchTema) switchTema.checked = true;
            if (iconTema) {
                iconTema.classList.remove("fa-sun");
                iconTema.classList.add("fa-moon");
            }
        } else {
            document.body.classList.remove("dark");
            if (switchTema) switchTema.checked = false;
            if (iconTema) {
                iconTema.classList.remove("fa-moon");
                iconTema.classList.add("fa-sun");
            }
        }
    }

    const temaServer = switchTema ? switchTema.dataset.temaServer : "";
    const incarcaServer = switchTema ? switchTema.dataset.incarcaServer === "true" : false;

    if (incarcaServer && (temaServer === "dark" || temaServer === "light")) {
        localStorage.setItem("tema", temaServer);
        aplicaTema(temaServer === "dark");
    } else {
        const temaSalvata = localStorage.getItem("tema");
        aplicaTema(temaSalvata === "dark");
    }

    if (switchTema) {
        switchTema.addEventListener("change", function () {
            const esteDark = switchTema.checked;
            const nouaTema = esteDark ? "dark" : "light";
            localStorage.setItem("tema", nouaTema);
            aplicaTema(esteDark);

            if (switchTema.dataset.logat === "true") {
                fetch("/api/tema", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ tema: nouaTema })
                }).catch(function () {});
            }
        });
    }
});

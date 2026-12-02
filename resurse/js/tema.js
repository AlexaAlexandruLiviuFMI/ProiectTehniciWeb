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

    const temaSalvata = localStorage.getItem("tema");
    aplicaTema(temaSalvata === "dark");

    if (switchTema) {
        switchTema.addEventListener("change", function () {
            const esteDark = switchTema.checked;
            localStorage.setItem("tema", esteDark ? "dark" : "light");
            aplicaTema(esteDark);
        });
    }
});

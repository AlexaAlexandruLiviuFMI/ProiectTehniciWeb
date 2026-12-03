// Gestionare cookie-uri și banner — Dulce de Poveste (Etapa 7, Punctul 2)

function setCookie(nume, val, timpExpirare) {
    const d = new Date();
    d.setTime(d.getTime() + timpExpirare);
    document.cookie = `${nume}=${encodeURIComponent(val)}; expires=${d.toUTCString()}; path=/`;
}

function getCookie(nume) {
    const vectorParametri = document.cookie.split(";");
    for (let param of vectorParametri) {
        param = param.trim();
        if (param.startsWith(nume + "=")) {
            return decodeURIComponent(param.substring(nume.length + 1));
        }
    }
    return null;
}

function deleteCookie(nume) {
    document.cookie = `${nume}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/`;
}

function deleteAllCookies() {
    const vectorParametri = document.cookie.split(";");
    for (let param of vectorParametri) {
        param = param.trim();
        const eqIdx = param.indexOf("=");
        if (eqIdx > -1) {
            const nume = param.substring(0, eqIdx);
            deleteCookie(nume);
        }
    }
}

window.setCookie = setCookie;
window.getCookie = getCookie;
window.deleteCookie = deleteCookie;
window.deleteAllCookies = deleteAllCookies;

window.addEventListener("DOMContentLoaded", function () {
    // 1. Banner acceptare cookie-uri
    const banner = document.getElementById("banner");
    const btnOk = document.getElementById("ok_cookies");
    // 1 săptămână (pentru prezentare se poate schimba în 5000 ms = 5 secunde)
    const timpExpirareBanner = 7 * 24 * 60 * 60 * 1000;

    if (banner) {
        if (getCookie("acceptat_banner")) {
            banner.style.display = "none";
        }
        if (btnOk) {
            btnOk.addEventListener("click", function () {
                setCookie("acceptat_banner", "true", timpExpirareBanner);
                banner.style.display = "none";
            });
        }
    }

    // 2. Al doilea cookie: ultimul produs accesat
    if (window.location.pathname.startsWith("/produs/")) {
        const titluProdus = document.querySelector("#sectiune-produs-unic h2");
        if (titluProdus) {
            setCookie("ultimul_produs", titluProdus.textContent.trim(), 7 * 24 * 60 * 60 * 1000);
        }
    }

    const infoUltimProdus = document.getElementById("info-ultimul-produs");
    if (infoUltimProdus) {
        const ultimul = getCookie("ultimul_produs");
        infoUltimProdus.textContent = ultimul
            ? `Ultimul produs accesat: ${ultimul}`
            : "Ultimul produs accesat: niciunul încă";
    }
});

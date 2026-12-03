let sirAlphaNum = "";
const vIntervale = [
    [48, 57],
    [65, 90],
    [97, 122]
];
for (const interval of vIntervale) {
    for (let i = interval[0]; i <= interval[1]; i++) {
        sirAlphaNum += String.fromCharCode(i);
    }
}

/**
 * Generează un token alfanumeric aleator de lungime n.
 * @param {number} n Lungimea tokenului
 * @returns {string}
 */
function genereazaToken(n) {
    let token = "";
    for (let i = 0; i < n; i++) {
        token += sirAlphaNum[Math.floor(Math.random() * sirAlphaNum.length)];
    }
    return token;
}

module.exports = {
    genereazaToken
};

-- Baza de date pentru Dulce de Poveste (Etapa 6)
-- Rulează în pgAdmin (Query Tool) pe baza de date creată (ex: dulce_de_poveste)

DROP TABLE IF EXISTS prajituri;
DROP TYPE IF EXISTS categ_prajitura;
DROP TYPE IF EXISTS subcateg_prajitura;

-- Maxim 5 valori, fără spații (folosite și ca clase CSS pe <article>)
CREATE TYPE categ_prajitura AS ENUM ('prajituri', 'patiserie', 'torturi', 'candy_bar');
CREATE TYPE subcateg_prajitura AS ENUM ('clasic', 'fara_zahar', 'vegan', 'festiv');

CREATE TABLE IF NOT EXISTS prajituri (
    id SERIAL PRIMARY KEY,
    nume VARCHAR(80) UNIQUE NOT NULL,
    descriere TEXT NOT NULL,
    imagine VARCHAR(300) NOT NULL,
    categorie categ_prajitura NOT NULL DEFAULT 'prajituri',
    subcategorie subcateg_prajitura NOT NULL DEFAULT 'clasic',
    pret NUMERIC(8,2) NOT NULL CHECK (pret >= 0),
    gramaj INT NOT NULL CHECK (gramaj >= 0),
    calorii INT NOT NULL CHECK (calorii >= 0),
    aroma VARCHAR(40) NOT NULL,
    ingrediente TEXT NOT NULL,
    fara_gluten BOOLEAN NOT NULL DEFAULT FALSE,
    data_adaugare DATE NOT NULL DEFAULT CURRENT_DATE
);

INSERT INTO prajituri (nume, descriere, imagine, categorie, subcategorie, pret, gramaj, calorii, aroma, ingrediente, fara_gluten, data_adaugare) VALUES
('Ecler cu vanilie', 'Ecler pufos cu cremă fină de vanilie și glazură de ciocolată albă.', '/resurse/imagini/galerie/ecler-vanilie.png', 'prajituri', 'clasic', 12.00, 90, 290, 'vanilie', 'faina, oua, lapte, unt, vanilie, zahar', FALSE, '2026-10-05'),
('Prăjitură cu ciocolată', 'Blat umed de cacao și cremă intensă de ciocolată belgiană.', '/resurse/imagini/galerie/prajitura-ciocolata.png', 'prajituri', 'clasic', 16.00, 140, 420, 'ciocolata', 'ciocolata, oua, unt, faina, cacao, zahar', FALSE, '2026-10-12'),
('Tartă cu afine', 'Tartă crocantă cu cremă de vanilie și afine proaspete.', '/resurse/imagini/galerie/tarta-afine.png', 'prajituri', 'clasic', 15.00, 120, 310, 'fructe', 'faina, unt, afine, vanilie, lapte, zahar', FALSE, '2026-10-18'),
('Cheesecake cu zmeură', 'Cheesecake cremos la rece cu sos natural de zmeură, fără zahăr adăugat.', '/resurse/imagini/galerie/cheesecake-zmeura.png', 'prajituri', 'fara_zahar', 18.00, 135, 260, 'fructe', 'branza crema, zmeura, eritritol, frisca, unt', TRUE, '2026-10-25'),
('Mousse de ciocolată neagră', 'Mousse aerat din ciocolată neagră 70% și cremă vegetală de cocos.', '/resurse/imagini/galerie/mousse-ciocolata.png', 'prajituri', 'vegan', 19.00, 115, 295, 'ciocolata', 'ciocolata neagra, lapte cocos, cacao, portocala', TRUE, '2026-11-02'),
('Prăjitură cu caramel sărat', 'Straturi fine cu cremă de caramel sărat și nuci crocante.', '/resurse/imagini/galerie/prajitura-caramel.png', 'prajituri', 'clasic', 17.50, 130, 380, 'caramel', 'zahar, unt, frisca, nuci, faina, oua', FALSE, '2026-11-06'),
('Brioșe cu frișcă', 'Brioșe pufoase cu cremă de frișcă naturală și fructe de pădure.', '/resurse/imagini/galerie/briose-frisca.png', 'patiserie', 'clasic', 11.00, 110, 310, 'vanilie', 'faina, oua, lapte, frisca, zahar, fructe', FALSE, '2026-10-08'),
('Clătite cu dulceață', 'Clătite subțiri pregătite pe plită cu dulceață artizanală de căpșuni.', '/resurse/imagini/galerie/clatite.png', 'patiserie', 'clasic', 14.00, 180, 340, 'fructe', 'faina, lapte, oua, capsuni, zahar', FALSE, '2026-10-14'),
('Gogoși glazurate', 'Gogoși pufoase cu glazură colorată și topping crocant.', '/resurse/imagini/galerie/gogosi.png', 'patiserie', 'festiv', 10.50, 95, 330, 'vanilie', 'faina, lapte, unt, zahar, drojdie, glazura', FALSE, '2026-10-22'),
('Fursecuri cu unt', 'Fursecuri fragede cu unt de fermă și extract natural de vanilie.', '/resurse/imagini/galerie/fursecuri-unt.png', 'patiserie', 'fara_zahar', 15.00, 150, 390, 'vanilie', 'faina, unt, eritritol, vanilie, oua', FALSE, '2026-11-10'),
('Tartă cu fructe de sezon', 'Aluat fraged cu cremă fină și fructe proaspete de sezon.', '/resurse/imagini/galerie/tarta-fructe.png', 'patiserie', 'vegan', 16.50, 125, 275, 'fructe', 'faina, ulei cocos, fructe, lapte migdale', FALSE, '2026-11-15'),
('Tort cu scorțișoară', 'Tort aromat cu blat de miere, cremă de mascarpone și scorțișoară.', '/resurse/imagini/galerie/tort-scortisoara.png', 'torturi', 'clasic', 135.00, 1000, 2400, 'caramel', 'faina, oua, miere, mascarpone, scortisoara, unt', FALSE, '2026-10-19'),
('Tort cu fistic', 'Tort artizanal cu mousse de fistic și inserție de zmeură, fără gluten.', '/resurse/imagini/galerie/tort-fistic.png', 'torturi', 'fara_zahar', 165.00, 1100, 2250, 'fistic', 'fistic, migdale, zmeura, frisca, eritritol, oua', TRUE, '2026-11-12'),
('Tort cu trandafiri', 'Tort festiv îmbrăcat în cremă fină cu decor de trandafiri.', '/resurse/imagini/galerie/tort-trandafiri.png', 'torturi', 'festiv', 180.00, 1200, 2700, 'vanilie', 'faina, oua, unt, frisca, vanilie, zahar', FALSE, '2026-11-18'),
('Tort aniversar personalizat', 'Tort la comandă cu blat și cremă la alegere pentru aniversări.', '/resurse/imagini/galerie/masa-torturi.png', 'torturi', 'festiv', 150.00, 1000, 2500, 'ciocolata', 'ciocolata, faina, oua, unt, alune, zahar', FALSE, '2026-11-22'),
('Macarons asortați (set 6)', 'Set de 6 macarons crocanți din făină de migdale cu diverse creme.', '/resurse/imagini/galerie/macarons-colorati.png', 'candy_bar', 'festiv', 26.00, 85, 290, 'fistic', 'migdale, oua, zahar, fistic, zmeura, ciocolata', TRUE, '2026-11-04'),
('Candy bar complet (20 buc)', 'Selecție variată de mini-deserturi pentru evenimente festive.', '/resurse/imagini/galerie/candy-bar.png', 'candy_bar', 'festiv', 95.00, 800, 1950, 'ciocolata', 'ciocolata, vanilie, fructe, migdale, frisca, zahar', FALSE, '2026-11-26'),
('Cutie degustare dimineață', 'Asortiment de mini-prăjituri proaspete din vitrina de dimineață.', '/resurse/imagini/galerie/vitrina-prajituri.png', 'candy_bar', 'clasic', 48.00, 400, 980, 'vanilie', 'faina, unt, lapte, oua, vanilie, fructe', FALSE, '2026-11-29');

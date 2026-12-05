# Dulce de Poveste - Cofetărie Artizanală

Proiect web pentru o cofetărie și patiserie artizanală (**Dulce de Poveste**), care include prezentarea produselor, configurarea comenzilor personalizate de torturi și Candy Bar, precum și informații transparente despre ingrediente și alergeni.

**Autor:** Alexa Alexandru-Liviu (ID, Anul I, Grupa II)

## Tehnologii utilizate

* **Backend:** Node.js, Express 5, EJS, `express-session`, `formidable`, `nodemailer`, `sharp`, `sass`
* **Bază de date:** PostgreSQL (`pg`, modul propriu `AccesBD` Singleton)
* **Frontend:** HTML5 semantic, CSS3 (variabile CSS, Grid, Flexbox, animații, stil printare), SCSS & Bootstrap 5, JavaScript ES6+

## Structura proiectului

```text
ProiectTehniciWeb/
├── index.js                         # Server Express, rute, sesiuni, compilare SCSS, accesări
├── module_proprii/                  # AccesBD, Drepturi, Roluri, Utilizator, parole
├── resurse/
│   ├── css/                         # Fișiere CSS (schema cromatică, layout, design, efecte, print)
│   ├── scss/                        # Fișiere SCSS (custom.scss, nav.scss, galerie-animata.scss)
│   ├── js/                          # Scripturi client (produse.js, cookies.js, tema.js, inregistrare.js)
│   ├── json/                        # Configurări JSON (erori.json, galerie.json)
│   ├── sql/                         # Scripturi SQL (dulce_de_poveste.sql, utilizatori.sql)
│   ├── imagini/                     # Imagini statice, galerie (mic/mediu), SVG-uri erori, avatar default
│   ├── video/ & audio/ & documente/ # Resurse multimedia și meniu PDF
│   └── ico/                         # Favicon-uri multi-platformă
├── views/
│   ├── fragmente/                   # head.ejs, header.ejs, footer.ejs, galerie-statica.ejs, galerie-animata.ejs
│   └── pagini/                      # index, produse, produs, despre, galerie, inregistrare, profil,
│                                    # utilizatori, administrare, stergere-cont, termeni, confidentialitate, eroare
└── README.md
```

## Funcționalități implementate (Etapele 0 - 8)

* **Etapele 0 - 3:** Arhitectură informațională, HTML5 semantic, schemă cromatică cu variabile CSS, layout responsive (`grid-template-areas`), meniu SASS multi-nivel și stil de printare.
* **Etapele 4 - 5:** Server Node.js + Express + EJS, pagini de eroare configurate din `erori.json` (400, 403, 404, 405, 414), compilare automată SCSS cu backup, galerie statică dependentă de oră și galerie animată.
* **Etapele 6 - 7:** Bază de date PostgreSQL pentru produse (`prajituri`), pagini `/produse` și `/produs/:id`, filtrare/sortare/calculare JS, temă light/dark, banner cookie-uri și module OOP (`AccesBD`, `Drepturi`, `Roluri`, `Utilizator`).
* **Etapa 8:** Înregistrare cu validări client/server și confirmare e-mail cu token, login/logout în header, opțiune font mărit (`problema_vedere`), profil editabil (`/profil`), panouri admin (`/utilizatori` cu `fetch` ștergere poză, `/administrare` CRUD produse), pagini `/termeni` și `/confidentialitate`, listă utilizatori online (`< 5.5` min) cu curățare orară și ștergere cont (`/stergere-cont`).

## Harta site-ului și arhitectura informației (Etapa 0)

| Pagină | Subsecțiuni / Informații | Legături |
| --- | --- | --- |
| **Acasă** (`index.html`) | Hero banner, produse recomandate, scurtă prezentare, recenzii | CTA către Meniu și Comenzi; linkuri din carduri |
| **Meniu / Produse** (`produse.html`) | Categorii, carduri produs (poză, gramaj, preț, alergeni) | Link rapid către Comenzi & Evenimente |
| **Comenzi & Evenimente** (`comenzi.html`) | Pași comandă, formular tort personalizat, pachete Candy Bar, livrare | Trimitere către Contact pentru detalii |
| **Despre noi** (`despre.html`) | Povestea brandului, valori, galerie foto laborator | Linkuri către Meniu și Comenzi |
| **Contact** (`contact.html`) | Formular contact, adresă, program, telefon, hartă, social media | Accesibil din navbar și footer pe toate paginile |

### Categorii și subcategorii

* **Produse:** Prăjituri individuale (eclere, tarte, mousse, cheesecake), Torturi (clasice, aniversare, nuntă/botez), Patiserie & fursecuri (macarons, biscuiți), Variante speciale (fără zahăr, fără gluten, vegane)
* **Servicii:** Comenzi personalizate, Candy Bar evenimente, Livrare / Ridicare
* **Informații:** Ingrediente & alergeni, Despre noi, Program & Contact

## Paleta de culori și variabile CSS (Etapa 1)

Generată cu ajutorul [Adobe Color Wheel](https://color.adobe.com/create/color-wheel), având `#93432C` drept culoare principală (în mijlocul roții). Toate cele 5 culori sunt declarate ca variabile CSS în `body` în `schema-cromatica.css` și folosite exclusiv prin `var(--...)`.

| Cod HEX | Rol & Variabilă CSS (`body`) | Psihologia culorilor & legătura cu tema |
| --- | --- | --- |
| `#93432C` | Text principal & CTA (`--culoare-text`) | Teracotă / cacao: căldură, tradiție artizanală, contrast ridicat |
| `#2C9094` | Border-uri & accente (`--culoare-border`) | Teal / turcoaz: echilibrează caldul, aduce claritate vizuală |
| `#2C9452` | Highlight & stare activă (`--culoare-highlight`) | Verde / fistic: prospețime, ingrediente naturale, etichete „Nou” |
| `#FFD7CC` | Fundal cald carduri (`--bg-card`) | Piersică / cremă pal: atmosferă primitoare, apetisantă |
| `#CCFDFF` | Fundal general pagină (`--bg-pagina`) | Bleu-gheață pal: aerisit, lasă pozele prăjiturilor în prim-plan |

### Cuvinte cheie

* **La nivel de site:** cofetărie artizanală, prăjituri de casă, torturi personalizate, candy bar, ingrediente naturale
* **Acasă:** prăjituri proaspete, noutăți
* **Meniu:** eclere, cheesecake, macarons, fără zahăr, alergeni
* **Comenzi:** tort personalizat, livrare prăjituri
* **Despre noi:** laborator cofetărie, rețete artizanale
* **Contact:** adresă, program, telefon comenzi

### Analiza site-urilor similare (Pro & Contra)

* **Ana Pan** (`https://www.anapan.ro`) - *Pro:* Categorii clare, gramaj/alergeni vizibili. *Contra:* Pagină principală aglomerată, încărcare lentă pe mobil.
* **Cofetăria Nedelya** (`http://nedelya.ro/`) - *Pro:* Design curat, prezentare clară a torturilor și prețurilor. *Contra:* Filtre de căutare limitate, detalii despre alergeni mai puțin vizibile.
* **Cofetăria Armand** (`https://www.cofetariaarmand.ro`) - *Pro:* Formular comandă rapid, delimitare clară. *Contra:* Design ușor învechit, poze cu dimensiuni neuniforme.
* **Cofetăria Alice** (`https://www.cofetariaalice.ro`) - *Pro:* Încărcare rapidă, info clare ridicare/livrare. *Contra:* Lipsă filtre alergeni, ierarhie text slabă.
* **Mara Mura** (`https://www.maramura.ro`) - *Pro:* Identitate modernă, descrieri apetisante. *Contra:* Navigare mai greoaie, alergeni mai puțin vizibili.


## Surse și atribuiri (Imagini & Asset-uri)

Toate fotografiile din site provin de pe **Wikimedia Commons** (licențe libere `CC0` / `CC BY-SA`), iar restul resurselor folosesc licențe open-source:

### Imagini principale & hartă (`resurse/imagini/`)
| Fișier | Autor | Licență | Sursă |
| --- | --- | --- | --- |
| `prajituri-mare.jpg` / `mediu` / `mic` | Greenville Daily Photo | CC0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File%3AThe_Bakery_off_Augusta.jpg) |
| `cofetarie-harta.jpg` | Andy Li | CC0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File%3ABakery_products_on_the_counter_of_Jacob's_Bakery_%2B_Cafe_2024-04-15.jpg) |

### Imagini galerie (`resurse/imagini/galerie/`, metadate și în `resurse/json/galerie.json`)
| Fișier | Autor | Licență | Sursă |
| --- | --- | --- | --- |
| `briose-frisca.png` | Noah Wulf | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File%3AChocolate_Cupcake_with_Purple_frosting.jpg) |
| `clatite.png` | JIP | CC BY-SA 3.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File%3APancakes_in_Lapland.jpg) |
| `gogosi.png` | Unknown author | CC0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File%3AGlazed_doughnut_(1387303).jpg) |
| `ecler-vanilie.png` | Svetlov Artem | CC0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File%3A%D0%AD%D0%BA%D0%BB%D0%B5%D1%80_%D0%B2_%D0%9C%D0%BE%D1%81%D0%BA%D0%B2%D0%B5%2C_%D0%B4%D0%BE%D1%80%D0%BE%D0%B3%D0%BE%D0%B9.jpg) |
| `fursecuri-unt.png` | sdnet01 | CC0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File%3ADanish-butter-cookies-1032894.jpg) |
| `vitrina-prajituri.png` | Tirithel | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File%3ADulces_de_Utrera.jpg) |
| `prajitura-ciocolata.png` | ConsciousBurning | CC0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File%3AVegan_chocolate_cake_with_sliced_strawberries.jpg) |
| `tarta-afine.png` | Andy Li | CC0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File%3ABlueberry_tart_-_ease_2025-08-29.jpg) |
| `tort-scortisoara.png` | Melissa Doroquez | CC BY-SA 2.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File%3AWalnut_cinnamon_coffee_cake.jpg) |
| `macarons-colorati.png` | Shisma | CC0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File%3AFrench_macaroons.jpg) |
| `tarta-fructe.png` | Sarransh Agrawal | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File%3AFruit_and_mango_Mousse_tart.jpg) |
| `tort-fistic.png` | Andy Li | CC0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File%3APistachio%2C_Raspberry%2C_%26_Almond_Cake_-_Garden_Caf%C3%A9_Brighton_2025-09-04.jpg) |
| `tort-trandafiri.png` | Alicia Zinn (Pexels) | CC0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File%3AFondant_Cake_decorated_with_flowers.jpg) |
| `masa-torturi.png` | Shixart1985 | CC BY 2.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File%3AFocus_on_bundt_cake_on_the_table_with_guests.jpg) |
| `candy-bar.png` | terri_bateman | CC0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File%3A-365_carnival_treats_(27665571746).jpg) |
| `cheesecake-zmeura.png` | Gerda Arendt | CC0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File%3ACheesecake%2C_Steckenroth.jpg) |
| `mousse-ciocolata.png` | Gerda Arendt | CC0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File%3ADessert_with_mandarines_and_white_chocolate_mousse%2C_Hannover.jpg) |
| `prajitura-caramel.png` | Andy Li | CC0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File%3ASea_Salt_Caramel%2C_Banana_%26_Pecan_Cake_-_GAIL's_2025-06-11.jpg) |

### Alte resurse & asset-uri
* **Fonturi:** `Nunito` și `Playfair Display` - [Google Fonts](https://fonts.google.com/) (SIL Open Font License)
* **Iconuri:** [Font Awesome Free 6.3.0](https://fontawesome.com/) (CC BY 4.0 / SIL OFL / MIT)
* **Framework CSS/JS:** [Bootstrap 5](https://getbootstrap.com/) (MIT License)
* **Videoclipuri YouTube (`<iframe>` în `index.ejs`):**
  * `https://www.youtube.com/watch?v=S9ymflw3Ik4` (*Macarons la tine acasă*)
  * `https://www.youtube.com/watch?v=29FF2djli8A` (*Macarons pentru oricine*)
  * `https://www.youtube.com/watch?v=q6UqhPxqCGA` (*Macaron 101*)
* **Video & Audio locale (`Chocolate.mp4`/`.ogv`, `music-1Mp3.mp3`/`.ogg`):** fișiere preluate din materialele de exemplu ale cursului Tehnici Web (`curs 4`)
* **SVG-uri proprii (`erori/*.svg`, `border-galerie.svg`, `default-user.svg`):** create local pentru proiect

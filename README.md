# Dulce de Poveste — Cofetărie Artizanală

Proiect web pentru o cofetărie și patiserie artizanală (**Dulce de Poveste**), care include prezentarea produselor, configurarea comenzilor personalizate de torturi și Candy Bar, precum și informații transparente despre ingrediente și alergeni.

**Autor:** Alexa Alexandru-Liviu (ID, Anul I, Grupa II)

## Tehnologii utilizate

* **HTML5** — Structură semantică pe 5 pagini interconectate
* **CSS3** — Proprietăți personalizate (variabile CSS) definite pe `body` și referite exclusiv prin `var(--...)`

## Structura proiectului

```text
dulce-de-poveste/
├── index.html             # Acasă (Hero, produse recomandate, recenzii)
├── produse.html           # Meniu / Produse (categorii, prețuri, gramaj, alergeni)
├── comenzi.html           # Comenzi & Evenimente (torturi personalizate, Candy Bar)
├── despre.html            # Despre noi (povestea brandului, galerie laborator)
├── contact.html           # Contact (formular, adresă, program, hartă)
├── resurse/
│   └── css/
│       └── schema-cromatica.css   # Stiluri și variabile cromatice definite pe <body>
└── README.md
```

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

* **Ana Pan** (`https://www.anapan.ro`) — *Pro:* Categorii clare, gramaj/alergeni vizibili. *Contra:* Pagină principală aglomerată, încărcare lentă pe mobil.
* **Cofetăria Nedelya** (`http://nedelya.ro/`) — *Pro:* Design curat, prezentare clară a torturilor și prețurilor. *Contra:* Filtre de căutare limitate, detalii despre alergeni mai puțin vizibile.
* **Cofetăria Armand** (`https://www.cofetariaarmand.ro`) — *Pro:* Formular comandă rapid, delimitare clară. *Contra:* Design ușor învechit, poze cu dimensiuni neuniforme.
* **Cofetăria Alice** (`https://www.cofetariaalice.ro`) — *Pro:* Încărcare rapidă, info clare ridicare/livrare. *Contra:* Lipsă filtre alergeni, ierarhie text slabă.
* **Mara Mura** (`https://www.maramura.ro`) — *Pro:* Identitate modernă, descrieri apetisante. *Contra:* Navigare mai greoaie, alergeni mai puțin vizibili.
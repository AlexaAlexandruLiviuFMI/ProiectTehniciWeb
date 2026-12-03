-- Tabele pentru sistemul de utilizatori și accesări online (Etapa 8)
-- Rulează în pgAdmin (Query Tool) pe baza de date dulce_de_povest

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'roluri') THEN
        CREATE TYPE roluri AS ENUM ('admin', 'moderator', 'comun');
    END IF;
END$$;

CREATE TABLE IF NOT EXISTS utilizatori (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    nume VARCHAR(100) NOT NULL,
    prenume VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL,
    parola VARCHAR(256) NOT NULL,
    data_nasterii DATE,
    data_inregistrare TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    culoare_chat VARCHAR(50) NOT NULL DEFAULT 'black',
    rol roluri NOT NULL DEFAULT 'comun',
    problema_vedere BOOLEAN NOT NULL DEFAULT FALSE,
    fotografie VARCHAR(300),
    cod VARCHAR(200),
    confirmat_mail BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS accesari (
    id SERIAL PRIMARY KEY,
    ip VARCHAR(100),
    user_id INT REFERENCES utilizatori(id) ON DELETE CASCADE,
    pagina VARCHAR(300),
    data_accesare TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO dulce_user;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO dulce_user;

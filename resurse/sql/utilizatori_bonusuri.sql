-- Coloane suplimentare pentru bonusurile din Etapa 8
-- Se aplică automat și la pornirea serverului în index.js

ALTER TABLE utilizatori
    ADD COLUMN IF NOT EXISTS salt VARCHAR(64),
    ADD COLUMN IF NOT EXISTS tema VARCHAR(20) NOT NULL DEFAULT 'light',
    ADD COLUMN IF NOT EXISTS ultima_logare TIMESTAMP,
    ADD COLUMN IF NOT EXISTS ramai_logat BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS ip_salvat VARCHAR(100),
    ADD COLUMN IF NOT EXISTS notificat_stergere BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS incercari_gresite INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS prima_incercare_gresita TIMESTAMP,
    ADD COLUMN IF NOT EXISTS blocat_pana TIMESTAMP,
    ADD COLUMN IF NOT EXISTS reset_token VARCHAR(120),
    ADD COLUMN IF NOT EXISTS reset_expira TIMESTAMP;

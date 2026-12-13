-- Vérifier si la clé primaire est correctement définie
ALTER TABLE stages DROP PRIMARY KEY;
ALTER TABLE stages ADD PRIMARY KEY (id);

-- Vérifier si la contrainte UNIQUE est correctement définie pour etudiant_id
ALTER TABLE stages ADD UNIQUE INDEX idx_etudiant_id (etudiant_id);

-- Ajouter les colonnes de contact si elles n'existent pas
ALTER TABLE stages 
ADD COLUMN IF NOT EXISTS contact_nom VARCHAR(255) DEFAULT NULL,
ADD COLUMN IF NOT EXISTS contact_email VARCHAR(255) DEFAULT NULL,
ADD COLUMN IF NOT EXISTS contact_telephone VARCHAR(20) DEFAULT NULL; 
-- Création de la table stages
CREATE TABLE IF NOT EXISTS stages (
    id INT PRIMARY KEY AUTO_INCREMENT,
    etudiant_id INT NOT NULL,
    superviseur_id INT NULL,
    titre VARCHAR(255) NOT NULL,
    entreprise VARCHAR(255) NOT NULL,
    superviseur_externe VARCHAR(255) NOT NULL,
    date_debut DATE NOT NULL,
    date_fin DATE NOT NULL,
    description TEXT,
    contact_nom VARCHAR(255) DEFAULT NULL,
    contact_email VARCHAR(255) DEFAULT NULL,
    contact_telephone VARCHAR(20) DEFAULT NULL,
    statut ENUM('en_attente_admin', 'en_attente_enseignant', 'valide', 'refuse') DEFAULT 'en_attente_admin',
    date_creation TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    date_validation_admin TIMESTAMP NULL,
    date_validation_enseignant TIMESTAMP NULL,
    commentaire_admin TEXT NULL,
    commentaire_enseignant TEXT NULL,
    FOREIGN KEY (etudiant_id) REFERENCES etudiants(id),
    FOREIGN KEY (superviseur_id) REFERENCES enseignants(id),
    UNIQUE KEY unique_etudiant (etudiant_id)
); 
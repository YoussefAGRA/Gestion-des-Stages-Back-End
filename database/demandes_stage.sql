CREATE TABLE IF NOT EXISTS demandes_stage (
    id INT PRIMARY KEY AUTO_INCREMENT,
    etudiant_id INT NOT NULL,
    enseignant_id INT,
    titre VARCHAR(255) NOT NULL,
    entreprise VARCHAR(255) NOT NULL,
    superviseur_externe VARCHAR(255) NOT NULL,
    date_debut DATE NOT NULL,
    date_fin DATE NOT NULL,
    description TEXT NOT NULL,
    contact_nom VARCHAR(255) NOT NULL,
    contact_email VARCHAR(255) NOT NULL,
    contact_telephone VARCHAR(20) NOT NULL,
    statut ENUM('en_attente', 'assignée', 'acceptée', 'refusée') NOT NULL DEFAULT 'en_attente',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (etudiant_id) REFERENCES etudiants(id),
    FOREIGN KEY (enseignant_id) REFERENCES enseignants(id)
); 
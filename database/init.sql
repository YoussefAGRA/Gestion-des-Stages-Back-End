-- Table des départements
CREATE TABLE IF NOT EXISTS departements (
    id INT PRIMARY KEY AUTO_INCREMENT,
    nom VARCHAR(100) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Table des filières
CREATE TABLE IF NOT EXISTS filieres (
    id INT PRIMARY KEY AUTO_INCREMENT,
    nom VARCHAR(255) NOT NULL UNIQUE,
    code VARCHAR(10) NOT NULL UNIQUE,
    departement_id INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (departement_id) REFERENCES departements(id)
);

-- Table des utilisateurs (table principale)
CREATE TABLE IF NOT EXISTS users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    user_type ENUM('etudiant', 'enseignant', 'admin') NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Table spécifique pour les étudiants
CREATE TABLE IF NOT EXISTS etudiants (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL UNIQUE,
    cin VARCHAR(20) NOT NULL UNIQUE,
    code_massar VARCHAR(50) NOT NULL UNIQUE,
    filiere_id INT NOT NULL,
    annee INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (filiere_id) REFERENCES filieres(id)
);

-- Table spécifique pour les enseignants
CREATE TABLE IF NOT EXISTS enseignants (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL UNIQUE,
    departement_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (departement_id) REFERENCES departements(id)
);

-- Insertion des départements
INSERT INTO departements (nom) VALUES
('Informatique'),
('Economique');

-- Insertion des filières
INSERT INTO filieres (nom, code, departement_id) VALUES
('Réseaux et Télécommunication', 'RT', 1),
('Marketing et Gestion des Projets Digitaux Innovants', 'MGPDI', 2),
('Management Logistique et Transport', 'MLT', 2),
('Finance, Banque et Transformation Digitale', 'FBTD', 2),
('Ingénierie Logiciel et Cybersécurity', 'ILCS', 1),
('Génie civil – Construction Durable', 'GCCD', 1),
('Informatique Décisionnelle et Sciences des Données', 'IDSD', 1),
('Génie de l\'Eau et de l\'Environnement', 'GEE', 1),
('Génie industriel 4.0 et Techniques Avancées de la Maintenance', 'GITAM', 1),
('Web Marketing', 'WM', 2),
('Développement d\'Applications Web & Mobile', 'DAWM', 1),
('Intelligence Artificielle et Ingénierie des Données', 'IAID', 1);

-- Création d'un compte administrateur par défaut
INSERT INTO users (email, password, first_name, last_name, user_type) VALUES
('admin@stagehub.ma', '$2b$10$XKXz0Ks4OqZqYKhYXBKQO.J4Yx5uFvq5Q5Q5Q5Q5Q5Q5Q5Q5Q5', 'Admin', 'System', 'admin'); 
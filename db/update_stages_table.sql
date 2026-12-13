-- Ajouter les colonnes de contact à la table stages
ALTER TABLE stages 
ADD COLUMN contact_nom VARCHAR(255) DEFAULT NULL,
ADD COLUMN contact_email VARCHAR(255) DEFAULT NULL,
ADD COLUMN contact_telephone VARCHAR(20) DEFAULT NULL; 
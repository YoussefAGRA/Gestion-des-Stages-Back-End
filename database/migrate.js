const mysql = require('mysql2/promise');
const fs = require('fs').promises;
const path = require('path');
require('dotenv').config();

async function dropTables(connection) {
    try {
        // Désactiver temporairement les contraintes de clé étrangère
        await connection.query('SET FOREIGN_KEY_CHECKS = 0');

        // Supprimer les tables dans l'ordre inverse de leur création
        await connection.query('DROP TABLE IF EXISTS etudiants');
        await connection.query('DROP TABLE IF EXISTS enseignants');
        await connection.query('DROP TABLE IF EXISTS users');
        await connection.query('DROP TABLE IF EXISTS filieres');
        await connection.query('DROP TABLE IF EXISTS departements');

        // Réactiver les contraintes de clé étrangère
        await connection.query('SET FOREIGN_KEY_CHECKS = 1');

        console.log('📦 Tables supprimées avec succès');
    } catch (error) {
        console.error('❌ Erreur lors de la suppression des tables:', error);
        throw error;
    }
}

async function initializeDatabase() {
    let connection;
    try {
        // Première connexion sans sélectionner de base de données
        connection = await mysql.createConnection({
            host: process.env.DB_HOST || 'localhost',
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || '',
            multipleStatements: true
        });

        console.log('📡 Connecté au serveur MySQL');

        // Créer la base de données si elle n'existe pas
        await connection.query('CREATE DATABASE IF NOT EXISTS stagehub CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
        await connection.query('USE stagehub');

        // Supprimer les tables existantes
        await dropTables(connection);

        // Lire le fichier SQL
        const sqlFile = await fs.readFile(path.join(__dirname, 'init.sql'), 'utf8');
        
        // Exécuter les requêtes SQL
        await connection.query(sqlFile);
        
        // Créer la table etudiants
        await connection.query(`
            CREATE TABLE IF NOT EXISTS etudiants (
                id INT PRIMARY KEY AUTO_INCREMENT,
                user_id INT NOT NULL,
                cin VARCHAR(20) NOT NULL,
                code_massar VARCHAR(50) NOT NULL,
                filiere_id INT NOT NULL,
                annee INT NOT NULL,
                telephone VARCHAR(20) DEFAULT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id),
                FOREIGN KEY (filiere_id) REFERENCES filieres(id)
            )
        `);
        
        console.log('✅ Base de données initialisée avec succès !');
        
    } catch (error) {
        console.error('❌ Erreur lors de l\'initialisation de la base de données:', error);
        throw error;
    } finally {
        if (connection) {
            await connection.end();
            console.log('📡 Connexion à la base de données fermée');
        }
    }
}

// Exécuter la fonction
initializeDatabase()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error('Erreur fatale:', error);
        process.exit(1);
    }); 
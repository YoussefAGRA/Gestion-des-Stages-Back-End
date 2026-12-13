const mysql = require('mysql');
require('dotenv').config();

// Le mot de passe n'est jamais affiché : on indique seulement s'il est défini.
console.log('Configuration de la base de données:', {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD ? '(défini)' : '(vide)',
    database: process.env.DB_NAME || 'stagehub',
    charset: 'utf8mb4'
});

const db = mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'stagehub',
    charset: 'utf8mb4'
});

// Gérer la reconnexion
function handleDisconnect() {
    db.connect(function(err) {
        if(err) {
            console.error('Erreur lors de la connexion à la base de données:', err);
            console.error('Code erreur:', err.code);
            console.error('Message erreur:', err.sqlMessage);
            setTimeout(handleDisconnect, 2000);
        } else {
            console.log('✅ Connecté à la base de données MySQL');
            
            // Vérifier les tables existantes
            db.query('SHOW TABLES', (err, results) => {
                if (err) {
                    console.error('Erreur lors de la vérification des tables:', err);
                } else {
                    console.log('Tables dans la base de données:', results);
                }
            });
        }
    });

    db.on('error', function(err) {
        console.error('Erreur de base de données:', err);
        if(err.code === 'PROTOCOL_CONNECTION_LOST') {
            console.log('Connexion perdue, tentative de reconnexion...');
            handleDisconnect();
        } else {
            throw err;
        }
    });
}

handleDisconnect();

module.exports = db;

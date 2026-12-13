const bcrypt = require('bcrypt');
const db = require('../db');

async function createAdmin() {
    // Compte de démonstration : il n'est jamais créé ni réinitialisé en production.
    if (process.env.NODE_ENV === 'production') {
        console.log('ℹ️ Production : le compte administrateur de démonstration n\'est pas créé.');
        return;
    }

    try {
        const email = 'admin@stagehub.ma';
        const password = 'admin123';
        const hashedPassword = await bcrypt.hash(password, 10);

        // Vérifier si l'admin existe déjà
        db.query('SELECT id FROM users WHERE email = ?', [email], async (err, results) => {
            if (err) {
                console.error('Erreur lors de la vérification de l\'admin:', err);
                return;
            }

            if (results.length > 0) {
                // Mettre à jour le mot de passe de l'admin existant
                db.query(
                    'UPDATE users SET password = ? WHERE email = ?',
                    [hashedPassword, email],
                    (err) => {
                        if (err) {
                            console.error('Erreur lors de la mise à jour du mot de passe:', err);
                        } else {
                            console.log('✅ Mot de passe administrateur mis à jour avec succès');
                        }
                    }
                );
            } else {
                // Créer un nouvel admin
                db.query(
                    'INSERT INTO users (email, password, first_name, last_name, user_type) VALUES (?, ?, ?, ?, ?)',
                    [email, hashedPassword, 'Admin', 'System', 'admin'],
                    (err) => {
                        if (err) {
                            console.error('Erreur lors de la création de l\'admin:', err);
                        } else {
                            console.log('✅ Compte administrateur créé avec succès');
                        }
                    }
                );
            }
        });
    } catch (error) {
        console.error('Erreur lors de la création de l\'admin:', error);
    }
}

module.exports = createAdmin; 
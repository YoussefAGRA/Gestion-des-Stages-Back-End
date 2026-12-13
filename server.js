require('dotenv').config();

// Sans JWT_SECRET, les jetons ne peuvent pas être signés de façon sûre : le serveur refuse de démarrer.
if (!process.env.JWT_SECRET) {
    console.error('❌ JWT_SECRET manquant : définissez-le dans le fichier .env (voir .env.example). Le serveur ne démarre pas sans lui.');
    process.exit(1);
}

    const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const db = require('./db');
const { authenticateToken } = require('./middleware/auth');
const demandesEncadrementRoutes = require('./routes/demandesEncadrement');
const notificationsRoutes = require('./routes/notifications');
const adminRoutes = require('./routes/admin');
const stageRoutes = require('./routes/stageRoutes');
const createAdmin = require('./database/createAdmin');

    const app = express();

    // Configuration CORS
    app.use(cors({
        origin: ['http://localhost:3000', 'http://localhost:5173'],
        credentials: true
    }));

    // Middleware pour parser le JSON
    app.use(bodyParser.json());
    app.use(bodyParser.urlencoded({ extended: true }));

    // Configuration de multer pour le stockage des fichiers
    const storage = multer.diskStorage({
        destination: function (req, file, cb) {
            cb(null, 'uploads/');
        },
        filename: function (req, file, cb) {
            cb(null, Date.now() + '-' + file.originalname);
        }
    });

    const upload = multer({ storage: storage });

    // Exemple : Endpoint pour récupérer des utilisateurs
    app.get('/users', (req, res) => {
        const sql = 'SELECT * FROM users';
        db.query(sql, (err, result) => {
            if (err) {
                return res.status(500).send(err);
            }
            res.json(result);
        });
    });

    // Route pour récupérer les filières
    app.get('/api/filieres', (req, res) => {
        console.log('Requête reçue pour /api/filieres');
        const query = 'SELECT * FROM filieres';
        db.query(query, (err, results) => {
            if (err) {
                console.error('Erreur lors de la récupération des filières:', err);
                return res.status(500).json({ 
                    success: false, 
                    message: 'Erreur lors de la récupération des filières',
                    error: err.message
                });
            }
            console.log('Filières récupérées:', results);
            res.json(results);
        });
    });

    // Route pour récupérer les départements
    app.get('/api/departements', (req, res) => {
        console.log('Requête reçue pour /api/departements');
        const query = 'SELECT * FROM departements';
        db.query(query, (err, results) => {
            if (err) {
                console.error('Erreur lors de la récupération des départements:', err);
                return res.status(500).json({ 
                    success: false, 
                    message: 'Erreur lors de la récupération des départements',
                    error: err.message
                });
            }
            console.log('Départements récupérés:', results);
            res.json(results);
        });
    });

    // Route d'inscription
    app.post('/api/auth/register', async (req, res) => {
        try {
            const {
                first_name,
                last_name,
                email,
                password,
                user_type,
                cin,
                code_massar,
                filiere_id,
                annee,
                departement_id
            } = req.body;

            // Vérifier si l'email existe déjà
            db.query('SELECT id FROM users WHERE email = ?', [email], async (err, users) => {
                if (err) {
                    console.error('Erreur lors de la vérification de l\'email:', err);
                    return res.status(500).json({
                        success: false,
                        message: 'Erreur lors de l\'inscription'
                    });
                }

                if (users.length > 0) {
                    return res.status(400).json({
                        success: false,
                        message: 'Cet email est déjà utilisé'
                    });
                }

                try {
                    // Hasher le mot de passe
                    const hashedPassword = await bcrypt.hash(password, 10);

                    // Insérer l'utilisateur
                    db.query(
                        'INSERT INTO users (first_name, last_name, email, password, user_type) VALUES (?, ?, ?, ?, ?)',
                        [first_name, last_name, email, hashedPassword, user_type],
                        async (err, result) => {
                            if (err) {
                                console.error('Erreur lors de l\'insertion de l\'utilisateur:', err);
                                return res.status(500).json({
                                    success: false,
                                    message: 'Erreur lors de l\'inscription'
                                });
                            }

                            const userId = result.insertId;

                            try {
                                // Insérer les informations spécifiques selon le type d'utilisateur
                                if (user_type === 'etudiant') {
                                    await new Promise((resolve, reject) => {
                                        db.query(
                                            'INSERT INTO etudiants (user_id, cin, code_massar, filiere_id, annee) VALUES (?, ?, ?, ?, ?)',
                                            [userId, cin, code_massar, filiere_id, annee],
                                            (err) => {
                                                if (err) reject(err);
                                                else resolve();
                                            }
                                        );
                                    });
                                } else if (user_type === 'enseignant') {
                                    await new Promise((resolve, reject) => {
                                        db.query(
                                            'INSERT INTO enseignants (user_id, departement_id) VALUES (?, ?)',
                                            [userId, departement_id],
                                            (err) => {
                                                if (err) reject(err);
                                                else resolve();
                                            }
                                        );
                                    });
                                }

                                // Générer le token JWT
                                const token = jwt.sign(
                                    { userId, user_type },
                                    process.env.JWT_SECRET,
                                    { expiresIn: '24h' }
                                );

                                res.status(201).json({
                                    success: true,
                                    message: 'Inscription réussie',
                                    token,
                                    user: {
                                        id: userId,
                                        first_name,
                                        last_name,
                                        email,
                                        user_type
                                    }
                                });
                            } catch (error) {
                                console.error('Erreur lors de l\'insertion des données spécifiques:', error);
                                // En cas d'erreur, supprimer l'utilisateur créé
                                db.query('DELETE FROM users WHERE id = ?', [userId]);
                                res.status(500).json({
                                    success: false,
                                    message: 'Erreur lors de l\'inscription'
                                });
                            }
                        }
                    );
                } catch (error) {
                    console.error('Erreur lors du hachage du mot de passe:', error);
                    res.status(500).json({
                        success: false,
                        message: 'Erreur lors de l\'inscription'
                    });
                }
            });
        } catch (error) {
            console.error('Erreur lors de l\'inscription:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur lors de l\'inscription'
            });
        }
    });

    // Route de connexion
    app.post('/api/auth/login', async (req, res) => {
        try {
            const { email, password, userType } = req.body;

            // Vérifier si l'utilisateur existe
            db.query(
                'SELECT u.*, e.id as etudiant_id, ens.id as enseignant_id FROM users u LEFT JOIN etudiants e ON u.id = e.user_id LEFT JOIN enseignants ens ON u.id = ens.user_id WHERE u.email = ? AND u.user_type = ?',
                [email, userType],
                async (err, results) => {
                    if (err) {
                        console.error('Erreur lors de la vérification de l\'utilisateur:', err);
                        return res.status(500).json({
                            success: false,
                            message: 'Erreur lors de la connexion'
                        });
                    }

                    if (results.length === 0) {
                        return res.status(401).json({
                            success: false,
                            message: 'Email ou mot de passe incorrect'
                        });
                    }

                    const user = results[0];

                    // Vérifier le mot de passe
                    const validPassword = await bcrypt.compare(password, user.password);
                    if (!validPassword) {
                        return res.status(401).json({
                            success: false,
                            message: 'Email ou mot de passe incorrect'
                        });
                    }

                    // Générer le token JWT
                    const token = jwt.sign(
                        { 
                            userId: user.id,
                            user_type: user.user_type,
                            etudiant_id: user.etudiant_id,
                            enseignant_id: user.enseignant_id
                        },
                        process.env.JWT_SECRET,
                        { expiresIn: '24h' }
                    );

                    // Renvoyer la réponse
                    res.json({
                        success: true,
                        token,
                        user: {
                            id: user.id,
                            email: user.email,
                            first_name: user.first_name,
                            last_name: user.last_name,
                            user_type: user.user_type
                        }
                    });
                }
            );
        } catch (error) {
            console.error('Erreur lors de la connexion:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur lors de la connexion'
            });
        }
    });


    // Récupérer les informations du stage d'un étudiant
    app.get('/api/student/stage/:userId', authenticateToken, (req, res) => {
        const userId = req.params.userId;
        const query = `
            SELECT 
                s.*,
                e.first_name as superviseur_prenom,
                e.last_name as superviseur_nom,
                d.submitted_count,
                d.total_documents,
                t.tasks_in_progress,
                m.unread_messages
            FROM stages s
            LEFT JOIN enseignants ens ON s.superviseur_id = ens.id
            LEFT JOIN users e ON ens.user_id = e.id
            LEFT JOIN (
                SELECT etudiant_id,
                    COUNT(CASE WHEN status = 'submitted' THEN 1 END) as submitted_count,
                    COUNT(*) as total_documents
                FROM documents
                GROUP BY etudiant_id
            ) d ON s.etudiant_id = d.etudiant_id
            LEFT JOIN (
                SELECT etudiant_id,
                    COUNT(*) as tasks_in_progress
                FROM tasks
                WHERE status = 'in_progress'
                GROUP BY etudiant_id
            ) t ON s.etudiant_id = t.etudiant_id
            LEFT JOIN (
                SELECT recipient_id,
                    COUNT(*) as unread_messages
                FROM messages
                WHERE read_status = 'unread'
                GROUP BY recipient_id
            ) m ON s.etudiant_id = m.recipient_id
            WHERE s.etudiant_id = (SELECT id FROM etudiants WHERE user_id = ?)
        `;
        
        db.query(query, [userId], (err, results) => {
            if (err) {
                console.error('Erreur lors de la récupération des informations du stage:', err);
                return res.status(500).json({ 
                    success: false, 
                    message: 'Erreur lors de la récupération des informations du stage' 
                });
            }
            res.json(results[0] || null);
        });
    });

    // Soumettre ou mettre à jour les informations du stage
    app.post('/api/student/stage', authenticateToken, (req, res) => {
        console.log('Requête reçue pour ajouter un stage:', req.body);
        console.log('Utilisateur authentifié:', req.user);
        
        const { 
            titre, 
            entreprise, 
            superviseur_externe, 
            date_debut, 
            date_fin, 
            description,
            contact_nom,
            contact_email,
            contact_telephone,
            enseignant_id
        } = req.body;

        // Vérifier que tous les champs requis sont présents
        if (!titre || !entreprise || !superviseur_externe || !date_debut || !date_fin || !enseignant_id) {
            console.log('Champs manquants:', {
                titre: !titre,
                entreprise: !entreprise,
                superviseur_externe: !superviseur_externe,
                date_debut: !date_debut,
                date_fin: !date_fin,
                enseignant_id: !enseignant_id
            });
            return res.status(400).json({
                success: false,
                message: 'Tous les champs requis doivent être remplis',
                missingFields: {
                    titre: !titre,
                    entreprise: !entreprise,
                    superviseur_externe: !superviseur_externe,
                    date_debut: !date_debut,
                    date_fin: !date_fin,
                    enseignant_id: !enseignant_id
                }
            });
        }
        
        // Vérifier si l'enseignant existe
        db.query('SELECT id FROM enseignants WHERE id = ?', [enseignant_id], (err, results) => {
            if (err) {
                console.error('Erreur lors de la vérification de l\'enseignant:', err);
                return res.status(500).json({ 
                    success: false, 
                    message: 'Erreur lors de la vérification de l\'enseignant',
                    error: err.message
                });
            }

            if (results.length === 0) {
                return res.status(404).json({ 
                    success: false, 
                    message: 'Enseignant non trouvé' 
                });
            }

            // Récupérer l'ID de l'étudiant
            const userId = req.user.userId;
            console.log('Recherche de l\'étudiant pour l\'utilisateur ID:', userId);

            db.query('SELECT id FROM etudiants WHERE user_id = ?', [userId], (err, results) => {
                if (err) {
                    console.error('Erreur lors de la récupération de l\'ID étudiant:', err);
                    return res.status(500).json({ 
                        success: false, 
                        message: 'Erreur serveur lors de la récupération de l\'ID étudiant',
                        error: err.message
                    });
                }

                if (!results || results.length === 0) {
                    console.error('Aucun étudiant trouvé pour l\'utilisateur ID:', userId);
                    return res.status(404).json({ 
                        success: false, 
                        message: 'Étudiant non trouvé pour cet utilisateur'
                    });
                }

                const etudiantId = results[0].id;
                console.log('ID étudiant trouvé:', etudiantId);
                
                // Vérifier si un stage existe déjà pour cet étudiant
                db.query('SELECT id FROM stages WHERE etudiant_id = ?', [etudiantId], (err, existingStage) => {
                    if (err) {
                        console.error('Erreur lors de la vérification du stage existant:', err);
                        return res.status(500).json({ 
                            success: false, 
                            message: 'Erreur lors de la vérification du stage existant',
                            error: err.message
                        });
                    }

                    let query;
                    let params;

                    if (existingStage.length > 0) {
                        // Mise à jour du stage existant
                        query = `
                            UPDATE stages 
                            SET superviseur_id = ?,
                                titre = ?,
                                entreprise = ?,
                                superviseur_externe = ?,
                                date_debut = ?,
                                date_fin = ?,
                                description = ?,
                                contact_nom = ?,
                                contact_email = ?,
                                contact_telephone = ?,
                                statut = 'en_attente_admin'
                            WHERE etudiant_id = ?
                        `;
                        params = [
                            enseignant_id,
                            titre,
                            entreprise,
                            superviseur_externe,
                            date_debut,
                            date_fin,
                            description,
                            contact_nom,
                            contact_email,
                            contact_telephone,
                            etudiantId
                        ];
                    } else {
                        // Création d'un nouveau stage
                        query = `
                            INSERT INTO stages (
                                etudiant_id, 
                                superviseur_id,
                                titre, 
                                entreprise, 
                                superviseur_externe, 
                                date_debut, 
                                date_fin, 
                                description, 
                                contact_nom,
                                contact_email,
                                contact_telephone,
                                statut
                            )
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'en_attente_admin')
                        `;
                        params = [
                            etudiantId,
                            enseignant_id,
                            titre,
                            entreprise,
                            superviseur_externe,
                            date_debut,
                            date_fin,
                            description,
                            contact_nom,
                            contact_email,
                            contact_telephone
                        ];
                    }

                    console.log('Exécution de la requête SQL:', query);
                    console.log('Paramètres:', params);
                    
                    db.query(query, params, (err, result) => {
                        if (err) {
                            console.error('Erreur lors de la soumission du stage:', err);
                            return res.status(500).json({ 
                                success: false, 
                                message: 'Erreur lors de la soumission du stage',
                                error: err.message
                            });
                        }
                        
                        console.log('Stage enregistré avec succès, résultat:', result);
                        
                        res.json({ 
                            success: true, 
                            message: 'Demande de stage soumise avec succès. En attente de validation par l\'administrateur.',
                            data: {
                                id: existingStage.length > 0 ? existingStage[0].id : result.insertId,
                                etudiant_id: etudiantId,
                                superviseur_id: enseignant_id,
                                titre,
                                entreprise,
                                superviseur_externe,
                                date_debut,
                                date_fin,
                                description,
                                contact_nom,
                                contact_email,
                                contact_telephone,
                                statut: 'en_attente_admin'
                            }
                        });
                    });
                });
            });
        });
    });

    // Télécharger un document
    app.post('/api/student/documents', authenticateToken, upload.single('file'), (req, res) => {
        const { type_document } = req.body;
        const userId = req.user.userId;
        const filePath = req.file.path;

        db.query('SELECT id FROM etudiants WHERE user_id = ?', [userId], (err, results) => {
            if (err) {
                return res.status(500).json({ success: false, message: 'Erreur serveur' });
            }

            const etudiantId = results[0].id;
            const query = `
                INSERT INTO documents (etudiant_id, type_document, chemin_fichier, date_soumission)
                VALUES (?, ?, ?, NOW())
                ON DUPLICATE KEY UPDATE
                chemin_fichier = VALUES(chemin_fichier),
                date_soumission = NOW()
            `;

            db.query(query, [etudiantId, type_document, filePath], (err) => {
                if (err) {
                    console.error('Erreur lors du téléchargement du document:', err);
                    return res.status(500).json({ 
                        success: false, 
                        message: 'Erreur lors du téléchargement du document' 
                    });
                }
                res.json({ 
                    success: true, 
                    message: 'Document téléchargé avec succès',
                    filePath 
                });
            });
        });
    });

    // Récupérer les documents d'un étudiant
    app.get('/api/student/documents/:userId', authenticateToken, (req, res) => {
        const userId = req.params.userId;
        const query = `
            SELECT d.*
            FROM documents d
            JOIN etudiants e ON d.etudiant_id = e.id
            WHERE e.user_id = ?
        `;

        db.query(query, [userId], (err, results) => {
            if (err) {
                console.error('Erreur lors de la récupération des documents:', err);
                return res.status(500).json({ 
                    success: false, 
                    message: 'Erreur lors de la récupération des documents' 
                });
            }
            res.json(results);
        });
    });

    // Récupérer les notifications d'un étudiant
    app.get('/api/student/notifications/:userId', authenticateToken, (req, res) => {
        const userId = req.params.userId;
        const query = `
            SELECT n.*
            FROM notifications n
            JOIN etudiants e ON n.etudiant_id = e.id
            WHERE e.user_id = ?
            ORDER BY n.date_creation DESC
        `;

        db.query(query, [userId], (err, results) => {
            if (err) {
                console.error('Erreur lors de la récupération des notifications:', err);
                return res.status(500).json({ 
                    success: false, 
                    message: 'Erreur lors de la récupération des notifications' 
                });
            }
            res.json(results);
        });
    });

    // Marquer une notification comme lue
    app.put('/api/student/notifications/:notificationId', authenticateToken, (req, res) => {
        const notificationId = req.params.notificationId;
        const query = 'UPDATE notifications SET lu = true WHERE id = ?';

        db.query(query, [notificationId], (err) => {
            if (err) {
                console.error('Erreur lors de la mise à jour de la notification:', err);
                return res.status(500).json({ 
                    success: false, 
                    message: 'Erreur lors de la mise à jour de la notification' 
                });
            }
            res.json({ success: true, message: 'Notification marquée comme lue' });
        });
    });

    // Route pour obtenir les statistiques des documents
    app.get('/api/student/documents/stats', authenticateToken, async (req, res) => {
        try {
            console.log('Requête reçue pour les statistiques des documents');
            console.log('Utilisateur authentifié:', req.user);
            
            const userId = req.user.userId;
            console.log('ID utilisateur:', userId);

            if (!userId) {
                console.error('ID utilisateur manquant dans le token');
                return res.status(400).json({
                    success: false,
                    message: 'ID utilisateur non trouvé'
                });
            }

            // D'abord, vérifier si l'étudiant existe
            const [etudiant] = await db.promise().query(
                'SELECT id FROM etudiants WHERE user_id = ?',
                [userId]
            );

            if (!etudiant || etudiant.length === 0) {
                console.error('Étudiant non trouvé pour l\'utilisateur:', userId);
                return res.status(404).json({
                    success: false,
                    message: 'Étudiant non trouvé'
                });
            }

            const etudiantId = etudiant[0].id;

            const query = `
                SELECT 
                    COUNT(CASE WHEN status = 'submitted' THEN 1 END) as submitted,
                    COUNT(*) as total
                FROM documents
                WHERE etudiant_id = ?
            `;
            
            console.log('Exécution de la requête SQL:', query);
            console.log('Paramètres:', [etudiantId]);
            
            const [results] = await db.promise().query(query, [etudiantId]);
            
            console.log('Résultats de la requête:', results);
            res.json({
                success: true,
                data: results[0] || { submitted: 0, total: 0 }
            });
        } catch (error) {
            console.error('Erreur lors de la récupération des statistiques des documents:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Erreur lors de la récupération des statistiques des documents',
                error: error.message
            });
        }
    });

    // Route pour obtenir les statistiques des tâches
    app.get('/api/student/tasks/stats', authenticateToken, async (req, res) => {
        try {
            const userId = req.user.userId;

            if (!userId) {
                return res.status(400).json({
                    success: false,
                    message: 'ID utilisateur non trouvé'
                });
            }

            // D'abord, récupérer l'ID de l'étudiant
            const [etudiant] = await db.promise().query(
                'SELECT id FROM etudiants WHERE user_id = ?',
                [userId]
            );

            if (!etudiant || etudiant.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Étudiant non trouvé'
                });
            }

            const etudiantId = etudiant[0].id;

            const query = `
                SELECT COUNT(*) as inProgress
                FROM tasks
                WHERE etudiant_id = ?
                AND status = 'in_progress'
            `;
            
            const [results] = await db.promise().query(query, [etudiantId]);
            
            res.json({
                success: true,
                data: results[0] || { inProgress: 0 }
            });
        } catch (error) {
            console.error('Erreur lors de la récupération des statistiques des tâches:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Erreur lors de la récupération des statistiques des tâches',
                error: error.message
            });
        }
    });

    // Nouvelles routes
    app.use('/api', demandesEncadrementRoutes);
    app.use('/api', notificationsRoutes);
    app.use('/api/admin', adminRoutes);
    app.use('/api', stageRoutes);

    // Route pour assigner un enseignant à une demande de stage (pour admin)
    app.post('/api/admin/assign-enseignant', authenticateToken, (req, res) => {
        try {
            // Vérifier si l'utilisateur est un administrateur
            if (!req.user || req.user.user_type !== 'admin') {
                return res.status(403).json({
                    success: false,
                    message: 'Accès non autorisé'
                });
            }

            const { demandeId, enseignantId } = req.body;
            
            console.log('Assignation d\'enseignant:', { demandeId, enseignantId });

            // Mettre à jour le stage avec l'ID de l'enseignant et changer le statut
            const query = `
                UPDATE stages 
                SET superviseur_id = ?,
                    statut = 'en_attente_enseignant'
                WHERE id = ?
            `;
            
            db.query(query, [enseignantId, demandeId], (err, result) => {
                if (err) {
                    console.error('Erreur lors de l\'assignation de l\'enseignant:', err);
                    return res.status(500).json({ 
                        success: false, 
                        message: 'Erreur lors de l\'assignation de l\'enseignant',
                        error: err.message 
                    });
                }
                
                if (result.affectedRows === 0) {
                    return res.status(404).json({ 
                        success: false, 
                        message: 'Stage non trouvé' 
                    });
                }

                console.log('Enseignant assigné avec succès');
                res.json({ 
                    success: true, 
                    message: 'Enseignant assigné avec succès' 
                });
            });
        } catch (error) {
            console.error('Erreur lors de l\'assignation de l\'enseignant:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Erreur lors de l\'assignation de l\'enseignant',
                error: error.message 
            });
        }
    });

    // Route protégée pour tester l'authentification
    app.get('/api/protected', authenticateToken, (req, res) => {
        res.json({ message: "Route protégée accessible", user: req.user });
    });

    // Route pour récupérer les informations du profil étudiant
    app.get('/api/student/profile/:userId', authenticateToken, async (req, res) => {
        try {
            const userId = req.params.userId;
            
            const [userInfo] = await db.promise().query(
                `SELECT u.first_name, u.last_name, u.email, e.telephone
                FROM users u
                LEFT JOIN etudiants e ON u.id = e.user_id
                WHERE u.id = ?`,
                [userId]
            );

            if (!userInfo || userInfo.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Utilisateur non trouvé'
                });
            }

            res.json({
                success: true,
                user: userInfo[0]
            });
        } catch (error) {
            console.error('Erreur lors de la récupération du profil:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur lors de la récupération du profil',
                error: error.message
            });
        }
    });

    // Route pour mettre à jour le profil étudiant
    app.put('/api/student/profile', authenticateToken, async (req, res) => {
        try {
            const { nom, prenom, email } = req.body;
            const userId = req.user.userId; // Utiliser uniquement userId car c'est comme ça qu'il est stocké dans le token

            console.log('Mise à jour du profil étudiant:', { nom, prenom, email, userId });
            console.log('User object:', req.user);

            if (!userId) {
                console.error('ID utilisateur manquant dans le token');
                return res.status(400).json({
                    success: false,
                    message: 'ID utilisateur non trouvé'
                });
            }

            // Vérifier si l'utilisateur existe
            const [userResults] = await db.promise().query(
                'SELECT * FROM users WHERE id = ?',
                [userId]
            );

            if (userResults.length === 0) {
                console.error('Utilisateur non trouvé:', userId);
                return res.status(404).json({
                    success: false,
                    message: 'Utilisateur non trouvé'
                });
            }

            // Vérifier si l'email existe déjà pour un autre utilisateur
            const [emailResults] = await db.promise().query(
                'SELECT id FROM users WHERE email = ? AND id != ?',
                [email, userId]
            );

            if (emailResults.length > 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Cet email est déjà utilisé par un autre utilisateur'
                });
            }

            // Mettre à jour les informations de l'utilisateur
            const [updateResult] = await db.promise().query(
                'UPDATE users SET first_name = ?, last_name = ?, email = ? WHERE id = ?',
                [prenom, nom, email, userId]
            );

            if (updateResult.affectedRows === 0) {
                console.error('Échec de la mise à jour pour l\'utilisateur:', userId);
                return res.status(500).json({
                    success: false,
                    message: 'Erreur lors de la mise à jour du profil'
                });
            }

            // Récupérer les informations mises à jour
            const [updatedUser] = await db.promise().query(
                'SELECT id, first_name, last_name, email FROM users WHERE id = ?',
                [userId]
            );

            res.json({
                success: true,
                message: 'Profil mis à jour avec succès',
                user: updatedUser[0]
            });
        } catch (error) {
            console.error('Erreur lors de la mise à jour du profil:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur lors de la mise à jour du profil',
                error: error.message
            });
        }
    });

    // Route pour changer le mot de passe
    app.put('/api/student/change-password', authenticateToken, async (req, res) => {
        try {
            const { currentPassword, newPassword } = req.body;
            const userId = req.user.userId;

            // Vérifier l'ancien mot de passe
            const [user] = await db.query('SELECT password FROM users WHERE id = ?', [userId]);
            if (!user.length) {
                return res.status(404).json({
                    success: false,
                    message: 'Utilisateur non trouvé'
                });
            }

            const validPassword = await bcrypt.compare(currentPassword, user[0].password);
            if (!validPassword) {
                return res.status(400).json({
                    success: false,
                    message: 'Mot de passe actuel incorrect'
                });
            }

            // Hasher le nouveau mot de passe
            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash(newPassword, salt);

            // Mettre à jour le mot de passe
            await db.query('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, userId]);

            res.json({
                success: true,
                message: 'Mot de passe mis à jour avec succès'
            });
        } catch (error) {
            console.error('Erreur lors du changement de mot de passe:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur lors du changement de mot de passe'
            });
        }
    });

    // Route pour récupérer les informations du stage d'un étudiant
    app.get('/api/student/internship', authenticateToken, async (req, res) => {
        try {
            const userId = req.user.userId;

            // Récupérer l'ID de l'étudiant
            const [etudiantResults] = await db.promise().query(
                'SELECT id FROM etudiants WHERE user_id = ?',
                [userId]
            );

            if (!etudiantResults || etudiantResults.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Étudiant non trouvé'
                });
            }

            const etudiantId = etudiantResults[0].id;

            // Récupérer les informations du stage
            const [stageResults] = await db.promise().query(
                `SELECT s.*, 
                        CONCAT(u.first_name, ' ', u.last_name) as superviseur_nom
                FROM stages s
                LEFT JOIN enseignants e ON s.superviseur_id = e.id
                LEFT JOIN users u ON e.user_id = u.id
                WHERE s.etudiant_id = ?`,
                [etudiantId]
            );

            if (!stageResults || stageResults.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Aucun stage trouvé'
                });
            }

            res.json({
                success: true,
                data: stageResults[0]
            });
        } catch (error) {
            console.error('Erreur lors de la récupération du stage:', error);
            res.status(500).json({
                success: false,
                message: 'Erreur lors de la récupération du stage',
                error: error.message
            });
        }
    });

    // Route pour récupérer tous les étudiants
    app.get('/api/admin/etudiants', authenticateToken, (req, res) => {
        try {
            console.log('User type:', req.user.user_type);
            console.log('User:', req.user);

            // Vérifier si l'utilisateur est un administrateur
            if (!req.user || req.user.user_type !== 'admin') {
                console.log('Accès non autorisé - Type utilisateur:', req.user?.user_type);
                return res.status(403).json({
                    success: false,
                    message: 'Accès non autorisé'
                });
            }

            const query = `
                SELECT 
                    e.*,
                    u.first_name as prenom,
                    u.last_name as nom,
                    u.email,
                    f.nom as filiere,
                    (SELECT COUNT(*) FROM stages WHERE etudiant_id = e.id) as nombre_stages
                FROM etudiants e
                JOIN users u ON e.user_id = u.id
                LEFT JOIN filieres f ON e.filiere_id = f.id
                ORDER BY u.last_name, u.first_name
            `;

            db.query(query, (err, etudiants) => {
                if (err) {
                    console.error('Erreur détaillée lors de la récupération des étudiants:', err);
                    return res.status(500).json({ 
                        success: false,
                        message: 'Erreur lors de la récupération des étudiants',
                        error: err.message 
                    });
                }

                console.log('Étudiants récupérés:', etudiants);
                res.json(etudiants);
            });
        } catch (error) {
            console.error('Erreur détaillée lors de la récupération des étudiants:', error);
            res.status(500).json({ 
                success: false,
                message: 'Erreur lors de la récupération des étudiants',
                error: error.message 
            });
        }
    });

    // Route pour récupérer tous les professeurs
    app.get('/api/admin/professeurs', authenticateToken, (req, res) => {
        try {
            console.log('User type:', req.user.user_type);
            console.log('User:', req.user);

            // Vérifier si l'utilisateur est un administrateur
            if (!req.user || req.user.user_type !== 'admin') {
                console.log('Accès non autorisé - Type utilisateur:', req.user?.user_type);
                return res.status(403).json({
                    success: false,
                    message: 'Accès non autorisé'
                });
            }

            const query = `
                SELECT 
                    ens.*,
                    u.first_name as prenom,
                    u.last_name as nom,
                    u.email,
                    d.nom as departement,
                    (SELECT COUNT(*) FROM stages WHERE superviseur_id = ens.id) as nombre_stages
                FROM enseignants ens
                JOIN users u ON ens.user_id = u.id
                LEFT JOIN departements d ON ens.departement_id = d.id
                ORDER BY u.last_name, u.first_name
            `;

            db.query(query, (err, professeurs) => {
                if (err) {
                    console.error('Erreur détaillée lors de la récupération des professeurs:', err);
                    return res.status(500).json({ 
                        success: false,
                        message: 'Erreur lors de la récupération des professeurs',
                        error: err.message 
                    });
                }

                console.log('Professeurs récupérés:', professeurs);
                res.json(professeurs);
            });
        } catch (error) {
            console.error('Erreur détaillée lors de la récupération des professeurs:', error);
            res.status(500).json({ 
                success: false,
                message: 'Erreur lors de la récupération des professeurs',
                error: error.message 
            });
        }
    });

    // Route pour récupérer tous les stages
    app.get('/api/admin/stages', authenticateToken, (req, res) => {
        try {
            console.log('User type:', req.user.user_type);
            console.log('User:', req.user);

            // Vérifier si l'utilisateur est un administrateur
            if (!req.user || req.user.user_type !== 'admin') {
                console.log('Accès non autorisé - Type utilisateur:', req.user?.user_type);
                return res.status(403).json({
                    success: false,
                    message: 'Accès non autorisé'
                });
            }

            const query = `
                SELECT 
                    s.*,
                    e.id as etudiant_id,
                    CONCAT(u_etudiant.first_name, ' ', u_etudiant.last_name) as etudiant_nom,
                    u_etudiant.email as etudiant_email,
                    ens.id as enseignant_id,
                    CONCAT(u_ens.first_name, ' ', u_ens.last_name) as professeur_nom,
                    u_ens.email as professeur_email
                FROM stages s
                JOIN etudiants e ON s.etudiant_id = e.id
                JOIN users u_etudiant ON e.user_id = u_etudiant.id
                LEFT JOIN enseignants ens ON s.superviseur_id = ens.id
                LEFT JOIN users u_ens ON ens.user_id = u_ens.id
                ORDER BY s.date_creation DESC
            `;

            db.query(query, (err, stages) => {
                if (err) {
                    console.error('Erreur détaillée lors de la récupération des stages:', err);
                    return res.status(500).json({ 
                        success: false,
                        message: 'Erreur lors de la récupération des stages',
                        error: err.message 
                    });
                }

                console.log('Stages récupérés:', stages);
                res.json(stages);
            });
        } catch (error) {
            console.error('Erreur détaillée lors de la récupération des stages:', error);
            res.status(500).json({ 
                success: false,
                message: 'Erreur lors de la récupération des stages',
                error: error.message 
            });
        }
    });

    // Route pour assigner un professeur à un stage
    app.put('/api/admin/stages/:stageId/assign-professor', authenticateToken, (req, res) => {
        try {
            console.log('User type:', req.user.user_type);
            console.log('User:', req.user);

            // Vérifier si l'utilisateur est un administrateur
            if (!req.user || req.user.user_type !== 'admin') {
                console.log('Accès non autorisé - Type utilisateur:', req.user?.user_type);
                return res.status(403).json({
                    success: false,
                    message: 'Accès non autorisé'
                });
            }

            const { stageId } = req.params;
            const { professeurId } = req.body;

            console.log('Assignation du professeur:', { stageId, professeurId });

            const query = `
                UPDATE stages 
                SET superviseur_id = ?, 
                    statut = 'en_attente_enseignant'
                WHERE id = ?
            `;

            db.query(query, [professeurId, stageId], (err, result) => {
                if (err) {
                    console.error('Erreur lors de l\'assignation du professeur:', err);
                    return res.status(500).json({ 
                        success: false,
                        message: 'Erreur lors de l\'assignation du professeur',
                        error: err.message 
                    });
                }

                if (result.affectedRows === 0) {
                    return res.status(404).json({
                        success: false,
                        message: 'Stage non trouvé'
                    });
                }

                console.log('Professeur assigné avec succès');
                res.json({
                    success: true,
                    message: 'Professeur assigné avec succès'
                });
            });
        } catch (error) {
            console.error('Erreur lors de l\'assignation du professeur:', error);
            res.status(500).json({ 
                success: false,
                message: 'Erreur lors de l\'assignation du professeur',
                error: error.message 
            });
        }
    });

    // Route pour que le professeur accepte ou refuse un stage
    app.put('/api/professeur/stages/:stageId/decision', authenticateToken, (req, res) => {
        try {
            console.log('User type:', req.user.user_type);
            console.log('User:', req.user);

            // Vérifier si l'utilisateur est un professeur
            if (!req.user || req.user.user_type !== 'professeur') {
                console.log('Accès non autorisé - Type utilisateur:', req.user?.user_type);
                return res.status(403).json({
                    success: false,
                    message: 'Accès non autorisé'
                });
            }

            const { stageId } = req.params;
            const { decision } = req.body; // 'accepter' ou 'refuser'

            console.log('Décision du professeur:', { stageId, decision });

            // Vérifier que le stage est bien assigné à ce professeur
            const checkQuery = `
                SELECT * FROM stages 
                WHERE id = ? AND superviseur_id = ? AND statut = 'en_attente_enseignant'
            `;

            db.query(checkQuery, [stageId, req.user.id], (err, results) => {
                if (err) {
                    console.error('Erreur lors de la vérification du stage:', err);
                    return res.status(500).json({ 
                        success: false,
                        message: 'Erreur lors de la vérification du stage',
                        error: err.message 
                    });
                }

                if (results.length === 0) {
                    return res.status(404).json({
                        success: false,
                        message: 'Stage non trouvé ou non assigné à ce professeur'
                    });
                }

                // Mettre à jour le statut du stage
                const updateQuery = `
                    UPDATE stages 
                    SET statut = ?
                    WHERE id = ?
                `;

                const newStatus = decision === 'accepter' ? 'en_attente' : 'refuse';

                db.query(updateQuery, [newStatus, stageId], (err, result) => {
                    if (err) {
                        console.error('Erreur lors de la mise à jour du stage:', err);
                        return res.status(500).json({ 
                            success: false,
                            message: 'Erreur lors de la mise à jour du stage',
                            error: err.message 
                        });
                    }

                    console.log('Décision du professeur enregistrée avec succès');
                    res.json({
                        success: true,
                        message: `Stage ${decision === 'accepter' ? 'accepté' : 'refusé'} avec succès`
                    });
                });
            });
        } catch (error) {
            console.error('Erreur lors de la décision du professeur:', error);
            res.status(500).json({ 
                success: false,
                message: 'Erreur lors de la décision du professeur',
                error: error.message 
            });
        }
    });

    // Route pour récupérer la liste des enseignants disponibles
    app.get('/api/enseignants', authenticateToken, (req, res) => {
        const query = `
            SELECT e.id, u.first_name, u.last_name, u.email, d.nom as departement
            FROM enseignants e
            JOIN users u ON e.user_id = u.id
            JOIN departements d ON e.departement_id = d.id
            ORDER BY u.last_name, u.first_name
        `;
        
        db.query(query, (err, results) => {
            if (err) {
                console.error('Erreur lors de la récupération des enseignants:', err);
                return res.status(500).json({ 
                    success: false, 
                    message: 'Erreur lors de la récupération des enseignants' 
                });
            }
            res.json(results);
        });
    });

    // Route pour récupérer les demandes de stage en attente pour l'administrateur
    app.get('/api/admin/stages/en-attente', authenticateToken, (req, res) => {
        if (req.user.user_type !== 'admin') {
            return res.status(403).json({ 
                success: false, 
                message: 'Accès non autorisé' 
            });
        }

        const query = `
            SELECT 
                s.*,
                u.first_name as etudiant_prenom,
                u.last_name as etudiant_nom,
                u.email as etudiant_email,
                e.first_name as enseignant_prenom,
                e.last_name as enseignant_nom,
                e.email as enseignant_email
            FROM stages s
            JOIN etudiants et ON s.etudiant_id = et.id
            JOIN users u ON et.user_id = u.id
            LEFT JOIN enseignants ens ON s.superviseur_id = ens.id
            LEFT JOIN users e ON ens.user_id = e.id
            WHERE s.statut = 'en_attente_admin'
            ORDER BY s.date_creation DESC
        `;
        
        db.query(query, (err, results) => {
            if (err) {
                console.error('Erreur lors de la récupération des demandes:', err);
                return res.status(500).json({ 
                    success: false, 
                    message: 'Erreur lors de la récupération des demandes' 
                });
            }
            res.json(results);
        });
    });

    // Route pour valider/refuser une demande de stage par l'administrateur
    app.post('/api/admin/stages/:stageId/validation', authenticateToken, (req, res) => {
        if (req.user.user_type !== 'admin') {
            return res.status(403).json({ 
                success: false, 
                message: 'Accès non autorisé' 
            });
        }

        const { statut, commentaire } = req.body;
        const stageId = req.params.stageId;

        if (!['en_attente_enseignant', 'refuse'].includes(statut)) {
            return res.status(400).json({ 
                success: false, 
                message: 'Statut invalide' 
            });
        }

        // Récupérer d'abord les informations du stage
        const getStageQuery = `
            SELECT s.*, e.id as enseignant_id
            FROM stages s
            LEFT JOIN enseignants e ON s.superviseur_id = e.id
            WHERE s.id = ?
        `;

        db.query(getStageQuery, [stageId], (err, results) => {
            if (err) {
                console.error('Erreur lors de la récupération du stage:', err);
                return res.status(500).json({ 
                    success: false,
                    message: 'Erreur lors de la récupération du stage',
                    error: err.message
                });
            }

            if (results.length === 0) {
                return res.status(404).json({ 
                    success: false, 
                    message: 'Stage non trouvé' 
                });
            }

            const stage = results[0];
            const enseignantId = stage.enseignant_id;

            // Mettre à jour le statut du stage
            const updateQuery = `
                UPDATE stages 
                SET statut = ?,
                    date_validation_admin = CURRENT_TIMESTAMP,
                    commentaire_admin = ?
                WHERE id = ?
            `;
            
            db.query(updateQuery, [statut, commentaire, stageId], (err, result) => {
                if (err) {
                    console.error('Erreur lors de la validation du stage:', err);
                    return res.status(500).json({ 
                        success: false,
                        message: 'Erreur lors de la validation du stage',
                        error: err.message
                    });
                }

                // Récupérer les informations complètes pour la notification
                const notificationQuery = `
                    SELECT 
                        s.*,
                        u.first_name as etudiant_prenom,
                        u.last_name as etudiant_nom,
                        u.email as etudiant_email,
                        e.first_name as enseignant_prenom,
                        e.last_name as enseignant_nom,
                        e.email as enseignant_email
                    FROM stages s
                    JOIN etudiants et ON s.etudiant_id = et.id
                    JOIN users u ON et.user_id = u.id
                    LEFT JOIN enseignants ens ON s.superviseur_id = ens.id
                    LEFT JOIN users e ON ens.user_id = e.id
                    WHERE s.id = ?
                `;

                db.query(notificationQuery, [stageId], (err, results) => {
                    if (err) {
                        console.error('Erreur lors de la récupération des informations du stage:', err);
                        return;
                    }

                    const stage = results[0];
                    console.log('Stage validé:', stage);

                    res.json({ 
                        success: true, 
                        message: statut === 'en_attente_enseignant' 
                            ? 'Demande validée et transmise à l\'enseignant' 
                            : 'Demande refusée',
                        data: stage
                    });
                });
            });
        });
    });

    // Route pour récupérer les stages en attente de validation par l'administrateur
    app.get('/api/admin/stages/en-attente', authenticateToken, (req, res) => {
        if (req.user.user_type !== 'admin') {
            return res.status(403).json({ 
                success: false, 
                message: 'Accès non autorisé' 
            });
        }

        const query = `
            SELECT 
                s.*,
                u.first_name as etudiant_prenom,
                u.last_name as etudiant_nom,
                u.email as etudiant_email,
                f.nom as filiere,
                e.annee
            FROM stages s
            JOIN etudiants et ON s.etudiant_id = et.id
            JOIN users u ON et.user_id = u.id
            LEFT JOIN filieres f ON et.filiere_id = f.id
            WHERE s.statut = 'en_attente_admin'
            ORDER BY s.date_creation DESC
        `;
        
        db.query(query, (err, results) => {
            if (err) {
                console.error('Erreur lors de la récupération des stages en attente:', err);
                return res.status(500).json({ 
                    success: false, 
                    message: 'Erreur lors de la récupération des stages en attente',
                    error: err.message
                });
            }

            console.log('Stages en attente récupérés:', results);
            res.json({
                success: true,
                data: results
            });
        });
    });

    // Route pour récupérer un utilisateur par ID
    app.get('/api/users/:id', authenticateToken, (req, res) => {
        const userId = req.params.id;
        const query = `
            SELECT 
                u.id,
                u.first_name,
                u.last_name,
                u.email,
                u.user_type,
                u.cin,
                u.code_massar,
                u.filiere_id,
                u.departement_id,
                u.annee,
                f.nom AS filiere_nom,
                d.nom AS departement_nom
            FROM users u
            LEFT JOIN filieres f ON u.filiere_id = f.id
            LEFT JOIN departements d ON u.departement_id = d.id
            WHERE u.id = ?`;

        db.query(query, [userId], (err, results) => {
            if (err) {
                console.error('Erreur lors de la récupération de l\'utilisateur:', err);
                return res.status(500).json({ 
                    success: false, 
                    message: 'Erreur lors de la récupération de l\'utilisateur',
                    error: err.message
                });
            }

            if (results.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Utilisateur non trouvé'
                });
            }

            // Supprimer le mot de passe des données renvoyées
            const user = results[0];
            delete user.password;

            res.json({
                success: true,
                data: user
            });
        });
    });

    // Route pour récupérer le profil de l'enseignant
    app.get('/api/enseignant/profile', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.userId;
        
        // Vérifier si l'utilisateur est un enseignant
        if (req.user.user_type !== 'enseignant') {
        return res.status(403).json({
            success: false,
            message: 'Accès non autorisé'
        });
        }

        // Récupérer les informations de l'enseignant
        const query = `
        SELECT u.first_name, u.last_name, u.email, d.nom as departement
        FROM users u
        LEFT JOIN enseignants e ON e.user_id = u.id
        LEFT JOIN departements d ON e.departement_id = d.id
        WHERE u.id = ? AND u.user_type = 'enseignant'
        `;

        const [results] = await db.promise().query(query, [userId]);

        if (results.length === 0) {
        return res.status(404).json({
            success: false,
            message: 'Enseignant non trouvé'
        });
        }

        res.json({
        success: true,
        ...results[0]
        });

    } catch (error) {
        console.error('Erreur lors de la récupération du profil enseignant:', error);
        res.status(500).json({
        success: false,
        message: 'Erreur lors de la récupération du profil'
        });
    }
    });

    // Créer l'admin au démarrage
    createAdmin();

    // Créer la table stages si elle n'existe pas
    db.query("SHOW TABLES LIKE 'stages'", (err, tables) => {
        if (err) {
            console.error('Erreur lors de la vérification de la table stages:', err);
            return;
        }

        if (tables.length === 0) {
            console.log('Création de la table stages...');
            const createStagesTable = `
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
                    FOREIGN KEY (superviseur_id) REFERENCES enseignants(id)
                )
            `;
            
            db.query(createStagesTable, (err) => {
                if (err) {
                    console.error('Erreur lors de la création de la table stages:', err);
                } else {
                    console.log('✅ Table stages créée avec succès');
                }
            });
        } else {
            console.log('Table stages existe déjà');
        }
    });

    // Redéfinir le middleware d'authentification ici pour ajouter des logs supplémentaires
    app.use((req, res, next) => {
        console.log('Requête reçue:', req.method, req.path);
        if (req.headers.authorization) {
            console.log('Token présent dans la requête');
        }
        next();
    });

    // Démarrage du serveur
    const PORT = process.env.PORT || 5001;
    app.listen(PORT, () => {
        console.log(`
    🚀 Serveur démarré sur le port ${PORT}
    📝 Routes disponibles :
    - GET  /test            : Test du serveur
    - GET  /api/filieres    : Liste des filières
    - GET  /api/departements: Liste des départements
    `);
    });

const express = require('express');
const router = express.Router();
const pool = require('../db');
const { authenticateToken } = require('../middleware/auth');

// Créer une nouvelle demande d'encadrement
router.post('/', authenticateToken, async (req, res) => {
    try {
        const { description } = req.body;
        const etudiant_id = req.user.id;

        const result = await pool.query(
            'INSERT INTO demandes_encadrement (etudiant_id, description) VALUES ($1, $2) RETURNING *',
            [etudiant_id, description]
        );

        // Créer une notification pour l'administrateur
        await pool.query(
            'INSERT INTO notifications (user_id, type, message) VALUES ($1, $2, $3)',
            [1, 'nouvelle_demande', `Nouvelle demande d'encadrement de l'étudiant ${req.user.nom}`]
        );

        res.status(201).json(result.rows[0]);
    } catch (error) {
        console.error('Erreur lors de la création de la demande:', error);
        res.status(500).json({ message: "Erreur lors de la création de la demande" });
    }
});

// Obtenir toutes les demandes d'encadrement (pour l'administrateur)
router.get('/admin', authenticateToken, async (req, res) => {
    try {
        if (req.user.user_type !== 'Administrateur') {
            return res.status(403).json({ message: "Accès non autorisé" });
        }

        const result = await pool.query(`
            SELECT 
                s.*,
                CONCAT(e.first_name, ' ', e.last_name) as etudiant_nom,
                e.email as etudiant_email,
                CONCAT(p.first_name, ' ', p.last_name) as professeur_nom
            FROM stages s
            JOIN users e ON s.etudiant_id = e.id
            LEFT JOIN users p ON s.superviseur_id = p.id
            ORDER BY s.created_at DESC
        `);

        res.json(result.rows);
    } catch (error) {
        console.error('Erreur lors de la récupération des demandes:', error);
        res.status(500).json({ message: "Erreur lors de la récupération des demandes" });
    }
});

// Obtenir les demandes d'un étudiant
router.get('/etudiant', authenticateToken, async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT d.*, u.nom as professeur_nom
            FROM demandes_encadrement d
            LEFT JOIN users u ON d.professeur_id = u.id
            WHERE d.etudiant_id = $1
            ORDER BY d.created_at DESC
        `, [req.user.id]);

        res.json(result.rows);
    } catch (error) {
        console.error('Erreur lors de la récupération des demandes:', error);
        res.status(500).json({ message: "Erreur lors de la récupération des demandes" });
    }
});

// Obtenir les demandes assignées à un professeur
router.get('/professeur', authenticateToken, async (req, res) => {
    try {
        if (req.user.role !== 'professeur') {
            return res.status(403).json({ message: "Accès non autorisé" });
        }

        const result = await pool.query(`
            SELECT d.*, e.nom as etudiant_nom
            FROM demandes_encadrement d
            JOIN etudiants e ON d.etudiant_id = e.id
            WHERE d.professeur_id = $1
            ORDER BY d.created_at DESC
        `, [req.user.id]);

        res.json(result.rows);
    } catch (error) {
        console.error('Erreur lors de la récupération des demandes:', error);
        res.status(500).json({ message: "Erreur lors de la récupération des demandes" });
    }
});

// Assigner un professeur à une demande (admin)
router.put('/:id/assign', authenticateToken, async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ message: "Accès non autorisé" });
        }

        const { professeur_id } = req.body;
        const demande_id = req.params.id;

        const result = await pool.query(
            'UPDATE demandes_encadrement SET professeur_id = $1, status = $2 WHERE id = $3 RETURNING *',
            [professeur_id, 'assignee', demande_id]
        );

        // Créer une notification pour le professeur
        await pool.query(
            'INSERT INTO notifications (user_id, type, message) VALUES ($1, $2, $3)',
            [professeur_id, 'nouvelle_demande', 'Une nouvelle demande d\'encadrement vous a été assignée']
        );

        res.json(result.rows[0]);
    } catch (error) {
        console.error('Erreur lors de l\'assignation:', error);
        res.status(500).json({ message: "Erreur lors de l'assignation" });
    }
});

// Accepter ou refuser une demande (professeur)
router.put('/:id/status', authenticateToken, async (req, res) => {
    try {
        if (req.user.role !== 'professeur') {
            return res.status(403).json({ message: "Accès non autorisé" });
        }

        const { status } = req.body;
        const demande_id = req.params.id;

        // Vérifier que la demande est bien assignée au professeur
        const demande = await pool.query(
            'SELECT * FROM demandes_encadrement WHERE id = $1 AND professeur_id = $2',
            [demande_id, req.user.id]
        );

        if (demande.rows.length === 0) {
            return res.status(404).json({ message: "Demande non trouvée ou non assignée" });
        }

        const result = await pool.query(
            'UPDATE demandes_encadrement SET status = $1 WHERE id = $2 RETURNING *',
            [status, demande_id]
        );

        // Créer une notification pour l'étudiant
        const etudiant_id = demande.rows[0].etudiant_id;
        const message = status === 'acceptee' 
            ? 'Votre demande d\'encadrement a été acceptée'
            : 'Votre demande d\'encadrement a été refusée';

        await pool.query(
            'INSERT INTO notifications (user_id, type, message) VALUES ($1, $2, $3)',
            [etudiant_id, 'status_demande', message]
        );

        res.json(result.rows[0]);
    } catch (error) {
        console.error('Erreur lors de la mise à jour du statut:', error);
        res.status(500).json({ message: "Erreur lors de la mise à jour du statut" });
    }
});

module.exports = router; 
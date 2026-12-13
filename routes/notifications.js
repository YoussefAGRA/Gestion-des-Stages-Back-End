const express = require('express');
const router = express.Router();
const pool = require('../db');
const { authenticateToken } = require('../middleware/auth');

// Obtenir les notifications d'un utilisateur
router.get('/', authenticateToken, async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC',
            [req.user.id]
        );
        res.json(result.rows);
    } catch (error) {
        console.error('Erreur lors de la récupération des notifications:', error);
        res.status(500).json({ message: "Erreur lors de la récupération des notifications" });
    }
});

// Marquer une notification comme lue
router.put('/:id/read', authenticateToken, async (req, res) => {
    try {
        const result = await pool.query(
            'UPDATE notifications SET read_status = true WHERE id = $1 AND user_id = $2 RETURNING *',
            [req.params.id, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: "Notification non trouvée" });
        }

        res.json(result.rows[0]);
    } catch (error) {
        console.error('Erreur lors de la mise à jour de la notification:', error);
        res.status(500).json({ message: "Erreur lors de la mise à jour de la notification" });
    }
});

// Marquer toutes les notifications comme lues
router.put('/read-all', authenticateToken, async (req, res) => {
    try {
        await pool.query(
            'UPDATE notifications SET read_status = true WHERE user_id = $1',
            [req.user.id]
        );
        res.json({ message: "Toutes les notifications ont été marquées comme lues" });
    } catch (error) {
        console.error('Erreur lors de la mise à jour des notifications:', error);
        res.status(500).json({ message: "Erreur lors de la mise à jour des notifications" });
    }
});

// Supprimer une notification
router.delete('/:id', authenticateToken, async (req, res) => {
    try {
        const result = await pool.query(
            'DELETE FROM notifications WHERE id = $1 AND user_id = $2 RETURNING *',
            [req.params.id, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: "Notification non trouvée" });
        }

        res.json({ message: "Notification supprimée avec succès" });
    } catch (error) {
        console.error('Erreur lors de la suppression de la notification:', error);
        res.status(500).json({ message: "Erreur lors de la suppression de la notification" });
    }
});

module.exports = router; 
const express = require('express');
const router = express.Router();
const db = require('../config/db'); // Adaptez le chemin si nécessaire

// Route POST pour transférer un stage
router.post('/transferer-stage', async (req, res) => {
    const {
        stage_id,
        etudiant_id,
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
        statut
    } = req.body;

    try {
        // Validation des données
        if (!etudiant_id || !titre || !entreprise || !date_debut || !date_fin) {
            return res.status(400).json({ message: 'Tous les champs obligatoires doivent être remplis.' });
        }

        // Insérer les données dans la table demandes_stage
        const query = `
            INSERT INTO demandes_stage (
                etudiant_id, enseignant_id, titre, entreprise, superviseur_externe, 
                date_debut, date_fin, description, contact_nom, contact_email, contact_telephone, statut
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;
        const values = [
            etudiant_id, enseignant_id, titre, entreprise, superviseur_externe,
            date_debut, date_fin, description, contact_nom, contact_email, contact_telephone, statut || 'en_attente'
        ];

        await db.query(query, values);

        res.status(200).json({ message: 'Demande de stage transférée avec succès.' });
    } catch (error) {
        console.error('Erreur lors de l\'insertion de la demande de stage :', error);
        res.status(500).json({ message: 'Erreur interne du serveur.' });
    }
});

module.exports = router;

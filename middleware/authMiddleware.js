const jwt = require('jsonwebtoken');
const db = require('../config/database');

const authMiddleware = async (req, res, next) => {
    try {
        // Récupérer le token du header Authorization
        const authHeader = req.headers.authorization;
        if (!authHeader) {
            return res.status(401).json({ message: 'Token d\'authentification manquant' });
        }

        // Vérifier le format du token (Bearer token)
        const token = authHeader.split(' ')[1];
        if (!token) {
            return res.status(401).json({ message: 'Format du token invalide' });
        }

        console.log('Token reçu:', token);

        // Vérifier et décoder le token
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        console.log('Token décodé:', decoded);
        
        // Vérifier l'utilisateur dans la base de données
        let user;
        let query;
        
        switch (decoded.role) {
            case 'etudiant':
                query = 'SELECT id, firstName, lastName, email, filiere, annee FROM students WHERE id = ?';
                break;
            case 'enseignant':
                query = 'SELECT id, firstName, lastName, email, departement FROM teachers WHERE id = ?';
                break;
            case 'admin':
                query = 'SELECT id, firstName, lastName, email FROM admins WHERE id = ?';
                break;
            default:
                throw new Error('Type d\'utilisateur invalide');
        }

        console.log('Exécution de la requête:', query, 'avec ID:', decoded.id);
        const [users] = await db.query(query, [decoded.id]);
        
        if (!users || users.length === 0) {
            console.log('Aucun utilisateur trouvé pour l\'ID:', decoded.id);
            return res.status(401).json({ message: 'Utilisateur non trouvé' });
        }

        user = users[0];
        console.log('Utilisateur trouvé:', user);

        // Ajouter les informations de l'utilisateur à la requête
        req.user = {
            id: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            role: decoded.role,
            ...(user.filiere && { filiere: user.filiere }),
            ...(user.annee && { annee: user.annee }),
            ...(user.departement && { departement: user.departement })
        };

        console.log('Informations utilisateur ajoutées à la requête:', req.user);
        next();
    } catch (error) {
        console.error('Erreur dans le middleware d\'authentification:', error);
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ message: 'Token expiré' });
        }
        if (error.name === 'JsonWebTokenError') {
            return res.status(401).json({ message: 'Token invalide' });
        }
        return res.status(500).json({ message: 'Erreur interne du serveur' });
    }
};

module.exports = authMiddleware; 
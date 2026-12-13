const jwt = require('jsonwebtoken');

const authenticateToken = (req, res, next) => {
    try {
        const authHeader = req.headers['authorization'];
        const token = authHeader && authHeader.split(' ')[1];

        if (!token) {
            return res.status(401).json({
                success: false,
                message: 'Token d\'authentification manquant'
            });
        }

        jwt.verify(token, process.env.JWT_SECRET, (err, decodedToken) => {
            if (err) {
                return res.status(403).json({
                    success: false,
                    message: 'Token invalide ou expiré'
                });
            }

            if (!decodedToken.userId) {
                return res.status(403).json({
                    success: false,
                    message: 'Token invalide - informations d\'utilisateur manquantes'
                });
            }

            req.user = decodedToken;
            next();
        });
    } catch (error) {
        console.error('Erreur dans le middleware d\'authentification:', error);
        res.status(500).json({
            success: false,
            message: 'Erreur lors de l\'authentification',
            error: error.message
        });
    }
};

module.exports = {
    authenticateToken
};
# StageHub - Gestion des Stages
 Erreur lors de l'inscription 
## Guide de dépannage rapide ⚠️

Si vous rencontrez des erreurs lors du démarrage :

1. **Erreur de connexion à la base de données** :
   ```
   [nodemon] app crashed - waiting for file changes before starting...
   ```
   Solutions :
   - Vérifiez que MySQL est démarré dans XAMPP
   - Vérifiez vos identifiants dans `.env`
   - Exécutez `node database/testConnection.js`

2. **Erreur "Table doesn't exist"** :
   - Exécutez `node database/migrate.js`
   - Vérifiez que la base de données `stagehub` existe

3. **Erreur de module non trouvé** :
   ```
   Error: Cannot find module '...'
   ```
   Solution : `npm install`

4. **Port déjà utilisé** :
   ```
   Error: listen EADDRINUSE: address already in use :::5001
   ```
   Solutions :
   - Changez le port dans `.env`
   - Ou terminez le processus existant : `taskkill /F /IM node.exe`

## Configuration initiale

1. Clonez le repository :
```bash
git clone [URL_DU_REPO]
cd backend-gestion-stages
```

2. Installez les dépendances :
```bash
npm install
```

3. Créez un fichier `.env` à la racine du projet avec les informations suivantes :
```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=votre_mot_de_passe
DB_NAME=stagehub
JWT_SECRET=une_valeur_longue_et_aléatoire
```

`JWT_SECRET` est obligatoire : sans lui, le serveur refuse de démarrer. Pour en générer un :
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

4. Assurez-vous d'avoir MySQL installé sur votre machine.

5. Exécutez les migrations pour créer la base de données :
```bash
node database/migrate.js
```

6. En développement, le serveur crée au démarrage un compte administrateur de démonstration :
- Email : admin@stagehub.ma
- Mot de passe : admin123

⚠️ **Compte de démonstration pour une base locale uniquement.** En développement, le serveur recrée ce compte et remet son mot de passe à `admin123` à chaque démarrage. Avec `NODE_ENV=production`, il ne le crée pas : créez alors vous-même un administrateur avec un mot de passe fort.

## Structure de la base de données

La base de données comprend les tables suivantes :
- `users` : Stockage des utilisateurs (étudiants, enseignants, admin)
- `filieres` : Liste des filières disponibles
- `departements` : Liste des départements
- `companies` : Informations sur les entreprises
- `internships` : Gestion des stages

## Développement

Pour lancer le serveur en mode développement :
```bash
npm run dev
```

Le serveur sera accessible sur : http://localhost:5001
Documentation API : http://localhost:5001/api-docs

## Routes disponibles

### Authentication
- POST `/api/auth/register` : Inscription (étudiants et enseignants)
- POST `/api/auth/login` : Connexion

## Sécurité

- Ne jamais commiter le fichier `.env`
- Toujours utiliser des requêtes préparées pour les requêtes SQL
- Les mots de passe sont hashés avec bcrypt
- Utilisation de JWT pour l'authentification

## Collaboration

### Pour mettre à jour la base de données :

1. Quand vous récupérez des changements :
```bash
git pull
node database/migrate.js
```

2. Pour proposer des modifications de la structure :
   - Créer une nouvelle migration dans `database/migrations/`
   - Faire un commit et push
   - Informer l'équipe de lancer les migrations

### Bonnes pratiques :
- Toujours faire un pull avant de commencer à travailler
- Lancer les migrations après chaque pull
- Tester la connexion si quelque chose ne fonctionne pas
- Ne jamais modifier directement la base de données en production

## Support

En cas de problème :
1. Vérifier que XAMPP est bien démarré
2. Vérifier les informations dans le fichier `.env`
3. Tester la connexion avec `node database/testConnection.js`
4. Contacter l'équipe si le problème persiste 
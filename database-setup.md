# Configuration de la Base de Données

## Prérequis
1. Installer XAMPP : [Télécharger XAMPP](https://www.apachefriends.org/fr/download.html)
2. Démarrer les services Apache et MySQL dans XAMPP

## Étapes d'installation

### 1. Créer la base de données
1. Ouvrir phpMyAdmin : http://localhost/phpmyadmin
2. Créer une nouvelle base de données nommée `stagehub`
   - Cliquer sur "Nouvelle base de données"
   - Nom de la base : `stagehub`
   - Interclassement : `utf8mb4_general_ci`
   - Cliquer sur "Créer"

### 2. Configuration du projet
1. Dans le dossier `backend`, créer un fichier `.env` :
```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=stagehub
JWT_SECRET=une_valeur_longue_et_aléatoire
PORT=5001
```

### 3. Initialiser la base de données
1. Ouvrir un terminal dans le dossier `backend`
2. Exécuter les commandes suivantes :
```bash
# Installer les dépendances
npm install

# Initialiser la base de données
node database/migrate.js

# Créer le compte administrateur
node database/createAdmin.js
```

### 4. Vérifier l'installation
1. Démarrer le serveur backend :
```bash
npm run dev
```
2. Le serveur devrait démarrer sur http://localhost:5001

## Identifiants par défaut
- **Admin** :
  - Email : admin@stagehub.ma
  - Mot de passe : admin123
  - Compte de démonstration pour une base locale uniquement : en développement, le serveur remet ce mot de passe à `admin123` à chaque démarrage ; avec `NODE_ENV=production`, il ne crée pas ce compte.

## Résolution des problèmes courants

### Erreur "Access denied for user 'root'@'localhost'"
1. Ouvrir phpMyAdmin
2. Aller dans "Comptes utilisateurs"
3. Éditer les privilèges de l'utilisateur 'root'@'localhost'
4. Cocher "Tout cocher"
5. Sauvegarder

### Erreur "Table 'stagehub.xxx' doesn't exist"
1. Vérifier que la base de données `stagehub` existe
2. Réexécuter les migrations :
```bash
node database/migrate.js
```

### Erreur "ECONNREFUSED"
1. Vérifier que MySQL est démarré dans XAMPP
2. Vérifier les informations de connexion dans le fichier `.env`

## Notes importantes
- Ne jamais commiter le fichier `.env`
- Toujours garder XAMPP démarré pendant le développement
- En cas de problème avec les tables, vous pouvez réinitialiser la base de données en exécutant à nouveau `node database/migrate.js` 
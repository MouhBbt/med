# 📋 Guide d'Installation PhysioCare - PC Client

## 🎯 Configuration Multi-PC avec MariaDB

Ce guide explique comment installer PhysioCare sur un PC client qui se connecte au serveur MariaDB principal.

---

## 📦 Prérequis

### Sur le PC Serveur (déjà configuré)
- ✅ MariaDB installé et fonctionnel
- ✅ Base de données `physiocare` créée
- ✅ Utilisateur `physiocare_user` avec mot de passe `PhysioCare2024!`
- ✅ PhysioCare installé et configuré

### Sur le PC Client (à installer)
- Windows 10/11 ou Linux
- Connexion réseau au serveur

---

## 🔧 Étape 1 : Préparer le Serveur MariaDB

### 1.1 Vérifier que MariaDB accepte les connexions distantes

Sur le PC Serveur, modifiez la configuration MariaDB :

**Linux (fichier `/etc/mysql/mariadb.conf.d/50-server.cnf`):**
```ini
[mysqld]
bind-address = 0.0.0.0
```

**Windows (fichier `C:\Program Files\MariaDB 11.8\data\my.ini`):**
```ini
[mysqld]
bind-address = 0.0.0.0
```

Puis redémarrez MariaDB :
```bash
# Linux
sudo systemctl restart mariadb

# Windows (PowerShell Admin)
Restart-Service MariaDB
```

### 1.2 Autoriser l'utilisateur à se connecter depuis n'importe quelle IP

Connectez-vous à MariaDB sur le serveur et exécutez :

```sql
-- Créer l'utilisateur pour connexions distantes
CREATE USER IF NOT EXISTS 'physiocare_user'@'%' IDENTIFIED BY 'PhysioCare2024!';

-- Donner tous les droits sur la base physiocare
GRANT ALL PRIVILEGES ON physiocare.* TO 'physiocare_user'@'%';

-- Appliquer les changements
FLUSH PRIVILEGES;
```

### 1.3 Ouvrir le pare-feu pour le port 3306

**Linux :**
```bash
sudo ufw allow 3306
```

**Windows :**
```powershell
New-NetFirewallRule -DisplayName "MariaDB" -Direction Inbound -LocalPort 3306 -Protocol TCP -Action Allow
```

---

## 📥 Étape 2 : Installer PhysioCare sur le PC Client

### 2.1 Copier les fichiers de l'application

Copiez tout le dossier `project medical` sur le PC client.

### 2.2 Installer les dépendances

Ouvrez un terminal dans le dossier et exécutez :
```bash
npm install
```

---

## ⚙️ Étape 3 : Configurer la connexion au serveur

### Option A : Configuration manuelle

Créez ou modifiez le fichier `database-config.json` dans le dossier de l'application :

```json
{
  "mode": "mariadb",
  "host": "IP_DU_SERVEUR",
  "port": 3306,
  "database": "physiocare",
  "username": "physiocare_user",
  "password": "PhysioCare2024!"
}
```

**⚠️ Remplacez `IP_DU_SERVEUR` par l'adresse IP réelle du PC serveur (ex: `192.168.1.100`)**

### Option B : Configuration via l'interface

1. Lancez l'application : `npm run dev`
2. Un écran de configuration s'affichera si aucune config n'existe
3. Entrez les informations de connexion :
   - **Hôte** : IP du serveur (ex: 192.168.1.100)
   - **Port** : 3306
   - **Base de données** : physiocare
   - **Utilisateur** : physiocare_user
   - **Mot de passe** : PhysioCare2024!
4. Cliquez sur "Tester la connexion"
5. Si le test réussit, cliquez sur "Enregistrer"

---

## 🔐 Étape 4 : Se connecter à l'application

### Compte Administrateur
- **Utilisateur** : `superadmin`
- **Mot de passe** : `MedPro@2024!`

### Créer d'autres comptes
Une fois connecté, l'administrateur peut créer des comptes supplémentaires :
1. Allez dans **Paramètres** > **Utilisateurs**
2. Cliquez sur **Ajouter un utilisateur**
3. Définissez le nom d'utilisateur, mot de passe et rôle

---

## ✅ Vérification de la connexion

### Tester depuis le PC client

1. Ouvrez un terminal/PowerShell sur le PC client
2. Testez la connexion MariaDB :

```bash
# Linux
mysql -h IP_DU_SERVEUR -u physiocare_user -p physiocare

# Windows (si MariaDB CLI installé)
mysql -h IP_DU_SERVEUR -u physiocare_user -p physiocare
```

3. Entrez le mot de passe : `PhysioCare2024!`

Si la connexion réussit, vous verrez l'invite MariaDB.

### Vérifier dans l'application

1. Lancez PhysioCare
2. Consultez la console pour voir :
   ```
   🔌 Mode base de données: MARIADB
   ✅ Connecté à MariaDB: IP_DU_SERVEUR:3306/physiocare
   ```

---

## 🔄 Synchronisation des données

Avec MariaDB en mode multi-PC :
- ✅ Toutes les données sont centralisées sur le serveur
- ✅ Les modifications sont immédiatement visibles sur tous les PC
- ✅ Pas besoin de synchronisation manuelle
- ✅ Sauvegardes centralisées sur le serveur

---

## 🛠️ Dépannage

### Erreur "Connection refused"
- Vérifiez que MariaDB tourne sur le serveur
- Vérifiez que `bind-address = 0.0.0.0` est configuré
- Vérifiez que le pare-feu autorise le port 3306
- Vérifiez l'IP du serveur

### Erreur "Access denied"
- Vérifiez que l'utilisateur est créé pour `%` (toutes IPs)
- Vérifiez le mot de passe
- Relancez `FLUSH PRIVILEGES;` sur le serveur

### L'application ne démarre pas
- Vérifiez que `npm install` a été exécuté
- Vérifiez le fichier `database-config.json`
- Consultez les logs dans la console

### Données non synchronisées
- Vérifiez que tous les PC sont connectés au même serveur
- Vérifiez qu'il n'y a pas de fichier SQLite local utilisé

---

## 📊 Architecture Multi-PC

```
┌─────────────────────────────────────────────────────────────┐
│                     RÉSEAU LOCAL                            │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│   ┌───────────────┐          ┌───────────────┐             │
│   │  PC Serveur   │          │  PC Client 1  │             │
│   │  (Principal)  │◄────────►│  (Réception)  │             │
│   │               │          │               │             │
│   │  ┌─────────┐  │          │  PhysioCare   │             │
│   │  │ MariaDB │  │          │  (Client)     │             │
│   │  │  3306   │  │          └───────────────┘             │
│   │  └─────────┘  │                                        │
│   │               │          ┌───────────────┐             │
│   │  PhysioCare   │◄────────►│  PC Client 2  │             │
│   │  (Serveur)    │          │  (Cabinet 2)  │             │
│   └───────────────┘          └───────────────┘             │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## 📝 Checklist d'installation rapide

- [ ] MariaDB accessible sur le serveur (port 3306)
- [ ] Pare-feu ouvert sur le serveur
- [ ] Utilisateur `physiocare_user@%` créé
- [ ] PhysioCare copié sur le PC client
- [ ] `npm install` exécuté
- [ ] `database-config.json` configuré avec l'IP du serveur
- [ ] Test de connexion réussi
- [ ] Connexion à l'application validée

---

## 🆘 Support

En cas de problème :
1. Vérifiez les logs de la console de l'application
2. Testez la connexion MariaDB manuellement
3. Vérifiez les paramètres réseau

**Identifiants MariaDB :**
- Base : `physiocare`
- Utilisateur : `physiocare_user`
- Mot de passe : `PhysioCare2024!`
- Port : `3306`

**Identifiants Application :**
- Utilisateur : `superadmin`
- Mot de passe : `MedPro@2024!`

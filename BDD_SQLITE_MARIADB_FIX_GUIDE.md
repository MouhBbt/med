# Guide rapide - Correction BDD SQLite / MariaDB (Mode Medecin + Assistante)

## 1. Problème courant après build Windows sur Linux
Symptôme:
- Erreur better-sqlite3 invalid ELF header
- Ou NODE_MODULE_VERSION mismatch

### Correction rapide (Linux)
Exécuter dans le dossier projet:

```bash
npm install
npx electron-rebuild -f -w better-sqlite3
npm start
```

Si nécessaire:

```bash
npm_config_platform=linux npm_config_arch=x64 npm rebuild better-sqlite3 --build-from-source
npx electron-rebuild -f -w better-sqlite3
```

## 2. Choisir SQLite ou MariaDB
- SQLite: simple, mono-poste ou petit usage local.
- MariaDB: recommandé pour mode medecin + assistante sur plusieurs PC.

## 3. Mode Medecin + Assistante (2 PC)
### PC medecin (serveur)
1. Installer MariaDB
2. Créer base et utilisateur (ex: physiocare / physiocare_user)
3. Ouvrir port 3306 dans le firewall local
4. Noter l'IP locale du PC medecin

### PC assistante (client)
1. Ouvrir l'application
2. Aller à la configuration DB
3. Choisir MariaDB
4. Entrer IP serveur, port 3306, user, mot de passe, base
5. Tester connexion puis sauvegarder

## 4. Vérification minimale
- Créer un patient test depuis un poste
- Vérifier qu'il apparaît sur l'autre poste
- Créer consultation + ordonnance + demande de paiement
- Vérifier synchronisation immédiate

## 5. Si la connexion MariaDB échoue
- Vérifier service MariaDB démarré
- Vérifier IP/port/user/password/base
- Vérifier droit de l'utilisateur MariaDB
- Vérifier firewall (entrée/sortie port 3306)

## 6. Bonnes pratiques
- Sauvegarde quotidienne de la base
- Un seul serveur MariaDB actif
- Éviter les mises à jour en plein horaire patient
- Tester après chaque mise à jour

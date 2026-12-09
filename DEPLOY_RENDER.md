# Déploiement sur Render

Ce projet est configuré pour être hébergé sur **Render** en **un seul service Web Docker** (Laravel + React buildé + PostgreSQL) via [render.yaml](render.yaml) et [Dockerfile](Dockerfile).

## Option 1 — Déploiement automatique avec Blueprint (`render.yaml`)

1. Connectez-vous sur [https://dashboard.render.com](https://dashboard.render.com).
2. Cliquez sur **New + → Blueprint**.
3. Sélectionnez le dépôt GitHub `Jean-Marie04355/ADAL-S-GSM-COMMUNICATION` (branche `main`).
4. Render détecte automatiquement `render.yaml` (`adals-gsm` + base PostgreSQL `adals-gsm-db`).
5. Renseignez la variable demandée **`ADMIN_PASSWORD`** (mot de passe de votre compte administrateur initial) puis cliquez sur **Apply**.
6. Une fois le déploiement terminé :
   - **Site client** : `https://<votre-service>.onrender.com`
   - **Administration** : `https://<votre-service>.onrender.com/admin/login`
   - **Identifiant admin initial** : l'e-mail défini dans `ADMIN_EMAIL` (par défaut `admin@adalsgsm.bj`) et votre `ADMIN_PASSWORD`.

## Remarque importante sur les photos (Offre gratuite Render)

- La base de données **PostgreSQL** (`adals-gsm-db`) conserve vos produits, commandes, réparations et clients de manière persistante.
- Sur le plan **Free**, le disque du conteneur (`storage/app/public`) est éphémère lors des redémarrages/redéploiements.
- Pour conserver définitivement les photos uploadées :
  - Soit passez sur un plan payant Render avec un **Persistent Disk** monté sur `/var/www/html/storage/app/public`,
  - Soit configurez un stockage S3/Cloudflare R2 (`FILESYSTEM_DISK=s3` dans [backend/config/filesystems.php](backend/config/filesystems.php)).

# Guide de déploiement Hetzner — API Lambano Connect

Ce guide décrit la migration en ~2 heures de l'API `@lambano/api` (NestJS `@nestjs/platform-node`) et de Redis vers un VPS **Hetzner CX32** (4 vCPU, 8 Go RAM, ~7,50 €/mois) avec Docker Compose.

> Référence FinOps : [Feuille de route 90 jours & FinOps §5](./roadmap-90-days-finops.md).

## 1. Déclencheurs de migration (Vercel → Hetzner)

Migrer l'API vers Hetzner dès que l'un de ces seuils est atteint :

- Tâches de synchronisation catalogue dépassant le timeout Vercel (10–60 s).
- Besoin de workers cron persistants, files BullMQ ou WebSockets.
- Facture Vercel approchant > 40 €/mois.

> **Important :** Conserver le stockage média sur **Cloudflare R2** (0 € de frais de sortie, latence CDN optimisée pour la 3G au Gabon).

## 2. Préparation du serveur et variables d'environnement

1. Installer Docker Engine + Docker Compose v2 sur le VPS (ou utiliser Coolify).
2. Cloner le dépôt et créer un fichier `.env` à la racine (sans jamais le commiter) :

```bash
NODE_ENV=production
PORT=4000
CORS_ORIGIN="https://lambanoconnect.com,https://www.lambanoconnect.com"

# PostgreSQL standard (Neon ou PostgreSQL managé / dédié)
DATABASE_URL="postgresql://<user>:<password>@<host>/<db>?sslmode=require"

# Redis 7 interne Docker Compose (remplace Upstash Redis)
REDIS_URL="redis://redis:6379"

# Authentification Better-Auth
BETTER_AUTH_SECRET="<cle-secrete-aleatoire-64-caracteres>"
BETTER_AUTH_URL="https://api.lambanoconnect.com"

# Stockage objet Cloudflare R2 (API compatible S3)
R2_ACCOUNT_ID="<account-id>"
R2_ACCESS_KEY_ID="<access-key>"
R2_SECRET_ACCESS_KEY="<secret-key>"
R2_BUCKET_NAME="lambano-connect"
R2_PUBLIC_URL="https://media.lambanoconnect.com"
R2_ENDPOINT="https://<account-id>.r2.cloudflarestorage.com"

# Adaptateurs applicatifs
CATALOG_PROVIDER="mock"
PAYMENT_GATEWAY="manual"
```

## 3. Démarrage et vérification

Construire et démarrer les services `api` et `redis` (`redis:7-alpine`) :

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

Vérifier l'état des conteneurs et le endpoint de santé :

```bash
docker compose -f docker-compose.prod.yml ps
curl -fsS http://127.0.0.1:4000/health
```

Réponse attendue (HTTP 200) : JSON contenant `"status":"ok"`, `"service":"Lambano Connect"` et `"eurToFcfaRate":655.957`.

## 4. Migrations PostgreSQL

Les migrations SQL générées via `pnpm db:generate` se trouvent dans `apps/api/drizzle/`. Appliquer les migrations Drizzle (idempotentes via la table `drizzle.__drizzle_migrations`) avant ou juste après le déploiement d'une nouvelle version. Elles initialisent les tarifs FR → GA et commissions par défaut uniquement lorsque les tarifs correspondants sont absents ; les configurations existantes, y compris les routes désactivées, ne sont pas écrasées :

```bash
DATABASE_URL="postgresql://<user>:<password>@<host>/<db>?sslmode=require" pnpm db:migrate
```

## 5. Reverse proxy TLS & bascule DNS Cloudflare

1. Configurer un reverse proxy TLS (Caddy, Nginx ou Traefik/Coolify) devant `127.0.0.1:4000` pour `api.<domaine>` (exemple Caddy) :

```caddyfile
api.lambanoconnect.com {
    reverse_proxy 127.0.0.1:4000
}
```

2. Dans le tableau de bord **Cloudflare DNS**, mettre à jour l'enregistrement `A` (ou `CNAME`) pour `api.<domaine>` (ex. `api.lambanoconnect.com`) vers l'adresse IP publique du VPS Hetzner (avec un TTL court de 60 s avant la bascule).
3. Vérifier l'API en HTTPS :

```bash
curl -fsS https://api.<domaine>/health
```

## 6. Rollback

- **Rollback applicatif :** revenir au commit/tag précédent et relancer `docker compose -f docker-compose.prod.yml up -d --build`.
- **Rollback DNS immédiat :** rebasculer l'enregistrement `api.<domaine>` dans Cloudflare vers l'ancien hébergement (TTL 60 s).

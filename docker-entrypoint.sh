#!/usr/bin/env bash
set -euo pipefail

cd /var/www/html

# Configure dynamic PORT for Render
PORT="${PORT:-10000}"
sed -ri "s/Listen 80/Listen ${PORT}/g" /etc/apache2/ports.conf
sed -ri "s/:80>/:${PORT}>/g" /etc/apache2/sites-available/*.conf

# Normalize Render environment variables for Laravel
if [ -n "${DATABASE_URL:-}" ] && [ -z "${DB_URL:-}" ]; then
  export DB_URL="$DATABASE_URL"
  export DB_CONNECTION="${DB_CONNECTION:-pgsql}"
fi

if [ -z "${APP_URL:-}" ] && [ -n "${RENDER_EXTERNAL_URL:-}" ]; then
  export APP_URL="$RENDER_EXTERNAL_URL"
fi

# Ensure APP_KEY is a valid 32-byte base64 key even when generated as an opaque secret
if [ -z "${APP_KEY:-}" ]; then
  APP_KEY="base64:$(php -r 'echo base64_encode(random_bytes(32));')"
  export APP_KEY
elif [[ "$APP_KEY" != base64:* ]] && [ "${#APP_KEY}" -ne 32 ]; then
  APP_KEY="base64:$(printf '%s' "$APP_KEY" | openssl dgst -sha256 -binary | base64)"
  export APP_KEY
fi

# Ensure writable directories and SQLite fallback file if sqlite is used
mkdir -p storage/app/public storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache
if [ "${DB_CONNECTION:-sqlite}" = "sqlite" ] && [ -z "${DB_DATABASE:-}" ]; then
  touch database/database.sqlite
fi
chown -R www-data:www-data storage bootstrap/cache database

# Create public/storage symlink if missing
rm -f public/storage
php artisan storage:link --force || ln -s ../storage/app/public public/storage

# Run database migrations (retry briefly if Postgres is still finishing startup)
for attempt in 1 2 3 4 5; do
  if php artisan migrate --force; then
    break
  fi
  if [ "$attempt" -eq 5 ]; then
    echo "Database migration failed after 5 attempts." >&2
    exit 1
  fi
  echo "Waiting for database before retrying migration ($attempt/5)..."
  sleep 3
done

# Seed initial admin, settings, categories, and starter catalog on first boot only
USER_COUNT="$(php -r "require 'vendor/autoload.php'; \$app = require 'bootstrap/app.php'; \$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap(); echo App\Models\User::count();")"
if [ "$USER_COUNT" = "0" ]; then
  php artisan db:seed --force
fi

# Cache configuration and routes for production performance
php artisan config:cache
php artisan route:cache

exec apache2-foreground

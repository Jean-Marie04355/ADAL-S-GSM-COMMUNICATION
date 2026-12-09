# Stage 1: Build React + Vite frontend
FROM node:22-alpine AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Stage 2: PHP 8.4 + Apache + Laravel backend serving the built frontend
FROM php:8.4-apache-bookworm

RUN apt-get update && apt-get install -y --no-install-recommends \
    git \
    unzip \
    openssl \
    libpq-dev \
    libsqlite3-dev \
    libpng-dev \
    libjpeg62-turbo-dev \
    libwebp-dev \
    libzip-dev \
    libonig-dev \
  && docker-php-ext-configure gd --with-jpeg --with-webp \
  && docker-php-ext-install -j"$(nproc)" pdo pdo_pgsql pdo_sqlite gd zip mbstring opcache \
  && a2enmod rewrite headers \
  && rm -rf /var/lib/apt/lists/*

# Configure PHP upload and execution limits for product & repair photos
RUN { \
    echo "upload_max_filesize=10M"; \
    echo "post_max_size=24M"; \
    echo "memory_limit=256M"; \
  } > /usr/local/etc/php/conf.d/uploads.ini

# Set Apache DocumentRoot to Laravel public/
ENV APACHE_DOCUMENT_ROOT=/var/www/html/public
RUN sed -ri -e 's!/var/www/html!${APACHE_DOCUMENT_ROOT}!g' /etc/apache2/sites-available/*.conf \
  && sed -ri -e 's!/var/www/!${APACHE_DOCUMENT_ROOT}!g' /etc/apache2/apache2.conf /etc/apache2/conf-available/*.conf \
  && sed -ri -e 's/AllowOverride None/AllowOverride All/g' /etc/apache2/apache2.conf

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html

COPY backend/composer.json backend/composer.lock ./
RUN composer install --no-dev --optimize-autoloader --no-interaction --no-scripts

COPY backend/ ./
RUN composer dump-autoload --optimize

# Copy built frontend into Laravel public/ (preserving index.php and placing index.html as spa.html)
COPY --from=frontend-builder /app/frontend/dist/ /tmp/frontend-dist/
RUN mv /tmp/frontend-dist/index.html /var/www/html/public/spa.html \
  && cp -r /tmp/frontend-dist/* /var/www/html/public/ \
  && rm -rf /tmp/frontend-dist

COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN sed -i 's/\r$//' /usr/local/bin/docker-entrypoint.sh \
  && chmod +x /usr/local/bin/docker-entrypoint.sh

EXPOSE 10000

ENTRYPOINT ["docker-entrypoint.sh"]

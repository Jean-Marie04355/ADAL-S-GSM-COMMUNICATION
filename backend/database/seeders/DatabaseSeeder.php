<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use App\Services\SettingService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        app(SettingService::class)->update(SettingService::DEFAULTS);

        User::query()->updateOrCreate(
            ['email' => env('ADMIN_EMAIL', 'admin@adalsgsm.bj')],
            [
                'name' => env('ADMIN_NAME', 'Administrateur'),
                'password' => env('ADMIN_PASSWORD', 'ChangeMe-Adals-2026'),
                'email_verified_at' => now(),
            ],
        );

        $categories = [
            ['Téléphones portables', 'Smartphones neufs et reconditionnés.'],
            ['Accessoires', 'Coques, supports et petits équipements.'],
            ['Pièces détachées', 'Écrans, batteries et pièces de remplacement.'],
            ['Chargeurs et câbles USB', 'Chargeurs, adaptateurs et câbles.'],
            ['Écouteurs', 'Écouteurs filaires et sans fil.'],
            ['Cartes mémoire', 'Cartes microSD et lecteurs.'],
            ['Autres produits', 'Produits complémentaires de téléphonie.'],
        ];

        $ids = [];

        foreach ($categories as $index => [$name, $description]) {
            $category = Category::query()->updateOrCreate(
                ['slug' => Str::slug($name)],
                [
                    'name' => $name,
                    'description' => $description,
                    'is_active' => true,
                    'sort_order' => $index + 1,
                ],
            );
            $ids[$category->slug] = $category->id;
        }

        $products = [
            ['telephones-portables', 'Tecno Spark 20', 'GSM-TEL-001', 'Tecno', 95000, 5, true, 'Téléphone dual SIM, écran 6,6 pouces, batterie longue durée.'],
            ['telephones-portables', 'Samsung Galaxy A06', 'GSM-TEL-002', 'Samsung', 115000, 3, true, 'Smartphone fiable pour les appels, WhatsApp et la photo du quotidien.'],
            ['telephones-portables', 'iPhone 11 reconditionné', 'GSM-TEL-003', 'Apple', 180000, 2, true, 'Appareil vérifié en atelier, batterie testée, prêt à l’emploi.'],
            ['ecouteurs', 'Écouteurs filaires', 'GSM-ECO-001', 'Oraimo', 3500, 20, false, 'Écouteurs avec micro, compatibles prise jack 3,5 mm.'],
            ['chargeurs-et-cables-usb', 'Chargeur USB-C 25W', 'GSM-CHG-001', 'Samsung', 7000, 15, false, 'Charge rapide pour téléphones USB-C.'],
            ['chargeurs-et-cables-usb', 'Câble USB-C', 'GSM-CHG-002', null, 2500, 30, false, 'Câble de charge et de transfert, 1 mètre.'],
            ['cartes-memoire', 'Carte mémoire 64 Go', 'GSM-MEM-001', 'SanDisk', 8000, 12, false, 'Carte microSD 64 Go pour photos et applications.'],
            ['pieces-detachees', 'Écran de remplacement', 'GSM-PCE-001', null, 25000, 4, false, 'Écran de rechange. Le modèle exact est confirmé au comptoir.'],
            ['accessoires', 'Coque de protection', 'GSM-ACC-001', null, 3000, 0, false, 'Coque souple. Indiquez le modèle de téléphone lors de la commande.'],
        ];

        foreach ($products as [$slug, $name, $reference, $brand, $price, $quantity, $featured, $description]) {
            Product::query()->updateOrCreate(
                ['reference' => $reference],
                [
                    'category_id' => $ids[$slug],
                    'name' => $name,
                    'slug' => Str::slug($name),
                    'brand' => $brand,
                    'description' => $description,
                    'price' => $price,
                    'quantity' => $quantity,
                    'is_available' => $quantity > 0,
                    'is_featured' => $featured,
                    'is_archived' => false,
                ],
            );
        }
    }
}

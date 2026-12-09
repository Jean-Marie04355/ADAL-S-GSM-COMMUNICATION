<?php

namespace App\Services;

use App\Models\Setting;
use App\Support\PublicMedia;

class SettingService
{
    public const DEFAULTS = [
        'company_name' => "ADAIS'S GSM Communication",
        'slogan' => 'La qualité est notre priorité.',
        'about' => "ADAIS'S GSM Communication répare et vend des téléphones, des pièces et des accessoires à Lokokoukome Vodoun-honto. Chaque appareil est vérifié, et chaque client est reçu avec le même soin.",
        'phone' => '96 84 22 27',
        'whatsapp' => '91 54 14 36',
        'address' => 'Lokokoukome Vodoun-honto, 2e carrefour après la pharmacie Agblangandan',
        'hours' => '',
        'delivery_fee' => '0',
        'delivery_zones' => '',
        'logo_path' => '',
    ];

    public function get(string $key, ?string $default = null): string
    {
        $value = Setting::query()->where('key', $key)->value('value');

        if ($value === null || $value === '') {
            return $default ?? (self::DEFAULTS[$key] ?? '');
        }

        return $value;
    }

    public function publicPayload(): array
    {
        $data = [];

        foreach (self::DEFAULTS as $key => $default) {
            $data[$key] = $this->get($key, $default);
        }

        $data['logo_url'] = PublicMedia::url($data['logo_path'] !== '' ? $data['logo_path'] : null);
        $data['delivery_fee'] = (int) $data['delivery_fee'];
        unset($data['logo_path']);

        return $data;
    }

    public function update(array $values): void
    {
        foreach ($values as $key => $value) {
            if (! array_key_exists($key, self::DEFAULTS)) {
                continue;
            }

            Setting::query()->updateOrCreate(
                ['key' => $key],
                ['value' => $value === null ? '' : (string) $value],
            );
        }
    }
}

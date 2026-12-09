<?php

namespace App\Enums;

enum DeviceType: string
{
    case Phone = 'telephone';
    case Tablet = 'tablette';
    case Other = 'autre';

    public function label(): string
    {
        return match ($this) {
            self::Phone => 'Téléphone',
            self::Tablet => 'Tablette',
            self::Other => 'Autre',
        };
    }
}

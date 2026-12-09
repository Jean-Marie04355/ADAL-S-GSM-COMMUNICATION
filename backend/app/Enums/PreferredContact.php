<?php

namespace App\Enums;

enum PreferredContact: string
{
    case Whatsapp = 'whatsapp';
    case Phone = 'telephone';

    public function label(): string
    {
        return match ($this) {
            self::Whatsapp => 'WhatsApp',
            self::Phone => 'Téléphone',
        };
    }
}

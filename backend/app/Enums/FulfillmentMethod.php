<?php

namespace App\Enums;

enum FulfillmentMethod: string
{
    case Pickup = 'retrait';
    case Delivery = 'livraison';

    public function label(): string
    {
        return match ($this) {
            self::Pickup => 'Retrait en boutique',
            self::Delivery => 'Livraison',
        };
    }
}

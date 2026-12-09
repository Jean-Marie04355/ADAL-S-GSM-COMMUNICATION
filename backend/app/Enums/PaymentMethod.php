<?php

namespace App\Enums;

enum PaymentMethod: string
{
    case Shop = 'boutique';
    case Delivery = 'livraison';
    case MobileMoney = 'mobile_money';

    public function label(): string
    {
        return match ($this) {
            self::Shop => 'Paiement en boutique',
            self::Delivery => 'Paiement à la livraison',
            self::MobileMoney => 'Mobile Money',
        };
    }
}

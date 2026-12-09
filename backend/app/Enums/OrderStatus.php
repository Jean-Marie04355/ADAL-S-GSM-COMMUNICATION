<?php

namespace App\Enums;

enum OrderStatus: string
{
    case Pending = 'en_attente';
    case Confirmed = 'confirmee';
    case Preparing = 'en_preparation';
    case Ready = 'prete';
    case Shipping = 'en_livraison';
    case Completed = 'terminee';
    case Cancelled = 'annulee';

    public function label(): string
    {
        return match ($this) {
            self::Pending => 'En attente',
            self::Confirmed => 'Confirmée',
            self::Preparing => 'En préparation',
            self::Ready => 'Prête',
            self::Shipping => 'En livraison',
            self::Completed => 'Terminée',
            self::Cancelled => 'Annulée',
        };
    }
}

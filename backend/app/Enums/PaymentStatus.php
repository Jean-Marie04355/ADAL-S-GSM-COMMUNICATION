<?php

namespace App\Enums;

enum PaymentStatus: string
{
    case Pending = 'en_attente';
    case Paid = 'paye';
    case Failed = 'echoue';
    case Refunded = 'rembourse';

    public function label(): string
    {
        return match ($this) {
            self::Pending => 'En attente',
            self::Paid => 'Payé',
            self::Failed => 'Échoué',
            self::Refunded => 'Remboursé',
        };
    }
}

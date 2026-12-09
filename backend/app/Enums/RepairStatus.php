<?php

namespace App\Enums;

enum RepairStatus: string
{
    case NewRequest = 'nouvelle';
    case Review = 'en_examen';
    case AwaitingDropoff = 'en_attente_depot';
    case Diagnosis = 'en_diagnostic';
    case QuoteSent = 'devis_envoye';
    case AwaitingApproval = 'en_attente_accord';
    case InRepair = 'en_reparation';
    case Repaired = 'reparee';
    case Returned = 'restituee';
    case Refused = 'refusee';
    case Cancelled = 'annulee';

    public function label(): string
    {
        return match ($this) {
            self::NewRequest => 'Nouvelle demande',
            self::Review => 'En examen',
            self::AwaitingDropoff => 'En attente de dépôt',
            self::Diagnosis => 'En diagnostic',
            self::QuoteSent => 'Devis envoyé',
            self::AwaitingApproval => "En attente d'accord du client",
            self::InRepair => 'En réparation',
            self::Repaired => 'Réparée',
            self::Returned => 'Restituée',
            self::Refused => 'Refusée',
            self::Cancelled => 'Annulée',
        };
    }
}

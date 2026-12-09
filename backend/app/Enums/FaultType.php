<?php

namespace App\Enums;

enum FaultType: string
{
    case Screen = 'ecran';
    case Battery = 'batterie';
    case Charging = 'charge';
    case Power = 'allumage';
    case Sound = 'son';
    case Software = 'logiciel';
    case Network = 'reseau';
    case Other = 'autre';

    public function label(): string
    {
        return match ($this) {
            self::Screen => 'Écran cassé',
            self::Battery => 'Batterie défectueuse',
            self::Charging => 'Problème de charge',
            self::Power => 'Téléphone qui ne s’allume plus',
            self::Sound => 'Problème de son',
            self::Software => 'Problème logiciel',
            self::Network => 'Problème de réseau',
            self::Other => 'Autre panne',
        };
    }
}

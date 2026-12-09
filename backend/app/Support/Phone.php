<?php

namespace App\Support;

class Phone
{
    public static function normalize(string $phone): string
    {
        $digits = preg_replace('/\D+/', '', $phone) ?? '';

        if (str_starts_with($digits, '00229')) {
            $digits = substr($digits, 2);
        }

        if (str_starts_with($digits, '229') && strlen($digits) >= 11) {
            return substr($digits, 0, 11);
        }

        if (strlen($digits) === 8) {
            return '229'.$digits;
        }

        return $digits;
    }

    public static function isValid(string $phone): bool
    {
        return (bool) preg_match('/^229\d{8}$/', self::normalize($phone));
    }
}

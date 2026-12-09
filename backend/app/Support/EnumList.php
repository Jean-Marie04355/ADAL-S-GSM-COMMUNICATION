<?php

namespace App\Support;

use BackedEnum;

class EnumList
{
    /**
     * @param  class-string<BackedEnum>  $enum
     * @return array<int, array{value: string, label: string}>
     */
    public static function pairs(string $enum): array
    {
        return array_map(
            fn (BackedEnum $case) => [
                'value' => $case->value,
                'label' => $case->label(),
            ],
            $enum::cases(),
        );
    }
}

<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RepairQuote extends Model
{
    protected $fillable = [
        'repair_request_id',
        'diagnosis',
        'amount',
        'notes',
        'sent_at',
        'accepted_at',
        'user_id',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'integer',
            'sent_at' => 'datetime',
            'accepted_at' => 'datetime',
        ];
    }

    public function repairRequest(): BelongsTo
    {
        return $this->belongsTo(RepairRequest::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}

<?php

namespace App\Models;

use App\Enums\DeviceType;
use App\Enums\FaultType;
use App\Enums\PreferredContact;
use App\Enums\RepairStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class RepairRequest extends Model
{
    protected $fillable = [
        'reference',
        'customer_id',
        'device_brand',
        'device_model',
        'device_type',
        'fault_type',
        'description',
        'photo_path',
        'preferred_contact',
        'status',
        'diagnosis',
        'quote_amount',
        'quote_notes',
        'customer_approved_at',
        'cost',
    ];

    protected function casts(): array
    {
        return [
            'device_type' => DeviceType::class,
            'fault_type' => FaultType::class,
            'preferred_contact' => PreferredContact::class,
            'status' => RepairStatus::class,
            'quote_amount' => 'integer',
            'cost' => 'integer',
            'customer_approved_at' => 'datetime',
        ];
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function quotes(): HasMany
    {
        return $this->hasMany(RepairQuote::class)->orderBy('id');
    }

    public function histories(): HasMany
    {
        return $this->hasMany(RepairStatusHistory::class)->orderBy('id');
    }
}

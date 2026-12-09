<?php

namespace App\Http\Resources;

use App\Support\PublicMedia;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class RepairResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'reference' => $this->reference,
            'created_at' => $this->created_at?->toIso8601String(),
            'device_brand' => $this->device_brand,
            'device_model' => $this->device_model,
            'device_type' => [
                'value' => $this->device_type->value,
                'label' => $this->device_type->label(),
            ],
            'fault_type' => [
                'value' => $this->fault_type->value,
                'label' => $this->fault_type->label(),
            ],
            'description' => $this->description,
            'photo_url' => PublicMedia::url($this->photo_path),
            'preferred_contact' => [
                'value' => $this->preferred_contact->value,
                'label' => $this->preferred_contact->label(),
            ],
            'status' => [
                'value' => $this->status->value,
                'label' => $this->status->label(),
            ],
            'diagnosis' => $this->diagnosis,
            'quote_amount' => $this->quote_amount,
            'quote_notes' => $this->quote_notes,
            'customer_approved_at' => $this->customer_approved_at?->toIso8601String(),
            'cost' => $this->cost,
            'customer' => $this->customer ? [
                'id' => $this->customer->id,
                'first_name' => $this->customer->first_name,
                'last_name' => $this->customer->last_name,
                'full_name' => $this->customer->full_name,
                'phone' => $this->customer->phone,
                'email' => $this->customer->email,
            ] : null,
            'quotes' => $this->quotes->map(fn ($quote) => [
                'id' => $quote->id,
                'diagnosis' => $quote->diagnosis,
                'amount' => $quote->amount,
                'notes' => $quote->notes,
                'sent_at' => $quote->sent_at?->toIso8601String(),
                'accepted_at' => $quote->accepted_at?->toIso8601String(),
                'user' => $quote->user?->name,
            ])->values(),
            'histories' => $this->histories->map(fn ($history) => [
                'id' => $history->id,
                'status' => [
                    'value' => $history->status->value,
                    'label' => $history->status->label(),
                ],
                'note' => $history->note,
                'user' => $history->user?->name,
                'created_at' => $history->created_at?->toIso8601String(),
            ])->values(),
        ];
    }
}

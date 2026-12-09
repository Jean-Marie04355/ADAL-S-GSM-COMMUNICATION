<?php

namespace App\Http\Resources;

use App\Support\PublicMedia;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class OrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'reference' => $this->reference,
            'created_at' => $this->created_at?->toIso8601String(),
            'subtotal' => $this->subtotal,
            'delivery_fee' => $this->delivery_fee,
            'total' => $this->total,
            'comment' => $this->comment,
            'fulfillment_method' => [
                'value' => $this->fulfillment_method->value,
                'label' => $this->fulfillment_method->label(),
            ],
            'payment_method' => [
                'value' => $this->payment_method->value,
                'label' => $this->payment_method->label(),
            ],
            'payment_status' => [
                'value' => $this->payment_status->value,
                'label' => $this->payment_status->label(),
            ],
            'status' => [
                'value' => $this->status->value,
                'label' => $this->status->label(),
            ],
            'customer' => $this->customer ? [
                'id' => $this->customer->id,
                'first_name' => $this->customer->first_name,
                'last_name' => $this->customer->last_name,
                'full_name' => $this->customer->full_name,
                'phone' => $this->customer->phone,
                'email' => $this->customer->email,
            ] : null,
            'address' => $this->address ? [
                'line' => $this->address->line,
                'city' => $this->address->city,
            ] : null,
            'items' => $this->items->map(function ($item) {
                $product = $item->relationLoaded('product') ? $item->product : null;
                $primaryImage = $product?->relationLoaded('images')
                    ? ($product->images->firstWhere('is_primary', true) ?? $product->images->first())
                    : null;

                return [
                    'id' => $item->id,
                    'product_id' => $item->product_id,
                    'name' => $item->product_name,
                    'brand' => $product?->brand,
                    'category' => $product?->relationLoaded('category') ? $product->category?->name : null,
                    'image_url' => PublicMedia::url($primaryImage?->path),
                    'reference' => $item->product_reference,
                    'unit_price' => $item->unit_price,
                    'quantity' => $item->quantity,
                    'line_total' => $item->line_total,
                ];
            })->values(),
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

<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CustomerResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'first_name' => $this->first_name,
            'last_name' => $this->last_name,
            'full_name' => $this->full_name,
            'phone' => $this->phone,
            'email' => $this->email,
            'orders_count' => $this->orders_count ?? $this->orders()->count(),
            'repairs_count' => $this->repairs_count ?? $this->repairs()->count(),
            'orders' => OrderResource::collection($this->whenLoaded('orders')),
            'repairs' => RepairResource::collection($this->whenLoaded('repairs')),
        ];
    }
}

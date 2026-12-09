<?php

namespace App\Http\Resources;

use App\Support\PublicMedia;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'reference' => $this->reference,
            'brand' => $this->brand,
            'description' => $this->description,
            'price' => $this->price,
            'quantity' => $this->quantity,
            'is_available' => $this->is_available,
            'is_featured' => $this->is_featured,
            'is_archived' => $this->is_archived,
            'can_order' => $this->canBeOrdered(),
            'category' => $this->category ? [
                'id' => $this->category->id,
                'name' => $this->category->name,
                'slug' => $this->category->slug,
            ] : null,
            'images' => $this->images->map(fn ($image) => [
                'id' => $image->id,
                'url' => PublicMedia::url($image->path),
                'is_primary' => $image->is_primary,
            ])->values(),
        ];
    }
}

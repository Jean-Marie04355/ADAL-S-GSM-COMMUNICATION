<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\StockMovement;
use App\Support\PublicMedia;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class ProductController extends Controller
{
    public function index(Request $request)
    {
        $query = Product::query()->with(['category', 'images']);

        if ($request->boolean('archived')) {
            $query->where('is_archived', true);
        } else {
            $query->where('is_archived', false);
        }

        if ($request->input('stock') === 'rupture') {
            $query->where(function ($builder) {
                $builder->where('quantity', 0)->orWhere('is_available', false);
            });
        } elseif ($request->input('stock') === 'low') {
            $query->where('quantity', '<', DashboardController::LOW_STOCK_THRESHOLD)
                ->orderBy('quantity');
        }

        if ($search = trim((string) $request->input('q', ''))) {
            $query->where(function ($builder) use ($search) {
                $builder->where('name', 'like', "%{$search}%")
                    ->orWhere('brand', 'like', "%{$search}%")
                    ->orWhere('reference', 'like', "%{$search}%");
            });
        }

        if ($request->filled('category_id')) {
            $query->where('category_id', (int) $request->input('category_id'));
        }

        return ProductResource::collection($query->latest('id')->paginate(12)->withQueryString());
    }

    public function show(Product $product)
    {
        return new ProductResource($product->load(['category', 'images']));
    }

    public function store(Request $request)
    {
        $data = $this->validated($request);

        $product = DB::transaction(function () use ($request, $data) {
            $product = Product::query()->create([
                ...$data,
                'slug' => $this->slug($data['name']),
                'reference' => $this->reference($data['reference'] ?? null),
            ]);

            $this->recordStock($product, 0, $product->quantity, $request->user()->id);
            $this->storeImages($product, $request);

            return $product;
        });

        return (new ProductResource($product->load(['category', 'images'])))->response()->setStatusCode(201);
    }

    public function update(Request $request, Product $product)
    {
        $data = $this->validated($request);

        $product = DB::transaction(function () use ($request, $data, $product) {
            $before = $product->quantity;
            $product->fill([
                ...$data,
                'slug' => $this->slug($data['name'], $product->id),
                'reference' => $this->reference($data['reference'] ?? null, $product->id),
            ]);
            $product->save();
            $this->recordStock($product, $before, $product->quantity, $request->user()->id);
            $this->storeImages($product, $request);

            return $product;
        });

        return new ProductResource($product->load(['category', 'images']));
    }

    public function restock(Request $request, Product $product)
    {
        $data = $request->validate([
            'quantity_added' => ['required', 'integer', 'min:1', 'max:100000'],
            'note' => ['nullable', 'string', 'max:500'],
            'make_available' => ['sometimes', 'boolean'],
        ], [
            'quantity_added.required' => 'Indiquez la quantité à ajouter.',
            'quantity_added.min' => 'La quantité ajoutée doit être d’au moins 1.',
        ]);

        $updated = DB::transaction(function () use ($request, $product, $data) {
            $locked = Product::query()->lockForUpdate()->findOrFail($product->id);
            $added = (int) $data['quantity_added'];
            $locked->quantity += $added;

            if ($request->boolean('make_available', true) && ! $locked->is_archived && $locked->quantity > 0) {
                $locked->is_available = true;
            }

            $locked->save();

            StockMovement::query()->create([
                'product_id' => $locked->id,
                'quantity_delta' => $added,
                'quantity_after' => $locked->quantity,
                'reason' => 'reapprovisionnement',
                'user_id' => $request->user()?->id,
                'note' => isset($data['note']) && trim($data['note']) !== '' ? trim($data['note']) : null,
            ]);

            return $locked;
        });

        return new ProductResource($updated->load(['category', 'images']));
    }

    public function destroy(Product $product)
    {
        if ($product->orderItems()->exists()) {
            $product->update([
                'is_archived' => true,
                'is_available' => false,
            ]);

            return response()->json([
                'archived' => true,
                'message' => 'Le produit est lié à des commandes. Il a été archivé.',
            ]);
        }

        foreach ($product->images as $image) {
            PublicMedia::delete($image->path);
        }

        $product->delete();

        return response()->json([
            'archived' => false,
            'message' => 'Produit supprimé.',
        ]);
    }

    public function destroyImage(ProductImage $image)
    {
        $productId = $image->product_id;
        $wasPrimary = $image->is_primary;
        PublicMedia::delete($image->path);
        $image->delete();

        if ($wasPrimary) {
            $next = ProductImage::query()->where('product_id', $productId)->orderBy('sort_order')->first();

            if ($next) {
                $next->update(['is_primary' => true]);
            }
        }

        return response()->json(['message' => 'Image supprimée.']);
    }

    private function validated(Request $request): array
    {
        $data = $request->validate([
            'category_id' => ['required', 'integer', 'exists:categories,id'],
            'name' => ['required', 'string', 'max:160'],
            'reference' => ['nullable', 'string', 'max:40'],
            'brand' => ['nullable', 'string', 'max:80'],
            'description' => ['nullable', 'string', 'max:5000'],
            'price' => ['required', 'integer', 'min:0'],
            'quantity' => ['required', 'integer', 'min:0'],
        ]);

        return [
            'category_id' => (int) $data['category_id'],
            'name' => trim($data['name']),
            'reference' => $data['reference'] ?? null,
            'brand' => isset($data['brand']) ? trim($data['brand']) : null,
            'description' => $data['description'] ?? null,
            'price' => (int) $data['price'],
            'quantity' => (int) $data['quantity'],
            'is_available' => $request->boolean('is_available') && (int) $data['quantity'] > 0,
            'is_featured' => $request->boolean('is_featured'),
            'is_archived' => $request->boolean('is_archived'),
        ];
    }

    private function storeImages(Product $product, Request $request): void
    {
        $files = $request->file('images');

        if (! $files) {
            $files = $request->file('images[]');
        }

        if (! $files) {
            return;
        }

        if ($files instanceof UploadedFile) {
            $files = [$files];
        }

        if (! is_array($files)) {
            throw ValidationException::withMessages([
                'images' => 'Le champ images doit contenir une liste de fichiers.',
            ]);
        }

        Validator::make(
            ['images' => $files],
            [
                'images' => ['array', 'max:6'],
                'images.*' => ['image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
            ],
            [
                'images.*.image' => 'Chaque fichier doit être une image JPG, PNG ou WebP.',
                'images.*.max' => 'Chaque image ne doit pas dépasser 4 Mo.',
            ],
        )->validate();

        $sort = (int) $product->images()->max('sort_order');

        foreach ($files as $file) {
            $sort++;
            $hasPrimary = $product->images()->where('is_primary', true)->exists();
            $product->images()->create([
                'path' => PublicMedia::store($file, 'products'),
                'is_primary' => ! $hasPrimary,
                'sort_order' => $sort,
            ]);
        }
    }

    private function recordStock(Product $product, int $before, int $after, ?int $userId): void
    {
        if ($before === $after) {
            return;
        }

        StockMovement::query()->create([
            'product_id' => $product->id,
            'quantity_delta' => $after - $before,
            'quantity_after' => $after,
            'reason' => 'ajustement',
            'user_id' => $userId,
        ]);
    }

    private function slug(string $name, ?int $ignoreId = null): string
    {
        $base = Str::slug($name) ?: 'produit';
        $slug = $base;
        $index = 2;

        while (
            Product::query()
                ->where('slug', $slug)
                ->when($ignoreId, fn ($query) => $query->where('id', '!=', $ignoreId))
                ->exists()
        ) {
            $slug = $base.'-'.$index;
            $index++;
        }

        return $slug;
    }

    private function reference(?string $reference, ?int $ignoreId = null): string
    {
        $reference = strtoupper(trim((string) $reference));

        if ($reference === '') {
            do {
                $reference = 'GSM-'.strtoupper(Str::random(5));
            } while (Product::query()->where('reference', $reference)->exists());

            return $reference;
        }

        $exists = Product::query()
            ->where('reference', $reference)
            ->when($ignoreId, fn ($query) => $query->where('id', '!=', $ignoreId))
            ->exists();

        if ($exists) {
            throw ValidationException::withMessages([
                'reference' => 'Cette référence est déjà utilisée.',
            ]);
        }

        return $reference;
    }
}

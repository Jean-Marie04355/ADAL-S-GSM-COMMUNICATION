<?php

namespace App\Http\Controllers\Api;

use App\Enums\DeviceType;
use App\Enums\FaultType;
use App\Enums\FulfillmentMethod;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\PreferredContact;
use App\Enums\RepairStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Category;
use App\Models\Product;
use App\Services\SettingService;
use App\Support\EnumList;
use Illuminate\Http\Request;

class CatalogController extends Controller
{
    public function settings(SettingService $settings)
    {
        return response()->json($settings->publicPayload());
    }

    public function meta()
    {
        return response()->json([
            'order_statuses' => EnumList::pairs(OrderStatus::class),
            'repair_statuses' => EnumList::pairs(RepairStatus::class),
            'payment_statuses' => EnumList::pairs(PaymentStatus::class),
            'payment_methods' => EnumList::pairs(PaymentMethod::class),
            'fulfillment_methods' => EnumList::pairs(FulfillmentMethod::class),
            'fault_types' => EnumList::pairs(FaultType::class),
            'device_types' => EnumList::pairs(DeviceType::class),
            'contact_methods' => EnumList::pairs(PreferredContact::class),
        ]);
    }

    public function categories()
    {
        $categories = Category::query()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get(['id', 'name', 'slug', 'description']);

        return response()->json($categories);
    }

    public function products(Request $request)
    {
        $query = Product::query()->with(['category', 'images']);

        if ($request->filled('ids')) {
            $ids = collect(explode(',', (string) $request->input('ids')))
                ->map(fn ($id) => (int) $id)
                ->filter()
                ->unique()
                ->values();
            $query->whereIn('id', $ids);
        } else {
            $query->where('is_archived', false);
        }

        if ($search = trim((string) $request->input('q', ''))) {
            $query->where(function ($builder) use ($search) {
                $builder->where('name', 'like', "%{$search}%")
                    ->orWhere('brand', 'like', "%{$search}%")
                    ->orWhere('reference', 'like', "%{$search}%");
            });
        }

        if ($category = trim((string) $request->input('category', ''))) {
            $query->whereHas('category', fn ($builder) => $builder->where('slug', $category));
        }

        if ($request->boolean('featured')) {
            $query->where('is_featured', true);
        }

        $perPage = min(48, max(1, (int) $request->input('per_page', 12)));

        return ProductResource::collection(
            $query->latest('id')->paginate($perPage)->withQueryString()
        );
    }

    public function show(Product $product)
    {
        if ($product->is_archived) {
            abort(404);
        }

        return new ProductResource($product->load(['category', 'images']));
    }
}

<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Services\OrderService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class OrderAdminController extends Controller
{
    public function index(Request $request)
    {
        $query = $this->filteredQuery($request);

        return OrderResource::collection($query->latest('id')->paginate(12)->withQueryString());
    }

    public function salesReport(Request $request)
    {
        $request->validate([
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
        ]);

        $query = $this->filteredQuery($request);

        if (! $request->filled('status')) {
            $query->where('status', '!=', OrderStatus::Cancelled);
        }

        $orders = $query->latest('id')->get();

        $summary = [
            'orders_count' => $orders->count(),
            'items_count' => (int) $orders->sum(fn (Order $order) => $order->items->sum('quantity')),
            'subtotal_sum' => (int) $orders->sum('subtotal'),
            'delivery_fee_sum' => (int) $orders->sum('delivery_fee'),
            'total_sum' => (int) $orders->sum('total'),
            'completed_total_sum' => (int) $orders->where('status', OrderStatus::Completed)->sum('total'),
            'paid_total_sum' => (int) $orders->where('payment_status', PaymentStatus::Paid)->sum('total'),
        ];

        return response()->json([
            'summary' => $summary,
            'orders' => OrderResource::collection($orders)->resolve(),
        ]);
    }

    public function show(Order $order)
    {
        return new OrderResource($order->load(['items.product.category', 'items.product.images', 'customer', 'address', 'histories.user']));
    }

    public function update(Request $request, Order $order, OrderService $orders)
    {
        $data = $request->validate([
            'status' => ['required', Rule::enum(OrderStatus::class)],
            'payment_status' => ['nullable', Rule::enum(PaymentStatus::class)],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);

        $updated = $orders->update(
            $order,
            OrderStatus::from($data['status']),
            isset($data['payment_status']) ? PaymentStatus::from($data['payment_status']) : null,
            $data['note'] ?? null,
            $request->user(),
        );

        return new OrderResource($updated);
    }

    private function filteredQuery(Request $request): Builder
    {
        $query = Order::query()->with(['items.product.category', 'items.product.images', 'customer', 'address', 'histories']);

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        if ($from = $request->input('from')) {
            $query->whereDate('created_at', '>=', $from);
        }

        if ($to = $request->input('to')) {
            $query->whereDate('created_at', '<=', $to);
        }

        if ($search = trim((string) $request->input('q', ''))) {
            $query->where(function ($builder) use ($search) {
                $builder->where('reference', 'like', "%{$search}%")
                    ->orWhereHas('customer', function ($customers) use ($search) {
                        $customers->where('phone', 'like', "%{$search}%")
                            ->orWhere('first_name', 'like', "%{$search}%")
                            ->orWhere('last_name', 'like', "%{$search}%");
                    });
            });
        }

        return $query;
    }
}

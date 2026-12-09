<?php

namespace App\Services;

use App\Enums\FulfillmentMethod;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Models\Customer;
use App\Models\Order;
use App\Models\OrderStatusHistory;
use App\Models\Product;
use App\Models\StockMovement;
use App\Models\User;
use App\Support\Phone;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class OrderService
{
    public function __construct(private readonly SettingService $settings) {}

    public function place(array $data): Order
    {
        return DB::transaction(function () use ($data) {
            $requested = collect($data['items'])->values();

            if ($requested->isEmpty()) {
                throw ValidationException::withMessages([
                    'items' => 'La commande doit contenir au moins un produit.',
                ]);
            }

            $products = Product::query()
                ->whereIn('id', $requested->pluck('product_id'))
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $lines = [];
            $subtotal = 0;

            foreach ($requested as $index => $item) {
                $product = $products->get($item['product_id']);
                $quantity = (int) $item['quantity'];

                if (! $product || ! $product->canBeOrdered()) {
                    throw ValidationException::withMessages([
                        "items.$index.product_id" => 'Ce produit n’est pas disponible à la commande.',
                    ]);
                }

                if ($quantity < 1) {
                    throw ValidationException::withMessages([
                        "items.$index.quantity" => 'La quantité commandée doit être positive.',
                    ]);
                }

                if ($quantity > $product->quantity) {
                    throw ValidationException::withMessages([
                        "items.$index.quantity" => "Stock insuffisant pour {$product->name}. Disponible : {$product->quantity}.",
                    ]);
                }

                $lineTotal = $product->price * $quantity;
                $subtotal += $lineTotal;
                $lines[] = [
                    'product' => $product,
                    'quantity' => $quantity,
                    'line_total' => $lineTotal,
                ];
            }

            $fulfillment = FulfillmentMethod::from($data['fulfillment_method']);
            $deliveryFee = $fulfillment === FulfillmentMethod::Delivery
                ? (int) $this->settings->get('delivery_fee', '0')
                : 0;

            $customer = $this->customer($data);
            $addressId = null;

            if ($fulfillment === FulfillmentMethod::Delivery) {
                $address = $customer->addresses()->create([
                    'line' => $data['address'],
                    'city' => $data['city'] ?? null,
                ]);
                $addressId = $address->id;
            }

            $order = Order::query()->create([
                'reference' => $this->reference(),
                'customer_id' => $customer->id,
                'address_id' => $addressId,
                'fulfillment_method' => $fulfillment,
                'delivery_fee' => $deliveryFee,
                'subtotal' => $subtotal,
                'total' => $subtotal + $deliveryFee,
                'payment_method' => PaymentMethod::from($data['payment_method']),
                'payment_status' => PaymentStatus::Pending,
                'status' => OrderStatus::Pending,
                'comment' => $data['comment'] ?? null,
            ]);

            foreach ($lines as $line) {
                $product = $line['product'];

                $order->items()->create([
                    'product_id' => $product->id,
                    'product_name' => $product->name,
                    'product_reference' => $product->reference,
                    'unit_price' => $product->price,
                    'quantity' => $line['quantity'],
                    'line_total' => $line['line_total'],
                ]);

                $product->quantity -= $line['quantity'];

                if ($product->quantity === 0) {
                    $product->is_available = false;
                }

                $product->save();

                StockMovement::query()->create([
                    'product_id' => $product->id,
                    'quantity_delta' => -$line['quantity'],
                    'quantity_after' => $product->quantity,
                    'reason' => 'vente',
                    'order_id' => $order->id,
                ]);
            }

            $this->history($order, OrderStatus::Pending, 'Commande enregistrée.', null);

            return $order->load(['items', 'customer', 'address', 'histories']);
        });
    }

    public function update(Order $order, OrderStatus $status, ?PaymentStatus $paymentStatus, ?string $note, ?User $user): Order
    {
        return DB::transaction(function () use ($order, $status, $paymentStatus, $note, $user) {
            $order = Order::query()->with('items')->lockForUpdate()->findOrFail($order->id);

            if ($order->status === OrderStatus::Cancelled && $status !== OrderStatus::Cancelled) {
                throw ValidationException::withMessages([
                    'status' => 'Une commande annulée ne peut pas être réactivée.',
                ]);
            }

            if ($paymentStatus && $order->payment_status !== $paymentStatus) {
                $order->payment_status = $paymentStatus;
            }

            if ($order->status !== $status) {
                if ($status === OrderStatus::Cancelled && ! $order->stock_restored) {
                    $this->restoreStock($order, $user);
                    $order->stock_restored = true;
                }

                $order->status = $status;
                $order->save();
                $this->history($order, $status, $note, $user?->id);
            } else {
                $order->save();

                if ($note) {
                    $this->history($order, $order->status, $note, $user?->id);
                }
            }

            return $order->fresh(['items.product.category', 'items.product.images', 'customer', 'address', 'histories.user']);
        });
    }

    public function findForTracking(string $reference, string $phone): ?Order
    {
        return Order::query()
            ->with(['items', 'histories.user', 'address', 'customer'])
            ->where('reference', strtoupper(trim($reference)))
            ->whereHas('customer', fn ($query) => $query->where('phone', Phone::normalize($phone)))
            ->first();
    }

    public function confirmReceipt(string $reference, string $phone, ?string $note = null): ?Order
    {
        return DB::transaction(function () use ($reference, $phone, $note) {
            $order = Order::query()
                ->where('reference', strtoupper(trim($reference)))
                ->whereHas('customer', fn ($query) => $query->where('phone', Phone::normalize($phone)))
                ->lockForUpdate()
                ->first();

            if (! $order) {
                return null;
            }

            if ($order->status === OrderStatus::Cancelled) {
                throw ValidationException::withMessages([
                    'status' => 'Une commande annulée ne peut pas être confirmée.',
                ]);
            }

            if ($order->status === OrderStatus::Completed) {
                throw ValidationException::withMessages([
                    'status' => 'La réception de cette commande a déjà été confirmée.',
                ]);
            }

            $cleanNote = trim((string) $note);
            $historyNote = $cleanNote !== ''
                ? "Réception confirmée par le client : {$cleanNote}"
                : 'Réception confirmée par le client.';

            $order->status = OrderStatus::Completed;
            $order->save();
            $this->history($order, OrderStatus::Completed, $historyNote, null);

            return $order->fresh(['items', 'histories.user', 'address', 'customer']);
        });
    }

    private function customer(array $data): Customer
    {
        $customer = Customer::query()->firstOrNew([
            'phone' => Phone::normalize($data['phone']),
        ]);

        $customer->fill([
            'first_name' => trim($data['first_name']),
            'last_name' => trim($data['last_name']),
            'email' => $data['email'] ?? $customer->email,
        ]);
        $customer->save();

        return $customer;
    }

    private function restoreStock(Order $order, ?User $user): void
    {
        foreach ($order->items as $item) {
            if (! $item->product_id) {
                continue;
            }

            $product = Product::query()->lockForUpdate()->find($item->product_id);

            if (! $product) {
                continue;
            }

            $product->quantity += $item->quantity;

            if ($product->quantity > 0) {
                $product->is_available = true;
            }

            $product->save();

            StockMovement::query()->create([
                'product_id' => $product->id,
                'quantity_delta' => $item->quantity,
                'quantity_after' => $product->quantity,
                'reason' => 'annulation',
                'order_id' => $order->id,
                'user_id' => $user?->id,
            ]);
        }
    }

    private function history(Order $order, OrderStatus $status, ?string $note, ?int $userId): void
    {
        OrderStatusHistory::query()->create([
            'order_id' => $order->id,
            'status' => $status,
            'note' => $note,
            'user_id' => $userId,
        ]);
    }

    private function reference(): string
    {
        do {
            $reference = 'CMD-'.now()->format('Ymd').'-'.strtoupper(Str::random(4));
        } while (Order::query()->where('reference', $reference)->exists());

        return $reference;
    }
}

<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\OrderStatus;
use App\Enums\RepairStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Http\Resources\ProductResource;
use App\Http\Resources\RepairResource;
use App\Models\Order;
use App\Models\OrderStatusHistory;
use App\Models\Product;
use App\Models\RepairRequest;
use App\Services\SettingService;
use Illuminate\Support\Collection;

class DashboardController extends Controller
{
    public const LOW_STOCK_THRESHOLD = 5;

    public function __invoke(SettingService $settings)
    {
        $inProgress = [
            RepairStatus::Review,
            RepairStatus::AwaitingDropoff,
            RepairStatus::Diagnosis,
            RepairStatus::QuoteSent,
            RepairStatus::AwaitingApproval,
            RepairStatus::InRepair,
        ];

        $latestOrders = Order::query()
            ->with(['items', 'customer', 'address', 'histories'])
            ->latest('id')
            ->limit(5)
            ->get();

        $latestRepairs = RepairRequest::query()
            ->with(['customer', 'histories', 'quotes'])
            ->latest('id')
            ->limit(5)
            ->get();

        $lowStockQuery = Product::query()
            ->with(['category', 'images'])
            ->where('is_archived', false)
            ->where('quantity', '<', self::LOW_STOCK_THRESHOLD);

        $lowStockCount = (clone $lowStockQuery)->count();
        $lowStockProducts = $lowStockQuery
            ->orderBy('quantity')
            ->latest('id')
            ->limit(20)
            ->get();

        $notifications = $this->buildNotifications($lowStockProducts, $settings);

        return response()->json([
            'products_total' => Product::query()->where('is_archived', false)->count(),
            'products_available' => Product::query()
                ->where('is_archived', false)
                ->where('is_available', true)
                ->where('quantity', '>', 0)
                ->count(),
            'products_out_of_stock' => Product::query()
                ->where('is_archived', false)
                ->where(function ($query) {
                    $query->where('quantity', 0)->orWhere('is_available', false);
                })
                ->count(),
            'low_stock_threshold' => self::LOW_STOCK_THRESHOLD,
            'low_stock_count' => $lowStockCount,
            'low_stock_products' => ProductResource::collection($lowStockProducts)->resolve(),
            'orders_total' => Order::query()->count(),
            'orders_pending' => Order::query()->where('status', OrderStatus::Pending)->count(),
            'orders_completed' => Order::query()->where('status', OrderStatus::Completed)->count(),
            'repairs_total' => RepairRequest::query()->count(),
            'repairs_in_progress' => RepairRequest::query()->whereIn('status', $inProgress)->count(),
            'revenue' => (int) Order::query()->where('status', OrderStatus::Completed)->sum('total'),
            'latest_orders' => OrderResource::collection($latestOrders)->resolve(),
            'latest_repairs' => RepairResource::collection($latestRepairs)->resolve(),
            'notifications' => $notifications,
        ]);
    }

    /**
     * Builds the unified admin notification feed covering stock, orders, repairs, and configuration alerts.
     */
    private function buildNotifications(Collection $lowStockProducts, SettingService $settings): array
    {
        return collect()
            ->merge($this->stockNotifications($lowStockProducts))
            ->merge($this->orderNotifications())
            ->merge($this->repairNotifications())
            ->merge($this->otherNotifications($settings))
            ->values()
            ->all();
    }

    private function stockNotifications(Collection $lowStockProducts): Collection
    {
        return $lowStockProducts->map(function (Product $product) {
            $isOut = $product->quantity === 0;
            $brandLabel = $product->brand ? " ({$product->brand})" : '';

            return [
                'id' => "stock-{$product->id}-{$product->quantity}",
                'type' => 'stock',
                'severity' => $isOut ? 'urgent' : 'warning',
                'category_label' => $isOut ? 'Rupture de stock' : 'Stock critique',
                'title' => $isOut ? "Rupture : {$product->name}" : "Stock faible : {$product->name}",
                'summary' => $isOut
                    ? "Stock épuisé (0 unité) — Réf. {$product->reference}."
                    : "Plus que {$product->quantity} unité(s) restante(s) — Réf. {$product->reference}.",
                'message' => $isOut
                    ? "Le produit « {$product->name} »{$brandLabel}, référence {$product->reference}, est en rupture de stock (0 unité). Il n'est plus commandable en boutique. Cliquez ci-dessous pour réapprovisionner le stock sans recréer le produit."
                    : "Le produit « {$product->name} »{$brandLabel}, référence {$product->reference}, n'a plus que {$product->quantity} unité(s) en stock (seuil d'alerte : inférieur à 5). Pensez à refaire le plein prochainement.",
                'link' => '/admin/produits?stock=low',
                'link_label' => 'Voir & réapprovisionner',
                'created_at' => $product->updated_at?->toIso8601String(),
            ];
        });
    }

    private function orderNotifications(): Collection
    {
        $activeOrders = Order::query()
            ->with('customer')
            ->whereNotIn('status', [OrderStatus::Completed, OrderStatus::Cancelled])
            ->latest('id')
            ->limit(10)
            ->get()
            ->map(function (Order $order) {
                $customerName = $order->customer?->full_name ?? 'Client';
                $phone = $order->customer?->phone ?? '—';
                $total = number_format($order->total, 0, ',', ' ').' FCFA';
                $isPending = $order->status === OrderStatus::Pending;

                return [
                    'id' => "order-{$order->id}-{$order->status->value}",
                    'type' => 'order',
                    'severity' => $isPending ? 'urgent' : 'info',
                    'category_label' => $isPending ? 'Nouvelle commande' : 'Commande en cours',
                    'title' => $isPending
                        ? "Commande {$order->reference} en attente"
                        : "Commande {$order->reference} — {$order->status->label()}",
                    'summary' => "{$customerName} • {$total} ({$order->fulfillment_method->label()}).",
                    'message' => $isPending
                        ? "Le client {$customerName} ({$phone}) a enregistré la commande {$order->reference} d'un montant total de {$total} ({$order->fulfillment_method->label()}, {$order->payment_method->label()}). Cette commande attend votre validation."
                        : "La commande {$order->reference} de {$customerName} ({$phone}) d'un montant de {$total} est actuellement au statut « {$order->status->label()} » ({$order->fulfillment_method->label()}).",
                    'link' => "/admin/commandes?open={$order->id}",
                    'link_label' => 'Ouvrir la commande',
                    'created_at' => $order->updated_at?->toIso8601String(),
                ];
            });

        $recentConfirmations = OrderStatusHistory::query()
            ->with(['order.customer'])
            ->where('status', OrderStatus::Completed)
            ->whereNull('user_id')
            ->where('note', 'like', 'Réception confirmée par le client%')
            ->where('created_at', '>=', now()->subHours(48))
            ->latest('id')
            ->limit(5)
            ->get()
            ->filter(fn (OrderStatusHistory $history) => $history->order !== null)
            ->map(function (OrderStatusHistory $history) {
                $order = $history->order;
                $customerName = $order->customer?->full_name ?? 'Client';
                $total = number_format($order->total, 0, ',', ' ').' FCFA';

                return [
                    'id' => "order-receipt-{$history->id}",
                    'type' => 'order',
                    'severity' => 'success',
                    'category_label' => 'Réception confirmée',
                    'title' => "Réception confirmée : {$order->reference}",
                    'summary' => "{$customerName} a confirmé la réception ({$total}).",
                    'message' => "{$history->note} Commande {$order->reference} de {$customerName} ({$total}). Le statut a été automatiquement passé à « Terminée ».",
                    'link' => "/admin/commandes?open={$order->id}",
                    'link_label' => 'Voir la commande',
                    'created_at' => $history->created_at?->toIso8601String(),
                ];
            });

        return $activeOrders->merge($recentConfirmations);
    }

    private function repairNotifications(): Collection
    {
        $closed = [RepairStatus::Returned, RepairStatus::Refused, RepairStatus::Cancelled];

        return RepairRequest::query()
            ->with('customer')
            ->whereNotIn('status', $closed)
            ->latest('id')
            ->limit(10)
            ->get()
            ->map(function (RepairRequest $repair) {
                $customerName = $repair->customer?->full_name ?? 'Client';
                $phone = $repair->customer?->phone ?? '—';
                $isUrgent = in_array($repair->status, [RepairStatus::NewRequest, RepairStatus::AwaitingApproval], true);

                return [
                    'id' => "repair-{$repair->id}-{$repair->status->value}",
                    'type' => 'repair',
                    'severity' => $isUrgent ? 'urgent' : 'info',
                    'category_label' => $repair->status === RepairStatus::NewRequest ? 'Nouvelle demande' : 'Atelier réparation',
                    'title' => "{$repair->device_brand} {$repair->device_model} ({$repair->reference})",
                    'summary' => "{$customerName} • {$repair->fault_type->label()} — {$repair->status->label()}.",
                    'message' => "Demande de réparation {$repair->reference} déposée par {$customerName} ({$phone}, contact préféré : {$repair->preferred_contact->label()}) pour {$repair->device_brand} {$repair->device_model} ({$repair->fault_type->label()}). Description : « {$repair->description} ». Statut actuel : {$repair->status->label()}.",
                    'link' => "/admin/reparations?open={$repair->id}",
                    'link_label' => 'Ouvrir la demande',
                    'created_at' => $repair->updated_at?->toIso8601String(),
                ];
            });
    }

    private function otherNotifications(SettingService $settings): Collection
    {
        $items = collect();
        $hours = trim($settings->get('hours', ''));
        $zones = trim($settings->get('delivery_zones', ''));

        if ($hours === '' || $zones === '') {
            $missing = collect([
                $hours === '' ? "les horaires d'ouverture" : null,
                $zones === '' ? 'les zones de livraison' : null,
            ])->filter()->implode(' et ');

            $items->push([
                'id' => 'settings-incomplete-'.md5($missing),
                'type' => 'other',
                'severity' => 'info',
                'category_label' => 'Boutique',
                'title' => 'Informations boutique à compléter',
                'summary' => "Renseignez {$missing} dans les paramètres.",
                'message' => "Certaines informations pratiques affichées aux clients sur la page Contact et dans le pied de page sont encore vides : {$missing}. Vous pouvez les compléter à tout moment dans les paramètres généraux.",
                'link' => '/admin/parametres',
                'link_label' => 'Compléter les paramètres',
                'created_at' => now()->toIso8601String(),
            ]);
        }

        return $items;
    }
}

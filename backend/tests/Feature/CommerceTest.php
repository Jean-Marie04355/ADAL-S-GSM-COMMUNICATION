<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CommerceTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_checkout_reserves_stock_and_keeps_the_price(): void
    {
        $product = $this->product(price: 10000, quantity: 2);

        $response = $this->postJson('/api/orders', $this->orderPayload($product->id, 2));

        $response->assertCreated();
        $response->assertJsonPath('total', 20000);
        $response->assertJsonPath('items.0.unit_price', 10000);

        $product->refresh();
        $this->assertSame(0, $product->quantity);
        $this->assertFalse($product->is_available);

        $product->update(['price' => 50000]);

        $this->assertSame(10000, $response->json('items.0.unit_price'));
        $this->assertDatabaseHas('order_items', [
            'product_id' => $product->id,
            'unit_price' => 10000,
        ]);
    }

    public function test_checkout_rejects_quantities_above_stock(): void
    {
        $product = $this->product(price: 5000, quantity: 1);

        $this->postJson('/api/orders', $this->orderPayload($product->id, 2))
            ->assertStatus(422);

        $this->assertSame(1, $product->refresh()->quantity);
    }

    public function test_unavailable_product_cannot_be_ordered(): void
    {
        $product = $this->product(price: 5000, quantity: 4, available: false);

        $this->postJson('/api/orders', $this->orderPayload($product->id, 1))
            ->assertStatus(422);

        $this->assertSame(4, $product->refresh()->quantity);
    }

    public function test_tracking_requires_the_phone_used_for_the_order(): void
    {
        $product = $this->product(price: 4000, quantity: 3);
        $created = $this->postJson('/api/orders', $this->orderPayload($product->id, 1))->assertCreated();

        $this->postJson('/api/orders/track', [
            'reference' => $created->json('reference'),
            'phone' => '96 00 00 00',
        ])->assertNotFound();

        $this->postJson('/api/orders/track', [
            'reference' => $created->json('reference'),
            'phone' => '96 84 22 27',
        ])->assertOk()->assertJsonPath('reference', $created->json('reference'));
    }

    public function test_cancelling_an_order_restores_stock(): void
    {
        $product = $this->product(price: 8000, quantity: 5);
        $created = $this->postJson('/api/orders', $this->orderPayload($product->id, 2))->assertCreated();

        Sanctum::actingAs(User::factory()->create());

        $this->patchJson('/api/admin/orders/'.$created->json('id'), [
            'status' => 'annulee',
            'note' => 'Client indisponible',
        ])->assertOk()->assertJsonPath('status.value', 'annulee');

        $this->assertSame(5, $product->refresh()->quantity);
        $this->assertDatabaseHas('order_status_histories', [
            'order_id' => $created->json('id'),
            'status' => 'annulee',
        ]);
    }

    public function test_billable_repair_cannot_start_without_customer_approval(): void
    {
        $created = $this->post('/api/repairs', [
            'first_name' => 'Awa',
            'last_name' => 'Dossou',
            'phone' => '91 54 14 36',
            'device_brand' => 'Samsung',
            'device_model' => 'A06',
            'device_type' => 'telephone',
            'fault_type' => 'ecran',
            'description' => 'L’écran est fissuré et le tactile ne répond plus.',
            'preferred_contact' => 'whatsapp',
        ])->assertCreated();

        Sanctum::actingAs(User::factory()->create());

        $this->postJson('/api/admin/repairs/'.$created->json('id').'/quote', [
            'diagnosis' => 'Dalle tactile à remplacer.',
            'amount' => 15000,
        ])->assertOk();

        $this->patchJson('/api/admin/repairs/'.$created->json('id'), [
            'status' => 'en_reparation',
        ])->assertStatus(422);

        $this->postJson('/api/admin/repairs/'.$created->json('id').'/approval')
            ->assertOk()
            ->assertJsonPath('customer_approved_at', fn ($value) => is_string($value));

        $this->patchJson('/api/admin/repairs/'.$created->json('id'), [
            'status' => 'en_reparation',
            'cost' => 15000,
        ])->assertOk()->assertJsonPath('status.value', 'en_reparation');
    }

    public function test_admin_routes_require_authentication(): void
    {
        $this->getJson('/api/admin/dashboard')->assertUnauthorized();
    }

    public function test_admin_can_create_a_product_with_an_image(): void
    {
        $category = Category::query()->create([
            'name' => 'Accessoires',
            'slug' => 'accessoires-image-test',
            'is_active' => true,
            'sort_order' => 1,
        ]);

        Sanctum::actingAs(User::factory()->create());

        $this->post('/api/admin/products', [
            'category_id' => $category->id,
            'name' => 'Coque test',
            'reference' => 'IMAGE-TEST-1',
            'brand' => 'ADAIS',
            'description' => 'Coque de test.',
            'price' => 3000,
            'quantity' => 4,
            'is_available' => '1',
            'is_featured' => '0',
            'images' => [
                UploadedFile::fake()->create('coque.png', 20, 'image/png'),
            ],
        ])
            ->assertCreated()
            ->assertJsonPath('name', 'Coque test');

        $this->assertDatabaseCount('product_images', 1);
    }

    public function test_customer_must_confirm_receipt_which_marks_order_completed(): void
    {
        $product = $this->product(price: 12000, quantity: 3);
        $created = $this->postJson('/api/orders', $this->orderPayload($product->id, 1))->assertCreated();

        $this->postJson('/api/orders/confirm-receipt', [
            'reference' => $created->json('reference'),
            'phone' => '96 84 22 27',
            'confirmed' => false,
        ])->assertStatus(422);

        $this->postJson('/api/orders/confirm-receipt', [
            'reference' => $created->json('reference'),
            'phone' => '96 00 00 00',
            'confirmed' => true,
        ])->assertNotFound();

        $this->postJson('/api/orders/confirm-receipt', [
            'reference' => $created->json('reference'),
            'phone' => '96 84 22 27',
            'confirmed' => true,
            'note' => 'Colis conforme',
        ])
            ->assertOk()
            ->assertJsonPath('status.value', 'terminee');

        $this->assertDatabaseHas('orders', [
            'id' => $created->json('id'),
            'status' => 'terminee',
        ]);

        $this->assertDatabaseHas('order_status_histories', [
            'order_id' => $created->json('id'),
            'status' => 'terminee',
            'note' => 'Réception confirmée par le client : Colis conforme',
        ]);

        // Confirming twice or after cancellation is rejected.
        $this->postJson('/api/orders/confirm-receipt', [
            'reference' => $created->json('reference'),
            'phone' => '96 84 22 27',
            'confirmed' => true,
        ])->assertStatus(422);
    }

    public function test_admin_can_restock_an_out_of_stock_product_without_recreating_it(): void
    {
        $product = $this->product(price: 15000, quantity: 0, available: false);

        Sanctum::actingAs(User::factory()->create());

        $this->postJson('/api/admin/products/'.$product->id.'/restock', [
            'quantity_added' => 0,
        ])->assertStatus(422);

        $this->postJson('/api/admin/products/'.$product->id.'/restock', [
            'quantity_added' => 10,
            'note' => 'Nouvel arrivage',
        ])
            ->assertOk()
            ->assertJsonPath('quantity', 10)
            ->assertJsonPath('is_available', true)
            ->assertJsonPath('can_order', true);

        $this->assertDatabaseHas('stock_movements', [
            'product_id' => $product->id,
            'quantity_delta' => 10,
            'quantity_after' => 10,
            'reason' => 'reapprovisionnement',
            'note' => 'Nouvel arrivage',
        ]);
    }

    public function test_dashboard_and_products_filter_report_low_stock_below_five(): void
    {
        $low = $this->product(price: 5000, quantity: 4);
        $zero = $this->product(price: 6000, quantity: 0, available: false);
        $healthy = $this->product(price: 7000, quantity: 5);

        Sanctum::actingAs(User::factory()->create());

        $dashboard = $this->getJson('/api/admin/dashboard')
            ->assertOk()
            ->assertJsonPath('low_stock_threshold', 5)
            ->assertJsonPath('low_stock_count', 2);

        $lowIds = collect($dashboard->json('low_stock_products'))->pluck('id')->all();
        $this->assertContains($low->id, $lowIds);
        $this->assertContains($zero->id, $lowIds);
        $this->assertNotContains($healthy->id, $lowIds);

        $filtered = $this->getJson('/api/admin/products?stock=low')->assertOk();
        $filteredIds = collect($filtered->json('data'))->pluck('id')->all();
        $this->assertContains($low->id, $filteredIds);
        $this->assertContains($zero->id, $filteredIds);
        $this->assertNotContains($healthy->id, $filteredIds);

        $notifications = collect($dashboard->json('notifications'));
        $this->assertTrue($notifications->contains(fn (array $item) => $item['type'] === 'stock' && str_contains($item['link'], '/admin/produits?stock=low') && $item['message'] !== ''));
    }

    public function test_admin_sales_and_repairs_reports_compute_totals(): void
    {
        $product = $this->product(price: 10000, quantity: 5);
        $order1 = $this->postJson('/api/orders', $this->orderPayload($product->id, 2))->assertCreated();
        $order2 = $this->postJson('/api/orders', $this->orderPayload($product->id, 1))->assertCreated();

        $repair = $this->post('/api/repairs', [
            'first_name' => 'Koffi',
            'last_name' => 'Mensah',
            'phone' => '96 84 22 27',
            'device_brand' => 'iPhone',
            'device_model' => '12',
            'device_type' => 'telephone',
            'fault_type' => 'ecran',
            'description' => 'Écran cassé suite à une chute.',
            'preferred_contact' => 'telephone',
        ])->assertCreated();

        Sanctum::actingAs(User::factory()->create());

        // Cancel second order so it is excluded from default sales report.
        $this->patchJson('/api/admin/orders/'.$order2->json('id'), ['status' => 'annulee'])->assertOk();
        $this->patchJson('/api/admin/orders/'.$order1->json('id'), ['status' => 'terminee', 'payment_status' => 'paye'])->assertOk();

        $this->postJson('/api/admin/repairs/'.$repair->json('id').'/quote', [
            'diagnosis' => 'Remplacement écran OLED.',
            'amount' => 15000,
        ])->assertOk();
        $this->postJson('/api/admin/repairs/'.$repair->json('id').'/approval')->assertOk();
        $this->patchJson('/api/admin/repairs/'.$repair->json('id'), [
            'status' => 'reparee',
            'cost' => 15000,
        ])->assertOk();

        $this->getJson('/api/admin/reports/sales')
            ->assertOk()
            ->assertJsonPath('summary.orders_count', 1)
            ->assertJsonPath('summary.items_count', 2)
            ->assertJsonPath('summary.total_sum', 20000)
            ->assertJsonPath('summary.completed_total_sum', 20000);

        $this->getJson('/api/admin/reports/repairs')
            ->assertOk()
            ->assertJsonPath('summary.repairs_count', 1)
            ->assertJsonPath('summary.completed_count', 1)
            ->assertJsonPath('summary.final_cost_sum', 15000)
            ->assertJsonPath('summary.total_sum', 15000);
    }

    private function product(int $price, int $quantity, bool $available = true): Product
    {
        $category = Category::query()->create([
            'name' => 'Téléphones',
            'slug' => 'telephones-'.str()->lower(str()->random(5)),
            'is_active' => true,
            'sort_order' => 1,
        ]);

        return Product::query()->create([
            'category_id' => $category->id,
            'name' => 'Téléphone test',
            'slug' => 'telephone-test-'.str()->lower(str()->random(5)),
            'reference' => 'TEST-'.strtoupper(str()->random(5)),
            'price' => $price,
            'quantity' => $quantity,
            'is_available' => $available,
        ]);
    }

    private function orderPayload(int $productId, int $quantity): array
    {
        return [
            'first_name' => 'Jean',
            'last_name' => 'Adal',
            'phone' => '96842227',
            'fulfillment_method' => 'retrait',
            'payment_method' => 'boutique',
            'items' => [
                ['product_id' => $productId, 'quantity' => $quantity],
            ],
        ];
    }
}

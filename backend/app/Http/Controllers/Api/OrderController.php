<?php

namespace App\Http\Controllers\Api;

use App\Enums\FulfillmentMethod;
use App\Enums\PaymentMethod;
use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Services\OrderService;
use App\Support\Phone;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class OrderController extends Controller
{
    public function store(Request $request, OrderService $orders)
    {
        $data = $request->validate([
            'first_name' => ['required', 'string', 'max:80'],
            'last_name' => ['required', 'string', 'max:80'],
            'phone' => ['required', 'string', function (string $attribute, mixed $value, \Closure $fail) {
                if (! Phone::isValid((string) $value)) {
                    $fail('Indiquez un numéro béninois valide, par exemple 96 84 22 27.');
                }
            }],
            'email' => ['nullable', 'email', 'max:255'],
            'fulfillment_method' => ['required', Rule::enum(FulfillmentMethod::class)],
            'address' => ['required_if:fulfillment_method,livraison', 'nullable', 'string', 'max:255'],
            'city' => ['nullable', 'string', 'max:80'],
            'payment_method' => ['required', Rule::enum(PaymentMethod::class)],
            'comment' => ['nullable', 'string', 'max:1000'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.product_id' => ['required', 'integer', 'distinct'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
        ], [
            'items.required' => 'La commande doit contenir au moins un produit.',
            'items.min' => 'La commande doit contenir au moins un produit.',
            'address.required_if' => 'L’adresse de livraison est obligatoire.',
            'first_name.required' => 'Le nom est obligatoire.',
            'last_name.required' => 'Le prénom est obligatoire.',
        ]);

        $order = $orders->place($data);

        return (new OrderResource($order))->response()->setStatusCode(201);
    }

    public function track(Request $request, OrderService $orders)
    {
        $data = $request->validate([
            'reference' => ['required', 'string', 'max:40'],
            'phone' => ['required', 'string'],
        ]);

        $order = $orders->findForTracking($data['reference'], $data['phone']);

        if (! $order) {
            return response()->json([
                'message' => 'Aucune commande ne correspond à cette référence et à ce numéro.',
            ], 404);
        }

        return new OrderResource($order);
    }

    public function confirmReceipt(Request $request, OrderService $orders)
    {
        $data = $request->validate([
            'reference' => ['required', 'string', 'max:40'],
            'phone' => ['required', 'string'],
            'confirmed' => ['required', 'accepted'],
            'note' => ['nullable', 'string', 'max:500'],
        ], [
            'confirmed.required' => 'Veuillez cocher la case de confirmation de réception.',
            'confirmed.accepted' => 'Veuillez cocher la case de confirmation de réception.',
        ]);

        $order = $orders->confirmReceipt($data['reference'], $data['phone'], $data['note'] ?? null);

        if (! $order) {
            return response()->json([
                'message' => 'Aucune commande ne correspond à cette référence et à ce numéro.',
            ], 404);
        }

        return new OrderResource($order);
    }
}

<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\CustomerResource;
use App\Models\Customer;
use Illuminate\Http\Request;

class CustomerController extends Controller
{
    public function index(Request $request)
    {
        $query = Customer::query()->withCount(['orders', 'repairs']);

        if ($search = trim((string) $request->input('q', ''))) {
            $query->where(function ($builder) use ($search) {
                $builder->where('phone', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('first_name', 'like', "%{$search}%")
                    ->orWhere('last_name', 'like', "%{$search}%");
            });
        }

        return CustomerResource::collection($query->latest('id')->paginate(12)->withQueryString());
    }

    public function show(Customer $customer)
    {
        $customer->load([
            'orders' => fn ($query) => $query->with(['items', 'address', 'histories'])->latest('id'),
            'repairs' => fn ($query) => $query->with(['histories', 'quotes'])->latest('id'),
        ]);
        $customer->loadCount(['orders', 'repairs']);

        return new CustomerResource($customer);
    }
}

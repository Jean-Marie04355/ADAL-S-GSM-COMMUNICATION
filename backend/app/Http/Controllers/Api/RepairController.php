<?php

namespace App\Http\Controllers\Api;

use App\Enums\DeviceType;
use App\Enums\FaultType;
use App\Enums\PreferredContact;
use App\Http\Controllers\Controller;
use App\Http\Resources\RepairResource;
use App\Services\RepairService;
use App\Support\Phone;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class RepairController extends Controller
{
    public function store(Request $request, RepairService $repairs)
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
            'device_brand' => ['required', 'string', 'max:80'],
            'device_model' => ['required', 'string', 'max:80'],
            'device_type' => ['required', Rule::enum(DeviceType::class)],
            'fault_type' => ['required', Rule::enum(FaultType::class)],
            'description' => ['required', 'string', 'min:10', 'max:5000'],
            'preferred_contact' => ['required', Rule::enum(PreferredContact::class)],
            'photo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
        ], [
            'description.min' => 'Décrivez la panne en quelques mots.',
            'photo.image' => 'La photo doit être une image JPG, PNG ou WebP.',
            'photo.max' => 'La photo ne doit pas dépasser 4 Mo.',
        ]);

        $repair = $repairs->submit($data, $request->file('photo'));

        return (new RepairResource($repair))->response()->setStatusCode(201);
    }
}

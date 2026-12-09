<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Services\SettingService;
use App\Support\PublicMedia;
use Illuminate\Http\Request;

class SettingController extends Controller
{
    public function show(SettingService $settings)
    {
        return response()->json($settings->publicPayload());
    }

    public function update(Request $request, SettingService $settings)
    {
        $data = $request->validate([
            'company_name' => ['required', 'string', 'max:160'],
            'slogan' => ['required', 'string', 'max:180'],
            'about' => ['required', 'string', 'max:5000'],
            'phone' => ['required', 'string', 'max:40'],
            'whatsapp' => ['required', 'string', 'max:40'],
            'address' => ['required', 'string', 'max:255'],
            'hours' => ['nullable', 'string', 'max:500'],
            'delivery_fee' => ['required', 'integer', 'min:0'],
            'delivery_zones' => ['nullable', 'string', 'max:1000'],
            'logo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
        ]);

        $payload = [
            'company_name' => $data['company_name'],
            'slogan' => $data['slogan'],
            'about' => $data['about'],
            'phone' => $data['phone'],
            'whatsapp' => $data['whatsapp'],
            'address' => $data['address'],
            'hours' => $data['hours'] ?? '',
            'delivery_fee' => (string) $data['delivery_fee'],
            'delivery_zones' => $data['delivery_zones'] ?? '',
        ];

        if ($request->hasFile('logo')) {
            $current = $settings->get('logo_path', '');
            PublicMedia::delete($current !== '' ? $current : null);
            $payload['logo_path'] = PublicMedia::store($request->file('logo'), 'brand');
        }

        $settings->update($payload);

        return response()->json($settings->publicPayload());
    }
}

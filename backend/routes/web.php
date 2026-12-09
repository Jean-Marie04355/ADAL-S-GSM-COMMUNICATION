<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

$serveSpa = function (Request $request) {
    $spa = public_path('spa.html');

    if (! $request->expectsJson() && is_file($spa)) {
        return response()->file($spa, ['Content-Type' => 'text/html; charset=UTF-8']);
    }

    return null;
};

Route::get('/', function (Request $request) use ($serveSpa) {
    if ($response = $serveSpa($request)) {
        return $response;
    }

    return response()->json([
        'application' => "ADAIS'S GSM Communication",
        'service' => 'api',
    ]);
});

Route::fallback(function (Request $request) use ($serveSpa) {
    if ($request->is('api/*', 'storage/*', 'up')) {
        abort(404);
    }

    if ($response = $serveSpa($request)) {
        return $response;
    }

    abort(404);
});

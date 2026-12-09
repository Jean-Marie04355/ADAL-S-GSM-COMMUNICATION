<?php

use App\Http\Controllers\Api\Admin\CategoryController;
use App\Http\Controllers\Api\Admin\CustomerController;
use App\Http\Controllers\Api\Admin\DashboardController;
use App\Http\Controllers\Api\Admin\OrderAdminController;
use App\Http\Controllers\Api\Admin\ProductController as AdminProductController;
use App\Http\Controllers\Api\Admin\RepairAdminController;
use App\Http\Controllers\Api\Admin\SettingController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CatalogController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\RepairController;
use Illuminate\Support\Facades\Route;

Route::get('/settings', [CatalogController::class, 'settings']);
Route::get('/meta', [CatalogController::class, 'meta']);
Route::get('/categories', [CatalogController::class, 'categories']);
Route::get('/products', [CatalogController::class, 'products']);
Route::get('/products/{product:slug}', [CatalogController::class, 'show']);

Route::post('/orders', [OrderController::class, 'store'])->middleware('throttle:20,1');
Route::post('/orders/track', [OrderController::class, 'track'])->middleware('throttle:30,1');
Route::post('/orders/confirm-receipt', [OrderController::class, 'confirmReceipt'])->middleware('throttle:20,1');
Route::post('/repairs', [RepairController::class, 'store'])->middleware('throttle:10,1');

Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:10,1');

Route::middleware('auth:sanctum')->prefix('admin')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);
    Route::get('/dashboard', DashboardController::class);

    Route::get('/categories', [CategoryController::class, 'index']);
    Route::post('/categories', [CategoryController::class, 'store']);
    Route::put('/categories/{category}', [CategoryController::class, 'update']);
    Route::delete('/categories/{category}', [CategoryController::class, 'destroy']);

    Route::get('/products', [AdminProductController::class, 'index']);
    Route::post('/products', [AdminProductController::class, 'store']);
    Route::get('/products/{product}', [AdminProductController::class, 'show']);
    Route::post('/products/{product}', [AdminProductController::class, 'update']);
    Route::post('/products/{product}/restock', [AdminProductController::class, 'restock']);
    Route::delete('/products/{product}', [AdminProductController::class, 'destroy']);
    Route::delete('/product-images/{image}', [AdminProductController::class, 'destroyImage']);

    Route::get('/orders', [OrderAdminController::class, 'index']);
    Route::get('/orders/{order}', [OrderAdminController::class, 'show']);
    Route::patch('/orders/{order}', [OrderAdminController::class, 'update']);
    Route::get('/reports/sales', [OrderAdminController::class, 'salesReport']);

    Route::get('/repairs', [RepairAdminController::class, 'index']);
    Route::get('/repairs/{repair}', [RepairAdminController::class, 'show']);
    Route::post('/repairs/{repair}/quote', [RepairAdminController::class, 'quote']);
    Route::post('/repairs/{repair}/approval', [RepairAdminController::class, 'approve']);
    Route::patch('/repairs/{repair}', [RepairAdminController::class, 'update']);
    Route::get('/reports/repairs', [RepairAdminController::class, 'repairsReport']);

    Route::get('/customers', [CustomerController::class, 'index']);
    Route::get('/customers/{customer}', [CustomerController::class, 'show']);

    Route::get('/settings', [SettingController::class, 'show']);
    Route::post('/settings', [SettingController::class, 'update']);
});

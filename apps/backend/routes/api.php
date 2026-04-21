<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BookingController;
use App\Http\Controllers\Api\CounterController;
use App\Http\Controllers\Api\DisplaySettingsController;
use App\Http\Controllers\Api\LocationController;
use App\Http\Controllers\Api\PublicSiteSettingsController;
use App\Http\Controllers\Api\QueueController;
use App\Http\Controllers\Api\ReportingController;
use App\Http\Controllers\Api\ServiceController;
use App\Http\Controllers\Api\ServiceDailyQuotaController;
use App\Http\Controllers\Api\TenantController;
use App\Http\Controllers\Api\UserController;
use Illuminate\Support\Facades\Route;

Route::get('/health', function () {
    return response()->json([
        'status' => 'ok',
        'app' => config('app.name'),
    ]);
});

Route::post('/auth/login', [AuthController::class, 'login']);
Route::middleware('auth.user')->group(function () {
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);
});

Route::middleware(['auth.user', 'auth.role:SUPER_ADMIN'])->group(function () {
    Route::get('/tenants', [TenantController::class, 'index']);
    Route::post('/tenants', [TenantController::class, 'store']);
    Route::get('/tenants/{tenantId}', [TenantController::class, 'show']);
    Route::put('/tenants/{tenantId}', [TenantController::class, 'update']);
    Route::delete('/tenants/{tenantId}', [TenantController::class, 'destroy']);
});

Route::middleware('tenant.context')->group(function () {
    Route::get('/locations', [LocationController::class, 'index']);
    Route::get('/services', [ServiceController::class, 'index']);
    Route::get('/services/{serviceId}', [ServiceController::class, 'show']);
    Route::get('/counters', [CounterController::class, 'index']);
    Route::get('/counters/{counterId}', [CounterController::class, 'show']);
    Route::get('/display/settings', [DisplaySettingsController::class, 'show']);
    Route::get('/public-site/settings', [PublicSiteSettingsController::class, 'show']);
    Route::get('/queue/tickets', [QueueController::class, 'index']);
    Route::get('/queue/events/stream', [QueueController::class, 'stream']);
    Route::get('/queue/preview-number', [QueueController::class, 'previewNumber']);
    Route::middleware('throttle:public-booking-read')->group(function () {
        Route::get('/bookings/availability', [BookingController::class, 'availability']);
        Route::get('/bookings/lookup', [BookingController::class, 'lookup']);
    });

    Route::middleware('throttle:public-booking-write')->group(function () {
        Route::post('/bookings', [BookingController::class, 'store']);
        Route::post('/bookings/hybrid', [BookingController::class, 'storeHybrid']);
        Route::post('/bookings/{bookingId}/check-in', [BookingController::class, 'checkIn']);
    });
    Route::post('/queue/tickets', [QueueController::class, 'take']);

    Route::middleware(['auth.user', 'auth.role:SUPER_ADMIN,TENANT_ADMIN'])->group(function () {
        Route::post('/locations', [LocationController::class, 'store']);
        Route::put('/locations/{locationId}', [LocationController::class, 'update']);
        Route::delete('/locations/{locationId}', [LocationController::class, 'destroy']);
        Route::get('/users', [UserController::class, 'index']);
        Route::post('/services', [ServiceController::class, 'store']);
        Route::put('/services/{serviceId}', [ServiceController::class, 'update']);
        Route::delete('/services/{serviceId}', [ServiceController::class, 'destroy']);
        Route::get('/quotas/services', [ServiceDailyQuotaController::class, 'index']);
        Route::get('/quotas/services/overrides', [ServiceDailyQuotaController::class, 'overrides']);
        Route::put('/quotas/services/{serviceId}', [ServiceDailyQuotaController::class, 'upsert']);
        Route::delete('/quotas/services/{serviceId}', [ServiceDailyQuotaController::class, 'destroy']);
        Route::put('/quotas/services/{serviceId}/weekday/{weekday}', [ServiceDailyQuotaController::class, 'upsertWeekdayDefault']);
        Route::delete('/quotas/services/{serviceId}/weekday/{weekday}', [ServiceDailyQuotaController::class, 'destroyWeekdayDefault']);
        Route::post('/counters', [CounterController::class, 'store']);
        Route::put('/counters/{counterId}', [CounterController::class, 'update']);
        Route::delete('/counters/{counterId}', [CounterController::class, 'destroy']);
        Route::put('/display/settings', [DisplaySettingsController::class, 'update']);
        Route::post('/display/assets', [DisplaySettingsController::class, 'uploadAsset']);
        Route::put('/public-site/settings', [PublicSiteSettingsController::class, 'update']);
        Route::post('/public-site/assets', [PublicSiteSettingsController::class, 'uploadAsset']);
        Route::get('/reports/daily', [ReportingController::class, 'daily']);
        Route::get('/reports/services', [ReportingController::class, 'byService']);
        Route::get('/reports/officers', [ReportingController::class, 'byOfficer']);
    });

    Route::middleware(['auth.user', 'auth.role:SUPER_ADMIN,TENANT_ADMIN,COUNTER_OFFICER'])->group(function () {
        Route::post('/queue/call-next', [QueueController::class, 'callNext']);
        Route::post('/queue/tickets/{queueTicketId}/start-service', [QueueController::class, 'startService']);
        Route::post('/queue/tickets/{queueTicketId}/finish-service', [QueueController::class, 'finishService']);
        Route::post('/queue/tickets/{queueTicketId}/skip', [QueueController::class, 'skip']);
        Route::post('/queue/tickets/{queueTicketId}/transfer', [QueueController::class, 'transfer']);
    });
});

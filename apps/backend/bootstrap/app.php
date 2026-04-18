<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use App\Exceptions\BusinessRuleException;
use App\Http\Middleware\RequireAuthenticatedUser;
use App\Http\Middleware\RequireTenantContext;
use App\Http\Middleware\RequireUserRole;
use App\Http\Middleware\ResolveApiToken;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        api: __DIR__.'/../routes/api.php',
        web: __DIR__.'/../routes/web.php',
        channels: __DIR__.'/../routes/channels.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias([
            'tenant.context' => RequireTenantContext::class,
            'auth.token' => ResolveApiToken::class,
            'auth.user' => RequireAuthenticatedUser::class,
            'auth.role' => RequireUserRole::class,
        ]);
        $middleware->appendToGroup('api', ResolveApiToken::class);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->render(function (BusinessRuleException $exception) {
            return response()->json([
                'success' => false,
                'message' => $exception->getMessage(),
            ], $exception->status());
        });

        $exceptions->render(function (ValidationException $exception) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors' => $exception->errors(),
            ], 422);
        });
    })->create();

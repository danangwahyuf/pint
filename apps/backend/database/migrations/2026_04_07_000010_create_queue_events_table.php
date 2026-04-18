<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('queue_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->foreignId('queue_ticket_id')->constrained('queue_tickets')->cascadeOnDelete();
            $table->foreignId('counter_id')->nullable()->constrained('counters')->nullOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->enum('event_type', [
                'STATUS_CHANGED',
                'CALLED',
                'SERVING_STARTED',
                'COMPLETED',
                'SKIPPED',
                'CANCELLED',
                'TRANSFERRED',
                'CHECKED_IN',
                'CREATED',
            ]);
            $table->enum('from_status', [
                'CREATED',
                'BOOKED',
                'CHECKED_IN',
                'WAITING',
                'CALLED',
                'SERVING',
                'COMPLETED',
                'SKIPPED',
                'CANCELLED',
            ])->nullable();
            $table->enum('to_status', [
                'CREATED',
                'BOOKED',
                'CHECKED_IN',
                'WAITING',
                'CALLED',
                'SERVING',
                'COMPLETED',
                'SKIPPED',
                'CANCELLED',
            ])->nullable();
            $table->timestamp('occurred_at');
            $table->text('notes')->nullable();
            $table->json('metadata')->nullable();
            $table->timestamps();

            $table->index(['tenant_id', 'queue_ticket_id', 'occurred_at']);
            $table->index(['tenant_id', 'event_type']);
            $table->index(['tenant_id', 'user_id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('queue_events');
    }
};

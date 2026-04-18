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
        Schema::create('queue_transfers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->foreignId('queue_ticket_id')->constrained('queue_tickets')->cascadeOnDelete();
            $table->foreignId('from_service_id')->constrained('services')->restrictOnDelete();
            $table->foreignId('to_service_id')->constrained('services')->restrictOnDelete();
            $table->foreignId('from_counter_id')->nullable()->constrained('counters')->nullOnDelete();
            $table->foreignId('to_counter_id')->nullable()->constrained('counters')->nullOnDelete();
            $table->foreignId('transferred_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->text('reason')->nullable();
            $table->timestamp('transferred_at');
            $table->timestamps();

            $table->index(['tenant_id', 'queue_ticket_id', 'transferred_at']);
            $table->index(['tenant_id', 'from_service_id']);
            $table->index(['tenant_id', 'to_service_id']);
            $table->index(['tenant_id', 'transferred_by_user_id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('queue_transfers');
    }
};

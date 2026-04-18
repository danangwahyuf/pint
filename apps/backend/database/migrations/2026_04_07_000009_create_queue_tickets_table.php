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
        Schema::create('queue_tickets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->foreignId('location_id')->constrained('locations')->cascadeOnDelete();
            $table->foreignId('service_id')->constrained('services')->cascadeOnDelete();
            $table->foreignId('booking_id')->nullable()->constrained('bookings')->nullOnDelete();
            $table->foreignId('current_counter_id')->nullable()->constrained('counters')->nullOnDelete();
            $table->foreignId('created_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('queue_code', 30);
            $table->unsignedInteger('queue_number');
            $table->date('queue_date');
            $table->enum('channel', ['KIOSK', 'WEB', 'OFFICER']);
            $table->enum('status', [
                'CREATED',
                'BOOKED',
                'CHECKED_IN',
                'WAITING',
                'CALLED',
                'SERVING',
                'COMPLETED',
                'SKIPPED',
                'CANCELLED',
            ])->default('CREATED');
            $table->string('visitor_name', 200)->nullable();
            $table->string('visitor_phone', 40)->nullable();
            $table->timestamp('booked_at')->nullable();
            $table->timestamp('checked_in_at')->nullable();
            $table->timestamp('waiting_at')->nullable();
            $table->timestamp('called_at')->nullable();
            $table->timestamp('serving_started_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamp('skipped_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->unique(['tenant_id', 'service_id', 'queue_date', 'queue_number'], 'uq_queue_ticket_daily_number');
            $table->unique(['tenant_id', 'service_id', 'queue_date', 'queue_code'], 'uq_queue_ticket_daily_code');
            $table->index(['tenant_id', 'location_id', 'queue_date', 'status']);
            $table->index(['tenant_id', 'current_counter_id', 'status']);
            $table->index(['tenant_id', 'service_id', 'queue_date']);
            $table->index(['tenant_id', 'booking_id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('queue_tickets');
    }
};

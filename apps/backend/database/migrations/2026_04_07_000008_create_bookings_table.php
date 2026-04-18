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
        Schema::create('bookings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->foreignId('location_id')->constrained('locations')->cascadeOnDelete();
            $table->foreignId('service_id')->constrained('services')->cascadeOnDelete();
            $table->foreignId('created_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('booking_code', 50);
            $table->string('visitor_name', 200);
            $table->string('visitor_phone', 40)->nullable();
            $table->string('visitor_email', 200)->nullable();
            $table->date('booking_date');
            $table->dateTime('slot_start_at');
            $table->dateTime('slot_end_at');
            $table->enum('status', ['BOOKED', 'CHECKED_IN', 'CANCELLED', 'NO_SHOW'])->default('BOOKED');
            $table->timestamp('checked_in_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->timestamp('no_show_marked_at')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->unique(['tenant_id', 'booking_code']);
            $table->index(['tenant_id', 'location_id', 'booking_date']);
            $table->index(['tenant_id', 'service_id', 'status']);
            $table->index(['tenant_id', 'slot_start_at']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('bookings');
    }
};

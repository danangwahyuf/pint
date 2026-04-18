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
        Schema::create('services', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->foreignId('location_id')->constrained('locations')->cascadeOnDelete();
            $table->string('code', 50);
            $table->string('name', 200);
            $table->enum('queue_mode', ['ONSITE', 'BOOKING', 'HYBRID']);
            $table->enum('status', ['ACTIVE', 'INACTIVE'])->default('ACTIVE');
            $table->string('queue_prefix', 10);
            $table->unsignedSmallInteger('queue_number_padding')->default(3);
            $table->unsignedInteger('daily_quota')->default(0);
            $table->unsignedInteger('booking_quota')->default(0);
            $table->unsignedInteger('onsite_quota')->default(0);
            $table->unsignedSmallInteger('estimated_service_minutes')->nullable();
            $table->timestamps();

            $table->unique(['tenant_id', 'code']);
            $table->index(['tenant_id', 'location_id', 'status']);
            $table->index(['tenant_id', 'queue_mode']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('services');
    }
};

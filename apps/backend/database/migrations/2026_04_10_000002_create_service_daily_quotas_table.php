<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('service_daily_quotas', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('service_id')->constrained()->cascadeOnDelete();
            $table->date('quota_date');
            $table->unsignedInteger('daily_quota')->nullable();
            $table->unsignedInteger('booking_quota')->nullable();
            $table->unsignedInteger('onsite_quota')->nullable();
            $table->timestamps();

            $table->unique(['tenant_id', 'service_id', 'quota_date']);
            $table->index(['tenant_id', 'quota_date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('service_daily_quotas');
    }
};

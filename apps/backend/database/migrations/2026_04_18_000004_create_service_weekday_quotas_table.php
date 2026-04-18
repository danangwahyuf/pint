<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('service_weekday_quotas', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('service_id')->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('weekday');
            $table->unsignedInteger('daily_quota')->nullable();
            $table->unsignedInteger('booking_quota')->nullable();
            $table->unsignedInteger('onsite_quota')->nullable();
            $table->timestamps();

            $table->unique(['tenant_id', 'service_id', 'weekday']);
            $table->index(['tenant_id', 'weekday']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('service_weekday_quotas');
    }
};

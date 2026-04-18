<?php

namespace App\Domain\Tenants;

final class TenantStatus
{
    public const ACTIVE = 'ACTIVE';
    public const INACTIVE = 'INACTIVE';

    private function __construct()
    {
    }
}

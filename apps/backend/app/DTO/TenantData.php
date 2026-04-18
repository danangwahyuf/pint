<?php

namespace App\DTO;

readonly class TenantData
{
    public function __construct(
        public string $code,
        public string $name,
        public string $status = 'ACTIVE',
        public string $timezone = 'Asia/Jakarta',
    ) {
    }
}

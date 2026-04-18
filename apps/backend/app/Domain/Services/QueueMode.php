<?php

namespace App\Domain\Services;

enum QueueMode: string
{
    case ONSITE = 'ONSITE';
    case BOOKING = 'BOOKING';
    case HYBRID = 'HYBRID';
}

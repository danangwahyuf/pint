<?php

namespace App\Domain\Queue;

enum QueueStatus: string
{
    case CREATED = 'CREATED';
    case BOOKED = 'BOOKED';
    case CHECKED_IN = 'CHECKED_IN';
    case WAITING = 'WAITING';
    case CALLED = 'CALLED';
    case SERVING = 'SERVING';
    case COMPLETED = 'COMPLETED';
    case SKIPPED = 'SKIPPED';
    case CANCELLED = 'CANCELLED';
}

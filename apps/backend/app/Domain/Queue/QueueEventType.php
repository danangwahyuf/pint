<?php

namespace App\Domain\Queue;

enum QueueEventType: string
{
    case CREATED = 'CREATED';
    case STATUS_CHANGED = 'STATUS_CHANGED';
    case CHECKED_IN = 'CHECKED_IN';
    case CALLED = 'CALLED';
    case SERVING_STARTED = 'SERVING_STARTED';
    case COMPLETED = 'COMPLETED';
    case SKIPPED = 'SKIPPED';
    case CANCELLED = 'CANCELLED';
    case TRANSFERRED = 'TRANSFERRED';
}

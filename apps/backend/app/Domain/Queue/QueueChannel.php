<?php

namespace App\Domain\Queue;

enum QueueChannel: string
{
    case KIOSK = 'KIOSK';
    case WEB = 'WEB';
    case OFFICER = 'OFFICER';
}

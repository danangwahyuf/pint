package com.siap.queue.queue.api;
import com.siap.queue.queue.domain.QueueStatus;
public record QueueSummaryResponse(
        Long tenantId,
        Long serviceId,
        String queueCode,
        QueueStatus status
) {
}

package com.siap.queue.queue.application;
import com.siap.queue.queue.api.QueueSummaryResponse;
import com.siap.queue.queue.domain.QueueStatus;
import com.siap.queue.tenant.TenantContext;
import org.springframework.stereotype.Service;
@Service
public class QueueBootstrapService {
    public QueueSummaryResponse sampleSummary() {
        Long tenantId = TenantContext.getRequiredTenantId();
        return new QueueSummaryResponse(tenantId, 1L, "A-001", QueueStatus.WAITING);
    }
}

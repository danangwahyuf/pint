package com.siap.queue.tenant.api;
import com.siap.queue.tenant.TenantContext;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
@RestController
@RequestMapping("/api/bootstrap")
public class TenantBootstrapController {
    @GetMapping
    public TenantContextResponse bootstrap() {
        Long tenantId = TenantContext.getTenantId();
        return new TenantContextResponse(tenantId, tenantId == null ? "no-tenant" : "tenant-resolved");
    }
}

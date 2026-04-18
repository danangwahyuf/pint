package com.siap.queue.tenant;
public final class TenantContext {
    private static final ThreadLocal<Long> CURRENT_TENANT = new ThreadLocal<>();
    private TenantContext() {
    }
    public static void setTenantId(Long tenantId) {
        CURRENT_TENANT.set(tenantId);
    }
    public static Long getTenantId() {
        return CURRENT_TENANT.get();
    }
    public static Long getRequiredTenantId() {
        Long tenantId = getTenantId();
        if (tenantId == null) {
            throw new MissingTenantContextException("Tenant context is required");
        }
        return tenantId;
    }
    public static void clear() {
        CURRENT_TENANT.remove();
    }
}

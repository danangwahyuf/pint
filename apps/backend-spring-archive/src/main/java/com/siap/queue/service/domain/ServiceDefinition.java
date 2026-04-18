package com.siap.queue.service.domain;
import com.siap.queue.shared.domain.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;
@Getter
@Setter
@Entity
@Table(name = "services")
public class ServiceDefinition extends TenantAwareEntity {
    @Column(nullable = false, length = 120)
    private String code;
    @Column(nullable = false, length = 200)
    private String name;
    @Enumerated(EnumType.STRING)
    @Column(name = "service_type", nullable = false, length = 30)
    private ServiceType serviceType;
    @Column(name = "queue_prefix", nullable = false, length = 10)
    private String queuePrefix;
    @Column(name = "queue_number_padding", nullable = false)
    private Integer queueNumberPadding = 3;
    @Column(name = "daily_quota", nullable = false)
    private Integer dailyQuota = 0;
    @Column(name = "active", nullable = false)
    private boolean active = true;
}

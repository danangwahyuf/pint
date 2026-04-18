package com.siap.queue.counter.domain;
import com.siap.queue.shared.domain.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;
@Getter
@Setter
@Entity
@Table(name = "counters")
public class Counter extends TenantAwareEntity {
    @Column(nullable = false, length = 120)
    private String code;
    @Column(nullable = false, length = 200)
    private String name;
    @Column(nullable = false)
    private boolean active = true;
}

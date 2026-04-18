package com.siap.queue.queue.domain;
import com.siap.queue.shared.domain.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;
@Getter
@Setter
@Entity
@Table(name = "queue_transfers")
public class QueueTransfer extends TenantAwareEntity {
    @Column(name = "queue_ticket_id", nullable = false)
    private Long queueTicketId;
    @Column(name = "from_service_id", nullable = false)
    private Long fromServiceId;
    @Column(name = "to_service_id", nullable = false)
    private Long toServiceId;
    @Column(name = "from_counter_id")
    private Long fromCounterId;
    @Column(name = "to_counter_id")
    private Long toCounterId;
    @Column(name = "reason", length = 300)
    private String reason;
}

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
@Table(name = "queue_events")
public class QueueEvent extends TenantAwareEntity {
    @Column(name = "queue_ticket_id", nullable = false)
    private Long queueTicketId;
    @Column(name = "event_type", nullable = false, length = 50)
    private String eventType;
    @Column(name = "from_status", length = 30)
    private String fromStatus;
    @Column(name = "to_status", length = 30)
    private String toStatus;
    @Column(name = "actor_type", length = 30)
    private String actorType;
    @Column(name = "actor_id")
    private Long actorId;
    @Column(name = "notes", length = 500)
    private String notes;
}

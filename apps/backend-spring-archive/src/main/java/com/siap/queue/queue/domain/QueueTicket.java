package com.siap.queue.queue.domain;
import com.siap.queue.shared.domain.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import lombok.Getter;
import lombok.Setter;
@Getter
@Setter
@Entity
@Table(name = "queue_tickets")
public class QueueTicket extends TenantAwareEntity {
    @Column(name = "service_id", nullable = false)
    private Long serviceId;
    @Column(name = "booking_id")
    private Long bookingId;
    @Column(name = "current_counter_id")
    private Long currentCounterId;
    @Column(name = "queue_date", nullable = false)
    private LocalDate queueDate;
    @Column(name = "queue_number", nullable = false)
    private Integer queueNumber;
    @Column(name = "queue_code", nullable = false, length = 30)
    private String queueCode;
    @Enumerated(EnumType.STRING)
    @Column(name = "channel", nullable = false, length = 30)
    private QueueChannel channel;
    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 30)
    private QueueStatus status;
    @Column(name = "visitor_name", nullable = false, length = 200)
    private String visitorName;
    @Column(name = "booked_at")
    private OffsetDateTime bookedAt;
    @Column(name = "checked_in_at")
    private OffsetDateTime checkedInAt;
    @Column(name = "waiting_at")
    private OffsetDateTime waitingAt;
    @Column(name = "called_at")
    private OffsetDateTime calledAt;
    @Column(name = "serving_started_at")
    private OffsetDateTime servingStartedAt;
    @Column(name = "completed_at")
    private OffsetDateTime completedAt;
    @Column(name = "skipped_at")
    private OffsetDateTime skippedAt;
    @Column(name = "cancelled_at")
    private OffsetDateTime cancelledAt;
}

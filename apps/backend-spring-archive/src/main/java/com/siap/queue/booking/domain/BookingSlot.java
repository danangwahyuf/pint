package com.siap.queue.booking.domain;
import com.siap.queue.shared.domain.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.time.LocalTime;
import lombok.Getter;
import lombok.Setter;
@Getter
@Setter
@Entity
@Table(name = "booking_slots")
public class BookingSlot extends TenantAwareEntity {
    @Column(name = "service_id", nullable = false)
    private Long serviceId;
    @Column(name = "slot_date", nullable = false)
    private LocalDate slotDate;
    @Column(name = "start_time", nullable = false)
    private LocalTime startTime;
    @Column(name = "end_time", nullable = false)
    private LocalTime endTime;
    @Column(name = "quota", nullable = false)
    private Integer quota;
    @Column(name = "reserved_count", nullable = false)
    private Integer reservedCount = 0;
}

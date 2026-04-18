package com.siap.queue.queue.domain;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface QueueTicketRepository extends JpaRepository<QueueTicket, Long> {

    Optional<QueueTicket> findByTenantIdAndId(Long tenantId, Long id);

    List<QueueTicket> findByTenantIdAndQueueDateAndStatusOrderByQueueNumberAsc(
            Long tenantId,
            LocalDate queueDate,
            QueueStatus status
    );
}

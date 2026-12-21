package com.eduadmit.platform.repository;

import com.eduadmit.platform.domain.SupportTicket;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface SupportTicketRepository extends JpaRepository<SupportTicket, Long> {
    List<SupportTicket> findByUser_UserIdOrderByTicketIdDesc(Long userId);
    List<SupportTicket> findAllByOrderByTicketIdDesc();
    List<SupportTicket> findByStatusOrderByTicketIdDesc(String status);
}

package com.eduadmit.platform.repository;

import com.eduadmit.platform.domain.ContactMessage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ContactMessageRepository extends JpaRepository<ContactMessage, Long> {
    List<ContactMessage> findAllByOrderByContactIdDesc();
    boolean existsByReferenceNo(String referenceNo);
}

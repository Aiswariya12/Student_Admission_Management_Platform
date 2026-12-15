package com.eduadmit.platform.repository;

import com.eduadmit.platform.domain.AuditLog;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AuditLogRepository extends JpaRepository<AuditLog, Long> {
    List<AuditLog> findAllByOrderByLogIdDesc(Pageable pageable);
    List<AuditLog> findByActorRoleOrderByLogIdDesc(String actorRole, Pageable pageable);
}

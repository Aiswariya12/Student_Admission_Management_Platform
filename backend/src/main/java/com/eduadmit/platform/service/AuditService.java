package com.eduadmit.platform.service;

import com.eduadmit.platform.domain.AuditLog;
import com.eduadmit.platform.repository.AuditLogRepository;
import com.eduadmit.platform.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuditService {
    private final AuditLogRepository auditLogRepo;
    private final UserRepository userRepo;

    public AuditService(AuditLogRepository auditLogRepo, UserRepository userRepo) {
        this.auditLogRepo = auditLogRepo;
        this.userRepo = userRepo;
    }

    @Transactional
    public void log(
        Long actorId,
        String actorEmail,
        String actorRole,
        String entityName,
        String entityId,
        String action,
        String details,
        int httpStatus,
        String ipAddr
    ) {
        AuditLog entry = new AuditLog();
        if (actorId != null) {
            userRepo.findById(actorId).ifPresent(entry::setActor);
        }
        entry.setActorEmail(actorEmail);
        entry.setActorRole(actorRole);
        entry.setEntityName(entityName);
        entry.setEntityId(entityId);
        entry.setAction(action);
        entry.setDetails(details);
        entry.setHttpStatus(httpStatus);
        entry.setIpAddr(ipAddr != null ? ipAddr : "127.0.0.1");
        auditLogRepo.save(entry);
    }
}

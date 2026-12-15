package com.eduadmit.platform.repository;

import com.eduadmit.platform.domain.DocumentRecord;
import com.eduadmit.platform.domain.Enums;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface DocumentRecordRepository extends JpaRepository<DocumentRecord, Long> {
    List<DocumentRecord> findByApplication_AppIdOrderByDocIdAsc(Long appId);
    Optional<DocumentRecord> findByApplication_AppIdAndDocType(Long appId, Enums.DocTypeEnum docType);
}

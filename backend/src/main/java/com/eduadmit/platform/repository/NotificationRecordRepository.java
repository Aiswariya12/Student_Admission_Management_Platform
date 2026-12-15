package com.eduadmit.platform.repository;

import com.eduadmit.platform.domain.NotificationRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface NotificationRecordRepository extends JpaRepository<NotificationRecord, Long> {
    List<NotificationRecord> findTop15ByUser_UserIdOrderByNotifIdDesc(Long userId);
}

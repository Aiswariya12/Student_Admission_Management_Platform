package com.eduadmit.platform.repository;

import com.eduadmit.platform.domain.Announcement;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AnnouncementRepository extends JpaRepository<Announcement, Long> {
    List<Announcement> findByActiveTrueOrderByPinnedDescAnnouncementIdDesc();
    List<Announcement> findAllByOrderByPinnedDescAnnouncementIdDesc();
}

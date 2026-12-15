package com.eduadmit.platform.repository;

import com.eduadmit.platform.domain.ApplicantProfile;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface ApplicantProfileRepository extends JpaRepository<ApplicantProfile, Long> {
    Optional<ApplicantProfile> findByUser_UserId(Long userId);
}

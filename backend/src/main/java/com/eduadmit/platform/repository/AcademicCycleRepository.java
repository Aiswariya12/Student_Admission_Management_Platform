package com.eduadmit.platform.repository;

import com.eduadmit.platform.domain.AcademicCycle;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface AcademicCycleRepository extends JpaRepository<AcademicCycle, Long> {
    Optional<AcademicCycle> findFirstByActiveTrue();
}

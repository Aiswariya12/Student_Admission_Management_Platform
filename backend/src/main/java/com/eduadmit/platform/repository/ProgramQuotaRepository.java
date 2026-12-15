package com.eduadmit.platform.repository;

import com.eduadmit.platform.domain.Enums;
import com.eduadmit.platform.domain.ProgramQuota;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface ProgramQuotaRepository extends JpaRepository<ProgramQuota, Long> {
    List<ProgramQuota> findByProgram_ProgramIdAndCycle_CycleId(Long programId, Long cycleId);
    List<ProgramQuota> findByCycle_CycleIdOrderByProgram_ProgramIdAscQuotaIdAsc(Long cycleId);
    Optional<ProgramQuota> findByProgram_ProgramIdAndCycle_CycleIdAndCategory(
        Long programId, Long cycleId, Enums.CategoryEnum category
    );
}

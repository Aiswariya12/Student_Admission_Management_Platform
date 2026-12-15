package com.eduadmit.platform.repository;

import com.eduadmit.platform.domain.Enums;
import com.eduadmit.platform.domain.SeatAllocation;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.Instant;
import java.util.List;

public interface SeatAllocationRepository extends JpaRepository<SeatAllocation, Long> {
    List<SeatAllocation> findByApplication_AppIdOrderByAllocIdDesc(Long appId);
    List<SeatAllocation> findByApplication_Cycle_CycleIdAndRoundNoAndStatusIn(
        Long cycleId, int roundNo, List<Enums.AllocStatusEnum> statuses
    );
    List<SeatAllocation> findByStatusAndExpiresAtBefore(Enums.AllocStatusEnum status, Instant now);
    List<SeatAllocation> findByProgram_ProgramIdAndStatusOrderByWaitlistNoAscApplication_MeritRankAsc(
        Long programId, Enums.AllocStatusEnum status
    );
    List<SeatAllocation> findByApplication_Cycle_CycleIdAndStatusOrderByApplication_MeritRankAsc(
        Long cycleId, Enums.AllocStatusEnum status
    );
    long countByApplication_Cycle_CycleIdAndStatusIn(Long cycleId, List<Enums.AllocStatusEnum> statuses);
    long countByApplication_Cycle_CycleIdAndStatus(Long cycleId, Enums.AllocStatusEnum status);
}

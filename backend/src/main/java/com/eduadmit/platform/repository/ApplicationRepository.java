package com.eduadmit.platform.repository;

import com.eduadmit.platform.domain.Application;
import com.eduadmit.platform.domain.Enums;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface ApplicationRepository extends JpaRepository<Application, Long> {
    Optional<Application> findByApplicationNo(String applicationNo);
    Optional<Application> findByApplicant_ProfileIdAndCycle_CycleId(Long applicantId, Long cycleId);
    List<Application> findByCycle_CycleIdAndStatusIn(Long cycleId, List<Enums.AppStatusEnum> statuses);
    List<Application> findByCycle_CycleIdAndStatusNot(Long cycleId, Enums.AppStatusEnum excluded);
    List<Application> findByStatusNotOrderByAppIdAsc(Enums.AppStatusEnum excluded);
    long countByCycle_CycleId(Long cycleId);
    long countByCycle_CycleIdAndStatusNot(Long cycleId, Enums.AppStatusEnum excluded);
    long countByCycle_CycleIdAndStatusIn(Long cycleId, List<Enums.AppStatusEnum> statuses);
    long countByCycle_CycleIdAndStatus(Long cycleId, Enums.AppStatusEnum status);

    @Query("""
        SELECT a FROM Application a
        JOIN a.applicant p
        JOIN p.user u
        WHERE LOWER(p.fullName) LIKE LOWER(CONCAT('%', :q, '%'))
           OR LOWER(a.applicationNo) LIKE LOWER(CONCAT('%', :q, '%'))
           OR LOWER(u.email) LIKE LOWER(CONCAT('%', :q, '%'))
        ORDER BY a.appId DESC
    """)
    List<Application> searchApplications(@Param("q") String q);
}

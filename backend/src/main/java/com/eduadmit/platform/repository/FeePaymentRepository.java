package com.eduadmit.platform.repository;

import com.eduadmit.platform.domain.Enums;
import com.eduadmit.platform.domain.FeePayment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.List;
import java.util.Optional;

public interface FeePaymentRepository extends JpaRepository<FeePayment, Long> {
    Optional<FeePayment> findByGatewayOrderId(String gatewayOrderId);
    Optional<FeePayment> findByAllocation_AllocId(Long allocId);
    List<FeePayment> findByApplication_AppIdOrderByPayIdDesc(Long appId);
    List<FeePayment> findTop100ByOrderByPayIdDesc();

    @Query("SELECT COALESCE(SUM(f.amount), 0) FROM FeePayment f WHERE f.status = :status")
    long sumAmountByStatus(Enums.PayStatusEnum status);
}

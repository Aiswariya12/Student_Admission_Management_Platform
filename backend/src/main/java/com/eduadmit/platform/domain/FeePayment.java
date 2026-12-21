package com.eduadmit.platform.domain;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "fee_payments")
public class FeePayment {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "pay_id")
    private Long payId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "alloc_id")
    private SeatAllocation allocation;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "app_id", nullable = false)
    private Application application;

    @Enumerated(EnumType.STRING)
    @Column(name = "fee_type", length = 24)
    private Enums.FeeTypeEnum feeType = Enums.FeeTypeEnum.ADMISSION_FEE;

    @Column(name = "payment_method", length = 40)
    private String paymentMethod = "Razorpay UPI / Card";

    @Column(name = "gateway_order_id", nullable = false, unique = true, length = 100)
    private String gatewayOrderId;

    @Column(name = "gateway_payment_id", length = 100)
    private String gatewayPaymentId;

    @Column(nullable = false)
    private int amount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Enums.PayStatusEnum status = Enums.PayStatusEnum.CREATED;

    @Column(name = "receipt_no", unique = true, length = 64)
    private String receiptNo;

    @Column(name = "paid_at")
    private Instant paidAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public Long getPayId() { return payId; }
    public void setPayId(Long payId) { this.payId = payId; }
    public SeatAllocation getAllocation() { return allocation; }
    public void setAllocation(SeatAllocation allocation) { this.allocation = allocation; }
    public Application getApplication() { return application; }
    public void setApplication(Application application) { this.application = application; }
    public Enums.FeeTypeEnum getFeeType() { return feeType != null ? feeType : Enums.FeeTypeEnum.ADMISSION_FEE; }
    public void setFeeType(Enums.FeeTypeEnum feeType) { this.feeType = feeType; }
    public String getPaymentMethod() { return paymentMethod; }
    public void setPaymentMethod(String paymentMethod) { this.paymentMethod = paymentMethod; }
    public String getGatewayOrderId() { return gatewayOrderId; }
    public void setGatewayOrderId(String gatewayOrderId) { this.gatewayOrderId = gatewayOrderId; }
    public String getGatewayPaymentId() { return gatewayPaymentId; }
    public void setGatewayPaymentId(String gatewayPaymentId) { this.gatewayPaymentId = gatewayPaymentId; }
    public int getAmount() { return amount; }
    public void setAmount(int amount) { this.amount = amount; }
    public Enums.PayStatusEnum getStatus() { return status; }
    public void setStatus(Enums.PayStatusEnum status) { this.status = status; }
    public String getReceiptNo() { return receiptNo; }
    public void setReceiptNo(String receiptNo) { this.receiptNo = receiptNo; }
    public Instant getPaidAt() { return paidAt; }
    public void setPaidAt(Instant paidAt) { this.paidAt = paidAt; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}

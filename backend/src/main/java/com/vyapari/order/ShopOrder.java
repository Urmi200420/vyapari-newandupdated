package com.vyapari.order;

import com.vyapari.user.User;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * One seller's part of a customer's checkout. Table: shop_orders.
 * A checkout with products from 2 sellers makes 2 rows that share the same group_ref (the number the customer sees).
 */
@Entity
@Table(name = "shop_orders", indexes = {
        @Index(name = "idx_orders_seller", columnList = "seller_id, status, created_at"),
        @Index(name = "idx_orders_customer", columnList = "customer_id, created_at"),
        @Index(name = "idx_orders_group", columnList = "group_ref")
})
public class ShopOrder {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "group_ref", nullable = false, length = 30)
    private String groupRef;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "customer_id", nullable = false)
    private User customer;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "seller_id", nullable = false)
    private User seller;

    /** PENDING, PACKED, READY_FOR_PICKUP, OUT_FOR_DELIVERY, DELIVERED, REJECTED */
    @Column(nullable = false, length = 20)
    private String status = "PENDING";

    /** Items total for this seller only (the delivery fee is not the seller's money). */
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal total = BigDecimal.ZERO;

    // a copy of who and where, taken at checkout: later profile changes must not change old orders
    @Column(name = "ship_name", nullable = false, length = 80)
    private String shipName;

    @Column(name = "ship_phone", nullable = false, length = 20)
    private String shipPhone;

    @Column(name = "ship_address", nullable = false, length = 300)
    private String shipAddress;

    @Column(name = "reject_reason", length = 200)
    private String rejectReason;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ShopOrderLine> lines = new ArrayList<>();

    @PreUpdate
    void touch() {
        updatedAt = Instant.now();
    }

    public void addLine(ShopOrderLine l) {
        l.setOrder(this);
        lines.add(l);
    }

    public Long getId() { return id; }
    public String getGroupRef() { return groupRef; }
    public void setGroupRef(String groupRef) { this.groupRef = groupRef; }
    public User getCustomer() { return customer; }
    public void setCustomer(User customer) { this.customer = customer; }
    public User getSeller() { return seller; }
    public void setSeller(User seller) { this.seller = seller; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public BigDecimal getTotal() { return total; }
    public void setTotal(BigDecimal total) { this.total = total; }
    public String getShipName() { return shipName; }
    public void setShipName(String shipName) { this.shipName = shipName; }
    public String getShipPhone() { return shipPhone; }
    public void setShipPhone(String shipPhone) { this.shipPhone = shipPhone; }
    public String getShipAddress() { return shipAddress; }
    public void setShipAddress(String shipAddress) { this.shipAddress = shipAddress; }
    public String getRejectReason() { return rejectReason; }
    public void setRejectReason(String rejectReason) { this.rejectReason = rejectReason; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public List<ShopOrderLine> getLines() { return lines; }
}

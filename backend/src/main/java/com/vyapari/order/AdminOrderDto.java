package com.vyapari.order;

import java.time.Instant;
import java.util.List;

/** Order view for the Admin Master Order Ledger. */
public record AdminOrderDto(
        Long id,
        String orderNumber,
        Instant createdAt,
        Instant deliveredAt,
        String customerId,
        String customerName,
        String customerPhone,
        String sellerId,
        Long sellerUserId,
        String sellerName,
        String sellerPhone,
        List<OrderDto.OrderLineDto> items,
        double amount,
        double subtotal,
        double deliveryFee,
        String method,
        String payment,
        String status,
        String rawStatus,
        String pincode,
        String address,
        String rejectReason
) {
    public static AdminOrderDto of(CustomerOrder o) {
        String adminStatus = switch (o.getStatus()) {
            case PENDING -> "PENDING";
            case PACKED -> "CONFIRMED";
            case READY_FOR_PICKUP -> "PROCESSING";
            case OUT_FOR_DELIVERY -> "IN_TRANSIT";
            case DELIVERED -> "DELIVERED";
            case CANCELLED, REJECTED, RETURNED -> "CANCELLED";
        };
        String payment = switch (o.getStatus()) {
            case DELIVERED -> "PAID";
            case CANCELLED, REJECTED -> "COD".equalsIgnoreCase(o.getPaymentMethod()) ? "NOT_CHARGED" : "REFUNDED";
            default -> "COD".equalsIgnoreCase(o.getPaymentMethod()) ? "COD_DUE" : "PAID";
        };
        List<OrderDto.OrderLineDto> lines = o.getItems().stream()
                .map(l -> new OrderDto.OrderLineDto(
                        l.getItemId(),
                        l.getName(),
                        l.getCategory(),
                        l.getQty(),
                        l.getPrice().doubleValue(),
                        l.getMrp().doubleValue(),
                        l.getImageFile() == null ? null : "/api/images/" + l.getImageFile()
                ))
                .toList();
        return new AdminOrderDto(
                o.getId(),
                "ORD-" + o.getId(),
                o.getCreatedAt(),
                o.getDeliveredAt(),
                o.getCustomer() != null ? "CUS-" + o.getCustomer().getId() : "GUEST",
                o.getCustomerName(),
                o.getCustomerPhone(),
                "SEL-" + o.getSeller().getId(),
                o.getSeller().getId(),
                o.getSellerName(),
                o.getSellerPhone() == null ? "" : o.getSellerPhone(),
                lines,
                o.getTotal().doubleValue(),
                o.getSubtotal().doubleValue(),
                o.getDeliveryFee().doubleValue(),
                o.getPaymentMethod(),
                payment,
                adminStatus,
                o.getStatus().name(),
                o.getPincode() == null ? "" : o.getPincode(),
                o.getShippingAddress(),
                o.getRejectReason() == null ? "" : o.getRejectReason()
        );
    }
}

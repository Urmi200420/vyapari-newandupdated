package com.vyapari.order;

import java.time.Instant;
import java.util.List;

/** Order view for customer & seller dashboards. */
public record OrderDto(
        Long id,
        String orderNumber,
        Instant createdAt,
        Instant deliveredAt,
        String status,
        String customer,
        String customerPhone,
        String address,
        String pincode,
        Long sellerId,
        String sellerName,
        String sellerPhone,
        double subtotal,
        double deliveryFee,
        double total,
        String paymentMethod,
        String rejectReason,
        List<OrderLineDto> items,
        DeliveryPersonDto deliveryPerson
) {
    public record OrderLineDto(
            Long itemId,
            String name,
            String category,
            int qty,
            double price,
            double mrp,
            String imageUrl
    ) {}

    public record DeliveryPersonDto(String name, String phone, String vehicle) {}

    public static OrderDto of(CustomerOrder o) {
        List<OrderLineDto> lines = o.getItems().stream()
                .map(l -> new OrderLineDto(
                        l.getItemId(),
                        l.getName(),
                        l.getCategory(),
                        l.getQty(),
                        l.getPrice().doubleValue(),
                        l.getMrp().doubleValue(),
                        l.getImageFile() == null ? null : "/api/images/" + l.getImageFile()
                ))
                .toList();
        DeliveryPersonDto dp = o.getDeliveryPersonName() == null
                ? null
                : new DeliveryPersonDto(o.getDeliveryPersonName(), o.getDeliveryPersonPhone(), o.getDeliveryPersonVehicle());
        return new OrderDto(
                o.getId(),
                "ORD-" + o.getId(),
                o.getCreatedAt(),
                o.getDeliveredAt(),
                o.getStatus().name(),
                o.getCustomerName(),
                o.getCustomerPhone(),
                o.getShippingAddress(),
                o.getPincode() == null ? "" : o.getPincode(),
                o.getSeller().getId(),
                o.getSellerName(),
                o.getSellerPhone() == null ? "" : o.getSellerPhone(),
                o.getSubtotal().doubleValue(),
                o.getDeliveryFee().doubleValue(),
                o.getTotal().doubleValue(),
                o.getPaymentMethod(),
                o.getRejectReason() == null ? "" : o.getRejectReason(),
                lines,
                dp
        );
    }
}

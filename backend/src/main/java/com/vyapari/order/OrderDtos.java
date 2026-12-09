package com.vyapari.order;

import java.time.Instant;
import java.util.List;

/** The JSON that goes in and out of the order endpoints. */
public final class OrderDtos {
    private OrderDtos() {}

    // ---- coming in from the customer's checkout ----
    public record Address(String name, String phone, String house, String street, String city, String state, String pin) {}

    public record Line(Long itemId, Integer quantity) {}

    public record PlaceRequest(Address address, List<Line> items) {}

    public record StatusRequest(String status, String reason) {}

    // ---- going out ----
    public record LineOut(Long itemId, String name, String category, int qty, double price) {}

    /** What the seller's Orders screen reads. Same field names as the demo data it already used. */
    public record SellerOrderOut(Long id, String ref, Instant createdAt, String status, String customer,
                                 String customerPhone, String address, double total, String rejectReason,
                                 List<LineOut> items, Object deliveryPerson) {}

    /** One seller's part of a checkout, as the customer sees it. */
    public record PartOut(Long id, String sellerName, String status, double total, String rejectReason) {}

    /** The customer's whole checkout: ref is the order number on screen. */
    public record CustomerOrderOut(String ref, Instant createdAt, double subtotal, double delivery, double total,
                                   List<PartOut> parts, List<LineOut> items) {}
}

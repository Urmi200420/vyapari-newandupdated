package com.vyapari.order;

import com.vyapari.order.OrderDtos.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Seller side (SecurityConfig already limits /api/seller/** to sellers). A seller only ever sees their own orders.
 *   GET   /api/seller/orders                 my orders, newest first
 *   PATCH /api/seller/orders/{id}/status     { status: PACKED | REJECTED | READY_FOR_PICKUP, reason }
 */
@RestController
@RequestMapping("/api/seller/orders")
public class SellerOrderController {

    private final OrderService service;

    public SellerOrderController(OrderService service) {
        this.service = service;
    }

    @GetMapping
    public List<SellerOrderOut> list(Authentication auth) {
        return service.forSeller(auth.getName());
    }

    @PatchMapping("/{id}/status")
    public SellerOrderOut move(@PathVariable Long id, @RequestBody StatusRequest in, Authentication auth) {
        return service.sellerMove(auth.getName(), id, in.status(), in.reason());
    }
}

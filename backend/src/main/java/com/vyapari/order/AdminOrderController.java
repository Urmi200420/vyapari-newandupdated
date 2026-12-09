package com.vyapari.order;

import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/orders")
public class AdminOrderController {

    private final OrderService service;

    public AdminOrderController(OrderService service) {
        this.service = service;
    }

    @GetMapping
    public List<AdminOrderDto> list() {
        return service.listForAdmin();
    }

    @PatchMapping("/{id}/status")
    public AdminOrderDto updateStatus(@PathVariable Long id, @Valid @RequestBody UpdateOrderStatusRequest req) {
        return service.updateAdminStatus(id, req);
    }
}

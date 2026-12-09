package com.vyapari.order;

import com.vyapari.order.OrderDtos.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Customer side (SecurityConfig already limits /api/customer/** to customers).
 *   POST /api/customer/orders   { address: {name, phone, house, street, city, state, pin}, items: [{ itemId, quantity }] }
 *                               checks stock, takes it off the shelf, makes one order per seller
 *   GET  /api/customer/orders   my orders with the seller's progress, newest first
 */
@RestController
@RequestMapping("/api/customer/orders")
public class CustomerOrderController {

    private final OrderService service;

    public CustomerOrderController(OrderService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CustomerOrderOut place(@RequestBody PlaceRequest req, Authentication auth) {
        return service.place(auth.getName(), req);
    }

    @GetMapping
    public List<CustomerOrderOut> mine(Authentication auth) {
        return service.mine(auth.getName());
    }
}

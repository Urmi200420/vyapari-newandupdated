package com.vyapari.order;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

/**
 * Seller only (SecurityConfig limits /api/seller/** to sellers). A seller only ever sees their own numbers.
 *   GET /api/seller/stats?days=30     days = 7, 30, 60 ... or 0 for all time
 */
@RestController
@RequestMapping("/api/seller/stats")
public class SellerStatsController {

    private final SellerStatsService service;

    public SellerStatsController(SellerStatsService service) {
        this.service = service;
    }

    @GetMapping
    public SellerStatsService.StatsOut stats(@RequestParam(defaultValue = "30") int days, Authentication auth) {
        return service.stats(auth.getName(), days);
    }
}

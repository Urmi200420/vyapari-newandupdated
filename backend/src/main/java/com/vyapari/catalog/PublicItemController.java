package com.vyapari.catalog;

import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Public storefront endpoints so the main dashboard and customer dashboard
 * show all active products listed by active sellers.
 *
 *   GET /api/items           all active products (optional ?category=, ?q=, ?sellerId=)
 *   GET /api/items/sellers   active sellers who have live products
 *   GET /api/items/{id}      one active product
 */
@RestController
@RequestMapping("/api/items")
public class PublicItemController {

    private final ItemService service;

    public PublicItemController(ItemService service) {
        this.service = service;
    }

    @GetMapping
    public List<PublicItemDto> list(@RequestParam(required = false) String category,
                                    @RequestParam(required = false) String q,
                                    @RequestParam(required = false) Long sellerId) {
        return service.listPublic(category, q, sellerId);
    }

    @GetMapping("/sellers")
    public List<PublicSellerDto> sellers() {
        return service.listPublicSellers();
    }

    @GetMapping("/{id}")
    public PublicItemDto get(@PathVariable Long id) {
        return service.getPublic(id);
    }
}

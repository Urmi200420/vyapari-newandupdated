package com.vyapari.catalog;

import java.time.Instant;

/** Publicly visible product listed by an active seller, shown on the main & customer storefronts. */
public record PublicItemDto(
        Long id,
        String name,
        String description,
        String category,
        double mrp,
        double price,
        int stock,
        boolean active,
        String imageUrl,
        Instant createdAt,
        Long sellerId,
        String sellerName,
        String sellerCity
) {
    public static PublicItemDto of(Item i, String sellerName, String sellerCity) {
        return new PublicItemDto(
                i.getId(),
                i.getName(),
                i.getDescription() == null ? "" : i.getDescription(),
                i.getCategory(),
                i.getMrp().doubleValue(),
                i.getPrice().doubleValue(),
                i.getStock(),
                i.isActive(),
                i.getImageFile() == null ? null : "/api/images/" + i.getImageFile(),
                i.getCreatedAt(),
                i.getSeller().getId(),
                sellerName,
                sellerCity == null ? "" : sellerCity
        );
    }
}

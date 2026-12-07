package com.vyapari.catalog;

/** Summary of an active seller with live products on the storefront. */
public record PublicSellerDto(Long id, String name, String city, long itemCount) {}

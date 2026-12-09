package com.vyapari.order;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public record PlaceOrderRequest(
        @NotEmpty(message = "Your cart is empty.")
        @Valid
        List<CartLine> items,

        @NotBlank(message = "Customer name is required.")
        String customerName,

        @NotBlank(message = "Phone number is required.")
        String customerPhone,

        String customerEmail,

        @NotBlank(message = "Shipping address is required.")
        String address,

        String pincode,
        String paymentMethod
) {
    public record CartLine(
            @NotNull(message = "Product id is required.")
            Long itemId,

            @NotNull(message = "Quantity is required.")
            @Min(value = 1, message = "Quantity must be at least 1.")
            Integer qty
    ) {}
}

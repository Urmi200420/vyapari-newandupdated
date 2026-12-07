package com.vyapari;

import com.vyapari.catalog.ItemInput;
import com.vyapari.catalog.ItemService;
import com.vyapari.user.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.util.UUID;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:vyapari_catalog;MODE=MySQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop"
})
@AutoConfigureMockMvc
class PublicCatalogTest {

    @Autowired MockMvc mvc;
    @Autowired UserRepository users;
    @Autowired SellerProfileRepository profiles;
    @Autowired ItemService itemService;
    @Autowired PasswordEncoder encoder;

    private User createSeller(String shopName, String city, UserStatus status) {
        String email = "s" + UUID.randomUUID().toString().substring(0, 8) + "@example.com";
        User u = new User();
        u.setName("Seller " + shopName);
        u.setEmail(email);
        u.setPhone("9876543210");
        u.setPasswordHash(encoder.encode("secret123"));
        u.setRole(Role.SELLER);
        u.setStatus(status);
        users.save(u);

        SellerProfile p = new SellerProfile();
        p.setUser(u);
        p.setShopName(shopName);
        p.setCity(city);
        profiles.save(p);
        return u;
    }

    @Test
    void activeSellerCatalogSyncsToPublicEndpointsAndRespectsVisibility() throws Exception {
        User activeSeller = createSeller("Green Basket", "Kolkata", UserStatus.ACTIVE);
        User pendingSeller = createSeller("Pending Shop", "Mumbai", UserStatus.PENDING);

        var visible = itemService.create(activeSeller.getEmail(),
                new ItemInput("Organic Honey", "Pure wildflower honey", "veggies",
                        new BigDecimal("499"), new BigDecimal("349"), 25, true),
                null);

        var hidden = itemService.create(activeSeller.getEmail(),
                new ItemInput("Secret Prototype", "Hidden listing", "electronics",
                        new BigDecimal("1999"), new BigDecimal("1499"), 10, false),
                null);

        var pendingItem = itemService.create(pendingSeller.getEmail(),
                new ItemInput("Unapproved Goods", "Should stay hidden", "home",
                        new BigDecimal("500"), new BigDecimal("400"), 5, true),
                null);

        mvc.perform(get("/api/items"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].name", hasItem("Organic Honey")))
                .andExpect(jsonPath("$[*].name", not(hasItem("Secret Prototype"))))
                .andExpect(jsonPath("$[*].name", not(hasItem("Unapproved Goods"))))
                .andExpect(jsonPath("$[?(@.id==" + visible.id() + ")].sellerName").value(hasItem("Green Basket")))
                .andExpect(jsonPath("$[?(@.id==" + visible.id() + ")].sellerCity").value(hasItem("Kolkata")));

        mvc.perform(get("/api/items/" + visible.id()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Organic Honey"))
                .andExpect(jsonPath("$.sellerName").value("Green Basket"));

        mvc.perform(get("/api/items/" + hidden.id()))
                .andExpect(status().isNotFound());

        mvc.perform(get("/api/items/" + pendingItem.id()))
                .andExpect(status().isNotFound());

        mvc.perform(get("/api/items/sellers"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].name", hasItem("Green Basket")))
                .andExpect(jsonPath("$[*].name", not(hasItem("Pending Shop"))));

        // Seller updates stock & hides item -> immediately reflected in /api/items
        itemService.update(activeSeller.getEmail(), visible.id(),
                new ItemInput(null, null, null, null, null, 0, null), null);
        mvc.perform(get("/api/items/" + visible.id()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.stock").value(0));

        // Blocking the seller hides all their products
        activeSeller.setStatus(UserStatus.BLOCKED);
        users.save(activeSeller);
        mvc.perform(get("/api/items"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].name", not(hasItem("Organic Honey"))));
    }
}

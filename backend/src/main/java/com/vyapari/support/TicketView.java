package com.vyapari.support;

import java.time.Instant;
import java.util.List;

/** One ticket as the pages see it. In lists, replies is empty. Open a single ticket to get the whole thread. */
public record TicketView(Long id, String subject, String message, String status, String role,
                         Instant createdAt, Instant updatedAt, Person raisedBy, List<ReplyView> replies) {

    public record Person(Long id, String name, String email, String phone, String shopName) {}

    public record ReplyView(Long id, boolean fromAdmin, String author, String message, Instant createdAt) {}
}

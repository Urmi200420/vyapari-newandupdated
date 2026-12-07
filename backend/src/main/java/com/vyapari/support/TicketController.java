package com.vyapari.support;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * For anyone who is logged in (seller, customer, delivery partner):
 *   POST /api/tickets        raise a ticket   { "subject": "...", "message": "..." }
 *   GET  /api/tickets        my tickets, newest first
 *   GET  /api/tickets/{id}   one of my tickets with the admin's answers
 * A person only ever sees their own tickets.
 */
@RestController
@RequestMapping("/api/tickets")
public class TicketController {

    public record NewTicket(String subject, String message) {}

    private final TicketService service;

    public TicketController(TicketService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TicketView create(@RequestBody NewTicket in, Authentication auth) {
        return service.create(auth.getName(), in.subject(), in.message());
    }

    @GetMapping
    public List<TicketView> mine(Authentication auth) {
        return service.mine(auth.getName());
    }

    @GetMapping("/{id}")
    public TicketView one(@PathVariable Long id, Authentication auth) {
        return service.mineOne(auth.getName(), id);
    }
}

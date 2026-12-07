package com.vyapari.support;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

/**
 * For the admin panel (SecurityConfig already limits /api/admin/** to admins):
 *   GET  /api/admin/tickets?role=seller&status=open&page=0&size=20   one page, newest first (role and status are optional)
 *   GET  /api/admin/tickets/{id}                                      one ticket with the whole thread
 *   POST /api/admin/tickets/{id}/reply    { "message": "...", "status": "RESOLVED" }   status is optional
 *   POST /api/admin/tickets/{id}/status   { "status": "CLOSED" }
 */
@RestController
@RequestMapping("/api/admin/tickets")
public class AdminTicketController {

    public record ReplyRequest(String message, String status) {}

    public record StatusRequest(String status) {}

    private final TicketService service;

    public AdminTicketController(TicketService service) {
        this.service = service;
    }

    @GetMapping
    public AdminTicketPage list(@RequestParam(required = false) String role,
                                @RequestParam(required = false) String status,
                                @RequestParam(defaultValue = "0") int page,
                                @RequestParam(defaultValue = "20") int size) {
        return service.adminList(role, status, page, size);
    }

    @GetMapping("/{id}")
    public TicketView one(@PathVariable Long id) {
        return service.adminOne(id);
    }

    @PostMapping("/{id}/reply")
    public TicketView reply(@PathVariable Long id, @RequestBody ReplyRequest in, Authentication auth) {
        return service.adminReply(auth.getName(), id, in.message(), in.status());
    }

    @PostMapping("/{id}/status")
    public TicketView status(@PathVariable Long id, @RequestBody StatusRequest in) {
        return service.adminSetStatus(id, in.status());
    }
}

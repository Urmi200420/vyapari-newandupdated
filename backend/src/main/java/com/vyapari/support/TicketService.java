package com.vyapari.support;

import com.vyapari.auth.ApiException;
import com.vyapari.user.Role;
import com.vyapari.user.SellerProfile;
import com.vyapari.user.User;
import com.vyapari.user.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.*;

/** Support tickets: people raise them, the admin answers them. */
@Service
public class TicketService {

    private static final Set<TicketStatus> UNRESOLVED = EnumSet.of(TicketStatus.OPEN, TicketStatus.IN_PROGRESS);
    private static final int MAX_UNRESOLVED = 20;

    private final TicketRepository tickets;
    private final TicketReplyRepository replies;
    private final SellerShopRepository shops;
    private final UserRepository users;

    public TicketService(TicketRepository tickets, TicketReplyRepository replies,
                         SellerShopRepository shops, UserRepository users) {
        this.tickets = tickets;
        this.replies = replies;
        this.shops = shops;
        this.users = users;
    }

    // ---------------- the person who raises tickets ----------------

    @Transactional
    public TicketView create(String email, String subject, String message) {
        User u = activeUser(email);
        if (u.getRole() == Role.ADMIN) throw new ApiException(HttpStatus.FORBIDDEN, "Admin accounts cannot raise tickets.");

        String s = subject == null ? "" : subject.trim();
        String m = message == null ? "" : message.trim();
        if (s.length() < 3 || s.length() > 120) throw bad("The subject must be 3 to 120 characters.");
        if (m.length() < 5 || m.length() > 2000) throw bad("The message must be 5 to 2000 characters.");

        // a double click on "Send" must not create two tickets
        Ticket last = tickets.findFirstByUserIdOrderByCreatedAtDesc(u.getId()).orElse(null);
        if (last != null && last.getSubject().equals(s) && last.getMessage().equals(m)
                && last.getCreatedAt().isAfter(Instant.now().minus(Duration.ofSeconds(30)))) {
            return toView(last, shopNameOf(u), List.of());
        }
        if (tickets.countByUserIdAndStatusIn(u.getId(), UNRESOLVED) >= MAX_UNRESOLVED) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS,
                    "You already have " + MAX_UNRESOLVED + " open tickets. Please wait for the admin to answer some of them.");
        }

        Ticket t = new Ticket();
        t.setUser(u);
        t.setRole(u.getRole());
        t.setSubject(s);
        t.setMessage(m);
        tickets.save(t);
        return toView(t, shopNameOf(u), List.of());
    }

    @Transactional(readOnly = true)
    public List<TicketView> mine(String email) {
        User u = activeUser(email);
        String shop = shopNameOf(u);
        return tickets.findTop100ByUserIdOrderByCreatedAtDesc(u.getId()).stream()
                .map(t -> toView(t, shop, List.of())).toList();
    }

    @Transactional(readOnly = true)
    public TicketView mineOne(String email, Long id) {
        User u = activeUser(email);
        Ticket t = tickets.findByIdAndUserId(id, u.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Ticket not found."));
        return toView(t, shopNameOf(u), thread(t));
    }

    // ---------------- the admin ----------------

    @Transactional(readOnly = true)
    public AdminTicketPage adminList(String role, String status, int page, int size) {
        Role r = parseRole(role);
        TicketStatus st = parseStatus(status);
        int p = Math.max(0, page);
        int sz = Math.min(Math.max(size, 1), 100);

        Page<Ticket> pg = tickets.search(r, st, PageRequest.of(p, sz, Sort.by(Sort.Direction.DESC, "createdAt")));

        // shop names for the sellers on this page, in one query
        List<Long> sellerIds = pg.getContent().stream()
                .filter(t -> t.getRole() == Role.SELLER).map(t -> t.getUser().getId()).distinct().toList();
        Map<Long, String> shopByUser = new HashMap<>();
        if (!sellerIds.isEmpty()) {
            for (SellerProfile sp : shops.findByUserIds(sellerIds)) shopByUser.put(sp.getUser().getId(), sp.getShopName());
        }

        List<TicketView> items = pg.getContent().stream()
                .map(t -> toView(t, shopByUser.get(t.getUser().getId()), List.of())).toList();
        return new AdminTicketPage(items, pg.getNumber(), pg.getSize(), pg.getTotalElements(), pg.getTotalPages(),
                tickets.countByStatus(TicketStatus.OPEN));
    }

    @Transactional(readOnly = true)
    public TicketView adminOne(Long id) {
        Ticket t = find(id);
        return toView(t, shopNameOf(t.getUser()), thread(t));
    }

    /** Answers a ticket. A first answer moves an open ticket to "in progress" unless a status is given. */
    @Transactional
    public TicketView adminReply(String adminEmail, Long id, String message, String status) {
        User admin = activeUser(adminEmail);
        if (admin.getRole() != Role.ADMIN) throw new ApiException(HttpStatus.FORBIDDEN, "Only admins can answer tickets.");
        String m = message == null ? "" : message.trim();
        if (m.isEmpty() || m.length() > 2000) throw bad("Write an answer of up to 2000 characters.");

        Ticket t = find(id);
        TicketReply r = new TicketReply();
        r.setTicket(t);
        r.setFromAdmin(true);
        r.setAuthorName(admin.getName() == null || admin.getName().isBlank() ? "Admin" : admin.getName());
        r.setMessage(m);
        replies.save(r);

        TicketStatus next = parseStatus(status);
        if (next != null) t.setStatus(next);
        else if (t.getStatus() == TicketStatus.OPEN) t.setStatus(TicketStatus.IN_PROGRESS);
        t.markUpdated();
        tickets.save(t);
        return toView(t, shopNameOf(t.getUser()), thread(t));
    }

    @Transactional
    public TicketView adminSetStatus(Long id, String status) {
        TicketStatus next = parseStatus(status);
        if (next == null) throw bad("Please choose a status: OPEN, IN_PROGRESS, RESOLVED or CLOSED.");
        Ticket t = find(id);
        t.setStatus(next);
        t.markUpdated();
        tickets.save(t);
        return toView(t, shopNameOf(t.getUser()), thread(t));
    }

    // ---------------- helpers ----------------

    private User activeUser(String email) {
        return users.findByEmail(email)
                .filter(u -> u.getDeletedAt() == null)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Please log in again."));
    }

    private Ticket find(Long id) {
        return tickets.findById(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Ticket not found."));
    }

    private List<TicketView.ReplyView> thread(Ticket t) {
        return replies.findByTicketIdOrderByCreatedAtAsc(t.getId()).stream()
                .map(r -> new TicketView.ReplyView(r.getId(), r.isFromAdmin(), r.getAuthorName(), r.getMessage(), r.getCreatedAt()))
                .toList();
    }

    private String shopNameOf(User u) {
        if (u.getRole() != Role.SELLER) return null;
        return shops.findByUserIds(List.of(u.getId())).stream().findFirst().map(SellerProfile::getShopName).orElse(null);
    }

    private static TicketView toView(Ticket t, String shopName, List<TicketView.ReplyView> thread) {
        User u = t.getUser();
        return new TicketView(t.getId(), t.getSubject(), t.getMessage(), t.getStatus().name(), t.getRole().name(),
                t.getCreatedAt(), t.getUpdatedAt(),
                new TicketView.Person(u.getId(), u.getName(), u.getEmail(), u.getPhone(), shopName), thread);
    }

    private static Role parseRole(String v) {
        if (v == null || v.isBlank() || v.equalsIgnoreCase("all")) return null;
        try {
            return Role.valueOf(v.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw bad("Unknown role filter.");
        }
    }

    private static TicketStatus parseStatus(String v) {
        if (v == null || v.isBlank() || v.equalsIgnoreCase("all")) return null;
        try {
            return TicketStatus.valueOf(v.trim().toUpperCase(Locale.ROOT).replace(' ', '_').replace('-', '_'));
        } catch (IllegalArgumentException e) {
            throw bad("Unknown status.");
        }
    }

    private static ApiException bad(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, message);
    }
}

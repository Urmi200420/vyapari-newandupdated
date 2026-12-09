package com.vyapari.order;

import com.vyapari.auth.ApiException;
import com.vyapari.catalog.Item;
import com.vyapari.catalog.ItemRepository;
import com.vyapari.order.OrderDtos.*;
import com.vyapari.user.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.util.*;

/** Checkout (customer) and order handling (seller). All the rules live here. */
@Service
public class OrderService {

    private static final int MAX_LINES = 50;
    private static final int MAX_QTY = 100;
    private static final BigDecimal FREE_DELIVERY_FROM = BigDecimal.valueOf(999);
    private static final BigDecimal DELIVERY_FEE = BigDecimal.valueOf(49);
    private static final String ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    /** What the seller may do. Anything else is refused. (The delivery steps after pickup belong to the delivery partner.) */
    private static final Map<String, Set<String>> NEXT = Map.of(
            "PENDING", Set.of("PACKED", "REJECTED"),
            "PACKED", Set.of("READY_FOR_PICKUP"));

    private final ShopOrderRepository orders;
    private final ItemRepository items;
    private final UserRepository users;
    private final SellerProfileRepository profiles;
    private final SecureRandom random = new SecureRandom();

    public OrderService(ShopOrderRepository orders, ItemRepository items, UserRepository users, SellerProfileRepository profiles) {
        this.orders = orders;
        this.items = items;
        this.users = users;
        this.profiles = profiles;
    }

    // ---------------- customer ----------------

    @Transactional
    public CustomerOrderOut place(String email, PlaceRequest req) {
        User customer = activeUser(email);
        if (customer.getRole() != Role.CUSTOMER) throw new ApiException(HttpStatus.FORBIDDEN, "Only customers can place orders.");
        if (req == null || req.items() == null || req.items().isEmpty()) throw bad("Your cart is empty.");
        if (req.items().size() > MAX_LINES) throw bad("Too many different products in one order.");
        Address a = checkAddress(req.address());

        // merge repeated products, then lock them in id order (so two checkouts can never wait on each other forever)
        Map<Long, Integer> wanted = new TreeMap<>();
        for (Line l : req.items()) {
            if (l == null || l.itemId() == null || l.quantity() == null || l.quantity() < 1 || l.quantity() > MAX_QTY) {
                throw bad("Please check the quantities in your cart.");
            }
            wanted.merge(l.itemId(), l.quantity(), Integer::sum);
        }

        String groupRef = newRef();
        String address = a.house().trim() + ", " + a.street().trim() + ", " + a.city().trim() + ", "
                + (a.state() == null ? "" : a.state().trim() + " ") + a.pin().trim();
        Map<Long, ShopOrder> bySeller = new LinkedHashMap<>();
        BigDecimal subtotal = BigDecimal.ZERO;

        for (Map.Entry<Long, Integer> e : wanted.entrySet()) {
            int qty = e.getValue();
            if (qty > MAX_QTY) throw bad("Please check the quantities in your cart.");
            Item it = items.lockPublicById(e.getKey())
                    .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "A product in your cart is no longer available. Please refresh and try again."));
            if (it.getStock() < qty) {
                throw new ApiException(HttpStatus.CONFLICT, it.getStock() == 0
                        ? "\"" + it.getName() + "\" is out of stock."
                        : "Only " + it.getStock() + " of \"" + it.getName() + "\" left.");
            }
            it.setStock(it.getStock() - qty);
            items.save(it);

            ShopOrder o = bySeller.computeIfAbsent(it.getSeller().getId(), id -> {
                ShopOrder n = new ShopOrder();
                n.setGroupRef(groupRef);
                n.setCustomer(customer);
                n.setSeller(it.getSeller());
                n.setShipName(clip(a.name(), 80));
                n.setShipPhone(clip(a.phone(), 20));
                n.setShipAddress(clip(address, 300));
                return n;
            });
            ShopOrderLine line = new ShopOrderLine();
            line.setItemId(it.getId());
            line.setName(it.getName());
            line.setCategory(it.getCategory());
            line.setQty(qty);
            line.setPrice(it.getPrice());
            o.addLine(line);
            BigDecimal lineTotal = it.getPrice().multiply(BigDecimal.valueOf(qty));
            o.setTotal(o.getTotal().add(lineTotal));
            subtotal = subtotal.add(lineTotal);
        }
        orders.saveAll(bySeller.values());

        List<ShopOrder> saved = new ArrayList<>(bySeller.values());
        return customerOrder(groupRef, saved, shopNames(saved.stream().map(ShopOrder::getSeller).toList()));
    }

    @Transactional(readOnly = true)
    public List<CustomerOrderOut> mine(String email) {
        User customer = activeUser(email);
        List<ShopOrder> rows = orders.findForCustomer(customer.getId());
        Map<Long, String> shops = shopNames(rows.stream().map(ShopOrder::getSeller).toList());
        Map<String, List<ShopOrder>> groups = new LinkedHashMap<>();
        for (ShopOrder o : rows) groups.computeIfAbsent(o.getGroupRef(), k -> new ArrayList<>()).add(o);
        List<CustomerOrderOut> out = new ArrayList<>();
        groups.forEach((ref, list) -> out.add(customerOrder(ref, list, shops)));
        return out;
    }

    // ---------------- seller ----------------

    @Transactional(readOnly = true)
    public List<SellerOrderOut> forSeller(String email) {
        User seller = activeUser(email);
        return orders.findForSeller(seller.getId()).stream().map(OrderService::sellerOrder).toList();
    }

    @Transactional
    public SellerOrderOut sellerMove(String email, Long id, String status, String reason) {
        User seller = activeUser(email);
        ShopOrder o = orders.findForSellerById(id, seller.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Order not found."));
        String next = status == null ? "" : status.trim().toUpperCase(Locale.ROOT);
        if (!NEXT.getOrDefault(o.getStatus(), Set.of()).contains(next)) {
            throw new ApiException(HttpStatus.CONFLICT, "This order can't move from " + o.getStatus() + " to " + (next.isEmpty() ? "?" : next) + ".");
        }
        o.setStatus(next);
        if (next.equals("REJECTED")) {
            String r = reason == null ? "" : reason.trim();
            o.setRejectReason(r.isEmpty() ? "Rejected by seller" : clip(r, 200));
            // the products go back on the shelf
            for (ShopOrderLine l : o.getLines()) {
                items.findById(l.getItemId()).ifPresent(it -> {
                    it.setStock(it.getStock() + l.getQty());
                    items.save(it);
                });
            }
        }
        return sellerOrder(orders.save(o));
    }

    // ---------------- helpers ----------------

    private static SellerOrderOut sellerOrder(ShopOrder o) {
        List<LineOut> lines = o.getLines().stream().map(OrderService::lineOut).toList();
        return new SellerOrderOut(o.getId(), o.getGroupRef(), o.getCreatedAt(), o.getStatus(), o.getShipName(),
                o.getShipPhone(), o.getShipAddress(), o.getTotal().doubleValue(),
                o.getRejectReason() == null ? "" : o.getRejectReason(), lines, null);
    }

    private static LineOut lineOut(ShopOrderLine l) {
        return new LineOut(l.getItemId(), l.getName(), l.getCategory(), l.getQty(), l.getPrice().doubleValue());
    }

    private CustomerOrderOut customerOrder(String ref, List<ShopOrder> parts, Map<Long, String> shops) {
        BigDecimal subtotal = parts.stream().map(ShopOrder::getTotal).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal fee = deliveryFee(subtotal);
        List<PartOut> partOut = parts.stream().map(p -> new PartOut(p.getId(),
                shops.getOrDefault(p.getSeller().getId(), p.getSeller().getName()), p.getStatus(),
                p.getTotal().doubleValue(), p.getRejectReason() == null ? "" : p.getRejectReason())).toList();
        List<LineOut> lines = parts.stream().flatMap(p -> p.getLines().stream()).map(OrderService::lineOut).toList();
        return new CustomerOrderOut(ref, parts.get(0).getCreatedAt(), subtotal.doubleValue(), fee.doubleValue(),
                subtotal.add(fee).doubleValue(), partOut, lines);
    }

    private static BigDecimal deliveryFee(BigDecimal subtotal) {
        return subtotal.signum() == 0 || subtotal.compareTo(FREE_DELIVERY_FROM) >= 0 ? BigDecimal.ZERO : DELIVERY_FEE;
    }

    private Map<Long, String> shopNames(Collection<User> sellers) {
        Set<Long> ids = new HashSet<>();
        for (User s : sellers) ids.add(s.getId());
        Map<Long, String> out = new HashMap<>();
        if (ids.isEmpty()) return out;
        for (SellerProfile p : profiles.findByUserIdIn(ids)) {
            if (p.getShopName() != null && !p.getShopName().isBlank()) out.put(p.getUser().getId(), p.getShopName());
        }
        return out;
    }

    private Address checkAddress(Address a) {
        if (a == null || blank(a.name()) || blank(a.phone()) || blank(a.house()) || blank(a.street()) || blank(a.city()) || blank(a.pin())) {
            throw bad("Please choose a full delivery address (name, phone, house, street, city and pincode).");
        }
        return a;
    }

    private String newRef() {
        StringBuilder b = new StringBuilder("VYP-");
        for (int i = 0; i < 8; i++) b.append(ALPHABET.charAt(random.nextInt(ALPHABET.length())));
        return b.toString();
    }

    private User activeUser(String email) {
        return users.findByEmail(email)
                .filter(u -> u.getDeletedAt() == null)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Please log in again."));
    }

    private static boolean blank(String s) { return s == null || s.isBlank(); }

    private static String clip(String s, int max) {
        String t = s == null ? "" : s.trim();
        return t.length() > max ? t.substring(0, max) : t;
    }

    private static ApiException bad(String m) { return new ApiException(HttpStatus.BAD_REQUEST, m); }
}

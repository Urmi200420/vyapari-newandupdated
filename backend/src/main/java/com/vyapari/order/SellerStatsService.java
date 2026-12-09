package com.vyapari.order;

import com.vyapari.auth.ApiException;
import com.vyapari.catalog.Item;
import com.vyapari.catalog.ItemRepository;
import com.vyapari.user.User;
import com.vyapari.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;

/**
 * Numbers for the seller's Overview page, worked out from the seller's own orders.
 * An order counts as a sale once the seller has accepted it (PACKED and every step after).
 * Days are counted in Indian time so "today" matches what the seller sees on the clock.
 */
@Service
public class SellerStatsService {

    private static final ZoneId ZONE = ZoneId.of("Asia/Kolkata");
    private static final int COMMISSION_PERCENT = 10; // what the platform keeps from each sale
    private static final int LOW_STOCK_BELOW = 5;
    private static final int ALL_TIME_CHART_DAYS = 60;
    private static final Set<String> SALES = Set.of("PACKED", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY", "DELIVERED");

    public record Totals(double revenue, double commission, double sellerEarnings, int commissionRate,
                         int orders, double avgOrder, int lowStock) {}

    public record Outcomes(int delivered, int returned, int cancelled, int rejected) {}

    public record Day(String date, double revenue, int orders) {}

    public record Category(String category, double revenue) {}

    public record Top(String name, int units) {}

    public record StatsOut(Totals totals, Outcomes outcomes, List<Day> daily, List<Category> byCategory, List<Top> topItems) {}

    private final ShopOrderRepository orders;
    private final ItemRepository items;
    private final UserRepository users;

    public SellerStatsService(ShopOrderRepository orders, ItemRepository items, UserRepository users) {
        this.orders = orders;
        this.items = items;
        this.users = users;
    }

    /** days = 7, 30 ... or 0 for all time (the chart then shows the last 60 days). */
    @Transactional(readOnly = true)
    public StatsOut stats(String email, int days) {
        User seller = users.findByEmail(email)
                .filter(u -> u.getDeletedAt() == null)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Please log in again."));
        int d = Math.max(0, Math.min(days, 366));
        int span = d == 0 ? ALL_TIME_CHART_DAYS : d;
        LocalDate today = LocalDate.now(ZONE);
        LocalDate first = today.minusDays(span - 1L);

        // one bucket per day, oldest first, so days with no sales still show as zero
        Map<LocalDate, double[]> byDay = new LinkedHashMap<>();
        for (int i = 0; i < span; i++) byDay.put(first.plusDays(i), new double[2]); // [revenue, orders]

        Map<String, Double> byCategory = new HashMap<>();
        Map<String, Integer> units = new HashMap<>();
        double revenue = 0;
        int sales = 0, delivered = 0, rejected = 0;

        for (ShopOrder o : orders.findForSeller(seller.getId())) {
            LocalDate day = o.getCreatedAt().atZone(ZONE).toLocalDate();
            if (d != 0 && day.isBefore(first)) continue; // outside the chosen period
            if ("DELIVERED".equals(o.getStatus())) delivered++;
            if ("REJECTED".equals(o.getStatus())) rejected++;
            if (!SALES.contains(o.getStatus())) continue;

            double total = o.getTotal().doubleValue();
            revenue += total;
            sales++;
            double[] bucket = byDay.get(day);
            if (bucket != null) {
                bucket[0] += total;
                bucket[1] += 1;
            }
            for (ShopOrderLine l : o.getLines()) {
                byCategory.merge(l.getCategory(), l.getPrice().multiply(BigDecimal.valueOf(l.getQty())).doubleValue(), Double::sum);
                units.merge(l.getName(), l.getQty(), Integer::sum);
            }
        }

        double commission = Math.round(revenue * COMMISSION_PERCENT / 100.0);
        int lowStock = 0;
        for (Item it : items.findBySellerIdAndDeletedAtIsNullOrderByCreatedAtDesc(seller.getId())) {
            if (it.getStock() < LOW_STOCK_BELOW) lowStock++;
        }

        List<Day> daily = new ArrayList<>();
        byDay.forEach((date, v) -> daily.add(new Day(date.toString(), v[0], (int) v[1])));
        List<Category> cats = byCategory.entrySet().stream()
                .map(e -> new Category(e.getKey(), e.getValue()))
                .sorted((a, b) -> Double.compare(b.revenue(), a.revenue())).toList();
        List<Top> top = units.entrySet().stream()
                .map(e -> new Top(e.getKey(), e.getValue()))
                .sorted((a, b) -> Integer.compare(b.units(), a.units())).limit(5).toList();

        return new StatsOut(
                new Totals(revenue, commission, revenue - commission, COMMISSION_PERCENT, sales,
                        sales == 0 ? 0 : Math.round(revenue / sales), lowStock),
                new Outcomes(delivered, 0, 0, rejected), daily, cats, top);
    }
}

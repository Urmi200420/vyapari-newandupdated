package com.vyapari.support;

import java.util.List;

/** One page of tickets for the admin panel, plus how many are still open overall. */
public record AdminTicketPage(List<TicketView> items, int page, int size, long totalItems, int totalPages, long openCount) {}

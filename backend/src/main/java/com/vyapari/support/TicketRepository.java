package com.vyapari.support;

import com.vyapari.user.Role;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface TicketRepository extends JpaRepository<Ticket, Long> {

    List<Ticket> findTop100ByUserIdOrderByCreatedAtDesc(Long userId);

    Optional<Ticket> findByIdAndUserId(Long id, Long userId);

    Optional<Ticket> findFirstByUserIdOrderByCreatedAtDesc(Long userId);

    long countByUserIdAndStatusIn(Long userId, Collection<TicketStatus> statuses);

    long countByStatus(TicketStatus status);

    /** The admin list: optional role and status filter, one page at a time, people loaded in the same query. */
    @EntityGraph(attributePaths = "user")
    @Query("select t from Ticket t where (:role is null or t.role = :role) and (:status is null or t.status = :status)")
    Page<Ticket> search(@Param("role") Role role, @Param("status") TicketStatus status, Pageable pageable);
}

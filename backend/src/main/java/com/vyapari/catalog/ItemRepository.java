package com.vyapari.catalog;

import org.springframework.data.jpa.repository.JpaRepository;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

/** Seller queries scope strictly to sellerId; public catalog queries expose only active listings of active sellers. */
public interface ItemRepository extends JpaRepository<Item, Long> {
    List<Item> findBySellerIdAndDeletedAtIsNullOrderByCreatedAtDesc(Long sellerId);

    Optional<Item> findByIdAndSellerIdAndDeletedAtIsNull(Long id, Long sellerId);

    long countBySellerIdAndDeletedAtIsNull(Long sellerId);

    @Query("""
            select i from Item i
            join fetch i.seller s
            where i.deletedAt is null
              and i.active = true
              and s.deletedAt is null
              and s.status = com.vyapari.user.UserStatus.ACTIVE
            order by i.createdAt desc
            """)
    List<Item> findPublicCatalog();

    @Query("""
            select i from Item i
            join fetch i.seller s
            where i.id = :id
              and i.deletedAt is null
              and i.active = true
              and s.deletedAt is null
              and s.status = com.vyapari.user.UserStatus.ACTIVE
            """)
    Optional<Item> findPublicById(@Param("id") Long id);

    /** Same as findPublicById, but locks the row until the checkout finishes, so two buyers cannot both take the last piece. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            select i from Item i
            join i.seller s
            where i.id = :id
              and i.deletedAt is null
              and i.active = true
              and s.deletedAt is null
              and s.status = com.vyapari.user.UserStatus.ACTIVE
            """)
    Optional<Item> lockPublicById(@Param("id") Long id);
}

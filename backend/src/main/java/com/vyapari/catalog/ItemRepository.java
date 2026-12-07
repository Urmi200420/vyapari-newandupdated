package com.vyapari.catalog;

import org.springframework.data.jpa.repository.JpaRepository;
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
}

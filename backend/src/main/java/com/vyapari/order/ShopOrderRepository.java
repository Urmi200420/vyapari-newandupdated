package com.vyapari.order;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ShopOrderRepository extends JpaRepository<ShopOrder, Long> {

    @Query("select distinct o from ShopOrder o join fetch o.customer left join fetch o.lines where o.seller.id = :sellerId order by o.createdAt desc")
    List<ShopOrder> findForSeller(@Param("sellerId") Long sellerId);

    @Query("select distinct o from ShopOrder o join fetch o.seller left join fetch o.lines where o.customer.id = :customerId order by o.createdAt desc")
    List<ShopOrder> findForCustomer(@Param("customerId") Long customerId);

    @Query("select o from ShopOrder o join fetch o.customer left join fetch o.lines where o.id = :id and o.seller.id = :sellerId")
    Optional<ShopOrder> findForSellerById(@Param("id") Long id, @Param("sellerId") Long sellerId);
}

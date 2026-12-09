package com.vyapari.order;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface CustomerOrderRepository extends JpaRepository<CustomerOrder, Long> {

    @Query("select distinct o from CustomerOrder o left join fetch o.items where o.seller.id = :sellerId order by o.createdAt desc")
    List<CustomerOrder> findBySellerIdWithItems(@Param("sellerId") Long sellerId);

    @Query("select distinct o from CustomerOrder o left join fetch o.items where o.customer.id = :customerId order by o.createdAt desc")
    List<CustomerOrder> findByCustomerIdWithItems(@Param("customerId") Long customerId);

    @Query("select distinct o from CustomerOrder o left join fetch o.items left join fetch o.seller left join fetch o.customer order by o.createdAt desc")
    List<CustomerOrder> findAllWithDetails();

    @Query("select o from CustomerOrder o left join fetch o.items where o.id = :id and o.seller.id = :sellerId")
    Optional<CustomerOrder> findByIdAndSellerIdWithItems(@Param("id") Long id, @Param("sellerId") Long sellerId);

    @Query("select o from CustomerOrder o left join fetch o.items where o.id = :id")
    Optional<CustomerOrder> findByIdWithItems(@Param("id") Long id);
}

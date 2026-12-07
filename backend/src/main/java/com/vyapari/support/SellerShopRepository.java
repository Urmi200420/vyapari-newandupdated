package com.vyapari.support;

import com.vyapari.user.SellerProfile;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

/** Looks up shop names for a whole page of tickets in one query. */
public interface SellerShopRepository extends JpaRepository<SellerProfile, Long> {

    @Query("select p from SellerProfile p where p.user.id in :ids")
    List<SellerProfile> findByUserIds(@Param("ids") Collection<Long> ids);
}

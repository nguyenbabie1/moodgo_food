package com.moodgo.places.repository;

import com.moodgo.places.entity.Place;
import com.moodgo.places.entity.PlaceCategory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.UUID;

public interface PlaceRepository extends JpaRepository<Place, UUID> {

    Page<Place> findByCategory(PlaceCategory category, Pageable pageable);

    @Query("""
            SELECT p FROM Place p
            WHERE LOWER(p.name) LIKE :pattern ESCAPE '!'
               OR LOWER(p.address) LIKE :pattern ESCAPE '!'
               OR LOWER(COALESCE(p.district, '')) LIKE :pattern ESCAPE '!'
            """)
    Page<Place> searchAdminPlaces(@Param("pattern") String pattern, Pageable pageable);

    @Query("""
            SELECT p FROM Place p
            WHERE p.category = :category
              AND (LOWER(p.name) LIKE :pattern ESCAPE '!'
                OR LOWER(p.address) LIKE :pattern ESCAPE '!'
                OR LOWER(COALESCE(p.district, '')) LIKE :pattern ESCAPE '!')
            """)
    Page<Place> searchAdminPlacesByCategory(
            @Param("category") PlaceCategory category,
            @Param("pattern") String pattern,
            Pageable pageable
    );
}

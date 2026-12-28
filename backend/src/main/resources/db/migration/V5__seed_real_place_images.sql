-- =============================================================================
-- Flyway Migration V5: Seed Real, Context-Matched Cover Photos for Hanoi Places
-- PostgreSQL 16
-- Updates places.cover_image_key ONLY WHERE cover_image_key IS NULL using
-- verified high-resolution Unsplash photography matched by place name & category.
-- Rollback script: docs/rollback/V5__rollback.sql
-- =============================================================================

UPDATE places
SET cover_image_key = CASE
    -- =========================================================================
    -- FOOD: Context-matched Vietnamese & Hanoi dishes
    -- =========================================================================
    WHEN LOWER(name) LIKE '%phở cuốn%' THEN
        'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=1080&q=80'

    WHEN LOWER(name) LIKE '%phở%' THEN
        (ARRAY[
            'https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=1080&q=80',
            'https://images.unsplash.com/photo-1555126634-323283e090fa?auto=format&fit=crop&w=1080&q=80',
            'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=1080&q=80'
        ])[1 + (abs(hashtext(name)) % 3)]

    WHEN LOWER(name) LIKE '%bún chả%' THEN
        (ARRAY[
            'https://images.unsplash.com/photo-1529692236671-f1f6cf9683ba?auto=format&fit=crop&w=1080&q=80',
            'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=1080&q=80'
        ])[1 + (abs(hashtext(name)) % 2)]

    WHEN LOWER(name) LIKE '%bún đậu%' THEN
        'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1080&q=80'

    WHEN LOWER(name) LIKE '%bún bò%'
      OR LOWER(name) LIKE '%bún riêu%'
      OR LOWER(name) LIKE '%bún ốc%'
      OR LOWER(name) LIKE '%bún thang%'
      OR LOWER(name) LIKE '%bún cá%'
      OR LOWER(name) LIKE '%bánh canh%' THEN
        (ARRAY[
            'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=1080&q=80',
            'https://images.unsplash.com/photo-1555126634-323283e090fa?auto=format&fit=crop&w=1080&q=80',
            'https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=1080&q=80'
        ])[1 + (abs(hashtext(name)) % 3)]

    WHEN LOWER(name) LIKE '%bánh mì%' THEN
        'https://images.unsplash.com/photo-1600454309261-3dc9b7597637?auto=format&fit=crop&w=1080&q=80'

    WHEN LOWER(name) LIKE '%bánh cuốn%'
      OR LOWER(name) LIKE '%bánh giò%'
      OR LOWER(name) LIKE '%bánh tôm%'
      OR LOWER(name) LIKE '%bánh xèo%' THEN
        (ARRAY[
            'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=1080&q=80',
            'https://images.unsplash.com/photo-1559847844-5315695dadae?auto=format&fit=crop&w=1080&q=80'
        ])[1 + (abs(hashtext(name)) % 2)]

    WHEN LOWER(name) LIKE '%xôi%'
      OR LOWER(name) LIKE '%cơm tấm%'
      OR LOWER(name) LIKE '%cơm thố%'
      OR LOWER(name) LIKE '%cơm niêu%' THEN
        'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=1080&q=80'

    WHEN LOWER(name) LIKE '%chả cá%' THEN
        'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1080&q=80'

    WHEN LOWER(name) LIKE '%nướng%'
      OR LOWER(name) LIKE '%gogi%'
      OR LOWER(name) LIKE '%k-pub%'
      OR LOWER(name) LIKE '%meat plus%' THEN
        (ARRAY[
            'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=1080&q=80',
            'https://images.unsplash.com/photo-1529692236671-f1f6cf9683ba?auto=format&fit=crop&w=1080&q=80'
        ])[1 + (abs(hashtext(name)) % 2)]

    WHEN LOWER(name) LIKE '%lẩu%' THEN
        (ARRAY[
            'https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=1080&q=80',
            'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1080&q=80',
            'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1080&q=80'
        ])[1 + (abs(hashtext(name)) % 3)]

    WHEN LOWER(name) LIKE '%ốc%' THEN
        'https://images.unsplash.com/photo-1559847844-5315695dadae?auto=format&fit=crop&w=1080&q=80'

    WHEN LOWER(name) LIKE '%nộm%' THEN
        'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1080&q=80'

    WHEN LOWER(name) LIKE '%cháo%' THEN
        'https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=1080&q=80'

    WHEN LOWER(name) LIKE '%pizza%' THEN
        'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=1080&q=80'

    WHEN LOWER(name) LIKE '%sushi%' THEN
        'https://images.unsplash.com/photo-1553621042-f6e147245754?auto=format&fit=crop&w=1080&q=80'

    WHEN LOWER(name) LIKE '%gà rán%' THEN
        'https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?auto=format&fit=crop&w=1080&q=80'

    -- =========================================================================
    -- DRINK: Hanoi egg coffee, lemon tea, milk tea, rooftop & specialty cafes
    -- =========================================================================
    WHEN LOWER(name) LIKE '%cà phê trứng%'
      OR LOWER(name) LIKE '%cà phê giảng%'
      OR LOWER(name) LIKE '%cà phê đinh%' THEN
        'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=1080&q=80'

    WHEN LOWER(name) LIKE '%trà chanh%'
      OR LOWER(name) LIKE '%trà đá%' THEN
        'https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=1080&q=80'

    WHEN LOWER(name) LIKE '%trà sữa%'
      OR LOWER(name) LIKE '%matcha%'
      OR LOWER(name) LIKE '%phê la%'
      OR LOWER(name) LIKE '%mộc trà%'
      OR LOWER(name) LIKE '%lofita%' THEN
        'https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=1080&q=80'

    WHEN LOWER(name) LIKE '%rooftop%'
      OR LOWER(name) LIKE '%lounge%'
      OR LOWER(name) LIKE '%6 degrees%'
      OR LOWER(name) LIKE '%trill%'
      OR LOWER(name) LIKE '%serein%'
      OR LOWER(name) LIKE '%bar%' THEN
        'https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=1080&q=80'

    WHEN LOWER(name) LIKE '%books%'
      OR LOWER(name) LIKE '%tranquil%'
      OR LOWER(name) LIKE '%tổ chim xanh%'
      OR LOWER(name) LIKE '%loading t%'
      OR LOWER(name) LIKE '%de.tầm%'
      OR LOWER(name) LIKE '%the note%' THEN
        'https://images.unsplash.com/photo-1521017432531-fbd92d768814?auto=format&fit=crop&w=1080&q=80'

    WHEN LOWER(name) LIKE '%garden%'
      OR LOWER(name) LIKE '%ohi tree%' THEN
        'https://images.unsplash.com/photo-1559925393-8be0ec4767c8?auto=format&fit=crop&w=1080&q=80'

    WHEN category = 'DRINK' AND (
         LOWER(name) LIKE '%hồ tây%'
      OR LOWER(name) LIKE '%ven hồ%'
      OR LOWER(name) LIKE '%vệ hồ%'
      OR LOWER(name) LIKE '%trích sài%'
      OR LOWER(name) LIKE '%hồ văn quán%'
      OR LOWER(name) LIKE '%hoàng cầu%'
    ) THEN
        (ARRAY[
            'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=1080&q=80',
            'https://images.unsplash.com/photo-1445116572660-236099ec97a0?auto=format&fit=crop&w=1080&q=80'
        ])[1 + (abs(hashtext(name)) % 2)]

    -- =========================================================================
    -- SCENIC: Hanoi landmarks, lakes, temples, bridges, parks & museums
    -- =========================================================================
    WHEN LOWER(name) LIKE '%hồ hoàn kiếm%'
      OR LOWER(name) LIKE '%tháp rùa%'
      OR LOWER(name) LIKE '%hồ gươm%' THEN
        'https://images.unsplash.com/photo-1555921015-5532091f6026?auto=format&fit=crop&w=1080&q=80'

    WHEN LOWER(name) LIKE '%văn miếu%'
      OR LOWER(name) LIKE '%quốc tử giám%'
      OR LOWER(name) LIKE '%chùa trấn quốc%'
      OR LOWER(name) LIKE '%chùa một cột%'
      OR LOWER(name) LIKE '%phủ tây hồ%' THEN
        'https://images.unsplash.com/photo-1509030450996-dd1a26dda07a?auto=format&fit=crop&w=1080&q=80'

    WHEN LOWER(name) LIKE '%nhà thờ lớn%'
      OR LOWER(name) LIKE '%nhà hát lớn%' THEN
        'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=1080&q=80'

    WHEN LOWER(name) LIKE '%cầu long biên%' THEN
        'https://images.unsplash.com/photo-1583417319070-4a69db38a482?auto=format&fit=crop&w=1080&q=80'

    WHEN LOWER(name) LIKE '%hoàng thành%'
      OR LOWER(name) LIKE '%quảng trường ba đình%'
      OR LOWER(name) LIKE '%lăng chủ tịch%' THEN
        'https://images.unsplash.com/photo-1557750255-c76072a7aad1?auto=format&fit=crop&w=1080&q=80'

    WHEN LOWER(name) LIKE '%bảo tàng%'
      OR LOWER(name) LIKE '%hỏa lò%' THEN
        'https://images.unsplash.com/photo-1518998053901-5348d3961a04?auto=format&fit=crop&w=1080&q=80'

    WHEN LOWER(name) LIKE '%làng lụa%'
      OR LOWER(name) LIKE '%phố sách%'
      OR LOWER(name) LIKE '%phan đình phùng%'
      OR LOWER(name) LIKE '%phố đi bộ%' THEN
        'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=1080&q=80'

    WHEN LOWER(name) LIKE '%vườn hoa%'
      OR LOWER(name) LIKE '%thung lũng hoa%'
      OR LOWER(name) LIKE '%thảo nguyên hoa%'
      OR LOWER(name) LIKE '%bãi đá%' THEN
        'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=1080&q=80'

    WHEN LOWER(name) LIKE '%vườn nhật%'
      OR LOWER(name) LIKE '%zen park%' THEN
        'https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=1080&q=80'

    WHEN LOWER(name) LIKE '%đường ven hồ tây%'
      OR LOWER(name) LIKE '%hồ hoàng cầu%'
      OR LOWER(name) LIKE '%hồ thiền quang%'
      OR LOWER(name) LIKE '%hồ văn quán%' THEN
        (ARRAY[
            'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1080&q=80',
            'https://images.unsplash.com/photo-1499678329028-101435549a4e?auto=format&fit=crop&w=1080&q=80'
        ])[1 + (abs(hashtext(name)) % 2)]

    WHEN LOWER(name) LIKE '%công viên%'
      OR LOWER(name) LIKE '%vườn bách thảo%'
      OR LOWER(name) LIKE '%bãi bồi%' THEN
        (ARRAY[
            'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1080&q=80',
            'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1080&q=80'
        ])[1 + (abs(hashtext(name)) % 2)]

    WHEN LOWER(name) LIKE '%times city%'
      OR LOWER(name) LIKE '%royal city%'
      OR LOWER(name) LIKE '%plaza%'
      OR LOWER(name) LIKE '%sân vận động%' THEN
        'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?auto=format&fit=crop&w=1080&q=80'

    -- =========================================================================
    -- Category-based diverse fallbacks (guarantees 100% coverage)
    -- =========================================================================
    WHEN category = 'FOOD' THEN
        (ARRAY[
            'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1080&q=80',
            'https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&w=1080&q=80',
            'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1080&q=80',
            'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1080&q=80'
        ])[1 + (abs(hashtext(name)) % 4)]

    WHEN category = 'DRINK' THEN
        (ARRAY[
            'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=1080&q=80',
            'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1080&q=80',
            'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=1080&q=80',
            'https://images.unsplash.com/photo-1453614512568-c4024d13c247?auto=format&fit=crop&w=1080&q=80',
            'https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&w=1080&q=80',
            'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=1080&q=80'
        ])[1 + (abs(hashtext(name)) % 6)]

    ELSE
        (ARRAY[
            'https://images.unsplash.com/photo-1555921015-5532091f6026?auto=format&fit=crop&w=1080&q=80',
            'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1080&q=80',
            'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1080&q=80',
            'https://images.unsplash.com/photo-1499678329028-101435549a4e?auto=format&fit=crop&w=1080&q=80'
        ])[1 + (abs(hashtext(name)) % 4)]
END
WHERE cover_image_key IS NULL;

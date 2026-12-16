-- =============================================================================
-- Flyway Migration V2: Seed Standardized Context Tags Dictionary
-- Reference: docs/context-tags.md (27 tags across 4 groups)
-- =============================================================================

INSERT INTO context_tags (code, group_type, label_vi)
VALUES
    -- WEATHER (6)
    ('cold',  'WEATHER', 'Trời lạnh'),
    ('rainy', 'WEATHER', 'Trời mưa'),
    ('hot',   'WEATHER', 'Trời nóng'),
    ('cool',  'WEATHER', 'Trời mát'),
    ('humid', 'WEATHER', 'Trời nồm ẩm'),
    ('sunny', 'WEATHER', 'Trời nắng đẹp'),

    -- MOOD (7)
    ('chill',    'MOOD', 'Thư giãn / Chill'),
    ('energize', 'MOOD', 'Nạp năng lượng'),
    ('dating',   'MOOD', 'Hẹn hò'),
    ('hangout',  'MOOD', 'Tụ tập bạn bè'),
    ('deadline', 'MOOD', 'Chạy deadline / Học tập'),
    ('healing',  'MOOD', 'Chữa lành'),
    ('comfort',  'MOOD', 'Tìm cảm giác ấm áp'),

    -- TIME (5)
    ('morning',    'TIME', 'Buổi sáng'),
    ('lunch',      'TIME', 'Buổi trưa'),
    ('afternoon',  'TIME', 'Buổi chiều'),
    ('evening',    'TIME', 'Buổi tối'),
    ('late_night', 'TIME', 'Đêm muộn'),

    -- FEATURE (9)
    ('indoor',          'FEATURE', 'Trong nhà / Có điều hòa'),
    ('outdoor',         'FEATURE', 'Ngoài trời'),
    ('rooftop',         'FEATURE', 'Sân thượng / Rooftop'),
    ('lake_view',       'FEATURE', 'View hồ'),
    ('wifi_plug',       'FEATURE', 'Wi-Fi mạnh & Ổ cắm'),
    ('quiet',           'FEATURE', 'Yên tĩnh'),
    ('group_friendly',  'FEATURE', 'Phù hợp đi nhóm đông'),
    ('budget_friendly', 'FEATURE', 'Giá bình dân'),
    ('parking_easy',    'FEATURE', 'Dễ đỗ xe')
ON CONFLICT (code) DO NOTHING;

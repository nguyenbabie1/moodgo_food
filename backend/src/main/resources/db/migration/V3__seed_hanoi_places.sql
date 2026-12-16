-- =============================================================================
-- Flyway Migration V3: Seed 160 Realistic Hanoi Places & Context Tags Mapping
-- PostgreSQL 16 + PostGIS 3.4
-- Distribution: 65 FOOD, 55 DRINK, 40 SCENIC across 10 inner-city Hanoi districts
-- Rollback script: docs/rollback/V3__rollback.sql
-- =============================================================================

CREATE TEMP TABLE tmp_seed_places (
    seed_id       INTEGER        PRIMARY KEY,
    place_uuid    UUID           NOT NULL DEFAULT gen_random_uuid(),
    name          VARCHAR(200)   NOT NULL,
    category      VARCHAR(20)    NOT NULL,
    lat           NUMERIC(9, 6)  NOT NULL,
    lng           NUMERIC(9, 6)  NOT NULL,
    address       TEXT           NOT NULL,
    district      VARCHAR(100)   NOT NULL,
    open_time     VARCHAR(5)     NOT NULL,
    close_time    VARCHAR(5)     NOT NULL,
    avg_price_min INTEGER        NOT NULL,
    avg_price_max INTEGER        NOT NULL,
    entrance_fee  INTEGER        NOT NULL,
    parking_fee   INTEGER        NOT NULL,
    avg_rating    NUMERIC(3, 2)  NOT NULL,
    review_count  INTEGER        NOT NULL,
    tag_weights   TEXT           NOT NULL
) ON COMMIT DROP;

INSERT INTO tmp_seed_places (
    seed_id, name, category, lat, lng, address, district,
    open_time, close_time, avg_price_min, avg_price_max,
    entrance_fee, parking_fee, avg_rating, review_count, tag_weights
)
VALUES
    -- =========================================================================
    -- CATEGORY: FOOD (65 places: seed_id 1..65)
    -- =========================================================================
    -- Hoàn Kiếm (8)
    (1, 'Phở Bát Đàn Gia Truyền', 'FOOD', 21.033210, 105.845820, '49 Bát Đàn, Cửa Đông, Hoàn Kiếm, Hà Nội', 'Hoàn Kiếm', '06:00', '20:30', 55000, 75000, 0, 5000, 4.65, 312, 'cold:0.95,rainy:0.88,comfort:0.94,morning:0.96,budget_friendly:0.80'),
    (2, 'Bún Chả Đắc Kim Hàng Mành', 'FOOD', 21.032450, 105.846910, '1 Hàng Mành, Hàng Gai, Hoàn Kiếm, Hà Nội', 'Hoàn Kiếm', '09:00', '21:00', 65000, 95000, 0, 10000, 4.45, 285, 'cool:0.85,energize:0.88,lunch:0.96,indoor:0.82,group_friendly:0.78'),
    (3, 'Chả Cá Thăng Long Đường Thành', 'FOOD', 21.031880, 105.846210, '21 Đường Thành, Cửa Đông, Hoàn Kiếm, Hà Nội', 'Hoàn Kiếm', '10:30', '21:30', 170000, 240000, 0, 10000, 4.72, 298, 'cold:0.86,rainy:0.84,dating:0.82,evening:0.92,indoor:0.90,group_friendly:0.94'),
    (4, 'Phở Lý Quốc Sư 10', 'FOOD', 21.028920, 105.849150, '10 Lý Quốc Sư, Hàng Trống, Hoàn Kiếm, Hà Nội', 'Hoàn Kiếm', '06:00', '22:00', 65000, 95000, 0, 5000, 4.58, 276, 'cold:0.92,rainy:0.86,comfort:0.90,morning:0.94,indoor:0.88'),
    (5, 'Bánh Mì 25 Hàng Cá', 'FOOD', 21.035940, 105.848210, '25 Hàng Cá, Hàng Đào, Hoàn Kiếm, Hà Nội', 'Hoàn Kiếm', '07:00', '21:00', 30000, 55000, 0, 0, 4.68, 304, 'sunny:0.84,cool:0.88,energize:0.86,morning:0.90,budget_friendly:0.92'),
    (6, 'Bún Thang Bà Đức Cầu Gỗ', 'FOOD', 21.032640, 105.853120, '48 Cầu Gỗ, Hàng Bạc, Hoàn Kiếm, Hà Nội', 'Hoàn Kiếm', '17:30', '22:30', 45000, 65000, 0, 5000, 4.52, 168, 'cold:0.90,rainy:0.85,comfort:0.92,evening:0.95,budget_friendly:0.86'),
    (7, 'Xôi Yến Nguyễn Hữu Huân', 'FOOD', 21.033820, 105.854810, '35B Nguyễn Hữu Huân, Lý Thái Tổ, Hoàn Kiếm, Hà Nội', 'Hoàn Kiếm', '06:00', '23:30', 40000, 70000, 0, 5000, 4.48, 245, 'cold:0.84,energize:0.90,late_night:0.92,indoor:0.80,budget_friendly:0.84'),
    (8, 'Nộm Long Vi Dung Hồ Hoàn Kiếm', 'FOOD', 21.031520, 105.852940, '23 Hồ Hoàn Kiếm, Hàng Bạc, Hoàn Kiếm, Hà Nội', 'Hoàn Kiếm', '08:30', '22:30', 35000, 55000, 0, 5000, 4.42, 210, 'hot:0.88,sunny:0.82,hangout:0.86,afternoon:0.94,budget_friendly:0.90'),

    -- Ba Đình (7)
    (9, 'Phở Cuốn Hương Mai Ngũ Xã', 'FOOD', 21.044520, 105.841210, '25 Ngũ Xã, Trúc Bạch, Ba Đình, Hà Nội', 'Ba Đình', '09:30', '22:00', 70000, 130000, 0, 5000, 4.62, 264, 'hot:0.86,cool:0.88,hangout:0.90,evening:0.92,lake_view:0.78,group_friendly:0.92'),
    (10, 'Bún Riêu Cua Hàng Bạc - Đội Cấn', 'FOOD', 21.035420, 105.822540, '118 Đội Cấn, Ba Đình, Hà Nội', 'Ba Đình', '06:30', '14:00', 35000, 55000, 0, 0, 4.46, 134, 'cool:0.84,rainy:0.82,comfort:0.88,morning:0.92,budget_friendly:0.94'),
    (11, 'Bánh Cuốn Nóng Bà Hoành - Kim Mã', 'FOOD', 21.031250, 105.818920, '285 Kim Mã, Giảng Võ, Ba Đình, Hà Nội', 'Ba Đình', '06:00', '21:00', 35000, 60000, 0, 5000, 4.50, 152, 'cold:0.86,humid:0.78,comfort:0.90,morning:0.94,budget_friendly:0.88'),
    (12, 'Lẩu Ếch Trúc Bạch Phong Ớ', 'FOOD', 21.043910, 105.842150, '72 Phó Đức Chính, Trúc Bạch, Ba Đình, Hà Nội', 'Ba Đình', '11:00', '23:30', 140000, 210000, 0, 10000, 4.56, 224, 'cold:0.94,rainy:0.92,hangout:0.95,evening:0.94,group_friendly:0.96'),
    (13, 'Bún Bò Huế O Xuân Quang Trung - Liễu Giai', 'FOOD', 21.035820, 105.814210, '18 Liễu Giai, Cống Vị, Ba Đình, Hà Nội', 'Ba Đình', '06:30', '21:30', 55000, 80000, 0, 5000, 4.54, 178, 'cold:0.90,rainy:0.88,energize:0.86,lunch:0.92,indoor:0.85'),
    (14, 'Cơm Tấm Tường Hân Ngọc Hà', 'FOOD', 21.036950, 105.829410, '46 Ngọc Hà, Đội Cấn, Ba Đình, Hà Nội', 'Ba Đình', '10:00', '21:00', 50000, 80000, 0, 0, 4.44, 118, 'sunny:0.80,energize:0.88,lunch:0.95,indoor:0.84,budget_friendly:0.84'),
    (15, 'Bánh Giò Nóng Cô Béo Thụy Khuê', 'FOOD', 21.041920, 105.830150, '5 Thụy Khuê, Ba Đình, Hà Nội', 'Ba Đình', '06:30', '19:30', 25000, 40000, 0, 0, 4.60, 195, 'cold:0.88,rainy:0.84,comfort:0.86,afternoon:0.92,budget_friendly:0.96'),

    -- Tây Hồ (6)
    (16, 'Bánh Tôm Hồ Tây Truyền Thống', 'FOOD', 21.046820, 105.838420, '1 Thanh Niên, Yên Phụ, Tây Hồ, Hà Nội', 'Tây Hồ', '09:00', '21:30', 90000, 160000, 0, 10000, 4.38, 258, 'cool:0.88,sunny:0.84,dating:0.80,afternoon:0.90,lake_view:0.94,parking_easy:0.88'),
    (17, 'Bún Ốc Phủ Tây Hồ Bà Hòa', 'FOOD', 21.057450, 105.821950, '42 Đặng Thai Mai, Quảng An, Tây Hồ, Hà Nội', 'Tây Hồ', '07:00', '18:30', 45000, 75000, 0, 5000, 4.55, 189, 'cool:0.86,rainy:0.84,comfort:0.88,lunch:0.92,lake_view:0.80'),
    (18, 'Pizza 4P''s Xuân Diệu', 'FOOD', 21.064210, 105.824520, '51 Xuân Diệu, Quảng An, Tây Hồ, Hà Nội', 'Tây Hồ', '11:00', '22:30', 250000, 420000, 0, 0, 4.86, 315, 'rainy:0.82,cool:0.86,dating:0.96,evening:0.94,indoor:0.95,parking_easy:0.82'),
    (19, 'Phở Gà Châm Yên Ninh - Trích Sài', 'FOOD', 21.049620, 105.814120, '89 Trích Sài, Bưởi, Tây Hồ, Hà Nội', 'Tây Hồ', '06:00', '13:30', 55000, 85000, 0, 5000, 4.58, 146, 'cold:0.92,cool:0.85,comfort:0.90,morning:0.96,lake_view:0.78'),
    (20, 'Lẩu Nấm Gia Khánh Âu Cơ', 'FOOD', 21.068120, 105.826340, '248 Âu Cơ, Nhật Tân, Tây Hồ, Hà Nội', 'Tây Hồ', '10:30', '22:00', 180000, 280000, 0, 0, 4.52, 138, 'cold:0.92,rainy:0.90,healing:0.82,evening:0.92,indoor:0.92,parking_easy:0.86'),
    (21, 'Bún Đậu Mắm Tôm Ngõ 275 Âu Cơ', 'FOOD', 21.070450, 105.824110, '14 Ngõ 275 Âu Cơ, Quảng An, Tây Hồ, Hà Nội', 'Tây Hồ', '10:00', '20:30', 40000, 65000, 0, 0, 4.48, 112, 'sunny:0.82,cool:0.84,hangout:0.86,lunch:0.94,budget_friendly:0.92'),

    -- Đống Đa (7)
    (22, 'Bún Ốc Cô Huệ Nguyễn Siêu - Xã Đàn', 'FOOD', 21.012450, 105.833910, '168 Xã Đàn, Phương Liên, Đống Đa, Hà Nội', 'Đống Đa', '07:00', '21:00', 40000, 65000, 0, 5000, 4.56, 174, 'cold:0.88,rainy:0.86,comfort:0.90,lunch:0.92,budget_friendly:0.88'),
    (23, 'Lẩu Phan Thái Hà', 'FOOD', 21.013820, 105.821450, '7 Đào Duy Anh, Phương Mai, Đống Đa, Hà Nội', 'Đống Đa', '11:00', '22:30', 149000, 219000, 0, 5000, 4.48, 288, 'cold:0.94,rainy:0.90,hangout:0.95,evening:0.94,indoor:0.92,group_friendly:0.96'),
    (24, 'Bánh Mì Chảo Cột Điện Quán Hồ Đắc Di', 'FOOD', 21.010820, 105.827150, '105B C3 Tập thể Nam Đồng, Hồ Đắc Di, Đống Đa, Hà Nội', 'Đống Đa', '08:30', '22:00', 45000, 75000, 0, 5000, 4.62, 246, 'cold:0.86,rainy:0.84,comfort:0.88,lunch:0.92,budget_friendly:0.88'),
    (25, 'Ốc Nóng Hà Trang Đinh Liệt - Chùa Láng', 'FOOD', 21.023410, 105.805820, '72 Chùa Láng, Láng Thượng, Đống Đa, Hà Nội', 'Đống Đa', '15:00', '23:00', 50000, 100000, 0, 5000, 4.54, 192, 'cold:0.90,cool:0.88,hangout:0.94,evening:0.95,budget_friendly:0.86'),
    (26, 'Phở Thìn Bờ Hồ Chi Nhánh Láng Hạ', 'FOOD', 21.016920, 105.814820, '94 Láng Hạ, Đống Đa, Hà Nội', 'Đống Đa', '06:00', '21:30', 60000, 85000, 0, 5000, 4.52, 164, 'cold:0.92,rainy:0.86,energize:0.88,morning:0.94,indoor:0.84'),
    (27, 'Nướng Bò Nhúng Dấm 555 Tôn Đức Thắng', 'FOOD', 21.024150, 105.833120, '215 Tôn Đức Thắng, Hàng Bột, Đống Đa, Hà Nội', 'Đống Đa', '11:00', '22:30', 130000, 190000, 0, 5000, 4.50, 186, 'cold:0.92,rainy:0.88,hangout:0.92,evening:0.94,group_friendly:0.94'),
    (28, 'Bún Chả Sinh Từ Hoàng Cầu', 'FOOD', 21.016410, 105.823920, '48 Hoàng Cầu, Ô Chợ Dừa, Đống Đa, Hà Nội', 'Đống Đa', '09:30', '21:00', 50000, 80000, 0, 5000, 4.46, 158, 'cool:0.84,sunny:0.80,energize:0.86,lunch:0.94,indoor:0.86'),

    -- Cầu Giấy (7)
    (29, 'Bún Đậu Mắm Tôm Nghĩa Tân', 'FOOD', 21.043210, 105.792450, '104 C2 Tập thể Nghĩa Tân, Cầu Giấy, Hà Nội', 'Cầu Giấy', '09:30', '21:00', 35000, 60000, 0, 5000, 4.58, 234, 'cool:0.84,sunny:0.82,hangout:0.88,lunch:0.94,budget_friendly:0.95'),
    (30, 'Bánh Giò Cô Béo Chợ Nghĩa Tân', 'FOOD', 21.042840, 105.791820, 'Kiot 16 Chợ Nghĩa Tân, Cầu Giấy, Hà Nội', 'Cầu Giấy', '07:00', '19:00', 25000, 40000, 0, 5000, 4.64, 212, 'cold:0.86,rainy:0.82,comfort:0.86,afternoon:0.94,budget_friendly:0.96'),
    (31, 'Lẩu Nướng GoGi House Trung Hòa', 'FOOD', 21.012450, 105.801210, '124 Trung Hòa, Yên Hòa, Cầu Giấy, Hà Nội', 'Cầu Giấy', '10:30', '22:30', 280000, 420000, 0, 0, 4.66, 274, 'cold:0.92,rainy:0.88,hangout:0.94,evening:0.94,indoor:0.96,group_friendly:0.96'),
    (32, 'Phở Gà Nguyệt Chi Nhánh Tô Hiệu', 'FOOD', 21.041920, 105.794520, '212 Tô Hiệu, Dịch Vọng, Cầu Giấy, Hà Nội', 'Cầu Giấy', '06:30', '23:30', 50000, 80000, 0, 0, 4.60, 184, 'cold:0.92,rainy:0.88,comfort:0.92,late_night:0.90,indoor:0.84'),
    (33, 'Cơm Thố Anh Nguyễn Duy Tân', 'FOOD', 21.030840, 105.783420, '38 Duy Tân, Dịch Vọng Hậu, Cầu Giấy, Hà Nội', 'Cầu Giấy', '09:30', '21:30', 45000, 75000, 0, 0, 4.44, 162, 'hot:0.82,humid:0.80,energize:0.90,lunch:0.96,indoor:0.88,budget_friendly:0.86'),
    (34, 'Bún Bò Huế An Cựu Trần Thái Tông', 'FOOD', 21.033450, 105.789210, '85 Trần Thái Tông, Dịch Vọng, Cầu Giấy, Hà Nội', 'Cầu Giấy', '06:30', '21:30', 50000, 75000, 0, 5000, 4.52, 148, 'cold:0.90,rainy:0.86,energize:0.88,morning:0.92,indoor:0.86'),
    (35, 'Ốc Luộc Hải Phòng Quan Hoa', 'FOOD', 21.034920, 105.802410, '165 Quan Hoa, Cầu Giấy, Hà Nội', 'Cầu Giấy', '15:30', '23:00', 55000, 110000, 0, 5000, 4.56, 176, 'cold:0.88,cool:0.88,hangout:0.94,evening:0.95,budget_friendly:0.84'),

    -- Hai Bà Trưng (7)
    (36, 'Phở Thìn 13 Lò Đúc', 'FOOD', 21.016120, 105.855920, '13 Lò Đúc, Phạm Đình Hổ, Hai Bà Trưng, Hà Nội', 'Hai Bà Trưng', '06:00', '21:00', 70000, 95000, 0, 5000, 4.55, 318, 'cold:0.95,rainy:0.90,comfort:0.94,morning:0.95,indoor:0.80'),
    (37, 'Bún Chả Hương Liên (Bún Chả Obama)', 'FOOD', 21.018240, 105.852910, '24 Lê Văn Hưu, Phan Chu Trinh, Hai Bà Trưng, Hà Nội', 'Hai Bà Trưng', '08:00', '20:30', 60000, 95000, 0, 5000, 4.62, 310, 'cool:0.86,sunny:0.82,energize:0.88,lunch:0.96,indoor:0.86'),
    (38, 'Bánh Cuốn Bà Hoành Tô Hiến Thành', 'FOOD', 21.014520, 105.849820, '66 Tô Hiến Thành, Lê Đại Hành, Hai Bà Trưng, Hà Nội', 'Hai Bà Trưng', '06:00', '20:00', 40000, 65000, 0, 5000, 4.58, 224, 'cold:0.86,cool:0.84,comfort:0.90,morning:0.95,budget_friendly:0.88'),
    (39, 'Cháo Sườn Sụn Huyền Anh - Đồng Xuân Bạch Mai', 'FOOD', 21.003820, 105.851210, '298 Bạch Mai, Hai Bà Trưng, Hà Nội', 'Hai Bà Trưng', '14:30', '23:30', 25000, 45000, 0, 0, 4.54, 188, 'cold:0.94,rainy:0.90,comfort:0.94,late_night:0.92,budget_friendly:0.96'),
    (40, 'Bún Riêu Bề Bề Tạ Quang Bửu', 'FOOD', 21.004920, 105.846920, '42 Tạ Quang Bửu, Bách Khoa, Hai Bà Trưng, Hà Nội', 'Hai Bà Trưng', '06:30', '21:00', 45000, 70000, 0, 5000, 4.50, 165, 'cool:0.84,rainy:0.84,energize:0.86,lunch:0.94,budget_friendly:0.88'),
    (41, 'Lẩu Riêu Cua Bắp Bò Phố Huế', 'FOOD', 21.012410, 105.851840, '328 Phố Huế, Hai Bà Trưng, Hà Nội', 'Hai Bà Trưng', '11:00', '23:00', 160000, 240000, 0, 10000, 4.64, 214, 'cold:0.95,rainy:0.92,hangout:0.94,evening:0.95,group_friendly:0.96'),
    (42, 'Bánh Mì Dân Tổ - Trần Khát Chân', 'FOOD', 21.008920, 105.859420, '210 Trần Khát Chân, Thanh Nhàn, Hai Bà Trưng, Hà Nội', 'Hai Bà Trưng', '19:00', '23:59', 25000, 40000, 0, 0, 4.48, 172, 'cold:0.84,cool:0.86,hangout:0.88,late_night:0.96,budget_friendly:0.95'),

    -- Thanh Xuân (6)
    (43, 'Bún Chả Quạt Nguyễn Trãi', 'FOOD', 20.996420, 105.812940, '218 Nguyễn Trãi, Thượng Đình, Thanh Xuân, Hà Nội', 'Thanh Xuân', '09:30', '20:30', 40000, 65000, 0, 0, 4.46, 142, 'cool:0.84,sunny:0.80,energize:0.88,lunch:0.94,budget_friendly:0.92'),
    (44, 'Lẩu Bò Nhúng Dấm Hoàng Văn Thái', 'FOOD', 20.997820, 105.822410, '95 Hoàng Văn Thái, Khương Trung, Thanh Xuân, Hà Nội', 'Thanh Xuân', '10:30', '22:30', 140000, 210000, 0, 5000, 4.58, 196, 'cold:0.94,rainy:0.90,hangout:0.94,evening:0.94,group_friendly:0.95'),
    (45, 'Phở Bò Gia Truyền Vũ Trọng Phụng', 'FOOD', 20.999850, 105.805820, '82 Vũ Trọng Phụng, Thanh Xuân Trung, Thanh Xuân, Hà Nội', 'Thanh Xuân', '06:00', '14:00', 45000, 65000, 0, 0, 4.52, 128, 'cold:0.92,rainy:0.86,comfort:0.90,morning:0.96,budget_friendly:0.88'),
    (46, 'Nướng Lụi Nhân Chính Lê Văn Lương', 'FOOD', 21.004920, 105.803410, '44 Ngõ 68 Lê Văn Lương, Nhân Chính, Thanh Xuân, Hà Nội', 'Thanh Xuân', '17:00', '23:30', 120000, 180000, 0, 5000, 4.50, 168, 'cold:0.92,cool:0.88,hangout:0.95,evening:0.96,group_friendly:0.92'),
    (47, 'Bánh Xèo Nem Lụi Khương Trung', 'FOOD', 20.994210, 105.818920, '142 Khương Trung, Thanh Xuân, Hà Nội', 'Thanh Xuân', '11:00', '22:00', 45000, 80000, 0, 0, 4.54, 154, 'rainy:0.88,cool:0.86,hangout:0.90,afternoon:0.90,budget_friendly:0.90'),
    (48, 'Cơm Niêu Singapore Kombo Royal City', 'FOOD', 21.002910, 105.815240, 'B2-R4 Royal City, 72A Nguyễn Trãi, Thanh Xuân, Hà Nội', 'Thanh Xuân', '10:00', '22:00', 85000, 130000, 0, 5000, 4.56, 204, 'hot:0.90,rainy:0.88,energize:0.86,lunch:0.92,indoor:0.98,parking_easy:0.92'),

    -- Hà Đông (6)
    (49, 'Bún Đậu Mắm Tôm Văn Quán', 'FOOD', 20.975420, 105.788920, '28 Đường 19/5, Văn Quán, Hà Đông, Hà Nội', 'Hà Đông', '09:30', '21:00', 35000, 55000, 0, 0, 4.52, 168, 'cool:0.84,sunny:0.82,hangout:0.88,lunch:0.94,budget_friendly:0.96'),
    (50, 'Phở Bò Sốt Vang Quang Trung Hà Đông', 'FOOD', 20.968920, 105.774820, '245 Quang Trung, La Khê, Hà Đông, Hà Nội', 'Hà Đông', '06:00', '21:30', 45000, 65000, 0, 0, 4.56, 152, 'cold:0.92,rainy:0.88,comfort:0.92,morning:0.94,budget_friendly:0.90'),
    (51, 'Lẩu Ếch Hồ Văn Quán', 'FOOD', 20.976840, 105.787120, '12 Ven Hồ Văn Quán, Hà Đông, Hà Nội', 'Hà Đông', '16:30', '23:30', 130000, 195000, 0, 5000, 4.60, 218, 'cold:0.94,cool:0.88,hangout:0.94,evening:0.96,lake_view:0.86,group_friendly:0.94'),
    (52, 'Bánh Cuốn Thanh Trì Mộ Lao', 'FOOD', 20.980420, 105.782410, '68 Nguyễn Văn Lộc, Mộ Lao, Hà Đông, Hà Nội', 'Hà Đông', '06:00', '14:00', 30000, 50000, 0, 0, 4.48, 114, 'cool:0.84,humid:0.78,comfort:0.88,morning:0.95,budget_friendly:0.94'),
    (53, 'Ốc Nóng Bà Già Nguyễn Khuyến', 'FOOD', 20.973920, 105.783450, '104 Nguyễn Khuyến, Văn Quán, Hà Đông, Hà Nội', 'Hà Đông', '15:00', '22:30', 45000, 90000, 0, 0, 4.54, 162, 'cold:0.88,rainy:0.84,hangout:0.92,afternoon:0.90,budget_friendly:0.90'),
    (54, 'Nướng Lẩu K-Pub Mộ Lao', 'FOOD', 20.981240, 105.781920, '118 Nguyễn Văn Lộc, Mộ Lao, Hà Đông, Hà Nội', 'Hà Đông', '10:30', '22:30', 220000, 340000, 0, 0, 4.62, 194, 'cold:0.90,rainy:0.86,hangout:0.94,evening:0.94,indoor:0.94,parking_easy:0.88'),

    -- Long Biên (5)
    (55, 'Phở Gà Trộn Ngọc Lâm', 'FOOD', 21.045420, 105.872910, '182 Ngọc Lâm, Long Biên, Hà Nội', 'Long Biên', '06:30', '22:00', 40000, 65000, 0, 0, 4.54, 148, 'cool:0.86,hot:0.82,comfort:0.88,morning:0.92,budget_friendly:0.92'),
    (56, 'Bún Cá Rô Đồng Nguyễn Văn Cừ', 'FOOD', 21.044120, 105.876840, '356 Nguyễn Văn Cừ, Bồ Đề, Long Biên, Hà Nội', 'Long Biên', '06:30', '21:00', 40000, 60000, 0, 0, 4.50, 132, 'cool:0.84,rainy:0.84,energize:0.86,lunch:0.94,budget_friendly:0.90'),
    (57, 'Lẩu Dê Nhất Ly Cổ Linh', 'FOOD', 21.028920, 105.894210, '88 Cổ Linh, Long Biên, Hà Nội', 'Long Biên', '10:30', '22:30', 180000, 280000, 0, 0, 4.58, 176, 'cold:0.92,rainy:0.88,hangout:0.94,evening:0.94,group_friendly:0.96,parking_easy:0.92'),
    (58, 'Bánh Mì Sốt Vang Bồ Đề', 'FOOD', 21.040210, 105.873420, '52 Lâm Du, Bồ Đề, Long Biên, Hà Nội', 'Long Biên', '06:30', '20:30', 30000, 50000, 0, 0, 4.48, 108, 'cold:0.88,rainy:0.84,comfort:0.88,morning:0.94,budget_friendly:0.94'),
    (59, 'Sushi Hokkaido Sachi AEON Mall Long Biên', 'FOOD', 21.026840, 105.899210, 'Tầng 3 AEON Mall, 27 Cổ Linh, Long Biên, Hà Nội', 'Long Biên', '10:00', '22:00', 220000, 380000, 0, 0, 4.72, 236, 'hot:0.90,rainy:0.88,dating:0.92,evening:0.92,indoor:0.98,parking_easy:0.96'),

    -- Nam Từ Liêm (6)
    (60, 'Nướng Hàn Quốc Meat Plus Mỹ Đình', 'FOOD', 21.019840, 105.774520, 'B1 Golden Palace, Mễ Trì, Nam Từ Liêm, Hà Nội', 'Nam Từ Liêm', '11:00', '22:30', 260000, 400000, 0, 5000, 4.74, 292, 'cold:0.92,rainy:0.88,hangout:0.92,evening:0.95,indoor:0.96,group_friendly:0.95'),
    (61, 'Bún Bò Huế Ngự Bình Mỹ Đình', 'FOOD', 21.031240, 105.768920, '24 Hàm Nghi, Cầu Diễn, Nam Từ Liêm, Hà Nội', 'Nam Từ Liêm', '06:30', '21:30', 45000, 70000, 0, 0, 4.52, 144, 'cold:0.90,rainy:0.86,energize:0.88,morning:0.92,budget_friendly:0.88'),
    (62, 'Gà Rán Hàn Quốc Don Chicken The Manor', 'FOOD', 21.015420, 105.777920, 'B012 The Manor, Mễ Trì, Nam Từ Liêm, Hà Nội', 'Nam Từ Liêm', '11:00', '22:30', 150000, 230000, 0, 5000, 4.58, 208, 'rainy:0.86,cool:0.84,hangout:0.92,evening:0.92,indoor:0.94,group_friendly:0.92'),
    (63, 'Phở Bò Nam Định Lê Đức Thọ', 'FOOD', 21.028920, 105.767420, '68 Lê Đức Thọ, Mỹ Đình 2, Nam Từ Liêm, Hà Nội', 'Nam Từ Liêm', '05:30', '23:30', 40000, 65000, 0, 0, 4.46, 136, 'cold:0.92,rainy:0.86,comfort:0.90,late_night:0.90,budget_friendly:0.92'),
    (64, 'Lẩu Thái Tomyum Trung Văn', 'FOOD', 20.998920, 105.784520, '36 Tố Hữu, Trung Văn, Nam Từ Liêm, Hà Nội', 'Nam Từ Liêm', '10:30', '22:30', 140000, 210000, 0, 0, 4.54, 158, 'cold:0.92,rainy:0.90,hangout:0.92,evening:0.94,indoor:0.90,parking_easy:0.86'),
    (65, 'Bánh Canh Ghẹ Út Còi Mễ Trì', 'FOOD', 21.011420, 105.779820, '112 Mễ Trì Hạ, Nam Từ Liêm, Hà Nội', 'Nam Từ Liêm', '08:00', '21:30', 55000, 90000, 0, 0, 4.50, 126, 'cold:0.88,rainy:0.84,comfort:0.88,lunch:0.92,indoor:0.86'),

    -- =========================================================================
    -- CATEGORY: DRINK (55 places: seed_id 66..120)
    -- =========================================================================
    -- Hoàn Kiếm (7)
    (66, 'Cà Phê Giảng - Cà Phê Trứng Nguyên Bản', 'DRINK', 21.033420, 105.854320, '39 Nguyễn Hữu Huân, Lý Thái Tổ, Hoàn Kiếm, Hà Nội', 'Hoàn Kiếm', '07:00', '22:00', 35000, 60000, 0, 5000, 4.78, 318, 'cold:0.95,rainy:0.92,comfort:0.94,chill:0.90,morning:0.92,indoor:0.84'),
    (67, 'Cà Phê Đinh - View Hồ Gươm Cổ Điển', 'DRINK', 21.031920, 105.852410, '13 Đinh Tiên Hoàng, Hàng Trống, Hoàn Kiếm, Hà Nội', 'Hoàn Kiếm', '07:00', '22:30', 30000, 55000, 0, 10000, 4.68, 286, 'cold:0.90,rainy:0.88,chill:0.92,afternoon:0.92,lake_view:0.88,budget_friendly:0.88'),
    (68, 'Tranquil Books & Coffee Nguyễn Quang Bích', 'DRINK', 21.030840, 105.845920, '5 Nguyễn Quang Bích, Cửa Đông, Hoàn Kiếm, Hà Nội', 'Hoàn Kiếm', '08:00', '22:30', 50000, 80000, 0, 5000, 4.82, 294, 'rainy:0.94,healing:0.94,deadline:0.90,afternoon:0.90,quiet:0.96,wifi_plug:0.90'),
    (69, 'Loading T Café Chân Cầm', 'DRINK', 21.029450, 105.847620, '8 Chân Cầm, Hàng Trống, Hoàn Kiếm, Hà Nội', 'Hoàn Kiếm', '08:00', '18:00', 50000, 85000, 0, 5000, 4.76, 214, 'rainy:0.92,cool:0.88,dating:0.88,healing:0.90,afternoon:0.92,quiet:0.90'),
    (70, 'Trà Chanh Nhà Thờ Lớn', 'DRINK', 21.028820, 105.849520, '24 Nhà Thờ, Hàng Trống, Hoàn Kiếm, Hà Nội', 'Hoàn Kiếm', '08:30', '23:30', 15000, 35000, 0, 5000, 4.45, 276, 'hot:0.86,cool:0.90,hangout:0.94,evening:0.95,outdoor:0.94,budget_friendly:0.96'),
    (71, 'Serein Cafe & Lounge Ga Long Biên', 'DRINK', 21.040420, 105.851240, '16 Tập thể Ga Long Biên, Đồng Xuân, Hoàn Kiếm, Hà Nội', 'Hoàn Kiếm', '08:00', '23:00', 55000, 95000, 0, 5000, 4.64, 242, 'cool:0.90,sunny:0.86,dating:0.90,chill:0.92,afternoon:0.94,rooftop:0.94'),
    (72, 'The Note Coffee Lương Văn Can', 'DRINK', 21.031650, 105.851820, '64 Lương Văn Can, Hàng Trống, Hoàn Kiếm, Hà Nội', 'Hoàn Kiếm', '07:30', '22:30', 45000, 75000, 0, 5000, 4.70, 265, 'sunny:0.84,cool:0.86,dating:0.88,chill:0.90,lake_view:0.92,indoor:0.86'),

    -- Ba Đình (6)
    (73, 'Cà Phê Yên Quán Thánh', 'DRINK', 21.040820, 105.839240, '184 Quán Thánh, Ba Đình, Hà Nội', 'Ba Đình', '07:30', '18:00', 45000, 70000, 0, 0, 4.76, 248, 'sunny:0.88,cool:0.90,energize:0.92,morning:0.96,outdoor:0.82'),
    (74, 'All Day Coffee Quang Trung - Kim Mã', 'DRINK', 21.031620, 105.816820, '55 Kim Mã Thượng, Cống Vị, Ba Đình, Hà Nội', 'Ba Đình', '07:00', '23:00', 55000, 95000, 0, 0, 4.68, 224, 'hot:0.88,rainy:0.86,deadline:0.94,afternoon:0.92,indoor:0.94,wifi_plug:0.95'),
    (75, 'Xofa Café & Bistro Tống Duy Tân - Điện Biên Phủ', 'DRINK', 21.030920, 105.841450, '14 Tống Duy Tân, Điện Biên, Ba Đình, Hà Nội', 'Ba Đình', '00:00', '23:59', 55000, 95000, 0, 5000, 4.66, 295, 'rainy:0.90,cold:0.88,chill:0.92,late_night:0.98,indoor:0.90,wifi_plug:0.90'),
    (76, 'De.Tầm Café Yên Thế', 'DRINK', 21.031420, 105.838120, '33 Yên Thế, Điện Biên, Ba Đình, Hà Nội', 'Ba Đình', '07:30', '22:00', 45000, 75000, 0, 0, 4.74, 198, 'cool:0.88,rainy:0.88,healing:0.92,quiet:0.94,afternoon:0.92,indoor:0.88'),
    (77, 'Highlands Coffee Cột Cờ Điện Biên Phủ', 'DRINK', 21.032420, 105.839820, '28A Điện Biên Phủ, Ba Đình, Hà Nội', 'Ba Đình', '07:00', '22:30', 45000, 75000, 0, 5000, 4.52, 238, 'sunny:0.88,cool:0.88,hangout:0.88,morning:0.90,outdoor:0.90,parking_easy:0.86'),
    (78, 'Trà Đá & Cà Phê Ven Hồ Trúc Bạch', 'DRINK', 21.045420, 105.840920, '40 Trấn Vũ, Trúc Bạch, Ba Đình, Hà Nội', 'Ba Đình', '07:00', '23:00', 25000, 50000, 0, 0, 4.50, 174, 'cool:0.92,sunny:0.84,chill:0.92,evening:0.92,lake_view:0.94,budget_friendly:0.92'),

    -- Tây Hồ (7)
    (79, 'Maison de Blanc - Tây Hồ', 'DRINK', 21.059820, 105.822410, '5 Tây Hồ, Quảng An, Tây Hồ, Hà Nội', 'Tây Hồ', '08:00', '22:30', 60000, 110000, 0, 0, 4.76, 264, 'sunny:0.90,cool:0.90,dating:0.94,afternoon:0.94,lake_view:0.88,indoor:0.90'),
    (80, 'BonjouR Cafe Trích Sài View Hồ Tây', 'DRINK', 21.049820, 105.816240, '129 Trích Sài, Bưởi, Tây Hồ, Hà Nội', 'Tây Hồ', '07:30', '23:00', 45000, 80000, 0, 0, 4.66, 232, 'cool:0.92,sunny:0.88,chill:0.94,afternoon:0.95,lake_view:0.96,outdoor:0.88'),
    (81, 'Laika Cafe Vệ Hồ Hoàng Hôn', 'DRINK', 21.057420, 105.812420, '18 Vệ Hồ, Xuân La, Tây Hồ, Hà Nội', 'Tây Hồ', '07:00', '23:00', 45000, 75000, 0, 0, 4.62, 248, 'sunny:0.88,cool:0.90,hangout:0.90,afternoon:0.94,lake_view:0.94,rooftop:0.88'),
    (82, 'Ohi Tree & Coffee Từ Hoa', 'DRINK', 21.061920, 105.828410, '58 Từ Hoa, Quảng An, Tây Hồ, Hà Nội', 'Tây Hồ', '08:00', '22:00', 55000, 90000, 0, 0, 4.74, 186, 'cool:0.90,rainy:0.86,healing:0.94,quiet:0.92,lake_view:0.90,afternoon:0.92'),
    (83, 'Kafa Café Nguyễn Đình Thi', 'DRINK', 21.046820, 105.826410, '97 Nguyễn Đình Thi, Thụy Khuê, Tây Hồ, Hà Nội', 'Tây Hồ', '07:00', '23:30', 30000, 55000, 0, 5000, 4.52, 218, 'cool:0.90,hot:0.82,hangout:0.92,evening:0.94,lake_view:0.92,budget_friendly:0.90'),
    (84, '6 Degrees Rooftop Nghi Tàm', 'DRINK', 21.055920, 105.834210, '189 Nghi Tàm, Yên Phụ, Tây Hồ, Hà Nội', 'Tây Hồ', '08:00', '23:30', 80000, 180000, 0, 0, 4.72, 254, 'cool:0.92,sunny:0.84,dating:0.96,evening:0.96,rooftop:0.98,lake_view:0.95'),
    (85, 'Hanoi Roastery Quảng Khánh', 'DRINK', 21.063840, 105.820920, '26 Quảng Khánh, Quảng An, Tây Hồ, Hà Nội', 'Tây Hồ', '07:30', '21:30', 50000, 85000, 0, 0, 4.70, 162, 'rainy:0.88,cool:0.88,deadline:0.90,morning:0.92,quiet:0.90,wifi_plug:0.92'),

    -- Đống Đa (6)
    (86, 'Cà Phê Nola - Đặng Văn Ngữ', 'DRINK', 21.011420, 105.831210, '46 Đặng Văn Ngữ, Trung Tự, Đống Đa, Hà Nội', 'Đống Đa', '08:00', '22:30', 45000, 75000, 0, 0, 4.66, 194, 'rainy:0.88,cool:0.86,chill:0.90,afternoon:0.92,indoor:0.88,quiet:0.88'),
    (87, 'Kafeville Yên Lãng', 'DRINK', 21.013240, 105.816920, '23 Yên Lãng, Trung Liệt, Đống Đa, Hà Nội', 'Đống Đa', '07:30', '22:00', 50000, 85000, 0, 0, 4.74, 212, 'hot:0.86,rainy:0.88,deadline:0.94,morning:0.92,indoor:0.92,wifi_plug:0.95'),
    (88, 'Trill Rooftop Cafe - Chùa Bộc', 'DRINK', 21.008920, 105.826410, 'Tầng 9, 12 Chùa Bộc, Quang Trung, Đống Đa, Hà Nội', 'Đống Đa', '08:00', '23:00', 55000, 95000, 0, 5000, 4.62, 234, 'cool:0.90,sunny:0.84,dating:0.90,evening:0.94,rooftop:0.95'),
    (89, 'Bấc Cafe & Chill Hoàng Cầu', 'DRINK', 21.017420, 105.825120, '38 Mai Anh Tuấn, Ô Chợ Dừa, Đống Đa, Hà Nội', 'Đống Đa', '07:30', '23:00', 40000, 70000, 0, 0, 4.64, 188, 'cool:0.90,sunny:0.84,chill:0.92,afternoon:0.92,lake_view:0.90'),
    (90, 'Cộng Cà Phê Thái Hà', 'DRINK', 21.014920, 105.821920, '101 Thái Hà, Trung Liệt, Đống Đa, Hà Nội', 'Đống Đa', '07:30', '23:30', 45000, 75000, 0, 5000, 4.56, 268, 'rainy:0.90,cold:0.88,hangout:0.90,evening:0.92,indoor:0.88'),
    (91, 'Xóm Cà Phê Xã Đàn 2', 'DRINK', 21.013820, 105.834210, '24 Ngõ Xã Đàn 2, Nam Đồng, Đống Đa, Hà Nội', 'Đống Đa', '08:00', '23:00', 35000, 60000, 0, 0, 4.58, 164, 'hot:0.84,rainy:0.86,deadline:0.92,afternoon:0.90,wifi_plug:0.94,budget_friendly:0.88'),

    -- Cầu Giấy (6)
    (92, 'The Coffee House Vũ Phạm Hàm', 'DRINK', 21.016920, 105.798410, '56 Vũ Phạm Hàm, Yên Hòa, Cầu Giấy, Hà Nội', 'Cầu Giấy', '07:00', '22:30', 45000, 75000, 0, 0, 4.60, 242, 'hot:0.90,rainy:0.88,deadline:0.95,afternoon:0.92,indoor:0.94,wifi_plug:0.96'),
    (93, 'Sứ Coffee & Tea Nghĩa Tân', 'DRINK', 21.042410, 105.793820, '18 Tô Hiệu, Nghĩa Tân, Cầu Giấy, Hà Nội', 'Cầu Giấy', '07:30', '23:00', 35000, 65000, 0, 0, 4.62, 178, 'cool:0.88,rainy:0.86,chill:0.90,evening:0.90,indoor:0.88,budget_friendly:0.88'),
    (94, 'Aha Cafe Trần Thái Tông', 'DRINK', 21.032920, 105.788920, '42 Trần Thái Tông, Dịch Vọng, Cầu Giấy, Hà Nội', 'Cầu Giấy', '07:00', '23:30', 30000, 55000, 0, 0, 4.46, 204, 'cool:0.88,hot:0.82,hangout:0.92,morning:0.90,outdoor:0.88,budget_friendly:0.92'),
    (95, 'Tổ Chim Xanh - Bluebirds'' Nest Cầu Giấy', 'DRINK', 21.036420, 105.796210, '19 Ngõ 165 Cầu Giấy, Quan Hoa, Cầu Giấy, Hà Nội', 'Cầu Giấy', '08:00', '22:30', 45000, 75000, 0, 0, 4.74, 192, 'rainy:0.92,cold:0.86,healing:0.94,deadline:0.92,quiet:0.96,wifi_plug:0.92'),
    (96, 'Gạt Tàn Coffee Duy Tân', 'DRINK', 21.031210, 105.782920, '12 Ngõ 76 Duy Tân, Dịch Vọng Hậu, Cầu Giấy, Hà Nội', 'Cầu Giấy', '07:00', '22:00', 40000, 65000, 0, 0, 4.58, 156, 'hot:0.88,humid:0.84,deadline:0.94,morning:0.90,indoor:0.92,wifi_plug:0.94'),
    (97, 'Katinat Saigon Kafe Trung Hòa', 'DRINK', 21.011920, 105.802410, '88 Trung Hòa, Cầu Giấy, Hà Nội', 'Cầu Giấy', '07:00', '23:00', 50000, 80000, 0, 0, 4.64, 226, 'hot:0.88,sunny:0.84,hangout:0.90,afternoon:0.92,indoor:0.92,parking_easy:0.86'),

    -- Hai Bà Trưng (5)
    (98, 'Hanoi House - Bùi Thị Xuân', 'DRINK', 21.015420, 105.849210, '112 Bùi Thị Xuân, Hai Bà Trưng, Hà Nội', 'Hai Bà Trưng', '08:00', '23:00', 50000, 85000, 0, 5000, 4.72, 208, 'rainy:0.90,cold:0.88,dating:0.90,chill:0.92,evening:0.92,quiet:0.88'),
    (99, 'Timeline Coffee Tạ Quang Bửu', 'DRINK', 21.005420, 105.847420, '78 Tạ Quang Bửu, Bách Khoa, Hai Bà Trưng, Hà Nội', 'Hai Bà Trưng', '07:30', '23:00', 35000, 60000, 0, 0, 4.58, 184, 'hot:0.86,rainy:0.86,deadline:0.94,afternoon:0.92,wifi_plug:0.95,budget_friendly:0.90'),
    (100, 'Blackbird Coffee Chân Cầm - Lò Đúc', 'DRINK', 21.014920, 105.856420, '63B Lò Đúc, Phạm Đình Hổ, Hai Bà Trưng, Hà Nội', 'Hai Bà Trưng', '07:00', '21:30', 50000, 85000, 0, 5000, 4.78, 232, 'cool:0.88,rainy:0.86,energize:0.92,morning:0.94,indoor:0.90,quiet:0.88'),
    (101, 'Trà Chanh Bụi Phố Bách Khoa', 'DRINK', 21.004120, 105.845920, '15 Trần Đại Nghĩa, Bách Khoa, Hai Bà Trưng, Hà Nội', 'Hai Bà Trưng', '08:00', '23:30', 18000, 35000, 0, 0, 4.42, 196, 'hot:0.86,cool:0.88,hangout:0.94,evening:0.94,outdoor:0.90,budget_friendly:0.96'),
    (102, 'Phê La Bà Triệu', 'DRINK', 21.016820, 105.849820, '65 Phạm Ngọc Thạch, Bạch Mai, Hai Bà Trưng, Hà Nội', 'Hai Bà Trưng', '07:30', '23:00', 50000, 75000, 0, 5000, 4.70, 264, 'cool:0.88,sunny:0.84,hangout:0.90,afternoon:0.94,outdoor:0.82'),

    -- Thanh Xuân (5)
    (103, 'Trill Rooftop Cafe Hei Tower Ngụy Như Kon Tum', 'DRINK', 21.001420, 105.802120, 'Tầng 26 Hei Tower, 1 Ngụy Như Kon Tum, Thanh Xuân, Hà Nội', 'Thanh Xuân', '08:00', '23:00', 60000, 110000, 0, 5000, 4.68, 284, 'cool:0.92,sunny:0.86,dating:0.94,evening:0.95,rooftop:0.98,parking_easy:0.88'),
    (104, 'An''s Garden Coffee Lê Văn Lương', 'DRINK', 21.004120, 105.801240, '56BT8 Lê Văn Lương, Nhân Chính, Thanh Xuân, Hà Nội', 'Thanh Xuân', '07:00', '22:30', 50000, 85000, 0, 0, 4.66, 212, 'sunny:0.88,cool:0.90,healing:0.90,morning:0.92,outdoor:0.88,parking_easy:0.88'),
    (105, 'Kafa Café Hoàng Đạo Thúy', 'DRINK', 21.006820, 105.804920, '34 Hoàng Đạo Thúy, Nhân Chính, Thanh Xuân, Hà Nội', 'Thanh Xuân', '07:00', '23:00', 30000, 55000, 0, 0, 4.48, 174, 'cool:0.86,hot:0.82,hangout:0.90,morning:0.90,outdoor:0.86,budget_friendly:0.92'),
    (106, 'Highlands Coffee Royal City', 'DRINK', 21.003120, 105.815620, 'R1 Royal City, 72A Nguyễn Trãi, Thanh Xuân, Hà Nội', 'Thanh Xuân', '07:00', '22:30', 45000, 75000, 0, 5000, 4.54, 246, 'hot:0.92,rainy:0.88,deadline:0.90,afternoon:0.92,indoor:0.96,wifi_plug:0.88'),
    (107, 'Mộc Trà Quán Khương Đình', 'DRINK', 20.992410, 105.812420, '88 Khương Đình, Hạ Đình, Thanh Xuân, Hà Nội', 'Thanh Xuân', '08:00', '22:30', 35000, 60000, 0, 0, 4.56, 132, 'rainy:0.88,cool:0.88,healing:0.90,afternoon:0.90,quiet:0.92,budget_friendly:0.90'),

    -- Hà Đông (4)
    (108, 'An''s Garden Cafe Hồ Văn Quán', 'DRINK', 20.976120, 105.788210, '56 BT8 Hồ Văn Quán, Hà Đông, Hà Nội', 'Hà Đông', '07:00', '23:00', 45000, 80000, 0, 0, 4.74, 258, 'sunny:0.88,cool:0.92,dating:0.90,chill:0.92,lake_view:0.94,parking_easy:0.90'),
    (109, 'Laika Cafe Nguyễn Văn Lộc', 'DRINK', 20.980920, 105.782120, '42 Nguyễn Văn Lộc, Mộ Lao, Hà Đông, Hà Nội', 'Hà Đông', '07:00', '23:30', 40000, 70000, 0, 0, 4.58, 192, 'hot:0.86,cool:0.86,hangout:0.92,evening:0.92,indoor:0.88,wifi_plug:0.88'),
    (110, 'The Coffee House Aeon Mall Hà Đông', 'DRINK', 20.989120, 105.752420, 'Tầng 1 AEON Mall Hà Đông, Dương Nội, Hà Đông, Hà Nội', 'Hà Đông', '09:00', '22:00', 45000, 75000, 0, 0, 4.62, 214, 'hot:0.92,rainy:0.90,deadline:0.90,afternoon:0.92,indoor:0.98,parking_easy:0.96'),
    (111, 'Tiệm Trà Chanh & Cà Phê Phố Lụa Vạn Phúc', 'DRINK', 20.979420, 105.771210, '24 Phố Lụa, Vạn Phúc, Hà Đông, Hà Nội', 'Hà Đông', '08:00', '22:30', 25000, 45000, 0, 0, 4.50, 138, 'cool:0.88,sunny:0.84,chill:0.88,afternoon:0.92,outdoor:0.88,budget_friendly:0.94'),

    -- Long Biên (4)
    (112, 'Kafe 1989 Ngọc Lâm', 'DRINK', 21.044920, 105.873820, '94 Ngọc Lâm, Long Biên, Hà Nội', 'Long Biên', '07:30', '22:30', 35000, 65000, 0, 0, 4.60, 162, 'rainy:0.88,cool:0.88,chill:0.90,afternoon:0.92,quiet:0.88,budget_friendly:0.90'),
    (113, 'Sông Hồng Rooftop Coffee Bồ Đề', 'DRINK', 21.038920, 105.871240, '182 Bồ Đề, Long Biên, Hà Nội', 'Long Biên', '08:00', '23:00', 45000, 80000, 0, 0, 4.66, 174, 'cool:0.92,sunny:0.86,dating:0.90,evening:0.94,rooftop:0.94,parking_easy:0.88'),
    (114, 'Highlands Coffee Savico Megamall', 'DRINK', 21.050420, 105.892410, '7-9 Nguyễn Văn Linh, Gia Thụy, Long Biên, Hà Nội', 'Long Biên', '07:30', '22:00', 45000, 75000, 0, 0, 4.54, 188, 'hot:0.90,rainy:0.88,deadline:0.90,afternoon:0.90,indoor:0.95,parking_easy:0.94'),
    (115, 'Trà Sữa & Cà Phê Ven Hồ Sài Đồng', 'DRINK', 21.036120, 105.898420, '22 Vũ Xuân Thiều, Sài Đồng, Long Biên, Hà Nội', 'Long Biên', '08:00', '23:00', 30000, 55000, 0, 0, 4.52, 128, 'cool:0.90,sunny:0.84,hangout:0.90,evening:0.92,lake_view:0.88,budget_friendly:0.92'),

    -- Nam Từ Liêm (5)
    (116, 'Starbucks The Manor Mễ Trì', 'DRINK', 21.015840, 105.778210, 'G01 The Manor, Mễ Trì, Nam Từ Liêm, Hà Nội', 'Nam Từ Liêm', '07:00', '22:30', 75000, 120000, 0, 5000, 4.68, 256, 'hot:0.90,rainy:0.88,deadline:0.95,morning:0.92,indoor:0.96,wifi_plug:0.94'),
    (117, 'Cộng Cà Phê Mỹ Đình', 'DRINK', 21.028120, 105.768410, '18 Nguyễn Cơ Thạch, Cầu Diễn, Nam Từ Liêm, Hà Nội', 'Nam Từ Liêm', '07:30', '23:00', 45000, 75000, 0, 0, 4.58, 198, 'rainy:0.88,cold:0.86,hangout:0.90,evening:0.92,indoor:0.88,parking_easy:0.86'),
    (118, 'Lofita Tea & Coffee Vinhomes Smart City', 'DRINK', 21.005420, 105.756820, 'Shophouse S1.06 Vinhomes Smart City, Tây Mỗ, Nam Từ Liêm, Hà Nội', 'Nam Từ Liêm', '07:30', '22:30', 45000, 75000, 0, 0, 4.62, 164, 'sunny:0.88,cool:0.88,chill:0.90,afternoon:0.92,indoor:0.92,parking_easy:0.92'),
    (119, 'The Coffee House Hàm Nghi', 'DRINK', 21.032420, 105.767920, 'HD Mon City, Hàm Nghi, Mỹ Đình 2, Nam Từ Liêm, Hà Nội', 'Nam Từ Liêm', '07:00', '22:30', 45000, 75000, 0, 0, 4.60, 212, 'hot:0.90,rainy:0.88,deadline:0.94,afternoon:0.92,indoor:0.94,wifi_plug:0.95'),
    (120, 'Trà Chanh Sân Vận Động Mỹ Đình', 'DRINK', 21.020920, 105.764120, 'Quảng trường Lê Đức Thọ, Mỹ Đình 1, Nam Từ Liêm, Hà Nội', 'Nam Từ Liêm', '16:30', '23:59', 15000, 35000, 0, 5000, 4.44, 224, 'cool:0.92,hot:0.84,hangout:0.95,evening:0.96,outdoor:0.96,budget_friendly:0.96'),

    -- =========================================================================
    -- CATEGORY: SCENIC (40 places: seed_id 121..160)
    -- =========================================================================
    -- Hoàn Kiếm (6)
    (121, 'Hồ Hoàn Kiếm & Tháp Rùa', 'SCENIC', 21.028770, 105.852250, 'Đinh Tiên Hoàng, Hàng Trống, Hoàn Kiếm, Hà Nội', 'Hoàn Kiếm', '00:00', '23:59', 0, 30000, 0, 10000, 4.88, 320, 'cool:0.95,chill:0.94,dating:0.92,evening:0.94,lake_view:0.98,outdoor:0.96'),
    (122, 'Phố Đi Bộ Hồ Gươm & Quảng Trường Đông Kinh Nghĩa Thục', 'SCENIC', 21.031520, 105.851920, 'Quảng trường Đông Kinh Nghĩa Thục, Hoàn Kiếm, Hà Nội', 'Hoàn Kiếm', '19:00', '23:59', 0, 50000, 0, 10000, 4.82, 312, 'cool:0.94,sunny:0.86,hangout:0.96,dating:0.90,evening:0.98,outdoor:0.96'),
    (123, 'Nhà Thờ Lớn Hà Nội', 'SCENIC', 21.028870, 105.848920, '40 Nhà Chung, Hàng Trống, Hoàn Kiếm, Hà Nội', 'Hoàn Kiếm', '05:30', '20:30', 0, 30000, 0, 5000, 4.78, 296, 'cool:0.90,sunny:0.88,dating:0.88,chill:0.90,afternoon:0.92,outdoor:0.90'),
    (124, 'Phố Sách Hà Nội 19/12', 'SCENIC', 21.024120, 105.849820, 'Phố 19 Tháng 12, Trần Hưng Đạo, Hoàn Kiếm, Hà Nội', 'Hoàn Kiếm', '08:00', '22:00', 0, 80000, 0, 5000, 4.68, 224, 'cool:0.90,sunny:0.88,healing:0.92,quiet:0.92,afternoon:0.94,outdoor:0.88'),
    (125, 'Di Tích Nhà Tù Hỏa Lò', 'SCENIC', 21.025320, 105.846520, '1 Hỏa Lò, Trần Hưng Đạo, Hoàn Kiếm, Hà Nội', 'Hoàn Kiếm', '08:00', '17:00', 50000, 100000, 50000, 5000, 4.86, 308, 'hot:0.88,rainy:0.90,healing:0.82,morning:0.92,indoor:0.94'),
    (126, 'Nhà Hát Lớn Hà Nội', 'SCENIC', 21.024210, 105.857620, '1 Tràng Tiền, Phan Chu Trinh, Hoàn Kiếm, Hà Nội', 'Hoàn Kiếm', '07:00', '22:00', 0, 120000, 0, 10000, 4.80, 274, 'cool:0.92,sunny:0.88,dating:0.92,evening:0.94,outdoor:0.90'),

    -- Ba Đình (5)
    (127, 'Hoàng Thành Thăng Long', 'SCENIC', 21.035240, 105.840210, '19C Hoàng Diệu, Điện Biên, Ba Đình, Hà Nội', 'Ba Đình', '08:00', '17:00', 70000, 150000, 70000, 5000, 4.82, 294, 'sunny:0.90,cool:0.92,healing:0.88,morning:0.94,outdoor:0.92,parking_easy:0.88'),
    (128, 'Quảng Trường Ba Đình & Lăng Chủ Tịch Hồ Chí Minh', 'SCENIC', 21.036780, 105.834680, '2 Hùng Vương, Điện Biên, Ba Đình, Hà Nội', 'Ba Đình', '06:00', '21:30', 0, 20000, 0, 5000, 4.90, 318, 'cool:0.94,sunny:0.90,healing:0.88,morning:0.96,evening:0.94,outdoor:0.96'),
    (129, 'Phố Phan Đình Phùng - Con Đường Mùa Thu', 'SCENIC', 21.040420, 105.842410, 'Phan Đình Phùng, Quán Thánh, Ba Đình, Hà Nội', 'Ba Đình', '06:00', '22:00', 0, 30000, 0, 5000, 4.84, 286, 'sunny:0.94,cool:0.96,dating:0.92,healing:0.92,morning:0.94,outdoor:0.96'),
    (130, 'Vườn Bách Thảo Hà Nội', 'SCENIC', 21.039820, 105.829420, '3 Hoàng Hoa Thám, Ngọc Hà, Ba Đình, Hà Nội', 'Ba Đình', '05:30', '20:00', 10000, 30000, 10000, 5000, 4.66, 214, 'sunny:0.88,cool:0.92,healing:0.94,morning:0.95,quiet:0.92,outdoor:0.96'),
    (131, 'Chùa Một Cột & Bảo Tàng Hồ Chí Minh', 'SCENIC', 21.035820, 105.833620, 'Chùa Một Cột, Đội Cấn, Ba Đình, Hà Nội', 'Ba Đình', '07:00', '18:00', 0, 40000, 0, 5000, 4.78, 268, 'sunny:0.88,cool:0.90,healing:0.90,morning:0.94,outdoor:0.90'),

    -- Tây Hồ (5)
    (132, 'Đường Ven Hồ Tây - Ngắm Hoàng Hôn Nguyễn Đình Thi', 'SCENIC', 21.048420, 105.822410, 'Nguyễn Đình Thi - Trích Sài, Tây Hồ, Hà Nội', 'Tây Hồ', '00:00', '23:59', 0, 30000, 0, 5000, 4.88, 316, 'cool:0.96,chill:0.96,dating:0.96,afternoon:0.98,lake_view:0.98,outdoor:0.96'),
    (133, 'Chùa Trấn Quốc Cổ Tự', 'SCENIC', 21.047820, 105.836820, '46 Thanh Niên, Yên Phụ, Tây Hồ, Hà Nội', 'Tây Hồ', '07:30', '18:00', 0, 20000, 0, 5000, 4.82, 298, 'sunny:0.90,cool:0.92,healing:0.95,morning:0.94,lake_view:0.96,quiet:0.90'),
    (134, 'Bãi Đá Sông Hồng & Vườn Hoa Nhật Tân', 'SCENIC', 21.076420, 105.832920, 'Ngõ 264 Âu Cơ, Nhật Tân, Tây Hồ, Hà Nội', 'Tây Hồ', '06:00', '19:00', 50000, 100000, 50000, 10000, 4.64, 242, 'sunny:0.94,cool:0.92,dating:0.90,afternoon:0.94,outdoor:0.98,parking_easy:0.90'),
    (135, 'Phủ Tây Hồ Quảng An', 'SCENIC', 21.057920, 105.821120, '52 Đặng Thai Mai, Quảng An, Tây Hồ, Hà Nội', 'Tây Hồ', '05:00', '19:00', 0, 30000, 0, 5000, 4.76, 264, 'cool:0.90,sunny:0.88,healing:0.92,morning:0.94,lake_view:0.92'),
    (136, 'Thung Lũng Hoa Hồ Tây', 'SCENIC', 21.071820, 105.818420, 'Ngã 3 Nhật Chiêu, Nhật Tân, Tây Hồ, Hà Nội', 'Tây Hồ', '07:00', '20:00', 80000, 120000, 80000, 5000, 4.58, 198, 'sunny:0.92,cool:0.92,dating:0.92,afternoon:0.94,outdoor:0.96,lake_view:0.86'),

    -- Đống Đa (3)
    (137, 'Văn Miếu - Quốc Tử Giám', 'SCENIC', 21.027620, 105.835520, '58 Quốc Tử Giám, Văn Miếu, Đống Đa, Hà Nội', 'Đống Đa', '08:00', '17:00', 70000, 100000, 70000, 5000, 4.86, 314, 'sunny:0.90,cool:0.92,healing:0.92,morning:0.95,quiet:0.90,outdoor:0.90'),
    (138, 'Công Viên Đống Đa & Gò Đống Đa', 'SCENIC', 21.012210, 105.824420, '4 Đặng Tiến Đông, Quang Trung, Đống Đa, Hà Nội', 'Đống Đa', '05:30', '21:30', 0, 15000, 0, 5000, 4.54, 168, 'cool:0.90,sunny:0.84,healing:0.88,morning:0.92,outdoor:0.94,budget_friendly:0.96'),
    (139, 'Hồ Hoàng Cầu - Dạo Bộ Chiều Tà', 'SCENIC', 21.017120, 105.825820, 'Mai Anh Tuấn, Ô Chợ Dừa, Đống Đa, Hà Nội', 'Đống Đa', '00:00', '23:59', 0, 20000, 0, 5000, 4.62, 186, 'cool:0.92,sunny:0.86,chill:0.92,evening:0.94,lake_view:0.92,outdoor:0.94'),

    -- Cầu Giấy (3)
    (140, 'Công Viên Cầu Giấy', 'SCENIC', 21.027420, 105.791820, 'Duy Tân, Dịch Vọng, Cầu Giấy, Hà Nội', 'Cầu Giấy', '05:00', '22:00', 0, 20000, 0, 5000, 4.72, 268, 'cool:0.94,chill:0.92,hangout:0.90,afternoon:0.94,outdoor:0.96,parking_easy:0.88'),
    (141, 'Công Viên Nghĩa Đô', 'SCENIC', 21.041240, 105.796820, 'Nguyễn Văn Huyên, Dịch Vọng, Cầu Giấy, Hà Nội', 'Cầu Giấy', '05:00', '22:00', 0, 20000, 0, 5000, 4.68, 224, 'cool:0.92,sunny:0.88,healing:0.92,morning:0.94,lake_view:0.88,outdoor:0.96'),
    (142, 'Bảo Tàng Dân Tộc Học Việt Nam', 'SCENIC', 21.040420, 105.798820, 'Nguyễn Văn Huyên, Quan Hoa, Cầu Giấy, Hà Nội', 'Cầu Giấy', '08:30', '17:30', 40000, 80000, 40000, 5000, 4.84, 286, 'sunny:0.88,rainy:0.86,healing:0.90,morning:0.94,indoor:0.88,parking_easy:0.92'),

    -- Hai Bà Trưng (4)
    (143, 'Công Viên Thống Nhất & Hồ Bảy Mẫu', 'SCENIC', 21.012820, 105.844210, '354A Lê Duẩn, Phương Liên, Hai Bà Trưng, Hà Nội', 'Hai Bà Trưng', '05:00', '22:00', 0, 20000, 0, 5000, 4.74, 276, 'cool:0.94,chill:0.94,healing:0.92,afternoon:0.94,lake_view:0.94,outdoor:0.96'),
    (144, 'Phố Đi Bộ Trần Nhân Tông', 'SCENIC', 21.016920, 105.845120, 'Trần Nhân Tông, Nguyễn Du, Hai Bà Trưng, Hà Nội', 'Hai Bà Trưng', '18:00', '23:00', 0, 40000, 0, 5000, 4.62, 194, 'cool:0.92,sunny:0.84,hangout:0.92,evening:0.95,outdoor:0.94'),
    (145, 'Hồ Thiền Quang', 'SCENIC', 21.019120, 105.846120, 'Nguyễn Du, Hai Bà Trưng, Hà Nội', 'Hai Bà Trưng', '00:00', '23:59', 0, 20000, 0, 5000, 4.66, 182, 'cool:0.92,sunny:0.86,chill:0.90,dating:0.88,evening:0.92,lake_view:0.94'),
    (146, 'Vincom Mega Mall Times City & Thủy Cung', 'SCENIC', 20.994920, 105.868420, '458 Minh Khai, Vĩnh Tuy, Hai Bà Trưng, Hà Nội', 'Hai Bà Trưng', '09:30', '22:00', 170000, 280000, 170000, 5000, 4.72, 262, 'hot:0.96,rainy:0.95,dating:0.92,afternoon:0.94,indoor:0.98,parking_easy:0.94'),

    -- Thanh Xuân (3)
    (147, 'Công Viên Hồ Điều Hòa Nhân Chính (Công Viên Thanh Xuân)', 'SCENIC', 21.003820, 105.798920, 'Hoàng Minh Giám, Nhân Chính, Thanh Xuân, Hà Nội', 'Thanh Xuân', '05:00', '22:30', 0, 20000, 0, 5000, 4.70, 232, 'cool:0.94,chill:0.92,afternoon:0.94,lake_view:0.92,outdoor:0.96,parking_easy:0.88'),
    (148, 'Bảo Tàng Phòng Không - Không Quân', 'SCENIC', 21.000420, 105.829420, '173C Trường Chinh, Khương Mai, Thanh Xuân, Hà Nội', 'Thanh Xuân', '08:00', '16:30', 20000, 40000, 20000, 5000, 4.68, 178, 'sunny:0.88,cool:0.88,healing:0.84,morning:0.94,outdoor:0.88,parking_easy:0.90'),
    (149, 'Quảng Trường Royal City - Dạo Chơi Cuối Tuần', 'SCENIC', 21.003420, 105.815420, '72A Nguyễn Trãi, Thượng Đình, Thanh Xuân, Hà Nội', 'Thanh Xuân', '08:00', '22:30', 0, 50000, 0, 5000, 4.64, 248, 'cool:0.90,hot:0.86,hangout:0.92,evening:0.94,indoor:0.86,parking_easy:0.92'),

    -- Hà Đông (4)
    (150, 'Làng Lụa Vạn Phúc Hà Đông', 'SCENIC', 20.979820, 105.772420, 'Phố Lụa, Vạn Phúc, Hà Đông, Hà Nội', 'Hà Đông', '08:00', '21:00', 0, 100000, 0, 5000, 4.68, 238, 'sunny:0.90,cool:0.90,dating:0.88,chill:0.88,afternoon:0.94,outdoor:0.92'),
    (151, 'Công Viên Thiên Văn Học Dương Nội', 'SCENIC', 20.985420, 105.756210, 'Khu đô thị Dương Nội, Hà Đông, Hà Nội', 'Hà Đông', '06:00', '22:00', 0, 20000, 0, 5000, 4.74, 214, 'cool:0.94,chill:0.94,dating:0.90,afternoon:0.95,lake_view:0.90,parking_easy:0.94'),
    (152, 'Hồ Văn Quán - Đường Dạo Bộ Ven Hồ', 'SCENIC', 20.976420, 105.787820, 'Văn Quán, Hà Đông, Hà Nội', 'Hà Đông', '00:00', '23:59', 0, 20000, 0, 5000, 4.64, 196, 'cool:0.92,sunny:0.86,chill:0.92,evening:0.94,lake_view:0.94,outdoor:0.94'),
    (153, 'Hồ Gươm Plaza & Khu Vui Chơi Mộ Lao', 'SCENIC', 20.978920, 105.786420, '102 Trần Phú, Mộ Lao, Hà Đông, Hà Nội', 'Hà Đông', '09:00', '22:00', 0, 100000, 0, 5000, 4.50, 168, 'hot:0.92,rainy:0.90,hangout:0.88,afternoon:0.90,indoor:0.96,parking_easy:0.90'),

    -- Long Biên (4)
    (154, 'Cầu Long Biên - Điểm Check-in Hoàng Hôn', 'SCENIC', 21.042920, 105.859820, 'Cầu Long Biên, Ngọc Thụy, Long Biên, Hà Nội', 'Long Biên', '00:00', '23:59', 0, 20000, 0, 5000, 4.86, 306, 'cool:0.96,sunny:0.92,dating:0.94,healing:0.92,afternoon:0.98,outdoor:0.98'),
    (155, 'Thảo Nguyên Hoa Long Biên', 'SCENIC', 21.031240, 105.887420, 'Bãi Thạch Cầu, Long Biên, Hà Nội', 'Long Biên', '07:00', '19:00', 70000, 100000, 70000, 10000, 4.62, 212, 'sunny:0.94,cool:0.92,dating:0.92,afternoon:0.94,outdoor:0.98,parking_easy:0.92'),
    (156, 'Công Viên Ngọc Thụy Long Biên', 'SCENIC', 21.053820, 105.875420, 'Ngọc Thụy, Long Biên, Hà Nội', 'Long Biên', '05:00', '22:00', 0, 20000, 0, 0, 4.68, 174, 'cool:0.94,chill:0.92,healing:0.90,afternoon:0.94,lake_view:0.90,parking_easy:0.94'),
    (157, 'Bãi Bồi Sông Hồng - Khu Cắm Trại Thạch Bàn', 'SCENIC', 21.021840, 105.894820, 'Đê Long Biên - Xuân Quan, Thạch Bàn, Long Biên, Hà Nội', 'Long Biên', '07:00', '21:00', 50000, 150000, 50000, 10000, 4.66, 186, 'cool:0.94,hangout:0.94,chill:0.94,afternoon:0.94,outdoor:0.98,group_friendly:0.92'),

    -- Nam Từ Liêm (3)
    (158, 'Bảo Tàng Hà Nội', 'SCENIC', 21.007420, 105.783420, 'Đường Phạm Hùng, Mễ Trì, Nam Từ Liêm, Hà Nội', 'Nam Từ Liêm', '08:00', '17:00', 0, 30000, 0, 5000, 4.68, 224, 'hot:0.90,rainy:0.92,healing:0.88,morning:0.92,indoor:0.95,parking_easy:0.94'),
    (159, 'Quảng Trường Sân Vận Động Quốc Gia Mỹ Đình', 'SCENIC', 21.020520, 105.763820, 'Lê Đức Thọ, Mỹ Đình 1, Nam Từ Liêm, Hà Nội', 'Nam Từ Liêm', '05:00', '23:30', 0, 30000, 0, 5000, 4.62, 246, 'cool:0.94,sunny:0.86,hangout:0.94,evening:0.96,outdoor:0.98,parking_easy:0.92'),
    (160, 'Vườn Nhật Zen Park Vinhomes Smart City', 'SCENIC', 21.004210, 105.755420, 'Vinhomes Smart City, Tây Mỗ, Nam Từ Liêm, Hà Nội', 'Nam Từ Liêm', '07:00', '21:30', 0, 50000, 0, 5000, 4.78, 258, 'cool:0.94,dating:0.94,healing:0.94,afternoon:0.95,lake_view:0.90,parking_easy:0.94');

-- 1. Insert all 160 places into `places`
-- Note: PostGIS ST_MakePoint takes (longitude, latitude) in SRID 4326!
INSERT INTO places (
    id,
    name,
    category,
    location,
    address,
    district,
    open_hours_json,
    avg_price_min,
    avg_price_max,
    entrance_fee,
    parking_fee,
    google_maps_url,
    avg_rating,
    review_count,
    status,
    created_by
)
SELECT
    s.place_uuid,
    s.name,
    s.category,
    ST_SetSRID(ST_MakePoint(s.lng::double precision, s.lat::double precision), 4326)::geography,
    s.address,
    s.district,
    jsonb_build_object('open', s.open_time, 'close', s.close_time),
    s.avg_price_min,
    s.avg_price_max,
    s.entrance_fee,
    s.parking_fee,
    'https://www.google.com/maps/search/?api=1&query=' || s.lat::text || ',' || s.lng::text,
    s.avg_rating,
    s.review_count,
    'ACTIVE',
    NULL
FROM tmp_seed_places s;

-- 2. Map all 160 places to standardized context_tags from V2
INSERT INTO place_tags (place_id, tag_id, weight)
SELECT
    s.place_uuid,
    ct.id,
    split_part(tw, ':', 2)::NUMERIC(3, 2)
FROM tmp_seed_places s
CROSS JOIN LATERAL unnest(string_to_array(s.tag_weights, ',')) AS tw
JOIN context_tags ct ON ct.code = split_part(tw, ':', 1)
ON CONFLICT (place_id, tag_id) DO NOTHING;

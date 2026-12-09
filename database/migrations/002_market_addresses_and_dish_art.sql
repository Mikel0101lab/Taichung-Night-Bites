-- =====================================================================
-- Migration 002 — data corrections (no structural loss).
--
-- 1. Market street-area addresses as given in the upgrade brief, which
--    cites official Taichung tourism listings checked on 9 December 2026
--    (links in docs/SOURCES.md; not re-checked here). Tunghai Night Market is in
--    Longjing District, not Xitun. These markets are street areas, so no
--    building number is invented.
-- 2. Beverages move to the new 'drink' category.
-- 3. Stable homepage illustration keys for known dishes. Dishes without a
--    key fall back to category artwork that still matches their type.
-- Rows are matched by their unique names, so the statements are safe on
-- databases that do not contain these rows (they simply update nothing).
-- =====================================================================

SET NAMES utf8mb4;

ALTER TABLE Market
  ADD COLUMN address_zh VARCHAR(150) NULL AFTER address;

UPDATE Market
   SET district = 'Longjing District',
       address = 'Xinxing Road, Longjing District, Taichung City, Taiwan',
       address_zh = '臺中市龍井區新興路'
 WHERE name = 'Tunghai Night Market';

UPDATE Market
   SET district = 'Xitun District',
       address = 'Wenhua Road, Xitun District, Taichung City, Taiwan',
       address_zh = '臺中市西屯區文華路'
 WHERE name = 'Fengjia Night Market';

UPDATE Market
   SET district = 'North District',
       address = 'Yizhong Street, North District, Taichung City, Taiwan',
       address_zh = '臺中市北區一中街'
 WHERE name = 'Yizhong Street Night Market';

UPDATE Dish SET category = 'drink'
 WHERE dish_name IN ('Bubble Milk Tea', 'Brown Sugar Pearl Milk', 'Winter Melon Tea', 'Papaya Milk', 'Lemon Aiyu Jelly');

UPDATE Dish SET illustration_key = CASE dish_name
    WHEN 'Popcorn Chicken'           THEN 'popcorn-chicken'
    WHEN 'Oyster Omelette'           THEN 'oyster-omelette'
    WHEN 'Stinky Tofu'               THEN 'stinky-tofu'
    WHEN 'Gua Bao'                   THEN 'gua-bao'
    WHEN 'Bubble Milk Tea'           THEN 'bubble-milk-tea'
    WHEN 'Scallion Pancake'          THEN 'scallion-pancake'
    WHEN 'Pepper Bun'                THEN 'pepper-bun'
    WHEN 'Grilled Squid'             THEN 'grilled-squid'
    WHEN 'Peanut Ice Cream Roll'     THEN 'peanut-ice-cream-roll'
    WHEN 'Braised Pork Rice'         THEN 'braised-pork-rice'
    WHEN 'Sweet Potato Balls'        THEN 'sweet-potato-balls'
    WHEN 'Fried Shrimp Rolls'        THEN 'shrimp-rolls'
    WHEN 'Fried Chicken Cutlet'      THEN 'chicken-cutlet'
    WHEN 'Sausage in Sticky Rice'    THEN 'sausage-sticky-rice'
    WHEN 'Grilled Corn'              THEN 'grilled-corn'
    WHEN 'Brown Sugar Pearl Milk'    THEN 'brown-sugar-milk'
    WHEN 'Taiwanese Pickled Cabbage' THEN 'pickled-cabbage'
    WHEN 'Torched Beef Cubes'        THEN 'beef-cubes'
    WHEN 'Braised Pork Noodles'      THEN 'braised-pork-noodles'
    WHEN 'Winter Melon Tea'          THEN 'winter-melon-tea'
    WHEN 'Papaya Milk'               THEN 'papaya-milk'
    WHEN 'Lemon Aiyu Jelly'          THEN 'lemon-aiyu'
    ELSE illustration_key
  END;

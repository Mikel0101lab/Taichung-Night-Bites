-- =====================================================================
-- Migration 007 — link the newer dishes to their cartoon posters (data only).
--
-- The demo data added nine dishes before their posters were drawn, so on
-- databases loaded back then these dishes show an empty picture frame.
-- The posters now exist in apps/web/public/images/posters/. Matched by the
-- dishes' unique names, and only where no poster is set yet, so a poster an
-- admin chose is never overwritten and a database without these dishes is
-- left as it is. On a fresh `db:reset` the seeds load after the migrations
-- and set the same keys (database/demo-expansion.sql).
--
-- Way back: UPDATE Dish SET illustration_key = NULL WHERE dish_name IN (...).
-- =====================================================================

SET NAMES utf8mb4;

UPDATE Dish SET illustration_key = 'beef-noodle-soup'   WHERE dish_name = 'Beef Noodle Soup'          AND illustration_key IS NULL;
UPDATE Dish SET illustration_key = 'night-market-steak' WHERE dish_name = 'Night Market Steak'        AND illustration_key IS NULL;
UPDATE Dish SET illustration_key = 'spicy-hot-pot'      WHERE dish_name = 'Spicy Hot Pot'             AND illustration_key IS NULL;
UPDATE Dish SET illustration_key = 'mango-shaved-ice'   WHERE dish_name = 'Mango Shaved Ice'          AND illustration_key IS NULL;
UPDATE Dish SET illustration_key = 'pan-fried-buns'     WHERE dish_name = 'Pan-fried Buns'            AND illustration_key IS NULL;
UPDATE Dish SET illustration_key = 'xiaolongbao'        WHERE dish_name = 'Xiaolongbao'               AND illustration_key IS NULL;
UPDATE Dish SET illustration_key = 'grilled-sausage'    WHERE dish_name = 'Grilled Taiwanese Sausage' AND illustration_key IS NULL;
UPDATE Dish SET illustration_key = 'fried-squid'        WHERE dish_name = 'Fried Squid'               AND illustration_key IS NULL;
UPDATE Dish SET illustration_key = 'passion-fruit-tea'  WHERE dish_name = 'Passion Fruit Green Tea'   AND illustration_key IS NULL;

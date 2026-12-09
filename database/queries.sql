-- =====================================================================
-- Taichung Night Bites — the three assignment queries (+ helpers)
-- Run against the seeded development database, e.g.
--   mysql -u root -p taichung_night_bites_dev < database/queries.sql
-- The API runs the same SQL (apps/api/src/sql/queries.ts) with
-- parameters instead of literal values.
-- =====================================================================

-- ---------------------------------------------------------------------
-- A. Highest-rated dish in EACH market (minimum 3 reviews, ties kept)
--
-- 1. Join Market -> Stall -> Menu_Item -> Review (+ Dish for the name).
-- 2. GROUP BY market + dish, so every review row for that dish in that
--    market is pooled, across all of its stalls. This is a weighted
--    average of review rows, NOT an average of stall averages.
-- 3. HAVING COUNT(...) >= 3 keeps only dishes with 3+ review rows.
-- 4. DENSE_RANK() ranks inside each market by the UNROUNDED average.
--    `r.rating * 1e0` makes the average a floating-point value so equal
--    fractions (8/2 and 12/3) compare exactly equal. There is no
--    tie-breaker inside the ranking, so every dish tied for first has
--    rank 1 and is returned.
-- 5. Rounding happens only in the final SELECT, for display.
-- ---------------------------------------------------------------------
WITH dish_market_ratings AS (
  SELECT
    m.market_id,
    m.name                 AS market_name,
    d.dish_id,
    d.dish_name,
    AVG(r.rating * 1e0)    AS avg_rating,
    COUNT(r.review_id)     AS review_count
  FROM Market m
  JOIN Stall s      ON s.market_id     = m.market_id
  JOIN Menu_Item mi ON mi.stall_id     = s.stall_id
  JOIN Dish d       ON d.dish_id       = mi.dish_id
  JOIN Review r     ON r.menu_item_id  = mi.menu_item_id
  GROUP BY m.market_id, m.name, d.dish_id, d.dish_name
  HAVING COUNT(r.review_id) >= 3
),
ranked AS (
  SELECT
    dmr.*,
    DENSE_RANK() OVER (PARTITION BY dmr.market_id ORDER BY dmr.avg_rating DESC) AS rating_rank
  FROM dish_market_ratings dmr
)
SELECT market_name, dish_name, ROUND(avg_rating, 2) AS avg_rating_display, review_count
FROM ranked
WHERE rating_rank = 1
ORDER BY market_name, dish_name;   -- ordering for display only, after ranking


-- ---------------------------------------------------------------------
-- B. Fengjia dishes whose RECORDED ingredients exclude peanuts
--
-- * EXISTS #1: the dish is sold by at least one stall in Fengjia.
--   Using EXISTS (not a JOIN) means a dish sold by 3 Fengjia stalls is
--   still listed once.
-- * EXISTS #2: the dish has at least one recorded ingredient. Dishes
--   with no ingredient rows are "Ingredients unknown" and are left out,
--   because missing data is not the same as "no peanuts".
-- * NOT EXISTS: the dish has no link to the canonical 'peanut' row.
--   We match the ingredient's controlled name exactly, not with LIKE.
--
-- Note: ingredients are recorded per DISH, not per stall recipe.
-- The site labels results "No peanuts listed" and tells visitors to
-- check with the seller.
-- ---------------------------------------------------------------------
SELECT d.dish_id, d.dish_name, d.category
FROM Dish d
WHERE EXISTS (
        SELECT 1
        FROM Menu_Item mi
        JOIN Stall s  ON s.stall_id  = mi.stall_id
        JOIN Market m ON m.market_id = s.market_id
        WHERE mi.dish_id = d.dish_id
          AND m.name = 'Fengjia Night Market')
  AND EXISTS (
        SELECT 1 FROM Dish_Ingredient di WHERE di.dish_id = d.dish_id)
  AND NOT EXISTS (
        SELECT 1
        FROM Dish_Ingredient di
        JOIN Ingredient i ON i.ingredient_id = di.ingredient_id
        WHERE di.dish_id = d.dish_id
          AND i.ingredient_name = 'peanut')
ORDER BY d.dish_name;


-- ---------------------------------------------------------------------
-- C. Dishes whose AVERAGE listing price is within a budget
--
-- * Average Menu_Item.price_ntd per dish, over one market (or all).
-- * Inclusive bounds in HAVING, on the unrounded average.
-- * Review is NOT joined here: joining reviews first would repeat a
--   price once per review and bias the average.
-- Example: NT$40–NT$70 across ALL markets. To limit to one market,
-- add `WHERE s.market_id = 2` before GROUP BY.
-- ---------------------------------------------------------------------
SELECT
  d.dish_id,
  d.dish_name,
  ROUND(AVG(mi.price_ntd), 2) AS avg_price_display,
  MIN(mi.price_ntd)           AS from_price,
  MAX(mi.price_ntd)           AS max_price,
  COUNT(mi.menu_item_id)      AS listing_count
FROM Dish d
JOIN Menu_Item mi ON mi.dish_id  = d.dish_id
JOIN Stall s      ON s.stall_id  = mi.stall_id
GROUP BY d.dish_id, d.dish_name
HAVING AVG(mi.price_ntd) BETWEEN 40 AND 70
ORDER BY AVG(mi.price_ntd), d.dish_name;


-- ---------------------------------------------------------------------
-- Helper: combine price stats and rating stats WITHOUT fan-out.
-- Each aggregate is computed in its own derived table, then joined
-- one row per dish. This is the pattern the Explore page uses.
-- ---------------------------------------------------------------------
SELECT d.dish_name,
       p.avg_price, p.listing_count,
       ROUND(r.avg_rating, 2) AS avg_rating, COALESCE(r.review_count, 0) AS review_count
FROM Dish d
JOIN (
  SELECT mi.dish_id, AVG(mi.price_ntd) AS avg_price, COUNT(*) AS listing_count
  FROM Menu_Item mi
  GROUP BY mi.dish_id
) p ON p.dish_id = d.dish_id
LEFT JOIN (
  SELECT mi.dish_id, AVG(rv.rating * 1e0) AS avg_rating, COUNT(*) AS review_count
  FROM Review rv
  JOIN Menu_Item mi ON mi.menu_item_id = rv.menu_item_id
  GROUP BY mi.dish_id
) r ON r.dish_id = d.dish_id
ORDER BY d.dish_name;

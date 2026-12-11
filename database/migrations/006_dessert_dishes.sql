-- =====================================================================
-- Migration 006 — move the two dessert dishes into Dessert (data only).
--
-- Matched by their unique names, as migration 002 did for drinks, so the
-- statement is safe on databases without these rows (it updates nothing).
-- On a fresh `db:reset` the seeds load after the migrations and already
-- store these dishes as 'dessert'.
--
-- Way back: UPDATE Dish SET category = 'snack' WHERE dish_name IN (...).
-- =====================================================================

SET NAMES utf8mb4;

UPDATE Dish SET category = 'dessert'
 WHERE dish_name IN ('Mango Shaved Ice', 'Peanut Ice Cream Roll');

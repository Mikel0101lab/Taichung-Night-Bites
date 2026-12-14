-- =====================================================================
-- Migration 009 — give Indonesian Red Fried Rice its own cartoon (data only).
--
-- The dish was added by a stall owner after the posters were drawn, so it
-- showed the main-course emblem (a white bowl of rice with chopsticks).
-- tools/illustrations/posters.py now draws it as red-orange fried rice with a
-- fried egg, cucumber, tomato and shrimp crackers, served with a spoon:
-- apps/web/public/images/posters/red-fried-rice.svg.
--
-- Matched by the dish's unique name, and only where no poster is set yet, so
-- a poster an admin chose is never overwritten. A database without this dish
-- (a fresh `db:reset`) is left as it is.
--
-- Way back: UPDATE Dish SET illustration_key = NULL
--           WHERE dish_name = 'Indonesian Red Fried Rice' AND illustration_key = 'red-fried-rice';
-- =====================================================================

SET NAMES utf8mb4;

UPDATE Dish SET illustration_key = 'red-fried-rice'
WHERE dish_name = 'Indonesian Red Fried Rice' AND illustration_key IS NULL;

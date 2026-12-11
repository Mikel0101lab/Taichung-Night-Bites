-- =====================================================================
-- Migration 005 — Dessert joins the dish categories (schema only).
--
-- Appends 'dessert' to the end of the Dish.category ENUM. Existing values
-- keep their positions, so stored rows are untouched and MySQL 8.4 /
-- MariaDB 10.4 can change the definition in place without copying the table.
-- The dishes themselves move in migration 006 (data is kept separate from
-- schema changes).
--
-- Way back (forward-only like the other migrations): first move every
-- dessert back to another category, then MODIFY the ENUM without 'dessert'.
-- Narrowing the ENUM while dessert rows exist would blank those rows.
-- =====================================================================

SET NAMES utf8mb4;

ALTER TABLE Dish
  MODIFY category ENUM('snack', 'side dish', 'main course', 'drink', 'dessert') NOT NULL;

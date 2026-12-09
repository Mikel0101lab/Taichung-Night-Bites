-- =====================================================================
-- Migration 004 — search aliases for canonical dishes.
--
-- Stall Owners pick the dish they sell from the shared catalog so the
-- same food is compared across stalls by dish_id, never by display text.
-- Aliases ("boba", "lu rou fan", "滷肉飯") help them find the existing
-- dish instead of creating a near-duplicate. Aliases only SUGGEST a match;
-- nothing is merged automatically. Comma-separated, matched case- and
-- space-insensitively by the web app.
--
-- Purely additive.
-- =====================================================================

SET NAMES utf8mb4;

ALTER TABLE Dish
  ADD COLUMN aliases VARCHAR(300) NULL AFTER illustration_key;

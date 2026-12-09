-- =====================================================================
-- Deterministic TEST FIXTURE (loaded only into the test database).
-- Everything lives in ONE market so the expected answers are obvious.
--
--   Dish A: stall 1 NT$60 (reviews 5, 3) + stall 2 NT$100 (review 4)
--           -> rating 4.0 from 3 reviews, mean listing price NT$80
--   Dish B: stall 1 NT$80 (reviews 5, 4, 3) -> rating 4.0 from 3 reviews
--   Dish C: stall 2 (reviews 5, 5) -> only 2 reviews, NOT ranked
--   => A and B tie for first place.
--   If prices were averaged AFTER joining reviews, A would wrongly be
--   (60 + 60 + 100) / 3 = NT$73.33 instead of NT$80.
--
--   Dish D: linked to 'peanut'              -> excluded by "No peanuts listed"
--   Dish E: ingredients recorded, no peanut  -> included
--   Dish F: no ingredient records at all     -> "Ingredients unknown", excluded
-- =====================================================================
SET NAMES utf8mb4;

INSERT INTO Market (market_id, name, district, open_time, close_time, open_days) VALUES
  (1, 'Fengjia Night Market', 'Xitun District', '16:00:00', '01:00:00', 'Daily');

INSERT INTO Stall (stall_id, market_id, stall_name, location_note) VALUES
  (1, 1, 'Fixture Stall One', NULL),
  (2, 1, 'Fixture Stall Two', NULL);

INSERT INTO Dish (dish_id, dish_name, description, category) VALUES
  (1, 'Dish A', 'Two stalls, different prices and review counts.', 'snack'),
  (2, 'Dish B', 'One stall, three reviews.', 'main course'),
  (3, 'Dish C', 'Two five-star reviews only.', 'side dish'),
  (4, 'Dish D Peanut', 'Linked to peanut.', 'snack'),
  (5, 'Dish E Egg', 'Ingredients recorded, no peanut.', 'snack'),
  (6, 'Dish F Unknown', 'No ingredient records.', 'snack');

INSERT INTO Ingredient (ingredient_id, ingredient_name, allergen_flag) VALUES
  (1, 'peanut', TRUE),
  (2, 'egg', TRUE);

INSERT INTO Dish_Ingredient (dish_id, ingredient_id) VALUES
  (4, 1), (4, 2),
  (5, 2);

INSERT INTO Menu_Item (menu_item_id, stall_id, dish_id, price_ntd) VALUES
  (1, 1, 1, 60),
  (2, 2, 1, 100),
  (3, 1, 2, 80),
  (4, 2, 3, 50),
  (5, 1, 4, 40),
  (6, 1, 5, 40),
  (7, 2, 6, 40);

-- Password hashes are placeholders; the test setup sets real hashes.
INSERT INTO Users (user_id, first_name, last_name, nickname, email, password_hash, role, is_active) VALUES
  (1, 'Test', 'One',   'tester_one',   'one@test.local',   'x', 'user',  TRUE),
  (2, 'Test', 'Two',   'tester_two',   'two@test.local',   'x', 'user',  TRUE),
  (3, 'Test', 'Three', 'tester_three', 'three@test.local', 'x', 'user',  TRUE),
  (4, 'Test', 'Admin', 'tester_admin', 'admin@test.local', 'x', 'admin', TRUE),
  (5, 'Test', 'Off',   'tester_off',   'off@test.local',   'x', 'user',  FALSE);

INSERT INTO Review (review_id, menu_item_id, user_id, rating, comment) VALUES
  (1, 1, 1, 5, NULL),
  (2, 1, 2, 3, NULL),
  (3, 2, 1, 4, 'Same user, same dish, different stall: allowed.'),
  (4, 3, 1, 5, NULL),
  (5, 3, 2, 4, NULL),
  (6, 3, 3, 3, NULL),
  (7, 4, 1, 5, NULL),
  (8, 4, 2, 5, NULL);

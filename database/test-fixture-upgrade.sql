-- =====================================================================
-- TEST FIXTURE, part 2 — loaded AFTER the migrations, on top of the
-- legacy-shaped test-fixture.sql. Adds owners, stall states, listing
-- states, and prices chosen for the budget-cart arithmetic tests:
--
--   item 8  'Cart Noodles' NT$120  (owner A, approved, published)
--   item 9  'Cart Drink'   NT$50   (owner A, approved, published)
--   item 10 'Cart Snack'   NT$30   (owner B, approved, published)
--   item 11 'Cart Drink'   NT$45   (owner B, approved, DRAFT  -> hidden)
--   item 12 'Cart Snack'   NT$25   (owner B, SUSPENDED stall  -> hidden)
--   stall 4 is owner A's PENDING second application.
-- New dishes have no ingredient rows, so the peanut tests are unchanged.
-- =====================================================================
SET NAMES utf8mb4;

INSERT INTO Users (user_id, first_name, last_name, nickname, email, password_hash, role, is_active) VALUES
  (6, 'Owner', 'A', 'owner_a', 'ownera@test.local', 'x', 'owner', TRUE),
  (7, 'Owner', 'B', 'owner_b', 'ownerb@test.local', 'x', 'owner', TRUE);

INSERT INTO Dish (dish_id, dish_name, description, category, illustration_key) VALUES
  (7, 'Cart Noodles', 'Budget test main course.', 'main course', 'braised-pork-noodles'),
  (8, 'Cart Drink', 'Budget test drink.', 'drink', 'bubble-milk-tea'),
  (9, 'Cart Snack', 'Budget test snack.', 'snack', 'sweet-potato-balls');

INSERT INTO Stall (stall_id, market_id, owner_user_id, stall_name, location_note, status, submitted_at, decided_by, decided_at) VALUES
  (3, 1, 6, 'Owner A Approved Stall', 'Lane 1', 'approved', '2026-12-01 10:00:00', 4, '2026-12-02 10:00:00'),
  (4, 1, 6, 'Owner A Pending Stall', 'Lane 2', 'pending', '2026-12-03 10:00:00', NULL, NULL),
  (5, 1, 7, 'Owner B Stall', 'Lane 3', 'approved', '2026-12-01 10:00:00', 4, '2026-12-02 10:00:00'),
  (6, 1, 7, 'Owner B Suspended Stall', 'Lane 4', 'suspended', '2026-12-01 10:00:00', 4, '2026-12-04 10:00:00');

INSERT INTO Stall_Status_History (stall_id, actor_user_id, from_status, to_status, reason, created_at) VALUES
  (3, 6, 'draft', 'pending', NULL, '2026-12-01 10:00:00'),
  (3, 4, 'pending', 'approved', NULL, '2026-12-02 10:00:00'),
  (4, 6, 'draft', 'pending', NULL, '2026-12-03 10:00:00'),
  (6, 4, 'approved', 'suspended', 'Fixture suspension.', '2026-12-04 10:00:00');

INSERT INTO Menu_Item (menu_item_id, stall_id, dish_id, price_ntd, status, is_available) VALUES
  (8, 3, 7, 120, 'published', TRUE),
  (9, 3, 8, 50, 'published', TRUE),
  (10, 5, 9, 30, 'published', TRUE),
  (11, 5, 8, 45, 'draft', TRUE),
  (12, 6, 9, 25, 'published', TRUE);

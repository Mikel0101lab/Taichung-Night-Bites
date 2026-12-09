-- =====================================================================
-- Migration 003 — curated reference photos for canonical dishes.
--
-- Listing images resolve in this order:
--   1. the menu item's own cover photo uploaded by its stall owner
--      (Menu_Item_Image, sort_order first);
--   2. the reference photo mapped here to the listing's canonical dish;
--   3. the neutral "Photo coming soon" placeholder.
--
-- Mapping is by dish_id, so an owner renaming a listing (display_name)
-- never moves its image. Reference photos are files shipped with the site
-- under apps/web/public/images/dishes/<file_base>-480.webp and -1200.webp.
-- The short credit line (creator and licence) and the source page are kept
-- here because CC BY licences require attribution wherever the photo is
-- shown; the full provenance (licence evidence, acquisition date, checks)
-- is in docs/MEDIA_SOURCES.csv.
--
-- Purely additive: a new table, no existing row is changed.
-- =====================================================================

SET NAMES utf8mb4;

CREATE TABLE Dish_Reference_Photo (
  dish_id    INT          NOT NULL,
  file_base  VARCHAR(80)  NOT NULL,  -- e.g. 'braised-pork-noodles'
  alt_text   VARCHAR(200) NOT NULL,
  width      INT          NOT NULL,  -- of the -1200 file
  height     INT          NOT NULL,
  credit     VARCHAR(200) NOT NULL,  -- e.g. 'Photo: Jane Doe, CC BY-SA 4.0'
  source_url VARCHAR(300) NOT NULL,  -- the licence/source page
  PRIMARY KEY (dish_id),
  CONSTRAINT chk_dish_ref_photo_dims CHECK (width > 0 AND height > 0),
  CONSTRAINT fk_dish_ref_photo_dish FOREIGN KEY (dish_id)
    REFERENCES Dish (dish_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

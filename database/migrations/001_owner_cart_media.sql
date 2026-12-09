-- =====================================================================
-- Migration 001 — store owners, stall approval, listing state, photos,
-- budget cart, and admin invitations.
--
-- ADDITIVE ONLY: no table is dropped and no existing row is deleted.
-- Applied by `npm run db:migrate` (and automatically by db:reset).
-- Runs on MySQL 8.4 and MariaDB 10.4+.
--
-- Backfill rules for rows that already exist:
--   * Existing stalls were created by administrators and were public, so
--     they become status = 'approved' with no owner. New owner
--     applications start as 'draft' (the column default after backfill).
--   * Existing menu items were public, so they become 'published' and
--     available. New owner listings start as 'draft'.
--   * Existing users keep their role; 'owner' is simply a new allowed value.
-- =====================================================================

SET NAMES utf8mb4;

-- --------------------------------------------------------------- Users
ALTER TABLE Users
  MODIFY role ENUM('user', 'owner', 'admin') NOT NULL DEFAULT 'user';

-- ---------------------------------------------------------------- Dish
-- 'drink' joins the category list. illustration_key names the stable
-- homepage artwork for the dish (see apps/web/src/components/Art.tsx).
ALTER TABLE Dish
  MODIFY category ENUM('snack', 'side dish', 'main course', 'drink') NOT NULL,
  ADD COLUMN illustration_key VARCHAR(40) NULL AFTER category;

-- --------------------------------------------------------------- Stall
ALTER TABLE Stall
  ADD COLUMN owner_user_id   INT          NULL AFTER market_id,
  ADD COLUMN status          ENUM('draft', 'pending', 'approved', 'rejected', 'suspended') NOT NULL DEFAULT 'approved' AFTER location_note,
  ADD COLUMN description     VARCHAR(500) NULL,
  ADD COLUMN public_phone    VARCHAR(20)  NULL,
  ADD COLUMN public_email    VARCHAR(120) NULL,
  ADD COLUMN applicant_name  VARCHAR(80)  NULL,  -- private: shown to the owner and admins only
  ADD COLUMN applicant_phone VARCHAR(20)  NULL,  -- private
  ADD COLUMN decision_reason VARCHAR(500) NULL,
  ADD COLUMN decided_by      INT          NULL,
  ADD COLUMN decided_at      DATETIME     NULL,
  ADD COLUMN submitted_at    DATETIME     NULL,
  ADD INDEX idx_stall_owner (owner_user_id),
  ADD INDEX idx_stall_status (status),
  ADD CONSTRAINT fk_stall_owner FOREIGN KEY (owner_user_id)
    REFERENCES Users (user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT fk_stall_decided_by FOREIGN KEY (decided_by)
    REFERENCES Users (user_id) ON DELETE RESTRICT ON UPDATE CASCADE;

-- Backfill happened through DEFAULT 'approved'; new rows now start as drafts.
ALTER TABLE Stall
  MODIFY status ENUM('draft', 'pending', 'approved', 'rejected', 'suspended') NOT NULL DEFAULT 'draft';

-- Every status change is kept, so a resubmission never erases history.
CREATE TABLE Stall_Status_History (
  history_id    INT          NOT NULL AUTO_INCREMENT,
  stall_id      INT          NOT NULL,
  actor_user_id INT          NOT NULL,
  from_status   VARCHAR(20)  NULL,
  to_status     VARCHAR(20)  NOT NULL,
  reason        VARCHAR(500) NULL,
  snapshot      TEXT         NULL,  -- JSON copy of the application as submitted
  created_at    DATETIME     NOT NULL,
  PRIMARY KEY (history_id),
  INDEX idx_stall_history_stall (stall_id, created_at),
  CONSTRAINT fk_stall_history_stall FOREIGN KEY (stall_id)
    REFERENCES Stall (stall_id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_stall_history_actor FOREIGN KEY (actor_user_id)
    REFERENCES Users (user_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------- Menu_Item
-- display_name / description are listing overrides: a stall can call its
-- version "Classic Pearl Milk Tea" without renaming the shared Dish.
ALTER TABLE Menu_Item
  ADD COLUMN display_name     VARCHAR(80)   NULL,
  ADD COLUMN description      VARCHAR(1000) NULL,
  ADD COLUMN status           ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'published',
  ADD COLUMN is_available     BOOLEAN       NOT NULL DEFAULT TRUE,  -- FALSE = sold out
  ADD COLUMN illustration_key VARCHAR(40)   NULL,
  ADD COLUMN updated_at       DATETIME      NULL,
  ADD INDEX idx_menu_item_status (status);

ALTER TABLE Menu_Item
  MODIFY status ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'draft';

-- ----------------------------------------------------- Menu_Item_Image
-- Files live in the upload store (UPLOAD_DIR); only metadata is here.
-- The first image by sort_order is the cover.
CREATE TABLE Menu_Item_Image (
  image_id     INT          NOT NULL AUTO_INCREMENT,
  menu_item_id INT          NOT NULL,
  storage_key  CHAR(32)     NOT NULL,
  sort_order   INT          NOT NULL DEFAULT 0,
  alt_text     VARCHAR(200) NULL,
  mime_type    VARCHAR(20)  NOT NULL,
  width        INT          NOT NULL,
  height       INT          NOT NULL,
  byte_size    INT          NOT NULL,
  uploaded_by  INT          NOT NULL,
  created_at   DATETIME     NOT NULL,
  PRIMARY KEY (image_id),
  CONSTRAINT uq_menu_item_image_key UNIQUE (storage_key),
  INDEX idx_menu_item_image_item (menu_item_id, sort_order),
  CONSTRAINT chk_menu_item_image_dims CHECK (width > 0 AND height > 0 AND byte_size > 0),
  CONSTRAINT fk_menu_item_image_item FOREIGN KEY (menu_item_id)
    REFERENCES Menu_Item (menu_item_id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_menu_item_image_uploader FOREIGN KEY (uploaded_by)
    REFERENCES Users (user_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------- Budget cart
-- One active plan per account. Amounts are whole NT$.
CREATE TABLE Budget_Cart (
  cart_id    INT      NOT NULL AUTO_INCREMENT,
  user_id    INT      NOT NULL,
  budget_ntd INT      NOT NULL,
  version    INT      NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  PRIMARY KEY (cart_id),
  CONSTRAINT uq_budget_cart_user UNIQUE (user_id),
  CONSTRAINT chk_budget_cart_budget CHECK (budget_ntd BETWEEN 1 AND 20000),
  CONSTRAINT fk_budget_cart_user FOREIGN KEY (user_id)
    REFERENCES Users (user_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE Budget_Cart_Item (
  cart_item_id           INT      NOT NULL AUTO_INCREMENT,
  cart_id                INT      NOT NULL,
  menu_item_id           INT      NOT NULL,
  quantity               INT      NOT NULL,
  acknowledged_price_ntd INT      NOT NULL,  -- the price the user last agreed to
  added_at               DATETIME NOT NULL,
  PRIMARY KEY (cart_item_id),
  CONSTRAINT uq_budget_cart_item UNIQUE (cart_id, menu_item_id),
  INDEX idx_budget_cart_item_menu_item (menu_item_id),
  CONSTRAINT chk_budget_cart_item_quantity CHECK (quantity BETWEEN 1 AND 20),
  CONSTRAINT chk_budget_cart_item_price CHECK (acknowledged_price_ntd > 0),
  CONSTRAINT fk_budget_cart_item_cart FOREIGN KEY (cart_id)
    REFERENCES Budget_Cart (cart_id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_budget_cart_item_menu_item FOREIGN KEY (menu_item_id)
    REFERENCES Menu_Item (menu_item_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------- Admin invitations
-- Only the SHA-256 hash of the code is stored. Single use, expiring.
CREATE TABLE Admin_Invitation (
  invitation_id INT          NOT NULL AUTO_INCREMENT,
  token_hash    CHAR(64)     NOT NULL,
  email         VARCHAR(120) NULL,  -- optional: only this email may redeem it
  created_by    INT          NOT NULL,
  created_at    DATETIME     NOT NULL,
  expires_at    DATETIME     NOT NULL,
  used_at       DATETIME     NULL,
  used_by       INT          NULL,
  PRIMARY KEY (invitation_id),
  CONSTRAINT uq_admin_invitation_hash UNIQUE (token_hash),
  CONSTRAINT fk_admin_invitation_creator FOREIGN KEY (created_by)
    REFERENCES Users (user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_admin_invitation_user FOREIGN KEY (used_by)
    REFERENCES Users (user_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

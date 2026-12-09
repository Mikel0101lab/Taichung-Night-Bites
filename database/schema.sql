-- =====================================================================
-- Taichung Night Bites — relational schema
-- 7 conceptual entities + 1 linking table = 8 business tables.
-- Target: MySQL 8.4 (InnoDB, utf8mb4). Also runs on MariaDB 10.4+.
-- Table names keep the exact casing from the final slides. Use them
-- the same way everywhere so the schema also works on Linux, where
-- MySQL table names are case-sensitive.
-- =====================================================================

SET NAMES utf8mb4;

DROP TABLE IF EXISTS Review;
DROP TABLE IF EXISTS Dish_Ingredient;
DROP TABLE IF EXISTS Menu_Item;
DROP TABLE IF EXISTS Users;
DROP TABLE IF EXISTS Ingredient;
DROP TABLE IF EXISTS Dish;
DROP TABLE IF EXISTS Stall;
DROP TABLE IF EXISTS Market;

-- ---------------------------------------------------------------------
-- Market: one night market (Tunghai, Fengjia, Yizhong).
-- Optional descriptive columns may be NULL = "unknown".
-- ---------------------------------------------------------------------
CREATE TABLE Market (
  market_id      INT          NOT NULL AUTO_INCREMENT,
  name           VARCHAR(60)  NOT NULL,
  district       VARCHAR(40)  NULL,
  address        VARCHAR(150) NULL,
  latitude       DECIMAL(9,6) NULL,
  longitude      DECIMAL(9,6) NULL,
  description    TEXT         NULL,
  open_time      TIME         NULL,
  close_time     TIME         NULL,
  open_days      VARCHAR(40)  NULL,   -- 'Daily' or e.g. 'Tue,Wed,Thu,Fri,Sat,Sun'
  transport_info VARCHAR(255) NULL,
  payment_info   VARCHAR(120) NULL,
  PRIMARY KEY (market_id),
  CONSTRAINT uq_market_name UNIQUE (name),
  CONSTRAINT chk_market_latitude  CHECK (latitude  IS NULL OR latitude  BETWEEN -90  AND 90),
  CONSTRAINT chk_market_longitude CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Stall: belongs to exactly one market (required FK, 1:N).
-- ---------------------------------------------------------------------
CREATE TABLE Stall (
  stall_id      INT          NOT NULL AUTO_INCREMENT,
  market_id     INT          NOT NULL,
  stall_name    VARCHAR(80)  NOT NULL,
  location_note VARCHAR(120) NULL,
  PRIMARY KEY (stall_id),
  INDEX idx_stall_market (market_id),
  CONSTRAINT fk_stall_market FOREIGN KEY (market_id)
    REFERENCES Market (market_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Dish: the general food item (e.g. "Oyster Omelette").
-- ---------------------------------------------------------------------
CREATE TABLE Dish (
  dish_id     INT         NOT NULL AUTO_INCREMENT,
  dish_name   VARCHAR(80) NOT NULL,
  description TEXT        NULL,
  category    ENUM('snack', 'side dish', 'main course') NOT NULL,
  PRIMARY KEY (dish_id),
  CONSTRAINT uq_dish_name UNIQUE (dish_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Ingredient: controlled vocabulary. Names are stored lowercase and the
-- canonical peanut row is named exactly 'peanut'.
-- ---------------------------------------------------------------------
CREATE TABLE Ingredient (
  ingredient_id   INT         NOT NULL AUTO_INCREMENT,
  ingredient_name VARCHAR(60) NOT NULL,
  allergen_flag   BOOLEAN     NOT NULL DEFAULT FALSE,
  PRIMARY KEY (ingredient_id),
  CONSTRAINT uq_ingredient_name UNIQUE (ingredient_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Menu_Item: ONE stall selling ONE dish at ITS OWN price.
-- ---------------------------------------------------------------------
CREATE TABLE Menu_Item (
  menu_item_id INT NOT NULL AUTO_INCREMENT,
  stall_id     INT NOT NULL,
  dish_id      INT NOT NULL,
  price_ntd    INT NOT NULL,
  PRIMARY KEY (menu_item_id),
  CONSTRAINT uq_menu_item_stall_dish UNIQUE (stall_id, dish_id),
  INDEX idx_menu_item_dish (dish_id),
  CONSTRAINT chk_menu_item_price CHECK (price_ntd > 0),
  CONSTRAINT fk_menu_item_stall FOREIGN KEY (stall_id)
    REFERENCES Stall (stall_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_menu_item_dish FOREIGN KEY (dish_id)
    REFERENCES Dish (dish_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Users: accounts. Email is stored lowercase; email and nickname are
-- each unique (case-insensitive collation). Only the password HASH is
-- stored. created_at is stored in UTC.
-- ---------------------------------------------------------------------
CREATE TABLE Users (
  user_id       INT          NOT NULL AUTO_INCREMENT,
  first_name    VARCHAR(40)  NOT NULL,
  last_name     VARCHAR(40)  NOT NULL,
  nickname      VARCHAR(30)  NOT NULL,
  email         VARCHAR(120) NOT NULL,
  phone         VARCHAR(20)  NULL,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
  PRIMARY KEY (user_id),
  CONSTRAINT uq_users_email    UNIQUE (email),
  CONSTRAINT uq_users_nickname UNIQUE (nickname)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Review: one user's rating of one Menu_Item (a dish AT a stall).
-- One review per user per menu item. Rating 1–5, comment optional.
-- ---------------------------------------------------------------------
CREATE TABLE Review (
  review_id    INT      NOT NULL AUTO_INCREMENT,
  menu_item_id INT      NOT NULL,
  user_id      INT      NOT NULL,
  rating       TINYINT  NOT NULL,
  comment      TEXT     NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (review_id),
  CONSTRAINT uq_review_user_menu_item UNIQUE (user_id, menu_item_id),
  INDEX idx_review_menu_item (menu_item_id),
  CONSTRAINT chk_review_rating CHECK (rating BETWEEN 1 AND 5),
  CONSTRAINT fk_review_menu_item FOREIGN KEY (menu_item_id)
    REFERENCES Menu_Item (menu_item_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_review_user FOREIGN KEY (user_id)
    REFERENCES Users (user_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Dish_Ingredient: linking table for Dish M:N Ingredient.
-- Link rows belong to the dish, so deleting a dish removes its links;
-- an ingredient that is still used cannot be deleted.
-- ---------------------------------------------------------------------
CREATE TABLE Dish_Ingredient (
  dish_id       INT NOT NULL,
  ingredient_id INT NOT NULL,
  PRIMARY KEY (dish_id, ingredient_id),
  INDEX idx_dish_ingredient_ingredient (ingredient_id),
  CONSTRAINT fk_dish_ingredient_dish FOREIGN KEY (dish_id)
    REFERENCES Dish (dish_id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_dish_ingredient_ingredient FOREIGN KEY (ingredient_id)
    REFERENCES Ingredient (ingredient_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

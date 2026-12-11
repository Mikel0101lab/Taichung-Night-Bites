"""Generate database/demo-expansion.sql (DEVELOPMENT / TEST demo data, Update 2).

Run from the repository root:
    python database/tools/generate_demo_expansion.py database/demo-expansion.sql

What the file does
  * Adds 9 more canonical dishes (31 seeded in total), search aliases for every
    dish, 11 approved admin-managed stalls and about 50 published offers, so each
    market has 7+ approved stalls and 5+ public offers in every price band
    (NT$1-99, NT$100-199, NT$200-300). Boundary prices 99, 100, 199, 200 and 300
    are all present.
  * Adds exclusion fixtures that must NEVER appear publicly: a pending, a
    rejected and a suspended stall (each with a "published" listing), plus a
    draft, an archived and a sold-out listing at approved stalls.
  * Adds varied reviews (none, one low, many high, mixed) to the new listings only.

Idempotent and non-destructive
  Every row is matched on a natural key (dish name, market + stall name,
  stall + dish, reviewer + listing) and inserted only when missing. Nothing is
  updated or deleted, except that empty Dish.aliases are filled in. Existing
  accounts, passwords, photos, reviews and owner-edited listings are untouched.
  Braised Pork Noodles is deliberately NOT added anywhere, so the Compare
  example keeps 2 stalls (Tunghai 1, Yizhong 1).

Every stall, listing, price, person and review here is fictional.
"""
import sys
from collections import defaultdict

out = sys.argv[1]

TUNGHAI, FENGJIA, YIZHONG = 1, 2, 3
MARKET_NAME = {1: "Tunghai", 2: "Fengjia", 3: "Yizhong"}
ADMIN_EMAIL = "admin@taichungnightbites.test"
FIXTURE_OWNER_EMAIL = "fixture-owner@nightbites.test"
PLACEHOLDER = "$2b$12$PLACEHOLDERHASHreplacedBySeedScript.........................."[:60]

# ---------------------------------------------------------------- dishes
# (name, description, category, ingredient names)
NEW_DISHES = [
    ("Beef Noodle Soup", "Wheat noodles in a rich braised-beef broth with tender beef shank and pickled mustard greens.", "main course",
     ["beef", "wheat flour", "soy sauce", "green onion"]),
    ("Night Market Steak", "A sizzling iron-plate steak with black pepper sauce, noodles, and a fried egg.", "main course",
     ["beef", "egg", "wheat flour", "black pepper"]),
    ("Spicy Hot Pot", "A small individual mala hot pot with tofu, vegetables, and sliced meat in a numbing chili broth.", "main course",
     ["tofu", "chili", "pork", "cabbage"]),
    ("Mango Shaved Ice", "Fluffy shaved ice piled with fresh mango, mango syrup, and condensed milk.", "dessert",
     ["mango", "milk", "sugar"]),
    ("Pan-fried Buns", "Juicy pork and cabbage buns pan-fried until the bottoms are crisp, finished with sesame and green onion.", "snack",
     ["pork", "wheat flour", "cabbage", "sesame", "green onion"]),
    ("Xiaolongbao", "Thin-skinned steamed soup dumplings filled with pork and hot broth.", "side dish",
     ["pork", "wheat flour", "soy sauce"]),
    ("Grilled Taiwanese Sausage", "Sweet, garlicky Taiwanese pork sausage grilled over charcoal, eaten with raw garlic.", "side dish",
     ["pork", "garlic", "sugar"]),
    ("Fried Squid", "Squid strips in a light crisp batter, fried and dusted with pepper salt and basil.", "side dish",
     ["squid", "sweet potato starch", "basil"]),
    ("Passion Fruit Green Tea", "Iced jasmine green tea shaken with passion fruit pulp and seeds.", "drink",
     ["green tea", "passion fruit", "sugar"]),
]
NEW_INGREDIENTS = [("beef", 0), ("black pepper", 0), ("mango", 0), ("green tea", 0), ("passion fruit", 0)]

# Stable keys for the cartoon poster of each new dish (apps/web/src/components/DishArt.tsx).
ILLUSTRATION_KEYS = {
    "Beef Noodle Soup": "beef-noodle-soup",
    "Night Market Steak": "night-market-steak",
    "Spicy Hot Pot": "spicy-hot-pot",
    "Mango Shaved Ice": "mango-shaved-ice",
    "Pan-fried Buns": "pan-fried-buns",
    "Xiaolongbao": "xiaolongbao",
    "Grilled Taiwanese Sausage": "grilled-sausage",
    "Fried Squid": "fried-squid",
    "Passion Fruit Green Tea": "passion-fruit-tea",
}

# Search aliases (English variants, romanisation, Chinese). Suggestions only.
ALIASES = {
    "Popcorn Chicken": "salt and pepper chicken, Taiwanese fried chicken bites, yan su ji, 鹽酥雞",
    "Oyster Omelette": "oyster omelet, o-a-tsian, ô-á-tsian, 蚵仔煎",
    "Stinky Tofu": "chou doufu, fermented tofu, 臭豆腐",
    "Gua Bao": "gua bao, guabao, pork belly bun, Taiwanese burger, 刈包",
    "Bubble Milk Tea": "boba, boba milk tea, pearl milk tea, tapioca milk tea, 珍珠奶茶",
    "Scallion Pancake": "green onion pancake, cong zhua bing, cong you bing, 蔥抓餅, 蔥油餅",
    "Pepper Bun": "hu jiao bing, black pepper bun, 胡椒餅",
    "Grilled Squid": "BBQ squid, roasted squid, 烤魷魚",
    "Peanut Ice Cream Roll": "peanut ice cream burrito, run bing, 花生捲冰淇淋",
    "Braised Pork Rice": "lu rou fan, minced pork rice, 滷肉飯",
    "Sweet Potato Balls": "QQ balls, di gua qiu, 地瓜球",
    "Fried Shrimp Rolls": "shrimp roll, xia juan, 蝦捲",
    "Fried Chicken Cutlet": "giant chicken steak, ji pai, XXL fried chicken, 雞排",
    "Sausage in Sticky Rice": "small sausage in large sausage, da chang bao xiao chang, 大腸包小腸",
    "Grilled Corn": "roasted corn, corn on the cob, 烤玉米",
    "Brown Sugar Pearl Milk": "brown sugar boba milk, tiger milk, 黑糖珍珠鮮奶",
    "Taiwanese Pickled Cabbage": "pao cai, Taiwanese kimchi, 台式泡菜",
    "Torched Beef Cubes": "flame-torched beef, dice beef, 火焰骰子牛",
    "Braised Pork Noodles": "minced pork noodles, rou zao mian, 肉燥麵",
    "Winter Melon Tea": "dong gua cha, 冬瓜茶",
    "Papaya Milk": "papaya milkshake, mu gua niu nai, 木瓜牛奶",
    "Lemon Aiyu Jelly": "aiyu jelly, aiyu, lemon jelly drink, 檸檬愛玉",
    "Beef Noodle Soup": "niu rou mian, braised beef noodles, 牛肉麵",
    "Night Market Steak": "iron plate steak, sizzling steak, 夜市牛排, 鐵板牛排",
    "Spicy Hot Pot": "mala hot pot, individual hot pot, ma la tang, 麻辣鍋, 麻辣燙",
    "Mango Shaved Ice": "mango ice, mango snow ice, 芒果冰",
    "Pan-fried Buns": "shui jian bao, sheng jian bao, pan-fried pork buns, 水煎包",
    "Xiaolongbao": "soup dumplings, xiao long bao, XLB, 小籠包",
    "Grilled Taiwanese Sausage": "Taiwanese sausage, xiang chang, 香腸, 烤香腸",
    "Fried Squid": "crispy squid, fried cuttlefish, 炸魷魚, 炸花枝",
    "Passion Fruit Green Tea": "passion fruit tea, bai xiang lu cha, 百香綠茶",
}

# ---------------------------------------------------------------- stalls
# (market, name, location_note, description, status, extra)
APPROVED_STALLS = [
    (TUNGHAI, "Tunghai Beef Noodle Bar", "Lane off Xinxing Road", "Slow-braised beef noodle bowls, soup dumplings, and a fiery mala pot."),
    (TUNGHAI, "Moonlit Steak Griddle", "Next to the campus side gate", "Sizzling iron-plate steaks and crisp fried seafood."),
    (TUNGHAI, "Little Lantern Ice", "Corner of the second lane", "Shaved ice piled with fruit, fruit milks, and shaken teas."),
    (FENGJIA, "Wenhua Steak Cart", "Wenhua Road, by the clothing stalls", "Iron-plate steaks, torched beef, and charcoal-grilled squid."),
    (FENGJIA, "Fengjia Dumpling Lane", "Fuxing Road crossing, east side", "Soup dumplings, pan-fried buns, and beef noodle bowls."),
    (FENGJIA, "Red Lantern Mala Pot", "Alley behind the arcade", "Individual mala hot pots and fried snacks for sharing."),
    (FENGJIA, "Fengjia Snow Ice", "Wenhua Road, west end", "Mango shaved ice and fresh fruit drinks."),
    (YIZHONG, "Park Lane Beef Noodles", "Near the Taichung Park entrance", "Beef noodle soup, soup dumplings, and braised pork bowls."),
    (YIZHONG, "Yizhong Ice Lab", "Yizhong Street, fourth block", "Shaved ice, fruit milks, and shaken teas."),
    (YIZHONG, "Schoolgate Sausage Grill", "Opposite the school front gate", "Charcoal-grilled sausages, corn, steaks, and beef."),
    (YIZHONG, "Midnight Mala Pot", "Side alley off Yizhong Street", "Individual mala hot pots and crisp fried squid."),
]

# Exclusion fixtures: none of these stalls may appear on public pages.
FIXTURE_STALLS = [
    (TUNGHAI, "Sunset Skewer Stand", "End of Xinxing Road", "Skewers grilled to order (application under review).", "pending", None),
    (FENGJIA, "Copycat Boba Express", "Wenhua Road kiosk", "Bubble tea kiosk (application rejected).", "rejected",
     "Photos and menu were copied from another business."),
    (YIZHONG, "Riverside Fry Shack", "Yizhong Street, fifth block", "Fried snacks (temporarily suspended).", "suspended",
     "Suspended pending a hygiene inspection follow-up."),
]

# ---------------------------------------------------------------- listings
# (market, stall, dish, price, ratings, extras) — extras: display_name, description, status, available
P = dict
OFFERS = [
    # ---- Tunghai
    (TUNGHAI, "Tunghai Beef Noodle Bar", "Beef Noodle Soup", 200, [5, 4, 5, 4, 4], P(description="Half-tendon, half-shank, with pickled mustard greens on the side.")),
    (TUNGHAI, "Tunghai Beef Noodle Bar", "Xiaolongbao", 160, [4, 4, 5], P(display_name="Xiaolongbao (8 pieces)")),
    (TUNGHAI, "Tunghai Beef Noodle Bar", "Spicy Hot Pot", 300, [4, 5], P(display_name="Mala Hot Pot for One")),
    (TUNGHAI, "Tunghai Beef Noodle Bar", "Pan-fried Buns", 99, [], P(display_name="Pan-fried Buns (6 pieces)")),
    (TUNGHAI, "Moonlit Steak Griddle", "Night Market Steak", 260, [4, 3, 4, 5], P()),
    (TUNGHAI, "Moonlit Steak Griddle", "Torched Beef Cubes", 220, [5, 5, 4], P(display_name="Torched Beef Cubes (large box)")),
    (TUNGHAI, "Moonlit Steak Griddle", "Fried Chicken Cutlet", 100, [3, 4], P()),
    (TUNGHAI, "Moonlit Steak Griddle", "Fried Squid", 120, [2], P()),
    (TUNGHAI, "Moonlit Steak Griddle", "Grilled Squid", 199, [4, 4, 4], P(display_name="Whole Grilled Squid (large)")),
    (TUNGHAI, "Little Lantern Ice", "Mango Shaved Ice", 210, [5, 5, 5, 4, 5, 4], P(display_name="Mango Shaved Ice (sharing size)")),
    (TUNGHAI, "Little Lantern Ice", "Papaya Milk", 75, [4], P()),
    (TUNGHAI, "Little Lantern Ice", "Passion Fruit Green Tea", 55, [4, 3, 4], P()),
    (TUNGHAI, "Little Lantern Ice", "Lemon Aiyu Jelly", 45, [], P()),
    (TUNGHAI, "Little Lantern Ice", "Brown Sugar Pearl Milk", 110, [3, 4, 4], P(display_name="Brown Sugar Pearl Milk (large)")),
    (TUNGHAI, "Campus Corner Grill", "Grilled Taiwanese Sausage", 55, [4, 5, 4], P()),
    (TUNGHAI, "Lantern Lane Fryer", "Fried Squid", 85, [4, 4], P()),
    # ---- Fengjia
    (FENGJIA, "Wenhua Steak Cart", "Night Market Steak", 280, [5, 4, 4], P(display_name="Black Pepper Steak Set")),
    (FENGJIA, "Wenhua Steak Cart", "Torched Beef Cubes", 250, [4, 4, 5, 5], P()),
    (FENGJIA, "Wenhua Steak Cart", "Fried Chicken Cutlet", 110, [3], P()),
    (FENGJIA, "Wenhua Steak Cart", "Grilled Squid", 199, [4, 3], P()),
    (FENGJIA, "Wenhua Steak Cart", "Grilled Taiwanese Sausage", 60, [5, 4, 4, 4], P()),
    (FENGJIA, "Fengjia Dumpling Lane", "Xiaolongbao", 150, [5, 5, 4, 4, 5], P()),
    (FENGJIA, "Fengjia Dumpling Lane", "Pan-fried Buns", 70, [4, 4], P()),
    (FENGJIA, "Fengjia Dumpling Lane", "Scallion Pancake", 45, [], P()),
    (FENGJIA, "Fengjia Dumpling Lane", "Beef Noodle Soup", 230, [4, 5, 3], P()),
    (FENGJIA, "Red Lantern Mala Pot", "Spicy Hot Pot", 300, [5, 4, 4, 3, 5], P()),
    (FENGJIA, "Red Lantern Mala Pot", "Fried Squid", 120, [4, 3, 3], P()),
    (FENGJIA, "Red Lantern Mala Pot", "Stinky Tofu", 85, [1, 2, 3], P(display_name="Mala Stinky Tofu")),
    (FENGJIA, "Fengjia Snow Ice", "Mango Shaved Ice", 200, [5, 4, 5], P()),
    (FENGJIA, "Fengjia Snow Ice", "Passion Fruit Green Tea", 60, [4], P()),
    (FENGJIA, "Fengjia Snow Ice", "Papaya Milk", 70, [], P()),
    (FENGJIA, "Night Owl Omelettes", "Fried Shrimp Rolls", 100, [4, 4], P()),
    # ---- Yizhong
    (YIZHONG, "Park Lane Beef Noodles", "Beef Noodle Soup", 220, [5, 5, 4, 4], P()),
    (YIZHONG, "Park Lane Beef Noodles", "Xiaolongbao", 180, [4, 3, 4], P(display_name="Xiaolongbao (10 pieces)")),
    (YIZHONG, "Park Lane Beef Noodles", "Braised Pork Rice", 50, [4, 4, 4], P()),
    (YIZHONG, "Park Lane Beef Noodles", "Gua Bao", 135, [], P(display_name="Gua Bao (set of three)")),
    (YIZHONG, "Yizhong Ice Lab", "Mango Shaved Ice", 160, [5, 4, 4, 5, 5], P()),
    (YIZHONG, "Yizhong Ice Lab", "Passion Fruit Green Tea", 50, [3, 4], P()),
    (YIZHONG, "Yizhong Ice Lab", "Papaya Milk", 65, [4, 5, 4], P()),
    (YIZHONG, "Yizhong Ice Lab", "Winter Melon Tea", 30, [], P()),
    (YIZHONG, "Schoolgate Sausage Grill", "Grilled Taiwanese Sausage", 50, [4, 4, 5, 3], P()),
    (YIZHONG, "Schoolgate Sausage Grill", "Sausage in Sticky Rice", 70, [3, 4], P()),
    (YIZHONG, "Schoolgate Sausage Grill", "Grilled Corn", 90, [4], P()),
    (YIZHONG, "Schoolgate Sausage Grill", "Night Market Steak", 240, [4, 4, 3], P()),
    (YIZHONG, "Schoolgate Sausage Grill", "Torched Beef Cubes", 200, [5, 4], P()),
    (YIZHONG, "Schoolgate Sausage Grill", "Grilled Squid", 210, [], P(display_name="Whole Grilled Squid")),
    (YIZHONG, "Schoolgate Sausage Grill", "Fried Chicken Cutlet", 115, [4, 3, 4], P()),
    (YIZHONG, "Midnight Mala Pot", "Spicy Hot Pot", 290, [4, 4, 5], P()),
    (YIZHONG, "Midnight Mala Pot", "Fried Squid", 100, [5, 4], P()),
    (YIZHONG, "Bookbag Bites", "Pan-fried Buns", 45, [4, 4, 3], P()),
    # ---- Exclusion fixtures: listings that must never be public.
    (TUNGHAI, "Sunset Skewer Stand", "Grilled Taiwanese Sausage", 65, [], P(description="FIXTURE: stall is pending, so this must not be public.")),
    (FENGJIA, "Copycat Boba Express", "Bubble Milk Tea", 40, [], P(description="FIXTURE: stall was rejected, so this must not be public.")),
    (YIZHONG, "Riverside Fry Shack", "Popcorn Chicken", 55, [5, 5], P(description="FIXTURE: stall is suspended, so this must not be public.")),
    (FENGJIA, "Fengjia Dumpling Lane", "Gua Bao", 75, [], P(description="FIXTURE: draft listing.", status="draft")),
    (YIZHONG, "Park Lane Beef Noodles", "Scallion Pancake", 40, [], P(description="FIXTURE: archived listing.", status="archived")),
    (YIZHONG, "Yizhong Ice Lab", "Lemon Aiyu Jelly", 45, [4], P(description="FIXTURE: sold out tonight.", available=False)),
]

# Active seeded reviewers (never the inactive retired@ account or role accounts).
REVIEWERS = [
    "mei", "jun", "ana", "hiro", "priya", "tom", "yuting", "lucas", "sara", "ken",
    "chloe", "daniel", "emma", "jiahao", "noah", "olivia", "ryo", "wei",
]
COMMENTS = {
    5: ["Worth the queue.", "Would come back just for this.", None, "Best version I tried this week.", "Generous portion, still hot."],
    4: ["Solid and good value.", None, "Tasty, a little salty for me.", "Good portion for the price."],
    3: ["Fine, nothing special.", None, "A bit greasy tonight.", "Okay, but I preferred another stall."],
    2: ["Overcooked when I visited.", "Not for me.", "Too oily and lukewarm."],
    1: ["Cold in the middle and very salty.", "Would not order again."],
}

# ---------------------------------------------------------------- checks
approved_names = {(m, n) for m, n, *_ in APPROVED_STALLS}
SEED_APPROVED = {
    TUNGHAI: ["Lantern Lane Fryer", "Dormitory Bao House", "Hilltop Tea Cart", "Campus Corner Grill"],
    FENGJIA: ["Wenhua Crispy Co.", "Night Owl Omelettes", "Midnight Tea Bar", "Fengjia Firegrill", "Leaf & Pearl Tea House"],
    YIZHONG: ["Old Shop Stinky Tofu Stand", "Bookbag Bites", "Sugar Pearl Corner", "Old Lane Rice Bowls"],
}
# Public seed listings (seed.sql), for the band check: (market, price).
SEED_PUBLIC = (
    [(1, p) for p in [70, 90, 40, 65, 45, 55, 120, 60, 70, 35, 120, 80, 80, 150]]
    + [(2, p) for p in [75, 100, 80, 75, 40, 50, 55, 75, 45, 60, 180, 130, 90, 70, 50, 45]]
    + [(3, p) for p in [60, 30, 70, 35, 50, 75, 50, 45, 65, 40, 40, 60, 55, 65, 110]]
)
fixture_stalls = {(m, n) for m, n, *_ in FIXTURE_STALLS}
public_new = [
    (m, price) for m, s, d, price, _, x in OFFERS
    if (m, s) not in fixture_stalls and x.get("status", "published") == "published" and x.get("available", True)
]
all_public = SEED_PUBLIC + public_new
bands = defaultdict(lambda: [0, 0, 0])
for m, price in all_public:
    if price <= 99: bands[m][0] += 1
    elif price <= 199: bands[m][1] += 1
    elif price <= 300: bands[m][2] += 1
for m in (1, 2, 3):
    assert all(c >= 5 for c in bands[m]), (MARKET_NAME[m], bands[m])
    assert len(SEED_APPROVED[m]) + sum(1 for mm, *_ in APPROVED_STALLS if mm == m) >= 6
prices = {p for _, p in all_public}
assert {99, 100, 199, 200, 300} <= prices, prices
assert len(all_public) >= 90, len(all_public)
assert not any(d == "Braised Pork Noodles" for *_, d, _p, _r, _x in [(o[0], o[1], o[2], o[3], o[4], o[5]) for o in OFFERS])
keys = [(m, s, d) for m, s, d, *_ in OFFERS]
assert len(keys) == len(set(keys)), "duplicate stall+dish"
for m, s, *_ in OFFERS:
    assert (m, s) in approved_names or (m, s) in fixture_stalls or s in SEED_APPROVED[m], s

# ---------------------------------------------------------------- SQL
def q(v):
    if v is None: return "NULL"
    if isinstance(v, bool): return "TRUE" if v else "FALSE"
    if isinstance(v, int): return str(v)
    return "'" + str(v).replace("\\", "\\\\").replace("'", "''") + "'"

L = []
w = L.append
w("-- =====================================================================")
w("-- Taichung Night Bites — DEMO EXPANSION (development / test data only)")
w("-- Applied by `npm run db:reset` after seed.sql, and by `npm run db:seed-demo`")
w("-- to an existing development database. Idempotent: rows are matched on")
w("-- natural keys and inserted only when missing; nothing is overwritten")
w("-- except empty Dish.aliases. Every stall, listing, person and review is")
w("-- FICTIONAL. Generated by database/tools/generate_demo_expansion.py —")
w("-- regenerate, do not hand-edit.")
w("-- =====================================================================")
w("SET NAMES utf8mb4;\n")
w(f"SET @admin := (SELECT user_id FROM Users WHERE email = {q(ADMIN_EMAIL)});\n")

w("-- Fixture owner for the pending / rejected / suspended applications. The")
w("-- placeholder hash cannot sign in; db:reset / db:seed-demo set DEMO_PASSWORD.")
w("INSERT INTO Users (first_name, last_name, nickname, email, phone, password_hash, role, created_at, is_active)")
w(f"SELECT 'Fixture', 'Owner', 'fixture_owner', {q(FIXTURE_OWNER_EMAIL)}, NULL, {q(PLACEHOLDER)}, 'owner', '2026-11-25 10:00:00', TRUE FROM DUAL")
w(f"WHERE NOT EXISTS (SELECT 1 FROM Users WHERE email = {q(FIXTURE_OWNER_EMAIL)});")
w(f"SET @fixture_owner := (SELECT user_id FROM Users WHERE email = {q(FIXTURE_OWNER_EMAIL)});\n")

w("-- Ingredients and dishes")
for name, allergen in NEW_INGREDIENTS:
    w(f"INSERT INTO Ingredient (ingredient_name, allergen_flag) SELECT {q(name)}, {allergen} FROM DUAL "
      f"WHERE NOT EXISTS (SELECT 1 FROM Ingredient WHERE ingredient_name = {q(name)});")
for name, desc, cat, ingr in NEW_DISHES:
    w(f"INSERT INTO Dish (dish_name, description, category) SELECT {q(name)}, {q(desc)}, {q(cat)} FROM DUAL "
      f"WHERE NOT EXISTS (SELECT 1 FROM Dish WHERE dish_name = {q(name)});")
    for i in ingr:
        w(f"INSERT INTO Dish_Ingredient (dish_id, ingredient_id) SELECT d.dish_id, i.ingredient_id FROM Dish d JOIN Ingredient i "
          f"ON i.ingredient_name = {q(i)} WHERE d.dish_name = {q(name)} AND NOT EXISTS "
          f"(SELECT 1 FROM Dish_Ingredient x WHERE x.dish_id = d.dish_id AND x.ingredient_id = i.ingredient_id);")
w("")
w("-- Search aliases: only filled in where none were set.")
for name, aliases in ALIASES.items():
    assert len(aliases) <= 300, name
    w(f"UPDATE Dish SET aliases = {q(aliases)} WHERE dish_name = {q(name)} AND (aliases IS NULL OR aliases = '');")
w("")
w("-- Poster artwork keys for the dishes added here: only filled in where none were set.")
for name, key in ILLUSTRATION_KEYS.items():
    w(f"UPDATE Dish SET illustration_key = {q(key)} WHERE dish_name = {q(name)} AND illustration_key IS NULL;")
w("")

w("-- Approved, admin-managed stalls (no owner account).")
for m, name, loc, desc in APPROVED_STALLS:
    w("INSERT INTO Stall (market_id, owner_user_id, stall_name, location_note, status, description, decided_by, decided_at, submitted_at)")
    w(f"SELECT {m}, NULL, {q(name)}, {q(loc)}, 'approved', {q(desc)}, NULL, NULL, NULL FROM DUAL")
    w(f"WHERE NOT EXISTS (SELECT 1 FROM Stall WHERE market_id = {m} AND stall_name = {q(name)});")
w("")
w("-- Exclusion fixtures: stalls that are not approved.")
for i, (m, name, loc, desc, status, reason) in enumerate(FIXTURE_STALLS):
    decided = status != "pending"
    submitted = f"'2026-11-{26 + i:02d} 12:00:00'"
    decided_at = f"'2026-11-{27 + i:02d} 09:00:00'" if decided else "NULL"
    w("INSERT INTO Stall (market_id, owner_user_id, stall_name, location_note, status, description, applicant_name, decision_reason, decided_by, decided_at, submitted_at)")
    w(f"SELECT {m}, @fixture_owner, {q(name)}, {q(loc)}, {q(status)}, {q(desc)}, 'Fixture Owner', {q(reason)}, "
      f"{'@admin' if decided else 'NULL'}, {decided_at}, {submitted} FROM DUAL")
    w(f"WHERE NOT EXISTS (SELECT 1 FROM Stall WHERE market_id = {m} AND stall_name = {q(name)});")
    w(f"SET @s := (SELECT MIN(stall_id) FROM Stall WHERE market_id = {m} AND stall_name = {q(name)});")
    steps = [("draft", "pending", "@fixture_owner", None, submitted)]
    if status == "rejected":
        steps.append(("pending", "rejected", "@admin", reason, decided_at))
    if status == "suspended":
        steps.append(("pending", "approved", "@admin", "Complete application.", f"'2026-11-{27 + i:02d} 09:00:00'"))
        steps.append(("approved", "suspended", "@admin", reason, f"'2026-12-0{1 + i} 09:00:00'"))
    for frm, to, actor, why, at in steps:
        w(f"INSERT INTO Stall_Status_History (stall_id, actor_user_id, from_status, to_status, reason, snapshot, created_at) "
          f"SELECT @s, {actor}, {q(frm)}, {q(to)}, {q(why)}, NULL, {at} FROM DUAL WHERE @s IS NOT NULL AND {actor} IS NOT NULL AND NOT EXISTS "
          f"(SELECT 1 FROM Stall_Status_History h WHERE h.stall_id = @s AND h.to_status = {q(to)});")
w("")

w("-- Listings and their reviews.")
review_seq = 0
for idx, (m, stall, dish, price, ratings, x) in enumerate(OFFERS):
    status = x.get("status", "published")
    available = x.get("available", True)
    w(f"-- {MARKET_NAME[m]} · {stall} · {dish} · NT${price}" + ("" if status == "published" and available else f" · {status}{'' if available else ', sold out'}"))
    w(f"SET @s := (SELECT MIN(stall_id) FROM Stall WHERE market_id = {m} AND stall_name = {q(stall)});")
    w(f"SET @d := (SELECT dish_id FROM Dish WHERE dish_name = {q(dish)});")
    w("INSERT INTO Menu_Item (stall_id, dish_id, price_ntd, display_name, description, status, is_available, updated_at)")
    w(f"SELECT @s, @d, {price}, {q(x.get('display_name'))}, {q(x.get('description'))}, {q(status)}, {q(available)}, '2026-12-01 18:{idx % 60:02d}:00' FROM DUAL")
    w("WHERE @s IS NOT NULL AND @d IS NOT NULL AND NOT EXISTS (SELECT 1 FROM Menu_Item WHERE stall_id = @s AND dish_id = @d);")
    if ratings:
        w("SET @mi := (SELECT menu_item_id FROM Menu_Item WHERE stall_id = @s AND dish_id = @d);")
    for j, rating in enumerate(ratings):
        reviewer = REVIEWERS[(idx * 5 + j * 7) % len(REVIEWERS)]
        pool = COMMENTS[rating]
        comment = pool[(idx + j) % len(pool)]
        day = 1 + (review_seq % 27)
        hour = 18 + (review_seq % 5)
        review_seq += 1
        w(f"INSERT INTO Review (menu_item_id, user_id, rating, comment, created_at) SELECT @mi, u.user_id, {rating}, {q(comment)}, "
          f"'2026-11-{day:02d} {hour}:{(review_seq * 7) % 60:02d}:00' FROM Users u WHERE u.email = '{reviewer}@nightbites.test' "
          f"AND @mi IS NOT NULL AND NOT EXISTS (SELECT 1 FROM Review r WHERE r.menu_item_id = @mi AND r.user_id = u.user_id);")
w("")

open(out, "w", encoding="utf-8", newline="\n").write("\n".join(L) + "\n")
print(f"wrote {out}: {len(NEW_DISHES)} dishes, {len(APPROVED_STALLS)} approved + {len(FIXTURE_STALLS)} fixture stalls, "
      f"{len(OFFERS)} listings ({len(public_new)} public), {review_seq} reviews")
for m in (1, 2, 3):
    print(f"  {MARKET_NAME[m]}: bands (1-99, 100-199, 200-300) = {bands[m]}")
print(f"  public offers after a fresh reset: {len(all_public)}")

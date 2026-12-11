"""Generate database/seed.sql (DEVELOPMENT demo data).

Run from the repository root:
    python database/tools/generate_seed.py database/seed.sql

The seed targets the MIGRATED schema (schema.sql + database/migrations).
Every stall, listing, price, review, and person is fictional demo data.
"""
import sys

out = sys.argv[1]

# Street-area addresses from official Taichung tourism listings (see docs/SOURCES.md).
# Hours, transport, payment and coordinates are approximate and unverified.
markets = [
 (1, "Tunghai Night Market", "Longjing District",
  "Xinxing Road, Longjing District, Taichung City, Taiwan", "臺中市龍井區新興路", "24.181000", "120.598000",
  "A relaxed market on the streets beside Tunghai University. Expect fried snacks, bubble tea, and filling bowls at friendly prices.",
  "17:00:00", "00:00:00", "Daily",
  "City buses along Taiwan Boulevard stop near Tunghai University; the market streets are a short walk away.",
  "Cash is most common; some stalls may accept EasyCard or mobile payment."),
 (2, "Fengjia Night Market", "Xitun District",
  "Wenhua Road, Xitun District, Taichung City, Taiwan", "臺中市西屯區文華路", "24.175500", "120.645500",
  "Taichung's largest and busiest night market, spread over several streets around Wenhua Road. Known for inventive snacks and long queues.",
  "16:00:00", "01:00:00", "Daily",
  "Many city buses stop near Feng Chia University on Fuxing Road and Xitun Road; walk to Wenhua Road.",
  "Cash is most common; EasyCard and mobile payment are accepted at some stalls."),
 (3, "Yizhong Street Night Market", "North District",
  "Yizhong Street, North District, Taichung City, Taiwan", "臺中市北區一中街", "24.149600", "120.685300",
  "A compact market near schools and Taichung Park, popular for afternoon snacks, tea, and fried food.",
  "15:00:00", "23:30:00", "Daily",
  "City buses stop on Sanmin Road and Shuangshi Road near Taichung Park; Yizhong Street is a short walk.",
  "Cash is most common; some stalls may accept mobile payment."),
]

OWNER = 22   # owner@taichungnightbites.test
ADMIN2 = 23  # admin@taichungnightbites.test

# (id, market, name, location_note, description, owner, status, public_phone, public_email, applicant_name, applicant_phone)
stalls = [
 (1,1,"Lantern Lane Fryer","Near the main entrance","Fried snacks made to order, seasoned with pepper salt and basil.",None,"approved",None,None,None,None),
 (2,1,"Dormitory Bao House","Middle of the main lane","Steamed buns, braised pork, and noodle bowls.",None,"approved",None,None,None,None),
 (3,1,"Hilltop Tea Cart","Corner by the bus stop","Tea drinks shaken to order with fresh pearls.",None,"approved",None,None,None,None),
 (4,1,"Campus Corner Grill","End of the main lane","Charcoal grill for squid, corn, and beef.",None,"approved",None,None,None,None),
 (5,2,"Wenhua Crispy Co.","Wenhua Road, north side","Crispy chicken and fried rolls.",None,"approved",None,None,None,None),
 (6,2,"Night Owl Omelettes","Alley off Wenhua Road","Oyster omelettes cooked on a wide iron griddle.",None,"approved",None,None,None,None),
 (7,2,"Midnight Tea Bar","Near the Fuxing Road crossing","Milk teas, fruit milks, and fried sweet potato balls.",None,"approved",None,None,None,None),
 (8,2,"Fengjia Firegrill","Wenhua Road, south side","Torched beef, grilled squid, and bao.",None,"approved",None,None,None,None),
 (9,3,"Old Shop Stinky Tofu Stand","Yizhong Street, first block","Crisp fried stinky tofu with house pickles.",None,"approved",None,None,None,None),
 (10,3,"Bookbag Bites","Opposite the school side gate","Quick pancakes, buns, and rolls.",None,"approved",None,None,None,None),
 (11,3,"Sugar Pearl Corner","Yizhong Street, second block","Brown sugar pearls, aiyu, and ice cream rolls.",None,"approved",None,None,None,None),
 (12,3,"Old Lane Rice Bowls","Side alley near the park","Braised pork over rice or noodles.",None,"approved",None,None,None,None),
 # Development fixture: the owner account's approved stall and pending second application.
 (13,2,"Leaf & Pearl Tea House","Wenhua Road, beside the arcade","Small-batch tea drinks with pearls cooked every hour.",OWNER,"approved","+886 4 0000 0101","leafpearl@taichungnightbites.example","Lin Owner","+886 900 000 101"),
 (14,3,"Night Owl Dumpling Cart","Yizhong Street, third block","Pan-fried dumplings and soup dumplings (application under review).",OWNER,"pending","+886 4 0000 0102",None,"Lin Owner","+886 900 000 101"),
]

ingredients = [
 (1,"peanut",1),(2,"pork",0),(3,"chicken",0),(4,"egg",1),(5,"wheat flour",1),(6,"soy sauce",1),
 (7,"tofu",1),(8,"milk",1),(9,"shrimp",1),(10,"oyster",1),(11,"squid",1),(12,"sweet potato",0),
 (13,"tapioca pearls",0),(14,"green onion",0),(15,"garlic",0),(16,"cilantro",0),(17,"rice",0),
 (18,"sesame",1),(19,"black tea",0),(20,"cabbage",0),(21,"sugar",0),(22,"chili",0),(23,"basil",0),
 (24,"sweet potato starch",0),(25,"winter melon",0),(26,"papaya",0),(27,"aiyu jelly",0),(28,"lemon",0),
]

# (id, name, description, category, illustration_key, ingredient ids)
dishes = [
 (1,"Popcorn Chicken","Bite-sized marinated chicken, fried crisp and tossed with fried basil and seasoning.","snack","popcorn-chicken",[3,24,15,23,6]),
 (2,"Oyster Omelette","Small oysters and egg in a chewy starch batter, finished with a sweet-savory sauce.","main course","oyster-omelette",[10,4,24,20]),
 (3,"Stinky Tofu","Fermented tofu fried until crisp and served with pickled cabbage and chili.","side dish","stinky-tofu",[7,20,15,22,6]),
 (4,"Gua Bao","A soft folded steamed bun with braised pork belly, crushed peanut powder, and cilantro.","main course","gua-bao",[2,5,1,16,21]),
 (5,"Bubble Milk Tea","Black milk tea with chewy tapioca pearls, served cold.","drink","bubble-milk-tea",[19,8,13,21]),
 (6,"Scallion Pancake","Flaky layered wheat pancake with green onion, often with an egg.","snack","scallion-pancake",[5,14,4]),
 (7,"Pepper Bun","Baked bun with a peppery pork and green-onion filling, crusted with sesame.","snack","pepper-bun",[2,5,14,18]),
 (8,"Grilled Squid","Whole squid grilled over charcoal and brushed with a soy-chili glaze.","main course","grilled-squid",[11,6,22,15]),
 (9,"Peanut Ice Cream Roll","Shaved peanut brittle and ice cream wrapped in a thin crepe with cilantro.","dessert","peanut-ice-cream-roll",[1,16,21,5]),
 (10,"Braised Pork Rice","Rice topped with soy-braised minced pork, often with a braised egg.","main course","braised-pork-rice",[2,17,6,15,4]),
 (11,"Sweet Potato Balls","Hollow fried sweet potato balls, crisp outside and chewy inside.","snack","sweet-potato-balls",[12,13,21]),
 (12,"Fried Shrimp Rolls","Shrimp and green onion wrapped and fried into crisp rolls.","side dish","shrimp-rolls",[9,5,14]),
 (13,"Fried Chicken Cutlet","A large flattened chicken cutlet, fried and seasoned with pepper and chili.","main course","chicken-cutlet",[3,24,15,22]),
 (14,"Sausage in Sticky Rice","Grilled sweet Taiwanese pork sausage tucked into a sticky rice sausage.","main course","sausage-sticky-rice",[2,17,15,21]),
 (15,"Grilled Corn","Corn on the cob grilled and brushed with a savory glaze.","side dish","grilled-corn",[]),
 (16,"Brown Sugar Pearl Milk","Fresh milk poured over brown sugar syrup and warm tapioca pearls.","drink","brown-sugar-milk",[8,13,21]),
 (17,"Taiwanese Pickled Cabbage","Lightly sweet and sour pickled cabbage, served as a cooling side.","side dish","pickled-cabbage",[20,15,22,21]),
 (18,"Torched Beef Cubes","Beef cubes seared with a blowtorch and seasoned to order.","main course","beef-cubes",[]),
 (19,"Braised Pork Noodles","Wheat noodles in a savory broth topped with soy-braised minced pork and greens.","main course","braised-pork-noodles",[2,5,6,15,14]),
 (20,"Winter Melon Tea","Caramelized winter melon brewed into a sweet, refreshing tea, served cold.","drink","winter-melon-tea",[25,21]),
 (21,"Papaya Milk","Ripe papaya blended with cold milk.","drink","papaya-milk",[26,8,21]),
 (22,"Lemon Aiyu Jelly","Fig-seed aiyu jelly in iced lemon water, lightly sweetened.","drink","lemon-aiyu",[27,28,21]),
]

# (menu_item_id, stall_id, dish_id, price, [ratings], extras)
# extras: display_name, description, status, available
P = dict
menu = [
 # Tunghai
 (1,1,1,70,[5,4,4,5],P()),
 (2,1,13,90,[4,5,3],P()),
 (3,1,11,40,[4,4,5,4],P()),
 (4,2,4,65,[5,4,4],P()),
 (5,2,10,45,[4,3,4,5],P()),
 (6,2,7,55,[4],P()),
 (7,2,19,120,[4,4,5,3,4],P()),
 (8,3,5,60,[5,4,5,4],P()),
 (9,3,16,70,[],P()),
 (10,3,20,35,[4,5,4],P()),
 (11,4,8,120,[3,4,2,4],P()),
 (12,4,15,80,[],P()),
 (13,4,1,80,[5,4],P()),
 (14,4,18,150,[5],P()),
 # Fengjia
 (15,5,1,75,[4,5,4],P()),
 (16,5,13,100,[4,4],P()),
 (17,5,12,80,[3,3,4],P()),
 (18,6,2,75,[5,5,4,4,5],P()),
 (19,6,6,40,[4,3],P()),
 (20,6,9,50,[5,4,4],P()),
 (21,7,5,55,[3,4,4,3],P()),
 (22,7,16,75,[4],P()),
 (23,7,11,45,[],P()),
 (24,7,21,60,[4,4,3],P()),
 (25,8,18,180,[5,4,4,5],P()),
 (26,8,8,130,[3],P()),
 (27,8,15,90,[4],P()),
 (28,8,4,70,[5,4,4],P()),
 (29,13,5,50,[5,5,4],P(display_name="Classic Pearl Milk Tea", description="Assam black tea with fresh milk and pearls cooked every hour.")),
 (30,13,22,45,[4,5,4,4],P(description="Hand-washed aiyu jelly in fresh lemon juice, lightly sweetened.")),
 (31,13,20,30,[4,4],P(description="House-caramelized winter melon tea.", available=False)),
 (32,13,21,55,[],P(display_name="Papaya Milk (coming soon)", description="Testing a new recipe.", status="draft")),
 # Yizhong
 (33,9,3,60,[5,4,3],P()),
 (34,9,17,30,[3],P()),
 (35,9,2,70,[4,5,3],P()),
 (36,10,6,35,[3,4,4],P()),
 (37,10,7,50,[5,4,5,4],P()),
 (38,10,12,75,[],P()),
 (39,11,5,50,[4,3,4],P()),
 (40,11,9,45,[4],P()),
 (41,11,16,65,[5,5,4,4],P()),
 (42,11,22,40,[4,4,5],P()),
 (43,12,10,40,[4,4,3,5],P()),
 (44,12,14,60,[],P()),
 (45,12,3,55,[4,4],P()),
 (46,12,1,65,[3],P()),
 (47,12,19,110,[4,5,4],P()),
]

users = [
 (1,"Demo","Admin","night_admin","admin@nightbites.test","admin",1),
 (2,"Mei","Lin","lantern_mei","mei@nightbites.test","user",1),
 (3,"Jun","Chen","juncheneats","jun@nightbites.test","user",1),
 (4,"Ana","Souza","ana_abroad","ana@nightbites.test","user",1),
 (5,"Hiro","Tanaka","hiro_snacks","hiro@nightbites.test","user",1),
 (6,"Priya","Shah","priya_tries","priya@nightbites.test","user",1),
 (7,"Tom","Weber","tom_in_tc","tom@nightbites.test","user",1),
 (8,"Yu-Ting","Huang","yuting_h","yuting@nightbites.test","user",1),
 (9,"Lucas","Martin","lucas_m","lucas@nightbites.test","user",1),
 (10,"Sara","Kim","sara_bites","sara@nightbites.test","user",1),
 (11,"Ken","Wu","kenwu88","ken@nightbites.test","user",1),
 (12,"Old","Account","retired_taster","retired@nightbites.test","user",0),
 (13,"Chloe","Lee","chloe_eats","chloe@nightbites.test","user",1),
 (14,"Daniel","Park","dan_p","daniel@nightbites.test","user",1),
 (15,"Emma","Brown","emma_b","emma@nightbites.test","user",1),
 (16,"Jia-Hao","Lin","jiahao_l","jiahao@nightbites.test","user",1),
 (17,"Noah","Garcia","noah_g","noah@nightbites.test","user",1),
 (18,"Olivia","Chen","liv_c","olivia@nightbites.test","user",1),
 (19,"Ryo","Sato","ryo_s","ryo@nightbites.test","user",1),
 (20,"Wei","Zhang","wei_z","wei@nightbites.test","user",1),
 # Role accounts for local testing (passwords set by `npm run db:reset`).
 (21,"Test","User","tn_user","user@taichungnightbites.test","user",1),
 (22,"Lin","Owner","leaf_pearl_owner","owner@taichungnightbites.test","owner",1),
 (23,"Platform","Admin","tn_admin","admin@taichungnightbites.test","admin",1),
]
reviewer_ids = [2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20]

comments = {
 5:["Worth the queue.","Would come back just for this.","Crisp, hot, and generous.",None,"Best version I tried this week."],
 4:["Solid and good value.",None,"Tasty, a little salty for me.","Good portion for the price.",None],
 3:["Fine, nothing special.",None,"A bit greasy tonight.","Okay, but I preferred another stall."],
 2:["Overcooked when I visited.","Not for me."],
}

PLACEHOLDER = "$2b$12$PLACEHOLDERHASHreplacedBySeedScript.........................."[:60]

def q(v):
    if v is None: return "NULL"
    if isinstance(v, bool): return "TRUE" if v else "FALSE"
    if isinstance(v, int): return str(v)
    return "'" + str(v).replace("\\", "\\\\").replace("'", "''") + "'"

L = []
L.append("-- =====================================================================")
L.append("-- Taichung Night Bites — DEVELOPMENT SEED (demonstration data)")
L.append("-- Loaded by `npm run db:reset` AFTER schema.sql and the migrations.")
L.append("-- Stalls, listings, prices, people, and reviews are FICTIONAL.")
L.append("-- Market street addresses come from official tourism listings; hours,")
L.append("-- transport and coordinates are approximate (docs/SOURCES.md).")
L.append("-- password_hash values are placeholders; db:reset replaces them.")
L.append("-- Generated by database/tools/generate_seed.py — regenerate, do not hand-edit.")
L.append("-- =====================================================================")
L.append("SET NAMES utf8mb4;\n")

L.append("INSERT INTO Market (market_id, name, district, address, address_zh, latitude, longitude, description, open_time, close_time, open_days, transport_info, payment_info) VALUES")
L.append(",\n".join("  (" + ", ".join([q(m[0])] + [q(x) for x in m[1:]]) + ")" for m in markets) + ";\n")

L.append("INSERT INTO Users (user_id, first_name, last_name, nickname, email, phone, password_hash, role, created_at, is_active) VALUES")
L.append(",\n".join(f"  ({u[0]}, {q(u[1])}, {q(u[2])}, {q(u[3])}, {q(u[4])}, NULL, {q(PLACEHOLDER)}, {q(u[5])}, '2026-09-{1 + u[0] % 28:02d} 10:00:00', {'TRUE' if u[6] else 'FALSE'})" for u in users) + ";\n")

L.append("-- Stalls 1–12 are admin-managed listings (no owner). Stall 13 is the owner")
L.append("-- account's approved stall; stall 14 is its pending second application.")
L.append("INSERT INTO Stall (stall_id, market_id, owner_user_id, stall_name, location_note, status, description, public_phone, public_email, applicant_name, applicant_phone, decided_by, decided_at, submitted_at) VALUES")
rows = []
for s in stalls:
    sid, mid, name, note, desc, owner, status, pphone, pemail, aname, aphone = s
    decided_by = ADMIN2 if (owner and status == "approved") else None
    decided_at = "2026-11-20 09:30:00" if decided_by else None
    submitted = ("2026-11-18 14:00:00" if status == "approved" else "2026-12-05 11:00:00") if owner else None
    rows.append("  (" + ", ".join(q(v) for v in [sid, mid, owner, name, note, status, desc, pphone, pemail, aname, aphone, decided_by, decided_at, submitted]) + ")")
L.append(",\n".join(rows) + ";\n")

L.append("INSERT INTO Stall_Status_History (stall_id, actor_user_id, from_status, to_status, reason, snapshot, created_at) VALUES")
L.append(",\n".join([
  f"  (13, {OWNER}, 'draft', 'pending', NULL, {q('{\"stall_name\":\"Leaf & Pearl Tea House\",\"market_id\":2}')}, '2026-11-18 14:00:00')",
  f"  (13, {ADMIN2}, 'pending', 'approved', 'Complete application.', NULL, '2026-11-20 09:30:00')",
  f"  (14, {OWNER}, 'draft', 'pending', NULL, {q('{\"stall_name\":\"Night Owl Dumpling Cart\",\"market_id\":3}')}, '2026-12-05 11:00:00')",
]) + ";\n")

L.append("INSERT INTO Dish (dish_id, dish_name, description, category, illustration_key) VALUES")
L.append(",\n".join(f"  ({d[0]}, {q(d[1])}, {q(d[2])}, {q(d[3])}, {q(d[4])})" for d in dishes) + ";\n")

L.append("INSERT INTO Ingredient (ingredient_id, ingredient_name, allergen_flag) VALUES")
L.append(",\n".join(f"  ({i[0]}, {q(i[1])}, {'TRUE' if i[2] else 'FALSE'})" for i in ingredients) + ";\n")

L.append("-- Grilled Corn (15) and Torched Beef Cubes (18) intentionally have NO ingredient")
L.append("-- links: the site shows them as 'Ingredients unknown'.")
L.append("INSERT INTO Dish_Ingredient (dish_id, ingredient_id) VALUES")
pairs = [(d[0], i) for d in dishes for i in d[5]]
L.append(",\n".join(f"  ({a}, {b})" for a, b in pairs) + ";\n")

L.append("INSERT INTO Menu_Item (menu_item_id, stall_id, dish_id, price_ntd, display_name, description, status, is_available, updated_at) VALUES")
mrows = []
for m in menu:
    x = m[5]
    mrows.append("  (" + ", ".join([q(m[0]), q(m[1]), q(m[2]), q(m[3]), q(x.get("display_name")), q(x.get("description")),
                                     q(x.get("status", "published")), q(x.get("available", True)), q("2026-11-25 12:00:00")]) + ")")
L.append(",\n".join(mrows) + ";\n")

review_rows = []
rid = 0
offset = 0
for m in menu:
    for k, r in enumerate(m[4]):
        rid += 1
        uid = reviewer_ids[(offset + k) % len(reviewer_ids)]
        c = comments[r][rid % len(comments[r])]
        day = 1 + (rid * 7) % 28
        month = 10 if rid % 2 else 11
        hour = 10 + rid % 12
        review_rows.append((rid, m[0], uid, r, c, f"2026-{month:02d}-{day:02d} {hour:02d}:{(rid * 13) % 60:02d}:00"))
    offset += 3
unrated = [m[0] for m in menu if not m[4]]
L.append(f"-- {rid} reviews. Menu items {', '.join(map(str, unrated))} are intentionally unrated.")
L.append("INSERT INTO Review (review_id, menu_item_id, user_id, rating, comment, created_at) VALUES")
L.append(",\n".join(f"  ({a}, {b}, {c}, {d}, {q(e)}, '{f}')" for a, b, c, d, e, f in review_rows) + ";\n")

# Sanity checks.
seen = set()
for _, item, uid, *_ in review_rows:
    assert (uid, item) not in seen, (uid, item)
    seen.add((uid, item))
owner_stalls = {s[0] for s in stalls if s[5] == OWNER}
assert not any(uid == OWNER for _, item, uid, *_ in review_rows), "owner must not review"

open(out, "w", encoding="utf-8", newline="\n").write("\n".join(L))

# Report top-rated results per market (public listings only, >= 3 reviews pooled).
stall_market = {s[0]: s[1] for s in stalls}
stall_public = {s[0]: s[6] == "approved" for s in stalls}
item_public = {m[0]: stall_public[m[1]] and m[5].get("status", "published") == "published" for m in menu}
dish_name = {d[0]: d[1] for d in dishes}
dish_cat = {d[0]: d[3] for d in dishes}
for mk in (1, 2, 3):
    pool = {}
    for m in menu:
        if stall_market[m[1]] != mk or not item_public[m[0]]:
            continue
        pool.setdefault(m[2], []).extend(m[4])
    ranked = sorted(((sum(v) / len(v), len(v), dish_name[d], dish_cat[d]) for d, v in pool.items() if len(v) >= 3), reverse=True)
    print(f"market {mk}: {len(ranked)} qualifying ->", ", ".join(f"{n} {a:.2f} ({c})" for a, c, n, _ in ranked))
print("reviews", rid, "menu", len(menu), "pairs", len(pairs))

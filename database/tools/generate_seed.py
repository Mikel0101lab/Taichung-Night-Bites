import sys
out = sys.argv[1]

markets = [
 (1, "Tunghai Night Market", "Xitun District", "Guoji Street area near Tunghai University, Xitun District, Taichung", "24.181000", "120.598000",
  "A student-heavy market beside Tunghai University. Expect fried snacks, bubble tea, and budget-friendly bowls aimed at hungry students.",
  "17:00:00", "00:00:00", "Daily",
  "City buses along Taiwan Boulevard stop near Tunghai University; walk to the Guoji Street side of campus.",
  "Cash is most common; some stalls may accept EasyCard or mobile payment."),
 (2, "Fengjia Night Market", "Xitun District", "Wenhua Road area near Feng Chia University, Xitun District, Taichung", "24.175500", "120.645500",
  "Taichung's largest and busiest night market, spread over several streets around Wenhua Road. Known for inventive snacks and long queues.",
  "16:00:00", "01:00:00", "Daily",
  "Many city buses stop near Feng Chia University on Fuxing Road and Xitun Road; walk to Wenhua Road.",
  "Cash is most common; EasyCard and mobile payment are accepted at some stalls."),
 (3, "Yizhong Street Night Market", "North District", "Yizhong Street near Taichung First Senior High School, North District, Taichung", "24.149600", "120.685300",
  "A compact market near schools and Taichung Park, popular for afternoon snacks, tea, and fried food after classes.",
  "15:00:00", "23:30:00", "Daily",
  "City buses stop on Sanmin Road and Shuangshi Road near Taichung Park; Yizhong Street is a short walk.",
  "Cash is most common; some stalls may accept mobile payment."),
]

stalls = [
 (1,1,"Lantern Lane Fryer","Near the Guoji Street entrance"),
 (2,1,"Dormitory Bao House","Middle of the main lane"),
 (3,1,"Hilltop Tea Cart","Corner beside the bus stop side"),
 (4,1,"Campus Corner Grill","End of the main lane"),
 (5,2,"Wenhua Crispy Co.","Wenhua Road, north side"),
 (6,2,"Night Owl Omelettes","Alley off Wenhua Road"),
 (7,2,"Midnight Tea Bar","Near the Fuxing Road crossing"),
 (8,2,"Fengjia Firegrill","Wenhua Road, south side"),
 (9,3,"Old Shop Stinky Tofu Stand","Yizhong Street, first block"),
 (10,3,"Bookbag Bites","Opposite the school side gate"),
 (11,3,"Sugar Pearl Corner","Yizhong Street, second block"),
 (12,3,"Old Lane Rice Bowls","Side alley near the park"),
]

ingredients = [
 (1,"peanut",1),(2,"pork",0),(3,"chicken",0),(4,"egg",1),(5,"wheat flour",1),(6,"soy sauce",1),
 (7,"tofu",1),(8,"milk",1),(9,"shrimp",1),(10,"oyster",1),(11,"squid",1),(12,"sweet potato",0),
 (13,"tapioca pearls",0),(14,"green onion",0),(15,"garlic",0),(16,"cilantro",0),(17,"rice",0),
 (18,"sesame",1),(19,"black tea",0),(20,"cabbage",0),(21,"sugar",0),(22,"chili",0),(23,"basil",0),
 (24,"sweet potato starch",0),
]

dishes = [
 (1,"Popcorn Chicken","Bite-sized marinated chicken, fried crisp and tossed with fried basil and seasoning.","snack",[3,24,15,23,6]),
 (2,"Oyster Omelette","Small oysters and egg in a chewy starch batter, finished with a sweet-savory sauce.","main course",[10,4,24,20]),
 (3,"Stinky Tofu","Fermented tofu fried until crisp and served with pickled cabbage and chili.","side dish",[7,20,15,22,6]),
 (4,"Gua Bao","A soft folded steamed bun with braised pork belly, crushed peanut powder, and cilantro.","main course",[2,5,1,16,21]),
 (5,"Bubble Milk Tea","Black milk tea with chewy tapioca pearls, served cold.","snack",[19,8,13,21]),
 (6,"Scallion Pancake","Flaky layered wheat pancake with green onion, often with an egg.","snack",[5,14,4]),
 (7,"Pepper Bun","Baked bun with a peppery pork and green-onion filling, crusted with sesame.","snack",[2,5,14,18]),
 (8,"Grilled Squid","Whole squid grilled over charcoal and brushed with a soy-chili glaze.","main course",[11,6,22,15]),
 (9,"Peanut Ice Cream Roll","Shaved peanut brittle and ice cream wrapped in a thin crepe with cilantro.","snack",[1,16,21,5]),
 (10,"Braised Pork Rice","Rice topped with soy-braised minced pork, often with a braised egg.","main course",[2,17,6,15,4]),
 (11,"Sweet Potato Balls","Hollow fried sweet potato balls, crisp outside and chewy inside.","snack",[12,13,21]),
 (12,"Fried Shrimp Rolls","Shrimp and green onion wrapped and fried into crisp rolls.","side dish",[9,5,14]),
 (13,"Fried Chicken Cutlet","A large flattened chicken cutlet, fried and seasoned with pepper and chili.","main course",[3,24,15,22]),
 (14,"Sausage in Sticky Rice","Grilled sweet Taiwanese pork sausage tucked into a sticky rice sausage.","main course",[2,17,15,21]),
 (15,"Grilled Corn","Corn on the cob grilled and brushed with a savory glaze.","side dish",[]),
 (16,"Brown Sugar Pearl Milk","Fresh milk poured over brown sugar syrup and warm tapioca pearls.","snack",[8,13,21]),
 (17,"Taiwanese Pickled Cabbage","Lightly sweet and sour pickled cabbage, served as a cooling side.","side dish",[20,15,22,21]),
 (18,"Torched Beef Cubes","Beef cubes seared with a blowtorch and seasoned to order.","main course",[]),
]

# (menu_item_id, stall_id, dish_id, price, [ratings])
menu = [
 (1,1,1,70,[5,4,4]),(2,1,13,90,[4,5]),(3,1,11,40,[4,4,5]),
 (4,2,4,65,[5,5]),(5,2,10,45,[4,3,4]),(6,2,7,55,[4]),
 (7,3,5,60,[5,4,5,4]),(8,3,16,70,[]),
 (9,4,8,120,[3,4,2]),(10,4,15,80,[]),(11,4,1,80,[5]),(12,4,18,150,[5]),
 (13,5,1,75,[4,5,4]),(14,5,13,100,[4,4]),(15,5,12,80,[3,3,4]),
 (16,6,2,75,[5,5,4,4,5]),(17,6,6,40,[4,3]),(18,6,9,50,[5,4,4]),
 (19,7,5,55,[3,4,4,3]),(20,7,16,75,[4]),(21,7,11,45,[]),
 (22,8,18,180,[5,4,4,5]),(23,8,8,130,[3]),(24,8,15,90,[4]),(25,8,4,70,[5,4,4]),
 (26,9,3,60,[5,4,3]),(27,9,17,30,[3]),(28,9,2,70,[4,5,3]),
 (29,10,6,35,[3,4]),(30,10,7,50,[5,4]),(31,10,12,75,[]),
 (32,11,5,50,[4,3,4]),(33,11,9,45,[4]),(34,11,16,65,[5,5]),
 (35,12,10,40,[4,4,3,5]),(36,12,14,60,[]),(37,12,3,55,[4,4]),(38,12,1,65,[3]),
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
]
reviewer_ids = [2,3,4,5,6,7,8,9,10,11,12]

comments = {
 5:["Worth the queue.","Would come back just for this.","Crisp, hot, and generous.",None,"Best version I tried this week."],
 4:["Solid and good value.",None,"Tasty, a little salty for me.","Good portion for the price.",None],
 3:["Fine, nothing special.",None,"A bit greasy tonight.","Okay, but I preferred another stall."],
 2:["Overcooked when I visited.","Not for me."],
}

PLACEHOLDER = "$2b$12$PLACEHOLDERHASHreplacedBySeedScript.........................."[:60]

def q(v):
    if v is None: return "NULL"
    if isinstance(v,int): return str(v)
    return "'" + str(v).replace("\\","\\\\").replace("'","''") + "'"

L = []
L.append("-- =====================================================================")
L.append("-- Taichung Night Bites — DEVELOPMENT SEED (demonstration data)")
L.append("-- Stall names, users, reviews, and prices are FICTIONAL.")
L.append("-- Market descriptive details are approximate and UNVERIFIED; see docs/SOURCES.md.")
L.append("-- password_hash values are placeholders; `npm run db:reset` replaces them")
L.append("-- with bcrypt hashes of DEMO_PASSWORD. Never use this seed in production.")
L.append("-- Generated by a small script; regenerate rather than hand-editing ids.")
L.append("-- =====================================================================")
L.append("SET NAMES utf8mb4;\n")
L.append("INSERT INTO Market (market_id, name, district, address, latitude, longitude, description, open_time, close_time, open_days, transport_info, payment_info) VALUES")
L.append(",\n".join("  (" + ", ".join([q(m[0])]+[q(x) for x in m[1:]]) + ")" for m in markets) + ";\n")
L.append("INSERT INTO Stall (stall_id, market_id, stall_name, location_note) VALUES")
L.append(",\n".join(f"  ({s[0]}, {s[1]}, {q(s[2])}, {q(s[3])})" for s in stalls) + ";\n")
L.append("INSERT INTO Dish (dish_id, dish_name, description, category) VALUES")
L.append(",\n".join(f"  ({d[0]}, {q(d[1])}, {q(d[2])}, {q(d[3])})" for d in dishes) + ";\n")
L.append("INSERT INTO Ingredient (ingredient_id, ingredient_name, allergen_flag) VALUES")
L.append(",\n".join(f"  ({i[0]}, {q(i[1])}, {'TRUE' if i[2] else 'FALSE'})" for i in ingredients) + ";\n")
L.append("-- Grilled Corn (15) and Torched Beef Cubes (18) intentionally have NO ingredient")
L.append("-- links: the site shows them as 'Ingredients unknown'.")
L.append("INSERT INTO Dish_Ingredient (dish_id, ingredient_id) VALUES")
pairs = [(d[0],i) for d in dishes for i in d[4]]
L.append(",\n".join(f"  ({a}, {b})" for a,b in pairs) + ";\n")
L.append("INSERT INTO Menu_Item (menu_item_id, stall_id, dish_id, price_ntd) VALUES")
L.append(",\n".join(f"  ({m[0]}, {m[1]}, {m[2]}, {m[3]})" for m in menu) + ";\n")
L.append("INSERT INTO Users (user_id, first_name, last_name, nickname, email, phone, password_hash, role, created_at, is_active) VALUES")
L.append(",\n".join(f"  ({u[0]}, {q(u[1])}, {q(u[2])}, {q(u[3])}, {q(u[4])}, NULL, {q(PLACEHOLDER)}, {q(u[5])}, '2026-09-0{1 + u[0] % 9} 10:00:00', {'TRUE' if u[6] else 'FALSE'})" for u in users) + ";\n")

rows = []
rid = 0
offset = 0
for m in menu:
    for k, r in enumerate(m[4]):
        rid += 1
        uid = reviewer_ids[(offset + k) % len(reviewer_ids)]
        c = comments[r][(rid) % len(comments[r])]
        day = 1 + (rid * 7) % 28
        month = 10 if rid % 2 else 11
        hour = 18 + rid % 5
        rows.append(f"  ({rid}, {m[0]}, {uid}, {r}, {q(c)}, '2026-{month:02d}-{day:02d} {hour:02d}:{(rid*13)%60:02d}:00')")
    offset += 3
L.append(f"-- {rid} reviews. Menu items 8, 10, 21, 31, 36 are intentionally unrated.")
L.append("INSERT INTO Review (review_id, menu_item_id, user_id, rating, comment, created_at) VALUES")
L.append(",\n".join(rows) + ";\n")

# sanity: unique (user, item)
seen=set()
for r in rows:
    parts=r.strip()[1:].split(",")
    key=(parts[1].strip(),parts[2].strip())
    assert key not in seen, key
    seen.add(key)

open(out,"w",encoding="utf-8",newline="\n").write("\n".join(L))
print("reviews", rid, "menu", len(menu), "pairs", len(pairs))

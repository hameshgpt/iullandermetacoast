import json
with open("db_dump.json", "r") as f:
    lines = f.readlines()
    if not lines[0].strip().startswith("["):
        content = "".join(lines[1:])
    else:
        content = "".join(lines)
    db = json.loads(content)

summary = {}
for r in db:
    c = r['carrier']
    p = r['product']
    try:
        lvl = float(r['contract_level'] or 0)
    except:
        lvl = 0
        
    try:
        comp = float(r['agency_comp_percent'] or 0)
    except:
        comp = 0
        
    var = r['product_variant'] or 'STANDARD'
    
    key = (c, p)
    if key not in summary:
        summary[key] = {}
    
    if var not in summary[key]:
        summary[key][var] = {"top_lvl": 0, "top_comp": 0}
        
    if lvl > summary[key][var]["top_lvl"]:
        summary[key][var]["top_lvl"] = lvl
        summary[key][var]["top_comp"] = comp
    elif lvl == summary[key][var]["top_lvl"] and comp > summary[key][var]["top_comp"]:
        summary[key][var]["top_comp"] = comp

for k, v in summary.items():
    print(f"{k[0]} - {k[1]}: {v}")

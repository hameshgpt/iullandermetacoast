with open("lib/repositories/intercept.repo.ts") as f:
    sql = f.read().split("const sql = `")[1].split("`;")[0]
    print("POS 4400-4500:\n", sql[4400:4500])

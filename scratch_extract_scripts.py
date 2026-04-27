import json
import re

with open("/Users/alexsiegel/.gemini/antigravity/brain/58da79be-542a-46c1-b1fa-7d12df33dde5/.system_generated/logs/overview.txt", "r") as f:
    lines = f.readlines()
    data = json.loads(lines[203])
    content = data["content"]
    
    # Split by ```javascript
    blocks = content.split("```javascript")
    stable_script = blocks[1].split("```")[0].strip()
    keyword_script = blocks[2].split("```")[0].strip()
    
    # Replace DATE_RANGE for Intraday
    stable_intraday = stable_script.replace("DATE_RANGE: 'YESTERDAY'", "DATE_RANGE: 'TODAY'")
    keyword_intraday = keyword_script.replace("DATE_RANGE: 'YESTERDAY'", "DATE_RANGE: 'TODAY'")
    
    # Replace DATE_RANGE for Overnight
    stable_overnight = stable_script.replace("DATE_RANGE: 'YESTERDAY'", "DATE_RANGE: 'LAST_3_DAYS'")
    keyword_overnight = keyword_script.replace("DATE_RANGE: 'YESTERDAY'", "DATE_RANGE: 'LAST_3_DAYS'")
    
    # Write to files in the current brain directory
    out_dir = "/Users/alexsiegel/.gemini/antigravity/brain/52af4f7b-3546-43bb-b393-68531f159fa3"
    
    with open(f"{out_dir}/stable_intraday.js", "w") as f1:
        f1.write(stable_intraday)
    with open(f"{out_dir}/keyword_intraday.js", "w") as f2:
        f2.write(keyword_intraday)
    with open(f"{out_dir}/stable_overnight.js", "w") as f3:
        f3.write(stable_overnight)
    with open(f"{out_dir}/keyword_overnight.js", "w") as f4:
        f4.write(keyword_overnight)

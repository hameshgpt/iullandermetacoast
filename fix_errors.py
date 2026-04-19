import os
import re

def main():
    modified = 0
    api_dir = './app/api'
    
    for root, dirs, files in os.walk(api_dir):
        for file in files:
            if file.endswith('.ts') or file.endswith('.tsx'):
                path = os.path.join(root, file)
                with open(path, 'r', encoding='utf-8') as f:
                    content = f.read()
                
                # regex to capture (message: )(e.message | error.message)( \})
                pattern = r'(message:\s*)(e\.message|error\.message)([\s,}])'
                
                if re.search(pattern, content):
                    def replacer(match):
                        p1, p2, p3 = match.groups()
                        obj_name = p2.split('.')[0]
                        return f"{p1}({obj_name}.code ? {p2} : 'An unexpected server error occurred'){p3}"
                    
                    new_content = re.sub(pattern, replacer, content)
                    with open(path, 'w', encoding='utf-8') as f:
                        f.write(new_content)
                    modified += 1
                    print(f"Patched: {path}")

    print(f"Total modified: {modified}")

if __name__ == '__main__':
    main()

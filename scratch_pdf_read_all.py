from pypdf import PdfReader
reader = PdfReader("scripts/2025_Comp_Guide_v5.pdf")
with open('pdf_text.txt', 'w') as f:
    for i, page in enumerate(reader.pages):
        f.write(f"\n--- PAGE {i+1} ---\n")
        f.write(page.extract_text())

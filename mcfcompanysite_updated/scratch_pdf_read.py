from pypdf import PdfReader
reader = PdfReader("scripts/2025_Comp_Guide_v5.pdf")
print("PAGE 6 (Index 5):")
print(reader.pages[5].extract_text())

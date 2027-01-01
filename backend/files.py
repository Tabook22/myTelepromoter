import os
import re
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile

import markdown
from bs4 import BeautifulSoup
from docx import Document
from fastapi import HTTPException, Response, UploadFile
from fpdf import FPDF
from pypdf import PdfReader

from .content import blocks


async def extract(file:UploadFile):
    raw=await file.read(5_000_001)
    if len(raw)>5_000_000:raise HTTPException(413,"Maximum file size is 5 MB")
    path=Path(file.filename or ""); ext=path.suffix.lower()
    try:
        if ext==".pdf" and raw.startswith(b"%PDF"):
            pdf=PdfReader(BytesIO(raw))
            if len(pdf.pages)>150 or pdf.is_encrypted:raise ValueError()
            text="\n".join(p.extract_text() for p in pdf.pages)
        elif ext==".docx":
            with ZipFile(BytesIO(raw)) as z:
                if sum(i.file_size for i in z.infolist())>25_000_000 or "word/document.xml" not in z.namelist():raise ValueError()
            text="\n".join(p.text for p in Document(BytesIO(raw)).paragraphs)
        elif ext in [".txt",".md",".markdown",".html",".htm"]:
            text=raw.decode("utf-8-sig")
            if ext!=".txt":
                soup=BeautifulSoup(markdown.markdown(text) if ext.startswith(".m") else text,"html.parser")
                for tag in soup(["style","script","iframe","object","svg"]):tag.decompose()
                text=soup.get_text("\n",strip=True)
        else:raise ValueError()
        if not text.strip() or "\0" in text:raise ValueError()
    except Exception:raise HTTPException(422,"Cannot extract readable text. Use UTF-8 text, HTML, Markdown, DOCX or an unlocked text PDF.")
    if len(text)>500000:raise HTTPException(413,"Maximum 500,000 characters")
    return path.stem[:240],text.strip()

def export(s,fmt):
    text=s.plain_text
    if fmt=="txt":data=text.encode();mime="text/plain"
    elif fmt=="md":
        rows=[]
        for n,t in blocks(s.formatted_content):
            row="#"*int(n["attrs"].get("level",1))+" " if n["type"]=="heading" else ""
            for part in n.get("content",[]):
                span=part.get("text","\n")
                for m in part.get("marks",[]):
                    mark={"bold":"**","italic":"_","code":"\x60"}.get(m["type"],"")
                    span=mark+span+mark
                row+=span
            rows.append(row)
        data="\n\n".join(rows).encode();mime="text/markdown"
    elif fmt=="docx":
        out=BytesIO();doc=Document()
        for n,t in blocks(s.formatted_content):
            p=doc.add_heading("",level=int(n["attrs"].get("level",1))) if n["type"]=="heading" else doc.add_paragraph()
            if re.match(r"^\s*[\u0600-\u06ff]",t):p.alignment=2
            for part in n.get("content",[]):
                run=p.add_run(part.get("text","\n"))
                for m in part.get("marks",[]):
                    if m["type"] in ["bold","italic","underline"]:setattr(run,m["type"],True)
        doc.save(out);data=out.getvalue();mime="application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    elif fmt=="pdf":
        pdf=FPDF();pdf.add_page()
        font=os.getenv("PF_FONT","C:/Windows/Fonts/arial.ttf" if os.name=="nt" else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf")
        if not Path(font).exists():raise HTTPException(503,"Set PF_FONT to a Unicode TTF font")
        pdf.add_font("Studio",fname=font);pdf.set_font("Studio",size=14);pdf.set_text_shaping(True)
        for line in text.splitlines():
            pdf.multi_cell(0,8,line,new_x="LMARGIN",align="R" if re.match(r"^\s*[\u0600-\u06ff]",line) else "L")
        data=bytes(pdf.output());mime="application/pdf"
    else:raise HTTPException(422,"Unknown export format")
    return Response(data,media_type=mime,headers={"Content-Disposition":f'attachment; filename="script.{fmt}"'})

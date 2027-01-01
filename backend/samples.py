from .content import Draft, save
from .db import Folder


def seed(db,user):
    from pathlib import Path
    folders=[]
    for name,color in [("Podcast","#a58bff"),("Presentations","#48b9fa"),("Video scripts","#fba261")]:
        f=Folder(user_id=user.id,name=name,color=color)
        db.add(f);db.flush();folders.append(f.id)
    for path in reversed(sorted(Path(__file__).parent.joinpath("samples").glob("*.txt"))):
        title,lang,index,tag,text=path.read_text(encoding="utf-8").strip().split("\n",4)
        save(db,user,Draft(title=title,plain_text=text,language=lang,folder_id=folders[int(index)],tags=[tag],is_favourite=path.name[0] in "14"))

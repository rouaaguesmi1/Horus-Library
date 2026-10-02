import re
import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from ..db.database import get_db
from ..db.models import UserNote
from ..graph import get_graph_engine
from ..ontology.nodes import Node, NodeType
from ..ontology.epistemic import EpistemicStatus

router = APIRouter(prefix="/api/notes", tags=["Notes"])

class NoteCreate(BaseModel):
    title: str
    content: str
    is_ai_generated: bool = False
    tags: List[str] = []

class NoteUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    tags: Optional[List[str]] = None

def extract_wikilinks(text: str) -> List[str]:
    """Extract [[Entity Name]] wikilinks from Markdown content."""
    matches = re.findall(r"\[\[(.*?)\]\]", text)
    return [m.strip() for m in matches if m.strip()]

@router.get("")
async def list_notes(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(UserNote).order_by(UserNote.updated_at.desc()))
    notes = result.scalars().all()
    return {
        "notes": [
            {
                "id": n.id,
                "title": n.title,
                "content": n.content,
                "is_ai_generated": n.is_ai_generated,
                "linked_entities": n.linked_entities or [],
                "tags": n.tags or [],
                "created_at": n.created_at.isoformat() if n.created_at else None,
                "updated_at": n.updated_at.isoformat() if n.updated_at else None
            }
            for n in notes
        ]
    }

@router.get("/{note_id}")
async def get_note(note_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(UserNote).where(UserNote.id == note_id))
    note = result.scalar_one_or_none()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")

    # Find backlinks (other notes referencing this note's title)
    backlinks_query = await db.execute(
        select(UserNote).where(UserNote.content.ilike(f"%[[{note.title}]]%"))
    )
    backlink_notes = backlinks_query.scalars().all()

    return {
        "id": note.id,
        "title": note.title,
        "content": note.content,
        "is_ai_generated": note.is_ai_generated,
        "linked_entities": note.linked_entities or [],
        "tags": note.tags or [],
        "backlinks": [{"id": bn.id, "title": bn.title} for bn in backlink_notes if bn.id != note.id],
        "created_at": note.created_at.isoformat() if note.created_at else None,
        "updated_at": note.updated_at.isoformat() if note.updated_at else None
    }

@router.post("")
async def create_note(payload: NoteCreate, db: AsyncSession = Depends(get_db)):
    note_id = f"note_{uuid.uuid4().hex[:8]}"
    wikilinks = extract_wikilinks(payload.content)

    new_note = UserNote(
        id=note_id,
        user_id="default_user",
        title=payload.title,
        content=payload.content,
        is_ai_generated=payload.is_ai_generated,
        linked_entities=wikilinks,
        tags=payload.tags
    )
    db.add(new_note)
    await db.commit()

    # Also register a Note node in the graph so it connects to the knowledge graph
    engine = get_graph_engine()
    note_node = Node(
        id=f"node_{note_id}",
        type=NodeType.NOTE,
        name=payload.title,
        description=payload.content[:200],
        domain="Personal Research",
        epistemic_status=EpistemicStatus.USER_DEFINED,
        metadata={"note_id": note_id, "is_ai_generated": payload.is_ai_generated}
    )
    await engine.add_node(note_node)

    return {
        "status": "created",
        "note": {
            "id": new_note.id,
            "title": new_note.title,
            "content": new_note.content,
            "linked_entities": new_note.linked_entities,
            "tags": new_note.tags
        }
    }

@router.delete("/{note_id}")
async def delete_note(note_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(UserNote).where(UserNote.id == note_id))
    note = result.scalar_one_or_none()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")
    await db.delete(note)
    await db.commit()
    return {"status": "deleted", "note_id": note_id}

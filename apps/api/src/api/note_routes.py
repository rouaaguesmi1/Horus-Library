import re
import uuid
from datetime import datetime
from typing import List, Optional, Dict, Any

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_

from ..db.database import get_db
from ..db.models import UserNote
from ..graph import get_graph_engine
from ..graph.base import BaseGraphEngine
from ..ontology.nodes import Node, NodeType
from ..ontology.edges import EdgeType
from ..ontology.epistemic import EpistemicStatus
from ..ingestion.graph_writer import link_edge

router = APIRouter(prefix="/api/notes", tags=["Notes"])


class NoteCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=300)
    content: str = ""
    is_ai_generated: bool = False
    tags: List[str] = []


class NoteUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=300)
    content: Optional[str] = None
    tags: Optional[List[str]] = None


def extract_wikilinks(text: str) -> List[str]:
    """Extract unique [[Entity Name]] / [[Entity Name|alias]] targets from Markdown."""
    links = []
    for raw in re.findall(r"\[\[(.*?)\]\]", text or ""):
        target = raw.split("|", 1)[0].strip()
        if target and target not in links:
            links.append(target)
    return links


def note_node_id(note_id: str) -> str:
    return f"node_{note_id}"


async def _resolve_wikilinks(engine: BaseGraphEngine, links: List[str]) -> Dict[str, Optional[str]]:
    """Map each wikilink to a graph node ID (exact ID, then case-insensitive name)."""
    if not links:
        return {}
    by_name: Dict[str, str] = {}
    for node in await engine.list_nodes(limit=100000):
        if node.type != NodeType.NOTE:
            by_name.setdefault(node.name.strip().lower(), node.id)
    resolved: Dict[str, Optional[str]] = {}
    for link in links:
        if await engine.get_node(link):
            resolved[link] = link
        else:
            resolved[link] = by_name.get(link.strip().lower())
    return resolved


async def _sync_note_into_graph(note: UserNote) -> Dict[str, Optional[str]]:
    """Mirror a note as a Note node with MENTIONS edges to every entity it wikilinks."""
    engine = get_graph_engine()
    node_id = note_node_id(note.id)
    links = extract_wikilinks(note.content)
    resolved = await _resolve_wikilinks(engine, links)

    async with engine.batch():
        existing = await engine.get_node(node_id)
        await engine.add_node(Node(
            id=node_id,
            type=NodeType.NOTE,
            name=note.title,
            description=(note.content or "")[:300],
            domain="Personal Research",
            subfields=list(note.tags or []),
            epistemic_status=EpistemicStatus.USER_DEFINED,
            metadata={"note_id": note.id, "is_ai_generated": note.is_ai_generated},
            created_at=existing.created_at if existing else datetime.utcnow(),
        ))

        # Replace this note's outgoing MENTIONS edges with the current set
        targets = {t for t in resolved.values() if t}
        for edge in await engine.list_edges(source_id=node_id, relation_type=EdgeType.MENTIONS, limit=None):
            if edge.target not in targets:
                await engine.delete_edge(edge.id)
        for target in targets:
            await link_edge(
                engine, node_id, target, EdgeType.MENTIONS,
                f"Linked from the research note '{note.title}'.",
                confidence=1.0, status=EpistemicStatus.USER_DEFINED,
            )
    return resolved


def _serialize(note: UserNote, resolved: Optional[Dict[str, Optional[str]]] = None) -> Dict[str, Any]:
    return {
        "id": note.id,
        "title": note.title,
        "content": note.content,
        "is_ai_generated": note.is_ai_generated,
        "linked_entities": note.linked_entities or [],
        "resolved_links": resolved if resolved is not None else None,
        "tags": note.tags or [],
        "created_at": note.created_at.isoformat() if note.created_at else None,
        "updated_at": note.updated_at.isoformat() if note.updated_at else None
    }


async def _get_or_404(db: AsyncSession, note_id: str) -> UserNote:
    result = await db.execute(select(UserNote).where(UserNote.id == note_id))
    note = result.scalar_one_or_none()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")
    return note


@router.get("")
async def list_notes(
    q: Optional[str] = Query(default=None, description="Full-text filter over title and content"),
    tag: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
):
    stmt = select(UserNote).order_by(UserNote.updated_at.desc())
    if q:
        like = f"%{q}%"
        stmt = stmt.where(or_(UserNote.title.ilike(like), UserNote.content.ilike(like)))
    notes = (await db.execute(stmt)).scalars().all()
    if tag:
        notes = [n for n in notes if tag in (n.tags or [])]
    return {"notes": [_serialize(n) for n in notes]}


@router.get("/{note_id}")
async def get_note(note_id: str, db: AsyncSession = Depends(get_db)):
    note = await _get_or_404(db, note_id)

    # Backlinks: other notes that wikilink this note's title
    backlinks_query = await db.execute(
        select(UserNote).where(UserNote.content.ilike(f"%[[{note.title}%"))
    )
    backlinks = [
        {"id": bn.id, "title": bn.title}
        for bn in backlinks_query.scalars().all()
        if bn.id != note.id and note.title.lower() in [l.lower() for l in extract_wikilinks(bn.content)]
    ]

    resolved = await _resolve_wikilinks(get_graph_engine(), extract_wikilinks(note.content))
    data = _serialize(note, resolved)
    data["backlinks"] = backlinks
    return data


@router.post("")
async def create_note(payload: NoteCreate, db: AsyncSession = Depends(get_db)):
    note = UserNote(
        id=f"note_{uuid.uuid4().hex[:12]}",
        user_id="default_user",
        title=payload.title.strip(),
        content=payload.content,
        is_ai_generated=payload.is_ai_generated,
        linked_entities=extract_wikilinks(payload.content),
        tags=payload.tags
    )
    db.add(note)
    await db.commit()
    resolved = await _sync_note_into_graph(note)
    return {"status": "created", "note": _serialize(note, resolved)}


@router.put("/{note_id}")
async def update_note(note_id: str, payload: NoteUpdate, db: AsyncSession = Depends(get_db)):
    note = await _get_or_404(db, note_id)
    if payload.title is not None:
        note.title = payload.title.strip()
    if payload.content is not None:
        note.content = payload.content
        note.linked_entities = extract_wikilinks(payload.content)
    if payload.tags is not None:
        note.tags = payload.tags
    note.updated_at = datetime.utcnow()
    await db.commit()
    resolved = await _sync_note_into_graph(note)
    return {"status": "updated", "note": _serialize(note, resolved)}


@router.delete("/{note_id}")
async def delete_note(note_id: str, db: AsyncSession = Depends(get_db)):
    note = await _get_or_404(db, note_id)
    await db.delete(note)
    await db.commit()
    await get_graph_engine().delete_node(note_node_id(note_id))
    return {"status": "deleted", "note_id": note_id}

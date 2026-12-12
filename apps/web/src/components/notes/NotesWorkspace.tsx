import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Feather, Trash2, Save, Search } from 'lucide-react';
import { UserNote } from '../../lib/types';
import { api, errorMessage } from '../../lib/api';
import { ManuscriptText } from '../brand/ManuscriptText';
import { GoldDivider, ThothSeal } from '../brand/primitives';

interface NotesWorkspaceProps {
  initialNodeTitle?: string;
  onInitialTitleConsumed?: () => void;
  onNotesChanged?: () => void;
  onNavigateToNodeTitle?: (title: string) => void | Promise<void>;
}

type View = 'inscribe' | 'both' | 'read';

const wikilinkTargets = (text: string) =>
  Array.from(new Set(Array.from(text.matchAll(/\[\[(.*?)\]\]/g)).map(m => m[1].split('|')[0].trim()).filter(Boolean)));

const excerpt = (content: string) => content.replace(/^#+ .*\n*/, '').replace(/\[\[(.*?)(\|.*?)?\]\]/g, '$1').replace(/[#*`]/g, '').trim().slice(0, 110);

export const NotesWorkspace: React.FC<NotesWorkspaceProps> = ({
  initialNodeTitle,
  onInitialTitleConsumed,
  onNotesChanged,
  onNavigateToNodeTitle
}) => {
  const [notes, setNotes] = useState<UserNote[]>([]);
  const [selectedNote, setSelectedNote] = useState<UserNote | null>(null);
  const [editTitle, setEditTitle] = useState<string>('');
  const [editContent, setEditContent] = useState<string>('');
  const [editTags, setEditTags] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);
  const [filter, setFilter] = useState<string>('');
  const [notesLoaded, setNotesLoaded] = useState<boolean>(false);
  const [view, setView] = useState<View>('both');
  const selectedRef = useRef<UserNote | null>(null);
  selectedRef.current = selectedNote;

  const dirty = selectedNote
    ? editTitle !== selectedNote.title || editContent !== selectedNote.content || editTags !== (selectedNote.tags || []).join(', ')
    : editContent.trim().length > 0;

  const loadNotes = async (): Promise<UserNote[]> => {
    try {
      const res = await api.getNotes();
      const list = res.notes || [];
      setNotes(list);
      return list;
    } catch (e) {
      setStatus({ text: errorMessage(e), error: true });
      return [];
    } finally {
      setNotesLoaded(true);
    }
  };

  const handleSelectNote = async (note: { id: string }) => {
    try {
      const detailed = await api.getNote(note.id);
      setSelectedNote(detailed);
      setEditTitle(detailed.title);
      setEditContent(detailed.content);
      setEditTags((detailed.tags || []).join(', '));
      setStatus(null);
    } catch (e) {
      setStatus({ text: errorMessage(e), error: true });
    }
  };

  useEffect(() => {
    loadNotes().then(list => {
      if (!initialNodeTitle && list.length > 0 && !selectedRef.current) handleSelectNote(list[0]);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Opening notes for a graph entity: reuse its note if one exists, otherwise start a draft linked to it
  useEffect(() => {
    if (!initialNodeTitle || !notesLoaded) return;
    const existing = notes.find(n => n.title.toLowerCase() === initialNodeTitle.toLowerCase());
    if (existing) {
      handleSelectNote(existing);
    } else {
      setSelectedNote(null);
      setEditTitle(initialNodeTitle);
      setEditContent(`# ${initialNodeTitle}\n\nAbout [[${initialNodeTitle}]].\n\n## Key ideas\n\n## Where it came from\n\n## Open questions\n`);
      setEditTags('');
      setStatus({ text: 'New draft: not saved yet.' });
      setView('both');
    }
    onInitialTitleConsumed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialNodeTitle, notesLoaded]);

  const handleCreateNew = () => {
    setSelectedNote(null);
    setEditTitle('Untitled note');
    setEditContent('# Untitled note\n\nLink entities in the graph with [[Entity Name]].\n');
    setEditTags('');
    setStatus({ text: 'New draft: not saved yet.' });
    if (view === 'read') setView('both');
  };

  const handleSave = async () => {
    if (!editTitle.trim()) {
      setStatus({ text: 'A note needs a title.', error: true });
      return;
    }
    setSaving(true);
    try {
      const tagsArray = editTags.split(',').map(t => t.trim()).filter(Boolean);
      const res = selectedNote
        ? await api.updateNote(selectedNote.id, { title: editTitle.trim(), content: editContent, tags: tagsArray })
        : await api.createNote(editTitle.trim(), editContent, tagsArray);
      await loadNotes();
      await handleSelectNote(res.note);
      const unresolved = Object.entries(res.note.resolved_links || {}).filter(([, id]) => !id).length;
      setStatus({
        text: unresolved
          ? `Saved. ${unresolved} link${unresolved === 1 ? '' : 's'} did not match an entity in the graph.`
          : 'Saved and linked into the graph.'
      });
      onNotesChanged?.();
    } catch (e) {
      setStatus({ text: errorMessage(e), error: true });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (noteId: string) => {
    if (!confirm('Delete this note? Its links in the graph are removed too.')) return;
    try {
      await api.deleteNote(noteId);
      setSelectedNote(null);
      setEditTitle('');
      setEditContent('');
      setEditTags('');
      const list = await loadNotes();
      if (list.length > 0) handleSelectNote(list[0]);
      setStatus({ text: 'Note deleted.' });
      onNotesChanged?.();
    } catch (e) {
      setStatus({ text: errorMessage(e), error: true });
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (!saving) handleSave();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const visibleNotes = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(n =>
      n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q) || (n.tags || []).some(t => t.toLowerCase().includes(q))
    );
  }, [notes, filter]);

  // Resolution is known for saved content only; edits since then show as pending
  const resolved = (!dirty && selectedNote?.resolved_links) || null;
  const currentLinks = wikilinkTargets(editContent);
  const tags = editTags.split(',').map(t => t.trim()).filter(Boolean);
  const isThoth = !!selectedNote?.is_ai_generated;

  const renderLink = (target: string, label: string, key: string) => {
    const isUnresolved = resolved !== null && resolved[target] == null;
    return (
      <button
        key={key}
        type="button"
        title={isUnresolved ? 'No entity with this name in the graph' : `Open ${target} in the cosmos`}
        onClick={() => onNavigateToNodeTitle?.(target)}
        className={`text-gold-divine underline underline-offset-4 hover:text-gold-light ${isUnresolved ? 'decoration-dashed decoration-epistemic-speculation/70 opacity-70' : 'decoration-gold-bronze'}`}
      >
        {label}
      </button>
    );
  };

  /* The References zone: outgoing links, backlinks and tags. Shown as a column on wide screens, below the manuscript otherwise. */
  const references = (
    <div className="space-y-7">
      <section>
        <h3 className="chamber-eyebrow mb-2">Links into the cosmos</h3>
        {currentLinks.length === 0 ? (
          <p className="editorial italic text-ink-faint text-[15px]">Write [[Entity Name]] to bind this note to the graph.</p>
        ) : (
          <ul className="space-y-1">
            {currentLinks.map(link => {
              const state = resolved ? (resolved[link] ? 'linked' : 'not found') : 'save to link';
              return (
                <li key={link}>
                  <button onClick={() => onNavigateToNodeTitle?.(link)} className="w-full flex items-baseline justify-between gap-2 text-left group">
                    <span className="editorial text-[15px] text-ink-soft group-hover:text-gold-divine truncate">{link}</span>
                    <span className={`telemetry flex-shrink-0 ${state === 'linked' ? 'text-gold-divine' : state === 'not found' ? 'text-epistemic-speculation' : 'text-ink-faint'}`}>{state}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <h3 className="chamber-eyebrow mb-2">Cited by other notes</h3>
        {selectedNote?.backlinks && selectedNote.backlinks.length > 0 ? (
          <ul className="space-y-1.5">
            {selectedNote.backlinks.map(bn => (
              <li key={bn.id} className="inscription">
                <button onClick={() => handleSelectNote(bn)} className="editorial text-[15px] text-ink-soft hover:text-gold-divine text-left">{bn.title}</button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="editorial italic text-ink-faint text-[15px]">No other note links here yet.</p>
        )}
      </section>

      <section>
        <label htmlFor="note-tags" className="chamber-eyebrow mb-2 block">Tags</label>
        <input
          id="note-tags"
          type="text"
          value={editTags}
          onChange={(e) => setEditTags(e.target.value)}
          placeholder="separated by commas"
          className="field-rite w-full text-sm"
        />
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {tags.map(tag => <span key={tag} className="badge-verified px-2 py-[1px] text-[10px]">{tag}</span>)}
          </div>
        )}
      </section>
    </div>
  );

  return (
    <div className="w-full h-full flex overflow-hidden select-text text-ink">
      {/* ── Archive ── */}
      <aside className="w-60 lg:w-72 h-full flex-shrink-0 flex flex-col surface-deep border-r border-temple-line" aria-label="Archive of notes">
        <div className="px-4 pt-5 pb-3">
          <div className="chamber-eyebrow">Chamber V · Notes</div>
          <div className="flex items-center justify-between mt-1">
            <h2 className="chamber-title !text-lg">The Archive</h2>
            <button onClick={handleCreateNew} title="Begin a new note" aria-label="Begin a new note" className="btn-seal btn-seal--sm">
              <Feather className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="relative mt-3">
            <Search className="w-3.5 h-3.5 absolute left-0 top-1/2 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
            <input
              value={filter}
              onChange={e => setFilter(e.target.value)}
              placeholder="Search notes or tags…"
              aria-label="Search notes or tags"
              className="field-rite w-full !pl-5 text-sm"
            />
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-2 pb-4 select-none">
          {notesLoaded && visibleNotes.length === 0 && (
            <p className="editorial italic text-ink-faint text-center px-3 py-6">
              {notes.length === 0 ? 'The archive is empty. Take up the feather to begin.' : 'No note matches.'}
            </p>
          )}
          <ul>
            {visibleNotes.map(note => {
              const isSelected = selectedNote?.id === note.id;
              return (
                <li key={note.id}>
                  <button
                    onClick={() => handleSelectNote(note)}
                    aria-current={isSelected ? 'true' : undefined}
                    className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors duration-300 relative ${isSelected ? 'bg-[rgba(230,201,121,0.06)]' : 'hover:bg-[rgba(230,201,121,0.03)]'}`}
                  >
                    {isSelected && <span className="absolute left-0 top-3 bottom-3 w-px bg-gradient-to-b from-transparent via-gold-divine to-transparent" aria-hidden="true" />}
                    <span className="flex items-center justify-between gap-2">
                      <span className={`editorial text-base leading-tight truncate ${isSelected ? 'text-gold-light' : 'text-ink'}`}>{note.title}</span>
                      {note.is_ai_generated && (
                        <span className="telemetry text-knowledge-lavender flex-shrink-0" title="Written by Thoth, the research agent">by Thoth</span>
                      )}
                    </span>
                    <span className="block text-xs text-ink-faint line-clamp-2 mt-0.5">{excerpt(note.content)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>

      {/* ── Manuscript ── */}
      <div className="flex-1 min-w-0 h-full flex flex-col">
        <header className="px-6 pt-5 pb-3 border-b border-temple-line surface-deep">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex-1 min-w-[220px]">
              <div className="chamber-eyebrow">The Manuscript</div>
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                placeholder="Title of the note"
                aria-label="Note title"
                className="w-full bg-transparent editorial text-2xl md:text-3xl text-gold-light focus:outline-none border-b border-transparent focus:border-temple-lineStrong mt-0.5"
              />
            </div>
            <div className="flex items-center gap-2 pt-3">
              <div className="flex rounded-full border border-temple-line p-0.5" role="tablist" aria-label="Manuscript view">
                {(['inscribe', 'both', 'read'] as View[]).map(v => (
                  <button
                    key={v}
                    role="tab"
                    aria-selected={view === v}
                    onClick={() => setView(v)}
                    className={`px-3 py-1 rounded-full text-[10px] uppercase tracking-[0.14em] transition-colors ${view === v ? 'bg-[rgba(230,201,121,0.1)] text-gold-divine' : 'text-ink-faint hover:text-ink-soft'}`}
                  >
                    {v === 'inscribe' ? 'Write' : v === 'both' ? 'Both' : 'Read'}
                  </button>
                ))}
              </div>
              {selectedNote && (
                <button onClick={() => handleDelete(selectedNote.id)} title="Delete note" aria-label="Delete note" className="btn-seal btn-seal--sm hover:!text-epistemic-speculation">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button onClick={handleSave} disabled={saving} title="Save (Ctrl+S)" className="btn-rite btn-rite--gold btn-rite--sm">
                <Save className="w-3 h-3" />
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
          <div className="telemetry mt-1 min-h-[1rem]" role="status">
            {status ? (
              <span className={status.error ? 'text-epistemic-speculation' : 'text-ink-faint'}>{status.text}</span>
            ) : dirty ? <span className="text-epistemic-hypothesis">unsaved changes</span> : null}
          </div>
          {isThoth && (
            <div className="mt-2 flex items-center gap-2 text-sm text-knowledge-lavender">
              <ThothSeal size={22} />
              <span className="editorial italic">Written by Thoth. Machine-composed from the graph: check its claims before citing them.</span>
            </div>
          )}
        </header>

        <div className="flex-1 min-h-0 flex overflow-hidden">
          {view !== 'read' && (
            <div className={`${view === 'both' ? 'w-1/2 border-r border-temple-line' : 'flex-1'} min-w-0 flex flex-col px-6 py-5`}>
              <label htmlFor="note-body" className="sr-only">Note text in Markdown</label>
              <textarea
                id="note-body"
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                placeholder="Write in Markdown. Bind ideas to the graph with [[Entity Name]]…"
                spellCheck
                className="flex-1 w-full bg-transparent font-mono text-[13px] leading-[1.8] text-ink-soft focus:outline-none resize-none caret-[#E6C979]"
              />
            </div>
          )}

          {view !== 'inscribe' && (
            <div className={`${view === 'both' ? 'w-1/2' : 'flex-1'} min-w-0 overflow-y-auto px-6 md:px-10 py-6`}>
              <article className="max-w-2xl mx-auto">
                {editContent.trim()
                  ? <ManuscriptText text={editContent} renderLink={renderLink} />
                  : <p className="editorial italic text-ink-faint">The page is blank.</p>}
                <GoldDivider glyph="𓏞" className="mt-10 font-glyph" />
              </article>
              <div className="xl:hidden max-w-2xl mx-auto mt-8">{references}</div>
            </div>
          )}

          {view === 'inscribe' && (
            <div className="xl:hidden w-64 flex-shrink-0 overflow-y-auto px-5 py-5 border-l border-temple-line hidden md:block">{references}</div>
          )}
        </div>
      </div>

      {/* ── References ── */}
      <aside className="hidden xl:block w-72 h-full flex-shrink-0 overflow-y-auto px-5 py-6 surface-deep border-l border-temple-line" aria-label="References">
        <div className="chamber-eyebrow mb-4">References</div>
        {references}
      </aside>
    </div>
  );
};

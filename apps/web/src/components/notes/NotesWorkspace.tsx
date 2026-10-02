import React, { useState, useEffect } from 'react';
import { BookOpen, Plus, Trash2, Link as LinkIcon, Sparkles, Tag, Save } from 'lucide-react';
import { UserNote } from '../../lib/types';
import { api } from '../../lib/api';

interface NotesWorkspaceProps {
  initialNodeTitle?: string;
  onNavigateToNodeTitle?: (title: string) => void;
}

export const NotesWorkspace: React.FC<NotesWorkspaceProps> = ({
  initialNodeTitle,
  onNavigateToNodeTitle
}) => {
  const [notes, setNotes] = useState<UserNote[]>([]);
  const [selectedNote, setSelectedNote] = useState<UserNote | null>(null);
  const [editTitle, setEditTitle] = useState<string>('');
  const [editContent, setEditContent] = useState<string>('');
  const [editTags, setEditTags] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);

  const loadNotes = async () => {
    try {
      const res = await api.getNotes();
      setNotes(res.notes || []);
      if (res.notes?.length > 0 && !selectedNote) {
        handleSelectNote(res.notes[0]);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadNotes();
  }, []);

  // If initialNodeTitle is provided, auto-create or open note
  useEffect(() => {
    if (initialNodeTitle) {
      const existing = notes.find(n => n.title.toLowerCase() === initialNodeTitle.toLowerCase());
      if (existing) {
        handleSelectNote(existing);
      } else {
        // Create template
        setEditTitle(initialNodeTitle);
        setEditContent(`# ${initialNodeTitle}\n\nType: Concept / Paper\n\n## Historical Origins\n...\n\n## Mathematical Foundations\n...\n\n## Connections\nConnects to [[Attention]], [[Information Theory]].\n\n## My Notes\n`);
        setSelectedNote(null);
      }
    }
  }, [initialNodeTitle, notes]);

  const handleSelectNote = async (note: UserNote) => {
    try {
      const detailed = await api.getNote(note.id);
      setSelectedNote(detailed);
      setEditTitle(detailed.title);
      setEditContent(detailed.content);
      setEditTags((detailed.tags || []).join(', '));
    } catch (e) {
      console.error(e);
    }
  };

  const handleCreateNew = () => {
    setSelectedNote(null);
    setEditTitle('Untitled Research Synthesis');
    setEditContent('# Untitled Research Synthesis\n\nWrite research notes with [[Bidirectional Wikilinks]]...\n');
    setEditTags('notes, synthesis');
  };

  const handleSave = async () => {
    if (!editTitle.trim()) return;
    setSaving(true);
    try {
      const tagsArray = editTags.split(',').map(t => t.trim()).filter(Boolean);
      await api.createNote(editTitle, editContent, tagsArray);
      await loadNotes();
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (noteId: string) => {
    if (!confirm('Are you sure you want to delete this research note?')) return;
    try {
      await api.deleteNote(noteId);
      setSelectedNote(null);
      await loadNotes();
    } catch (e) {
      console.error(e);
    }
  };

  // Render clickable [[wikilinks]] with gold styling
  const renderContentWithLinks = (text: string) => {
    const parts = text.split(/(\[\[.*?\]\])/g);
    return parts.map((part, i) => {
      if (part.startsWith('[[') && part.endsWith(']]')) {
        const linkText = part.slice(2, -2).trim();
        return (
          <span
            key={i}
            onClick={() => onNavigateToNodeTitle && onNavigateToNodeTitle(linkText)}
            style={{
              color: '#D4AF37',
              background: 'rgba(212,175,55,0.1)',
              borderBottom: '1px solid rgba(212,175,55,0.5)',
              cursor: 'pointer',
              padding: '0 4px 1px',
              borderRadius: '2px',
              fontWeight: 600,
              transition: 'all 200ms ease',
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLElement).style.background = 'rgba(212,175,55,0.2)';
              (e.currentTarget as HTMLElement).style.color = '#F0C040';
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLElement).style.background = 'rgba(212,175,55,0.1)';
              (e.currentTarget as HTMLElement).style.color = '#D4AF37';
            }}
          >
            ⟦{linkText}⟧
          </span>
        );
      }
      return part;
    });
  };

  return (
    <div
      className="w-full h-full flex overflow-hidden select-text"
      style={{ background: '#0a0806', color: '#E8D5A3' }}
    >
      {/* Sidebar: Notes List */}
      <div
        className="w-72 h-full flex flex-col"
        style={{ background: '#0d0a14', borderRight: '1px solid rgba(212,175,55,0.15)' }}
      >
        {/* Sidebar Header */}
        <div
          className="p-3 flex items-center justify-between"
          style={{ borderBottom: '1px solid rgba(212,175,55,0.15)' }}
        >
          <div className="flex items-center space-x-2">
            <BookOpen className="w-4 h-4" style={{ color: '#D4AF37' }} />
            <span
              className="text-xs font-bold uppercase tracking-widest"
              style={{ color: '#D4AF37', letterSpacing: '0.12em' }}
            >
              ✦ Research Scrolls
            </span>
          </div>
          <button
            onClick={handleCreateNew}
            title="Create Note"
            className="p-1.5 rounded transition-all duration-200"
            style={{
              background: 'rgba(212,175,55,0.08)',
              border: '1px solid rgba(212,175,55,0.3)',
              color: '#D4AF37',
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLElement).style.background = 'rgba(212,175,55,0.18)';
              (e.currentTarget as HTMLElement).style.boxShadow = '0 0 8px rgba(212,175,55,0.25)';
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLElement).style.background = 'rgba(212,175,55,0.08)';
              (e.currentTarget as HTMLElement).style.boxShadow = 'none';
            }}
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Notes List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1 select-none">
          {notes.map(note => {
            const isSelected = selectedNote?.id === note.id;
            return (
              <div
                key={note.id}
                onClick={() => handleSelectNote(note)}
                className="p-2.5 rounded text-xs cursor-pointer transition-all duration-200 space-y-1"
                style={{
                  background: isSelected ? 'rgba(212,175,55,0.08)' : 'transparent',
                  borderLeft: isSelected ? '2px solid #D4AF37' : '2px solid transparent',
                  color: isSelected ? '#F5E6C8' : '#9d8060',
                  paddingLeft: isSelected ? '10px' : '10px',
                }}
                onMouseEnter={e => {
                  if (!isSelected) {
                    (e.currentTarget as HTMLElement).style.background = 'rgba(212,175,55,0.04)';
                    (e.currentTarget as HTMLElement).style.borderLeft = '2px solid rgba(212,175,55,0.4)';
                    (e.currentTarget as HTMLElement).style.color = '#E8D5A3';
                  }
                }}
                onMouseLeave={e => {
                  if (!isSelected) {
                    (e.currentTarget as HTMLElement).style.background = 'transparent';
                    (e.currentTarget as HTMLElement).style.borderLeft = '2px solid transparent';
                    (e.currentTarget as HTMLElement).style.color = '#9d8060';
                  }
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold truncate" style={{ color: isSelected ? '#F0C040' : '#DCC580' }}>
                    {note.title}
                  </span>
                  {note.is_ai_generated && (
                    <span
                      className="text-[10px] font-mono px-1 rounded"
                      style={{
                        color: '#a78bfa',
                        background: 'rgba(109,40,217,0.2)',
                        border: '1px solid rgba(109,40,217,0.4)',
                      }}
                    >
                      ⊕ AI
                    </span>
                  )}
                </div>
                <p className="text-[11px] line-clamp-1" style={{ color: '#7a6040' }}>
                  {note.content.replace(/^#+ .*/, '')}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Editor & Preview Area */}
      <div className="flex-1 flex flex-col h-full" style={{ background: '#0a0806' }}>
        {/* Editor Toolbar */}
        <div
          className="h-12 px-4 flex items-center justify-between"
          style={{
            background: '#0d0a14',
            borderBottom: '1px solid rgba(212,175,55,0.15)',
          }}
        >
          <input
            type="text"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            placeholder="Note Title..."
            className="bg-transparent text-sm font-bold focus:outline-none w-1/2"
            style={{
              color: '#E8D5A3',
              borderBottom: '1px solid rgba(212,175,55,0.25)',
              paddingBottom: '2px',
            }}
          />

          <div className="flex items-center space-x-2">
            {selectedNote && (
              <button
                onClick={() => handleDelete(selectedNote.id)}
                className="p-1.5 rounded transition-all duration-200"
                title="Delete Note"
                style={{ color: '#7a6040' }}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLElement).style.color = '#f87171';
                  (e.currentTarget as HTMLElement).style.background = 'rgba(239,68,68,0.1)';
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLElement).style.color = '#7a6040';
                  (e.currentTarget as HTMLElement).style.background = 'transparent';
                }}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}

            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wider transition-all duration-200"
              style={{
                background: saving ? 'rgba(212,175,55,0.05)' : 'rgba(212,175,55,0.1)',
                border: '1px solid rgba(212,175,55,0.4)',
                color: saving ? '#7a6040' : '#D4AF37',
                boxShadow: saving ? 'none' : '0 0 10px rgba(212,175,55,0.12)',
                letterSpacing: '0.08em',
              }}
              onMouseEnter={e => {
                if (!saving) {
                  (e.currentTarget as HTMLElement).style.background = 'rgba(212,175,55,0.18)';
                  (e.currentTarget as HTMLElement).style.boxShadow = '0 0 16px rgba(212,175,55,0.25)';
                }
              }}
              onMouseLeave={e => {
                if (!saving) {
                  (e.currentTarget as HTMLElement).style.background = 'rgba(212,175,55,0.1)';
                  (e.currentTarget as HTMLElement).style.boxShadow = '0 0 10px rgba(212,175,55,0.12)';
                }
              }}
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Inscribing...' : 'Inscribe'}</span>
            </button>
          </div>
        </div>

        {/* Note Body Split: Editor & Live Preview */}
        <div className="flex-1 flex overflow-hidden">
          {/* Markdown Textarea */}
          <div
            className="flex-1 p-4 flex flex-col"
            style={{ borderRight: '1px solid rgba(212,175,55,0.12)' }}
          >
            <div
              className="text-[10px] font-mono uppercase mb-2 tracking-widest"
              style={{ color: '#7a6040', letterSpacing: '0.15em' }}
            >
              ⌖ Manuscript Source
            </div>
            <textarea
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              placeholder="Write your research notes in Markdown. Use [[Wikilinks]] to link to papers or concepts..."
              className="flex-1 w-full bg-transparent text-xs font-mono focus:outline-none resize-none leading-relaxed"
              style={{
                color: '#DCC580',
                caretColor: '#D4AF37',
              }}
            />
            {/* Tags Footer */}
            <div
              className="mt-2 pt-2 flex items-center space-x-2 text-xs"
              style={{ borderTop: '1px solid rgba(212,175,55,0.12)' }}
            >
              <Tag className="w-3.5 h-3.5" style={{ color: '#7a6040' }} />
              <input
                type="text"
                value={editTags}
                onChange={(e) => setEditTags(e.target.value)}
                placeholder="seals, separated by commas..."
                className="bg-transparent focus:outline-none flex-1 text-xs"
                style={{ color: '#9d8060' }}
              />
              {/* Rendered tag pills */}
              <div className="flex flex-wrap gap-1">
                {editTags.split(',').map(t => t.trim()).filter(Boolean).map(tag => (
                  <span
                    key={tag}
                    className="px-1.5 py-0.5 rounded text-[10px] font-mono"
                    style={{
                      background: 'rgba(212,175,55,0.1)',
                      color: '#D4AF37',
                      border: '1px solid rgba(212,175,55,0.25)',
                    }}
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Live Render & Backlinks Panel */}
          <div
            className="w-80 p-4 overflow-y-auto flex flex-col space-y-4"
            style={{ background: 'rgba(13,10,20,0.6)' }}
          >
            {/* Live Rendered View */}
            <div>
              <div
                className="text-[10px] font-mono uppercase mb-2 tracking-widest"
                style={{ color: '#7a6040', letterSpacing: '0.15em' }}
              >
                𓂀 Rendered Vision
              </div>
              <div
                className="text-xs leading-relaxed space-y-2 whitespace-pre-wrap"
                style={{ color: '#DCC580' }}
              >
                {renderContentWithLinks(editContent)}
              </div>
            </div>

            {/* Backlinks */}
            {selectedNote?.backlinks && selectedNote.backlinks.length > 0 && (
              <div
                className="pt-4 space-y-2"
                style={{ borderTop: '1px solid rgba(212,175,55,0.15)' }}
              >
                <div
                  className="flex items-center space-x-1.5 text-xs font-bold uppercase tracking-widest"
                  style={{ color: '#D4AF37', letterSpacing: '0.12em' }}
                >
                  <LinkIcon className="w-3.5 h-3.5" />
                  <span>⟁ Bidirectional Links</span>
                </div>
                <div className="space-y-1.5">
                  {selectedNote.backlinks.map(bn => (
                    <div
                      key={bn.id}
                      onClick={() => handleSelectNote(bn as any)}
                      className="p-2 rounded text-xs cursor-pointer transition-all duration-200"
                      style={{
                        background: 'rgba(212,175,55,0.04)',
                        border: '1px solid rgba(212,175,55,0.2)',
                        color: '#DCC580',
                      }}
                      onMouseEnter={e => {
                        (e.currentTarget as HTMLElement).style.background = 'rgba(212,175,55,0.1)';
                        (e.currentTarget as HTMLElement).style.borderColor = 'rgba(212,175,55,0.4)';
                        (e.currentTarget as HTMLElement).style.color = '#F0C040';
                      }}
                      onMouseLeave={e => {
                        (e.currentTarget as HTMLElement).style.background = 'rgba(212,175,55,0.04)';
                        (e.currentTarget as HTMLElement).style.borderColor = 'rgba(212,175,55,0.2)';
                        (e.currentTarget as HTMLElement).style.color = '#DCC580';
                      }}
                    >
                      ◈ {bn.title}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

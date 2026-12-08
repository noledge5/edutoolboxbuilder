// „Verschieben …“ of a lesson: into which module of the class, and after which lesson. Without a pointer, and for a
// place in another module, where dragging does not reach. For a lesson in the Materialpool it is „Einsetzen …“.
import { useState } from 'react';
import { ArchiveRestore, ArrowUpDown } from 'lucide-react';
import { Icon } from '../icons';
import { useDialog } from '../ui/useDialog';
import { lessonsOf, modulesOf } from './model';
import type { Lesson, Library, Module } from './types';

interface MoveLessonDialogProps {
  lib: Library;
  /** The module the lesson is in now (or in whose Materialpool it lies). */
  module: Module;
  lesson: Lesson;
  /** `at`: place in the target module, 0 = first (counted without the lesson itself). */
  onMove(target: Module, at: number): void;
  onClose(): void;
}

export function MoveLessonDialog({ lib, module, lesson, onMove, onClose }: MoveLessonDialogProps) {
  useDialog(() => onClose());
  const modules = modulesOf(lib, module.subject, module.grade);
  const [targetId, setTargetId] = useState(module.id);
  const target = modules.find((x) => x.id === targetId) ?? module;
  const others = lessonsOf(lib, target.id).filter((x) => x.id !== lesson.id);
  const out = !!lesson.takenOut;
  const own = lessonsOf(lib, module.id);
  const here = out ? Math.max(0, Math.min(lesson.number - 1, own.length)) : own.findIndex((x) => x.id === lesson.id);
  // In its own module it starts where it is (from the Materialpool: where it was); in another one at the end.
  const [at, setAt] = useState(here);
  const pickModule = (id: string) => {
    setTargetId(id);
    setAt(id === module.id ? here : lessonsOf(lib, id).length);
  };
  const same = !out && target.id === module.id && at === here;
  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="move-lesson-h" onClick={(e) => e.stopPropagation()}>
        <div id="move-lesson-h" className="dialog-title">
          {out ? `„${lesson.title}“ einsetzen` : `Stunde ${lesson.number} verschieben`}
        </div>
        <p className="dialog-body">
          {out ? 'Die Stunde kommt aus dem Materialpool' : `„${lesson.title}“ kommt`} an die gewählte Stelle; die Stunden werden neu nummeriert. In einem anderen Modul behält sie nur die Kompetenzen, die es dort auch gibt.
        </p>
        <div className="field">
          <label htmlFor="move-lesson-module">Modul</label>
          <select id="move-lesson-module" className="input" value={target.id} onChange={(e) => pickModule(e.target.value)}>
            {modules.map((x) => (
              <option key={x.id} value={x.id}>
                M{x.number} · {x.title}
                {x.id === module.id ? ' (dieses Modul)' : ''}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="move-lesson-at">Stelle</label>
          <select id="move-lesson-at" className="input" value={at} onChange={(e) => setAt(Number(e.target.value))}>
            <option value={0}>Als erste Stunde</option>
            {others.map((x, i) => (
              <option key={x.id} value={i + 1}>
                Nach Stunde {x.number} „{x.title}“
              </option>
            ))}
          </select>
        </div>
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary ui-btn" onClick={onClose}>
            Abbrechen
          </button>
          <button type="button" className="btn btn-primary ui-btn" disabled={same} onClick={() => onMove(target, at)}>
            <Icon icon={out ? ArchiveRestore : ArrowUpDown} />
            {out ? 'Einsetzen' : 'Verschieben'}
          </button>
        </div>
      </div>
    </div>
  );
}

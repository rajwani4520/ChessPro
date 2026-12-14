import { useMemo, useState } from 'react';
import { BookOpen, Check } from 'lucide-react';
import { LESSONS, type Lesson } from '../core/lessonsData';
import { Board } from '../components/Board';
import { Badge, Card } from '../components/UI';

export default function Lessons() {
  const [selectedId, setSelectedId] = useState(LESSONS[0].id);
  const lesson = useMemo(() => LESSONS.find((l) => l.id === selectedId) ?? LESSONS[0], [selectedId]);
  const exampleFen = lesson.fen;

  return (
    <div className="page lessons-page">
      <header className="page-head">
        <div>
          <h1>Lessons</h1>
          <p className="muted">Short, practical lessons that work offline. No account, no streaming.</p>
        </div>
        <Badge tone="green">
          <BookOpen size={14} /> {LESSONS.length} lessons
        </Badge>
      </header>

      <div className="lessons-layout">
        <aside className="lesson-list">
          {LESSONS.map((l: Lesson) => (
            <button
              key={l.id}
              className={`lesson-item ${l.id === lesson.id ? 'active' : ''}`}
              onClick={() => setSelectedId(l.id)}
            >
              <span className="lesson-level">{l.level}</span>
              <strong>{l.title}</strong>
              <span className="muted small">{l.tag}</span>
            </button>
          ))}
        </aside>

        <div className="lesson-reader">
          <Card className="lesson-card">
            <div className="lesson-head">
              <div>
                <Badge tone="blue">{lesson.tag}</Badge>
                <h2>{lesson.title}</h2>
                <p className="muted small">{lesson.level}</p>
              </div>
              <span className="lesson-check">
                <Check size={18} />
              </span>
            </div>

            {lesson.sections.map((s, i) => (
              <section key={s.heading} className="lesson-section">
                <h3>
                  {i + 1}. {s.heading}
                </h3>
                <p>{s.body}</p>
              </section>
            ))}

            {exampleFen && (
              <div className="lesson-example">
                <h3>Example position</h3>
                <div className="lesson-example-grid">
                  <Board fen={exampleFen} disabled showLegal={false} />
                  <div className="muted small">
                    <p>
                      Use this position to test ideas in your own games. The board is read-only in the lesson; open
                      Play to practise with a full game.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

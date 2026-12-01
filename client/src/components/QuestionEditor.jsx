import { useEffect, useState } from 'react';
import { addQuestion, deleteQuestion, fetchTicketManage, updateQuestion, getErrorMessage } from '../api';

const emptyDraft = () => ({
  text: '',
  explanation: '',
  options: [
    { text: '', isCorrect: true },
    { text: '', isCorrect: false },
  ],
});

export default function QuestionEditor({ ticketId, onChanged }) {
  const [questions, setQuestions] = useState([]);
  const [draft, setDraft] = useState(emptyDraft);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await fetchTicketManage(ticketId);
    setQuestions(res.data.questions || []);
  }

  useEffect(() => {
    let cancelled = false;
    fetchTicketManage(ticketId)
      .then((res) => {
        if (!cancelled) setQuestions(res.data.questions || []);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err));
      });
    return () => {
      cancelled = true;
    };
  }, [ticketId]);

  const markCorrect = (index) => {
    setDraft((prev) => ({
      ...prev,
      options: prev.options.map((option, i) => ({ ...option, isCorrect: i === index })),
    }));
  };

  const changeOption = (index, text) => {
    setDraft((prev) => ({
      ...prev,
      options: prev.options.map((option, i) => (i === index ? { ...option, text } : option)),
    }));
  };

  const validate = () => {
    if (!draft.text.trim()) return 'Введите текст вопроса';
    const filled = draft.options.filter((option) => option.text.trim());
    if (filled.length < 2) return 'Нужно минимум 2 непустых варианта';
    if (filled.filter((option) => option.isCorrect).length !== 1) return 'Отметьте ровно один верный вариант';
    return '';
  };

  const handleSave = async () => {
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    const payload = {
      text: draft.text.trim(),
      explanation: draft.explanation.trim(),
      options: draft.options
        .filter((option) => option.text.trim())
        .map((option) => ({ text: option.text.trim(), isCorrect: option.isCorrect })),
    };
    setBusy(true);
    setError('');
    try {
      if (editingId) await updateQuestion(ticketId, editingId, payload);
      else await addQuestion(ticketId, payload);
      setDraft(emptyDraft());
      setEditingId(null);
      await load();
      await onChanged?.();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEdit = (question) => {
    setEditingId(question.id);
    setError('');
    setDraft({
      text: question.text,
      explanation: question.explanation || '',
      options: question.options.map((option) => ({ text: option.text, isCorrect: Boolean(option.isCorrect) })),
    });
  };

  const handleDelete = async (questionId) => {
    setBusy(true);
    setError('');
    try {
      await deleteQuestion(ticketId, questionId);
      if (editingId === questionId) {
        setEditingId(null);
        setDraft(emptyDraft());
      }
      await load();
      await onChanged?.();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel">
      <h2 style={{ marginTop: 0, fontSize: 18 }}>Вопросы билета</h2>
      <p className="muted small">Верные ответы видны только здесь. Ученик получает их после сдачи.</p>
      {questions.length === 0 && <p className="muted">Вопросов пока нет. Добавьте хотя бы один, иначе билет нельзя сдать.</p>}
      {questions.map((question, index) => (
        <div className="editor-question" key={question.id}>
          <div className="spread">
            <b>{index + 1}. {question.text}</b>
            <div className="row">
              <button className="btn btn-sm" type="button" onClick={() => handleEdit(question)} disabled={busy}>Изменить</button>
              <button className="btn btn-sm btn-danger" type="button" onClick={() => handleDelete(question.id)} disabled={busy}>Удалить</button>
            </div>
          </div>
          <ul className="small">
            {question.options.map((option) => (
              <li key={option.id}>{option.text}{option.isCorrect ? ' — верный' : ''}</li>
            ))}
          </ul>
        </div>
      ))}

      <h3 style={{ fontSize: 16 }}>{editingId ? 'Изменить вопрос' : 'Новый вопрос'}</h3>
      <div className="stack">
        <div>
          <label className="label">Текст вопроса</label>
          <textarea className="textarea" value={draft.text} onChange={(e) => setDraft((prev) => ({ ...prev, text: e.target.value }))} />
        </div>
        <div>
          <label className="label">Пояснение</label>
          <textarea className="textarea" value={draft.explanation} onChange={(e) => setDraft((prev) => ({ ...prev, explanation: e.target.value }))} />
        </div>
        {draft.options.map((option, index) => (
          <div className="row" key={index}>
            <input
              type="radio"
              name="correct-option"
              checked={option.isCorrect}
              onChange={() => markCorrect(index)}
            />
            <input
              className="field"
              placeholder={`Вариант ${index + 1}`}
              value={option.text}
              onChange={(e) => changeOption(index, e.target.value)}
            />
          </div>
        ))}
        <div className="row">
          <button
            className="btn btn-sm"
            type="button"
            onClick={() => setDraft((prev) => ({ ...prev, options: [...prev.options, { text: '', isCorrect: false }] }))}
          >
            Ещё вариант
          </button>
          <button className="btn btn-primary" type="button" onClick={handleSave} disabled={busy}>
            {busy ? 'Сохранение...' : editingId ? 'Сохранить вопрос' : 'Добавить вопрос'}
          </button>
          {editingId && (
            <button className="btn" type="button" onClick={() => { setEditingId(null); setDraft(emptyDraft()); }}>
              Отмена
            </button>
          )}
        </div>
        {error && <div className="notice notice-error">{error}</div>}
      </div>
    </section>
  );
}

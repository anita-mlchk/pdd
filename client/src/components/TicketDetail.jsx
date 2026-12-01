import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { fetchTicket, submitTicket, getErrorMessage } from '../api';
import { useAuth } from '../context/AuthContext';
import { useAppSocket } from '../context/SocketContext';
import { passLabel } from '../examRules';
import UserBar from './UserBar';
import QuestionEditor from './QuestionEditor';

export default function TicketDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const { openChat } = useAppSocket() || {};

  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(null);
  const startedAt = useRef(Date.now());
  const answersRef = useRef(answers);
  const busy = useRef(false);
  const autoSent = useRef(false);
  answersRef.current = answers;

  const loadTicket = useCallback(async () => {
    const res = await fetchTicket(id);
    setTicket(res.data);
    document.title = res.data.title;
    return res.data;
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    setResult(null);
    setAnswers({});
    setNotice('');
    autoSent.current = false;
    loadTicket()
      .then((data) => {
        if (cancelled) return;
        startedAt.current = Date.now();
        setSecondsLeft((data.timeLimitMinutes || 20) * 60);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadTicket]);

  const handleSubmit = useCallback(async (auto = false) => {
    if (busy.current || result) return;
    const current = ticket;
    if (!current) return;
    if (!(current.questions || []).length) {
      setError('В билете нет вопросов');
      return;
    }
    busy.current = true;
    setSubmitting(true);
    setError('');
    const payload = {
      durationSeconds: Math.max(0, Math.round((Date.now() - startedAt.current) / 1000)),
      answers: Object.entries(answersRef.current).map(([questionId, optionId]) => ({ questionId, optionId })),
    };
    try {
      const res = await submitTicket(id, payload);
      setResult(res.data);
      if (auto) setNotice('Время вышло. Ответы отправлены автоматически.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  }, [id, result, ticket]);

  useEffect(() => {
    if (secondsLeft === null || result || !(ticket?.questions || []).length) return undefined;
    if (secondsLeft <= 0) {
      if (!autoSent.current) {
        autoSent.current = true;
        handleSubmit(true);
      }
      return undefined;
    }
    const timer = setTimeout(() => setSecondsLeft((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft, result, handleSubmit, ticket]);

  if (loading) return <div className="page empty">Загрузка билета...</div>;
  if (error && !ticket) {
    return (
      <div className="page empty">
        <div className="notice notice-error">{error}</div>
        <button className="btn" onClick={() => navigate('/')}>Назад</button>
      </div>
    );
  }
  if (!ticket) return <div className="page empty">Билет не найден</div>;

  const mm = String(Math.floor((secondsLeft || 0) / 60)).padStart(2, '0');
  const ss = String((secondsLeft || 0) % 60).padStart(2, '0');
  const detailsByQuestion = Object.fromEntries((result?.details || []).map((item) => [item.questionId, item]));
  const hasQuestions = (ticket.questions || []).length > 0;

  return (
    <div className="page">
      <div className="wrap wrap-narrow">
        <UserBar />
        <div className="card">
          <div className="spread">
            <button className="btn btn-sm" onClick={() => navigate('/')}>← К списку</button>
            <button className="btn btn-sm btn-primary" onClick={() => openChat?.(`ticket:${ticket.id}`, `Обсуждение: ${ticket.title}`)}>
              Обсудить билет
            </button>
          </div>
          <h1 style={{ fontSize: 24, margin: '16px 0 8px' }}>{ticket.title}</h1>
          {ticket.description && <p className="muted">{ticket.description}</p>}
          <p className="muted">
            Категория {ticket.category} · {ticket.questions?.length || 0} вопросов · {passLabel(ticket.questions?.length || 0)}
          </p>
          {!result && hasQuestions && (
            <p className={secondsLeft < 60 ? 'timer timer-low' : 'timer'}>Осталось {mm}:{ss}</p>
          )}
          {notice && <div className="notice notice-ok">{notice}</div>}
          {result && (
            <div className={result.passed ? 'notice notice-ok' : 'notice notice-error'}>
              <div style={{ fontWeight: 700, fontSize: 18 }}>
                Результат: {result.score} из {result.total}. {result.passed ? 'Зачёт' : 'Не зачёт'}
              </div>
              <div className="small" style={{ marginTop: 6 }}>
                Допустимо ошибок: {result.maxMistakes}.{' '}
                {result.storedInPostgres
                  ? 'Попытка сохранена в PostgreSQL.'
                  : 'Разбор показан, но попытка не записана: PostgreSQL недоступна.'}
              </div>
            </div>
          )}

          {!hasQuestions && (
            <div className="notice notice-error">В этом билете ещё нет вопросов, сдать его нельзя.</div>
          )}

          <div className="stack">
            {(ticket.questions || []).map((question, index) => {
              const detail = detailsByQuestion[question.id];
              return (
                <div className="question" key={question.id || index}>
                  <div style={{ fontWeight: 600, marginBottom: 10 }}>{index + 1}. {question.text}</div>
                  {question.options.map((option) => {
                    const selected = answers[question.id] === option.id;
                    const showCorrect = result && detail?.correctOptionId === option.id;
                    const showWrong = result && detail?.selectedOptionId === option.id && !detail.isCorrect;
                    const tone = showCorrect ? 'option option-correct' : showWrong ? 'option option-wrong' : 'option';
                    return (
                      <label className={tone} key={option.id} style={{ cursor: result ? 'default' : 'pointer' }}>
                        <input
                          type="radio"
                          name={`question-${question.id}`}
                          checked={selected}
                          disabled={Boolean(result)}
                          onChange={() => setAnswers((prev) => ({ ...prev, [question.id]: option.id }))}
                        />
                        {option.text}
                      </label>
                    );
                  })}
                  {detail?.explanation && <div className="muted small" style={{ marginTop: 10 }}>{detail.explanation}</div>}
                </div>
              );
            })}
          </div>

          {error && <div className="notice notice-error">{error}</div>}
          {!result && hasQuestions && (
            <button className="btn btn-primary" style={{ marginTop: 20 }} onClick={() => handleSubmit(false)} disabled={submitting}>
              {submitting ? 'Проверка...' : 'Завершить и проверить'}
            </button>
          )}
        </div>
        {isAdmin && <QuestionEditor ticketId={ticket.id} onChanged={loadTicket} />}
      </div>
    </div>
  );
}

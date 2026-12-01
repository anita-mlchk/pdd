import { useEffect, useState } from 'react';
import { fetchAttempts, getErrorMessage } from '../api';
import { useAuth } from '../context/AuthContext';
import UserBar from '../components/UserBar';

export default function AttemptsPage() {
  const { isAdmin } = useAuth();
  const [attempts, setAttempts] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = 'Попытки';
    fetchAttempts(isAdmin)
      .then((res) => setAttempts(res.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [isAdmin]);

  return (
    <div className="page">
      <div className="wrap">
        <h1 className="page-title">История попыток</h1>
        <p className="page-lead">
          {isAdmin ? 'Администратор видит попытки всех пользователей.' : 'Здесь только ваши результаты.'} Журнал хранится в PostgreSQL.
        </p>
        <UserBar />
        {loading && <div className="empty">Загрузка...</div>}
        {error && <div className="notice notice-error">{error}</div>}
        {!loading && !error && attempts.length === 0 && (
          <div className="card empty">Пока нет сохранённых попыток.</div>
        )}
        {attempts.length > 0 && (
          <div className="stack">
            {attempts.map((attempt) => (
              <div className="card" key={attempt.id}>
                <div className="spread">
                  <b>{attempt.ticketTitle}</b>
                  <span className={attempt.passed ? 'notice notice-ok' : 'notice notice-error'} style={{ margin: 0 }}>
                    {attempt.passed ? 'Зачёт' : 'Не зачёт'}
                  </span>
                </div>
                <div className="muted small" style={{ marginTop: 8 }}>
                  {attempt.userEmail} · {attempt.score}/{attempt.total} · {attempt.durationSeconds} сек · {new Date(attempt.createdAt).toLocaleString('ru-RU')}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

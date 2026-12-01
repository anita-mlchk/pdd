import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDebounce } from '../hooks/useDebounce';
import { useAuth } from '../context/AuthContext';
import { useAppSocket } from '../context/SocketContext';
import { fetchTickets, addTicket, updateTicket, deleteTicket, getErrorMessage } from '../api';
import { passLabel } from '../examRules';
import UserBar from './UserBar';

const CATEGORIES = ['A', 'B', 'C', 'D'];
const EMPTY_FORM = { title: '', category: 'B', description: '', timeLimitMinutes: 20 };

export default function TicketList() {
  const { isAdmin } = useAuth();
  const { openChat, socket } = useAppSocket() || {};
  const navigate = useNavigate();

  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search.trim(), 500);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [filter, setFilter] = useState('all');
  const [sortBy, setSortBy] = useState('createdAt');
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setLoadError('');
      try {
        const res = await fetchTickets(debouncedSearch, controller.signal);
        setTickets(res.data);
      } catch (err) {
        if (controller.signal.aborted) return;
        setLoadError(getErrorMessage(err));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    load();
    return () => controller.abort();
  }, [debouncedSearch, reloadKey]);

  useEffect(() => {
    if (!socket) return undefined;
    const onChanged = () => setReloadKey((k) => k + 1);
    socket.on('tickets:changed', onChanged);
    return () => socket.off('tickets:changed', onChanged);
  }, [socket]);

  useEffect(() => {
    document.title = `Билеты ПДД (${tickets.length})`;
  }, [tickets.length]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const visibleTickets = useMemo(() => {
    const filtered = filter === 'all' ? tickets : tickets.filter((ticket) => ticket.category === filter);
    return [...filtered].sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title, 'ru');
      if (sortBy === 'questionsCount' || sortBy === 'timeLimitMinutes') {
        return (Number(a[sortBy]) || 0) - (Number(b[sortBy]) || 0);
      }
      return String(a.createdAt || a.id).localeCompare(String(b.createdAt || b.id));
    });
  }, [tickets, filter, sortBy]);

  const stats = useMemo(() => ({
    total: tickets.length,
    questions: tickets.reduce((sum, ticket) => sum + (ticket.questionsCount || 0), 0),
    minutes: tickets.reduce((sum, ticket) => sum + (ticket.timeLimitMinutes || 0), 0),
  }), [tickets]);

  const handleAdd = async (data) => {
    const tempId = `tmp-${Date.now()}`;
    setTickets((prev) => [...prev, { ...data, id: tempId, questionsCount: 0, pending: true }]);
    try {
      const res = await addTicket(data);
      setTickets((prev) => prev.map((ticket) => (ticket.id === tempId ? res.data : ticket)));
    } catch (err) {
      setTickets((prev) => prev.filter((ticket) => ticket.id !== tempId));
      setNotice(`Не удалось добавить билет: ${getErrorMessage(err)}`);
    }
  };

  const handleUpdate = async (id, data) => {
    const previous = tickets.find((ticket) => ticket.id === id);
    setTickets((prev) => prev.map((ticket) => (ticket.id === id ? { ...ticket, ...data } : ticket)));
    try {
      const res = await updateTicket(id, data);
      setTickets((prev) => prev.map((ticket) => (ticket.id === id ? res.data : ticket)));
    } catch (err) {
      setTickets((prev) => prev.map((ticket) => (ticket.id === id ? previous : ticket)));
      setNotice(`Не удалось изменить билет: ${getErrorMessage(err)}`);
    }
  };

  const handleDelete = async (id) => {
    const index = tickets.findIndex((ticket) => ticket.id === id);
    const removed = tickets[index];
    setTickets((prev) => prev.filter((ticket) => ticket.id !== id));
    if (editingId === id) {
      setEditingId(null);
      setForm(EMPTY_FORM);
    }
    try {
      await deleteTicket(id);
    } catch (err) {
      setTickets((prev) => {
        const copy = [...prev];
        copy.splice(Math.min(index, copy.length), 0, removed);
        return copy;
      });
      setNotice(`Не удалось удалить билет: ${getErrorMessage(err)}`);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = () => {
    const title = form.title.trim();
    const timeLimitMinutes = Number(form.timeLimitMinutes);
    if (!title) {
      setError('Введите название билета');
      return;
    }
    if (timeLimitMinutes < 1) {
      setError('Время должно быть больше нуля');
      return;
    }
    setError('');
    const data = {
      title,
      category: form.category,
      description: form.description.trim(),
      timeLimitMinutes,
    };
    if (editingId) {
      handleUpdate(editingId, data);
      setEditingId(null);
    } else {
      handleAdd(data);
    }
    setForm(EMPTY_FORM);
  };

  const handleEdit = (ticket) => {
    setEditingId(ticket.id);
    setError('');
    setForm({
      title: ticket.title,
      category: ticket.category,
      description: ticket.description || '',
      timeLimitMinutes: ticket.timeLimitMinutes,
    });
  };

  return (
    <div className="page">
      <div className="wrap">
        <header>
          <h1 className="page-title">Билеты ПДД</h1>
          <p className="page-lead">Прохождение билетов, журнал попыток и обсуждение в чате</p>
        </header>
        <UserBar />

        {notice && <div className="notice notice-error">{notice}</div>}

        <div className="stats">
          <div className="card">
            <div className="stat-label">Всего билетов</div>
            <div className="stat-value">{stats.total}</div>
          </div>
          <div className="card">
            <div className="stat-label">Всего вопросов</div>
            <div className="stat-value">{stats.questions}</div>
          </div>
          <div className="card">
            <div className="stat-label">Общее время</div>
            <div className="stat-value">{stats.minutes} <span className="small muted">мин</span></div>
          </div>
        </div>

        {isAdmin ? (
          <div className="panel">
            <div style={{ fontWeight: 700, marginBottom: 18 }}>
              {editingId ? 'Редактировать билет' : 'Добавить новый билет'}
            </div>
            <div className="stack">
              <div>
                <label className="label">Название билета</label>
                <input className="field" name="title" placeholder="Например: Билет 1" value={form.title} onChange={handleChange} onKeyDown={(e) => e.key === 'Enter' && handleSubmit()} />
              </div>
              <div>
                <label className="label">Описание</label>
                <input className="field" name="description" placeholder="Тема билета" value={form.description} onChange={handleChange} />
              </div>
              <div className="grid-2">
                <div>
                  <label className="label">Категория</label>
                  <select className="select" name="category" value={form.category} onChange={handleChange}>
                    {CATEGORIES.map((category) => <option key={category} value={category}>Категория {category}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Лимит времени (мин)</label>
                  <input className="field" name="timeLimitMinutes" type="number" min="1" value={form.timeLimitMinutes} onChange={handleChange} />
                </div>
              </div>
              <p className="muted small">Число вопросов считается по тем, которые добавлены на странице билета.</p>
              <div className="row">
                <button className="btn btn-primary" onClick={handleSubmit}>
                  {editingId ? 'Сохранить изменения' : 'Добавить билет'}
                </button>
                {editingId && <button className="btn" onClick={() => { setEditingId(null); setForm(EMPTY_FORM); setError(''); }}>Отмена</button>}
              </div>
            </div>
            {error && <div className="notice notice-error">{error}</div>}
          </div>
        ) : (
          <div className="card" style={{ marginBottom: 28 }}>
            Билеты можно проходить и обсуждать. Добавлять вопросы может администратор.
          </div>
        )}

        <input className="field" style={{ marginBottom: 14 }} placeholder="Поиск по названию..." value={search} onChange={(e) => setSearch(e.target.value)} />

        <div className="spread" style={{ marginBottom: 16 }}>
          <label className="row small">
            Фильтр:
            <select className="select" value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="all">Все категории</option>
              {CATEGORIES.map((category) => <option key={category} value={category}>Категория {category}</option>)}
            </select>
          </label>
          <label className="row small">
            Сортировка:
            <select className="select" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="createdAt">По порядку</option>
              <option value="title">По названию</option>
              <option value="questionsCount">По числу вопросов</option>
              <option value="timeLimitMinutes">По времени</option>
            </select>
          </label>
        </div>

        {loading ? (
          <div className="empty">Загрузка билетов с сервера...</div>
        ) : loadError ? (
          <div className="notice notice-error">
            <div style={{ marginBottom: 14, fontWeight: 600 }}>{loadError}</div>
            <button className="btn btn-primary" onClick={() => setReloadKey((k) => k + 1)}>Повторить</button>
          </div>
        ) : visibleTickets.length === 0 ? (
          <div className="card empty">Билеты не найдены</div>
        ) : (
          <div className="stack">
            {visibleTickets.map((ticket) => (
              <div
                key={ticket.id}
                className={`card ticket${ticket.pending ? ' ticket-pending' : ''}`}
                onClick={() => navigate(`/tickets/${ticket.id}`)}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>
                    {ticket.title}
                    {ticket.pending && <span className="muted small"> (сохраняется...)</span>}
                  </div>
                  {ticket.description && <div className="muted small">{ticket.description}</div>}
                  <div className="meta">
                    <span className="badge">Кат. {ticket.category}</span>
                    <span>{ticket.questionsCount || 0} вопросов</span>
                    <span>{ticket.timeLimitMinutes} минут</span>
                    <span>{passLabel(ticket.questionsCount || 0)}</span>
                  </div>
                </div>
                <div className="row" onClick={(e) => e.stopPropagation()}>
                  <button
                    className="btn btn-sm"
                    onClick={() => openChat?.(`ticket:${ticket.id}`, `Обсуждение: ${ticket.title}`)}
                  >
                    Обсудить
                  </button>
                  {isAdmin && (
                    <>
                      <button className="btn btn-sm" disabled={ticket.pending} onClick={() => handleEdit(ticket)}>Изменить</button>
                      <button className="btn btn-sm btn-danger" disabled={ticket.pending} onClick={() => handleDelete(ticket.id)}>Удалить</button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

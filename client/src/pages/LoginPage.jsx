import { useState, useEffect } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { login as loginRequest, register as registerRequest, getErrorMessage } from '../api';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.title = 'Вход — Билеты ПДД';
  }, []);

  if (user) return <Navigate to="/" replace />;

  const handleSubmit = async () => {
    if (!email.trim() || !password) {
      setError('Заполните email и пароль');
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (mode === 'register') await registerRequest(email.trim(), password);
      const res = await loginRequest(email.trim(), password);
      login(res.data);
      navigate('/');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page page-center">
      <div className="panel center-card">
        <h1 style={{ fontSize: 24, margin: '0 0 6px' }}>{mode === 'login' ? 'Вход' : 'Регистрация'}</h1>
        <p className="muted" style={{ marginTop: 0 }}>
          {mode === 'login'
            ? 'Войдите, чтобы проходить билеты ПДД'
            : 'После регистрации вход выполнится автоматически'}
        </p>
        <div className="stack">
          <div>
            <label className="label">Email</label>
            <input className="field" type="email" placeholder="user@test.com" value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSubmit()} />
          </div>
          <div>
            <label className="label">Пароль</label>
            <input className="field" type="password" placeholder="Введите пароль" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSubmit()} />
          </div>
          {error && <div className="notice notice-error">{error}</div>}
          <button className="btn btn-primary" onClick={handleSubmit} disabled={busy}>
            {busy ? 'Подождите...' : mode === 'login' ? 'Войти' : 'Зарегистрироваться'}
          </button>
        </div>
        <div className="muted" style={{ marginTop: 20, textAlign: 'center' }}>
          {mode === 'login' ? 'Нет аккаунта? ' : 'Уже есть аккаунт? '}
          <button className="linkish" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>
            {mode === 'login' ? 'Зарегистрироваться' : 'Войти'}
          </button>
        </div>
      </div>
    </div>
  );
}

import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function UserBar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="card userbar">
      <span>
        Вы вошли как <b>{user.email}</b> (роль: {user.role === 'admin' ? 'администратор' : 'пользователь'})
      </span>
      <div className="row">
        <Link className="nav-link" to="/">Билеты</Link>
        <Link className="nav-link" to="/attempts">Попытки</Link>
        <button className="btn btn-sm" onClick={handleLogout}>Выйти</button>
      </div>
    </div>
  );
}

export default function Toasts({ items }) {
  if (!items?.length) return null;

  return (
    <div className="toasts">
      {items.map((item) => (
        <div key={item.id} className={`toast${item.type === 'error' ? ' toast-error' : ''}${item.type === 'disconnect' ? ' toast-disconnect' : ''}`}>
          {item.text}
        </div>
      ))}
    </div>
  );
}

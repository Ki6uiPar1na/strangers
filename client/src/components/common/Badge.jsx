export function Badge({ children, variant = 'default', className = '' }) {
  const variants = {
    default: 'bg-dark-700 text-dark-200',
    success: 'bg-green-500/20 text-green-400',
    warning: 'bg-yellow-500/20 text-yellow-400',
    danger: 'bg-red-500/20 text-red-400',
    info: 'bg-neon-blue/20 text-neon-blue',
    purple: 'bg-neon-purple/20 text-neon-purple',
  };

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${variants[variant]} ${className}`}>
      {children}
    </span>
  );
}
